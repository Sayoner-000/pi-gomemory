import assert from 'node:assert/strict';
import test from 'node:test';

let mod;
try {
 mod = await import('../extensions/gomemory-diff.ts');
} catch {
 mod = null;
}

test('HCD-098 diff: extrae payload de edit/write y descarta entradas no válidas', async () => {
 assert.ok(mod, 'debe existir extensions/gomemory-diff.ts');
 assert.equal(typeof mod.extractDiffPayload, 'function');
 assert.equal(typeof mod.default, 'function');

 const editPayload = mod.extractDiffPayload('edit', { path: 'a.go', oldText: 'old\n', newText: 'new\n' });
 assert.deepEqual(editPayload, { path: 'a.go', before: 'old\n', after: 'new\n' });

 const writePayload = mod.extractDiffPayload('write', { path: 'b.go', content: 'hello\nworld\n' });
 assert.deepEqual(writePayload, { path: 'b.go', before: '', after: 'hello\nworld\n' });

 assert.equal(mod.extractDiffPayload('bash', { command: 'ls' }), null);
 assert.equal(mod.extractDiffPayload('write', { path: 'img.bin', content: 'abc\u0000def' }), null);

});

test('HCD-099 tool progress: formatea avances compactos estilo Claude Code y parchea/restaura ToolExecutionComponent', () => {
 assert.equal(typeof mod.formatToolProgressLines, 'function');
 assert.equal(typeof mod.installToolProgressPatch, 'function');

 const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');

 // En curso
 const running = mod.formatToolProgressLines({
  toolName: 'bash',
  toolCallId: 'c-run',
  args: { command: 'go test ./pkg/tui' },
  isPartial: true,
  expanded: false,
  width: 100,
  now: 0,
 }).map(strip).join('\n');
 assert.match(running, /⠋ Bash go test \.\/pkg\/tui/);

 // Completada con salida compacta y duración
 const doneBash = mod.formatToolProgressLines({
  toolName: 'bash',
  toolCallId: 'c-done',
  args: { command: 'go test ./pkg/tui' },
  isPartial: false,
  expanded: false,
  result: { content: [{ type: 'text', text: 'l1\nl2\nl3\nl4\nl5' }], isError: false, durationMs: 250 },
  width: 100,
 }).map(strip).join('\n');
 assert.match(doneBash, /● Bash go test \.\/pkg\/tui · 250ms/);
 assert.match(doneBash, / │ l1/); // HCD-104: guía │ en líneas intermedias y ╰ en cierre (col 1)
 assert.match(doneBash, / ╰ … \+2 líneas más/);

 // Error
 const failed = mod.formatToolProgressLines({
  toolName: 'bash',
  toolCallId: 'c-err',
  args: { command: 'false' },
  isPartial: false,
  expanded: false,
  result: { content: [{ type: 'text', text: 'boom' }], isError: true },
  width: 100,
 }).map(strip).join('\n');
 assert.match(failed, /× Bash false/);
 assert.match(failed, /╰ boom/);

 // Parche reversible sobre prototipo sintético
 class FakeToolComp {
  constructor() {
   this.toolName = 'read';
   this.toolCallId = 'c-read';
   this.args = { path: 'main.go' };
   this.isPartial = false;
   this.expanded = false;
   this.result = { content: [{ type: 'text', text: 'a\nb\nc\nd' }], isError: false };
  }
  render() { return ['ORIGINAL BLOCK']; }
 }
 const restore = mod.installToolProgressPatch(FakeToolComp);
 const inst = new FakeToolComp();
 const patched = inst.render(100).map(strip).join('\n');
 assert.match(patched, /● Read main\.go/);
 assert.match(patched, /╰ 4 líneas/);
 restore();
 assert.deepEqual(inst.render(100), ['ORIGINAL BLOCK']);
});

test('HCD-104 tool live progress: rejilla col 1 (│ / ╰), duración viva, preview parcial isPartial y limpieza de timers', async () => {
 assert.equal(typeof mod.resolveToolPreviewLines, 'function', 'resolveToolPreviewLines debe exportarse');
 assert.equal(mod.resolveToolPreviewLines({}), 3);
 assert.equal(mod.resolveToolPreviewLines({ PI_GOMEMORY_TOOL_PREVIEW_LINES: '5' }), 5);
 assert.equal(mod.resolveToolPreviewLines({ PI_GOMEMORY_TOOL_PREVIEW_LINES: '99' }), 20);
 assert.equal(mod.resolveToolPreviewLines({ PI_GOMEMORY_TOOL_PREVIEW_LINES: '0' }), 0);

 const strip = (s) => String(s).replace(/\x1b\[[0-9;]*m/g, '');

 // 1. Herramienta en ejecución (isPartial=true) con duración viva y preview parcial de las últimas 3 líneas en col 1
 const liveLines = mod.formatToolProgressLines({
  toolName: 'bash',
  toolCallId: 'c-live',
  args: { command: 'npm test' },
  isPartial: true,
  expanded: false,
  elapsedMs: 1250,
  result: { content: [{ type: 'text', text: 'l1\nl2\nl3\nl4\nl5' }] },
  width: 80,
  now: 0,
 }).map(strip);
 assert.equal(liveLines.length, 4, 'cabecera + 3 líneas recientes en vivo');
 assert.match(liveLines[0], /^ ⠋ Bash npm test · 1\.3s$/);
 assert.equal(liveLines[1], ' │ l3');
 assert.equal(liveLines[2], ' │ l4');
 assert.equal(liveLines[3], ' ╰ l5');

 // 2. Herramienta finalizada multilínea usa │ en intermedias y ╰ en la última (col 1)
 const doneLines = mod.formatToolProgressLines({
  toolName: 'bash',
  toolCallId: 'c-done-2',
  args: { command: 'echo hi' },
  isPartial: false,
  expanded: false,
  result: { content: [{ type: 'text', text: 'a\nb' }], isError: false, durationMs: 42 },
  width: 80,
 }).map(strip);
 assert.equal(doneLines[1], ' │ a');
 assert.equal(doneLines[2], ' ╰ b');

 // 3. Parche en ToolExecutionComponent: registra startTime en isPartial, dispara this.ui.requestRender() y cancela timer al finalizar
 let renders = 0;
 class FakeLiveTool {
  constructor() {
   this.toolName = 'bash';
   this.toolCallId = 'c-tick';
   this.args = { command: 'sleep 1' };
   this.isPartial = true;
   this.expanded = false;
   this.result = { content: [{ type: 'text', text: 'running...' }] };
   this.ui = { requestRender: () => { renders++; } };
  }
  render() { return ['ORIGINAL']; }
 }
 const restore = mod.installToolProgressPatch(FakeLiveTool, { tickIntervalMs: 20 });
 const inst = new FakeLiveTool();
 const frame1 = inst.render(80).map(strip);
 assert.match(frame1[0], /^ [⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏] Bash sleep 1/);
 assert.equal(frame1[1], ' ╰ running...');

 await new Promise((r) => setTimeout(r, 55));
 assert.ok(renders > 0, `esperaba ticks de this.ui.requestRender(), obtuvo ${renders}`);

 // Al terminar (isPartial = false), detiene el timer
 inst.isPartial = false;
 inst.result = { content: [{ type: 'text', text: 'done' }], isError: false, durationMs: 120 };
 inst.render(80);
 const rendersAfterFinish = renders;
 await new Promise((r) => setTimeout(r, 55));
 assert.equal(renders, rendersAfterFinish, 'el timer debe cancelarse cuando isPartial pasa a false');

 restore();
 assert.deepEqual(inst.render(80), ['ORIGINAL']);
});
