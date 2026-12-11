import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createThemeSync } from '../extensions/gomemory-herdr-theme.ts';

test('sincroniza solo elecciones guardadas que esta sesión aplicó', async (t) => {
	const dir = mkdtempSync(join(tmpdir(), 'hcd115-theme-'));
	t.after(() => rmSync(dir, { recursive: true, force: true }));
	const settings = join(dir, 'settings.json');
	const save = (theme) => writeFileSync(settings, JSON.stringify({ theme }));
	let active = 'gomemory';
	const applied = [];
	save(active);
	const sync = createThemeSync(settings, () => active, async (name) => { applied.push(name); });
	t.after(() => sync.stop());
	await sync.check();
	active = 'dracula'; // Vista previa: Pi todavía no guardó la elección.
	await sync.check();
	assert.deepEqual(applied, []);
	save('dracula');
	await sync.check();
	await sync.check();
	assert.deepEqual(applied, ['dracula']);
	for (const name of ['light/dracula', 'system', 'third-party']) {
		active = name;
		save(name);
		await sync.check();
	}
	save('nord'); // La elección de otro proceso no se aplicó en este Pi.
	await sync.check();
	active = 'claude';
	save(active);
	await sync.check();
	assert.deepEqual(applied, ['dracula', 'claude']);
	sync.stop();
	active = 'tokyo';
	save(active);
	await sync.check();
	assert.deepEqual(applied, ['dracula', 'claude']);
});
