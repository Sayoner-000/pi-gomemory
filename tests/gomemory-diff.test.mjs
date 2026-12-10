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
 assert.match(doneBash, /╰ l1/); // HCD-101: conector ╰ con cobertura en las 4 fuentes
 assert.match(doneBash, /\+2 líneas más/);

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
