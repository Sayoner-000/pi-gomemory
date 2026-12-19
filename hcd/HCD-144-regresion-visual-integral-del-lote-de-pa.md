# Regresión visual integral del lote de paneles

ID: HCD-144
Tipo: technical
Carril: fast
Motivo: Pruebas acotadas sin rediseño ni cambios productivos

## Intención
Proteger HCD-141 a HCD-143 con capturas deterministas, compatibilidad de terminal y regresión integral


## Alcance
Incluido: pruebas sin red de vistas en tests/, comparación con 51d0b62 y validación de Pi en tmux. Estado inicial, compacto, dimensiones, Unicode, temas, movimiento reducido y regresión.
Excluido: alterar componentes, temas, configuración del usuario o publicar.

## ¿Qué pasa si no lo hacemos?
Un cambio de ancho, texto o estado podría volver a ocultar el panel o recortar información sin ser detectado.

## Alternativa más barata
Solo capturas manuales no protegen cambios posteriores. Usamos pruebas de vistas con reloj y datos controlados y una comparación con la base anterior al lote. Constitución no aplicable; HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Registrar vistas deterministas de cabecera, publicación, tareas y pie en tests/ → node --test --test-name-pattern="HCD-144" tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs
- [x] 2. Verificar temas y glifos en themes/ y extensions/ (sin rojo: contrato existente) → git diff --exit-code 51d0b62 -- themes extensions/lib/gomemory-render.ts extensions/gomemory-glyphs.ts extensions/gomemory-herdr-theme.ts && node --test tests/gomemory-hcd101-visual.test.mjs tests/gomemory-hcd106-theme-surface.test.mjs tests/gomemory-hcd115-theme.test.mjs tests/gomemory-hcd134-capsules.test.mjs tests/gomemory-glyphs.test.mjs
- [x] 3. Comparar las vistas instaladas y locales en Pi real con tests/ de interacción (sin rojo: observación manual) → capturas tmux y medidas de ancho en pi-tui
- [x] 4. Validar el lote en tests/ (sin rojo: regresión final) → node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 09:14 -05:00 · tarea 1 · rojo observado · caducada · `set -e; d=$(mktemp -d); git archive 51d0b62 extensions config themes | tar -x -C "$d"; mkdir "$d/tests"; cp tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs "$d/tests/"; cd "$d"; node --test --test-name-pattern="HCD-144" tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs` (salida 1)
          [
            '   ├─ ✓ Read a.ts 20ms',
            '   ├─ ✓ Read a.ts 20ms',
        +   '   └─ 2 calls · 2 lines output · click to collapse'
        -   '   └─ 2 llamadas · 2 líneas · clic para colapsar'
          ]
            at TestContext.<anonymous> (file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.cGA8vk5pdZ/tests/gomemory-tasks.test.mjs:47:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ '   ├─ ✓ Read a.ts 20ms', '   ├─ ✓ Read a.ts 20ms', '   └─ 2 calls · 2 lines output · click to collapse' ],
          expected: [ '   ├─ ✓ Read a.ts 20ms', '   ├─ ✓ Read a.ts 20ms', '   └─ 2 llamadas · 2 líneas · clic para colapsar' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-19 09:14 -05:00 · tarea 1 · falló · caducada · `node --test --test-name-pattern="HCD-144" tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:44:1
      ✖ HCD-144: pie recupera la rama completa al ampliar y conserva el plan (1.150458ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'pi-gomemory · fix/publish-immedia…  plan off'
        - 'pi-gomemory · fix/publish-immediate plan off'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:49:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'pi-gomemory · fix/publish-immedia…  plan off',
          expected: 'pi-gomemory · fix/publish-immediate plan off',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-19 09:14 -05:00 · tarea 2 · verde · caducada · `git diff --exit-code 51d0b62 -- themes extensions/lib/gomemory-render.ts extensions/gomemory-glyphs.ts extensions/gomemory-herdr-theme.ts && node --test tests/gomemory-hcd101-visual.test.mjs tests/gomemory-hcd106-theme-surface.test.mjs tests/gomemory-hcd115-theme.test.mjs tests/gomemory-hcd134-capsules.test.mjs tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ HCD-101 input: la sugerencia fantasma usa muted en cursiva, no dim (0.3985ms)
      ✔ HCD-101 portada: con tema usa sus tokens y ningún RGB fijo (0.360959ms)
      ✔ HCD-101 thinking en curso: conector ╰ y recorte por columnas (0.516334ms)
      ✔ HCD-101 thinking reanudado: sin «Pensó durante 1ms» (0.293167ms)
      ✔ HCD-101 thinking: el spinner se detiene cuando empieza la respuesta (0.160625ms)
      ✔ HCD-104 thinking documento: con tema usa solo tokens del tema, sin RGB fijos ni cursivas (0.341584ms)
      ✔ HCD-106 Task 1: paintSurface y themeFingerprint compartidos, y overlays /context y Socrática con superficie (1.898208ms)
      ✔ HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior (0.501292ms)
      ✔ HCD-106 Task 3: diffCache se invalida al cambiar de tema y setWorkingIndicator se refresca en turn_start (1.346916ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (5.145916ms)
      ✔ ruta HCD: cápsula activa con accent aclarado y texto del fondo en negrita (7.648416ms)
      ✔ ruta HCD: una fila con la etapa activa incluso en formato compacto (4.242083ms)
      ℹ tests 14
      ℹ suites 0
      ℹ pass 14
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 212.188291
- 2026-12-19 09:14 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="HCD-144" tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-144: tarjeta compacta en el espacio libre de 100 columnas (0.865583ms)
      ✔ HCD-144: publicación sin movimiento conserva estado y acción sin depender del color (1.264083ms)
      ✔ HCD-144: pie recupera la rama completa al ampliar y conserva el plan (0.779292ms)
      ✔ HCD-144: actividad de tarea con reloj fijo y resumen en plural (1.147333ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 140.921375
- 2026-12-19 09:16 -05:00 · tarea 3 · manual · caducada
      Pi 1.10 y tmux: base 51d0b62 a 120 tapa marco; lote con 17 extensiones cargadas explícitamente y MCP integrado desactivado: marco intacto en 120→80→56→140→100→120. Sidebar min y ocultar, publish status, collapse y expand con datos y clear correctos. Durante la carga collapse mantiene el aviso hasta la respuesta. NO_COLOR=1 TERM=dumb arranca a 80. pi-tui real: 64 medidas de pie Unicode y 6 combinaciones de widget con temas simulados claro y oscuro. Sin verificar BiDi visual o ratón físico.
- 2026-12-19 09:16 -05:00 · tarea 4 · falló · caducada · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 1)
          hcd054_test.go:150: node falló: exit status 1
              node:internal/modules/run_main:111
                  triggerUncaughtException(
                  ^
              AssertionError [ERR_ASSERTION]: debe renderizar línea click to show more: ["   HCD-054 · feature · paso implement · ━━━━━─────  1/2 · 50 %                                                         ","    ● 1. Primera tarea                                                                                                  ","    ● 2. Segunda tarea · en curso                                                                                       ","     ├─ ✓ Read extensions/gomemory-tdd.ts (offset=20, limit=20) 0ms                                                     ","     ├─ ✓ Read extensions/gomemory-tdd.ts (offset=30, limit=20) 1ms                                                     ","     ├─ ✓ Read extensions/gomemory-tdd.ts (offset=40, limit=20) 0ms                                                     ","     ├─ ✓ Read extensions/gomemory-tdd.ts (offset=50, limit=20) 0ms                                                     ","     ├─ ✓ Read extensions/gomemory-tdd.ts (offset=60, limit=20) 0ms                                                     ","     └─ 6 llamadas · 12 líneas · clic para ver más                                                                      "]
                  at file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD054WidgetInteraction4107982974/001/test.mjs:60:8 {
                generatedMessage: false,
                code: 'ERR_ASSERTION',
                actual: false,
                expected: true,
                operator: '==',
                diff: 'simple'
              }
              Node.js v26.15.0
      FAIL
      FAIL	pi-gomemory/pkg/installer	68.291s
      ok  	pi-gomemory/pkg/tui	(cached)
      FAIL
- 2026-12-19 09:17 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (0.956166ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.5885ms)
      ✔ tool_view: crea preferencias privadas (1.044334ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.271125ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.914167ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.770292ms)
      ✔ single-tag byte-exact snapshot ignores working tree (127.00725ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (239.430334ms)
      ℹ tests 183
      ℹ suites 0
      ℹ pass 182
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1630.960667
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	(cached)
      ok  	pi-gomemory/pkg/installer	69.841s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-19 09:19 -05:00 · tarea 3 · manual · vigente
      Reobservado en Pi 1.10 y tmux tras ajustar solo el test Go: a 120 columnas v2.5.3 pierde el borde y el lote local con 17 extensiones explícitas lo conserva. A 80 aparecen rama, MCP 3 y plan, y a 150 ms se lee Consultando estado remoto. En la misma versión de los componentes se comprobó resize 120→80→56→140→100→120, sidebar min/ocultar, publish collapse/expand con datos y clear. En carga collapse conserva el aviso. Arranque con TERM=dumb y NO_COLOR a 80. 64 medidas Unicode y 6 casos de temas simulados con pi-tui. No se valida BiDi visual ni ratón físico.
- 2026-12-19 09:19 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-144" tests/gomemory-banner.test.mjs tests/gomemory-tasks.test.mjs tests/gomemory-status.test.mjs tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-144: tarjeta compacta en el espacio libre de 100 columnas (0.803458ms)
      ✔ HCD-144: publicación sin movimiento conserva estado y acción sin depender del color (2.1545ms)
      ✔ HCD-144: pie recupera la rama completa al ampliar y conserva el plan (0.795459ms)
      ✔ HCD-144: actividad de tarea con reloj fijo y resumen en plural (1.161583ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 124.234333
- 2026-12-19 09:19 -05:00 · tarea 2 · verde · vigente · `git diff --exit-code 51d0b62 -- themes extensions/lib/gomemory-render.ts extensions/gomemory-glyphs.ts extensions/gomemory-herdr-theme.ts && node --test tests/gomemory-hcd101-visual.test.mjs tests/gomemory-hcd106-theme-surface.test.mjs tests/gomemory-hcd115-theme.test.mjs tests/gomemory-hcd134-capsules.test.mjs tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ HCD-101 input: la sugerencia fantasma usa muted en cursiva, no dim (0.7845ms)
      ✔ HCD-101 portada: con tema usa sus tokens y ningún RGB fijo (0.719167ms)
      ✔ HCD-101 thinking en curso: conector ╰ y recorte por columnas (0.874041ms)
      ✔ HCD-101 thinking reanudado: sin «Pensó durante 1ms» (0.347042ms)
      ✔ HCD-101 thinking: el spinner se detiene cuando empieza la respuesta (0.192291ms)
      ✔ HCD-104 thinking documento: con tema usa solo tokens del tema, sin RGB fijos ni cursivas (0.453083ms)
      ✔ HCD-106 Task 1: paintSurface y themeFingerprint compartidos, y overlays /context y Socrática con superficie (1.301833ms)
      ✔ HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior (0.496458ms)
      ✔ HCD-106 Task 3: diffCache se invalida al cambiar de tema y setWorkingIndicator se refresca en turn_start (0.962792ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (3.874958ms)
      ✔ ruta HCD: cápsula activa con accent aclarado y texto del fondo en negrita (8.269416ms)
      ✔ ruta HCD: una fila con la etapa activa incluso en formato compacto (4.35625ms)
      ℹ tests 14
      ℹ suites 0
      ℹ pass 14
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 208.67325

## Siguiente
Cerrada con aprobación sobre la revisión c0a722fb7b80.
