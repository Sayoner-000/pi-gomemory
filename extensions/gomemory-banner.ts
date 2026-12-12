import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join, relative, isAbsolute, sep } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

export type HeaderStyle = "mascot" | "block" | "signal" | "minimal";
export const HEADER_STYLES: readonly HeaderStyle[] = ["mascot", "block", "signal", "minimal"];

const HEADER_STYLE_META: Record<HeaderStyle, { label: string; description: string }> = {
	mascot: { label: "mascot", description: "Mascota pixel-art oficial + wordmark Nunito 900 adaptados al tema" },
	block: { label: "block", description: "Wordmark oficial pi-gomemory en Nunito 900 (pi- + go + memory)" },
	signal: { label: "signal", description: "Emblema Operate PI ◆ GOMEMORY con barra ━┃─ de DESIGN.md" },
	minimal: { label: "minimal", description: "Solo tarjeta compacta sin arte superior" },
};

export function normalizeHeaderStyle(raw: unknown): HeaderStyle {
	const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
	return (HEADER_STYLES as readonly string[]).includes(value) ? (value as HeaderStyle) : "mascot";
}

function uiPrefsPath(homeDir: string = homedir()): string {
	return join(homeDir, ".pi-gomemory", "ui.json");
}

export function readHeaderStyle(
	homeDir: string = homedir(),
	env: NodeJS.ProcessEnv = process.env,
): HeaderStyle {
	const envOverride = (env.PI_GOMEMORY_HEADER || "").trim().toLowerCase();
	if ((HEADER_STYLES as readonly string[]).includes(envOverride)) {
		return envOverride as HeaderStyle;
	}
	try {
		const raw = readFileSync(uiPrefsPath(homeDir), "utf8");
		const parsed = JSON.parse(raw);
		return normalizeHeaderStyle(parsed?.header_style);
	} catch {
		return "mascot";
	}
}

export function writeHeaderStyle(style: HeaderStyle, homeDir: string = homedir()): HeaderStyle {
	const normalized = normalizeHeaderStyle(style);
	const target = uiPrefsPath(homeDir);
	let current: Record<string, unknown> = {};
	try {
		const parsed = JSON.parse(readFileSync(target, "utf8"));
		if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
			current = { ...parsed };
		}
	} catch {
		// Archivo ausente o vacío: se crea con header_style.
	}
	current.header_style = normalized;
	mkdirSync(dirname(target), { recursive: true });
	const tmp = `${target}.${process.pid}.${Date.now()}.tmp`;
	writeFileSync(tmp, `${JSON.stringify(current, null, 2)}\n`, "utf8");
	renameSync(tmp, target);
	return normalized;
}

type GlyphSet = { mode: "nerd" | "unicode"; branch: string; folder: string };
let activeBannerGlyphs: GlyphSet | undefined;
void import("./gomemory-glyphs.ts")
	.then((m) => {
		if (typeof m?.resolveGlyphs === "function") activeBannerGlyphs = m.resolveGlyphs();
	})
	.catch(() => {});

// Mascota oficial de terminal de gomemory (assets/terminal/mascota-dark.ans):
// pixel art 48×48 en medios bloques (▀ ▄ █), 15 filas × 28 cols, fondo transparente.
// Los 7 RGB originales se remapean dinámicamente a los tokens del tema activo de Pi.
const MASCOT_DARK_LINES: readonly string[] = [
	"             \x1b[38;2;5;111;224m▄▄▄\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;5;111;224m██\x1b[0m",
	"          \x1b[38;2;5;111;224m▄\x1b[48;2;109;207;252m▀\x1b[48;2;234;253;254m▀\x1b[38;2;234;253;254m\x1b[48;2;109;207;252m▀▀\x1b[0m\x1b[38;2;109;207;252m█\x1b[38;2;5;111;224m█▀\x1b[0m",
	"       \x1b[38;2;5;111;224m▄\x1b[38;2;109;207;252m▄\x1b[38;2;5;111;224m\x1b[48;2;234;253;254m▀\x1b[38;2;109;207;252m▀\x1b[38;2;234;253;254m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m████\x1b[38;2;5;111;224m\x1b[48;2;109;207;252m▀▀\x1b[0m\x1b[38;2;5;111;224m█\x1b[0m",
	"      \x1b[38;2;5;111;224m█\x1b[38;2;109;207;252m█\x1b[38;2;234;253;254m████\x1b[38;2;109;207;252m███████\x1b[38;2;5;111;224m██\x1b[0m",
	"   \x1b[38;2;5;111;224m▄▄\x1b[48;2;109;207;252m▀\x1b[38;2;109;207;252m\x1b[48;2;234;253;254m▀\x1b[0m\x1b[38;2;234;253;254m██\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m██████████\x1b[38;2;5;111;224m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;5;111;224m█▄\x1b[0m",
	"   \x1b[38;2;5;111;224m██\x1b[38;2;109;207;252m█\x1b[38;2;234;253;254m█\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m█████████████\x1b[38;2;5;111;224m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;5;111;224m█\x1b[0m",
	"  \x1b[38;2;5;111;224m█\x1b[38;2;109;207;252m\x1b[48;2;234;253;254m▀▀\x1b[0m\x1b[38;2;234;253;254m█\x1b[38;2;109;207;252m█\x1b[48;2;9;17;35m▀▀▀\x1b[0m\x1b[38;2;109;207;252m██████\x1b[48;2;9;17;35m▀▀▀\x1b[0m\x1b[38;2;109;207;252m███\x1b[38;2;5;111;224m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;5;111;224m█\x1b[0m",
	" \x1b[38;2;5;111;224m█\x1b[38;2;109;207;252m█\x1b[38;2;234;253;254m\x1b[48;2;109;207;252m▀▀\x1b[0m\x1b[38;2;109;207;252m██\x1b[38;2;9;17;35m███\x1b[38;2;109;207;252m██████\x1b[38;2;9;17;35m███\x1b[38;2;109;207;252m███\x1b[48;2;5;111;224m▀\x1b[0m\x1b[38;2;5;111;224m██\x1b[0m",
	" \x1b[38;2;5;111;224m█\x1b[38;2;109;207;252m███\x1b[38;2;237;157;184m███\x1b[38;2;9;17;35m\x1b[48;2;109;207;252m▀▀\x1b[0m\x1b[38;2;109;207;252m█\x1b[38;2;9;17;35m████\x1b[38;2;109;207;252m██\x1b[38;2;9;17;35m\x1b[48;2;109;207;252m▀\x1b[48;2;237;157;184m▀\x1b[0m\x1b[38;2;237;157;184m██\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m█\x1b[38;2;5;111;224m██\x1b[0m",
	" \x1b[38;2;5;111;224m▀█\x1b[38;2;109;207;252m\x1b[48;2;5;111;224m▀\x1b[0m\x1b[38;2;109;207;252m██\x1b[38;2;237;157;184m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m████\x1b[38;2;9;17;35m\x1b[48;2;109;207;252m▀\x1b[38;2;240;96;140m\x1b[48;2;9;17;35m▀▀\x1b[38;2;9;17;35m\x1b[48;2;109;207;252m▀\x1b[0m\x1b[38;2;109;207;252m███\x1b[38;2;237;157;184m\x1b[48;2;109;207;252m▀▀▀\x1b[38;2;109;207;252m\x1b[48;2;5;111;224m▀\x1b[0m\x1b[38;2;5;111;224m██▀\x1b[0m",
	"  \x1b[38;2;5;111;224m▀███\x1b[38;2;109;207;252m\x1b[48;2;5;111;224m▀▀▀\x1b[0m\x1b[38;2;109;207;252m████████\x1b[48;2;5;111;224m▀▀\x1b[0m\x1b[38;2;5;111;224m████\x1b[0m",
	"     \x1b[38;2;5;111;224m████████████████\x1b[0m",
	"",
	"     \x1b[38;2;16;28;52m▄▄▄▄███████████▄▄\x1b[0m",
	"     \x1b[38;2;16;28;52m▀▀▀███████████▀▀\x1b[0m",
];
const ANSI_SGR_RE = /\x1b\[[0-9;]*m/g;
const RGB_SGR_RE = /\x1b\[(38|48);2;(\d+);(\d+);(\d+)m/g;
const MASCOT_WIDTH = Math.max(...MASCOT_DARK_LINES.map(line => Array.from(line.replace(ANSI_SGR_RE, "")).length));

type RGBTuple = readonly [number, number, number];

function parseAnsiRgb(seq: string | undefined): RGBTuple | undefined {
	if (!seq) return undefined;
	const match = /\x1b\[(?:38|48);2;(\d+);(\d+);(\d+)m/.exec(seq);
	if (!match) return undefined;
	return [Number(match[1]), Number(match[2]), Number(match[3])];
}

function tryAnsi(fn: (() => string) | undefined): string | undefined {
	if (!fn) return undefined;
	try {
		return fn();
	} catch {
		return undefined;
	}
}

function resolveThemeRgb(theme: HeaderTheme | undefined, token: string, preferBg = false): RGBTuple | undefined {
	if (!theme) return undefined;
	const primary = preferBg
		? tryAnsi(() => theme.getBgAnsi?.(token) ?? "")
		: tryAnsi(() => theme.getFgAnsi?.(token) ?? "");
	const secondary = preferBg
		? tryAnsi(() => theme.getFgAnsi?.(token) ?? "")
		: tryAnsi(() => theme.getBgAnsi?.(token) ?? "");
	const viaFg = typeof theme.fg === "function" ? tryAnsi(() => theme.fg(token, "x")) : undefined;
	return parseAnsiRgb(primary) ?? parseAnsiRgb(secondary) ?? parseAnsiRgb(viaFg);
}

function mixRgb(a: RGBTuple, b: RGBTuple, weightA: number): RGBTuple {
	const wb = 1 - weightA;
	return [
		Math.round(a[0] * weightA + b[0] * wb),
		Math.round(a[1] * weightA + b[1] * wb),
		Math.round(a[2] * weightA + b[2] * wb),
	];
}

function buildMascotColorMap(theme?: HeaderTheme): Record<string, string> | undefined {
	if (!theme) return undefined;
	const body = resolveThemeRgb(theme, "accent");
	if (!body) return undefined;
	const outline = resolveThemeRgb(theme, "border") ?? body;
	const gleam = resolveThemeRgb(theme, "text") ?? [234, 253, 254];
	const eyes = resolveThemeRgb(theme, "scrollbarTrack") ?? [9, 17, 35];
	const shadow = resolveThemeRgb(theme, "selectedBg", true) ?? [16, 28, 52];
	const tongue = resolveThemeRgb(theme, "error") ?? [240, 96, 140];
	const cheeks = mixRgb(tongue, gleam, 0.55);
	const fmt = (rgb: RGBTuple) => `${rgb[0]};${rgb[1]};${rgb[2]}`;
	return {
		"109;207;252": fmt(body),
		"5;111;224": fmt(outline),
		"234;253;254": fmt(gleam),
		"9;17;35": fmt(eyes),
		"16;28;52": fmt(shadow),
		"237;157;184": fmt(cheeks),
		"240;96;140": fmt(tongue),
	};
}

// Wordmark oficial `pi-gomemory` rasterizado desde `Nunito` peso 900 (minúsculas,
// trazos geométricos redondeados y gruesos, gomemory-manual-de-marca.html) a matriz
// de 12×76 píxeles (6 filas de medios bloques `▀ ▄ █` con fondo transparente).
// Roles: `p` = pi- (muted), `g` = go (degradado vertical accent → border), `m` = memory (text).
const NUNITO_WORDMARK_GRID: readonly string[] = [
	".......pp...................................................................",
	".......pp...................................................................",
	"............................................................................",
	"ppppp..pp.......ggggg..gggg..mmmm..mmm...mmmm..mmmm..mmm...mmmm..mmmm.mm..mm",
	"pppppp.pp......gggggg.gggggg.mmmmmmmmmm.mmmmmm.mmmmmmmmmm.mmmmmm.mmmm.mm..mm",
	"pp..pp.pp.pppp.gg..gg.gg..gg.mm..mm..mm.mm..mm.mm..mm..mm.mm..mm.mm...mmmmmm",
	"pp..pp.pp.pppp.gg..gg.gg..gg.mm..mm..mm.mmmmmm.mm..mm..mm.mm..mm.mm....mmmm.",
	"pp..pp.pp......gggggg.gg..gg.mm..mm..mm.mm.....mm..mm..mm.mm..mm.mm....mmmm.",
	"pppppp.pp.......ggggg..gggg..mm..mm..mm..mmmmm.mm..mm..mm..mmmm..mm.....mm..",
	"pp.................gg...gg................mmm...............mm..........mm..",
	"pp.............gggggg..................................................mm...",
	"pp..............gggg..................................................mm....",
];
const NUNITO_WORDMARK_WIDTH = NUNITO_WORDMARK_GRID[0].length;

function renderNunitoWordmark(noColor: boolean, theme?: HeaderTheme): string[] {
	if (noColor) {
		const plainLines: string[] = [];
		for (let y = 0; y < NUNITO_WORDMARK_GRID.length; y += 2) {
			const top = NUNITO_WORDMARK_GRID[y];
			const bot = NUNITO_WORDMARK_GRID[y + 1] ?? ".".repeat(top.length);
			let row = "";
			for (let x = 0; x < top.length; x++) {
				const t = top[x] !== ".";
				const b = bot[x] !== ".";
				row += !t && !b ? " " : t && !b ? "▀" : !t && b ? "▄" : "█";
			}
			plainLines.push(row.trimEnd());
		}
		return plainLines;
	}

	const accentRgb = resolveThemeRgb(theme, "accent");
	if (theme?.fg && !accentRgb) {
		const tokenFor = (role: string) => (role === "p" ? "muted" : role === "g" ? "accent" : "text");
		const mockLines: string[] = [];
		for (let y = 0; y < NUNITO_WORDMARK_GRID.length; y += 2) {
			const top = NUNITO_WORDMARK_GRID[y];
			const bot = NUNITO_WORDMARK_GRID[y + 1] ?? ".".repeat(top.length);
			let end = top.length;
			while (end > 0 && top[end - 1] === "." && bot[end - 1] === ".") end--;
			let row = "";
			let runToken = "";
			let runText = "";
			const flush = () => {
				if (!runText) return;
				row += runToken ? theme.fg(runToken, runText) : runText;
				runText = "";
			};
			for (let x = 0; x < end; x++) {
				const tr = top[x];
				const br = bot[x];
				const t = tr !== ".";
				const b = br !== ".";
				const ch = !t && !b ? " " : t && !b ? "▀" : !t && b ? "▄" : "█";
				const tok = t ? tokenFor(tr) : b ? tokenFor(br) : "";
				if (tok !== runToken) {
					flush();
					runToken = tok;
				}
				runText += ch;
			}
			flush();
			mockLines.push(row);
		}
		return mockLines;
	}

	const muted = resolveThemeRgb(theme, "muted") ?? [145, 169, 197];
	const accent = accentRgb ?? [34, 227, 247];
	const border = resolveThemeRgb(theme, "border") ?? [44, 143, 240];
	const text = resolveThemeRgb(theme, "text") ?? [229, 244, 255];
	const goMid = mixRgb(accent, border, 0.58);
	const goBot = mixRgb(accent, border, 0.22);
	const rgbFor = (role: string, rowY: number): RGBTuple => {
		if (role === "p") return muted;
		if (role === "m") return text;
		if (rowY <= 4) return accent;
		if (rowY <= 7) return goMid;
		return goBot;
	};
	const fmt = (rgb: RGBTuple) => `${rgb[0]};${rgb[1]};${rgb[2]}`;

	const lines: string[] = [];
	for (let y = 0; y < NUNITO_WORDMARK_GRID.length; y += 2) {
		const top = NUNITO_WORDMARK_GRID[y];
		const bot = NUNITO_WORDMARK_GRID[y + 1] ?? ".".repeat(top.length);
		let end = top.length;
		while (end > 0 && top[end - 1] === "." && bot[end - 1] === ".") end--;
		let row = "";
		let activeSgr = "";
		for (let x = 0; x < end; x++) {
			const tr = top[x];
			const br = bot[x];
			let ch = " ";
			let sgr = "";
			if (tr !== "." && br === ".") {
				ch = "▀";
				sgr = `\x1b[38;2;${fmt(rgbFor(tr, y))}m`;
			} else if (tr === "." && br !== ".") {
				ch = "▄";
				sgr = `\x1b[38;2;${fmt(rgbFor(br, y + 1))}m`;
			} else if (tr !== "." && br !== ".") {
				const ct = fmt(rgbFor(tr, y));
				const cb = fmt(rgbFor(br, y + 1));
				if (ct === cb) {
					ch = "█";
					sgr = `\x1b[38;2;${ct}m`;
				} else {
					ch = "▀";
					sgr = `\x1b[38;2;${ct}m\x1b[48;2;${cb}m`;
				}
			}
			if (sgr !== activeSgr) {
				if (activeSgr) row += "\x1b[0m";
				row += sgr;
				activeSgr = sgr;
			}
			row += ch;
		}
		if (activeSgr) row += "\x1b[0m";
		lines.push(row);
	}
	return lines;
}

const MASCOT_LOCKUP_GAP = 3;
const MASCOT_LOCKUP_WIDTH = MASCOT_WIDTH + MASCOT_LOCKUP_GAP + NUNITO_WORDMARK_WIDTH;

export function renderBanner(width: number, noColor = false, theme?: HeaderTheme): string[] {
	if (width < 1) return [];
	if (width < MASCOT_WIDTH) return paintCompactWordmark(width, noColor, theme);
	const sideBySide = width >= MASCOT_LOCKUP_WIDTH;
	const totalWidth = sideBySide ? MASCOT_LOCKUP_WIDTH : MASCOT_WIDTH;
	const margin = " ".repeat(Math.floor((width - totalWidth) / 2));
	const colorMap = noColor ? undefined : buildMascotColorMap(theme);
	const fg = (token: string, text: string, fallback: string, bold = false) => {
		if (noColor) return text;
		if (theme?.fg) return bold ? theme.bold(theme.fg(token, text)) : theme.fg(token, text);
		return ink(text, bold ? `1;${fallback}` : fallback, false);
	};
	const rightRows = new Map<number, string>();
	if (sideBySide) {
		renderNunitoWordmark(noColor, theme).forEach((row, i) => {
			rightRows.set(3 + i, row);
		});
		rightRows.set(
			10,
			noColor
				? `━━━━━━━━━━━━━━   ${HCD_TAGLINE}`
				: fg("accent", "━━━━━━━━━━━━━━", CYAN) + "   " + fg("muted", HCD_TAGLINE, SLATE),
		);
	}
	return MASCOT_DARK_LINES.map((line, idx) => {
		const plainLen = Array.from(line.replace(ANSI_SGR_RE, "")).length;
		const right = rightRows.get(idx);
		if (!line && !right) return "";
		const mascotPart = !line
			? ""
			: noColor
				? line.replace(ANSI_SGR_RE, "")
				: colorMap
					? line.replace(RGB_SGR_RE, (full, plane, r, g, b) => {
						const mapped = colorMap[`${r};${g};${b}`];
						return mapped ? `\x1b[${plane};2;${mapped}m` : full;
					})
					: line;
		if (!right) return (margin + mascotPart).trimEnd();
		const pad = " ".repeat(Math.max(0, MASCOT_WIDTH - plainLen) + MASCOT_LOCKUP_GAP);
		return (margin + mascotPart + pad + right).trimEnd();
	});
}

// Wordmark mayúscula geométrico de 3 filas para `signal` (55 cols):
// `PI` en `muted`, `◆` y `GO` en `accent` bold, `MEMORY` en `text` bold.
const SIGNAL_WORDMARK: ReadonlyArray<readonly [string, string, string, string]> = [
	["█▀▀▄ ▀█▀ ", "   ", " ▄▀▀▀ ▄▀▀▄", " █▄ ▄█ █▀▀▀ █▄ ▄█ ▄▀▀▄ █▀▀▄ ▀▄ ▄▀"],
	["█▄▄▀  █  ", " ◆ ", " █ ▀█ █  █", " █ ▀ █ █▀▀  █ ▀ █ █  █ █▄▄▀   █  "],
	["█    ▄█▄ ", "   ", " ▀▄▄█ ▀▄▄▀", " █   █ █▄▄▄ █   █ ▀▄▄▀ █ ▀▄   █  "],
];
const SIGNAL_WIDTH = Math.max(...SIGNAL_WORDMARK.map(([p, d, g, m]) => Array.from(p + d + g + m).length));

function paintCompactWordmark(width: number, noColor: boolean, theme?: HeaderTheme): string[] {
	const plain = "◆ pi-gomemory";
	const raw = width < plain.length ? plain.slice(0, width) : plain;
	const pad = " ".repeat(Math.max(0, Math.floor((width - raw.length) / 2)));
	if (noColor) return [pad + raw];
	const styled = theme?.fg ? theme.bold(theme.fg("accent", raw)) : ink(raw, CYAN, false);
	return [pad + styled];
}

export function renderHeaderArt(
	style: HeaderStyle,
	width: number,
	noColor = false,
	theme?: HeaderTheme,
): string[] {
	if (width < 1) return [];
	const normalized = normalizeHeaderStyle(style);
	if (normalized === "minimal") return [];
	if (normalized === "mascot") return renderBanner(width, noColor, theme);
	const fg = (token: string, text: string, fallback: string, bold = false) => {
		if (noColor) return text;
		if (theme?.fg) return bold ? theme.bold(theme.fg(token, text)) : theme.fg(token, text);
		return ink(text, bold ? `1;${fallback}` : fallback, false);
	};

	if (normalized === "block") {
		if (width < NUNITO_WORDMARK_WIDTH) return paintCompactWordmark(width, noColor, theme);
		const margin = " ".repeat(Math.floor((width - NUNITO_WORDMARK_WIDTH) / 2));
		return renderNunitoWordmark(noColor, theme).map(row => (margin + row).trimEnd());
	}

	// signal
	if (width < SIGNAL_WIDTH) return paintCompactWordmark(width, noColor, theme);
	const margin = " ".repeat(Math.floor((width - SIGNAL_WIDTH) / 2));
	const center = (plainLen: number, painted: string) =>
		" ".repeat(Math.max(0, Math.floor((width - plainLen) / 2))) + painted;
	const titleRows = SIGNAL_WORDMARK.map(([piPart, dia, goPart, memPart]) => {
		if (noColor) return (margin + piPart + dia + goPart + memPart).trimEnd();
		return margin + fg("muted", piPart, SLATE) + fg("accent", dia, CYAN, true) + fg("accent", goPart, CYAN, true) + fg("text", memPart, TEXT, true);
	});
	const bar = noColor
		? "━━━━━━━━━━━━━━━━━━━━━━┃────────────────────────────────"
		: fg("accent", "━━━━━━━━━━━━━━━━━━━━━━", CYAN) + fg("text", "┃", TEXT, true) + fg("dim", "────────────────────────────────", EDGE);
	const subPlain = "◆   H A R N E S S   C O N T I N U A L   ◆";
	const sub = noColor
		? subPlain
		: fg("accent", "◆", CYAN, true) + "   " + fg("muted", "H A R N E S S   C O N T I N U A L", SLATE) + "   " + fg("accent", "◆", CYAN, true);
	return [...titleRows, center(SIGNAL_WIDTH, bar), center(subPlain.length, sub)];
}

type HeaderSubmenuCallbacks = {
	onSelectionChange: (value: HeaderStyle) => void;
	onSelect: (value: HeaderStyle) => void;
	onCancel: () => void;
};

type HeaderSettingPatchOptions = {
	getCurrent: () => HeaderStyle;
	onPreview: (style: HeaderStyle) => void;
	onSelect: (style: HeaderStyle) => void;
	onCancel: (previous: HeaderStyle) => void;
	createSubmenu?: (
		items: Array<{ value: HeaderStyle; label: string; description: string }>,
		current: HeaderStyle,
		callbacks: HeaderSubmenuCallbacks,
	) => unknown;
};

const SETTINGS_PATCH_SYM = Symbol.for("pi-gomemory.header-style.settings-patch");

export function injectHeaderStyleSetting(
	SettingsSelectorClass: any,
	options: HeaderSettingPatchOptions,
): () => void {
	const proto = SettingsSelectorClass?.prototype;
	if (!proto || typeof proto.getSettingsList !== "function") return () => {};
	if (proto[SETTINGS_PATCH_SYM]) {
		proto[SETTINGS_PATCH_SYM].options = options;
		return proto[SETTINGS_PATCH_SYM].restore;
	}
	const original = proto.getSettingsList;
	const state = { options, restore: () => {} };
	proto.getSettingsList = function patchedGetSettingsList(...args: unknown[]) {
		const list = original.apply(this, args);
		const items = list?.items;
		if (Array.isArray(items) && !items.some((item: any) => item?.id === "header-style")) {
			const opts = state.options;
			const current = opts.getCurrent();
			const entry: Record<string, unknown> = {
				id: "header-style",
				label: "Header style",
				description: "Estilo de cabecera de pi-gomemory (mascot, block, signal, minimal)",
				currentValue: current,
			};
			if (opts.createSubmenu) {
				entry.submenu = (currentValue: string, done: (selectedValue?: string) => void) => {
					const previous = normalizeHeaderStyle(currentValue || opts.getCurrent());
					const submenuItems = HEADER_STYLES.map((style) => ({
						value: style,
						label: `${style === previous ? "✓ " : "  "}${HEADER_STYLE_META[style].label}`,
						description: HEADER_STYLE_META[style].description,
					}));
					return opts.createSubmenu!(submenuItems, previous, {
						onSelectionChange: (value) => opts.onPreview(normalizeHeaderStyle(value)),
						onSelect: (value) => {
							const next = normalizeHeaderStyle(value);
							opts.onSelect(next);
							done(next);
						},
						onCancel: () => {
							opts.onCancel(previous);
							done();
						},
					});
				};
			} else {
				entry.values = [...HEADER_STYLES];
			}
			const themeIdx = items.findIndex((item: any) => item?.id === "theme");
			if (themeIdx >= 0) items.splice(themeIdx + 1, 0, entry);
			else items.push(entry);
		}
		return list;
	};
	state.restore = () => {
		if (proto.getSettingsList !== original) {
			proto.getSettingsList = original;
		}
		delete proto[SETTINGS_PATCH_SYM];
	};
	proto[SETTINGS_PATCH_SYM] = state;
	return state.restore;
}

// La versión la exporta el launcher pi-gomemory; "dev" o vacía no se muestran.
export function bannerVersion(raw: string | undefined): string {
  const v = (raw ?? "").trim();
  return v === "" || v === "dev" ? "" : v;
}

// `mem --version` imprime "gomemory 2.54.1"; se queda con el número.
export function gomemoryVersion(raw: string | undefined): string {
  const v = (raw ?? "").trim().replace(/^gomemory\s+/i, "");
  return v === "" || v === "dev" ? "" : v.startsWith("v") ? v : "v" + v;
}

const HCD_TAGLINE = "Harness Continual Development";
// Pi-gomemory palette: brillo/abismo, text, muted and dim.
const CYAN = "1;38;2;34;227;247";
const CYAN_BADGE = "1;38;2;6;19;40;48;2;34;227;247";
const TEXT = "38;2;229;244;255";
const SLATE = "38;2;145;169;197";
const EDGE = "38;2;99;120;151";
const VERSION_STATUS_KEY = "gomemory-version";

function ink(text: string, style: string, noColor: boolean): string {
  return noColor ? text : `\x1b[${style}m${text}\x1b[0m`;
}

type HeaderDetails = {
  version: string;
  branch: string;
  path: string;
  skills?: number;
  extensions?: number;
  mcp?: number;
  glyphs?: GlyphSet;
};
type HeaderLayout = {
  visibleWidth(text: string): number;
  truncateToWidth(text: string, width: number, ellipsis?: string): string;
};
/** Tema activo de Pi (HCD-101): si llega, la tarjeta usa sus tokens en vez de la paleta fija. */
type HeaderTheme = {
  fg(token: string, text: string): string;
  bold(text: string): string;
  inverse?(text: string): string;
  getFgAnsi?(token: string): string;
  getBgAnsi?(token: string): string;
};

export function renderHeaderDetails(width: number, noColor: boolean, details: HeaderDetails, layout?: HeaderLayout, theme?: HeaderTheme): string[] {
  if (width < 1) return [];
  // On very narrow terminals give the four border/padding cells back to the content.
  const panel = Math.min(width, 70);
  const framed = panel >= 28;
  const column = panel - (framed ? 4 : 0);
  const margin = " ".repeat(Math.floor((width - panel) / 2));
  const color = !noColor && Boolean(layout);
  const measure = layout?.visibleWidth ?? ((text: string) => Array.from(text).length);
  const clip = layout?.truncateToWidth ?? ((text: string, max: number) => {
    const cells = Array.from(text);
    return cells.length <= max ? text : cells.slice(0, max - 1).join("") + "…";
  });
  const themed = color && typeof theme?.fg === "function" ? theme : undefined;
  const paint = (text: string, token: string, fallback: string) => (themed ? themed.fg(token, text) : ink(text, fallback, !color));
  const muted = (text: string) => paint(text, "muted", SLATE);
  const plain = (text: string) => paint(text, "text", TEXT);
  const strong = (text: string) => (themed ? themed.bold(themed.fg("text", text)) : ink(text, `1;${TEXT}`, !color));
  const badge = themed
    ? (themed.inverse ? themed.inverse(themed.bold(themed.fg("accent", " HCD "))) : themed.bold(themed.fg("accent", " HCD ")))
    : ink(" HCD ", CYAN_BADGE, !color);
  const brand = themed ? themed.bold(themed.fg("accent", "pi-gomemory")) : ink("pi-gomemory", CYAN, !color);
  const padTo = (text: string, target: number) => text + " ".repeat(Math.max(0, target - measure(text)));
  const title = badge + " " + brand;
  const identity = title + (details.version ? ` ${muted(clean(details.version))}` : "");
  const heading = [identity, muted(HCD_TAGLINE)].map(text => {
    const fitted = clip(text, column, "…");
    const inset = Math.max(0, Math.floor((column - measure(fitted)) / 2));
    return " ".repeat(inset) + fitted;
  });

  const field = (name: string, value: string) => {
    const key = muted(`${name}:`);
    const aligned = column >= 22 ? padTo(key, 11) : key + " ";
    return aligned + plain(clean(value));
  };
  const branchPrefix = details.glyphs?.mode === "nerd" ? details.glyphs.branch : "";
  const folderPrefix = details.glyphs?.mode === "nerd" ? details.glyphs.folder : "";
  const workspace = [field("Rama Git", branchPrefix + details.branch), field("Ruta", folderPrefix + details.path)];
  const metric = (name: string, value?: number) => `${muted(`${name}:`)} ${strong(String(value ?? "—"))}`;
  const metrics = [metric("Skills", details.skills), metric("Extensiones", details.extensions), metric("MCP", details.mcp)];
  const cell = Math.floor(column / metrics.length);
  const resourceRow = metrics.every((text, i) => measure(text) <= (i === 2 ? column - cell * 2 : cell - 2))
    ? [padTo(metrics[0], cell) + padTo(metrics[1], cell) + metrics[2]]
    : measure(metrics.join("  ")) <= column ? [metrics.join("  ")] : metrics;

  if (!framed) return [...heading, ...workspace, ...resourceRow].map(row => margin + clip(row, column, "…"));
  const border = (text: string) => paint(text, "dim", EDGE);
  const edge = (left: string, right: string) => margin + border(left + "─".repeat(panel - 2) + right);
  const line = (row: string) => margin + border("│") + " " + padTo(clip(row, column, "…"), column) + " " + border("│");
  const divider = edge("├", "┤");
  return [edge("╭", "╮"), ...heading.map(line), divider, ...workspace.map(line), divider, ...resourceRow.map(line), edge("╰", "╯")];
}

type StartupResources = {
  getSkills(): { skills: readonly unknown[] };
  getExtensions(): { extensions: readonly { path: string; hidden?: boolean }[] };
};
type HeaderFactory = NonNullable<Parameters<ExtensionContext["ui"]["setHeader"]>[0]>;
type HeaderMount = { session?: { resourceLoader?: StartupResources }; setExtensionHeader?(factory: HeaderFactory): void };

// Pi 1.8 exposes neither inventory in ExtensionContext. Capture the live loader
// during the synchronous setHeader call, without rediscovery or a lasting patch.
export function mountWithInventory(
  prototype: object | undefined,
  mount: (factory: HeaderFactory) => void,
  create: (loader: StartupResources | undefined, ...args: Parameters<HeaderFactory>) => ReturnType<HeaderFactory>,
): void {
  const host = prototype as HeaderMount | undefined;
  const original = host?.setExtensionHeader;
  let loader: StartupResources | undefined;
  const factory: HeaderFactory = (...args) => create(loader, ...args);
  if (!host || typeof original !== "function" || !Object.getOwnPropertyDescriptor(host, "setExtensionHeader")?.writable) {
    mount(factory);
    return;
  }
  const intercept = function (this: HeaderMount, next: HeaderFactory) {
    if (next === factory) loader = this.session?.resourceLoader;
    return original.call(this, next);
  };
  host.setExtensionHeader = intercept;
  try {
    mount(factory);
  } finally {
    if (host.setExtensionHeader === intercept) host.setExtensionHeader = original;
  }
}

type Server = { name: string; config: { enabled?: boolean } };
export function countEnabledMcp(configured: readonly Server[], registered: readonly Server[]): number {
  // Pi gives mcp.json precedence over dynamic registrations for the same namespace.
  const namespace = (name: string) => name.replaceAll("-", "_");
  const configuredNames = new Set(configured.map(({ name }) => namespace(name)));
  return configured.filter(({ config }) => config.enabled !== false).length +
    registered.filter(({ name, config }) => !configuredNames.has(namespace(name)) && config.enabled !== false).length;
}

async function loadMcpEntries(packageDir: string, agentDir: string, ctx: ExtensionContext): Promise<readonly Server[] | undefined> {
  // PI_PACKAGE_DIR can point to an assets-only directory; never import code from it.
  if (process.env.PI_PACKAGE_DIR) return undefined;
  try {
    // Use Pi's own merge, validation, trust and disabled-server rules.
    const url = pathToFileURL(join(packageDir, "dist", "extensions", "mcp", "config.js")).href;
    const { loadMcpConfig } = await import(url);
    return loadMcpConfig({ agentDir, cwd: ctx.cwd, projectTrusted: ctx.isProjectTrusted() }).servers;
  } catch {
    return undefined;
  }
}

export async function loadGitBranch(ask: (cmd: string, args: string[], cwd?: string) => Promise<string>, cwd: string): Promise<string> {
  const branch = (await ask("git", ["symbolic-ref", "--quiet", "--short", "HEAD"], cwd)).trim();
  if (branch) return branch;
  const commit = (await ask("git", ["rev-parse", "--short", "HEAD"], cwd)).trim();
  return commit ? `HEAD separado (${commit})` : "—";
}

function displayPath(cwd: string): string {
  const fromHome = relative(homedir(), cwd);
  if (!fromHome) return "~";
  return fromHome === ".." || fromHome.startsWith(`..${sep}`) || isAbsolute(fromHome) ? cwd : `~${sep}${fromHome}`;
}

// Only host-derived Git/path text is sanitized before rendering, including C1 controls.
const clean = (value: string) => value.replace(/[\x00-\x1f\x7f-\x9f\u2028\u2029]/g, "?");

export default function (pi: ExtensionAPI) {
  let activeHeaderStyle: HeaderStyle = readHeaderStyle();
  let requestHeaderRender: (() => void) | undefined;
  let restoreSettingsPatch: (() => void) | undefined;

  const applyHeaderStyle = (style: HeaderStyle, persist: boolean) => {
    activeHeaderStyle = persist ? writeHeaderStyle(style) : normalizeHeaderStyle(style);
    requestHeaderRender?.();
  };

  pi.registerCommand?.("header", {
    description: "Cambiar el estilo de cabecera de pi-gomemory (mascot, block, signal, minimal)",
    handler: async (args: string, ctx: ExtensionContext) => {
      const arg = (args || "").trim().toLowerCase();
      if (arg) {
        if (!(HEADER_STYLES as readonly string[]).includes(arg)) {
          ctx.ui?.notify?.(`Estilo de cabecera no válido: "${arg}". Usa: ${HEADER_STYLES.join(", ")}.`, "warning");
          return;
        }
        applyHeaderStyle(arg as HeaderStyle, true);
        ctx.ui?.notify?.(`Cabecera cambiada a ${arg}.`, "info");
        return;
      }
      if (typeof ctx.ui?.select !== "function") {
        ctx.ui?.notify?.(`Cabecera activa: ${activeHeaderStyle}. Opciones: ${HEADER_STYLES.join(", ")}.`, "info");
        return;
      }
      const choices = HEADER_STYLES.map((s) => `${s} — ${HEADER_STYLE_META[s].description}`);
      const picked = await ctx.ui.select("Estilo de cabecera (pi-gomemory)", choices);
      if (!picked) return;
      const chosen = normalizeHeaderStyle(String(picked).split(" ")[0]);
      applyHeaderStyle(chosen, true);
      ctx.ui?.notify?.(`Cabecera cambiada a ${chosen}.`, "info");
    },
  });

  pi.on("session_shutdown", async (_event, ctx) => {
    restoreSettingsPatch?.();
    restoreSettingsPatch = undefined;
    requestHeaderRender = undefined;
    if (ctx.mode === "tui") ctx.ui.setStatus(VERSION_STATUS_KEY, undefined);
  });
  pi.on("session_start", async (_event, ctx) => {
    if (ctx.mode !== "tui") return;
    activeHeaderStyle = readHeaderStyle();
    // Si Pi se lanzó sin el launcher pi-gomemory, las variables no existen: se consultan.
    const ask = async (cmd: string, args: string[], cwd?: string) => {
      try {
        const r = await pi.exec(cmd, args, { cwd, timeout: 2000 });
        return r.code === 0 ? r.stdout : "";
      } catch {
        return "";
      }
    };
    const cwd = ctx.cwd ?? process.cwd();
    const [rawVersion, rawGomemory, branch, host, layout] = await Promise.all([
      process.env.PI_GOMEMORY_RUNNING_VERSION || ask("pi-gomemory-setup", ["version"]),
      process.env.GOMEMORY_INSTALLED_VERSION || ask("mem", ["--version"]),
      loadGitBranch(ask, cwd),
      import("@earendil-works/pi-coding-agent").catch(() => undefined),
      import("@earendil-works/pi-tui").catch(() => undefined),
    ]);
    const noColor = Boolean(process.env.NO_COLOR) || !layout;
    const version = bannerVersion(rawVersion);
    const gomemory = gomemoryVersion(rawGomemory);
    const configured = host?.getPackageDir && host.getAgentDir
      ? await loadMcpEntries(host.getPackageDir(), host.getAgentDir(), ctx)
      : undefined;
    ctx.ui.setStatus(VERSION_STATUS_KEY, gomemory ? `gomemory ${clean(gomemory)}` : undefined);
    const path = displayPath(cwd);
    if (host?.SettingsSelectorComponent) {
      restoreSettingsPatch?.();
      const SelectListCtor = (layout as any)?.SelectList;
      const getSelectListTheme = (host as any)?.getSelectListTheme;
      restoreSettingsPatch = injectHeaderStyleSetting(host.SettingsSelectorComponent, {
        getCurrent: () => activeHeaderStyle,
        onPreview: (style) => applyHeaderStyle(style, false),
        onSelect: (style) => applyHeaderStyle(style, true),
        onCancel: (previous) => applyHeaderStyle(previous, false),
        createSubmenu: SelectListCtor && getSelectListTheme
          ? (items, current, callbacks) => {
            const selectList = new SelectListCtor(items, Math.min(items.length, 4), getSelectListTheme());
            selectList.setSelectedIndex(Math.max(0, HEADER_STYLES.indexOf(current)));
            selectList.onSelectionChange = (item: any) => callbacks.onSelectionChange(normalizeHeaderStyle(item?.value));
            selectList.onSelect = (item: any) => callbacks.onSelect(normalizeHeaderStyle(item?.value));
            selectList.onCancel = () => callbacks.onCancel();
            return selectList;
          }
          : undefined,
      });
    }
    mountWithInventory(host?.InteractiveMode?.prototype, f => ctx.ui.setHeader(f), (loader, tui, theme) => {
      let mcp: number | undefined;
      requestHeaderRender = () => (tui as any)?.requestRender?.();
      return {
        render: (width: number) => {
          if (width < 1) return [];
          const extensions = loader?.getExtensions?.()?.extensions;
          const skills = loader?.getSkills?.()?.skills?.length;
          const visibleExtensions = extensions?.filter(ext => !ext.hidden).length;
          if (extensions) {
            if (!extensions.some(ext => ext.path === "builtin:mcp")) mcp = 0;
            else if (configured && pi.getMcpServers) {
              try {
                mcp = countEnabledMcp(configured, pi.getMcpServers());
              } catch {
                // During session replacement Pi can repaint after revoking this API.
              }
            }
          }
          return [
            ...renderHeaderArt(activeHeaderStyle, width, noColor, theme as HeaderTheme | undefined),
            ...renderHeaderDetails(width, noColor, {
              version, branch, path, skills, extensions: visibleExtensions, mcp,
              glyphs: noColor ? undefined : activeBannerGlyphs,
            }, layout, theme as HeaderTheme | undefined),
          ];
        },
        invalidate() {},
      };
    });
  });
}
