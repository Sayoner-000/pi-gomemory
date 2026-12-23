/**
 * Paso de fusión de HCD en Pi (HCD-151).
 *
 * El motor no tiene una etapa «fusion»: con todas las tareas en verde y sin
 * `## Fusión` vigente dirige `next_action` a `hcd-fusion` y sigue informando
 * `verify` o `close` (mem 2.77 informa `close`). Por eso la fusión se detecta
 * solo por `next_action`. Aquí viven la detección, la regla ACR/ADM que se
 * entrega mientras dura y la animación de su subetapa en el pie.
 */

export const FUSION_SKILL = "hcd-fusion";
/** Cadencia del brillo de la subetapa; el temporizador solo corre durante la fusión. */
export const FUSION_FRAME_MS = 120;

/** Unidad HCD tal como la comparte el panel de tareas con el pie y el contexto. */
export interface HcdUnitLike {
	unitId?: string;
	stage?: string;
	lane?: string;
	/** `next_action.skill` del motor. */
	next?: string;
}

export function isFusionStep(unit: HcdUnitLike | null | undefined): boolean {
	return unit?.next === FUSION_SKILL;
}

/** Unidad compartida por gomemory-tasks (Symbol.for("pi-gomemory.hcd")), sin importar el pie. */
export function sharedHcdUnit(): HcdUnitLike | null {
	return ((globalThis as any)[Symbol.for("pi-gomemory.hcd")]?.unit as HcdUnitLike | undefined) ?? null;
}

// Glifos cubiertos por las Nerd Fonts empaquetadas (TestHCD101GlyphCoverage).
const PULSE = ["◎", "◉"];
export const FUSION_GLYPH = "◎";
const SPARK = 2;

/**
 * Glifo y texto de la subetapa. Animado: el glifo late (◎ ◉, dos anillos que se funden) y un subrayado de
 * dos letras recorre el texto. Solo usa SGR 4/24, así no corta el fondo de la
 * cápsula. Sin animación (NO_COLOR) queda «◎ <texto>».
 */
export function fusionLabel(text: string, frame: number, animated: boolean): string {
	if (!animated) return `${FUSION_GLYPH} ${text}`;
	const chars = Array.from(text);
	const span = chars.length + SPARK;
	const at = ((Math.floor(frame) % span) + span) % span - SPARK + 1;
	const body = chars
		.map((ch, i) => (i >= at && i < at + SPARK ? `\x1b[4m${ch}\x1b[24m` : ch))
		.join("");
	return `${PULSE[((Math.floor(frame) % PULSE.length) + PULSE.length) % PULSE.length]} ${body}`;
}

type Clock = {
	setInterval(fn: () => void, ms: number): any;
	clearInterval(handle: any): void;
};

/** Temporizador de animación que solo existe mientras la unidad está en fusión. */
export function createFusionTicker(render: () => void, clock: Clock = globalThis) {
	let handle: any = null;
	const stop = () => {
		if (handle !== null) clock.clearInterval(handle);
		handle = null;
	};
	return {
		sync(unit: HcdUnitLike | null | undefined) {
			if (!isFusionStep(unit)) return stop();
			if (handle !== null) return;
			handle = clock.setInterval(render, FUSION_FRAME_MS);
			handle?.unref?.();
		},
		stop,
	};
}

/**
 * Regla de Pi para la revisión externa (ACR/ADM) de /hcd-fusion. La skill decide
 * cuándo y qué se ofrece (§4: solo si la fusión se ejecutó, una vez por unidad);
 * Pi solo fija la forma: una ventana ordenada en vez de prosa. Amplía a propósito
 * la de HCD-132 (socratica_questions solo en /plan, Socrática y hcd-clarify) y se
 * entrega solo mientras dura la fusión, así el bloque normal no crece.
 */
export const FUSION_RULE =
	"- Fusión HCD en curso: sigue /hcd-fusion. Si su paso de revisión externa pide preguntar (solo si la fusión se ejecutó, una vez por unidad), hazlo con socratica_questions (mode='decision'; amplía HCD-132): " +
	"una pregunta, con el resultado de la fusión en el título y las opciones No (por defecto) · ADM · ACR · ACR+ADM, cada una con su nota de la skill como descripción. " +
	"No la repitas en prosa. Lanza solo lo elegido y anota la respuesta en la línea `Revisión externa:` de `## Fusión`. ui_unavailable: la misma pregunta en texto.";
