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

test('HCD-144: pie recupera la rama completa al ampliar y conserva el plan', () => {
 const data = { cwdLabel: 'pi-gomemory', gitBranch: 'fix/publish-immediate', planStatus: 'plan off · Alt+Ctrl+P', version: 'gomemory v2.74.3' };
 const frame = width => stripAnsi(statusMod.renderFooterLine2(data, width, mockTheme, { mode: 'unicode' }));
 const compact = frame(32);
 assert.match(compact, /…  plan off$/);
 assert.equal(frame(44), 'pi-gomemory · fix/publish-immedia…  plan off');
 assert.equal(frame(45), 'pi-gomemory · fix/publish-immediate  plan off');
 assert.equal(frame(32), compact);
});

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

// Si git no llega a arrancar (cwd inexistente), el hijo queda sin pid: abortar no
// debe señalizar nada, porque kill() sobre pid 0 alcanza a todo el grupo de procesos.
test('git stats: abortar un spawn fallido (sin pid) no señaliza; con pid sí', async () => {
 assert.equal(typeof statusMod.runGit, 'function');
 const fakeSpawn = (pid) => {
  const child = { pid, kills: 0, kill() { this.kills += 1; return true; } };
  let done;
  const spawn = (_file, _args, _opts, cb) => { done = cb; return child; };
  return { child, spawn, finish: (err) => done(err, '') };
 };

 // Spawn fallido: Node aún no emitió el ENOENT y el hijo no tiene pid.
 const failed = fakeSpawn(undefined);
 const c1 = new AbortController();
 const p1 = statusMod.runGit('/tmp/no-existe', ['status'], c1.signal, failed.spawn);
 c1.abort();
 failed.finish(Object.assign(new Error('spawn git ENOENT'), { code: 'ENOENT' }));
 await assert.rejects(p1, /ENOENT/);
 assert.equal(failed.child.kills, 0, 'kill() sin pid acaba en kill(0) y alcanza al grupo de procesos');

 // Hijo vivo: abortar sí lo termina.
 const alive = fakeSpawn(4242);
 const c2 = new AbortController();
 const p2 = statusMod.runGit('/repo', ['status'], c2.signal, alive.spawn);
 c2.abort();
 alive.finish(Object.assign(new Error('aborted'), { code: 'ABORT_ERR' }));
 await assert.rejects(p2);
 assert.equal(alive.child.kills, 1);

 // Ya abortado: ni siquiera arranca git.
 const never = fakeSpawn(1);
 let spawned = false;
 const c3 = new AbortController();
 c3.abort();
 await assert.rejects(statusMod.runGit('/repo', ['status'], c3.signal, (...a) => { spawned = true; return never.spawn(...a); }));
 assert.equal(spawned, false);
});

test('HCD-111 capsulas selectivas: roles, contraste y variantes Nerd/Unicode', () => {
 const ansi = (n, rgb) => `\x1b[${n};2;${rgb.join(';')}m`;
 const lum = (rgb) => rgb.map((n) => n / 255).map((v) => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
 const data1 = { currentContextTokens: 400, contextLimit: 1000, input: 50, output: 10, cacheRead: 0, cost: 0, modelLabel: 'modelo', hcd: { unitId: 'HCD-111', stage: 'implement' } };
 const data2 = { cwdLabel: 'repo', gitBranch: 'main', planStatus: '\x1b[33m◆ PLAN ON · Alt+Ctrl+P\x1b[0m' };
 const swatches = [
  [[34,227,247],[22,21,64],[19,46,76]], [[224,122,95],[49,36,59],[54,47,43]],
  [[122,162,247],[44,37,68],[47,53,73]], [[136,192,208],[54,45,63],[59,66,82]],
  [[137,220,235],[50,39,69],[69,71,90]], [[235,188,186],[49,40,74],[50,46,74]],
  [[139,233,253],[50,40,74],[55,58,76]], [[56,189,248],[39,33,64],[38,44,59]],
  [[52,211,153],[31,37,66],[22,61,51]],
 ];
 const unicode = { mode: 'unicode', brand: '◆', branch: '', hcd: '◆' };
 const nerd = { ...unicode, mode: 'nerd', powerlineLeft: '\uE0B6', powerlineRight: '\uE0B4' };
 for (const [accent, hcd, plan] of swatches) {
  const theme = { ...mockTheme, getFgAnsi: (role) => ansi(38, role === 'accent' ? accent : [225,220,250]), getBgAnsi: (role) => ansi(48, role === 'customMessageBg' ? hcd : plan) };
  for (const glyphs of [unicode, nerd]) {
   const line1 = statusMod.renderFooterLine1(data1, 160, theme, glyphs);
   const line2 = statusMod.renderFooterLine2(data2, 160, theme, glyphs);
   const chips = [...(line1 + line2).matchAll(/\x1b\[48;2;([\d;]+)m\x1b\[38;2;([\d;]+)m(?:\x1b\[1m)?([^\x1b]+)\x1b\[0m/g)];
   assert.deepEqual(chips.map((chip) => chip[3].trim()), ['◆ mem', '◆ HCD-111 implement', '◆ PLAN ON']);
   assert.equal(line1.includes('\uE0B6') && line2.includes('\uE0B4'), glyphs.mode === 'nerd');
   for (const [, bg, fg] of chips) {
    const l = [bg, fg].map((color) => lum(color.split(';').map(Number))).sort((a, b) => b - a);
    assert.ok((l[0] + 0.05) / (l[1] + 0.05) >= 4.5);
   }
  }
 }
 const plain = { fg: (_role, text) => text };
 assert.match(statusMod.renderFooterLine1(data1, 160, plain, unicode), /◆ mem.*HCD-111/);
 assert.doesNotMatch(statusMod.renderFooterLine1(data1, 160, plain, unicode), /\x1b/);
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

test('HCD-143: pie intermedio conserva rama completa y MCP antes que la versión', () => {
 const data = { cwdLabel: 'pi-gomemory', gitBranch: 'fix/publish-immediate', mcpCount: 3,
  version: 'gomemory v2.74.3', planStatus: 'plan off · Alt+Ctrl+P' };
 const row = stripAnsi(statusMod.renderFooterLine2(data, 60, mockTheme, { mode: 'unicode' }));
 assert.match(row, /pi-gomemory · fix\/publish-immediate │ MCP 3/);
 assert.match(row, /plan off/);
 assert.ok(row.length <= 60);
});

test('HCD-111 ancho del pie conserva HCD y PLAN sin cortar capsulas', () => {
 const theme = { ...mockTheme, getFgAnsi: () => '\x1b[38;2;34;227;247m', getBgAnsi: () => '\x1b[48;2;19;46;76m' };
 const glyphs = { mode: 'nerd', brand: '◆', branch: '', hcd: '◆', powerlineLeft: '\uE0B6', powerlineRight: '\uE0B4' };
 const data1 = { currentContextTokens: 4000, contextLimit: 10000, input: 5000, output: 1000, cacheRead: 3000, cost: 0.5, modelLabel: 'modelo-con-nombre-extremadamente-largo', hcd: { unitId: 'HCD-111', stage: 'implement' } };
 const data2 = { cwdLabel: 'directorio-'.repeat(8), gitBranch: 'rama-'.repeat(20), planStatus: '◆ PLAN ON · Alt+Ctrl+P', mcpCount: 3, version: 'v1.43.1', extraStatuses: ['extra'] };
 for (const width of [48,110]) {
  const first = statusMod.renderFooterLine1(data1, width, theme, glyphs);
  const second = statusMod.renderFooterLine2(data2, width, theme, glyphs);
  assert.match(stripAnsi(first), /mem.*40%.*HCD-111/);
  assert.match(stripAnsi(second), /PLAN ON/);
  for (const line of [first, second]) {
   assert.ok(Array.from(stripAnsi(line)).length <= width);
   const count = (glyph) => line.split(glyph).length - 1;
   assert.ok(count('\uE0B6') > 0);
   assert.equal(count('\uE0B6'), count('\uE0B4'));
  }
 }
});

test('setupFooter integra la ruta HCD, métricas y proyecto, y limpia recursos', async () => {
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
 hcd.set({ unitId: 'HCD-097', lane: 'fast', stage: 'implement' });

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
  assert.equal(lines.length, 3);
  const [route, l1, l2] = lines.map(stripAnsi);
  assert.match(route, /^\s*✓ define.*● implement.*○ verify/);
  assert.doesNotMatch(route, /\/hcd/);
  assert.match(l1, /mem  ━/);
  assert.match(l1, /claude-opus-5-5/);
  assert.match(l2, /pi-gomemory · .*feature\/HCD-097/);
  assert.match(l2, /v1\.39\.1/);
  assert.match(l2, /◆ PLAN ON · Alt\+Ctrl\+P/);
  assert.match(l2, /ready/);
  assert.ok(lines[2].includes('\x1b[33m◆ PLAN ON · Alt+Ctrl+P\x1b[0m'));

  const before = renders;
  hcd.set({ unitId: 'HCD-097', lane: 'fast', stage: 'verify' });
  assert.ok(renders > before, 'debe repintar al cambiar la etapa HCD');
  const [afterHcd] = comp.render(150).map(stripAnsi);
  assert.match(afterHcd, /✓ implement.*● verify/);
  assert.equal(comp.render(150).length, 3);
  hcd.set(null);
  assert.equal(comp.render(150).length, 2);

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

// Pi pinta el texto de la respuesta sin color propio: tras cada negrita (\x1b[22m) o
// código (\x1b[39m) vuelve al fg por defecto de la terminal/herdr y quedan franjas de
// otro color. El parche fija `text` del tema como estilo base de los bloques de texto.
test('respuesta del asistente: el texto base usa `text` del tema, no el fg de la terminal', () => {
 class FakeAssistant {
  constructor() { this.markdownSlots = []; this.contentContainer = { children: [] }; }
  updateContent(msg) {
   this.markdownSlots = msg.content.map((c) => ({ kind: c.type, markdown: this.markdownSlots.find((s) => s.kind === c.type)?.markdown ?? { defaultTextStyle: undefined, theme: { bold: (t) => `<b>${t}</b>` } } }));
  }
 }
 let theme = { fg: (role, text) => `<${role}>${text}</${role}>`, getFgAnsi: (role) => `{${role}}` };
 const restore = statusMod.installThinkingProgressPatch(FakeAssistant, { getTheme: () => theme });
 try {
  const inst = new FakeAssistant();
  inst.updateContent({ content: [{ type: 'thinking', thinking: 'x' }, { type: 'text', text: 'Hola' }] }, false);
  const [thinking, text] = inst.markdownSlots;
  assert.equal(thinking.markdown.defaultTextStyle, undefined, 'el razonamiento conserva su estilo propio');
  assert.equal(typeof text.markdown.defaultTextStyle?.color, 'function');
  assert.equal(text.markdown.defaultTextStyle.color('Hola'), '<text>Hola</text>');
  // Negrita resaltada con el accent; el color base interior pasa a accent.
  assert.equal(text.markdown.theme.bold('{text}Código:'), '<b><accent>{accent}Código:</accent></b>');
  assert.equal(thinking.markdown.theme.bold('x'), '<b>x</b>', 'el razonamiento conserva su negrita');
  // Cambiar de tema se refleja sin recrear el bloque (se resuelve en cada render).
  theme = { fg: (role, t) => `[${role}]${t}` };
  assert.equal(text.markdown.defaultTextStyle.color('Hola'), '[text]Hola');
  // Un estilo que ya trae el bloque no se pisa.
  const own = { color: (t) => t };
  text.markdown.defaultTextStyle = own;
  inst.updateContent({ content: [{ type: 'text', text: 'Otra' }] }, false);
  assert.equal(inst.markdownSlots[0].markdown.defaultTextStyle, own);
 } finally {
  restore();
 }
});

test('HCD-104 thinking render: sin cursiva, jerarquía por tema, guía │ col 1, ancho dinámico y modo documento', () => {
 assert.equal(typeof statusMod.renderThinkingBlockLines, 'function', 'renderThinkingBlockLines debe exportarse');
 assert.equal(typeof statusMod.thinkingRunFinished, 'function', 'thinkingRunFinished debe exportarse');

 const fakeTheme = {
  fg: (token, text) => `<${token}>${text}</${token}>`,
  bold: (text) => `<b>${text}</b>`,
 };

 // 1. En vivo (streaming, colapsado): glifo col 1 en accent, Pensando en text, duración y titular en muted, guía │ en dim col 1, sin cursivas
 const liveLines = statusMod.renderThinkingBlockLines({
  thinking: '**Analizando la arquitectura**\nPaso 1: leer estado\nPaso 2: comparar diseño\nPaso 3: revisar pruebas\nPaso 4: texto muy largo que debe recortarse al ancho del terminal sin desbordar jamás',
  isStreaming: true,
  expanded: false,
  width: 60,
  durationMs: 1400,
  maxLines: 3,
  now: 0,
  theme: fakeTheme,
 });
 assert.equal(liveLines.length, 4, 'cabecera + 3 líneas recientes');
 assert.ok(!liveLines.some((l) => l.includes('\x1b[3m')), 'no debe emitir cursivas ANSI');
 assert.match(liveLines[0], /^ <accent>⠋<\/accent> <b><text>Pensando<\/text><\/b>/);
 assert.match(liveLines[0], /<dim> · <\/dim><muted>1\.4s<\/muted>/);
 assert.match(liveLines[0], /<muted>Analizando la arquitectura<\/muted>/);
 assert.match(liveLines[1], /^ <dim>│<\/dim> <muted>Paso 2: comparar diseño<\/muted>$/);
 assert.match(liveLines[2], /^ <dim>│<\/dim> <muted>Paso 3: revisar pruebas<\/muted>$/);
 assert.match(liveLines[3], /^ <dim>│<\/dim> <muted>Paso 4:/);
 // Verificar que el texto visible no excede width=60
 for (const line of liveLines) {
  const plain = line.replace(/<\/?[a-z]+>/g, '');
  assert.ok(plain.length <= 60, `línea excede ancho 60 (${plain.length}): ${plain}`);
 }

 // 2. Completado colapsado: exactamente una cabecera con duración y titular.
 const collapsed = statusMod.renderThinkingBlockLines({
  thinking: '**Plan listo**\nDetalle interno',
  isStreaming: false,
  expanded: false,
  width: 80,
  durationMs: 2400,
  theme: fakeTheme,
 });
 assert.equal(collapsed.length, 1);
 assert.match(collapsed[0], /^ <accent>◆<\/accent> <b><text>Pensó<\/text><\/b>.*<muted>2\.4s<\/muted>/);
 assert.match(collapsed[0], /<muted>Plan listo<\/muted>/);
 assert.doesNotMatch(collapsed[0], /Ctrl\+T/);

 // 3. Mensaje reanudado (sin durationMs): omite «durante ...»
 const resumed = statusMod.renderThinkingBlockLines({
  thinking: '**Reanudado**\nCuerpo',
  isStreaming: false,
  expanded: false,
  width: 80,
  theme: fakeTheme,
 });
 assert.equal(resumed.length, 1);
 assert.ok(!resumed[0].includes('durante'), 'mensaje reanudado no debe mostrar duración');

 // 4. Vista expandida: conserva cabecera, guía │ continua y secciones **...** / # ... en text negrita sin cursiva
 const expanded = statusMod.renderThinkingBlockLines({
  thinking: '**Sección uno**\nLinea A\n## Sección dos\nLinea B',
  isStreaming: false,
  expanded: true,
  width: 80,
  durationMs: 3100,
  theme: fakeTheme,
 });
 assert.ok(expanded.length >= 5);
 assert.match(expanded[0], /^ <accent>◆<\/accent> <b><text>Pensó<\/text><\/b>.*<muted>3\.1s<\/muted>.*<muted>clic · Ctrl\+T<\/muted>/);
 assert.match(expanded[1], /^ <dim>│<\/dim> <b><text>Sección uno<\/text><\/b>$/);
 assert.match(expanded[2], /^ <dim>│<\/dim> <muted>Linea A<\/muted>$/);
 assert.match(expanded[3], /^ <dim>│<\/dim> <b><text>Sección dos<\/text><\/b>$/);
 assert.match(expanded[4], /^ <dim>│<\/dim> <muted>Linea B<\/muted>$/);

 // 5. thinkingRunFinished por runEndIndex independiente
 const content = [
  { type: 'thinking', thinking: 'bloque 0' },
  { type: 'toolCall', id: 'tc1', name: 'read' },
  { type: 'thinking', thinking: 'bloque 1 activo' },
 ];
 assert.equal(statusMod.thinkingRunFinished(content, 0), true, 'bloque 0 terminó al aparecer toolCall');
 assert.equal(statusMod.thinkingRunFinished(content, 2), false, 'bloque 1 sigue activo sin contenido posterior');
});

test('HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles', () => {
 const input = { thinking: '**Razonando**\nUna primera línea con detalle\nOtra segunda línea', expanded: false, width: 48, durationMs: 1200, now: 0 };
 const active = statusMod.renderThinkingBlockLines({ ...input, isStreaming: true }).map(stripAnsi);
 assert.deepEqual(active, [' ⠋ Pensando · 1.2s']);
 const done = statusMod.renderThinkingBlockLines({ ...input, thinking: '**Analizando el pie de Pi**\nDetalle', isStreaming: false }).map(stripAnsi);
 assert.deepEqual(done, [' ◆ Pensó · 1.2s · Analizando el pie de Pi']);
 const narrow = statusMod.renderThinkingBlockLines({ ...input, width: 10, isStreaming: false }).map(stripAnsi);
 assert.ok(narrow.every((line) => Array.from(line).length <= 10));
 const opened = statusMod.renderThinkingBlockLines({ ...input, expanded: true, isStreaming: false }).map(stripAnsi);
 assert.match(opened[0], /Ctrl\+T/);
 assert.ok(opened.some((line) => line.includes('Otra segunda línea')));
});

test('HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown', async (t) => {
 t.after(() => { if (originalPreview !== undefined) process.env.PI_GOMEMORY_THINKING_LINES = originalPreview; else delete process.env.PI_GOMEMORY_THINKING_LINES; });
 const originalPreview = process.env.PI_GOMEMORY_THINKING_LINES;
 delete process.env.PI_GOMEMORY_THINKING_LINES;
 class FakeMouseRegion {
  constructor(child, onMouse) {
   this.child = child;
   this.onMouse = onMouse;
  }
  render(width) {
   return this.child.render(width);
  }
  handleMouse(event) {
   return this.onMouse(event);
  }
 }

 class FakeAssistant {
  constructor() {
   this.hideThinkingBlock = true;
   this.hiddenThinkingLabel = '(thinking...)';
   this.thinkingVisibilityOverrides = new Map();
   this.contentContainer = { children: [], clear() { this.children = []; }, addChild(c) { this.children.push(c); } };
  }
  setHideThinkingBlock(hide) {
   this.hideThinkingBlock = hide;
   this.thinkingVisibilityOverrides.clear();
   if (this.lastMessage) this.updateContent(this.lastMessage, this.isStreaming);
  }
  updateContent(message, isStreaming = this.isStreaming) {
   this.lastMessage = message;
   this.isStreaming = isStreaming;
   this.contentContainer.clear();
   let runIndex = 0;
   for (let i = 0; i < message.content.length; i++) {
    const c = message.content[i];
    if (c.type !== 'thinking') continue;
    const idx = runIndex++;
    const hidden = this.thinkingVisibilityOverrides.get(idx) ?? this.hideThinkingBlock;
    const rawChild = { render: () => [hidden ? `\x1b[3m${this.hiddenThinkingLabel}\x1b[23m` : `\x1b[3m${c.thinking}\x1b[23m`], invalidate() {} };
    this.contentContainer.addChild(new FakeMouseRegion(rawChild, (ev) => {
     if (ev?.type !== 'click') return undefined;
     this.thinkingVisibilityOverrides.set(idx, !hidden);
     this.updateContent(this.lastMessage, this.isStreaming);
     return { handled: true };
    }));
   }
  }
 }

 let renders = 0;
 const fakeTheme = {
  fg: (token, text) => `<${token}>${text}</${token}>`,
  bold: (text) => `<b>${text}</b>`,
 };
 const patchHandle = statusMod.installThinkingProgressPatch(FakeAssistant, {
  getTheme: () => fakeTheme,
  requestRender: () => { renders++; },
  tickIntervalMs: 20,
 });
 assert.equal(typeof patchHandle, 'function');

 const inst = new FakeAssistant();
 const msg = {
  content: [
   { type: 'thinking', thinking: '**Bloque uno**\nPaso A' },
   { type: 'toolCall', id: 'tc1', name: 'read' },
   { type: 'thinking', thinking: '**Bloque dos**\nPaso B1\nPaso B2' },
  ],
 };
 inst.updateContent(msg, true);

 // Dos MouseRegion independientes
 assert.equal(inst.contentContainer.children.length, 2);
 const run0Lines = inst.contentContainer.children[0].render(80);
 const run1Lines = inst.contentContainer.children[1].render(80);

 // Bloque 0 ya terminó (le sigue toolCall): colapsado en 1 línea sin cursiva
 assert.equal(run0Lines.length, 1);
 assert.match(run0Lines[0], /<accent>◆<\/accent>.*<muted>Bloque uno<\/muted>/);
 assert.ok(!run0Lines[0].includes('\x1b[3m'), 'sin cursiva');

 // Bloque 1 sigue en vivo (streaming), pero por defecto ocupa solo una cabecera.
 assert.equal(run1Lines.length, 1);
 assert.match(run1Lines[0], /<accent>[⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏]<\/accent> <b><text>Pensando<\/text><\/b>.*<muted>Bloque dos<\/muted>/);
 process.env.PI_GOMEMORY_THINKING_LINES = '1';
 assert.match(inst.contentContainer.children[1].render(80)[1], /^ <dim>│<\/dim> <muted>Paso B2<\/muted>$/);
 delete process.env.PI_GOMEMORY_THINKING_LINES;

 // Esperar al menos un tick de animación mientras bloque 1 está en vivo
 await new Promise((r) => setTimeout(r, 55));
 assert.ok(renders > 0, `esperaba ticks de requestRender en vivo, obtuvo ${renders}`);

 // Clic solo en bloque 0 lo expande sin afectar bloque 1
 inst.contentContainer.children[0].handleMouse({ type: 'click', button: 'left' });
 const run0Expanded = inst.contentContainer.children[0].render(80);
 assert.ok(run0Expanded.length >= 3, 'bloque 0 expandido muestra cabecera + sección + cuerpo');
 assert.match(run0Expanded[1], /^ <dim>│<\/dim> <b><text>Bloque uno<\/text><\/b>$/);
 assert.equal(inst.thinkingVisibilityOverrides.get(0), false);
 assert.equal(inst.thinkingVisibilityOverrides.has(1), false);

 // Ctrl+T global (setHideThinkingBlock) limpia overrides y aplica precedencia global
 inst.setHideThinkingBlock(true);
 assert.equal(inst.thinkingVisibilityOverrides.size, 0);
 assert.equal(inst.contentContainer.children[0].render(80).length, 1);

 // Al finalizar streaming, el timer se detiene y no suma más ticks
 inst.updateContent(msg, false);
 const rendersAfterDone = renders;
 await new Promise((r) => setTimeout(r, 55));
 assert.equal(renders, rendersAfterDone, 'no debe haber ticks tras finalizar streaming');

 // Restaurar prototipo en shutdown
 patchHandle();
 assert.equal(FakeAssistant.prototype.updateContent.name, 'updateContent');
});

test('HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi', async (t) => {
 assert.equal(typeof statusMod.parseDepsStatusNotice, 'function');
 assert.equal(typeof statusMod.formatUpdatesFooterLabel, 'function');
 assert.equal(typeof statusMod.formatUpdatesNotification, 'function');

 const sampleStderr = [
  '\x1b[38;2;34;227;247m↑ Actualizaciones disponibles del meta-harness:\x1b[0m',
  '  pi-gomemory          v2.0.0 → v2.0.1   \x1b[90m(pi-gomemory-setup update)\x1b[0m',
  '  mem                  2.71.0 → 2.72.0   \x1b[90m(mem update -y)\x1b[0m',
 ].join('\n');
 const parsed = statusMod.parseDepsStatusNotice(sampleStderr);
 assert.deepEqual(parsed, [
  { name: 'pi-gomemory', current: 'v2.0.0', latest: 'v2.0.1', command: 'pi-gomemory-setup update' },
  { name: 'mem', current: '2.71.0', latest: '2.72.0', command: 'mem update -y' },
 ]);

 // El pie conserva el aviso junto a PLAN en anchos compactos.
 const compactLine = statusMod.renderFooterLine2({
  cwdLabel: 'pi-gomemory',
  gitBranch: 'main',
  planStatus: '◆ PLAN ON · Alt+Ctrl+P',
  updatesAvailable: true,
  updatesLabel: statusMod.formatUpdatesFooterLabel([parsed[1]]),
 }, 64, mockTheme, { mode: 'unicode', brand: '◆', branch: '', folder: '', hcd: '◆' });
 const compactPlain = stripAnsi(compactLine);
 assert.match(compactPlain, /PLAN ON/);
 assert.match(compactPlain, /mem/);

 // Re-comprobación periódica durante una sesión abierta sin salir de Pi.
 const prevNoCheck = process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 const prevPoll = process.env.PI_GOMEMORY_UPDATE_POLL_MS;
 delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 process.env.PI_GOMEMORY_UPDATE_POLL_MS = '25';
 t.after(() => {
  if (prevNoCheck !== undefined) process.env.PI_GOMEMORY_NO_UPDATE_CHECK = prevNoCheck;
  else delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
  if (prevPoll !== undefined) process.env.PI_GOMEMORY_UPDATE_POLL_MS = prevPoll;
  else delete process.env.PI_GOMEMORY_UPDATE_POLL_MS;
 });

 let refreshCalls = 0;
 let outdatedNow = false;
 const handlers = new Map();
 const notices = [];
 let footerFactory = null;
 registerStatus({
  on: (ev, fn) => {
   const list = handlers.get(ev) ?? [];
   list.push(fn);
   handlers.set(ev, list);
  },
  registerCommand() {},
  exec: async (_cmd, args) => {
   if (args[0] === 'deps-refresh') {
    refreshCalls += 1;
    if (refreshCalls >= 2) outdatedNow = true;
    return { code: 0, stdout: '', stderr: '' };
   }
   if (args[0] === 'deps-status') {
    if (!outdatedNow) return { code: 0, stdout: '', stderr: '' };
    return {
     code: 10,
     stdout: '',
     stderr: '↑ Actualizaciones disponibles del meta-harness:\n  mem                  2.71.0 → 2.72.0   (mem update -y)\n',
    };
   }
   return { code: 0, stdout: '', stderr: '' };
  },
 });

 const ctx = {
  cwd: '/tmp/pi-gomemory',
  sessionManager: { getBranch: () => [] },
  ui: {
   theme: mockTheme,
   setFooter: (f) => { footerFactory = f; },
   setStatus() {},
   setWorkingIndicator() {},
   setHiddenThinkingLabel() {},
   notify: (msg, level) => notices.push({ msg, level }),
  },
 };

 for (const fn of handlers.get('session_start') ?? []) await fn({}, ctx);
 const comp = footerFactory({ requestRender() {} }, mockTheme, {
  getGitBranch: () => 'main',
  getExtensionStatuses: () => new Map(),
 });
 // Esperar a que el temporizador periódico detecte mem 2.71.0 -> 2.72.0 y vuelva a correr una vez más.
 await new Promise((r) => setTimeout(r, 110));
 assert.ok(refreshCalls >= 3, `esperaba múltiples comprobaciones en sesión, obtuvo ${refreshCalls}`);
 const updateNotices = notices.filter((n) => n.msg.includes('mem') && n.msg.includes('2.72.0'));
 assert.equal(updateNotices.length, 1, `debe notificar una sola vez sin repetir: ${JSON.stringify(notices)}`);
 assert.match(updateNotices[0].msg, /\/update/);
 const footerText = stripAnsi(comp.render(120).join('\n'));
 assert.match(footerText, /mem/);

 // Al cerrar sesión, el temporizador se detiene limpiamente.
 comp.dispose();
 for (const fn of handlers.get('session_shutdown') ?? []) await fn({}, ctx);
 const callsAtShutdown = refreshCalls;
 await new Promise((r) => setTimeout(r, 70));
 assert.equal(refreshCalls, callsAtShutdown, 'el polling debe detenerse en session_shutdown');
});

test('HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez', async (t) => {
 const prevNotice = process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE;
 const prevNoCheck = process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 process.env.PI_GOMEMORY_NO_UPDATE_CHECK = '1';
 t.after(() => {
  if (prevNotice !== undefined) process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE = prevNotice;
  else delete process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE;
  if (prevNoCheck !== undefined) process.env.PI_GOMEMORY_NO_UPDATE_CHECK = prevNoCheck;
  else delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 });

 const handlers = new Map();
 const notices = [];
 registerStatus({
  on: (ev, fn) => {
   const list = handlers.get(ev) ?? [];
   list.push(fn);
   handlers.set(ev, list);
  },
  registerCommand() {},
  exec: async () => ({ code: 0, stdout: '', stderr: '' }),
 });
 const ctx = {
  ui: {
   theme: mockTheme,
   setFooter() {},
   setStatus() {},
   setWorkingIndicator() {},
   setHiddenThinkingLabel() {},
   notify: (msg, level) => notices.push({ msg, level }),
  },
 };

 process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE = 'warning\tNo se pudo comprobar actualización de: mem.\x1b[31m';
 for (const fn of handlers.get('session_start') ?? []) await fn({}, ctx);
 assert.equal(notices.length, 1);
 assert.equal(notices[0].level, 'warning');
 assert.match(notices[0].msg, /No se pudo comprobar actualización de: mem\./);
 assert.ok(!notices[0].msg.includes('\x1b'), 'debe neutralizar secuencias de control');
 assert.equal(process.env.PI_GOMEMORY_STARTUP_UPDATE_NOTICE, undefined, 'debe consumirse una sola vez');

 // Un segundo session_start (p. ej. /reload) no repite el aviso ya mostrado.
 for (const fn of handlers.get('session_start') ?? []) await fn({}, ctx);
 assert.equal(notices.length, 1);
 for (const fn of handlers.get('session_shutdown') ?? []) await fn({}, ctx);
});

test('HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync', async (t) => {
 const prevNoCheck = process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 t.after(() => {
  if (prevNoCheck !== undefined) process.env.PI_GOMEMORY_NO_UPDATE_CHECK = prevNoCheck;
  else delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 });

 const commands = new Map();
 const notices = [];
 const selectLog = [];
 let depsStatusCalls = 0;
 let synced = false;
 registerStatus({
  on() {},
  registerCommand: (name, def) => commands.set(name, def.handler),
  exec: async (_cmd, args) => {
   if (args[0] === 'components' && args[1] === '--json') {
    return {
     code: 0,
     stdout: JSON.stringify([
      { name: 'pi-gomemory', kind: 'self', required: true, installed: true, current: 'v2.0.0', latest: 'v2.0.1', outdated: true, error: '' },
      { name: 'pi', kind: 'tool', required: true, installed: true, current: '1.10.0', latest: '1.10.0', outdated: false, error: '' },
      { name: 'mem', kind: 'tool', required: true, installed: true, current: '2.71.0', latest: '2.72.0', outdated: true, error: '' },
      { name: 'codegraph', kind: 'tool', required: false, installed: true, current: '1.6.7', latest: '', outdated: false, error: 'timeout consultando github' },
     ]),
     stderr: '',
    };
   }
   if (args[0] === 'update' && args[1] === '--yes') {
    return { code: 0, stdout: 'Actualizado\n', stderr: '' };
   }
   if (args[0] === 'sync') {
    synced = true;
    return {
     code: 0,
     stdout: JSON.stringify([{ name: 'mem', action: 'updated', from: '2.71.0', to: '2.72.0' }]),
     stderr: '',
    };
   }
   if (args[0] === 'deps-status') {
    depsStatusCalls += 1;
    if (synced) return { code: 0, stdout: '', stderr: '' };
    return { code: 10, stdout: '', stderr: '  mem 2.71.0 → 2.72.0 (mem update -y)\n' };
   }
   return { code: 0, stdout: '', stderr: '' };
  },
 });

 let step = 0;
 const ctx = {
  ui: {
   notify: (msg, level) => notices.push({ msg, level }),
   setStatus() {},
   select: async (_title, options) => {
    selectLog.push(options);
    step += 1;
    if (step === 1) return options.find((o) => o.includes('pi-gomemory'));
    return options.find((o) => o.startsWith('✓ Aplicar'));
   },
  },
 };

 await commands.get('update')('', ctx);
 assert.ok(selectLog.length >= 2, 'debe volver al selector tras alternar pi-gomemory');
 const opts = selectLog[0];
 assert.ok(opts.some((o) => o.includes('mem') && o.includes('2.71.0 → 2.72.0') && /actualización disponible/i.test(o)), `mem debe marcar actualización: ${JSON.stringify(opts)}`);
 assert.ok(opts.some((o) => o.includes('codegraph') && /error al comprobar: timeout consultando github/i.test(o)), `codegraph debe mostrar el error de sonda: ${JSON.stringify(opts)}`);
 assert.ok(opts.some((o) => o.includes('pi 1.10.0') && /al día/i.test(o)), `pi debe indicar al día: ${JSON.stringify(opts)}`);
 assert.ok(opts.some((o) => o.includes('pi-gomemory') && o.includes('v2.0.0 → v2.0.1')), `pi-gomemory debe mostrar salto de versión: ${JSON.stringify(opts)}`);
 assert.ok(depsStatusCalls >= 1, 'tras sync debe refrescar el estado de actualizaciones sin salir de Pi');
});

test('HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie', async (t) => {
 const prevNoCheck = process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 t.after(() => {
  if (prevNoCheck !== undefined) process.env.PI_GOMEMORY_NO_UPDATE_CHECK = prevNoCheck;
  else delete process.env.PI_GOMEMORY_NO_UPDATE_CHECK;
 });

 assert.match(statusMod.formatUpdatesFooterLabel([{ name: 'pi-gomemory', current: 'v2.3.1', latest: 'v2.4.0' }]), /\/update/);
 assert.match(statusMod.formatUpdatesNotification([{ name: 'pi-gomemory', current: 'v2.3.1', latest: 'v2.4.0' }]), /\/update/);
 assert.ok(!statusMod.formatUpdatesNotification([{ name: 'mem', current: '2.73.0', latest: '2.74.0' }]).includes('/componentes'));

 const commands = new Map();
 const notices = [];
 const execCalls = [];
 let updatedSelf = false;
 let syncedTools = false;
 registerStatus({
  on() {},
  registerCommand: (name, def) => commands.set(name, def.handler),
  exec: async (cmd, args) => {
   execCalls.push([cmd, ...args]);
   if (args[0] === 'components' && args[1] === '--json') {
    return {
     code: 0,
     stdout: JSON.stringify([
      { name: 'pi-gomemory', kind: 'self', required: true, installed: true, current: 'v2.3.1', latest: 'v2.4.0', outdated: true, error: '' },
      { name: 'pi', kind: 'tool', required: true, installed: true, current: '1.10.0', latest: '1.10.0', outdated: false, error: '' },
      { name: 'mem', kind: 'tool', required: true, installed: true, current: '2.73.0', latest: '2.74.0', outdated: true, error: '' },
      { name: 'codegraph', kind: 'tool', required: false, installed: true, current: '1.6.7', latest: '', outdated: false, error: 'timeout consultando github' },
     ]),
     stderr: '',
    };
   }
   if (args[0] === 'update' && args[1] === '--yes') {
    updatedSelf = true;
    return { code: 0, stdout: 'Actualizado a v2.4.0\n', stderr: '' };
   }
   if (args[0] === 'sync') {
    syncedTools = true;
    return {
     code: 0,
     stdout: JSON.stringify([{ name: 'mem', action: 'updated', from: '2.73.0', to: '2.74.0' }]),
     stderr: '',
    };
   }
   if (args[0] === 'deps-status') {
    if (updatedSelf && syncedTools) return { code: 0, stdout: '', stderr: '' };
    return { code: 10, stdout: '', stderr: '  pi-gomemory v2.3.1 → v2.4.0\n  mem 2.73.0 → 2.74.0\n' };
   }
   return { code: 0, stdout: '', stderr: '' };
  },
 });

 assert.equal(commands.has('componentes'), false, '/componentes debe retirarse por completo (Q1)');
 assert.equal(commands.has('update'), true, '/update debe estar registrado');

 const selectLog = [];
 const ctx = {
  ui: {
   notify: (msg, level) => notices.push({ msg, level }),
   setStatus() {},
   select: async (_title, options) => {
    selectLog.push(options);
    return options.find((o) => o.startsWith('✓ Aplicar'));
   },
  },
 };

 await commands.get('update')('', ctx);
 assert.equal(selectLog.length, 1);
 const opts = selectLog[0];
 assert.ok(opts.some((o) => o.includes('[x]') && o.includes('pi-gomemory') && o.includes('v2.3.1 → v2.4.0')), `pi-gomemory desactualizado debe aparecer marcado: ${JSON.stringify(opts)}`);
 assert.ok(opts.some((o) => o.includes('mem') && o.includes('2.73.0 → 2.74.0') && /actualización disponible/i.test(o)));
 assert.ok(opts.some((o) => o.includes('codegraph') && /error al comprobar: timeout consultando github/i.test(o)));
 assert.ok(execCalls.some((c) => c[0] === 'pi-gomemory-setup' && c[1] === 'update' && c[2] === '--yes'), `debe ejecutar pi-gomemory-setup update --yes: ${JSON.stringify(execCalls)}`);
 assert.ok(execCalls.some((c) => c[0] === 'pi-gomemory-setup' && c[1] === 'sync'), 'debe ejecutar sync para componentes');
 assert.ok(notices.some((n) => /Reinicia Pi/i.test(n.msg) && /pi-gomemory/i.test(n.msg)), `debe avisar de reiniciar Pi por pi-gomemory: ${JSON.stringify(notices)}`);
 assert.ok(execCalls.some((c) => c[0] === 'pi-gomemory-setup' && c[1] === 'deps-status'), 'debe refrescar deps-status al terminar');
});

test('HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action', async () => {
 const commands = new Map();
 const notices = [];
 const execCalls = [];
 registerStatus({
  on() {},
  registerCommand: (name, def) => commands.set(name, def.handler),
  exec: async (cmd, args) => {
   execCalls.push([cmd, ...args]);
   if (args[0] === 'doctor' && args[1] === '--json') {
    return {
     code: 0,
     stdout: JSON.stringify({
      items: [
       { name: 'Memorias gomemory', status: 'FAIL', details: '1 problema', category: 'memories', fixable: true, fix_id: 'mem-doctor-fix' },
       { name: 'Symlinks de skills', status: 'WARN', details: 'symlinks rotos: old', category: 'skills', fixable: true, fix_id: 'skills-broken-symlinks' },
       { name: 'Tema gomemory en Pi', status: 'OK', details: '/tmp/theme.json', category: 'harness', fixable: false },
      ],
      summary: { ok: 1, warn: 1, fail: 1, info: 0, fixable: 2 },
     }),
     stderr: '',
    };
   }
   if (args[0] === 'doctor' && args[1] === '--fix') {
    const isSkillsOnly = args.includes('--only=skills');
    return {
     code: 0,
     stdout: JSON.stringify({
      before: { items: [], summary: { ok: 1, warn: 1, fail: 1, info: 0, fixable: 2 } },
      actions: isSkillsOnly
       ? [{ id: 'skills-broken-symlinks', category: 'skills', status: 'fixed', detail: 'symlinks rotos eliminados: old' }]
       : [
          { id: 'mem-doctor-fix', category: 'memories', status: 'fixed', detail: 'mem doctor --fix --yes aplicado' },
          { id: 'skills-broken-symlinks', category: 'skills', status: 'fixed', detail: 'symlinks rotos eliminados: old' },
         ],
      after: { items: [], summary: { ok: 3, warn: 0, fail: 0, info: 0, fixable: 0 } },
      post_action: isSkillsOnly ? 'reload' : 'restart_pi',
     }),
     stderr: '',
    };
   }
   return { code: 0, stdout: '', stderr: '' };
  },
 });

 assert.equal(commands.has('doctor'), true, '/doctor debe estar registrado');

 // 1. Modo interactivo: muestra opciones de remediar todo y por categoría, y aplica solo skills.
 const selectLog = [];
 const ctx = {
  ui: {
   notify: (msg, level) => notices.push({ msg, level }),
   select: async (_title, options) => {
    selectLog.push(options);
    return options.find((o) => /Remediar solo/i.test(o) && /skills/i.test(o));
   },
  },
 };
 await commands.get('doctor')('', ctx);
 assert.equal(selectLog.length, 1);
 assert.ok(selectLog[0].some((o) => /Remediar todo lo seguro/i.test(o)), `debe ofrecer remediar todo: ${JSON.stringify(selectLog[0])}`);
 assert.ok(selectLog[0].some((o) => /skills/i.test(o) && /Remediar solo/i.test(o)), `debe ofrecer remediar solo skills: ${JSON.stringify(selectLog[0])}`);
 assert.ok(execCalls.some((c) => c[1] === 'doctor' && c[2] === '--fix' && c.includes('--only=skills')), `debe invocar doctor --fix --only=skills: ${JSON.stringify(execCalls)}`);
 assert.ok(notices.some((n) => /\/reload/i.test(n.msg)), `post_action=reload debe pedir /reload: ${JSON.stringify(notices)}`);

 // 2. Modo directo `/doctor --fix`: no abre selector y avisa Reinicia Pi si post_action=restart_pi.
 notices.length = 0;
 let selectCalled = false;
 await commands.get('doctor')('--fix', {
  ui: {
   notify: (msg, level) => notices.push({ msg, level }),
   select: async () => {
    selectCalled = true;
    return '× Cancelar';
   },
  },
 });
 assert.equal(selectCalled, false, '/doctor --fix no debe abrir selector');
 assert.ok(notices.some((n) => /Reinicia Pi/i.test(n.msg)), `post_action=restart_pi debe pedir reiniciar Pi: ${JSON.stringify(notices)}`);

 // 3. ACR C-003: timeout de /doctor --fix debe cubrir el peor caso del CLI Go (>= 240s) y reportar timeout explícito.
 const timeoutCalls = [];
 const timeoutNotices = [];
 const commandsT = new Map();
 registerStatus({
  on() {},
  registerCommand: (name, def) => commandsT.set(name, def.handler),
  exec: async (_cmd, args, opts) => {
   timeoutCalls.push({ args, timeout: opts?.timeout });
   return { code: 143, killed: true, stdout: '', stderr: '' };
  },
 });
 await commandsT.get('doctor')('--fix', {
  ui: { notify: (msg, level) => timeoutNotices.push({ msg, level }), select: async () => undefined },
 });
 assert.ok(timeoutCalls[0]?.timeout >= 240_000, `timeout de /doctor --fix debe ser >= 240000 ms, obtuve ${timeoutCalls[0]?.timeout}`);
 assert.ok(timeoutNotices.some((n) => /tiempo de espera|plazo/i.test(n.msg)), `debe informar timeout explícito: ${JSON.stringify(timeoutNotices)}`);

 // 4. P1/ACR-C-001: `/doctor --fix --only=` reenvía `--only=` vacío al CLI (no ejecuta sin filtro) y muestra el error.
 const emptyOnlyCalls = [];
 const emptyOnlyNotices = [];
 const commandsE = new Map();
 registerStatus({
  on() {},
  registerCommand: (name, def) => commandsE.set(name, def.handler),
  exec: async (_cmd, args) => {
   emptyOnlyCalls.push(args);
   return { code: 2, stdout: '', stderr: '--only requiere al menos una categoría válida\n' };
  },
 });
 await commandsE.get('doctor')('--fix --only=', {
  ui: { notify: (msg, level) => emptyOnlyNotices.push({ msg, level }), select: async () => undefined },
 });
 assert.equal(emptyOnlyCalls.length, 1);
 assert.ok(emptyOnlyCalls[0].includes('--only='), `debe reenviar --only= vacío al CLI: ${JSON.stringify(emptyOnlyCalls[0])}`);
 assert.ok(emptyOnlyNotices.some((n) => n.level === 'error' && /código 2/i.test(n.msg)), `debe notificar error exit 2: ${JSON.stringify(emptyOnlyNotices)}`);

 // Un instalador antiguo ignora --json y devuelve texto ANSI con código 0.
 for (const args of ['', '--fix']) {
  const notices = [];
  const legacy = new Map();
  registerStatus({
   on() {},
   registerCommand: (name, def) => legacy.set(name, def.handler),
   exec: async () => ({ code: 0, stdout: '\x1b[32mDiagnóstico\x1b[0m', stderr: '' }),
  });
  await legacy.get('doctor')(args, {
   ui: { notify: (msg, level) => notices.push({ msg, level }) },
  });
  assert.ok(notices.some(({ msg, level }) => level === 'error' && msg.includes('/update') && !msg.includes('\x1b')));
 }

 // 5. P3/C-002: sanea secuencias OSC/CSI en details de findings y actions antes de ctx.ui.select y ctx.ui.notify.
 const oscCsiNotices = [];
 const oscCsiMenus = [];
 const commandsS = new Map();
 registerStatus({
  on() {},
  registerCommand: (name, def) => commandsS.set(name, def.handler),
  exec: async (_cmd, args) => {
   if (args[0] === 'doctor' && args[1] === '--json') {
    return {
     code: 0,
     stdout: JSON.stringify({
      items: [
       {
        name: 'Memorias\x1b]0;pwn\x07',
        status: 'FAIL',
        details: '\x1b[31merror\x1b[0m \x1b]52;c;YWJj\x07 real',
        category: 'memories',
        fixable: true,
        fix_id: 'mem-doctor-fix',
       },
      ],
      summary: { ok: 0, warn: 0, fail: 1, info: 0, fixable: 1 },
     }),
     stderr: '',
    };
   }
   return {
    code: 0,
    stdout: JSON.stringify({
     before: { items: [], summary: { ok: 0, warn: 0, fail: 1, info: 0, fixable: 1 } },
     actions: [
      {
       id: 'mem-doctor-fix',
       category: 'memories',
       status: 'failed',
       detail: 'mem falló: \x1b[2J\x1b]0;titulo\x1b\\texto-limpio',
      },
     ],
     after: { items: [], summary: { ok: 0, warn: 0, fail: 1, info: 0, fixable: 1 } },
     post_action: 'none',
    }),
    stderr: '',
   };
  },
 });
 await commandsS.get('doctor')('', {
  ui: {
   notify: (msg, level) => oscCsiNotices.push({ msg, level }),
   select: async (_title, opts) => {
    oscCsiMenus.push(opts);
    return opts.find((o) => /Remediar todo lo seguro/i.test(o));
   },
  },
 });
 const allRendered = [...oscCsiMenus.flat(), ...oscCsiNotices.map((n) => n.msg)];
 assert.ok(allRendered.every((s) => !/[\x1b\x07]/.test(s)), `no deben llegar secuencias OSC/CSI a la TUI: ${JSON.stringify(allRendered)}`);
 assert.ok(oscCsiMenus[0].some((s) => s.includes('error') && s.includes('real')), `debe conservar el texto legible en select: ${JSON.stringify(oscCsiMenus[0])}`);
 assert.ok(oscCsiNotices.some((n) => n.msg.includes('texto-limpio')), `debe conservar el texto legible en notify: ${JSON.stringify(oscCsiNotices)}`);
});
