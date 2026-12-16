import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// HCD-134: cápsula activa visible y latido de la cabeza del riel, como el concepto
// «Riel · 1 fila». Mismo arranque que gomemory-hcd133-rail.test.mjs.
const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const status = await import('../extensions/gomemory-status.ts');
const banner = await import('../extensions/gomemory-banner.ts');
hooks.deregister();

const glyphs = { mode: 'unicode', brand: '◆', branch: '' };
const unit = (lane, stage) => ({ unitId: 'HCD-134', lane, stage });
const sgr = (channel, [r, g, b]) => `\x1b[${channel};2;${r};${g};${b}m`;

// Paleta gomemory: accent, text y fondo de la terminal (scrollbarTrack) del concepto.
const FG = {
	accent: [34, 227, 247], text: [229, 244, 255], scrollbarTrack: [6, 19, 40],
	success: [34, 227, 247], muted: [145, 169, 197], dim: [99, 120, 151], customMessageLabel: [157, 140, 240],
};
const BG = { selectedBg: [19, 46, 76], customMessageBg: [22, 21, 64] };
const makeTheme = (fg = FG, bg = BG) => ({
	fg: (role, text) => (fg[role] ? sgr(38, fg[role]) : '') + text + '\x1b[0m',
	bold: (text) => `\x1b[1m${text}\x1b[22m`,
	getFgAnsi: (role) => (fg[role] ? sgr(38, fg[role]) : ''),
	getBgAnsi: (role) => (bg[role] ? sgr(48, bg[role]) : ''),
});
const theme = makeTheme();
const tokenTheme = { fg: (role, text) => `<${role}>${text}</${role}>`, bold: (text) => `<b>${text}</b>` };

const withColor = (t) => {
	const saved = process.env.NO_COLOR;
	delete process.env.NO_COLOR;
	t.after(() => { if (saved !== undefined) process.env.NO_COLOR = saved; });
};

test('riel134: cápsula activa con accent aclarado y texto del fondo en negrita', (t) => {
	withColor(t);
	const route = status.hcdRouteLayout(unit('fast', 'implement'), 180, theme, glyphs).text;
	// accent #22e3f7 + 15 % de text #e5f4ff = #3fe6f8; texto #061328 (fondo de la terminal).
	assert.ok(route.includes(`${sgr(48, [63, 230, 248])}${sgr(38, [6, 19, 40])}\x1b[1m ● implement \x1b[0m`), JSON.stringify(route));
	assert.ok(!route.includes(sgr(48, BG.customMessageBg)), 'la etapa activa ya no usa customMessageBg');
	// Hechas y pendientes siguen sobre selectedBg con success / muted.
	assert.ok(route.includes(`${sgr(48, BG.selectedBg)}${sgr(38, FG.success)}\x1b[1m ✓ define \x1b[0m`));
	assert.ok(route.includes(`${sgr(48, BG.selectedBg)}${sgr(38, FG.muted)}\x1b[1m ○ verify \x1b[0m`));
	// Fondo de terminal claro sobre un accent claro: no llega a 4,5:1 y cae a negro.
	const light = makeTheme({ ...FG, accent: [250, 250, 250], text: [255, 255, 255], scrollbarTrack: [240, 240, 240] });
	const fallback = status.hcdRouteLayout(unit('fast', 'implement'), 180, light, glyphs).text;
	assert.ok(fallback.includes(`${sgr(38, [0, 0, 0])}\x1b[1m ● implement \x1b[0m`), JSON.stringify(fallback));
});

test('riel134: tonos del latido entre 1 y 0,7 desde el color caliente de la cabeza', () => {
	assert.equal(banner.LASER_PULSE_STEPS, 8);
	assert.equal(status.RAIL_PULSE_MS * banner.LASER_PULSE_STEPS, 1400);
	const levels = Array.from({ length: 8 }, (_, i) => banner.laserPulseLevel(i));
	assert.equal(levels[0], 1);
	assert.ok(Math.abs(levels[4] - 0.7) < 1e-9);
	assert.ok(levels.every((l) => l >= 0.7 - 1e-9 && l <= 1));
	assert.equal(banner.laserPulseLevel(8), banner.laserPulseLevel(0));
	const tones = levels.map((l) => banner.laserHeadRgb(theme, l));
	assert.deepEqual(tones.map((rgb) => [...rgb]), [
		[200, 241, 254], [191, 231, 245], [171, 208, 222], [150, 184, 199],
		[142, 174, 190], [150, 184, 199], [171, 208, 222], [191, 231, 245],
	]);
	assert.equal(banner.laserHeadRgb(tokenTheme, 0.7), undefined);
});

test('riel134: tono de cabeza opcional en renderLaserRow sin cambiar la cabecera', () => {
	const fixed = banner.renderLaserRow(false, theme, 12, '');
	assert.equal(banner.renderLaserRow(false, theme, 12, '', 1), fixed);
	assert.ok(fixed.endsWith('\x1b[1;38;2;200;241;254m█\x1b[0m'));
	const dim = banner.renderLaserRow(false, theme, 12, '', 0.7);
	assert.ok(dim.endsWith('\x1b[1;38;2;142;174;190m█\x1b[0m'), JSON.stringify(dim));
	// Solo cambia la cabeza.
	assert.equal(dim.slice(0, dim.lastIndexOf('\x1b[1;38;2;142')), fixed.slice(0, fixed.lastIndexOf('\x1b[1;38;2;200')));
	// La cabecera (subtítulo por defecto) no cambia sin tono.
	assert.equal(banner.renderLaserRow(false, theme), banner.renderLaserRow(false, theme, undefined, undefined, 1));
});

test('riel134: latido en el riel, fijo sin color y en temas sin RGB', () => {
	const layout = status.hcdRouteLayout(unit('fast', 'implement'), 180, theme, glyphs);
	const target = status.hcdRailTarget(layout);
	const pulsing = status.renderHcdRail(layout, target, theme, false, 0.7);
	assert.ok(pulsing.includes('\x1b[1;38;2;142;174;190m█'), JSON.stringify(pulsing));
	assert.ok(status.renderHcdRail(layout, target, theme, false).includes('\x1b[1;38;2;200;241;254m█'));
	assert.equal(status.renderHcdRail(layout, target, theme, true, 0.7), status.renderHcdRail(layout, target, theme, true));
	assert.doesNotMatch(status.renderHcdRail(layout, target, theme, true, 0.7), /\x1b/);
	assert.equal(status.renderHcdRail(layout, target, tokenTheme, false, 0.7), status.renderHcdRail(layout, target, tokenTheme, false));
});

test('riel134: temporizador único de recorrido y latido', () => {
	const { railTimerDelay, RAIL_STEP_MS, RAIL_PULSE_MS } = status;
	assert.equal(RAIL_PULSE_MS, 175);
	assert.equal(railTimerDelay(null, null, false, false), null); // sin unidad
	assert.equal(railTimerDelay(3, 10, false, false), RAIL_STEP_MS); // recorre
	assert.equal(railTimerDelay(10, 10, false, false), RAIL_PULSE_MS); // en reposo: late
	assert.equal(railTimerDelay(3, 10, true, false), null); // movimiento reducido: salta, sin timer
	assert.equal(railTimerDelay(10, 10, true, false), null);
	assert.equal(railTimerDelay(10, 10, false, true), null); // NO_COLOR: cabeza fija
	assert.equal(railTimerDelay(3, 10, false, true), RAIL_STEP_MS); // sin color aún recorre
});
