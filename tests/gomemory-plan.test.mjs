import assert from "node:assert/strict";
import test from "node:test";
import registerPlan, { PLAN_SECTION, PLAN_STATE_KEY, planShortcutHint, planShortcutKeys } from "../extensions/gomemory-plan.ts";

const planOnLabel = `◆ PLAN ON · ${planShortcutHint()}`;
const planOffLabel = `○ plan off · ${planShortcutHint()}`;

function setup(exec = async () => ({ code: 0, stdout: "Método de prueba" }), preserve = false) {
	if (!preserve) globalThis[PLAN_STATE_KEY]?.set(false);
	const hooks = new Map();
	let command;
	const messages = [];
	const notices = [];
	const status = new Map();
	const shortcuts = new Map();
	const ctx = {
		cwd: process.cwd(),
		isIdle: () => true,
		ui: {
			notify: (message) => notices.push(message),
			setStatus: (key, value) => status.set(key, value),
		},
	};
	registerPlan({
		registerCommand: (name, options) => {
			assert.equal(name, "plan");
			command = options.handler;
		},
		registerShortcut: (key, options) => shortcuts.set(key, options.handler),
		on: (name, handler) => hooks.set(name, handler),
		exec,
		sendUserMessage: (...args) => messages.push(args),
	});
	return {
		plan: (args = "") => command(args, ctx),
		tool: (toolName, input) => hooks.get("tool_call")({ toolName, input }),
		turn: async (sections) => {
			await hooks.get("before_agent_start")({ systemPromptOptions: { sections } });
		},
		key: (k) => shortcuts.get(k)(ctx),
		ctx, messages, notices, status, shortcuts, hooks,
	};
}

test("ciclo plan: reload de la misma sesión", async () => {
	for (const on of [false, true]) {
		const first = setup();
		if (on) await first.plan("on");
		const next = setup(undefined, true);
		await next.hooks.get("session_start")({ reason: "reload" }, next.ctx);
		assert.equal(globalThis[PLAN_STATE_KEY].on, on);
		assert.equal(next.status.get("gomemory-plan"), on ? planOnLabel : planOffLabel);
		const sections = {};
		await next.turn(sections);
		assert.equal(Boolean(sections[PLAN_SECTION]), on);
		assert.equal(Boolean((await next.tool("edit", { path: "x" }))?.block), on);
		await next.plan("off");
	}
});

test("ciclo plan: cambio de sesión", async () => {
	for (const reason of ["new", "resume", "fork"]) {
		const s = setup();
		await s.plan("on");
		assert.equal(globalThis[PLAN_STATE_KEY].on, true);
		await s.hooks.get("session_start")({ reason }, s.ctx);
		assert.equal(globalThis[PLAN_STATE_KEY].on, false, reason);
		assert.equal(s.status.get("gomemory-plan"), planOffLabel, reason);
		const sections = {};
		await s.turn(sections);
		assert.equal(sections[PLAN_SECTION], undefined, reason);
		assert.equal(await s.tool("edit", { path: "x" }), undefined, reason);
	}
});

for (const [scenario, response] of [
	["método cargado", { code: 0, stdout: "Método de prueba" }],
	["respaldo sin mem", { code: 1, stdout: "" }],
]) {
	test(`el protocolo de impacto de /plan está en el prompt (${scenario})`, async () => {
		const { plan, turn, tool } = setup(async () => response);
		await plan("on");
		const sections = {};
		await turn(sections);
		const prompt = sections[PLAN_SECTION];
		assert.match(prompt, /codegraph status --strict --json/);
		assert.match(prompt, /no garantiza cobertura completa/);
		assert.match(prompt, /ausente, desfasado o no verificable/);
		assert.match(prompt, /cobertura parcial/);
		assert.match(prompt, /Mapa de impacto/);
		assert.match(prompt, /No inicialices ni actualices el índice/);
		assert.equal(await tool("bash", { command: "codegraph status --strict --json" }), undefined);
		assert.equal((await tool("edit", { path: "example.go" }))?.block, true);
	});
}

test("on → off → siguiente turno mantiene el estado, el prompt y el bloqueo sincronizados", async () => {
	let loads = 0;
	const pi = setup(async () => ({ code: 0, stdout: `Método ${++loads}` }));
	const sections = { gomemory: "Otra sección" };
	await pi.plan("status");
	assert.equal(pi.notices.at(-1), "El modo plan no está activo");
	assert.equal(loads, 0);
	await pi.plan("on");
	await pi.plan("on");
	await pi.plan("status");
	assert.match(pi.notices.at(-1), /^Modo plan activo\b/);
	assert.equal(pi.status.get("gomemory-plan"), planOnLabel);
	assert.equal(loads, 1);
	await pi.turn(sections);
	assert.match(sections[PLAN_SECTION], /Método 1/);
	for (const tool of ["edit", "write"]) assert.equal((await pi.tool(tool)).block, true);
	assert.equal((await pi.tool("bash", { command: "touch x" })).block, true);
	assert.equal(await pi.tool("bash", { command: "git status" }), undefined);

	await pi.plan("off");
	await pi.plan("off");
	await pi.turn(sections);
	await pi.plan("status");
	assert.equal(pi.notices.at(-1), "El modo plan no está activo");
	assert.equal(pi.status.get("gomemory-plan"), planOffLabel);
	assert.deepEqual(sections, { gomemory: "Otra sección" });
	assert.equal(await pi.tool("write"), undefined);
	assert.equal(await pi.tool("edit"), undefined);
	assert.equal(await pi.tool("bash", { command: "touch x" }), undefined);
	assert.deepEqual(pi.messages, []);
});

test("run solo desactiva; /plan alterna y /plan <petición> sigue enviando texto", async () => {
	const pi = setup();
	await pi.plan("run");
	assert.equal(pi.notices.at(-1), "El modo plan no está activo");
	await pi.plan();
	assert.equal((await pi.tool("write")).block, true);
	await pi.plan();
	assert.equal(await pi.tool("write"), undefined);
	await pi.plan("on y off son opciones");
	pi.ctx.isIdle = () => false;
	await pi.plan("Analiza el repositorio");
	assert.deepEqual(pi.messages, [
		["on y off son opciones"],
		["Analiza el repositorio", { deliverAs: "followUp" }],
	]);
	assert.equal((await pi.tool("write")).block, true);
	await pi.plan("run");
	assert.equal(pi.notices.at(-1), "Modo plan desactivado: ya se permiten modificaciones");
	assert.equal(await pi.tool("write"), undefined);
	assert.equal(pi.messages.length, 2);
});

for (const [scenario, activate] of [
	["/plan on", (pi) => pi.plan("on")],
	["atajo", (pi) => pi.key("ctrl+alt+p")],
]) {
	test(`${scenario} activa la guardia antes de iniciar la carga del método`, async () => {
		const { promise, resolve } = Promise.withResolvers();
		let atExec;
		const pi = setup(() => {
			atExec = {
				active: globalThis[PLAN_STATE_KEY].on,
				edit: pi.tool("edit"),
				write: pi.tool("write"),
				read: pi.tool("bash", { command: "git status" }),
			};
			return promise;
		});
		assert.equal(await pi.tool("edit"), undefined);
		await activate(pi);
		assert.ok(atExec, "la carga debe comenzar sin esperar al siguiente turno");
		assert.equal((await atExec.edit)?.block, true, "edit debe estar bloqueado al entrar a pi.exec");
		assert.equal((await atExec.write)?.block, true);
		assert.equal(await atExec.read, undefined);
		assert.equal(atExec.active, true);
		assert.equal((await pi.tool("edit"))?.block, true, "mientras la carga sigue pendiente");

		resolve({ code: 0, stdout: "Método de prueba" });
		const sections = {};
		await pi.turn(sections);
		assert.match(sections[PLAN_SECTION], /Método de prueba/);
		await pi.plan("off");
		assert.equal(await pi.tool("edit"), undefined);
	});
}

test("off no deja que una carga tardía vuelva a activar el modo", async () => {
	const { promise, resolve } = Promise.withResolvers();
	const pi = setup(() => promise);
	const on = pi.plan("on");
	assert.equal((await pi.tool("write"))?.block, true);
	const sections = {};
	const turn = pi.turn(sections);
	await pi.plan("off");
	resolve({ code: 0, stdout: "Método tardío" });
	await on;
	await turn;
	await pi.turn(sections);
	assert.deepEqual(sections, {});
	assert.equal(pi.status.get("gomemory-plan"), planOffLabel);
	assert.equal(await pi.tool("write"), undefined);
	assert.deepEqual(pi.messages, []);
});

test("modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice", async () => {
	const pi = setup();
	await pi.plan("on");

	// Permitidas: consultas de solo lectura de codegraph y HCD.
	for (const [tool, input] of [
		["codegraph_explore", { query: "InstallAll" }],
		["mcp__codegraph__codegraph_explore", { query: "InstallAll" }],
		["bash", { command: "mem hcd show --json" }],
		["bash", { command: "mem hcd history --file main.go" }],
		["bash", { command: "mem hcd analyze --json" }],
		["bash", { command: "codegraph explore 'InstallAll'" }],
	]) {
		assert.equal(await pi.tool(tool, input), undefined, `no debía bloquear ${tool} ${JSON.stringify(input)}`);
	}

	// Bloqueadas: mutaciones de código, HCD o escritura en el repo.
	for (const [tool, input] of [
		["hcd_rename", { title: "nuevo" }],
		["mcp__gomemory__hcd_rename", { title: "nuevo" }],
		["bash", { command: "mem hcd start --kind fix --title x" }],
		["bash", { command: "mem hcd verify --task 1 -- go test" }],
		["bash", { command: "mem hcd close --quote ok" }],
		["bash", { command: "mem hcd cancel --quote no" }],
		["bash", { command: "mem hcd clarify --ask x" }],
		["bash", { command: "mem hcd approve --quote ok" }],
		["bash", { command: "mem hcd promote" }],
		["bash", { command: "mem hcd rename nuevo" }],
		["bash", { command: "codegraph index ." }],
	]) {
		assert.equal((await pi.tool(tool, input))?.block, true, `debía bloquear ${tool} ${JSON.stringify(input)}`);
	}
});

test("el atajo registrado y su etiqueta coinciden en macOS, Windows, WSL y Linux", () => {
	for (const [platform, osRelease, env, expected, hint] of [
		["darwin", "25.0.0", {}, ["ctrl+alt+p"], "Alt+Ctrl+P"],
		["win32", "10.0", {}, ["ctrl+alt+p"], "Alt+Ctrl+P"],
		["linux", "5.15.0-microsoft-standard-WSL2", {}, ["ctrl+alt+p"], "Alt+Ctrl+P"],
		["linux", "6.8.0", { WSL_DISTRO_NAME: "Ubuntu" }, ["ctrl+alt+p"], "Alt+Ctrl+P"],
		["linux", "6.8.0", {}, ["alt+p", "ctrl+alt+p"], "Alt+P"],
	]) {
		const keys = planShortcutKeys(platform, osRelease, env);
		assert.deepEqual(keys, expected);
		assert.equal(planShortcutHint(keys[0]), hint);
	}
});

test("el atajo alterna el modo plan, bloquea y actualiza el estado para el pie", async () => {
	const pi = setup();
	const shared = globalThis[PLAN_STATE_KEY];
	assert.ok(shared, "el estado debe publicarse en Symbol.for('pi-gomemory.plan')");
	let changes = 0;
	const off = shared.subscribe(() => changes++);
	assert.deepEqual([...pi.shortcuts.keys()], planShortcutKeys());
	const key = planShortcutKeys()[0];

	await pi.key(key);
	assert.equal(shared.on, true);
	assert.equal(pi.status.get("gomemory-plan"), planOnLabel);
	assert.equal((await pi.tool("edit")).block, true);
	assert.equal(pi.messages.length, 0, "el atajo no debe enviar mensajes");

	await pi.key(key);
	assert.equal(shared.on, false);
	assert.equal(pi.status.get("gomemory-plan"), planOffLabel);
	assert.equal(await pi.tool("edit"), undefined);

	await pi.plan("on");
	assert.equal(shared.on, true, "/plan on también publica el estado");
	await pi.plan("off");
	assert.equal(shared.on, false);
	assert.equal(changes, 4);
	off();
});
