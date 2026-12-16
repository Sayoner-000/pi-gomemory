/**
 * gomemory-status.ts — TUI Status Bar & Token Usage Monitor para Pi Coding Agent
 *
 * Emula la estética y métricas de la TUI de gomemory y la barra de consumo de tokens
 * (estilo claude-token-usage de Sayoner-000) adaptada al ecosistema de Pi.
 */

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { basename, join } from "node:path";
import type { AssistantMessage } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { paintActiveCapsule, paintFooterCapsule, themeFingerprint } from "./lib/gomemory-render.ts";
import { LASER_PULSE_STEPS, laserPulseLevel, renderLaserRow } from "./gomemory-banner.ts";

export type StatusGlyphs = { mode: "nerd" | "unicode"; brand: string; branch: string; folder?: string; hcd?: string; powerlineLeft?: string; powerlineRight?: string };
let activeGlyphs: StatusGlyphs = { mode: "unicode", brand: "◆", branch: "", folder: "", hcd: "◆" };
void import("./gomemory-glyphs.ts")
	.then((m) => {
		if (typeof m?.resolveGlyphs === "function") activeGlyphs = m.resolveGlyphs();
	})
	.catch(() => {});

export interface FooterTheme {
	fg(role: string, text: string): string;
	getFgAnsi?(role: string): string;
	getBgAnsi?(role: string): string;
	style?(text: string, opts: { fg?: string; bold?: boolean }): string;
}

export interface FooterHcdInfo {
	unitId: string;
	stage: string;
	lane?: string;
}

export const HCD_STATE_KEY = Symbol.for("pi-gomemory.hcd");
const PLAN_STATE_KEY = Symbol.for("pi-gomemory.plan");

export interface SharedHcdState {
	unit: FooterHcdInfo | null;
	subscribe(listener: () => void): () => void;
	set(next: FooterHcdInfo | null): void;
}

export function hcdState(): SharedHcdState {
	const g = globalThis as any;
	if (!g[HCD_STATE_KEY]) {
		const listeners = new Set<() => void>();
		const state: SharedHcdState = {
			unit: null,
			subscribe(listener) {
				listeners.add(listener);
				return () => listeners.delete(listener);
			},
			set(next) {
				if (state.unit?.unitId === next?.unitId && state.unit?.stage === next?.stage && state.unit?.lane === next?.lane) return;
				state.unit = next ? { ...next } : null;
				for (const l of listeners) {
					try {
						l();
					} catch {
						// un suscriptor roto no impide actualizar el pie
					}
				}
			},
		};
		g[HCD_STATE_KEY] = state;
	}
	return g[HCD_STATE_KEY];
}

function readConfiguredMcpCount(agentDir?: string): number {
	const dir = agentDir || process.env.PI_CODING_AGENT_DIR || join(homedir(), ".pi", "agent");
	try {
		const data = JSON.parse(readFileSync(join(dir, "mcp.json"), "utf8"));
		const servers = data?.mcpServers;
		if (!servers || typeof servers !== "object") return 0;
		let count = 0;
		for (const cfg of Object.values(servers)) {
			if (cfg && typeof cfg === "object" && (cfg as any).enabled === false) continue;
			count++;
		}
		return count;
	} catch {
		return 0;
	}
}

export interface FooterLine1Data {
	currentContextTokens: number;
	contextLimit: number;
	input: number;
	output: number;
	cacheRead: number;
	cost: number;
	usingSubscription?: boolean;
	modelLabel: string;
	thinkingLevel?: string;
	hcd?: FooterHcdInfo | null;
}

const EFFORT_SYMBOL: Record<string, string> = {
	minimal: "○",
	low: "◎",
	medium: "◶",
	high: "◕",
	xhigh: "◉",
	max: "●",
};

export function formatCompactTokens(n: number): string {
	if (!Number.isFinite(n) || n <= 0) return "0";
	if (n < 1000) return `${Math.round(n)}`;
	if (n < 1_000_000) return `${(n / 1000).toFixed(1)}k`;
	return `${(n / 1_000_000).toFixed(2)}M`;
}

function styled(theme: FooterTheme, text: string, fg: string, bold = false): string {
	if (typeof theme.style === "function") return theme.style(text, { fg, bold });
	return theme.fg(fg, text);
}

function footerCapsule(theme: FooterTheme, glyphs: StatusGlyphs, kind: "brand" | "hcd" | "hcd-active" | "hcd-done" | "hcd-pending" | "plan", text: string): string | undefined {
	if (process.env.NO_COLOR) return;
	try {
		const caps = glyphs.mode === "nerd" && glyphs.powerlineLeft && glyphs.powerlineRight
			? { left: glyphs.powerlineLeft, right: glyphs.powerlineRight } : undefined;
		// HCD-134: la etapa activa de la ruta destaca con el accent aclarado (concepto «Riel · 1 fila»).
		if (kind === "hcd-active") {
			const fgOf = (role: string) => theme.getFgAnsi?.(role) ?? "";
			return paintActiveCapsule(text, fgOf("accent"), fgOf("text"), fgOf("scrollbarTrack"), caps)
				?? footerCapsule(theme, glyphs, "hcd", text);
		}
		const background = kind === "brand" ? theme.getFgAnsi?.("accent")
			: theme.getBgAnsi?.(kind === "hcd" ? "customMessageBg" : "selectedBg");
		const foreground = theme.getFgAnsi?.(kind === "hcd" ? "customMessageLabel"
			: kind === "hcd-done" ? "success" : kind === "hcd-pending" ? "muted" : "text");
		return background ? paintFooterCapsule(text, foreground ?? "", background, kind === "brand" ? 38 : 48, caps) : undefined;
	} catch {
		return undefined;
	}
}

function fitFooter(width: number, variants: Array<[left: string, right: string]>, fallback: string): string {
	if (width <= 0) return "";
	for (const [left, right] of variants) {
		const space = width - visibleWidth(left) - visibleWidth(right);
		if (space >= (left && right ? 2 : 0)) {
			return right && left ? left + " ".repeat(space) + right : left || right;
		}
	}
	// Cut only unstyled fallback text; never split a capsule or SGR sequence.
	return truncateToWidth(fallback, width, "…");
}

const HCD_STAGES = {
	define: "def.", clarify: "clar.", approve: "appr.", slice: "sl.",
	tasks: "tasks", implement: "impl.", verify: "ver.", close: "close",
} as const;
type HcdStage = keyof typeof HCD_STAGES;
const FAST_STAGES: HcdStage[] = ["define", "tasks", "implement", "verify", "close"];
const FULL_STAGES: HcdStage[] = ["define", "clarify", "approve", "slice", "tasks", "implement", "verify", "close"];

export type HcdRouteCellState = "done" | "active" | "pending";
/** Columnas de una cápsula visible de la ruta, relativas al inicio de la ruta. */
export interface HcdRouteCell {
	start: number;
	width: number;
	state: HcdRouteCellState;
}
/** Ruta elegida para el ancho dado y la geometría de sus cápsulas (HCD-133, riel). */
export interface HcdRouteLayout {
	text: string;
	width: number;
	cells: HcdRouteCell[];
}

export function hcdRouteLayout(unit: FooterHcdInfo | null, width: number, theme: FooterTheme, glyphs: StatusGlyphs): HcdRouteLayout | null {
	if (!unit || width <= 0 || !Object.hasOwn(HCD_STAGES, unit.stage)) return null;
	const stage = unit.stage as HcdStage;
	const lane = unit.lane === "full" ? FULL_STAGES : unit.lane === "fast"
		? (stage === "clarify" ? ["define", "clarify", ...FAST_STAGES.slice(1)] as HcdStage[] : FAST_STAGES)
		: [stage];
	const active = lane.indexOf(stage);
	const steps = active < 0 ? [stage] : lane;
	const index = steps.indexOf(stage);
	const stateOf = (i: number): HcdRouteCellState => i < index ? "done" : i === index ? "active" : "pending";
	const chip = (step: HcdStage, i: number, short: boolean) => {
		const label = `${i < index ? "✓" : i === index ? "●" : "○"} ${short ? HCD_STAGES[step] : step}`;
		const kind = i === index ? "hcd-active" : i < index ? "hcd-done" : "hcd-pending";
		return footerCapsule(theme, glyphs, kind, label)
			?? styled(theme, label, i === index ? "accent" : i < index ? "success" : "muted", i === index);
	};
	// Cada pieza es una cápsula (con su estado) o texto de unión; la geometría sale de sumar anchos visibles.
	type Piece = { text: string; state?: HcdRouteCellState };
	const build = (pieces: Piece[]): HcdRouteLayout => {
		let col = 0;
		const cells: HcdRouteCell[] = [];
		for (const p of pieces) {
			const w = visibleWidth(p.text);
			if (p.state) cells.push({ start: col, width: w, state: p.state });
			col += w;
		}
		return { text: pieces.map((p) => p.text).join(""), width: col, cells };
	};
	// HCD-133: sin píldora `/hcd`; toda ceremonia empieza en la primera etapa del carril.
	const arrow: Piece = { text: theme.fg("dim", " → ") };
	const dots: Piece = { text: theme.fg("dim", "…") };
	const join = (pieces: Piece[]) => pieces.flatMap((p, i) => i === 0 ? [p] : [arrow, p]);
	const route = (short: boolean) => join(steps.map((step, i) => ({ text: chip(step, i, short && i !== index), state: stateOf(i) })));
	const current: Piece = { text: chip(stage, index, false), state: "active" };
	const ellipsis = join([...(index > 0 ? [dots] : []), current, ...(index < steps.length - 1 ? [dots] : [])]);
	for (const pieces of [route(false), route(true), ellipsis, [current], [{ text: chip(stage, index, true), state: "active" as const }]]) {
		const layout = build(pieces);
		if (layout.width <= width) return layout;
	}
	const text = truncateToWidth(`● ${HCD_STAGES[stage]}`, width, "…");
	return { text, width: visibleWidth(text), cells: [] };
}

export function renderHcdRoute(unit: FooterHcdInfo | null, width: number, theme: FooterTheme, glyphs: StatusGlyphs): string {
	return hcdRouteLayout(unit, width, theme, glyphs)?.text ?? "";
}

const railCenter = (cell: HcdRouteCell) => cell.start + Math.floor(cell.width / 2);

/** Intervalo entre pasos de la cabeza del riel mientras recorre las celdas. */
export const RAIL_STEP_MS = 28;
/** Intervalo entre tonos del latido de la cabeza en reposo (HCD-134: 8 tonos, ciclo de 1,4 s). */
export const RAIL_PULSE_MS = 175;

/**
 * Siguiente columna de la cabeza del riel: avanza hacia `target` a pasos cada vez
 * más cortos (un quinto de lo que falta, al menos una celda) y llega exacta. Sin
 * posición previa o con movimiento reducido salta directamente al destino.
 */
export function stepRailHead(current: number | null, target: number | null, reduced: boolean): number | null {
	if (target === null) return null;
	if (current === null || reduced) return target;
	const distance = target - current;
	if (distance === 0) return target;
	return current + Math.sign(distance) * Math.max(1, Math.ceil(Math.abs(distance) / 5));
}

/**
 * Intervalo del temporizador único del riel (HCD-134): recorre cada `RAIL_STEP_MS` hasta el
 * destino y, ya en reposo, late cada `RAIL_PULSE_MS`. Sin unidad, con movimiento reducido
 * (la cabeza salta y queda fija) o sin color en reposo (no hay tono que cambiar), `null`.
 */
export function railTimerDelay(head: number | null, target: number | null, reduced: boolean, noColor: boolean): number | null {
	if (target === null || reduced) return null;
	if (head !== target) return RAIL_STEP_MS;
	return noColor ? null : RAIL_PULSE_MS;
}

/** Movimiento reducido según los indicadores de gomemory (`--no-motion` y sus variables). */
export function railMotionReduced(env: NodeJS.ProcessEnv = process.env, argv: readonly string[] = process.argv): boolean {
	const on = (value: string | undefined) => Boolean(value) && value !== "0" && value?.toLowerCase() !== "false";
	return on(env.GOMEMORY_NO_MOTION) || on(env.GOMEMORY_REDUCED_MOTION) || argv.includes("--no-motion");
}

/** Columna donde descansa la cabeza del riel: bajo el centro de la cápsula activa. */
export function hcdRailTarget(layout: HcdRouteLayout | null): number | null {
	const active = layout?.cells.find((c) => c.state === "active");
	return active ? railCenter(active) : null;
}

/**
 * Fila del riel (HCD-133): el láser de la cabecera (`renderLaserRow`: estela, haz de
 * sextante y cabeza █) desde la columna 0 hasta `head`, y una marca `·` bajo cada
 * etapa pendiente que quede detrás de la cabeza. Mide como mucho lo que la ruta.
 * `headLevel` (HCD-134) es la opacidad del latido de la cabeza; sin color o sin RGB no aplica.
 */
export function renderHcdRail(layout: HcdRouteLayout | null, head: number, theme: FooterTheme, noColor = Boolean(process.env.NO_COLOR), headLevel = 1): string {
	if (!layout || hcdRailTarget(layout) === null) return "";
	const end = Math.max(0, Math.min(Math.floor(head), layout.width - 1));
	const marks = layout.cells.filter((c) => c.state === "pending").map(railCenter).filter((col) => col > end);
	const headerTheme = {
		fg: (role: string, text: string) => theme.fg(role, text),
		bold: (text: string) => typeof theme.style === "function" ? theme.style(text, { bold: true }) : text,
		getFgAnsi: theme.getFgAnsi ? (role: string) => theme.getFgAnsi!(role) : undefined,
		getBgAnsi: theme.getBgAnsi ? (role: string) => theme.getBgAnsi!(role) : undefined,
	};
	let out = renderLaserRow(noColor, headerTheme, end + 1, "", headLevel);
	let col = end + 1;
	for (const mark of marks) {
		out += " ".repeat(mark - col) + (noColor ? "·" : theme.fg("dim", "·"));
		col = mark + 1;
	}
	return out;
}

// Give each footer section room without costing rows in short panes.
export function footerPadding(width: number, height: number) {
	const tall = height >= 26;
	return { inset: width >= 32 ? 1 : 0, sectionGap: width >= 64 && tall, metricsGap: tall };
}

export function layoutFooterRows(progress: string, metrics: string, project: string, hasUnit: boolean, padding: ReturnType<typeof footerPadding>, rail = ""): string[] {
	const lines: string[] = [];
	if (progress) {
		lines.push(progress);
		// HCD-133: el riel va pegado a la ruta, con el mismo margen lateral para alinear columnas.
		if (rail) lines.push(rail);
		// Aire tras la ruta HCD o la actividad del modelo («Modelo: …»), también sin unidad.
		if (padding.sectionGap) lines.push("");
	}
	lines.push(metrics);
	if (metrics && project && padding.metricsGap) lines.push("");
	lines.push(project);
	return padding.inset ? lines.map((line) => line ? ` ${line}` : line) : lines;
}

const ACTIVITY = {
	running: ["En curso", "Curso", "E"], thinking: ["Razonando", "Raz.", "R"],
	responding: ["Respondiendo", "Resp.", "T"], tool: ["Ejecutando herramienta", "Herr.", "H"],
} as const;
type ModelActivity = keyof typeof ACTIVITY;

export function observeModelActivity(pi: Pick<ExtensionAPI, "on">, notify: (activity: ModelActivity | null) => void) {
	let last: ModelActivity | null = null;
	const tools = new Set<string>();
	const publish = (next: ModelActivity | null) => {
		if (last === next) return;
		last = next;
		notify(next);
	};
	const reset = () => { tools.clear(); publish(null); };
	pi.on("turn_start", () => publish("running"));
	pi.on("message_update", ({ assistantMessageEvent: event }) => {
		if (tools.size) return;
		switch (event.type) {
			case "thinking_start": case "thinking_delta": publish("thinking"); break;
			case "text_start": case "text_delta": publish("responding"); break;
			case "thinking_end": case "text_end": case "toolcall_start": publish("running"); break;
		}
	});
	pi.on("tool_execution_start", ({ toolCallId }) => {
		tools.add(toolCallId);
		publish("tool");
	});
	pi.on("tool_execution_end", ({ toolCallId }) => {
		if (tools.delete(toolCallId) && tools.size === 0) publish("running");
	});
	pi.on("turn_end", reset);
	pi.on("agent_settled", reset);
	pi.on("session_shutdown", reset);
}

export function renderFooterProgress(unit: FooterHcdInfo | null, activity: ModelActivity | null, width: number, theme: FooterTheme, glyphs: StatusGlyphs): string {
	return footerProgress(unit, activity, width, theme, glyphs).text;
}

/** Fila de progreso y la ruta que lleva al principio (HCD-133: el riel se alinea con ella). */
export function footerProgress(unit: FooterHcdInfo | null, activity: ModelActivity | null, width: number, theme: FooterTheme, glyphs: StatusGlyphs): { text: string; route: HcdRouteLayout | null } {
	const routeAt = (w: number) => hcdRouteLayout(unit, w, theme, glyphs);
	const only = (route: HcdRouteLayout | null) => ({ text: route?.text ?? "", route });
	if (!activity || width <= 0) return only(routeAt(width));
	const [long, short, tiny] = ACTIVITY[activity];
	const label = (text: string) => footerCapsule(theme, glyphs, "plan", text) ?? styled(theme, text, "text", true);
	const full = label(`Modelo: ${long}`);
	const compact = label(`M: ${short}`);
	const route = routeAt(width);
	if (!route) return { text: fitFooter(width, [[full, ""], [compact, ""]], `M:${short}`), route: null };
	const separator = theme.fg("dim", " · ");
	for (const chip of [full, compact]) {
		if (visibleWidth(route.text + separator + chip) <= width) return { text: route.text + separator + chip, route };
	}
	const budget = width - visibleWidth(separator + compact);
	const abbreviated = budget >= 6 ? routeAt(budget) : null;
	if (abbreviated?.text) return { text: abbreviated.text + separator + compact, route: abbreviated };
	const minimal = ` · M:${tiny}`;
	const left = routeAt(width - visibleWidth(minimal));
	return left?.text ? { text: left.text + minimal, route: left } : only(route);
}

/**
 * Línea 1 del pie propio de pi-gomemory (HCD-097), alineada con agy-gomemory/DESIGN.md:
 * izquierda: `<glifo> mem  ━─── % (usado/límite) │ ↑in ↓out [· caché XX%] [│ $coste [sub]]`
 * derecha:   `[◆ HCD-NNN stage · ]modelo [◔ thinking]`
 */
export function renderFooterLine1(
	data: FooterLine1Data,
	width: number,
	theme: FooterTheme,
	glyphs: StatusGlyphs = activeGlyphs,
): string {
	const limit = data.contextLimit > 0 ? data.contextLimit : 200_000;
	const current = Math.max(0, data.currentContextTokens || 0);
	const ratio = Math.min(1, Math.max(0, current / limit));
	const pct = Math.round(ratio * 100);

	const barLen = width >= 100 ? 12 : width >= 80 ? 10 : 8;
	const filled = Math.min(barLen, Math.max(current > 0 ? 1 : 0, Math.round(ratio * barLen)));
	const barRole: "accent" | "warning" | "error" = ratio >= 0.8 ? "error" : ratio >= 0.5 ? "warning" : "accent";
	const bar =
		(filled > 0 ? theme.fg(barRole, "━".repeat(filled)) : "") +
		(barLen - filled > 0 ? theme.fg("dim", "─".repeat(barLen - filled)) : "");

	const brandGlyph = glyphs.brand || "◆";
	const brand = footerCapsule(theme, glyphs, "brand", `${brandGlyph} mem`) ?? styled(theme, `${brandGlyph} mem`, "accent", true);
	const pctStyled = styled(theme, `${pct}%`, barRole, true);
	const windowText = theme.fg("muted", `(${formatCompactTokens(current)}/${formatCompactTokens(limit)})`);
	const sep = theme.fg("dim", " │ ");
	const dot = theme.fg("dim", " · ");

	const tokParts: string[] = [
		theme.fg("muted", `↑${formatCompactTokens(data.input)} ↓${formatCompactTokens(data.output)}`),
	];
	if (data.cacheRead > 0) {
		const denom = Math.max(0, data.input) + data.cacheRead;
		const cachePct = denom > 0 ? Math.min(100, Math.round((data.cacheRead / denom) * 100)) : 0;
		tokParts.push(theme.fg("muted", `caché ${cachePct}%`));
	}

	const contextGroup = `${brand}  ${bar} ${pctStyled} ${windowText}`;
	let left = `${contextGroup}${sep}${tokParts.join(dot)}`;
	if (data.cost > 0 || data.usingSubscription) {
		const costStr = styled(theme, `$${data.cost.toFixed(2)}`, data.cost > 0 ? "warning" : "muted");
		const subStr = data.usingSubscription ? theme.fg("warning", " sub") : "";
		left += `${sep}${costStr}${subStr}`;
	}

	const rightParts: string[] = [];
	let unit = "";
	if (data.hcd?.unitId) {
		const hcdGlyph = glyphs.hcd || "◆";
		const label = `${hcdGlyph} ${data.hcd.unitId}`;
		const stage = data.hcd.stage ? ` ${data.hcd.stage}` : "";
		unit = footerCapsule(theme, glyphs, "hcd", label) ?? styled(theme, label, "accent", true);
		rightParts.push(footerCapsule(theme, glyphs, "hcd", label + stage) ?? (styled(theme, label, "accent", true) + theme.fg("muted", stage)));
	}
	const modelText = theme.fg("muted", data.modelLabel || "default");
	const level = data.thinkingLevel && data.thinkingLevel !== "off" ? data.thinkingLevel : "";
	const effort = level ? ` ${theme.fg("accent", `${EFFORT_SYMBOL[level] ?? "◶"} ${level}`)}` : "";
	rightParts.push(`${modelText}${effort}`);

	const fullRight = rightParts.join(dot);
	const modelShort = theme.fg("muted", truncateToWidth(data.modelLabel || "default", 18, "…"));
	const compactRight = [unit, modelShort].filter(Boolean).join(dot);
	const compactContext = `${brand} ${pctStyled} ${windowText}`;
	return fitFooter(width, [
		[left, fullRight], [`${contextGroup}${sep}${tokParts[0]}`, fullRight],
		[contextGroup, compactRight], [compactContext, compactRight],
		[compactContext, unit || modelShort], [`${brand} ${pctStyled}`, unit || modelShort],
	], `mem ${pct}%${data.hcd?.unitId ? ` · ${data.hcd.unitId}` : ""}`);
}

export interface GitWorkingStats {
	add: number;
	del: number;
	status?: string;
}

const GIT_CONFLICT_CODES = new Set(["DD", "AU", "UD", "UA", "DU", "AA", "UU"]);

export function parseGitNumstat(stdout: string): { add: number; del: number } {
	let add = 0;
	let del = 0;
	for (const line of String(stdout ?? "").split("\n")) {
		const m = /^(\d+)\s+(\d+)/.exec(line);
		if (m) {
			add += Number(m[1]);
			del += Number(m[2]);
		}
	}
	return { add, del };
}

export function parseGitPorcelainStatus(stdout: string): string | undefined {
	let conflicted = false;
	let modified = false;
	let untracked = false;
	let ahead: number | undefined;
	let behind: number | undefined;
	for (const line of String(stdout ?? "").split("\n")) {
		if (line.startsWith("## ")) {
			ahead = Number(/ahead (\d+)/.exec(line)?.[1]) || undefined;
			behind = Number(/behind (\d+)/.exec(line)?.[1]) || undefined;
			continue;
		}
		const code = line.slice(0, 2);
		if (code === "??") untracked = true;
		else if (GIT_CONFLICT_CODES.has(code)) {
			conflicted = true;
			modified = true;
		} else if (line.trim()) {
			modified = true;
		}
	}
	let status = "";
	if (conflicted) status += "=";
	if (modified) status += "!";
	if (untracked) status += "?";
	if (ahead) status += `↑${ahead}`;
	if (behind) status += `↓${behind}`;
	return status || undefined;
}

export type GitRunner = (args: string[], signal?: AbortSignal) => Promise<string>;

/**
 * Ejecuta git con aborto propio en vez de `execFile(..., { signal })`. Si el spawn
 * falla (cwd inexistente, git ausente), Node informa el ENOENT en un tick posterior y
 * el hijo queda sin pid pero con el handle vivo; abortar en ese hueco hace que
 * `kill()` acabe en kill(0, SIGTERM) y termine todo el grupo de procesos (Pi o el
 * runner de tests). Solo se señaliza un hijo que tenga pid.
 */
export function runGit(
	cwd: string,
	args: string[],
	signal?: AbortSignal,
	spawn: typeof execFile = execFile,
): Promise<string> {
	return new Promise((resolve, reject) => {
		if (signal?.aborted) return reject(new Error("aborted"));
		let onAbort = () => {};
		const child = spawn("git", args, { cwd, timeout: 2000, maxBuffer: 8 * 1024 * 1024 }, (err, stdout) => {
			signal?.removeEventListener("abort", onAbort);
			if (err) reject(err);
			else resolve(String(stdout));
		});
		onAbort = () => {
			if (child.pid) child.kill();
		};
		signal?.addEventListener("abort", onAbort, { once: true });
	});
}

export async function readGitWorkingStats(
	cwd: string,
	runner?: GitRunner,
	signal?: AbortSignal,
): Promise<GitWorkingStats | undefined> {
	const run: GitRunner = runner ?? ((args, sig) => runGit(cwd, args, sig));
	try {
		const [numstat, statusOut] = await Promise.all([
			run(["--no-optional-locks", "diff-index", "-M", "--numstat", "HEAD", "--"], signal),
			run(["--no-optional-locks", "status", "--porcelain", "--branch"], signal).catch(() => ""),
		]);
		if (signal?.aborted) return undefined;
		const { add, del } = parseGitNumstat(numstat);
		const status = parseGitPorcelainStatus(statusOut);
		return status ? { add, del, status } : { add, del };
	} catch {
		return undefined;
	}
}

export interface FooterLine2Data {
	cwdLabel: string;
	gitBranch?: string;
	gitStats?: GitWorkingStats | null;
	mcpCount?: number;
	version?: string;
	planStatus?: string;
	updatesAvailable?: boolean;
	updatesLabel?: string;
	extraStatuses?: string[];
}

const HAS_ANSI_RE = /\x1b\[[0-9;]*m/;

function colorGitStatus(theme: FooterTheme, status: string): string {
	let out = "";
	let role = "dim";
	for (const ch of status) {
		if (ch === "=" || ch === "↓") role = "error";
		else if (ch === "!") role = "warning";
		else if (ch === "?") role = "muted";
		else if (ch === "↑") role = "success";
		else if (!/[0-9]/.test(ch)) role = "dim";
		out += theme.fg(role, ch);
	}
	return out;
}

/**
 * Línea 2 del pie propio de pi-gomemory (HCD-097):
 * izquierda: `dir [· rama [=!?⇡⇣](+N −M)] [│ MCP N]`
 * derecha:   `[vX.Y.Z] · [PLAN ON/OFF con ANSI real] · [↑ actualizaciones] · [otros chips]`
 */
export function renderFooterLine2(
	data: FooterLine2Data,
	width: number,
	theme: FooterTheme,
	glyphs: StatusGlyphs = activeGlyphs,
): string {
	const sep = theme.fg("dim", " │ ");
	const dot = theme.fg("dim", " · ");
	const folderPrefix = glyphs.mode === "nerd" && glyphs.folder ? glyphs.folder : "";
	const branchPrefix = glyphs.mode === "nerd" && glyphs.branch ? glyphs.branch : "";

	const leftGroup: string[] = [];
	if (data.cwdLabel) {
		leftGroup.push(theme.fg("accent", `${folderPrefix}${data.cwdLabel}`));
	}
	if (data.gitBranch) {
		let gitPart = theme.fg("muted", `${branchPrefix}${data.gitBranch}`);
		const s = data.gitStats;
		if (s?.status) {
			gitPart += theme.fg("dim", " [") + colorGitStatus(theme, s.status) + theme.fg("dim", "]");
		}
		if (s && (s.add > 0 || s.del > 0)) {
			const gap = s.status ? "" : " ";
			gitPart +=
				gap +
				theme.fg("dim", "(") +
				theme.fg("success", `+${s.add}`) +
				" " +
				theme.fg("error", `−${s.del}`) +
				theme.fg("dim", ")");
		}
		leftGroup.push(gitPart);
	}

	let left = leftGroup.join(dot);
	if (typeof data.mcpCount === "number" && data.mcpCount > 0) {
		const mcpText = theme.fg("muted", `MCP ${data.mcpCount}`);
		left = left ? `${left}${sep}${mcpText}` : mcpText;
	}

	const rightParts: string[] = [];
	if (data.version) {
		rightParts.push(HAS_ANSI_RE.test(data.version) ? data.version : theme.fg("muted", data.version));
	}
	let plan = "";
	let planLabel = "";
	if (data.planStatus) {
		const plain = data.planStatus.replace(/\x1b\[[0-9;]*m/g, "");
		const [label, ...hint] = plain.split(" · ");
		const chip = footerCapsule(theme, glyphs, "plan", label);
		planLabel = label;
		plan = chip ?? theme.fg("muted", label);
		rightParts.push(chip ? chip + (hint.length ? dot + theme.fg("muted", hint.join(" · ")) : "")
			: HAS_ANSI_RE.test(data.planStatus) ? data.planStatus : theme.fg("muted", data.planStatus));
	}
	const updateText = data.updatesLabel?.trim() || UPDATES_LABEL;
	if (data.updatesAvailable) {
		rightParts.push(styled(theme, updateText, "warning", true));
	}
	for (const extra of data.extraStatuses ?? []) {
		const clean = String(extra ?? "").trim();
		if (!clean) continue;
		rightParts.push(HAS_ANSI_RE.test(clean) ? clean : theme.fg("muted", clean));
	}

	const compactPath = [data.cwdLabel, data.gitBranch].filter(Boolean).join(" · ");
	const pathChip = (max: number) => theme.fg("muted", truncateToWidth(compactPath, max, "…"));
	const update = data.updatesAvailable ? styled(theme, updateText, "warning", true) : "";
	const planAndUpdate = [plan, update].filter(Boolean).join(dot);
	return fitFooter(width, [
		[left, rightParts.join(dot)],
		[pathChip(27), planAndUpdate],
		[pathChip(12), planAndUpdate],
		["", planAndUpdate],
		[pathChip(27), plan || update],
		[pathChip(12), plan || update],
		["", plan || update],
	], planLabel || compactPath);
}

/** Aviso de actualizaciones del meta-harness (HCD-029); la instalación sigue en el launcher. */
export const UPDATES_LABEL = "↑ actualizaciones disponibles";
const UPDATES_STATUS_KEY = "gomemory-updates";
/** `pi-gomemory-setup deps-status` sale con 10 cuando hay algo desactualizado. */
const DEPS_OUTDATED_EXIT = 10;
/** Intervalo de comprobación en sesión (HCD-131); deps-refresh respeta el TTL de 1 h. */
export const DEFAULT_UPDATE_POLL_MS = 15 * 60 * 1000;

export interface OutdatedDep {
	name: string;
	current: string;
	latest: string;
	command: string;
}

export function resolveUpdatePollMs(env: NodeJS.ProcessEnv = process.env): number {
	const raw = String(env.PI_GOMEMORY_UPDATE_POLL_MS ?? "").trim();
	const n = Number(raw);
	if (!raw || !Number.isFinite(n) || n < 10) return DEFAULT_UPDATE_POLL_MS;
	return Math.floor(n);
}

export function parseDepsStatusNotice(stderr: string): OutdatedDep[] {
	const plain = String(stderr ?? "").replace(/\x1b\[[0-9;]*m/g, "");
	const out: OutdatedDep[] = [];
	for (const line of plain.split(/\r?\n/)) {
		const m = /^\s*([A-Za-z0-9._-]+)\s+(\S+)\s*(?:→|->)\s*(\S+)(?:\s+\(([^)]+)\))?/.exec(line);
		if (!m) continue;
		out.push({
			name: m[1],
			current: m[2],
			latest: m[3],
			command: (m[4] ?? "").trim(),
		});
	}
	return out;
}

export function formatUpdatesFooterLabel(items: readonly OutdatedDep[]): string {
	if (items.length === 0) return UPDATES_LABEL;
	if (items.length === 1) {
		const d = items[0];
		const hint = d.name === "pi-gomemory" ? "" : " · /componentes";
		return `↑ ${d.name} ${d.current}→${d.latest}${hint}`;
	}
	const names = items.map((d) => d.name).join(", ");
	const hasTools = items.some((d) => d.name !== "pi-gomemory");
	return `↑ actualizar: ${names}${hasTools ? " · /componentes" : ""}`;
}

export function formatUpdatesNotification(items: readonly OutdatedDep[]): string {
	if (items.length === 0) return "";
	const list = items.map((d) => `${d.name} (${d.current} → ${d.latest})`).join(", ");
	const hasSelf = items.some((d) => d.name === "pi-gomemory");
	const hasTools = items.some((d) => d.name !== "pi-gomemory");
	const action =
		hasSelf && hasTools
			? "Usa /componentes para actualizar herramientas o pi-gomemory-setup update para pi-gomemory."
			: hasSelf
				? "Actualiza en tu terminal con: pi-gomemory-setup update."
				: "Usa /componentes para actualizar sin salir de Pi.";
	return `Actualizaciones disponibles: ${list}. ${action}`;
}

export function parseStartupUpdateNotice(
	raw: string | undefined,
): { level: "info" | "warning" | "error"; message: string } | null {
	if (!raw) return null;
	const tab = raw.indexOf("\t");
	const rawLevel = tab >= 0 ? raw.slice(0, tab).trim().toLowerCase() : "info";
	const rawMsg = tab >= 0 ? raw.slice(tab + 1) : raw;
	const clean = rawMsg
		.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
		.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, " ")
		.trim();
	if (!clean) return null;
	const level = rawLevel === "warning" || rawLevel === "error" ? rawLevel : "info";
	return { level, message: clean };
}

/** `pi-gomemory-setup skills-sync --check` sale con 10 si hay skills desfasadas (HCD-080). */
const SKILLS_DRIFT_EXIT = 10;
/** Un bash que actualizó gomemory: sus skills pueden haber cambiado (HCD-080). */
const MEM_UPDATE_RE = /(^|[\s;&|(])mem\s+update\b/;

/**
 * Lee la salida de `skills-sync --check`: las desfasadas que la sincronización
 * repone y las editadas localmente que no toca (Q1), cada grupo en su línea.
 */
export function skillsCheckReport(stderr: string): { drifted: string[]; edited: string[] } {
	const names = (re: RegExp) => {
		const m = re.exec(stderr ?? "");
		return m ? m[1].split(",").map((s) => s.trim()).filter(Boolean) : [];
	};
	return {
		drifted: names(/desfasadas en [^:\n]*:\s*([^\n]*?)\.\s*Ejecuta/),
		edited: names(/editadas localmente[^:\n]*:\s*([^\n]*?)\.\s*Ejecuta/),
	};
}

/** Plazo de `/componentes` para `sync`: hasta cinco instaladores de 10 min (HCD-076, N4). */
export const COMPONENTS_SYNC_TIMEOUT_MS = 60 * 60 * 1000;

type ComponentRow = {
	name: string;
	kind: "self" | "tool" | "package";
	required: boolean;
	installed: boolean;
	current: string;
	latest: string;
	outdated: boolean;
	error: string;
};
type SyncRow = { name: string; action: string; from: string; to: string; error?: string };

function sanitizeComponentError(raw: string): string {
	const clean = String(raw ?? "")
		.replace(/\x1b\[[0-9;?]*[ -/]*[@-~]/g, "")
		.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, " ")
		.trim();
	return clean.length > 80 ? `${clean.slice(0, 79)}…` : clean;
}

function componentVersion(c: ComponentRow): string {
	if (!c.installed) return c.latest ? `no instalado → ${c.latest}` : "no instalado";
	if (c.error) return `${c.current || "?"} · error al comprobar: ${sanitizeComponentError(c.error)}`;
	if (c.outdated) return `${c.current} → ${c.latest} (actualización disponible)`;
	return c.current ? `${c.current} (al día)` : "versión desconocida";
}

const SYNC_ACTIONS: Record<string, string> = {
	installed: "instalado",
	updated: "actualizado",
	current: "al día",
	failed: "falló",
	skipped: "omitido",
};

/** Etiqueta para bloques de razonamiento colapsados (HCD-066, 2A; ampliada en HCD-098). */
export const HIDDEN_THINKING_LABEL = "(thinking...)";
export const DEFAULT_THINKING_PREVIEW_LINES = 3;

export function formatThinkingDuration(ms: number): string {
	const safe = Number.isFinite(ms) && ms > 0 ? ms : 0;
	if (safe < 1000) return `${Math.round(safe)}ms`;
	return `${(safe / 1000).toFixed(1)}s`;
}

export function resolveThinkingPreviewLines(env: NodeJS.ProcessEnv = process.env): number {
	const raw = String(env.PI_GOMEMORY_THINKING_LINES ?? "").trim();
	const n = Number(raw);
	if (!raw || !Number.isFinite(n) || n < 0) return DEFAULT_THINKING_PREVIEW_LINES;
	return Math.min(20, Math.floor(n));
}

export function formatCompactThinkingPreview(
	text: string,
	maxLines = resolveThinkingPreviewLines(),
): { lines: string[]; omitted: number } {
	const all = String(text ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((l) => l.trimEnd())
		.filter((l) => l.trim() !== "");
	if (maxLines <= 0) return { lines: [], omitted: all.length };
	if (all.length <= maxLines) return { lines: all, omitted: 0 };
	return { lines: all.slice(0, maxLines), omitted: all.length - maxLines };
}
/** Ola de gotitas en glifos de texto puro (sin emojis, HCD-020 Q3 / HCD-066 2A). */
export const THINKING_DROPLET_FRAMES = ["·   ", "•·  ", "●•· ", " •●•", "  ·●", "   ·"] as const;
export const THINKING_INDICATOR_INTERVAL_MS = 110;

const THINKING_SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"] as const;
const THINKING_PATCH_SYM = Symbol.for("pi-gomemory.thinking-progress.patch");

export function extractThinkingHeadline(thinking: string): string {
	const lines = String(thinking ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean);
	// Buscar el último titular **...** o # ... emitido por el razonamiento
	for (let i = lines.length - 1; i >= 0; i--) {
		const bold = /^\*\*([^*]{2,90})\*\*$/.exec(lines[i]);
		if (bold) return bold[1].trim();
		const heading = /^#{1,4}\s+(.{2,90})$/.exec(lines[i]);
		if (heading) return heading[1].trim();
	}
	const first = lines[0] ?? "";
	return first.length > 72 ? first.slice(0, 71) + "…" : first;
}

export interface ThinkingProgressInput {
	thinking: string;
	isStreaming: boolean;
	durationMs?: number;
	maxLines?: number;
	now?: number;
}

export function renderThinkingProgressLines(input: ThinkingProgressInput): string[] {
	const headline = extractThinkingHeadline(input.thinking) || "Razonando";
	const dur = typeof input.durationMs === "number" && input.durationMs > 0 ? formatThinkingDuration(input.durationMs) : "";
	const frameIdx = Math.floor((input.now ?? Date.now()) / 90) % THINKING_SPINNER_FRAMES.length;

	if (!input.isStreaming) {
		const label = dur ? `◆ Pensó durante ${dur} · ${headline}` : `◆ ${headline}`;
		return [label];
	}

	const header = `${THINKING_SPINNER_FRAMES[frameIdx]} ${headline}${dur ? ` · ${dur}` : ""}`;
	const maxLines = input.maxLines ?? resolveThinkingPreviewLines();
	const bodyLines = String(input.thinking ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((l) => l.trim())
		.filter((l) => l && !/^\*\*[^*]+\*\*$/.test(l) && !/^#{1,4}\s+/.test(l));

	if (maxLines <= 0 || bodyLines.length === 0) return [header];
	const tail = bodyLines.slice(-maxLines);
	// Conector ╰ (HCD-101) igual que la salida de herramientas; el recorte es por
	// columnas, no por caracteres, para que CJK y emoji no desborden la línea.
	return [
		header,
		...tail.map((l, i) => `${i === 0 ? "  ╰ " : "    "}${truncateToWidth(l, THINKING_BODY_COLUMNS, "…")}`),
	];
}

/** Columnas de cada línea del cuerpo del thinking, sin contar el sangrado de 4. */
const THINKING_BODY_COLUMNS = 96;
const THINKING_MAX_EXPANDED_LINES = 400;
const THINKING_HINT_TEXT = "clic · Ctrl+T";

export type ThinkingThemeLike = {
	fg(role: string, text: string): string;
	bold?(text: string): string;
	style?(text: string, opts: { fg?: string; bold?: boolean }): string;
};

export interface ThinkingBlockInput {
	thinking: string;
	isStreaming: boolean;
	expanded: boolean;
	width: number;
	durationMs?: number;
	maxLines?: number;
	now?: number;
	theme?: ThinkingThemeLike;
}

function thinkingPainter(theme?: ThinkingThemeLike) {
	const fg = (role: string, text: string) => (typeof theme?.fg === "function" ? theme.fg(role, text) : text);
	const bold = (text: string) =>
		typeof theme?.bold === "function"
			? theme.bold(text)
			: typeof theme?.style === "function"
				? theme.style(text, { bold: true })
				: `\x1b[1m${text}\x1b[22m`;
	return { fg, bold };
}

function parseThinkingHeading(line: string): string | null {
	const bold = /^\*\*([^*]{1,120})\*\*$/.exec(line);
	if (bold) return bold[1].trim();
	const heading = /^#{1,4}\s+(.{1,120})$/.exec(line);
	if (heading) return heading[1].trim();
	return null;
}

function wrapPlainLine(text: string, maxCols: number): string[] {
	const safeCols = Math.max(1, maxCols);
	if (visibleWidth(text) <= safeCols) return [text];
	const words = text.split(/\s+/).filter(Boolean);
	const out: string[] = [];
	let current = "";
	for (const word of words) {
		const candidate = current ? `${current} ${word}` : word;
		if (visibleWidth(candidate) <= safeCols) {
			current = candidate;
		} else {
			if (current) out.push(current);
			current = visibleWidth(word) <= safeCols ? word : truncateToWidth(word, safeCols, "…");
		}
	}
	if (current) out.push(current);
	return out.length > 0 ? out : [truncateToWidth(text, safeCols, "…")];
}

/**
 * Renderiza un bloque de razonamiento en modo documento estilo pi-claude-code (HCD-104):
 * sin cursivas, jerarquía por tokens del tema activo (`accent`/`text`/`muted`/`dim`),
 * guía vertical ` │ ` en columna 1 y ancho adaptable a `width`.
 */
export function renderThinkingBlockLines(input: ThinkingBlockInput): string[] {
	const width = Math.max(1, Math.floor(input.width || 80));
	const p = thinkingPainter(input.theme);
	const title = extractThinkingHeadline(input.thinking);
	const headline = /^\s*(?:razonando|pensando|thinking|pensó)\s*[. …]*$/iu.test(title) ? "" : title;
	const dur = typeof input.durationMs === "number" && input.durationMs > 0 ? formatThinkingDuration(input.durationMs) : "";
	const frameIdx = Math.floor((input.now ?? Date.now()) / 90) % THINKING_SPINNER_FRAMES.length;

	const glyphChar = input.isStreaming ? THINKING_SPINNER_FRAMES[frameIdx] : "◆";
	if (width < 4) return [p.fg("accent", glyphChar)];
	const verbText = truncateToWidth(input.isStreaming ? "Pensando" : "Pensó", width - 3, "…");
	const sep = p.fg("dim", " · ");
	const showHint = input.expanded;

	// Presupuesto de columnas calculado sobre texto plano antes de pintar tokens
	let used = 1 + visibleWidth(glyphChar) + 1 + visibleWidth(verbText);
	const headerParts: string[] = [` ${p.fg("accent", glyphChar)} ${p.bold(p.fg("text", verbText))}`];

	if (dur && used + 3 + visibleWidth(dur) <= width) {
		headerParts.push(p.fg("muted", dur));
		used += 3 + visibleWidth(dur);
	}

	const hintCost = showHint ? 3 + visibleWidth(THINKING_HINT_TEXT) : 0;
	const includeHint = showHint && used + hintCost <= width;
	const reservedForHint = includeHint ? hintCost : 0;

	if (headline) {
		const avail = width - used - reservedForHint - 3;
		if (avail >= 6) {
			const clipped = truncateToWidth(headline, avail, "…");
			headerParts.push(p.fg("muted", clipped));
			used += 3 + visibleWidth(clipped);
		}
	}

	if (includeHint) {
		headerParts.push(p.fg("muted", THINKING_HINT_TEXT));
	}

	const header = headerParts.join(sep);

	// Completado y colapsado: exactamente 1 línea limpia
	if (!input.isStreaming && !input.expanded) {
		return [header];
	}

	const rail = ` ${p.fg("dim", "│")} `;
	const bodyBudget = width - 3;
	const rawLines = String(input.thinking ?? "")
		.replace(/\r\n/g, "\n")
		.split("\n")
		.map((l) => l.trim())
		.filter(Boolean);

	if (!input.expanded) {
		// Streaming colapsado: últimas N líneas de cuerpo bajo guía ` │ `
		const maxLines = input.maxLines ?? (process.env.PI_GOMEMORY_THINKING_LINES?.trim() ? resolveThinkingPreviewLines() : 0);
		const bodyLines = rawLines.filter((l) => parseThinkingHeading(l) === null);
		if (maxLines <= 0 || bodyLines.length === 0) return [header];
		const tail = bodyLines.slice(-maxLines);
		return [
			header,
			...tail.map((l) => `${rail}${p.fg("muted", truncateToWidth(l, bodyBudget, "…"))}`),
		];
	}

	// Vista expandida: conserva cabecera, guía ` │ ` continua y destaca secciones `**...**` / `# ...`
	const out: string[] = [header];
	for (const line of rawLines) {
		if (out.length - 1 >= THINKING_MAX_EXPANDED_LINES) {
			out.push(`${rail}${p.fg("muted", truncateToWidth("… (razonamiento truncado)", bodyBudget, "…"))}`);
			break;
		}
		const heading = parseThinkingHeading(line);
		if (heading !== null) {
			out.push(`${rail}${p.bold(p.fg("text", truncateToWidth(heading, bodyBudget, "…")))}`);
			continue;
		}
		for (const chunk of wrapPlainLine(line, bodyBudget)) {
			if (out.length - 1 >= THINKING_MAX_EXPANDED_LINES) break;
			out.push(`${rail}${p.fg("muted", chunk)}`);
		}
	}
	return out;
}

/**
 * Un bloque de razonamiento (`runEndIndex`) terminó si hay cualquier elemento
 * distinto de `thinking` después de ese índice en `content` (HCD-104, C-03/C-06).
 */
export function thinkingRunFinished(content: any[], runEndIndex?: number): boolean {
	if (!Array.isArray(content) || content.length === 0) return false;
	let endIdx = typeof runEndIndex === "number" ? runEndIndex : -1;
	if (endIdx < 0) {
		for (let i = 0; i < content.length; i++) if (content[i]?.type === "thinking") endIdx = i;
	}
	if (endIdx < 0) return false;
	return content.slice(endIdx + 1).some((c: any) => c?.type && c.type !== "thinking");
}

/** El razonamiento terminó si tras el último bloque thinking ya hay respuesta o una llamada. */
function thinkingFinished(content: any[]): boolean {
	return thinkingRunFinished(content);
}

export interface ThinkingPatchOptions {
	getTheme?: () => ThinkingThemeLike | undefined;
	requestRender?: () => void;
	tickIntervalMs?: number;
}

export type ThinkingPatchRestore = (() => void) & {
	stopAnimations?: () => void;
};

interface ThinkingRun {
	runIndex: number;
	text: string;
	endIndex: number;
}

function extractThinkingRuns(content: any[]): ThinkingRun[] {
	const runs: ThinkingRun[] = [];
	let runIndex = 0;
	for (let i = 0; i < content.length; i++) {
		if (content[i]?.type !== "thinking") continue;
		const parts: string[] = [];
		let endIndex = i;
		for (; i < content.length; i++) {
			const item = content[i];
			if (item?.type !== "thinking") break;
			endIndex = i;
			const trimmed = typeof item.thinking === "string" ? item.thinking.trim() : "";
			if (trimmed) parts.push(trimmed);
		}
		i--;
		if (parts.length > 0) {
			runs.push({ runIndex: runIndex++, text: parts.join("\n\n"), endIndex });
		}
	}
	return runs;
}

export function installThinkingProgressPatch(
	AssistantCompClass: any,
	options: ThinkingPatchOptions = {},
): ThinkingPatchRestore {
	const proto = AssistantCompClass?.prototype;
	if (!proto || typeof proto.updateContent !== "function") return () => {};
	if (proto[THINKING_PATCH_SYM]) return proto[THINKING_PATCH_SYM].restore;

	const originalUpdate = proto.updateContent;
	const startTimes = new WeakMap<object, Map<number, number>>();
	const finalDurations = new WeakMap<object, Map<number, number>>();
	const liveComponents = new Set<object>();
	const tickMs = Math.max(16, Number(options.tickIntervalMs) || 90);
	let tickTimer: ReturnType<typeof setInterval> | null = null;

	const stopAnimations = () => {
		liveComponents.clear();
		if (tickTimer !== null) {
			clearInterval(tickTimer);
			tickTimer = null;
		}
	};

	const syncTickTimer = () => {
		if (liveComponents.size > 0 && tickTimer === null) {
			tickTimer = setInterval(() => {
				if (liveComponents.size === 0) {
					stopAnimations();
					return;
				}
				options.requestRender?.();
			}, tickMs);
			(tickTimer as any)?.unref?.();
		} else if (liveComponents.size === 0 && tickTimer !== null) {
			clearInterval(tickTimer);
			tickTimer = null;
		}
	};

	proto.updateContent = function patchedUpdateContent(this: any, message: any, isStreaming?: boolean) {
		const streaming = isStreaming ?? Boolean(this.isStreaming);
		const content = Array.isArray(message?.content) ? message.content : [];
		const runs = extractThinkingRuns(content);

		let starts = startTimes.get(this);
		if (!starts) {
			starts = new Map();
			startTimes.set(this, starts);
		}
		let finals = finalDurations.get(this);
		if (!finals) {
			finals = new Map();
			finalDurations.set(this, finals);
		}

		const now = Date.now();
		let anyLive = false;
		const runMeta = runs.map((run) => {
			const live = streaming && !thinkingRunFinished(content, run.endIndex);
			if (live) anyLive = true;
			let started = starts!.get(run.runIndex);
			if (started === undefined && live) {
				started = now;
				starts!.set(run.runIndex, started);
			}
			let dur = finals!.get(run.runIndex);
			if (live && started !== undefined) {
				dur = Math.max(0, now - started);
			} else if (dur === undefined && started !== undefined) {
				dur = Math.max(1, now - started);
				finals!.set(run.runIndex, dur);
			}
			return { run, live, started, dur };
		});

		if (runs.length > 0 && this.hideThinkingBlock) {
			// Compatibilidad con HCD-099 y garantía de etiqueta no vacía para que Pi cree el MouseRegion
			const last = runMeta[runMeta.length - 1];
			const legacyLines = renderThinkingProgressLines({
				thinking: runs.map((r) => r.text).join("\n\n"),
				isStreaming: last.live,
				durationMs: last.dur,
				maxLines: resolveThinkingPreviewLines(),
				now,
			});
			this.hiddenThinkingLabel = legacyLines.join("\n");
		}

		const result = originalUpdate.call(this, message, isStreaming);

		// Pi crea el Markdown de la respuesta sin estilo base: el texto llano y lo que
		// sigue a cada negrita o código (\x1b[22m/\x1b[39m) toma el fg por defecto de la
		// terminal (o de herdr) y deja franjas de otro color. Con `text` del tema como
		// estilo base, Markdown lo reaplica tras cada reset. Se resuelve en cada render,
		// así que un cambio de tema no exige recrear el bloque.
		if (Array.isArray(this.markdownSlots)) {
			for (const slot of this.markdownSlots) {
				const md = slot?.kind === "text" ? slot.markdown : undefined;
				if (!md || md.defaultTextStyle) continue;
				md.defaultTextStyle = {
					color: (text: string) => {
						const theme = options.getTheme?.();
						return typeof theme?.fg === "function" ? theme.fg("text", text) : text;
					},
				};
				// La negrita resalta con el accent del tema. Su contenido ya trae el color
				// base (`text`), que se sustituye para que no tape al accent.
				const baseTheme = md.theme;
				if (baseTheme && typeof baseTheme.bold === "function") {
					md.theme = {
						...baseTheme,
						bold: (text: string) => {
							const theme: any = options.getTheme?.();
							if (typeof theme?.fg !== "function") return baseTheme.bold(text);
							const base = typeof theme.getFgAnsi === "function" ? theme.getFgAnsi("text") : "";
							const accent = typeof theme.getFgAnsi === "function" ? theme.getFgAnsi("accent") : "";
							const inner = base && accent ? text.split(base).join(accent) : text;
							return baseTheme.bold(theme.fg("accent", inner));
						},
					};
				}
				md.invalidate?.();
			}
		}

		if (runs.length > 0 && Array.isArray(this.contentContainer?.children)) {
			const regions = this.contentContainer.children.filter(
				(c: any) => c && typeof c.onMouse === "function" && c.child && typeof c.child.render === "function",
			);
			for (let i = 0; i < runMeta.length && i < regions.length; i++) {
				const { run, live, started, dur } = runMeta[i];
				const hidden = this.thinkingVisibilityOverrides?.get?.(run.runIndex) ?? Boolean(this.hideThinkingBlock);
				const region = regions[i];
				region.child = {
					invalidate() {},
					render(width: number): string[] {
						const liveDur = live && started !== undefined ? Math.max(0, Date.now() - started) : dur;
						return renderThinkingBlockLines({
							thinking: run.text,
							isStreaming: live,
							expanded: !hidden,
							width,
							durationMs: liveDur,
							now: Date.now(),
							theme: options.getTheme?.(),
						});
					},
				};
			}
		}

		if (anyLive) {
			liveComponents.add(this);
		} else {
			liveComponents.delete(this);
		}
		syncTickTimer();

		return result;
	};

	const restore: ThinkingPatchRestore = () => {
		stopAnimations();
		if (proto.updateContent && proto[THINKING_PATCH_SYM]?.original === originalUpdate) {
			proto.updateContent = originalUpdate;
			delete proto[THINKING_PATCH_SYM];
		}
	};
	restore.stopAnimations = stopAnimations;
	proto[THINKING_PATCH_SYM] = { original: originalUpdate, restore };
	return restore;
}

export function buildThinkingIndicator(theme?: { fg?: (role: string, text: string) => string }) {
	const color = (text: string) => (theme?.fg ? theme.fg("accent", text) : text);
	return {
		frames: THINKING_DROPLET_FRAMES.map(color),
		intervalMs: THINKING_INDICATOR_INTERVAL_MS,
	};
}

/**
 * Misma regla que `pi-gomemory-setup` y el launcher (HCD-037): vacía, "0" o
 * "false" (sin distinguir mayúsculas ni espacios) dejan la comprobación activa;
 * cualquier otro valor la desactiva.
 */
export function updateCheckDisabled(env: NodeJS.ProcessEnv = process.env): boolean {
	const v = (env.PI_GOMEMORY_NO_UPDATE_CHECK ?? "").trim().toLowerCase();
	return v !== "" && v !== "0" && v !== "false";
}

export default function (pi: ExtensionAPI) {
	let customFooterEnabled = true;
	let updatesAvailable = false;
	let updatesLabel = UPDATES_LABEL;
	let currentOutdatedDeps: OutdatedDep[] = [];
	let lastNotifiedUpdatesKey = "";
	let updatesPollTimer: ReturnType<typeof setInterval> | null = null;
	let updatesCheckInFlight = false;
	let requestRender: (() => void) | null = null;
	let modelActivity: ModelActivity | null = null;
	observeModelActivity(pi, (next) => {
		modelActivity = next;
		requestRender?.();
	});
	let sessionTui: any = null;
	let activeUi: any = null;
	let activeTheme: ThinkingThemeLike | undefined;
	let indicatorThemeFp = "";
	let refreshGitStatsNow: (() => void) | null = null;
	let turnStartedAt: number | null = null;
	let restoreThinkingPatch: ThinkingPatchRestore | null = null;
	const THINKING_TICK_WIDGET_KEY = "gomemory-thinking-tick";

	function ensureThinkingTickWidget(ctx: any) {
		if (!ctx?.ui?.setWidget) return;
		if (customFooterEnabled) {
			ctx.ui.setWidget(THINKING_TICK_WIDGET_KEY, undefined);
			return;
		}
		// Widget vacío de 0 líneas para capturar tui.requestRender() si /tokens desactiva el pie (HCD-104)
		ctx.ui.setWidget(THINKING_TICK_WIDGET_KEY, (tui: any, theme: any) => {
			sessionTui = tui;
			if (theme) activeTheme = theme;
			return {
				invalidate() {},
				render: () => [],
			};
		});
	}

	function syncWorkingIndicator(ui: any, force = false) {
		const theme = ui?.theme ?? activeTheme;
		if (theme) activeTheme = theme;
		const fp = themeFingerprint(theme);
		if (!force && indicatorThemeFp && (!fp || fp === indicatorThemeFp)) return;
		ui?.setWorkingIndicator?.(buildThinkingIndicator(theme));
		indicatorThemeFp = fp || "default";
	}

	function setupThinkingIndicator(ctx: any) {
		if (!ctx?.ui) return;
		activeUi = ctx.ui;
		if (ctx.ui.theme) activeTheme = ctx.ui.theme;
		ctx.ui.setHiddenThinkingLabel?.(HIDDEN_THINKING_LABEL);
		syncWorkingIndicator(ctx.ui, true);
	}

	/** Publica el aviso: en el pie propio si está activo; si no, en el pie por defecto con setStatus. */
	function showUpdates(ctx: any, available: boolean, items: readonly OutdatedDep[] = currentOutdatedDeps) {
		updatesAvailable = available;
		currentOutdatedDeps = available ? [...items] : [];
		updatesLabel = available ? formatUpdatesFooterLabel(currentOutdatedDeps) : UPDATES_LABEL;
		ctx.ui?.setStatus?.(UPDATES_STATUS_KEY, !customFooterEnabled && available ? updatesLabel : undefined);
		if (available && currentOutdatedDeps.length > 0) {
			const key = currentOutdatedDeps.map((d) => `${d.name}@${d.latest}`).join("|");
			if (key !== lastNotifiedUpdatesKey) {
				lastNotifiedUpdatesKey = key;
				ctx.ui?.notify?.(formatUpdatesNotification(currentOutdatedDeps), "info");
			}
		} else if (!available) {
			lastNotifiedUpdatesKey = "";
		}
		requestRender?.();
	}

	async function readUpdatesStatus(): Promise<{ available: boolean; items: OutdatedDep[] }> {
		try {
			const r = await pi.exec("pi-gomemory-setup", ["deps-status"], { timeout: 10_000 });
			if (r.code !== DEPS_OUTDATED_EXIT) return { available: false, items: [] };
			return { available: true, items: parseDepsStatusNotice(String(r.stderr ?? "")) };
		} catch {
			return { available: false, items: [] }; // setup ausente o con error: no se afirma nada
		}
	}

	/**
	 * Consulta el estado de la última comprobación (rápido, local), refresca en
	 * segundo plano (red, respeta la caché de 1 h) y vuelve a consultar: una
	 * release nueva aparece en la misma sesión sin retrasar el arranque.
	 */
	async function checkUpdates(ctx: any) {
		if (updateCheckDisabled() || updatesCheckInFlight) return;
		updatesCheckInFlight = true;
		try {
			const before = await readUpdatesStatus();
			showUpdates(ctx, before.available, before.items);
			try {
				await pi.exec("pi-gomemory-setup", ["deps-refresh"], { timeout: 60_000 });
			} catch {
				// sin red: se mantiene el resultado anterior
			}
			const after = await readUpdatesStatus();
			showUpdates(ctx, after.available, after.items);
		} finally {
			updatesCheckInFlight = false;
		}
	}

	/**
	 * HCD-080: si `mem update` cambió las skills de gomemory, el repositorio que
	 * carga Pi (~/.pi-gomemory/skills) queda atrás hasta el siguiente install.
	 * Comprueba sin escribir y, solo si hay deriva, sincroniza y avisa: Pi carga
	 * las skills al arrancar, así que la versión nueva llega con /reload.
	 */
	let skillsCheck: Promise<void> | null = null;
	function syncSkills(ctx: any): Promise<void> {
		if (skillsCheck) return skillsCheck;
		skillsCheck = (async () => {
			try {
				const r = await pi.exec("pi-gomemory-setup", ["skills-sync", "--check"], { timeout: 10_000 });
				if (r.code !== SKILLS_DRIFT_EXIT) return; // al día, o setup antiguo sin --check
				const { drifted, edited } = skillsCheckReport(r.stderr);
				// Sin nombres reconocibles (setup de otra versión) se sincroniza igual.
				if (drifted.length || !edited.length) {
					const s = await pi.exec("pi-gomemory-setup", ["skills-sync"], { timeout: 30_000 });
					const list = drifted.length ? ` (${drifted.join(", ")})` : "";
					if (s.code === 0) {
						ctx.ui?.notify?.(`Skills de gomemory actualizadas desde la fuente elegida${list}. Usa /reload para cargarlas.`, "info");
					} else {
						ctx.ui?.notify?.(`Skills de gomemory desfasadas${list}; no se pudieron sincronizar. Ejecuta pi-gomemory-setup skills-sync.`, "warning");
					}
				}
				// Las editadas a mano no se pisan: se avisa cómo reponerlas (Q1).
				if (edited.length) {
					ctx.ui?.notify?.(
						`Skills de gomemory editadas localmente y desfasadas respecto a la fuente elegida: ${edited.join(", ")}. Para recibir la versión nueva: pi-gomemory-setup skills-sync --restore ${edited.join(" ")}`,
						"warning",
					);
				}
			} catch {
				// setup ausente: no se afirma nada
			} finally {
				skillsCheck = null;
			}
		})();
		return skillsCheck;
	}

	/**
	 * HCD-084: instala o actualiza impeccable y frontend-design desde skills.sh
	 * (`skills-update --if-due`, una vez cada 24 h). Si algo cambió, el setup lo
	 * dice en stdout y se avisa: Pi carga las skills al arrancar (/reload).
	 */
	async function updateExternalSkills(ctx: any): Promise<void> {
		try {
			const r = await pi.exec("pi-gomemory-setup", ["skills-update", "--if-due"], { timeout: 600_000 });
			const msg = String(r.stdout ?? "").trim();
			if (r.code === 0 && msg) ctx.ui?.notify?.(msg, "info");
		} catch {
			// setup ausente, antiguo o sin red: no se afirma nada
		}
	}

	function setupFooter(ctx: any) {
		if (!ctx.ui || !customFooterEnabled) return;

		ctx.ui.setFooter((tui: any, theme: any, footerData: any) => {
			let disposed = false;
			sessionTui = tui;
			if (theme) activeTheme = theme;
			let gitStats: GitWorkingStats | undefined;
			let gitAbort: AbortController | null = null;
			const mcpCount = readConfiguredMcpCount();
			const cwdLabel = ctx.cwd ? basename(String(ctx.cwd)) || String(ctx.cwd) : "";

			const triggerRender = () => {
				if (!disposed) tui.requestRender?.();
			};
			requestRender = triggerRender;

			// HCD-133: la cabeza del riel recorre las celdas hasta la etapa activa.
			// HCD-134: en reposo late (8 tonos); un único temporizador sirve a ambos.
			let railHead: number | null = null;
			let railTarget: number | null = null;
			let railShape = "";
			let railPulse = 0;
			let railTimer: ReturnType<typeof setTimeout> | null = null;
			const stopRail = () => {
				if (railTimer) clearTimeout(railTimer);
				railTimer = null;
			};
			const scheduleRail = () => {
				if (railTimer || disposed) return;
				const delay = railTimerDelay(railHead, railTarget, railMotionReduced(), Boolean(process.env.NO_COLOR));
				if (delay === null) return;
				railTimer = setTimeout(() => {
					railTimer = null;
					if (disposed) return;
					if (railHead !== railTarget) railHead = stepRailHead(railHead, railTarget, false);
					else railPulse = (railPulse + 1) % LASER_PULSE_STEPS;
					scheduleRail();
					triggerRender();
				}, delay);
				(railTimer as any)?.unref?.();
			};
			const followRail = (route: HcdRouteLayout | null) => {
				const target = hcdRailTarget(route);
				// Otra forma de la ruta (ancho, carril o abreviatura): la cabeza salta, no recorre.
				const shape = route ? `${route.width}:${route.cells.length}` : "";
				if (target === null || shape !== railShape) {
					stopRail();
					railHead = target;
				}
				if (target !== railTarget) {
					// Nuevo destino: el latido en curso cede al recorrido y vuelve a empezar en el tono pleno.
					stopRail();
					railPulse = 0;
				}
				railShape = shape;
				railTarget = target;
				if (railMotionReduced()) railHead = railTarget;
				scheduleRail();
			};
			const railLevel = () => (railHead !== null && railHead === railTarget ? laserPulseLevel(railPulse) : 1);

			const refreshGitStats = () => {
				if (disposed || !ctx.cwd) return;
				gitAbort?.abort();
				const ctrl = new AbortController();
				gitAbort = ctrl;
				void readGitWorkingStats(String(ctx.cwd), undefined, ctrl.signal).then((next) => {
					if (disposed || ctrl.signal.aborted) return;
					if (
						gitStats?.add === next?.add &&
						gitStats?.del === next?.del &&
						gitStats?.status === next?.status
					) {
						return;
					}
					gitStats = next;
					triggerRender();
				});
			};
			refreshGitStatsNow = refreshGitStats;
			refreshGitStats();

			const gitTimer = setInterval(refreshGitStats, 10_000);
			(gitTimer as any)?.unref?.();

			const unsubBranch = footerData?.onBranchChange
				? footerData.onBranchChange(() => {
						refreshGitStats();
						triggerRender();
					})
				: () => {};
			const unsubHcd = hcdState().subscribe(triggerRender);
			const sharedPlan = (globalThis as any)[PLAN_STATE_KEY];
			const unsubPlan = typeof sharedPlan?.subscribe === "function" ? sharedPlan.subscribe(triggerRender) : () => {};

			return {
				dispose() {
					disposed = true;
					stopRail();
					clearInterval(gitTimer);
					gitAbort?.abort();
					gitAbort = null;
					unsubBranch();
					unsubHcd();
					unsubPlan();
					if (requestRender === triggerRender) requestRender = null;
					if (refreshGitStatsNow === refreshGitStats) refreshGitStatsNow = null;
				},
				invalidate() {
					triggerRender();
				},
				render(width: number): string[] {
					// 1. Recopilar métricas de tokens y coste del árbol de sesión actual
					let input = 0;
					let output = 0;
					let cacheRead = 0;
					let cost = 0;
					let lastTurnTokens = 0;

					try {
						for (const entry of ctx.sessionManager.getBranch()) {
							if (entry.type === "message" && entry.message.role === "assistant") {
								const msg = entry.message as AssistantMessage;
								if (msg.usage) {
									const u = msg.usage as any;
									const cr = u.cacheRead || u.cache_read_input_tokens || 0;
									const cw = u.cacheWrite || u.cache_creation_input_tokens || 0;
									input += msg.usage.input || 0;
									output += msg.usage.output || 0;
									cacheRead += cr;
									cost += msg.usage.cost?.total || 0;
									const parts = (msg.usage.input || 0) + (msg.usage.output || 0) + cr + cw;
									const turn = parts > 0 ? parts : (u.totalTokens || 0);
									if (turn > 0) lastTurnTokens = turn;
								}
							}
						}
					} catch (_e) {
						// Fallback silencioso ante sesion en transición
					}

					// 2. Ventana de contexto y modelo
					const contextUsage = typeof ctx.getContextUsage === "function" ? ctx.getContextUsage() : undefined;
					const contextLimit = contextUsage?.contextWindow || ctx.model?.contextWindow || 200_000;
					const currentContextTokens =
						typeof contextUsage?.tokens === "number" && Number.isFinite(contextUsage.tokens) && contextUsage.tokens >= 0
							? contextUsage.tokens
							: lastTurnTokens > 0
								? lastTurnTokens
								: input;

					let usingSubscription = false;
					try {
						if (ctx.model && ctx.modelRegistry) {
							const usingOAuth = Boolean(ctx.modelRegistry.isUsingOAuth?.(ctx.model));
							const oauthSub = Boolean(ctx.modelRegistry.getProvider?.(ctx.model.provider)?.auth?.oauth?.isSubscription);
							usingSubscription = ctx.model.provider === "kimi-coding" || (usingOAuth && oauthSub);
						}
					} catch {
						// sin registry: no se infiere suscripción
					}

					const modelLabel = ctx.model?.id || "default";
					const hcd = hcdState().unit;
					const padding = footerPadding(width, tui?.terminal?.rows ?? 0);
					const contentWidth = width - padding.inset * 2;
					const { text: progress, route } = footerProgress(hcd, modelActivity, contentWidth, theme, activeGlyphs);
					followRail(route);
					const rail = renderHcdRail(route, railHead ?? 0, theme, undefined, railLevel());
					const line1 = renderFooterLine1(
						{
							currentContextTokens,
							contextLimit,
							input,
							output,
							cacheRead,
							cost,
							usingSubscription,
							modelLabel,
							thinkingLevel: ctx.thinkingLevel || "off",
							hcd: progress && hcd && Object.hasOwn(HCD_STAGES, hcd.stage) ? { ...hcd, stage: "" } : hcd,
						},
						contentWidth,
						theme,
						activeGlyphs,
					);

					// 3. Chips publicados por extensiones (gomemory-version, gomemory-plan y terceros)
					let version = "";
					let planStatus = "";
					const extraStatuses: string[] = [];
					try {
						const entries: Iterable<[string, string]> = footerData?.getExtensionStatuses?.()?.entries?.() ?? [];
						for (const [key, value] of entries) {
							if (!value) continue;
							if (key === "gomemory-version") version = value;
							else if (key === "gomemory-plan") planStatus = value;
							else if (key === UPDATES_STATUS_KEY || key === "model" || key === "tokens") continue;
							else extraStatuses.push(value);
						}
					} catch {
						// sin statuses disponibles
					}

					const gitBranch = footerData?.getGitBranch ? footerData.getGitBranch() : "";
					const line2 = renderFooterLine2(
						{
							cwdLabel,
							gitBranch,
							gitStats,
							mcpCount,
							version,
							planStatus,
							updatesAvailable,
							updatesLabel,
							extraStatuses,
						},
						contentWidth,
						theme,
						activeGlyphs,
					);

					return layoutFooterRows(progress, line1, line2, Boolean(hcd), padding, rail);
				},
			};
		});
	}

	pi.on("model_select", () => requestRender?.());
	pi.on("thinking_level_select", () => requestRender?.());
	pi.on("tool_execution_end", () => refreshGitStatsNow?.());
	pi.on("turn_start", (_event: any, ctx: any) => {
		turnStartedAt = Date.now();
		const ui = ctx?.ui ?? activeUi;
		ui?.setHiddenThinkingLabel?.(HIDDEN_THINKING_LABEL);
		syncWorkingIndicator(ui, false);
	});
	pi.on("turn_end", (_event: any, ctx: any) => {
		const ui = ctx?.ui ?? activeUi;
		restoreThinkingPatch?.stopAnimations?.();
		if (turnStartedAt !== null) {
			const elapsed = Math.max(1, Date.now() - turnStartedAt);
			ui?.setHiddenThinkingLabel?.(`(thinking · ${formatThinkingDuration(elapsed)})`);
			turnStartedAt = null;
		}
	});
	pi.on("agent_end", () => {
		restoreThinkingPatch?.stopAnimations?.();
	});

	// Activar footer e indicador de thinking en arranque de sesión
	pi.on("session_start", async (_event, ctx) => {
		setupFooter(ctx);
		ensureThinkingTickWidget(ctx);
		setupThinkingIndicator(ctx);
		try {
			const pkg: any = await import("@earendil-works/pi-coding-agent");
			if (pkg?.AssistantMessageComponent) {
				restoreThinkingPatch = installThinkingProgressPatch(pkg.AssistantMessageComponent, {
					getTheme: () => activeTheme ?? activeUi?.theme,
					requestRender: () => {
						if (requestRender) requestRender();
						else sessionTui?.requestRender?.();
					},
				});
			}
		} catch {
			// entorno de test sin pi-coding-agent
		}
		// HCD-131: mostrar una sola vez el resumen del auto-update de arranque que exec pi tapa.
		if (ctx.ui && process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE) {
			const notice = parseStartupUpdateNotice(process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE);
			delete process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE;
			if (notice) ctx.ui.notify?.(notice.message, notice.level);
		}
		// Sin esperar: la consulta en red nunca retrasa el arranque de la sesión.
		if (ctx.ui && !updateCheckDisabled()) {
			void checkUpdates(ctx);
			if (updatesPollTimer) clearInterval(updatesPollTimer);
			updatesPollTimer = setInterval(() => {
				void checkUpdates(ctx);
			}, resolveUpdatePollMs());
			(updatesPollTimer as any)?.unref?.();
		}
		// Local y rápido, pero tampoco retrasa el arranque (HCD-080). Con
		// PI_GOMEMORY_NO_UPDATE_CHECK no se consulta nada (HCD-037, C-02).
		// HCD-084: después, las skills externas (skills.sh) en segundo plano,
		// como mucho una vez cada 24 h; no se solapa con la sincronización local.
		if (!updateCheckDisabled()) void syncSkills(ctx).then(() => updateExternalSkills(ctx));
	});

	// HCD-080: tras un `mem update` desde Pi, las skills de gomemory pueden haber cambiado.
	pi.on("tool_result", async (event: any, ctx: any) => {
		if (event?.toolName !== "bash" || event?.isError || updateCheckDisabled()) return;
		if (MEM_UPDATE_RE.test(String(event?.input?.command ?? ""))) void syncSkills(ctx);
	});

	pi.on("session_shutdown", async (_event, ctx) => {
		const ui = ctx?.ui ?? activeUi;
		ui?.setWorkingIndicator?.();
		ui?.setHiddenThinkingLabel?.();
		ui?.setWidget?.(THINKING_TICK_WIDGET_KEY, undefined);
		activeUi = null;
		activeTheme = undefined;
		indicatorThemeFp = "";
		sessionTui = null;
		requestRender = null;
		refreshGitStatsNow = null;
		turnStartedAt = null;
		if (updatesPollTimer) {
			clearInterval(updatesPollTimer);
			updatesPollTimer = null;
		}
		updatesCheckInFlight = false;
		lastNotifiedUpdatesKey = "";
		restoreThinkingPatch?.();
		restoreThinkingPatch = null;
	});

	// HCD-076: ver y reconciliar los componentes del meta-harness desde Pi.
	pi.registerCommand("componentes", {
		description: "Ver y actualizar los componentes del meta-harness (pi, mem, codegraph, herdr)",
		handler: async (_args, ctx) => {
			let rows: ComponentRow[];
			try {
				const r = await pi.exec("pi-gomemory-setup", ["components", "--json"], { timeout: 120_000 });
				if (r.code !== 0) throw new Error(r.stderr.trim() || `código ${r.code}`);
				rows = JSON.parse(r.stdout);
			} catch (e) {
				ctx.ui.notify(`No se pudo leer el estado de los componentes: ${(e as Error).message}`, "error");
				return;
			}
			const tools = rows.filter((c) => c.kind === "tool");
			const others = rows.filter((c) => c.kind !== "tool");
			const selected = new Map(tools.map((c) => [c.name, true]));
			const APPLY = "✓ Aplicar (instala lo que falta y actualiza lo marcado)";
			const CANCEL = "× Cancelar";
			const toolLabel = (c: ComponentRow) =>
				`${selected.get(c.name) ? "[x]" : "[ ]"} ${c.name} ${componentVersion(c)} · ${c.required ? "obligatorio" : "opcional"}`;
			const otherLabel = (c: ComponentRow) =>
				`${c.outdated ? "↑" : "·"} ${c.name} ${componentVersion(c)} · ${c.kind === "self" ? "se actualiza con pi-gomemory-setup update" : "paquete fijado (install)"}`;
			for (;;) {
				const toolOpts = tools.map(toolLabel);
				const otherOpts = others.map(otherLabel);
				const options = [...toolOpts, ...otherOpts, APPLY, CANCEL];
				const choice = await ctx.ui.select("Componentes del meta-harness: elige para marcar o desmarcar", options);
				if (!choice || choice === CANCEL) return;
				if (choice === APPLY) break;
				const otherIdx = otherOpts.indexOf(choice);
				if (otherIdx >= 0) {
					const other = others[otherIdx];
					if (other.kind === "self") {
						const detail = other.outdated ? ` (${other.current} → ${other.latest})` : "";
						ctx.ui.notify(
							`Para actualizar pi-gomemory${detail}, ejecuta en tu terminal: pi-gomemory-setup update`,
							"info",
						);
					}
					continue;
				}
				const i = toolOpts.indexOf(choice);
				if (i < 0) continue;
				const c = tools[i];
				if (c.required) {
					ctx.ui.notify(`${c.name} es obligatorio: no se puede desmarcar`, "warning");
					continue;
				}
				selected.set(c.name, !selected.get(c.name));
			}
			const only = tools.filter((c) => selected.get(c.name)).map((c) => c.name);
			ctx.ui.notify(`Reconciliando ${only.join(", ")}…`, "info");
			const r = await pi.exec("pi-gomemory-setup", ["sync", "--json", `--only=${only.join(",")}`], {
				timeout: COMPONENTS_SYNC_TIMEOUT_MS,
			});
			if (r.killed) {
				ctx.ui.notify("sync no terminó en el plazo; ejecuta pi-gomemory-setup sync en la terminal", "error");
				return;
			}
			let results: SyncRow[] = [];
			try {
				results = JSON.parse(r.stdout || "[]");
			} catch {
				// sin JSON: se informa el código y stderr abajo
			}
			if (results.length > 0) {
				const summary = results
					.map((s) => `${s.name} ${SYNC_ACTIONS[s.action] ?? s.action}${s.action === "updated" ? ` (${s.from} → ${s.to})` : ""}`)
					.join("; ");
				ctx.ui.notify(summary, results.some((s) => s.action === "failed") ? "warning" : "info");
			}
			if (r.code !== 0) {
				const tail = r.stderr.trim().split("\n").slice(-3).join(" ");
				ctx.ui.notify(`sync terminó con código ${r.code}: ${tail}`, "error");
			}
			// pi se reconcilia siempre (obligatorio): el aviso depende de lo que pasó.
			if (results.some((s) => s.name === "pi" && (s.action === "updated" || s.action === "installed"))) {
				ctx.ui.notify("Reinicia Pi para usar la versión nueva de pi.", "warning");
			}
			// HCD-131: sync ya reescribió la caché; actualizar de inmediato el aviso del pie.
			if (!updateCheckDisabled()) {
				const refreshed = await readUpdatesStatus();
				showUpdates(ctx, refreshed.available, refreshed.items);
			}
		},
	});

	// Comando para alternar la barra de tokens y TUI gomemory
	pi.registerCommand("tokens", {
		description: "Alternar la barra de consumo de tokens y estado gomemory en el footer",
		handler: async (_args, ctx) => {
			customFooterEnabled = !customFooterEnabled;
			if (customFooterEnabled) {
				ensureThinkingTickWidget(ctx);
				setupFooter(ctx);
				ctx.ui.notify("Barra de estado y tokens gomemory activada", "info");
			} else {
				ctx.ui.setFooter(undefined);
				requestRender = null;
				ensureThinkingTickWidget(ctx);
				ctx.ui.notify("Barra por defecto de Pi restaurada", "info");
			}
			showUpdates(ctx, updatesAvailable);
			try {
				const usage = ctx.getContextUsage?.();
				const tokens = usage?.tokens;
				const window = usage?.contextWindow;
				if (typeof tokens === "number" && Number.isFinite(tokens) && tokens >= 0 && typeof window === "number" && Number.isFinite(window) && window > 0 && tokens / window > 0.6) {
					ctx.ui.notify("El uso de contexto reportado por Pi supera el 60 % de la ventana del modelo; considera compactar o iniciar otra sesión. No es cuota del proveedor.", "warning");
				}
			} catch {
				// Sin medición disponible, no inferir uso desde tokens acumulados ni cuota.
			}
		},
	});
}
