import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

// HCD-101 tarea 5: avances de herramientas y /context con los tokens del tema
// activo, recorte por columnas que conserva el color y delegación en los
// renderizadores propios de cada herramienta.

const TUI_MOCK = `export const matchesKey = () => false;`;
const loader = registerHooks({
	resolve(specifier, context, next) {
		if (specifier === '@earendil-works/pi-tui') return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
		return next(specifier, context);
	},
});
const diff = await import('../extensions/gomemory-diff.ts');
const ctxView = await import('../extensions/gomemory-context-view.ts');
loader.deregister();

const SGR = (n) => `\x1b[38;5;${n}m`;
const TOKENS = { accent: 1, success: 2, error: 3, muted: 4, dim: 5, text: 6, toolTitle: 7, toolOutput: 8, border: 9, warning: 10, toolDiffAdded: 11, toolDiffRemoved: 12, toolDiffContext: 13 };
const theme = {
	fg: (t, s) => `${SGR(TOKENS[t] ?? 0)}${s}\x1b[39m`,
	bold: (s) => `\x1b[1m${s}\x1b[22m`,
	getFgAnsi: (t) => SGR(TOKENS[t] ?? 0),
};
const strip = (s) => s.replace(/\x1b\[[0-9;]*m/g, '');
const cols = (s) => Array.from(strip(s)).reduce((n, ch) => n + (/[\u3040-\u9fff]/.test(ch) ? 2 : 1), 0);

test('HCD-101 avances: usan los tokens del tema y ningún RGB fijo', () => {
	const lines = diff.formatToolProgressLines({
		toolName: 'bash', args: { command: 'go test ./...' }, isPartial: false, expanded: false,
		result: { content: [{ type: 'text', text: 'ok\nok\nok\nok' }], durationMs: 1500 }, width: 80, theme,
	});
	const all = lines.join('\n');
	assert.ok(!all.includes('38;2;'), 'no debe quedar ningún color RGB fijo');
	assert.ok(all.includes(`${SGR(2)}●`), 'el estado correcto usa success');
	assert.ok(all.includes(`${SGR(7)}Bash`), 'el título usa toolTitle');
	assert.ok(all.includes(`${SGR(4)}1.5s`), 'la duración es texto informativo: muted');
	assert.ok(all.includes(`${SGR(5)}╰`), 'el conector es separador: dim');
	assert.ok(all.includes(`${SGR(4)}4 líneas`), 'el resumen colapsado usa muted');
});

test('HCD-101 avances: recortan por columnas sin perder el color', () => {
	const lines = diff.formatToolProgressLines({
		// HCD-112: bash colapsado resume; expandido muestra el cuerpo que se recorta.
		toolName: 'bash', args: { command: 'echo ' + '日本語'.repeat(40) }, isPartial: false, expanded: true,
		result: { content: [{ type: 'text', text: 'x'.repeat(300) }] }, width: 60, theme,
	});
	for (const l of lines) assert.ok(cols(l) <= 60, `línea de ${cols(l)} columnas: ${strip(l)}`);
	assert.ok(lines[0].includes(SGR(7)) && lines[0].includes(SGR(4)), 'la cabecera recortada conserva sus colores');
	assert.ok(lines[1].includes(SGR(8)), 'el cuerpo recortado conserva toolOutput');
});

test('HCD-101 parche: delega en el renderizador propio y no en las integradas', () => {
	class FakeTool {
		render() { return ['render original']; }
	}
	const restore = diff.installToolProgressPatch(FakeTool);
	try {
		const custom = new FakeTool();
		Object.assign(custom, { toolName: 'socratica_questions', toolDefinition: { renderResult() {} }, result: { content: [{ type: 'text', text: 'ok' }] } });
		assert.deepEqual(custom.render(80), ['render original']);
		const builtin = new FakeTool();
		Object.assign(builtin, { toolName: 'bash', toolDefinition: { renderCall() {} }, args: { command: 'ls' }, result: { content: [{ type: 'text', text: 'a' }] } });
		assert.notDeepEqual(builtin.render(80), ['render original']);
	} finally {
		restore();
	}
});

test('HCD-101 diff de edit aplicado: colores del tema', async () => {
	const handlers = {};
	diff.default({ on: (n, fn) => { handlers[n] = fn; } });
	await handlers.tool_result(
		{ toolCallId: 'e1', toolName: 'edit', input: { path: 'a.go' }, details: { diff: '+nuevo\n-viejo\n contexto' } },
		{ ui: { theme } },
	);
	const out = diff.getCachedDiff('e1');
	assert.ok(out && !out.includes('38;2;'), 'sin RGB fijo');
	assert.ok(out.includes(`${SGR(11)}┃ +nuevo`) && out.includes(`${SGR(12)}┃ -viejo`) && out.includes(`${SGR(13)}┃  contexto`));
});

test('HCD-101 /context y render-diff: palette del tema hacia Go', () => {
	assert.equal(typeof diff.themePalette, 'function');
	const p = diff.themePalette(theme);
	assert.deepEqual(
		{ accent: p.accent, border: p.border, added: p.added, removed: p.removed, context: p.context, dim: p.dim },
		{ accent: SGR(1), border: SGR(9), added: SGR(11), removed: SGR(12), context: SGR(13), dim: SGR(5) },
	);
	assert.equal(diff.themePalette(undefined), undefined, 'sin tema no se envía palette');
	const payload = ctxView.buildContextPayload({ ui: { theme }, model: { id: 'm', contextWindow: 1000 } });
	assert.equal(payload.palette?.accent, SGR(1));
});
