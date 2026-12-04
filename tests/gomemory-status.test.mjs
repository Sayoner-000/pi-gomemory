import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';
const loader = registerHooks({
 resolve(specifier, context, next) {
  if (specifier === '@earendil-works/pi-tui') return { url: 'data:text/javascript,export const truncateToWidth=(s)=>s;export const visibleWidth=(s)=>s.length;', shortCircuit: true };
  return next(specifier, context);
 }
});
const { default: registerStatus } = await import('../extensions/gomemory-status.ts');
loader.deregister();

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
