import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import registerBanner, { countEnabledMcp, loadGitBranch, mountWithInventory, renderHeaderDetails } from "../extensions/gomemory-banner.ts";

const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, "");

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
