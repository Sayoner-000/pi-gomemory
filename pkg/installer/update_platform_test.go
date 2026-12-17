package installer

import (
	"context"
	"errors"
	"fmt"
	"net/http"
	"net/http/httptest"
	"path/filepath"
	"sync/atomic"
	"testing"
	"time"
)

// platformReleaseServer publica la etiqueta latest en /latest y, en
// /download/<tag>/SHA256SUMS, solo los paquetes de las plataformas dadas.
func platformReleaseServer(t *testing.T, tag string, platforms []string, sumsHits *int32) *httptest.Server {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		switch r.URL.Path {
		case "/latest":
			fmt.Fprintf(w, `{"tag_name":%q}`, tag)
		case "/download/" + tag + "/SHA256SUMS":
			if sumsHits != nil {
				atomic.AddInt32(sumsHits, 1)
			}
			for _, p := range platforms {
				fmt.Fprintf(w, "%064d  pi-gomemory-setup_%s_%s.tar.gz\n", 0, tag, p)
			}
		default:
			http.NotFound(w, r)
		}
	}))
	t.Cleanup(srv.Close)
	return srv
}

// Una release sin paquete para la plataforma no es una actualización: ni aviso
// ni descarga (los Mac no deben fallar en cada arranque si se retira darwin).
func TestCheckUpdateIgnoresReleaseWithoutPlatformPackage(t *testing.T) {
	var hits int32
	srv := platformReleaseServer(t, "v9.0.0", []string{"linux_amd64", "linux_arm64"}, &hits)
	cache := filepath.Join(t.TempDir(), "update.json")
	now := time.Date(2026, 12, 17, 0, 0, 0, 0, time.UTC)
	cfg := UpdateCheckConfig{APIURL: srv.URL + "/latest", BaseURL: srv.URL + "/download", CachePath: cache,
		GOOS: "darwin", GOARCH: "arm64", Now: func() time.Time { return now }}
	for i := 0; i < 2; i++ {
		res := CheckUpdate("v2.3.1", cfg)
		if res.Err != nil || res.Newer || !res.NoPackage || res.Latest != "v9.0.0" {
			t.Fatalf("llamada %d: %+v; quería Newer=false y NoPackage=true", i, res)
		}
		if res.Notice() != "" {
			t.Fatalf("no debe avisar de una release que no se puede instalar: %q", res.Notice())
		}
	}
	if hits != 1 {
		t.Fatalf("SHA256SUMS se consultó %d veces; la caché debía recordar la plataforma", hits)
	}

	cfg.GOOS, cfg.GOARCH = "linux", "amd64"
	if res := CheckUpdate("v2.3.1", cfg); res.Err != nil || !res.Newer || res.NoPackage {
		t.Fatalf("linux/amd64 sí tiene paquete: %+v", res)
	}
}

// Sin BaseURL (servidores de prueba, APIs ajenas) no se consulta SHA256SUMS.
func TestCheckUpdateWithoutBaseURLSkipsPlatformCheck(t *testing.T) {
	srv := platformReleaseServer(t, "v9.0.0", nil, nil)
	res := CheckUpdate("v2.3.1", UpdateCheckConfig{APIURL: srv.URL + "/latest", GOOS: "darwin", GOARCH: "arm64"})
	if res.Err != nil || !res.Newer || res.NoPackage {
		t.Fatalf("%+v", res)
	}
}

func TestDownloadAndReplaceReportsMissingPlatformPackage(t *testing.T) {
	srv := platformReleaseServer(t, "v9.0.0", []string{"linux_amd64"}, nil)
	err := DownloadAndReplace(UpdateConfig{BaseURL: srv.URL + "/download", Tag: "v9.0.0", GOOS: "darwin", GOARCH: "arm64",
		Target: filepath.Join(t.TempDir(), "pi-gomemory-setup")})
	if !errors.Is(err, ErrNoPlatformPackage) {
		t.Fatalf("quería ErrNoPlatformPackage, obtuve %v", err)
	}
}

// La sonda de pi-gomemory (deps, components, auto-update, /update) tampoco
// ofrece una release sin paquete: devuelve la versión instalada.
func TestSelfLatestKeepsCurrentWithoutPlatformPackage(t *testing.T) {
	srv := platformReleaseServer(t, "v9.0.0", []string{"linux_amd64"}, nil)
	ctx := context.Background()
	got, err := selfLatest(srv.URL+"/latest", srv.URL+"/download", "v2.3.1", "darwin", "arm64")(ctx)
	if err != nil || got != "v2.3.1" {
		t.Fatalf("darwin: %q, %v; quería la versión instalada", got, err)
	}
	got, err = selfLatest(srv.URL+"/latest", srv.URL+"/download", "v2.3.1", "linux", "amd64")(ctx)
	if err != nil || got != "v9.0.0" {
		t.Fatalf("linux: %q, %v; quería v9.0.0", got, err)
	}
	if d := (DepState{Current: "v2.3.1", Latest: "v2.3.1"}); d.Outdated() {
		t.Fatal("con la versión instalada como latest no debe figurar desactualizado")
	}
}
