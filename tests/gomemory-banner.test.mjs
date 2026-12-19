import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import registerBanner, {
	countEnabledMcp,
	HEADER_STYLES,
	headerArtBox,
	injectHeaderStyleSetting,
	loadGitBranch,
	mountWithInventory,
	normalizeHeaderStyle,
	readHeaderStyle,
	renderHeaderArt,
	sextantChar,
	renderHeaderDetails,
	writeHeaderStyle,
} from "../extensions/gomemory-banner.ts";

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");

test("HCD-144: tarjeta compacta en el espacio libre de 100 columnas", () => {
	const details = { version: "v1", branch: "main", path: "~/repo", skills: 4, extensions: 2, mcp: 1 };
	const card = renderHeaderDetails(62, true, details);
	assert.deepEqual(card, [
		"╭────────────────────────────────────────────────────────────╮",
		"│                     HCD  pi-gomemory v1                    │",
		"│               Harness Continual Development                │",
		"├────────────────────────────────────────────────────────────┤",
		"│ Rama Git:  main                                            │",
		"│ Ruta:      ~/repo                                          │",
		"├────────────────────────────────────────────────────────────┤",
		"│ Skills: 4          Extensiones: 2     MCP: 1               │",
		"╰────────────────────────────────────────────────────────────╯",
	]);
});

test("los estados del plugin tienen su propia fila predeterminada en el pie", () => {
	const config = JSON.parse(readFileSync(new URL("../config/pi-cc-extensions.json", import.meta.url), "utf8"));
	assert.deepEqual(config.footerLine3Keys, ["gomemory-version", "gomemory-plan"]);
});

test("la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha", () => {
	const details = { version: "v1.35.0", branch: "main", path: "~/home/rcw/pi-gomemory", skills: 47, extensions: 10, mcp: 2 };
	const wide = renderHeaderDetails(100, true, details);
	assert.equal(wide.length, 9);
	assert.equal(wide[0].indexOf("╭"), 15);
	for (const row of [wide[1], wide[2]]) {
		const inside = row.slice(row.indexOf("│") + 1, -1);
		const left = inside.length - inside.trimStart().length;
		const right = inside.length - inside.trimEnd().length;
		assert.ok(Math.abs(left - right) <= 1, "marca y subtítulo centrados entre bordes");
	}
	const colored = renderHeaderDetails(100, false, details, { visibleWidth: line => strip(line).length, truncateToWidth: line => line });
	assert.deepEqual(colored.map(strip), wide);
	const { vars } = JSON.parse(readFileSync(new URL("../themes/gomemory.json", import.meta.url), "utf8"));
	const rgb = name => vars[name].slice(1).match(/../g).map(hex => Number.parseInt(hex, 16)).join(";");
	assert.ok(colored[1].includes(`38;2;${rgb("abismo")};48;2;${rgb("brillo")}m HCD `));
	assert.ok(colored[0].includes(`38;2;${rgb("dim")}m`));
	assert.ok(colored.at(-2).includes(`38;2;${rgb("text")}m`));
	assert.ok(wide.every(line => line.length === 85));
	assert.match(wide[1], /HCD.*pi-gomemory v1\.35\.0/);
	assert.match(wide[2], /Harness Continual Development/);
	assert.match(wide[3], /^\s*├─+┤$/);
	assert.equal(wide[4].indexOf("main"), wide[5].indexOf("~/"));
	assert.equal(wide[6], wide[3]);
	assert.match(wide.at(-2), /Skills: 47\s+Extensiones: 10\s+MCP: 2/);
	assert.doesNotMatch(wide.join("\n"), /Alt\+P/);

	for (const width of [25, 32, 48]) {
		const narrow = renderHeaderDetails(width, true, { ...details, path: "/" + "deep/".repeat(20) });
		assert.ok(narrow.every(line => line.length <= width));
		assert.equal(narrow[0].startsWith("╭"), width >= 28);
		assert.match(narrow.join("\n"), /Ruta: .*…/);
		assert.match(narrow.join("\n"), /Rama Git:[\s\S]*Ruta:[\s\S]*Skills: 47[\s\S]*Extensiones: 10[\s\S]*MCP: 2/);
	}
});

test("lee el inventario vivo de Pi y restaura el método incluso si falla el montaje", () => {
	const loader = { getSkills: () => ({ skills: [1] }), getExtensions: () => ({ extensions: [] }) };
	class Host {
		session = { resourceLoader: loader };
		setExtensionHeader(factory) { factory(); }
	}
	const host = new Host();
	const original = Host.prototype.setExtensionHeader;
	let seen;
	mountWithInventory(Host.prototype, factory => host.setExtensionHeader(factory), value => { seen = value; });
	assert.equal(seen, loader);
	assert.equal(Host.prototype.setExtensionHeader, original);
	assert.throws(() => mountWithInventory(Host.prototype, factory => host.setExtensionHeader(factory), () => {
		throw new Error("broken header");
	}), /broken header/);
	assert.equal(Host.prototype.setExtensionHeader, original);
});

test("MCP cuenta servidores habilitados y respeta la precedencia por namespace", () => {
	const server = (name, enabled) => ({ name, config: { enabled } });
	const config = [server("project", true), server("local-docs", false)];
	const registered = [server("local_docs", true), server("extra", true), server("off", false)];
	assert.equal(countEnabledMcp(config, registered), 2);
});

test("rama Git: nombre, HEAD separado y fuera de repositorio", async () => {
	const cwd = "/fixture/worktree";
	for (const [answers, result] of [[["feature/a"], "feature/a"], [["", "a1b2c3d"], "HEAD separado (a1b2c3d)"], [["", ""], "—"]]) {
		const calls = [];
		const branch = await loadGitBranch(async (cmd, args, dir) => { calls.push([cmd, args, dir]); return answers[calls.length - 1]; }, cwd);
		assert.ok(calls.every(([cmd, , dir]) => cmd === "git" && dir === cwd));
		assert.equal(calls.length, answers.length);
		assert.equal(branch, result);
	}
});

test("HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho", async t => {
	const key = Symbol.for("pi-gomemory.dock");
	const previous = globalThis[key];
	t.after(() => {
		if (previous === undefined) delete globalThis[key];
		else globalThis[key] = previous;
	});
	const handlers = new Map();
	let factory;
	const ctx = { mode: "tui", cwd: "/fixture/project", ui: {
		setHeader: f => { factory = f; }, setStatus() {},
	} };
	registerBanner({ on: (name, h) => handlers.set(name, h), exec: async () => ({ code: 1, stdout: "" }) });
	await handlers.get("session_start")({}, ctx);
	t.after(() => handlers.get("session_shutdown")({}, ctx));
	const header = factory({}, {});
	const dock = globalThis[key] = { sidebarVisible: false, sidebarInset: 37 };
	// HCD-146: pi-tui dibuja primero la cabecera y después evalúa el overlay.
	const full36 = header.render(36);
	const beside = header.render(82);
	dock.sidebarVisible = true;
	dock.sidebarVisibleAt = width => width >= 100;
	assert.deepEqual(header.render(36), full36);
	dock.sidebarVisible = false;
	assert.deepEqual(header.render(120), beside);
	delete dock.sidebarVisibleAt;
	for (const width of [100, 120, 140, 180, 100]) {
		const full = header.render(width);
		const expected = header.render(width - 38);
		dock.sidebarVisible = true;
		assert.deepEqual(header.render(width), expected);
		dock.sidebarVisible = false;
		assert.deepEqual(header.render(width), full);
	}
});

test("el banner publica la versión del plugin en el pie y la retira al cerrar", async () => {
	const prevVersion = process.env.GOMEMORY_INSTALLED_VERSION;
	process.env.GOMEMORY_INSTALLED_VERSION = "gomemory 2.65.0";
	try {
		const handlers = new Map();
		const status = new Map();
		let factory;
		const ctx = { mode: "tui", cwd: "/fixture/project", ui: {
			setHeader: f => { factory = f; }, setStatus: (k, v) => status.set(k, v),
		} };
		registerBanner({ on: (name, h) => handlers.set(name, h), exec: async () => ({ code: 1, stdout: "" }) });
		await handlers.get("session_start")({}, ctx);
		assert.equal(status.get("gomemory-version"), "gomemory v2.65.0");
		const header = factory({}, {});
		const lines = strip(header.render(80).join("\n"));
		assert.doesNotMatch(lines, /gomemory v2\.65\.0|Alt\+P/);
		assert.match(lines, /Rama Git:\s+—[^\n]*\n[^\n]*Ruta:\s+\/fixture\/project/);
		assert.match(lines, /Skills: —\s+Extensiones: —\s+MCP: —/);
		assert.ok(header.render(25).every(line => strip(line).length <= 25));
		await handlers.get("session_shutdown")({}, ctx);
		assert.equal(status.get("gomemory-version"), undefined);
	} finally {
		if (prevVersion === undefined) delete process.env.GOMEMORY_INSTALLED_VERSION;
		else process.env.GOMEMORY_INSTALLED_VERSION = prevVersion;
	}
});

test("HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia", () => {
	assert.deepEqual([...HEADER_STYLES], ["mascot", "block", "signal", "minimal"]);
	assert.equal(normalizeHeaderStyle(" SIGNAL "), "signal");
	assert.equal(normalizeHeaderStyle("droplet"), "mascot");
	assert.equal(normalizeHeaderStyle("shadow"), "mascot");
	assert.equal(normalizeHeaderStyle("desconocido"), "mascot");

	const fakeTheme = {
		fg: (token, text) => `<${token}>${text}</${token}>`,
		bold: (text) => `<b>${text}</b>`,
	};
	const cleanTokens = (line) => strip(line.replace(/<\/?(?:muted|accent|dim|text|b)>/g, ""));

	// Mascota en modo noColor a 60 cols (sin lockup lateral) usa solo medios bloques y espacios;
	// desde 107 cols incluye el wordmark `pi-gomemory` trazado del logotipo oficial en sextantes (79×6) y el subtítulo al lado derecho.
	const mascotPlain = renderHeaderArt("mascot", 60, true);
	assert.equal(mascotPlain.length, 15);
	for (const row of mascotPlain) {
		assert.ok(row.length <= 60);
		assert.doesNotMatch(row, /[^\s▀▄█]/);
	}
	const mascotWide = renderHeaderArt("mascot", 110, true);
	assert.equal(mascotWide.length, 15);
	assert.match(mascotWide[9], /Harness Continual Development$/);
	assert.doesNotMatch(mascotWide[9], /[\u{1FB03}\u{1FB0B}]/u);
	const wordmarkEnd = Math.max(...mascotWide.slice(2, 8).map(row => Array.from(row.trimEnd()).length));
	assert.equal(Array.from(mascotWide[9]).length, wordmarkEnd, "el subtítulo termina alineado con la `y` de memory");
	const sextantRe = /[\u{1FB00}-\u{1FB3B}]/u;
	assert.ok(mascotWide.slice(2, 8).every(row => sextantRe.test(row)), "el wordmark del lockup ocupa las filas 2–7 en sextantes");
	const lockupWide = renderHeaderArt("mascot", 140, true);
	const leftGap = Math.min(...lockupWide.filter(r => r.trim()).map(r => r.search(/\S/)));
	const rightGap = 140 - Math.max(...lockupWide.map(r => Array.from(r).length));
	assert.ok(Math.abs(leftGap - rightGap) <= 1, "el lockup queda centrado en horizontal");
	assert.ok(!renderHeaderArt("mascot", 106, true).some(row => sextantRe.test(row)), "por debajo de 107 cols la mascota va sola");
	assert.ok(mascotWide.every(row => /^[\s▀▄█▌▐\u{1FB00}-\u{1FB3B}A-Za-z]*$/u.test(row)), "el lockup solo usa bloques, sextantes y el subtítulo");
	assert.ok(mascotWide.every(row => Array.from(row.trimEnd()).length <= 110));
	assert.equal(sextantChar(0), " ");
	assert.equal(sextantChar(63), "█");
	assert.equal(sextantChar(21), "▌");
	assert.equal(sextantChar(42), "▐");
	assert.equal(sextantChar(1), "\u{1FB00}");
	assert.equal(sextantChar(62), "\u{1FB3B}");

	// Mascota con tema `claude` estricto (como Pi Proxy: lanza si se pide un token en el plano equivocado).
	const fgTokens = {
		accent: "\x1b[38;2;224;122;95m",
		border: "\x1b[38;2;217;119;87m",
		text: "\x1b[38;2;245;239;230m",
		muted: "\x1b[38;2;184;173;163m",
		scrollbarTrack: "\x1b[38;2;26;23;21m",
		error: "\x1b[38;2;255;123;123m",
	};
	const bgTokens = {
		selectedBg: "\x1b[48;2;54;47;43m",
	};
	const claudeTheme = {
		fg: (token, text) => {
			if (!fgTokens[token]) throw new Error(`Unknown fg token: ${token}`);
			return `${fgTokens[token]}${text}\x1b[39m`;
		},
		bold: (text) => text,
		getFgAnsi: (token) => {
			if (!fgTokens[token]) throw new Error(`Unknown fg token: ${token}`);
			return fgTokens[token];
		},
		getBgAnsi: (token) => {
			if (!bgTokens[token]) throw new Error(`Unknown bg token: ${token}`);
			return bgTokens[token];
		},
	};
	const mascotClaude = renderHeaderArt("mascot", 110, false, claudeTheme);
	assert.equal(mascotClaude.length, 15);
	const joinedClaude = mascotClaude.join("\n");
	assert.ok(joinedClaude.includes("38;2;224;122;95m"), "cuerpo y 'go' usan accent de claude");
	// En claude `border` (#d97757) es tan claro como `accent`: el contorno se deriva oscureciendo accent
	// para conservar la silueta de mascota-dark.ans.
	assert.ok(joinedClaude.includes("38;2;134;73;57m"), "contorno de claude es accent oscurecido");
	assert.ok(joinedClaude.includes("38;2;245;239;230m"), "destello y 'memory' usan text de claude");
	assert.ok(joinedClaude.includes("38;2;184;173;163m"), "prefijo 'pi-' usa muted de claude");
	assert.ok(joinedClaude.includes("38;2;26;23;21m"), "ojos usan scrollbarTrack/abismo de claude");
	assert.ok(joinedClaude.includes("38;2;54;47;43m"), "sombra usa selectedBg de claude");
	assert.ok(joinedClaude.includes("38;2;255;123;123m"), "lengua usa error de claude");
	assert.ok(!joinedClaude.includes("109;207;252m"), "no debe quedar el cian fijo original");
	assert.ok(!joinedClaude.includes("5;111;224m"), "no debe quedar el azul fijo original");
	assert.ok(mascotClaude[9].includes("Harness Continual Development"));

	const block = renderHeaderArt("block", 80, false, fakeTheme);
	assert.equal(block.length, 8);
	assert.ok(block[7].includes("<muted>Harness Continual Development"));
	assert.ok(block.some(line => line.includes("<muted>") && line.includes("<accent>") && line.includes("<text>")));
	assert.ok(block.every(line => Array.from(cleanTokens(line)).length <= 80));
	const blockClaude = renderHeaderArt("block", 80, false, claudeTheme);
	assert.equal(blockClaude.length, 8);
	assert.doesNotMatch(blockClaude[7], /[\u{1FB03}\u{1FB0B}█]/u);
	assert.ok(blockClaude.join("\n").includes("38;2;184;173;163m"), "block usa muted de claude en pi-");
	assert.ok(blockClaude.join("\n").includes("38;2;224;122;95m"), "block usa accent de claude en go");
	assert.ok(blockClaude.join("\n").includes("38;2;245;239;230m"), "block usa text de claude en memory");
	const blockPlain = renderHeaderArt("block", 80, true);
	assert.equal(blockPlain.length, 8);
	assert.ok(blockPlain.slice(0, 6).every(row => Array.from(row).length <= 80 && /^[\s█▌▐\u{1FB00}-\u{1FB3B}]*$/u.test(row)));
	assert.equal(blockPlain[6], "");
	assert.equal(blockPlain[7].trim(), "Harness Continual Development");
	assert.ok(Array.from(blockPlain[7]).length <= 80);
	assert.ok(blockPlain.some(row => sextantRe.test(row)), "block usa el mismo trazo en sextantes que mascot");
	assert.deepEqual(renderHeaderArt("block", 78, true).length, 1, "por debajo de 79 cols block cae al wordmark compacto");

	const signal = renderHeaderArt("signal", 80, false, fakeTheme);
	assert.equal(signal.length, 4);
	assert.ok(signal.some(line => line.includes("<muted>") && line.includes("◆") && line.includes("<accent>") && line.includes("<text>")));
	const signalPlain = renderHeaderArt("signal", 80, true);
	assert.equal(signalPlain[3].trim(), "◆   H A R N E S S   C O N T I N U A L   ◆");
	assert.ok(signal.some(line => line.includes("H A R N E S S")));
	assert.ok(signal.every(line => Array.from(cleanTokens(line)).length <= 80));

	// La tarjeta comparte los bordes del arte (mascot y block) o su eje (signal, más estrecho que 70).
	const cardDetails = { version: "v2.1.0", branch: "main", path: "~/x", skills: 1, extensions: 2, mcp: 3 };
	const inkBox = rows => {
		const start = Math.min(...rows.filter(r => r.trim()).map(r => Array.from(r).findIndex(ch => ch !== " ")));
		return [start, Math.max(...rows.map(r => Array.from(r.trimEnd()).length))];
	};
	for (const w of [107, 110, 111, 168, 169]) {
		for (const style of ["mascot", "block"]) {
			const card = renderHeaderDetails(w, true, cardDetails, undefined, undefined, headerArtBox(style, w));
			assert.deepEqual(inkBox(card), inkBox(renderHeaderArt(style, w, true)), `${style} ${w}: la tarjeta coincide con los bordes del arte`);
		}
		const [s0, s1] = inkBox(renderHeaderArt("signal", w, true));
		const [c0, c1] = inkBox(renderHeaderDetails(w, true, cardDetails, undefined, undefined, headerArtBox("signal", w)));
		assert.ok(c1 - c0 === 70 && Math.abs((c0 + c1) - (s0 + s1)) <= 1, `signal ${w}: tarjeta de 70 centrada en el eje del arte`);
	}
	assert.equal(headerArtBox("mascot", 80), undefined, "sin lockup la tarjeta vuelve a 70 centrada");
	assert.equal(headerArtBox("minimal", 168), undefined);

	const minimal = renderHeaderArt("minimal", 80, false, fakeTheme);
	assert.deepEqual(minimal, []);

	// En terminal estrecha las variantes hacen fallback compacto sin desbordar el ancho.
	for (const style of ["mascot", "block", "signal"]) {
		const narrow = renderHeaderArt(style, 24, true);
		assert.equal(narrow.length, 1);
		assert.ok(narrow[0].length <= 24);
		assert.match(narrow[0], /pi-gomemory/);
	}

	// Persistencia en ~/.pi-gomemory/ui.json conservando las claves previas.
	const home = mkdtempSync(join(tmpdir(), "pi-gomemory-header-"));
	try {
		assert.equal(readHeaderStyle(home, {}), "mascot");
		writeHeaderStyle("block", home);
		assert.equal(readHeaderStyle(home, {}), "block");
		const uiPath = join(home, ".pi-gomemory", "ui.json");
		writeFileSync(uiPath, JSON.stringify({ theme: "claude", glyph_style: "nerd", install_fonts: true }), "utf8");
		writeHeaderStyle("signal", home);
		const saved = JSON.parse(readFileSync(uiPath, "utf8"));
		assert.equal(saved.theme, "claude");
		assert.equal(saved.glyph_style, "nerd");
		assert.equal(saved.install_fonts, true);
		assert.equal(saved.header_style, "signal");
		assert.equal(readHeaderStyle(home, { PI_GOMEMORY_HEADER: "minimal" }), "minimal");
	} finally {
		rmSync(home, { recursive: true, force: true });
	}
});

test("HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header", async () => {
	class FakeSettingsSelector {
		constructor() {
			this.list = {
				items: [
					{ id: "theme", label: "Theme", currentValue: "claude" },
					{ id: "hide-thinking", label: "Hide thinking", currentValue: "true" },
				],
			};
		}
		getSettingsList() {
			return this.list;
		}
	}

	let current = "mascot";
	const previews = [];
	const selected = [];
	const cancelled = [];
	const restore = injectHeaderStyleSetting(FakeSettingsSelector, {
		getCurrent: () => current,
		onPreview: (s) => previews.push(s),
		onSelect: (s) => { current = s; selected.push(s); },
		onCancel: (prev) => { current = prev; cancelled.push(prev); },
		createSubmenu: (items, cur, cbs) => ({ items, cur, cbs }),
	});

	try {
		const selector = new FakeSettingsSelector();
		const list = selector.getSettingsList();
		assert.equal(list.items.length, 3);
		assert.equal(list.items[1].id, "header-style");
		assert.equal(list.items[1].label, "Header style");
		assert.equal(list.items[1].currentValue, "mascot");
		// Segunda llamada es idempotente.
		assert.equal(selector.getSettingsList().items.length, 3);

		let doneVal;
		const sub = list.items[1].submenu("mascot", (v) => { doneVal = v; });
		sub.cbs.onSelectionChange("signal");
		assert.deepEqual(previews, ["signal"]);
		sub.cbs.onCancel();
		assert.deepEqual(cancelled, ["mascot"]);
		assert.equal(doneVal, undefined);

		const sub2 = list.items[1].submenu("mascot", (v) => { doneVal = v; });
		sub2.cbs.onSelect("block");
		assert.deepEqual(selected, ["block"]);
		assert.equal(doneVal, "block");
	} finally {
		restore();
	}

	// Comando /header cambia y notifica.
	const commands = new Map();
	const handlers = new Map();
	const notifications = [];
	const home = mkdtempSync(join(tmpdir(), "pi-gomemory-cmd-"));
	const prevHome = process.env.HOME;
	process.env.HOME = home;
	try {
		let renderCount = 0;
		let headerFactory;
		const ctx = {
			mode: "tui",
			cwd: "/fixture/project",
			ui: {
				setHeader: (f) => { headerFactory = f; },
				setStatus: () => {},
				notify: (msg, level) => notifications.push([msg, level]),
			},
		};
		registerBanner({
			on: (name, h) => handlers.set(name, h),
			registerCommand: (name, def) => commands.set(name, def),
			exec: async () => ({ code: 1, stdout: "" }),
		});
		assert.ok(commands.has("header"));
		await handlers.get("session_start")({}, ctx);
		const header = headerFactory({ requestRender: () => { renderCount++; } }, {});
		assert.ok(header.render(80).length > 10);
		await commands.get("header").handler("minimal", ctx);
		assert.equal(readHeaderStyle(home, {}), "minimal");
		assert.equal(header.render(80).length, 9);
		assert.ok(renderCount >= 1);
		assert.ok(notifications.some(([m]) => m.includes("minimal")));
	} finally {
		if (prevHome === undefined) delete process.env.HOME;
		else process.env.HOME = prevHome;
		rmSync(home, { recursive: true, force: true });
	}
});

test("HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado", async (t) => {
	class FakeSettingsSelector {
		constructor() {
			this.list = {
				items: [
					{ id: "theme", label: "Theme", currentValue: "nord" },
				],
			};
		}
		getSettingsList() {
			return this.list;
		}
	}
	class FakeSelectList {
		constructor(items, maxVisible, theme) {
			this.items = items;
			this.maxVisible = maxVisible;
			this.theme = theme;
			this.selectedIndex = 0;
		}
		setSelectedIndex(index) {
			this.selectedIndex = index;
		}
	}

	globalThis.__hcd130BannerHost = {
		SettingsSelectorComponent: FakeSettingsSelector,
		SelectList: FakeSelectList,
	};
	const hooks = registerHooks({
		resolve(specifier, context, next) {
			if (specifier === "@earendil-works/pi-coding-agent") {
				return { url: "hcd130://pi-coding-agent", shortCircuit: true };
			}
			if (specifier === "@earendil-works/pi-tui") {
				return { url: "hcd130://pi-tui", shortCircuit: true };
			}
			return next(specifier, context);
		},
		load(url, context, next) {
			if (url === "hcd130://pi-coding-agent") {
				return {
					format: "module",
					shortCircuit: true,
					source: "export const SettingsSelectorComponent = globalThis.__hcd130BannerHost.SettingsSelectorComponent; export const getSelectListTheme = () => ({});",
				};
			}
			if (url === "hcd130://pi-tui") {
				return {
					format: "module",
					shortCircuit: true,
					source: 'export const SelectList = globalThis.__hcd130BannerHost.SelectList; export const visibleWidth = (s) => s.replace(/\\x1b\\[[0-9;]*m/g, "").length; export const truncateToWidth = (s) => s;',
				};
			}
			return next(url, context);
		},
	});

	const home = mkdtempSync(join(tmpdir(), "pi-gomemory-hcd130-"));
	const prevHome = process.env.HOME;
	process.env.HOME = home;
	const handlers = new Map();
	const commands = new Map();
	const notifications = [];
	let headerFactory;
	let renderCount = 0;
	const ctx = {
		mode: "tui",
		cwd: "/fixture/project",
		ui: {
			setHeader: (f) => { headerFactory = f; },
			setStatus: () => {},
			notify: (msg, level) => notifications.push([msg, level]),
		},
	};

	t.after(async () => {
		await handlers.get("session_shutdown")?.({}, ctx);
		hooks.deregister();
		delete globalThis.__hcd130BannerHost;
		if (prevHome === undefined) delete process.env.HOME;
		else process.env.HOME = prevHome;
		rmSync(home, { recursive: true, force: true });
	});

	const uiDir = join(home, ".pi-gomemory");
	const uiPath = join(uiDir, "ui.json");
	mkdirSync(uiDir, { recursive: true });
	const initialRaw = '{"theme":"nord","header_style":"mascot"}\n';
	writeFileSync(uiPath, initialRaw, "utf8");

	registerBanner({
		on: (name, h) => handlers.set(name, h),
		registerCommand: (name, def) => commands.set(name, def),
		exec: async () => ({ code: 1, stdout: "" }),
	});
	await handlers.get("session_start")({}, ctx);
	const header = headerFactory({ requestRender: () => { renderCount++; } }, {});

	const selector = new FakeSettingsSelector();
	const headerEntry = selector.getSettingsList().items.find((item) => item.id === "header-style");
	assert.ok(headerEntry?.submenu, "Header style debe exponer submenú en /settings");

	// (a) Vista previa y cancelación con ui.json válido: sin escritura y sin notificaciones.
	let doneVal = "unset";
	const sub1 = headerEntry.submenu("mascot", (v) => { doneVal = v; });
	const rendersBeforePreview = renderCount;
	sub1.onSelectionChange({ value: "minimal" });
	assert.equal(readFileSync(uiPath, "utf8"), initialRaw, "onSelectionChange no debe escribir ui.json");
	assert.equal(header.render(80).length, 9, "la vista previa debe renderizar el estilo minimal");
	assert.ok(renderCount > rendersBeforePreview, "la vista previa debe solicitar repintado");
	assert.equal(notifications.length, 0, "la vista previa no debe emitir notificaciones");

	const rendersBeforeCancel = renderCount;
	sub1.onCancel();
	assert.equal(readFileSync(uiPath, "utf8"), initialRaw, "onCancel no debe escribir ui.json");
	assert.ok(header.render(80).length > 10, "onCancel debe restaurar el estilo previo");
	assert.ok(renderCount > rendersBeforeCancel, "onCancel debe solicitar repintado");
	assert.equal(doneVal, undefined);
	assert.equal(notifications.length, 0, "onCancel no debe emitir notificaciones");

	// (b) Confirmación con onSelect: persiste solo header_style y notifica info.
	const sub2 = headerEntry.submenu("mascot", (v) => { doneVal = v; });
	sub2.onSelect({ value: "signal" });
	assert.deepEqual(JSON.parse(readFileSync(uiPath, "utf8")), { theme: "nord", header_style: "signal" });
	assert.equal(doneVal, "signal");
	assert.ok(notifications.some(([m, level]) => level === "info" && m.includes("signal")));

	// (c) Con ui.json corrupto: preview/cancel siguen renderizando y onSelect avisa con warning.
	const corruptRaw = '{"theme":';
	writeFileSync(uiPath, corruptRaw, "utf8");
	notifications.length = 0;
	const sub3 = headerEntry.submenu("signal", (v) => { doneVal = v; });
	const rendersBeforeCorruptPreview = renderCount;
	sub3.onSelectionChange({ value: "minimal" });
	assert.equal(readFileSync(uiPath, "utf8"), corruptRaw, "preview con JSON corrupto no debe alterar ui.json");
	assert.equal(header.render(80).length, 9, "preview con JSON corrupto debe seguir cambiando la cabecera");
	assert.ok(renderCount > rendersBeforeCorruptPreview, "preview con JSON corrupto debe llamar requestRender");
	assert.equal(notifications.length, 0);

	sub3.onCancel();
	assert.equal(readFileSync(uiPath, "utf8"), corruptRaw, "cancel con JSON corrupto no debe alterar ui.json");
	assert.equal(notifications.length, 0);

	const sub4 = headerEntry.submenu("signal", (v) => { doneVal = v; });
	sub4.onSelect({ value: "block" });
	assert.equal(readFileSync(uiPath, "utf8"), corruptRaw, "onSelect con JSON corrupto debe conservar ui.json");
	assert.ok(notifications.some(([, level]) => level === "warning"), "onSelect fallido debe emitir warning en ui.notify");
});
