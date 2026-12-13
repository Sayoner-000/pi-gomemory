package installer

import (
	"bytes"
	"context"
	"errors"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestHCD131AutoUpdateReport(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	t.Setenv("PI_GOMEMORY_SYNC_YES", "")

	t.Run("informa artefactos actualizados al arrancar", func(t *testing.T) {
		dir := t.TempDir()
		report := filepath.Join(dir, "report.txt")
		if err := os.WriteFile(report, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PI_GOMEMORY_AUTO_UPDATE_REPORT", report)
		var calls int32
		probes := []DepProbe{hcd109Probe("fake", "2.71.0", "2.72.0", filepath.Join(dir, "ran"), &calls)}
		var out, errb bytes.Buffer
		if code := RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb); code != 0 {
			t.Fatalf("código %d: %s %s", code, out.String(), errb.String())
		}
		got, err := os.ReadFile(report)
		if err != nil {
			t.Fatal(err)
		}
		line := strings.TrimSpace(string(got))
		if !strings.HasPrefix(line, "info\t") || !strings.Contains(line, "fake") || !strings.Contains(line, "2.71.0") || !strings.Contains(line, "2.72.0") {
			t.Fatalf("reporte esperado con info y fake 2.71.0 -> 2.72.0, obtuve %q", line)
		}
	})

	t.Run("avisa si falla una actualización al arrancar", func(t *testing.T) {
		dir := t.TempDir()
		report := filepath.Join(dir, "report.txt")
		if err := os.WriteFile(report, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PI_GOMEMORY_AUTO_UPDATE_REPORT", report)
		probes := []DepProbe{{
			Name:    "fake",
			Current: func(context.Context) (string, error) { return "2.71.0", nil },
			Latest:  func(context.Context) (string, error) { return "2.72.0", nil },
			Update:  []string{"sh", "-c", "exit 1"},
		}}
		var out, errb bytes.Buffer
		if code := RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb); code == 0 {
			t.Fatalf("esperaba código != 0 al fallar la actualización")
		}
		got, _ := os.ReadFile(report)
		line := strings.TrimSpace(string(got))
		if !strings.HasPrefix(line, "warning\t") || !strings.Contains(line, "fake") || !strings.Contains(line, "/componentes") {
			t.Fatalf("reporte esperado con warning, fake y /componentes, obtuve %q", line)
		}
	})

	t.Run("avisa si falla la sonda de algún componente", func(t *testing.T) {
		dir := t.TempDir()
		report := filepath.Join(dir, "report.txt")
		if err := os.WriteFile(report, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PI_GOMEMORY_AUTO_UPDATE_REPORT", report)
		probes := []DepProbe{
			{
				Name:    "pi",
				Current: func(context.Context) (string, error) { return "1.10.0", nil },
				Latest:  func(context.Context) (string, error) { return "1.10.0", nil },
			},
			{
				Name:    "mem",
				Current: func(context.Context) (string, error) { return "2.72.0", nil },
				Latest:  func(context.Context) (string, error) { return "", errors.New("timeout") },
			},
		}
		var out, errb bytes.Buffer
		if code := RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb); code != 0 {
			t.Fatalf("un error de sonda no debe bloquear el arranque: código %d", code)
		}
		got, _ := os.ReadFile(report)
		line := strings.TrimSpace(string(got))
		if !strings.HasPrefix(line, "warning\t") || !strings.Contains(line, "mem") || !strings.Contains(line, "/componentes") {
			t.Fatalf("reporte esperado con warning de sonda para mem, obtuve %q", line)
		}
	})

	t.Run("sin novedades ni errores no escribe ruido", func(t *testing.T) {
		dir := t.TempDir()
		report := filepath.Join(dir, "report.txt")
		if err := os.WriteFile(report, nil, 0o600); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PI_GOMEMORY_AUTO_UPDATE_REPORT", report)
		var calls int32
		probes := []DepProbe{hcd109Probe("mem", "2.72.0", "2.72.0", filepath.Join(dir, "ran"), &calls)}
		var out, errb bytes.Buffer
		if code := RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb); code != 0 {
			t.Fatalf("código %d", code)
		}
		got, _ := os.ReadFile(report)
		if len(bytes.TrimSpace(got)) != 0 {
			t.Fatalf("sin novedades el reporte debe quedar vacío, obtuve %q", string(got))
		}
	})

	t.Run("no sigue enlaces simbólicos en PI_GOMEMORY_AUTO_UPDATE_REPORT", func(t *testing.T) {
		dir := t.TempDir()
		victim := filepath.Join(dir, "victim.txt")
		if err := os.WriteFile(victim, []byte("intacto"), 0o600); err != nil {
			t.Fatal(err)
		}
		link := filepath.Join(dir, "link.txt")
		if err := os.Symlink(victim, link); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PI_GOMEMORY_AUTO_UPDATE_REPORT", link)
		var calls int32
		probes := []DepProbe{hcd109Probe("fake", "2.71.0", "2.72.0", filepath.Join(dir, "ran"), &calls)}
		var out, errb bytes.Buffer
		_ = RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb)
		got, _ := os.ReadFile(victim)
		if string(got) != "intacto" {
			t.Fatalf("sobrescribió el destino de un enlace simbólico: %q", string(got))
		}
	})
}

func TestHCD131HarnessPassesStartupUpdateNotice(t *testing.T) {
	script := GenerateHarnessScript()
	for _, want := range []string{
		"PI_GOMEMORY_AUTO_UPDATE_REPORT",
		"PI_GOMEMORY_STARTUP_UPDATE_NOTICE",
		"rm -f",
	} {
		if !strings.Contains(script, want) {
			t.Fatalf("el launcher debe contener %q", want)
		}
	}
	tmp := filepath.Join(t.TempDir(), "pi-gomemory")
	if err := os.WriteFile(tmp, []byte(script), 0o755); err != nil {
		t.Fatal(err)
	}
	if out, err := exec.Command("bash", "-n", tmp).CombinedOutput(); err != nil {
		t.Fatalf("bash -n falló: %v\n%s", err, string(out))
	}
}
