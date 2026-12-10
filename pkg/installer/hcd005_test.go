package installer

import (
	"path/filepath"
	"strings"
	"testing"
)

func TestPinnedPackages(t *testing.T) {
	t.Setenv("PATH", t.TempDir()) // sin pi: se usa el registro declarativo
	opts := sandbox(t)
	settings := filepath.Join(opts.PiAgentDir, "settings.json")
	writeFile(t, settings, `{"theme":"x","packages":["npm:otro",{"source":"git:x"}]}`)
	for i := 0; i < 2; i++ {
		if err := EnsurePinnedPackages(opts.PiAgentDir); err != nil {
			t.Fatal(err)
		}
	}
	got := readFile(t, settings)
	for _, want := range []string{`"npm:otro"`, `"git:x"`, `"theme"`} {
		if !strings.Contains(got, want) {
			t.Fatalf("falta %s en %s", want, got)
		}
	}
	// HCD-085 y HCD-097: ni pi-antigravity ni pi-cc-extensions se fijan ni se añaden.
	for _, retired := range []string{"pi-antigravity", "pi-cc-extensions"} {
		if strings.Contains(got, retired) {
			t.Fatalf("EnsurePinnedPackages no debe añadir %s: %s", retired, got)
		}
	}
}

func TestPinnedDepProbes(t *testing.T) {
	t.Parallel()

	dir := t.TempDir()
	for _, p := range DefaultDepProbes("v1.0.0", dir) {
		if p.Name == "pi-antigravity" || p.Name == "pi-cc-extensions" {
			t.Fatalf("HCD-085/HCD-097: %s ya no es un componente del meta-harness", p.Name)
		}
	}
}
