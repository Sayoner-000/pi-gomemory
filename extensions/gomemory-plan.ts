/**
 * gomemory-plan.ts — Modo /plan de pi-gomemory.
 *
 * /plan alterna un modo que bloquea las modificaciones comunes (edit, write y
 * comandos bash de gomemory-plan-patterns.json) e inyecta como sección del system
 * prompt (`gomemory-plan`) el método de descomposición atómica de `mem plan-context`.
 * /plan on y /plan off fijan el estado; /plan status lo consulta. /plan run
 * solo desactiva. /plan <texto> activa el modo y envía el texto como solicitud.
 */

import { readFileSync } from "node:fs";
import { release } from "node:os";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

interface Patterns {
	tools: string[];
	strip: string[];
	block: string[];
}

const DEFAULT_PATTERNS: Patterns = {
	tools: ["edit", "write"],
	strip: [],
	block: ["\\brm\\b", "\\bmv\\b", "\\bcp\\b", "\\bchmod\\b", "\\bchown\\b", ">>?"],
};

function loadPatterns(): Patterns {
	try {
		return JSON.parse(
			readFileSync(new URL("./gomemory-plan-patterns.json", import.meta.url), "utf8"),
		);
	} catch (err) {
		console.warn(`[gomemory-plan] no se pudo cargar gomemory-plan-patterns.json, usando respaldo: ${err}`);
		return DEFAULT_PATTERNS;
	}
}

const patterns: Patterns = loadPatterns();
const strip = patterns.strip.map((s) => new RegExp(s, "g"));
const block = patterns.block.map((s) => new RegExp(s));

export function bashBlocked(command: string): boolean {
	let cmd = command;
	for (const re of strip) cmd = cmd.replace(re, " ");
	return block.some((re) => re.test(cmd));
}

export const IMPACT_PROTOCOL = `## Validación obligatoria de impacto antes de HCD (solo lectura)

Antes de proponer el árbol de tareas o abrir una unidad HCD, valida el impacto del cambio sin modificar archivos del repositorio:
1. **Estado del índice**: desde el proyecto ejecuta \`codegraph status --strict --json\` y registra el resultado. Si el índice está ausente, desfasado o no verificable, declara la cobertura parcial. Un índice al día no garantiza cobertura completa. No inicialices ni actualices el índice en modo plan.
2. **Radio de impacto**: usa \`codegraph_explore\` (o \`codegraph explore\` si la tool no está disponible) sobre los símbolos y archivos implicados. Contrasta llamadores, dependencias y rutas dinámicas. Si el grafo no está disponible o deja huecos, comprueba lo que puedas en las fuentes y distingue lo confirmado de lo pendiente; no des por verificadas las rutas faltantes.
3. **Entregable**: incluye un **«Mapa de impacto»** con símbolos, llamadores, archivos afectados, resultado del estado del índice y huecos de cobertura, antes del árbol de tareas atómicas. No modifiques código ni abras o modifiques unidades HCD mientras el modo plan esté activo.`;

const FALLBACK = `[gomemory-plan:fallback]
Estás en MODO PLAN (solo planificación). No modifiques archivos ni ejecutes comandos que cambien estado.
Descompón la solicitud en un árbol de tareas atómicas: cada hoja con un verbo, un objeto, un único
resultado inspeccionable y la comprobación que la demuestra. Explora con herramientas de lectura,
entrega el árbol y pregunta si se ejecuta. La persona sale del modo con /plan off.

${IMPACT_PROTOCOL}`;

export const PLAN_SECTION = "gomemory-plan";

const REASON = "Modo plan activo: no se permiten modificaciones. Usa /plan off para salir.";
const INACTIVE = "El modo plan no está activo";

/**
 * Tools MCP de HCD que modifican estado: toda `hcd_*` de gomemory (con o sin el
 * prefijo `mcp__gomemory__`, también desde codemode) salvo `hcd_history`, que
 * solo lee. Por patrón y no por lista, para cubrir las que gomemory añada (HCD-089).
 */
const BLOCKED_MCP_TOOL = /^(mcp__gomemory__)?hcd_(?!history$)/;

/**
 * Tools de gomemory que borran datos o equivalen a una modificación (HCD-090).
 * save_memory, el resto de review_* y pack_* siguen permitidas: registran sin
 * tocar el repositorio ni las unidades HCD.
 */
const BLOCKED_GOMEMORY_TOOL = /^(mcp__gomemory__)?(forget_memory|index_project|review_fix_record|judge_memories)$/;

export function toolBlocked(toolName: string, input: any): string | undefined {
	if (patterns.tools.includes(toolName) || BLOCKED_MCP_TOOL.test(toolName) || BLOCKED_GOMEMORY_TOOL.test(toolName)) {
		return REASON;
	}
	if (toolName === "bash" && bashBlocked(String(input?.command ?? ""))) {
		return REASON;
	}
	return undefined;
}

/**
 * HCD-067: estado del modo plan compartido con las demás extensiones de gomemory.
 * Se publica en globalThis, igual que el dock del sidebar y /tdd.
 */
export const PLAN_STATE_KEY = Symbol.for("pi-gomemory.plan");
export interface PlanState {
	on: boolean;
	subscribe(listener: () => void): () => void;
	set(on: boolean): void;
}
export function planState(): PlanState {
	const g = globalThis as any;
	if (!g[PLAN_STATE_KEY]) {
		const listeners = new Set<() => void>();
		const state: PlanState = {
			on: false,
			subscribe(listener) {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
			set(on) {
				if (state.on === on) return;
				state.on = on;
				for (const l of listeners) {
					try {
						l();
					} catch {
						// un suscriptor roto no impide cambiar el modo
					}
				}
			},
		};
		g[PLAN_STATE_KEY] = state;
	}
	return g[PLAN_STATE_KEY];
}

type PlanShortcutKey = "alt+p" | "ctrl+alt+p";

/** macOS, Windows y WSL usan el atajo combinado; Linux conserva Alt+P. */
export function planShortcutKeys(
	platform: string = process.platform,
	osRelease: string = release(),
	env: Record<string, string | undefined> = process.env,
): [PlanShortcutKey, ...PlanShortcutKey[]] {
	const windowsLike = platform === "win32" || /microsoft/i.test(osRelease) || Boolean(env.WSL_DISTRO_NAME);
	return platform === "darwin" || windowsLike ? ["ctrl+alt+p"] : ["alt+p", "ctrl+alt+p"];
}

export function planShortcutHint(key = planShortcutKeys()[0]): string {
	return key === "alt+p" ? "Alt+P" : "Alt+Ctrl+P";
}

export default function (pi: ExtensionAPI) {
	// La promesa existe solo mientras el modo está activo. Su resolución no cambia el estado.
	let method: Promise<string> | undefined;
	const shared = planState();
	const shortcuts = planShortcutKeys();
	const shortcutHint = planShortcutHint(shortcuts[0]);

	function planOn(ctx: any) {
		const cwd = ctx.cwd;
		// Publica la promesa que activa la guardia antes de entrar en pi.exec.
		method = Promise.resolve().then(() => loadMethod(cwd));
		const theme = ctx.ui?.theme;
		const label = `◆ PLAN ON · ${shortcutHint}`;
		ctx.ui.setStatus("gomemory-plan", typeof theme?.fg === "function" ? theme.fg("warning", label) : label);
		shared.set(true);
	}

	function planOff(ctx: any) {
		method = undefined;
		ctx.ui.setStatus("gomemory-plan", `○ plan off · ${shortcutHint}`);
		shared.set(false);
	}

	pi.on("session_start", async (event: any, ctx: any) => {
		if (event?.reason === "reload" && shared.on) planOn(ctx);
		else planOff(ctx);
	});

	for (const key of shortcuts) {
		pi.registerShortcut?.(key, {
			description: "Modo plan de gomemory: activar o desactivar",
			handler: async (ctx: any) => {
				if (method) {
					planOff(ctx);
					ctx.ui.notify("Modo plan desactivado", "info");
				} else {
					planOn(ctx);
					ctx.ui.notify("Modo plan activo: edit, write y comandos que modifican están bloqueados", "info");
				}
			},
		});
	}

	async function loadMethod(cwd: string): Promise<string> {
		try {
			const r = await pi.exec("mem", ["plan-context"], { cwd, timeout: 5000 });
			const out = (r.stdout ?? "").trim();
			if (r.code === 0 && out !== "") {
				return `Estás en MODO PLAN: no modifiques archivos; valida el impacto del cambio en solo lectura, entrega el árbol de tareas y pregunta si se ejecuta.\n\n${IMPACT_PROTOCOL}\n\n${out}`;
			}
		} catch {
			// mem ausente o con error: se usa el respaldo
		}
		return FALLBACK;
	}

	pi.registerCommand("plan", {
		description: "Modo plan de gomemory: on | off | status | run | <petición>",
		handler: async (args, ctx) => {
			const arg = String(args ?? "").trim();
			if (arg === "status") {
				ctx.ui.notify(method ? "Modo plan activo" : INACTIVE, "info");
				return;
			}
			if (arg === "off" || arg === "run" || (arg === "" && method)) {
				if (!method) {
					ctx.ui.notify(INACTIVE, "info");
					return;
				}
				planOff(ctx);
				ctx.ui.notify(arg === "run"
					? "Modo plan desactivado: ya se permiten modificaciones"
					: "Modo plan desactivado", "info");
				return;
			}
			if (!method) {
				planOn(ctx);
				ctx.ui.notify("Modo plan activo: edit, write y comandos que modifican están bloqueados", "info");
			} else if (arg === "on") {
				ctx.ui.notify("Modo plan activo", "info");
			}
			if (arg === "" || arg === "on") return;
			// /plan <texto>: activa el modo y envía la solicitud.
			if (ctx.isIdle?.() === false) {
				pi.sendUserMessage(arg, { deliverAs: "followUp" });
			} else {
				pi.sendUserMessage(arg);
			}
		},
	});

	pi.on("tool_call", async (event: any) => {
		if (!method) return;
		const reason = toolBlocked(String(event?.toolName ?? ""), event?.input ?? event?.args);
		if (reason) return { block: true, reason };
	});

	// El método va como sección del prompt (HCD-045, Q5): reemplazar systemPrompt
	// tapaba la sección de gomemory y rompía la caché del prompt en cada cambio.
	pi.on("before_agent_start", async (event: any) => {
		const opts = event?.systemPromptOptions;
		if (!opts) return;
		opts.sections ??= {};
		while (method) {
			const pending = method;
			const text = await pending;
			// El modo pudo cambiar mientras mem cargaba el método.
			if (method !== pending) continue;
			opts.sections[PLAN_SECTION] = text;
			return;
		}
		delete opts.sections[PLAN_SECTION];
	});
}
