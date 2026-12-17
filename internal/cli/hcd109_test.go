package cli

import (
	"bytes"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

// HCD-109, tarea 3: version --verbose distingue build local y release; version a secas no cambia.
func TestHCD109BuildSource(t *testing.T) {
	prevV, prevS := version, buildSource
	t.Cleanup(func() { version, buildSource = prevV, prevS })
	version = "v1.40.0"
	buildSource = "local"
	if got := versionLine(false); got != "v1.40.0" {
		t.Fatalf("version sin opciones debe quedar igual: %q", got)
	}
	if got := versionLine(true); got != "v1.40.0 (build local)" {
		t.Fatalf("version --verbose de un build local: %q", got)
	}
	buildSource = ""
	if got := versionLine(true); got != "v1.40.0 (release oficial)" {
		t.Fatalf("version --verbose de una release: %q", got)
	}
}

// HCD-109, tarea 4: make install exige DEV=1, marca el build como local y
// valida la vuelta atrás antes de copiar a ~/.local/bin.
func TestHCD109Makefile(t *testing.T) {
	src, err := os.ReadFile("Makefile")
	if err != nil {
		t.Fatal(err)
	}
	mk := string(src)
	if !strings.Contains(mk, "-X main.buildSource=local") {
		t.Fatal("make build no marca el binario como build local")
	}
	install := mk[strings.Index(mk, "\ninstall:"):]
	guard, cp := strings.Index(install, "check-downgrade"), strings.Index(install, "cp ")
	if guard < 0 || cp < 0 || guard > cp {
		t.Fatal("make install debe ejecutar check-downgrade antes de copiar el binario")
	}
	main, _ := os.ReadFile("internal/cli/cli.go")
	if !strings.Contains(string(main), `case "check-downgrade":`) {
		t.Fatal("main no despacha check-downgrade")
	}
	// Sin DEV=1 falla enseguida y no escribe nada en el HOME.
	home := t.TempDir()
	cmd := exec.Command("make", "-s", "install", "HOME="+home)
	out, err := cmd.CombinedOutput()
	if err == nil || !strings.Contains(string(out), "DEV=1") {
		t.Fatalf("make install sin DEV=1 debe fallar y explicar DEV=1: %v\n%s", err, out)
	}
	if _, err := os.Stat(filepath.Join(home, ".local", "bin")); err == nil {
		t.Fatal("make install sin DEV=1 creó ~/.local/bin")
	}
}

// hcd109UpdateDeps prepara un update con red, descarga e install simulados.
// El install simulado escribe el manifiesto con manifestAfter.
func hcd109UpdateDeps(t *testing.T, latest, manifestAfter, binaryAfter string, downloads *[]string) (*installer.Options, updateDeps, *bytes.Buffer) {
	t.Helper()
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"tag_name":"` + latest + `"}`))
	}))
	t.Cleanup(srv.Close)
	home := t.TempDir()
	opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, ".local", "bin")}
	out := &bytes.Buffer{}
	d := updateDeps{
		executable: func() (string, error) { return filepath.Join(home, "pi-gomemory-setup"), nil },
		apiURL:     srv.URL,
		download: func(cfg installer.UpdateConfig) error {
			*downloads = append(*downloads, cfg.Tag)
			return nil
		},
		run: func(string, []string, []string) error {
			data, _ := json.Marshal(installer.Manifest{Version: manifestAfter})
			_ = os.MkdirAll(filepath.Dir(installer.ManifestPath(home)), 0o755)
			return os.WriteFile(installer.ManifestPath(home), data, 0o644)
		},
		installedVersion: func(string) (string, error) { return binaryAfter, nil },
		outdated:         func(string) []installer.DepState { return nil },
		sync:             func() error { return nil },
		skills:           func() error { return nil },
		out:              out,
	}
	return opts, d, out
}

func hcd109SetBuild(t *testing.T, v, source string) {
	t.Helper()
	prevV, prevS, prevIV, prevIS := version, buildSource, installer.Version, installer.BuildSource
	t.Cleanup(func() { version, buildSource, installer.Version, installer.BuildSource = prevV, prevS, prevIV, prevIS })
	version, buildSource, installer.Version, installer.BuildSource = v, source, v, source
}

// HCD-109, tarea 5: un build local se reemplaza por la release aunque tenga la
// misma versión base; una release igual no se vuelve a descargar.
func TestHCD109UpdateReplacesLocal(t *testing.T) {
	for _, tc := range []struct {
		version, source string
		want            bool
	}{
		{"v1.42.0", "local", true},
		{"v1.42.0-5-gabc1234", "local", true},
		{"v1.42.0", "", false},
	} {
		hcd109SetBuild(t, tc.version, tc.source)
		var downloads []string
		opts, d, _ := hcd109UpdateDeps(t, "v1.42.0", "v1.42.0", "v1.42.0", &downloads)
		if err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d); err != nil {
			t.Fatalf("%s/%q: %v", tc.version, tc.source, err)
		}
		if got := len(downloads) == 1 && downloads[0] == "v1.42.0"; got != tc.want {
			t.Fatalf("%s/%q: descargas %v, quería reemplazo=%v", tc.version, tc.source, downloads, tc.want)
		}
	}
}

// HCD-109, tarea 6: update comprueba binario y manifiesto al terminar y resume.
func TestHCD109UpdateVerifies(t *testing.T) {
	hcd109SetBuild(t, "v1.40.0", "")
	var downloads []string
	opts, d, out := hcd109UpdateDeps(t, "v1.42.0", "v1.42.0", "v1.42.0", &downloads)
	if err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d); err != nil {
		t.Fatalf("update correcto falló: %v", err)
	}
	for _, want := range []string{"Resumen", "binario", "manifiesto", "v1.42.0"} {
		if !strings.Contains(out.String(), want) {
			t.Fatalf("el resumen no menciona %q:\n%s", want, out)
		}
	}

	for _, tc := range []struct{ manifest, binary, want string }{
		{"v1.42.0", "v1.40.0", "binario"},
		{"v1.40.0", "v1.42.0", "manifiesto"},
	} {
		downloads = nil
		opts, d, _ := hcd109UpdateDeps(t, "v1.42.0", tc.manifest, tc.binary, &downloads)
		err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d)
		if err == nil || !strings.Contains(err.Error(), tc.want) {
			t.Fatalf("%+v: quiero error sobre %s, obtuve %v", tc, tc.want, err)
		}
	}

	// Un componente pendiente queda en el resumen con aviso.
	opts, d, out = hcd109UpdateDeps(t, "v1.42.0", "v1.42.0", "v1.42.0", &downloads)
	d.outdated = func(string) []installer.DepState {
		return []installer.DepState{{Name: "mem", Current: "2.70.0", Latest: "2.71.0"}}
	}
	if err := runUpdateWithFlags(opts, installer.InstallFlags{Yes: true}, d); err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(out.String(), "mem") || !strings.Contains(out.String(), "2.71.0") {
		t.Fatalf("el resumen no avisa del componente pendiente:\n%s", out)
	}
}

// HCD-109, tarea 10: README, instalación, CHANGELOG y ayuda describen el nuevo comportamiento.
func TestHCD109Docs(t *testing.T) {
	read := func(p string) string {
		b, err := os.ReadFile(p)
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	readme, inst, changelog, main := read("README.md"), read("docs/installation.md"), read("CHANGELOG.md"), read("internal/cli/cli.go")
	if strings.Contains(readme, "¿Actualizar ahora? [s/N]") {
		t.Error("README sigue describiendo la pregunta [s/N] del launcher")
	}
	for _, doc := range []string{readme, inst} {
		if !strings.Contains(doc, "make install DEV=1") || !strings.Contains(doc, "auto-update") {
			t.Error("README y docs/installation.md deben explicar make install DEV=1 y auto-update")
		}
	}
	unreleased := changelog[strings.Index(changelog, "## [Unreleased]"):strings.Index(changelog, "## [v1.42.0]")]
	if !strings.Contains(unreleased, "HCD-109") {
		t.Error("CHANGELOG [Unreleased] no recoge HCD-109")
	}
	for _, cmd := range []string{"auto-update", "check-downgrade", "--allow-downgrade", "version [--verbose]"} {
		if !strings.Contains(main, cmd) {
			t.Errorf("la ayuda no documenta %s", cmd)
		}
	}
}

// HCD-109, tarea 2: update reenvía --allow-downgrade al install relanzado.
func TestHCD109AllowDowngradeForwarded(t *testing.T) {
	args := strings.Join(installFlagsToArgs(installer.InstallFlags{AllowDowngrade: true}), " ")
	if !strings.Contains(args, "--allow-downgrade") {
		t.Fatalf("update no reenvía --allow-downgrade: %q", args)
	}
}
