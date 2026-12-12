import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

const TUI_MOCK = `
const ANSI_RE = /\\x1b\\[[0-9;]*m/g;
const strip = (s) => String(s).replace(ANSI_RE, '');
export const visibleWidth = (s) => Array.from(strip(s)).length;
export const truncateToWidth = (s, w, ellipsis = '…', pad = false) => {
  const len = visibleWidth(s);
  if (len <= w) return pad ? s + ' '.repeat(w - len) : s;
  return strip(s).slice(0, Math.max(1, w - 1)) + ellipsis;
};
export const matchesKey = () => false;
`;
const AGENT_MOCK = `export class CustomEditor {}`;

const loader = registerHooks({
	resolve(specifier, context, next) {
		if (specifier === '@earendil-works/pi-tui') return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
		if (specifier === '@earendil-works/pi-coding-agent') return { url: `data:text/javascript,${encodeURIComponent(AGENT_MOCK)}`, shortCircuit: true };
		return next(specifier, context);
	},
});
const renderLib = await import('../extensions/lib/gomemory-render.ts');
const tasks = await import('../extensions/gomemory-tasks.ts');
loader.deregister();

const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');
const TEXT = '\x1b[38;2;224;222;244m';

/** Tema truecolor mínimo (rosepine) con lo que usa sidebarSurface. */
function roseTheme() {
	return {
		appearance: 'dark',
		colors: { muted: { kind: 'rgb', r: 168, g: 163, b: 194 } },
		getColorMode: () => 'truecolor',
		fg: (t, s) => `<${t}>${s}</${t}>`,
		getFgAnsi: (t) => (t === 'text' ? TEXT : '\x1b[38;2;1;2;3m'),
		getBgAnsi: () => '\x1b[48;2;38;35;58m',
	};
}

test('HCD-106 input: caja estilo OpenCode con barra ┃, superficie del sidebar y texto del tema', () => {
	assert.equal(typeof renderLib.paintInputBox, 'function', 'paintInputBox debe exportarse');
	const theme = roseTheme();
	const surface = renderLib.sidebarSurface(theme);
	const W = 30;
	// Salida del Editor de pi-tui con paddingX=2: borde, 2 filas de texto, borde y 1 fila de autocompletado.
	const lines = [
		'─'.repeat(W),
		'  hola mundo' + ' '.repeat(W - 12),
		'  segunda' + ' '.repeat(W - 9),
		'─'.repeat(W),
		'  /hcd-verify' + ' '.repeat(W - 13),
	];
	const bar = (s) => `<bar>${s}</bar>`;
	const out = renderLib.paintInputBox(lines, { theme, width: W, visibleRows: 2, bar });
	assert.equal(out.length, lines.length, 'conserva el número de filas (clics y cursor del editor)');
	for (const [i, l] of out.entries()) {
		assert.ok(l.startsWith(surface.bg), `fila ${i} lleva la superficie del sidebar`);
		assert.ok(!strip(l).includes('─'), `fila ${i} sin bordes horizontales`);
	}
	for (const i of [0, 1, 2, 3]) assert.ok(out[i].includes('<bar>┃</bar>'), `fila ${i} lleva la barra ┃ con el color del editor`);
	assert.ok(!out[4].includes('┃'), 'el autocompletado no lleva barra');
	assert.ok(out[1].includes(`${TEXT} hola mundo`), 'el texto escrito usa el color text del tema');
	assert.equal(Array.from(strip(out[1]).replace(/<\/?bar>/g, '')).length, W, 'el ancho de la fila no cambia');
	assert.equal(Array.from(strip(out[0]).replace(/<\/?bar>/g, '')).length, W, 'la fila de aire superior ocupa el ancho');

	// Sin autocompletado debajo, ambos bordes van a media altura (▄ arriba, ▀ abajo)
	// en el color de la superficie: texto centrado y media línea de aire antes del pie.
	const alone = renderLib.paintInputBox(lines.slice(0, 4), { theme, width: W, visibleRows: 2, bar });
	const surfaceFg = surface.bg.replace('\x1b[48;', '\x1b[38;');
	assert.equal(alone[3], `\x1b[49m${surfaceFg}${'▀'.repeat(W)}\x1b[39m`, 'borde inferior a media altura con el color de la superficie');
	assert.equal(alone[0], `\x1b[49m${surfaceFg}${'▄'.repeat(W)}\x1b[39m`, 'borde superior simétrico a media altura');

	// Indicadores de desplazamiento del editor: se conservan en muted sobre la superficie.
	const scrolled = renderLib.paintInputBox(['─── ↑ 3 more ' + '─'.repeat(W - 13), lines[1], '─── ↓ 1 more ' + '─'.repeat(W - 13)], { theme, width: W, visibleRows: 1, bar });
	assert.ok(strip(scrolled[0]).includes('↑ 3 more') && scrolled[0].includes('<muted>'), 'indicador ↑ en muted');
	assert.ok(strip(scrolled[2]).includes('↓ 1 more'), 'indicador ↓ conservado');

	// Editor ajeno sin padding (la fila no empieza en espacio): no se toca.
	const foreign = ['─'.repeat(W), 'x'.repeat(W), '─'.repeat(W)];
	assert.deepEqual(renderLib.paintInputBox(foreign, { theme, width: W, visibleRows: 1, bar }), foreign);
});

test('HCD-106 sidebarSurface sigue al tema detrás de un Proxy de identidad fija (theme de Pi)', () => {
	let target = null;
	const proxy = new Proxy({}, { get(_t, p) { if (!target) throw new Error('Theme not initialized'); return target[p]; } });
	assert.equal(renderLib.sidebarSurface(proxy), null, 'sin tema inicializado no hay superficie');
	target = roseTheme();
	const rose = renderLib.sidebarSurface(proxy);
	assert.ok(rose, 'tras inicializar el tema, el mismo Proxy obtiene superficie (no queda null cacheado)');
	target = { ...roseTheme(), colors: { muted: { kind: 'rgb', r: 184, g: 173, b: 163 } } };
	const claude = renderLib.sidebarSurface(proxy);
	assert.notEqual(claude.bg, rose.bg, 'cambiar de tema en caliente recalcula la superficie');
	target = { ...roseTheme(), getColorMode: () => '256color' };
	assert.equal(renderLib.sidebarSurface(proxy), null, 'en 256 colores no hay superficie');
});

const lum = ({ r, g, b }) => {
	const l = (c) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
	return 0.2126 * l(r) + 0.7152 * l(g) + 0.0722 * l(b);
};
const ratio = (a, b) => (Math.max(lum(a), lum(b)) + 0.05) / (Math.min(lum(a), lum(b)) + 0.05);
const bgRgb = (sgr) => { const [r, g, b] = /48;2;(\d+);(\d+);(\d+)/.exec(sgr).slice(1).map(Number); return { r, g, b }; };
const hex = (h) => ({ kind: 'rgb', r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });

test('Tareas más oscuras que el input en todos los temas de pi-gomemory (y en uno claro)', () => {
	const MUTED = { claude: '#b8ada3', dracula: '#b0bad9', gomemory: '#91a9c5', nord: '#c0cad9', obsidian: '#94a3b8', rosepine: '#a8a3c2' };
	const BLACK = { r: 0, g: 0, b: 0 };
	for (const [name, muted] of Object.entries(MUTED)) {
		const s = renderLib.sidebarSurface({ ...roseTheme(), colors: { muted: hex(muted) } });
		assert.ok(s.taskBg?.startsWith('\x1b[48;2;'), `${name}: superficie de tareas truecolor`);
		const input = bgRgb(s.bg), task = bgRgb(s.taskBg);
		assert.ok(lum(task) < lum(input), `${name}: las tareas son más oscuras que el input`);
		assert.ok(Math.abs(ratio(task, BLACK) - 1.05) < 0.015, `${name}: tareas a ~1.05:1 frente al negro, es ${ratio(task, BLACK).toFixed(3)}`);
		assert.ok(ratio(input, task) >= 1.05, `${name}: escalón visible entre tareas e input`);
		assert.ok(ratio({ r: 168, g: 163, b: 194 }, task) >= 4.5, `${name}: muted legible sobre las tareas`);
	}
	// Tema claro: «más oscuro» también, es decir, más lejos del blanco que el input.
	const light = renderLib.sidebarSurface({ ...roseTheme(), appearance: 'light', colors: { muted: hex('#6e6a86') } });
	assert.ok(lum(bgRgb(light.taskBg)) < lum(bgRgb(light.bg)), 'en tema claro las tareas también son más oscuras que el input');
});

test('HCD-106 tareas: el panel de tareas usa su superficie oscura a todo el ancho', () => {
	assert.equal(typeof tasks.paintTaskRows, 'function', 'paintTaskRows debe exportarse');
	const theme = { ...roseTheme(), fg: (t, s) => `\x1b[38;5;${t === 'accent' ? 6 : 8}m${s}\x1b[39m` };
	const surface = renderLib.sidebarSurface(theme);
	const rows = tasks.paintTaskRows(
		[
			{ text: 'HCD-106 · evolution · paso verify', tone: 'accent' },
			{ text: '  ◇ 6. Rediseñar renderSidebar', tone: 'muted' },
		],
		50,
		theme,
	);
	assert.equal(rows.length, 2);
	for (const [i, r] of rows.entries()) {
		assert.ok(r.startsWith(surface.taskBg), `fila ${i} lleva la superficie de tareas (más oscura que el input)`);
		assert.equal(Array.from(strip(r)).length, 50, `fila ${i} ocupa todo el ancho`);
	}
	assert.ok(strip(rows[0]).startsWith('  HCD-106'), 'relleno lateral de 2 columnas como el sidebar');
	assert.ok(rows[0].includes('\x1b[38;5;6mHCD-106'), 'conserva el tono de la línea');
});
