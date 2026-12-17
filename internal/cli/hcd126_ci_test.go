package cli

import (
	"os"
	"regexp"
	"strings"
	"testing"
)

// TestHCD126CIWorkflow comprueba la estructura del workflow de CI (H-07) sin
// dependencias de YAML: acciones fijadas por SHA, permisos de solo lectura,
// disparadores, matriz y comandos que eligió la persona.
func TestHCD126CIWorkflow(t *testing.T) {
	raw, err := os.ReadFile(".github/workflows/ci.yml")
	if err != nil {
		t.Fatalf("falta el workflow de CI: %v", err)
	}
	wf := string(raw)

	uses := regexp.MustCompile(`(?m)^\s*(?:-\s*)?uses:\s*(\S+)`).FindAllStringSubmatch(wf, -1)
	if len(uses) == 0 {
		t.Fatal("el workflow no usa ninguna acción")
	}
	pinned := regexp.MustCompile(`^[\w.-]+/[\w.-]+@[0-9a-f]{40}$`)
	for _, u := range uses {
		if !pinned.MatchString(u[1]) {
			t.Errorf("acción sin fijar por SHA de commit: %s", u[1])
		}
	}

	for _, want := range []string{
		"pull_request:",
		"push:",
		"branches: [main]",
		"permissions:\n  contents: read",
		"concurrency:",
		"cancel-in-progress: true",
		"persist-credentials: false",
		"os: [ubuntu-latest]",
		"CGO_ENABLED=0 GOOS=linux GOARCH=arm64 go build ./...",
		// darwin se compila en cruzado, como en gomemory: basta con que compile.
		"CGO_ENABLED=0 GOOS=darwin GOARCH=arm64 go build ./...",
		"CGO_ENABLED=0 GOOS=darwin GOARCH=amd64 go build ./...",
		"go-version-file: go.mod",
		"node-version: 24",
		"go vet ./...",
		"go test -race ./...",
		"golang.org/x/vuln/cmd/govulncheck@v1.11.0",
		"govulncheck ./...",
		"github.com/zricethezav/gitleaks/v8@v8.30.1",
		"gitleaks git",
		"fetch-depth: 0",
	} {
		if !strings.Contains(wf, want) {
			t.Errorf("al workflow le falta %q", want)
		}
	}
	// Las pruebas corren en Linux; macOS se compila en cruzado, sin runners de macOS.
	for _, banned := range []string{"pull_request_target", "write-all", "contents: write", "secrets.", "macos-"} {
		if strings.Contains(wf, banned) {
			t.Errorf("el workflow no debe usar %q", banned)
		}
	}
}
