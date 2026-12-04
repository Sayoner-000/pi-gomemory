package installer

import (
	"fmt"
	"os"
	"path/filepath"
	"runtime"
	"strings"
	"testing"
)

func TestDoctorCodeGraphIndex(t *testing.T) {
	if runtime.GOOS == "windows" {
		t.Skip("requiere /bin/sh")
	}
	for _, tc := range []struct {
		name, response, status, detail string
		exitCode                       int
		lite                           bool
	}{
		{name: "vigente", response: `{"initialized":true}`, status: "OK", detail: "al día"},
		{name: "ausente", response: `{"initialized":false}`, exitCode: 1, status: "WARN", detail: "no inicializado"},
		{name: "desfasado", response: `{"initialized":true,"pendingChanges":{"modified":1}}`, exitCode: 1, status: "WARN", detail: "desfasado o incompleto"},
		{name: "CLI antigua", response: `error: unknown option '--strict'`, exitCode: 1, status: "WARN", detail: "no se pudo verificar"},
		{name: "JSON sin estado", response: `{}`, status: "WARN", detail: "no se pudo verificar"},
		{name: "error inesperado", response: `{"initialized":true}`, exitCode: 2, status: "WARN", detail: "no se pudo verificar"},
		{name: "lite", lite: true, status: "INFO", detail: "modo lite"},
	} {
		t.Run(tc.name, func(t *testing.T) {
			opts := sandbox(t)
			project := t.TempDir()
			t.Chdir(project)
			t.Setenv("PATH", opts.LocalBinDir)
			t.Setenv("CODEGRAPH_TEST_PROJECT", project)
			t.Setenv("CODEGRAPH_TEST_RESPONSE", tc.response)
			called := filepath.Join(t.TempDir(), "called")
			t.Setenv("CODEGRAPH_TEST_CALLED", called)
			if tc.lite {
				if err := writeLiteState(opts.HomeDir, liteState{Enabled: true}); err != nil {
					t.Fatal(err)
				}
			}
			if err := os.MkdirAll(opts.LocalBinDir, 0o755); err != nil {
				t.Fatal(err)
			}
			script := fmt.Sprintf(`#!/bin/sh
[ "$#" -eq 3 ] && [ "$1" = status ] && [ "$2" = --strict ] && [ "$3" = --json ] || exit 9
[ . -ef "$CODEGRAPH_TEST_PROJECT" ] || exit 9
: > "$CODEGRAPH_TEST_CALLED"
printf '%%s\n' "$CODEGRAPH_TEST_RESPONSE"
exit %d
`, tc.exitCode)
			if err := os.WriteFile(filepath.Join(opts.LocalBinDir, "codegraph"), []byte(script), 0o755); err != nil {
				t.Fatal(err)
			}
			for _, item := range RunDoctor(opts) {
				if item.Name != "Índice CodeGraph" {
					continue
				}
				if item.Status != tc.status || !strings.Contains(item.Details, tc.detail) {
					t.Errorf("diagnóstico = %+v; se esperaba %s que incluya %q", item, tc.status, tc.detail)
				}
				if _, err := os.Stat(called); tc.lite && !os.IsNotExist(err) || !tc.lite && err != nil {
					t.Errorf("llamada a CodeGraph inesperada o ausente (lite=%v): %v", tc.lite, err)
				}
				return
			}
			t.Fatal("doctor no informó el estado del índice CodeGraph")
		})
	}
}
