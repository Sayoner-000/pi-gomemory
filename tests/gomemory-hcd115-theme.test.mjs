import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createThemeSync } from '../extensions/gomemory-herdr-theme.ts';

test('sincroniza Herdr con cada cambio de theme en settings.json', async (t) => {
	const dir = mkdtempSync(join(tmpdir(), 'hcd115-theme-'));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const settings = join(dir, 'settings.json');
	const save = (theme) => writeFileSync(settings, JSON.stringify({ theme }));
	const applied = [];
	save('gomemory');
	const sync = createThemeSync(settings, async (name) => { applied.push(name); });
	t.after(() => sync.stop());
	await sync.check(); // Al arrancar se aplica el tema guardado.
	await sync.check(); // Sin cambios no se repite.
	assert.deepEqual(applied, ['gomemory']);
	save('dracula');
	await sync.check();
	assert.deepEqual(applied, ['gomemory', 'dracula']);
	for (const name of ['light/dracula', 'system', 'third-party']) {
		save(name);
		await sync.check();
	}
	save('rosepine'); // Edición a mano u otro proceso: también se aplica.
	await sync.check();
	assert.deepEqual(applied, ['gomemory', 'dracula', 'rosepine']);
	sync.stop();
	save('tokyo');
	await sync.check();
	assert.deepEqual(applied, ['gomemory', 'dracula', 'rosepine']);
});
