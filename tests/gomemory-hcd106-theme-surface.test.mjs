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
export const wrapTextWithAnsi = (s) => String(s).split('\\n');
export const matchesKey = () => false;
export const Key = { enter: 'enter', escape: 'escape', tab: 'tab', up: 'up', down: 'down', left: 'left', right: 'right' };
export class Editor {}
export class Text { constructor(t) { this.text = t; } render() { return [this.text]; } }
`;
const AGENT_MOCK = `export const defineTool = (d) => d;`;
const AI_MOCK = `export const Type = { Object: () => ({}), String: () => ({}), Optional: () => ({}), Array: () => ({}), Boolean: () => ({}), Number: () => ({}), Union: () => ({}), Literal: () => ({}) };`;

const loader = registerHooks({
	resolve(specifier, context, next) {
		if (specifier === '@earendil-works/pi-tui') return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
		if (specifier === '@earendil-works/pi-coding-agent') return { url: `data:text/javascript,${encodeURIComponent(AGENT_MOCK)}`, shortCircuit: true };
		if (specifier === '@earendil-works/pi-ai') return { url: `data:text/javascript,${encodeURIComponent(AI_MOCK)}`, shortCircuit: true };
		return next(specifier, context);
	},
});
const renderLib = await import('../extensions/lib/gomemory-render.ts');
const socratica = await import('../extensions/gomemory-socratica.ts');
const ctxView = await import('../extensions/gomemory-context-view.ts');
const diffMod = await import('../extensions/gomemory-diff.ts');
const statusMod = await import('../extensions/gomemory-status.ts');
loader.deregister();

const BG_ROSE = '\x1b[48;2;38;35;58m';
const BG_CLAUDE = '\x1b[48;2;41;36;33m';

function makeTheme(bgAnsi, accentAnsi) {
	return {
		fg: (t, s) => `${accentAnsi}${s}\x1b[39m`,
		bg: (t, s) => (t === 'toolPendingBg' ? `${bgAnsi}${s}\x1b[49m` : s),
		bold: (s) => `\x1b[1m${s}\x1b[22m`,
		getFgAnsi: (t) => (t === 'accent' ? accentAnsi : '\x1b[38;2;224;222;244m'),
		getBgAnsi: (t) => (t === 'toolPendingBg' ? bgAnsi : ''),
	};
}

test('HCD-106 Task 1: paintSurface y themeFingerprint compartidos, y overlays /context y Socrática con superficie', () => {
	assert.equal(typeof renderLib.paintSurface, 'function', 'paintSurface debe exportarse desde gomemory-render.ts');
	assert.equal(typeof renderLib.themeFingerprint, 'function', 'themeFingerprint debe exportarse desde gomemory-render.ts');

	const rose = makeTheme(BG_ROSE, '\x1b[38;2;235;188;186m');
	const claude = makeTheme(BG_CLAUDE, '\x1b[38;2;224;122;95m');

	assert.notEqual(renderLib.themeFingerprint(rose), renderLib.themeFingerprint(claude), 'themeFingerprint debe distinguir paletas');

	const painted = renderLib.paintSurface('hola\x1b[0mmundo', rose);
	assert.ok(painted.startsWith(BG_ROSE));
	assert.ok(painted.includes(`\x1b[0m${BG_ROSE}mundo`), 'debe reaplicar fondo tras \\x1b[0m');
	assert.ok(painted.endsWith('\x1b[49m'));

	// Socrática renderQuestionsWindow y renderReviewWindow llevan superficie toolPendingBg
	const qState = socratica.createQuestionsState({ mode: 'decision', questions: [{ label: 'Q1', text: '¿Color?', options: [{ label: 'A' }, { label: 'B' }] }] });
	const qLines = socratica.renderQuestionsWindow(qState, 60, rose);
	for (const [i, l] of qLines.entries()) {
		assert.ok(l.startsWith(BG_ROSE), `Socrática preguntas fila ${i} debe llevar fondo toolPendingBg`);
	}

	const rState = socratica.createReviewState({ mode: 'refine', original: 'orig', proposed: 'prop' });
	const rLines = socratica.renderReviewWindow(rState, 60, rose);
	for (const [i, l] of rLines.entries()) {
		assert.ok(l.startsWith(BG_ROSE), `Socrática revisión fila ${i} debe llevar fondo toolPendingBg`);
	}

	// /context helper de superficie
	assert.equal(typeof ctxView.paintContextLines, 'function', 'paintContextLines debe exportarse en gomemory-context-view.ts');
	const ctxLines = ctxView.paintContextLines(['╭──╮', '│ok│', '╰──╯'], rose);
	for (const l of ctxLines) {
		assert.ok(l.startsWith(BG_ROSE) && l.endsWith('\x1b[49m'));
	}
});

test('HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior', async () => {
	const handlers = {};
	diffMod.default({ on: (name, fn) => { handlers[name] = fn; } });
	const theme = (added) => {
		const t = makeTheme(BG_ROSE, '\x1b[38;2;235;188;186m');
		const other = t.getFgAnsi;
		t.getFgAnsi = (role) => role === 'toolDiffAdded' ? added : other(role);
		t.fg = (role, text) => t.getFgAnsi(role) + text + '\x1b[39m';
		return t;
	};
	const edit = (toolCallId, color) => handlers.tool_result(
		{ toolCallId, toolName: 'edit', input: { path: 'x.ts' }, details: { diff: '+a\n-b' } },
		{ ui: { theme: theme(color) } },
	);
	try {
		await edit('old-role', '\x1b[38;2;111;2;3m');
		assert.ok(diffMod.getCachedDiff('old-role')?.includes('111;2;3m'));
		await edit('new-role', '\x1b[38;2;222;2;3m');
		assert.equal(diffMod.getCachedDiff('old-role'), undefined);
		assert.ok(diffMod.getCachedDiff('new-role')?.includes('222;2;3m'));
	} finally { await handlers.session_shutdown(); }
});

test('HCD-106 Task 3: diffCache se invalida al cambiar de tema y setWorkingIndicator se refresca en turn_start', async () => {
	// 1. diffCache se invalida cuando cambia la huella del tema
	const diffHandlers = {};
	diffMod.default({ on: (name, fn) => { diffHandlers[name] = fn; } });

	const rose = makeTheme(BG_ROSE, '\x1b[38;2;235;188;186m');
	const claude = makeTheme(BG_CLAUDE, '\x1b[38;2;224;122;95m');

	await diffHandlers.tool_result(
		{ toolCallId: 'c-theme-1', toolName: 'edit', input: { path: 'x.ts' }, details: { diff: '+a\n-b' } },
		{ ui: { theme: rose } },
	);
	const cachedRose = diffMod.getCachedDiff('c-theme-1');
	assert.ok(cachedRose && cachedRose.includes('\x1b[38;2;235;188;186m'), 'diff cacheado con tema rose');

	// Al llegar un tool_result (o syncTheme) con el nuevo tema claude, la caché del tema viejo se invalida
	await diffHandlers.tool_result(
		{ toolCallId: 'c-theme-2', toolName: 'edit', input: { path: 'y.ts' }, details: { diff: '+c\n-d' } },
		{ ui: { theme: claude } },
	);
	assert.equal(diffMod.getCachedDiff('c-theme-1'), undefined, 'diff cacheado del tema anterior debe invalidarse al cambiar de tema');
	assert.ok(diffMod.getCachedDiff('c-theme-2')?.includes('\x1b[38;2;224;122;95m'), 'nuevo diff usa tema claude');

	// 2. setWorkingIndicator se refresca en turn_start cuando cambia el tema activo
	const statusHandlers = {};
	statusMod.default({
		on: (name, fn) => { statusHandlers[name] = fn; },
		registerCommand: () => {},
		exec: async () => ({ code: 1, stdout: '', stderr: '' }),
	});
	const indicators = [];
	const liveTheme = { current: rose };
	const proxyTheme = new Proxy({}, { get: (_t, prop) => liveTheme.current[prop] });
	const ctx = {
		cwd: process.cwd(),
		ui: {
			theme: proxyTheme,
			setFooter: () => {},
			setWidget: () => {},
			setStatus: () => {},
			setHiddenThinkingLabel: () => {},
			setWorkingIndicator: (opts) => { if (opts) indicators.push(opts); },
			notify: () => {},
		},
	};
	await statusHandlers.session_start({}, ctx);
	assert.equal(indicators.length, 1);
	assert.ok(indicators[0].frames[0].includes('\x1b[38;2;235;188;186m'), 'indicador inicial con rose');

	// Sin cambiar tema, turn_start no re-emite innecesariamente
	statusHandlers.turn_start({}, ctx);
	assert.equal(indicators.length, 1);

	// Al cambiar el tema en caliente, turn_start actualiza setWorkingIndicator con el nuevo accent
	liveTheme.current = claude;
	statusHandlers.turn_start({}, ctx);
	assert.equal(indicators.length, 2, 'turn_start debe refrescar setWorkingIndicator tras cambio de tema');
	assert.ok(indicators[1].frames[0].includes('\x1b[38;2;224;122;95m'), 'indicador actualizado con claude');

	await statusHandlers.session_shutdown({}, ctx);
});
