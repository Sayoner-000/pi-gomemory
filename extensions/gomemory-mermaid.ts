/**
 * gomemory-mermaid.ts — Normalizador de dialectos Mermaid sueltos para el
 * renderer nativo de Pi >= 1.5.1 (HCD-098, VS-03).
 */

import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";

const DIALECT_OPEN_RE = /^(`{3,})\s*(sequenceDiagram|stateDiagram|stateDiagram-v2|classDiagram|classDiagram-v2|erDiagram)\s*$/i;
const ANY_FENCE_OPEN_RE = /^(`{3,}|~{3,})/;

/**
 * Convierte bloques cerrados de dialectos Mermaid sueltos (```sequenceDiagram,
 * ```stateDiagram-v2, ```classDiagram, ```erDiagram) a bloques estándar
 * ```mermaid anteponiendo la cabecera del dialecto si no estaba ya presente.
 * Respeta bloques de otros lenguajes y bloques sin cerrar.
 */
export function normalizeMermaidFences(markdown: string): string {
	const lines = String(markdown ?? "").split("\n");
	const out: string[] = [];
	let i = 0;

	while (i < lines.length) {
		const line = lines[i];
		const dm = DIALECT_OPEN_RE.exec(line);
		if (dm) {
			const fence = dm[1];
			const dialect = dm[2];
			const body: string[] = [];
			let j = i + 1;
			let closed = false;
			while (j < lines.length) {
				if (lines[j].trimEnd().startsWith(fence) && /^`+\s*$/.test(lines[j])) {
					closed = true;
					break;
				}
				body.push(lines[j]);
				j++;
			}
			if (!closed) {
				// Bloque sin cerrar (p. ej. en streaming): conservar intacto
				out.push(...lines.slice(i));
				break;
			}
			const firstNonEmpty = body.find((l) => l.trim() !== "")?.trim().toLowerCase() ?? "";
			const hasHeader = firstNonEmpty.startsWith(dialect.toLowerCase());
			out.push(`${fence}mermaid`);
			if (!hasHeader) out.push(dialect);
			out.push(...body);
			out.push(lines[j]);
			i = j + 1;
			continue;
		}

		// Saltar bloques de código ajenos intactos
		const fm = ANY_FENCE_OPEN_RE.exec(line);
		if (fm) {
			const marker = fm[1];
			const ch = marker[0];
			const closeRe = new RegExp(`^\\${ch}{${marker.length},}\\s*$`);
			out.push(line);
			i++;
			while (i < lines.length) {
				out.push(lines[i]);
				if (closeRe.test(lines[i])) {
					i++;
					break;
				}
				i++;
			}
			continue;
		}

		out.push(line);
		i++;
	}

	return out.join("\n");
}

export default function (pi: ExtensionAPI) {
	if (typeof (pi as any).registerMarkdownTransformer !== "function") return;
	(pi as any).registerMarkdownTransformer(
		(markdown: string) => normalizeMermaidFences(markdown),
		{ messageTypes: ["assistant"] },
	);
}
