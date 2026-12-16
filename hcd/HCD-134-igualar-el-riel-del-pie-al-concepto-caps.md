# Igualar el riel del pie al concepto: cápsula activa visible y latido de la cabeza

ID: HCD-134
Tipo: evolution
Carril: fast
Motivo: Evolución acotada del riel de HCD-133 con decisiones ya tomadas por la persona (accent +15 % de text, latido de 8 tonos con mínimo 0,7, sin contador); sin decisiones interdependientes abiertas

## Intención
Que la etapa activa de la ruta HCD del pie destaque como en el concepto «Riel · 1 fila» en los 9 temas y que la cabeza del riel lata mientras haya una unidad activa


Antecedentes: HCD-133 (cerrada, 21eab37dde76; en main 9c2c703) añadió el riel láser bajo la ruta y retiró la píldora `/hcd` a propósito; el contador `n/total` quedó fuera. Esta unidad no revierte ninguna de las dos decisiones.

Referencia medida (artefacto «Láser de progreso en la ruta HCD», variante «Riel · 1 fila», DOM/CSS leído con playwright-cli; memoria 1070):
- Cápsula activa: fondo `#22e3f7` (accent), texto `#061328` (fondo de la terminal), negrita. Hecha: fondo `#132e4c`, texto `#5fe0bb`. Pendiente: fondo `#132e4c`, texto `#91a9c5`.
- Cabeza: `#c8f1fe` = mezcla text 85 % + accent 15 %, igual que `hot` en `renderLaserRow`. Animación `pulse`: opacidad 1 → 0,55 → 1, 1,4 s, ease-in-out, infinita.

Causa en el pie real: `footerCapsule` (extensions/gomemory-status.ts) pinta la cápsula `hcd` con `customMessageBg` / `customMessageLabel` (lila `#9d8cf0` sobre `#161540`), casi invisible sobre la terminal; `renderLaserRow` (extensions/gomemory-banner.ts) pinta la cabeza con un color fijo.

## Alcance
Incluido: (1) cápsula activa de la ruta HCD del pie con fondo = accent mezclado con un 15 % de `text` y texto = `scrollbarTrack` (fondo de la terminal del tema), en negrita; si ese texto no llega a 4,5:1 sobre el fondo, cae al extremo negro/blanco de `paintFooterCapsule`. (2) Latido de la cabeza del riel: 8 tonos, uno cada 175 ms (ciclo 1,4 s), con opacidad coseno entre 1 y 0,7 mezclando el color caliente de la cabeza con `scrollbarTrack`; tonos calculados del tema, no fijos. (3) Un solo temporizador para recorrido y latido; el latido solo corre con unidad HCD activa y cabeza en reposo, y se apaga al cerrar la unidad o el pie. (4) Cabeza fija con movimiento reducido (`railMotionReduced`), con NO_COLOR y con temas sin RGB legible (ruta de solo tokens). (5) Test Go sobre las 9 paletas integradas (patrón de `pkg/installer/hcd133_rail_contrast_test.go`): texto de la cápsula activa ≥ 7:1 sobre su fondo, fondo activo ≥ 5:1 frente a `selectedBg`, tono más tenue de la cabeza ≥ 3:1 sobre el fondo de la terminal. (6) Comprobación en Pi real con capturas de color (cápsula activa y al menos dos tonos distintos de la cabeza).
Excluido: contador `n/total` y píldora `/hcd` (decisión de HCD-133); latido del láser de la cabecera (`renderLaserRow` de la cabecera queda idéntico: el latido es un parámetro opcional que solo usa el riel); halo o sombra de la cabeza (no representable en terminal); cambios en las cápsulas hecha/pendiente, en la cápsula de marca ◆ y en las paletas o temas.

## ¿Qué pasa si no lo hacemos?
La etapa activa, que es la información principal de la ruta, se pierde visualmente: en el tema gomemory el lila sobre `#161540` apenas se distingue del fondo `#061328`, y en el resto de temas `customMessageBg` tampoco está pensado para destacar. El riel queda estático y no transmite que la unidad está en curso, a diferencia del concepto aprobado visualmente.

## Alternativa más barata
Usar el accent puro como en el concepto, sin aclarar, y sin latido. Se descarta en parte: el accent puro deja en claude 4,45:1 frente a las cápsulas vecinas y 6,05:1 de texto; con +15 % de `text` todos los temas llegan a ≥ 7,02:1 de texto y ≥ 5,17:1 frente a las vecinas (decisión de la persona). El latido se mantiene porque la persona lo pidió; su mínimo sube de 0,55 a 0,7 (decisión de la persona) para que la cabeza no se funda con el haz en el punto más tenue (con 0,55, claude baja a 1,23:1 frente al haz).


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Pintar la cápsula activa de la ruta con fondo = accent mezclado con un 15 % de `text`, texto `scrollbarTrack` en negrita y respaldo negro/blanco si no llega a 4,5:1, en `footerCapsule` de `extensions/gomemory-status.ts` → `node --test --test-name-pattern='riel134: cápsula activa' tests/gomemory-hcd134-rail.test.mjs`
- [x] 2. Calcular los 8 tonos del latido (opacidad coseno 1 → 0,7 → 1, mezcla del color caliente de la cabeza con `scrollbarTrack`) a partir del tema → `node --test --test-name-pattern='riel134: tonos' tests/gomemory-hcd134-rail.test.mjs`
- [x] 3. Aceptar en `renderLaserRow` de `extensions/gomemory-banner.ts` un tono opcional para la cabeza que la cabecera no usa → `node --test --test-name-pattern='riel134: tono de cabeza' tests/gomemory-hcd134-rail.test.mjs`
- [x] 4. Pintar en `renderHcdRail` la cabeza con el tono del latido y dejarla fija con NO_COLOR y con temas sin RGB legible → `node --test --test-name-pattern='riel134: latido en el riel' tests/gomemory-hcd134-rail.test.mjs`
- [x] 5. Decidir el siguiente paso del temporizador único (recorrido cada 28 ms, latido cada 175 ms solo con unidad activa y cabeza en reposo, parado sin unidad o con movimiento reducido) en una función pura de `extensions/gomemory-status.ts` → `node --test --test-name-pattern='riel134: temporizador' tests/gomemory-hcd134-rail.test.mjs`
- [x] 6. Comprobar en las 9 paletas de `pkg/installer/palettes.go` el texto activo ≥ 7:1, el fondo activo ≥ 5:1 frente a `selectedBg` y el tono más tenue de la cabeza ≥ 3:1 frente al fondo → `go test ./pkg/installer -run '^TestHCD134ActiveCapsuleAndPulseContrast$'` (guarda sin rojo propio si las paletas ya cumplen con la fórmula nueva)
- [x] 7. Conectar el temporizador único al pie real (inicio con unidad activa, parada al cerrar la unidad y en `dispose`) en `extensions/gomemory-status.ts` y validarlo en Pi real aislado con `tests/fixtures/hcd116-pi-smoke.ts` → observación con capturas de color (tmux, 110 columnas): cápsula activa con el fondo aclarado, al menos dos tonos distintos de la cabeza en capturas separadas, cabeza fija con `--no-motion` y sin riel tras `/smokestage closed`. Sin rojo propio: comprobación de integración.
- [x] 8. Regresión de TUI y Go → `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd133-rail.test.mjs tests/gomemory-hcd134-rail.test.mjs tests/gomemory-status.test.mjs tests/gomemory-banner.test.mjs && go vet ./... && go test ./...` (regresión final, sin rojo propio).

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-15 19:21 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='riel134: cápsula activa' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 192.047583
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:47:1
      ✖ riel134: cápsula activa con accent aclarado y texto del fondo en negrita (8.850958ms)
        AssertionError [ERR_ASSERTION]: "\u001b[48;2;19;46;76m\u001b[38;2;34;227;247m\u001b[1m ✓ define \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;34;227;247m\u001b[1m ✓ tasks \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;22;21;64m\u001b[38;2;157;140;240m\u001b[1m ● implement \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;145;169;197m\u001b[1m ○ verify \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;145;169;197m\u001b[1m ○ close \u001b[0m"
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:51:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-15 19:21 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='riel134: cápsula activa' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 163.159333
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:47:1
      ✖ riel134: cápsula activa con accent aclarado y texto del fondo en negrita (8.371417ms)
        AssertionError [ERR_ASSERTION]: "\u001b[48;2;19;46;76m\u001b[38;2;34;227;247m\u001b[1m ✓ define \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;34;227;247m\u001b[1m ✓ tasks \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;22;21;64m\u001b[38;2;157;140;240m\u001b[1m ● implement \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;145;169;197m\u001b[1m ○ verify \u001b[0m\u001b[38;2;99;120;151m → \u001b[0m\u001b[48;2;19;46;76m\u001b[38;2;145;169;197m\u001b[1m ○ close \u001b[0m"
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:51:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-15 19:21 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='riel134: cápsula activa' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: cápsula activa con accent aclarado y texto del fondo en negrita (8.5615ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 176.587375
- 2026-12-15 19:21 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern='riel134: tonos' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:62:1
      ✖ riel134: tonos del latido entre 1 y 0,7 desde el color caliente de la cabeza (1.48025ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        undefined !== 8
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:63:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: undefined,
          expected: 8,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-15 19:22 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='riel134: tonos' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: tonos del latido entre 1 y 0,7 desde el color caliente de la cabeza (1.306833ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 156.636208
- 2026-12-15 19:22 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='riel134: tono de cabeza' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 155.135
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:78:1
      ✖ riel134: tono de cabeza opcional en renderLaserRow sin cambiar la cabecera (0.870208ms)
        AssertionError [ERR_ASSERTION]: "\u001b[38;2;12;61;81m🬃\u001b[0m \u001b[38;2;23;144;164m🬃\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[1;38;2;67;230;248m🬋\u001b[0m\u001b[1;38;2;100;233;250m🬋\u001b[0m\u001b[1;38;2;200;241;254m█\u001b[0m"
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:83:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-15 19:22 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='riel134: tono de cabeza' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: tono de cabeza opcional en renderLaserRow sin cambiar la cabecera (0.769792ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 159.78675
- 2026-12-15 19:22 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern='riel134: latido en el riel' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 159.31925
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:90:1
      ✖ riel134: latido en el riel, fijo sin color y en temas sin RGB (8.900917ms)
        AssertionError [ERR_ASSERTION]: "\u001b[38;2;12;61;81m🬃\u001b[0m \u001b[38;2;15;88;109m🬃\u001b[0m \u001b[38;2;19;116;137m🬃\u001b[0m\u001b[38;2;21;130;150m🬃\u001b[0m\u001b[38;2;23;144;164m🬃\u001b[0m\u001b[38;2;25;158;178m🬃\u001b[0m\u001b[38;2;27;172;192m🬃\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[38;2;34;227;247m🬋\u001b[0m\u001b[1;38;2;67;230;248m🬋\u001b[0m\u001b[1;38;2;100;233;250m🬋\u001b[0m\u001b[1;38;2;200;241;254m█\u001b[0m              \u001b[38;2;99;120;151m·\u001b[0m           \u001b[38;2;99;120;151m·\u001b[0m"
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:94:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-15 19:22 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern='riel134: latido en el riel' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: latido en el riel, fijo sin color y en temas sin RGB (8.912666ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 170.763375
- 2026-12-15 19:22 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern='riel134: temporizador' tests/gomemory-hcd134-rail.test.mjs` (salida 1)
      ✖ riel134: temporizador único de recorrido y latido (0.476875ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 151.656916
      ✖ failing tests:
      test at tests/gomemory-hcd134-rail.test.mjs:101:1
      ✖ riel134: temporizador único de recorrido y latido (0.476875ms)
        TypeError [Error]: railTimerDelay is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd134-rail.test.mjs:104:15)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-15 19:22 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern='riel134: temporizador' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: temporizador único de recorrido y latido (0.3435ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 153.204
- 2026-12-15 19:22 -05:00 · tarea 6 · verde · caducada · `go test ./pkg/installer -run '^TestHCD134ActiveCapsuleAndPulseContrast$' -v` (salida 0)
      === RUN   TestHCD134ActiveCapsuleAndPulseContrast
      --- PASS: TestHCD134ActiveCapsuleAndPulseContrast (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.330s
- 2026-12-15 19:24 -05:00 · tarea 7 · manual · vigente
      Pi real aislado (HOME y tmux desechables, 110 columnas, glifos unicode, fixture tests/fixtures/hcd116-pi-smoke.ts, carril full; script /tmp/hcd134-smoke.sh con capture-pane -e). Cápsula activa '● implement' con SGR exacto: gomemory fondo 48;2;63;230;248 (#3fe6f8 = accent + 15 % text) y texto 38;2;10;26;48 (scrollbarTrack #0a1a30 de themes/gomemory.json) en negrita; claude fondo 227;140;115 texto 26;23;21; tokyo fondo 133;168;247 texto 26;27;38. Latido: 10 capturas cada 90 ms dan 4 tonos distintos de la cabeza en cada tema (gomemory 200;241;254 → 192;232;245 → 172;209;223 → 151;186;201; claude 242;221;210 → 187;170;162; tokyo 182;196;245 → 142;153;192). Con GOMEMORY_NO_MOTION=1 las 10 capturas dan el mismo tono pleno 200;241;254 (cabeza fija). Con NO_COLOR=1 el riel sale sin SGR (cabeza █ sin tinta). Tras /smokestage closed desaparecen ruta y riel en las 4 ejecuciones con color. La parada del temporizador al cerrar o en dispose se apoya en railTimerDelay (null sin destino) y stopRail en dispose; no es observable desde la captura.
- 2026-12-15 19:24 -05:00 · tarea 8 · verde · vigente · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd133-rail.test.mjs tests/gomemory-hcd134-rail.test.mjs tests/gomemory-status.test.mjs tests/gomemory-banner.test.mjs && go vet ./... && go test ./...` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (16.256708ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.702083ms)
      ✔ respuesta del asistente: el texto base usa `text` del tema, no el fg de la terminal (0.155625ms)
      ✔ HCD-104 thinking render: sin cursiva, jerarquía por tema, guía │ col 1, ancho dinámico y modo documento (0.46525ms)
      ✔ HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles (0.09475ms)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (114.348792ms)
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (187.968417ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.13425ms)
      ✔ HCD-131 /componentes: muestra errores de sonda, estado actualizable, guía para pi-gomemory y refresca el aviso tras sync (0.384167ms)
      ℹ tests 42
      ℹ suites 0
      ℹ pass 42
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 753.383125
      ok  	pi-gomemory	2.859s
      ok  	pi-gomemory/pkg/installer	106.977s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-15 19:26 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern='riel134: cápsula activa' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: cápsula activa con accent aclarado y texto del fondo en negrita (8.645959ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 174.246125
- 2026-12-15 19:26 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern='riel134: tonos' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: tonos del latido entre 1 y 0,7 desde el color caliente de la cabeza (0.908167ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 159.257625
- 2026-12-15 19:26 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern='riel134: tono de cabeza' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: tono de cabeza opcional en renderLaserRow sin cambiar la cabecera (0.7665ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 158.362625
- 2026-12-15 19:26 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern='riel134: latido en el riel' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: latido en el riel, fijo sin color y en temas sin RGB (9.028333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 161.298042
- 2026-12-15 19:26 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern='riel134: temporizador' tests/gomemory-hcd134-rail.test.mjs` (salida 0)
      ✔ riel134: temporizador único de recorrido y latido (0.3665ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 170.651291
- 2026-12-15 19:26 -05:00 · tarea 6 · verde · vigente · `go test ./pkg/installer -run '^TestHCD134ActiveCapsuleAndPulseContrast$' -v` (salida 0)
      === RUN   TestHCD134ActiveCapsuleAndPulseContrast
      --- PASS: TestHCD134ActiveCapsuleAndPulseContrast (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 2f87f693c4b2.
