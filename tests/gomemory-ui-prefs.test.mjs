import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { writeHeaderStyle } from '../extensions/gomemory-banner.ts';
import { saveToolView } from '../extensions/gomemory-diff.ts';

function sandbox(t) {
  const home = fs.mkdtempSync(path.join(os.tmpdir(), 'pi-ui-prefs-'));
  t.after(() => fs.rmSync(home, { recursive: true, force: true }));
  return { home, prefs: path.join(home, '.pi-gomemory', 'ui.json') };
}

for (const [key, value, write] of [
  ['header_style', 'minimal', (home) => writeHeaderStyle('minimal', home)],
  ['tool_view', 'native', (home) => saveToolView('native', home)],
]) {
  test(`${key}: crea preferencias privadas`, (t) => {
    const { home, prefs } = sandbox(t);
    write(home);
    assert.equal(fs.statSync(prefs).mode & 0o777, 0o600);
    assert.deepEqual(JSON.parse(fs.readFileSync(prefs, 'utf8')), { [key]: value });
  });

  test(`${key}: actualiza el destino del enlace sin perder permisos ni otras claves`, (t) => {
    const { home, prefs } = sandbox(t);
    fs.mkdirSync(path.dirname(prefs));
    const backing = path.join(home, 'backing.json');
    fs.writeFileSync(backing, '{"theme":"nord","extension":{"enabled":true}}', { mode: 0o640 });
    fs.chmodSync(backing, 0o640);
    fs.symlinkSync('../backing.json', prefs);
    write(home);
    assert.equal(fs.readlinkSync(prefs), '../backing.json');
    assert.equal(fs.statSync(backing).mode & 0o777, 0o640);
    assert.deepEqual(JSON.parse(fs.readFileSync(backing, 'utf8')), {
      theme: 'nord', extension: { enabled: true }, [key]: value,
    });
    assert.deepEqual(fs.readdirSync(home).sort(), ['.pi-gomemory', 'backing.json']);
  });

  test(`${key}: conserva el archivo si no contiene un objeto JSON válido`, (t) => {
    const { home, prefs } = sandbox(t);
    fs.mkdirSync(path.dirname(prefs));
    for (const contents of ['{"theme":', '', '[]', 'null']) {
      fs.writeFileSync(prefs, contents);
      assert.throws(() => write(home));
      assert.equal(fs.readFileSync(prefs, 'utf8'), contents);
    }
  });

  test(`${key}: no reemplaza un enlace roto ni crea su destino`, (t) => {
    const { home, prefs } = sandbox(t);
    fs.mkdirSync(path.dirname(prefs));
    fs.symlinkSync('missing.json', prefs);
    assert.throws(() => write(home), { code: 'ENOENT' });
    assert.equal(fs.readlinkSync(prefs), 'missing.json');
    assert.equal(fs.existsSync(path.join(path.dirname(prefs), 'missing.json')), false);
  });
}
