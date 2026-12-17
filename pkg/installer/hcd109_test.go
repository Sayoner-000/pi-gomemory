package installer

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"os"
	"path/filepath"
	"strings"
	"sync/atomic"
	"testing"
	"time"
)

// hcd109Probe simula un componente: current fijo, latest con contador de
// consultas y un comando de actualización que deja constancia en marker.
func hcd109Probe(name, current, latest, marker string, calls *int32) DepProbe {
	return DepProbe{
		Name:    name,
		Current: func(context.Context) (string, error) { return current, nil },
		Latest: func(context.Context) (string, error) {
			atomic.AddInt32(calls, 1)
			return latest, nil
		},
		Update: []string{"sh", "-c", `printf '%s' "${PI_GOMEMORY_SYNC_YES:-}" > "` + marker + `"`},
	}
}

// HCD-109, tarea 7: auto-update instala sin preguntar lo desactualizado, de forma
// no interactiva, y consulta la red como mucho una vez por hora.
func TestHCD109AutoUpdateInstallsOutdated(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	t.Setenv("PI_GOMEMORY_SYNC_YES", "")
	dir := t.TempDir()
	cache := filepath.Join(dir, "deps.json")
	marker := filepath.Join(dir, "ran")
	var calls int32
	probes := []DepProbe{hcd109Probe("fake", "1.0.0", "1.1.0", marker, &calls)}
	var out, errb bytes.Buffer
	now := time.Now()
	if code := RunAutoUpdate(probes, cache, now, &out, &errb); code != 0 {
		t.Fatalf("código %d\n%s%s", code, out.String(), errb.String())
	}
	got, err := os.ReadFile(marker)
	if err != nil || string(got) != "1" {
		t.Fatalf("no se ejecutó la actualización no interactiva (PI_GOMEMORY_SYNC_YES=%q, %v)", got, err)
	}
	// Segundo arranque dentro de la hora: sin consulta en red.
	_ = os.Remove(marker)
	probes = []DepProbe{hcd109Probe("fake", "1.1.0", "1.1.0", marker, &calls)}
	RunAutoUpdate(probes, cache, now.Add(10*time.Minute), &out, &errb)
	RunAutoUpdate(probes, cache, now.Add(20*time.Minute), &out, &errb)
	if n := atomic.LoadInt32(&calls); n > 2 {
		t.Fatalf("consultó la red %d veces en menos de una hora", n)
	}
}

// Con PI_GOMEMORY_NO_UPDATE_CHECK no consulta ni instala.
func TestHCD109AutoUpdateDisabled(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "1")
	dir := t.TempDir()
	var calls int32
	marker := filepath.Join(dir, "ran")
	probes := []DepProbe{hcd109Probe("fake", "1.0.0", "1.1.0", marker, &calls)}
	var out, errb bytes.Buffer
	if code := RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb); code != 0 || calls != 0 {
		t.Fatalf("desactivado: código %d, consultas %d", code, calls)
	}
	if _, err := os.Stat(marker); err == nil {
		t.Fatal("desactivado: no debe actualizar")
	}
}

// Una red lenta no retiene el arranque más allá del timeout corto.
func TestHCD109AutoUpdateTimeout(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	prev := autoUpdateProbeTimeout
	autoUpdateProbeTimeout = 200 * time.Millisecond
	t.Cleanup(func() { autoUpdateProbeTimeout = prev })
	slow := DepProbe{
		Name:    "lento",
		Current: func(context.Context) (string, error) { return "1.0.0", nil },
		Latest: func(ctx context.Context) (string, error) {
			<-ctx.Done()
			return "", ctx.Err()
		},
	}
	var out, errb bytes.Buffer
	start := time.Now()
	code := RunAutoUpdate([]DepProbe{slow}, filepath.Join(t.TempDir(), "deps.json"), time.Now(), &out, &errb)
	if code != 0 || time.Since(start) > 2*time.Second {
		t.Fatalf("sin red debe abrir Pi enseguida: código %d tras %v", code, time.Since(start))
	}
}

// Un build local se reemplaza por la release oficial al arrancar.
func TestHCD109AutoUpdateReplacesLocalBuild(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	prevB := BuildSource
	BuildSource = "local"
	t.Cleanup(func() { BuildSource = prevB })
	var selfCalls int
	prevSelf := autoUpdateSelf
	autoUpdateSelf = func(_, _ io.Writer) error { selfCalls++; return nil }
	t.Cleanup(func() { autoUpdateSelf = prevSelf })
	var calls int32
	dir := t.TempDir()
	probes := []DepProbe{hcd109Probe("fake", "1.0.0", "1.0.0", filepath.Join(dir, "m"), &calls)}
	var out, errb bytes.Buffer
	RunAutoUpdate(probes, filepath.Join(dir, "deps.json"), time.Now(), &out, &errb)
	if selfCalls != 1 {
		t.Fatalf("un build local debe reemplazarse por la release: %d llamadas", selfCalls)
	}
}

// hcd109Opts prepara un HOME temporal con un manifiesto de la versión dada.
func hcd109Opts(t *testing.T, manifestVersion string) *Options {
	t.Helper()
	home := t.TempDir()
	opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent"), LocalBinDir: filepath.Join(home, ".local", "bin")}
	if manifestVersion != "" {
		data, _ := json.Marshal(Manifest{Version: manifestVersion, BinDir: opts.LocalBinDir, Files: map[string]string{}})
		if err := os.MkdirAll(filepath.Dir(ManifestPath(home)), 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.WriteFile(ManifestPath(home), data, 0o644); err != nil {
			t.Fatal(err)
		}
	}
	return opts
}

func hcd109SetVersion(t *testing.T, v string) {
	t.Helper()
	prev := Version
	Version = v
	t.Cleanup(func() { Version = prev })
}

// HCD-109, tarea 1: un install más viejo que lo instalado se bloquea sin tocar nada.
func TestHCD109DowngradeBlocksOlderInstall(t *testing.T) {
	for _, running := range []string{"v1.40.0", "v1.40.0-3-gabc1234"} {
		opts := hcd109Opts(t, "v1.42.0")
		before, _ := os.ReadFile(ManifestPath(opts.HomeDir))
		hcd109SetVersion(t, running)
		err := InstallAllWithFlags(os.DirFS(t.TempDir()), opts, InstallFlags{Yes: true})
		if err == nil || !strings.Contains(err.Error(), "vuelta atrás") {
			t.Fatalf("%s sobre v1.42.0: quiero error de vuelta atrás, obtuve %v", running, err)
		}
		after, _ := os.ReadFile(ManifestPath(opts.HomeDir))
		if string(before) != string(after) {
			t.Fatalf("%s: el manifiesto cambió pese al bloqueo", running)
		}
	}
}

// El binario instalado también cuenta aunque falte el manifiesto.
func TestHCD109DowngradeReadsInstalledBinary(t *testing.T) {
	opts := hcd109Opts(t, "")
	if err := os.MkdirAll(opts.LocalBinDir, 0o755); err != nil {
		t.Fatal(err)
	}
	bin := filepath.Join(opts.LocalBinDir, "pi-gomemory-setup")
	if err := os.WriteFile(bin, []byte("#!/bin/sh\necho v1.42.0\n"), 0o755); err != nil {
		t.Fatal(err)
	}
	if err := CheckDowngrade(opts, "v1.40.0", false); err == nil || !strings.Contains(err.Error(), "v1.42.0") {
		t.Fatalf("quiero bloqueo frente al binario v1.42.0, obtuve %v", err)
	}
}

// Igual, más nueva o no comparable ("dev") no se bloquea.
func TestHCD109DowngradeAllowsSameOrNewer(t *testing.T) {
	for _, running := range []string{"v1.42.0", "v1.43.0", "dev"} {
		opts := hcd109Opts(t, "v1.42.0")
		if err := CheckDowngrade(opts, running, false); err != nil {
			t.Fatalf("%s sobre v1.42.0 no debe bloquearse: %v", running, err)
		}
	}
}

// HCD-109, tarea 8: el launcher actualiza solo antes de abrir Pi, sin preguntar
// y sin la consulta en segundo plano; un fallo nunca impide abrir Pi.
func TestHCD109LauncherAutoUpdates(t *testing.T) {
	s := GenerateHarnessScript()
	call := "pi-gomemory-setup auto-update || true"
	if !strings.Contains(s, call) {
		t.Fatalf("el launcher no ejecuta %q", call)
	}
	if !strings.Contains(s, "! update_check_disabled") {
		t.Fatal("el launcher debe respetar PI_GOMEMORY_NO_UPDATE_CHECK")
	}
	if i, j := strings.Index(s, call), strings.Index(s, "PI_GOMEMORY_RUNNING_VERSION="); i < 0 || j < i {
		t.Fatal("auto-update debe correr antes de leer las versiones del banner")
	}
	for _, gone := range []string{"read -r -t 10", "¿Actualizar ahora?", "deps-refresh >/dev/null 2>&1 &"} {
		if strings.Contains(s, gone) {
			t.Fatalf("el launcher conserva el modelo anterior: %q", gone)
		}
	}
	main, err := os.ReadFile(filepath.Join("..", "..", "internal", "cli", "cli.go"))
	if err != nil || !strings.Contains(string(main), `case "auto-update":`) || !strings.Contains(string(main), "installer.RunAutoUpdate(") {
		t.Fatal("main no despacha auto-update a installer.RunAutoUpdate")
	}
}

// HCD-109, tarea 9: doctor compara binario, manifiesto y última release.
func TestHCD109DoctorVersionItem(t *testing.T) {
	writeLatest := func(opts *Options, latest string) {
		data, _ := json.Marshal(depsCache{CheckedAt: time.Now(), Deps: []DepState{{Name: "pi-gomemory", Current: Version, Latest: latest}}})
		_ = os.MkdirAll(opts.PiAgentDir, 0o755)
		_ = os.WriteFile(DefaultDepsCachePath(opts.PiAgentDir), data, 0o644)
	}
	prevB := BuildSource
	t.Cleanup(func() { BuildSource = prevB })
	for _, tc := range []struct {
		name, running, source, manifest, latest, status, detail string
	}{
		{"al día", "v1.42.0", "", "v1.42.0", "v1.42.0", "OK", "release oficial"},
		{"binario viejo", "v1.40.0", "", "v1.42.0", "v1.42.0", "FAIL", "v1.42.0"},
		{"release nueva", "v1.42.0", "", "v1.42.0", "v1.43.0", "WARN", "v1.43.0"},
		{"build local", "v1.42.0", "local", "v1.42.0", "v1.42.0", "WARN", "build local"},
	} {
		opts := hcd109Opts(t, tc.manifest)
		hcd109SetVersion(t, tc.running)
		BuildSource = tc.source
		writeLatest(opts, tc.latest)
		item := versionDoctorItem(opts)
		if item.Name != "Versión pi-gomemory" || item.Status != tc.status || !strings.Contains(item.Details, tc.detail) {
			t.Fatalf("%s: %+v", tc.name, item)
		}
	}
	src, _ := os.ReadFile("doctor.go")
	if !strings.Contains(string(src), "versionDoctorItem(opts)") {
		t.Fatal("RunDoctor no incluye el ítem de versión")
	}
}

// HCD-109, tarea 2: install acepta --allow-downgrade y entonces no bloquea.
func TestHCD109AllowDowngradeFlag(t *testing.T) {
	f, err := ParseInstallFlags([]string{"--allow-downgrade", "--yes"})
	if err != nil || !f.AllowDowngrade {
		t.Fatalf("--allow-downgrade no se interpretó: %+v %v", f, err)
	}
	opts := hcd109Opts(t, "v1.42.0")
	if err := CheckDowngrade(opts, "v1.40.0", f.AllowDowngrade); err != nil {
		t.Fatalf("con --allow-downgrade no debe bloquear: %v", err)
	}
}
