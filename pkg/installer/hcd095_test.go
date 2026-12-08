package installer

import (
	"encoding/json"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"testing/fstest"
)

func hcd095Mark(t *testing.T, dir, name, version, body string) {
	t.Helper()
	hcd073Write(t, filepath.Join(dir, "SKILL.md"), body)
	b, err := json.Marshal(map[string]any{"schema": 1, "skill": name, "mem_version": version, "sha256": contentHash([]byte(body))})
	if err != nil {
		t.Fatal(err)
	}
	hcd073Write(t, filepath.Join(dir, ".gomemory-skill.json"), string(b)+"\n")
}

func hcd095Assets(version string) fstest.MapFS {
	assets := hcd073Assets()
	hashes := map[string]any{}
	for path, file := range assets {
		name := strings.Split(path, "/")[1]
		hashes[name] = map[string]string{"sha256": contentHash(file.Data), "source": "infrastructure/templates/hcd/" + name + "/SKILL.md"}
	}
	raw, _ := json.Marshal(map[string]any{"schema": 1, "tag": "v" + version, "mem_version": version, "skills": hashes})
	assets["skills/provenance.json"] = &fstest.MapFile{Data: raw}
	return assets
}

func hcd095WriteMem(t *testing.T, path, body string) {
	t.Helper()
	hcd095Mark(t, filepath.Dir(path), filepath.Base(filepath.Dir(path)), "2.64.0", body)
}

func TestHCD095Sync(t *testing.T) {
	home := t.TempDir()
	assets := hcd073Assets()
	repo := SkillRepoDir(home)
	source := filepath.Join(home, ".claude", "skills", "hcd-verify")
	hcd073Write(t, filepath.Join(source, "SKILL.md"), "unmarked homonym")
	if _, err := SyncSkillRepo(assets, home); err != nil {
		t.Fatal(err)
	}
	embedded := string(assets["skills/hcd-verify/SKILL.md"].Data)
	if got := hcd073Read(t, filepath.Join(repo, "hcd-verify", "SKILL.md")); got != embedded {
		t.Fatalf("unmarked won: %q", got)
	}
	hcd095Mark(t, source, "hcd-verify", "2.64.0", "legitimate")
	if drift, err := SkillRepoDrift(assets, home); err != nil || len(drift) != 1 {
		t.Fatalf("drift=%v err=%v", drift, err)
	}
	if _, err := SyncSkillRepo(assets, home); err != nil {
		t.Fatal(err)
	}
	// Editing the upstream invalidates its mark; check and doctor must both use embedded.
	hcd073Write(t, filepath.Join(source, "SKILL.md"), "edited upstream")
	if item := skillDriftItem(home, assets); item.Status != "WARN" {
		t.Fatalf("false OK: %+v", item)
	}
	hcd073Write(t, filepath.Join(repo, "hcd-verify", "SKILL.md"), "my Pi edition")
	if ed, err := SkillRepoEdited(assets, home); err != nil || len(ed) != 1 {
		t.Fatalf("edited=%v err=%v", ed, err)
	}
	if _, err := SyncSkillRepo(assets, home); err != nil {
		t.Fatal(err)
	}
	if got := hcd073Read(t, filepath.Join(repo, "hcd-verify", "SKILL.md")); got != "my Pi edition" {
		t.Fatal("overwrote edit")
	}
	opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
	if err := RestoreSkills(assets, opts, []string{"hcd-verify"}); err != nil {
		t.Fatal(err)
	}
	if got := hcd073Read(t, filepath.Join(repo, "hcd-verify", "SKILL.md")); got != embedded {
		t.Fatal("restore chose invalid source")
	}
	if got := hcd073Read(t, filepath.Join(source, "SKILL.md")); got != "edited upstream" {
		t.Fatal("upstream mutated")
	}
}

func TestHCD095Doctor(t *testing.T) {
	for _, tc := range []struct {
		name, copy, embedded, installed string
		update, setup, fallback         bool
	}{
		{"both", "2.60.0", "2.64.0", "2.65.0", true, true, false},
		{"update", "2.60.0", "2.64.0", "dev", true, false, false},
		{"setup", "2.60.0", "", "2.65.0", false, true, false},
		{"newer", "2.66.0", "2.64.0", "2.65.0", false, false, false},
		{"unknown", "dev", "2.64.0", "2.65.0", false, false, false},
		{"prerelease", "2.60.0-rc1", "2.64.0", "2.65.0", false, false, false},
		{"fallback", "", "2.64.0", "2.65.0", false, false, true},
	} {
		t.Run(tc.name, func(t *testing.T) {
			home := t.TempDir()
			assets := hcd095Assets(tc.embedded)
			if tc.copy != "" {
				for _, name := range []string{"hcd-verify", "hcd-close"} {
					hcd095Mark(t, filepath.Join(home, ".claude", "skills", name), name, tc.copy, "copy")
				}
			}
			item := skillSourcesItem(assets, home, tc.installed)
			if strings.Contains(item.Details, "mem update") != tc.update || strings.Contains(item.Details, "mem setup-mcp --scope global") != tc.setup {
				t.Fatalf("bad advice: %+v", item)
			}
			if tc.fallback && !strings.Contains(item.Details, "sin copia íntegra") {
				t.Fatalf("missing fallback: %+v", item)
			}
			if (tc.update || tc.setup) && item.Status != "WARN" {
				t.Fatalf("want WARN: %+v", item)
			}
		})
	}
	t.Run("installed-command", func(t *testing.T) {
		if _, err := exec.LookPath("sh"); err != nil {
			t.Skip(err)
		}
		bin := t.TempDir()
		path := filepath.Join(bin, "mem")
		hcd073Write(t, path, "#!/bin/sh\nprintf 'gomemory 2.65.0\\n'\n")
		if err := os.Chmod(path, 0755); err != nil {
			t.Fatal(err)
		}
		t.Setenv("PATH", bin)
		if got := installedMemSkillVersion(); got != "2.65.0" {
			t.Fatalf("version=%q", got)
		}
		hcd073Write(t, path, "#!/bin/sh\nexit 1\n")
		if got := installedMemSkillVersion(); got != "" {
			t.Fatalf("failed command version=%q", got)
		}
	})
}

func TestHCD095Reader(t *testing.T) {
	const body = "---\nname: hcd-verify\n---\noriginal\n"
	hash := contentHash([]byte(body))
	good := `{"schema":1,"skill":"hcd-verify","mem_version":"2.64.0","sha256":"` + hash + `"}`
	cases := []struct {
		name, mark string
		intact     bool
	}{
		{"valid", good, true},
		{"schema-missing", strings.Replace(good, `"schema":1,`, "", 1), false},
		{"schema-null", strings.Replace(good, `"schema":1`, `"schema":null`, 1), false},
		{"schema-bool", strings.Replace(good, `"schema":1`, `"schema":true`, 1), false},
		{"boundary-4096", good + strings.Repeat(" ", 4096-len(good)), true},
		{"unknown-field", strings.TrimSuffix(good, "}") + `,"future":true}`, true},
		{"schema-decimal", strings.Replace(good, `"schema":1`, `"schema":1.0`, 1), true},
		{"schema-exponent", strings.Replace(good, `"schema":1`, `"schema":1e0`, 1), true},
		{"schema-near-one", strings.Replace(good, `"schema":1`, `"schema":1.00000000000000001`, 1), false},
		{"string-schema", strings.Replace(good, `"schema":1`, `"schema":"1"`, 1), false},
		{"future-schema", strings.Replace(good, `"schema":1`, `"schema":2`, 1), false},
		{"wrong-name", strings.Replace(good, `"skill":"hcd-verify"`, `"skill":"other"`, 1), false},
		{"uppercase-hash", strings.Replace(good, hash, strings.ToUpper(hash), 1), false},
		{"wrong-hash", strings.Replace(good, hash, strings.Repeat("0", 64), 1), false},
		{"short-hash", strings.Replace(good, hash, "abcd", 1), false},
		{"numeric-hash", strings.Replace(good, `"`+hash+`"`, `1`, 1), false},
		{"no-version", strings.Replace(good, `"mem_version":"2.64.0",`, "", 1), true},
		{"empty-version", strings.Replace(good, "2.64.0", "", 1), true},
		{"numeric-version", strings.Replace(good, `"2.64.0"`, `264`, 1), true},
		{"null-version", strings.Replace(good, `"2.64.0"`, `null`, 1), true},
		{"missing", "", false}, {"null", "null", false}, {"array", "[]", false},
		{"trailing", good + "{}", false}, {"oversize", good + strings.Repeat(" ", 4097), false},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			home := t.TempDir()
			dir := filepath.Join(home, ".claude", "skills", "hcd-verify")
			hcd073Write(t, filepath.Join(dir, "SKILL.md"), body)
			if tc.mark != "" {
				hcd073Write(t, filepath.Join(dir, ".gomemory-skill.json"), tc.mark)
			}
			got, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify")
			if ok != tc.intact || ok && string(got) != body {
				t.Fatalf("intact=%v want %v content=%q", ok, tc.intact, got)
			}
		})
	}
	t.Run("gitlab-release", func(t *testing.T) {
		home := t.TempDir()
		hcd095Mark(t, filepath.Join(home, ".claude", "skills", releaseSkillName), releaseSkillName, "2.68.0", releaseFixture)
		if got, ok := memSkillContent(home, SkillRepoDir(home), releaseSkillName); !ok || string(got) != releaseFixture {
			t.Fatal("se excluyó una copia de release con marca íntegra de mem")
		}
	})
	t.Run("unreadable", func(t *testing.T) {
		home := t.TempDir()
		dir := filepath.Join(home, ".claude", "skills", "hcd-verify")
		hcd095Mark(t, dir, "hcd-verify", "2.64.0", body)
		mark := filepath.Join(dir, ".gomemory-skill.json")
		if err := os.Chmod(mark, 0); err != nil {
			t.Fatal(err)
		}
		t.Cleanup(func() { _ = os.Chmod(mark, 0644) })
		if _, err := os.ReadFile(mark); err == nil {
			t.Skip("current user can read mode 000")
		}
		if _, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify"); ok {
			t.Fatal("unreadable accepted")
		}
	})
	t.Run("edited", func(t *testing.T) {
		home := t.TempDir()
		dir := filepath.Join(home, ".claude", "skills", "hcd-verify")
		hcd095Mark(t, dir, "hcd-verify", "2.64.0", body)
		hcd073Write(t, filepath.Join(dir, "SKILL.md"), body+"edit")
		if _, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify"); ok {
			t.Fatal("edited accepted")
		}
	})
	t.Run("links", func(t *testing.T) {
		home := t.TempDir()
		dir := filepath.Join(home, ".claude", "skills", "hcd-verify")
		hcd095Mark(t, dir, "hcd-verify", "2.64.0", body)
		target := filepath.Join(home, "content")
		hcd073Write(t, target, body)
		os.Remove(filepath.Join(dir, "SKILL.md"))
		if err := os.Symlink(target, filepath.Join(dir, "SKILL.md")); err != nil {
			t.Skip(err)
		}
		if _, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify"); !ok {
			t.Fatal("file symlink rejected")
		}
		moved := dir + "-real"
		if err := os.Rename(dir, moved); err != nil {
			t.Fatal(err)
		}
		if err := os.Symlink(moved, dir); err != nil {
			t.Fatal(err)
		}
		if _, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify"); ok {
			t.Fatal("directory symlink accepted")
		}
	})
	t.Run("precedence", func(t *testing.T) {
		for _, tc := range []struct{ first, second, want string }{
			{"2.9.9", "v2.10.0", "second"}, {"2.64.0", "2.63.9", "first"},
			{"2.64.0", "2.64.0", "first"}, {"dev", "9.0.0", "first"}, {"2.0.0", "3.0.0-rc1", "first"},
			{"999999999999999999999999.0.0", "1000000000000000000000000.0.0", "second"},
		} {
			home := t.TempDir()
			hcd095Mark(t, filepath.Join(home, ".claude", "skills", "hcd-verify"), "hcd-verify", tc.first, "first")
			hcd095Mark(t, filepath.Join(home, ".config", "opencode", "skills", "hcd-verify"), "hcd-verify", tc.second, "second")
			got, ok := memSkillContent(home, SkillRepoDir(home), "hcd-verify")
			if !ok || string(got) != tc.want {
				t.Fatalf("%s/%s: got %q want %s", tc.first, tc.second, got, tc.want)
			}
		}
	})
}
