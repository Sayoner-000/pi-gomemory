/**
 * gomemory-sidebar.ts — Panel lateral de estado inspirado en OpenCode para Pi Coding Agent.
 *
 * Muestra un overlay superior derecho con:
 *  1. Título de la sesión o unidad HCD activa (mem hcd show --json).
 *  2. Métricas de contexto (tokens usados, % de ventana y gasto acumulado en USD).
 *  3. Servidores MCP declarados en mcp.json (estado "Configured"; no se comprueba la conexión).
 *
 * Comando: /sidebar para alternar visibilidad.
 */

import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import type { AssistantMessage } from "@earendil-works/pi-ai";
import type { ExtensionAPI, ExtensionCommandContext, Theme } from "@earendil-works/pi-coding-agent";
import { truncateToWidth, visibleWidth } from "@earendil-works/pi-tui";
import { contextOverlays } from "./lib/gomemory-render.ts";

type SidebarGlyphs = { mode: "nerd" | "unicode"; mcpActive: string };
let activeSidebarGlyphs: SidebarGlyphs = { mode: "unicode", mcpActive: "●" };
void import("./gomemory-glyphs.ts")
	.then((m) => {
		if (typeof m?.resolveGlyphs === "function") activeSidebarGlyphs = m.resolveGlyphs();
	})
	.catch(() => {});

const EXTENSION_NAME = "gomemory-sidebar";
/**
 * Ancho del panel flotante (overlay arriba a la derecha, como v1.41.0). La columna
 * acoplada de HCD-106 se retiró a petición de la persona: el chat usa todo el ancho.
 */
const OVERLAY_WIDTH = 36;
const OVERLAY_RIGHT = 1;

/**
 * Capa del sidebar entre overlays. pi-tui no tiene zIndex: compone los overlays
 * ordenados por `focusOrder` (el último abierto o enfocado queda arriba) y
 * consulta `options.visible` antes de ordenar. Desde ahí se recoloca el sidebar:
 * por encima de los overlays no modales (nonCapturing) y por debajo de los
 * modales (sin nonCapturing: Socrática, /context, selectores), que piden
 * respuesta y deben verse completos. No toca el foco ni el teclado.
 */
export function raiseSidebarLayer(tui: any, component: unknown): void {
	const stack: any[] = Array.isArray(tui?.overlayStack) ? tui.overlayStack : [];
	const self = stack.find((e) => e?.component === component);
	if (!self) return;
	let maxOther = -Infinity;
	let minModal = Infinity;
	for (const e of stack) {
		if (e === self || e?.hidden || typeof e?.focusOrder !== "number") continue;
		if (e.options?.nonCapturing) maxOther = Math.max(maxOther, e.focusOrder);
		else minModal = Math.min(minModal, e.focusOrder);
	}
	if (minModal !== Infinity) {
		// Justo debajo del primer modal: encima de todo lo que hay por debajo de él.
		self.focusOrder = minModal - 0.5;
	} else if (maxOther !== -Infinity && self.focusOrder <= maxOther) {
		self.focusOrder = maxOther + 0.5;
	}
}

/**
 * Estado compartido entre extensiones (otro módulo, mismo globalThis): el sidebar
 * publica si está visible y cuántas filas ocupa. Lo leía el panel /tdd, retirado
 * en HCD-085; se conserva para que otro panel pueda apilarse debajo.
 */
interface PanelDock {
	sidebarVisible: boolean;
	sidebarHeight: number;
	sidebarInset?: number;
	sidebarVisibleAt?: (columns: number) => boolean;
}
const DOCK_KEY = Symbol.for("pi-gomemory.dock");
function panelDock(): PanelDock {
	const g = globalThis as any;
	g[DOCK_KEY] ??= { sidebarVisible: false, sidebarHeight: 0 };
	return g[DOCK_KEY];
}

/**
 * En fullscreen, pi-tui entrega un clic como press → release → click al mismo
 * componente. Solo el click alterna; press y release se marcan manejados para
 * que el click llegue (sin press manejado no hay destino) y no alternen dos veces.
 */
export function headerClickToggles(event: any, minimized: boolean): "toggle" | "consume" | undefined {
	if (event?.button !== "left") return undefined;
	const onHeader = minimized ? event.y === 0 : event.y <= 1;
	if (!onHeader) return undefined;
	if (event.type === "click") return "toggle";
	if (event.type === "press" || event.type === "release") return "consume";
	return undefined;
}

export interface MCPServerInfo {
	name: string;
	status: "Configured";
}

export interface ClaudeTokenBucketInfo {
	input: number;
	output: number;
	cache_create: number;
	cache_read: number;
	messages: number;
}

export interface ClaudeUsageInfo {
	sessions: number;
	today: ClaudeTokenBucketInfo;
	week: ClaudeTokenBucketInfo;
	total: ClaudeTokenBucketInfo;
}

/** Parte un texto plano en líneas de como mucho `width` columnas por palabras (máximo `maxLines`). */
export function wrapWords(text: string, width: number, maxLines: number): string[] {
	const out: string[] = [];
	let line = "";
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const next = line ? `${line} ${word}` : word;
		if (visibleWidth(next) <= width) {
			line = next;
			continue;
		}
		if (line) out.push(line);
		line = word;
	}
	if (line) out.push(line);
	if (out.length > maxLines) {
		const kept = out.slice(0, maxLines);
		kept[maxLines - 1] = truncateToWidth(`${kept[maxLines - 1]} …`, width, "…");
		return kept;
	}
	return out;
}

/**
 * Mensaje para el sidebar cuando anthropic-usage falla. Un binario anterior a
 * HCD-023 no conoce el comando: se indica cómo actualizarlo en vez del error crudo.
 */
export function anthropicPlanErrorMessage(stderr: string): string {
	if (/Comando desconocido: anthropic-usage/.test(stderr || "")) {
		return "pi-gomemory-setup sin anthropic-usage: ejecuta pi-gomemory-setup update";
	}
	// Un 429 es el límite de frecuencia del endpoint de uso, no una sesión caducada (HCD-024).
	if (/HTTP 429/.test(stderr || "")) {
		return "Límite de consultas de Anthropic (429): se actualiza con la próxima respuesta del modelo";
	}
	return parseCleanQuotaError(stderr);
}

/** Tiempo hasta un reinicio, como formatResetTime de Go: «4d 6h», «2h 14m», «9m». */
export function formatResetIn(resetsAtMs: number, nowMs = Date.now()): string {
	const diff = resetsAtMs - nowMs;
	if (!Number.isFinite(diff)) return "";
	if (diff <= 0) return "now";
	const mins = Math.floor(diff / 60000);
	const days = Math.floor(mins / 1440);
	const hours = Math.floor((mins % 1440) / 60);
	if (days > 0) return `${days}d ${hours}h`;
	if (hours > 0) return `${hours}h ${mins % 60}m`;
	return `${mins}m`;
}

/**
 * Límites del plan desde las cabeceras que Anthropic envía en CADA respuesta del modelo
 * (after_provider_response), como claude-token-usage: sin consultas propias, sin 429.
 * Devuelve null si la respuesta no trae cabeceras de límite (otro proveedor).
 */
export function planFromRateLimitHeaders(headers: Record<string, unknown> | undefined): AnthropicPlanInfo | null {
	if (!headers) return null;
	const get = (k: string) => {
		const v = headers[k] ?? headers[k.toLowerCase()];
		return v === undefined || v === null ? undefined : String(v);
	};
	const limits: AnthropicLimitInfo[] = [];
	for (const [win, name] of [["5h", "Sesión"], ["7d", "Semana"]] as const) {
		const util = Number.parseFloat(get(`anthropic-ratelimit-unified-${win}-utilization`) ?? "");
		if (!Number.isFinite(util)) continue;
		const resetSec = Number.parseInt(get(`anthropic-ratelimit-unified-${win}-reset`) ?? "", 10);
		const resetsAt = Number.isFinite(resetSec) ? new Date(resetSec * 1000).toISOString() : "";
		limits.push({ name, percent: Math.round(util * 1000) / 10, resetsAt, resetIn: resetsAt ? formatResetIn(resetSec * 1000) : "" });
	}
	return limits.length ? { limits } : null;
}

/** Límite del plan de Anthropic (pi-gomemory-setup anthropic-usage). */
export interface AnthropicLimitInfo {
	name: string;
	percent: number;
	resetsAt: string;
	resetIn: string;
}

export interface AnthropicPlanInfo {
	limits: AnthropicLimitInfo[];
}

export interface CodexLimitInfo {
	name: string;
	percent: number;
	resetsAt: string;
	resetIn: string;
}

export interface CodexQuotaInfo {
	planType?: string;
	limits: CodexLimitInfo[];
}

export interface SidebarState {
	title: string;
	tokens: number;
	contextLimit: number;
	cost: number;
	servers: MCPServerInfo[];
	providerName?: string;
	claudeUsage?: ClaudeUsageInfo | null;
	isClaudeProvider?: boolean;
	/** Límites del plan de la conexión OAuth de Pi con Anthropic (sesión, semana…). */
	anthropicPlan?: AnthropicPlanInfo | null;
	anthropicPlanError?: string;
	isCodexProvider?: boolean;
	codexQuota?: CodexQuotaInfo | null;
	codexQuotaError?: string;
}

export function formatProgressBar(remFraction: number, width = 10): string {
	const filled = Math.max(0, Math.min(width, Math.round(remFraction * width)));
	return `${"█".repeat(filled)}${"░".repeat(width - filled)}`;
}

export function formatCompactNumber(n: number): string {
	if (n >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
	if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
	if (n >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
	return String(n);
}

/**
 * Lee los servidores MCP declarados en ~/.pi/agent/mcp.json. Solo afirma que
 * están configurados: no comprueba la conexión. Sin archivo válido, lista vacía.
 */
export function getRegisteredMCPServers(agentDir?: string): MCPServerInfo[] {
	const dir = agentDir || join(homedir(), ".pi", "agent");
	try {
		const data = JSON.parse(readFileSync(join(dir, "mcp.json"), "utf8"));
		return Object.keys(data?.mcpServers ?? {}).map((name) => ({ name, status: "Configured" }));
	} catch {
		return [];
	}
}

function turnContextTokens(usage: any): number {
	if (!usage) return 0;
	const parts =
		(usage.input || 0) +
		(usage.output || 0) +
		(usage.cacheRead || usage.cache_read_input_tokens || 0) +
		(usage.cacheWrite || usage.cache_creation_input_tokens || 0);
	return parts > 0 ? parts : (usage.totalTokens || 0);
}

/**
 * Recolecta métricas de tokens y coste desde la sesión activa de Pi.
 */
export function collectContextMetrics(ctx: any): { tokens: number; contextLimit: number; cost: number } {
	let tokens = 0;
	let cost = 0;
	let lastTurnTokens = 0;
	let contextLimit = 200000;

	try {
		if (ctx?.sessionManager?.getBranch) {
			for (const entry of ctx.sessionManager.getBranch()) {
				if (entry.type === "message" && entry.message?.role === "assistant") {
					const msg = entry.message as AssistantMessage;
					if (msg.usage) {
						const turn = turnContextTokens(msg.usage);
						tokens += turn;
						cost += msg.usage.cost?.total || 0;
						if (turn > 0) lastTurnTokens = turn;
					}
				}
			}
		}
		if (ctx?.model?.contextWindow) {
			contextLimit = ctx.model.contextWindow;
		}
	} catch {
		// Silencioso ante stale ctx o sesión en transición
	}

	const activeTokens = lastTurnTokens > 0 ? lastTurnTokens : tokens;
	return { tokens: activeTokens, contextLimit, cost };
}

/** Color semántico de un medidor según el porcentaje consumido. */
function usageColor(usedPct: number): "success" | "warning" | "error" {
	return usedPct >= 80 ? "error" : usedPct >= 50 ? "warning" : "success";
}

/** Une un bloque izquierdo y otro derecho en `width` columnas, con el derecho alineado al borde. */
function spread(left: string, right: string, width: number): string {
	const gap = Math.max(1, width - visibleWidth(left) - visibleWidth(right));
	return left + " ".repeat(gap) + right;
}

/**
 * Modo minimizado: una sola fila con el uso de contexto y el indicador [+] para restaurar.
 */
export function renderSidebarMinimized(state: SidebarState, width: number, theme: Theme): string[] {
	// Estilo v1.41.0: una fila entre corchetes del color `border`.
	const totalW = Math.max(10, width);
	const innerW = Math.max(1, totalW - 2);
	const border = (c: string) => theme.fg("border", c);
	const pct = state.contextLimit > 0 ? Math.round((state.tokens / state.contextLimit) * 100) : 0;
	const left =
		" " +
		theme.style("HCD", { fg: "success", bold: true }) +
		theme.fg("muted", " · ") +
		theme.fg("accent", `${formatCompactNumber(state.tokens)} (${pct}%)`) +
		theme.fg("muted", ` · $${state.cost.toFixed(2)}`);
	const row = spread(left, theme.fg("muted", "[+] "), innerW);
	return [border("[") + truncateToWidth(row, innerW, "…", true) + border("]")];
}

/**
 * Panel lateral enmarcado (estilo v1.41.0, recuperado tras HCD-106 a petición de
 * la persona): marco redondeado en `border`, divisores `├─┤`, cabeceras `▼` en
 * `success` negrita, cifras en `accent` y medidores de bloques. Fondo de la
 * terminal: el marco da el contraste. Sin truncar en 36 columnas.
 */
export function renderSidebar(state: SidebarState, width: number, theme: Theme): string[] {
	const totalW = Math.max(10, width);
	const innerW = Math.max(1, totalW - 4); // │ + espacio a cada lado
	const border = (c: string) => theme.fg("border", c);
	const lines: string[] = [];
	const row = (s = "") => lines.push(`${border("│")} ${truncateToWidth(s, innerW, "…", true)} ${border("│")}`);
	const rule = (l: string, r: string) => lines.push(border(`${l}${"─".repeat(totalW - 2)}${r}`));
	const meter = (fraction: number, w: number, color: string) => theme.fg(color as any, formatProgressBar(fraction, w));
	const section = (title: string) => {
		rule("├", "┤");
		row(theme.style(`▼ ${title}`, { fg: "success", bold: true }));
	};

	// 1. Marco y título con el control clicable [−] (headerClickToggles: filas 0–1).
	//    El título se recorta ANTES de unirlo: el presupuesto de [−] es fijo y el control
	//    nunca debe desaparecer (C-004).
	rule("╭", "╮");
	const MIN_HINT = "[−]";
	const fullTitle = state.title.replace(/\s+/g, " ").trim() || "pi-gomemory";
	const titleWords = truncateToWidth(fullTitle, Math.max(1, innerW - visibleWidth(MIN_HINT) - 1), "…");
	row(spread(theme.style(titleWords, { fg: "success", bold: true }), theme.fg("muted", MIN_HINT), innerW));

	// 2. Sin sección Context: tokens, % de contexto y gasto ya los muestra el pie de Pi.

	// 3. La cuota de Antigravity se retiró en HCD-085: consultarla con el token
	//    OAuth de Google exponía la cuenta a bloqueos.

	// 4a. Límites del plan de Anthropic (conexión OAuth de Pi): % usado y reinicio.
	if (state.isClaudeProvider) {
		section("Anthropic · plan");
		if (!state.anthropicPlan && !state.anthropicPlanError) {
			// HCD-086: sin consulta propia, el uso llega con la próxima respuesta del modelo.
			for (const part of wrapWords("Sin lectura: se actualiza con la próxima respuesta del modelo", innerW, 3)) {
				row(theme.fg("muted", part));
			}
		} else if (state.anthropicPlanError) {
			// El error se parte en líneas (no se recorta): la parte accionable suele ir al final.
			for (const part of wrapWords(state.anthropicPlanError, innerW, 4)) {
				row(theme.fg("error", part));
			}
		} else {
			for (const limit of state.anthropicPlan!.limits) {
				const used = Math.max(0, Math.min(100, limit.percent));
				const label = theme.fg("text", limit.name.padEnd(6, " "));
				const bar = meter(used / 100, 8, usageColor(used));
				const pct = theme.fg("text", `${used.toFixed(0).padStart(3, " ")}%`);
				// Se recalcula al pintar: la lectura puede tener minutos y la cuenta atrás no se congela.
				const resetAtMs = Date.parse(limit.resetsAt);
				const resetIn = Number.isFinite(resetAtMs) ? formatResetIn(resetAtMs) : limit.resetIn;
				const reset = resetIn ? theme.fg("muted", ` · ${resetIn}`) : "";
				row(`${label} ${bar} ${pct}${reset}`);
			}
		}
	}

	// 4b. Sección Claude Code Usage (si el modelo o proveedor es Claude / Anthropic)
	if (state.isClaudeProvider && state.claudeUsage) {
		section("Claude Code Usage");

		const cu = state.claudeUsage;
		const sumBucket = (b: ClaudeTokenBucketInfo) => (b.input || 0) + (b.output || 0) + (b.cache_create || 0) + (b.cache_read || 0);

		const todayTot = sumBucket(cu.today);
		const weekTot = sumBucket(cu.week);
		const allTot = sumBucket(cu.total);

		const usage = (label: string, total: number, messages?: number) =>
			spread(
				`${theme.fg("text", label)} ${theme.fg("accent", formatCompactNumber(total).padStart(6, " "))} ${theme.fg("text", "tokens")}`,
				messages === undefined ? "" : theme.fg("muted", `${messages} msj`),
				innerW,
			);
		row(usage("Hoy:   ", todayTot, cu.today.messages || 0));
		row(usage("Semana:", weekTot, cu.week.messages || 0));
		row(usage("Total: ", allTot));

		if (cu.total.cache_read > 0) {
			const cacheRatio = Math.round((cu.total.cache_read / Math.max(1, allTot)) * 100);
			row(theme.fg("muted", `Ahorro caché: ${cacheRatio}% lectura`));
		}
	}

	// 4c. Sección Codex Quota (si el modelo o proveedor es Codex)
	if (state.isCodexProvider) {
		section("Codex Quota");

		if (state.codexQuotaError) {
			for (const part of wrapWords(state.codexQuotaError, innerW, 3)) {
				row(theme.fg("error", part));
			}
		} else if (!state.codexQuota || !state.codexQuota.limits || state.codexQuota.limits.length === 0) {
			row(theme.fg("muted", "Cargando cuota…"));
		} else {
			for (const limit of state.codexQuota.limits) {
				const used = Math.max(0, Math.min(100, limit.percent));
				const remaining = 100 - used;
				let barColor: "success" | "warning" | "error" = "success";
				if (remaining < 20) {
					barColor = "error";
				} else if (remaining < 50) {
					barColor = "warning";
				}

				const label = theme.fg("text", limit.name.padEnd(8, " "));
				const bar = meter(remaining / 100, 8, barColor);
				const pct = theme.fg("text", `${remaining.toFixed(0).padStart(3, " ")}%`);
				const reset = limit.resetIn ? theme.fg("muted", ` · ${limit.resetIn}`) : "";
				row(`${label} ${bar} ${pct}${reset}`);
			}
		}
	}

	// 5. Sección Proveedor genérico (si no es Claude ni Codex, ej. OpenCode, etc.)
	if (!state.isClaudeProvider && !state.isCodexProvider && state.providerName) {
		section(state.providerName);
		row(theme.fg("text", "Estado: Conectado (live)"));
	}

	// 6. Sección MCP
	section("MCP");

	const glyphs = activeSidebarGlyphs;
	for (const srv of state.servers) {
		const bullet = theme.fg("success", glyphs.mode === "nerd" ? glyphs.mcpActive : "•");
		row(spread(`${bullet} ${theme.fg("accent", srv.name)}`, theme.fg("muted", srv.status), innerW));
	}

	// 7. Pista de uso y cierre del marco.
	rule("├", "┤");
	row(theme.fg("muted", "/sidebar min: compactar"));
	rule("╰", "╯");
	return lines;
}

export function shouldRefreshQuota(
	now: number,
	lastFetchTime: number,
	force = false,
	hasError = false,
	ttlMs = 30000,
	backoffMs = 15000,
): boolean {
	// HCD-088 (C-002): con un error vigente el backoff manda aunque el refresco sea
	// forzado; si no, apertura, heartbeat y eventos de turno lo saltaban tras un 429.
	if (hasError) return now - lastFetchTime >= backoffMs;
	if (force) return true;
	return now - lastFetchTime >= ttlMs;
}

export function detectProvider(ctx: any): "antigravity" | "claude" | "opencode" | "codex" | "openai" | "other" {
	let provider = "";
	let modelId = "";
	try {
		provider = ((ctx?.model?.provider || process.env.PI_PROVIDER || "") as string).toLowerCase();
		modelId = ((ctx?.model?.id || process.env.PI_MODEL || "") as string).toLowerCase();
	} catch {
		provider = (process.env.PI_PROVIDER || "").toLowerCase();
		modelId = (process.env.PI_MODEL || "").toLowerCase();
	}
	if (
		provider.includes("antigravity") ||
		provider.includes("agy") ||
		modelId.includes("antigravity") ||
		modelId.includes("agy")
	) {
		return "antigravity";
	}
	if (
		provider.includes("anthropic") ||
		provider.includes("claude") ||
		modelId.includes("claude") ||
		provider.includes("claude-code")
	) {
		return "claude";
	}
	if (provider.includes("opencode") || modelId.includes("opencode")) {
		return "opencode";
	}
	if (provider.includes("codex") || modelId.includes("codex")) {
		return "codex";
	}
	if (provider.includes("openai") || modelId.includes("openai")) {
		return "openai";
	}
	return "other";
}

export function formatProviderDisplayName(ctx: any): string {
	const detected = detectProvider(ctx);
	// Sin cuota desde HCD-085: Antigravity se muestra como proveedor genérico.
	if (detected === "antigravity") return "Antigravity";
	if (detected === "claude") return "Claude Code";
	if (detected === "opencode") return "OpenCode";
	if (detected === "codex") return "Codex";
	if (detected === "openai") return "OpenAI";
	let raw = "";
	try {
		raw = ((ctx?.model?.provider || process.env.PI_PROVIDER || "") as string).trim();
	} catch {
		raw = (process.env.PI_PROVIDER || "").trim();
	}
	return raw ? raw.toUpperCase() : "Provider";
}

/** 429, rate_limit_error o RESOURCE_EXHAUSTED (Gemini/gRPC): límite del proveedor (HCD-086). */
export function isRateLimitError(text: string): boolean {
	return /\b429\b|rate[_ ]limit[_ ]error|resource[_ ]exhausted|resource has been exhausted/i.test(text || "");
}

/** Aviso ante un límite del proveedor: reintentar lo alarga; la salida es /model o actualizar. */
export const RATE_LIMIT_ADVICE =
	"Límite del proveedor (429 / resource exhausted): no reintentes; cambia de modelo o proveedor con /model. " +
	"Si se repite, actualiza Pi y sus plugins con pi-gomemory-setup update.";

/** La consulta propia a Anthropic solo se hace si la persona la activa (HCD-086). */
export function anthropicUsageFetchEnabled(env: Record<string, string | undefined> = process.env): boolean {
	return env.PI_GOMEMORY_ANTHROPIC_USAGE === "1";
}

export function parseCleanQuotaError(rawStderr: string): string {
	const trimmed = (rawStderr || "").trim();
	if (!trimmed) return "Error consultando cuota";
	try {
		const parsed = JSON.parse(trimmed);
		if (typeof parsed?.error === "string") return parsed.error;
	} catch {
		// No es JSON
	}
	return trimmed.split("\n")[0];
}

export default function (pi: ExtensionAPI) {
	let visible = false;
	let opening = false;
	let shutDown = false;
	let overlayMinimized = false;
	let closeSidebar: (() => void) | null = null;
	let requestRender: ((force?: boolean) => void) | null = null;
	let autoRefreshTimer: ReturnType<typeof setInterval> | null = null;
	let cachedTitle = "Instalación de binario con componentes";
	let activeCtx: any = null;

	const HEARTBEAT_INTERVAL_MS = 30 * 1000;

	let cachedClaudeUsage: ClaudeUsageInfo | null = null;
	let lastClaudeFetchTime = 0;
	let claudeInflight = false;
	const CLAUDE_TTL_MS = 30 * 1000;

	function isClaude(ctx: any): boolean {
		return detectProvider(ctx) === "claude";
	}

	function isCodex(ctx: any): boolean {
		return detectProvider(ctx) === "codex";
	}

	let cachedCodexQuota: CodexQuotaInfo | null = null;
	let cachedCodexQuotaError: string | undefined = undefined;
	let lastCodexFetchTime = 0;
	let codexInflight = false;
	const CODEX_TTL_MS = 30 * 1000;
	/** Tras un error de codex-usage (429 incluido) no se consulta antes de esto (HCD-088, Q1). */
	const CODEX_ERROR_BACKOFF_MS = 5 * 60 * 1000;

	async function refreshCodexQuotaIfNeeded(ctx: any, force = false) {
		if (!isCodex(ctx) || codexInflight) return;
		const now = Date.now();
		if (!shouldRefreshQuota(now, lastCodexFetchTime, force, !!cachedCodexQuotaError, CODEX_TTL_MS, CODEX_ERROR_BACKOFF_MS)) {
			return;
		}

		codexInflight = true;
		try {
			const r = await pi.exec("pi-gomemory-setup", ["codex-usage"], { timeout: 10000 });
			lastCodexFetchTime = Date.now();
			if (r.code === 0 && r.stdout) {
				const parsed = JSON.parse(r.stdout);
				if (parsed && Array.isArray(parsed.limits)) {
					cachedCodexQuota = parsed as CodexQuotaInfo;
					cachedCodexQuotaError = undefined;
				} else {
					cachedCodexQuota = null;
					cachedCodexQuotaError = "Respuesta sin límites";
				}
			} else {
				cachedCodexQuota = null;
				cachedCodexQuotaError = parseCleanQuotaError(r.stderr);
			}
		} catch (err: any) {
			lastCodexFetchTime = Date.now();
			cachedCodexQuota = null;
			cachedCodexQuotaError = err?.message || "Error consultando cuota";
		} finally {
			codexInflight = false;
		}
		requestRender?.();
	}

	let cachedAnthropicPlan: AnthropicPlanInfo | null = null;
	let cachedAnthropicPlanError: string | undefined = undefined;
	let lastAnthropicPlanFetch = 0;
	let anthropicPlanInflight = false;
	/** La lectura vino de las cabeceras de una respuesta del modelo (fuente principal). */
	let anthropicPlanFromHeaders = false;
	/** Tras un fallo de anthropic-usage no se reintenta antes de esto (evita el 429). */
	const ANTHROPIC_FETCH_RETRY_MS = 5 * 60 * 1000;

	// Fuente principal: cada respuesta de Anthropic trae el uso del plan en sus cabeceras.
	// HCD-086: un solo aviso por minuto; Pi reintenta y cada intento dispara los eventos.
	const RATE_LIMIT_NOTICE_MS = 60 * 1000;
	let lastRateLimitNotice = 0;
	function adviseRateLimit(ctx: any) {
		const now = Date.now();
		if (lastRateLimitNotice && now - lastRateLimitNotice < RATE_LIMIT_NOTICE_MS) return;
		lastRateLimitNotice = now;
		ctx?.ui?.notify?.(RATE_LIMIT_ADVICE, "warning");
	}

	pi.on("after_provider_response", async (event: any, ctx: any) => {
		if (event?.status === 429) adviseRateLimit(ctx);
		const plan = planFromRateLimitHeaders(event?.headers);
		if (!plan) return; // otro proveedor o respuesta sin cabeceras de límite: se conserva la lectura
		cachedAnthropicPlan = plan;
		cachedAnthropicPlanError = undefined;
		anthropicPlanFromHeaders = true;
		requestRender?.();
	});

	/**
	 * Respaldo opcional (HCD-086): una sola consulta a anthropic-usage al abrir el panel, solo
	 * con PI_GOMEMORY_ANTHROPIC_USAGE=1 y si aún no llegó ninguna respuesta del modelo. Por
	 * defecto el sidebar no llama por su cuenta a Anthropic. Nunca se sondea (daba HTTP 429).
	 */
	async function refreshAnthropicPlanIfNeeded(ctx: any) {
		if (!anthropicUsageFetchEnabled()) return;
		if (!isClaude(ctx) || anthropicPlanInflight || anthropicPlanFromHeaders || cachedAnthropicPlan) return;
		if (lastAnthropicPlanFetch && Date.now() - lastAnthropicPlanFetch < ANTHROPIC_FETCH_RETRY_MS) return;
		anthropicPlanInflight = true;
		try {
			const r = await pi.exec("pi-gomemory-setup", ["anthropic-usage"], { timeout: 12000 });
			lastAnthropicPlanFetch = Date.now();
			const parsed = r.code === 0 && r.stdout ? JSON.parse(r.stdout) : null;
			if (anthropicPlanFromHeaders) {
				// Llegó una respuesta del modelo mientras tanto: su lectura es más reciente.
			} else if (parsed && Array.isArray(parsed.limits) && parsed.limits.length > 0) {
				cachedAnthropicPlan = parsed as AnthropicPlanInfo;
				cachedAnthropicPlanError = undefined;
			} else {
				// Nunca se conservan cifras viejas como si fueran actuales.
				cachedAnthropicPlan = null;
				cachedAnthropicPlanError = r.code === 0 ? "Respuesta de uso sin límites" : anthropicPlanErrorMessage(r.stderr);
			}
		} catch (err: any) {
			lastAnthropicPlanFetch = Date.now();
			cachedAnthropicPlan = null;
			cachedAnthropicPlanError = err?.message || "No disponible";
		} finally {
			anthropicPlanInflight = false;
		}
		requestRender?.();
	}

	async function refreshClaudeUsageIfNeeded(ctx: any, force = false) {
		if (!isClaude(ctx) || claudeInflight) {
			return;
		}
		const now = Date.now();
		if (!shouldRefreshQuota(now, lastClaudeFetchTime, force, false, CLAUDE_TTL_MS, 15000)) {
			return;
		}

		claudeInflight = true;
		try {
			const r = await pi.exec("pi-gomemory-setup", ["claude-usage"], { timeout: 5000 });
			if (r.code === 0 && r.stdout) {
				cachedClaudeUsage = JSON.parse(r.stdout) as ClaudeUsageInfo;
				lastClaudeFetchTime = Date.now();
			}
		} catch {
			// Silencioso
		} finally {
			claudeInflight = false;
		}
		requestRender?.();
	}

	async function fetchTitle(ctx: any): Promise<string> {
		let version = (process.env.PI_GOMEMORY_RUNNING_VERSION || "").trim();
		if (!version) {
			try {
				const r = await pi.exec("pi-gomemory-setup", ["version"], { timeout: 2000 });
				if (r.code === 0) version = r.stdout.trim();
			} catch {
				// pi-gomemory-setup no disponible
			}
		}
		const suffix = version && version !== "dev" ? ` · ${version}` : "";
		return "HCD · " + (await fetchUnitTitle(ctx)) + suffix;
	}

	async function fetchUnitTitle(ctx: any): Promise<string> {
		try {
			let workingDir: string | undefined;
			try {
				workingDir = ctx?.cwd;
			} catch {
				workingDir = process.cwd();
			}
			const r = await pi.exec("mem", ["hcd", "show", "--json"], { cwd: workingDir || process.cwd(), timeout: 3000 });
			if (r.code === 0 && r.stdout) {
				const u = JSON.parse(r.stdout);
				if (u.unit_id) {
					return `${u.unit_id} · ${u.kind} · paso ${u.stage}`;
				}
			}
		} catch {
			// mem hcd no disponible
		}
		return "pi-gomemory";
	}

	async function openSidebar(ctx: ExtensionCommandContext) {
		if (!ctx.hasUI || visible || opening || shutDown) return;
		opening = true;
		activeCtx = ctx;
		try {
			cachedTitle = await fetchTitle(ctx);
		} finally {
			// Si session_shutdown ocurrió mientras fetchTitle esperaba, abortar antes de montar overlay/timer.
		}
		if (shutDown || !opening || visible) {
			opening = false;
			return;
		}
		opening = false;
		void refreshClaudeUsageIfNeeded(ctx, true);
		void refreshAnthropicPlanIfNeeded(ctx); // respaldo de una sola consulta; luego mandan las cabeceras
		void refreshCodexQuotaIfNeeded(ctx, true);

		visible = true;

		// Heartbeat periódico cada 30s mientras el panel está visible
		if (autoRefreshTimer) {
			clearInterval(autoRefreshTimer);
		}
		autoRefreshTimer = setInterval(async () => {
			if (!visible) return;
			try {
				// Heartbeat forzado para mantener actualizados los % y tiempos de reinicio sin bloqueo de TTL
				await refreshClaudeUsageIfNeeded(activeCtx || ctx, true);
				await refreshCodexQuotaIfNeeded(activeCtx || ctx, true);
			} catch {
				if (autoRefreshTimer) {
					clearInterval(autoRefreshTimer);
					autoRefreshTimer = null;
				}
			}
		}, HEARTBEAT_INTERVAL_MS);

		// nonCapturing: el panel flota sin quitar el teclado al editor. No se espera
		// la promesa para no bloquear el comando; se cierra con /sidebar.
		const dock = panelDock();
		dock.sidebarInset = OVERLAY_WIDTH + OVERLAY_RIGHT;
		/** Para recolocar la capa del panel en cada frame (raiseSidebarLayer). */
		let raiseLayer: (() => void) | null = null;
		let sidebarTui: object | undefined;
		// La cabecera se dibuja antes de evaluar el overlay en cada frame.
		const visibleAt = (columns: number) => columns >= 100 && !(sidebarTui && contextOverlays().has(sidebarTui));
		dock.sidebarVisibleAt = visibleAt;
		void ctx.ui.custom<void>(
			(tui, theme, _kb, done) => {
				sidebarTui = tui;
				closeSidebar = () => {
					delete dock.sidebarVisibleAt;
					dock.sidebarVisible = false;
					done();
				};
				requestRender = (force = false) => tui.requestRender(force);
				const publishHeight = (lines: string[]) => {
					if (dock.sidebarHeight !== lines.length) {
						dock.sidebarHeight = lines.length;
						tui.requestRender(); // el TDD lee la altura nueva en el siguiente frame
					}
					return lines;
				};
				const panel = {
					render(width: number): string[] {
						const metrics = collectContextMetrics(ctx);
						const servers = getRegisteredMCPServers();
						const claudeActive = isClaude(ctx);
						const codexActive = isCodex(ctx);
						const providerName = formatProviderDisplayName(ctx);
						const state: SidebarState = {
							title: cachedTitle,
							tokens: metrics.tokens,
							contextLimit: metrics.contextLimit,
							cost: metrics.cost,
							servers,
							providerName,
							isClaudeProvider: claudeActive,
							claudeUsage: cachedClaudeUsage,
							anthropicPlan: cachedAnthropicPlan,
							anthropicPlanError: cachedAnthropicPlanError,
							isCodexProvider: codexActive,
							codexQuota: cachedCodexQuota,
							codexQuotaError: cachedCodexQuotaError,
						};
						return publishHeight(
							overlayMinimized
								? renderSidebarMinimized(state, width, theme)
								: renderSidebar(state, width, theme),
						);
					},
					handleMouse(event: any) {
						const action = headerClickToggles(event, overlayMinimized);
						if (!action) return undefined;
						if (action === "toggle") {
							overlayMinimized = !overlayMinimized;
							tui.requestRender(true);
						}
						return { handled: true, render: false };
					},
					invalidate() {},
				};
				raiseLayer = () => raiseSidebarLayer(tui, panel);
				return panel;
			},
			{
				overlay: true,
				overlayOptions: {
					anchor: "top-right",
					width: OVERLAY_WIDTH,
					margin: { top: 1, right: OVERLAY_RIGHT },
					visible: (w) => {
						// pi-tui llama a visible() antes de ordenar los overlays: aquí se fija la capa.
						raiseLayer?.();
						const shown = visibleAt(w);
						if (dock.sidebarVisible !== shown) {
							dock.sidebarVisible = shown;
							requestRender?.(); // la cabecera ajusta su ancho en el siguiente frame
						}
						return shown;
					},
					nonCapturing: true,
				},
			},
		).finally(() => {
			if (dock.sidebarVisibleAt === visibleAt) delete dock.sidebarVisibleAt;
			dock.sidebarVisible = false;
			if (autoRefreshTimer) {
				clearInterval(autoRefreshTimer);
				autoRefreshTimer = null;
			}
			closeSidebar = null;
			requestRender = null;
			visible = false;
		});
	}

	pi.registerCommand("sidebar", {
		description: "Muestra u oculta el panel lateral (/sidebar min o /sidebar m compacta a una fila)",
		handler: async (args, ctx) => {
			const sub = (args || "").trim().split(/\s+/)[0];
			if (sub === "min" || sub === "m" || sub === "-" || sub === "+") {
				overlayMinimized = !overlayMinimized;
				if (!visible) {
					await openSidebar(ctx);
				} else if (requestRender) {
					requestRender(true);
				}
				ctx.ui?.notify?.(`Panel lateral ${overlayMinimized ? "minimizado" : "restaurado"}`, "info");
				return;
			}
			if (visible && closeSidebar) {
				closeSidebar();
				// Reabrir con /sidebar muestra el panel completo, no la fila minimizada.
				overlayMinimized = false;
				ctx.ui?.notify?.("Panel lateral oculto", "info");
				return;
			}
			ctx.ui?.notify?.("Panel lateral visible (/sidebar para ocultarlo)", "info");
			await openSidebar(ctx);
		},
	});

	pi.registerCommand("min", {
		description: "Minimiza o restaura el panel lateral (/min)",
		handler: async (_args, ctx) => {
			// Desde HCD-085 no hay panel /tdd: /min alterna solo el sidebar.
			overlayMinimized = !overlayMinimized;
			if (!visible) {
				await openSidebar(ctx);
			} else if (requestRender) {
				requestRender(true);
			}
			ctx.ui?.notify?.(`Panel lateral ${overlayMinimized ? "minimizado" : "restaurado"}`, "info");
		},
	});

	pi.on("session_start", async (_event: any, ctx: any) => {
		shutDown = false;
		cachedTitle = await fetchTitle(ctx);
		void refreshClaudeUsageIfNeeded(ctx);
		// HCD-106: abierto por defecto en cada sesión, como OpenCode; /sidebar lo oculta.
		if (ctx?.hasUI && ctx?.ui?.custom) {
			overlayMinimized = false;
			void openSidebar(ctx as ExtensionCommandContext);
		}
	});

	pi.on("session_shutdown", async (_event: any, _ctx: any) => {
		shutDown = true;
		opening = false;
		if (autoRefreshTimer) {
			clearInterval(autoRefreshTimer);
			autoRefreshTimer = null;
		}
		if (closeSidebar) {
			closeSidebar();
			closeSidebar = null;
		}
		activeCtx = null;
		requestRender = null;
		visible = false;
	});

	pi.on("turn_end", async (_event: any, ctx: any) => {
		activeCtx = ctx;
		// Turno individual consumido: refresca con fuerza las cuotas y métricas de contexto
		cachedTitle = await fetchTitle(ctx);
		void refreshClaudeUsageIfNeeded(ctx, true);
		void refreshCodexQuotaIfNeeded(ctx, true);
		requestRender?.();
	});

	pi.on("agent_end", async (event: any, ctx: any) => {
		// Errores dentro del stream (p. ej. RESOURCE_EXHAUSTED) no pasan por after_provider_response.
		const msgs: any[] = Array.isArray(event?.messages) ? event.messages : [];
		if (msgs.some((m) => m?.role === "assistant" && m?.stopReason === "error" && isRateLimitError(String(m?.errorMessage ?? "")))) {
			adviseRateLimit(ctx);
		}
		// Fin de corrida de agente: refresca con fuerza el balance final
		cachedTitle = await fetchTitle(ctx);
		void refreshClaudeUsageIfNeeded(ctx, true);
		void refreshCodexQuotaIfNeeded(ctx, true);
		requestRender?.();
	});

	pi.on("model_select", async (_event: any, ctx: any) => {
		void refreshClaudeUsageIfNeeded(ctx, true);
		void refreshCodexQuotaIfNeeded(ctx, true);
		requestRender?.();
	});
}
