import assert from 'node:assert/strict';
import test from 'node:test';

let mod;
try {
 mod = await import('../extensions/gomemory-mermaid.ts');
} catch {
 mod = null;
}

test('HCD-098 mermaid: normaliza dialectos sueltos a ```mermaid y respeta bloques ajenos o sin cerrar', () => {
 assert.ok(mod, 'debe existir extensions/gomemory-mermaid.ts');
 assert.equal(typeof mod.normalizeMermaidFences, 'function');
 assert.equal(typeof mod.default, 'function');

 const md = [
  'Texto antes.',
  '```sequenceDiagram',
  '  Pi->>Go: render',
  '```',
  '',
  '```stateDiagram-v2',
  '  [*] --> Ready',
  '```',
  '',
  '```go',
  'sequenceDiagram := "no tocar"',
  '```',
  '',
  '```erDiagram',
  '  A ||--o{ B : sin_cerrar',
 ].join('\n');

 const out = mod.normalizeMermaidFences(md);
 assert.match(out, /```mermaid\nsequenceDiagram\n  Pi->>Go: render\n```/);
 assert.match(out, /```mermaid\nstateDiagram-v2\n  \[\*\] --> Ready\n```/);
 assert.match(out, /```go\nsequenceDiagram := "no tocar"\n```/);
 // Bloque sin cerrar queda intacto
 assert.match(out, /```erDiagram\n  A \|\|--o\{ B : sin_cerrar$/);

 // Registro en pi.registerMarkdownTransformer cuando existe
 let registered = null;
 mod.default({
  registerMarkdownTransformer: (fn, opts) => { registered = { fn, opts }; },
 });
 assert.ok(registered);
 assert.equal(typeof registered.fn, 'function');
 assert.match(registered.fn('```classDiagram\nA --> B\n```', { messageType: 'assistant', isStreaming: false, availableWidth: 80 }), /```mermaid\nclassDiagram/);
});
