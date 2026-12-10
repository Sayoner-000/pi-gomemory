# Avances en vivo con glifos para razonamiento y herramientas estilo Claude Code en Pi

ID: HCD-099
Tipo: feature
Carril: fast
Motivo: Evolución visual acotada sobre AssistantMessageComponent y ToolExecutionComponent en Pi 1.9, con diseño ya acordado y sin decisiones abiertas

## Intención
Reemplazar los bloques nativos con fondo de Pi por avances compactos estilo Claude Code con glifos en vivo: razonamiento animado con título/vista previa de 3 líneas y duración en AssistantMessageComponent, y llamadas de herramientas sin caja de fondo con ↳ sangrado y diffs de Go (render-diff) integrados en ToolExecutionComponent


## Alcance
Incluido: (1) en `extensions/gomemory-diff.ts`, instalar un parche reversible sobre `ToolExecutionComponent.prototype.render` (restaurado en `session_shutdown`) que sustituya las cajas con fondo por líneas de avance compactas estilo Claude Code (`⠋`/`●`/`✗` + nombre + argumento principal + duración + cuerpo sangrado con `↳` usando el diff precomputado de Go `render-diff` para `edit`/`write` o resumen de 3 líneas para `bash`/`read`/`grep`/MCP, expandible al hacer clic o `Ctrl+O`); (2) en `extensions/gomemory-status.ts`, instalar un parche reversible sobre `AssistantMessageComponent.prototype.updateContent` (restaurado en `session_shutdown`) que muestre avances del razonamiento en vivo con glifo animado (`⠋`..`⠏`), título extraído del pensamiento, tiempo en curso y últimas 3 líneas sangradas con `│`, colapsando al terminar en `◆ Pensó durante Xs · <título>` (clic o `Ctrl+T` expande completo); (3) pruebas unitarias en Node y verificación completa Go/Node.
Excluido: reinstalar `pi-cc-extensions` o modificar archivos de Pi en `~/.pi/agent/install/`; los parches son en memoria y se restauran en `session_shutdown`.

## ¿Qué pasa si no lo hacemos?
Tras retirar `pi-cc-extensions` (HCD-097), el chat de Pi muestra bloques grandes con fondo sólido para cada llamada de herramienta y un texto estático `(thinking...)` durante el razonamiento, perdiendo la lectura ágil de avances en vivo.

## Alternativa más barata
Dejar la presentación nativa en bloques de Pi. Descartada explícitamente por la persona tras probar en vivo la instalación de HCD-097/098.

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Implementar y probar el renderizador compacto estilo Claude Code para herramientas (`formatToolProgressLines` + parche reversible en `ToolExecutionComponent.prototype.render` con integración de `getCachedDiff` y expansión por clic) en `extensions/gomemory-diff.ts` → `node --test tests/gomemory-diff.test.mjs`
- [x] 2. Implementar y probar los avances en vivo del razonamiento con glifos (`extractThinkingHeadline`, `renderThinkingProgressLines` + parche reversible en `AssistantMessageComponent.prototype.updateContent`) en `extensions/gomemory-status.ts` → `node --test --test-name-pattern="HCD-099 thinking live" tests/gomemory-status.test.mjs`
- [x] 3. Ejecutar regresión completa de pruebas Go y Node y verificación estática → `go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 06:54 -05:00 · tarea 1 · rojo observado · caducada · `node --test tests/gomemory-diff.test.mjs` (salida 1)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-diff.test.mjs:59:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 06:54 -05:00 · tarea 1 · verde · caducada · `node --test tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-098 diff: extrae payload de edit/write, precomputa asíncronamente en tool_result y cachea por toolCallId (0.692583ms)
      ✔ HCD-099 tool progress: formatea avances compactos estilo Claude Code y parchea/restaura ToolExecutionComponent (0.436375ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 82.3135
- 2026-12-10 06:54 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern="HCD-099 thinking live" tests/gomemory-status.test.mjs` (salida 1)
      ✖ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.106417ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:406:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at node:internal/test_runner/test:1350:31 {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 06:55 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern="HCD-099 thinking live" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.723917ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 89.265625
- 2026-12-10 06:55 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (16.571542ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.4015ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.339125ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.0425ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.02825ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.321875ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.057834ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.039125ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.271458ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (933.581084ms)
      ✔ single-tag byte-exact snapshot ignores working tree (113.275667ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (189.221667ms)
      ℹ tests 62
      ℹ suites 0
      ℹ pass 62
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1170.211625
- 2026-12-10 06:57 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-098 diff: extrae payload de edit/write, precomputa asíncronamente en tool_result y cachea por toolCallId (0.732875ms)
      ✔ HCD-099 tool progress: formatea avances compactos estilo Claude Code y parchea/restaura ToolExecutionComponent (0.559417ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 92.908

## Siguiente
Cerrada con aprobación sobre la revisión 641ea6eadbed.
