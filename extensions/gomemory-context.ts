/**
 * gomemory-context.ts — contexto vivo de gomemory para Pi (HCD-045).
 *
 * Pi solo lleva al modelo una línea de las instructions MCP de gomemory, así que
 * esta extensión hace lo que el hook SessionStart hace en Claude Code:
 *
 * - En session_start (startup, reload, new, resume, fork) lanza `mem context`
 *   con el cwd de la sesión, sin bloquear el arranque.
 * - En before_agent_start espera esa carga y añade la sección `gomemory` a
 *   systemPromptOptions.sections: la salida de `mem context` (como mucho 24 KB)
 *   más el bloque propio de Pi, derivado de las tools efectivas de la ejecución.
 *
 * La sección no cambia dentro de una sesión mientras no cambien las tools, para
 * conservar la caché del prompt. Si `mem` falla, solo va el bloque Pi y se avisa
 * una vez por sesión: nunca se inventa el contexto de gomemory.
 */

import { resolve, relative, isAbsolute } from "node:path";
import { realpathSync } from "node:fs";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { FUSION_RULE, isFusionStep, sharedHcdUnit } from "./lib/hcd-fusion.ts";

export const SECTION = "gomemory";
export const MAX_CONTEXT_BYTES = 24576;
export const MEM_TIMEOUT_MS = 3000;
export const TRUNCATION_LINE = "… contexto recortado: llama get_context() para el resto";
const DOC_PATH_RE = /\.(?:md|mdx|markdown|html|htm|txt)$/i;

export function isDocPath(path: string): boolean {
	return DOC_PATH_RE.test(path.trim());
}
const PLAN_STATE_KEY = Symbol.for("pi-gomemory.plan");

function isPlanModeActive(): boolean {
	return Boolean((globalThis as any)[PLAN_STATE_KEY]?.on);
}

type MemContext = { text: string } | { error: string };

/** Recorta text a maxBytes de UTF-8 por el final, sin partir un carácter. */
export function truncateUtf8(text: string, maxBytes: number): { text: string; truncated: boolean } {
	const bytes = Buffer.from(text, "utf8");
	if (bytes.length <= maxBytes) return { text, truncated: false };
	let end = maxBytes;
	// Retrocede si el corte cae en un byte de continuación (10xxxxxx).
	while (end > 0 && (bytes[end] & 0xc0) === 0x80) end--;
	return { text: bytes.subarray(0, end).toString("utf8"), truncated: true };
}

function toolName(tool: unknown): string {
	if (typeof tool === "string") return tool;
	return String((tool as { name?: unknown })?.name ?? "");
}

/**
 * Bloque propio de Pi. No nombra tools: el modelo ya ve las que el prompt
 * declara, y en before_agent_start las tools MCP aún no están en selectedTools
 * porque los servidores conectan en segundo plano (HCD-045, Q8). Solo la tool
 * builtin `codemode` decide la línea de cómo llegar al resto.
 */
export function piBlock(selectedTools: unknown[] = [], opts: { fusion?: boolean } = {}): string {
	const codemode = selectedTools.map(toolName).includes("codemode");
	const lines = [
		"## Protocolo de pi-gomemory en Pi",
		"",
		"- Alcance: responde consultas y análisis sin editar. Implementa solo lo solicitado, sin refactorizar de paso. Preserva lo demás. No repitas comprobaciones vigentes.",
	];
	if (codemode) {
		lines.push(
			"- Codemode activo: llama directamente las tools declaradas. Para las demás (p. ej. socratica_flow), usa searchTools('<nombre>') y tools.<nombre>(args) en codemode.",
		);
	}
	lines.push(
		"- Impacto antes de editar: antes de editar código, usa `codegraph status --strict --json` y `codegraph_explore`. Declara cobertura parcial si falta una ruta o el índice está ausente, desfasado o no verificable.",
		"- HCD en Pi: una verificación `mem hcd verify` por llamada Bash para el panel /tasks; al cierre `mem hcd verify --stale`. `hcd_git_flow=off`: gitlab-release.",
		"- Modo plan: solo al planificar (/plan), usa get_plan_context() y codegraph_explore en lectura. Entrega Mapa de impacto y árbol atómico; detente. Si se aprueba con HCD: `mem hcd start --from-plan`.",
		"- Splash: splash_review solo con documento y lente, sin autoevaluación. Una ronda y --recheck; fallo no aprueba.",
		"- Preguntas interactivas: socratica_questions solo en /plan (mode='plan'), Socrática (refine/scrutiny/specify; paso 4: socratica_flow y socratica_review) y hcd-clarify (mode='hcd', una por vez). ui_unavailable: texto.",
	);
	// Solo mientras el motor dirige a /hcd-fusion (HCD-151): el bloque normal no crece.
	if (opts.fusion) lines.push(FUSION_RULE);
	lines.push("- Si falla gomemory al inicio: `mem context` o get_context().");
	return lines.join("\n");
}

/** Sección completa: contexto de gomemory (recortado) y bloque Pi. */
export function buildSection(mem: MemContext | undefined, selectedTools: unknown[] = [], opts: { fusion?: boolean } = {}): string {
	const parts: string[] = [];
	if (mem && "text" in mem) {
		const { text, truncated } = truncateUtf8(mem.text, MAX_CONTEXT_BYTES);
		parts.push(truncated ? `${text}\n${TRUNCATION_LINE}` : text);
	}
	parts.push(piBlock(selectedTools, opts));
	return parts.join("\n\n");
}

export default function (pi: ExtensionAPI) {
	pi.registerCommand("pack", {
		description: "Contexto por tarea bajo demanda: /pack <max-tokens> <tarea>",
		handler: async (args: string, ctx: any) => {
			const match = args.trim().match(/^([1-9]\d*)\s+([\s\S]+)$/);
			const budget = Number(match?.[1]);
			if (!match || !Number.isSafeInteger(budget)) {
				ctx.ui.notify("Uso: /pack <max-tokens entero positivo> <tarea>", "warning");
				return;
			}
			try {
				const result = await pi.exec("mem", ["pack", "build", "--task", match[2], "--max-tokens", String(budget), "--json"], { cwd: ctx.cwd, timeout: 30_000 });
				if (result.code !== 0 || result.killed) throw new Error("la CLI no pudo construir el paquete");
				const pack = JSON.parse(result.stdout);
				if (pack.Budget !== budget || !Number.isSafeInteger(pack.TokenCount) || pack.TokenCount < 0 || pack.TokenCount > budget || !Array.isArray(pack.Items) || pack.Items.some((item: any) => typeof item?.Content !== "string")) {
					throw new Error("contabilidad del paquete no válida");
				}
				pi.sendMessage({ customType: "gomemory-pack", content: `Paquete de tarea: ${pack.TokenCount}/${budget} tokens (contador de mem; no mide la ventana del modelo).\n\n${pack.Items.map((item: any) => item.Content).join("\n\n")}`, display: true });
			} catch {
				ctx.ui.notify("No se pudo obtener un paquete válido; comprueba mem pack build y el presupuesto solicitado.", "warning");
			}
		},
	});
	let pending: Promise<MemContext> | undefined;
	let warned = false;
	const impactNotices = new Set<string>();
	let lastRefreshAt = 0;
	let refreshInFlight = false;
	const impact = new Map<string, Set<string>>();
	const REFRESH_COOLDOWN_MS = 15_000;

	/**
	 * Heartbeat interno de auto-refresh (best-effort, no bloqueante):
	 * dispara `mem code-refresh`, que bajo .code-refresh.lock mantiene al día
	 * tanto CodeGraph (init autónomo si falta .codegraph/ o sync si hay cambios)
	 * como el índice interno incremental de gomemory (`mem index`).
	 */
	function triggerAutoRefresh(cwd: string | undefined, force = false): void {
		if (!cwd || refreshInFlight || isPlanModeActive()) return;
		const now = Date.now();
		if (!force && now - lastRefreshAt < REFRESH_COOLDOWN_MS) return;
		lastRefreshAt = now;
		refreshInFlight = true;
		void pi
			.exec("mem", ["code-refresh"], { cwd, timeout: 60_000 })
			.catch(() => {})
			.finally(() => {
				refreshInFlight = false;
			});
	}

	async function load(cwd: string | undefined): Promise<MemContext> {
		try {
			const r: any = await pi.exec("mem", ["context"], { cwd, timeout: MEM_TIMEOUT_MS });
			const text = String(r?.stdout ?? "").trim();
			if (r?.killed) return { error: `mem context superó ${MEM_TIMEOUT_MS} ms` };
			if (r?.code !== 0) return { error: `mem context terminó con código ${r?.code}: ${String(r?.stderr ?? "").trim().split("\n")[0]}` };
			if (text === "") return { error: "mem context no devolvió contexto" };
			return { text };
		} catch (err: any) {
			return { error: `no se pudo ejecutar mem: ${err?.message ?? err}` };
		}
	}

	function projectPath(path: string): string {
		try { return realpathSync(path); } catch { return resolve(path); }
	}

	function cwdOf(ctx: any): string | undefined {
		try {
			return ctx?.cwd;
		} catch {
			return undefined; // ctx obsoleto tras recargar la sesión
		}
	}

	pi.on("session_start", async (_event: any, ctx: any) => {
		warned = false;
		impact.clear();
		impactNotices.clear();
		pending = load(cwdOf(ctx)); // no se espera: el arranque no se bloquea
	});

	pi.on("tool_result", async (event: any, ctx: any) => {
		const name = String(event?.toolName ?? "");
		const direct = /^(?:mcp__codegraph__)?codegraph_explore$/.test(name);
		// Solo una invocación simple: no interpretar composición o redirecciones de shell como evidencia.
		const cli = name === "bash" && /^\s*codegraph\s+explore\s+(?:'[^'\n]*'|"[^"$`\\\n]*"|[\w./:-]+)\s*$/.test(String(event?.input?.command ?? ""));
		if (!direct && !cli) return;
		const cwd = cwdOf(ctx);
		if (!cwd) return;
		const project = projectPath(cwd);
		const target = event?.input?.projectPath;
		if (target && target !== cwd && projectPath(target) !== project) return;
		if (event?.isError) {
			// Tras un intento fallido, vuelve a advertir antes de editar.
			impactNotices.clear();
			return;
		}
		const paths = impact.get(project) ?? new Set<string>();
		for (const block of event?.content ?? []) {
			if (block?.type !== "text" || typeof block.text !== "string") continue;
			for (const match of block.text.matchAll(/^\*\*`([^`]+)`\*\* —/gm)) {
				const path = resolve(project, match[1]);
				const rel = relative(project, path);
				if (rel && !rel.startsWith("..") && !isAbsolute(rel)) paths.add(path);
			}
		}
		impact.set(project, paths);
	});

	pi.on("tool_call", async (event: any, ctx: any) => {
		if (event?.toolName !== "edit" && event?.toolName !== "write") return;
		if (!ctx?.ui?.notify) return;
		const cwd = cwdOf(ctx);
		const path = event?.input?.path;
		if (typeof path === "string" && isDocPath(path)) return;
		const project = cwd ? projectPath(cwd) : undefined;
		if (project && typeof path === "string" && path) {
			const file = resolve(project, path);
			if (impact.get(project)?.has(file)) return;
			// El aviso no acredita cobertura: solo evita repetir la notificación.
			const key = JSON.stringify([project, file]);
			if (impactNotices.has(key)) return;
			impactNotices.add(key);
		}
		ctx.ui.notify(`Impacto no verificado para ${typeof path === "string" ? path : "la ruta solicitada"} en este proyecto y sesión; consulta CodeGraph antes de editar.`, "warning");
	});

	pi.on("tool_execution_end", async (event: any, ctx: any) => {
		const name = String(event?.toolName ?? "");
		if (name === "edit" || name === "write" || name === "mcp__gomemory__save_memory") {
			triggerAutoRefresh(cwdOf(ctx));
		}
	});

	pi.on("agent_end", async (_event: any, ctx: any) => {
		if (isPlanModeActive()) return;
		triggerAutoRefresh(cwdOf(ctx));
	});

	pi.on("before_agent_start", async (event: any, ctx: any) => {
		impactNotices.clear();
		const current = (pending ??= load(cwdOf(ctx)));
		const mem = await current;
		if ("error" in mem) {
			if (pending === current) pending = undefined;
			if (!warned) {
				warned = true;
				ctx?.ui?.notify?.(`gomemory: sin contexto en esta sesión (${mem.error})`, "warning");
			}
		}
		const opts = event?.systemPromptOptions;
		if (!opts) return;
		opts.sections ??= {};
		opts.sections[SECTION] = buildSection(mem, opts.selectedTools ?? [], { fusion: isFusionStep(sharedHcdUnit()) });
	});
}
