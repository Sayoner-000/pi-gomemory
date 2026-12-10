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
const SGR = { accent: '\x1b[38;5;1m', border: '\x1b[38;5;2m', success: '\x1b[38;5;3m', text: '\x1b[38;5;4m', muted: '\x1b[38;5;5m', dim: '\x1b[38;5;6m', warning: '\x1b[38;5;7m', error: '\x1b[38;5;8m' };
const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');

const theme = {
	fg: (token, text) => `${SGR[token] ?? ''}${text}\x1b[39m`,
	style: (text, opts) => `${SGR[opts?.fg ?? 'text'] ?? ''}${text}\x1b[0m`,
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

test('HCD-105 sidebar: fondo del tema de borde a borde, Claude Code Usage coloreado y sin truncado en 36 cols', () => {
	const lines = sidebar.renderSidebar(sampleState, 36, theme);
	assert.ok(lines.length > 10);

	// 1. Todas las líneas deben abrir con el fondo toolPendingBg y reaplicarlo tras cualquier \x1b[0m interno
	for (const [idx, line] of lines.entries()) {
		assert.ok(line.startsWith(BG_PANEL), `línea ${idx} debe iniciar con fondo toolPendingBg`);
		assert.ok(line.endsWith('\x1b[49m'), `línea ${idx} debe cerrar fondo con \\x1b[49m`);
		const afterReset = line.split('\x1b[0m').slice(1);
		for (const seg of afterReset) {
			assert.ok(seg.startsWith(BG_PANEL), `línea ${idx} pierde el fondo tras \\x1b[0m: ${line}`);
		}
	}

	// 2. Modo minimizado también lleva fondo del tema
	const minLines = sidebar.renderSidebarMinimized(sampleState, 36, theme);
	assert.equal(minLines.length, 1);
	assert.ok(minLines[0].startsWith(BG_PANEL), 'minimizado debe llevar fondo toolPendingBg');

	// 3. Claude Code Usage: ninguna etiqueta queda sin envolver en token de tema
	const weekRow = lines.find((l) => strip(l).includes('Semana') && strip(l).includes('121.1M'));
	assert.ok(weekRow, 'debe existir la fila Semana de Claude Code Usage');
	assert.ok(weekRow.includes(`${SGR.muted}Semana:\x1b[39m`), 'etiqueta Semana: debe usar token muted del tema');
	assert.ok(!strip(weekRow).includes('…'), `la fila Semana no debe truncarse en 36 cols: ${strip(weekRow)}`);

	// 4. La línea de ayuda inferior no debe truncarse en 36 cols
	const footerHint = lines[lines.length - 2];
	assert.ok(!strip(footerHint).includes('…'), `el pie del sidebar no debe truncarse: ${strip(footerHint)}`);
});
