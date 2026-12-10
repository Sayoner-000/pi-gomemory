import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

const TUI_MOCK = `
const ANSI_RE = /\\x1b\\[[0-9;]*m/g;
const strip = (s) => String(s).replace(ANSI_RE, '');
export const visibleWidth = (s) => Array.from(strip(s)).length;
export const truncateToWidth = (s, w, ellipsis = '…') => {
  if (w <= 0) return '';
  const plain = strip(s);
  const chars = Array.from(plain);
  if (chars.length <= w) return s;
  const eLen = Array.from(ellipsis).length;
  return chars.slice(0, Math.max(0, w - eLen)).join('') + ellipsis;
};
`;

const loader = registerHooks({
 resolve(specifier, context, next) {
  if (specifier === '@earendil-works/pi-tui') return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
  return next(specifier, context);
 }
});
const statusMod = await import('../extensions/gomemory-status.ts');
const { default: registerStatus } = statusMod;
loader.deregister();

const stripAnsi = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');
const ROLE_SGR = {
 accent: '36',
 warning: '33',
 error: '31',
 success: '32',
 muted: '90',
 dim: '2',
 text: '37',
};
const mockTheme = {
 fg: (role, text) => `\x1b[${ROLE_SGR[role] ?? '37'}m${text}\x1b[0m`,
 style: (text, opts = {}) => `\x1b[${opts.bold ? '1;' : ''}${ROLE_SGR[opts.fg || 'text'] ?? '37'}m${text}\x1b[0m`,
};

test('tokens: aviso de presupuesto', async () => {
 const commands = new Map();
 registerStatus({ on() {}, registerCommand: (name, options) => commands.set(name, options.handler) });
 const notices = [], footers = [];
 let usage;
 const ctx = { getContextUsage: () => usage, ui: { notify: (text, level) => notices.push({ text, level }), setFooter: (f) => footers.push(f), setStatus() {} } };
 const run = () => commands.get('tokens')('', ctx);
 for (const value of [undefined, { tokens: null, contextWindow: 1000, percent: null }, { tokens: 600, contextWindow: 1000, percent: 60 }]) {
  usage = value;
  await run();
 }
 assert.equal(notices.filter(n => n.level === 'warning').length, 0);
 usage = { tokens: 600.001, contextWindow: 1000, percent: 60.0001 };
 await run();
 assert.equal(notices.filter(n => n.level === 'warning').length, 1);
 assert.match(notices.at(-1).text, /contexto/i);
 assert.equal(footers.length, 4);
 assert.equal(footers[0], undefined);
 assert.equal(typeof footers[1], 'function');
 assert.equal(footers[2], undefined);
 assert.equal(typeof footers[3], 'function');
});

test('HCD-097 linea 1: marca mem, barra ━─, tokens, caché > 0, coste, HCD y modelo', () => {
 assert.equal(typeof statusMod.renderFooterLine1, 'function');
 const line = statusMod.renderFooterLine1({
  currentContextTokens: 75_000,
  contextLimit: 1_050_000,
  input: 75_000,
  output: 8_000,
  cacheRead: 1_800_000,
  cost: 0.42,
  modelLabel: 'claude-opus-5-5',
  thinkingLevel: 'medium',
  hcd: { unitId: 'HCD-097', stage: 'tasks' },
 }, 140, mockTheme, { mode: 'unicode', brand: '◆', branch: '', hcd: '◆' });

 const plain = stripAnsi(line);
 assert.match(plain, /◆ mem/);
 assert.match(plain, /━+─+/);
 assert.match(plain, /7% \(75\.0k\/1\.05M\)/);
 assert.match(plain, /↑75\.0k ↓8\.0k/);
 assert.match(plain, /· caché 96%/);
 assert.match(plain, /\$0\.42/);
 assert.match(plain, /◆ HCD-097 tasks/);
 assert.match(plain, /claude-opus-5-5/);
 assert.match(plain, /medium/);
 assert.doesNotMatch(plain, /tok\/s|TTFT/);
});

test('HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80%', () => {
 const mid = statusMod.renderFooterLine1({
  currentContextTokens: 60_000,
  contextLimit: 100_000,
  input: 60_000,
  output: 2_000,
  cacheRead: 0,
  cost: 0,
  modelLabel: 'gemini-4-neon',
  thinkingLevel: 'off',
  hcd: null,
 }, 120, mockTheme, { mode: 'unicode', brand: '◆', branch: '', hcd: '◆' });
 assert.doesNotMatch(stripAnsi(mid), /caché/);
 assert.doesNotMatch(stripAnsi(mid), /HCD-/);
 assert.match(mid, /\x1b\[1;33m60%\x1b\[0m/);

 const high = statusMod.renderFooterLine1({
  currentContextTokens: 85_000,
  contextLimit: 100_000,
  input: 85_000,
  output: 1_000,
  cacheRead: 0,
  cost: 1.5,
  usingSubscription: true,
  modelLabel: 'gemini-4-neon',
  thinkingLevel: 'high',
 }, 120, mockTheme, { mode: 'unicode', brand: '◆', branch: '', hcd: '◆' });
 assert.match(high, /\x1b\[1;31m85%\x1b\[0m/);
 assert.match(stripAnsi(high), /\$1\.50 sub/);
});

test('HCD-097 git stats: parsea numstat, estado porcelain y ejecuta --no-optional-locks', async () => {
 assert.equal(typeof statusMod.parseGitNumstat, 'function');
 assert.equal(typeof statusMod.parseGitPorcelainStatus, 'function');
 assert.equal(typeof statusMod.readGitWorkingStats, 'function');

 assert.deepEqual(
  statusMod.parseGitNumstat('70\t40\tpkg/a.go\n6\t11\tpkg/b.go\n-\t-\timg.png\n'),
  { add: 76, del: 51 },
 );
 assert.equal(
  statusMod.parseGitPorcelainStatus('## chore/release-v2.71.0...origin/chore/release-v2.71.0 [ahead 2, behind 1]\n M a.go\n?? b.txt\n'),
  '!?↑2↓1',
 );
 assert.equal(
  statusMod.parseGitPorcelainStatus('## main...origin/main\nUU conflict.go\n'),
  '=!',
 );
 assert.equal(statusMod.parseGitPorcelainStatus('## main...origin/main\n'), undefined);

 const calls = [];
 const stats = await statusMod.readGitWorkingStats('/repo', async (args) => {
  calls.push(args);
  if (args.includes('diff-index')) return '12\t3\tfile.ts\n';
  if (args.includes('status')) return '## main\n M file.ts\n';
  return '';
 });
 assert.deepEqual(stats, { add: 12, del: 3, status: '!' });
 assert.equal(calls.length, 2);
 assert.ok(calls.every((a) => a[0] === '--no-optional-locks'));

 const failed = await statusMod.readGitWorkingStats('/not-a-repo', async () => {
  throw new Error('not a git repo');
 });
 assert.equal(failed, undefined);
});

test('HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins', () => {
 assert.equal(typeof statusMod.renderFooterLine2, 'function');
 const planOnAnsi = '\x1b[33m◆ PLAN ON · Alt+Ctrl+P\x1b[0m';
 const line = statusMod.renderFooterLine2({
  cwdLabel: 'pi-gomemory',
  gitBranch: 'chore/release-v2.71.0',
  gitStats: { add: 76, del: 51, status: '!' },
  mcpCount: 2,
  version: 'v1.39.1',
  planStatus: planOnAnsi,
  updatesAvailable: true,
  extraStatuses: ['extra-chip'],
 }, 160, mockTheme, { mode: 'unicode', brand: '◆', branch: '', folder: '', hcd: '◆' });

 const plain = stripAnsi(line);
 assert.match(plain, /pi-gomemory · chore\/release-v2\.71\.0 \[!\]\(\+76 −51\) │ MCP 2/);
 assert.match(plain, /v1\.39\.1/);
 assert.match(plain, /◆ PLAN ON · Alt\+Ctrl\+P/);
 assert.match(plain, /↑ actualizaciones disponibles/);
 assert.match(plain, /extra-chip/);
 // Conserva el código ANSI real de PLAN ON (no lo destruye como pi-cc-extensions).
 assert.ok(line.includes(planOnAnsi));
 // Colores de diff: +76 en success (32), −51 en error (31), ! en warning (33).
 assert.match(line, /\x1b\[33m!\x1b\[0m/);
 assert.match(line, /\x1b\[32m\+76\x1b\[0m/);
 assert.match(line, /\x1b\[31m−51\x1b\[0m/);

 // Recorte seguro en terminal estrecho.
 const narrow = statusMod.renderFooterLine2({
  cwdLabel: 'pi-gomemory',
  gitBranch: 'chore/release-v2.71.0',
  gitStats: { add: 76, del: 51, status: '!' },
  mcpCount: 2,
  version: 'v1.39.1',
  planStatus: planOnAnsi,
 }, 40, mockTheme, { mode: 'unicode', brand: '◆', branch: '', folder: '', hcd: '◆' });
 assert.ok(Array.from(stripAnsi(narrow)).length <= 40);
});

test('HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos', async () => {
 assert.equal(typeof statusMod.hcdState, 'function');
 const handlers = new Map();
 const commands = new Map();
 registerStatus({
  on: (event, fn) => {
   const list = handlers.get(event) ?? [];
   list.push(fn);
   handlers.set(event, list);
  },
  registerCommand: (name, options) => commands.set(name, options.handler),
  exec: async () => ({ code: 0, stdout: '', stderr: '' }),
 });

 // Simular estado compartido HCD y plan
 const hcd = statusMod.hcdState();
 hcd.set({ unitId: 'HCD-097', stage: 'implement' });

 let footerFactory = null;
 let renders = 0;
 let branchCb = null;
 const statuses = new Map([
  ['gomemory-version', 'v1.39.1'],
  ['gomemory-plan', '\x1b[33m◆ PLAN ON · Alt+Ctrl+P\x1b[0m'],
  ['custom-plugin', 'ready'],
 ]);

 const ctx = {
  cwd: '/tmp/pi-gomemory',
  model: { id: 'claude-opus-5-5', contextWindow: 1_000_000 },
  thinkingLevel: 'medium',
  sessionManager: {
   getBranch: () => [
    {
     type: 'message',
     message: {
      role: 'assistant',
      usage: { input: 50_000, output: 5_000, cacheRead: 150_000, cost: { total: 0.25 } },
     },
    },
   ],
  },
  ui: {
   theme: mockTheme,
   setFooter: (f) => { footerFactory = f; },
   setStatus() {},
   setWorkingIndicator() {},
   setHiddenThinkingLabel() {},
   notify() {},
  },
 };

 process.env.PI_GOMEMORY_NO_UPDATE_CHECK = '1';
 try {
  for (const fn of handlers.get('session_start') ?? []) await fn({}, ctx);
  assert.equal(typeof footerFactory, 'function');

  const comp = footerFactory(
   { requestRender: () => { renders++; } },
   mockTheme,
   {
    getGitBranch: () => 'feature/HCD-097',
    onBranchChange: (cb) => { branchCb = cb; return () => { branchCb = null; }; },
    getExtensionStatuses: () => statuses,
   },
  );

  const lines = comp.render(150);
  assert.equal(lines.length, 2);
  const l1 = stripAnsi(lines[0]);
  const l2 = stripAnsi(lines[1]);
  assert.match(l1, /mem  ━/);
  assert.match(l1, /HCD-097 implement/);
  assert.match(l1, /claude-opus-5-5/);
  assert.match(l2, /pi-gomemory · .*feature\/HCD-097/);
  assert.match(l2, /v1\.39\.1/);
  assert.match(l2, /◆ PLAN ON · Alt\+Ctrl\+P/);
  assert.match(l2, /ready/);
  assert.ok(lines[1].includes('\x1b[33m◆ PLAN ON · Alt+Ctrl+P\x1b[0m'));

  const before = renders;
  hcd.set({ unitId: 'HCD-097', stage: 'verify' });
  assert.ok(renders > before, 'debe repintar al cambiar la unidad HCD');
  const afterHcd = stripAnsi(comp.render(150)[0]);
  assert.match(afterHcd, /HCD-097 verify/);

  const beforeBranch = renders;
  branchCb?.();
  assert.ok(renders > beforeBranch, 'debe repintar al cambiar de rama git');

  comp.dispose();
  hcd.set(null);
  for (const fn of handlers.get('session_shutdown') ?? []) await fn({}, ctx);
 } finally {
  delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 }
});

test('HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel', async () => {
 assert.equal(typeof statusMod.formatThinkingDuration, 'function');
 assert.equal(typeof statusMod.formatCompactThinkingPreview, 'function');
 assert.equal(typeof statusMod.resolveThinkingPreviewLines, 'function');

 assert.equal(statusMod.formatThinkingDuration(450), '450ms');
 assert.equal(statusMod.formatThinkingDuration(1420), '1.4s');
 assert.equal(statusMod.resolveThinkingPreviewLines({}), 3);
 assert.equal(statusMod.resolveThinkingPreviewLines({ PI_GOMEMORY_THINKING_LINES: '5' }), 5);

 const preview = statusMod.formatCompactThinkingPreview('linea 1\nlinea 2\nlinea 3\nlinea 4\nlinea 5', 3);
 assert.equal(preview.lines.length, 3);
 assert.equal(preview.omitted, 2);

 const handlers = new Map();
 registerStatus({
  on: (ev, fn) => {
   const list = handlers.get(ev) ?? [];
   list.push(fn);
   handlers.set(ev, list);
  },
  registerCommand() {},
  exec: async () => ({ code: 0, stdout: '', stderr: '' }),
 });

 const labels = [];
 const ctx = {
  ui: {
   theme: mockTheme,
   setFooter() {},
   setStatus() {},
   setWorkingIndicator() {},
   setHiddenThinkingLabel: (lbl) => labels.push(lbl),
   notify() {},
  },
 };

 process.env.PI_GOMEMORY_NO_UPDATE_CHECK = '1';
 try {
  for (const fn of handlers.get('session_start') ?? []) await fn({}, ctx);
  for (const fn of handlers.get('turn_start') ?? []) await fn({}, ctx);
  await new Promise((r) => setTimeout(r, 15));
  for (const fn of handlers.get('turn_end') ?? []) await fn({}, ctx);
  assert.ok(labels.some((l) => typeof l === 'string' && /^\(thinking · \d+(?:\.\d)?(?:ms|s)\)$/.test(l)), `debe incluir duración: ${JSON.stringify(labels)}`);
  for (const fn of handlers.get('session_shutdown') ?? []) await fn({}, ctx);
 } finally {
  delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 }
});

test('HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent', () => {
 assert.equal(typeof statusMod.extractThinkingHeadline, 'function');
 assert.equal(typeof statusMod.renderThinkingProgressLines, 'function');
 assert.equal(typeof statusMod.installThinkingProgressPatch, 'function');

 assert.equal(
  statusMod.extractThinkingHeadline('Primer paso\n**Analizando footer propio**\nRevisando lineas'),
  'Analizando footer propio',
 );
 assert.equal(
  statusMod.extractThinkingHeadline('Revisando la configuracion de Pi\nOtra linea'),
  'Revisando la configuracion de Pi',
 );

 const live = statusMod.renderThinkingProgressLines({
  thinking: '**Analizando footer**\nLinea 1\nLinea 2\nLinea 3\nLinea 4',
  isStreaming: true,
  durationMs: 2300,
  maxLines: 3,
  now: 0,
 }).map(stripAnsi).join('\n');
 assert.match(live, /⠋ Analizando footer · 2\.3s/);
 // HCD-101: conector ╰ en la primera línea del cuerpo y sangrado alineado en las siguientes.
 assert.match(live, /  ╰ Linea 2/);
 assert.match(live, /\n    Linea 4/);

 const done = statusMod.renderThinkingProgressLines({
  thinking: '**Analizando footer**\nLinea 1\nLinea 2',
  isStreaming: false,
  durationMs: 4200,
  maxLines: 3,
 }).map(stripAnsi).join('\n');
 assert.match(done, /◆ Pensó durante 4\.2s · Analizando footer/);

 // Parche reversible sobre prototipo sintético de AssistantMessageComponent
 class FakeAssistant {
  constructor() {
   this.hideThinkingBlock = true;
   this.hiddenThinkingLabel = '(thinking...)';
   this.thinkingVisibilityOverrides = new Map();
   this.contentContainer = { children: [], clear() { this.children = []; }, addChild(c) { this.children.push(c); } };
  }
  updateContent(msg, isStreaming) {
   this.lastMessage = msg;
   this.isStreaming = isStreaming;
   this.contentContainer.children = [{ text: this.hiddenThinkingLabel }];
  }
 }
 const restore = statusMod.installThinkingProgressPatch(FakeAssistant);
 const inst = new FakeAssistant();
 inst.updateContent({ content: [{ type: 'thinking', thinking: '**Planificando cambios**\nPaso 1\nPaso 2' }] }, true);
 assert.match(stripAnsi(inst.hiddenThinkingLabel), /Planificando cambios/);
 restore();
 inst.hiddenThinkingLabel = '(thinking...)';
 inst.updateContent({ content: [{ type: 'thinking', thinking: 'otra cosa' }] }, false);
 assert.equal(inst.hiddenThinkingLabel, '(thinking...)');
});
