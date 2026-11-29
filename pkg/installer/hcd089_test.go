package installer

import (
	"bytes"
	"context"
	"errors"
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// HCD-089 · B-001: /plan bloquea la orden mutadora aunque vaya en otra línea,
// tras \r\n o entre comillas invertidas.
func TestHCD089PlanMultiline(t *testing.T) {
	t.Parallel()
	out := runNodeExt(t, []string{"extensions/gomemory-plan.ts", "extensions/gomemory-plan-patterns.json"}, `
import { bashBlocked } from "./gomemory-plan.ts";
const must = [
  "echo hola\nrm -rf /tmp/x",
  "echo hola\r\nrm -rf /tmp/x",
  "echo hola\rrm -rf /tmp/x",
  "echo a\ngit commit -m x",
  "ls\nmem hcd close",
  "ls\n  sudo rm x",
  "echo hola\n\tgit push",
  "ls\nsed -i s/a/b/ f",
  "echo `+"`rm x`"+`",
];
const allow = ["ls -la", "git status\ngit log --oneline", "cat a.txt\ngrep rm b.txt", "echo hola\n# rm en comentario"];
const fails = [];
for (const c of must) if (!bashBlocked(c)) fails.push("no bloquea " + JSON.stringify(c));
for (const c of allow) if (bashBlocked(c)) fails.push("bloquea lectura " + JSON.stringify(c));
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
`)
	if out != "PASS" {
		t.Fatal(out)
	}
}

// HCD-089: toda tool MCP de HCD se bloquea por patrón salvo hcd_history.
func TestHCD089PlanHCDToolPattern(t *testing.T) {
	t.Parallel()
	out := runNodeExt(t, []string{"extensions/gomemory-plan.ts", "extensions/gomemory-plan-patterns.json"}, `
import { toolBlocked } from "./gomemory-plan.ts";
const fails = [];
const blocked = ["hcd_rename", "hcd_start", "hcd_close", "hcd_verify", "hcd_promote", "hcd_cancel",
  "mcp__gomemory__hcd_rename", "mcp__gomemory__hcd_close", "mcp__gomemory__hcd_approve", "mcp__gomemory__hcd_futura"];
const allowed = ["hcd_history", "mcp__gomemory__hcd_history", "mcp__gomemory__search_memories",
  "mcp__gomemory__get_context", "read", "mcp__otro__hcd_close", "my_hcd_close"];
for (const n of blocked) if (!toolBlocked(n, {})) fails.push("no bloquea " + n);
for (const n of allowed) if (toolBlocked(n, {})) fails.push("bloquea " + n);
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
`)
	if out != "PASS" {
		t.Fatal(out)
	}
}

// HCD-089 · A-001: si la versión instalada no se puede leer en vivo, deps-update
// no anuncia «al día» con la versión que quedó en la caché.
func TestHCD089DepsUpdateLiveVersionFails(t *testing.T) {
	t.Setenv("PI_GOMEMORY_NO_UPDATE_CHECK", "")
	cache := hcd042Cache(t, DepState{Name: "x", Current: "1.0.0", Latest: "1.0.0"})
	broken := func(context.Context) (string, error) { return "", errors.New("binario ausente") }
	var out, errs bytes.Buffer
	rc := RunDepsUpdate(cache, []DepProbe{{Name: "x", Current: broken}}, &out, &errs)
	if rc != 1 || strings.Contains(out.String(), "al día") || !strings.Contains(errs.String(), "x: estado desconocido") {
		t.Fatalf("rc=%d stdout=%q stderr=%q", rc, out.String(), errs.String())
	}
	// effectiveDepState mantiene su contrato para el resto de llamadores.
	d := effectiveDepState(DepState{Name: "x", Current: "1.0.0", Latest: "1.0.0"}, DepProbe{Name: "x", Current: broken})
	if d.Current != "1.0.0" || d.Error != "" {
		t.Fatalf("effectiveDepState cambió su contrato: %+v", d)
	}
}

// HCD-089 · A-002: un enlace de la persona que no apunta a las fuentes del
// anfitrión no se sustituye aunque coincida en nombre con una skill del anfitrión.
func TestHCD089SkillRepoKeepsUserSymlink(t *testing.T) {
	opts := sandbox(t)
	repo := SkillRepoDir(opts.HomeDir)
	if err := os.MkdirAll(repo, 0755); err != nil {
		t.Fatal(err)
	}
	hostSkill := filepath.Join(opts.HomeDir, ".claude", "skills", "mia")
	writeFile(t, filepath.Join(hostSkill, "SKILL.md"), "---\nname: mia\ndescription: host\n---\n")
	userSkill := filepath.Join(opts.HomeDir, "mis-skills", "mia")
	writeFile(t, filepath.Join(userSkill, "SKILL.md"), "---\nname: mia\ndescription: persona\n---\n")
	link := filepath.Join(repo, "mia")
	if err := os.Symlink(userSkill, link); err != nil {
		t.Fatal(err)
	}

	res, err := SyncSkillRepo(repoAssets(t), opts.HomeDir)
	if err != nil {
		t.Fatal(err)
	}
	if cur, err := os.Readlink(link); err != nil || cur != userSkill {
		t.Fatalf("enlace de la persona sustituido: %q %v", cur, err)
	}
	found := false
	for _, c := range res.Collisions {
		if c.Name == "mia" {
			found = true
		}
	}
	if !found {
		t.Fatalf("debe avisar de la colisión con la skill del anfitrión: %+v", res.Collisions)
	}

	// Un enlace que sí apunta a una fuente del anfitrión se sigue reenlazando.
	stale := filepath.Join(opts.HomeDir, ".codex", "skills", "otra")
	host2 := filepath.Join(opts.HomeDir, ".claude", "skills", "otra")
	writeFile(t, filepath.Join(host2, "SKILL.md"), "---\nname: otra\ndescription: host\n---\n")
	if err := os.Symlink(stale, filepath.Join(repo, "otra")); err != nil {
		t.Fatal(err)
	}
	if _, err := SyncSkillRepo(repoAssets(t), opts.HomeDir); err != nil {
		t.Fatal(err)
	}
	if cur, _ := os.Readlink(filepath.Join(repo, "otra")); cur != host2 {
		t.Fatalf("el enlace del anfitrión debe reenlazarse: %q", cur)
	}
}

// HCD-089 · B-003: el comentario de checkUpdates refleja el TTL real (1 h).
func TestHCD089StatusCacheComment(t *testing.T) {
	t.Parallel()
	src := readAsset(t, "extensions/gomemory-status.ts")
	if strings.Contains(src, "caché de 24 h") || !strings.Contains(src, "caché de 1 h") {
		t.Fatal("gomemory-status.ts debe describir la caché de deps como de 1 h")
	}
	if depsCacheTTL.Hours() != 1 {
		t.Fatalf("depsCacheTTL = %v", depsCacheTTL)
	}
}

// HCD-089: documentación y CHANGELOG.
func TestHCD089Docs(t *testing.T) {
	t.Parallel()
	read := func(p string) string {
		b, err := os.ReadFile(filepath.Join("..", "..", p))
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	cl := read("CHANGELOG.md")
	if j := strings.Index(cl, "## [v1.32.1]"); j < 0 || !strings.Contains(cl[:j], "HCD-089") {
		t.Error("CHANGELOG.md debe registrar HCD-089 por encima de v1.32.1")
	}
	if u := read("docs/usage.md"); !strings.Contains(u, "hcd_history") || !strings.Contains(u, "cualquier línea") {
		t.Error("docs/usage.md debe describir el bloqueo por patrón de las tools hcd_* y el de cualquier línea")
	}
	if strings.Contains(read("docs/known-issues.md"), "| deps-update reutiliza la versión de caché si falla el sondeo local | Abierto") {
		t.Error("docs/known-issues.md debe marcar como corregido el caso de deps-update")
	}
}
