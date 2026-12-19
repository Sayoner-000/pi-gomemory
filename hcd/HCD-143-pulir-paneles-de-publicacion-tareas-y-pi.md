# Pulir paneles de publicación, tareas y pie sin cambiar temas

ID: HCD-143
Tipo: evolution
Carril: fast
Motivo: Alcance local y dirección visual aprobada

## Intención
Alinear duraciones y estados, unificar ayudas en español y aprovechar el espacio del pie sin perder cápsulas


## Alcance
Incluido: presentación en publicación, tareas y segunda línea del pie, sus pruebas y evaluación de las demás vistas. Preservar HCD-141 y HCD-142.
Excluido: temas, glifos, renderer compartido, lógica de seguimiento, acciones, dependencias y temporizadores.

## ¿Qué pasa si no lo hacemos?
El pie corta ramas a 27 columnas incluso con espacio; las ayudas mezclan idiomas y los detalles de los pasos se desplazan con la duración.

## Alternativa más barata
Traducir solo los textos deja los recortes. Se conservan componentes y señales estáticas de carga para no animar ni añadir temporizadores. Constitución no aplicable al harness; HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Pulir estados y duraciones en extensions/gomemory-publish.ts → node --test tests/gomemory-publish.test.mjs
- [x] 2. Normalizar resúmenes en extensions/gomemory-tasks.ts → node --test tests/gomemory-tasks.test.mjs
- [x] 3. Priorizar contexto Git en extensions/gomemory-status.ts → node --test tests/gomemory-status.test.mjs
- [x] 4. Evaluar las demás vistas en extensions/ sin modificarlas y validar regresión (sin rojo propio: evaluación y control final) → node --test tests/*.test.mjs && git diff --check

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 08:58 -05:00 · tarea 1 · rojo observado · caducada · `node --test tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:337:1
      ✖ T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error (0.164333ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /clic para expandir/i. Input:
        '✓ Publicación · GitHub · org/pi-gomemory · feature/publish-panel · 2/2 · click para expandir · /publish expand'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:365:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '✓ Publicación · GitHub · org/pi-gomemory · feature/publish-panel · 2/2 · click para expandir · /publish expand',
          expected: /clic para expandir/i,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:58 -05:00 · tarea 2 · rojo observado · caducada · `node --test tests/gomemory-tasks.test.mjs` (salida 1)
      test at tests/gomemory-tasks.test.mjs:209:1
      ✖ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.503833ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /1 llamada · 1 línea/. Input:
        ''
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-tasks.test.mjs:220:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '',
          expected: /1 llamada · 1 línea/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:58 -05:00 · tarea 3 · rojo observado · caducada · `node --test tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:271:1
      ✖ HCD-143: pie intermedio conserva rama completa y MCP antes que la versión (0.314333ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /pi-gomemory · fix\/publish-immediate │ MCP 3/. Input:
        'pi-gomemory · fix/publish-…                         plan off'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:275:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'pi-gomemory · fix/publish-…                         plan off',
          expected: /pi-gomemory · fix\/publish-immediate │ MCP 3/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-19 08:59 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.299875ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.196375ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.376875ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.031167ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.047459ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.041583ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.182125ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.258958ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (93.210875ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.192958ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.57175ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (0.546417ms)
      ℹ tests 35
      ℹ suites 0
      ℹ pass 35
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 331.612625
- 2026-12-19 08:59 -05:00 · tarea 2 · verde · vigente · `node --test tests/gomemory-tasks.test.mjs` (salida 0)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.402084ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.044917ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.034708ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.311834ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.057417ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.034ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.291333ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1144.268625ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.214375ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1251.631333
- 2026-12-19 08:59 -05:00 · tarea 3 · verde · vigente · `node --test tests/gomemory-status.test.mjs` (salida 0)
      ✔ setupFooter integra la ruta HCD, métricas y proyecto, y limpia recursos (5.372292ms)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (16.107833ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.711125ms)
      ✔ respuesta del asistente: el texto base usa `text` del tema, no el fg de la terminal (0.241167ms)
      ✔ HCD-104 thinking render: sin cursiva, jerarquía por tema, guía │ col 1, ancho dinámico y modo documento (0.538875ms)
      ✔ HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles (0.10175ms)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (111.972292ms)
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (186.333125ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.027875ms)
      ✔ HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync (0.867ms)
      ✔ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (0.44525ms)
      ✔ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (1.626709ms)
      ℹ tests 21
      ℹ suites 0
      ℹ pass 21
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 437.790208
- 2026-12-19 08:59 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && git diff --check` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1266.4265ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.344375ms)
      ✔ header_style: crea preferencias privadas (2.228583ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.151292ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.554708ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.120083ms)
      ✔ tool_view: crea preferencias privadas (1.563375ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.502958ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.762917ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.441333ms)
      ✔ single-tag byte-exact snapshot ignores working tree (151.966917ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (249.206875ms)
      ℹ tests 179
      ℹ suites 0
      ℹ pass 178
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2674.642375

## Siguiente
Cerrada con aprobación sobre la revisión a6782720ba7a.
