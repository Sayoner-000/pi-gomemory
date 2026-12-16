import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	assert.ok(!specifier.endsWith("/gomemory-banner.ts"), "el pie no debe inicializar la cabecera");
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const status = await import('../extensions/gomemory-status.ts');
const { visibleWidth } = await import('@earendil-works/pi-tui');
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

const withColor = (t) => {
	const saved = process.env.NO_COLOR;
	delete process.env.NO_COLOR;
	t.after(() => { if (saved !== undefined) process.env.NO_COLOR = saved; });
};

test('ruta HCD: cápsula activa con accent aclarado y texto del fondo en negrita', (t) => {
	withColor(t);
	const route = status.renderHcdRoute(unit('fast', 'implement'), 180, theme, glyphs);
	// accent #22e3f7 + 15 % de text #e5f4ff = #3fe6f8; texto #061328 (fondo de la terminal).
	assert.ok(route.includes(`${sgr(48, [63, 230, 248])}${sgr(38, [6, 19, 40])}\x1b[1m ● implement \x1b[0m`), JSON.stringify(route));
	assert.ok(!route.includes(sgr(48, BG.customMessageBg)), 'la etapa activa ya no usa customMessageBg');
	// Hechas y pendientes siguen sobre selectedBg con success / muted.
	assert.ok(route.includes(`${sgr(48, BG.selectedBg)}${sgr(38, FG.success)}\x1b[1m ✓ define \x1b[0m`));
	assert.ok(route.includes(`${sgr(48, BG.selectedBg)}${sgr(38, FG.muted)}\x1b[1m ○ verify \x1b[0m`));
	// Fondo de terminal claro sobre un accent claro: no llega a 4,5:1 y cae a negro.
	const light = makeTheme({ ...FG, accent: [250, 250, 250], text: [255, 255, 255], scrollbarTrack: [240, 240, 240] });
	const fallback = status.renderHcdRoute(unit('fast', 'implement'), 180, light, glyphs);
	assert.ok(fallback.includes(`${sgr(38, [0, 0, 0])}\x1b[1m ● implement \x1b[0m`), JSON.stringify(fallback));
});

test('ruta HCD: una fila con la etapa activa incluso en formato compacto', () => {
	const render = (width) => status.renderHcdRoute(unit('full', 'implement'), width, theme, glyphs);
	assert.equal(status.renderHcdRoute(null, 80, theme, glyphs), '');
	assert.equal(status.renderHcdRoute(unit('fast', 'nope'), 80, theme, glyphs), '');
	for (let width = 1; width <= 180; width++) {
		const route = render(width);
		assert.ok(visibleWidth(route) <= width);
		assert.doesNotMatch(route, /[\n🬃🬋█]/u);
		if (width >= 40) assert.match(route, /● implement/);
	}
});
