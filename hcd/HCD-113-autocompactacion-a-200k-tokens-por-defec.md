# Autocompactación a 200k tokens por defecto en Pi

ID: HCD-113
Tipo: feature
Carril: fast
Motivo: Vía rápida: decisiones cerradas por la persona (mecanismo, umbral y desactivación) y riesgo bajo

## Intención
Que las sesiones de Pi con modelos de ventana grande compacten al superar 200k tokens sin configuración manual, para no gastar tokens con contextos de cientos de miles


## Alcance
Incluido: nueva extensión `extensions/gomemory-compact.ts`, distribuida por `pkg/installer/extension.go` (`tuiResources`), con sus tests. (1) En cada `agent_settled`, con el agente inactivo (`ctx.isIdle()`), lee `ctx.getContextUsage()` y llama a `ctx.compact()` cuando `tokens` supera 200 000 y `contextWindow` es mayor que 200 000; con `tokens` nulo (justo tras compactar) no hace nada. Nunca en `turn_end` ni en `agent_end` (ahí `isIdle()` aún es `false`): en Pi 1.9.1 `ctx.compact()` empieza con `abort()` y cortaría la tarea en curso entre llamadas a herramientas (observado en Pi real durante la tarea 5); dentro de una ejecución larga sigue protegiendo el límite propio de Pi. (2) No vuelve a disparar mientras una compactación propia está en curso; si falla, no reintenta hasta que el contexto baje del umbral, para no entrar en bucle. (3) Avisa en la TUI al empezar («Compactando el contexto: N tokens superan 200k») y si falla. (4) Se desactiva con `PI_GOMEMORY_COMPACT_DEFAULT` según la regla de HCD-037 (vacía, `0` o `false` la dejan activa; cualquier otro valor la desactiva) y no actúa si `compaction.enabled` es `false` en `~/.pi/agent/settings.json` o en `<proyecto>/.pi/settings.json` (el del proyecto prevalece, como en Pi). (5) Documentación en README, `docs/usage.md` y `docs/architecture.md`. Decisiones de la persona en la memoria 897; causa raíz en la memoria 890.
Excluido: escribir `compaction.modelOverrides` o `reserveTokens` en `settings.json` desde install o update, porque Pi 1.9.1 trae 1004 modelos con 1M o más de contexto y la lista quedaría obsoleta; un umbral configurable o por porcentaje; cambiar `keepRecentTokens` o el formato del resumen de Pi; tocar el `modelOverrides` que la persona ya tiene a mano en esta máquina.

## ¿Qué pasa si no lo hacemos?
Con modelos de 1M, Pi solo autocompacta cerca de 984k tokens (`contextWindow − reserveTokens`, con 16 384 por defecto). Las sesiones largas siguen creciendo y cada turno reenvía cientos de miles de tokens: la persona tuvo sesiones de 767k y 428k sin una sola compactación (memoria 890). Cada instalación nueva tendría que descubrirlo y configurarlo a mano por modelo.

## Alternativa más barata
Escribir en install/update el `compaction.modelOverrides` con `reserveTokens: 800000` para los modelos de 1M, como se hizo a mano. Usa el mecanismo nativo de Pi, pero exige una lista de modelos que caduca con cada versión de Pi, y una ventana distinta de 1M (1 048 576 en Gemini) necesita otro valor. La extensión resuelve todos los modelos con una sola regla.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Decidir la compactación en `extensions/gomemory-compact.ts` con umbral 200k, ventana mayor que el umbral y tokens nulos ignorados → `node --test --test-name-pattern='HCD-113 umbral' tests/gomemory-hcd113-compact.test.mjs`
- [x] 2. Desactivar en `extensions/gomemory-compact.ts` con `PI_GOMEMORY_COMPACT_DEFAULT` (regla HCD-037) y con `compaction.enabled=false` global o del proyecto → `node --test --test-name-pattern='HCD-113 desactivar' tests/gomemory-hcd113-compact.test.mjs`
- [x] 3. Disparar `ctx.compact()` en `agent_settled` con el agente inactivo, una sola vez por cruce, sin repetir en curso ni reintentar tras un fallo hasta bajar del umbral → `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs`
- [x] 4. Distribuir `gomemory-compact.ts` desde `pkg/installer/extension.go` → `go test ./pkg/installer -run '^TestHCD113CompactExtension$'`
- [x] 5. Observar en Pi real, con el build instalado, que una sesión que supera 200k compacta sola → manual: aviso «Compactando el contexto» y la entrada de compactación en la sesión
- [x] 6. Ejecutar la regresión completa → `go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 22:11 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='HCD-113 umbral' tests/gomemory-hcd113-compact.test.mjs` (salida 1)
        code: 'ERR_MODULE_NOT_FOUND',
        url: 'file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/gomemory-compact.ts'
      }
      Node.js v26.14.0
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.737917ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 71.086375
      ✖ failing tests:
      test at tests/gomemory-hcd113-compact.test.mjs:1:1
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.737917ms)
        'test failed'
- 2026-12-10 22:11 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 1)
        code: 'ERR_MODULE_NOT_FOUND',
        url: 'file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/gomemory-compact.ts'
      }
      Node.js v26.14.0
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.100041ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 69.822709
      ✖ failing tests:
      test at tests/gomemory-hcd113-compact.test.mjs:1:1
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.100041ms)
        'test failed'
- 2026-12-10 22:11 -05:00 · tarea 4 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD113CompactExtension$'` (salida 1)
      --- FAIL: TestHCD113CompactExtension (0.08s)
          hcd113_compact_test.go:18: gomemory-compact.ts ausente o vacía en /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD113CompactExtension2558927115/001/.pi/agent/extensions/gomemory-compact.ts: stat /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD113CompactExtension2558927115/001/.pi/agent/extensions/gomemory-compact.ts: no such file or directory
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.623s
      FAIL
- 2026-12-10 22:11 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern='HCD-113 desactivar' tests/gomemory-hcd113-compact.test.mjs` (salida 1)
        code: 'ERR_MODULE_NOT_FOUND',
        url: 'file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/gomemory-compact.ts'
      }
      Node.js v26.14.0
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.443ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 70.351125
      ✖ failing tests:
      test at tests/gomemory-hcd113-compact.test.mjs:1:1
      ✖ tests/gomemory-hcd113-compact.test.mjs (65.443ms)
        'test failed'
- 2026-12-10 22:12 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD113CompactExtension$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.306s
- 2026-12-10 22:12 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='HCD-113 umbral' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 umbral: 200k, ventana mayor que el umbral y tokens nulos ignorados (0.387542ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 115.056875
- 2026-12-10 22:12 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 disparo: una vez por cruce, sin repetir en curso ni reintentar tras fallo (2.027833ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 114.93125
- 2026-12-10 22:12 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='HCD-113 desactivar' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 desactivar: PI_GOMEMORY_COMPACT_DEFAULT (HCD-037) y compaction.enabled=false (2.644ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 116.365334
- 2026-12-10 22:12 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (112.578917ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.381167ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.043791ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.037541ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.338666ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.060667ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.034542ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.282875ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1047.223041ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.178208ms)
      ✔ single-tag byte-exact snapshot ignores working tree (134.396708ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (220.639416ms)
      ℹ tests 109
      ℹ suites 0
      ℹ pass 108
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1454.443334
- 2026-12-10 22:16 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 1)
      ✖ HCD-113 disparo: en agent_end con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (0.647292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 85.226791
      ✖ failing tests:
      test at tests/gomemory-hcd113-compact.test.mjs:73:1
      ✖ HCD-113 disparo: en agent_end con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (0.647292ms)
        TypeError [Error]: ctl.onAgentEnd is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd113-compact.test.mjs:81:6)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-10 22:17 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 1)
      ✖ HCD-113 disparo: en agent_settled con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (0.774584ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 88.271083
      ✖ failing tests:
      test at tests/gomemory-hcd113-compact.test.mjs:74:1
      ✖ HCD-113 disparo: en agent_settled con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (0.774584ms)
        TypeError [Error]: ctl.onSettled is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd113-compact.test.mjs:82:6)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-10 22:18 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 disparo: en agent_settled con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (1.565958ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 86.949375
- 2026-12-10 22:22 -05:00 · tarea 5 · manual · vigente
      Pi 1.9.1 real, claude-haiku-5-5 (1M), sesión de 59k tokens y umbral de prueba de 3k en un envoltorio sobre la extensión instalada. Con turn_end la compactación abortaba la tarea a mitad («Compaction cancelled», sin respuesta final) y con agent_end isIdle() era false; se pasó a agent_settled. En modo RPC: aviso «Compactando el contexto: 60k tokens superan 3k», tarea completa («listo»), compaction_end aborted=false y entrada compaction en la sesión con tokensBefore=59513 y resumen de 1664 caracteres.
- 2026-12-10 22:22 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern='HCD-113 umbral' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 umbral: 200k, ventana mayor que el umbral y tokens nulos ignorados (0.291166ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 80.937375
- 2026-12-10 22:22 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern='HCD-113 desactivar' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 desactivar: PI_GOMEMORY_COMPACT_DEFAULT (HCD-037) y compaction.enabled=false (2.527083ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 84.293667
- 2026-12-10 22:22 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern='HCD-113 disparo' tests/gomemory-hcd113-compact.test.mjs` (salida 0)
      ✔ HCD-113 disparo: en agent_settled con el agente inactivo, una vez por cruce, sin repetir en curso ni reintentar tras fallo (2.085042ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 80.738125
- 2026-12-10 22:22 -05:00 · tarea 4 · verde · vigente · `go test ./pkg/installer -run '^TestHCD113CompactExtension$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.506s
- 2026-12-10 22:22 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (112.879083ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.388625ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.045334ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.0355ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.324708ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.061583ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.046ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.323583ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1049.572084ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.174375ms)
      ✔ single-tag byte-exact snapshot ignores working tree (126.921667ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (212.128625ms)
      ℹ tests 109
      ℹ suites 0
      ℹ pass 108
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1466.305375

## Siguiente
Cerrada con aprobación sobre la revisión 8da85621879f.
