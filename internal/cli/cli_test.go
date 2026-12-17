package cli

import (
	"bytes"
	"io"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"

	"pi-gomemory/pkg/installer"
)

func TestInstallChildCmdMarksUpdate(t *testing.T) {
	cmd := installChildCmd("pi-gomemory-setup", []string{"PI_GOMEMORY_FROM_UPDATE=0"})
	if got := strings.Join(cmd.Environ(), "\n"); !strings.Contains(got, "PI_GOMEMORY_FROM_UPDATE=1") {
		t.Fatalf("el proceso hijo de update no quedó marcado como actualización: %q", got)
	}
}

// HCD-084: update ya al día también revisa las skills externas.
func TestHCD084UpdateRunsSkills(t *testing.T) {
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) {
		_, _ = w.Write([]byte(`{"tag_name":"v0.0.1"}`))
	}))
	defer srv.Close()
	var calls []string
	var out bytes.Buffer
	d := updateDeps{
		apiURL: srv.URL,
		sync:   func() error { calls = append(calls, "sync"); return nil },
		skills: func() error { calls = append(calls, "skills"); return nil },
		out:    &out,
	}
	if err := runUpdateWith(&installer.Options{HomeDir: t.TempDir()}, d); err != nil {
		t.Fatal(err)
	}
	if strings.Join(calls, ",") != "sync,skills" {
		t.Fatalf("update al día llamó %v, quiero sync y después skills", calls)
	}
}

// HCD-084: el binario expone skills-update.
func TestHCD084SkillsUpdateCommand(t *testing.T) {
	src, err := os.ReadFile("internal/cli/cli.go")
	if err != nil {
		t.Fatal(err)
	}
	if !strings.Contains(string(src), `case "skills-update":`) || !strings.Contains(string(src), "installer.RunSkillsUpdate(EmbeddedAssets, opts, os.Args[2:]") {
		t.Fatal("main no despacha skills-update a installer.RunSkillsUpdate")
	}
}

// HCD-084: la ayuda documenta skills-update y las skills externas.
func TestHCD084Help(t *testing.T) {
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	old := os.Stdout
	os.Stdout = w
	printHelp()
	os.Stdout = old
	_ = w.Close()
	data, _ := io.ReadAll(r)
	help := string(data)
	for _, want := range []string{"skills-update", "--if-due", "impeccable", "frontend-design", "playwright-cli", "gitlab-release"} {
		if !strings.Contains(help, want) {
			t.Fatalf("la ayuda no menciona %q", want)
		}
	}
}

// HCD-102: la ayuda y docs/usage.md describen plugin como retirada de
// pi-cc-extensions (HCD-097) y listan los motores render-* (HCD-098).
func TestHCD102Help(t *testing.T) {
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	old := os.Stdout
	os.Stdout = w
	printHelp()
	os.Stdout = old
	_ = w.Close()
	data, _ := io.ReadAll(r)
	help := string(data)
	usage, err := os.ReadFile("docs/usage.md")
	if err != nil {
		t.Fatal(err)
	}
	for name, text := range map[string]string{"la ayuda": help, "docs/usage.md": string(usage)} {
		if strings.Contains(text, "Configura pi-cc-extensions") {
			t.Errorf("%s aún dice que plugin configura pi-cc-extensions", name)
		}
		if !strings.Contains(text, "Retira pi-cc-extensions") {
			t.Errorf("%s debe decir que plugin retira pi-cc-extensions", name)
		}
		for _, want := range []string{"render-context", "render-diff", "render-mermaid"} {
			if !strings.Contains(text, want) {
				t.Errorf("%s no lista %s", name, want)
			}
		}
	}
}

// HCD-085: el CLI ya no consulta la cuota de Antigravity ni configura
// pi-antigravity; ni la ayuda ni el despacho lo mencionan.
func TestHCD085UsageCommandRemoved(t *testing.T) {
	src, err := os.ReadFile("internal/cli/cli.go")
	if err != nil {
		t.Fatal(err)
	}
	for _, gone := range []string{`case "usage"`, `"quota"`, `"antigravity.usage"`, "FetchQuotaSummary", "FetchAndFormatUsage", "InstallAntigravityPlugin"} {
		if strings.Contains(string(src), gone) {
			t.Errorf("internal/cli/cli.go aún contiene %q", gone)
		}
	}
	r, w, err := os.Pipe()
	if err != nil {
		t.Fatal(err)
	}
	old := os.Stdout
	os.Stdout = w
	printHelp()
	os.Stdout = old
	_ = w.Close()
	data, _ := io.ReadAll(r)
	help := strings.ToLower(string(data))
	for _, gone := range []string{"antigravity", "google ai pro", "pi-gomemory-setup usage "} {
		if strings.Contains(help, gone) {
			t.Errorf("la ayuda aún menciona %q", gone)
		}
	}
}
