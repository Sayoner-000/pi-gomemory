package main

import (
	"bytes"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

func TestHCD136RunDoctorCmdFlagsAndExitCodes(t *testing.T) {
	t.Run("--only= vacío devuelve código 2 y no remedia todo (fail-closed)", func(t *testing.T) {
		home := t.TempDir()
		opts := &installer.Options{
			HomeDir:     home,
			PiAgentDir:  filepath.Join(home, ".pi", "agent"),
			LocalBinDir: filepath.Join(home, ".local", "bin"),
		}
		var out, errOut bytes.Buffer
		code := runDoctorCmd(opts, []string{"--fix", "--only="}, &out, &errOut)
		if code != 2 {
			t.Fatalf("esperaba exit code 2 para --only= vacío, obtuve %d (out=%q err=%q)", code, out.String(), errOut.String())
		}
		if !strings.Contains(errOut.String(), "--only") {
			t.Fatalf("esperaba mensaje mencionando --only, obtuve %q", errOut.String())
		}
	})

	t.Run("doctor --fix devuelve código 1 cuando el re-diagnóstico mantiene FAIL", func(t *testing.T) {
		home := t.TempDir()
		// Sin binarios en PATH ni instalación, RunDoctor reporta FAIL en binarios obligatorios;
		// filtrando por skills no se arreglan los binarios y el re-diagnóstico mantiene FAIL.
		t.Setenv("PATH", t.TempDir())
		opts := &installer.Options{
			HomeDir:     home,
			PiAgentDir:  filepath.Join(home, ".pi", "agent"),
			LocalBinDir: filepath.Join(home, ".local", "bin"),
		}
		var out, errOut bytes.Buffer
		code := runDoctorCmd(opts, []string{"--fix", "--only=skills", "--json"}, &out, &errOut)
		if code == 0 {
			t.Fatalf("esperaba código != 0 cuando el re-diagnóstico mantiene FAIL; out=%s", out.String())
		}
	})

	t.Run("P2/N-01: doctor --fix sin --json escribe remediaciones y re-diagnóstico en el io.Writer inyectado", func(t *testing.T) {
		home := t.TempDir()
		t.Setenv("PATH", t.TempDir())
		repoDir := installer.SkillRepoDir(home)
		if err := os.MkdirAll(repoDir, 0o755); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(filepath.Join(home, "no-existe"), filepath.Join(repoDir, "roto")); err != nil {
			t.Fatal(err)
		}
		opts := &installer.Options{
			HomeDir:     home,
			PiAgentDir:  filepath.Join(home, ".pi", "agent"),
			LocalBinDir: filepath.Join(home, ".local", "bin"),
		}
		var out, errOut bytes.Buffer
		_ = runDoctorCmd(opts, []string{"--fix", "--only=skills"}, &out, &errOut)
		got := out.String()
		if !strings.Contains(got, "Remediaciones aplicadas") {
			t.Fatalf("faltan remediaciones en el buffer inyectado:\n%s", got)
		}
		if !strings.Contains(got, "DIAGNÓSTICO DEL HARNESS PI-GOMEMORY") {
			t.Fatalf("falta el re-diagnóstico en el buffer inyectado (N-01):\n%s", got)
		}
	})
}
