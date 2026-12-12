package main

import (
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

func TestUpdateResumesIncompleteInstall(t *testing.T) {
	for _, manifest := range []string{"ausente", "desfasado"} {
		t.Run(manifest, func(t *testing.T) {
			hcd109SetBuild(t, "v1.40.0", "")
			var downloads []string
			opts, deps, out := hcd109UpdateDeps(t, "v1.42.0", "v1.42.0", "v1.42.0", &downloads)
			binDir := filepath.Join(opts.HomeDir, "custom-bin")
			if manifest == "desfasado" {
				t.Setenv("PI_GOMEMORY_BIN_DIR", "")
				previous := *opts
				previous.LocalBinDir = binDir
				if err := installer.WriteManifest(&previous, "v1.40.0"); err != nil {
					t.Fatal(err)
				}
			}
			install := deps.run
			fail := errors.New("fallo de instalación simulado")
			attempts, syncs, skillChecks := 0, 0, 0
			deps.sync = func() error { syncs++; return nil }
			deps.skills = func() error { skillChecks++; return nil }
			deps.run = func(exe string, args, env []string) error {
				attempts++
				if manifest == "desfasado" && !strings.Contains(strings.Join(env, "\n"), "PI_GOMEMORY_BIN_DIR="+binDir) {
					t.Fatal("no se respetó bin_dir del manifiesto")
				}
				if attempts == 1 {
					return fail
				}
				return install(exe, args, env)
			}
			if err := runUpdateWith(opts, deps); !errors.Is(err, fail) || len(downloads) != 1 {
				t.Fatalf("esperaba un fallo tras la descarga: %v, %v", err, downloads)
			}
			// La segunda invocación ya usa el binario oficial que se reemplazó.
			hcd109SetBuild(t, "v1.42.0", "")
			out.Reset()
			if err := runUpdateWith(opts, deps); err != nil {
				t.Fatal(err)
			}
			if attempts != 2 || len(downloads) != 1 || syncs != 0 || skillChecks != 0 || !strings.Contains(out.String(), "Resumen del update:") {
				t.Fatalf("reintento sin reparar o verificar: installs=%d downloads=%v syncs=%d skills=%d\n%s", attempts, downloads, syncs, skillChecks, out)
			}
			m, err := installer.ReadManifest(opts.HomeDir)
			if err != nil || m == nil || m.Version != "v1.42.0" {
				t.Fatalf("manifiesto sin reparar: %v, %v", m, err)
			}
			if err := runUpdateWith(opts, deps); err != nil || attempts != 2 || syncs != 1 || skillChecks != 1 {
				t.Fatalf("una instalación sana debe reconciliar sin reinstalar: installs=%d syncs=%d skills=%d err=%v", attempts, syncs, skillChecks, err)
			}
			if err := os.WriteFile(installer.ManifestPath(opts.HomeDir), []byte("{"), 0600); err != nil {
				t.Fatal(err)
			}
			if err := runUpdateWith(opts, deps); err == nil || attempts != 2 || syncs != 1 {
				t.Fatalf("un manifiesto ilegible debe devolver error sin reinstalar: installs=%d syncs=%d err=%v", attempts, syncs, err)
			}
		})
	}
}
