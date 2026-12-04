package installer

import (
	"bytes"
	"os"
	"os/exec"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"
)

func TestSkillTreeIDMatchesGit(t *testing.T) {
	dir := t.TempDir()
	for _, args := range [][]string{{"init", dir}, {"-C", dir, "config", "core.autocrlf", "false"}} {
		if out, err := exec.Command("git", args...).CombinedOutput(); err != nil {
			t.Fatalf("%s %v", out, err)
		}
	}
	skill := filepath.Join(dir, "skill")
	writeFile(t, filepath.Join(skill, "SKILL.md"), "---\nname: example\n---\n")
	writeFile(t, filepath.Join(skill, "a", "ref.md"), "reference")
	writeFile(t, filepath.Join(skill, "a.txt"), "other")
	if out, err := exec.Command("git", "-C", dir, "add", "skill").CombinedOutput(); err != nil {
		t.Fatalf("%s %v", out, err)
	}
	out, err := exec.Command("git", "-C", dir, "write-tree").Output()
	if err != nil {
		t.Fatal(err)
	}
	want, err := exec.Command("git", "-C", dir, "rev-parse", strings.TrimSpace(string(out))+":skill").Output()
	if err != nil {
		t.Fatal(err)
	}
	got, err := skillTreeID(skill)
	if err != nil || got != strings.TrimSpace(string(want)) {
		t.Fatalf("%s want %s err %v", got, want, err)
	}
	if err := os.Symlink("SKILL.md", filepath.Join(skill, "link")); err != nil {
		t.Fatal(err)
	}
	if _, err := skillTreeID(skill); err == nil {
		t.Fatal("aceptó symlink")
	}
}

func TestExternalSkillsRejectUnverifiedRevision(t *testing.T) {
	t.Run("conserva copia validada ante staging distinto", func(t *testing.T) {
		opts := sandbox(t)
		fakeNpx(t, opts)
		s := ExternalSkills()[0]
		file := filepath.Join(externalSkillDir(opts.HomeDir, s.Name), "SKILL.md")
		writeFile(t, file, "copia validada anterior")
		s.Tree, _ = skillTreeID(filepath.Dir(file))
		if err := installVerifiedExternal(opts, s, time.Second); err == nil {
			t.Fatal("no rechazó staging distinto")
		}
		data, err := os.ReadFile(file)
		if err != nil || string(data) != "copia validada anterior" {
			t.Fatalf("copia alterada: %s %v", data, err)
		}
	})
	for _, action := range []string{"install", "update", "if-due"} {
		t.Run(action, func(t *testing.T) {
			opts := sandbox(t)
			fakeNpx(t, opts)
			if action != "install" {
				for _, s := range ExternalSkills() {
					hostSkill(t, opts, s.Name)
				}
				lockSkills(t, opts, externalSkillNames()...)
			}
			var out bytes.Buffer
			var res ExternalSkillsResult
			if action == "if-due" {
				RunSkillsUpdate(repoAssets(t), opts, []string{"--if-due"}, &out, &out)
			} else {
				res = UpdateExternalSkills(opts, &out)
				SyncSkillRepo(repoAssets(t), opts.HomeDir)
			}
			if action != "if-due" && len(res.Failed) != 3 {
				t.Fatalf("no rechazó contenido no verificado: %+v", res)
			}
			for _, s := range ExternalSkills() {
				if _, err := os.Lstat(filepath.Join(SkillRepoDir(opts.HomeDir), s.Name)); err == nil {
					t.Fatalf("%s enlazada sin verificar", s.Name)
				}
				if action == "install" && ExternalSkillPresent(opts.HomeDir, s.Name) {
					t.Fatal("publicó staging no verificado")
				}
			}
			if !strings.Contains(out.String(), "verific") {
				t.Fatalf("sin aviso: %s", out.String())
			}
		})
	}
}

// Opt-in de solo lectura contra clones oficiales ya preparados en sus commits.
func TestPinnedSkillCheckouts(t *testing.T) {
	root := os.Getenv("PI_GOMEMORY_SKILL_FIXTURES")
	if root == "" {
		t.Skip("requiere clones oficiales fijados")
	}
	paths := map[string]string{"impeccable": "hcd093-impeccable/.agents/skills/impeccable", "frontend-design": "hcd093-anthropics/skills/frontend-design", "playwright-cli": "hcd093-playwright/skills/playwright-cli"}
	for _, s := range ExternalSkills() {
		path := filepath.Join(root, paths[s.Name])
		if !externalSkillAllowed("", s.Name, path) {
			id, err := skillTreeID(path)
			t.Errorf("%s: %s %v", s.Name, id, err)
		}
	}
}

func TestExternalSkillsPinnedCatalog(t *testing.T) {
	want := map[string]string{"impeccable": "85c3eeb74b44bf31aa9a3e88f29d92eb166b41c1", "frontend-design": "e4bb5d960d87126ff3b3a8af1a104b7db67560ba", "playwright-cli": "dc5f4d5616ab5a28ded12fd7101a4d49bd59a820"}
	for _, skill := range ExternalSkills() {
		args := externalSkillAddArgs(skill)
		pinned := skill.Source + "@" + want[skill.Name]
		if !regexp.MustCompile(`@[0-9a-f]{40}$`).MatchString(args[3]) || args[3] != pinned {
			t.Errorf("%s: fuente no fijada: %v", skill.Name, args)
		}
		if !strings.Contains(skill.Manual(), pinned) {
			t.Errorf("manual sin pin: %s", skill.Manual())
		}
		delete(want, skill.Name)
	}
	if len(want) != 0 {
		t.Fatal("faltan skills", want)
	}
}
