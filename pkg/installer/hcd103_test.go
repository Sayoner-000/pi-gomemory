package installer

import (
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

// HCD-103: la documentación vigente y el consejo de doctor reflejan que
// pi-gomemory retiró pi-cc-extensions (HCD-097) y usa sus extensiones TUI propias.
func TestHCD103DocsReflectRetiredCCExtensions(t *testing.T) {
	_, file, _, _ := runtime.Caller(0)
	root := filepath.Join(filepath.Dir(file), "..", "..")
	read := func(rel string) string {
		data, err := os.ReadFile(filepath.Join(root, rel))
		if err != nil {
			t.Fatal(err)
		}
		return string(data)
	}
	stale := map[string][]string{
		"docs/usage.md": {
			"fija esa clave en `false`",
			"sin interferir con el texto de `pi-cc-extensions`",
			"el `❯` de pi-cc-extensions",
			"impone `showStartupHeader: false`",
		},
		"docs/installation.md": {
			"`herdr` y `pi-cc-extensions`",
			"Claude Code TUI (pi-cc-extensions)",
		},
		"docs/architecture.md": {
			"│ pi-cc-extensions │",
			"la configuración predeterminada de `pi-cc-extensions`",
			"En `pi-cc-extensions.json` se conservan las claves del usuario",
			"`package` (`pi-cc-extensions`",
			"Pi-cc-extensions los muestra",
			"\npi-cc-extensions:\n",
			"`PromptEditor` de pi-cc-extensions",
			"se pinta ↻",
		},
	}
	for rel, phrases := range stale {
		text := read(rel)
		for _, p := range phrases {
			if strings.Contains(text, p) {
				t.Errorf("%s aún dice %q", rel, strings.TrimSpace(p))
			}
		}
	}
	arch := read("docs/architecture.md")
	for _, want := range []string{"gomemory-diff.ts", "gomemory-context-view.ts", "gomemory-mermaid.ts", "pkg/tui", "HCD-097"} {
		if !strings.Contains(arch, want) {
			t.Errorf("docs/architecture.md no describe %s", want)
		}
	}
	if !strings.Contains(read("docs/usage.md"), "HCD-097") {
		t.Errorf("docs/usage.md no explica la retirada de pi-cc-extensions (HCD-097)")
	}
}

func TestHCD103DoctorBannerAdvice(t *testing.T) {
	_, file, _, _ := runtime.Caller(0)
	src, err := os.ReadFile(filepath.Join(filepath.Dir(file), "doctor.go"))
	if err != nil {
		t.Fatal(err)
	}
	if strings.Contains(string(src), "tapa el banner; ejecuta pi-gomemory-setup install") {
		t.Errorf("doctor aconseja install, que ya no cambia showStartupHeader")
	}
}
