// Estado remoto del panel de publicación (HCD-137, extraído en HCD-140): proveedor del
// remoto Git y consulta real de PR/MR y CI vía gh (GitHub) o glab (GitLab), con
// degradación limpia cuando la CLI falta o no tiene sesión.

import type { ExecResult } from "@earendil-works/pi-coding-agent";

export type RemoteProvider = "github" | "gitlab" | "unknown";

export interface RemoteRepoInfo {
	provider: RemoteProvider;
	host: string;
	repo: string;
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
	label: string;
}

export interface RemotePublishStatus {
	provider: RemoteProvider;
	repo: string;
	branch: string;
	prNumber?: string;
	prState: PrState;
	prUrl?: string;
	ci: CiSummary | null;
	degraded: boolean;
	degradedReason: string;
	checkedAt: number;
}

export type ExecFn = (
	cmd: string,
	args: string[],
	opts?: { cwd?: string; timeout?: number },
) => Promise<ExecResult>;

const AUTH_ERROR_RE = /(not logged|auth login|authentication|unauthorized|401|bad credentials|no token|gh_token|gitlab_token)/i;
const NOT_FOUND_CLI_RE = /(enoent|command not found|not recognized|no such file)/i;

function summarizeGitHubChecks(checks: any[]): CiSummary {
	const none: CiSummary = { state: "none", label: "sin checks" };
	if (!Array.isArray(checks)) return none;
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
	if (total === 0) return none;
	let state: CiState = "success";
	if (failed > 0) state = "failure";
	else if (pending > 0) state = "running";
	const parts = [`${passed}/${total}`];
	if (failed > 0) parts.push(`${failed} fallido${failed === 1 ? "" : "s"}`);
	else if (pending > 0) parts.push(`${pending} en curso`);
	else parts.push("verdes");
	return { state, label: parts.join(" · ") };
}

/** Estado de la PR (GitHub) o MR (GitLab) de la rama actual, común a ambos proveedores. */
export interface PrSnapshot {
	prNumber: string;
	prState: PrState;
	prUrl?: string;
	ci: CiSummary | null;
}

export function parseGitHubPrView(stdout: string): PrSnapshot | null {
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
	if (status !== "completed") return { state: "running", label: `${name} (${status || "running"})` };
	if (["success", "neutral", "skipped"].includes(conclusion)) return { state: "success", label: `${name} ✓` };
	return { state: "failure", label: `${name} (${conclusion || "failed"})` };
}

function mapGitLabPipeline(pipeline: any): CiSummary | null {
	if (!pipeline || typeof pipeline !== "object" || !pipeline.status) return null;
	const status = String(pipeline.status).toLowerCase();
	const label = `pipeline ${status}`;
	if (["running", "pending", "created", "waiting_for_resource", "preparing", "scheduled"].includes(status)) {
		return { state: "running", label };
	}
	if (status === "success") return { state: "success", label };
	if (["failed", "canceled", "cancelled"].includes(status)) return { state: "failure", label };
	return { state: "none", label };
}

export function parseGitLabMrView(stdout: string): PrSnapshot | null {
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

function parseGitLabCiGet(stdout: string): CiSummary | null {
	try {
		return mapGitLabPipeline(JSON.parse(stdout));
	} catch {
		return null; // salida no JSON: degradación silenciosa sin romper el panel
	}
}

/** Lo único que cambia entre GitHub y GitLab: la CLI, sus argumentos y cómo leer su salida. */
interface ProviderClient {
	cli: "gh" | "glab";
	prArgs: string[];
	parsePr(stdout: string): PrSnapshot | null;
	/** Argumentos para consultar la CI sin PR/MR, o null si no hay nada que consultar. */
	ciArgs(branch: string): string[] | null;
	parseCi(stdout: string): CiSummary | null;
}

const PROVIDER_CLIENTS: Record<Exclude<RemoteProvider, "unknown">, ProviderClient> = {
	github: {
		cli: "gh",
		prArgs: ["pr", "view", "--json", "number,title,state,isDraft,url,statusCheckRollup"],
		parsePr: parseGitHubPrView,
		ciArgs: (branch) =>
			branch && branch !== "HEAD"
				? ["run", "list", "--branch", branch, "--limit", "1", "--json", "databaseId,name,status,conclusion,url"]
				: null,
		parseCi: parseGitHubRunList,
	},
	gitlab: {
		cli: "glab",
		prArgs: ["mr", "view", "-F", "json"],
		parsePr: parseGitLabMrView,
		ciArgs: () => ["ci", "get", "-F", "json"],
		parseCi: parseGitLabCiGet,
	},
};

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
		base.repo = info.repo;
	}

	if (base.provider === "unknown") return base;
	const client = PROVIDER_CLIENTS[base.provider];
	const degrade = (reason: string) => Object.assign(base, { degraded: true, degradedReason: reason });

	const prCall = await safeExec(exec, client.cli, client.prArgs, cwd, 6000);
	const prFail = classifyCliFailure(client.cli, prCall.err ?? prCall.res, true);
	if (prFail) return degrade(prFail);
	const pr = prCall.res?.code === 0 ? client.parsePr(prCall.res.stdout ?? "") : null;
	if (pr) return Object.assign(base, pr);

	// Sin PR/MR: estado de la última CI de la rama.
	const ciArgs = client.ciArgs(base.branch);
	if (!ciArgs) return base;
	const ciCall = await safeExec(exec, client.cli, ciArgs, cwd, 6000);
	const ciFail = classifyCliFailure(client.cli, ciCall.err ?? ciCall.res);
	if (ciFail) return degrade(ciFail);
	if (ciCall.res?.code === 0) base.ci = client.parseCi(ciCall.res.stdout ?? "");
	return base;
}
