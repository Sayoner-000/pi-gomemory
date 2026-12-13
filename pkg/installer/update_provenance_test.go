package installer

import (
	"bytes"
	"crypto/sha256"
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

func TestUpdateRejectsMissingAttestation(t *testing.T) {
	tarball := makeTarball(t, []byte("CANDIDATE"))
	srv := newDownloadServer(t, "v1.3.0", tarball, fmt.Sprintf("%x", sha256.Sum256(tarball)), "")
	defer srv.Close()
	target := filepath.Join(t.TempDir(), "pi-gomemory-setup")
	writeFile(t, target, "OLD")
	err := DownloadAndReplace(UpdateConfig{BaseURL: srv.URL, Tag: "v1.3.0", Target: target, GOOS: "linux", GOARCH: "amd64"})
	if err == nil || !strings.Contains(err.Error(), "descargar atestación") {
		t.Errorf("un paquete sin atestación debe rechazarse: %v", err)
	}
	if got := readFile(t, target); got != "OLD" {
		t.Errorf("el binario anterior cambió: %q", got)
	}
}

func TestUpdateRejectsInvalidProvenance(t *testing.T) {
	const name = "pi-gomemory-setup_v1.3.0_linux_amd64.tar.gz"
	tarball := makeTarball(t, []byte("CANDIDATE"))
	digest := fmt.Sprintf("%x", sha256.Sum256(tarball))
	for _, tc := range []struct {
		name   string
		bundle string
		want   string
	}{
		{"sin gh", name + "\t" + digest + "\n", "GitHub CLI (gh)"},
		{"firma incorrecta", "firma inválida\n", "gh no pudo verificar"},
		{"otro digest", name + "\tincorrecto\n", "ningún sujeto"},
		{"otra plataforma", "pi-gomemory-setup_v1.3.0_darwin_amd64.tar.gz\t" + digest + "\n", "ningún sujeto"},
		{"sujetos mezclados", name + "\tincorrecto\notro.tar.gz\t" + digest + "\n", "ningún sujeto"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			shim := t.TempDir()
			if tc.name != "sin gh" {
				writeInstallShGH(t, shim)
			}
			t.Setenv("PATH", shim)
			t.Setenv("GH_TOKEN", "sin-propagar")
			srv := newDownloadServer(t, "v1.3.0", tarball, digest, tc.bundle)
			defer srv.Close()
			target := filepath.Join(t.TempDir(), "pi-gomemory-setup")
			writeFile(t, target, "OLD")
			err := DownloadAndReplace(UpdateConfig{BaseURL: srv.URL, Tag: "v1.3.0", Target: target, GOOS: "linux", GOARCH: "amd64"})
			if err == nil || !strings.Contains(err.Error(), tc.want) {
				t.Errorf("se esperaba rechazo por %q: %v", tc.want, err)
			}
			if got := readFile(t, target); got != "OLD" {
				t.Errorf("el binario anterior cambió: %q", got)
			}
		})
	}
}

func TestAutoUpdateRetainsPreviousBinaryWithoutAttestation(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	t.Setenv("PI_GOMEMORY_SYNC_YES", "")
	prevBuild, prevUpdate := BuildSource, autoUpdateSelf
	t.Cleanup(func() { BuildSource, autoUpdateSelf = prevBuild, prevUpdate })
	BuildSource = "local"
	tarball := makeTarball(t, []byte("CANDIDATE"))
	srv := newDownloadServer(t, "v1.3.0", tarball, fmt.Sprintf("%x", sha256.Sum256(tarball)), "")
	defer srv.Close()
	dir := t.TempDir()
	target := filepath.Join(dir, "pi-gomemory-setup")
	writeFile(t, target, "OLD")
	autoUpdateSelf = func(_, _ io.Writer) error {
		return DownloadAndReplace(UpdateConfig{BaseURL: srv.URL, Tag: "v1.3.0", Target: target, GOOS: "linux", GOARCH: "amd64"})
	}
	var diagnostic bytes.Buffer
	if code := RunAutoUpdate(nil, filepath.Join(dir, "deps.json"), time.Now(), os.Stdout, &diagnostic); code != 1 ||
		!strings.Contains(diagnostic.String(), "descargar atestación") || !strings.Contains(diagnostic.String(), "Se abre Pi igualmente") {
		t.Errorf("el arranque debía informar sin impedir abrir Pi: code=%d, %s", code, diagnostic.String())
	}
	if got := readFile(t, target); got != "OLD" {
		t.Errorf("el binario anterior cambió: %q", got)
	}
}
