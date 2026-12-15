import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// HCD-133: riel láser de progreso bajo la ruta HCD del pie. Mismo arranque que
// gomemory-hcd116-footer.test.mjs: pi-tui sale de la instalación de Pi.
const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const status = await import('../extensions/gomemory-status.ts');
const { visibleWidth } = await import('@earendil-works/pi-tui');
hooks.deregister();
const theme = { fg: (_role, text) => text };
const glyphs = { mode: 'unicode', brand: '◆', branch: '' };
const unit = (lane, stage) => ({ unitId: 'HCD-133', lane, stage });

const center = (cell) => cell.start + Math.floor(cell.width / 2);

test('riel: dibujo de estela, haz, cabeza y etapas pendientes', () => {
	const layout = status.hcdRouteLayout(unit('fast', 'implement'), 180, theme, glyphs);
	const target = status.hcdRailTarget(layout);
	assert.equal(target, center(layout.cells[2]));
	const rail = Array.from(status.renderHcdRail(layout, target, theme, true));
	assert.equal(rail[target], '█');
	// Estela de puntos al principio y haz continuo hasta la cabeza.
	assert.equal(rail[0], '🬃');
	assert.ok(rail.slice(Math.ceil((target + 1) * 0.28), target).every((ch) => ch === '🬋'));
	// Una marca · bajo el centro de cada etapa pendiente; nada más tras la cabeza.
	const pending = layout.cells.filter((c) => c.state === 'pending').map(center);
	rail.forEach((ch, i) => {
		if (i <= target) return;
		assert.equal(ch, pending.includes(i) ? '·' : ' ', `columna ${i}`);
	});
	assert.equal(rail.length, pending.at(-1) + 1);
	assert.ok(rail.length <= layout.width);
	// En la última etapa no quedan marcas y la cabeza cae bajo close.
	const last = status.hcdRouteLayout(unit('full', 'close'), 180, theme, glyphs);
	const tail = Array.from(status.renderHcdRail(last, status.hcdRailTarget(last), theme, true));
	assert.equal(tail.length, center(last.cells.at(-1)) + 1);
	assert.equal(tail.at(-1), '█');
	assert.ok(!tail.includes('·'));
	// La cabeza a medio camino (animación) también deja marcas solo tras ella.
	const mid = Array.from(status.renderHcdRail(layout, 5, theme, true));
	assert.equal(mid[5], '█');
	assert.ok(mid.slice(6).every((ch) => ch === ' ' || ch === '·'));
	// Ruta recortada sin cápsulas o sin unidad: no hay riel.
	const cut = status.hcdRouteLayout(unit('full', 'implement'), 3, theme, glyphs);
	assert.deepEqual(cut.cells, []);
	assert.equal(status.hcdRailTarget(cut), null);
	assert.equal(status.renderHcdRail(cut, 0, theme, true), '');
	assert.equal(status.renderHcdRail(null, 0, theme, true), '');
});

test('riel: color del tema activo y sin tinta con NO_COLOR', (t) => {
	const saved = process.env.NO_COLOR;
	t.after(() => { if (saved === undefined) delete process.env.NO_COLOR; else process.env.NO_COLOR = saved; });
	delete process.env.NO_COLOR;
	const tag = (role, text) => `<${role}>${text}</${role}>`;
	const ansi = { accent: '\x1b[38;2;34;227;247m', text: '\x1b[38;2;229;244;255m' };
	const layout = status.hcdRouteLayout(unit('fast', 'implement'), 180, theme, glyphs);
	const target = status.hcdRailTarget(layout);
	// Tema con RGB: haz en accent, cabeza caliente (text mezclado con accent) y marcas en dim.
	const rgb = status.renderHcdRail(layout, target, { fg: tag, getFgAnsi: (role) => ansi[role] ?? '' });
	assert.match(rgb, /\x1b\[38;2;34;227;247m🬋/);
	assert.match(rgb, /\x1b\[1;38;2;200;241;254m█/);
	assert.match(rgb, /<dim>·<\/dim>/);
	// Tema solo con tokens: haz en accent, cabeza en text.
	const tokens = status.renderHcdRail(layout, target, { fg: tag });
	assert.match(tokens, /<accent>🬋+<\/accent>/u);
	assert.match(tokens, /<text>█<\/text>/);
	// NO_COLOR: mismos glifos, sin SGR ni tokens.
	process.env.NO_COLOR = '1';
	const plain = status.renderHcdRail(layout, target, { fg: tag, getFgAnsi: (role) => ansi[role] ?? '' });
	assert.doesNotMatch(plain, /\x1b|</);
	assert.equal(plain, status.renderHcdRail(layout, target, theme, true));
});

test('riel: avance por celdas y salto con movimiento reducido', () => {
	const walk = (from, to) => {
		const seen = [from];
		let head = from;
		for (let n = 0; n < 500 && head !== to; n++) seen.push(head = status.stepRailHead(head, to, false));
		return seen;
	};
	// Hacia delante y hacia atrás, sin pasarse y terminando exactamente en el destino.
	for (const [from, to] of [[0, 40], [40, 3], [10, 11], [7, 7]]) {
		const path = walk(from, to);
		assert.equal(path.at(-1), to);
		for (let i = 1; i < path.length; i++) {
			assert.ok(Math.abs(path[i] - to) < Math.abs(path[i - 1] - to), `${from}→${to} se acerca`);
			assert.ok(Math.min(path[i - 1], to) <= path[i] && path[i] <= Math.max(path[i - 1], to), `${from}→${to} no se pasa`);
		}
		assert.ok(path.length <= 25, `${from}→${to} en pocos pasos`);
	}
	// Llegada suave: los últimos pasos son de una celda.
	const long = walk(0, 90);
	assert.equal(long.at(-1) - long.at(-2), 1);
	// Primer dibujo, sin destino o con movimiento reducido: salta directo.
	assert.equal(status.stepRailHead(null, 30, false), 30);
	assert.equal(status.stepRailHead(4, null, false), null);
	assert.equal(status.stepRailHead(4, 30, true), 30);
	// Indicadores de movimiento reducido de gomemory.
	assert.equal(status.railMotionReduced({}, []), false);
	assert.equal(status.railMotionReduced({ GOMEMORY_NO_MOTION: '1' }, []), true);
	assert.equal(status.railMotionReduced({ GOMEMORY_REDUCED_MOTION: '1' }, []), true);
	assert.equal(status.railMotionReduced({ GOMEMORY_NO_MOTION: '0' }, []), false);
	assert.equal(status.railMotionReduced({}, ['node', 'pi', '--no-motion']), true);
});

test('riel: filas del pie bajo la ruta y antes del aire de sección', () => {
	const rows = (width, height, progress, rail) => status.layoutFooterRows(progress, 'mem', 'proyecto', Boolean(progress), status.footerPadding(width, height), rail);
	// Con altura: ruta, riel, aire, mem, aire, proyecto. El margen lateral alinea riel y ruta.
	assert.deepEqual(rows(120, 36, 'ruta', 'riel'), [' ruta', ' riel', '', ' mem', '', ' proyecto']);
	// Panel bajo: sin filas vacías, el riel sigue pegado a la ruta.
	assert.deepEqual(rows(120, 24, 'ruta', 'riel'), [' ruta', ' riel', ' mem', ' proyecto']);
	// Sin riel (sin unidad o sin columnas) el pie queda como estaba.
	assert.deepEqual(rows(120, 36, 'ruta', ''), [' ruta', '', ' mem', '', ' proyecto']);
	assert.deepEqual(rows(120, 36, 'ruta'), [' ruta', '', ' mem', '', ' proyecto']);
	assert.deepEqual(rows(24, 18, '', 'riel'), ['mem', 'proyecto']);
});

test('riel: geometría de la ruta mostrada', () => {
	const layout = (lane, stage, width = 180) => status.hcdRouteLayout(unit(lane, stage), width, theme, glyphs);
	const full = layout('fast', 'implement');
	assert.equal(full.text, status.renderHcdRoute(unit('fast', 'implement'), 180, theme, glyphs));
	assert.equal(full.width, visibleWidth(full.text));
	assert.deepEqual(full.cells.map((c) => c.state), ['done', 'done', 'active', 'pending', 'pending']);
	assert.deepEqual(full.cells[2], { start: visibleWidth('✓ define → ✓ tasks → '), width: visibleWidth('● implement'), state: 'active' });
	// Cada cápsula empieza donde lo dice el texto.
	for (const cell of full.cells) assert.match(full.text.slice(cell.start), /^[✓●○] /);
	// Forma con elipsis: solo la cápsula activa tiene columnas.
	const narrow = layout('full', 'implement', 40);
	assert.equal(narrow.text, '… → ● implement → …');
	assert.deepEqual(narrow.cells, [{ start: 4, width: visibleWidth('● implement'), state: 'active' }]);
	// Sin unidad o sin etapa conocida no hay ruta ni riel.
	assert.equal(status.hcdRouteLayout(null, 80, theme, glyphs), null);
	assert.equal(status.hcdRouteLayout(unit('fast', 'nope'), 80, theme, glyphs), null);
	for (let width = 1; width < 90; width++) {
		const l = layout('full', 'verify', width);
		if (!l) continue;
		assert.ok(l.width <= width);
		for (const c of l.cells) assert.ok(c.start + c.width <= l.width);
	}
});
