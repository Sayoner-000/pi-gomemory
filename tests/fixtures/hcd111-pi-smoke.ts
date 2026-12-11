// Test-only local provider. No network or credentials are used for the turn.
import { createAssistantMessageEventStream, type AssistantMessage, type Model } from "@earendil-works/pi-ai";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { setTimeout as delay } from "node:timers/promises";
import { hcdState } from "../../extensions/gomemory-status.ts";

const cost = { input: 0, output: 0, cacheRead: 0, cacheWrite: 0 };

export default function smoke(pi: ExtensionAPI) {
	pi.on("session_start", (_event, ctx) => {
		hcdState().set({ unitId: "HCD-111", stage: "implement" });
		ctx.ui.setStatus("gomemory-plan", "◆ PLAN ON · Alt+Ctrl+P");
	});
	pi.registerCommand("smoketheme", { description: "Switch the isolated smoke theme", handler: async (_args, ctx) => { ctx.ui.setTheme("rosepine"); } });
	pi.registerProvider("footer-smoke", {
		baseUrl: "http://127.0.0.1:1",
		api: "footer-smoke",
		apiKey: "local-fixture",
		models: [{ id: "fixture", name: "Fixture", reasoning: true, input: ["text"], cost, contextWindow: 64_000, maxTokens: 4000 }],
		streamSimple(model: Model<string>, context: { messages: Array<{ role: string }> }) {
			const stream = createAssistantMessageEventStream();
			const message: AssistantMessage = {
				role: "assistant", content: [], api: model.api, provider: model.provider, model: model.id,
				usage: { ...cost, totalTokens: 0, cost: { ...cost, total: 0 } }, stopReason: "stop", timestamp: Date.now(),
			};
			void (async () => {
				stream.push({ type: "start", partial: message });
				if (context.messages.at(-1)?.role !== "toolResult") {
					const thinking = { type: "thinking" as const, thinking: "**Verificando la TUI**\nRazonamiento despliegue fixture" };
					message.content.push(thinking);
					stream.push({ type: "thinking_start", contentIndex: 0, partial: message });
					stream.push({ type: "thinking_delta", contentIndex: 0, delta: thinking.thinking, partial: message });
					await delay(1400);
					stream.push({ type: "thinking_end", contentIndex: 0, content: thinking.thinking, partial: message });
					const tools = [
						"printf 'avance fixture\\n'; sleep 2; printf 'linea final fixture\\n'",
						"printf 'fallo fixture\\n' >&2; exit 1",
					];
					for (const [i, command] of tools.entries()) {
						const toolCall = { type: "toolCall" as const, name: "bash", id: `fixture_${i}`, arguments: { command } };
						message.content.push(toolCall);
						stream.push({ type: "toolcall_start", contentIndex: i + 1, partial: message });
						stream.push({ type: "toolcall_end", contentIndex: i + 1, toolCall, partial: message });
					}
					message.stopReason = "toolUse";
				} else {
					const text = "FIN TUI FIXTURE";
					message.content.push({ type: "text", text });
					stream.push({ type: "text_start", contentIndex: 0, partial: message });
					stream.push({ type: "text_end", contentIndex: 0, content: text, partial: message });
				}
				stream.push({ type: "done", reason: message.stopReason === "toolUse" ? "toolUse" : "stop", message });
			})();
			return stream;
		},
	});
}
