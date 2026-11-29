package installer

import (
	"strings"
	"testing"
)

// HCD-086: el sidebar no llama por su cuenta a Anthropic salvo con
// PI_GOMEMORY_ANTHROPIC_USAGE=1, y ante un 429 o un resource exhausted avisa
// de cambiar de modelo con /model y de actualizar Pi en vez de reintentar.

func TestHCD086NoUsageFetchByDefault(t *testing.T) {
	t.Parallel()

	out := runNodeExt(t, []string{"extensions/gomemory-sidebar.ts"}, `delete process.env.PI_GOMEMORY_ANTHROPIC_USAGE;
`+hcd024Sidebar+`
await commands.sidebar.handler("", ctx);
await settle();
for (let i = 0; i < 3; i++) {
	await handlers.turn_end?.({}, ctx);
	await handlers.agent_end?.({ messages: [] }, ctx);
	await handlers.model_select?.({}, ctx);
}
await commands.sidebar.handler("", ctx);
await commands.sidebar.handler("", ctx);
await settle();
if (usageCalls !== 0) fails.push("sin PI_GOMEMORY_ANTHROPIC_USAGE no debe consultar anthropic-usage: " + usageCalls + " llamadas");
const text = comp.render(36).map((l) => l.slice(1, -1).trim()).join(" ");
if (!/Anthropic · plan/.test(text)) fails.push("sin lectura debe mostrar el bloque de Anthropic: " + text);
if (!/próxima respuesta/.test(text)) fails.push("sin lectura debe decir que espera la próxima respuesta del modelo: " + text);
// Las cabeceras siguen siendo la fuente del uso.
await handlers.after_provider_response({ status: 200, headers: realHeaders }, ctx);
if (!comp.render(36).some((l) => l.includes("Sesión") && l.includes("72%"))) fails.push("las cabeceras deben seguir llenando el plan");
if (usageCalls !== 0) fails.push("leer cabeceras no debe consultar anthropic-usage");
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
process.exit(0);
`)
	if !strings.Contains(out, "PASS") {
		t.Fatalf("TestHCD086NoUsageFetchByDefault: %s", out)
	}
}

func TestHCD086UsageFetchOptIn(t *testing.T) {
	t.Parallel()

	out := runNodeExt(t, []string{"extensions/gomemory-sidebar.ts"}, hcd024Sidebar+`
process.env.PI_GOMEMORY_ANTHROPIC_USAGE = "1";
await commands.sidebar.handler("", ctx);
await settle();
if (usageCalls !== 1) fails.push("con PI_GOMEMORY_ANTHROPIC_USAGE=1 debe hacer una sola consulta de respaldo: " + usageCalls);
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
process.exit(0);
`)
	if !strings.Contains(out, "PASS") {
		t.Fatalf("TestHCD086UsageFetchOptIn: %s", out)
	}
}

func TestHCD086RateLimitAdvice(t *testing.T) {
	t.Parallel()

	out := runNodeExt(t, []string{"extensions/gomemory-sidebar.ts"}, hcd024Sidebar+`
import { isRateLimitError } from "./gomemory-sidebar.ts";
const notes = [];
ctx.ui.notify = (m, level) => notes.push({ m, level });
const advice = (n) => /\/model/.test(n.m) && /reintent/i.test(n.m) && /pi-gomemory-setup update/.test(n.m);

await handlers.after_provider_response({ status: 429, headers: { "retry-after": "30" } }, ctx);
if (notes.length !== 1 || !advice(notes[0])) fails.push("un 429 debe avisar de /model, no reintentar y actualizar: " + JSON.stringify(notes));
if (notes[0] && notes[0].level !== "warning") fails.push("el aviso debe ser warning: " + notes[0].level);
// Pi reintenta por su cuenta: cada intento dispara after_provider_response; un solo aviso por minuto.
await handlers.after_provider_response({ status: 429, headers: {} }, ctx);
if (notes.length !== 1) fails.push("los 429 de los reintentos no deben repetir el aviso: " + notes.length);
await handlers.after_provider_response({ status: 200, headers: {} }, ctx);
if (notes.length !== 1) fails.push("un 200 no avisa");

// Otra instancia (sin aviso reciente): resource exhausted dentro del stream llega al final del turno.
const handlers2 = {};
sidebarExt({ ...pi, on: (e, h) => { handlers2[e] = h; return () => {}; }, registerCommand() {} });
const notes2 = [];
const ctx2 = { ...ctx, ui: { ...ctx.ui, notify: (m, level) => notes2.push({ m, level }) } };
await handlers2.agent_end({ messages: [{ role: "assistant", stopReason: "error", errorMessage: "429 RESOURCE_EXHAUSTED: Resource has been exhausted (e.g. check quota)." }] }, ctx2);
if (notes2.length !== 1 || !advice(notes2[0])) fails.push("resource exhausted en agent_end debe avisar: " + JSON.stringify(notes2));
await handlers2.agent_end({ messages: [{ role: "assistant", stopReason: "stop", content: "todo bien" }] }, ctx2);
if (notes2.length !== 1) fails.push("un turno sin error no avisa");

for (const s of ["HTTP 429 Too Many Requests", "RESOURCE_EXHAUSTED", "Resource exhausted", "resource has been exhausted", "rate_limit_error"]) {
	if (!isRateLimitError(s)) fails.push("debe reconocer: " + s);
}
for (const s of ["", "HTTP 500", "overloaded", "context length exceeded"]) {
	if (isRateLimitError(s)) fails.push("no debe reconocer: " + s);
}
console.log(fails.length ? "FAIL " + fails.join(" | ") : "PASS");
process.exit(0);
`)
	if !strings.Contains(out, "PASS") {
		t.Fatalf("TestHCD086RateLimitAdvice: %s", out)
	}
}

func TestHCD086DocsUpdated(t *testing.T) {
	t.Parallel()

	usage := readAsset(t, "docs/usage.md")
	for _, want := range []string{"PI_GOMEMORY_ANTHROPIC_USAGE=1", "/model", "pi-gomemory-setup update", "resource exhausted"} {
		if !strings.Contains(usage, want) {
			t.Errorf("docs/usage.md debe mencionar %q", want)
		}
	}
	if strings.Contains(usage, "realiza una única consulta con `pi-gomemory-setup anthropic-usage`") {
		t.Error("docs/usage.md no debe describir la consulta de respaldo como comportamiento por defecto")
	}
	if !strings.Contains(readAsset(t, "README.md"), "PI_GOMEMORY_ANTHROPIC_USAGE") {
		t.Error("README.md debe mencionar PI_GOMEMORY_ANTHROPIC_USAGE")
	}
	if !strings.Contains(readAsset(t, "CHANGELOG.md"), "HCD-086") {
		t.Error("CHANGELOG.md debe registrar HCD-086")
	}
}
