/**
 * gomemory-context-view.ts — Comando /context respaldado por `pi-gomemory-setup render-context` (HCD-098, VS-01).
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { matchesKey } from "@earendil-works/pi-tui";
import { contextOverlays, paintSurface, type RenderPalette, renderWithSetup, themePalette } from "./lib/gomemory-render.ts";

const DEFAULT_COMPACTION_RESERVE = 16_384;
const RENDER_TIMEOUT_MS = 3_000;

export interface ContextCategoryPayload {
	name: string;
	tokens: number;
}

export interface ContextPayload {
	model: string;
	window: number;
	used: number;
	reserve: number;
	categories: ContextCategoryPayload[];
	/** Colores del tema activo para el panel (HCD-101). */
	palette?: RenderPalette;
}

function estimateTextTokens(content: unknown): number {
	if (!content) return 0;
	if (typeof content === "string") return Math.ceil(content.length / 4);
	if (Array.isArray(content)) {
		let sum = 0;
		for (const item of content) {
			if (typeof item === "string") sum += Math.ceil(item.length / 4);
			else if (item && typeof item === "object") {
				const obj = item as Record<string, unknown>;
				if (typeof obj.text === "string") sum += Math.ceil(obj.text.length / 4);
				else if (typeof obj.thinking === "string") sum += Math.ceil(obj.thinking.length / 4);
			}
		}
		return sum;
	}
	return 0;
}

export function buildContextPayload(ctx: any): ContextPayload {
	const usage = typeof ctx?.getContextUsage === "function" ? ctx.getContextUsage() : undefined;
	const window = Number(usage?.contextWindow || ctx?.model?.contextWindow || 200_000);
	let userTokens = 0;
	let assistantTokens = 0;
	let toolTokens = 0;
	let cacheRead = 0;
	let lastTurnTokens = 0;

	try {
		for (const entry of ctx?.sessionManager?.getBranch?.() ?? []) {
			if (entry?.type !== "message" || !entry.message) continue;
			const msg = entry.message;
			if (msg.role === "user") {
				userTokens += estimateTextTokens(msg.content);
			} else if (msg.role === "toolResult" || msg.role === "tool") {
				toolTokens += estimateTextTokens(msg.content);
			} else if (msg.role === "assistant") {
				assistantTokens += estimateTextTokens(msg.content);
				const u = msg.usage;
				if (u) {
					const cr = Number(u.cacheRead || u.cache_read_input_tokens || 0);
					const cw = Number(u.cacheWrite || u.cache_creation_input_tokens || 0);
					cacheRead += cr;
					const turn = Number(u.input || 0) + Number(u.output || 0) + cr + cw;
					if (turn > 0) lastTurnTokens = turn;
				}
			}
		}
	} catch {
		// sesión en transición
	}

	const used =
		typeof usage?.tokens === "number" && Number.isFinite(usage.tokens) && usage.tokens >= 0
			? Math.round(usage.tokens)
			: Math.max(lastTurnTokens, userTokens + assistantTokens + toolTokens);

	const msgTokens = userTokens + assistantTokens;
	const systemEstimate = Math.max(0, used - msgTokens - toolTokens);

	const categories: ContextCategoryPayload[] = [
		{ name: "Sistema y prompts", tokens: systemEstimate },
		{ name: "Mensajes", tokens: msgTokens },
		{ name: "Resultados de tools", tokens: toolTokens },
	];
	if (cacheRead > 0) {
		categories.push({ name: "Caché leída (acum.)", tokens: cacheRead });
	}

	const payload: ContextPayload = {
		model: String(ctx?.model?.id || "default"),
		window,
		used,
		reserve: DEFAULT_COMPACTION_RESERVE,
		categories,
	};
	const palette = themePalette(ctx?.ui?.theme);
	if (palette) payload.palette = palette;
	return payload;
}

function fallbackSummary(p: ContextPayload): string {
	const pct = p.window > 0 ? Math.round((p.used / p.window) * 100) : 0;
	const cats = p.categories.map((c) => `${c.name}: ${c.tokens}`).join(" · ");
	return `Contexto (${p.model}): ${pct}% (${p.used}/${p.window}) · ${cats}`;
}

export function paintContextLines(lines: string[], theme: any): string[] {
	return lines.map((line) => paintSurface(line, theme));
}

export default function (pi: ExtensionAPI) {
	pi.registerCommand("context", {
		description: "Desglose visual de uso de contexto (motor Go pi-gomemory)",
		handler: async (_args: string, ctx: any) => {
			const payload = buildContextPayload(ctx);
			const width = Math.max(44, Math.min(84, (ctx?.ui?.terminal?.columns ?? 84) - 8));
			let rendered = "";
			try {
				rendered = await renderWithSetup("render-context", [`--width=${width}`], payload, RENDER_TIMEOUT_MS);
			} catch {
				// fallback en notify
			}

			if (!rendered) {
				ctx?.ui?.notify?.(fallbackSummary(payload), "info");
				return;
			}

			const lines = rendered.split("\n");
			if (typeof ctx?.ui?.custom !== "function") {
				ctx?.ui?.notify?.(rendered, "info");
				return;
			}

			let mountedTui: { requestRender?: () => void } | undefined;
			const overlays = contextOverlays();
			try {
				await ctx.ui.custom(
					(tui: { requestRender?: () => void }, theme: any, _kb: any, done: () => void) => {
						mountedTui = tui;
						overlays.add(tui);
						return {
							render() {
								return paintContextLines(lines, theme);
							},
							handleInput(data: string) {
								if (matchesKey(data, "escape") || data === "q" || data === "Q" || matchesKey(data, "enter") || data === "\x03") {
									done();
								}
							},
							invalidate() {},
						};
					},
					{ overlay: true, overlayOptions: { anchor: "center", width } },
				);
			} finally {
				if (mountedTui) {
					overlays.delete(mountedTui);
					mountedTui.requestRender?.();
				}
			}
		},
	});
}
