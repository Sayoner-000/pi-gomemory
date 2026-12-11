import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// HCD-112: vista compacta de herramientas con paridad pi-open-tui
// (cabecera Tool(arg), resúmenes, árbol de codemode, tool_search, MCP y /toolview).

const mod = await import('../extensions/gomemory-diff.ts');
const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');
const rows = (input) => mod.formatToolProgressLines({ isPartial: false, expanded: false, width: 100, ...input }).map(strip);
const text = (t, extra = {}) => ({ content: [{ type: 'text', text: t }], ...extra });

test('HCD-112 cabecera: Tool(arg) con rango en read, MCP servidor.tool y Tool Search', () => {
	assert.equal(rows({ toolName: 'read', args: { path: 'footer.ts', offset: 1, limit: 120 }, result: text('a') })[0], ' ● Read(footer.ts:1-120)');
	assert.equal(rows({ toolName: 'read', args: { path: 'footer.ts' }, result: text('a') })[0], ' ● Read(footer.ts)');
	assert.equal(rows({ toolName: 'bash', args: { command: 'npm test' }, result: text('ok') })[0], ' ● Bash(npm test)');
	assert.equal(rows({ toolName: 'tool_search', args: { query: 'browser screenshot' }, result: text('x') })[0], ' ● Tool Search(browser screenshot)');
	assert.equal(rows({ toolName: 'mcp__codegraph__codegraph_explore', args: { query: 'Foo' }, result: text('x') })[0], ' ● codegraph.codegraph_explore(Foo)');
	const code = 'const results = await Promise.allSettled([\n  a,\n  b,\n]);';
	assert.equal(rows({ toolName: 'codemode', args: { code }, result: text('x') })[0], ' ● Codemode(const results = await Promise.allSettled([ … (+3 líneas))');
	const live = mod.formatToolProgressLines({ toolName: 'bash', args: { command: 'npm test' }, isPartial: true, expanded: false, elapsedMs: 1250, width: 80, now: 0 }).map(strip);
	assert.equal(live[0], ' ⠋ Bash(npm test) · 1.3s');
});

test('HCD-112 resumen: Listo · N líneas · duración y Error · …', () => {
	const ok = rows({ toolName: 'bash', args: { command: 'npm test' }, result: text('l1\nl2\nl3', { durationMs: 6400 }) });
	assert.deepEqual(ok, [' ● Bash(npm test)', ' ╰ Listo · 3 líneas · 6.4s']);
	assert.deepEqual(rows({ toolName: 'read', args: { path: 'a.ts' }, result: text('a\nb', { durationMs: 12 }) }), [' ● Read(a.ts)', ' ╰ 2 líneas']);
	const err = rows({ toolName: 'bash', args: { command: 'false' }, result: text('boom\ndetalle', { isError: true }) });
	assert.equal(err[0], ' × Bash(false)');
	assert.equal(err[1], ' │ Error · boom');
	assert.equal(err[2], ' ╰ detalle');
});

test('HCD-112 codemode: árbol de llamadas internas con cierre Listo · N llamadas', () => {
	const calls = [
		{ name: 'read', args: '{"path":"src/config.ts"}', status: 'ok', durationMs: 12 },
		{ name: 'find', args: '{"pattern":"*test.ts"}', status: 'ok', durationMs: 18 },
		{ name: 'bash', args: '{"command":"npm test"}', status: 'error', durationMs: 2600 },
	];
	const out = rows({ toolName: 'codemode', args: { code: 'await tools.read()' }, result: { content: [{ type: 'text', text: 'x\n42 tests passed' }], details: { calls }, durationMs: 2700 } });
	assert.deepEqual(out, [
		' ● Codemode(await tools.read())',
		' │ ✓ Read(src/config.ts) · 12ms',
		' │ ✓ Find(*test.ts) · 18ms',
		' │ × Bash(npm test) · 2.6s',
		' ╰ Listo · 3 llamadas · 2.7s',
		'   42 tests passed',
	]);
	const many = Array.from({ length: 12 }, (_, i) => ({ name: 'read', args: `{"path":"f${i}"}`, status: 'ok' }));
	const collapsed = rows({ toolName: 'codemode', args: { code: 'x' }, result: { content: [], details: { calls: many } } });
	assert.ok(collapsed.some((l) => l.includes('… +4 llamadas más')), collapsed.join('\n'));
	assert.match(collapsed.at(-1), /╰ Listo · 12 llamadas$/);
	const expanded = rows({ toolName: 'codemode', expanded: true, args: { code: 'x' }, result: { content: [], details: { calls: many } } });
	assert.ok(expanded.some((l) => l.includes('Read(f11)')));
});

test('HCD-112 tool_search: Cargó N herramientas · duración y sus nombres', () => {
	const out = rows({ toolName: 'tool_search', args: { query: 'browser' }, result: text('Loaded 3 tools.', { durationMs: 24, details: { loaded: ['browser_snapshot', 'browser_click', 'browser_screenshot'] } }) });
	assert.deepEqual(out, [
		' ● Tool Search(browser)',
		' ╰ Cargó 3 herramientas · 24ms',
		'   browser_snapshot · browser_click · browser_screenshot',
	]);
	const none = rows({ toolName: 'tool_search', args: { query: 'zzz' }, result: text('No matching tools found.', { details: { loaded: [] } }) });
	assert.equal(none[1], ' ╰ Sin coincidencias');
});

test('HCD-112 cobertura: codemode, tool_search y MCP compactos; extensiones con su renderizador', () => {
	class Tool { render() { return ['NATIVO']; } }
	const restore = mod.installToolProgressPatch(Tool);
	try {
		const make = (toolName) => Object.assign(new Tool(), { toolName, toolDefinition: { renderCall() {}, renderResult() {} }, args: {}, isPartial: false, result: text('ok') });
		for (const name of ['codemode', 'tool_search', 'mcp__gomemory__get_context']) {
			assert.notDeepEqual(make(name).render(80), ['NATIVO'], name);
		}
		assert.deepEqual(make('socratica_questions').render(80), ['NATIVO']);
	} finally { restore(); }
});

test('HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves', () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hcd112-'));
	try {
		assert.equal(mod.resolveToolView({ homeDir: home, env: {} }), 'compact');
		assert.equal(mod.resolveToolView({ homeDir: home, env: { PI_GOMEMORY_TOOL_VIEW: 'native' } }), 'native');
		assert.equal(mod.resolveToolView({ homeDir: home, env: { PI_GOMEMORY_TOOL_VIEW: 'raro' } }), 'compact');
		fs.mkdirSync(path.join(home, '.pi-gomemory'));
		fs.writeFileSync(path.join(home, '.pi-gomemory', 'ui.json'), JSON.stringify({ glyph_style: 'nerd' }));
		mod.saveToolView('native', home);
		const saved = JSON.parse(fs.readFileSync(path.join(home, '.pi-gomemory', 'ui.json'), 'utf8'));
		assert.deepEqual(saved, { glyph_style: 'nerd', tool_view: 'native' });
		assert.equal(mod.resolveToolView({ homeDir: home, env: { PI_GOMEMORY_TOOL_VIEW: 'compact' } }), 'native');
	} finally { fs.rmSync(home, { recursive: true, force: true }); }
});

test('HCD-112 toolview: /toolview cambia en vivo y native usa el render original de Pi', async () => {
	const home = fs.mkdtempSync(path.join(os.tmpdir(), 'hcd112-cmd-'));
	const prevHome = process.env.HOME;
	process.env.HOME = home;
	const commands = {};
	const notes = [];
	mod.default({ on() {}, registerCommand: (name, def) => { commands[name] = def; } });
	class Tool { render() { return ['NATIVO']; } }
	const restore = mod.installToolProgressPatch(Tool);
	try {
		assert.ok(commands.toolview, 'debe registrar /toolview');
		const ctx = { ui: { notify: (m) => notes.push(m) } };
		const tool = Object.assign(new Tool(), { toolName: 'bash', args: { command: 'ls' }, isPartial: false, result: text('a') });
		await commands.toolview.handler('native', ctx);
		assert.deepEqual(tool.render(80), ['NATIVO']);
		await commands.toolview.handler('compact', ctx);
		assert.notDeepEqual(tool.render(80), ['NATIVO']);
		await commands.toolview.handler('', ctx);
		assert.deepEqual(tool.render(80), ['NATIVO'], 'sin argumento alterna');
		assert.equal(JSON.parse(fs.readFileSync(path.join(home, '.pi-gomemory', 'ui.json'), 'utf8')).tool_view, 'native');
		assert.ok(notes.length === 3 && notes.every((n) => /Vista de herramientas/.test(n)));
		await commands.toolview.handler('compact', ctx);
	} finally {
		restore();
		process.env.HOME = prevHome;
		fs.rmSync(home, { recursive: true, force: true });
	}
});

test('HCD-114 codemode en vivo: muestra llamadas internas durante isPartial con iconos de estado', () => {
	const calls = [
		{ name: 'read', args: '{"path":"a.ts"}', status: 'ok', durationMs: 10 },
		{ name: 'bash', args: '{"command":"go test ./..."}', status: 'running' },
	];
	const out = mod.formatToolProgressLines({
		toolName: 'codemode',
		args: { code: 'await tools.bash({ command: "go test ./..." })' },
		isPartial: true,
		expanded: false,
		elapsedMs: 420,
		width: 100,
		now: 0,
		result: { content: [], details: { calls } },
	}).map(strip);
	assert.ok(out.some((l) => l.includes('✓ Read(a.ts) · 10ms')), out.join('\n'));
	assert.ok(out.some((l) => l.includes('… Bash(go test ./...)')), out.join('\n'));
	assert.ok(!out.some((l) => l.includes('× Bash')), 'running no debe pintarse como error ×:\n' + out.join('\n'));
});

test('HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ○ en cancelled', () => {
	const truncatedBash = '{"command":"git log --oneline -n 20 && go test ./pkg/installer -v...';
	const calls = [
		{ name: 'bash', args: truncatedBash, status: 'ok', durationMs: 55 },
		{ name: 'bash', args: '{"command":"sleep 99"}', status: 'cancelled' },
	];
	const out = rows({
		toolName: 'codemode',
		args: { code: 'await tools.bash()' },
		result: { content: [{ type: 'text', text: 'ok' }], details: { calls }, durationMs: 80 },
	});
	assert.ok(out.some((l) => l.includes('✓ Bash(git log --oneline -n 20 && go test ./pkg/installer -v...)')), out.join('\n'));
	assert.ok(out.some((l) => l.includes('○ Bash(sleep 99)')), out.join('\n'));
});
