import { readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, relative, isAbsolute, sep } from "node:path";
import { pathToFileURL } from "node:url";
import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";
import { uiPrefsPath, writeUiPref } from "./lib/gomemory-ui-prefs.ts";

export type HeaderStyle = "mascot" | "block" | "signal" | "minimal";
export const HEADER_STYLES: readonly HeaderStyle[] = ["mascot", "block", "signal", "minimal"];

const HEADER_STYLE_META: Record<HeaderStyle, { label: string; description: string }> = {
	mascot: { label: "mascot", description: "Mascota pixel-art oficial + wordmark del logotipo adaptados al tema" },
	block: { label: "block", description: "Wordmark pi-gomemory trazado del logotipo oficial (pi- + go + memory)" },
	signal: { label: "signal", description: "Emblema Operate PI ◆ GOMEMORY con láser pixelado del tema" },
	minimal: { label: "minimal", description: "Solo tarjeta compacta sin arte superior" },
};

export function normalizeHeaderStyle(raw: unknown): HeaderStyle {
	const value = typeof raw === "string" ? raw.trim().toLowerCase() : "";
	return (HEADER_STYLES as readonly string[]).includes(value) ? (value as HeaderStyle) : "mascot";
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
	writeUiPref(homeDir, "header_style", normalized);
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

function relLuminance(rgb: RGBTuple): number {
	const lin = (v: number) => {
		const c = v / 255;
		return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(rgb[0]) + 0.7152 * lin(rgb[1]) + 0.0722 * lin(rgb[2]);
}

function hueOf(rgb: RGBTuple): number {
	const [r, g, b] = rgb.map(v => v / 255);
	const max = Math.max(r, g, b);
	const min = Math.min(r, g, b);
	const d = max - min;
	if (d === 0) return 0;
	const h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
	return (h * 60 + 360) % 360;
}

function shadeRgb(rgb: RGBTuple, factor: number): RGBTuple {
	return [Math.round(rgb[0] * factor), Math.round(rgb[1] * factor), Math.round(rgb[2] * factor)];
}

// En `mascota-dark.ans` el contorno (`5;111;224`) es un tono del cuerpo con ~1/3 de su
// luminancia. `border` solo sirve de contorno si conserva esa relación (más oscuro y del
// mismo matiz); si no (claude, tokyo, catppuccin… tienen `border` tan claro como `accent`),
// el contorno desaparece y se deriva oscureciendo `accent`.
function mascotOutline(body: RGBTuple, border: RGBTuple | undefined): RGBTuple {
	if (border) {
		const hueGap = Math.abs(hueOf(border) - hueOf(body));
		const sameHue = Math.min(hueGap, 360 - hueGap) <= 45;
		if (sameHue && relLuminance(border) <= relLuminance(body) * 0.55) return border;
	}
	return shadeRgb(body, 0.6);
}

function buildMascotColorMap(theme?: HeaderTheme): Record<string, string> | undefined {
	if (!theme) return undefined;
	const body = resolveThemeRgb(theme, "accent");
	if (!body) return undefined;
	const outline = mascotOutline(body, resolveThemeRgb(theme, "border"));
	// Destello: tinte muy claro del cuerpo, como `234;253;254` sobre `109;207;252`.
	const gleam = mixRgb(resolveThemeRgb(theme, "text") ?? [234, 253, 254], body, 0.8);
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

// Wordmark `pi-gomemory` de `mascot` y `block`, trazado del logotipo real
// (`logo-gomemory_v2.png` del manual de marca, sección 02). El logotipo es una imagen, no
// Nunito: sans geométrica monolínea de peso medio, `o` circulares y `go` algo mayor que
// `memory`. `gomemory` se muestrea tal cual; `p`, `i` y `-` no existen en el logo y se
// construyen con sus piezas (cuenco de la `o`, trazo de la `r`, remates redondos). Matriz de
// 18×158 píxeles de sextante (2×3 por celda, U+1FB00–U+1FB3B): 79 columnas × 6 filas.
// Roles: `p` = pi- (muted), `g` = go (accent → tono profundo), `m` = memory (text).
const LOGO_WORDMARK_GRID: readonly string[] = [
	"...............ppp............................................................................................................................................",
	"...............ppp............................................................................................................................................",
	"..............................................................................................................................................................",
	"................................ggggggg.ggg......gggggggg.....................................................................................................",
	"pppppppppp.....ppp.............gggggggggggg.....ggggggggggg.....mmm.mmmmm..mmmmmm.......mmmmmmm.....mmmmmmmmm..mmmmmm.......mmmmmmm.....mmm.mmmm.mmm.......mm.",
	"pppppppppppp...ppp............gggg....ggggg....gggg....ggggg....mmmmmmmmmmmmmmmmmmm...mmmmmmmmmm....mmmmmmmmmmmmmmmmmm....mmmmmmmmmmm...mmmmmmmm.mmmm.....mmm.",
	"pppp.....pppp..ppp...........gggg.......ggg...gggg.......ggg....mmmm...mmmmm...mmmm...mmm.....mmm...mmm....mmmm....mmmm..mmmm.....mmm...mmmm......mmm....mmmm.",
	"ppp.......ppp..ppp...........ggg........ggg...ggg........ggg....mmm.....mmm.....mmm..mmmm.....mmm...mmm.....mmm.....mmm..mmm.......mmm..mmm........mmm...mmm..",
	"ppp.......ppp..ppp...pppppp..ggg........ggg...ggg........ggg....mmm.....mmm.....mmm..mmmmmmmmmmmm...mmm.....mmm.....mmm..mmm.......mmm..mmm........mmm..mmm...",
	"ppp.......ppp..ppp...pppppp..gggg.......ggg...gggg.......ggg....mmm.....mmm.....mmm..mmmm...........mmm.....mmm.....mmm..mmm.......mmm..mmm.........mmm.mmm...",
	"pppp.....pppp..ppp............gggg....ggggg....gggg....ggggg....mmm.....mmm.....mmm...mmm......m....mmm.....mmm.....mmm..mmmm.....mmm...mmm.........mmmmmm....",
	"pppppppppppp...ppp.............gggggggggggg.....ggggggggggg.....mmm.....mmm.....mmm...mmmmmmmmmmm...mmm.....mmm.....mmm...mmmmmmmmmmm...mmm..........mmmmm....",
	"pppppppppp......pp..............ggggggg.ggg......gggggggg.......mmm.....mmm.....mmm.....mmmmmmmm....mmm.....mmm.....mmm.....mmmmmmm.....mmm..........mmmm.....",
	"ppp.....................................ggg..........................................................................................................mmm......",
	"ppp...........................ggg......gggg..........................................................................................................mmm......",
	"ppp...........................gggggggggggg..........................................................................................................mmm.......",
	"ppp............................gggggggggg..........................................................................................................mmm........",
	"..............................................................................................................................................................",
];
const LOGO_WORDMARK_WIDTH = LOGO_WORDMARK_GRID[0].length / 2;

// Suavizado: cobertura media del logotipo (0–9) en los subpíxeles encendidos de cada celda,
// medida sobre la imagen original. Las celdas de borde, donde el trazo solo roza los
// subpíxeles, se pintan con el color mezclado hacia el fondo del tema, así los escalones de
// las curvas se funden en lugar de cortar. `.` = celda vacía.
const LOGO_WORDMARK_ALPHA: readonly string[] = [
	".......99......................................................................",
	"879887.99......9799789.9789784..8889878980.58687..968988898..788970.7887195..98",
	"99..79699.9999895...89.88...99..97.297.2995989989.97.596.695797..98.89...88.691",
	"999788499.999959899799.8879696..99..99..994876772.96..95..966887996.89....8986.",
	"98998...9......6699688..39995...87..87..87..7995..93..92..93..8995..68....589..",
	"99.............698896....................................................499...",
];
// Nivel desde el que una celda se considera trazo sólido (cobertura ≥ ~85%) y opacidad mínima
// de un borde: así los trazos rectos no se rayan y solo se funden los roces de las curvas.
const LOGO_ALPHA_SOLID = 6;
const LOGO_ALPHA_FLOOR = 0.5;

// Bits del sextante: 1 sup-izq, 2 sup-der, 4 med-izq, 8 med-der, 16 inf-izq, 32 inf-der.
// Unicode omite los patrones que ya existen como bloques clásicos (vacío, ▌, ▐, █).
export function sextantChar(bits: number): string {
	if (bits <= 0) return " ";
	if (bits >= 63) return "█";
	if (bits === 21) return "▌";
	if (bits === 42) return "▐";
	const offset = bits < 21 ? 1 : bits < 42 ? 2 : 3;
	return String.fromCodePoint(0x1fb00 + bits - offset);
}

function renderSextantWordmark(noColor: boolean, theme?: HeaderTheme): string[] {
	const grid = LOGO_WORDMARK_GRID;
	const accentRgb = noColor ? undefined : resolveThemeRgb(theme, "accent");
	const useTokens = !noColor && !!theme?.fg && !accentRgb;
	const muted = resolveThemeRgb(theme, "muted") ?? [145, 169, 197];
	const accent = accentRgb ?? [34, 227, 247];
	const text = resolveThemeRgb(theme, "text") ?? [229, 244, 255];
	// El degradado de `go` baja hacia un tono más profundo del mismo matiz: `border` si lo es
	// (gomemory), o `accent` oscurecido si `border` es de otro matiz (rosepine) o igual de claro.
	const rawBorder = resolveThemeRgb(theme, "border") ?? (accentRgb ? undefined : [44, 143, 240]);
	const deep = mascotOutline(accent, rawBorder);
	const border = deep === rawBorder ? deep : mixRgb(accent, deep, 0.35);
	const goMid = mixRgb(accent, border, 0.58);
	const goBot = mixRgb(accent, border, 0.22);
	// Fondo aproximado del tema (abismo), hacia el que se funden los bordes.
	const backdrop = resolveThemeRgb(theme, "scrollbarTrack") ?? [9, 17, 35];
	const lineCount = Math.ceil(grid.length / 3);
	// Degradado de `go` por línea, proporcional al del grid completo (accent → border).
	const rgbFor = (role: string, line: number): RGBTuple => {
		if (role === "p") return muted;
		if (role === "m") return text;
		if (line * 12 < lineCount * 5) return accent;
		if (line * 12 < lineCount * 8) return goMid;
		return goBot;
	};
	const tokenFor = (role: string) => (role === "p" ? "muted" : role === "g" ? "accent" : "text");

	const lines: string[] = [];
	for (let line = 0; line < lineCount; line++) {
		const cells: Array<{ ch: string; role: string; alpha: string }> = [];
		for (let cx = 0; cx < LOGO_WORDMARK_WIDTH; cx++) {
			let bits = 0;
			const votes: Record<string, number> = {};
			for (let sy = 0; sy < 3; sy++) {
				const row = grid[line * 3 + sy] ?? "";
				for (let sx = 0; sx < 2; sx++) {
					const role = row[cx * 2 + sx] ?? ".";
					if (role === ".") continue;
					bits |= 1 << (sy * 2 + sx);
					votes[role] = (votes[role] ?? 0) + 1;
				}
			}
			const role = Object.keys(votes).sort((a, b) => votes[b] - votes[a])[0] ?? "";
			const level = LOGO_WORDMARK_ALPHA[line]?.[cx] ?? "9";
			cells.push({ ch: sextantChar(bits), role, alpha: level === "." ? "9" : level });
		}
		while (cells.length && cells[cells.length - 1].ch === " ") cells.pop();
		let out = "";
		let runKey = "";
		let runText = "";
		const flush = () => {
			if (!runText) return;
			if (noColor || !runKey) out += runText;
			else if (useTokens) out += theme!.fg(tokenFor(runKey), runText);
			else {
				const [role, level] = runKey.split(":");
				const weight = LOGO_ALPHA_FLOOR + ((1 - LOGO_ALPHA_FLOOR) * Math.min(Number(level), LOGO_ALPHA_SOLID)) / LOGO_ALPHA_SOLID;
				const rgb = mixRgb(rgbFor(role, line), backdrop, weight);
				out += `\x1b[38;2;${rgb[0]};${rgb[1]};${rgb[2]}m${runText}\x1b[0m`;
			}
			runText = "";
		};
		for (const cell of cells) {
			const key = cell.ch === " " ? "" : useTokens || noColor ? cell.role : `${cell.role}:${cell.alpha}`;
			if (key !== runKey && cell.ch !== " ") {
				flush();
				runKey = key;
			}
			runText += cell.ch;
		}
		flush();
		lines.push(out);
	}
	return lines;
}

// Láser bajo el wordmark (propuesta «mascota pixelada y láser»): estela de píxeles que se
// enciende, trazo fino y cabeza brillante, en la fila media de sextantes para que tenga la
// misma retícula que el logotipo. El subtítulo termina justo bajo la `y` de `memory` y el
// láser ocupa el resto del ancho desde el inicio del wordmark.
const LASER_GAP = 3;
const LOGO_WORDMARK_INK_WIDTH = Math.max(...LOGO_WORDMARK_GRID.map(row => Math.ceil(row.replace(/\.+$/, "").length / 2)));
const LASER_WIDTH = LOGO_WORDMARK_INK_WIDTH - LASER_GAP - "Harness Continual Development".length;
const LASER_DOT = sextantChar(4); // un solo subpíxel medio: punto de la estela
const LASER_BEAM = sextantChar(12); // fila media completa: trazo del haz
const LASER_HEAD = "█";

function laserCells(length: number): Array<{ ch: string; t: number }> {
	const trail = Math.max(1, Math.round(length * 0.28));
	return Array.from({ length }, (_, i) => {
		if (i === length - 1) return { ch: LASER_HEAD, t: 1 };
		// Estela: puntos espaciados al principio y cada vez más densos hasta fundirse en el haz.
		if (i < trail) return { ch: i < trail / 2 && i % 2 === 1 ? " " : LASER_DOT, t: i / trail };
		return { ch: LASER_BEAM, t: 1 };
	});
}

// HCD-134: latido de la cabeza del riel (concepto «Riel · 1 fila»: opacidad 1 → mínimo → 1 en
// 1,4 s, ease-in-out). En terminal son 8 tonos con opacidad coseno; el mínimo 0,7 evita que la
// cabeza se funda con el haz en el punto más tenue.
export const LASER_PULSE_STEPS = 8;
export const LASER_PULSE_FLOOR = 0.7;

/** Opacidad de la cabeza en el paso `step` del latido (1 en el paso 0, el mínimo a mitad de ciclo). */
export function laserPulseLevel(step: number): number {
	const phase = (((step % LASER_PULSE_STEPS) + LASER_PULSE_STEPS) % LASER_PULSE_STEPS) / LASER_PULSE_STEPS;
	return 1 - (1 - LASER_PULSE_FLOOR) * (1 - Math.cos(2 * Math.PI * phase)) / 2;
}

/**
 * Color de la cabeza del láser: núcleo caliente (text con un 15 % de accent) mezclado con el
 * fondo de la terminal según `level` (1 = sin atenuar). Sin RGB legible del tema, `undefined`.
 */
export function laserHeadRgb(theme: HeaderTheme | undefined, level = 1): RGBTuple | undefined {
	const accent = resolveThemeRgb(theme, "accent");
	if (!accent) return undefined;
	const text = resolveThemeRgb(theme, "text") ?? [229, 244, 255];
	const hot = mixRgb(text, accent, 0.85);
	if (level >= 1) return hot;
	const backdrop = resolveThemeRgb(theme, "scrollbarTrack") ?? [9, 17, 35];
	return mixRgb(hot, backdrop, level);
}

// `tagline` vacío pinta solo el haz (signal, que lleva su propio subtítulo espaciado).
// `headLevel` (HCD-134) atenúa solo la cabeza para el latido del riel; la cabecera no lo pasa.
export function renderLaserRow(noColor: boolean, theme?: HeaderTheme, length = LASER_WIDTH, tagline: string = HCD_TAGLINE, headLevel = 1): string {
	const gap = tagline ? " ".repeat(LASER_GAP) : "";
	const cells = laserCells(length);
	if (noColor) return cells.map(c => c.ch).join("") + gap + tagline;
	const accentRgb = resolveThemeRgb(theme, "accent");
	if (!accentRgb && theme?.fg) {
		// Tema sin RGB legible: solo tokens (estela tenue, haz en accent, cabeza en text).
		const trail = cells.filter(c => c.ch !== LASER_BEAM && c.ch !== LASER_HEAD).map(c => c.ch).join("");
		const beam = cells.filter(c => c.ch === LASER_BEAM).map(c => c.ch).join("");
		return theme.fg("dim", trail) + theme.fg("accent", beam) + theme.bold(theme.fg("text", LASER_HEAD)) + (tagline ? gap + theme.fg("muted", tagline) : "");
	}
	const accent = accentRgb ?? [34, 227, 247];
	const backdrop = resolveThemeRgb(theme, "scrollbarTrack") ?? [9, 17, 35];
	const text = resolveThemeRgb(theme, "text") ?? [229, 244, 255];
	// Núcleo caliente: casi blanco teñido del acento, como la cabeza de la propuesta.
	const hot = mixRgb(text, accent, 0.85);
	const paint = (rgb: RGBTuple, s: string, bold = false) => `\x1b[${bold ? "1;" : ""}38;2;${rgb[0]};${rgb[1]};${rgb[2]}m${s}\x1b[0m`;
	const out = cells.map((c, i) => {
		if (c.ch === " ") return c.ch;
		if (c.ch === LASER_HEAD) return paint(headLevel >= 1 ? hot : mixRgb(hot, backdrop, headLevel), c.ch, true);
		if (c.ch === LASER_DOT) return paint(mixRgb(accent, backdrop, 0.2 + 0.6 * c.t), c.ch);
		// Haz: se aviva hacia la cabeza (resplandor) en las últimas celdas.
		const toHead = length - 1 - i;
		return paint(toHead <= 2 ? mixRgb(hot, accent, 0.6 - toHead * 0.2) : accent, c.ch, toHead <= 2);
	});
	const taglineRgb = mixRgb(text, accent, 0.6);
	return out.join("") + (tagline ? gap + paint(taglineRgb, tagline) : "");
}

const MASCOT_LOCKUP_GAP = 3;
const MASCOT_LOCKUP_WIDTH = MASCOT_WIDTH + MASCOT_LOCKUP_GAP + LOGO_WORDMARK_WIDTH;

export function renderBanner(width: number, noColor = false, theme?: HeaderTheme): string[] {
	if (width < 1) return [];
	if (width < MASCOT_WIDTH) return paintCompactWordmark(width, noColor, theme);
	const sideBySide = width >= MASCOT_LOCKUP_WIDTH;
	const totalWidth = sideBySide ? MASCOT_LOCKUP_WIDTH : MASCOT_WIDTH;
	const margin = " ".repeat(Math.floor((width - totalWidth) / 2));
	const colorMap = noColor ? undefined : buildMascotColorMap(theme);
	const rightRows = new Map<number, string>();
	if (sideBySide) {
		// Wordmark (filas 2–7) y subtítulo (fila 9) forman un bloque cuyo centro coincide con el
		// del cuerpo de la mascota (filas 0–11), sin contar la sombra. El láser recorre `pi-go`.
		renderSextantWordmark(noColor, theme).forEach((row, i) => {
			rightRows.set(2 + i, row);
		});
		rightRows.set(9, renderLaserRow(noColor, theme));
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
		if (width < LOGO_WORDMARK_WIDTH) return paintCompactWordmark(width, noColor, theme);
		const margin = " ".repeat(Math.floor((width - LOGO_WORDMARK_WIDTH) / 2));
		const rows = renderSextantWordmark(noColor, theme).map(row => (margin + row).trimEnd());
		return [...rows, "", margin + renderLaserRow(noColor, theme)];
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
	// Láser de `P` a `Y`, como en mascot y block, en lugar de la antigua barra ━┃─.
	const bar = margin + renderLaserRow(noColor, theme, SIGNAL_WIDTH, "");
	const subPlain = "◆   H A R N E S S   C O N T I N U A L   ◆";
	const sub = noColor
		? subPlain
		: fg("accent", "◆", CYAN, true) + "   " + fg("muted", "H A R N E S S   C O N T I N U A L", SLATE) + "   " + fg("accent", "◆", CYAN, true);
	return [...titleRows, bar, center(subPlain.length, sub)];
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

const HEADER_PANEL_MIN = 70;

// Primera columna con tinta de la mascota: sus filas empiezan con un hueco común.
const MASCOT_INSET = Math.min(...MASCOT_DARK_LINES.filter(Boolean).map(line => line.replace(ANSI_SGR_RE, "").search(/\S/)));

type ArtBox = { start: number; width: number };

// Caja con tinta del arte de `renderHeaderArt` a este ancho de terminal (columna inicial y
// ancho), con las mismas fórmulas de margen que el arte. `undefined` si cae al wordmark
// compacto, la mascota va sola o no hay arte: la tarjeta vuelve a su ancho mínimo centrado.
export function headerArtBox(style: HeaderStyle, width: number): ArtBox | undefined {
  const normalized = normalizeHeaderStyle(style);
  const centered = (w: number) => ({ start: Math.floor((width - w) / 2), width: w });
  if (normalized === "mascot" && width >= MASCOT_LOCKUP_WIDTH) {
    const box = centered(MASCOT_LOCKUP_WIDTH);
    return { start: box.start + MASCOT_INSET, width: box.width - MASCOT_INSET };
  }
  if (normalized === "block" && width >= LOGO_WORDMARK_WIDTH) return centered(LOGO_WORDMARK_WIDTH);
  if (normalized === "signal" && width >= SIGNAL_WIDTH) return centered(SIGNAL_WIDTH);
  return undefined;
}

export function renderHeaderDetails(width: number, noColor: boolean, details: HeaderDetails, layout?: HeaderLayout, theme?: HeaderTheme, art?: ArtBox): string[] {
  if (width < 1) return [];
  // La tarjeta mide lo mismo que el arte de arriba y comparte sus bordes; si el arte es más
  // estrecho que el mínimo (signal), la tarjeta se centra sobre el eje del arte.
  // On very narrow terminals give the four border/padding cells back to the content.
  const fits = art && art.start >= 0 && art.start + art.width <= width;
  const panel = Math.min(width, Math.max(HEADER_PANEL_MIN, fits ? art.width : 0));
  const framed = panel >= 28;
  const column = panel - (framed ? 4 : 0);
  const left = fits
    ? Math.max(0, Math.min(width - panel, art.start - Math.floor((panel - art.width) / 2)))
    : Math.floor((width - panel) / 2);
  const margin = " ".repeat(left);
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

  const applyHeaderStyle = (style: HeaderStyle, persist: boolean, ui?: ExtensionContext["ui"]) => {
    const normalized = normalizeHeaderStyle(style);
    if (persist) {
      try {
        activeHeaderStyle = writeHeaderStyle(normalized);
      } catch {
        ui?.notify?.("No se pudo guardar la cabecera en ~/.pi-gomemory/ui.json.", "warning");
        return;
      }
    } else {
      activeHeaderStyle = normalized;
    }
    requestHeaderRender?.();
    if (persist) ui?.notify?.(`Cabecera cambiada a ${normalized}.`, "info");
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
        applyHeaderStyle(arg as HeaderStyle, true, ctx.ui);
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
      applyHeaderStyle(chosen, true, ctx.ui);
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
        onPreview: (style) => applyHeaderStyle(style, false, ctx.ui),
        onSelect: (style) => applyHeaderStyle(style, true, ctx.ui),
        onCancel: (previous) => applyHeaderStyle(previous, false, ctx.ui),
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
            }, layout, theme as HeaderTheme | undefined, headerArtBox(activeHeaderStyle, width)),
          ];
        },
        invalidate() {},
      };
    });
  });
}
