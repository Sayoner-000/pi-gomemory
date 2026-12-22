import assert from 'node:assert/strict';
import test from 'node:test';
import { registerHooks } from 'node:module';

// HCD-150: /update debe sincronizar las skills de Pi (syncSkills, HCD-080) cuando
// `sync` actualiza o instala `mem`; si `mem` no cambia, no toca las skills.

const TUI_MOCK = `
export const visibleWidth = (s) => Array.from(String(s)).length;
export const truncateToWidth = (s) => s;
`;
const loader = registerHooks({
 resolve(specifier, context, next) {
  if (specifier === '@earendil-works/pi-tui') return { url: `data:text/javascript,${encodeURIComponent(TUI_MOCK)}`, shortCircuit: true };
  return next(specifier, context);
 },
});
const { default: registerStatus } = await import('../extensions/gomemory-status.ts');
loader.deregister();

const components = [
 { name: 'pi', kind: 'tool', required: true, installed: true, current: '1.0.0', latest: '1.0.0', outdated: false, error: '' },
 { name: 'mem', kind: 'tool', required: true, installed: true, current: 'v2.76.2', latest: 'v2.77.0', outdated: true, error: '' },
];

async function runUpdate(syncRows) {
 const commands = new Map(), execs = [], notes = [];
 const pi = {
  on() {},
  registerCommand: (name, def) => commands.set(name, def.handler),
  registerShortcut() {},
  exec: async (cmd, args) => {
   const line = `${cmd} ${args.join(' ')}`;
   execs.push(line);
   if (args[0] === 'components') return { code: 0, stdout: JSON.stringify(components), stderr: '' };
   if (args[0] === 'sync') return { code: 0, killed: false, stdout: JSON.stringify(syncRows), stderr: '' };
   if (line === 'pi-gomemory-setup skills-sync --check') {
    return { code: 10, stdout: '', stderr: 'skills de gomemory desfasadas en ~/.pi-gomemory/skills: hcd-fusion, hcd-verify. Ejecuta pi-gomemory-setup skills-sync\n' };
   }
   return { code: 0, stdout: '', stderr: '' };
  },
 };
 const ctx = {
  hasUI: true,
  ui: {
   select: async (_title, opts) => opts.find((o) => o.includes('Aplicar')),
   notify: (msg, level) => notes.push([level, msg]),
   setStatus() {}, setFooter() {},
  },
 };
 registerStatus(pi);
 await commands.get('update')('', ctx);
 return { skillExecs: execs.filter((e) => e.includes('skills-sync')), notes };
}

const SYNCED = ['pi-gomemory-setup skills-sync --check', 'pi-gomemory-setup skills-sync'];

for (const action of ['updated', 'installed']) {
 test(`HCD-150: /update con mem ${action} sincroniza las skills de Pi y avisa de /reload`, async () => {
  const { skillExecs, notes } = await runUpdate([
   { name: 'pi', action: 'current', from: '1.0.0', to: '1.0.0' },
   { name: 'mem', action, from: 'v2.76.2', to: 'v2.77.0' },
  ]);
  assert.deepEqual(skillExecs, SYNCED);
  assert.ok(notes.some(([, m]) => m.includes('hcd-fusion') && m.includes('/reload')), JSON.stringify(notes));
 });
}

test('HCD-150: /update sin cambios en mem no toca las skills', async () => {
 const { skillExecs } = await runUpdate([
  { name: 'pi', action: 'updated', from: '1.0.0', to: '1.1.0' },
  { name: 'mem', action: 'current', from: 'v2.77.0', to: 'v2.77.0' },
 ]);
 assert.deepEqual(skillExecs, []);
});

test('HCD-150: /update que solo reconcilia pi no toca las skills', async () => {
 const { skillExecs } = await runUpdate([{ name: 'pi', action: 'updated', from: '1.0.0', to: '1.1.0' }]);
 assert.deepEqual(skillExecs, []);
});
