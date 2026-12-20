package cli

import (
	"bytes"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"io/fs"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"

	"pi-gomemory/pkg/installer"
)

func TestHCD095SkillsSyncCLI(t *testing.T) {
	home := t.TempDir()
	opts := &installer.Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
	var out, errOut bytes.Buffer
	run := func(args ...string) int {
		out.Reset()
		errOut.Reset()
		return runSkillsSync(opts, "skills-sync", args, &out, &errOut)
	}
	if code := run("--check"); code != 10 {
		t.Fatalf("missing: %d %s", code, errOut.String())
	}
	if code := run(); code != 0 {
		t.Fatalf("sync: %d %s", code, errOut.String())
	}
	if code := run("--check"); code != 0 {
		t.Fatalf("synced: %d %s", code, errOut.String())
	}
	path := filepath.Join(home, ".claude", "skills", "hcd-verify")
	if err := os.MkdirAll(path, 0755); err != nil {
		t.Fatal(err)
	}
	raw := []byte("legitimate mem\n")
	sum := sha256.Sum256(raw)
	mark, _ := json.Marshal(map[string]any{"schema": 1, "skill": "hcd-verify", "mem_version": "2.65.0", "sha256": hex.EncodeToString(sum[:])})
	if err := os.WriteFile(filepath.Join(path, "SKILL.md"), raw, 0644); err != nil {
		t.Fatal(err)
	}
	if err := os.WriteFile(filepath.Join(path, ".gomemory-skill.json"), mark, 0644); err != nil {
		t.Fatal(err)
	}
	if code := run("--check"); code != 10 {
		t.Fatalf("new source: %d", code)
	}
	if code := run(); code != 0 {
		t.Fatalf("sync source: %d", code)
	}
	dst := filepath.Join(home, ".pi-gomemory", "skills", "hcd-verify", "SKILL.md")
	got, _ := os.ReadFile(dst)
	if !bytes.Equal(got, raw) {
		t.Fatal("did not copy intact mem")
	}
	if err := os.WriteFile(dst, []byte("my edit"), 0644); err != nil {
		t.Fatal(err)
	}
	if code := run("--check"); code != 10 {
		t.Fatalf("edited: %d", code)
	}
	if code := run("--restore", "hcd-verify"); code != 0 {
		t.Fatalf("restore: %d %s", code, errOut.String())
	}
	got, _ = os.ReadFile(dst)
	if !bytes.Equal(got, raw) {
		t.Fatal("restore wrong source")
	}
}

func TestHCD095EmbeddedProvenance(t *testing.T) {
	b, err := fs.ReadFile(EmbeddedAssets, "skills/provenance.json")
	if err != nil {
		t.Fatal(err)
	}
	var meta struct {
		Schema  int    `json:"schema"`
		Tag     string `json:"tag"`
		Version string `json:"mem_version"`
		Skills  map[string]struct {
			Hash   string `json:"sha256"`
			Source string `json:"source"`
		} `json:"skills"`
	}
	if err := json.Unmarshal(b, &meta); err != nil || meta.Schema != 1 {
		t.Fatalf("manifest: %v", err)
	}
	entries, _ := fs.ReadDir(EmbeddedAssets, "skills")
	count := 0
	for _, e := range entries {
		if !e.IsDir() {
			continue
		}
		count++
		raw, err := fs.ReadFile(EmbeddedAssets, "skills/"+e.Name()+"/SKILL.md")
		if err != nil {
			t.Fatal(err)
		}
		sum := sha256.Sum256(raw)
		if meta.Skills[e.Name()].Hash != hex.EncodeToString(sum[:]) {
			t.Fatalf("hash missing/stale: %s", e.Name())
		}
	}
	if len(meta.Skills) != count {
		t.Fatal("manifest inventory differs")
	}
	if meta.Tag != "v2.75.0" {
		t.Fatalf("provenance tag = %q, want v2.75.0", meta.Tag)
	}
	if _, ok := meta.Skills["hcd-fusion"]; !ok {
		t.Fatal("hcd-fusion missing from embedded skills (gomemory v2.75.0, HCD-120)")
	}
	synthesized := map[string]bool{
		"atomic-decomposition": true,
		"constitution":         true,
	}
	for name, entry := range meta.Skills {
		if !synthesized[name] && entry.Source == "" {
			t.Fatalf("canonical skill %s missing source in %s", name, meta.Tag)
		}
	}
	gomemoryRepo := filepath.Join("..", "gomemory")
	_, hasGomemoryRepo := os.Stat(filepath.Join(gomemoryRepo, ".git"))
	if meta.Version != "" || hasGomemoryRepo == nil {
		for name, entry := range meta.Skills {
			if entry.Source == "" {
				continue
			}
			raw, err := exec.Command("git", "-C", gomemoryRepo, "show", "refs/tags/"+meta.Tag+":"+entry.Source).Output()
			if err != nil {
				t.Fatalf("tag evidence %s: %v", name, err)
			}
			sum := sha256.Sum256(raw)
			if hex.EncodeToString(sum[:]) != entry.Hash {
				t.Fatalf("not identical to tag %s: %s", meta.Tag, name)
			}
		}
	}
	for skillPath, markers := range map[string][]string{
		"skills/hcd/SKILL.md":                  {"hcd_git_flow=off", "--from-plan", "/hcd-fusion"},
		"skills/hcd-approve/SKILL.md":          {"--recheck", "splash_recheck_only"},
		"skills/hcd-close/SKILL.md":            {"hcd_git_flow=off", "gitlab-release", "## Fusión"},
		"skills/hcd-verify/SKILL.md":           {"/hcd-fusion"},
		"skills/hcd-fusion/SKILL.md":           {"mem hcd impact --cycles --json", "## Fusión", "HCD-QUALITY"},
		"skills/atomic-decomposition/SKILL.md": {"--from-plan"},
	} {
		raw, err := fs.ReadFile(EmbeddedAssets, skillPath)
		if err != nil {
			t.Fatalf("read %s: %v", skillPath, err)
		}
		for _, want := range markers {
			if !strings.Contains(string(raw), want) {
				t.Fatalf("%s missing v2.75.0 marker %q", skillPath, want)
			}
		}
	}
	assets := fstest.MapFS{"skills/test/SKILL.md": {Data: []byte("test")}}
	sum := sha256.Sum256([]byte("test"))
	manifest := map[string]any{"schema": 1, "tag": "v2.64.0", "mem_version": "2.64.0", "skills": map[string]any{"test": map[string]string{"sha256": hex.EncodeToString(sum[:]), "source": "infrastructure/templates/test/SKILL.md"}}}
	raw, _ := json.Marshal(manifest)
	assets["skills/provenance.json"] = &fstest.MapFile{Data: raw}
	if got := installer.EmbeddedSkillsVersion(assets); got != "2.64.0" {
		t.Fatalf("known snapshot: %q", got)
	}
	assets["skills/test/SKILL.md"] = &fstest.MapFile{Data: []byte("edited")}
	if got := installer.EmbeddedSkillsVersion(assets); got != "" {
		t.Fatalf("stale manifest trusted: %q", got)
	}
}
