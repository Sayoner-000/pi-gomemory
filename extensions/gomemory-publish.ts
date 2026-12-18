// Panel en vivo de publicación y guardado Git/GitHub/GitLab para Pi (HCD-137).
// Inspirado en /tasks (extensions/gomemory-tasks.ts): barra de progreso ━─,
// pasos con spinner/estado/duración, colapsable al terminar, activación automática
// ante comandos Git/GitHub/GitLab y consulta real vía gh/glab con degradación limpia.

import { truncateToWidth } from "@earendil-works/pi-tui";
import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { paintSurface, sidebarSurface } from "./lib/gomemory-render.ts";

export type PublishStepId = "commit" | "push" | "pr_mr" | "ci" | "release";
export type RemoteProvider = "github" | "gitlab" | "unknown";

export interface ClassifiedPublishCommand {
	step: PublishStepId;
	providerHint: Exclude<RemoteProvider, "unknown"> | null;
	label: string;
}

export interface RemoteRepoInfo {
	provider: RemoteProvider;
	host: string;
	repo: string;
}

const STEP_PRIORITY: Record<PublishStepId, number> = {
	commit: 1,
	push: 2,
	pr_mr: 3,
	ci: 4,
	release: 5,
};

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
	const gitMatch = seg.match(/^git(?:\s+(?:-[Cc]\s+\S+|--git-dir(?:=\S+|\s+\S+)|--work-tree(?:=\S+|\s+\S+)|-c\s+\S+))*\s+([a-z-]+)(?:\s|$)/);
	if (gitMatch) {
		const sub = gitMatch[1];
		if (sub === "commit") return { step: "commit", providerHint: null, label: "git commit" };
		if (sub === "push") return { step: "push", providerHint: null, label: "git push" };
		if (sub === "tag") {
			// Solo cuenta como paso de release si crea/borra un tag, no un simple listado `git tag -l`.
			if (/\s-(?:l|--list)\b/.test(seg) || /^git\s+tag\s*$/.test(seg)) return null;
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
			if (["create", "upload", "edit", "view", "delete"].includes(action)) {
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
			if (["create", "upload", "view", "delete"].includes(action)) {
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
		if (!best || STEP_PRIORITY[hit.step] >= STEP_PRIORITY[best.step]) {
			best = hit;
		}
	}
	return best;
}

/**
 * Detecta proveedor (github/gitlab/unknown), host y slug org/repo a partir de una URL remota Git.
 */
export function detectRemoteProvider(remoteUrl: string): RemoteRepoInfo {
	const raw = String(remoteUrl ?? "").trim();
	if (!raw) return { provider: "unknown", host: "", repo: "" };

	let host = "";
	let path = "";

	// SCP-like SSH: git@github.com:org/repo.git
	const scp = raw.match(/^(?:[^@/\s]+@)?([^:/\s]+):(.+)$/);
	if (scp && !raw.includes("://")) {
		host = scp[1].toLowerCase();
		path = scp[2];
	} else {
		try {
			const u = new URL(raw);
			host = u.hostname.toLowerCase();
			path = u.pathname.replace(/^\/+/, "");
		} catch {
			return { provider: "unknown", host: "", repo: "" };
		}
	}

	const repo = path.replace(/\.git$/i, "").replace(/\/+$/, "");
	let provider: RemoteProvider = "unknown";
	if (host === "github.com" || host.endsWith(".github.com")) {
		provider = "github";
	} else if (host === "gitlab.com" || host.endsWith(".gitlab.com")) {
		provider = "gitlab";
	}

	return { provider, host, repo };
}

export type CiState = "running" | "success" | "failure" | "none";
export type PrState = "open" | "draft" | "merged" | "closed" | "none";

export interface CiSummary {
	state: CiState;
	passed: number;
	failed: number;
	pending: number;
	total: number;
	label: string;
	url?: string;
}

export interface RemotePublishStatus {
	provider: RemoteProvider;
	host: string;
	repo: string;
	branch: string;
	prNumber?: string;
	prTitle?: string;
	prState: PrState;
	prUrl?: string;
	ci: CiSummary | null;
	degraded: boolean;
	degradedReason: string;
	checkedAt: number;
}

export type ExecResult = { code: number; stdout?: string; stderr?: string };
export type ExecFn = (
	cmd: string,
	args: string[],
	opts?: { cwd?: string; timeout?: number },
) => Promise<ExecResult>;

const AUTH_ERROR_RE = /(not logged|auth login|authentication|unauthorized|401|bad credentials|no token|gh_token|gitlab_token)/i;
const NOT_FOUND_CLI_RE = /(enoent|command not found|not recognized|no such file)/i;

function summarizeGitHubChecks(checks: any[]): CiSummary {
	if (!Array.isArray(checks) || checks.length === 0) {
		return { state: "none", passed: 0, failed: 0, pending: 0, total: 0, label: "sin checks" };
	}
	let passed = 0;
	let failed = 0;
	let pending = 0;
	for (const c of checks) {
		if (!c || typeof c !== "object") continue;
		// CheckRun usa status/conclusion; StatusContext usa state.
		if (typeof c.status === "string") {
			const status = c.status.toUpperCase();
			const conclusion = String(c.conclusion ?? "").toUpperCase();
			if (status !== "COMPLETED") {
				pending++;
			} else if (["SUCCESS", "NEUTRAL", "SKIPPED"].includes(conclusion)) {
				passed++;
			} else {
				failed++;
			}
			continue;
		}
		const state = String(c.state ?? "").toUpperCase();
		if (state === "SUCCESS") passed++;
		else if (["FAILURE", "ERROR", "TIMED_OUT", "CANCELLED", "ACTION_REQUIRED"].includes(state)) failed++;
		else pending++;
	}
	const total = passed + failed + pending;
	if (total === 0) {
		return { state: "none", passed: 0, failed: 0, pending: 0, total: 0, label: "sin checks" };
	}
	let state: CiState = "success";
	if (failed > 0) state = "failure";
	else if (pending > 0) state = "running";
	const parts = [`${passed}/${total}`];
	if (failed > 0) parts.push(`${failed} fallido${failed === 1 ? "" : "s"}`);
	else if (pending > 0) parts.push(`${pending} en curso`);
	else parts.push("verdes");
	return { state, passed, failed, pending, total, label: parts.join(" · ") };
}

export function parseGitHubPrView(stdout: string): {
	prNumber?: string;
	prTitle?: string;
	prState: PrState;
	prUrl?: string;
	ci: CiSummary | null;
} | null {
	let data: any;
	try {
		data = JSON.parse(String(stdout ?? ""));
	} catch {
		return null;
	}
	if (!data || typeof data !== "object" || data.number == null) return null;
	const rawState = String(data.state ?? "").toUpperCase();
	let prState: PrState = "none";
	if (rawState === "MERGED") prState = "merged";
	else if (rawState === "CLOSED") prState = "closed";
	else if (rawState === "OPEN") prState = data.isDraft ? "draft" : "open";
	return {
		prNumber: `#${data.number}`,
		prTitle: typeof data.title === "string" ? data.title : undefined,
		prState,
		prUrl: typeof data.url === "string" ? data.url : undefined,
		ci: summarizeGitHubChecks(data.statusCheckRollup),
	};
}

export function parseGitHubRunList(stdout: string): CiSummary | null {
	let list: any;
	try {
		list = JSON.parse(String(stdout ?? ""));
	} catch {
		return null;
	}
	if (!Array.isArray(list) || list.length === 0) return null;
	const run = list[0];
	if (!run || typeof run !== "object") return null;
	const status = String(run.status ?? "").toLowerCase();
	const conclusion = String(run.conclusion ?? "").toLowerCase();
	const name = typeof run.name === "string" && run.name ? run.name : "workflow";
	const url = typeof run.url === "string" ? run.url : undefined;
	if (status !== "completed") {
		return { state: "running", passed: 0, failed: 0, pending: 1, total: 1, label: `${name} (${status || "running"})`, url };
	}
	if (conclusion === "success" || conclusion === "neutral" || conclusion === "skipped") {
		return { state: "success", passed: 1, failed: 0, pending: 0, total: 1, label: `${name} ✓`, url };
	}
	return { state: "failure", passed: 0, failed: 1, pending: 0, total: 1, label: `${name} (${conclusion || "failed"})`, url };
}

function mapGitLabPipeline(pipeline: any): CiSummary | null {
	if (!pipeline || typeof pipeline !== "object" || !pipeline.status) return null;
	const status = String(pipeline.status).toLowerCase();
	const url = typeof pipeline.web_url === "string" ? pipeline.web_url : undefined;
	if (["running", "pending", "created", "waiting_for_resource", "preparing", "scheduled"].includes(status)) {
		return { state: "running", passed: 0, failed: 0, pending: 1, total: 1, label: `pipeline ${status}`, url };
	}
	if (status === "success") {
		return { state: "success", passed: 1, failed: 0, pending: 0, total: 1, label: "pipeline success", url };
	}
	if (["failed", "canceled", "cancelled"].includes(status)) {
		return { state: "failure", passed: 0, failed: 1, pending: 0, total: 1, label: `pipeline ${status}`, url };
	}
	return { state: "none", passed: 0, failed: 0, pending: 0, total: 0, label: `pipeline ${status}`, url };
}

export function parseGitLabMrView(stdout: string): {
	prNumber?: string;
	prTitle?: string;
	prState: PrState;
	prUrl?: string;
	ci: CiSummary | null;
} | null {
	let data: any;
	try {
		data = JSON.parse(String(stdout ?? ""));
	} catch {
		return null;
	}
	if (Array.isArray(data)) data = data[0];
	if (!data || typeof data !== "object" || data.iid == null) return null;
	const rawState = String(data.state ?? "").toLowerCase();
	let prState: PrState = "none";
	if (rawState === "merged") prState = "merged";
	else if (rawState === "closed") prState = "closed";
	else if (rawState === "opened") prState = data.draft || data.work_in_progress ? "draft" : "open";
	return {
		prNumber: `!${data.iid}`,
		prTitle: typeof data.title === "string" ? data.title : undefined,
		prState,
		prUrl: typeof data.web_url === "string" ? data.web_url : undefined,
		ci: mapGitLabPipeline(data.head_pipeline ?? data.pipeline),
	};
}

const NO_PR_MR_RE = /(no pull requests? found|no open merge requests?|no merge requests? found|could not find any merge request)/i;

function classifyCliFailure(cli: "gh" | "glab", errOrRes: any, allowNoPrMr = false): string | null {
	const code = errOrRes?.code;
	const msg = `${errOrRes?.message ?? ""} ${errOrRes?.stderr ?? ""} ${errOrRes?.stdout ?? ""}`;
	if (code === "ENOENT" || code === 127 || NOT_FOUND_CLI_RE.test(msg)) {
		return `${cli} no disponible`;
	}
	if (AUTH_ERROR_RE.test(msg)) {
		return `${cli} sin sesión`;
	}
	if (allowNoPrMr && !errOrRes?.message && NO_PR_MR_RE.test(msg)) {
		return null;
	}
	if (code !== 0 || errOrRes?.message) {
		return `${cli} sin estado (fallo no clasificado)`;
	}
	return null;
}

async function safeExec(exec: ExecFn, cmd: string, args: string[], cwd: string, timeout = 5000): Promise<{ res: ExecResult | null; err: any }> {
	try {
		const res = await exec(cmd, args, { cwd, timeout });
		return { res, err: null };
	} catch (err) {
		return { res: null, err };
	}
}

/**
 * Consulta rama, remoto y estado real de PR/MR y CI en GitHub (`gh`) o GitLab (`glab`).
 * Nunca lanza excepciones: ante CLI ausente o sin sesión devuelve `degraded: true`.
 */
export async function fetchRemotePublishStatus(exec: ExecFn, cwd: string, now = Date.now()): Promise<RemotePublishStatus> {
	const base: RemotePublishStatus = {
		provider: "unknown",
		host: "",
		repo: "",
		branch: "",
		prState: "none",
		ci: null,
		degraded: false,
		degradedReason: "",
		checkedAt: now,
	};

	const branchRes = await safeExec(exec, "git", ["rev-parse", "--abbrev-ref", "HEAD"], cwd, 3000);
	if (branchRes.res?.code === 0) {
		base.branch = String(branchRes.res.stdout ?? "").trim();
	}

	const remoteRes = await safeExec(exec, "git", ["remote", "get-url", "origin"], cwd, 3000);
	if (remoteRes.res?.code === 0) {
		const info = detectRemoteProvider(String(remoteRes.res.stdout ?? ""));
		base.provider = info.provider;
		base.host = info.host;
		base.repo = info.repo;
	}

	if (base.provider === "github") {
		const prCall = await safeExec(
			exec,
			"gh",
			["pr", "view", "--json", "number,title,state,isDraft,url,statusCheckRollup"],
			cwd,
			6000,
		);
		const failReason = classifyCliFailure("gh", prCall.err ?? prCall.res, true);
		if (failReason) {
			base.degraded = true;
			base.degradedReason = failReason;
			return base;
		}
		if (prCall.res?.code === 0) {
			const pr = parseGitHubPrView(prCall.res.stdout ?? "");
			if (pr) {
				base.prNumber = pr.prNumber;
				base.prTitle = pr.prTitle;
				base.prState = pr.prState;
				base.prUrl = pr.prUrl;
				base.ci = pr.ci;
				return base;
			}
		}
		if (base.branch && base.branch !== "HEAD") {
			const runCall = await safeExec(
				exec,
				"gh",
				["run", "list", "--branch", base.branch, "--limit", "1", "--json", "databaseId,name,status,conclusion,url"],
				cwd,
				6000,
			);
			const runFail = classifyCliFailure("gh", runCall.err ?? runCall.res);
			if (runFail) {
				base.degraded = true;
				base.degradedReason = runFail;
				return base;
			}
			if (runCall.res?.code === 0) {
				base.ci = parseGitHubRunList(runCall.res.stdout ?? "");
			}
		}
		return base;
	}

	if (base.provider === "gitlab") {
		const mrCall = await safeExec(exec, "glab", ["mr", "view", "-F", "json"], cwd, 6000);
		const failReason = classifyCliFailure("glab", mrCall.err ?? mrCall.res, true);
		if (failReason) {
			base.degraded = true;
			base.degradedReason = failReason;
			return base;
		}
		if (mrCall.res?.code === 0) {
			const mr = parseGitLabMrView(mrCall.res.stdout ?? "");
			if (mr) {
				base.prNumber = mr.prNumber;
				base.prTitle = mr.prTitle;
				base.prState = mr.prState;
				base.prUrl = mr.prUrl;
				base.ci = mr.ci;
				return base;
			}
		}
		const ciCall = await safeExec(exec, "glab", ["ci", "get", "-F", "json"], cwd, 6000);
		const ciFail = classifyCliFailure("glab", ciCall.err ?? ciCall.res);
		if (ciFail) {
			base.degraded = true;
			base.degradedReason = ciFail;
			return base;
		}
		if (ciCall.res?.code === 0) {
			try {
				base.ci = mapGitLabPipeline(JSON.parse(ciCall.res.stdout ?? ""));
			} catch {
				// salida no JSON: degradación silenciosa sin romper el panel
			}
		}
		return base;
	}

	return base;
}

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

const STEP_ORDER: PublishStepId[] = ["commit", "push", "pr_mr", "ci", "release"];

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
	const last = lines[lines.length - 1];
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
			let tracked = callId ? inFlight.get(callId) : undefined;
			if (!tracked) {
				// Solo el caso sin id de H-03: un único paso en vuelo y ningún id que contradiga.
				// Nunca adivinar ante un id ajeno: eso cerraría el paso equivocado.
				if (callId || inFlight.size !== 1) return false;
				const only = [...inFlight.entries()][0];
				tracked = only[1];
				inFlight.delete(only[0]);
			} else {
				inFlight.delete(callId);
			}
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
			if (remoteStatus) return remoteStatus;
			if (providerHint) {
				return {
					provider: providerHint,
					host: "",
					repo: "",
					branch: "",
					prState: "none",
					ci: null,
					degraded: false,
					degradedReason: "",
					checkedAt: 0,
				};
			}
			return null;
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
	const provider: RemoteProvider = remote?.provider ?? "unknown";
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
				`${glyph} Publicación · ${fullContext} · ${progressText}${ciHint} · click para expandir · /publish expand`,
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
			joinParts(`Publicación · ${fullContext}`, bar, finished ? "click para colapsar · /publish collapse" : ""),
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

	const nameColWidth = steps.reduce((max, s) => Math.max(max, stepDisplayName(s.id, provider).length), 8);

	for (const st of steps) {
		const vis = stepVisual(st.status, now, reduced);
		const name = stepDisplayName(st.id, provider).padEnd(nameColWidth);
		const dur =
			st.status === "running" && st.startedAt !== undefined
				? `  ${formatDurationMs(now - st.startedAt)}`
				: st.durationMs !== undefined
					? `  ${formatDurationMs(st.durationMs)}`
					: "";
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
			text: `  ◇ ${remote.degradedReason} (modo local)`,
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
		const clipped = truncateToWidth(sanitizeTerminalText(row.text), w);
		const colored = row.tone && typeof theme?.fg === "function" ? theme.fg(row.tone, clipped) : clipped;
		return paintSurface(colored, theme, "toolPendingBg", surface?.taskBg);
	});
}

export default function (pi: ExtensionAPI, options?: { autoCloseMs?: number }) {
	const autoCloseMs =
		typeof options?.autoCloseMs === "number" && options.autoCloseMs >= 0
			? options.autoCloseMs
			: AUTO_CLOSE_MS;
	const tracker = createPublishTracker();
	let visible = false;
	let pinned = false;
	let agentBusy = false;
	let mounted = false;
	let disposed = false;
	let sessionEpoch = 0;
	let remoteBusy = false;
	let pendingCtx: any = null;
	let pollCtx: any = null;
	let autoCloseCtx: any = null;
	let seqCounter = 0;
	let requestWidgetRender: (() => void) | null = null;
	let spinnerTimer: ReturnType<typeof setInterval> | null = null;
	let remotePollTimer: ReturnType<typeof setInterval> | null = null;
	let autoCloseTimer: ReturnType<typeof setTimeout> | null = null;

	function callIdOf(event: any): string {
		const id = event?.toolCallId ?? event?.id;
		if (typeof id === "string" && id) return id;
		seqCounter++;
		return `pub-call-${seqCounter}`;
	}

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
		autoCloseCtx = null;
	}

	function shouldAutoClose(): boolean {
		if (disposed || !visible || pinned || agentBusy || remoteBusy) return false;
		if (!tracker.isFinished() || tracker.hasErrors()) return false;
		if (shouldPollRemote()) return false;
		return true;
	}

	function syncAutoClose(ctx?: any) {
		if (!shouldAutoClose()) {
			stopAutoClose();
			return;
		}
		if (ctx) autoCloseCtx = ctx;
		if (!autoCloseCtx || autoCloseTimer) return;
		const epoch = sessionEpoch;
		autoCloseTimer = setTimeout(() => {
			autoCloseTimer = null;
			const targetCtx = autoCloseCtx;
			autoCloseCtx = null;
			if (disposed || epoch !== sessionEpoch || !shouldAutoClose()) return;
			visible = false;
			syncWidget(targetCtx);
		}, autoCloseMs);
		(autoCloseTimer as any)?.unref?.();
	}

	function syncSpinner() {
		if (!disposed && visible && mounted && tracker.hasRunning() && !isReducedMotion()) {
			if (!spinnerTimer) {
				spinnerTimer = setInterval(() => {
					requestWidgetRender?.();
				}, SPINNER_INTERVAL_MS);
				(spinnerTimer as any)?.unref?.();
			}
		} else {
			stopSpinner();
		}
	}

	function shouldPollRemote(): boolean {
		if (disposed || !visible || !mounted) return false;
		const remote = tracker.getRemoteStatus();
		if (!remote || remote.degraded || remote.provider === "unknown") return false;
		return remote.ci?.state === "running";
	}

	function syncRemotePoll(ctx?: any) {
		if (ctx) pollCtx = ctx;
		if (shouldPollRemote() && pollCtx) {
			if (!remotePollTimer) {
				remotePollTimer = setInterval(() => {
					if (pollCtx) void refreshRemote(pollCtx);
				}, REMOTE_POLL_MS);
				(remotePollTimer as any)?.unref?.();
			}
		} else {
			stopRemotePoll();
		}
	}

	function syncWidget(ctx: any) {
		if (disposed) return;
		const hasView = Boolean(visible && tracker.hasActivity());
		if (!hasView) {
			mounted = false;
			requestWidgetRender = null;
			stopSpinner();
			stopRemotePoll();
			stopAutoClose();
			ctx?.ui?.setWidget?.(WIDGET, undefined);
			return;
		}
		if (mounted && requestWidgetRender) {
			syncSpinner();
			syncRemotePoll(ctx);
			requestWidgetRender();
			return;
		}
		mounted = true;
		ctx?.ui?.setWidget?.(WIDGET, (tui: any, theme: any) => {
			let lastRendered: RenderedPublishLine[] = [];
			requestWidgetRender = () => tui?.requestRender?.();
			return {
				render(width: number): string[] {
					if (!visible) {
						lastRendered = [];
						return [];
					}
					lastRendered = renderPublishPanel(tracker, Date.now(), { width, reducedMotion: isReducedMotion() }) ?? [];
					return paintPublishRows(lastRendered, width, theme);
				},
				handleMouse(event: any) {
					if (event?.button !== "left") return undefined;
					const row = typeof event.y === "number" ? event.y : -1;
					const action = lastRendered[row]?.action;
					if (!action) return undefined;
					if (event.type === "click" && action.kind === "toggle-collapse") {
						pinned = true;
						stopAutoClose();
						tracker.toggleCollapsed();
						tui?.requestRender?.();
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
		syncSpinner();
		syncRemotePoll(ctx);
	}

	async function refreshRemote(ctx: any) {
		if (disposed || !ctx?.cwd) return;
		if (remoteBusy) {
			pendingCtx = ctx;
			return;
		}
		const epoch = sessionEpoch;
		remoteBusy = true;
		let finishedNormally = false;
		try {
			const exec: ExecFn = (cmd, args, opts) => pi.exec(cmd, args, opts);
			const status = await fetchRemotePublishStatus(exec, String(ctx.cwd));
			if (disposed || epoch !== sessionEpoch) return;
			tracker.applyRemoteStatus(status);
			syncWidget(ctx);
			finishedNormally = true;
		} finally {
			remoteBusy = false;
			if (!disposed && pendingCtx) {
				const next = pendingCtx;
				pendingCtx = null;
				queueMicrotask(() => {
					void refreshRemote(next);
				});
			} else {
				pendingCtx = null;
				if (finishedNormally && !disposed && epoch === sessionEpoch) {
					syncAutoClose(ctx);
				}
			}
		}
	}

	async function handlePublishCommand(args: any, ctx: any) {
		const sub = String(args ?? "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";

		if (sub === "clear" || sub === "reset") {
			pinned = false;
			stopAutoClose();
			tracker.reset();
			visible = false;
			syncWidget(ctx);
			ctx?.ui?.notify?.("Panel de publicación limpiado", "info");
			return;
		}

		if (sub === "collapse") {
			pinned = true;
			stopAutoClose();
			tracker.setCollapsed(true);
			syncWidget(ctx);
			ctx?.ui?.notify?.("Panel de publicación colapsado", "info");
			return;
		}

		if (sub === "expand") {
			pinned = true;
			stopAutoClose();
			visible = true;
			tracker.setCollapsed(false);
			if (!tracker.getRemoteStatus()) await refreshRemote(ctx);
			else syncWidget(ctx);
			ctx?.ui?.notify?.("Panel de publicación expandido", "info");
			return;
		}

		if (sub === "refresh" || sub === "status") {
			pinned = true;
			stopAutoClose();
			visible = true;
			await refreshRemote(ctx);
			ctx?.ui?.notify?.("Estado de publicación actualizado", "info");
			return;
		}

		visible = !visible;
		if (visible) {
			pinned = true;
			stopAutoClose();
			await refreshRemote(ctx);
			ctx?.ui?.notify?.("Panel de publicación visible", "info");
		} else {
			pinned = false;
			stopAutoClose();
			syncWidget(ctx);
			ctx?.ui?.notify?.("Panel de publicación oculto", "info");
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

	pi.on("session_start", async () => {
		disposed = false;
		sessionEpoch++;
		stopAutoClose();
		pinned = false;
		agentBusy = false;
		tracker.reset();
		visible = false;
	});

	pi.on("agent_start", async (_event: any, ctx: any) => {
		agentBusy = true;
		if (autoCloseTimer && !pinned) {
			stopAutoClose();
			visible = false;
			syncWidget(ctx);
		}
	});

	pi.on("tool_execution_start", async (event: any, ctx: any) => {
		agentBusy = true;
		if (disposed || event?.toolName !== "bash") return;
		const cmd = String(event?.args?.command ?? event?.input?.command ?? "");
		if (!visible && tracker.isFinished() && classifyPublishCommand(cmd)) {
			tracker.reset();
		}
		const step = tracker.recordCommandStart(callIdOf(event), cmd);
		if (!step) return;
		stopAutoClose();
		if (!visible) pinned = false;
		visible = true;
		syncWidget(ctx);
	});

	pi.on("tool_execution_end", async (event: any, ctx: any) => {
		if (disposed || event?.toolName !== "bash") return;
		const rawId = event?.toolCallId ?? event?.id;
		const id = typeof rawId === "string" ? rawId : "";
		if (!tracker.recordCommandFinish(id, Boolean(event?.isError), event?.result)) return;
		syncWidget(ctx);
		await refreshRemote(ctx);
	});

	pi.on("agent_end", async (_event: any, ctx: any) => {
		agentBusy = false;
		syncAutoClose(ctx);
	});

	pi.on("session_shutdown", async (_event: any, ctx: any) => {
		disposed = true;
		sessionEpoch++;
		stopSpinner();
		stopRemotePoll();
		stopAutoClose();
		pinned = false;
		agentBusy = false;
		mounted = false;
		requestWidgetRender = null;
		pendingCtx = null;
		pollCtx = null;
		tracker.reset();
		visible = false;
		ctx?.ui?.setWidget?.(WIDGET, undefined);
	});
}
