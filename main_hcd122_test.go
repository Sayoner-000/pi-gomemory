package main

import (
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
)

// HCD-122 (H-03): el binario que install.sh compila desde un checkout debe
// identificarse como build local, igual que el de `make install DEV=1`, para
// que update y la autoactualización lo sustituyan por la release oficial.
func TestHCD122InstallShMarksLocalBuild(t *testing.T) {
	if testing.Short() {
		t.Skip("compila un binario")
	}
	src, err := os.ReadFile("install.sh")
	if err != nil {
		t.Fatal(err)
	}
	// La orden de compilación local de install.sh y sus -ldflags reales.
	m := regexp.MustCompile(`(?m)^\s*go build [^\n]*-ldflags="([^"]*)"`).FindSubmatch(src)
	if m == nil {
		t.Fatal("install.sh no contiene la orden go build de la compilación local")
	}
	ldflags := strings.ReplaceAll(string(m[1]), "${LOCAL_VERSION}", "v1.48.1-3-gabc1234")

	bin := filepath.Join(t.TempDir(), "pi-gomemory-setup")
	build := exec.Command("go", "build", "-trimpath", "-ldflags="+ldflags, "-o", bin, ".")
	if out, err := build.CombinedOutput(); err != nil {
		t.Fatalf("go build con las ldflags de install.sh: %v\n%s", err, out)
	}
	out, err := exec.Command(bin, "version", "--verbose").Output()
	if err != nil {
		t.Fatalf("version --verbose: %v", err)
	}
	if got := strings.TrimSpace(string(out)); got != "v1.48.1-3-gabc1234 (build local)" {
		t.Fatalf("el build de install.sh debe reportarse como build local; got %q (ldflags %q)", got, ldflags)
	}
}
