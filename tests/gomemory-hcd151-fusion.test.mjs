import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// Igual que gomemory-hcd116-footer: pi-tui sale de la instalación de Pi.
const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const fusion = await import('../extensions/lib/hcd-fusion.ts');
const status = await import('../extensions/gomemory-status.ts');
const { default: installTasks } = await import('../extensions/gomemory-tasks.ts');
const { piBlock, buildSection } = await import('../extensions/gomemory-context.ts');
const { visibleWidth } = await import('@earendil-works/pi-tui');
hooks.deregister();

const theme = { fg: (_role, text) => text };
const glyphs = { mode: 'unicode', brand: '◆', branch: '' };
const unit = (lane, stage, next = '') => ({ unitId: 'HCD-151', lane, stage, next });
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');

test('isFusionStep: solo cuando el motor dirige a hcd-fusion', () => {
	assert.equal(fusion.isFusionStep(unit('fast', 'close', 'hcd-fusion')), true);
	assert.equal(fusion.isFusionStep(unit('full', 'verify', 'hcd-fusion')), true);
	assert.equal(fusion.isFusionStep(unit('fast', 'close', 'hcd-close')), false);
	assert.equal(fusion.isFusionStep(null), false);
	assert.equal(fusion.isFusionStep({ unitId: 'x', stage: 'close' }), false);
});

test('fusionLabel: el brillo avanza con los cuadros y el ancho no cambia', () => {
	const frames = Array.from({ length: 8 }, (_, i) => fusion.fusionLabel('fusión', i, true));
	assert.ok(new Set(frames).size > 1, 'la animación cambia entre cuadros');
	for (const f of frames) {
		assert.equal(visibleWidth(f), visibleWidth(frames[0]));
		assert.match(strip(f), /^. fusión$/);
		// Solo subrayado y su cierre: no rompe el fondo de la cápsula.
		for (const sgr of f.match(/\x1b\[[0-9;]*m/g) ?? []) assert.match(sgr, /^\x1b\[(4|24)m$/);
	}
	assert.equal(fusion.fusionLabel('fusión', 3, false), `${fusion.FUSION_GLYPH} fusión`, 'sin animación: fijo y sin SGR');
});

test('ruta HCD: fusión como subetapa activa entre verify y close', (t) => {
	const saved = process.env.NO_COLOR;
	process.env.NO_COLOR = '1';
	t.after(() => { if (saved === undefined) delete process.env.NO_COLOR; else process.env.NO_COLOR = saved; });
	const render = (lane, stage, next, width = 200) => status.renderHcdRoute(unit(lane, stage, next), width, theme, glyphs);
	const g = fusion.FUSION_GLYPH;
	assert.equal(render('fast', 'close', 'hcd-fusion'), `✓ define → ✓ tasks → ✓ implement → ✓ verify → ${g} fusión → ○ close`);
	assert.equal(render('full', 'verify', 'hcd-fusion'), `✓ define → ✓ clarify → ✓ approve → ✓ slice → ✓ tasks → ✓ implement → ✓ verify → ${g} fusión → ○ close`);
	assert.equal(render('fast', 'close', 'hcd-close'), '✓ define → ✓ tasks → ✓ implement → ✓ verify → ● close');
	assert.match(render('fast', 'close', 'hcd-fusion', 40), new RegExp(`${g} fus`));
	for (let width = 1; width < 120; width++) assert.ok(visibleWidth(render('full', 'close', 'hcd-fusion', width)) <= width, `ancho ${width}`);
});

test('ruta HCD: con color la cápsula de fusión se anima sin perder el fondo', (t) => {
	const saved = process.env.NO_COLOR;
	delete process.env.NO_COLOR;
	t.after(() => { if (saved !== undefined) process.env.NO_COLOR = saved; });
	const colors = { ...theme, getBgAnsi: () => '\x1b[48;2;20;30;50m', getFgAnsi: () => '\x1b[38;2;180;140;255m' };
	const at = (now) => status.renderHcdRoute(unit('fast', 'close', 'hcd-fusion'), 200, colors, glyphs, now);
	const a = at(0);
	const b = at(fusion.FUSION_FRAME_MS * 3);
	assert.notEqual(a, b, 'cambia con la hora');
	assert.match(strip(a), /✓ verify.*fusión.*○ close/);
	assert.doesNotMatch(a, /\x1b\[0m[^\x1b]*fusión/, 'ningún reinicio corta la cápsula antes del texto');
});

test('estado compartido: cambiar solo next avisa a los suscriptores', () => {
	let calls = 0;
	const off = status.hcdState().subscribe(() => calls++);
	try {
		status.hcdState().set(unit('fast', 'close', 'hcd-fusion'));
		const before = calls;
		status.hcdState().set(unit('fast', 'close', 'hcd-close'));
		assert.equal(calls, before + 1);
		assert.equal(status.hcdState().unit.next, 'hcd-close');
	} finally {
		off();
		status.hcdState().set(null);
	}
});

test('temporizador de fusión: solo vive durante la fusión', () => {
	let renders = 0;
	const timers = new Set();
	const clock = {
		setInterval: (fn, ms) => { const h = { fn, ms, unref() {} }; timers.add(h); return h; },
		clearInterval: (h) => timers.delete(h),
	};
	const ticker = fusion.createFusionTicker(() => renders++, clock);
	ticker.sync(unit('fast', 'implement', 'hcd-implement'));
	assert.equal(timers.size, 0);
	ticker.sync(unit('fast', 'close', 'hcd-fusion'));
	ticker.sync(unit('fast', 'close', 'hcd-fusion'));
	assert.equal(timers.size, 1, 'un solo temporizador');
	[...timers][0].fn();
	assert.equal(renders, 1);
	assert.equal([...timers][0].ms, fusion.FUSION_FRAME_MS);
	ticker.sync(unit('fast', 'close', 'hcd-close'));
	assert.equal(timers.size, 0, 'se para al salir de la fusión');
	ticker.sync(unit('fast', 'close', 'hcd-fusion'));
	ticker.stop();
	assert.equal(timers.size, 0, 'se para al cerrar la sesión');
});

test('regla ACR/ADM: solo durante la fusión, con la forma de Pi y las condiciones de la skill', () => {
	const normal = piBlock([]);
	assert.doesNotMatch(normal, /ACR/);
	assert.equal(buildSection(undefined, []), normal);
	const during = piBlock([], { fusion: true });
	assert.ok(during.startsWith(normal.split('\n- Si falla')[0]), 'conserva el bloque normal');
	const line = during.split('\n').find((l) => l.startsWith('- Fusión HCD'));
	assert.ok(line, 'línea de fusión presente');
	for (const piece of [/\/hcd-fusion/, /solo si la fusión se ejecutó/, /una vez por unidad/, /socratica_questions/, /mode='decision'/, /No \(por defecto\) · ADM · ACR · ACR\+ADM/, /No la repitas en prosa/, /Revisión externa:/, /## Fusión/, /ui_unavailable/, /HCD-132/]) {
		assert.match(line, piece);
	}
	assert.equal(buildSection(undefined, [], { fusion: true }), during);
});

test('tareas: guarda next y avisa una vez por unidad al entrar en la fusión', async () => {
	const callbacks = new Map();
	const sent = [];
	const ctx = { cwd: '/tmp', ui: { setWidget() {}, notify() {} } };
	let response = { ok: true, unit_id: 'HCD-151', lane: 'fast', stage: 'implement', state: 'active', tasks: [], next_action: { skill: 'hcd-implement' } };
	installTasks({
		on: (event, fn) => callbacks.set(event, fn),
		registerCommand() {},
		exec: async () => ({ code: 0, stdout: JSON.stringify(response) }),
		sendMessage: (msg, opts) => sent.push({ msg, opts }),
	});
	try {
		await callbacks.get('session_start')({}, ctx);
		assert.equal(status.hcdState().unit.next, 'hcd-implement');
		assert.equal(sent.length, 0);
		response = { ...response, stage: 'close', next_action: { skill: 'hcd-fusion' } };
		await callbacks.get('agent_end')({}, ctx);
		assert.equal(status.hcdState().unit.next, 'hcd-fusion');
		assert.equal(sent.length, 1);
		assert.equal(sent[0].opts?.deliverAs, 'steer');
		assert.equal(sent[0].msg.content, fusion.FUSION_RULE);
		await callbacks.get('agent_end')({}, ctx);
		assert.equal(sent.length, 1, 'no repite el aviso en la misma unidad');
	} finally {
		await callbacks.get('session_shutdown')({}, ctx);
		status.hcdState().set(null);
	}
});
