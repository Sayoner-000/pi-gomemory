package installer

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// corruptBackups devuelve las copias manifest.json.corrupt-* de home.
func corruptBackups(t *testing.T, home string) []string {
	t.Helper()
	got, err := filepath.Glob(ManifestPath(home) + ".corrupt-*")
	if err != nil {
		t.Fatal(err)
	}
	return got
}

func TestHCD124ManifestIlegibleSeRespalda(t *testing.T) {
	t.Run("JSON inválido: respalda, avisa y escribe uno nuevo", func(t *testing.T) {
		opts := sandbox(t)
		writeFile(t, ManifestPath(opts.HomeDir), "{roto")
		var out bytes.Buffer
		if err := writeManifestWithMeta(opts, &out, "v1.0.0", "", "", nil); err != nil {
			t.Fatalf("un manifiesto ilegible no debe bloquear install: %v", err)
		}
		backups := corruptBackups(t, opts.HomeDir)
		if len(backups) != 1 {
			t.Fatalf("se esperaba una copia manifest.json.corrupt-*, hay %v", backups)
		}
		if data, _ := os.ReadFile(backups[0]); string(data) != "{roto" {
			t.Fatalf("la copia debe conservar el contenido original, tiene %q", data)
		}
		if !strings.Contains(out.String(), "⚠") || !strings.Contains(out.String(), backups[0]) {
			t.Fatalf("debe avisar con ⚠ y la ruta de la copia:\n%s", out.String())
		}
		if m, err := ReadManifest(opts.HomeDir); err != nil || m == nil || m.Version != "v1.0.0" {
			t.Fatalf("debe quedar un manifiesto nuevo válido: %+v, %v", m, err)
		}
	})

	t.Run("sin poder respaldar: error y original intacto", func(t *testing.T) {
		opts := sandbox(t)
		path := ManifestPath(opts.HomeDir)
		writeFile(t, path, "{roto")
		dir := filepath.Dir(path)
		if err := os.Chmod(dir, 0o555); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = os.Chmod(dir, 0o755) })
		var out bytes.Buffer
		if err := writeManifestWithMeta(opts, &out, "v1.0.0", "", "", nil); err == nil {
			t.Fatal("si no puede respaldar el manifiesto ilegible debe devolver error")
		}
		if data, _ := os.ReadFile(path); string(data) != "{roto" {
			t.Fatalf("el original debe quedar intacto, tiene %q", data)
		}
	})

	t.Run("manifiesto válido: sin aviso ni copia", func(t *testing.T) {
		opts := sandbox(t)
		var out bytes.Buffer
		for _, v := range []string{"v1.0.0", "v1.0.1"} {
			if err := writeManifestWithMeta(opts, &out, v, "", "", nil); err != nil {
				t.Fatal(err)
			}
		}
		if out.Len() != 0 || len(corruptBackups(t, opts.HomeDir)) != 0 {
			t.Fatalf("un manifiesto válido no debe avisar ni respaldar: %q", out.String())
		}
	})
}
