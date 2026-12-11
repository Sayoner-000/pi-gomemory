// Pi's native selector previews themes in memory and saves only confirmed choices.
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

export function createThemeSync(settings: string, activeTheme: () => string | undefined, sync: (theme: string) => Promise<void>) {
	let observed = readTheme(settings);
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
				if (palettes.has(name) && name === activeTheme()) await sync(name);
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
		if (!ctx.hasUI || process.env.GOMEMORY_CLIENT !== 'pi' || process.env.HERDR_ENV !== '1') return;
		const { getAgentDir } = await import('@earendil-works/pi-coding-agent');
		const current = createThemeSync(join(getAgentDir(), 'settings.json'), () => ctx.ui.theme.name,
			(name) => new Promise<void>((resolve) => {
				execFile('pi-gomemory-setup', ['theme-sync-herdr', name], { timeout: 5000 }, (error) => {
					resolve();
					if (error && watcher === current) ctx.ui.notify('No se pudo sincronizar el tema con Herdr.', 'warning');
				});
			}));
		watcher = current;
	});
	pi.on('session_shutdown', () => {
		watcher?.stop();
		watcher = undefined;
	});
}
