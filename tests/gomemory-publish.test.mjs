import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import test from "node:test";
import { pathToFileURL } from "node:url";

// Para ejecutar contra el runtime instalado, indicar la ruta a pi-tui/dist/index.js.
const realTui = process.env.PI_TUI_TEST_ENTRY;

registerHooks({
	resolve(specifier, context, nextResolve) {
		if (specifier === "@earendil-works/pi-tui") {
			if (realTui) return { shortCircuit: true, url: pathToFileURL(realTui).href };
			return {
				shortCircuit: true,
				url:
					"data:text/javascript," +
					encodeURIComponent(`
						export function truncateToWidth(s, w, ellipsis = "…", pad = false) {
							const text = String(s);
							const cells = Array.from(text);
							if (!w || w <= 0) return "";
							if (cells.length > w) return cells.slice(0, w - 1).join("") + ellipsis;
							return pad ? text + " ".repeat(w - cells.length) : text;
						}
					`),
			};
		}
		return nextResolve(specifier, context);
	},
});

const publishMod = await import("../extensions/gomemory-publish.ts");
const { sidebarSurface } = await import("../extensions/lib/gomemory-render.ts");

test("HCD-148 clasificador: ignora consultas de solo lectura de release y git tag, mantiene mutaciones", () => {
	const { classifyPublishCommand } = publishMod;
	for (const readonlyCmd of [
		"gh release view v2.5.4",
		"gh release view",
		"gh release view v2.5.4 --json tagName",
		"gh release view v2.5.4 || true",
		"glab release view v2.5.4",
		"git tag",
		"git -C /tmp/repo tag",
		"git tag -l",
		"git tag -l 'v*'",
		"git tag --list",
		"git tag --list 'v2.*'",
		"git tag --list v2.5.4 | grep -q v2.5.4",
		"git tag --sort=-v:refname",
		"git tag --points-at HEAD",
		"git tag --contains HEAD",
		"git tag --no-contains HEAD",
		"git tag --merged main",
		"git tag --no-merged main",
		"git tag -n",
		"git tag -n5",
		"git tag -v v2.5.4",
		"git tag --verify v2.5.4",
		"git tag --format='%(refname:short)'",
		"git tag --column",
	]) {
		assert.equal(classifyPublishCommand(readonlyCmd), null, `no debe clasificar como release: ${readonlyCmd}`);
	}

	for (const [mutatingCmd, expectedLabel] of [
		["git tag v2.5.5", "git tag"],
		["git tag -a v2.5.5 -m 'Release v2.5.5'", "git tag"],
		["git tag -s v2.5.5 -m 'Signed'", "git tag"],
		["git tag -d v2.5.5", "git tag"],
		["git tag --delete v2.5.5", "git tag"],
		["git -C /tmp/repo tag -a v2.5.5 -m 'ok'", "git tag"],
		["gh release create v2.5.5 --generate-notes", "gh release create"],
		["gh release upload v2.5.5 dist.tar.gz", "gh release upload"],
		["gh release edit v2.5.5 --latest", "gh release edit"],
		["gh release delete v2.5.5 --yes", "gh release delete"],
		["glab release create v2.5.5", "glab release create"],
		["glab release upload v2.5.5 dist.tar.gz", "glab release upload"],
		["glab release delete v2.5.5", "glab release delete"],
	]) {
		assert.deepEqual(classifyPublishCommand(mutatingCmd)?.step, "release", `debe clasificar como release: ${mutatingCmd}`);
		assert.equal(classifyPublishCommand(mutatingCmd)?.label, expectedLabel);
	}
});

test("HCD-148 resumen: muestra el error real antes de 'Command exited with code N'", () => {
	const { createPublishTracker } = publishMod;
	const tracker = createPublishTracker();

	tracker.recordCommandStart("r1", "gh release create v2.5.5", 1000);
	tracker.recordCommandFinish(
		"r1",
		true,
		{ content: [{ type: "text", text: "GraphQL: Tag name already exists\n\nCommand exited with code 1" }] },
		2000,
	);
	assert.equal(tracker.getSteps()[0].detail, "GraphQL: Tag name already exists");

	tracker.recordCommandStart("r2", "git tag -a v2.5.5 -m ok", 3000);
	tracker.recordCommandFinish(
		"r2",
		true,
		{ content: [{ type: "text", text: "fatal: tag 'v2.5.5' already exists\nProcess exited with code 128" }] },
		3500,
	);
	assert.equal(tracker.getSteps()[0].detail, "fatal: tag 'v2.5.5' already exists");

	// Si solo viene el pie genérico, se conserva como fallback.
	tracker.recordCommandStart("r3", "gh release create v2.5.6", 4000);
	tracker.recordCommandFinish(
		"r3",
		true,
		{ content: [{ type: "text", text: "Command exited with code 1" }] },
		4500,
	);
	assert.equal(tracker.getSteps()[0].detail, "Command exited with code 1");
});

test("HCD-144: publicación sin movimiento conserva estado y acción sin depender del color", () => {
	const tracker = publishMod.createPublishTracker();
	tracker.recordCommandStart("push", "git push", 1000);
	const options = { width: 60, reducedMotion: true };
	const rows = publishMod.renderPublishPanel(tracker, 2500, options);
	assert.deepEqual(rows.map(row => row.text), [
		"Publicación · Git · ──────────  0/1 · 0 %",
		"  ● Push      1.5s",
	]);
	assert.equal(rows[0].action.kind, "toggle-collapse");
	tracker.recordCommandFinish("push", true, "rejected", 2600);
	tracker.setCollapsed(true);
	const compact = publishMod.renderPublishPanel(tracker, 2700, options);
	assert.equal(compact.length, 1);
	assert.match(compact[0].text, /^× Publicación/);
	assert.equal(compact[0].tone, "error");
});

test("HCD-143: duraciones alineadas a la derecha sin desplazar el detalle", () => {
	const tracker = publishMod.createPublishTracker();
	tracker.recordCommandStart("a", "git commit -m prueba", 1000);
	tracker.recordCommandFinish("a", false, "ok", 1800);
	tracker.recordCommandStart("b", "git push", 2000);
	const [, commit, push] = publishMod.renderPublishPanel(tracker, 67000, { width: 80 });
	assert.match(commit.text, /0\.8s/);
	assert.match(push.text, /1m 5s/);
	assert.equal(commit.text.indexOf("0.8s") + 4, push.text.indexOf("1m 5s") + 5);
});

function manualPanel(t, theme = { fg: (_, s) => s }, branch = "rama-prueba") {
	const commands = new Map();
	const handlers = new Map();
	let widget;
	let gate;
	const notices = [];
	let reads = 0;
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify(message) { notices.push(message); },
			setWidget(_key, factory) {
				widget = factory?.({ requestRender() {} }, theme);
			},
		},
	};
	publishMod.default({
		registerCommand(name, def) { commands.set(name, def); },
		on(name, fn) { handlers.set(name, fn); },
		async exec(cmd, args) {
			if (args[0] === "rev-parse") {
				reads++;
				await gate;
				return { code: 0, stdout: branch, stderr: "" };
			}
			if (cmd === "git") return { code: 0, stdout: "https://github.com/org/repo.git", stderr: "" };
			return { code: 127, stdout: "", stderr: "command not found" };
		},
	});
	t.after(() => handlers.get("session_shutdown")({}, ctx));
	return {
		notices,
		click: () => widget.handleMouse({ button: "left", type: "click", y: 0 }),
		event: name => handlers.get(name)({}, ctx),
		run: (sub, name = "publish", mode = "rpc") => commands.get(name).handler(sub, { ...ctx, mode }),
		rows: (width = 100) => widget?.render(width).join("\n") ?? "",
		reads: () => reads,
		pause() {
			let resume;
			gate = new Promise(resolve => { resume = resolve; });
			return resume;
		},
	};
}

test("HCD-147: un notify que falla en la consulta en segundo plano no deja rechazos sin capturar", async t => {
	const rejections = [];
	const onRejection = reason => rejections.push(String(reason?.message ?? reason));
	process.on("unhandledRejection", onRejection);
	t.after(() => process.off("unhandledRejection", onRejection));
	const commands = new Map();
	const handlers = new Map();
	const ctx = {
		mode: "tui",
		cwd: "/tmp/repo",
		ui: {
			notify(message) { throw new Error("notify " + message); },
			setWidget() {},
		},
	};
	publishMod.default({
		registerCommand(name, def) { commands.set(name, def); },
		on(name, fn) { handlers.set(name, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	});
	t.after(() => handlers.get("session_shutdown")({}, ctx));
	await commands.get("publish").handler("status", ctx);
	await new Promise(resolve => setTimeout(resolve, 20));
	assert.deepEqual(rejections, []);
});

test("HCD-146 TUI: Pi puede despachar collapse sin esperar a gh", async t => {
	const panel = manualPanel(t);
	const resume = panel.pause();
	let released = false;
	const pending = panel.run("status", "release", "tui").then(() => { released = true; });
	try {
		await new Promise(resolve => setImmediate(resolve));
		assert.ok(released, "Pi espera al handler antes de despachar otro comando");
		await panel.run("collapse", "publish", "tui");
		assert.equal(panel.rows().split("\n").length, 1);
		assert.match(panel.rows(), /Consultando/);
	} finally {
		resume();
		await pending;
		await new Promise(resolve => setImmediate(resolve));
	}
	assert.match(panel.rows(), /rama-prueba/);
	assert.deepEqual(panel.notices, ["Panel de publicación colapsado"]);
});

test("HCD-146: colapso y clic responden antes y después de obtener datos", async t => {
	const panel = manualPanel(t);
	const resume = panel.pause();
	const pending = panel.run("status");
	try {
		assert.equal(panel.rows().split("\n").length, 2);
		await panel.run("collapse", "release");
		assert.equal(panel.rows().split("\n").length, 1);
		assert.match(panel.rows(), /Consultando.*\/publish expand/);
		assert.ok(panel.click()?.handled);
		assert.equal(panel.rows().split("\n").length, 2);
		assert.ok(panel.click()?.handled);
	} finally {
		resume();
		await pending;
	}
	assert.equal(panel.rows().split("\n").length, 1);
	assert.doesNotMatch(panel.rows(), /Consultando/);
	assert.deepEqual(panel.notices, ["Panel de publicación colapsado"]);
});

test("HCD-146: una consulta en cola no anuncia un resultado anticipado", async t => {
	const panel = manualPanel(t);
	const resume = panel.pause();
	const pending = panel.run("expand");
	try {
		await panel.run("status");
		assert.deepEqual(panel.notices, []);
	} finally {
		resume();
		await pending;
	}
	assert.ok(!panel.notices.includes("Panel de publicación expandido"));
});

for (const action of ["", "clear", "session_start", "session_shutdown"]) {
	test(`HCD-146: no avisar tras ${action || "ocultar"} con consulta pendiente`, async t => {
		const panel = manualPanel(t);
		const resume = panel.pause();
		const pending = panel.run("");
		if (action.startsWith("session_")) await panel.event(action);
		else await panel.run(action);
		const before = [...panel.notices];
		resume();
		await pending;
		assert.deepEqual(panel.notices, before);
		assert.equal(panel.rows(), "");
	});
}

test("HCD-146: pi-tui real cubre celdas Unicode incluso tras resets ANSI", { skip: !realTui }, async t => {
	const { visibleWidth } = await import("@earendil-works/pi-tui");
	const theme = {
		getColorMode: () => "truecolor",
		colors: { muted: { kind: "rgb", r: 145, g: 169, b: 197 } },
		fg: (_, s) => "\x1b[36m" + s.replace(" ", "\x1b[0m \x1b[49m") + "\x1b[39m",
	};
	const bg = sidebarSurface(theme).taskBg;
	const panel = manualPanel(t, theme, "rama-界-e\u0301");
	await panel.run("status");
	for (const action of ["expand", "collapse"]) {
		await panel.run(action);
		assert.match(panel.rows(120), /rama-界/);
		for (const width of [24, 40, 80, 120]) {
			for (const row of panel.rows(width).split("\n")) {
				assert.ok(row.startsWith(bg) && row.endsWith("\x1b[49m"));
				assert.equal(visibleWidth(row), width);
				const body = row.slice(0, -5);
				for (const reset of body.matchAll(/\x1b\[(?:0|49)m/g)) {
					assert.ok(body.startsWith(bg, reset.index + reset[0].length));
				}
			}
		}
	}
});

test("HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta", async t => {
	const bg = "\x1b[44m";
	const panel = manualPanel(t, { fg: (_, s) => s, getBgAnsi: () => bg });
	const check = () => {
		for (const width of [24, 80, 120, 40]) {
			for (const line of panel.rows(width).split("\n")) {
				assert.ok(line.startsWith(bg) && line.endsWith("\x1b[49m"));
				const body = line.slice(bg.length, -5);
				assert.ok(!body.includes("\x1b"), "el fondo no debe interrumpirse");
				assert.equal(Array.from(body).length, width);
			}
		}
	};
	const resume = panel.pause();
	const pending = panel.run("status");
	try {
		check();
	} finally {
		resume();
		await pending;
	}
	check();
	await panel.run("collapse");
	check();
});

for (const alias of ["publish", "release"]) {
	for (const sub of ["", "refresh", "status", "expand"]) {
		test(`HCD-141 comandos: /${alias} ${sub} muestra carga en frío`, async t => {
			const panel = manualPanel(t);
			const resume = panel.pause();
			const pending = panel.run(sub, alias);
			try {
				assert.match(panel.rows(), /● Consultando estado remoto…/);
			} finally {
				resume();
				await pending;
			}
			assert.equal(panel.reads(), 1);
			assert.match(panel.rows(), /◇ Modo local · gh no disponible/);
			assert.doesNotMatch(panel.rows(), /Consultando/);
		});
	}
}

test("HCD-141: conserva datos al reabrir y respeta ocultación durante consultas concurrentes", async t => {
	const panel = manualPanel(t);
	await panel.run("status");
	await panel.run("");
	assert.equal(panel.rows(), "");
	const resume = panel.pause();
	const pending = panel.run("refresh");
	try {
		assert.match(panel.rows(), /rama-prueba/);
		await panel.run("status");
		assert.equal(panel.reads(), 2);
		await panel.run("");
		assert.equal(panel.rows(), "");
	} finally {
		resume();
		await pending;
	}
	await new Promise(resolve => setImmediate(resolve));
	assert.equal(panel.reads(), 3);
	assert.equal(panel.rows(), "");
});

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
		provider: "unknown",
		host: "gitlab.empresa.internal",
		repo: "team/repo",
	});
	assert.equal(detectRemoteProvider("https://github.attacker.example/o/r.git").provider, "unknown");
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
	// HCD-140: CiSummary solo expone lo que el panel pinta (estado y etiqueta).
	assert.deepEqual(parsed.ci, { state: "running", label: "2/3 · 1 en curso" });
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
	assert.match(collapsed[0].text, /clic para expandir/i);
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

test("H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel", async () => {
	const { fetchRemotePublishStatus, createPublishTracker, renderPublishPanel } = publishMod;
	const status = await fetchRemotePublishStatus(async (cmd, args) => {
		if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "feature/publish-panel\n" };
		if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "git@github.com:org/pi-gomemory.git\n" };
		if (cmd === "gh") return { code: 1, stdout: "", stderr: "SYNTH-ERROR: permission denied" };
		return { code: 1, stdout: "", stderr: "" };
	}, "/tmp/repo");

	assert.equal(status.degraded, true, "error no clasificado debe marcar degraded=true");
	assert.ok(status.degradedReason.length > 0, "debe informar motivo de degradación");
	const tracker = createPublishTracker();
	tracker.applyRemoteStatus(status);
	const lines = renderPublishPanel(tracker, 1000);
	assert.ok(lines?.some((l) => l.text.includes("◇")), `debe pintar aviso ◇: ${lines?.map((l) => l.text).join("\n")}`);
});

test("H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec(cmd, args) {
			if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "main\n" };
			if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "https://github.com/org/repo.git\n" };
			if (cmd === "gh" && args[0] === "pr") {
				return {
					code: 0,
					stdout: JSON.stringify({
						number: 12,
						title: "ok",
						state: "OPEN",
						isDraft: false,
						url: "https://github.com/org/repo/pull/12\x1b[31mSYNTH-PWN",
						statusCheckRollup: [],
					}),
				};
			}
			return { code: 1, stdout: "", stderr: "no pull requests found" };
		},
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};
	registerPublish(fakePi);
	await handlers.get("tool_execution_start")({ toolCallId: "x1", toolName: "bash", args: { command: "git commit -m ok" } }, ctx);
	await handlers.get("tool_execution_end")(
		{ toolCallId: "x1", toolName: "bash", isError: false, result: { content: [{ type: "text", text: "\x1b[2J\x1b]0;SYNTH-PWN\x07texto" }] } },
		ctx,
	);
	const rendered = widgets.get("gomemory-publish").render(120).join("\n");
	assert.equal(rendered.includes("\x1b"), false, `no debe contener ESC crudo: ${JSON.stringify(rendered)}`);
	assert.equal(rendered.includes("\x07"), false, `no debe contener BEL crudo: ${JSON.stringify(rendered)}`);
	assert.ok(rendered.includes("texto"), "debe conservar el texto visible saneado");
});

// HCD-140: Pi 1.10 garantiza toolCallId en tool_execution_start/end; sustituye a H-03
// (fallback sin id, HCD-138/139). Un id desconocido o vacío no cierra ningún paso.
test("HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};
	registerPublish(fakePi);
	await handlers.get("tool_execution_start")({ toolCallId: "push-1", toolName: "bash", args: { command: "git push origin main" } }, ctx);
	const result = { content: [{ type: "text", text: "main -> main" }] };
	for (const toolCallId of ["ghost-7", ""]) {
		await handlers.get("tool_execution_end")({ toolCallId, toolName: "bash", isError: false, result }, ctx);
		const pushLine = widgets.get("gomemory-publish").render(100).find((l) => l.includes("Push"));
		assert.ok(pushLine && !pushLine.includes("✓"), `id ${JSON.stringify(toolCallId)} no debe cerrar Push: ${pushLine}`);
	}
	await handlers.get("tool_execution_end")({ toolCallId: "push-1", toolName: "bash", isError: false, result }, ctx);
	const pushLine = widgets.get("gomemory-publish").render(100).find((l) => l.includes("Push"));
	assert.ok(pushLine.includes("✓"), `el id correcto debe cerrar Push: ${pushLine}`);
	await handlers.get("session_shutdown")({}, ctx);
});

test("H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos", async () => {
	const registerPublish = publishMod.default;
	const commands = new Map();
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand(name, def) { commands.set(name, def); },
		on(ev, fn) { handlers.set(ev, fn); },
		async exec(cmd, args) {
			if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "main\n" };
			if (cmd === "git" && args[0] === "remote") return { code: 1, stdout: "", stderr: "" };
			return { code: 1, stdout: "", stderr: "" };
		},
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};
	registerPublish(fakePi);
	await handlers.get("tool_execution_start")({ toolCallId: "s1", toolName: "bash", args: { command: "git commit -m 'old'" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "s1", toolName: "bash", isError: false, result: "ok" }, ctx);
	await handlers.get("session_shutdown")({}, ctx);
	await handlers.get("session_start")({}, ctx);
	await commands.get("publish").handler("status", ctx);
	const lines = widgets.get("gomemory-publish").render(100);
	assert.ok(lines.some((l) => l.includes("Sin actividad")), `nueva sesión debe estar vacía: ${lines.join("\n")}`);
	assert.equal(lines.some((l) => l.includes("Commit")), false, `no debe arrastrar Commit de sesión previa: ${lines.join("\n")}`);
});

test("H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	};
	const bgTheme = {
		fg: (_role, s) => s,
		appearance: "dark",
		getColorMode: () => "truecolor",
		colors: { muted: { kind: "rgb", r: 145, g: 169, b: 197 } },
		getBgAnsi: (token) => (token === "toolPendingBg" ? "\x1b[48;2;200;10;10m" : ""),
	};
	const expectedSurface = sidebarSurface(bgTheme);
	assert.ok(expectedSurface?.taskBg, "sidebarSurface debe calcular taskBg en truecolor");
	assert.notEqual(expectedSurface.taskBg, bgTheme.getBgAnsi("toolPendingBg"), "taskBg debe distinguirse de toolPendingBg");
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, bgTheme));
			},
		},
	};
	registerPublish(fakePi);
	await handlers.get("tool_execution_start")({ toolCallId: "bg1", toolName: "bash", args: { command: "git push" } }, ctx);
	const lines = widgets.get("gomemory-publish").render(80);
	assert.ok(lines.length >= 2, "debe renderizar líneas");
	for (const line of lines) {
		assert.ok(line.startsWith(expectedSurface.taskBg), `la línea debe empezar exactamente por taskBg (${JSON.stringify(expectedSurface.taskBg)}): ${JSON.stringify(line)}`);
		assert.ok(line.endsWith("\x1b[49m"), `la línea debe cerrar fondo SGR: ${JSON.stringify(line)}`);
	}
	await handlers.get("session_shutdown")({}, ctx);
});

test("H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial", () => {
	const { detectRemoteProvider } = publishMod;
	assert.equal(detectRemoteProvider("https://github.attacker.example/o/r.git").provider, "unknown");
	assert.equal(detectRemoteProvider("https://gitlab.attacker.example/o/r.git").provider, "unknown");
	assert.equal(detectRemoteProvider("https://enterprise.github.com/o/r.git").provider, "github");
	assert.equal(detectRemoteProvider("https://team.gitlab.com/o/r.git").provider, "gitlab");
});

test("H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso", () => {
	const { createPublishTracker, renderPublishPanel } = publishMod;
	const tracker = createPublishTracker();
	tracker.recordCommandStart("c1", "git commit -m 'uno'", 1000);
	tracker.recordCommandFinish("c1", false, "[main abc1234] uno", 1500);
	tracker.recordCommandStart("c2", "git commit -m 'dos'", 2000);
	tracker.recordCommandFinish("c2", false, "", 2500);
	const lines = renderPublishPanel(tracker, 2600);
	const commitRow = lines?.find((l) => l.text.includes("Commit"));
	assert.ok(commitRow, "debe mostrar fila Commit");
	assert.equal(commitRow.text.includes("abc1234"), false, `no debe heredar hash previo: ${commitRow.text}`);
});

test("H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally", async () => {
	const registerPublish = publishMod.default;
	const commands = new Map();
	const resolvers = [];
	let active = 0;
	let maxActive = 0;

	const fakePi = {
		registerCommand(name, def) { commands.set(name, def); },
		on() {},
		exec(cmd, args) {
			if (cmd === "git" && args[0] === "rev-parse") {
				active++;
				maxActive = Math.max(maxActive, active);
				return new Promise((resolve) => {
					resolvers.push(() => {
						active--;
						resolve({ code: 0, stdout: "main\n" });
					});
				});
			}
			return Promise.resolve({ code: 1, stdout: "", stderr: "" });
		},
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: { notify() {}, setWidget() {} },
	};
	registerPublish(fakePi);

	// Dispara 1er refresh (queda en vuelo) y encola 19 más (coalescen en 1 pendiente)
	const first = commands.get("publish").handler("refresh", ctx);
	for (let i = 0; i < 19; i++) {
		void commands.get("publish").handler("refresh", ctx);
	}
	assert.equal(resolvers.length, 1, "solo debe haber 1 consulta en vuelo");

	// Libera la 1ra consulta: sin recursión awaited, `first` debe resolver antes de liberar la 2da
	let firstDone = false;
	const firstTracked = first.then(() => { firstDone = true; });
	resolvers.shift()();
	await new Promise((r) => setTimeout(r, 20));
	assert.equal(firstDone, true, "el primer refresh no debe quedar encadenado esperando al siguiente");

	// Libera la consulta pendiente encolada vía queueMicrotask
	while (resolvers.length > 0) {
		resolvers.shift()();
		await new Promise((r) => setTimeout(r, 10));
	}
	await firstTracked;
	assert.equal(maxActive, 1, "nunca debe haber más de un refreshRemote activo a la vez");
});

test("H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción", async () => {
	const { truncateToWidth } = await import("@earendil-works/pi-tui");
	const truncated = truncateToWidth("1234567890", 5);
	assert.equal(truncated, "1234…", `stub de truncateToWidth no debe ser identidad: ${truncated}`);
	assert.equal(publishMod.sanitizeTerminalText("\x1b[2J\x1b]0;SYNTH-PWN\x07ok"), "ok");
});

test("R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};
	registerPublish(fakePi);

	// Dos pasos de publicación en vuelo simultáneos
	await handlers.get("tool_execution_start")({ toolCallId: "commit-1", toolName: "bash", args: { command: "git commit -m 'ok'" } }, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "push-1", toolName: "bash", args: { command: "git push origin main" } }, ctx);

	// Fin de un bash ajeno (id distinto) y fin sin id con >1 en vuelo: ninguno debe cerrar los pasos
	await handlers.get("tool_execution_end")(
		{ toolCallId: "ls-9", toolName: "bash", isError: false, result: { content: [{ type: "text", text: "README.md package.json" }] } },
		ctx,
	);
	await handlers.get("tool_execution_end")(
		{ toolName: "bash", isError: false, result: { content: [{ type: "text", text: "ruido sin id" }] } },
		ctx,
	);

	const midLines = widgets.get("gomemory-publish").render(120);
	const pushMid = midLines.find((l) => l.includes("Push"));
	const commitMid = midLines.find((l) => l.includes("Commit"));
	assert.ok(pushMid && commitMid, "ambos pasos deben seguir visibles");
	assert.equal(pushMid.includes("✓"), false, `Push no debe cerrarse por ls-9: ${pushMid}`);
	assert.equal(pushMid.includes("README.md"), false, `Push no debe recibir salida ajena: ${pushMid}`);
	assert.equal(commitMid.includes("✓"), false, `Commit no debe cerrarse por ls-9: ${commitMid}`);

	// Fin con el id real cierra cada paso con su salida real
	await handlers.get("tool_execution_end")(
		{ toolCallId: "push-1", toolName: "bash", isError: false, result: { content: [{ type: "text", text: "main -> main" }] } },
		ctx,
	);
	const afterPush = widgets.get("gomemory-publish").render(120);
	const pushDone = afterPush.find((l) => l.includes("Push"));
	assert.ok(pushDone?.includes("✓") && pushDone?.includes("main -> main"), `Push debe cerrar con su salida real: ${pushDone}`);

	await handlers.get("tool_execution_end")(
		{ toolCallId: "commit-1", toolName: "bash", isError: false, result: { content: [{ type: "text", text: "[main abc1234] ok" }] } },
		ctx,
	);
	const afterCommit = widgets.get("gomemory-publish").render(120);
	const commitDone = afterCommit.find((l) => l.includes("Commit"));
	assert.ok(commitDone?.includes("✓") && commitDone?.includes("abc1234"), `Commit debe cerrar con su salida real: ${commitDone}`);

	await handlers.get("session_shutdown")({}, ctx);
});

test("auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec(cmd, args) {
			if (cmd === "git" && args[0] === "rev-parse") return { code: 0, stdout: "main\n" };
			if (cmd === "git" && args[0] === "remote") return { code: 0, stdout: "https://100.123.27.248:8444/devinh/aria-nova.git\n" };
			return { code: 1, stdout: "", stderr: "" };
		},
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};

	registerPublish(fakePi, { autoCloseMs: 25 });
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "p1", toolName: "bash", args: { command: "git push origin release/v9.5.0" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "p1", toolName: "bash", isError: false, result: "release/v9.5.0 -> release/v9.5.0" }, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "r1", toolName: "bash", args: { command: "git tag -a v9.5.0 -m v9.5.0" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "r1", toolName: "bash", isError: false, result: "ok" }, ctx);

	// Mientras el turno sigue activo, no se cierra antes de agent_end
	await new Promise((r) => setTimeout(r, 40));
	assert.equal(widgets.has("gomemory-publish"), true, "no debe cerrarse antes de agent_end");

	// Al terminar el turno, cierra automáticamente tras autoCloseMs
	await handlers.get("agent_end")({}, ctx);
	assert.equal(widgets.has("gomemory-publish"), true, "sigue visible brevemente justo al terminar");
	await new Promise((r) => setTimeout(r, 50));
	assert.equal(widgets.has("gomemory-publish"), false, "debe desmontarse automáticamente tras completar la ceremonia");

	// Una nueva ceremonia empieza limpia sin arrastrar Push/Release previos
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "c2", toolName: "bash", args: { command: "git commit -m 'next'" } }, ctx);
	const nextLines = widgets.get("gomemory-publish").render(100);
	assert.ok(nextLines.some((l) => l.includes("Commit")), "debe mostrar el nuevo paso Commit");
	assert.equal(nextLines.some((l) => l.includes("Release")), false, "no debe arrastrar Release de la ceremonia anterior");

	await handlers.get("session_shutdown")({}, ctx);
});

test("auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish", async () => {
	const registerPublish = publishMod.default;
	const commands = new Map();
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand(name, def) { commands.set(name, def); },
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};

	registerPublish(fakePi, { autoCloseMs: 20 });

	// Caso 1: paso fallido -> no se cierra automáticamente
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "e1", toolName: "bash", args: { command: "git push origin main" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "e1", toolName: "bash", isError: true, result: "rejected" }, ctx);
	await handlers.get("agent_end")({}, ctx);
	await new Promise((r) => setTimeout(r, 45));
	assert.equal(widgets.has("gomemory-publish"), true, "un error debe mantener el panel visible");

	// Limpiar y probar caso 2: fijado manualmente con /publish
	await commands.get("publish").handler("clear", ctx);
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "ok1", toolName: "bash", args: { command: "git commit -m 'ok'" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "ok1", toolName: "bash", isError: false, result: "[main abc1234] ok" }, ctx);
	await commands.get("publish").handler("expand", ctx);
	await handlers.get("agent_end")({}, ctx);
	await new Promise((r) => setTimeout(r, 45));
	assert.equal(widgets.has("gomemory-publish"), true, "si se fijó con /publish, no debe auto-cerrarse");

	await handlers.get("session_shutdown")({}, ctx);
});

test("auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato", async () => {
	const registerPublish = publishMod.default;
	const handlers = new Map();
	const widgets = new Map();
	const fakePi = {
		registerCommand() {},
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() { return { code: 1, stdout: "", stderr: "" }; },
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};

	registerPublish(fakePi, { autoCloseMs: 5_000 });
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "c1", toolName: "bash", args: { command: "git commit -m 'ok'" } }, ctx);
	await handlers.get("tool_execution_end")({ toolCallId: "c1", toolName: "bash", isError: false, result: "[main abc1234] ok" }, ctx);
	await handlers.get("agent_end")({}, ctx);
	assert.equal(widgets.has("gomemory-publish"), true);

	await handlers.get("agent_start")({}, ctx);
	assert.equal(widgets.has("gomemory-publish"), false, "al empezar el siguiente turno debe desmontarse de inmediato");

	await handlers.get("session_shutdown")({}, ctx);
});

test("HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda", async () => {
	const registerPublish = publishMod.default;
	const commands = new Map();
	const handlers = new Map();
	const widgets = new Map();
	let execCalls = 0;
	let release;
	const gate = new Promise((r) => { release = r; }); // exec queda pendiente hasta abrirla
	const fakePi = {
		registerCommand(name, def) { commands.set(name, def); },
		on(ev, fn) { handlers.set(ev, fn); },
		async exec() {
			execCalls++;
			await gate;
			return { code: 1, stdout: "", stderr: "" };
		},
	};
	const ctx = {
		cwd: "/tmp/repo",
		ui: {
			notify() {},
			setWidget(key, factory) {
				if (!factory) widgets.delete(key);
				else widgets.set(key, factory({ requestRender() {} }, { fg: (_r, s) => s }));
			},
		},
	};

	registerPublish(fakePi, { autoCloseMs: 5_000 });
	await handlers.get("agent_start")({}, ctx);
	await handlers.get("tool_execution_start")({ toolCallId: "c1", toolName: "bash", args: { command: "gh pr view" } }, ctx);
	// La primera consulta remota queda en vuelo: el proveedor se conoce por gh, pero no hay estado real.
	const firstRefresh = handlers.get("tool_execution_end")({ toolCallId: "c1", toolName: "bash", isError: false, result: "ok" }, ctx);
	await new Promise((r) => setImmediate(r));
	await commands.get("publish").handler("", ctx); // alterna a oculto
	assert.equal(widgets.has("gomemory-publish"), false, "precondición: panel oculto");
	const before = execCalls;

	await commands.get("publish").handler("expand", ctx); // vuelve en seguida: la consulta se coalesce
	assert.equal(widgets.has("gomemory-publish"), true, "el panel debe montarse sin esperar a la consulta remota (C-001)");

	release();
	await firstRefresh;
	for (let i = 0; i < 3; i++) await new Promise((r) => setImmediate(r));
	assert.ok(execCalls > before, "expand sin estado remoto real debe consultar el remoto (C-002)");
	assert.equal(widgets.has("gomemory-publish"), true);
	await handlers.get("session_shutdown")({}, ctx);
});
