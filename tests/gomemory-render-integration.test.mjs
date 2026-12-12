import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, before, test } from 'node:test';
import installDiff, { getCachedDiff, installToolProgressPatch } from '../extensions/gomemory-diff.ts';

const hook = registerHooks({
 resolve(specifier, context, next) {
  if (specifier === '@earendil-works/pi-tui') {
   return { url: 'data:text/javascript,export const matchesKey = (data, key) => data === key; export const truncateToWidth = (s) => s; export const visibleWidth = (s) => s.length;', shortCircuit: true };
  }
  return next(specifier, context);
 },
});
let installContext, installSidebar;
try {
 ({ default: installContext } = await import('../extensions/gomemory-context-view.ts'));
 ({ default: installSidebar } = await import('../extensions/gomemory-sidebar.ts'));
} finally {
 hook.deregister();
}

const originalPath = process.env.PATH;
let dir;
before(() => {
 dir = mkdtempSync(join(tmpdir(), 'gomemory-render-'));
 const exe = process.platform === 'win32' ? 'pi-gomemory-setup.exe' : 'pi-gomemory-setup';
 execFileSync('go', ['build', '-o', join(dir, exe), '.'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
 process.env.PATH = [dir, originalPath].filter(Boolean).join(delimiter);
});
after(() => {
 if (originalPath === undefined) delete process.env.PATH;
 else process.env.PATH = originalPath;
 if (dir) rmSync(dir, { recursive: true, force: true });
});

// Igual que pi.exec en Pi 1.9.0: el tercer argumento no conecta stdin.
async function piExecWithoutStdin(command, args) {
 const { status, stdout, stderr } = spawnSync(command, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
 return { code: status, stdout, stderr };
}

function diffHandlers(t) {
 const handlers = new Map();
 installDiff({ on: (name, handler) => handlers.set(name, handler), exec: piExecWithoutStdin });
 t.after(() => handlers.get('session_shutdown')());
 return handlers;
}

const strip = (s) => s?.replace(/\x1b\[[0-9;]*m/g, '') ?? '';

test('HCD-100: /context abre y cierra un overlay con la salida del binario Go', async () => {
 const commands = new Map();
 installContext({ registerCommand: (name, def) => commands.set(name, def.handler), exec: piExecWithoutStdin });
 const notices = [];
 let overlay;
 let closed = false;
 await commands.get('context')('', {
  model: { id: 'modelo-prueba' },
  getContextUsage: () => ({ tokens: 8500, contextWindow: 10_000 }),
  ui: {
   notify: (text) => notices.push(text),
   custom: async (factory) => {
    const component = factory({}, {}, {}, () => { closed = true; });
    overlay = strip(component.render(76).join('\n'));
    component.handleInput('escape');
   },
  },
 });
 assert.deepEqual(notices, []);
 assert.match(overlay, /╭─ ◆ Contexto · modelo-prueba/);
 assert.match(overlay, /85% \(8.5k\/10.0k\)/);
 assert.equal(closed, true);
});

test('HCD-110: /context suspende el sidebar solo mientras está abierto', async () => {
 const commands = new Map();
 const pi = { registerCommand: (name, def) => commands.set(name, def.handler), on() {}, exec: piExecWithoutStdin };
 installContext(pi);
 installSidebar(pi);
 let sidebarOptions, closeSidebar;
 const tui = { requestRender() {} };
 const ctx = {
  hasUI: true,
  cwd: process.cwd(),
  getContextUsage: () => ({ tokens: 0, contextWindow: 10_000 }),
  ui: { custom: (factory, { overlayOptions }) => new Promise((resolve, reject) => {
   const component = factory(tui, {}, {}, resolve);
   if (overlayOptions.nonCapturing) {
    sidebarOptions = overlayOptions;
    closeSidebar = resolve;
   } else {
    try { assert.equal(sidebarOptions.visible(110), false); } catch (err) { reject(err); }
    component.handleInput('escape');
   }
  }) },
 };
 await commands.get('sidebar')('', ctx);
 try {
  assert.equal(sidebarOptions.visible(110), true);
  await commands.get('context')('', ctx);
  assert.equal(sidebarOptions.visible(110), true);
 } finally { closeSidebar?.(); }
});

test('HCD-100: /context notifica en texto cuando no encuentra el binario', async () => {
 const commands = new Map();
 installContext({ registerCommand: (name, def) => commands.set(name, def.handler), exec: piExecWithoutStdin });
 const notices = [];
 const path = process.env.PATH;
 process.env.PATH = join(dir, 'sin-binario');
 try {
  await commands.get('context')('', {
   getContextUsage: () => ({ tokens: 25_000, contextWindow: 100_000 }),
   ui: {
    notify: (text, level) => notices.push({ text, level }),
    custom: async () => assert.fail('no se debe abrir el overlay si falta el binario'),
   },
  });
 } finally {
  process.env.PATH = path;
 }
 assert.equal(notices.length, 1);
 assert.equal(notices[0].level, 'info');
 assert.match(notices[0].text, /25%/);
});

test('HCD-100: write guarda el diff renderizado por el binario Go y lo reutiliza', async (t) => {
 const handlers = diffHandlers(t);
 await handlers.get('tool_result')({
  toolName: 'write', toolCallId: 'write-1', input: { path: 'demo.txt', content: 'línea nueva\n' }, isError: false,
 }, {});
 const cached = getCachedDiff('write-1');
 assert.match(strip(cached), /◆ demo\.txt \+1 −0[\s\S]*\+ línea nueva/);
 await handlers.get('tool_result')({
  toolName: 'write', toolCallId: 'write-1', input: { path: 'otro.txt', content: 'otro texto' }, isError: false,
 }, {});
 assert.equal(getCachedDiff('write-1'), cached);
 await handlers.get('session_shutdown')();
 assert.equal(getCachedDiff('write-1'), undefined);
});

test('HCD-100: edit conserva los dos bloques y sus posiciones reales', async (t) => {
 const handlers = diffHandlers(t);
 await handlers.get('tool_result')({
  toolName: 'edit', toolCallId: 'edit-1', isError: false,
  input: { path: 'demo.txt', edits: [{ oldText: 'uno', newText: 'primero' }, { oldText: 'dos', newText: 'segundo' }] },
  details: { diff: '-  4 uno\n+  4 primero\n    ...\n- 99 dos\n+ 99 segundo' },
 }, {});
 const text = strip(getCachedDiff('edit-1'));
 assert.match(text, /\+2 −2/);
 assert.match(text, /\+\s+4 primero[\s\S]*\+\s+99 segundo/);
});

test('HCD-100: el resultado de imagen se delega al componente original', () => {
 class NativeTool {
  toolName = 'read';
  isPartial = false;
  result = { content: [{ type: 'text', text: 'vista' }, { type: 'image', data: 'AA==', mimeType: 'image/png' }] };
  render(width) { return [`imagen nativa ${width}`]; }
 }
 const restore = installToolProgressPatch(NativeTool);
 try {
  assert.deepEqual(new NativeTool().render(80), ['imagen nativa 80']);
 } finally {
  restore();
 }
});
