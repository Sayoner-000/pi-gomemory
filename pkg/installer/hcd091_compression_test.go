package installer

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// hcd091Step extrae del lanzador el paso de compresión por defecto (HCD-091).
func hcd091Step(t *testing.T) string {
	t.Helper()
	s := GenerateHarnessScript()
	start := strings.Index(s, "compression_default_disabled() {")
	if start < 0 {
		t.Fatal("el lanzador no define compression_default_disabled")
	}
	end := strings.Index(s[start:], "\n# 4. ")
	if end < 0 {
		t.Fatal("el paso de compresión debe ir antes del paso 4 del lanzador")
	}
	return s[start : start+end]
}

// hcd091Run ejecuta el paso en dir con un `mem` falso que anota sus argumentos.
func hcd091Run(t *testing.T, dir, envValue string) string {
	t.Helper()
	bin := t.TempDir()
	log := filepath.Join(bin, "mem.log")
	fake := "#!/usr/bin/env bash\necho \"$*\" >> " + log + "\n"
	if err := os.WriteFile(filepath.Join(bin, "mem"), []byte(fake), 0o755); err != nil {
		t.Fatal(err)
	}
	bash := "/bin/bash"
	if _, err := os.Stat(bash); err != nil {
		bash = "bash"
	}
	cmd := exec.Command(bash, "-c", "set -euo pipefail\n"+hcd091Step(t)+"\n")
	cmd.Dir = dir
	cmd.Env = append(os.Environ(), "PATH="+bin+string(os.PathListSeparator)+os.Getenv("PATH"), "PI_GOMEMORY_COMPRESSION_DEFAULT="+envValue)
	if out, err := cmd.CombinedOutput(); err != nil {
		t.Fatalf("bash: %v\n%s", err, out)
	}
	data, _ := os.ReadFile(log)
	return strings.TrimSpace(string(data))
}

func hcd091Project(t *testing.T, settings string) string {
	t.Helper()
	dir := t.TempDir()
	if err := exec.Command("git", "-C", dir, "init", "-q").Run(); err != nil {
		t.Fatal(err)
	}
	if settings != "-" {
		if err := os.MkdirAll(filepath.Join(dir, ".memory"), 0o755); err != nil {
			t.Fatal(err)
		}
		if settings != "" {
			if err := os.WriteFile(filepath.Join(dir, ".memory", "settings.json"), []byte(settings), 0o644); err != nil {
				t.Fatal(err)
			}
		}
	}
	return dir
}

const hcd091Want = "settings --compression-level=max"

func TestHCD091LauncherAppliesMax(t *testing.T) {
	dir := hcd091Project(t, `{"language": "es"}`)
	if got := hcd091Run(t, dir, ""); got != hcd091Want {
		t.Fatalf("sin clave explícita: mem recibió %q, quiero %q", got, hcd091Want)
	}
	// Desde un subdirectorio se resuelve la raíz git, como hace mem.
	sub := filepath.Join(dir, "sub")
	if err := os.MkdirAll(sub, 0o755); err != nil {
		t.Fatal(err)
	}
	if got := hcd091Run(t, sub, "0"); got != hcd091Want {
		t.Fatalf("desde subdirectorio con =0: mem recibió %q, quiero %q", got, hcd091Want)
	}
	// .memory/ sin settings.json también es un proyecto inicializado.
	if got := hcd091Run(t, hcd091Project(t, ""), "false"); got != hcd091Want {
		t.Fatalf("sin settings.json: mem recibió %q, quiero %q", got, hcd091Want)
	}
}

func TestHCD091LauncherRespectsExplicit(t *testing.T) {
	dir := hcd091Project(t, `{"context_compression_level": "structural"}`)
	if got := hcd091Run(t, dir, ""); got != "" {
		t.Fatalf("nivel elegido por la persona: mem no debía ejecutarse, recibió %q", got)
	}
}

func TestHCD091LauncherSkipsUninitialized(t *testing.T) {
	dir := hcd091Project(t, "-")
	if got := hcd091Run(t, dir, ""); got != "" {
		t.Fatalf("sin .memory/: mem no debía ejecutarse, recibió %q", got)
	}
	if _, err := os.Stat(filepath.Join(dir, ".memory")); !os.IsNotExist(err) {
		t.Fatal("el paso no debe crear .memory/")
	}
}

func TestHCD091LauncherOptOut(t *testing.T) {
	for _, v := range []string{"1", "yes", "true", " TRUE "} {
		dir := hcd091Project(t, `{}`)
		if got := hcd091Run(t, dir, v); got != "" {
			t.Errorf("PI_GOMEMORY_COMPRESSION_DEFAULT=%q: mem no debía ejecutarse, recibió %q", v, got)
		}
	}
}

func TestHCD091Docs(t *testing.T) {
	for _, f := range []string{"../../README.md", "../../CHANGELOG.md", "../../internal/cli/cli.go"} {
		data, err := os.ReadFile(f)
		if err != nil {
			t.Fatal(err)
		}
		if !strings.Contains(string(data), "PI_GOMEMORY_COMPRESSION_DEFAULT") {
			t.Errorf("%s no documenta PI_GOMEMORY_COMPRESSION_DEFAULT", f)
		}
	}
}
