package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
)

// HCD-090: /plan bloquea las tools de gomemory que borran datos o equivalen a
// una modificación y deja pasar las que solo registran o leen.
func TestHCD090PlanBlocksWriteTools(t *testing.T) {
	t.Parallel()
	out := runNodeExt(t, []string{"extensions/gomemory-plan.ts", "extensions/gomemory-plan-patterns.json"}, `
import { toolBlocked } from "./gomemory-plan.ts";
const fails = [];
const blocked = ["forget_memory", "index_project", "review_fix_record", "judge_memories"];
const allowed = ["save_memory", "save_session_summary", "review_start", "review_submit", "review_status",
  "review_consensus", "review_finalize", "review_promote_memory", "pack_build", "pack_compress",
  "pack_retrieve", "search_memories", "get_memory", "hcd_history"];
for (const n of blocked) for (const name of [n, "mcp__gomemory__" + n]) if (!toolBlocked(name, {})) fails.push("no bloquea " + name);
for (const n of allowed) for (const name of [n, "mcp__gomemory__" + n]) if (toolBlocked(name, {})) fails.push("bloquea " + name);
for (const name of ["mcp__otro__forget_memory", "my_index_project"]) if (toolBlocked(name, {})) fails.push("bloquea tool ajena " + name);
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
`)
	if out != "PASS" {
		t.Fatal(out)
	}
}

func TestHCD090Docs(t *testing.T) {
	t.Parallel()
	read := func(p string) string {
		b, err := os.ReadFile(filepath.Join("..", "..", p))
		if err != nil {
			t.Fatal(err)
		}
		return string(b)
	}
	cl := read("CHANGELOG.md")
	if j := strings.Index(cl, "## [v1.32.2]"); j < 0 || !strings.Contains(cl[:j], "HCD-090") {
		t.Error("CHANGELOG.md debe registrar HCD-090 por encima de v1.32.2")
	}
	u := read("docs/usage.md")
	for _, name := range []string{"forget_memory", "index_project", "review_fix_record", "judge_memories"} {
		if !strings.Contains(u, name) {
			t.Errorf("docs/usage.md debe nombrar %s en el modo plan", name)
		}
	}
}
