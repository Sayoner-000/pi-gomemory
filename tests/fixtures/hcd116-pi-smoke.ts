// No network: reuse the local deterministic streaming provider from HCD-111.
import type { ExtensionAPI } from '@earendil-works/pi-coding-agent';
import { hcdState } from '../../extensions/gomemory-status.ts';
import localProvider from './hcd111-pi-smoke.ts';

export default function smoke(pi: ExtensionAPI) {
	localProvider(pi);
	const set = (stage: string) => hcdState().set({ unitId: 'HCD-116', lane: 'full', stage });
	pi.on('session_start', () => set('implement'));
	pi.registerCommand('smokestage', {
		description: 'Advance or rewind the isolated HCD fixture',
		handler: async (args) => {
			const stage = args.trim();
			if (stage === 'closed') hcdState().set(null);
			else if (stage === 'implement' || stage === 'verify') set(stage);
		},
	});
}
