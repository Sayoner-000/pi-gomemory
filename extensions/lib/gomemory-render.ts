import { execFile } from "node:child_process";

// Primitivas compartidas por cabecera y pie, sin inicializar ninguna extensión.

export type HeaderTheme = {
  fg(token: string, text: string): string;
  bold(text: string): string;
  inverse?(text: string): string;
  getFgAnsi?(token: string): string;
  getBgAnsi?(token: string): string;
};

export type RGBTuple = readonly [number, number, number];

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

export function resolveThemeRgb(theme: HeaderTheme | undefined, token: string, preferBg = false): RGBTuple | undefined {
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

export function mixRgb(a: RGBTuple, b: RGBTuple, weightA: number): RGBTuple {
	const wb = 1 - weightA;
	return [
		Math.round(a[0] * weightA + b[0] * wb),
		Math.round(a[1] * weightA + b[1] * wb),
		Math.round(a[2] * weightA + b[2] * wb),
	];
}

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

const CONTEXT_OVERLAYS = Symbol.for("pi-gomemory.context-overlays");
export function contextOverlays(): WeakSet<object> {
	const shared = globalThis as typeof globalThis & { [CONTEXT_OVERLAYS]?: WeakSet<object> };
	return (shared[CONTEXT_OVERLAYS] ??= new WeakSet<object>());
}

/** Colores del tema activo para los motores Go (`palette`, HCD-101): secuencias SGR por rol. */
export interface RenderPalette {
	accent?: string;
	text?: string;
	muted?: string;
	dim?: string;
	border?: string;
	success?: string;
	warning?: string;
	error?: string;
	added?: string;
	removed?: string;
	context?: string;
}

const PALETTE_TOKENS: Record<keyof RenderPalette, string> = {
	accent: "accent",
	text: "text",
	muted: "muted",
	dim: "dim",
	border: "border",
	success: "success",
	warning: "warning",
	error: "error",
	added: "toolDiffAdded",
	removed: "toolDiffRemoved",
	context: "toolDiffContext",
};

/**
 * Traduce el tema de Pi a la `palette` de los motores Go con `getFgAnsi`. Sin
 * tema (o sin esa API) devuelve undefined y Go usa la paleta gomemory. Go
 * descarta cualquier secuencia que no sea SGR.
 */
export function themePalette(theme: any): RenderPalette | undefined {
	if (typeof theme?.getFgAnsi !== "function") return undefined;
	const out: RenderPalette = {};
	for (const [role, token] of Object.entries(PALETTE_TOKENS) as [keyof RenderPalette, string][]) {
		try {
			const seq = theme.getFgAnsi(token);
			if (typeof seq === "string" && seq) out[role] = seq;
		} catch {
			// token ausente en un tema de terceros: Go usa su color por defecto
		}
	}
	return Object.keys(out).length > 0 ? out : undefined;
}

/**
 * Huella ligera del tema activo de Pi para invalidar cachés ANSI o refrescar
 * indicadores cuando la persona cambia de paleta en caliente (HCD-106).
 */
export function themeFingerprint(theme: any): string {
	if (!theme) return "";
	const safe = (fn: string, token: string): string => {
		try {
			return typeof theme?.[fn] === "function" ? String(theme[fn](token) || "") : "";
		} catch {
			return "";
		}
	};
	const foreground = Object.values(PALETTE_TOKENS).map((token) => safe("getFgAnsi", token));
	return [...foreground, safe("getBgAnsi", "toolPendingBg")].join("|");
}

type Rgb = { r: number; g: number; b: number };

/** Contraste WCAG de la superficie del panel frente al fondo de la terminal (OpenCode: 1.12:1). */
export const SURFACE_CONTRAST = 1.12;
/** Contraste WCAG de pistas y bordes frente al fondo de la terminal (OpenCode: 1.40:1). */
export const TRACK_CONTRAST = 1.4;
/**
 * Superficie del panel de tareas: un escalón más oscura que el input (1.12:1) para
 * separar lo que se ejecuta de lo que escribe la persona. En tema oscuro queda más
 * cerca del negro (1.05:1); en tema claro, más lejos del blanco (1.20:1).
 */
export const TASKS_CONTRAST_DARK = 1.05;
export const TASKS_CONTRAST_LIGHT = 1.2;

function relLuminance({ r, g, b }: Rgb): number {
	const lin = (c: number) => {
		const s = c / 255;
		return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
	};
	return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
}

function contrast(a: Rgb, b: Rgb): number {
	const x = relLuminance(a);
	const y = relLuminance(b);
	return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

function sgrColor(sequence: string, channel: 38 | 48): { params: string; rgb: Rgb } | undefined {
	const match = /^\x1b\[(38|48);(2;\d+;\d+;\d+|5;\d+)m$/.exec(sequence);
	if (!match || Number(match[1]) !== channel) return;
	const params = match[2];
	const [mode, a, b, c] = params.split(";").map(Number);
	if (mode === 2 && [a, b, c].every((v) => v <= 255)) return { params, rgb: { r: a, g: b, b: c } };
	// Indexed colors below 16 are terminal preferences, not known RGB values.
	if (mode !== 5 || a < 16 || a > 255) return;
	if (a >= 232) {
		const v = 8 + (a - 232) * 10;
		return { params, rgb: { r: v, g: v, b: v } };
	}
	const levels = [0, 95, 135, 175, 215, 255];
	const i = a - 16;
	return { params, rgb: { r: levels[Math.floor(i / 36)], g: levels[Math.floor(i / 6) % 6], b: levels[i % 6] } };
}

/** Keep the theme foreground if legible over the chip, otherwise choose its better extreme. */
export function paintFooterCapsule(
	text: string,
	foreground: string,
	background: string,
	backgroundChannel: 38 | 48,
	caps?: { left: string; right: string },
): string | undefined {
	const bg = sgrColor(background, backgroundChannel);
	if (!bg) return;
	const fg = sgrColor(foreground, 38);
	const black = { r: 0, g: 0, b: 0 };
	const white = contrast(bg.rgb, black) < 4.5;
	const fallback = bg.params.startsWith("5;") ? (white ? "5;231" : "5;16") : (white ? "2;255;255;255" : "2;0;0;0");
	const ink = fg && contrast(fg.rgb, bg.rgb) >= 4.5 ? fg.params : fallback;
	const body = `\x1b[48;${bg.params}m\x1b[38;${ink}m\x1b[1m ${text} \x1b[0m`;
	if (!caps) return body;
	const edge = (s: string) => `\x1b[38;${bg.params}m${s}\x1b[39m`;
	return edge(caps.left) + body + edge(caps.right);
}

/** Peso de `text` sobre el accent en el fondo de la cápsula activa de la ruta HCD (HCD-134). */
export const ACTIVE_CAPSULE_LIFT = 0.15;

/**
 * Cápsula de la etapa activa (HCD-134, concepto «Riel · 1 fila»): fondo = accent con un
 * 15 % de `text` y texto = fondo de la terminal en negrita. Si ese texto no llega a 4,5:1
 * cae al extremo negro/blanco, como `paintFooterCapsule`. Sin RGB legible devuelve
 * `undefined` y el llamador usa su respaldo.
 */
export function paintActiveCapsule(
	text: string,
	accent: string,
	foreground: string,
	ink: string,
	caps?: { left: string; right: string },
): string | undefined {
	const a = sgrColor(accent, 38);
	const t = sgrColor(foreground, 38);
	if (!a || !t || !a.params.startsWith("2;") || !t.params.startsWith("2;")) return;
	const bg = mix(a.rgb, t.rgb, ACTIVE_CAPSULE_LIFT);
	const params = `2;${bg.r};${bg.g};${bg.b}`;
	return paintFooterCapsule(text, ink, `\x1b[48;${params}m`, 48, caps);
}

function mix(a: Rgb, b: Rgb, t: number): Rgb {
	return { r: Math.round(a.r + (b.r - a.r) * t), g: Math.round(a.g + (b.g - a.g) * t), b: Math.round(a.b + (b.b - a.b) * t) };
}

/** Paso desde `base` hacia `toward` hasta alcanzar el contraste `target` (bisección). */
function stepToContrast(base: Rgb, toward: Rgb, target: number): Rgb {
	let lo = 0;
	let hi = 1;
	for (let i = 0; i < 20; i++) {
		const mid = (lo + hi) / 2;
		if (contrast(mix(base, toward, mid), base) < target) lo = mid;
		else hi = mid;
	}
	return mix(base, toward, hi);
}

function asRgb(color: any): Rgb | undefined {
	if (color && color.kind === "rgb" && [color.r, color.g, color.b].every((v: unknown) => Number.isFinite(v))) {
		return { r: color.r, g: color.g, b: color.b };
	}
	return undefined;
}

export interface SidebarSurface {
	/** Fondo SGR de la superficie del panel. */
	bg: string;
	/** Primer plano SGR para pistas de medidores y divisores. */
	track: string;
	/** Fondo SGR del panel de tareas, más oscuro que `bg` (el del input). */
	taskBg: string;
}

/**
 * Caché por firma de color (modo, apariencia y `muted`), no por objeto: el `theme`
 * que Pi entrega a widgets es un Proxy de identidad fija; cachear por objeto
 * congelaba el primer resultado (null antes de cargar el tema) y no seguía los
 * cambios de tema en caliente.
 */
const surfaceCache = new Map<string, SidebarSurface | null>();

/**
 * Superficie del panel lateral al estilo OpenCode (HCD-106): un paso casi
 * imperceptible desde el fondo de la terminal (negro en tema oscuro, blanco en
 * claro) hacia el `muted` del tema, hasta 1.12:1, y una pista a 1.40:1. Evita
 * el bloque saturado de `toolPendingBg` sobre una terminal negra. Devuelve null
 * en 256 colores o sin `theme.colors` concretos: el llamador usa `toolPendingBg`.
 */
export function sidebarSurface(theme: any): SidebarSurface | null {
	if (!theme || typeof theme !== "object") return null;
	let mode: unknown;
	let tint: Rgb | undefined;
	let light = false;
	try {
		mode = typeof theme.getColorMode === "function" ? theme.getColorMode() : undefined;
		tint = asRgb(theme.colors?.muted);
		light = theme.appearance === "light";
	} catch {
		return null; // tema aún no inicializado: no se cachea, se reintenta en el siguiente frame
	}
	if (mode !== "truecolor" || !tint) return null;
	const key = `${light ? "l" : "d"}|${tint.r},${tint.g},${tint.b}`;
	const cached = surfaceCache.get(key);
	if (cached !== undefined) return cached;
	const base: Rgb = light ? { r: 255, g: 255, b: 255 } : { r: 0, g: 0, b: 0 };
	const bg = stepToContrast(base, tint, SURFACE_CONTRAST);
	const track = stepToContrast(base, tint, TRACK_CONTRAST);
	const task = stepToContrast(base, tint, light ? TASKS_CONTRAST_LIGHT : TASKS_CONTRAST_DARK);
	const result = {
		bg: `\x1b[48;2;${bg.r};${bg.g};${bg.b}m`,
		track: `\x1b[38;2;${track.r};${track.g};${track.b}m`,
		taskBg: `\x1b[48;2;${task.r};${task.g};${task.b}m`,
	};
	if (surfaceCache.size > 32) surfaceCache.clear();
	surfaceCache.set(key, result);
	return result;
}

/**
 * Pinta una línea de overlay con el fondo de superficie del tema (`toolPendingBg`
 * por defecto, o `bgOverride` si se da) de borde a borde y lo reaplica tras
 * cualquier reset ANSI interno (`\x1b[0m` / `\x1b[49m`) para no recortar
 * recuadros negros sobre el chat (HCD-106).
 */
export function paintSurface(line: string, theme: any, token = "toolPendingBg", bgOverride?: string): string {
	if (!theme) return line;
	if (bgOverride || typeof theme.getBgAnsi === "function") {
		try {
			const bgAnsi = bgOverride || String(theme.getBgAnsi(token) || "");
			if (bgAnsi) {
				const safe = line.replace(/\x1b\[(?:0|49)m/g, (m) => `${m}${bgAnsi}`);
				return `${bgAnsi}${safe}\x1b[49m`;
			}
		} catch {
			// degradar a theme.bg
		}
	}
	if (typeof theme.bg === "function") {
		try {
			return theme.bg(token, line);
		} catch {
			return line;
		}
	}
	return line;
}

export interface InputBoxOptions {
	theme: any;
	/** Ancho de la fila del editor. */
	width: number;
	/** Filas de texto visibles del editor (sin bordes ni autocompletado). */
	visibleRows: number;
	/** Color de la barra: `accent` del tema (o el `borderColor` de Pi en modo bash). */
	bar: (s: string) => string;
}

const INPUT_BAR = "┃";
const HALF_TOP = "▀";
const HALF_BOTTOM = "▄";

/**
 * Caja de entrada al estilo OpenCode (HCD-106): sustituye los bordes `─` del
 * editor de Pi por filas de aire, pone una barra `┃` a la izquierda y pinta la
 * superficie del sidebar (1.12:1) con el texto en `text` del tema. Conserva el
 * número de filas y las columnas del texto, así que los clics y el cursor del
 * editor siguen cuadrando. Requiere `paddingX >= 1`; si la fila de texto no
 * empieza en espacio (editor ajeno), devuelve las filas sin tocar.
 */
export function paintInputBox(lines: string[], opts: InputBoxOptions): string[] {
	const { theme, visibleRows, bar } = opts;
	const width = Math.max(1, opts.width);
	const bottom = visibleRows + 1;
	if (lines.length < bottom + 1 || visibleRows < 1) return lines;
	for (let i = 1; i <= visibleRows; i++) if (!lines[i].startsWith(" ")) return lines;
	const surface = sidebarSurface(theme)?.bg;
	const paint = (s: string) => paintSurface(s, theme, "toolPendingBg", surface);
	const fg = (token: string, s: string) => (typeof theme?.fg === "function" ? theme.fg(token, s) : s);
	let textFg = "";
	try {
		textFg = typeof theme?.getFgAnsi === "function" ? String(theme.getFgAnsi("text") || "") : "";
	} catch {
		textFg = "";
	}
	// Bordes a media altura y simétricos (▄ arriba, ▀ abajo): el texto queda
	// centrado y hay media línea de aire antes del pie (píldoras HCD).
	const surfaceBg = surface || (() => {
		try {
			return typeof theme?.getBgAnsi === "function" ? String(theme.getBgAnsi("toolPendingBg") || "") : "";
		} catch {
			return "";
		}
	})();
	const surfaceFg = /^\x1b\[48;/.test(surfaceBg) ? surfaceBg.replace("\x1b[48;", "\x1b[38;") : "";
	// Con autocompletado debajo la superficie continúa: ambos bordes completos.
	const halves = Boolean(surfaceFg) && lines.length === bottom + 1;
	const halfEdge = (line: string, glyph: string) => {
		const hint = line.replace(/\x1b\[[0-9;]*m/g, "").replace(/─/g, " ").trim();
		if (hint || !halves) return edge(line);
		return `\x1b[49m${surfaceFg}${glyph.repeat(width)}\x1b[39m`;
	};
	const edge = (line: string) => {
		// Conserva el indicador de desplazamiento del editor ("↑ 3 more") en muted.
		const hint = line.replace(/\x1b\[[0-9;]*m/g, "").replace(/─/g, " ").trim();
		const used = 2 + (hint ? Array.from(hint).length + 1 : 0);
		const rest = " ".repeat(Math.max(0, width - used));
		return paint(`${bar(INPUT_BAR)} ${hint ? `${fg("muted", hint)} ` : ""}${rest}`);
	};
	return lines.map((line, i) => {
		if (i === 0) return halfEdge(line, HALF_BOTTOM);
		if (i === bottom) return halfEdge(line, HALF_TOP);
		if (i < bottom) {
			const body = line.slice(1);
			const colored = textFg ? `${textFg}${body.replace(/\x1b\[(?:0|39)m/g, (m) => `${m}${textFg}`)}\x1b[39m` : body;
			return paint(`${bar(INPUT_BAR)}${colored}`);
		}
		return paint(line);
	});
}

// Pi's exec API ignores stdin. Keep the payload off the command line and bound
// the lifetime and output of the local renderer.
export function renderWithSetup(
	command: "render-context" | "render-diff",
	args: string[],
	payload: unknown,
	timeout: number,
): Promise<string> {
	return new Promise((resolve, reject) => {
		const input = JSON.stringify(payload);
		const child = execFile(
			"pi-gomemory-setup",
			[command, ...args],
			{ timeout, killSignal: "SIGKILL", maxBuffer: 256 * 1024, windowsHide: true },
			(error, stdout) => {
				if (error) reject(error);
				else resolve(stdout.trimEnd());
			},
		);
		child.stdin!.once("error", reject);
		child.stdin!.end(input);
	});
}
