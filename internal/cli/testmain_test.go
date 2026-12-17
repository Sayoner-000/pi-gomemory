package cli

import (
	"fmt"
	"os"
	"path/filepath"
	"testing"
)

// Las pruebas leen archivos del repositorio (Makefile, install.sh, docs, CI) y
// compilan el binario con `go build .`, así que se ejecutan desde la raíz.
// EmbeddedAssets lo rellena main en producción; aquí se leen las mismas
// carpetas desde disco.
func TestMain(m *testing.M) {
	root, err := filepath.Abs(filepath.Join("..", ".."))
	if err == nil {
		err = os.Chdir(root)
	}
	if err != nil {
		fmt.Fprintln(os.Stderr, "no se pudo situar las pruebas en la raíz del repositorio:", err)
		os.Exit(1)
	}
	EmbeddedAssets = os.DirFS(root)
	os.Exit(m.Run())
}
