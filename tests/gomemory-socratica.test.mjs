import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

const PI_TUI_STUB = `
export const Key = {
	up: "up",
	down: "down",
	left: "left",
	right: "right",
	enter: "enter",
	escape: "escape",
	tab: "tab",
	shift: (k) => "shift+" + k,
};
export function matchesKey(data, key) { return data === key; }
export function visibleWidth(s) { return String(s).replace(/\\x1b\\[[0-9;]*m/g, "").length; }
export function truncateToWidth(s, w, ellipsis = "…") {
	const raw = String(s);
	if (visibleWidth(raw) <= w) return raw;
	if (w <= 1) return raw.slice(0, Math.max(0, w));
	return raw.slice(0, w - ellipsis.length) + ellipsis;
}
export function wrapTextWithAnsi(text, width) {
	const raw = String(text ?? "");
	if (!raw) return [""];
	const w = Math.max(1, width);
	const out = [];
	for (const para of raw.split("\\n")) {
		if (para.length <= w) {
			out.push(para);
			continue;
		}
		for (let i = 0; i < para.length; i += w) {
			out.push(para.slice(i, i + w));
		}
	}
	return out;
}
export class Text {
	constructor(text) { this.text = text; }
}
export class Editor {
	constructor() { this.text = ""; this.onSubmit = null; }
	setText(v) { this.text = v; }
	handleInput(data) {
		if (data === "enter") {
			this.onSubmit?.(this.text);
			return;
		}
		this.text += data;
	}
	render() { return ["│ " + this.text]; }
}
`;

const PI_AI_STUB = `
export const Type = {
	Object: (props, opts) => ({ type: "object", props, opts }),
	Array: (items, opts) => ({ type: "array", items, opts }),
	String: (opts) => ({ type: "string", opts }),
	Number: (opts) => ({ type: "number", opts }),
	Boolean: (opts) => ({ type: "boolean", opts }),
	Optional: (inner) => ({ optional: true, inner }),
	Union: (anyOf, opts) => ({ anyOf, opts }),
	Literal: (val) => ({ const: val }),
};
`;

const PI_AGENT_STUB = `
export function defineTool(t) { return t; }
`;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "@earendil-works/pi-tui") {
			return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(PI_TUI_STUB) };
		}
		if (specifier === "@earendil-works/pi-ai") {
			return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(PI_AI_STUB) };
		}
		if (specifier === "@earendil-works/pi-coding-agent") {
			return { shortCircuit: true, url: "data:text/javascript," + encodeURIComponent(PI_AGENT_STUB) };
		}
		return nextResolve(specifier, context);
	},
});

const mod = await import("../extensions/gomemory-socratica.ts");
const {
	default: registerSocratica,
	createQuestionsState,
	displayOptionsFor,
	selectQuestionOption,
	commitCustomAnswer,
	buildQuestionsResult,
	renderQuestionsWindow,
	isConfirmTab,
	createReviewState,
	reviewActionsFor,
	nextReviewTab,
	renderReviewWindow,
	countWords,
} = mod;

function setupExtension() {
	const tools = new Map();
	const commands = new Map();
	const sentMessages = [];
	registerSocratica({
		registerTool: (tool) => tools.set(tool.name, tool),
		registerCommand: (name, def) => commands.set(name, def),
		sendUserMessage: (msg) => sentMessages.push(msg),
	});
	return { tools, commands, sentMessages };
}

test("Paso 2: navegación por pestañas, opción elegida, Otra y Confirmar producen formato socratica_flow", () => {
	const state = createQuestionsState({
		mode: "refine",
		title: "Mejorar API de pagos",
		questions: [
			{
				label: "Audiencia",
				text: "¿Quién consumirá la API?",
				options: [
					{ label: "Equipo interno", description: "Servicios backend propios" },
					{ label: "Clientes externos", description: "Socios con API key" },
				],
			},
			{
				label: "Formato",
				text: "¿Qué formato de respuesta prefieres?",
				options: [{ label: "JSON" }, { label: "Protobuf" }],
			},
		],
	});

	assert.equal(state.currentTab, 0);
	const opts0 = displayOptionsFor(state);
	assert.deepEqual(
		opts0.map((o) => o.kind),
		["option", "option", "other", "skip", "skip_rest"],
	);

	// Elegir opción 1 en pregunta 0 -> avanza a pregunta 1
	const r1 = selectQuestionOption(state, 0);
	assert.equal(r1.done, false);
	assert.equal(state.currentTab, 1);

	// Elegir "Otra" en pregunta 1 -> entra en inputMode
	const opts1 = displayOptionsFor(state);
	const otherIdx = opts1.findIndex((o) => o.kind === "other");
	const r2 = selectQuestionOption(state, otherIdx);
	assert.equal(r2.enterInput, true);
	assert.equal(state.inputMode, true);

	// Confirmar texto libre -> avanza a pestaña Confirmar
	const r3 = commitCustomAnswer(state, "JSON con OpenAPI 3.1");
	assert.equal(r3.done, false);
	assert.equal(isConfirmTab(state), true);

	const result = buildQuestionsResult(state, false);
	assert.equal(result.cancelled, false);
	assert.equal(result.skip_rest, false);
	assert.deepEqual(result.socratica_flow_answers, [
		{ index: 0, choice: "Equipo interno" },
		{ index: 1, custom: "JSON con OpenAPI 3.1" },
	]);
});

test("Paso 2: 'Omitir el resto' marca pendientes como skipped y salta a Confirmar", () => {
	const state = createQuestionsState({
		mode: "scrutiny",
		questions: [
			{ label: "P1", text: "Primera?", options: [{ label: "Sí" }, { label: "No" }] },
			{ label: "P2", text: "Segunda?", options: [{ label: "A" }, { label: "B" }] },
			{ label: "P3", text: "Tercera?", options: [{ label: "X" }, { label: "Y" }] },
		],
	});

	// Responder P1
	selectQuestionOption(state, 0);
	assert.equal(state.currentTab, 1);

	// En P2 elegir "Omitir el resto"
	const opts = displayOptionsFor(state);
	const skipRestIdx = opts.findIndex((o) => o.kind === "skip_rest");
	assert.ok(skipRestIdx >= 0);
	selectQuestionOption(state, skipRestIdx);

	assert.equal(isConfirmTab(state), true);
	const result = buildQuestionsResult(state, false);
	assert.equal(result.skip_rest, true);
	assert.deepEqual(result.socratica_flow_answers, [
		{ index: 0, choice: "Sí" },
		{ index: 1, skipped: true },
		{ index: 2, skipped: true },
	]);
});

test("Paso 2: renderQuestionsWindow respeta el ancho máximo en todos los estados", () => {
	const state = createQuestionsState({
		mode: "specify",
		title: "Preparar entrada de Spec Kit para el nuevo panel interactivo de Socrática",
		questions: [
			{
				label: "Alcance",
				text: "¿Qué módulos deben incluirse en la primera entrega del flujo interactivo?",
				options: [
					{ label: "Solo Paso 2", description: "Ventana de preguntas con pestañas" },
					{ label: "Paso 2 y Paso 4", description: "Preguntas y ventana de revisión/aprobación" },
				],
			},
			{
				label: "Atajos",
				text: "¿Registrar comandos slash?",
				options: [{ label: "Sí" }, { label: "No" }],
			},
		],
	});

	for (const width of [48, 72, 86]) {
		const lines = renderQuestionsWindow(state, width);
		assert.ok(lines.length > 5);
		for (const line of lines) {
			assert.ok(line.length <= width, `Línea excede ancho ${width}: ${line.length} (${line})`);
		}
	}
});

test("Paso 2 tool: fallback ui_unavailable cuando ctx.hasUI es false y flujo interactivo con teclas", async () => {
	const { tools } = setupExtension();
	const tool = tools.get("socratica_questions");
	assert.ok(tool);

	// Sin UI
	const noUi = await tool.execute(
		"c1",
		{ questions: [{ text: "¿Qué prefieres?", options: [{ label: "A" }, { label: "B" }] }] },
		undefined,
		undefined,
		{ hasUI: false },
	);
	assert.equal(noUi.details.ui_unavailable, true);

	// Con UI simulada: 1 pregunta, selección rápida con tecla "2"
	const withUi = await tool.execute(
		"c2",
		{ mode: "refine", questions: [{ label: "Estilo", text: "¿Tono?", options: [{ label: "Breve" }, { label: "Detallado" }] }] },
		undefined,
		undefined,
		{
			hasUI: true,
			ui: {
				custom: async (factory) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {} },
							{ fg: (_c, s) => s, bg: (_c, s) => s, bold: (s) => s },
							{},
							resolve,
						);
						const rendered = comp.render(70);
						assert.ok(rendered.some((l) => l.includes("Socrática · Refinar")));
						comp.handleInput("2");
					}),
			},
		},
	);
	assert.equal(withUi.details.cancelled, false);
	assert.deepEqual(withUi.details.socratica_flow_answers, [{ index: 0, choice: "Detallado" }]);
});

test("Paso 4: renderReviewWindow, cambio de vistas y acciones por modo (refine vs specify)", () => {
	const specifyState = createReviewState({
		mode: "specify",
		original: "Quiero una ventana para Socrática",
		proposed: "Implementar una ventana interactiva estilo OpenCode para Socrática en Pi con pestañas y revisión.",
		additions: ["Soporte de pestañas", "Acción de copia al portapapeles"],
		checks_note: "Completitud y relaciones verificadas por el servidor.",
		revision: 4,
	});

	assert.equal(countWords(specifyState.original), 5);
	assert.equal(reviewActionsFor(specifyState)[0].label, "Aprobar y generar spec");
	assert.equal(nextReviewTab("proposed", 1, true), "compare");
	assert.equal(nextReviewTab("compare", 1, true), "additions");
	assert.equal(nextReviewTab("additions", 1, true), "proposed");

	for (const tab of ["proposed", "compare", "additions"]) {
		specifyState.tab = tab;
		const lines = renderReviewWindow(specifyState, 76);
		assert.ok(lines.length > 5);
		for (const line of lines) {
			assert.ok(line.length <= 76, `Línea excede ancho 76 en tab ${tab}: ${line.length}`);
		}
	}
});

test("Paso 4 tool: aprobación, edición inline, cancelación con Esc y fallback sin UI", async () => {
	const { tools } = setupExtension();
	const tool = tools.get("socratica_review");
	assert.ok(tool);

	const noUi = await tool.execute(
		"r0",
		{ original: "hola", proposed: "hola mundo" },
		undefined,
		undefined,
		{ hasUI: false },
	);
	assert.equal(noUi.details.ui_unavailable, true);

	// Aprobar con tecla "1"
	const approved = await tool.execute(
		"r1",
		{ mode: "refine", original: "arregla bug", proposed: "Corrige el bug de timeout en login", additions: ["Especifica módulo login"] },
		undefined,
		undefined,
		{
			hasUI: true,
			ui: {
				custom: async (factory) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {} },
							{ fg: (_c, s) => s, bg: (_c, s) => s, bold: (s) => s },
							{},
							resolve,
						);
						comp.handleInput("1");
					}),
			},
		},
	);
	assert.equal(approved.details.action, "approve");
	assert.equal(approved.details.words_before, 2);
	assert.equal(approved.details.words_after, 7);

	// Editar con tecla "2" + escribir nota + Enter
	const edited = await tool.execute(
		"r2",
		{ mode: "refine", original: "arregla bug", proposed: "Corrige el bug" },
		undefined,
		undefined,
		{
			hasUI: true,
			ui: {
				custom: async (factory) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {} },
							{ fg: (_c, s) => s, bg: (_c, s) => s, bold: (s) => s },
							{},
							resolve,
						);
						comp.handleInput("2");
						comp.handleInput("Añade tests de regresión");
						comp.handleInput("enter");
					}),
			},
		},
	);
	assert.equal(edited.details.action, "edit");
	assert.equal(edited.details.edit_note, "Añade tests de regresión");

	// Cancelar con Esc
	const cancelled = await tool.execute(
		"r3",
		{ mode: "refine", original: "arregla bug", proposed: "Corrige el bug" },
		undefined,
		undefined,
		{
			hasUI: true,
			ui: {
				custom: async (factory) =>
					new Promise((resolve) => {
						const comp = factory(
							{ requestRender() {} },
							{ fg: (_c, s) => s, bg: (_c, s) => s, bold: (s) => s },
							{},
							resolve,
						);
						comp.handleInput("escape");
					}),
			},
		},
	);
	assert.equal(cancelled.details.action, "cancel");
});

test("Comandos /socratica, /socratic-q y /socratica-hu preservan la invocación de gomemory", async () => {
	const { commands, sentMessages } = setupExtension();
	assert.ok(commands.has("socratica"));
	assert.ok(commands.has("socratic-q"));
	assert.ok(commands.has("socratica-hu"));

	// Con argumento directo
	await commands.get("socratica").handler("mejora este endpoint", { hasUI: true, ui: {} });
	assert.equal(sentMessages.at(-1), "/skill:socratica /socratica mejora este endpoint");

	// Subcomando de gomemory (on/off/history) pasa intacto
	await commands.get("socratica").handler("history", { hasUI: true, ui: {} });
	assert.equal(sentMessages.at(-1), "/skill:socratica /socratica history");

	// Sin argumento + UI: pide texto con ctx.ui.input
	await commands.get("socratic-q").handler("", {
		hasUI: true,
		ui: { input: async () => "¿Migramos a SQLite?" },
	});
	assert.equal(sentMessages.at(-1), "/skill:socratica /socratic-q ¿Migramos a SQLite?");

	// Sin argumento + cancelado en ctx.ui.input: no envía nada
	const beforeCount = sentMessages.length;
	await commands.get("socratica-hu").handler("", {
		hasUI: true,
		ui: { input: async () => "" },
	});
	assert.equal(sentMessages.length, beforeCount);
});

test("Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas", () => {
	const planState = createQuestionsState({
		mode: "plan",
		title: "Aclaración previa al plan",
		questions: [
			{ label: "Alcance", text: "¿Incluimos migración?", options: [{ label: "Sí" }, { label: "No" }] },
			{ label: "Despliegue", text: "¿Requiere rollback?", options: [{ label: "Sí" }, { label: "No" }] },
		],
	});
	const planLines = renderQuestionsWindow(planState, 76);
	assert.ok(planLines[0].includes("Plan · Aclaración"));
	assert.ok(planLines.some((l) => l.includes("✓ Confirmar")));

	const hcdState = createQuestionsState({
		mode: "hcd",
		title: "HCD-099 · Q1",
		questions: [
			{ label: "Q1", text: "¿Dónde guardar el estado?", options: [{ label: "Memoria" }, { label: "Disco" }] },
		],
	});
	const hcdLines = renderQuestionsWindow(hcdState, 76);
	assert.ok(hcdLines[0].includes("HCD · Aclarar"));
	assert.ok(!hcdLines.some((l) => l.includes("✓ Confirmar")), "con 1 sola pregunta no muestra barra de pestañas redundante");

	const generalState = createQuestionsState({
		title: "Despliegue a producción",
		questions: [
			{ label: "Entorno", text: "¿Dónde desplegamos?", options: [{ label: "Staging" }, { label: "Producción" }] },
		],
	});
	const generalLines = renderQuestionsWindow(generalState, 76);
	assert.equal(generalState.mode, "decision");
	assert.ok(generalLines[0].includes("◆ Decisión"));
});
