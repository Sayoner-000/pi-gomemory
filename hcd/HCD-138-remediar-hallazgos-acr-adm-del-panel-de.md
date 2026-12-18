# Remediar hallazgos ACR+ADM del panel de publicación (HCD-137)

ID: HCD-138
Tipo: fix
Carril: fast
Motivo: Hallazgos H-01..H-09 confirmados con reproducción y corrección acotada en el informe ACR+ADM 2026-12-18

## Intención
Remediar los 9 hallazgos (H-01..H-05 medios y H-06..H-09 bajos) del informe ACR+ADM 2026-12-18 sobre extensions/gomemory-publish.ts y tests/gomemory-publish.test.mjs sin refactors fuera de alcance ni tocar el informe.

## Reproducción
Ejecutar `node --test --test-name-pattern="^H-0[1-5]:" tests/gomemory-publish.test.mjs` tras añadir las pruebas de reproducción de H-01..H-05 (fallo no clasificado de `gh`/`glab` devolviendo `degraded: false`, escape ANSI crudo en `paintPublishRows`, paso `running` permanente sin `callId` en `tool_execution_end`, estado stale tras `session_shutdown`/`session_start`, y `paintSurface` sin fondo SGR por argumentos intercambiados).

## Alcance
Incluido: remediar en `extensions/gomemory-publish.ts` y `tests/gomemory-publish.test.mjs` los hallazgos MEDIOS H-01 (fail-closed en `classifyCliFailure`), H-02 (`sanitizeTerminalText` antes de `truncateToWidth` en `paintPublishRows`), H-03 (correlación/fallback de `callId` en `recordCommandFinish` y `tool_execution_end`), H-04 (`tracker.reset()` y `visible = false` en `session_start`/`session_shutdown`) y H-05 (`paintSurface(colored, theme, "toolPendingBg", surface?.taskBg)`), más los hallazgos BAJOS H-06 (dominio estricto `github.com`/`gitlab.com` en `detectRemoteProvider`), H-07 (`st.detail = ""` en `recordCommandStart`), H-08 (`queueMicrotask` en `refreshRemote`) y H-09 (stub realista de `truncateToWidth` en pruebas).
Excluido: modificar el informe `docs/audits/2026-12-18-acr-adm-feature-publish-panel.md`, tocar archivos no rastreados (`.tmp-ver-hcd135.sh`, `hcd/HCD-135-…md`), refactors fuera del alcance o commits/push/releases.

## ¿Qué pasa si no lo hacemos?
El panel de publicación omite el fondo de superficie del tema (H-05 / ACR C-001), reporta errores de `gh`/`glab` como ausencia limpia de CI (H-01), deja pasar secuencias ANSI/control crudas (H-02), puede dejar spinners fugados sin `callId` (H-03) y filtra pasos de sesiones previas (H-04), además de riesgos menores de host por subcadena, detalle stale, recursión async y stub ciego en pruebas (H-06..H-09).

## Alternativa más barata
Corregir únicamente C-001/H-05 y posponer el resto. Se descarta porque todos los fixes H-01..H-09 son pequeños, localizados en el mismo módulo y cierran de una vez los riesgos de integridad, fugas y fidelidad de pruebas detectados en el informe.

## Normas aplicadas
- `constitution_revision`: `a9287cc03af1` (plantilla no aplicable a pi-gomemory; rigen reglas de trabajo y Playbook HCD).
- `playbook_revision`: `fd576035ef3f` (HCD-FLOW-01, HCD-DEF-01, HCD-TASK-01, HCD-TDD-01, HCD-EVIDENCE-01).

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla (remediar H-01..H-05 medios en `extensions/gomemory-publish.ts` y `tests/gomemory-publish.test.mjs`) → `node --test --test-name-pattern="^H-0[1-5]:" tests/gomemory-publish.test.mjs`
- [x] 2. Remediar H-06..H-09 bajos en `extensions/gomemory-publish.ts` y `tests/gomemory-publish.test.mjs` (dominio estricto, limpieza de `detail`, `queueMicrotask` en `refreshRemote` y stub fiel de `truncateToWidth`) → `node --test --test-name-pattern="^H-0[6-9]:" tests/gomemory-publish.test.mjs`
- [x] 3. Ejecutar validación completa de pruebas Node, `go vet`, `go test -race ./pkg/installer` y `git diff --check` → `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs && go vet ./... && go test -race ./pkg/installer && git diff --check`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-18 05:52 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="^H-0[1-5]:" tests/gomemory-publish.test.mjs` (salida 1)
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
      test at tests/gomemory-publish.test.mjs:544:1
      ✖ H-05: paintPublishRows aplica el fondo de superficie del tema con paintSurface (0.251209ms)
        AssertionError [ERR_ASSERTION]: la línea debe empezar con fondo SGR: "Publicación · Git · ──────────  0/1 · 0 %"
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:572:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-18 05:52 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="^H-0[1-5]:" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (2.593667ms)
      ✔ H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar (2.881041ms)
      ✔ H-03: eventos tool_execution_start/end sin callId cierran el paso sin dejar spinner fugado (0.559917ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.704333ms)
      ✔ H-05: paintPublishRows aplica el fondo de superficie del tema con paintSurface (0.585834ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 197.078292
- 2026-12-18 05:52 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern="^H-0[6-9]:" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:652:1
      ✖ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.436084ms)
        AssertionError [ERR_ASSERTION]: stub de truncateToWidth no debe ser identidad: 1234567890
        + actual - expected
        + '1234567890'
        - '1234…'
               ^
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:655:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: '1234567890',
          expected: '1234…',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-18 05:53 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern="^H-0[6-9]:" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (1.033708ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (1.4285ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.477041ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.421708ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 205.629166
- 2026-12-18 05:53 -05:00 · tarea 1,2,3 · verde · vigente · `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs && go vet ./... && go test -race ./pkg/installer && git diff --check` (salida 0)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (31.389792ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.224875ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.706625ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.082167ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.065292ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.585208ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.116958ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.067708ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.545917ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1881.354708ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.354125ms)
      ℹ tests 29
      ℹ suites 0
      ℹ pass 29
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 2074.159625
      ok  	pi-gomemory/pkg/installer	82.154s

## Siguiente
Cerrada con aprobación sobre la revisión c144d228edea.
