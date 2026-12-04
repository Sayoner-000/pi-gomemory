package installer

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

func TestProfileExportAllowlist(t *testing.T) {
	opts := sandbox(t)
	settings := filepath.Join(opts.PiAgentDir, "settings.json")
	writeFile(t, settings, `{"theme":"gomemory","hideThinkingBlock":false,"apiKey":"secret-example","env":{"TOKEN":"secret-example"},"defaultTools":["+codemode","private-command"],"model":"private-model"}`)
	target := filepath.Join(opts.HomeDir, ".claude", "skills", "local-skill")
	writeFile(t, filepath.Join(target, "SKILL.md"), "private linked content")
	if _, err := SyncSkillRepo(repoAssets(t), opts.HomeDir); err != nil {
		t.Fatal(err)
	}
	// La configuración enlazada pertenece a la persona, no al harness.
	private := filepath.Join(opts.HomeDir, "private.json")
	writeFile(t, private, "secret-example")
	foreign := filepath.Join(SkillRepoDir(opts.HomeDir), "foreign")
	if err := os.Symlink(private, foreign); err != nil {
		t.Fatal(err)
	}
	outside := t.TempDir()
	writeFile(t, filepath.Join(outside, "SKILL.md"), "outside")
	escape := filepath.Join(opts.HomeDir, ".claude", "skills", "escape")
	if err := os.Symlink(outside, escape); err != nil {
		t.Fatal(err)
	}
	if _, err := SyncSkillRepo(repoAssets(t), opts.HomeDir); err != nil {
		t.Fatal(err)
	}
	var out, errOut bytes.Buffer
	if code := RunProfile(opts, []string{"export"}, nil, &out, &errOut); code != 0 {
		t.Fatalf("%d %s", code, errOut.String())
	}
	s := out.String()
	for _, bad := range []string{"secret-example", "private linked content", "private-model", "private-command", "foreign", "escape", opts.HomeDir, outside} {
		if strings.Contains(s, bad) {
			t.Fatalf("exportó dato no permitido %q", bad)
		}
	}
	var p struct {
		Version     int                             `json:"version"`
		Preferences map[string]json.RawMessage      `json:"preferences"`
		Links       []struct{ Path, Target string } `json:"links"`
	}
	if err := json.Unmarshal(out.Bytes(), &p); err != nil {
		t.Fatal(err)
	}
	if p.Version != 1 || len(p.Preferences) != 2 || string(p.Preferences["hideThinkingBlock"]) != "false" || len(p.Links) != 1 {
		t.Fatalf("perfil inesperado: %s", s)
	}
	if p.Links[0].Path != ".pi-gomemory/skills/local-skill" || p.Links[0].Target != ".claude/skills/local-skill" {
		t.Fatal(p.Links)
	}
	if readFile(t, settings) != `{"theme":"gomemory","hideThinkingBlock":false,"apiKey":"secret-example","env":{"TOKEN":"secret-example"},"defaultTools":["+codemode","private-command"],"model":"private-model"}` {
		t.Fatal("export modificó settings")
	}
}
