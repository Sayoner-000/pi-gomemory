# Pulido visual de la TUI: colores del tema, contraste por paleta y glifos con cobertura de fuente

ID: HCD-101
Tipo: evolution
Carril: fast
Motivo: Evolución visual acotada; las decisiones de glifo conector y política de dim ya las tomó la persona

## Intención
Que todas las piezas visuales de pi-gomemory (input, pie, avances de herramientas y thinking, diffs, /context, Mermaid) usen los colores del tema activo, cumplan contraste en los 9 temas y solo usen glifos presentes en las 4 Nerd Fonts embebidas


## Contexto y evidencia
Auditoría `/impeccable polish` (modo Operate) sobre lo entregado en HCD-096 a HCD-099:

- **Contraste**: matriz de 9 paletas × 5 fondos (`abismo`, `panel`, `panel_hi`, `lila_bg`, `err_bg`). `dim` queda por debajo de 3:1 sobre `panel` (input, mensajes de usuario, herramientas) en los 9 temas, y también sobre `abismo` en tokyo (2.76), nord (2.84) y obsidian (2.88). `azur` (bordes, enlaces y *keywords* de sintaxis) queda en 3.38 en rosepine y 3.44 en dracula. `CheckPaletteContrast` solo mide contra `abismo` y no incluye `dim` ni `azur`.
- **Glifos frente a las TrueType embebidas** (`pkg/installer/fonts_assets/*.ttf.gz`, cmap leído con `fc-query`): `↳ ↻ ⇡ ⇣ ✎ ◔ ✗ ⚠ ▸ ⊘` no existen en JetBrainsMono o FiraCode Nerd Font, así que la terminal los toma de otra fuente, con ancho y línea base distintos.
- **Códigos ANSI**: `extensions/gomemory-diff.ts`, `extensions/gomemory-banner.ts` y `pkg/tui/style.go` usan RGB fijos de la paleta gomemory e ignoran el tema activo. `clipLine` elimina todos los colores al recortar, y `visibleWidth` en Go cuenta runas, de modo que el texto CJK descuadra el diff dividido.
- **Comportamiento**: el parche de herramientas anula los renderizadores propios (`socratica_questions`, `socratica_review`). Al reanudar una sesión, cada mensaje antiguo muestra «Pensó durante 1ms». El *spinner* del thinking sigue activo mientras ya se escribe la respuesta. `render-mermaid` lee `Go-->>Pi` como `Go-` + `->>`.

Decisiones de la persona (memoria de esta unidad): conector `╰` curvo para la salida de herramientas y del thinking; `dim` se ajusta a ≥3:1 en todos los fondos y queda solo para separadores y números de línea, mientras que pistas, duraciones y la sugerencia del input pasan a `muted` (≥4.5:1).

## Alcance
Incluido: ajustar `dim` y `azur` de las 9 paletas y de `themes/gomemory.json`, y ampliar la comprobación de contraste a todos los fondos; sustituir los glifos sin cobertura y añadir una prueba que lea el cmap de las 4 fuentes embebidas; pasar los colores del tema activo (`theme.getFgAnsi`) a los motores Go mediante un campo opcional `palette`; medir el ancho visible con anchura de Asia oriental; corregir las flechas de `sequenceDiagram`; pintar avances de herramientas, thinking, sugerencia del input y pie con tokens del tema; delegar en el render original cuando la herramienta tiene renderizador propio; omitir la duración del thinking en mensajes reanudados y detener su *spinner* cuando empieza la respuesta.
Excluido: los arreglos de HCD-100 (stdin de `pi.exec`, `edits[]` e imágenes nativas), cuyas tareas sobre `gomemory-diff.ts` y `gomemory-context-view.ts` esperan a que esa unidad cierre; los mensajes de la CLI del instalador (`doctor`, `deps`), que se ven con la fuente de la terminal de la persona; temas claros nuevos; los archivos instalados de Pi; la publicación.

## ¿Qué pasa si no lo hacemos?
Con cualquier tema distinto de gomemory, los avances, los diffs y `/context` siguen en cian y desentonan. El texto atenuado del input y de las pistas queda por debajo de 3:1 y cuesta leerlo. Los glifos sin cobertura se desalinean, y Socrática pierde su presentación propia en la conversación.

## Alternativa más barata
Subir solo `dim` en las paletas mejoraría la legibilidad, pero no arreglaría los colores fijos que ignoran el tema, los glifos de otra fuente ni los renderizadores de Socrática.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Ajustar `dim` y `azur` de las 9 paletas y de `themes/gomemory.json`, y ampliar `CheckPaletteContrast` a los 5 fondos (`dim` y `border` ≥3:1, roles de texto ≥4.5:1 sobre `abismo` y `panel`) → `go test ./pkg/installer -run TestHCD101PaletteContrast -count=1`
- [x] 2. Sustituir los glifos sin cobertura y añadir la prueba que lee el cmap de las 4 TrueType embebidas y recorre los glifos de `extensions/*.ts` y `pkg/tui/*.go` (salvo el juego `GLYPHS_UNICODE`) → `go test ./pkg/installer -run TestHCD101GlyphCoverage -count=1`
- [x] 3. Aceptar `palette` opcional en `render-context`, `render-diff` y `render-mermaid`, medir el ancho con anchura de Asia oriental y corregir las flechas `-->>`/`--x` de `sequenceDiagram` → `go test ./pkg/tui -run TestHCD101 -count=1`
- [x] 4. Pintar el pie, la sugerencia del input y el thinking con tokens del tema (`muted` para texto, `dim` solo para separadores), con conector `╰`, sin duración en mensajes reanudados y sin *spinner* tras empezar la respuesta → `node --test tests/gomemory-hcd101-visual.test.mjs`
- [x] 5. Tras cerrar HCD-100: pintar avances de herramientas y `/context` con tokens del tema y `palette` hacia Go, recortar conservando el color con `truncateToWidth` y delegar en el render original si la herramienta tiene renderizador propio → `node --test tests/gomemory-hcd101-tools.test.mjs`
- [x] 6. Verificar la regresión completa Go y Node → `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 07:09 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run "TestHCD101PaletteContrast|TestHCD101EmbeddedThemeMatchesPalette" -count=1` (salida 1)
          hcd101_test.go:23: paleta rosepine: dim #6e6a86 sobre lila_bg = 2.65:1 (< 3:1)
          hcd101_test.go:23: paleta rosepine: dim #6e6a86 sobre err_bg = 2.88:1 (< 3:1)
          hcd101_test.go:30: paleta rosepine: azur #31748f sobre abismo = 3.38:1 (< 4.5:1)
          hcd101_test.go:30: paleta rosepine: azur #31748f sobre panel = 2.91:1 (< 4.5:1)
          hcd101_test.go:23: paleta dracula: dim #6272a4 sobre panel_hi = 2.38:1 (< 3:1)
          hcd101_test.go:23: paleta dracula: dim #6272a4 sobre lila_bg = 2.90:1 (< 3:1)
          hcd101_test.go:30: paleta dracula: azur #6272a4 sobre abismo = 3.44:1 (< 4.5:1)
          hcd101_test.go:30: paleta dracula: azur #6272a4 sobre panel = 3.03:1 (< 4.5:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre abismo = 2.88:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre panel = 2.51:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre panel_hi = 2.13:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre lila_bg = 2.33:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre err_bg = 2.41:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre panel = 2.68:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre panel_hi = 2.15:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre lila_bg = 2.69:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre err_bg = 2.82:1 (< 3:1)
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.210s
      FAIL
- 2026-12-10 07:09 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run "TestHCD101PaletteContrast|TestHCD101EmbeddedThemeMatchesPalette" -count=1` (salida 1)
          hcd101_test.go:23: paleta rosepine: dim #6e6a86 sobre lila_bg = 2.65:1 (< 3:1)
          hcd101_test.go:23: paleta rosepine: dim #6e6a86 sobre err_bg = 2.88:1 (< 3:1)
          hcd101_test.go:30: paleta rosepine: azur #31748f sobre abismo = 3.38:1 (< 4.5:1)
          hcd101_test.go:30: paleta rosepine: azur #31748f sobre panel = 2.91:1 (< 4.5:1)
          hcd101_test.go:23: paleta dracula: dim #6272a4 sobre panel_hi = 2.38:1 (< 3:1)
          hcd101_test.go:23: paleta dracula: dim #6272a4 sobre lila_bg = 2.90:1 (< 3:1)
          hcd101_test.go:30: paleta dracula: azur #6272a4 sobre abismo = 3.44:1 (< 4.5:1)
          hcd101_test.go:30: paleta dracula: azur #6272a4 sobre panel = 3.03:1 (< 4.5:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre abismo = 2.88:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre panel = 2.51:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre panel_hi = 2.13:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre lila_bg = 2.33:1 (< 3:1)
          hcd101_test.go:23: paleta obsidian: dim #525e73 sobre err_bg = 2.41:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre panel = 2.68:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre panel_hi = 2.15:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre lila_bg = 2.69:1 (< 3:1)
          hcd101_test.go:23: paleta emerald: dim #477063 sobre err_bg = 2.82:1 (< 3:1)
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.205s
      FAIL
- 2026-12-10 07:10 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run "TestHCD101PaletteContrast|TestHCD101EmbeddedThemeMatchesPalette|TestPalettePresetsContrastAndThemeJSON" -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.237s
- 2026-12-10 07:11 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run TestHCD101GlyphCoverage -count=1` (salida 1)
      --- FAIL: TestHCD101GlyphCoverage (0.08s)
          hcd101_glyphs_test.go:201: U+21B3 ↳ sin glifo en: JetBrainsMono@gomemory-diff.ts
          hcd101_glyphs_test.go:201: U+21BB ↻ sin glifo en: FiraCode@gomemory-tasks.ts, JetBrainsMono@gomemory-tasks.ts
          hcd101_glyphs_test.go:201: U+21E1 ⇡ sin glifo en: FiraCode@gomemory-status.ts, JetBrainsMono@gomemory-status.ts
          hcd101_glyphs_test.go:201: U+21E3 ⇣ sin glifo en: FiraCode@gomemory-status.ts, JetBrainsMono@gomemory-status.ts
          hcd101_glyphs_test.go:201: U+2298 ⊘ sin glifo en: FiraCode@gomemory-socratica.ts
          hcd101_glyphs_test.go:201: U+25B8 ▸ sin glifo en: FiraCode@gomemory-socratica.ts
          hcd101_glyphs_test.go:201: U+25D4 ◔ sin glifo en: FiraCode@gomemory-status.ts
          hcd101_glyphs_test.go:201: U+26A0 ⚠ sin glifo en: FiraCode@gomemory-socratica.ts
          hcd101_glyphs_test.go:201: U+270E ✎ sin glifo en: FiraCode@gomemory-socratica.ts, JetBrainsMono@gomemory-socratica.ts
          hcd101_glyphs_test.go:201: U+2717 ✗ sin glifo en: FiraCode@gomemory-diff.ts, FiraCode@gomemory-socratica.ts, FiraCode@gomemory-status.ts, FiraCode@gomemory-tasks.ts
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.288s
      FAIL
- 2026-12-10 07:14 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/tui -run TestHCD101 -count=1` (salida 1)
      # pi-gomemory/pkg/tui [pi-gomemory/pkg/tui.test]
      pkg/tui/hcd101_test.go:18:3: unknown field Palette in struct literal of type DiffRequest
      pkg/tui/hcd101_test.go:18:13: undefined: Palette
      pkg/tui/hcd101_test.go:34:64: unknown field Palette in struct literal of type DiffRequest
      pkg/tui/hcd101_test.go:34:74: undefined: Palette
      pkg/tui/hcd101_test.go:49:3: unknown field Palette in struct literal of type ContextRequest
      pkg/tui/hcd101_test.go:49:16: undefined: Palette
      pkg/tui/hcd101_test.go:99:12: undefined: RenderMermaidWithPalette
      pkg/tui/hcd101_test.go:99:54: undefined: Palette
      FAIL	pi-gomemory/pkg/tui [build failed]
      FAIL
- 2026-12-10 07:17 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/tui -run TestHCD101 -count=1` (salida 0)
      ok  	pi-gomemory/pkg/tui	0.116s
- 2026-12-10 07:18 -05:00 · tarea 4 · rojo observado · caducada · `node --test tests/gomemory-hcd101-visual.test.mjs` (salida 1)
      test at tests/gomemory-hcd101-visual.test.mjs:94:1
      ✖ HCD-101 thinking: el spinner se detiene cuando empieza la respuesta (0.111834ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /^◆ Pensó durante \d+(ms|\.\ds) · Plan$/. Input:
        '⠴ Plan\n  │ x'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd101-visual.test.mjs:102:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '⠴ Plan\n  │ x',
          expected: /^◆ Pensó durante \d+(ms|\.\ds) · Plan$/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-10 07:19 -05:00 · tarea 4 · verde · caducada · `node --test tests/gomemory-hcd101-visual.test.mjs` (salida 0)
      ✔ HCD-101 input: la sugerencia fantasma usa muted en cursiva, no dim (0.312125ms)
      ✔ HCD-101 portada: con tema usa sus tokens y ningún RGB fijo (0.326709ms)
      ✔ HCD-101 thinking en curso: conector ╰ y recorte por columnas (0.468708ms)
      ✔ HCD-101 thinking reanudado: sin «Pensó durante 1ms» (0.135042ms)
      ✔ HCD-101 thinking: el spinner se detiene cuando empieza la respuesta (0.095ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 98.085083
- 2026-12-10 07:31 -05:00 · tarea 2 · falló · caducada · `go test ./pkg/installer -run TestHCD101GlyphCoverage -count=1` (salida 1)
      --- FAIL: TestHCD101GlyphCoverage (0.08s)
          hcd101_glyphs_test.go:201: U+25B7 ▷ sin glifo en: FiraCode@mermaid.go
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.454s
      FAIL
- 2026-12-10 07:31 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run TestHCD101GlyphCoverage -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.290s
- 2026-12-10 07:36 -05:00 · tarea 5 · rojo observado · caducada · `node --test tests/gomemory-hcd101-tools.test.mjs` (salida 1)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd101-tools.test.mjs:84:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 07:38 -05:00 · tarea 5 · verde · vigente · `node --test tests/gomemory-hcd101-tools.test.mjs` (salida 0)
      ✔ HCD-101 avances: usan los tokens del tema y ningún RGB fijo (0.554916ms)
      ✔ HCD-101 avances: recortan por columnas sin perder el color (0.184958ms)
      ✔ HCD-101 parche: delega en el renderizador propio y no en las integradas (0.331791ms)
      ✔ HCD-101 diff de edit aplicado: colores del tema (0.17925ms)
      ✔ HCD-101 /context y render-diff: palette del tema hacia Go (0.14125ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 84.4595
- 2026-12-10 07:38 -05:00 · tarea 6 · verde · vigente · `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (17.263125ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.620125ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (1.046209ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.161375ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.082209ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.904709ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.16825ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.0745ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.494583ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1011.997208ms)
      ✔ single-tag byte-exact snapshot ignores working tree (145.987583ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (231.25075ms)
      ℹ tests 76
      ℹ suites 0
      ℹ pass 76
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1270.817666
- 2026-12-10 07:40 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run "TestHCD101PaletteContrast|TestHCD101EmbeddedThemeMatchesPalette|TestPalettePresetsContrastAndThemeJSON" -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.217s
- 2026-12-10 07:40 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer -run TestHCD101GlyphCoverage -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.268s
- 2026-12-10 07:40 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/tui -run TestHCD101 -count=1` (salida 0)
      ok  	pi-gomemory/pkg/tui	0.106s
- 2026-12-10 07:40 -05:00 · tarea 4 · verde · vigente · `node --test tests/gomemory-hcd101-visual.test.mjs` (salida 0)
      ✔ HCD-101 input: la sugerencia fantasma usa muted en cursiva, no dim (0.288166ms)
      ✔ HCD-101 portada: con tema usa sus tokens y ningún RGB fijo (0.292959ms)
      ✔ HCD-101 thinking en curso: conector ╰ y recorte por columnas (0.398625ms)
      ✔ HCD-101 thinking reanudado: sin «Pensó durante 1ms» (0.120916ms)
      ✔ HCD-101 thinking: el spinner se detiene cuando empieza la respuesta (0.093334ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 93.713833

## Siguiente
Cerrada con aprobación sobre la revisión b4e586f30654.
