// settings.json manda: cualquier cambio de `theme` (selector de Pi, edición a
// mano u otro proceso) se aplica a Herdr con `pi-gomemory-setup theme-sync-herdr`.
// La vista previa del selector no escribe settings.json, así que no se sincroniza.
import { execFile } from 'node:child_process';
import { readFileSync, watchFile, unwatchFile } from 'node:fs';
import { join } from 'node:path';
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';

const palettes = new Set(['gomemory', 'claude', 'tokyo', 'catppuccin', 'rosepine', 'nord', 'dracula', 'obsidian', 'emerald']);

function readTheme(settings: string): string | undefined {
	try {
		const theme = JSON.parse(readFileSync(settings, 'utf8'))?.theme;
		return typeof theme === 'string' ? theme : '';
	} catch {
		return undefined;
	}
}

export function createThemeSync(settings: string, sync: (theme: string) => Promise<void>) {
	// null: la primera comprobación sincroniza el tema guardado al arrancar.
	let observed: string | undefined | null = null;
	let stopped = false;
	let busy = false;
	async function check() {
		if (stopped || busy) return;
		busy = true;
		try {
			while (!stopped) {
				const name = readTheme(settings);
				if (name === undefined || name === observed) break;
				observed = name;
				if (palettes.has(name)) await sync(name);
			}
		} finally {
			busy = false;
		}
	}
	const changed = () => { void check().catch(() => {}); };
	watchFile(settings, { interval: 300, persistent: false }, changed);
	return { check, stop() { stopped = true; unwatchFile(settings, changed); } };
}

export default function (pi: ExtensionAPI) {
	let watcher: ReturnType<typeof createThemeSync> | undefined;
	pi.on('session_start', async (_event, ctx) => {
		watcher?.stop();
		// Solo HERDR_ENV: GOMEMORY_CLIENT lo exporta el lanzador pi-gomemory y no
		// existe si Pi se abre con `pi`; la extensión ya la instala pi-gomemory.
		if (!ctx.hasUI || process.env.HERDR_ENV !== '1') return;
		const { getAgentDir } = await import('@earendil-works/pi-coding-agent');
		const current = createThemeSync(join(getAgentDir(), 'settings.json'),
			(name) => new Promise<void>((resolve) => {
				execFile('pi-gomemory-setup', ['theme-sync-herdr', name], { timeout: 5000 }, (error) => {
					resolve();
					if (error && watcher === current) ctx.ui.notify('No se pudo sincronizar el tema con Herdr.', 'warning');
				});
			}));
		watcher = current;
		void current.check().catch(() => {});
	});
	pi.on('session_shutdown', () => {
		watcher?.stop();
		watcher = undefined;
	});
}
