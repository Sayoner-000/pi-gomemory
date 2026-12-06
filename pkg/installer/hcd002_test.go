package installer

import (
	"encoding/json"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"testing"
	"time"
)

func readSettingsSkills(t *testing.T, piAgentDir string) []string {
	t.Helper()
	var s struct {
		Skills []string `json:"skills"`
	}
	if err := json.Unmarshal([]byte(readFile(t, filepath.Join(piAgentDir, "settings.json"))), &s); err != nil {
		t.Fatal(err)
	}
	return s.Skills
}

// HCD-006: las carpetas del anfitrión ya no se registran en settings.json; Pi
// solo carga el repositorio central. La instalación sigue siendo idempotente y
// no toca las skills del anfitrión.
func TestInstallAllHostSkillsIdempotent(t *testing.T) {
	opts := sandbox(t)
	assets := repoAssets(t)
	t.Chdir(t.TempDir())
	// gitlab-release es embebida desde HCD-084: se usa una skill que solo
	// tiene el anfitrión.
	host := filepath.Join(opts.HomeDir, ".claude", "skills", "skill-propia", "SKILL.md")
	writeFile(t, host, "original")
	old := time.Now().Add(-time.Hour).Truncate(time.Second)
	os.Chtimes(host, old, old)

	for i := 0; i < 2; i++ {
		if err := InstallAll(assets, opts); err != nil {
			t.Fatal(err)
		}
	}
	if got := readSettingsSkills(t, opts.PiAgentDir); len(got) != 1 || got[0] != SkillRepoSetting {
		t.Fatalf("skills = %v, se espera solo el repositorio central", got)
	}
	if target, err := os.Readlink(filepath.Join(SkillRepoDir(opts.HomeDir), "skill-propia")); err != nil || target != filepath.Dir(host) {
		t.Fatalf("skill-propia debe enlazarse desde Claude: %q %v", target, err)
	}
	info, _ := os.Stat(host)
	if readFile(t, host) != "original" || !info.ModTime().Equal(old) {
		t.Fatal("se modificó una skill del anfitrión (C-08)")
	}
}

func TestDoctorHostSkills(t *testing.T) {
	opts := sandbox(t)
	// Los nombres del catálogo externo requieren contenido fijado (HCD-093).
	for _, n := range []string{"skill-anfitrion", "skill-propia"} {
		writeFile(t, filepath.Join(opts.HomeDir, ".config", "opencode", "skills", n, "SKILL.md"), "x")
	}
	if _, err := InstallSkills(repoAssets(t), opts); err != nil {
		t.Fatal(err)
	}
	var host, embedded bool
	for _, it := range RunDoctor(opts) {
		if it.Name == "Repositorio de skills" && strings.Contains(it.Details, "2 del anfitrión") {
			host = true
		}
		if it.Name == "Skills gomemory en Pi" && it.Status == "OK" {
			embedded = true
		}
	}
	if !host || !embedded {
		t.Fatalf("doctor: host=%v embedded=%v (C-09)", host, embedded)
	}
}

func TestHarnessExportsRunningVersion(t *testing.T) {
	t.Parallel()

	s := GenerateHarnessScript()
	if !strings.Contains(s, `export PI_GOMEMORY_RUNNING_VERSION="$(pi-gomemory-setup version`) {
		t.Fatal("el launcher debe exportar PI_GOMEMORY_RUNNING_VERSION")
	}
	if strings.Contains(s, "export PI_GOMEMORY_VERSION") {
		t.Fatal("no debe exportar PI_GOMEMORY_VERSION (la usa install.sh)")
	}
	if strings.Index(s, "PI_GOMEMORY_RUNNING_VERSION") > strings.Index(s, "exec pi ") {
		t.Fatal("la variable debe exportarse antes de lanzar pi")
	}
	if !strings.Contains(s, `export GOMEMORY_INSTALLED_VERSION="$(mem --version`) {
		t.Fatal("el launcher debe exportar GOMEMORY_INSTALLED_VERSION desde mem --version")
	}
	if strings.Index(s, "GOMEMORY_INSTALLED_VERSION") > strings.Index(s, "exec pi ") {
		t.Fatal("GOMEMORY_INSTALLED_VERSION debe exportarse antes de lanzar pi")
	}
}

// Las versiones del banner se leen después de deps-update: si la persona
// acepta actualizar al arrancar, el banner no debe mostrar la versión anterior.
func TestHarnessVersionsReadAfterDepsUpdate(t *testing.T) {
	s := GenerateHarnessScript()
	update := strings.Index(s, "pi-gomemory-setup deps-update")
	if update < 0 {
		t.Fatal("el launcher debe ofrecer deps-update")
	}
	for _, v := range []string{"export PI_GOMEMORY_RUNNING_VERSION=", "export GOMEMORY_INSTALLED_VERSION="} {
		if i := strings.Index(s, v); i < update {
			t.Fatalf("%s debe exportarse después de deps-update", v)
		}
	}
}

func readAsset(t *testing.T, name string) string {
	t.Helper()
	return readFile(t, filepath.Join("..", "..", name))
}

func TestBannerExtensionEmbedded(t *testing.T) {
	s := readAsset(t, "extensions/gomemory-banner.ts")
	for _, want := range []string{"setHeader", "session_start", `ink("pi-gomemory"`, "PI_GOMEMORY_RUNNING_VERSION", "GOMEMORY_INSTALLED_VERSION", `"gomemory-version"`, "NO_COLOR", `"dev"`} {
		if !strings.Contains(s, want) {
			t.Errorf("gomemory-banner.ts no contiene %q", want)
		}
	}
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	if readFile(t, filepath.Join(opts.PiAgentDir, "extensions", "gomemory-banner.ts")) != s {
		t.Fatal("la extensión del banner no se instala tal cual")
	}
}

type planPatterns struct {
	Tools []string `json:"tools"`
	Strip []string `json:"strip"`
	Block []string `json:"block"`
}

func planBlocks(p planPatterns, cmd string) bool {
	for _, s := range p.Strip {
		cmd = regexp.MustCompile(s).ReplaceAllString(cmd, " ")
	}
	for _, b := range p.Block {
		if regexp.MustCompile(b).MatchString(cmd) {
			return true
		}
	}
	return false
}

func TestPlanPatterns(t *testing.T) {
	t.Parallel()

	var p planPatterns
	if err := json.Unmarshal([]byte(readAsset(t, "extensions/gomemory-plan-patterns.json")), &p); err != nil {
		t.Fatal(err)
	}
	if strings.Join(p.Tools, ",") != "edit,write,powershell" {
		t.Errorf("tools = %v", p.Tools)
	}
	block := []string{"rm x", "mv a b", "cp a b", "mkdir d", "touch f", "chmod +x f", "ln -s a b", "echo x | tee f",
		"echo x > f", "echo x >> f", "sed -i s/a/b/ f", "git commit -m x", "git push", "git checkout -b x", "git add .",
		"npm install", "pnpm add x", "go mod tidy", "cd a && rm x", "sudo rm -rf x", "ls; mv a b"}
	allow := []string{"ls -la", "git status", "git diff", "scp a b", "cat f", "grep -r x .", "echo x > /dev/null",
		"go test ./... 2>&1", "echo cp", "git log --oneline", "sed s/a/b/ f", "mem plan-context"}
	for _, c := range block {
		if !planBlocks(p, c) {
			t.Errorf("debería bloquear %q", c)
		}
	}
	for _, c := range allow {
		if planBlocks(p, c) {
			t.Errorf("no debería bloquear %q", c)
		}
	}
}

func TestPlanExtensionEmbedded(t *testing.T) {
	s := readAsset(t, "extensions/gomemory-plan.ts")
	for _, want := range []string{`registerCommand("plan"`, `"tool_call"`, "block: true", "gomemory-plan-patterns.json", `"run"`, "PLAN ON", "plan off", "setStatus"} {
		if !strings.Contains(s, want) {
			t.Errorf("gomemory-plan.ts no contiene %q", want)
		}
	}
	opts := sandbox(t)
	if err := InstallTUIExtension(repoAssets(t), opts.PiAgentDir); err != nil {
		t.Fatal(err)
	}
	for _, f := range []string{"gomemory-plan.ts", "gomemory-plan-patterns.json"} {
		if _, err := os.Stat(filepath.Join(opts.PiAgentDir, "extensions", f)); err != nil {
			t.Errorf("%s no se instala", f)
		}
	}
}

func TestPlanWithPrompt(t *testing.T) {
	t.Parallel()

	s := readAsset(t, "extensions/gomemory-plan.ts")
	for _, want := range []string{"sendUserMessage(arg", `deliverAs: "followUp"`, "isIdle"} {
		if !strings.Contains(s, want) {
			t.Errorf("gomemory-plan.ts no contiene %q", want)
		}
	}
	if strings.Contains(s, "Argumento desconocido") {
		t.Error("/plan <texto> no debe rechazarse como argumento desconocido")
	}
}

func TestPlanExtensionFallbackMarker(t *testing.T) {
	t.Parallel()

	s := readAsset(t, "extensions/gomemory-plan.ts")
	for _, want := range []string{"before_agent_start", `"plan-context"`, "timeout: 5000", "[gomemory-plan:fallback]", ".trim()"} {
		if !strings.Contains(s, want) {
			t.Errorf("gomemory-plan.ts no contiene %q", want)
		}
	}
}
