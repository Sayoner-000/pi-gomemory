package installer

import (
	"bytes"
	"encoding/json"
	"os"
	"path/filepath"
	"testing"
)

func TestProfileImportRejectsUnsafeTargets(t *testing.T) {
	for _, kind := range []string{"outside", "absent", "intermediate-symlink", "linked-parent", "collision", "preference-collision", "linked-settings", "foreign-link", "unverified-external", "unknown-preference", "trailing-json"} {
		t.Run(kind, func(t *testing.T) {
			opts := sandbox(t)
			file := filepath.Join(opts.HomeDir, ".claude", "skills", "mine", "SKILL.md")
			writeFile(t, file, "original")
			settings := filepath.Join(opts.PiAgentDir, "settings.json")
			writeFile(t, settings, `{"model":"preserve"}`)
			outside := t.TempDir()
			sentinel := filepath.Join(outside, "SKILL.md")
			writeFile(t, sentinel, "outside original")
			p := PortableProfile{Version: 1, Preferences: map[string]json.RawMessage{"hideThinkingBlock": json.RawMessage("true")}, Links: []ProfileLink{{Path: ".pi-gomemory/skills/mine", Target: ".claude/skills/mine"}}}
			collision := filepath.Join(SkillRepoDir(opts.HomeDir), "mine")
			switch kind {
			case "outside":
				p.Links[0].Target = outside
			case "absent":
				_ = os.RemoveAll(filepath.Dir(file))
			case "linked-parent":
				if err := os.MkdirAll(SkillRepoDir(opts.HomeDir), 0755); err != nil {
					t.Fatal(err)
				}
				_ = os.RemoveAll(SkillRepoDir(opts.HomeDir))
				if err := os.Symlink(outside, SkillRepoDir(opts.HomeDir)); err != nil {
					t.Fatal(err)
				}
			case "intermediate-symlink":
				writeFile(t, filepath.Join(outside, "skills", "mine", "SKILL.md"), "outside skill")
				_ = os.RemoveAll(filepath.Join(opts.HomeDir, ".claude"))
				if err := os.Symlink(outside, filepath.Join(opts.HomeDir, ".claude")); err != nil {
					t.Fatal(err)
				}
			case "collision":
				writeFile(t, collision, "do not replace")
			case "preference-collision":
				writeFile(t, settings, `{"hideThinkingBlock":false}`)
			case "linked-settings":
				_ = os.Remove(settings)
				if err := os.Symlink(sentinel, settings); err != nil {
					t.Fatal(err)
				}
			case "foreign-link":
				p.Links[0].Path = ".claude/skills/overwrite"
			case "unverified-external":
				writeFile(t, filepath.Join(opts.HomeDir, ".agents", "skills", "impeccable", "SKILL.md"), "not verified")
				p.Links[0] = ProfileLink{Path: ".pi-gomemory/skills/impeccable", Target: ".agents/skills/impeccable"}
			case "unknown-preference":
				p.Preferences["apiKey"] = json.RawMessage(`"forbidden"`)
			}
			before, _ := os.ReadFile(settings)
			input, _ := json.Marshal(p)
			if kind == "trailing-json" {
				input = append(input, []byte(` {"version":1}`)...)
			}
			var out, errOut bytes.Buffer
			if code := RunProfile(opts, []string{"import"}, bytes.NewReader(input), &out, &errOut); code == 0 {
				t.Fatalf("aceptó %s", kind)
			}
			after, _ := os.ReadFile(settings)
			if !bytes.Equal(before, after) || readFile(t, sentinel) != "outside original" {
				t.Fatal("mutación pese al rechazo")
			}
			if kind == "collision" && readFile(t, collision) != "do not replace" {
				t.Fatal("sobrescribió colisión")
			}
			if kind != "collision" {
				if _, err := os.Lstat(collision); err == nil {
					t.Fatal("publicó enlace pese al rechazo")
				}
			}
		})
	}
}
