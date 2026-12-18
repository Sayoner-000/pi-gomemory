import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "@earendil-works/pi-tui") {
			return {
				shortCircuit: true,
				url: "data:text/javascript,export function truncateToWidth(s){return s;}",
			};
		}
		return nextResolve(specifier, context);
	},
});

const publishMod = await import("../extensions/gomemory-publish.ts");

test("T1: classifyPublishCommand detecta commit, push, pr_mr, ci y release", () => {
	const { classifyPublishCommand } = publishMod;
	assert.deepEqual(classifyPublishCommand("git commit -m 'feat: panel'"), {
		step: "commit",
		providerHint: null,
		label: "git commit",
	});
	assert.deepEqual(classifyPublishCommand("git add . && git commit -m 'fix'"), {
		step: "commit",
		providerHint: null,
		label: "git commit",
	});
	assert.deepEqual(classifyPublishCommand("git push -u origin feature/publish-panel"), {
		step: "push",
		providerHint: null,
		label: "git push",
	});
	assert.deepEqual(classifyPublishCommand("gh pr create --fill"), {
		step: "pr_mr",
		providerHint: "github",
		label: "gh pr create",
	});
	assert.deepEqual(classifyPublishCommand("glab mr merge 42 --squash"), {
		step: "pr_mr",
		providerHint: "gitlab",
		label: "glab mr merge",
	});
	assert.deepEqual(classifyPublishCommand("gh pr checks --watch"), {
		step: "ci",
		providerHint: "github",
		label: "gh pr checks",
	});
	assert.deepEqual(classifyPublishCommand("glab ci status --live"), {
		step: "ci",
		providerHint: "gitlab",
		label: "glab ci status",
	});
	assert.deepEqual(classifyPublishCommand("git tag -a v2.4.0 -m 'v2.4.0'"), {
		step: "release",
		providerHint: null,
		label: "git tag",
	});
	assert.deepEqual(classifyPublishCommand("gh release create v2.4.0 --generate-notes"), {
		step: "release",
		providerHint: "github",
		label: "gh release create",
	});
	assert.deepEqual(classifyPublishCommand("glab release create v2.4.0"), {
		step: "release",
		providerHint: "gitlab",
		label: "glab release create",
	});
});

test("T1: classifyPublishCommand ignora comandos Git de solo lectura y comandos ajenos", () => {
	const { classifyPublishCommand } = publishMod;
	for (const cmd of [
		"git status -sb",
		"git diff main",
		"git log -n 5",
		"git branch -a",
		"git show HEAD",
		"git rev-parse --show-toplevel",
		"go test ./...",
		"npm run build",
		"",
	]) {
		assert.equal(classifyPublishCommand(cmd), null, `no debe activar para: ${cmd}`);
	}
});

test("T1: detectRemoteProvider identifica GitHub y GitLab en SSH y HTTPS", () => {
	const { detectRemoteProvider } = publishMod;
	assert.deepEqual(detectRemoteProvider("git@github.com:org/pi-gomemory.git"), {
		provider: "github",
		host: "github.com",
		repo: "org/pi-gomemory",
	});
	assert.deepEqual(detectRemoteProvider("https://github.com/org/pi-gomemory.git"), {
		provider: "github",
		host: "github.com",
		repo: "org/pi-gomemory",
	});
	assert.deepEqual(detectRemoteProvider("git@gitlab.com:grupo/sub/app.git"), {
		provider: "gitlab",
		host: "gitlab.com",
		repo: "grupo/sub/app",
	});
	assert.deepEqual(detectRemoteProvider("https://gitlab.empresa.internal/team/repo"), {
		provider: "gitlab",
		host: "gitlab.empresa.internal",
		repo: "team/repo",
	});
	assert.equal(detectRemoteProvider("https://example.org/foo/bar.git").provider, "unknown");
	assert.equal(detectRemoteProvider("").provider, "unknown");
});

test("T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext)", () => {
	const { parseGitHubPrView } = publishMod;
	const raw = JSON.stringify({
		number: 61,
		title: "feat: panel publish",
		state: "OPEN",
		isDraft: false,
		url: "https://github.com/org/pi-gomemory/pull/61",
		statusCheckRollup: [
			{ __typename: "CheckRun", name: "go test", status: "COMPLETED", conclusion: "SUCCESS" },
			{ __typename: "CheckRun", name: "gitleaks", status: "IN_PROGRESS", conclusion: "" },
			{ __typename: "StatusContext", context: "lint", state: "SUCCESS" },
		],
	});
	const parsed = parseGitHubPrView(raw);
	assert.equal(parsed.prNumber, "#61");
	assert.equal(parsed.prState, "open");
	assert.equal(parsed.prUrl, "https://github.com/org/pi-gomemory/pull/61");
	assert.deepEqual(parsed.ci, {
		state: "running",
		passed: 2,
		failed: 0,
		pending: 1,
		total: 3,
		label: "2/3 · 1 en curso",
	});
});

test("T2: parseGitLabMrView parsea MR y head_pipeline de GitLab", () => {
	const { parseGitLabMrView } = publishMod;
	const raw = JSON.stringify({
		iid: 19,
		title: "feat: publish panel",
		state: "opened",
		web_url: "https://gitlab.com/team/app/-/merge_requests/19",
		head_pipeline: {
			id: 9001,
			status: "failed",
			web_url: "https://gitlab.com/team/app/-/pipelines/9001",
		},
	});
	const parsed = parseGitLabMrView(raw);
	assert.equal(parsed.prNumber, "!19");
	assert.equal(parsed.prState, "open");
	assert.equal(parsed.prUrl, "https://gitlab.com/team/app/-/merge_requests/19");
	assert.equal(parsed.ci.state, "failure");
	assert.equal(parsed.ci.label, "pipeline failed");
});

test("T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión", async () => {
	const { fetchRemotePublishStatus } = publishMod;

	// Caso 1: GitHub sin gh instalado
	const missingGh = await fetchRemotePublishStatus(async (cmd, args) => {
		if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "feature/publish-panel\n" };
		if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "git@github.com:org/pi-gomemory.git\n" };
		if (cmd === "gh") throw Object.assign(new Error("spawn gh ENOENT"), { code: "ENOENT" });
		return { code: 1, stdout: "", stderr: "" };
	}, "/tmp/repo");
	assert.equal(missingGh.provider, "github");
	assert.equal(missingGh.branch, "feature/publish-panel");
	assert.equal(missingGh.degraded, true);
	assert.match(missingGh.degradedReason, /gh/i);

	// Caso 2: GitLab sin sesión autenticada
	const unauthGlab = await fetchRemotePublishStatus(async (cmd, args) => {
		if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "feature/x\n" };
		if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "https://gitlab.com/team/repo.git\n" };
		if (cmd === "glab") return { code: 1, stdout: "", stderr: "not logged into any GitLab instance; run glab auth login" };
		return { code: 1, stdout: "", stderr: "" };
	}, "/tmp/repo");
	assert.equal(unauthGlab.provider, "gitlab");
	assert.equal(unauthGlab.degraded, true);
	assert.match(unauthGlab.degradedReason, /sesión|auth/i);

	// Caso 3: GitHub con PR y checks verdes
	const okGh = await fetchRemotePublishStatus(async (cmd, args) => {
		if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "feature/publish-panel\n" };
		if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "https://github.com/org/pi-gomemory.git\n" };
		if (cmd === "gh" && args[0] === "pr") {
			return {
				code: 0,
				stdout: JSON.stringify({
					number: 70,
					title: "panel",
					state: "MERGED",
					isDraft: false,
					url: "https://github.com/org/pi-gomemory/pull/70",
					statusCheckRollup: [{ __typename: "CheckRun", name: "ci", status: "COMPLETED", conclusion: "SUCCESS" }],
				}),
			};
		}
		return { code: 1, stdout: "", stderr: "" };
	}, "/tmp/repo");
	assert.equal(okGh.degraded, false);
	assert.equal(okGh.prNumber, "#70");
	assert.equal(okGh.prState, "merged");
	assert.equal(okGh.ci?.state, "success");
});

test("T3: tracker registra pasos en curso/terminados y renderPublishPanel muestra barra ━─, spinner y duración", () => {
	const { createPublishTracker, renderPublishPanel, SPINNER_FRAMES } = publishMod;
	const tracker = createPublishTracker();
	tracker.recordCommandStart("c1", "git commit -m 'feat: ui'", 1000);
	tracker.recordCommandFinish("c1", false, "[feature/publish-panel abc1234] feat: ui", 1800);
	tracker.recordCommandStart("c2", "git push -u origin feature/publish-panel", 2000);

	const lines = renderPublishPanel(tracker, 3200);
	assert.ok(lines && lines.length >= 3, "debe renderizar cabecera y pasos");
	assert.match(lines[0].text, /[━─]{10}\s+1\/2 · 50 %/, `barra esperada en cabecera: ${lines[0].text}`);

	const commitLine = lines.find((l) => l.text.includes("Commit"));
	assert.ok(commitLine, "debe incluir paso Commit");
	assert.equal(commitLine.tone, "success");
	assert.match(commitLine.text, /0\.8s/);

	const pushLine = lines.find((l) => l.text.includes("Push"));
	assert.ok(pushLine, "debe incluir paso Push en curso");
	assert.equal(pushLine.tone, "accent");
	assert.ok(SPINNER_FRAMES.some((f) => pushLine.text.includes(f)), "paso en curso debe mostrar spinner");
	assert.match(pushLine.text, /1\.2s/);
});

test("T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error", () => {
	const { createPublishTracker, renderPublishPanel } = publishMod;
	const tracker = createPublishTracker();
	tracker.recordCommandStart("c1", "git commit -m 'ok'", 1000);
	tracker.recordCommandFinish("c1", false, "ok", 1500);
	tracker.recordCommandStart("c2", "git push", 2000);
	tracker.recordCommandFinish("c2", false, "ok", 3000);
	tracker.applyRemoteStatus({
		provider: "github",
		host: "github.com",
		repo: "org/pi-gomemory",
		branch: "feature/publish-panel",
		prState: "none",
		ci: null,
		degraded: true,
		degradedReason: "gh sin sesión",
		checkedAt: 3100,
	});

	const expanded = renderPublishPanel(tracker, 3200);
	assert.ok(expanded.some((l) => l.text.includes("gh sin sesión")), "debe mostrar aviso de degradación");
	assert.equal(expanded[0].action?.kind, "toggle-collapse");

	tracker.setCollapsed(true);
	const collapsed = renderPublishPanel(tracker, 3200);
	assert.equal(collapsed.length, 1, "modo colapsado debe ocupar una sola línea");
	assert.equal(collapsed[0].action?.kind, "toggle-collapse");
	assert.match(collapsed[0].text, /2\/2/);
	assert.match(collapsed[0].text, /click para expandir/i);
});

test("T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown", async () => {
	const registerPublish = publishMod.default;
	assert.equal(typeof registerPublish, "function", "debe exportar default(pi)");

	const commands = new Map();
	const handlers = new Map();
	const widgets = new Map();
	const notifications = [];
	let renders = 0;

	const fakePi = {
		registerCommand(name, def) {
			commands.set(name, def);
		},
		on(event, fn) {
			handlers.set(event, fn);
		},
		async exec(cmd, args) {
			if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "feature/publish-panel\n" };
			if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "git@github.com:org/pi-gomemory.git\n" };
			if (cmd === "gh" && args[0] === "pr") {
				return {
					code: 0,
					stdout: JSON.stringify({
						number: 88,
						title: "publish panel",
						state: "OPEN",
						isDraft: false,
						url: "https://github.com/org/pi-gomemory/pull/88",
						statusCheckRollup: [
							{ __typename: "CheckRun", name: "tests", status: "COMPLETED", conclusion: "SUCCESS" },
						],
					}),
				};
			}
			return { code: 1, stdout: "", stderr: "" };
		},
	};

	const theme = { fg: (_role, s) => s };
	const tui = { requestRender() { renders++; } };
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify(msg) { notifications.push(msg); },
			setWidget(key, factory) {
				if (!factory) {
					widgets.delete(key);
				} else {
					widgets.set(key, factory(tui, theme));
				}
			},
		},
	};

	registerPublish(fakePi);
	assert.ok(commands.has("publish"), "debe registrar /publish");
	assert.ok(commands.has("release"), "debe registrar alias /release");

	// git status no debe montar el widget
	await handlers.get("tool_execution_start")({ toolCallId: "noop", toolName: "bash", args: { command: "git status" } }, ctx);
	assert.equal(widgets.has("gomemory-publish"), false, "git status no debe abrir el panel");

	// git push debe montar el widget automáticamente
	await handlers.get("tool_execution_start")({ toolCallId: "p1", toolName: "bash", args: { command: "git push -u origin feature/publish-panel" } }, ctx);
	assert.equal(widgets.has("gomemory-publish"), true, "git push debe montar el panel");
	const runningLines = widgets.get("gomemory-publish").render(100);
	assert.ok(runningLines.some((l) => l.includes("Push")), "debe mostrar paso Push en curso");

	// Al terminar push, refresca estado remoto y muestra PR #88 + CI verde
	await handlers.get("tool_execution_end")({ toolCallId: "p1", toolName: "bash", isError: false, result: { content: [{ type: "text", text: "main -> main" }] } }, ctx);
	const afterLines = widgets.get("gomemory-publish").render(100);
	assert.ok(afterLines.some((l) => l.includes("#88")), `debe mostrar PR #88: ${afterLines.join("\n")}`);
	assert.ok(afterLines.some((l) => l.includes("1/1 · verdes")), `debe mostrar CI verde: ${afterLines.join("\n")}`);

	// /publish collapse colapsa a 1 línea y clic en fila 0 expande de nuevo
	await commands.get("publish").handler("collapse", ctx);
	const collapsedLines = widgets.get("gomemory-publish").render(100);
	assert.equal(collapsedLines.length, 1);
	const clickRes = widgets.get("gomemory-publish").handleMouse({ type: "click", button: "left", y: 0 });
	assert.equal(clickRes?.handled, true);
	assert.ok(widgets.get("gomemory-publish").render(100).length > 1, "clic en fila 0 debe expandir");

	// /release clear limpia y desmonta el widget
	await commands.get("release").handler("clear", ctx);
	assert.equal(widgets.has("gomemory-publish"), false, "/release clear debe desmontar");

	// session_shutdown no lanza errores
	await handlers.get("session_shutdown")({}, ctx);
	assert.ok(renders >= 0 && notifications.length > 0);
});

test("T7: alineación tabular de pasos, cabecera responsive en terminales estrechas y pista keyboard-first", () => {
	const { createPublishTracker, renderPublishPanel } = publishMod;
	const tracker = createPublishTracker();
	tracker.recordCommandStart("c1", "git commit -m 'feat: emoji 🚀 y texto largo'", 1000);
	tracker.recordCommandFinish("c1", false, "[feature/publish-panel abc1234] feat: ok", 1800);
	tracker.recordCommandStart("c2", "git push", 2000);
	tracker.recordCommandFinish("c2", false, "main -> feature/publish-panel", 2900);
	tracker.applyRemoteStatus({
		provider: "github",
		host: "github.com",
		repo: "org/pi-gomemory-very-long-repository-name",
		branch: "feature/publish-panel-extra-long",
		prNumber: "#99",
		prState: "open",
		ci: { state: "success", passed: 3, failed: 0, pending: 0, total: 3, label: "3/3 · verdes" },
		degraded: false,
		degradedReason: "",
		checkedAt: 3000,
	});

	// En ancho generoso: pasos alineados en columna y pista keyboard-first visible
	const wide = renderPublishPanel(tracker, 3100, { width: 120 });
	assert.match(wide[0].text, /\/publish collapse/, `cabecera debe incluir pista keyboard-first: ${wide[0].text}`);
	const commitRow = wide.find((l) => l.text.includes("Commit"));
	const pushRow = wide.find((l) => l.text.includes("Push"));
	const prRow = wide.find((l) => l.text.includes("PR"));
	assert.ok(commitRow && pushRow && prRow);
	// La duración o separador debe caer en la misma columna para Commit y Push
	assert.equal(commitRow.text.indexOf("0.8s"), pushRow.text.indexOf("0.9s"), `duraciones desalineadas:\n${commitRow.text}\n${pushRow.text}`);

	// En terminal estrecha (56 cols): conserva la barra de progreso ━─ omitiendo repo/pista
	const narrow = renderPublishPanel(tracker, 3100, { width: 56 });
	assert.match(narrow[0].text, /[━─]{10}\s+4\/4 · 100 %/, `barra perdida en ancho 56: ${narrow[0].text}`);
	assert.ok(narrow[0].text.length <= 56, `cabecera excede 56 cols (${narrow[0].text.length}): ${narrow[0].text}`);

	// Modo colapsado también incluye pista keyboard-first
	tracker.setCollapsed(true);
	const collapsed = renderPublishPanel(tracker, 3100, { width: 120 });
	assert.match(collapsed[0].text, /\/publish expand/, `colapsado debe anunciar /publish expand: ${collapsed[0].text}`);
});

test("T7: reducedMotion / TERM=dumb usa glifo estático en lugar de spinner animado", () => {
	const { createPublishTracker, renderPublishPanel, SPINNER_FRAMES } = publishMod;
	const tracker = createPublishTracker();
	tracker.recordCommandStart("p1", "git push", 1000);

	const lines = renderPublishPanel(tracker, 1240, { width: 100, reducedMotion: true });
	const pushRow = lines.find((l) => l.text.includes("Push"));
	assert.ok(pushRow, "debe mostrar Push");
	assert.equal(SPINNER_FRAMES.some((f) => pushRow.text.includes(f)), false, `no debe usar spinner en reducedMotion: ${pushRow.text}`);
	assert.ok(pushRow.text.includes("●"), `debe usar glifo estático ● en reducedMotion: ${pushRow.text}`);
});
