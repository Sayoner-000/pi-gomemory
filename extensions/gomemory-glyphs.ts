import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

export type GlyphMode = "auto" | "nerd" | "unicode";

export interface GlyphSet {
	mode: "nerd" | "unicode";
	brand: string;
	branch: string;
	folder: string;
	hcd: string;
	mcpActive: string;
	mcpInactive: string;
	ok: string;
	fail: string;
	warn: string;
	running: string;
	pending: string;
	update: string;
	powerlineLeft: string;
	powerlineRight: string;
}

export const GLYPHS_UNICODE: GlyphSet = {
	mode: "unicode",
	brand: "◆",
	branch: "",
	folder: "",
	hcd: "◆",
	mcpActive: "●",
	mcpInactive: "○",
	ok: "✓",
	fail: "×",
	warn: "⚠",
	running: "●",
	pending: "○",
	update: "↑",
	powerlineLeft: "",
	powerlineRight: "",
};

export const GLYPHS_NERD: GlyphSet = {
	mode: "nerd",
	brand: "\uF0E7",
	branch: "\uE0A0 ",
	folder: "\uF07B ",
	hcd: "\uF02C",
	mcpActive: "\uF1E6",
	mcpInactive: "\uF127",
	ok: "\uF00C",
	fail: "\uF00D",
	warn: "\uF071",
	running: "\uF111",
	pending: "\uF10C",
	update: "\uF062",
	powerlineLeft: "\uE0B6",
	powerlineRight: "\uE0B4",
};

function candidateFontDirs(homeDir: string, platform: NodeJS.Platform, env: NodeJS.ProcessEnv): string[] {
	const override = (env.PI_GOMEMORY_FONT_DIR || "").trim();
	if (override) return [override];
	const dirs: string[] = [];
	if (platform === "darwin") {
		if (homeDir) dirs.push(path.join(homeDir, "Library", "Fonts"));
		dirs.push("/Library/Fonts");
	} else if (platform === "win32") {
		const local = (env.LOCALAPPDATA || "").trim();
		if (local) dirs.push(path.join(local, "Microsoft", "Windows", "Fonts"));
		else if (homeDir) dirs.push(path.join(homeDir, "AppData", "Local", "Microsoft", "Windows", "Fonts"));
	} else {
		const xdg = (env.XDG_DATA_HOME || "").trim();
		if (xdg) dirs.push(path.join(xdg, "fonts"));
		else if (homeDir) dirs.push(path.join(homeDir, ".local", "share", "fonts"));
		if (homeDir) dirs.push(path.join(homeDir, ".fonts"));
		dirs.push("/usr/local/share/fonts", "/usr/share/fonts");
	}
	return dirs;
}

export function hasInstalledNerdFonts(
	homeDir: string = os.homedir(),
	platform: NodeJS.Platform = process.platform,
	env: NodeJS.ProcessEnv = process.env,
): boolean {
	for (const dir of candidateFontDirs(homeDir, platform, env)) {
		try {
			const entries = fs.readdirSync(dir);
			for (const name of entries) {
				const lower = name.toLowerCase();
				if (!lower.includes("nerd") || !/\.(ttf|otf|ttc|otc)$/.test(lower)) continue;
				try {
					if (fs.statSync(path.join(dir, name)).isFile()) return true;
				} catch {
					// A broken link or inaccessible entry is not an installed font.
				}
			}
		} catch {
			// Directorio ausente o sin permisos: continuar fail-open.
		}
	}
	return false;
}

export function readConfiguredGlyphMode(
	homeDir: string = os.homedir(),
	env: NodeJS.ProcessEnv = process.env,
): GlyphMode {
	const envOverride = (env.PI_GOMEMORY_GLYPHS || "").trim().toLowerCase();
	if (envOverride === "nerd" || envOverride === "unicode" || envOverride === "auto") {
		return envOverride;
	}
	try {
		const raw = fs.readFileSync(path.join(homeDir, ".pi-gomemory", "ui.json"), "utf8");
		const parsed = JSON.parse(raw);
		const style = typeof parsed?.glyph_style === "string" ? parsed.glyph_style.trim().toLowerCase() : "";
		if (style === "nerd" || style === "unicode" || style === "auto") {
			return style;
		}
	} catch {
		// Sin ui.json o ilegible: fallback seguro a unicode si no se detectan Nerd Fonts.
	}
	return "auto";
}

export function resolveGlyphs(opts?: {
	homeDir?: string;
	platform?: NodeJS.Platform;
	env?: NodeJS.ProcessEnv;
}): GlyphSet {
	const homeDir = opts?.homeDir ?? os.homedir();
	const platform = opts?.platform ?? process.platform;
	const env = opts?.env ?? process.env;
	const configured = readConfiguredGlyphMode(homeDir, env);
	if (configured === "nerd") return GLYPHS_NERD;
	if (configured === "unicode") return GLYPHS_UNICODE;
	return hasInstalledNerdFonts(homeDir, platform, env) ? GLYPHS_NERD : GLYPHS_UNICODE;
}

// Pi carga cada archivo en ~/.pi/agent/extensions/ como módulo de extensión;
// exportar una función no-op evita avisos al cargarlo junto a las extensiones.
export default function () {}
