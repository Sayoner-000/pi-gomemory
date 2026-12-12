import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

// HCD-101: el input, la portada y el thinking usan tokens del tema activo,
// texto informativo en `muted`, `dim` solo para separadores y conector `╰`.

const TUI_MOCK = `
const ANSI_RE = /\\x1b\\[[0-9;]*m/g;
const strip = (s) => String(s).replace(ANSI_RE, '');
const cw = (ch) => { const c = ch.codePointAt(0); return (c >= 0x1100 && c <= 0x115f) || (c >= 0x2e80 && c <= 0xa4cf) || (c >= 0xac00 && c <= 0xd7a3) || (c >= 0xff00 && c <= 0xff60) ? 2 : 1; };
export const visibleWidth = (s) => Array.from(strip(s)).reduce((n, ch) => n + cw(ch), 0);
export const truncateToWidth = (s, w, ellipsis = '…') => {
  if (visibleWidth(s) <= w) return s;
  let out = '', n = 0;
  for (const ch of Array.from(strip(s))) { if (n + cw(ch) > w - 1) break; out += ch; n += cw(ch); }
  return out + ellipsis;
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
const status = await import('../extensions/gomemory-status.ts');
const suggest = await import('../extensions/gomemory-suggest.ts');
const banner = await import('../extensions/gomemory-banner.ts');
loader.deregister();

const theme = {
	fg: (token, s) => `<${token}>${s}</${token}>`,
	bold: (s) => `<b>${s}</b>`,
	italic: (s) => `<i>${s}</i>`,
	inverse: (s) => `<inv>${s}</inv>`,
};

test('HCD-101 input: la sugerencia fantasma usa muted en cursiva, no dim', () => {
	assert.equal(typeof suggest.ghostStyle, 'function');
	assert.equal(suggest.ghostStyle(theme)('/hcd-close'), '<i><muted>/hcd-close</muted></i>');
});

test('HCD-101 portada: con tema usa sus tokens y ningún RGB fijo', () => {
	const details = { version: 'v1.40.0', branch: 'main', path: '~/p', skills: 3, extensions: 4, mcp: 2 };
	const layout = { visibleWidth: (l) => l.replace(/<\/?[a-z]+>/g, '').length, truncateToWidth: (l) => l };
	const rows = banner.renderHeaderDetails(100, false, details, layout, theme);
	const all = rows.join('\n');
	assert.ok(!/\x1b\[/.test(all), 'con tema no debe quedar ningún código ANSI fijo');
	assert.ok(all.includes('<dim>╭'), 'el marco usa dim');
	assert.ok(all.includes('<muted>Rama Git:</muted>'), 'las etiquetas usan muted');
	assert.ok(all.includes('<text>main</text>'), 'los valores usan text');
	assert.ok(all.includes('<inv><b><accent> HCD </accent></b></inv>'), 'la insignia usa el acento invertido');
});

test('HCD-101 thinking en curso: conector ╰ y recorte por columnas', () => {
	const lines = status.renderThinkingProgressLines({
		thinking: '**Revisando glifos**\nuno\ndos\n' + '日本語'.repeat(40),
		isStreaming: true,
		durationMs: 2300,
		maxLines: 3,
		now: 0,
	});
	assert.match(lines[0], /^⠋ Revisando glifos · 2\.3s$/);
	assert.equal(lines[1], '  ╰ uno');
	assert.equal(lines[2], '    dos');
	const width = Array.from(lines[3]).reduce((n, ch) => n + (/[\u3040-\u9fff]/.test(ch) ? 2 : 1), 0);
	assert.ok(width <= 100, `la última línea ocupa ${width} columnas`);
	assert.ok(lines[3].endsWith('…'));
});

function fakeAssistantClass() {
	return class {
		constructor() { this.hideThinkingBlock = true; this.hiddenThinkingLabel = ''; }
		updateContent(message, isStreaming) { this.lastMessage = message; this.isStreaming = isStreaming; }
	};
}

test('HCD-101 thinking reanudado: sin «Pensó durante 1ms»', () => {
	const Cls = fakeAssistantClass();
	const restore = status.installThinkingProgressPatch(Cls);
	try {
		const c = new Cls();
		c.updateContent({ content: [{ type: 'thinking', thinking: '**Plan**\nx' }, { type: 'text', text: 'hola' }] }, false);
		assert.equal(c.hiddenThinkingLabel, '◆ Plan');
	} finally {
		restore();
	}
});

test('HCD-101 thinking: el spinner se detiene cuando empieza la respuesta', () => {
	const Cls = fakeAssistantClass();
	const restore = status.installThinkingProgressPatch(Cls);
	try {
		const c = new Cls();
		c.updateContent({ content: [{ type: 'thinking', thinking: '**Plan**\nx' }] }, true);
		assert.match(c.hiddenThinkingLabel, /^[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Plan/);
		c.updateContent({ content: [{ type: 'thinking', thinking: '**Plan**\nx' }, { type: 'text', text: 'Respuesta' }] }, true);
		assert.match(c.hiddenThinkingLabel, /^◆ Pensó durante \d+(ms|\.\ds) · Plan$/);
	} finally {
		restore();
	}
});

test('HCD-104 thinking documento: con tema usa solo tokens del tema, sin RGB fijos ni cursivas', () => {
	const lines = status.renderThinkingBlockLines({
		thinking: '**Revisando temas**\nLínea de prueba\n## Subsección\nOtra línea',
		isStreaming: true,
		expanded: true,
		width: 80,
		durationMs: 1200,
		now: 0,
		theme,
	});
	const all = lines.join('\n');
	assert.ok(!/\x1b\[/.test(all), 'con tema no debe quedar ningún ANSI fijo ni cursiva');
	assert.ok(all.includes('<accent>⠋</accent>'), 'spinner usa accent');
	assert.ok(all.includes('<b><text>Pensando</text></b>'), 'estado usa text negrita');
	assert.ok(all.includes('<dim>│</dim>'), 'guía vertical usa dim');
	assert.ok(all.includes('<b><text>Subsección</text></b>'), 'sección expandida usa text negrita');
});
