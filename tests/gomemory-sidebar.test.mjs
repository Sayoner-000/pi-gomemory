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
  let out = '';
  let vis = 0;
  let i = 0;
  while (i < s.length) {
    if (s[i] === '\\x1b') {
      const m = /^\\x1b\\[[0-9;]*m/.exec(s.slice(i));
      if (m) { out += m[0]; i += m[0].length; continue; }
    }
    if (vis >= w - 1) break;
    out += s[i++];
    vis++;
  }
  return out + ellipsis + '\\x1b[0m';
};
`;

const loader = registerHooks({
	resolve(specifier, context, next) {
		if (specifier === '@earendil-works/pi-tui') {
			return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
		}
		return next(specifier, context);
	},
});
const sidebar = await import('../extensions/gomemory-sidebar.ts');
loader.deregister();

const BG_PANEL = '\x1b[48;2;38;35;58m'; // rosepine panelBg / toolPendingBg
const SGR = { accent: '\x1b[38;5;1m', border: '\x1b[38;5;2m', success: '\x1b[38;5;3m', text: '\x1b[38;5;4m', muted: '\x1b[38;5;5m', dim: '\x1b[38;5;6m', warning: '\x1b[38;5;7m', error: '\x1b[38;5;8m', borderMuted: '\x1b[38;5;9m' };
const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');

const theme = {
	fg: (token, text) => `${SGR[token] ?? ''}${text}\x1b[39m`,
	style: (text, opts) => `${opts?.bold ? '\x1b[1m' : ''}${SGR[opts?.fg ?? 'text'] ?? ''}${text}\x1b[0m`,
	bg: (token, text) => (token === 'toolPendingBg' ? `${BG_PANEL}${text}\x1b[49m` : text),
	getBgAnsi: (token) => (token === 'toolPendingBg' ? BG_PANEL : ''),
};

const sampleState = {
	title: 'HCD · pi-gomemory · v1.41.0',
	tokens: 183415,
	contextLimit: 1_000_000,
	cost: 4.37,
	isClaudeProvider: true,
	anthropicPlan: {
		limits: [
			{ name: 'Sesión', percent: 14, resetsAt: '', resetIn: '3h 35m' },
			{ name: 'Semana', percent: 19, resetsAt: '', resetIn: '6d 6h' },
		],
	},
	claudeUsage: {
		sessions: 10,
		today: { input: 0, output: 0, cache_create: 0, cache_read: 0, messages: 0 },
		week: { input: 1000, output: 2000, cache_create: 0, cache_read: 121_100_000, messages: 361 },
		total: { input: 1000, output: 2000, cache_create: 0, cache_read: 789_300_000, messages: 1200 },
	},
	servers: [
		{ name: 'codegraph', status: 'Configured' },
		{ name: 'gomemory', status: 'Configured' },
	],
};

// Tema con colores concretos como el Theme de Pi 1.9.0 (theme.colors + modo de color).
const rgb = (h) => ({ kind: 'rgb', r: parseInt(h.slice(1, 3), 16), g: parseInt(h.slice(3, 5), 16), b: parseInt(h.slice(5, 7), 16) });
const lum = ({ r, g, b }) => [r, g, b].map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const sgrRgb = (seq) => { const m = /\x1b\[(?:38|48);2;(\d+);(\d+);(\d+)m/.exec(seq ?? ''); return m && { r: +m[1], g: +m[2], b: +m[3] }; };
const richTheme = { ...theme, appearance: 'dark', getColorMode: () => 'truecolor', colors: { muted: rgb('#a8a3c2'), accent: rgb('#ebbcba'), toolPendingBg: rgb('#26233a') } };
const BLACK = { r: 0, g: 0, b: 0 };

test('HCD-106 sidebarSurface: superficie 1.12:1 y pista 1.40:1 desde el fondo de la terminal, como OpenCode', async () => {
	const render = await import('../extensions/lib/gomemory-render.ts');
	assert.equal(typeof render.sidebarSurface, 'function', 'sidebarSurface debe exportarse');
	const s = render.sidebarSurface(richTheme);
	assert.ok(s, 'con theme.colors y truecolor debe calcular la superficie');
	const bg = sgrRgb(s.bg), track = sgrRgb(s.track);
	assert.ok(s.bg.startsWith('\x1b[48;2;') && s.track.startsWith('\x1b[38;2;'), 'bg es fondo y track es primer plano truecolor');
	assert.ok(Math.abs(ratio(bg, BLACK) - 1.12) < 0.02, `superficie a ~1.12:1 frente al negro, es ${ratio(bg, BLACK).toFixed(3)}`);
	assert.ok(Math.abs(ratio(track, BLACK) - 1.4) < 0.03, `pista a ~1.40:1 frente al negro, es ${ratio(track, BLACK).toFixed(3)}`);
	assert.ok(ratio(rgb('#a8a3c2'), bg) >= 4.5, 'muted sigue legible (>=4.5:1) sobre la superficie');
	assert.equal(render.sidebarSurface(richTheme), s, 'se calcula una vez por tema (caché)');
	// Respaldo: 256 colores o sin colores concretos → null (el sidebar usa toolPendingBg).
	assert.equal(render.sidebarSurface({ ...richTheme, getColorMode: () => '256color' }), null);
	assert.equal(render.sidebarSurface(theme), null);

	// El sidebar enmarcado (estilo v1.41.0) va sobre el fondo de la terminal: no pinta superficie.
	const lines = sidebar.renderSidebar(sampleState, 36, richTheme);
	for (const [i, l] of lines.entries()) assert.ok(!l.includes('\x1b[48;'), `fila ${i} del sidebar no lleva fondo: ${l}`);
});

test('raiseSidebarLayer: encima de overlays no modales, debajo de los modales', () => {
	const panel = {};
	const self = { component: panel, focusOrder: 1, options: { nonCapturing: true } };
	const toast = { component: {}, focusOrder: 2, options: { nonCapturing: true } };
	const tui = { overlayStack: [self, toast] };
	sidebar.raiseSidebarLayer(tui, panel);
	assert.ok(self.focusOrder > toast.focusOrder, 'sube por encima de un panel no modal abierto después');
	const modal = { component: {}, focusOrder: 3, options: { anchor: 'center' } };
	const toast2 = { component: {}, focusOrder: 4, options: { nonCapturing: true } };
	tui.overlayStack.push(modal, toast2);
	sidebar.raiseSidebarLayer(tui, panel);
	assert.ok(self.focusOrder < modal.focusOrder, 'queda debajo de la ventana modal');
	assert.ok(self.focusOrder > toast.focusOrder, 'y encima de lo que está por debajo del modal');
	modal.hidden = true;
	sidebar.raiseSidebarLayer(tui, panel);
	assert.ok(self.focusOrder > toast2.focusOrder, 'sin modal visible vuelve a quedar arriba de todo');
	// Sin overlayStack (otra versión de pi-tui) no falla.
	sidebar.raiseSidebarLayer({}, panel);
});

test('raiseSidebarLayer con el compositeOverlays real de pi-tui', async (t) => {
	const real = '/root/.pi/agent/install/releases/1.9.0/node_modules/@earendil-works/pi-tui/dist/tui.js';
	let piTui;
	try { piTui = await import(real); } catch { t.skip('pi-tui real no disponible'); return; }
	if (typeof piTui.TuiBase?.prototype?.compositeOverlays !== 'function') { t.skip('pi-tui sin TuiBase.compositeOverlays'); return; }
	const tui = Object.create(piTui.TuiBase.prototype);
	Object.assign(tui, { terminal: { columns: 20, rows: 3 }, overlayStack: [], renderedOverlayLayouts: [] });
	const comp = (ch) => ({ render: (w) => [ch.repeat(w)], invalidate() {} });
	const panel = comp('S');
	const toast = comp('t');
	const modal = comp('M');
	const raise = () => sidebar.raiseSidebarLayer(tui, panel);
	const at = (opts) => ({ row: 0, col: 0, width: 4, ...opts });
	tui.overlayStack.push(
		{ component: panel, focusOrder: 1, hidden: false, options: at({ nonCapturing: true, visible: () => (raise(), true) }) },
		{ component: toast, focusOrder: 2, hidden: false, options: at({ nonCapturing: true }) },
	);
	const plain = (s) => strip(String(s).replace(/\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)/g, '').replace(/\x1b_[^\x1b]*\x1b\\/g, ''));
	const top = () => plain(tui.compositeOverlays([''.padEnd(20)], 20, 3)[0]).slice(0, 4);
	assert.equal(top(), 'SSSS', 'el sidebar se pinta encima del panel no modal');
	tui.overlayStack.push({ component: modal, focusOrder: 3, hidden: false, options: at({}) });
	assert.equal(top(), 'MMMM', 'la ventana modal se pinta encima del sidebar');
});

test('Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout', async t => {
	const handlers = {};
	const commands = {};
	const fakePi = {
		registerCommand: (n, d) => { commands[n] = d; },
		registerTool: () => {},
		on: (e, h) => { handlers[e] = h; },
		exec: async () => ({ code: 1, stdout: '', stderr: '' }),
	};
	const original = { render: () => ['chat'] };
	const tui = { layoutRoot: original, setLayoutRoot(r) { this.layoutRoot = r; }, requestRender() {}, terminal: { rows: 30, columns: 160 } };
	let overlay = null;
	const widgets = new Map();
	const ctx = {
		hasUI: true,
		cwd: process.cwd(),
		ui: {
			notify: () => {},
			setWidget: (key, content) => { if (content === undefined) widgets.delete(key); else widgets.set(key, content); },
			custom: (factory, opts) => new Promise((resolve) => { overlay = { component: factory(tui, richTheme, {}, resolve), opts, resolve }; }),
		},
	};
	sidebar.default(fakePi);
	t.after(() => handlers.session_shutdown?.({}, ctx));
	await handlers.session_start({}, ctx);
	await new Promise((r) => setTimeout(r, 10));
	assert.ok(overlay, 'session_start debe abrir el sidebar por defecto');
	assert.equal(tui.layoutRoot, original, 'no se acopla como columna: el chat conserva todo el ancho');
	const o = overlay.opts.overlayOptions;
	assert.equal(overlay.opts.overlay, true);
	assert.equal(o.anchor, 'top-right');
	assert.equal(o.width, 36);
	assert.deepEqual(o.margin, { top: 1, right: 1 });
	assert.equal(o.nonCapturing, true);
	assert.equal(o.visible(160, 30), true, 'flota sobre el chat en terminales anchas');
	const dock = globalThis[Symbol.for('pi-gomemory.dock')];
	const inset = dock.sidebarInset;
	// HCD-146: la consulta de la cabecera no debe cambiar el estado del overlay.
	assert.equal(dock.sidebarVisibleAt?.(99), false);
	assert.equal(dock.sidebarVisibleAt?.(100), true);
	assert.equal(dock.sidebarVisible, true);
	assert.equal(o.visible(90, 30), false, 'por debajo de 100 columnas se oculta');
	assert.equal(dock.sidebarVisible, false);
	const rows = overlay.component.render(36);
	assert.ok(strip(rows[0]).startsWith('╭'), `marco v1.41.0: ${JSON.stringify(strip(rows[0]))}`);
	assert.ok(rows.some((l) => strip(l).includes('MCP')));
	// Minimizado sigue siendo el overlay (una fila con [+]), sin widget en el chat.
	await commands.sidebar.handler('min', ctx);
	const [minRow] = overlay.component.render(36);
	assert.ok(strip(minRow).endsWith('[+] ]'), `fila minimizada flotante: ${JSON.stringify(strip(minRow))}`);
	assert.equal(o.visible(160, 30), true, 'minimizado sigue visible como overlay');
	assert.equal(widgets.size, 0, 'no publica widgets en el chat');
	await commands.sidebar.handler('min', ctx);
	assert.ok(strip(overlay.component.render(36)[0]).startsWith('╭'), 'restaurar vuelve al panel completo');
	await commands.sidebar.handler('', ctx);
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(tui.layoutRoot, original);
	await new Promise((r) => setTimeout(r, 10));
	assert.equal(dock.sidebarVisibleAt, undefined);
	assert.equal(inset, o.width + o.margin.right);
});

test('Sidebar enmarcado estilo v1.41.0: marco border, ▼ success, cifras accent, bloques y sin truncar', () => {
	const W = 36;
	const lines = sidebar.renderSidebar(sampleState, W, theme);
	const plain = lines.map(strip);
	for (const [i, row] of plain.entries()) {
		assert.equal(Array.from(row).length, W, `fila ${i} debe ocupar ${W} columnas: ${JSON.stringify(row)}`);
		assert.ok(!row.includes('…'), `fila ${i} no se trunca: ${JSON.stringify(row)}`);
		assert.ok(!lines[i].includes('\x1b[48;'), `fila ${i} sin fondo: el marco da el contraste`);
	}
	// Marco redondeado en `border` y divisores entre secciones.
	assert.ok(plain[0].startsWith('╭') && plain[0].endsWith('╮'));
	assert.ok(plain.at(-1).startsWith('╰') && plain.at(-1).endsWith('╯'));
	assert.ok(lines[0].startsWith(SGR.border), 'el marco usa el token border');
	for (const row of plain.slice(1, -1)) assert.ok(/^[│├].*[│┤]$/.test(row), `fila interior enmarcada: ${row}`);
	assert.ok(plain.filter((r) => r.startsWith('├')).length >= 4, 'divisores ├─┤ entre secciones');
	// Título y [−] en la fila 1 (headerClickToggles).
	assert.ok(plain[1].includes('HCD · pi-gomemory') && plain[1].includes('[−]'));
	assert.ok(lines[1].includes(`\x1b[1m${SGR.success}HCD`), 'título en success negrita');
	// Cabeceras ▼ en success negrita.
	for (const head of ['▼ Anthropic · plan', '▼ Claude Code Usage', '▼ MCP']) {
		const i = plain.findIndex((r) => r.includes(head));
		assert.ok(i > 0, `falta la cabecera ${head}`);
		assert.ok(lines[i].includes(`\x1b[1m${SGR.success}${head}`), `${head} en success negrita`);
	}
	// Sin sección Context: tokens, % y gasto ya están en el pie de Pi.
	for (const t of ['Context', '183,415 tokens', '% used', 'spent']) assert.ok(!plain.some((r) => r.includes(t)), `sobra ${t}`);
	assert.ok(plain[3].includes('▼ Anthropic · plan'), `tras el título va la primera sección: ${plain[3]}`);
	// Medidores de bloques del plan con color semántico.
	const ses = lines.find((l) => strip(l).includes('Sesión'));
	assert.ok(strip(ses).includes('█') && strip(ses).includes('░') && ses.includes(SGR.success), `medidor de bloques: ${ses}`);
	// Cifras en accent y mensajes sin truncar.
	const week = lines.find((l) => strip(l).includes('Semana:'));
	assert.ok(week.includes(`${SGR.accent}121.1M`) && strip(week).includes('361 msj'), `fila Semana: ${strip(week)}`);
	const mcp = lines.find((l) => strip(l).includes('codegraph'));
	assert.ok(mcp.includes(`${SGR.accent}codegraph`) && mcp.includes(`${SGR.muted}Configured`), 'MCP: nombre accent y estado muted');
	assert.ok(plain.at(-2).includes('/sidebar min: compactar'));

	// Minimizado entre corchetes border, con [+] y sin truncar.
	const [min] = sidebar.renderSidebarMinimized(sampleState, 36, theme);
	const minPlain = strip(min);
	assert.equal(Array.from(minPlain).length, 36);
	assert.ok(minPlain.startsWith('[ HCD') && minPlain.endsWith('[+] ]'), `minimizado: ${JSON.stringify(minPlain)}`);
	assert.ok(min.startsWith(`${SGR.border}[`), 'corchetes en border');
});
