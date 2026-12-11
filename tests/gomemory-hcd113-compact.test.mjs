import assert from 'node:assert/strict';
import test from 'node:test';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

// HCD-113: autocompactación a 200k tokens por extensión (ctx.compact en agent_settled).

const mod = await import('../extensions/gomemory-compact.ts');

function tmpDir() {
	return fs.mkdtempSync(path.join(os.tmpdir(), 'hcd113-'));
}

function writeSettings(dir, obj) {
	fs.mkdirSync(dir, { recursive: true });
	fs.writeFileSync(path.join(dir, 'settings.json'), JSON.stringify(obj));
}

test('HCD-113 umbral: 200k, ventana mayor que el umbral y tokens nulos ignorados', () => {
	assert.equal(mod.AUTO_COMPACT_THRESHOLD, 200_000);
	const over = { tokens: 200_001, contextWindow: 1_000_000 };
	assert.equal(mod.exceedsThreshold(over), true);
	assert.equal(mod.exceedsThreshold({ tokens: 200_000, contextWindow: 1_000_000 }), false);
	assert.equal(mod.exceedsThreshold({ tokens: 150_000, contextWindow: 1_048_576 }), false);
	// Ventanas de 200k o menos: Pi ya compacta cerca del límite.
	assert.equal(mod.exceedsThreshold({ tokens: 199_000, contextWindow: 200_000 }), false);
	assert.equal(mod.exceedsThreshold({ tokens: 250_000, contextWindow: 200_000 }), false);
	// Justo después de compactar Pi no conoce los tokens.
	assert.equal(mod.exceedsThreshold({ tokens: null, contextWindow: 1_000_000 }), false);
	assert.equal(mod.exceedsThreshold(undefined), false);
});

test('HCD-113 desactivar: PI_GOMEMORY_COMPACT_DEFAULT (HCD-037) y compaction.enabled=false', () => {
	for (const v of [undefined, '', '0', 'false', ' FALSE ']) {
		assert.equal(mod.compactDefaultDisabled({ PI_GOMEMORY_COMPACT_DEFAULT: v }), false, `valor ${JSON.stringify(v)}`);
	}
	for (const v of ['1', 'off', 'true', 'no']) {
		assert.equal(mod.compactDefaultDisabled({ PI_GOMEMORY_COMPACT_DEFAULT: v }), true, `valor ${v}`);
	}

	const home = tmpDir();
	const cwd = tmpDir();
	const agentDir = path.join(home, '.pi', 'agent');
	// Sin settings: activa.
	assert.equal(mod.piCompactionEnabled({ home, cwd }), true);
	writeSettings(agentDir, { compaction: { enabled: false }, theme: 'x' });
	assert.equal(mod.piCompactionEnabled({ home, cwd }), false);
	// El proyecto prevalece sobre el global, como en Pi.
	writeSettings(path.join(cwd, '.pi'), { compaction: { enabled: true } });
	assert.equal(mod.piCompactionEnabled({ home, cwd }), true);
	writeSettings(agentDir, { compaction: { reserveTokens: 1 } });
	writeSettings(path.join(cwd, '.pi'), { compaction: { enabled: false } });
	assert.equal(mod.piCompactionEnabled({ home, cwd }), false);
	// JSON roto no rompe la sesión: se considera activa.
	fs.writeFileSync(path.join(cwd, '.pi', 'settings.json'), '{roto');
	assert.equal(mod.piCompactionEnabled({ home, cwd }), true);
});

function fakeCtx(usageRef) {
	const calls = [];
	const notes = [];
	return {
		calls,
		notes,
		hasUI: true,
		isIdle: () => true,
		getContextUsage: () => usageRef.value,
		compact: (opts) => calls.push(opts),
		ui: { notify: (msg, level) => notes.push([msg, level]) },
	};
}

test('HCD-113 disparo: en agent_settled con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo', () => {
	const home = tmpDir();
	const cwd = tmpDir();
	const env = {};
	const usage = { value: { tokens: 120_000, contextWindow: 1_000_000 } };
	const ctx = fakeCtx(usage);
	const ctl = mod.createAutoCompactor({ env, home, cwd });

	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 0, 'por debajo del umbral no compacta');

	// ctx.compact() aborta la ejecución en curso (Pi 1.9.1): con el agente ocupado no compacta.
	usage.value = { tokens: 230_000, contextWindow: 1_000_000 };
	ctl.onSettled({ ...ctx, isIdle: () => false });
	assert.equal(ctx.calls.length, 0, 'agente ocupado: no compacta');

	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 1, 'supera el umbral: compacta');
	assert.match(ctx.notes.at(-1)[0], /Compactando el contexto: 230k tokens superan 200k/);

	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 1, 'en curso: no repite');

	ctx.calls[0].onComplete?.({});
	usage.value = { tokens: null, contextWindow: 1_000_000 };
	ctl.onSettled(ctx);
	usage.value = { tokens: 260_000, contextWindow: 1_000_000 };
	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 2, 'tras completar puede volver a compactar');

	ctx.calls[1].onError?.(new Error('sin red'));
	assert.match(ctx.notes.at(-1)[0], /sin red/);
	assert.equal(ctx.notes.at(-1)[1], 'error');
	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 2, 'tras un fallo no reintenta por encima del umbral');
	usage.value = { tokens: 100_000, contextWindow: 1_000_000 };
	ctl.onSettled(ctx);
	usage.value = { tokens: 210_000, contextWindow: 1_000_000 };
	ctl.onSettled(ctx);
	assert.equal(ctx.calls.length, 3, 'al volver a cruzar el umbral reintenta');

	// Desactivada por variable: nunca compacta.
	const off = fakeCtx({ value: { tokens: 900_000, contextWindow: 1_000_000 } });
	mod.createAutoCompactor({ env: { PI_GOMEMORY_COMPACT_DEFAULT: '1' }, home, cwd }).onSettled(off);
	assert.equal(off.calls.length, 0);
	// Desactivada en Pi: nunca compacta.
	writeSettings(path.join(home, '.pi', 'agent'), { compaction: { enabled: false } });
	const off2 = fakeCtx({ value: { tokens: 900_000, contextWindow: 1_000_000 } });
	mod.createAutoCompactor({ env: {}, home, cwd }).onSettled(off2);
	assert.equal(off2.calls.length, 0);

	// Compacta en agent_settled (isIdle es true); nunca en turn_end ni agent_end,
	// donde Pi sigue ocupado y compact() abortaría la tarea en curso.
	const handlers = {};
	mod.default({ on: (ev, fn) => { handlers[ev] = fn; } });
	assert.equal(typeof handlers.agent_settled, 'function');
	assert.equal(handlers.turn_end, undefined);
	assert.equal(handlers.agent_end, undefined);
});
