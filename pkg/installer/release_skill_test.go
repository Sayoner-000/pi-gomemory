package installer

import (
	"os"
	"path/filepath"
	"slices"
	"strings"
	"testing"
)

const releaseFixture = "---\nname: gitlab-release\ndescription: Protocolo canónico\n---\n\n# Un solo PR\n"

func fakeReleaseMem(t *testing.T, body string) {
	t.Helper()
	bin := t.TempDir()
	path := filepath.Join(bin, "mem")
	writeFile(t, path, "#!/bin/sh\n[ \"$#\" = 2 ] && [ \"$1\" = skill ] && [ \"$2\" = gitlab-release ] || exit 1\nprintf '%s' '"+body+"'\n")
	if err := os.Chmod(path, 0o755); err != nil {
		t.Fatal(err)
	}
	t.Setenv("PATH", bin)
}

func TestReleaseSkillFromMemWithoutOtherAgents(t *testing.T) {
	opts := sandbox(t)
	fakeReleaseMem(t, releaseFixture)
	assets := hcd073Assets()
	dir := filepath.Join(SkillRepoDir(opts.HomeDir), "gitlab-release")
	legacy := filepath.Join(opts.PiAgentDir, "skills", "gitlab-release", "SKILL.md")
	writeFile(t, legacy, releaseFixture)
	writeFile(t, filepath.Join(dir, "SKILL.md"), "versión antigua de Pi")
	writeFile(t, filepath.Join(dir, skillMarkerFile), contentHash([]byte("versión antigua de Pi")))
	if drift, err := SkillRepoDrift(assets, opts.HomeDir); err != nil || !slices.Contains(drift, "gitlab-release") {
		t.Fatalf("no detectó la copia antigua: %v, %v", drift, err)
	}
	if _, err := InstallSkills(assets, opts); err != nil {
		t.Fatal(err)
	}
	if got := readFile(t, filepath.Join(dir, "SKILL.md")); got != releaseFixture || !isPristineEmbeddedCopy(dir) {
		t.Fatalf("fuente o marca incorrecta: %q", got)
	}
	if got := readFile(t, legacy); got != releaseFixture {
		t.Fatal("se modificó la copia personal sin marca en el destino heredado")
	}
	writeFile(t, filepath.Join(dir, "SKILL.md"), "edición personal")
	if _, err := InstallSkills(assets, opts); err != nil {
		t.Fatal(err)
	}
	if got := readFile(t, filepath.Join(dir, "SKILL.md")); got != "edición personal" {
		t.Fatal("se sobrescribió la edición personal")
	}
	if edited, err := SkillRepoEdited(assets, opts.HomeDir); err != nil || !slices.Contains(edited, "gitlab-release") {
		t.Fatalf("no se detectó la edición: %v, %v", edited, err)
	}
	if err := RestoreSkills(assets, opts, []string{"gitlab-release"}); err != nil {
		t.Fatal(err)
	}
	if got := readFile(t, filepath.Join(dir, "SKILL.md")); got != releaseFixture {
		t.Fatal("restore no usó la fuente canónica")
	}
}

func TestReleaseSkillOnlyUsesMemProvenance(t *testing.T) {
	fakeReleaseMem(t, "salida no válida")
	home := t.TempDir()
	repo := SkillRepoDir(home)
	source := filepath.Join(home, ".codex", "skills", "gitlab-release")
	writeFile(t, filepath.Join(home, ".agents", "skills", "gitlab-release", "SKILL.md"), "homónimo no gestionado")
	if _, err := SyncSkillRepo(hcd073Assets(), home); err != nil {
		t.Fatal(err)
	}
	if _, err := os.Lstat(filepath.Join(repo, "gitlab-release")); !os.IsNotExist(err) {
		t.Fatalf("se instaló una fuente sin procedencia: %v", err)
	}
	hcd095Mark(t, source, "gitlab-release", "2.68.0", releaseFixture)
	if _, err := SyncSkillRepo(hcd073Assets(), home); err != nil {
		t.Fatal(err)
	}
	if got := readFile(t, filepath.Join(repo, "gitlab-release", "SKILL.md")); got != releaseFixture {
		t.Fatalf("no se usó la copia íntegra de mem: %q", got)
	}
	if got := readFile(t, filepath.Join(source, "SKILL.md")); got != releaseFixture {
		t.Fatal("se modificó la fuente")
	}
}

func TestReleaseSkillUnavailablePreservesInstalledCopy(t *testing.T) {
	fakeReleaseMem(t, releaseFixture+strings.Repeat("x", maxSkillBytes))
	home := t.TempDir()
	repo := SkillRepoDir(home)
	dir := filepath.Join(repo, releaseSkillName)
	writeFile(t, filepath.Join(dir, "SKILL.md"), releaseFixture)
	writeFile(t, filepath.Join(dir, skillMarkerFile), contentHash([]byte(releaseFixture)))
	if _, err := SyncSkillRepo(hcd073Assets(), home); err != nil {
		t.Fatal(err)
	}
	opts := &Options{HomeDir: home, PiAgentDir: filepath.Join(home, ".pi", "agent")}
	if err := RestoreSkills(hcd073Assets(), opts, []string{releaseSkillName}); err == nil {
		t.Fatal("se permitió restaurar sin una fuente válida")
	}
	if got := readFile(t, filepath.Join(dir, "SKILL.md")); got != releaseFixture || !isPristineEmbeddedCopy(dir) {
		t.Fatal("se perdió la copia instalada")
	}
}
