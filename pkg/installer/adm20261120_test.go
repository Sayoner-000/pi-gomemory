package installer

import (
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
)

// ADM 2026-11-20, H-01 cubría la ingesta de Bash de /tdd y se retiró con él en HCD-085.

// ADM 2026-11-20, H-02: si cp, chmod o mv fallan al colocar el binario
// descargado, install.sh no debe dejar ${SETUP_BIN}.tmp.* en INSTALL_DIR.
func TestADM20261120InstallShStagingCleanup(t *testing.T) {
	t.Parallel()
	for _, tool := range []string{"curl", "tar"} {
		if _, err := exec.LookPath(tool); err != nil {
			t.Fatalf("%s es obligatorio para esta prueba", tool)
		}
	}
	root := t.TempDir()

	// La descarga sintética pasa la verificación para alcanzar chmod y su limpieza.
	release, tarball, digest := makeInstallShRelease(t, root, "exit 0")
	writeFile(t, filepath.Join(release, tarball+".bundle.jsonl"), tarball+"\t"+digest+"\n")
	shim := filepath.Join(root, "shim")
	writeInstallShGH(t, shim)
	writeExec(t, filepath.Join(shim, "chmod"), "echo 'chmod sintético: fallo' >&2\nexit 1")

	installDir := filepath.Join(root, "bin")
	cwd := filepath.Join(root, "cwd") // fuera del código fuente: se descarga
	if err := os.MkdirAll(cwd, 0o755); err != nil {
		t.Fatal(err)
	}
	script, err := filepath.Abs(filepath.Join("..", "..", "install.sh"))
	if err != nil {
		t.Fatal(err)
	}
	cmd := exec.Command("bash", script)
	cmd.Dir = cwd
	cmd.Env = append(os.Environ(),
		"PATH="+shim+string(os.PathListSeparator)+os.Getenv("PATH"),
		"HOME="+root,
		"PI_GOMEMORY_BIN_DIR="+installDir,
		"PI_GOMEMORY_VERSION="+installTestVersion,
		"PI_GOMEMORY_BASE_URL=file://"+release,
	)
	out, err := cmd.CombinedOutput()
	if err == nil {
		t.Fatalf("install.sh debía fallar con chmod roto:\n%s", out)
	}
	if !strings.Contains(string(out), "chmod sintético") {
		t.Fatalf("el fallo debía venir de chmod (la descarga no llegó a colocar el binario):\n%s", out)
	}
	entries, err := os.ReadDir(installDir)
	if err != nil {
		t.Fatal(err)
	}
	for _, e := range entries {
		if strings.Contains(e.Name(), ".tmp.") {
			t.Fatalf("install.sh dejó el temporal %s en INSTALL_DIR", e.Name())
		}
	}
}

// hostReleaseTarget devuelve el OS y la arquitectura con la misma
// normalización que install.sh.
func hostReleaseTarget(t *testing.T) (string, string) {
	t.Helper()
	osOut, err := exec.Command("uname", "-s").Output()
	if err != nil {
		t.Fatal(err)
	}
	archOut, err := exec.Command("uname", "-m").Output()
	if err != nil {
		t.Fatal(err)
	}
	arch := strings.TrimSpace(string(archOut))
	switch arch {
	case "x86_64", "amd64":
		arch = "amd64"
	case "arm64", "aarch64":
		arch = "arm64"
	}
	return strings.ToLower(strings.TrimSpace(string(osOut))), arch
}
