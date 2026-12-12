package installer

import (
	"os"
	"testing"
)

// Ayudantes compartidos por los tests de extensiones; vivían en
// hcd020_tdd_real_test.go hasta que HCD-085 retiró /tdd.

// writeExec escribe un ejecutable de shell (comando falso en PATH).
func writeExec(t *testing.T, path, body string) {
	t.Helper()
	writeFile(t, path, "#!/bin/sh\n"+body+"\n")
	if err := os.Chmod(path, 0755); err != nil {
		t.Fatal(err)
	}
}
