import assert from "node:assert/strict";
import test from "node:test";
import { mkdtempSync, mkdirSync, symlinkSync, rmSync, realpathSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import registerContext, { SECTION, MAX_CONTEXT_BYTES, TRUNCATION_LINE, buildSection, piBlock } from "../extensions/gomemory-context.ts";
import { toolBlocked } from "../extensions/gomemory-plan.ts";

const PLAN_STATE_KEY = Symbol.for("pi-gomemory.plan");

function setup(exec) {
	const hooks = new Map();
	const notices = [];
	const commands = new Map();
	const messages = [];
	registerContext({
		registerCommand: (name, options) => commands.set(name, options.handler),
		sendMessage: (message) => messages.push(message),
		on: (name, handler) => hooks.set(name, handler),
		exec,
	});
	const ctx = {
		cwd: process.cwd(),
		ui: {
			notify: (msg, level) => notices.push({ msg, level }),
		},
	};
	return { hooks, notices, ctx, commands, messages };
}

test("contexto: paquete bajo demanda", async () => {
	const calls = [];
	let payload = { Budget: 2000, TokenCount: 12, Items: [{ Content: "contexto de tarea" }] };
	const s = setup(async (bin, args) => {
		calls.push([bin, ...args]);
		return { code: 0, stdout: args[0] === "context" ? "memoria base" : JSON.stringify(payload) };
	});
	await s.hooks.get("session_start")({}, s.ctx);
	assert.deepEqual(calls, [["mem", "context"]], "no empaquetar en arranque");
	assert.ok(s.commands.has("pack"));
	await s.commands.get("pack")('2000 revisar "entrada"', s.ctx);
	assert.deepEqual(calls[1], ["mem", "pack", "build", "--task", 'revisar "entrada"', "--max-tokens", "2000", "--json"]);
	assert.match(s.messages[0].content, /contexto de tarea/);
	assert.match(s.messages[0].content, /12\/2000/);
	for (const invalid of ["0 tarea", "2.5 tarea", "2000", "-1 tarea"]) await s.commands.get("pack")(invalid, s.ctx);
	assert.equal(calls.length, 2);
	for (const bad of [{ ...payload, TokenCount: 2001 }, { ...payload, TokenCount: -1 }, { ...payload, Budget: 3000 }, {}]) {
		payload = bad;
		await s.commands.get("pack")("2000 prueba", s.ctx);
	}
	assert.equal(s.messages.length, 1, "no presentar contabilidad inválida como éxito");
});

test("contexto: límite UTF-8 del contenido", () => {
	const limit = MAX_CONTEXT_BYTES;
	assert.equal(limit, 24576);
	const exact = "a".repeat(limit - 2) + "é";
	assert.equal(buildSection({ text: exact }), `${exact}\n\n${piBlock()}`);
	const over = "a".repeat(limit - 1) + "😀resto";
	const truncated = "a".repeat(limit - 1);
	const section = buildSection({ text: over });
	assert.equal(section, `${truncated}\n${TRUNCATION_LINE}\n\n${piBlock()}`);
	assert.ok(Buffer.byteLength(section) > limit);
	assert.ok(!section.includes("�"));
});

test("impacto: un aviso por proyecto y archivo en cada petición", async () => {
	const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "memoria base" }));
	const edit = (path, context = ctx) => hooks.get("tool_call")({ toolName: "edit", input: { path } }, context);
	await hooks.get("session_start")({}, ctx);
	await edit("src/a.ts");
	await edit("./src/a.ts");
	await hooks.get("tool_call")({ toolName: "write", input: { path: "src/a.ts" } }, ctx);
	assert.equal(notices.length, 1);
	await edit("src/b.ts");
	await edit("src/a.ts", { ...ctx, cwd: "/other/project" });
	assert.equal(notices.length, 3);
	await hooks.get("before_agent_start")({}, ctx);
	await edit("src/a.ts");
	assert.equal(notices.length, 4);
	await hooks.get("session_start")({}, ctx);
	await edit("src/a.ts");
	assert.equal(notices.length, 5);
});

test("impacto: aviso antes de editar", async () => {
	const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "memoria base", stderr: "" }));
	const result = async (toolName, input, output, context = ctx) => hooks.get("tool_result")({ toolName, input, content: [{ type: "text", text: output }], isError: false }, context);
	const edit = async (path, context = ctx) => hooks.get("tool_call")({ toolName: "edit", input: { path } }, context);
	await hooks.get("session_start")({ reason: "startup" }, ctx);
	assert.equal(await edit("src/other.ts"), undefined);
	assert.match(notices.at(-1).msg, /impacto/i);
	await result("bash", { command: "codegraph status --strict --json" }, '{"initialized":true}');
	await edit("src/a.ts");
	assert.equal(notices.length, 2, "el estado no acredita cobertura");
	await result("mcp__codegraph__codegraph_explore", { query: "src/a.ts" }, '**`src/a.ts`** — source');
	await edit("src/b.ts");
	assert.equal(notices.length, 3, "otra ruta no está cubierta");
	await hooks.get("before_agent_start")({}, ctx); // descarta avisos, no evidencia
	await edit("src/a.ts");
	assert.equal(notices.length, 3, "la ruta explorada no avisa");
	await edit("src/a.ts", { ...ctx, cwd: "/other/project" });
	assert.equal(notices.length, 4, "otro proyecto no está cubierto");
	await hooks.get("session_start")({ reason: "new" }, ctx);
	await edit("src/a.ts");
	assert.equal(notices.length, 5, "otra sesión no hereda evidencia");
});

test("impacto: aviso antes de editar reconoce alias del proyecto", async () => {
	const root = mkdtempSync(join(tmpdir(), "hcd093-"));
	try {
		const project = join(root, "project");
		mkdirSync(project);
		const alias = join(root, "alias");
		symlinkSync(project, alias, "dir");
		const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "" }));
		ctx.cwd = realpathSync(project);
		await hooks.get("session_start")({ reason: "startup" }, ctx);
		await hooks.get("tool_result")({ toolName: "mcp__codegraph__codegraph_explore", input: { projectPath: alias }, isError: false, content: [{ type: "text", text: "**`main.go`** — source" }] }, ctx);
		await hooks.get("tool_call")({ toolName: "write", input: { path: "main.go" } }, ctx);
		assert.equal(notices.length, 0);
	} finally { rmSync(root, { recursive: true, force: true }); }
});

test("impacto: aviso antes de editar reconoce exploración CLI", async () => {
	const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "" }));
	await hooks.get("session_start")({ reason: "startup" }, ctx);
	await hooks.get("tool_result")({ toolName: "bash", input: { command: "codegraph explore 'src/a.ts'" }, isError: false, content: [{ type: "text", text: "**`src/a.ts`** — source" }] }, ctx);
	await hooks.get("tool_call")({ toolName: "write", input: { path: "src/a.ts" } }, ctx);
	assert.equal(notices.length, 0);
});

test("impacto: aviso antes de editar write y guardia plan", async () => {
	const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "", stderr: "" }));
	await hooks.get("session_start")({ reason: "startup" }, ctx);
	const order = [];
	ctx.ui.notify = (msg) => { notices.push({ msg }); order.push("aviso"); };
	const call = { toolName: "write", input: { path: "src/nuevo.ts" } };
	const before = await hooks.get("tool_call")(call, ctx);
	if (!before?.block) order.push("ejecución");
	assert.deepEqual(order, ["aviso", "ejecución"]);
	assert.match(notices[0].msg, /no verificado/i);
	assert.ok(toolBlocked(call.toolName, call.input), "/plan conserva su bloqueo independientemente del aviso");
	await hooks.get("tool_result")({ toolName: "mcp__codegraph__codegraph_explore", input: { projectPath: ctx.cwd }, isError: true, content: [{ type: "text", text: "**`src/nuevo.ts`** — source" }] }, ctx);
	await hooks.get("tool_call")(call, ctx);
	assert.equal(notices.length, 2, "una exploración fallida no acredita cobertura");
});

test("el prompt base pide evidencia de CodeGraph antes de editar y declara cobertura parcial (P6)", async () => {
	const { hooks, ctx } = setup(async () => ({ code: 1, stdout: "", stderr: "mem no disponible" }));
	const event = { systemPromptOptions: { sections: {} } };
	await hooks.get("before_agent_start")(event, ctx);
	const prompt = event.systemPromptOptions.sections[SECTION];
	const impact = prompt.split("\n").find((line) => line.startsWith("- Impacto antes de editar:"));
	assert.ok(impact, "debe limitar el impacto a antes de editar");
	assert.doesNotMatch(impact, /proponer cambios|abrir una unidad HCD|siempre/i);
	assert.match(impact, /codegraph status --strict --json/);
	assert.match(impact, /codegraph_explore/);
	assert.match(impact, /ausente, desfasado o no verificable/);
	assert.match(impact, /cobertura parcial/);
});

test("impacto: no inicia refresco en plan", async () => {
	const calls = [];
	const { hooks, ctx } = setup(async (bin, args) => { calls.push([bin, ...args]); return { code: 0, stdout: "" }; });
	const prev = globalThis[PLAN_STATE_KEY];
	try {
		globalThis[PLAN_STATE_KEY] = { on: true };
		await hooks.get("tool_execution_end")({ toolName: "mcp__gomemory__save_memory" }, ctx);
		await hooks.get("agent_end")({}, ctx);
		assert.equal(calls.length, 0);
		globalThis[PLAN_STATE_KEY] = { on: false };
		await hooks.get("tool_execution_end")({ toolName: "mcp__gomemory__save_memory" }, ctx);
		assert.deepEqual(calls, [["mem", "code-refresh"]]);
	} finally {
		if (prev === undefined) delete globalThis[PLAN_STATE_KEY]; else globalThis[PLAN_STATE_KEY] = prev;
	}
});

test("H-02: agent_end no ejecuta mem code-refresh mientras /plan está activo", async () => {
	const calls = [];
	const { hooks, ctx } = setup(async (bin, args) => {
		calls.push([bin, ...args]);
		return { code: 0, stdout: "", stderr: "" };
	});

	const prev = globalThis[PLAN_STATE_KEY];
	try {
		globalThis[PLAN_STATE_KEY] = { on: true };
		await hooks.get("agent_end")({}, ctx);
		assert.equal(calls.length, 0, `no debía invocar mem code-refresh en modo plan: ${JSON.stringify(calls)}`);

		globalThis[PLAN_STATE_KEY] = { on: false };
		await hooks.get("agent_end")({}, ctx);
		assert.deepEqual(calls, [["mem", "code-refresh"]]);
	} finally {
		if (prev === undefined) delete globalThis[PLAN_STATE_KEY];
		else globalThis[PLAN_STATE_KEY] = prev;
	}
});

test("H-07: before_agent_start reintenta mem context tras un fallo transitorio", async () => {
	let attempts = 0;
	const { hooks, ctx } = setup(async (_bin, args) => {
		if (args[0] === "context") {
			attempts++;
			if (attempts === 1) {
				return { code: 1, stdout: "", stderr: "timeout temporal" };
			}
			return { code: 0, stdout: "# Contexto recuperado", stderr: "" };
		}
		return { code: 0, stdout: "", stderr: "" };
	});

	await hooks.get("session_start")({}, ctx);

	const turn1 = { systemPromptOptions: { sections: {}, selectedTools: [] } };
	await hooks.get("before_agent_start")(turn1, ctx);
	assert.equal(attempts, 1);
	assert.ok(!turn1.systemPromptOptions.sections[SECTION].includes("# Contexto recuperado"));

	const turn2 = { systemPromptOptions: { sections: {}, selectedTools: [] } };
	await hooks.get("before_agent_start")(turn2, ctx);
	assert.equal(attempts, 2, "debe reintentar mem context en el siguiente turno tras fallo transitorio");
	assert.ok(turn2.systemPromptOptions.sections[SECTION].includes("# Contexto recuperado"));
});

test("impacto: omite el aviso de CodeGraph en archivos de documentación (.md, .html, .txt)", async () => {
	const { hooks, notices, ctx } = setup(async () => ({ code: 0, stdout: "", stderr: "" }));
	await hooks.get("session_start")({ reason: "startup" }, ctx);
	for (const docPath of ["docs/usage.md", "docs/Guia-PI-GOMEMORY.html", "CHANGELOG.MD", "notes.txt", "README.mdx"]) {
		await hooks.get("tool_call")({ toolName: "edit", input: { path: docPath } }, ctx);
		await hooks.get("tool_call")({ toolName: "write", input: { path: docPath } }, ctx);
	}
	assert.equal(notices.length, 0, "no debe avisar sobre archivos de documentación que CodeGraph no indexa");
	await hooks.get("tool_call")({ toolName: "edit", input: { path: "src/app.ts" } }, ctx);
	assert.equal(notices.length, 1, "el código sigue avisando sin evidencia de CodeGraph");
});

test("alcance: cada turno conserva la petición y recibe una sola regla sin recargar memoria", async () => {
	const calls = [];
	const { hooks, ctx } = setup(async (bin, args) => {
		calls.push([bin, ...args]);
		return { code: 0, stdout: "memoria base" };
	});
	await hooks.get("session_start")({}, ctx);
	const sections = { project: "reglas del proyecto" };
	for (const [prompt, rule] of [
		["¿Qué hace el pie?", /consultas y análisis sin editar/i],
		["Analiza la regresión", /consultas y análisis sin editar/i],
		["Planifica la corrección", /árbol atómico; detente/],
		["Cambia solo el color", /sin refactorizar de paso/i],
	]) {
		const event = { prompt, systemPromptOptions: { sections, selectedTools: ["read", "edit"] } };
		await hooks.get("before_agent_start")(event, ctx);
		assert.equal(event.prompt, prompt);
		assert.deepEqual(event.systemPromptOptions.selectedTools, ["read", "edit"]);
		assert.equal(sections.project, "reglas del proyecto");
		assert.equal(sections[SECTION].split("- Alcance:").length, 2);
		assert.match(sections[SECTION], rule);
	}
	assert.deepEqual(calls, [["mem", "context"]]);
});

test("piBlock: alcance mínimo y 30 % menos bytes que v2.3.0", () => {
	for (const [tools, baseline] of [[[], 1695], [[{ name: "codemode" }], 2133]]) {
		const block = piBlock(tools);
		assert.ok(Buffer.byteLength(block) <= baseline * 0.7, `${Buffer.byteLength(block)} bytes`);
		assert.match(block, /consultas y análisis sin editar/i);
		assert.match(block, /solo lo solicitado/i);
		assert.match(block, /codegraph status --strict --json/);
		assert.equal(block.includes("tools.<nombre>(args)"), tools.length > 0);
	}
});

test("piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6)", () => {
	const block = piBlock([]);
	const planLine = block.split("\n").find((line) => line.startsWith("- Modo plan:"));
	assert.ok(planLine);
	assert.doesNotMatch(planLine, /abrir un HCD/i, "abrir un HCD no debe forzar modo plan ni detenerse");
	assert.match(planLine, /--from-plan/);

	const hcdLine = block.split("\n").find((line) => line.startsWith("- HCD en Pi:"));
	assert.ok(hcdLine);
	assert.match(hcdLine, /hcd_git_flow=off/);
	assert.match(hcdLine, /gitlab-release/);
	assert.match(hcdLine, /mem hcd verify --stale/);

	const splashLine = block.split("\n").find((line) => line.startsWith("- Splash:"));
	assert.ok(splashLine);
	assert.match(splashLine, /splash_review/);
	assert.match(splashLine, /--recheck/);

	const questionsLine = block.split("\n").find((line) => line.startsWith("- Preguntas interactivas:"));
	assert.ok(questionsLine);
	assert.match(questionsLine, /socratica_questions/);
	assert.match(questionsLine, /socratica_review/);
	assert.match(questionsLine, /socratica_flow/);
	assert.match(questionsLine, /mode='plan'/);
	assert.match(questionsLine, /hcd-clarify/);
	assert.match(questionsLine, /mode='hcd'/);
	assert.doesNotMatch(questionsLine, /cualquier flujo|despliegues|releases|mode='decision'/i);
});
