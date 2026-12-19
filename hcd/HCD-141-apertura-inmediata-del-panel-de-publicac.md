# Apertura inmediata del panel de publicación manual

ID: HCD-141
Tipo: fix
Carril: fast
Motivo: Espera reproducida en Pi, solución B aprobada

## Intención
Mostrar contenido al abrir manualmente antes de recibir datos remotos, sin cambiar el modo automático

## Reproducción
Pi 1.10.0 en sesión vacía con gh retrasado 3 s: /publish status no muestra filas a los 600 ms y solo aparece al terminar. Esperado: mostrar «Consultando estado remoto…» antes de que responda. HCD-140 corrigió expand con actividad, no los dos filtros de apertura en frío.

## Alcance
Incluido: apertura manual de /publish y /release, expand, refresh y status en `extensions/gomemory-publish.ts` y pruebas en `tests/gomemory-publish.test.mjs`. Conservar datos anteriores y ocultación.
Excluido: cambios al cliente remoto, modo automático, temporizadores, instalador y publicación.

## ¿Qué pasa si no lo hacemos?
La latencia del remoto deja sin respuesta visual a quien abre el panel.

## Alternativa más barata
Adelantar reconcile sin tratar el panel vacío falla en frío. Aplicamos separación de vista y datos de la Constitución, y criterios observables HCD-TRACE-01 del Playbook.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs`
- [x] 2. Reproducir y corregir la apertura en frío: unificar los cuatro comandos y mostrar carga sin actividad solo en modo manual → `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs`
- [x] 3. Verificar con datos existentes: concurrencia, errores y ocultación → `node --test tests/gomemory-publish.test.mjs`
- [x] 4. Validar regresión y Pi real (sin rojo propio: control final) → `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 08:35 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:72:3
      ✖ HCD-141 comandos: /release expand muestra carga en frío (0.086208ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Consultando estado remoto…/. Input:
        ''
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:77:12)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '',
          expected: /Consultando estado remoto…/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:35 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:72:3
      ✖ HCD-141 comandos: /release expand muestra carga en frío (0.093292ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /Consultando estado remoto…/. Input:
        ''
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:77:12)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '',
          expected: /Consultando estado remoto…/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:35 -05:00 · tarea 3 · rojo observado · caducada · `node --test tests/gomemory-publish.test.mjs` (salida 1)
          operator: 'match',
          diff: 'simple'
        }
      test at tests/gomemory-publish.test.mjs:89:1
      ✖ HCD-141: conserva datos al reabrir y respeta ocultación durante consultas concurrentes (0.152167ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /rama-prueba/. Input:
        ''
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:97:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '',
          expected: /rama-prueba/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:35 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-141 comandos: /publish  muestra carga en frío (1.576125ms)
      ✔ HCD-141 comandos: /publish refresh muestra carga en frío (0.184791ms)
      ✔ HCD-141 comandos: /publish status muestra carga en frío (0.1015ms)
      ✔ HCD-141 comandos: /publish expand muestra carga en frío (0.115708ms)
      ✔ HCD-141 comandos: /release  muestra carga en frío (0.116958ms)
      ✔ HCD-141 comandos: /release refresh muestra carga en frío (0.090042ms)
      ✔ HCD-141 comandos: /release status muestra carga en frío (0.073667ms)
      ✔ HCD-141 comandos: /release expand muestra carga en frío (0.076459ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 104.239875
- 2026-12-19 08:35 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern="HCD-141 comandos" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-141 comandos: /publish  muestra carga en frío (1.436166ms)
      ✔ HCD-141 comandos: /publish refresh muestra carga en frío (0.196459ms)
      ✔ HCD-141 comandos: /publish status muestra carga en frío (0.116792ms)
      ✔ HCD-141 comandos: /publish expand muestra carga en frío (0.13175ms)
      ✔ HCD-141 comandos: /release  muestra carga en frío (0.134625ms)
      ✔ HCD-141 comandos: /release refresh muestra carga en frío (0.101334ms)
      ✔ HCD-141 comandos: /release status muestra carga en frío (0.084542ms)
      ✔ HCD-141 comandos: /release expand muestra carga en frío (0.078458ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 107.00125
- 2026-12-19 08:35 -05:00 · tarea 3 · verde · vigente · `node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.129666ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.105333ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.217958ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.022625ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.037875ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (31.023416ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.166166ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.244958ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.588583ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.934292ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.31075ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (0.526708ms)
      ℹ tests 34
      ℹ suites 0
      ℹ pass 34
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 331.849375
- 2026-12-19 08:35 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.65975ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.61225ms)
      ✔ tool_view: crea preferencias privadas (0.768083ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (0.981583ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.911167ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.955292ms)
      ✔ single-tag byte-exact snapshot ignores working tree (186.358292ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (242.529167ms)
      ℹ tests 176
      ℹ suites 0
      ℹ pass 175
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 3028.572709
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	5.473s
      ok  	pi-gomemory/pkg/installer	78.061s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión eb43cbe689c8.
