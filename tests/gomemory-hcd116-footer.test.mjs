import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// The extensions are loaded by Pi, which supplies pi-tui. Pick up that same
// installed library when testing the renderer outside Pi with Node 22.
const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
// Resolve pi-tui once, before registering the hook: since Node 26, require.resolve
// also goes through registerHooks, so calling it inside the hook recursed forever.
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const status = await import('../extensions/gomemory-status.ts');
const { renderHcdRoute, hcdState } = status;
const { default: installTasks } = await import('../extensions/gomemory-tasks.ts');
const { visibleWidth } = await import('@earendil-works/pi-tui');
hooks.deregister();
const theme = { fg: (_role, text) => text };
const glyphs = { mode: 'unicode', brand: '◆', branch: '' };
const unit = (lane, stage) => ({ unitId: 'HCD-116', lane, stage });

test('actividad del modelo: streaming, herramientas paralelas, fin y ancho', () => {
	const callbacks = new Map();
	const history = [];
	status.observeModelActivity({ on: (event, fn) => callbacks.set(event, fn) }, (state) => history.push(state));
	const emit = (event, data = {}) => callbacks.get(event)?.(data);
	const delta = (type) => emit('message_update', { assistantMessageEvent: { type } });
	const stage = unit('fast', 'implement');
	const progress = (width) => status.renderFooterProgress(stage, history.at(-1), width, theme, glyphs);
	emit('turn_start');
	delta('thinking_start'); delta('thinking_delta');
	assert.deepEqual(history, ['running', 'thinking']);
	assert.match(progress(180), /● implement.*Modelo: Razonando/);
	delta('text_start');
	assert.equal(history.at(-1), 'responding');
	emit('tool_execution_start', { toolCallId: 'one' });
	emit('tool_execution_start', { toolCallId: 'two' });
	emit('tool_execution_end', { toolCallId: 'one' });
	assert.equal(history.at(-1), 'tool');
	assert.match(progress(180), /● implement.*Modelo: Ejecutando herramienta/);
	assert.match(progress(28), /impl.*Herr/);
	for (let width = 1; width < 80; width++) assert.ok(visibleWidth(progress(width)) <= width);
	assert.match(status.renderFooterProgress(null, 'tool', 80, theme, glyphs), /Modelo: Ejecutando herramienta/);
	emit('tool_execution_end', { toolCallId: 'two' });
	assert.equal(history.at(-1), 'running');
	emit('agent_settled');
	assert.equal(history.at(-1), null);
	assert.doesNotMatch(progress(180), /Modelo/);
	emit('turn_start'); emit('session_shutdown');
	assert.equal(history.at(-1), null);
});

test('ruta HCD: carril, avance, retroceso y ancho', () => {
	const render = (lane, stage, width = 180) => renderHcdRoute(unit(lane, stage), width, theme, glyphs);
	// HCD-133: sin píldora /hcd; la ruta empieza en la primera etapa del carril.
	assert.equal(render('fast', 'implement'), '✓ define → ✓ tasks → ● implement → ○ verify → ○ close');
	assert.equal(render('full', 'approve'), '✓ define → ✓ clarify → ● approve → ○ slice → ○ tasks → ○ implement → ○ verify → ○ close');
	assert.equal(render('full', 'implement', 40), '… → ● implement → …');
	for (let width = 1; width < 120; width++) assert.doesNotMatch(render('full', 'implement', width), /\/hcd/);
	assert.match(render('fast', 'clarify'), /✓ define → ● clarify → ○ tasks/);
	assert.match(render('fast', 'verify'), /✓ implement → ● verify/);
	assert.match(render('fast', 'implement', 18), /● implement/);
	for (let width = 1; width < 70; width++) assert.ok(visibleWidth(render('full', 'implement', width)) <= width);
	assert.equal(renderHcdRoute(null, 80, theme, glyphs), '');
	assert.doesNotMatch(render('unknown', 'implement'), /✓|○/);
});

test('ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable', (t) => {
	const saved = process.env.NO_COLOR;
	delete process.env.NO_COLOR;
	t.after(() => { if (saved !== undefined) process.env.NO_COLOR = saved; });
	const colors = {
		...theme,
		getBgAnsi: (role) => role === 'customMessageBg' ? '\x1b[48;2;50;28;84m' : '\x1b[48;2;20;30;50m',
		getFgAnsi: () => '\x1b[38;2;245;245;255m',
	};
	const route = renderHcdRoute(unit('full', 'close'), 160, colors, glyphs);
	const pills = Array.from(route.matchAll(/\x1b\[48;[^m]+m\x1b\[38;[^m]+m\x1b\[1m ([^\x1b]+) \x1b\[0m/g), (m) => m[1]);
	assert.deepEqual(pills, ['✓ define', '✓ clarify', '✓ approve', '✓ slice', '✓ tasks', '✓ implement', '✓ verify', '● close']);
	// HCD-134: la etapa activa ya no usa customMessageBg; va sobre el accent aclarado.
	assert.doesNotMatch(route, /\x1b\[48;2;50;28;84m/);
	assert.match(route, /\x1b\[48;2;245;245;255m\x1b\[38;2;0;0;0m\x1b\[1m ● close/);
	assert.deepEqual(status.footerPadding(132, 36), { inset: 1, sectionGap: true, metricsGap: true });
	assert.deepEqual(status.footerPadding(38, 30), { inset: 1, sectionGap: false, metricsGap: true });
	assert.deepEqual(status.footerPadding(132, 18), { inset: 1, sectionGap: false, metricsGap: false });
	assert.deepEqual(status.footerPadding(24, 30), { inset: 0, sectionGap: false, metricsGap: true });
});

test('margen entre mem y proyecto: una fila vacía solo con altura suficiente', () => {
	const render = (width, height, progress = '', hasUnit = false) => {
		const padding = status.footerPadding(width, height);
		return status.layoutFooterRows(progress, 'mem', ' proyecto', hasUnit, padding);
	};
	assert.deepEqual(render(120, 36, '/hcd', true), [' /hcd', '', ' mem', '', '  proyecto']);
	assert.deepEqual(render(38, 30), [' mem', '', '  proyecto']);
	// La actividad del modelo sin unidad HCD también se separa de mem.
	assert.deepEqual(render(120, 36, 'Modelo: Ejecutando'), [' Modelo: Ejecutando', '', ' mem', '', ' ' + render(120, 36).at(-1).trimStart()]);
	assert.deepEqual(render(120, 24, '/hcd', true), [' /hcd', ' mem', '  proyecto']);
	assert.deepEqual(render(24, 18), ['mem', ' proyecto']);
});

test('ruta HCD: recibe cambios del motor con el panel de tareas oculto', async () => {
	const callbacks = new Map();
	const commands = new Map();
	const ctx = { cwd: '/tmp', ui: { setWidget() {}, notify() {} } };
	let response = { ok: true, unit_id: 'HCD-116', lane: 'fast', stage: 'define', state: 'active', tasks: [] };
	installTasks({
		on: (event, fn) => callbacks.set(event, fn),
		registerCommand: (name, cmd) => commands.set(name, cmd.handler),
		exec: async () => ({ code: 0, stdout: JSON.stringify(response) }),
	});
	try {
		await callbacks.get('session_start')({}, ctx);
		assert.deepEqual(hcdState().unit, unit('fast', 'define'));
		await commands.get('tasks')('', ctx);
		response = { ...response, lane: 'full' };
		await callbacks.get('agent_end')({}, ctx);
		assert.deepEqual(hcdState().unit, unit('full', 'define'));
		response.stage = 'approve';
		await callbacks.get('tool_result')({ toolName: 'bash', input: { command: 'mem hcd show' } }, ctx);
		assert.deepEqual(hcdState().unit, unit('full', 'approve'));
		response.state = 'closed';
		await callbacks.get('agent_end')({}, ctx);
		assert.equal(hcdState().unit, null);
	} finally {
		await callbacks.get('session_shutdown')({}, ctx);
	}
});
