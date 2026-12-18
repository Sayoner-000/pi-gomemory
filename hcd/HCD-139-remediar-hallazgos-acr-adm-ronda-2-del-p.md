# Remediar hallazgos ACR+ADM ronda 2 del panel de publicación (H-01..H-03)

ID: HCD-139
Tipo: fix
Carril: fast
Motivo: Hallazgos confirmados en el informe ACR+ADM ronda 2 (regresión H-01 en callId y lagunas de pruebas H-02 y H-03) con corrección mínima acotada

## Intención
Corregir la regresión H-01 (fallback fail-closed de callId en recordCommandFinish), eliminar el saneamiento del stub truncateToWidth (H-02) y ejercitar sidebarSurface.taskBg en la prueba H-05 (H-03), demostrando con neutralizaciones aisladas que cada prueba falla sin el fix.

## Reproducción
Ejecutar `node --test --test-name-pattern="^R2-H01:|H-03:" tests/gomemory-publish.test.mjs` tras añadir la prueba de regresión con dos pasos de publicación en vuelo y un `tool_execution_end` de bash ajeno (`toolCallId: "ls-9"`): hoy el fallback `[...inFlight.entries()].pop()` cierra el paso equivocado con la salida ajena.

## Alcance
Incluido: corregir H-01 / ACR C-001 en `extensions/gomemory-publish.ts` (`recordCommandFinish` fail-closed: fallback solo cuando `callId` esté vacío Y `inFlight.size === 1`) con prueba de concurrencia en `tests/gomemory-publish.test.mjs`; corregir H-02 / ACR C-002 en `tests/gomemory-publish.test.mjs` (quitar saneamiento ANSI/OSC del stub `truncateToWidth` manteniendo aserción de H-09 sobre `sanitizeTerminalText`); corregir H-03 / ACR C-003 en `tests/gomemory-publish.test.mjs` (tema truecolor con `getColorMode`, `appearance` y `colors.muted` en H-05 afirmando prefijo exacto `sidebarSurface(bgTheme).taskBg` sin tocar código de producción de `paintSurface`); demostrar con 3 copias aisladas que cada prueba falla al neutralizar su fix; validar con suite Node, `go vet`, `go test -race ./pkg/installer` y `git diff --check`.
Excluido: modificar los informes de auditoría `docs/audits/2026-12-18-acr-adm-*.md`, tocar `.tmp-ver-hcd135.sh`, cambiar `paintPublishRows` (ya correcto en producción), refactors fuera de alcance o commits/push/releases.

## ¿Qué pasa si no lo hacemos?
Cualquier comando bash concurrente no relacionado con publicación cierra prematuramente un paso de publicación en curso con salida ajena (regresión ALTA H-01 / ACR C-001), y las pruebas H-02 y H-05 siguen dando verde aunque se rompa el saneamiento ANSI o `surface?.taskBg` (H-02, H-03).

## Alternativa más barata
Corregir solo H-01 en producción sin ajustar las pruebas H-02 y H-03. Se descarta porque el informe ACR+ADM ronda 2 exige cerrar también la insensibilidad de H-02 (MEDIA confirmada) y H-03 (BAJA) para que las pruebas demuestren de verdad las correcciones.

## Normas aplicadas
- `constitution_revision`: `a9287cc03af1` (plantilla no aplicable a pi-gomemory; rigen reglas de trabajo y Playbook HCD).
- `playbook_revision`: `fd576035ef3f` (HCD-FLOW-01, HCD-DEF-01, HCD-TASK-01, HCD-TDD-01, HCD-EVIDENCE-01).

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla: corregir H-01 / ACR C-001 en `extensions/gomemory-publish.ts` (fallback fail-closed de `callId` solo con id vacío e `inFlight.size === 1`) y añadir prueba de concurrencia en `tests/gomemory-publish.test.mjs` → `node --test --test-name-pattern="^R2-H01:|^H-03:" tests/gomemory-publish.test.mjs`
- [x] 2. Corregir H-02 y H-03 en `tests/gomemory-publish.test.mjs` (stub `truncateToWidth` sin saneamiento ANSI/OSC y prueba H-05 con tema truecolor afirmando `sidebarSurface.taskBg`) → `node --test --test-name-pattern="^H-02:|^H-05:|^H-09:" tests/gomemory-publish.test.mjs`
- [x] 3. Validar neutralizaciones aisladas y regresión completa (`node --test`, `go vet`, `go test -race ./pkg/installer` y `git diff --check`) en `extensions/gomemory-publish.ts` y `tests/gomemory-publish.test.mjs` → `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs && go vet ./... && go test -race ./pkg/installer && git diff --check`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-18 06:07 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="^R2-H01:|^H-03:" tests/gomemory-publish.test.mjs` (salida 1)
      ℹ duration_ms 221.811042
      ✖ failing tests:
      test at tests/gomemory-publish.test.mjs:669:1
      ✖ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (1.261875ms)
        AssertionError [ERR_ASSERTION]: Push no debe cerrarse por ls-9:   ✓ Push      0.0s · README.md package.json
        true !== false
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:708:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: true,
          expected: false,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-18 06:08 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="^R2-H01:|^H-03:" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-03: eventos tool_execution_start/end sin callId cierran el paso sin dejar spinner fugado (3.465ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (1.349417ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 183.497208
- 2026-12-18 06:08 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="^H-02:|^H-05:|^H-09:" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar (4.158916ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.74825ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.218875ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 189.385458
- 2026-12-18 06:08 -05:00 · tarea 1,2,3 · verde · caducada · `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs && go vet ./... && go test -race ./pkg/installer && git diff --check` (salida 0)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.296917ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.555875ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.682833ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.081458ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.064959ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.572917ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.112ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.065667ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.516542ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (2027.220417ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.365541ms)
      ℹ tests 30
      ℹ suites 0
      ℹ pass 30
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 2234.456208
      ok  	pi-gomemory/pkg/installer	85.520s
- 2026-12-18 06:13 -05:00 · tarea 1,2,3 · verde · vigente · `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs && go vet ./... && go test -race ./pkg/installer && git diff --check` (salida 0)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.251541ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.412333ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.730958ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.083833ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.067958ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.585417ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.117584ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.067ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.532417ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (2034.5275ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.318125ms)
      ℹ tests 30
      ℹ suites 0
      ℹ pass 30
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 2233.3495
      ok  	pi-gomemory/pkg/installer	81.067s

## Siguiente
Cerrada con aprobación sobre la revisión 1c02d73fa116.
