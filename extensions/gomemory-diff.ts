/**
 * gomemory-diff.ts — Avances compactos estilo Claude Code para herramientas
 * (sin cajas con fondo) + diffs de Go (`pi-gomemory-setup render-diff`) para
 * edit/write (HCD-098 VS-02, HCD-099). Paridad con el «Compact tool view» de
 * pi-open-tui: cabecera Tool(arg), árbol de codemode, tool_search, MCP y
 * conmutador /toolview (HCD-112).
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { renderWithSetup, themeFingerprint, themePalette } from "./lib/gomemory-render.ts";

export { themePalette };

const DIFF_TIMEOUT_MS = 2_000;
const MAX_PAYLOAD_BYTES = 512 * 1024;
const MAX_CACHE_ENTRIES = 64;
const DEFAULT_MAX_LINES = 24;
const DEFAULT_PREVIEW_LINES = 3;

const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"] as const;
/**
 * Colores por token del tema (HCD-101). Sin tema activo se usa la paleta
 * gomemory, con `dim` ajustado a ≥3:1 en todos los fondos.
 */
const FALLBACK_SGR: Record<string, string> = {
	accent: "\x1b[38;2;34;227;247m",
	text: "\x1b[38;2;229;244;255m",
	toolTitle: "\x1b[38;2;229;244;255m",
	muted: "\x1b[38;2;145;169;197m",
	toolOutput: "\x1b[38;2;145;169;197m",
	dim: "\x1b[38;2;99;120;151m",
	success: "\x1b[38;2;106;224;156m",
	error: "\x1b[38;2;255;119;127m",
	toolDiffAdded: "\x1b[38;2;106;224;156m",
	toolDiffRemoved: "\x1b[38;2;255;119;127m",
	toolDiffContext: "\x1b[38;2;145;169;197m",
};

type ThemeLike = { fg(token: string, text: string): string; bold?(text: string): string };
type Painter = { fg(token: string, text: string): string; bold(text: string): string };

function painter(theme?: ThemeLike): Painter {
	if (typeof theme?.fg === "function") {
		return {
			fg: (token, text) => theme.fg(token, text),
			bold: (text) => (typeof theme.bold === "function" ? theme.bold(text) : `\x1b[1m${text}\x1b[22m`),
		};
	}
	return {
		fg: (token, text) => `${FALLBACK_SGR[token] ?? FALLBACK_SGR.text}${text}\x1b[39m`,
		bold: (text) => `\x1b[1m${text}\x1b[22m`,
	};
}

/** Tema activo capturado del contexto de Pi (session_start / tool_result). */
let activeTheme: ThemeLike | undefined;
let activeThemeFp = "";

function syncActiveTheme(theme?: ThemeLike): void {
	if (theme) activeTheme = theme;
	const fp = themeFingerprint(activeTheme);
	if (fp && activeThemeFp && fp !== activeThemeFp) {
		diffCache.clear();
	}
	if (fp) activeThemeFp = fp;
}

const SGR_AT_RE = /^\x1b\[[0-9;:]*m/;
const ANSI_RE = /\x1b\[[0-9;:]*m/g;

/** Columnas de terminal de un carácter: 0 combinantes, 2 anchura de Asia oriental. */
function charWidth(ch: string): number {
	const c = ch.codePointAt(0) ?? 0;
	if (c === 0x200d || (c >= 0xfe00 && c <= 0xfe0f) || (c >= 0x0300 && c <= 0x036f)) return 0;
	if (
		(c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0x303e) || (c >= 0x3041 && c <= 0x33ff) ||
		(c >= 0x3400 && c <= 0x4dbf) || (c >= 0x4e00 && c <= 0x9fff) || (c >= 0xa000 && c <= 0xa4cf) ||
		(c >= 0xac00 && c <= 0xd7a3) || (c >= 0xf900 && c <= 0xfaff) || (c >= 0xfe30 && c <= 0xfe6f) ||
		(c >= 0xff00 && c <= 0xff60) || (c >= 0xffe0 && c <= 0xffe6) || (c >= 0x1f300 && c <= 0x1f64f) ||
		(c >= 0x1f900 && c <= 0x1f9ff) || (c >= 0x20000 && c <= 0x3fffd)
	)
		return 2;
	return 1;
}

function textWidth(text: string): number {
	let w = 0;
	for (const ch of text.replace(ANSI_RE, "")) w += charWidth(ch);
	return w;
}

export interface DiffPayload {
	path: string;
	before: string;
	after: string;
}

export interface ToolProgressInput {
	toolName: string;
	toolCallId?: string;
	args?: Record<string, any>;
	isPartial: boolean;
	expanded: boolean;
	/** Tiempo transcurrido en vivo (ms) mientras `isPartial` es `true` (HCD-104). */
	elapsedMs?: number;
	/** Tope de líneas de vista previa en vivo mientras `isPartial` es `true` (HCD-104). */
	livePreviewLines?: number;
	result?: {
		content?: Array<{ type?: string; text?: string }>;
		isError?: boolean;
		durationMs?: number;
		/** `calls[]` de codemode o `loaded[]` de tool_search (HCD-112). */
		details?: any;
	};
	width: number;
	now?: number;
	/** Tema de Pi; si falta se usa el capturado de la sesión o la paleta gomemory. */
	theme?: ThemeLike;
}

export function resolveToolPreviewLines(env: NodeJS.ProcessEnv = process.env): number {
	const raw = String(env.PI_GOMEMORY_TOOL_PREVIEW_LINES ?? "").trim();
	const n = Number(raw);
	if (!raw || !Number.isFinite(n) || n < 0) return DEFAULT_PREVIEW_LINES;
	return Math.min(20, Math.floor(n));
}

const diffCache = new Map<string, string>();
const PATCH_SYM = Symbol.for("pi-gomemory.tool-progress.patch");

export function getCachedDiff(toolCallId: string): string | undefined {
	syncActiveTheme();
	return diffCache.get(toolCallId);
}

function putCachedDiff(toolCallId: string, rendered: string): void {
	if (diffCache.size >= MAX_CACHE_ENTRIES) {
		const oldest = diffCache.keys().next().value;
		if (oldest !== undefined) diffCache.delete(oldest);
	}
	diffCache.set(toolCallId, rendered);
}

function isBinaryOrTooLarge(text: string): boolean {
	return text.length > MAX_PAYLOAD_BYTES || text.includes("\u0000");
}

function clipPlain(text: string, maxW: number): string {
	return clipLine(text, maxW);
}

/**
 * Recorta a maxW columnas conservando los colores ya aplicados (HCD-101): antes
 * se borraban todos al recortar. Cierra con «…» y un reset.
 */
function clipLine(line: string, maxW: number): string {
	if (maxW <= 0) return "";
	if (textWidth(line) <= maxW) return line;
	let out = "";
	let w = 0;
	let i = 0;
	while (i < line.length) {
		const sgr = SGR_AT_RE.exec(line.slice(i));
		if (sgr) {
			out += sgr[0];
			i += sgr[0].length;
			continue;
		}
		const ch = String.fromCodePoint(line.codePointAt(i) ?? 32);
		const cw = charWidth(ch);
		if (w + cw > maxW - 1) break;
		out += ch;
		w += cw;
		i += ch.length;
	}
	return `${out}…\x1b[0m`;
}

function formatDuration(ms: number | undefined): string {
	if (typeof ms !== "number" || !Number.isFinite(ms) || ms <= 0) return "";
	return ms >= 1000 ? `${(ms / 1000).toFixed(1)}s` : `${Math.round(ms)}ms`;
}

export type ToolView = "compact" | "native";

function normalizeToolView(raw: unknown): ToolView | undefined {
	const v = typeof raw === "string" ? raw.trim().toLowerCase() : "";
	return v === "compact" || v === "native" ? v : undefined;
}

function uiPrefsPath(homeDir: string): string {
	return path.join(homeDir, ".pi-gomemory", "ui.json");
}

function readUiPrefs(homeDir: string): Record<string, unknown> {
	try {
		const parsed = JSON.parse(fs.readFileSync(uiPrefsPath(homeDir), "utf8"));
		return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : {};
	} catch {
		return {};
	}
}

/** Vista de herramientas: `tool_view` de ui.json, luego PI_GOMEMORY_TOOL_VIEW y, si no, compact (HCD-112). */
export function resolveToolView(opts: { homeDir?: string; env?: NodeJS.ProcessEnv } = {}): ToolView {
	const homeDir = opts.homeDir ?? os.homedir();
	const env = opts.env ?? process.env;
	return normalizeToolView(readUiPrefs(homeDir).tool_view) ?? normalizeToolView(env.PI_GOMEMORY_TOOL_VIEW) ?? "compact";
}

/** Persiste `tool_view` en ~/.pi-gomemory/ui.json conservando las demás claves. */
export function saveToolView(view: ToolView, homeDir: string = os.homedir()): void {
	const target = uiPrefsPath(homeDir);
	const prefs = { ...readUiPrefs(homeDir), tool_view: view };
	fs.mkdirSync(path.dirname(target), { recursive: true });
	const tmp = `${target}.${process.pid}.tmp`;
	fs.writeFileSync(tmp, `${JSON.stringify(prefs, null, 2)}\n`, "utf8");
	fs.renameSync(tmp, target);
}

let toolViewState: ToolView | undefined;

function currentToolView(): ToolView {
	toolViewState ??= resolveToolView();
	return toolViewState;
}

function capitalizeToolName(name: string): string {
	const raw = String(name || "Tool").trim();
	if (raw.toLowerCase() === "tool_search") return "Tool Search";
	if (raw.startsWith("mcp__")) {
		const parts = raw.split("__").filter(Boolean);
		if (parts.length >= 3) return `${parts[1]}.${parts.slice(2).join("_")}`;
	}
	return raw ? raw.charAt(0).toUpperCase() + raw.slice(1) : "Tool";
}

function toolTargetHint(toolName: string, args: Record<string, any> | undefined): string {
	const a = args && typeof args === "object" ? args : {};
	const low = String(toolName || "").toLowerCase();
	if (low === "bash") {
		return String(a.command ?? "").split(/\r?\n/)[0]?.trim() ?? "";
	}
	if (low === "codemode") {
		const lines = String(a.code ?? "").replace(/\s+$/, "").split(/\r?\n/);
		const first = lines.findIndex((l) => l.trim());
		if (first < 0) return "";
		const rest = lines.length - first - 1;
		const head = lines[first].trim();
		return rest > 0 ? `${head} … (+${rest} ${rest === 1 ? "línea" : "líneas"})` : head;
	}
	if (low === "read" && typeof (a.path ?? a.file_path) === "string") {
		const file = String(a.path ?? a.file_path);
		const offset = Number.isInteger(a.offset) && a.offset > 0 ? a.offset : undefined;
		const limit = Number.isInteger(a.limit) && a.limit > 0 ? a.limit : undefined;
		if (offset && limit) return `${file}:${offset}-${offset + limit - 1}`;
		if (offset) return `${file}:${offset}`;
		if (limit) return `${file}:1-${limit}`;
		return file;
	}
	const candidate =
		(typeof a.path === "string" && a.path) ||
		(typeof a.file_path === "string" && a.file_path) ||
		(typeof a.pattern === "string" && a.pattern) ||
		(typeof a.query === "string" && a.query) ||
		(typeof a.url === "string" && a.url) ||
		(typeof a.command === "string" && a.command.split(/\r?\n/)[0]) ||
		"";
	return candidate.replace(/\s+/g, " ").trim();
}

function extractResultText(result: ToolProgressInput["result"]): string {
	if (!result || !Array.isArray(result.content)) return "";
	const parts: string[] = [];
	for (const item of result.content) {
		if (item && typeof item.text === "string" && item.text.length > 0) {
			parts.push(item.text);
		}
	}
	return parts.join("\n").replace(/\r\n/g, "\n").trimEnd();
}

function extractCodemodeCallHint(toolName: string, rawArgs: unknown): string {
	if (rawArgs && typeof rawArgs === "object") {
		return toolTargetHint(toolName, rawArgs as Record<string, any>);
	}
	if (typeof rawArgs !== "string") return "";
	const trimmed = rawArgs.trim();
	if (!trimmed) return "";
	try {
		const parsed = JSON.parse(trimmed);
		if (parsed && typeof parsed === "object") {
			const hint = toolTargetHint(toolName, parsed as Record<string, any>);
			if (hint) return hint;
		}
	} catch {
		// Pi trunca call.args a 200 caracteres con "..." al final; extrae la clave principal si existe.
		const m = /"(?:command|path|file_path|pattern|query|url)"\s*:\s*"((?:\\.|[^"\\])*)/.exec(trimmed);
		if (m && m[1]) {
			const unescaped = m[1]
				.replace(/\\n/g, " ")
				.replace(/\\t/g, " ")
				.replace(/\\"/g, '"')
				.replace(/\\\\/g, "\\");
			const firstLine = unescaped.split(/\r?\n/)[0]?.replace(/\s+/g, " ").trim() ?? "";
			if (firstLine) return firstLine;
		}
		return trimmed.replace(/\s+/g, " ");
	}
	return "";
}

function formatCodemodeCallRow(call: any, p: Painter, sep: string): string {
	const name = String(call?.name ?? "");
	const status = String(call?.status ?? "");
	const icon =
		status === "ok"
			? p.fg("success", "✓")
			: status === "running"
				? p.fg("warning", "…")
				: status === "cancelled"
					? p.fg("muted", "○")
					: p.fg("error", "×");
	const innerHint = extractCodemodeCallHint(name, call?.args);
	const innerDur = formatDuration(call?.durationMs);
	return (
		`${icon} ${p.fg("toolTitle", capitalizeToolName(name))}` +
		(innerHint ? p.fg("muted", `(${innerHint})`) : "") +
		(innerDur ? `${sep}${p.fg("muted", innerDur)}` : "")
	);
}

/**
 * Renderiza una llamada de herramienta en estilo compacto tipo Claude Code
 * (sin cajas de fondo), alineada en columna 1 (` <glifo> ` / ` │ ` / ` ╰ `, HCD-104),
 * con duración viva y preview parcial en streaming e integrando diffs de Go.
 */
export function formatToolProgressLines(input: ToolProgressInput): string[] {
	const width = Math.max(1, input.width || 80);
	const isError = Boolean(input.result?.isError);
	const isRunning = input.isPartial || !input.result;
	const frameIdx = Math.floor((input.now ?? Date.now()) / 90) % SPINNER_FRAMES.length;
	const p = painter(input.theme ?? activeTheme);
	// Rejilla compartida en columna 1 (HCD-104): │ en intermedias, ╰ en la última/única.
	const midRail = ` ${p.fg("dim", "│")} `;
	const endRail = ` ${p.fg("dim", "╰")} `;

	const glyph = isRunning
		? p.fg("accent", SPINNER_FRAMES[frameIdx])
		: isError
			? p.fg("error", "×")
			: p.fg("success", "●");

	const title = p.bold(p.fg("toolTitle", capitalizeToolName(input.toolName)));
	const hint = toolTargetHint(input.toolName, input.args);
	// En curso la duración viva va en la cabecera; al terminar, en el resumen (HCD-112).
	const dur = isRunning ? formatDuration(input.elapsedMs) : "";
	const doneDur = isRunning ? "" : formatDuration(input.result?.durationMs);
	const sep = ` ${p.fg("dim", "·")} `;
	const summary = (...parts: Array<string | undefined>) =>
		parts.filter((s): s is string => Boolean(s)).map((s) => p.fg("muted", s)).join(sep);
	const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

	let header = ` ${glyph} ${title}`;
	const suffix = dur ? `${sep}${p.fg("muted", dur)}` : "";
	const showDuration = textWidth(header + suffix) <= width;
	const budget = width - textWidth(header) - (showDuration ? textWidth(suffix) : 0) - 2;
	if (hint && budget > 0) header += `${p.fg("muted", "(")}${clipLine(p.fg("muted", hint), budget)}${p.fg("muted", ")")}`;
	if (showDuration) header += suffix;

	const lowName = String(input.toolName || "").toLowerCase();
	const details = input.result?.details;
	const calls: any[] = lowName === "codemode" && Array.isArray(details?.calls) ? details.calls : [];

	const out: string[] = [clipLine(header, width)];
	if (isRunning) {
		if (calls.length > 0) {
			const cap = input.expanded ? 200 : 8;
			const visibleCalls = calls.length > cap ? calls.slice(-cap) : calls;
			const rows: string[] = [];
			if (calls.length > cap) {
				rows.push(p.fg("muted", `… +${plural(calls.length - cap, "llamada anterior", "llamadas anteriores")} (clic o Ctrl+O para expandir)`));
			}
			for (const call of visibleCalls) {
				rows.push(formatCodemodeCallRow(call, p, sep));
			}
			for (let i = 0; i < rows.length; i++) {
				const prefix = i === rows.length - 1 ? endRail : midRail;
				out.push(clipLine(`${prefix}${rows[i]}`, width));
			}
			return out;
		}
		const liveMax = input.livePreviewLines ?? resolveToolPreviewLines();
		const partialText = extractResultText(input.result);
		if (liveMax > 0 && partialText) {
			const partialLines = partialText.split("\n");
			const tail = partialLines.slice(-liveMax);
			for (let i = 0; i < tail.length; i++) {
				const prefix = i === tail.length - 1 ? endRail : midRail;
				out.push(clipLine(`${prefix}${p.fg("toolOutput", tail[i])}`, width));
			}
		}
		return out;
	}

	const cachedDiff = input.toolCallId ? getCachedDiff(input.toolCallId) : undefined;
	if (!isError && cachedDiff && (lowName === "edit" || lowName === "write")) {
		const diffLines = cachedDiff.split("\n");
		if (!input.expanded) {
			const counts = diffLines[0].replace(ANSI_RE, "").match(/\+\d+\s+−\d+\b/)?.[0];
			out.push(clipLine(`${endRail}${p.fg("muted", counts ?? "Cambios disponibles")}`, width));
			return out;
		}
		const visible = diffLines;
		for (let i = 0; i < visible.length; i++) {
			const prefix = i === visible.length - 1 ? endRail : midRail;
			out.push(clipLine(prefix + visible[i], width));
		}
		return out;
	}

	const rawText = extractResultText(input.result);
	// Debajo del cierre, sangrado y sin conector: última línea útil o nombres cargados.
	const trailer = (text: string) => out.push(clipLine(`   ${p.fg("toolOutput", text)}`, width));

	// codemode: una fila por llamada interna y cierre «Listo · N llamadas · dur».
	if (calls.length > 0) {
		const cap = input.expanded ? 200 : 8;
		const rows: string[] = [];
		for (const call of calls.slice(0, cap)) {
			rows.push(formatCodemodeCallRow(call, p, sep));
		}
		if (calls.length > cap) {
			rows.push(p.fg("muted", `… +${plural(calls.length - cap, "llamada más", "llamadas más")} (clic o Ctrl+O para expandir)`));
		}
		for (const row of rows) out.push(clipLine(`${midRail}${row}`, width));
		out.push(clipLine(`${endRail}${summary(isError ? "Error" : "Listo", plural(calls.length, "llamada", "llamadas"), doneDur)}`, width));
		const last = rawText.split("\n").map((l) => l.trim()).filter(Boolean).at(-1);
		if (last) trailer(last);
		return out;
	}

	// tool_search: herramientas cargadas desde `details.loaded`.
	if (lowName === "tool_search" && !isError && Array.isArray(details?.loaded)) {
		const loaded = details.loaded.map((n: unknown) => String(n));
		if (loaded.length === 0) {
			out.push(clipLine(`${endRail}${summary("Sin coincidencias", doneDur)}`, width));
			return out;
		}
		out.push(clipLine(`${endRail}${summary(`Cargó ${plural(loaded.length, "herramienta", "herramientas")}`, doneDur)}`, width));
		trailer(loaded.join(" · "));
		return out;
	}

	if (!rawText) return out;
	const lines = rawText.split("\n");

	if (!isError && !input.expanded) {
		const count = plural(lines.length, "línea", "líneas");
		let row: string;
		if (lowName === "read") row = summary(count);
		else if (lowName === "bash" || lines.length > 1) row = summary("Listo", count, doneDur);
		else row = p.fg("toolOutput", lines[0]) + (doneDur ? `${sep}${p.fg("muted", doneDur)}` : "");
		out.push(clipLine(`${endRail}${row}`, width));
		return out;
	}

	if (isError) lines[0] = `Error · ${lines[0]}`;
	const maxBody = input.expanded ? Math.min(lines.length, 200) : DEFAULT_PREVIEW_LINES;
	const bodyTone = isError ? "error" : "toolOutput";
	const bodyRows: string[] = [];
	for (let i = 0; i < Math.min(lines.length, maxBody); i++) {
		bodyRows.push(p.fg(bodyTone, lines[i]));
	}
	if (lines.length > maxBody) {
		const more = lines.length - maxBody;
		bodyRows.push(p.fg("muted", `… +${more} líneas más (clic o Ctrl+O para expandir)`));
	}
	for (let i = 0; i < bodyRows.length; i++) {
		const prefix = i === bodyRows.length - 1 ? endRail : midRail;
		out.push(clipLine(`${prefix}${bodyRows[i]}`, width));
	}
	return out;
}

/** Herramientas que este avance compacto sabe pintar; las demás conservan su renderizador propio. */
const COMPACT_TOOLS = new Set(["bash", "read", "edit", "write", "grep", "find", "ls", "powershell", "codemode", "tool_search"]);

function hasOwnRenderer(component: any): boolean {
	const def = component?.toolDefinition;
	if (!def) return false;
	const name = String(component.toolName ?? "").toLowerCase();
	// Integradas de Pi, codemode, tool_search y MCP van compactas (HCD-112).
	if (COMPACT_TOOLS.has(name) || name.startsWith("mcp__")) return false;
	return typeof def.renderCall === "function" || typeof def.renderResult === "function";
}

export interface ToolPatchOptions {
	tickIntervalMs?: number;
}

export type ToolPatchRestore = (() => void) & {
	stopAnimations?: () => void;
};

/**
 * Parchea de forma reversible `ToolExecutionComponent.prototype.render` para
 * eliminar las cajas con fondo y usar `formatToolProgressLines`, con duración
 * viva y refresco `this.ui.requestRender()` durante `isPartial` (HCD-104).
 */
export function installToolProgressPatch(
	ToolCompClass: any,
	options: ToolPatchOptions = {},
): ToolPatchRestore {
	const proto = ToolCompClass?.prototype;
	if (!proto || typeof proto.render !== "function") return () => {};
	if (proto[PATCH_SYM]) return proto[PATCH_SYM].restore;

	const originalRender = proto.render;
	const startTimes = new WeakMap<object, number>();
	const liveTimers = new Map<object, ReturnType<typeof setInterval>>();
	const tickMs = Math.max(16, Number(options.tickIntervalMs) || 90);

	const stopTimer = (comp: object) => {
		const timer = liveTimers.get(comp);
		if (timer !== undefined) {
			clearInterval(timer);
			liveTimers.delete(comp);
		}
	};

	const stopAll = () => {
		for (const timer of liveTimers.values()) clearInterval(timer);
		liveTimers.clear();
	};

	proto.render = function patchedToolRender(this: any, width: number) {
		if (this?.hideComponent) {
			stopTimer(this);
			return [];
		}
		// /toolview native: render original de Pi (HCD-112).
		if (currentToolView() === "native") {
			stopTimer(this);
			return originalRender.call(this, width);
		}
		// socratica_questions, socratica_review y otras con renderCall/renderResult
		// propios se ven como las diseñó su extensión (HCD-101).
		if (hasOwnRenderer(this)) {
			stopTimer(this);
			return originalRender.call(this, width);
		}
		const content = this.result?.content;
		if (Array.isArray(content) && content.some((item) => item?.type !== "text")) {
			stopTimer(this);
			return originalRender.call(this, width);
		}
		if (this.toolName === "edit" && !this.isPartial && this.result?.details?.diff && !getCachedDiff(this.toolCallId)) {
			stopTimer(this);
			return originalRender.call(this, width);
		}

		const isPartial = Boolean(this.isPartial);
		const isRunning = isPartial || !this.result;
		const now = Date.now();
		let elapsedMs: number | undefined;
		if (isRunning) {
			let started = startTimes.get(this);
			if (started === undefined) {
				started = now;
				startTimes.set(this, started);
			}
			elapsedMs = Math.max(0, now - started);
			if (!liveTimers.has(this) && typeof this.ui?.requestRender === "function") {
				const self = this;
				const timer = setInterval(() => {
					if (!self.isPartial && self.result) {
						stopTimer(self);
						return;
					}
					self.ui?.requestRender?.();
				}, tickMs);
				(timer as any)?.unref?.();
				liveTimers.set(this, timer);
			}
		} else {
			stopTimer(this);
		}

		try {
			return formatToolProgressLines({
				toolName: this.toolName,
				toolCallId: this.toolCallId,
				args: this.args,
				isPartial,
				expanded: Boolean(this.expanded),
				elapsedMs,
				result: this.result,
				width,
				now,
			});
		} catch {
			return originalRender.call(this, width);
		}
	};

	const restore: ToolPatchRestore = () => {
		stopAll();
		if (proto.render && proto[PATCH_SYM]?.original === originalRender) {
			proto.render = originalRender;
			delete proto[PATCH_SYM];
		}
	};
	restore.stopAnimations = stopAll;
	proto[PATCH_SYM] = { original: originalRender, restore };
	return restore;
}

export function extractDiffPayload(toolName: string, input: Record<string, any> | undefined): DiffPayload | null {
	const name = String(toolName ?? "").toLowerCase();
	const args = input && typeof input === "object" ? input : {};
	const path = typeof args.path === "string" ? args.path : typeof args.file_path === "string" ? args.file_path : "";

	if (name === "edit") {
		const before = typeof args.oldText === "string" ? args.oldText : typeof args.old_string === "string" ? args.old_string : "";
		const after = typeof args.newText === "string" ? args.newText : typeof args.new_string === "string" ? args.new_string : "";
		if (!before && !after) return null;
		if (isBinaryOrTooLarge(before) || isBinaryOrTooLarge(after)) return null;
		return { path, before, after };
	}

	if (name === "write") {
		const after = typeof args.content === "string" ? args.content : "";
		if (!after || isBinaryOrTooLarge(after)) return null;
		return { path, before: "", after };
	}

	return null;
}

// Pi already computed the real line numbers and disjoint hunks. Joining the
// snippets in edits[] would invent context and could pair unrelated changes.
function formatAppliedEditDiff(diff: string, path: string, theme?: ThemeLike): string {
	const clean = (value: string) => value.replace(/\t/g, "  ").replace(/[\x00-\x1f\x7f-\x9f]/g, "");
	const p = painter(theme);
	const lines = diff.split("\n");
	let added = 0;
	let removed = 0;
	for (const line of lines) {
		if (line.startsWith("+")) added++;
		else if (line.startsWith("-")) removed++;
	}
	const header = `${p.fg("accent", "◆")} ${p.bold(p.fg("text", clean(path)))} ${p.fg("toolDiffAdded", `+${added}`)} ${p.fg("toolDiffRemoved", `−${removed}`)}`;
	const body = lines.slice(0, 200).map((line) => {
		const token = line.startsWith("+") ? "toolDiffAdded" : line.startsWith("-") ? "toolDiffRemoved" : "toolDiffContext";
		return p.fg(token, `┃ ${clean(line)}`);
	});
	if (lines.length > body.length) body.push(p.fg("muted", `  … +${lines.length - body.length} líneas más`));
	return [header, ...body].join("\n");
}

export default function (pi: ExtensionAPI) {
	let restoreToolPatch: (() => void) | null = null;

	(pi as any).registerCommand?.("toolview", {
		description: "Vista de herramientas: /toolview compact | native (sin argumento alterna)",
		handler: async (args: string, ctx: any) => {
			const arg = String(args ?? "").trim().toLowerCase();
			const requested = normalizeToolView(arg);
			if (arg && !requested) {
				ctx?.ui?.notify?.("Uso: /toolview [compact|native]", "warning");
				return;
			}
			const next: ToolView = requested ?? (currentToolView() === "compact" ? "native" : "compact");
			toolViewState = next;
			let saved = true;
			try {
				saveToolView(next);
			} catch {
				saved = false;
			}
			const label = next === "compact" ? "compacta" : "nativa";
			ctx?.ui?.notify?.(
				`Vista de herramientas: ${label}${saved ? "" : " (solo esta sesión: no se pudo guardar ~/.pi-gomemory/ui.json)"}`,
				saved ? "info" : "warning",
			);
		},
	});

	pi.on("session_start", async (_event: any, ctx: any) => {
		syncActiveTheme(ctx?.ui?.theme);
		try {
			const pkg: any = await import("@earendil-works/pi-coding-agent");
			if (pkg?.ToolExecutionComponent) {
				restoreToolPatch = installToolProgressPatch(pkg.ToolExecutionComponent);
			}
		} catch {
			// entorno de test sin pi-coding-agent
		}
	});

	pi.on("tool_result", async (event: any, ctx: any) => {
		if (event?.isError) return;
		syncActiveTheme(ctx?.ui?.theme);
		const callId = String(event?.toolCallId ?? event?.id ?? "");
		if (!callId || diffCache.has(callId)) return;

		const toolName = String(event?.toolName ?? "").toLowerCase();
		const input = event?.input ?? event?.args;
		const appliedDiff = event?.details?.diff;
		if (toolName === "edit" && typeof appliedDiff === "string" && appliedDiff.trim() && !isBinaryOrTooLarge(appliedDiff)) {
			putCachedDiff(callId, formatAppliedEditDiff(appliedDiff, toolTargetHint(toolName, input) || "(sin ruta)", activeTheme));
			return;
		}

		const payload = extractDiffPayload(toolName, input);
		if (!payload) return;

		const width = Math.max(60, Math.min(180, Number(ctx?.ui?.terminal?.columns ?? 100) - 8));
		try {
			const palette = themePalette(activeTheme);
			const out = await renderWithSetup(
				"render-diff",
				["--mode=auto", `--width=${width}`, `--max-lines=${DEFAULT_MAX_LINES}`],
				palette ? { ...payload, palette } : payload,
				DIFF_TIMEOUT_MS,
			);
			if (out) putCachedDiff(callId, out);
		} catch {
			// degradación silenciosa si el binario no responde o excede timeout
		}
	});

	pi.on("session_shutdown", async () => {
		restoreToolPatch?.();
		restoreToolPatch = null;
		diffCache.clear();
		activeThemeFp = "";
	});
}
