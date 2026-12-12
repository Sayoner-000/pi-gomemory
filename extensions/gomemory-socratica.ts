import { spawnSync } from "node:child_process";
import { Type } from "@earendil-works/pi-ai";
import { defineTool, type ExtensionAPI, type Theme } from "@earendil-works/pi-coding-agent";
import { paintSurface } from "./lib/gomemory-render.ts";
import {
	Editor,
	type EditorTheme,
	Key,
	matchesKey,
	Text,
	truncateToWidth,
	visibleWidth,
	wrapTextWithAnsi,
} from "@earendil-works/pi-tui";

export type SocraticaMode = "refine" | "scrutiny" | "specify" | "plan" | "hcd" | "decision";

export interface QuestionOptionInput {
	label: string;
	description?: string;
}

export interface QuestionInput {
	id?: string;
	label?: string;
	text: string;
	options: QuestionOptionInput[];
	allowOther?: boolean;
}

export interface NormalizedQuestion {
	index: number;
	id: string;
	label: string;
	text: string;
	options: QuestionOptionInput[];
	allowOther: boolean;
}

export interface QuestionAnswer {
	index: number;
	id: string;
	label: string;
	question: string;
	choice?: string;
	custom?: string;
	skipped?: boolean;
}

export interface SocraticaFlowAnswer {
	index: number;
	choice?: string;
	custom?: string;
	skipped?: boolean;
}

export interface QuestionsResult {
	mode: SocraticaMode;
	cancelled: boolean;
	skip_rest: boolean;
	ui_unavailable?: boolean;
	answers: QuestionAnswer[];
	socratica_flow_answers: SocraticaFlowAnswer[];
}

export interface DisplayOption {
	kind: "option" | "other" | "skip" | "skip_rest";
	label: string;
	description?: string;
}

export interface QuestionsState {
	mode: SocraticaMode;
	title: string;
	questions: NormalizedQuestion[];
	currentTab: number;
	optionIndex: number;
	inputMode: boolean;
	answers: Map<number, QuestionAnswer>;
	skipRest: boolean;
}

export type ReviewTab = "proposed" | "compare" | "additions";
export type ReviewActionKind = "approve" | "edit" | "copy" | "cancel";

export interface ReviewParamsInput {
	mode?: SocraticaMode;
	original: string;
	proposed: string;
	additions?: string[];
	checks_note?: string;
	revision?: number;
	allow_edit?: boolean;
}

export interface ReviewState {
	mode: SocraticaMode;
	original: string;
	proposed: string;
	additions: string[];
	checksNote: string;
	revision?: number;
	allowEdit: boolean;
	tab: ReviewTab;
	scroll: number;
	actionIndex: number;
	editMode: boolean;
	statusNotice: string;
	statusTone: "success" | "warning" | "muted";
	copied: boolean;
}

export interface ReviewResult {
	mode: SocraticaMode;
	action: "approve" | "edit" | "cancel";
	edit_note?: string;
	copied: boolean;
	words_before: number;
	words_after: number;
	revision?: number;
	ui_unavailable?: boolean;
}

const MODE_TITLE: Record<SocraticaMode, string> = {
	refine: "Socrática · Refinar",
	scrutiny: "Socrática · Escrutinio",
	specify: "Socrática · Spec Kit",
	plan: "Plan · Aclaración",
	hcd: "HCD · Aclarar",
	decision: "Decisión",
};

const MODE_LABEL: Record<SocraticaMode, string> = {
	refine: "Refinar",
	scrutiny: "Escrutinio",
	specify: "Spec Kit",
	plan: "Plan",
	hcd: "HCD",
	decision: "Decisión",
};

const MAX_QUESTIONS = 3;
const VIEWPORT_LINES = 14;

export function normalizeMode(mode?: string, fallback: SocraticaMode = "decision"): SocraticaMode {
	if (
		mode === "refine" ||
		mode === "scrutiny" ||
		mode === "specify" ||
		mode === "plan" ||
		mode === "hcd" ||
		mode === "decision"
	) {
		return mode;
	}
	return fallback;
}

export function countWords(text: string): number {
	const trimmed = String(text ?? "").trim();
	if (!trimmed) return 0;
	return trimmed.split(/\s+/).length;
}

export function normalizeQuestions(items: readonly QuestionInput[]): NormalizedQuestion[] {
	return items.slice(0, MAX_QUESTIONS).map((q, index) => {
		const fallbackLabel = `P${index + 1}`;
		const rawLabel = String(q.label ?? "").trim();
		const label = rawLabel ? rawLabel.slice(0, 18) : fallbackLabel;
		const options = (Array.isArray(q.options) ? q.options : [])
			.map((opt) => ({
				label: String(opt?.label ?? "").trim(),
				description: opt?.description ? String(opt.description).trim() : undefined,
			}))
			.filter((opt) => opt.label.length > 0);
		return {
			index,
			id: String(q.id ?? "").trim() || `q${index + 1}`,
			label,
			text: String(q.text ?? "").trim(),
			options,
			allowOther: q.allowOther !== false,
		};
	});
}

export function createQuestionsState(params: {
	mode?: string;
	title?: string;
	questions: readonly QuestionInput[];
}): QuestionsState {
	return {
		mode: normalizeMode(params.mode),
		title: String(params.title ?? "").trim(),
		questions: normalizeQuestions(params.questions),
		currentTab: 0,
		optionIndex: 0,
		inputMode: false,
		answers: new Map<number, QuestionAnswer>(),
		skipRest: false,
	};
}

export function isConfirmTab(state: QuestionsState): boolean {
	return state.questions.length > 1 && state.currentTab === state.questions.length;
}

export function displayOptionsFor(state: QuestionsState): DisplayOption[] {
	const q = state.questions[state.currentTab];
	if (!q) return [];
	const out: DisplayOption[] = q.options.map((opt) => ({
		kind: "option",
		label: opt.label,
		description: opt.description,
	}));
	if (q.allowOther) {
		out.push({ kind: "other", label: "Otra (escríbela)", description: "Respuesta personalizada" });
	}
	out.push({ kind: "skip", label: "Omitir esta pregunta" });
	if (state.questions.length > 1) {
		const hasLaterUnanswered = state.questions.some((item, idx) => idx > state.currentTab && !state.answers.has(idx));
		if (hasLaterUnanswered) {
			out.push({ kind: "skip_rest", label: "Omitir el resto y continuar" });
		}
	}
	return out;
}

function advanceTab(state: QuestionsState): boolean {
	if (state.questions.length <= 1) return true;
	if (state.currentTab < state.questions.length - 1) {
		state.currentTab += 1;
	} else {
		state.currentTab = state.questions.length;
	}
	state.optionIndex = 0;
	return false;
}

export function selectQuestionOption(state: QuestionsState, idx: number): { done: boolean; enterInput: boolean } {
	const q = state.questions[state.currentTab];
	const opts = displayOptionsFor(state);
	const opt = opts[idx];
	if (!q || !opt) return { done: false, enterInput: false };

	if (opt.kind === "other") {
		state.optionIndex = idx;
		state.inputMode = true;
		return { done: false, enterInput: true };
	}

	if (opt.kind === "option") {
		state.answers.set(q.index, {
			index: q.index,
			id: q.id,
			label: q.label,
			question: q.text,
			choice: opt.label,
		});
		return { done: advanceTab(state), enterInput: false };
	}

	if (opt.kind === "skip") {
		state.answers.set(q.index, {
			index: q.index,
			id: q.id,
			label: q.label,
			question: q.text,
			skipped: true,
		});
		return { done: advanceTab(state), enterInput: false };
	}

	// skip_rest
	state.skipRest = true;
	for (let i = state.currentTab; i < state.questions.length; i++) {
		if (!state.answers.has(i)) {
			const item = state.questions[i];
			state.answers.set(i, {
				index: item.index,
				id: item.id,
				label: item.label,
				question: item.text,
				skipped: true,
			});
		}
	}
	state.currentTab = state.questions.length;
	state.optionIndex = 0;
	return { done: false, enterInput: false };
}

export function commitCustomAnswer(state: QuestionsState, rawText: string): { done: boolean } {
	const q = state.questions[state.currentTab];
	state.inputMode = false;
	if (!q) return { done: false };
	const trimmed = rawText.trim();
	if (!trimmed) {
		return { done: false };
	}
	state.answers.set(q.index, {
		index: q.index,
		id: q.id,
		label: q.label,
		question: q.text,
		custom: trimmed,
	});
	return { done: advanceTab(state) };
}

export function buildQuestionsResult(state: QuestionsState, cancelled: boolean): QuestionsResult {
	const answers: QuestionAnswer[] = state.questions.map((q) => {
		const recorded = state.answers.get(q.index);
		if (recorded) return recorded;
		return {
			index: q.index,
			id: q.id,
			label: q.label,
			question: q.text,
			skipped: true,
		};
	});
	const socratica_flow_answers: SocraticaFlowAnswer[] = answers.map((a) => {
		if (a.custom) return { index: a.index, custom: a.custom };
		if (a.choice) return { index: a.index, choice: a.choice };
		return { index: a.index, skipped: true };
	});
	return {
		mode: state.mode,
		cancelled,
		skip_rest: state.skipRest,
		answers,
		socratica_flow_answers,
	};
}

// ---------------------------------------------------------------------------
// Visual frame helpers (Operate / Impeccable craft)
// ---------------------------------------------------------------------------

type ThemeLike = Pick<Theme, "fg" | "bg" | "bold">;

const PLAIN_THEME: ThemeLike = {
	fg: (_c: any, s: string) => s,
	bg: (_c: any, s: string) => s,
	bold: (s: string) => s,
};

function safeTheme(theme?: Partial<ThemeLike>): ThemeLike {
	return {
		fg: typeof theme?.fg === "function" ? theme.fg.bind(theme) : PLAIN_THEME.fg,
		bg: typeof theme?.bg === "function" ? theme.bg.bind(theme) : PLAIN_THEME.bg,
		bold: typeof theme?.bold === "function" ? theme.bold.bind(theme) : PLAIN_THEME.bold,
	};
}

function padLine(content: string, innerWidth: number): string {
	const clipped = truncateToWidth(content, innerWidth, "…", false);
	const vis = visibleWidth(clipped);
	return vis < innerWidth ? clipped + " ".repeat(innerWidth - vis) : clipped;
}

function frameRow(content: string, innerWidth: number, t: ThemeLike): string {
	const left = t.fg("border", "│");
	const right = t.fg("border", "│");
	return `${left} ${padLine(content, innerWidth)} ${right}`;
}

function frameDivider(innerWidth: number, t: ThemeLike): string {
	return t.fg("border", "├") + t.fg("borderMuted", "─".repeat(innerWidth + 2)) + t.fg("border", "┤");
}

function frameTop(leftLabel: string, rightLabel: string, innerWidth: number, t: ThemeLike): string {
	const totalInner = innerWidth + 2;
	const left = ` ${leftLabel} `;
	const right = rightLabel ? ` ${rightLabel} ` : "";
	const leftW = visibleWidth(left);
	const rightW = visibleWidth(right);
	if (leftW + rightW + 2 > totalInner) {
		const clipped = truncateToWidth(left, Math.max(1, totalInner - 2), "…", false);
		const fill = Math.max(0, totalInner - visibleWidth(clipped) - 1);
		return t.fg("border", "╭─") + clipped + t.fg("border", "─".repeat(fill) + "╮");
	}
	const fill = Math.max(1, totalInner - leftW - rightW - 2);
	return t.fg("border", "╭─") + left + t.fg("border", "─".repeat(fill)) + right + t.fg("border", "─╮");
}

function frameBottom(innerWidth: number, t: ThemeLike): string {
	return t.fg("border", `╰${"─".repeat(innerWidth + 2)}╯`);
}

function pushWrapped(out: string[], text: string, innerWidth: number, t: ThemeLike, prefix = ""): void {
	const prefixW = visibleWidth(prefix);
	const avail = Math.max(8, innerWidth - prefixW);
	const wrapped = wrapTextWithAnsi(text, avail);
	const cont = " ".repeat(prefixW);
	for (let i = 0; i < wrapped.length; i++) {
		out.push(frameRow(`${i === 0 ? prefix : cont}${wrapped[i]}`, innerWidth, t));
	}
}

export function overlayWidthFor(termWidth: number): number {
	if (!Number.isFinite(termWidth) || termWidth <= 0) return 76;
	return Math.max(32, Math.min(86, Math.floor(termWidth * 0.84)));
}

// ---------------------------------------------------------------------------
// Paso 2 renderer — OpenCode-inspired tabbed question window
// ---------------------------------------------------------------------------

export function renderQuestionsWindow(
	state: QuestionsState,
	width: number,
	theme?: Partial<ThemeLike>,
	editorLines?: string[],
): string[] {
	const t = safeTheme(theme);
	const boxW = Math.max(28, width);
	const innerW = boxW - 4; // "│ " + content + " │"
	const lines: string[] = [];

	const modeBadge = `${t.fg("accent", "◆")} ${t.bold(t.fg("text", MODE_TITLE[state.mode]))}`;
	const total = state.questions.length;
	const answeredCount = state.answers.size;
	const stepBadge = isConfirmTab(state)
		? t.fg("success", `${answeredCount}/${total} listas`)
		: t.fg("muted", `${Math.min(state.currentTab + 1, total)}/${total}`);

	lines.push(frameTop(modeBadge, stepBadge, innerW, t));

	if (state.title) {
		pushWrapped(lines, t.fg("muted", state.title), innerW, t);
	}

	// Tab bar (multi-question)
	if (total > 1) {
		const tabs: string[] = [];
		for (let i = 0; i < total; i++) {
			const q = state.questions[i];
			const ans = state.answers.get(i);
			const active = i === state.currentTab;
			const glyph = ans ? (ans.skipped ? "∅" : "■") : "□";
			const raw = ` ${glyph} ${q.label} `;
			const styled = active
				? t.bg("selectedBg", t.bold(t.fg("accent", raw)))
				: ans?.skipped
					? t.fg("dim", raw)
					: ans
						? t.fg("success", raw)
						: t.fg("muted", raw);
			tabs.push(styled);
		}
		const onConfirm = isConfirmTab(state);
		const confirmRaw = " ✓ Confirmar ";
		const confirmStyled = onConfirm
			? t.bg("selectedBg", t.bold(t.fg("success", confirmRaw)))
			: answeredCount === total
				? t.fg("success", confirmRaw)
				: t.fg("dim", confirmRaw);
		tabs.push(confirmStyled);
		lines.push(frameRow(tabs.join(" "), innerW, t));
		lines.push(frameDivider(innerW, t));
	} else {
		lines.push(frameRow("", innerW, t));
	}

	if (isConfirmTab(state)) {
		lines.push(frameRow(t.bold(t.fg("text", "Revisa tus respuestas antes de continuar")), innerW, t));
		lines.push(frameRow("", innerW, t));
		for (const q of state.questions) {
			const ans = state.answers.get(q.index);
			const valueText = !ans || ans.skipped
				? t.fg("dim", "(omitida)")
				: ans.custom
					? `${t.fg("muted", "(otra) ")}${t.fg("text", ans.custom)}`
					: t.fg("text", ans.choice ?? "");
			const bullet = !ans || ans.skipped ? t.fg("muted", "∅ ") : t.fg("success", "■ ");
			pushWrapped(lines, `${t.fg("muted", `${q.label}: `)}${valueText}`, innerW, t, bullet);
		}
		lines.push(frameRow("", innerW, t));
		const pendingCount = total - answeredCount;
		if (pendingCount > 0) {
			lines.push(
				frameRow(
					t.fg("warning", `${pendingCount} sin responder (se marcarán como omitidas si confirmas)`),
					innerW,
					t,
				),
			);
		} else {
			lines.push(frameRow(t.fg("success", "Pulsa Enter para enviar tus respuestas"), innerW, t));
		}
	} else {
		const q = state.questions[state.currentTab];
		const opts = displayOptionsFor(state);
		if (q) {
			pushWrapped(lines, t.bold(t.fg("text", q.text)), innerW, t);
			lines.push(frameRow("", innerW, t));

			for (let i = 0; i < opts.length; i++) {
				const opt = opts[i];
				const selected = i === state.optionIndex;
				const currentAns = state.answers.get(q.index);
				const isChosen =
					(opt.kind === "option" && currentAns?.choice === opt.label) ||
					(opt.kind === "other" && Boolean(currentAns?.custom)) ||
					(opt.kind === "skip" && Boolean(currentAns?.skipped));
				const marker = selected ? t.fg("accent", "❯ ") : isChosen ? t.fg("success", "✓ ") : "  ";
				const num = t.fg(selected ? "accent" : "dim", `${i + 1}. `);
				const labelColor = selected
					? "accent"
					: opt.kind === "skip" || opt.kind === "skip_rest"
						? "muted"
						: "text";
				const suffix = opt.kind === "other" && state.inputMode ? t.fg("accent", " »") : "";
				const lineText = `${num}${t.fg(labelColor, opt.label)}${suffix}`;
				pushWrapped(lines, selected ? t.bold(lineText) : lineText, innerW, t, marker);
				if (opt.description) {
					pushWrapped(lines, t.fg("muted", opt.description), innerW, t, "     ");
				}
			}

			if (state.inputMode) {
				lines.push(frameRow("", innerW, t));
				lines.push(frameRow(t.fg("accent", "Tu respuesta:"), innerW, t));
				for (const el of editorLines ?? [""]) {
					lines.push(frameRow(el, innerW, t));
				}
			}
		}
	}

	lines.push(frameDivider(innerW, t));
	const help = state.inputMode
		? "Enter guardar respuesta · Esc volver a opciones"
		: isConfirmTab(state)
			? "Tab/←→ editar pregunta · Enter confirmar · Esc cancelar"
			: total > 1
				? "Tab/←→ preguntas · ↑↓ elegir · 1-6 rápido · Enter confirmar · Esc cancelar"
				: "↑↓ elegir · 1-6 rápido · Enter confirmar · Esc cancelar";
	lines.push(frameRow(t.fg("muted", help), innerW, t));
	lines.push(frameBottom(innerW, t));
	return lines.map((line) => paintSurface(line, theme));
}

// ---------------------------------------------------------------------------
// Paso 4 — Review window state, clipboard & renderer
// ---------------------------------------------------------------------------

export function reviewActionsFor(state: ReviewState): { kind: ReviewActionKind; label: string; key: string }[] {
	const approveLabel = state.mode === "specify" ? "Aprobar y generar spec" : "Ejecutar";
	const actions: { kind: ReviewActionKind; label: string; key: string }[] = [
		{ kind: "approve", label: approveLabel, key: "1" },
	];
	if (state.allowEdit) {
		actions.push({ kind: "edit", label: "Editar", key: "2" });
	}
	actions.push({ kind: "copy", label: "Copiar", key: state.allowEdit ? "3" : "2" });
	actions.push({ kind: "cancel", label: "Cancelar", key: state.allowEdit ? "4" : "3" });
	return actions;
}

export function createReviewState(params: ReviewParamsInput): ReviewState {
	return {
		mode: normalizeMode(params.mode, "refine"),
		original: String(params.original ?? "").trim(),
		proposed: String(params.proposed ?? "").trim(),
		additions: (Array.isArray(params.additions) ? params.additions : [])
			.map((s) => String(s ?? "").trim())
			.filter(Boolean),
		checksNote: String(params.checks_note ?? "").trim(),
		revision: typeof params.revision === "number" ? params.revision : undefined,
		allowEdit: params.allow_edit !== false,
		tab: "proposed",
		scroll: 0,
		actionIndex: 0,
		editMode: false,
		statusNotice: "",
		statusTone: "muted",
		copied: false,
	};
}

export function nextReviewTab(current: ReviewTab, dir: 1 | -1, hasAdditions: boolean): ReviewTab {
	const tabs: ReviewTab[] = hasAdditions ? ["proposed", "compare", "additions"] : ["proposed", "compare"];
	const idx = tabs.indexOf(current);
	const safeIdx = idx === -1 ? 0 : idx;
	return tabs[(safeIdx + dir + tabs.length) % tabs.length];
}

export function copyToSystemClipboard(text: string): { ok: boolean; detail: string } {
	const candidates: [string, string[]][] =
		process.platform === "darwin"
			? [["pbcopy", []]]
			: process.platform === "win32"
				? [["clip", []]]
				: [
						["wl-copy", []],
						["xclip", ["-selection", "clipboard"]],
						["xsel", ["--clipboard", "--input"]],
					];

	for (const [cmd, args] of candidates) {
		const res = spawnSync(cmd, args, { input: text, encoding: "utf8", timeout: 2500 });
		if (!res.error && res.status === 0) {
			return { ok: true, detail: `Copiado al portapapeles (${cmd})` };
		}
	}
	return { ok: false, detail: "Portapapeles no disponible; puedes seleccionar el texto en pantalla" };
}

function buildReviewBodyLines(state: ReviewState, innerW: number, t: ThemeLike): string[] {
	const out: string[] = [];
	const wrapBlock = (text: string, color: "text" | "muted", prefix = "") => {
		const paragraphs = text.split("\n");
		const prefixW = visibleWidth(prefix);
		const avail = Math.max(8, innerW - prefixW);
		const cont = " ".repeat(prefixW);
		for (const para of paragraphs) {
			if (!para.trim()) {
				out.push("");
				continue;
			}
			const wrapped = wrapTextWithAnsi(t.fg(color, para), avail);
			for (let i = 0; i < wrapped.length; i++) {
				out.push(`${i === 0 ? prefix : cont}${wrapped[i]}`);
			}
		}
	};

	if (state.tab === "proposed") {
		wrapBlock(state.proposed || "(sin propuesta)", "text");
		if (state.checksNote) {
			out.push("");
			wrapBlock(`Comprobaciones: ${state.checksNote}`, "muted");
		}
	} else if (state.tab === "compare") {
		out.push(t.fg("muted", `Original (${countWords(state.original)} palabras)`));
		wrapBlock(state.original || "(vacío)", "muted", "  ");
		out.push("");
		out.push(t.fg("accent", `Propuesto (${countWords(state.proposed)} palabras)`));
		wrapBlock(state.proposed || "(vacío)", "text", "  ");
	} else {
		if (state.additions.length === 0) {
			out.push(t.fg("muted", "Sin adiciones sustantivas registradas."));
		} else {
			for (const item of state.additions) {
				wrapBlock(item, "text", `${t.fg("accent", "•")} `);
			}
		}
		if (state.checksNote) {
			out.push("");
			wrapBlock(state.checksNote, "muted");
		}
	}
	return out;
}

export function renderReviewWindow(
	state: ReviewState,
	width: number,
	theme?: Partial<ThemeLike>,
	editorLines?: string[],
): string[] {
	const t = safeTheme(theme);
	const boxW = Math.max(28, width);
	const innerW = boxW - 4;
	const lines: string[] = [];

	const beforeW = countWords(state.original);
	const afterW = countWords(state.proposed);
	const addLabel = state.additions.length > 0 ? ` · +${state.additions.length} adic.` : "";
	const leftHead = `${t.fg("accent", "◆")} ${t.bold(t.fg("text", `Socrática · Revisión (${MODE_LABEL[state.mode]})`))}`;
	const rightHead = t.fg("muted", `${beforeW}→${afterW} pal.${addLabel}`);

	lines.push(frameTop(leftHead, rightHead, innerW, t));

	// View tabs
	const tabDefs: { id: ReviewTab; label: string }[] = [
		{ id: "proposed", label: "Propuesto" },
		{ id: "compare", label: "Comparar" },
	];
	if (state.additions.length > 0) {
		tabDefs.push({ id: "additions", label: `Qué añadí (${state.additions.length})` });
	}
	const tabLine = tabDefs
		.map((td) => {
			const raw = ` ${td.label} `;
			return td.id === state.tab ? t.bg("selectedBg", t.bold(t.fg("accent", raw))) : t.fg("muted", raw);
		})
		.join(" ");
	lines.push(frameRow(tabLine, innerW, t));
	lines.push(frameDivider(innerW, t));

	// Body with scroll viewport
	const body = buildReviewBodyLines(state, innerW, t);
	const maxScroll = Math.max(0, body.length - VIEWPORT_LINES);
	const scroll = Math.max(0, Math.min(state.scroll, maxScroll));
	state.scroll = scroll;
	const slice = body.slice(scroll, scroll + VIEWPORT_LINES);
	for (const line of slice) {
		lines.push(frameRow(line, innerW, t));
	}
	if (body.length > VIEWPORT_LINES) {
		const end = Math.min(body.length, scroll + VIEWPORT_LINES);
		lines.push(frameRow(t.fg("dim", `▲▼ líneas ${scroll + 1}–${end} de ${body.length} (↑↓ desplazar)`), innerW, t));
	}

	if (state.editMode) {
		lines.push(frameDivider(innerW, t));
		lines.push(frameRow(t.fg("accent", "Indica el cambio o ajuste que deseas aplicar:"), innerW, t));
		for (const el of editorLines ?? [""]) {
			lines.push(frameRow(el, innerW, t));
		}
	} else {
		lines.push(frameDivider(innerW, t));
		const actions = reviewActionsFor(state);
		const actionBar = actions
			.map((act, idx) => {
				const selected = idx === state.actionIndex;
				const raw = ` [${act.key}] ${act.label} `;
				if (selected) {
					const fgColor = act.kind === "cancel" ? "warning" : act.kind === "approve" ? "success" : "accent";
					return t.bg("selectedBg", t.bold(t.fg(fgColor, raw)));
				}
				return t.fg("muted", raw);
			})
			.join(" ");
		lines.push(frameRow(actionBar, innerW, t));
		if (state.statusNotice) {
			lines.push(frameRow(t.fg(state.statusTone, state.statusNotice), innerW, t));
		}
	}

	lines.push(frameDivider(innerW, t));
	const help = state.editMode
		? "Enter enviar ajuste · Esc volver a revisión"
		: "Tab vista · ↑↓ scroll · ←→ acción · 1-4 rápido · Enter ok · Esc salir";
	lines.push(frameRow(t.fg("muted", help), innerW, t));
	lines.push(frameBottom(innerW, t));
	return lines.map((line) => paintSurface(line, theme));
}

// ---------------------------------------------------------------------------
// Formatting helpers for tool responses
// ---------------------------------------------------------------------------

export function formatQuestionsSummary(res: QuestionsResult): string {
	if (res.ui_unavailable) {
		return JSON.stringify({ ui_unavailable: true, message: "Interfaz interactiva no disponible; usa opciones numeradas en texto." });
	}
	if (res.cancelled) {
		return JSON.stringify({ cancelled: true, message: "La persona canceló la ventana de preguntas." });
	}
	return JSON.stringify(
		{
			mode: res.mode,
			cancelled: false,
			skip_rest: res.skip_rest,
			answers: res.answers,
			socratica_flow_answers: res.socratica_flow_answers,
		},
		null,
		2,
	);
}

export function formatReviewSummary(res: ReviewResult): string {
	if (res.ui_unavailable) {
		return JSON.stringify({
			ui_unavailable: true,
			message: "Interfaz interactiva no disponible; muestra la revisión y acciones en texto.",
		});
	}
	return JSON.stringify(res, null, 2);
}

// ---------------------------------------------------------------------------
// Extension registration
// ---------------------------------------------------------------------------

function makeEditorTheme(theme: Theme): EditorTheme {
	return {
		borderColor: (s) => theme.fg("accent", s),
		selectList: {
			selectedPrefix: (t) => theme.fg("accent", t),
			selectedText: (t) => theme.fg("accent", t),
			description: (t) => theme.fg("muted", t),
			scrollInfo: (t) => theme.fg("dim", t),
			noMatch: (t) => theme.fg("warning", t),
		},
	};
}

const QuestionOptionSchema = Type.Object({
	label: Type.String({ description: "Etiqueta corta de la opción" }),
	description: Type.Optional(Type.String({ description: "Explicación breve opcional debajo de la opción" })),
});

const QuestionSchema = Type.Object({
	id: Type.Optional(Type.String({ description: "Identificador opcional (por defecto q1, q2, q3)" })),
	label: Type.Optional(Type.String({ description: "Nombre corto para la pestaña, ej. 'Alcance', 'Audiencia'" })),
	text: Type.String({ description: "Texto completo de la pregunta" }),
	options: Type.Array(QuestionOptionSchema, { description: "Entre 2 y 4 opciones concretas que no se solapen" }),
	allowOther: Type.Optional(Type.Boolean({ description: "Permitir 'Otra (escríbela)' (por defecto true)" })),
});

const SocraticaQuestionsParams = Type.Object({
	mode: Type.Optional(
		Type.Union(
			[
				Type.Literal("decision"),
				Type.Literal("refine"),
				Type.Literal("scrutiny"),
				Type.Literal("specify"),
				Type.Literal("plan"),
				Type.Literal("hcd"),
			],
			{
				description:
					"Contexto activo: decision (por defecto, cualquier pregunta/despliegue/elección), refine/scrutiny/specify (Socrática), plan (/plan) o hcd (hcd-clarify)",
			},
		),
	),
	title: Type.Optional(Type.String({ description: "Resumen breve en una línea del objetivo o decisión" })),
	questions: Type.Array(QuestionSchema, { description: "De 1 a 3 preguntas (en hcd-clarify usa 1 pregunta a la vez)" }),
});

const SocraticaReviewParams = Type.Object({
	mode: Type.Optional(
		Type.Union([Type.Literal("refine"), Type.Literal("scrutiny"), Type.Literal("specify")], {
			description: "Modo activo de Socrática (refine, scrutiny o specify)",
		}),
	),
	original: Type.String({ description: "Prompt o petición original de la persona" }),
	proposed: Type.String({ description: "Prompt mejorado, síntesis o entrada propuesta para aprobación" }),
	additions: Type.Optional(Type.Array(Type.String(), { description: "Lista corta de adiciones sustantivas ('qué añadí')" })),
	checks_note: Type.Optional(Type.String({ description: "Nota opcional del alcance de comprobaciones (ej. modo specify)" })),
	revision: Type.Optional(Type.Number({ description: "Revisión de socratica_flow mostrada a la persona" })),
	allow_edit: Type.Optional(Type.Boolean({ description: "Permitir la acción Editar (por defecto true)" })),
});

export default function registerSocratica(pi: ExtensionAPI) {
	// Tool 1: Paso 2 — Preguntas interactivas estilo OpenCode
	pi.registerTool(
		defineTool({
			name: "socratica_questions",
			label: "Preguntas interactivas",
			description:
				"Muestra una ventana interactiva estilo OpenCode para guiar a la persona por 1–3 preguntas con opciones, 'Otra', 'Omitir', 'Omitir el resto' y confirmación. Úsala siempre que necesites pedir decisiones o aclaraciones con opciones (despliegues, releases, arquitectura, etc., con mode='decision'), en Socrática (refine/scrutiny/specify), en /plan (mode='plan') y en hcd-clarify (mode='hcd', una pregunta a la vez).",
			parameters: SocraticaQuestionsParams,
			async execute(_id, params, signal, _update, ctx) {
				const state = createQuestionsState(params);
				if (state.questions.length === 0) {
					const empty: QuestionsResult = {
						mode: state.mode,
						cancelled: true,
						skip_rest: false,
						answers: [],
						socratica_flow_answers: [],
					};
					return { content: [{ type: "text", text: "Error: no se proporcionaron preguntas." }], details: empty };
				}

				if (!ctx.hasUI) {
					const fallback: QuestionsResult = {
						mode: state.mode,
						cancelled: false,
						skip_rest: false,
						ui_unavailable: true,
						answers: [],
						socratica_flow_answers: [],
					};
					return { content: [{ type: "text", text: formatQuestionsSummary(fallback) }], details: fallback };
				}

				const result = await ctx.ui.custom<QuestionsResult>(
					(tui, theme, _kb, done) => {
						const editor = new Editor(tui, makeEditorTheme(theme));
						let finished = false;
						const finish = (cancelled: boolean) => {
							if (finished) return;
							finished = true;
							signal?.removeEventListener("abort", onAbort);
							done(buildQuestionsResult(state, cancelled));
						};
						const onAbort = () => finish(true);
						if (signal?.aborted) {
							finish(true);
						} else {
							signal?.addEventListener("abort", onAbort, { once: true });
						}

						editor.onSubmit = (value) => {
							const { done: completed } = commitCustomAnswer(state, value);
							editor.setText("");
							if (completed) {
								finish(false);
							} else {
								tui.requestRender();
							}
						};

						return {
							render(width: number): string[] {
								const editorLines = state.inputMode ? editor.render(Math.max(12, width - 6)) : undefined;
								return renderQuestionsWindow(state, width, theme, editorLines);
							},
							invalidate() {},
							handleInput(data: string) {
								if (state.inputMode) {
									if (matchesKey(data, Key.escape)) {
										state.inputMode = false;
										editor.setText("");
										tui.requestRender();
										return;
									}
									editor.handleInput(data);
									tui.requestRender();
									return;
								}

								const totalTabs = state.questions.length > 1 ? state.questions.length + 1 : 1;
								if (totalTabs > 1) {
									if (matchesKey(data, Key.tab) || matchesKey(data, Key.right)) {
										state.currentTab = (state.currentTab + 1) % totalTabs;
										state.optionIndex = 0;
										tui.requestRender();
										return;
									}
									if (matchesKey(data, Key.shift("tab")) || matchesKey(data, Key.left)) {
										state.currentTab = (state.currentTab - 1 + totalTabs) % totalTabs;
										state.optionIndex = 0;
										tui.requestRender();
										return;
									}
								}

								if (isConfirmTab(state)) {
									if (matchesKey(data, Key.enter)) {
										finish(false);
									} else if (matchesKey(data, Key.escape)) {
										finish(true);
									}
									return;
								}

								const opts = displayOptionsFor(state);
								if (matchesKey(data, Key.up)) {
									state.optionIndex = Math.max(0, state.optionIndex - 1);
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.down)) {
									state.optionIndex = Math.min(Math.max(0, opts.length - 1), state.optionIndex + 1);
									tui.requestRender();
									return;
								}

								if (/^[1-9]$/.test(data)) {
									const idx = Number(data) - 1;
									if (idx >= 0 && idx < opts.length) {
										const res = selectQuestionOption(state, idx);
										if (res.done) {
											finish(false);
										} else {
											if (res.enterInput) editor.setText("");
											tui.requestRender();
										}
										return;
									}
								}

								if (matchesKey(data, Key.enter)) {
									const res = selectQuestionOption(state, state.optionIndex);
									if (res.done) {
										finish(false);
									} else {
										if (res.enterInput) editor.setText("");
										tui.requestRender();
									}
									return;
								}

								if (matchesKey(data, Key.escape)) {
									finish(true);
								}
							},
						};
					},
					{
						overlay: true,
						overlayOptions: {
							anchor: "center",
							width: overlayWidthFor(process.stdout.columns || 80),
						},
					},
				);

				return {
					content: [{ type: "text", text: formatQuestionsSummary(result) }],
					details: result,
				};
			},
			renderCall(args, theme) {
				const count = Array.isArray(args.questions) ? args.questions.length : 0;
				const title = MODE_TITLE[normalizeMode(args.mode)];
				const label = `${theme.fg("accent", "◆")} ${theme.bold(theme.fg("toolTitle", title))} ${theme.fg("muted", `· ${count} ${count === 1 ? "pregunta" : "preguntas"}`)}`;
				return new Text(label, 0, 0);
			},
			renderResult(result, _options, theme) {
				const details = result.details as QuestionsResult | undefined;
				if (!details) return new Text(theme.fg("muted", "Sin resultado"), 0, 0);
				if (details.ui_unavailable) return new Text(theme.fg("warning", "Sin interfaz interactiva (fallback a texto)"), 0, 0);
				if (details.cancelled) return new Text(theme.fg("warning", "Ventana cancelada por la persona"), 0, 0);
				const lines = details.answers.map((a) => {
					const val = a.skipped
						? theme.fg("dim", "(omitida)")
						: a.custom
							? `${theme.fg("muted", "(otra) ")}${theme.fg("text", a.custom)}`
							: theme.fg("text", a.choice ?? "");
					const mark = a.skipped ? theme.fg("muted", "∅") : theme.fg("success", "✓");
					return `${mark} ${theme.fg("muted", `${a.label}:`)} ${val}`;
				});
				return new Text(lines.join("\n"), 0, 0);
			},
		}),
	);

	// Tool 2: Paso 4 — Revisión y aprobación interactiva estilo OpenCode
	pi.registerTool(
		defineTool({
			name: "socratica_review",
			label: "Socrática · Revisión",
			description:
				"Muestra una ventana interactiva estilo OpenCode para el Paso 4 de Socrática (comparativa original vs propuesto, palabras antes/después, 'qué añadí' y acciones Ejecutar/Aprobar, Editar, Copiar, Cancelar). Solo recoge la decisión explícita de la persona; no ejecuta la tarea.",
			parameters: SocraticaReviewParams,
			async execute(_id, params, signal, _update, ctx) {
				const state = createReviewState(params);
				const wordsBefore = countWords(state.original);
				const wordsAfter = countWords(state.proposed);

				if (!ctx.hasUI) {
					const fallback: ReviewResult = {
						mode: state.mode,
						action: "cancel",
						copied: false,
						words_before: wordsBefore,
						words_after: wordsAfter,
						revision: state.revision,
						ui_unavailable: true,
					};
					return { content: [{ type: "text", text: formatReviewSummary(fallback) }], details: fallback };
				}

				const result = await ctx.ui.custom<ReviewResult>(
					(tui, theme, _kb, done) => {
						const editor = new Editor(tui, makeEditorTheme(theme));
						let finished = false;
						const finish = (action: "approve" | "edit" | "cancel", editNote?: string) => {
							if (finished) return;
							finished = true;
							signal?.removeEventListener("abort", onAbort);
							done({
								mode: state.mode,
								action,
								...(editNote ? { edit_note: editNote } : {}),
								copied: state.copied,
								words_before: wordsBefore,
								words_after: wordsAfter,
								...(state.revision !== undefined ? { revision: state.revision } : {}),
							});
						};
						const onAbort = () => finish("cancel");
						if (signal?.aborted) {
							finish("cancel");
						} else {
							signal?.addEventListener("abort", onAbort, { once: true });
						}

						editor.onSubmit = (value) => {
							const trimmed = value.trim();
							state.editMode = false;
							editor.setText("");
							if (trimmed) {
								finish("edit", trimmed);
							} else {
								tui.requestRender();
							}
						};

						const triggerAction = (kind: ReviewActionKind) => {
							if (kind === "approve") {
								finish("approve");
								return;
							}
							if (kind === "cancel") {
								finish("cancel");
								return;
							}
							if (kind === "edit") {
								state.editMode = true;
								editor.setText("");
								tui.requestRender();
								return;
							}
							// copy
							const res = copyToSystemClipboard(state.proposed);
							state.copied = state.copied || res.ok;
							state.statusNotice = res.ok ? `✓ ${res.detail}` : `▲ ${res.detail}`;
							state.statusTone = res.ok ? "success" : "warning";
							tui.requestRender();
						};

						return {
							render(width: number): string[] {
								const editorLines = state.editMode ? editor.render(Math.max(12, width - 6)) : undefined;
								return renderReviewWindow(state, width, theme, editorLines);
							},
							invalidate() {},
							handleInput(data: string) {
								if (state.editMode) {
									if (matchesKey(data, Key.escape)) {
										state.editMode = false;
										editor.setText("");
										tui.requestRender();
										return;
									}
									editor.handleInput(data);
									tui.requestRender();
									return;
								}

								const actions = reviewActionsFor(state);
								if (matchesKey(data, Key.tab)) {
									state.tab = nextReviewTab(state.tab, 1, state.additions.length > 0);
									state.scroll = 0;
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.shift("tab"))) {
									state.tab = nextReviewTab(state.tab, -1, state.additions.length > 0);
									state.scroll = 0;
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.up)) {
									state.scroll = Math.max(0, state.scroll - 1);
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.down)) {
									state.scroll += 1;
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.left)) {
									state.actionIndex = (state.actionIndex - 1 + actions.length) % actions.length;
									tui.requestRender();
									return;
								}
								if (matchesKey(data, Key.right)) {
									state.actionIndex = (state.actionIndex + 1) % actions.length;
									tui.requestRender();
									return;
								}
								if (/^[1-4]$/.test(data)) {
									const idx = Number(data) - 1;
									if (idx >= 0 && idx < actions.length) {
										state.actionIndex = idx;
										triggerAction(actions[idx].kind);
										return;
									}
								}
								if (matchesKey(data, Key.enter)) {
									const act = actions[state.actionIndex];
									if (act) triggerAction(act.kind);
									return;
								}
								if (matchesKey(data, Key.escape)) {
									finish("cancel");
								}
							},
						};
					},
					{
						overlay: true,
						overlayOptions: {
							anchor: "center",
							width: overlayWidthFor(process.stdout.columns || 80),
						},
					},
				);

				return {
					content: [{ type: "text", text: formatReviewSummary(result) }],
					details: result,
				};
			},
			renderCall(args, theme) {
				const mode = MODE_LABEL[normalizeMode(args.mode, "refine")];
				const before = countWords(String(args.original ?? ""));
				const after = countWords(String(args.proposed ?? ""));
				return new Text(
					`${theme.fg("accent", "◆")} ${theme.bold(theme.fg("toolTitle", "Socrática · Revisión"))} ${theme.fg("muted", `(${mode} · ${before}→${after} palabras)`)}`,
					0,
					0,
				);
			},
			renderResult(result, _options, theme) {
				const details = result.details as ReviewResult | undefined;
				if (!details) return new Text(theme.fg("muted", "Sin resultado"), 0, 0);
				if (details.ui_unavailable) return new Text(theme.fg("warning", "Sin interfaz interactiva (fallback a texto)"), 0, 0);
				if (details.action === "approve") {
					const label = details.mode === "specify" ? "Aprobado para Spec Kit" : "Aprobado para ejecutar";
					return new Text(theme.fg("success", `✓ ${label}`), 0, 0);
				}
				if (details.action === "edit") {
					return new Text(theme.fg("accent", `» Edición solicitada: ${details.edit_note ?? ""}`), 0, 0);
				}
				return new Text(theme.fg("warning", "× Cancelado (original conservado)"), 0, 0);
			},
		}),
	);

	// Comandos de conveniencia: preservan la invocación de gomemory / skill socratica
	const commands: { name: string; description: string; promptLabel: string }[] = [
		{
			name: "socratica",
			description: "Refina un prompt con el protocolo Socrática de gomemory",
			promptLabel: "Socrática — escribe el prompt a refinar:",
		},
		{
			name: "socratic-q",
			description: "Examina supuestos, evidencia y alternativas con Socrática",
			promptLabel: "Socrática (escrutinio) — escribe la propuesta o decisión:",
		},
		{
			name: "socratica-hu",
			description: "Prepara una idea o mejora como entrada estructurada para Spec Kit",
			promptLabel: "Socrática (Spec Kit) — describe la idea o mejora:",
		},
	];

	for (const cmd of commands) {
		pi.registerCommand(cmd.name, {
			description: cmd.description,
			handler: async (args, ctx) => {
				let text = String(args ?? "").trim();
				if (!text && ctx.hasUI && typeof ctx.ui?.input === "function") {
					const entered = await ctx.ui.input(cmd.promptLabel);
					text = String(entered ?? "").trim();
					if (!text) return;
				}
				const payload = text ? `/skill:socratica /${cmd.name} ${text}` : `/skill:socratica /${cmd.name}`;
				pi.sendUserMessage(payload);
			},
		});
	}
}
