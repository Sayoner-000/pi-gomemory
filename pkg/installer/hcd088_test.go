package installer

import (
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

// hcd088Sidebar carga el sidebar con modelo de Codex y un pi simulado que
// cuenta las consultas a codex-usage; codexMode decide si responde 429 u OK.
const hcd088Sidebar = `
import sidebarExt, { shouldRefreshQuota } from "./gomemory-sidebar.ts";
const fails = [];
const settle = () => new Promise((r) => setTimeout(r, 30));
const theme = { fg: (_c, s) => s, style: (s) => s };
const tui = { terminal: { rows: 60, columns: 160 }, requestRender() {} };
function load(codexMode) {
	const commands = {}, handlers = {};
	const st = { calls: 0 };
	const pi = {
		registerCommand: (n, d) => (commands[n] = d), registerTool() {},
		on: (e, h) => { handlers[e] = h; return () => {}; },
		exec: async (cmd, args) => {
			if (args && args[0] === "codex-usage") {
				st.calls++;
				if (codexMode === "429") return { code: 1, stdout: "", stderr: '{"error": "uso de Codex: HTTP 429"}' };
				return { code: 0, stdout: JSON.stringify({ limits: [{ name: "5h", percent: 10, resetsAt: "", resetIn: "" }] }), stderr: "" };
			}
			return { code: 1, stdout: "", stderr: "" };
		},
	};
	sidebarExt(pi);
	const ctx = {
		hasUI: true, cwd: process.cwd(),
		model: { provider: "openai-codex", id: "gpt-5-codex", contextWindow: 200000 },
		sessionManager: { getBranch: () => [] },
		ui: { notify() {}, custom: (f) => new Promise(() => { f(tui, theme, {}, () => {}); }) },
	};
	return { commands, handlers, st, ctx };
}
async function storm(h, ctx) {
	for (let i = 0; i < 3; i++) {
		await h.turn_end({}, ctx);
		await h.agent_end({ messages: [] }, ctx);
		await h.model_select({}, ctx);
	}
	await settle();
}
`

// C-002: tras un error de codex-usage, ni la apertura ni el heartbeat ni los
// eventos de turno vuelven a consultar antes de 5 minutos (HCD-088, Q1 = B).
func TestHCD088CodexBackoffAfterError(t *testing.T) {
	t.Parallel()

	out := runNodeExt(t, []string{"extensions/gomemory-sidebar.ts"}, hcd088Sidebar+`
// Función pura: con error vigente, el backoff manda aunque el refresco sea forzado.
const now = 1_000_000;
if (shouldRefreshQuota(now, now - 60_000, true, true, 30_000, 300_000)) fails.push("con error y force, no debe refrescar antes del backoff");
if (!shouldRefreshQuota(now, now - 300_000, true, true, 30_000, 300_000)) fails.push("cumplido el backoff, debe refrescar");
if (!shouldRefreshQuota(now, now - 1000, true, false)) fails.push("sin error, force debe seguir refrescando (HCD-017)");

// Con 429: abrir el panel consulta una vez; la tormenta de eventos no repite.
const e = load("429");
await e.commands.sidebar.handler("", e.ctx);
await settle();
await storm(e.handlers, e.ctx);
if (e.st.calls !== 1) fails.push("tras un 429, 9 eventos forzados no deben consultar de nuevo: " + e.st.calls + " consultas");

// Pasados 5 minutos, el siguiente evento sí reintenta.
const realNow = Date.now;
Date.now = () => realNow() + 5 * 60 * 1000 + 1000;
await e.handlers.turn_end({}, e.ctx);
await settle();
Date.now = realNow;
if (e.st.calls !== 2) fails.push("pasados 5 min debe reintentar una vez: " + e.st.calls);

// Sin error, el refresco forzado de cada turno se conserva.
const ok = load("ok");
await ok.commands.sidebar.handler("", ok.ctx);
await settle();
await storm(ok.handlers, ok.ctx);
if (ok.st.calls < 4) fails.push("sin error, los eventos forzados deben seguir consultando: " + ok.st.calls);
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
process.exit(0);
`)
	if !strings.Contains(out, "PASS") {
		t.Fatalf("TestHCD088CodexBackoffAfterError: %s", out)
	}
}

// C-003: con piAgentDir vacío, el token se lee de ~/.pi/agent/auth.json, como
// hace codexOAuthToken.
func TestHCD088AnthropicTokenDefaultDir(t *testing.T) {
	home := t.TempDir()
	t.Setenv("HOME", home)
	writeFile(t, filepath.Join(home, ".pi", "agent", "auth.json"), `{"anthropic":`+oauthEntry(time.Now().Add(time.Hour))+`}`)
	tok, err := anthropicOAuthToken("", time.Now())
	if err != nil || tok != "tok-de-prueba" {
		t.Fatalf("piAgentDir vacío debe resolver a ~/.pi/agent: token %q, error %v", tok, err)
	}
}

// C-004: el comentario de SPINNER_FRAMES no cita el /tdd retirado en HCD-085.
func TestHCD088TasksCommentNoTDD(t *testing.T) {
	t.Parallel()
	src := readAsset(t, "extensions/gomemory-tasks.ts")
	i := strings.Index(src, "export const SPINNER_FRAMES")
	if i < 0 {
		t.Fatal("no se encuentra SPINNER_FRAMES")
	}
	start := strings.LastIndex(src[:i], "/**")
	if start < 0 {
		start = i
	}
	if c := src[start:i]; strings.Contains(c, "/tdd") || strings.Contains(c, "gomemory-tdd.ts") {
		t.Errorf("el comentario de SPINNER_FRAMES aún cita /tdd: %q", strings.TrimSpace(c))
	}
}

func TestHCD088Changelog(t *testing.T) {
	t.Parallel()
	cl, err := os.ReadFile(filepath.Join("..", "..", "CHANGELOG.md"))
	if err != nil {
		t.Fatal(err)
	}
	s := string(cl)
	// La entrada va antes de v1.32.0, ya sea en [Unreleased] o en la versión que la publique.
	j := strings.Index(s, "## [v1.32.0]")
	if j < 0 || !strings.Contains(s[:j], "HCD-088") {
		t.Error("CHANGELOG.md debe registrar HCD-088 por encima de v1.32.0")
	}
}
