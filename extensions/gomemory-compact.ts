/**
 * gomemory-compact — autocompactación a 200k tokens (HCD-113).
 *
 * Pi solo autocompacta cuando `tokens > contextWindow − reserveTokens` (16 384
 * por defecto): con modelos de 1M eso ocurre cerca de 984k y las sesiones largas
 * reenvían cientos de miles de tokens en cada turno. Esta extensión llama a
 * `ctx.compact()` en `agent_settled` en cuanto el contexto supera 200k, para cualquier
 * modelo cuya ventana sea mayor, sin mantener una lista de modelos.
 *
 * Nunca en `turn_end` ni en `agent_end` (ahí Pi sigue ocupado): en Pi 1.9.1
 * `ctx.compact()` empieza con `abort()` y
 * cortaría la tarea en curso entre llamadas a herramientas (visto en Pi real).
 *
 * Se desactiva con PI_GOMEMORY_COMPACT_DEFAULT (regla de HCD-037: vacía, 0 o
 * false la dejan activa) y respeta `compaction.enabled: false` de Pi.
 */

import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const AUTO_COMPACT_THRESHOLD = 200_000;

export interface UsageLike {
	tokens: number | null;
	contextWindow: number;
}

/** El contexto supera el umbral en un modelo cuya ventana es mayor que el umbral. */
export function exceedsThreshold(usage: UsageLike | undefined | null, threshold = AUTO_COMPACT_THRESHOLD): boolean {
	if (!usage) return false;
	const tokens = usage.tokens;
	const window = Number(usage.contextWindow);
	if (typeof tokens !== "number" || !Number.isFinite(tokens)) return false;
	if (!Number.isFinite(window) || window <= threshold) return false;
	return tokens > threshold;
}

/** Regla de HCD-037: vacía, `0` o `false` dejan la función activa; cualquier otro valor la desactiva. */
export function compactDefaultDisabled(env: Record<string, string | undefined> = process.env): boolean {
	const v = String(env.PI_GOMEMORY_COMPACT_DEFAULT ?? "").trim().toLowerCase();
	return !(v === "" || v === "0" || v === "false");
}

function readEnabled(file: string): boolean | undefined {
	try {
		const data = JSON.parse(fs.readFileSync(file, "utf8"));
		const enabled = data?.compaction?.enabled;
		return typeof enabled === "boolean" ? enabled : undefined;
	} catch {
		return undefined; // ausente o JSON roto: no decide
	}
}

/** `compaction.enabled` de Pi: el del proyecto prevalece sobre el global; sin valor, activa. */
export function piCompactionEnabled(opts: { home?: string; cwd?: string } = {}): boolean {
	const home = opts.home ?? os.homedir();
	const cwd = opts.cwd ?? process.cwd();
	const project = readEnabled(path.join(cwd, ".pi", "settings.json"));
	if (project !== undefined) return project;
	const global = readEnabled(path.join(home, ".pi", "agent", "settings.json"));
	return global ?? true;
}

function formatK(tokens: number): string {
	return `${Math.round(tokens / 1000)}k`;
}

export interface AutoCompactorOptions {
	env?: Record<string, string | undefined>;
	home?: string;
	cwd?: string;
	threshold?: number;
}

/**
 * Estado por sesión: no repite mientras su compactación sigue en curso y, si
 * falla, no reintenta hasta que el contexto baje del umbral (evita el bucle).
 */
export function createAutoCompactor(opts: AutoCompactorOptions = {}) {
	const threshold = opts.threshold ?? AUTO_COMPACT_THRESHOLD;
	let inFlight = false;
	let failedAbove = false;

	function notify(ctx: any, msg: string, level: "info" | "error") {
		try {
			if (ctx?.hasUI) ctx.ui?.notify?.(msg, level);
		} catch {
			// UI obsoleta tras /reload: el aviso no es imprescindible
		}
	}

	function onSettled(ctx: any) {
		if (inFlight || typeof ctx?.compact !== "function") return;
		try {
			if (typeof ctx.isIdle === "function" && !ctx.isIdle()) return; // compactar abortaría la ejecución
		} catch {
			return;
		}
		let usage: UsageLike | undefined;
		try {
			usage = ctx.getContextUsage?.();
		} catch {
			return;
		}
		if (typeof usage?.tokens === "number" && usage.tokens <= threshold) failedAbove = false;
		if (failedAbove || !exceedsThreshold(usage, threshold)) return;
		if (compactDefaultDisabled(opts.env ?? process.env)) return;
		if (!piCompactionEnabled({ home: opts.home, cwd: opts.cwd ?? ctx?.cwd })) return;

		inFlight = true;
		notify(ctx, `Compactando el contexto: ${formatK(usage!.tokens as number)} tokens superan ${formatK(threshold)}`, "info");
		try {
			ctx.compact({
				onComplete: () => {
					inFlight = false;
				},
				onError: (error: Error) => {
					inFlight = false;
					failedAbove = true;
					notify(ctx, `No se pudo compactar el contexto: ${error?.message ?? error}`, "error");
				},
			});
		} catch (error: any) {
			inFlight = false;
			failedAbove = true;
			notify(ctx, `No se pudo compactar el contexto: ${error?.message ?? error}`, "error");
		}
	}

	return {
		onSettled,
		reset() {
			inFlight = false;
			failedAbove = false;
		},
	};
}

export default function (pi: any) {
	const compactor = createAutoCompactor();
	pi.on("agent_settled", (_event: any, ctx: any) => compactor.onSettled(ctx));
	pi.on?.("session_start", () => compactor.reset());
}
