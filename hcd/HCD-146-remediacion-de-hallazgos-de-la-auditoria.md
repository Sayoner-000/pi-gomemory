# Remediación de hallazgos de la auditoría visual ACR y ADM

ID: HCD-146
Tipo: fix
Carril: fast
Motivo: Defectos locales reproducibles en el lote visual sin cambio de arquitectura

## Intención
Mantener la interacción durante la carga, descartar avisos obsoletos, comprobar la geometría y reforzar la prueba del fondo

## Reproducción
Con exec pendiente en frío, collapse mantiene dos filas y el clic no responde. Tras ocultar, al terminar exec aparece un aviso de panel visible (también en 51d0b62). Con dock visible desfasado y 36 columnas la cabecera devuelve cero filas.

## Alcance
Incluido: H-01 y H-02 en publicación, comprobar H-03 y corregir la geometría si se reproduce, prueba de cobertura de fondo con Unicode y ANSI. Referencia: ACR acr_3db2423d-e809-4529-85aa-381503d1f4eb.
Excluido: cambios en paleta, render compartido, pie, dependencias, publicación e integración Git.

## ¿Qué pasa si no lo hacemos?
La vista contradice las acciones mientras se consulta el remoto y el usuario recibe avisos desactualizados.

## Alternativa más barata
Esperar a la consulta para montar contradice HCD-141. Reutilizar la acción, ciclo de sesión y dock vigentes sin temporizadores. Playbook HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Permitir colapso y clic en frío y evitar avisos caducados en extensions/gomemory-publish.ts y tests/gomemory-publish.test.mjs → node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs
- [x] 2. Ajustar la cabecera en el primer frame de resize en extensions/gomemory-banner.ts y extensions/gomemory-sidebar.ts con pruebas en tests/ → node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs
- [x] 3. Validar en tests/ el fondo ANSI y Unicode de tests/gomemory-publish.test.mjs con pi-tui instalado (sin rojo: refuerzo de cobertura de HCD-145) → PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146" tests/gomemory-publish.test.mjs
- [x] 4. Verificar el lote en tests/ y Go (sin rojo: regresión final) → node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check
- [x] 5. Liberar la entrada de Pi en extensions/gomemory-publish.ts para procesar comandos durante la consulta desde la TUI y probar en tests/gomemory-publish.test.mjs → PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146 TUI" tests/gomemory-publish.test.mjs

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 09:49 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:126:2
      ✖ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.132167ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
        + actual - expected
        + [
        +   'Panel de publicación visible'
        + ]
        - []
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:135:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ 'Panel de publicación visible' ],
          expected: [],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-19 09:49 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:140:2
      ✖ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.116792ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
        + actual - expected
        + [
        +   'Panel de publicación visible'
        + ]
        - []
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:149:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ 'Panel de publicación visible' ],
          expected: [],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-19 09:49 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta (0.280125ms)
      ✔ HCD-141 comandos: /publish  muestra carga en frío (0.100708ms)
      ✔ HCD-141 comandos: /publish refresh muestra carga en frío (0.084625ms)
      ✔ HCD-141 comandos: /publish status muestra carga en frío (0.072791ms)
      ✔ HCD-141 comandos: /publish expand muestra carga en frío (0.050708ms)
      ✔ HCD-141 comandos: /release  muestra carga en frío (0.047791ms)
      ✔ HCD-141 comandos: /release refresh muestra carga en frío (0.066958ms)
      ✔ HCD-141 comandos: /release status muestra carga en frío (0.04525ms)
      ✔ HCD-141 comandos: /release expand muestra carga en frío (0.04ms)
      ✔ HCD-141: conserva datos al reabrir y respeta ocultación durante consultas concurrentes (1.412541ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.6175ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (31.361334ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 125.20675
- 2026-12-19 10:00 -05:00 · tarea 2 · rojo observado · caducada · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 1)
        }
      test at tests/gomemory-sidebar.test.mjs:146:1
      ✖ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (12.322083ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + undefined
        - false
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-sidebar.test.mjs:184:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: undefined,
          expected: false,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-19 10:00 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 0)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.073709ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.075167ms)
      ✔ HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho (3.30275ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.566ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (4.541ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.264ms)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (1.661125ms)
      ✔ HCD-106 sidebarSurface: superficie 1.12:1 y pista 1.40:1 desde el fondo de la terminal, como OpenCode (1.09525ms)
      ✔ raiseSidebarLayer: encima de overlays no modales, debajo de los modales (0.099167ms)
      ﹣ raiseSidebarLayer con el compositeOverlays real de pi-tui (0.215792ms) # pi-tui real no disponible
      ✔ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (35.171792ms)
      ✔ Sidebar enmarcado estilo v1.41.0: marco border, ▼ success, cifras accent, bloques y sin truncar (0.333625ms)
      ℹ tests 16
      ℹ suites 0
      ℹ pass 15
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 139.54775
- 2026-12-19 10:00 -05:00 · tarea 3 · verde · caducada · `PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-146: colapso y clic responden antes y después de obtener datos (10.057084ms)
      ✔ HCD-146: una consulta en cola no anuncia un resultado anticipado (0.274375ms)
      ✔ HCD-146: no avisar tras ocultar con consulta pendiente (0.154708ms)
      ✔ HCD-146: no avisar tras clear con consulta pendiente (0.126166ms)
      ✔ HCD-146: no avisar tras session_start con consulta pendiente (0.127333ms)
      ✔ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.085959ms)
      ✔ HCD-146: pi-tui real cubre celdas Unicode incluso tras resets ANSI (1.352ms)
      ℹ tests 7
      ℹ suites 0
      ℹ pass 7
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 169.51925
- 2026-12-19 10:01 -05:00 · tarea 4 · verde · caducada · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.480417ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.676041ms)
      ✔ tool_view: crea preferencias privadas (2.688875ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.444334ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.501958ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.445541ms)
      ✔ single-tag byte-exact snapshot ignores working tree (209.104375ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (330.262917ms)
      ℹ tests 191
      ℹ suites 0
      ℹ pass 189
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 2618.489375
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	4.923s
      ok  	pi-gomemory/pkg/installer	72.973s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-19 10:02 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta (0.377791ms)
      ✔ HCD-141 comandos: /publish  muestra carga en frío (0.131667ms)
      ✔ HCD-141 comandos: /publish refresh muestra carga en frío (0.166334ms)
      ✔ HCD-141 comandos: /publish status muestra carga en frío (0.112959ms)
      ✔ HCD-141 comandos: /publish expand muestra carga en frío (0.081458ms)
      ✔ HCD-141 comandos: /release  muestra carga en frío (0.06075ms)
      ✔ HCD-141 comandos: /release refresh muestra carga en frío (0.047959ms)
      ✔ HCD-141 comandos: /release status muestra carga en frío (0.045ms)
      ✔ HCD-141 comandos: /release expand muestra carga en frío (0.042041ms)
      ✔ HCD-141: conserva datos al reabrir y respeta ocultación durante consultas concurrentes (1.595375ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.587875ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.38675ms)
      ℹ tests 19
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 127.953917
- 2026-12-19 10:02 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 0)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.073333ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.079458ms)
      ✔ HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho (3.562125ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.677208ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (4.981083ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.485334ms)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (1.669209ms)
      ✔ HCD-106 sidebarSurface: superficie 1.12:1 y pista 1.40:1 desde el fondo de la terminal, como OpenCode (0.968792ms)
      ✔ raiseSidebarLayer: encima de overlays no modales, debajo de los modales (0.089ms)
      ﹣ raiseSidebarLayer con el compositeOverlays real de pi-tui (0.163208ms) # pi-tui real no disponible
      ✔ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (34.274375ms)
      ✔ Sidebar enmarcado estilo v1.41.0: marco border, ▼ success, cifras accent, bloques y sin truncar (0.345167ms)
      ℹ tests 16
      ℹ suites 0
      ℹ pass 15
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 131.5155
- 2026-12-19 10:03 -05:00 · tarea 5 · rojo observado · caducada · `PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146 TUI" tests/gomemory-publish.test.mjs` (salida 1)
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 145.833708
      ✖ failing tests:
      test at tests/gomemory-publish.test.mjs:109:1
      ✖ HCD-146 TUI: Pi puede despachar collapse sin esperar a gh (1.626958ms)
        AssertionError [ERR_ASSERTION]: Pi espera al handler antes de despachar otro comando
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:116:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-19 10:04 -05:00 · tarea 5 · verde · vigente · `PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146 TUI" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-146 TUI: Pi puede despachar collapse sin esperar a gh (10.190375ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 157.850875
- 2026-12-19 10:04 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-146|HCD-141|HCD-145|H-05|H-08" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta (0.294833ms)
      ✔ HCD-141 comandos: /publish  muestra carga en frío (0.125667ms)
      ✔ HCD-141 comandos: /publish refresh muestra carga en frío (0.077042ms)
      ✔ HCD-141 comandos: /publish status muestra carga en frío (0.058583ms)
      ✔ HCD-141 comandos: /publish expand muestra carga en frío (0.290209ms)
      ✔ HCD-141 comandos: /release  muestra carga en frío (0.045166ms)
      ✔ HCD-141 comandos: /release refresh muestra carga en frío (0.038291ms)
      ✔ HCD-141 comandos: /release status muestra carga en frío (0.033042ms)
      ✔ HCD-141 comandos: /release expand muestra carga en frío (0.03175ms)
      ✔ HCD-141: conserva datos al reabrir y respeta ocultación durante consultas concurrentes (0.804125ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.666375ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.515958ms)
      ℹ tests 20
      ℹ suites 0
      ℹ pass 19
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 137.159375
- 2026-12-19 10:04 -05:00 · tarea 2 · verde · vigente · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 0)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.073917ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.079167ms)
      ✔ HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho (4.2695ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.795666ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (6.483167ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.728584ms)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (1.921334ms)
      ✔ HCD-106 sidebarSurface: superficie 1.12:1 y pista 1.40:1 desde el fondo de la terminal, como OpenCode (1.047709ms)
      ✔ raiseSidebarLayer: encima de overlays no modales, debajo de los modales (0.095459ms)
      ﹣ raiseSidebarLayer con el compositeOverlays real de pi-tui (0.176875ms) # pi-tui real no disponible
      ✔ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (35.891291ms)
      ✔ Sidebar enmarcado estilo v1.41.0: marco border, ▼ success, cifras accent, bloques y sin truncar (0.4415ms)
      ℹ tests 16
      ℹ suites 0
      ℹ pass 15
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 137.274
- 2026-12-19 10:04 -05:00 · tarea 3 · verde · vigente · `PI_TUI_TEST_ENTRY="$HOME/.pi/agent/install/releases/1.10.0/node_modules/@earendil-works/pi-tui/dist/index.js" node --test --test-name-pattern="HCD-146" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-146 TUI: Pi puede despachar collapse sin esperar a gh (9.195291ms)
      ✔ HCD-146: colapso y clic responden antes y después de obtener datos (0.408875ms)
      ✔ HCD-146: una consulta en cola no anuncia un resultado anticipado (0.123459ms)
      ✔ HCD-146: no avisar tras ocultar con consulta pendiente (0.091292ms)
      ✔ HCD-146: no avisar tras clear con consulta pendiente (0.0905ms)
      ✔ HCD-146: no avisar tras session_start con consulta pendiente (0.085291ms)
      ✔ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.067291ms)
      ✔ HCD-146: pi-tui real cubre celdas Unicode incluso tras resets ANSI (1.111625ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 148.486541
- 2026-12-19 10:04 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.112292ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.637084ms)
      ✔ tool_view: crea preferencias privadas (0.797833ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.13025ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.125542ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.458917ms)
      ✔ single-tag byte-exact snapshot ignores working tree (137.11725ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (261.929666ms)
      ℹ tests 192
      ℹ suites 0
      ℹ pass 190
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 2489.117458
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	4.769s
      ok  	pi-gomemory/pkg/installer	72.326s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 01d8ab0b2860.
