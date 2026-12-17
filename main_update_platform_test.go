package main

import (
	"fmt"
	"net/http"
	"net/http/httptest"
	"runtime"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

// Si la release nueva no publica paquete para la plataforma (p. ej. un Mac
// tras retirar darwin), update no descarga, no falla y lo explica.
func TestUpdateSkipsReleaseWithoutPlatformPackage(t *testing.T) {
	hcd109SetBuild(t, "v2.3.1", "")
	var downloads []string
	opts, d, out := hcd109UpdateDeps(t, "v9.0.0", "v9.0.0", "v9.0.0", &downloads)
	other := "plan9_386"
	if runtime.GOOS+"_"+runtime.GOARCH == other {
		other = "linux_amd64"
	}
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path == "/v9.0.0/SHA256SUMS" {
			fmt.Fprintf(w, "%064d  pi-gomemory-setup_v9.0.0_%s.tar.gz\n", 0, other)
			return
		}
		http.NotFound(w, r)
	}))
	t.Cleanup(srv.Close)
	d.baseURL = srv.URL
	synced := false
	d.sync = func() error { synced = true; return nil }
	if err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d); err != nil {
		t.Fatalf("update no debe fallar sin paquete para la plataforma: %v", err)
	}
	if len(downloads) != 0 {
		t.Fatalf("no debía descargar: %v", downloads)
	}
	if !synced {
		t.Fatal("debía seguir reconciliando las herramientas")
	}
	if !strings.Contains(out.String(), "no publica paquete para "+runtime.GOOS+"/"+runtime.GOARCH) {
		t.Fatalf("falta la explicación:\n%s", out)
	}
}

// Defensa en profundidad: si la descarga detecta la falta de paquete, tampoco falla.
func TestUpdateDownloadWithoutPlatformPackageIsNotAnError(t *testing.T) {
	hcd109SetBuild(t, "v2.3.1", "")
	var downloads []string
	opts, d, out := hcd109UpdateDeps(t, "v9.0.0", "v9.0.0", "v9.0.0", &downloads)
	d.download = func(installer.UpdateConfig) error {
		return fmt.Errorf("%w (prueba)", installer.ErrNoPlatformPackage)
	}
	if err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d); err != nil {
		t.Fatalf("update no debe fallar: %v", err)
	}
	if !strings.Contains(out.String(), "no publica paquete") {
		t.Fatalf("falta la explicación:\n%s", out)
	}
}
