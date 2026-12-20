// Panel en vivo de publicación y guardado Git/GitHub/GitLab para Pi (HCD-137).
// Inspirado en /tasks (extensions/gomemory-tasks.ts): barra de progreso ━─,
// pasos con spinner/estado/duración, colapsable al terminar, activación automática
// ante comandos Git/GitHub/GitLab y consulta real vía gh/glab con degradación limpia.

import { truncateToWidth } from "@earendil-works/pi-tui";
import type { ExtensionAPI, ToolExecutionEndEvent, ToolExecutionStartEvent } from "@earendil-works/pi-coding-agent";
import { paintSurface, sidebarSurface } from "./lib/gomemory-render.ts";
import { classifyPublishCommand, STEP_ORDER, type PublishStepId } from "./lib/publish-classify.ts";
import { fetchRemotePublishStatus, type RemoteProvider, type RemotePublishStatus } from "./lib/publish-remote.ts";

// API pública estable: los tests y otras extensiones importan desde aquí.
export * from "./lib/publish-classify.ts";
export * from "./lib/publish-remote.ts";

export const SPINNER_FRAMES = ["⠋", "⠙", "⠹", "⠸", "⠼", "⠴", "⠦", "⠧", "⠇", "⠏"];
const SPINNER_INTERVAL_MS = 80;
const PROGRESS_CELLS = 10;

export type PublishLineTone = "accent" | "success" | "error" | "warning" | "muted" | "dim";
export type PublishStepStatus = "pending" | "running" | "done" | "error";

export interface PublishStepState {
	id: PublishStepId;
	status: PublishStepStatus;
	commandLabel: string;
	detail: string;
	startedAt?: number;
	durationMs?: number;
}

export interface RenderedPublishLine {
	text: string;
	tone?: PublishLineTone;
	action?: { kind: "toggle-collapse" };
}

export interface PublishTracker {
	recordCommandStart(callId: string, command: string, now?: number): PublishStepId | null;
	recordCommandFinish(callId: string, isError: boolean, outputOrResult: any, now?: number): boolean;
	applyRemoteStatus(status: RemotePublishStatus): void;
	getRemoteStatus(): RemotePublishStatus | null;
	/** Proveedor del estado remoto si ya se consultó; si no, el del último comando gh/glab. */
	getProvider(): RemoteProvider;
	getSteps(): PublishStepState[];
	hasActivity(): boolean;
	hasRunning(): boolean;
	hasErrors(): boolean;
	isFinished(): boolean;
	isCollapsed(): boolean;
	setCollapsed(collapsed: boolean): void;
	toggleCollapsed(): void;
	reset(): void;
}

export interface RenderPublishOptions {
	width?: number;
	reducedMotion?: boolean;
}

function isReducedMotion(explicit?: boolean): boolean {
	if (typeof explicit === "boolean") return explicit;
	const term = String(process.env.TERM ?? "").toLowerCase();
	const rm = String(process.env.REDUCED_MOTION ?? "").toLowerCase();
	return term === "dumb" || rm === "1" || rm === "true";
}

function spinnerFrame(now: number, reducedMotion = false): string {
	if (reducedMotion) return "●";
	return SPINNER_FRAMES[Math.floor(now / SPINNER_INTERVAL_MS) % SPINNER_FRAMES.length];
}

function formatDurationMs(ms: number): string {
	const safe = Math.max(0, ms);
	if (safe < 10_000) return `${(safe / 1000).toFixed(1)}s`;
	const secs = Math.round(safe / 1000);
	if (secs < 60) return `${secs}s`;
	const mins = Math.floor(secs / 60);
	const rem = secs % 60;
	return rem > 0 ? `${mins}m ${rem}s` : `${mins}m`;
}

function progressBar(done: number, total: number): string {
	const ratio = total > 0 ? done / total : 0;
	const filled = Math.round(ratio * PROGRESS_CELLS);
	return `${"━".repeat(filled)}${"─".repeat(PROGRESS_CELLS - filled)}  ${done}/${total} · ${Math.round(ratio * 100)} %`;
}

function extractTextFromResult(outputOrResult: any): string {
	if (typeof outputOrResult === "string") return outputOrResult;
	if (outputOrResult && typeof outputOrResult === "object") {
		if (typeof outputOrResult.stdout === "string" || typeof outputOrResult.stderr === "string") {
			return `${outputOrResult.stdout ?? ""}\n${outputOrResult.stderr ?? ""}`;
		}
		if (Array.isArray(outputOrResult.content)) {
			return outputOrResult.content
				.map((c: any) => (typeof c?.text === "string" ? c.text : ""))
				.filter(Boolean)
				.join("\n");
		}
	}
	return "";
}

const EXIT_CODE_LINE_RE = /^(?:command|process)\s+exited\s+with\s+code\s+\d+\.?$/i;

function summarizeOutput(step: PublishStepId, isError: boolean, outputOrResult: any): string {
	const raw = extractTextFromResult(outputOrResult).trim();
	if (!raw) return "";
	const lines = raw.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
	if (lines.length === 0) return "";

	if (!isError) {
		const urlMatch = raw.match(/https?:\/\/\S+/);
		if ((step === "pr_mr" || step === "ci" || step === "release") && urlMatch) {
			return truncateToWidth(urlMatch[0], 72);
		}
		if (step === "commit") {
			const commitLine = lines.find((l) => /^\[[^\]]+\s+[0-9a-f]{6,}\]/.test(l));
			if (commitLine) return truncateToWidth(commitLine, 64);
		}
		if (step === "push") {
			const pushLine = lines.find((l) => /->/.test(l) || /Everything up-to-date/i.test(l));
			if (pushLine) return truncateToWidth(pushLine, 64);
		}
	}
	const meaningful = isError ? lines.filter((l) => !EXIT_CODE_LINE_RE.test(l)) : lines;
	const last = meaningful[meaningful.length - 1] ?? lines[lines.length - 1];
	return truncateToWidth(last, 64);
}

export function createPublishTracker(): PublishTracker {
	const steps = new Map<PublishStepId, PublishStepState>();
	const inFlight = new Map<string, { step: PublishStepId; startedAt: number }>();
	let remoteStatus: RemotePublishStatus | null = null;
	let providerHint: Exclude<RemoteProvider, "unknown"> | null = null;
	let collapsed = false;

	function ensureStep(id: PublishStepId, commandLabel: string): PublishStepState {
		const existing = steps.get(id);
		if (existing) return existing;
		const created: PublishStepState = {
			id,
			status: "pending",
			commandLabel,
			detail: "",
		};
		steps.set(id, created);
		return created;
	}

	return {
		recordCommandStart(callId, command, now = Date.now()) {
			const classified = classifyPublishCommand(command);
			if (!classified) return null;
			if (classified.providerHint) providerHint = classified.providerHint;
			const st = ensureStep(classified.step, classified.label);
			st.status = "running";
			st.commandLabel = classified.label;
			st.startedAt = now;
			st.durationMs = undefined;
			st.detail = "";
			inFlight.set(callId, { step: classified.step, startedAt: now });
			// Al iniciar un nuevo paso, expande el panel para mostrar avance en vivo.
			collapsed = false;
			return classified.step;
		},

		recordCommandFinish(callId, isError, outputOrResult, now = Date.now()) {
			// Pi garantiza toolCallId (HCD-140): un id desconocido nunca cierra otro paso.
			const tracked = inFlight.get(callId);
			if (!tracked) return false;
			inFlight.delete(callId);
			const st = steps.get(tracked.step);
			if (!st) return false;
			st.status = isError ? "error" : "done";
			st.durationMs = Math.max(0, now - tracked.startedAt);
			const summary = summarizeOutput(tracked.step, isError, outputOrResult);
			if (summary) st.detail = summary;
			return true;
		},

		applyRemoteStatus(status) {
			remoteStatus = { ...status };
			if (status.provider !== "unknown") providerHint = status.provider;

			if (status.prNumber && status.prState !== "none") {
				const st = ensureStep("pr_mr", status.provider === "gitlab" ? "glab mr" : "gh pr");
				if (st.status !== "running") {
					st.status = status.prState === "closed" ? "error" : "done";
					st.detail = `${status.prNumber} · ${status.prState}${status.prUrl ? ` · ${status.prUrl}` : ""}`;
				}
			}

			if (status.ci && status.ci.state !== "none") {
				const st = ensureStep("ci", status.provider === "gitlab" ? "glab ci" : "gh checks");
				if (!inFlight.size || st.status !== "running") {
					if (status.ci.state === "running") {
						if (st.status !== "running") st.startedAt = status.checkedAt;
						st.status = "running";
					} else if (status.ci.state === "success") {
						st.status = "done";
					} else if (status.ci.state === "failure") {
						st.status = "error";
					}
					st.detail = status.ci.label;
				}
			}
		},

		getRemoteStatus() {
			return remoteStatus;
		},

		getProvider() {
			return remoteStatus?.provider ?? providerHint ?? "unknown";
		},

		getSteps() {
			const ordered: PublishStepState[] = [];
			for (const id of STEP_ORDER) {
				const st = steps.get(id);
				if (st) ordered.push({ ...st });
			}
			return ordered;
		},

		hasActivity() {
			return steps.size > 0 || remoteStatus !== null;
		},

		hasRunning() {
			for (const st of steps.values()) {
				if (st.status === "running") return true;
			}
			return false;
		},

		hasErrors() {
			for (const st of steps.values()) {
				if (st.status === "error") return true;
			}
			return false;
		},

		isFinished() {
			if (steps.size === 0) return false;
			for (const st of steps.values()) {
				if (st.status === "running" || st.status === "pending") return false;
			}
			return true;
		},

		isCollapsed() {
			return collapsed;
		},

		setCollapsed(next) {
			collapsed = Boolean(next);
		},

		toggleCollapsed() {
			collapsed = !collapsed;
		},

		reset() {
			steps.clear();
			inFlight.clear();
			remoteStatus = null;
			providerHint = null;
			collapsed = false;
		},
	};
}

function stepDisplayName(id: PublishStepId, provider: RemoteProvider): string {
	switch (id) {
		case "commit":
			return "Commit";
		case "push":
			return "Push";
		case "pr_mr":
			if (provider === "github") return "PR";
			if (provider === "gitlab") return "MR";
			return "PR / MR";
		case "ci":
			if (provider === "github") return "CI";
			if (provider === "gitlab") return "Pipeline";
			return "CI / Pipeline";
		case "release":
			return "Release";
	}
}

function providerBadge(provider: RemoteProvider): string {
	if (provider === "github") return "GitHub";
	if (provider === "gitlab") return "GitLab";
	return "Git";
}

function stepVisual(status: PublishStepStatus, now: number, reducedMotion = false): { glyph: string; tone: PublishLineTone } {
	if (status === "running") return { glyph: spinnerFrame(now, reducedMotion), tone: "accent" };
	if (status === "done") return { glyph: "✓", tone: "success" };
	if (status === "error") return { glyph: "×", tone: "error" };
	return { glyph: "○", tone: "muted" };
}

function fitHeaderCandidate(candidates: string[], width?: number): string {
	if (!width || width <= 0) return candidates[0];
	for (const candidate of candidates) {
		if (candidate.length <= width) return candidate;
	}
	return candidates[candidates.length - 1];
}

/**
 * Renderiza el panel en vivo de publicación/guardado al estilo de `/tasks`.
 */
export function renderPublishPanel(
	tracker: PublishTracker,
	now = Date.now(),
	options?: RenderPublishOptions,
): RenderedPublishLine[] | undefined {
	if (!tracker.hasActivity()) return undefined;
	const reduced = Boolean(options?.reducedMotion);
	const maxWidth = options?.width;
	const remote = tracker.getRemoteStatus();
	const provider = tracker.getProvider();
	const steps = tracker.getSteps();
	const total = steps.length;
	const done = steps.filter((s) => s.status === "done").length;
	const hasError = steps.some((s) => s.status === "error");
	const running = tracker.hasRunning();

	const providerLabel = providerBadge(provider);
	const contextBits: string[] = [providerLabel];
	if (remote?.repo) contextBits.push(remote.repo);
	if (remote?.branch) contextBits.push(remote.branch);
	const fullContext = contextBits.join(" · ");
	const shortContext = remote?.branch ? `${providerLabel} · ${remote.branch}` : providerLabel;

	if (tracker.isCollapsed()) {
		const glyph = running ? spinnerFrame(now, reduced) : hasError ? "×" : "✓";
		const tone: PublishLineTone = running ? "accent" : hasError ? "error" : "success";
		const progressText = total > 0 ? `${done}/${total}` : "sin pasos";
		const ciHint = remote?.ci && remote.ci.state !== "none" ? ` · CI ${remote.ci.label}` : "";
		const text = fitHeaderCandidate(
			[
				`${glyph} Publicación · ${fullContext} · ${progressText}${ciHint} · clic para expandir · /publish expand`,
				`${glyph} Publicación · ${shortContext} · ${progressText}${ciHint} · /publish expand`,
				`${glyph} Publicación · ${providerLabel} · ${progressText}${ciHint}`,
				`${glyph} Publicación · ${progressText}`,
			],
			maxWidth,
		);
		return [
			{
				text,
				tone,
				action: { kind: "toggle-collapse" },
			},
		];
	}

	const bar = total > 0 ? progressBar(done, total) : "";
	const finished = tracker.isFinished();
	const joinParts = (...parts: string[]) => parts.filter(Boolean).join(" · ");
	const headerText = fitHeaderCandidate(
		[
			joinParts(`Publicación · ${fullContext}`, bar, finished ? "clic para colapsar · /publish collapse" : ""),
			joinParts(`Publicación · ${shortContext}`, bar, finished ? "/publish collapse" : ""),
			joinParts(`Publicación · ${providerLabel}`, bar),
			joinParts("Publicación", bar),
		],
		maxWidth,
	);

	const out: RenderedPublishLine[] = [
		{
			text: headerText,
			tone: hasError ? "error" : running ? "accent" : "success",
			action: { kind: "toggle-collapse" },
		},
	];

	const durations = steps.map(st => {
		const ms = st.status === "running" && st.startedAt !== undefined ? now - st.startedAt : st.durationMs;
		return ms === undefined ? "" : formatDurationMs(ms);
	});
	const durationWidth = Math.max(0, ...durations.map(value => value.length));
	const nameColWidth = steps.reduce((max, s) => Math.max(max, stepDisplayName(s.id, provider).length), 8);

	for (const [index, st] of steps.entries()) {
		const vis = stepVisual(st.status, now, reduced);
		const name = stepDisplayName(st.id, provider).padEnd(nameColWidth);
		const dur = durationWidth ? `  ${durations[index].padStart(durationWidth)}` : "";
		const detail = st.detail ? ` · ${st.detail}` : "";
		out.push({
			text: `  ${vis.glyph} ${name}${dur}${detail}`.trimEnd(),
			tone: vis.tone,
		});
	}

	if (total === 0) {
		out.push({
			text: "  ○ Sin actividad de commit/push/release en esta sesión",
			tone: "muted",
		});
	}

	if (remote?.degraded && remote.degradedReason) {
		out.push({
			text: `  ◇ Modo local · ${remote.degradedReason}`,
			tone: "warning",
		});
	}

	return out;
}

const WIDGET = "gomemory-publish";
const REMOTE_POLL_MS = 8_000;
export const AUTO_CLOSE_MS = 4_000;

export function sanitizeTerminalText(text: string): string {
	return String(text ?? "").replace(
		/\x1b\[[0-9;?]*[ -/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,
		"",
	);
}

function paintPublishRows(rows: RenderedPublishLine[], width: number, theme: any): string[] {
	const surface = sidebarSurface(theme);
	const w = Math.max(1, width);
	return rows.map((row) => {
		const padded = truncateToWidth(sanitizeTerminalText(row.text), w, "…", true);
		const colored = row.tone && typeof theme?.fg === "function" ? theme.fg(row.tone, padded) : padded;
		return paintSurface(colored, theme, "toolPendingBg", surface?.taskBg);
	});
}

export default function (pi: ExtensionAPI, options?: { autoCloseMs?: number }) {
	const autoCloseMs =
		typeof options?.autoCloseMs === "number" && options.autoCloseMs >= 0
			? options.autoCloseMs
			: AUTO_CLOSE_MS;
	const tracker = createPublishTracker();
	// hidden: sin panel; auto: abierto por un comando y se cierra solo al terminar;
	// pinned: abierto o tocado por la persona, solo se cierra a mano.
	let mode: "hidden" | "auto" | "pinned" = "hidden";
	// Último contexto de Pi recibido: widget, cwd y notificaciones salen siempre de aquí.
	let piCtx: any = null;
	let agentBusy = false;
	let mounted = false;
	let disposed = false;
	let sessionEpoch = 0;
	let interaction = 0;
	let remoteBusy = false;
	let refreshQueued = false;
	let requestWidgetRender: (() => void) | null = null;
	let spinnerTimer: ReturnType<typeof setInterval> | null = null;
	let remotePollTimer: ReturnType<typeof setInterval> | null = null;
	let autoCloseTimer: ReturnType<typeof setTimeout> | null = null;

	function stopSpinner() {
		if (spinnerTimer) {
			clearInterval(spinnerTimer);
			spinnerTimer = null;
		}
	}

	function stopRemotePoll() {
		if (remotePollTimer) {
			clearInterval(remotePollTimer);
			remotePollTimer = null;
		}
	}

	function stopAutoClose() {
		if (autoCloseTimer) {
			clearTimeout(autoCloseTimer);
			autoCloseTimer = null;
		}
	}

	function shouldPollRemote(): boolean {
		if (disposed || mode === "hidden" || !mounted) return false;
		const remote = tracker.getRemoteStatus();
		if (!remote || remote.degraded || remote.provider === "unknown") return false;
		return remote.ci?.state === "running";
	}

	function shouldAutoClose(): boolean {
		if (disposed || mode !== "auto" || agentBusy || remoteBusy) return false;
		return tracker.isFinished() && !tracker.hasErrors() && !shouldPollRemote();
	}

	function unmount(ctx: any) {
		stopSpinner();
		stopRemotePoll();
		stopAutoClose();
		requestWidgetRender = null;
		mounted = false;
		ctx?.ui?.setWidget?.(WIDGET, undefined);
	}

	/**
	 * Único punto que deriva del estado (modo, tracker, turno) el montaje del widget
	 * y los tres temporizadores: spinner, sondeo remoto y cierre automático.
	 */
	function reconcile() {
		if (disposed) return;
		if (mode === "hidden" || (mode === "auto" && !tracker.hasActivity())) {
			// Sin widget no hay temporizadores: los tres solo se arman con el panel montado.
			if (mounted) unmount(piCtx);
			return;
		}
		if (mounted && requestWidgetRender) requestWidgetRender();
		else mount();

		if (!mounted || !tracker.hasRunning() || isReducedMotion()) stopSpinner();
		else if (!spinnerTimer) {
			spinnerTimer = setInterval(() => requestWidgetRender?.(), SPINNER_INTERVAL_MS);
			(spinnerTimer as any)?.unref?.();
		}

		if (!shouldPollRemote()) stopRemotePoll();
		else if (!remotePollTimer) {
			remotePollTimer = setInterval(() => void refreshRemote(), REMOTE_POLL_MS);
			(remotePollTimer as any)?.unref?.();
		}

		if (!shouldAutoClose()) stopAutoClose();
		else if (!autoCloseTimer) {
			const epoch = sessionEpoch;
			autoCloseTimer = setTimeout(() => {
				autoCloseTimer = null;
				if (epoch !== sessionEpoch || !shouldAutoClose()) return;
				mode = "hidden";
				reconcile();
			}, autoCloseMs);
			(autoCloseTimer as any)?.unref?.();
		}
	}

	function pendingRows(): RenderedPublishLine[] {
		const message = piCtx?.cwd ? "● Consultando estado remoto…" : "Sin directorio de trabajo";
		const header: RenderedPublishLine = { text: "Publicación", tone: "accent", action: { kind: "toggle-collapse" } };
		if (!tracker.isCollapsed()) return [header, { text: "  " + message, tone: "muted" }];
		return [{ ...header, text: `Publicación · ${message} · /publish expand` }];
	}

	function mount() {
		mounted = true;
		piCtx?.ui?.setWidget?.(WIDGET, (tui: any, theme: any) => {
			let lastRendered: RenderedPublishLine[] = [];
			requestWidgetRender = () => tui?.requestRender?.();
			return {
				render(width: number): string[] {
					if (mode === "hidden") {
						lastRendered = [];
						return [];
					}
					lastRendered = renderPublishPanel(tracker, Date.now(), { width, reducedMotion: isReducedMotion() }) ?? pendingRows();
					return paintPublishRows(lastRendered, width, theme);
				},
				handleMouse(event: any) {
					if (event?.button !== "left") return undefined;
					const row = typeof event.y === "number" ? event.y : -1;
					const action = lastRendered[row]?.action;
					if (!action) return undefined;
					if (event.type === "click" && action.kind === "toggle-collapse") {
						mode = "pinned";
						interaction++;
						tracker.toggleCollapsed();
						reconcile();
						return { handled: true, render: false };
					}
					if (event.type === "press" || event.type === "release") {
						return { handled: true, render: false };
					}
					return undefined;
				},
				invalidate() {},
			};
		});
	}

	/** Consulta gh/glab; una sola en vuelo, las peticiones intermedias se funden en una. */
	async function refreshRemote() {
		if (disposed || !piCtx?.cwd) return;
		if (remoteBusy) {
			refreshQueued = true;
			return;
		}
		const epoch = sessionEpoch;
		remoteBusy = true;
		let applied = false;
		try {
			const status = await fetchRemotePublishStatus((cmd, args, opts) => pi.exec(cmd, args, opts), String(piCtx.cwd));
			if (disposed || epoch !== sessionEpoch) return;
			tracker.applyRemoteStatus(status);
			reconcile();
			applied = true;
			return true;
		} finally {
			remoteBusy = false;
			if (refreshQueued && !disposed) {
				// queueMicrotask y no await: el llamador no espera a la consulta encolada (H-08).
				queueMicrotask(() => {
					refreshQueued = false;
					void refreshRemote();
				});
			} else {
				refreshQueued = false;
				if (applied && !disposed && epoch === sessionEpoch) reconcile();
			}
		}
	}

	async function handlePublishCommand(args: any, ctx: any) {
		const current = ++interaction;
		const epoch = sessionEpoch;
		piCtx = ctx;
		const sub = String(args ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
		const notify = (msg: string) => ctx?.ui?.notify?.(msg, "info");

		if (sub === "clear" || sub === "reset") {
			tracker.reset();
			mode = "hidden";
			reconcile();
			notify("Panel de publicación limpiado");
		} else if (sub === "collapse") {
			if (mode !== "hidden") mode = "pinned";
			tracker.setCollapsed(true);
			reconcile();
			notify("Panel de publicación colapsado");
		} else if (sub === "expand" || sub === "refresh" || sub === "status" || mode === "hidden") {
			mode = "pinned";
			if (sub === "expand") tracker.setCollapsed(false);
			reconcile();
			const isCurrent = () => !disposed && epoch === sessionEpoch && current === interaction;
			const finish = async () => {
				const needsRefresh = sub !== "expand" || !tracker.getRemoteStatus();
				if (needsRefresh && !(await refreshRemote())) return;
				if (!isCurrent()) return;
				if (sub === "expand") notify("Panel de publicación expandido");
				else if (sub === "refresh" || sub === "status") notify("Estado de publicación actualizado");
				else notify("Panel de publicación visible");
			};
			// La TUI espera al handler antes de despachar el siguiente comando.
			if (ctx.mode !== "tui") return finish();
			void finish().catch(() => {
				if (!isCurrent()) return;
				try {
					ctx?.ui?.notify?.("No se pudo consultar el estado de publicación", "warning");
				} catch {
					// Sin await que lo recoja, un fallo aquí sería un rechazo sin capturar.
				}
			});
		} else {
			mode = "hidden";
			reconcile();
			notify("Panel de publicación oculto");
		}
	}

	const commandDesc = "Panel en vivo de publicación Git/GitHub/GitLab (/publish [refresh|expand|collapse|clear])";
	pi.registerCommand("publish", {
		description: commandDesc,
		handler: handlePublishCommand,
	});
	pi.registerCommand("release", {
		description: "Alias de /publish para ver el estado de publicación en GitHub o GitLab",
		handler: handlePublishCommand,
	});

	pi.on("session_start", async (_event: any, ctx: any) => {
		piCtx = ctx;
		disposed = false;
		sessionEpoch++;
		agentBusy = false;
		tracker.reset();
		mode = "hidden";
		reconcile();
	});

	pi.on("agent_start", async (_event: any, ctx: any) => {
		piCtx = ctx;
		agentBusy = true;
		// Un turno nuevo durante la cuenta atrás cierra el panel de inmediato.
		if (autoCloseTimer) mode = "hidden";
		reconcile();
	});

	pi.on("tool_execution_start", async (event: ToolExecutionStartEvent, ctx: any) => {
		agentBusy = true;
		if (disposed || event.toolName !== "bash") return;
		const cmd = String(event.args?.command ?? "");
		if (mode === "hidden" && tracker.isFinished() && classifyPublishCommand(cmd)) {
			tracker.reset();
		}
		if (!tracker.recordCommandStart(event.toolCallId, cmd)) return;
		piCtx = ctx;
		if (mode === "hidden") mode = "auto";
		reconcile();
	});

	pi.on("tool_execution_end", async (event: ToolExecutionEndEvent, ctx: any) => {
		if (disposed || event.toolName !== "bash") return;
		piCtx = ctx;
		if (!tracker.recordCommandFinish(event.toolCallId, event.isError, event.result)) return;
		reconcile();
		await refreshRemote();
	});

	pi.on("agent_end", async (_event: any, ctx: any) => {
		piCtx = ctx;
		agentBusy = false;
		reconcile();
	});

	pi.on("session_shutdown", async (_event: any, ctx: any) => {
		disposed = true;
		sessionEpoch++;
		unmount(ctx);
		mode = "hidden";
		agentBusy = false;
		refreshQueued = false;
		piCtx = null;
		tracker.reset();
	});
}
