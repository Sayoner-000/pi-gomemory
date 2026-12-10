import { execFile } from "node:child_process";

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
