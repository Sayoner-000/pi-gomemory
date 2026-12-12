import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

const loader = registerHooks({
 resolve(specifier, context, next) {
  if (specifier === '@earendil-works/pi-tui') {
   return { url: 'data:text/javascript,export const matchesKey = (data, key) => data === key;', shortCircuit: true };
  }
  return next(specifier, context);
 },
});

let buildContextPayload;
try {
 ({ buildContextPayload } = await import('../extensions/gomemory-context-view.ts'));
} finally {
 loader.deregister();
}

test('HCD-098 /context: estima categorías y separa la caché acumulada', () => {
 const payload = buildContextPayload({
  model: { id: 'claude-opus-5-5', contextWindow: 200_000 },
  getContextUsage: () => ({ tokens: 100_000, contextWindow: 200_000, percent: 50 }),
  sessionManager: {
   getBranch: () => [
    { type: 'message', message: { role: 'user', content: 'hola mundo '.repeat(200) } },
    { type: 'message', message: { role: 'assistant', content: 'respuesta', usage: { input: 60_000, output: 10_000, cacheRead: 30_000 } } },
    { type: 'message', message: { role: 'toolResult', content: 'salida tool '.repeat(100) } },
   ],
  },
 });
 assert.equal(payload.window, 200_000);
 assert.equal(payload.used, 100_000);
 assert.deepEqual(payload.categories, [
  { name: 'Sistema y prompts', tokens: 99_147 },
  { name: 'Mensajes', tokens: 553 },
  { name: 'Resultados de tools', tokens: 300 },
  { name: 'Caché leída (acum.)', tokens: 30_000 },
 ]);
});
