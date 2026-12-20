// Clasificador de comandos de shell para el panel de publicación (HCD-137, extraído en HCD-140).
// Código puro: decide si un comando pertenece a la ceremonia commit → push → PR/MR → CI → release.

import type { RemoteProvider } from "./publish-remote.ts";

export type PublishStepId = "commit" | "push" | "pr_mr" | "ci" | "release";

export interface ClassifiedPublishCommand {
	step: PublishStepId;
	providerHint: Exclude<RemoteProvider, "unknown"> | null;
	label: string;
}

/** Orden de la ceremonia: decide el orden de las filas y, en comandos compuestos, el paso que gana. */
export const STEP_ORDER: PublishStepId[] = ["commit", "push", "pr_mr", "ci", "release"];

function splitShellSegments(command: string): string[] {
	const segments: string[] = [];
	let current = "";
	let quote: "'" | '"' | null = null;
	let escaped = false;
	for (let i = 0; i < command.length; i++) {
		const ch = command[i];
		if (escaped) {
			current += ch;
			escaped = false;
			continue;
		}
		if (ch === "\\" && quote !== "'") {
			current += ch;
			escaped = true;
			continue;
		}
		if (quote) {
			current += ch;
			if (ch === quote) quote = null;
			continue;
		}
		if (ch === "'" || ch === '"') {
			quote = ch;
			current += ch;
			continue;
		}
		if (ch === ";" || ch === "\n") {
			if (current.trim()) segments.push(current.trim());
			current = "";
			continue;
		}
		if ((ch === "&" && command[i + 1] === "&") || (ch === "|" && command[i + 1] === "|")) {
			if (current.trim()) segments.push(current.trim());
			current = "";
			i++;
			continue;
		}
		if (ch === "|") {
			if (current.trim()) segments.push(current.trim());
			current = "";
			continue;
		}
		current += ch;
	}
	if (current.trim()) segments.push(current.trim());
	return segments;
}

function stripLeadingEnvAndWrappers(segment: string): string {
	let s = segment.trim();
	// Quita asignaciones ENV=val y prefijos como command/env al inicio del segmento.
	while (s) {
		const envMatch = s.match(/^[A-Za-z_][A-Za-z0-9_]*=(?:"[^"]*"|'[^']*'|[^\s]+)\s+/);
		if (envMatch) {
			s = s.slice(envMatch[0].length).trimStart();
			continue;
		}
		const wrapMatch = s.match(/^(?:env|command)\s+/);
		if (wrapMatch) {
			s = s.slice(wrapMatch[0].length).trimStart();
			continue;
		}
		break;
	}
	return s;
}

function classifySingleSegment(rawSegment: string): ClassifiedPublishCommand | null {
	const seg = stripLeadingEnvAndWrappers(rawSegment);
	if (!seg) return null;

	// Git: permite flags globales como `git -C repo commit` antes del subcomando.
	const gitMatch = seg.match(/^git(?:\s+(?:-[Cc]\s+\S+|--git-dir(?:=\S+|\s+\S+)|--work-tree(?:=\S+|\s+\S+)|-c\s+\S+))*\s+([a-z-]+)(?:\s+(.*))?$/);
	if (gitMatch) {
		const sub = gitMatch[1];
		const rest = (gitMatch[2] ?? "").trim();
		if (sub === "commit") return { step: "commit", providerHint: null, label: "git commit" };
		if (sub === "push") return { step: "push", providerHint: null, label: "git push" };
		if (sub === "tag") {
			// Solo cuenta como paso de release si crea/borra un tag, no consultas de solo lectura.
			if (!rest) return null;
			const isExplicitMutation = /(?:^|\s)(?:-[asud]\b|--(?:annotate|sign|local-user|delete)\b)/.test(rest);
			const isReadOnlyTag = /(?:^|\s)(?:-[lv]\b|-n\d*\b|--(?:list|verify|sort|points-at|contains|no-contains|merged|no-merged|format|column)(?:=|\s|$))/.test(rest);
			if (!isExplicitMutation && isReadOnlyTag) return null;
			return { step: "release", providerHint: null, label: "git tag" };
		}
		return null;
	}

	// GitHub CLI (`gh`)
	const ghMatch = seg.match(/^gh\s+(pr|run|workflow|release)\s+([a-z-]+)(?:\s|$)/);
	if (ghMatch) {
		const [, group, action] = ghMatch;
		if (group === "pr") {
			if (action === "checks") return { step: "ci", providerHint: "github", label: "gh pr checks" };
			if (["create", "edit", "merge", "ready", "reopen", "view", "review"].includes(action)) {
				return { step: "pr_mr", providerHint: "github", label: `gh pr ${action}` };
			}
		}
		if (group === "run" || group === "workflow") {
			if (["watch", "view", "list", "rerun", "run"].includes(action)) {
				return { step: "ci", providerHint: "github", label: `gh ${group} ${action}` };
			}
		}
		if (group === "release") {
			if (["create", "upload", "edit", "delete"].includes(action)) {
				return { step: "release", providerHint: "github", label: `gh release ${action}` };
			}
		}
		return null;
	}

	// GitLab CLI (`glab`)
	const glabMatch = seg.match(/^glab\s+(mr|ci|pipeline|release)\s+([a-z-]+)(?:\s|$)/);
	if (glabMatch) {
		const [, group, action] = glabMatch;
		if (group === "mr") {
			if (["create", "update", "merge", "reopen", "view", "approve", "note"].includes(action)) {
				return { step: "pr_mr", providerHint: "gitlab", label: `glab mr ${action}` };
			}
		}
		if (group === "ci" || group === "pipeline") {
			if (["status", "view", "get", "trace", "run", "retry", "lint", "list"].includes(action)) {
				return { step: "ci", providerHint: "gitlab", label: `glab ${group} ${action}` };
			}
		}
		if (group === "release") {
			if (["create", "upload", "delete"].includes(action)) {
				return { step: "release", providerHint: "gitlab", label: `glab release ${action}` };
			}
		}
		return null;
	}

	return null;
}

/**
 * Clasifica un comando de shell para saber si pertenece a la ceremonia de guardado/publicación.
 * Ignora comandos de solo lectura (git status/diff/log/branch/show) y comandos ajenos.
 */
export function classifyPublishCommand(command: string): ClassifiedPublishCommand | null {
	const text = String(command ?? "").trim();
	if (!text) return null;
	let best: ClassifiedPublishCommand | null = null;
	for (const seg of splitShellSegments(text)) {
		const hit = classifySingleSegment(seg);
		if (!hit) continue;
		if (!best || STEP_ORDER.indexOf(hit.step) >= STEP_ORDER.indexOf(best.step)) {
			best = hit;
		}
	}
	return best;
}
