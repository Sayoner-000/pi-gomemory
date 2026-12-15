# Riel láser de progreso bajo la ruta HCD del pie de Pi

ID: HCD-133
Tipo: evolution
Carril: fast
Motivo: Evolución visual acotada: la persona ya eligió la variante Riel de una fila, su avance animado, el contraste por tema y quitar la píldora /hcd; sin cambios de protocolo ni de datos

## Intención
Mostrar el avance de la unidad HCD activa con el láser de la cabecera (estela, haz de sextante y cabeza █) en una fila bajo la ruta de cápsulas del pie, con la cabeza bajo la etapa activa y animada al cambiar de etapa, legible en todos los temas soportados por pi-gomemory, y retirar la píldora /hcd de la ruta porque la ceremonia siempre empieza en define


## Alcance
Incluido: (1) `renderHcdRoute` deja de pintar la píldora `/hcd`: la ruta empieza en la primera etapa del carril (`define`), en todas sus formas (completa, abreviada, con elipsis y solo la etapa activa). (2) Una fila de riel láser bajo la ruta, solo cuando hay unidad activa con etapa conocida: estela de puntos, haz de sextante de fila media y cabeza `█` con los mismos glifos y la misma mezcla de color que `renderLaserRow`/`laserCells` de la cabecera; la cabeza queda bajo el centro de la cápsula activa, cada etapa pendiente lleva una marca `·` y al cerrar el haz llega hasta la última etapa. El riel mide lo mismo que la ruta que se muestra y se alinea columna a columna con ella; si la ruta cae a una forma abreviada o sin cápsulas, el riel se calcula sobre esa forma, y si no hay columnas suficientes no se dibuja. (3) Avance animado: cuando cambia la etapa publicada por el motor, la cabeza recorre las celdas hasta su nueva posición en pasos cortos y se detiene; con `GOMEMORY_NO_MOTION`, `GOMEMORY_REDUCED_MOTION` o `--no-motion` salta directa a su sitio. (4) Contraste en los 9 temas integrados (`PalettePresets`: gomemory, claude, tokyo, nord, catppuccin, rosepine, dracula, obsidian, emerald): haz y cabeza se toman de los tokens `accent` y `text` del tema activo y las marcas pendientes de `dim`, y una prueba comprueba para cada paleta haz ≥ 3:1 y marcas ≥ 3:1 sobre `abismo`; la estela es decorativa. Con `NO_COLOR` quedan los glifos sin tinta. (5) `layoutFooterRows` coloca el riel justo debajo de la ruta y antes del aire de sección; las pruebas de humo hcd111 y hcd116 se adaptan y la comprobación final se hace en Pi real.
Excluido: la mascota gota (queda como PoC en el lienzo); cambios en la cabecera o en `renderLaserRow`; la vista previa de temas del instalador (`RenderPiPreview`), que no dibuja la ruta; el protocolo HCD y el motor `mem hcd`; deducir progreso de la actividad del agente (solo cuenta la etapa del motor, como fijó HCD-116); la cápsula de actividad del modelo, que conserva su sitio junto a la ruta.

Decisión anterior que cambia: HCD-111 dejó fuera «cambiar las dos filas del pie». El riel añade una fila solo mientras hay unidad activa, porque la persona eligió la variante Riel (una fila) frente a Conectores (cero filas) tras comparar ambas en la PoC. Sin unidad, el pie conserva sus filas actuales. HCD-116 (tarea 5) añadió la píldora `/hcd` como inicio de la ruta; se retira porque toda ceremonia empieza en `define` y el riel ya marca dónde empieza el recorrido.

## ¿Qué pasa si no lo hacemos?
El progreso de la unidad se sigue leyendo solo por los glifos ✓ ● ○ dentro de cápsulas del mismo tamaño: no se ve de un vistazo cuánto falta, la píldora `/hcd` gasta columnas sin aportar información (toda ceremonia empieza en `define`) y el pie no comparte el motivo visual del láser que ya usa la cabecera.

## Alternativa más barata
Variante Conectores: sustituir las flechas `→` por tramos de láser, sin fila extra. Es más barata en filas y la recomendó el agente, pero la persona prefirió el riel por cómo se lee el avance. Quitar solo la píldora `/hcd` es aún más barato, pero no muestra el progreso.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Retirar la píldora `/hcd` de todas las formas de `renderHcdRoute` en `extensions/gomemory-status.ts` → `node --test --test-name-pattern='ruta HCD: carril' tests/gomemory-hcd116-footer.test.mjs`
- [x] 2. Exponer la geometría de la ruta mostrada (columna inicial y ancho de cada cápsula visible y de la activa) en `extensions/gomemory-status.ts` → `node --test --test-name-pattern='riel: geometría' tests/gomemory-hcd133-rail.test.mjs`
- [x] 3. Renderizar la fila del riel (estela, haz, cabeza bajo la activa, `·` por etapa pendiente, mismo ancho que la ruta) con los glifos del láser de `extensions/gomemory-banner.ts` → `node --test --test-name-pattern='riel: dibujo' tests/gomemory-hcd133-rail.test.mjs`
- [x] 4. Pintar el riel con los tokens `accent`, `text` y `dim` del tema activo y dejarlo sin tinta con `NO_COLOR` → `node --test --test-name-pattern='riel: color' tests/gomemory-hcd133-rail.test.mjs`
- [x] 5. Calcular el paso de la cabeza hacia su destino y el salto directo con movimiento reducido → `node --test --test-name-pattern='riel: avance' tests/gomemory-hcd133-rail.test.mjs`
- [x] 6. Insertar el riel bajo la ruta en `layoutFooterRows` antes del aire de sección → `node --test --test-name-pattern='riel: filas del pie' tests/gomemory-hcd133-rail.test.mjs`
- [x] 7. Comprobar el contraste del haz, la cabeza y las marcas en las 9 paletas de `pkg/installer/palettes.go` → `go test ./pkg/installer -run '^TestHCD133LaserRailContrast$'` (sin rojo propio: es una guarda; las 9 paletas ya cumplen `dim` ≥ 3:1 desde HCD-101 y el riel no cambia colores)
- [x] 8. Conectar el riel y su temporizador de avance al pie real (render, cambio de etapa y `dispose`) en `extensions/gomemory-status.ts` y validar en Pi con `tests/fixtures/hcd116-pi-smoke.ts` → observación en Pi real aislado (tmux, 110 y 60 columnas): el riel aparece bajo la ruta sin `/hcd`, la cabeza recorre las celdas tras `/smokestage verify` y desaparece tras `/smokestage closed`. Sin rojo propio: comprobación de integración.
- [x] 9. Regresión de TUI y Go → `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd133-rail.test.mjs tests/gomemory-status.test.mjs tests/gomemory-banner.test.mjs && go vet ./... && go test ./...` (regresión final, sin rojo propio).

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-15 07:13 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='ruta HCD: carril' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
      test at tests/gomemory-hcd116-footer.test.mjs:60:1
      ✖ ruta HCD: carril, avance, retroceso y ancho (15.882917ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + '/hcd → ✓ define → ✓ tasks → ● implement → ○ verify → ○ close'
        - '✓ define → ✓ tasks → ● implement → ○ verify → ○ close'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd116-footer.test.mjs:63:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '/hcd → ✓ define → ✓ tasks → ● implement → ○ verify → ○ close',
          expected: '✓ define → ✓ tasks → ● implement → ○ verify → ○ close',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-15 07:13 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='ruta HCD: carril' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
      test at tests/gomemory-hcd116-footer.test.mjs:60:1
      ✖ ruta HCD: carril, avance, retroceso y ancho (15.286667ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + '/hcd → ✓ define → ✓ tasks → ● implement → ○ verify → ○ close'
        - '✓ define → ✓ tasks → ● implement → ○ verify → ○ close'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd116-footer.test.mjs:63:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '/hcd → ✓ define → ✓ tasks → ● implement → ○ verify → ○ close',
          expected: '✓ define → ✓ tasks → ● implement → ○ verify → ○ close',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-15 07:14 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='ruta HCD: carril' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ✔ ruta HCD: carril, avance, retroceso y ancho (17.690625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 298.521
- 2026-12-15 07:14 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern='riel: geometría' tests/gomemory-hcd133-rail.test.mjs` (salida 1)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 285.39425
      ✖ failing tests:
      test at tests/gomemory-hcd133-rail.test.mjs:25:1
      ✖ riel: geometría de la ruta mostrada (0.633791ms)
        TypeError [Error]: status.hcdRouteLayout is not a function
            at layout (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:26:54)
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:27:15)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-15 07:14 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='riel: geometría' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: geometría de la ruta mostrada (17.889542ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 301.540583
- 2026-12-15 07:15 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='riel: dibujo' tests/gomemory-hcd133-rail.test.mjs` (salida 1)
      ✖ riel: dibujo de estela, haz, cabeza y etapas pendientes (15.8565ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 326.4925
      ✖ failing tests:
      test at tests/gomemory-hcd133-rail.test.mjs:27:1
      ✖ riel: dibujo de estela, haz, cabeza y etapas pendientes (15.8565ms)
        TypeError [Error]: status.hcdRailTarget is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:29:24)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-15 07:15 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='riel: dibujo' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: dibujo de estela, haz, cabeza y etapas pendientes (16.094ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 306.840417
- 2026-12-15 07:15 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern='riel: color' tests/gomemory-hcd133-rail.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-hcd133-rail.test.mjs:62:1
      ✖ riel: color del tema activo y sin tinta con NO_COLOR (17.958125ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /<accent>🬋+<\/accent>/. Input:
        '<dim>🬃 🬃 🬃🬃🬃🬃</dim><accent>🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋</accent><text>█</text>            <dim>·</dim>         <dim>·</dim>'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:77:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '<dim>🬃 🬃 🬃🬃🬃🬃</dim><accent>🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋🬋</accent><text>█</text>            <dim>·</dim>         <dim>·</dim>',
          expected: /<accent>🬋+<\/accent>/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-15 07:15 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern='riel: color' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: color del tema activo y sin tinta con NO_COLOR (15.658625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 296.615
- 2026-12-15 07:16 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern='riel: avance' tests/gomemory-hcd133-rail.test.mjs` (salida 1)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 297.625292
      ✖ failing tests:
      test at tests/gomemory-hcd133-rail.test.mjs:86:1
      ✖ riel: avance por celdas y salto con movimiento reducido (0.817208ms)
        TypeError [Error]: status.stepRailHead is not a function
            at walk (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:90:72)
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:95:16)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-15 07:16 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern='riel: avance' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: avance por celdas y salto con movimiento reducido (0.902333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 307.408792
- 2026-12-15 07:16 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern='riel: filas del pie' tests/gomemory-hcd133-rail.test.mjs` (salida 1)
            ' ruta',
        -   ' riel',
            '',
            ' mem',
            '',
            ' proyecto'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd133-rail.test.mjs:121:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' ruta', '', ' mem', '', ' proyecto' ],
          expected: [ ' ruta', ' riel', '', ' mem', '', ' proyecto' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-15 07:16 -05:00 · tarea 6 · verde · caducada · `node --test --test-name-pattern='riel: filas del pie' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: filas del pie bajo la ruta y antes del aire de sección (1.109042ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 285.574292
- 2026-12-15 07:17 -05:00 · tarea 7 · verde · caducada · `go test ./pkg/installer -run '^TestHCD133LaserRailContrast$' -v` (salida 0)
      === RUN   TestHCD133LaserRailContrast
      --- PASS: TestHCD133LaserRailContrast (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.668s
- 2026-12-15 07:19 -05:00 · tarea 8 · manual · caducada
      Pi real aislado (HOME y tmux desechables, tema gomemory, glifos unicode, fixture tests/fixtures/hcd116-pi-smoke.ts, carril full). 110 columnas: ruta '✓ define → … ● implement → ○ verify → ○ close' sin /hcd; riel debajo con estela, haz y cabeza; medido por columnas: cabeza en 72 = centro de '● implement', marcas · en 87 y 99 = centros de verify y close. Tras /smokestage verify la captura a 80 ms muestra la cabeza a medio camino y en reposo queda bajo verify con una sola marca bajo close. Tras /smokestage closed desaparecen ruta y riel y el pie vuelve a 2 filas. 60 columnas: la ruta cae a '… → ● implement → …' y el riel se ajusta a esa forma (cabeza bajo la cápsula visible); al pasar a verify la forma cambia y la cabeza salta. Límite observado: en la forma con elipsis el riel no transmite cuánto falta.
- 2026-12-15 07:19 -05:00 · tarea 9 · falló · caducada · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd133-rail.test.mjs tests/gomemory-status.test.mjs tests/gomemory-banner.test.mjs && go vet ./... && go test ./...` (salida 1)
              Error [ERR_MODULE_NOT_FOUND]: Cannot find module '/private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD022StatusNoEmoji2753182248/001/gomemory-banner.ts' imported from /private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD022StatusNoEmoji2753182248/001/gomemory-status.ts
                  at finalizeResolution (node:internal/modules/esm/resolve:241:11)
                  at moduleResolve (node:internal/modules/esm/resolve:846:10)
                  at defaultResolve (node:internal/modules/esm/resolve:973:11)
                  at #cachedDefaultResolve (node:internal/modules/esm/loader:756:20)
                  at #resolveAndMaybeBlockOnLoaderThread (node:internal/modules/esm/loader:776:38)
                  at ModuleLoader.resolveSync (node:internal/modules/esm/loader:814:56)
                  at ModuleLoader.getOrCreateModuleJob (node:internal/modules/esm/loader:655:27)
                  at ModuleJobSync.syncLink (node:internal/modules/esm/module_job:328:33)
                  at ModuleJobSync.link (node:internal/modules/esm/module_job:626:17)
                  at new ModuleJobSync (node:internal/modules/esm/module_job:616:26) {
                code: 'ERR_MODULE_NOT_FOUND',
                url: 'file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD022StatusNoEmoji2753182248/001/gomemory-banner.ts'
              }
              Node.js v26.15.0
      FAIL
      FAIL	pi-gomemory/pkg/installer	113.396s
      ok  	pi-gomemory/pkg/tui	(cached)
      FAIL
- 2026-12-15 07:24 -05:00 · tarea 9 · verde · vigente · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd133-rail.test.mjs tests/gomemory-status.test.mjs tests/gomemory-banner.test.mjs && go vet ./... && go test ./...` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (18.427834ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (1.153417ms)
      ✔ respuesta del asistente: el texto base usa `text` del tema, no el fg de la terminal (0.309333ms)
      ✔ HCD-104 thinking render: sin cursiva, jerarquía por tema, guía │ col 1, ancho dinámico y modo documento (1.042667ms)
      ✔ HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles (0.173167ms)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (115.916292ms)
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (188.907875ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.818584ms)
      ✔ HCD-131 /componentes: muestra errores de sonda, estado actualizable, guía para pi-gomemory y refresca el aviso tras sync (0.99525ms)
      ℹ tests 37
      ℹ suites 0
      ℹ pass 37
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 798.524167
      ok  	pi-gomemory	(cached)
      ok  	pi-gomemory/pkg/installer	116.371s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-15 07:26 -05:00 · tarea 8 · manual · vigente
      Re-observado con el código final (tras el ajuste del harness Go): Pi real aislado a 110 columnas, carril full con tests/fixtures/hcd116-pi-smoke.ts. Ruta sin /hcd; riel debajo con estela, haz y cabeza en la columna del centro de '● implement' y marcas · bajo verify y close. Tras /smokestage verify la captura intermedia muestra la cabeza en marcha y en reposo queda bajo verify con una marca bajo close; tras /smokestage closed desaparecen ruta y riel. Mismo resultado que la observación anterior a 60 columnas (forma con elipsis, cabeza bajo la cápsula visible).
- 2026-12-15 07:26 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern='ruta HCD: carril' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ✔ ruta HCD: carril, avance, retroceso y ancho (18.872917ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 311.040208
- 2026-12-15 07:26 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern='riel: geometría' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: geometría de la ruta mostrada (17.613708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 284.180875
- 2026-12-15 07:26 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern='riel: dibujo' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: dibujo de estela, haz, cabeza y etapas pendientes (15.6915ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 285.690334
- 2026-12-15 07:26 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern='riel: color' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: color del tema activo y sin tinta con NO_COLOR (15.447709ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 284.179459
- 2026-12-15 07:26 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern='riel: avance' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: avance por celdas y salto con movimiento reducido (0.977708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 273.669792
- 2026-12-15 07:26 -05:00 · tarea 6 · verde · vigente · `node --test --test-name-pattern='riel: filas del pie' tests/gomemory-hcd133-rail.test.mjs` (salida 0)
      ✔ riel: filas del pie bajo la ruta y antes del aire de sección (1.222792ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 275.418084
- 2026-12-15 07:26 -05:00 · tarea 7 · verde · vigente · `go test ./pkg/installer -run '^TestHCD133LaserRailContrast$' -v` (salida 0)
      === RUN   TestHCD133LaserRailContrast
      --- PASS: TestHCD133LaserRailContrast (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.277s

## Siguiente
Cerrada con aprobación sobre la revisión 21eab37dde76.
