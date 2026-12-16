import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire, registerHooks } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import test from 'node:test';

// HCD-135: los glifos del pie se resuelven al cargar gomemory-status.ts, sin
// import() dinámico. En Pi, status y banner pedían gomemory-glyphs.ts a la vez
// y status recibía el módulo a medio inicializar: el pie perdía los remates Nerd.
process.env.PI_GOMEMORY_GLYPHS = 'nerd';
delete process.env.NO_COLOR;

const install = join(homedir(), '.pi', 'agent', 'install');
const modules = process.env.PI_TEST_NODE_MODULES || join(install, 'releases', readFileSync(join(install, 'current-version'), 'utf8').trim(), 'node_modules');
const piTuiUrl = pathToFileURL(createRequire(join(modules, '..', 'package.json')).resolve('@earendil-works/pi-tui')).href;
const hooks = registerHooks({ resolve(specifier, context, next) {
	if (specifier === '@earendil-works/pi-tui') return next(piTuiUrl, context);
	return next(specifier, context);
}});
const status = await import('../extensions/gomemory-status.ts');
// El primer render ocurre en cuanto Pi carga la extensión: se mide en ese instante,
// antes de ceder el control a cualquier import() pendiente.
const sgr = (channel, [r, g, b]) => `\x1b[${channel};2;${r};${g};${b}m`;
const theme = {
	fg: (_role, text) => text,
	getFgAnsi: () => sgr(38, [34, 227, 247]),
	getBgAnsi: () => sgr(48, [19, 46, 76]),
};
const data = { input: 0, output: 0, cacheRead: 0, cost: 0, contextLimit: 64_000, currentContextTokens: 0, modelLabel: 'fixture' };
const lineAtLoad = status.renderFooterLine1(data, 120, theme);
hooks.deregister();

test('glifos: el pie tiene remates Nerd en cuanto se carga el módulo', () => {
	const line = lineAtLoad;
	assert.ok(line.includes('\uE0B6') && line.includes('\uE0B4'), `sin remates Nerd en: ${JSON.stringify(line)}`);
});
