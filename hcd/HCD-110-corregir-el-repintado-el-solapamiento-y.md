# Corregir el repintado, el solapamiento y las regresiones visuales de Pi

ID: HCD-110
Tipo: fix
Carril: fast
Motivo: Fallos reproducidos y acotados en la auditoría de v1.43.0; sin rediseño ni cambios de contrato

## Intención
Eliminar filas residuales en el selector y el cruce de overlays; corregir contraste, caché de diffs y glifos, y validar en Pi real.

## Reproducción
En v1.43.0, abrir `pi-gomemory-setup theme` en tmux a 38×70, pulsar ↓ y Esc: aparecen cabeceras duplicadas y filas residuales. En Pi 1.9.1 a 110×35, abrir `/context` con `/sidebar` visible: los paneles se cruzan. Auditoría #878: tema gomemory 3,91:1 (código sobre negro) y 3,21:1 (etiqueta sobre su fondo); un cambio aislado en `toolDiffAdded` deja un diff cacheado en el color anterior; un directorio `nerd-directorio` activa Nerd en `auto`.

## Alcance
Incluido: repintado estrecho del asistente; coordinación de `/context` con `/sidebar`; contraste de los roles detectados; invalidación de los diffs cacheados; detección `auto` y coherencia de la vista previa; pruebas focalizadas y validación con una sesión aislada de Pi real.
Excluido: rediseño, cambiar la disposición flotante persistente de HCD-106, imponer el fondo de terminal por OSC 11 (HCD-107 cancelada), instalar fuentes o modificar preferencias reales, release.

## ¿Qué pasa si no lo hacemos?
Las terminales estrechas siguen dejando opciones obsoletas en pantalla y `/context` sigue dificultando la lectura del panel lateral; además permanecen los fallos de legibilidad y coherencia del tema auditados.

## Alternativa más barata
Ampliar la terminal, cerrar `/sidebar` manualmente y forzar Unicode atenúa algunos síntomas, pero exige ajustes recurrentes y no corrige el contraste ni la caché. Se prefieren cambios focalizados con pruebas de regresión según el Playbook HCD, §§7–8; la Constitución de plantilla no aplica a este repositorio.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Ajustar cada fila del asistente al ancho de la terminal → `go test ./pkg/installer -run '^TestHCD110WizardNarrowFrame$'`
- [x] 2. Evitar que `/context` se solape con el panel lateral → prueba de coordinación de overlays en `tests/gomemory-render-integration.test.mjs`
- [x] 3. Elevar el contraste de los roles de texto auditados → prueba WCAG de los pares en `pkg/installer/theme_palettes_test.go`
- [x] 4. Invalidar los diffs ante un cambio aislado de sus colores → `node --test tests/gomemory-hcd106-theme-surface.test.mjs`
- [x] 5. Rechazar entradas que no sean archivos de fuente en auto → `node --test tests/gomemory-glyphs.test.mjs`
- [x] 6. Alinear el estilo automático de la vista previa con el estilo resuelto → prueba de la vista previa en `pkg/installer/wizard_test.go`
- [x] 7. Validar el artefacto en Pi real con terminal aislada y ejecutar la regresión visual → observar selector estrecho, ambos paneles y repetir las suites visuales Go/JavaScript (sin rojo adicional: validación final).

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 20:27 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD110WizardNarrowFrame$'` (salida 1)
      38;2;99;120;151m│\x1b[0m \x1b[1;38;2;6;19;40;48;2;34;227;247m ● Aplicar \x1b[0m   \x1b[38;2;145;169;197;48;2;12;31;61m ○ Saltar \x1b[0m   \x1b[38;2;145;169;197;48;2;12;31;61m ○ Cancelar \x1b[0m  \x1b[38;2;145;169;197m(←/→ · Enter)\x1b[0m \x1b[38;2;99;120;151m│\x1b[0m"
              wizard_test.go:92: fila de 51 columnas supera 38: "\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;99;120;151m╰──────────────────────────────────────────────╯\x1b[0m"
              wizard_test.go:92: fila de 51 columnas supera 38: "\x1b[5A\x1b[J\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;34;227;247m╭─\x1b[0m\x1b[1;38;2;229;244;255m Confirmar · Confirmar \x1b[0m\x1b[38;2;99;120;151m──────────────────────╮\x1b[0m"
              wizard_test.go:92: fila de 79 columnas supera 38: "\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;99;120;151m│\x1b[0m \x1b[38;2;145;169;197mDetalle Detalle Detalle Detalle Detalle Detalle Detalle Detalle Detalle \x1b[0m \x1b[38;2;99;120;151m│\x1b[0m"
              wizard_test.go:92: fila de 51 columnas supera 38: "\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;99;120;151m│\x1b[0m                                              \x1b[38;2;99;120;151m│\x1b[0m"
              wizard_test.go:92: fila de 61 columnas supera 38: "\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;99;120;151m│\x1b[0m \x1b[38;2;145;169;197;48;2;12;31;61m ○ Aplicar \x1b[0m   \x1b[1;38;2;244;198;107;48;2;51;39;18m ● Saltar \x1b[0m   \x1b[38;2;145;169;197;48;2;12;31;61m ○ Cancelar \x1b[0m  \x1b[38;2;145;169;197m(←/→ · Enter)\x1b[0m \x1b[38;2;99;120;151m│\x1b[0m"
              wizard_test.go:92: fila de 51 columnas supera 38: "\x1b[38;2;99;120;151m│\x1b[0m  \x1b[38;2;99;120;151m╰──────────────────────────────────────────────╯\x1b[0m"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.412s
      FAIL
- 2026-12-10 20:28 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD110WizardNarrowFrame$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.245s
- 2026-12-10 20:28 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern HCD-110 tests/gomemory-render-integration.test.mjs` (salida 1)
      ✖ HCD-110: /context suspende el sidebar solo mientras está abierto (774.588375ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        true !== false
            at file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-render-integration.test.mjs:97:18
            at new Promise (<anonymous>)
            at Object.custom (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-render-integration.test.mjs:91:50)
            at handler (file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/gomemory-context-view.ts:141:17)
            at process.processTicksAndRejections (node:internal/process/task_queues:104:5)
            at async TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-render-integration.test.mjs:105:3)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: true,
          expected: false,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 20:29 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern HCD-110 tests/gomemory-render-integration.test.mjs` (salida 0)
      ✔ HCD-110: /context suspende el sidebar solo mientras está abierto (1020.978875ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 2004.41275
- 2026-12-10 20:29 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD110ThemeTextContrast$'` (salida 1)
      --- FAIL: TestHCD110ThemeTextContrast (0.00s)
          --- FAIL: TestHCD110ThemeTextContrast/gomemory (0.00s)
              theme_palettes_test.go:63: mdCode sobre #000000: 3.91:1, se requiere ≥4.5:1
              theme_palettes_test.go:63: mdCode sobre #061328: 3.45:1, se requiere ≥4.5:1
              theme_palettes_test.go:63: customMessageLabel sobre #161540: 3.21:1, se requiere ≥4.5:1
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.234s
      FAIL
- 2026-12-10 20:29 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD110ThemeTextContrast$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.220s
- 2026-12-10 20:29 -05:00 · tarea 4 · rojo observado · caducada · `node --test tests/gomemory-hcd106-theme-surface.test.mjs` (salida 1)
      test at tests/gomemory-hcd106-theme-surface.test.mjs:86:1
      ✖ HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior (0.863625ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + '\x1B[38;2;235;188;186m◆\x1B[39m \x1B[1m\x1B[38;2;224;222;244mx.ts\x1B[39m\x1B[22m \x1B[38;2;111;2;3m+1\x1B[39m \x1B[38;2;224;222;244m−1\x1B[39m\n' +
        +   '\x1B[38;2;111;2;3m┃ +a\x1B[39m\n' +
        +   '\x1B[38;2;224;222;244m┃ -b\x1B[39m'
        - undefined
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd106-theme-surface.test.mjs:104:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '\x1B[38;2;235;188;186m◆\x1B[39m \x1B[1m\x1B[38;2;224;222;244mx.ts\x1B[39m\x1B[22m \x1B[38;2;111;2;3m+1\x1B[39m \x1B[38;2;224;222;244m−1\x1B[39m\n\x1B[38;2;111;2;3m┃ +a\x1B[39m\n\x1B[38;2;224;222;244m┃ -b\x1B[39m',
          expected: undefined,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 20:30 -05:00 · tarea 4 · verde · caducada · `node --test tests/gomemory-hcd106-theme-surface.test.mjs` (salida 0)
      ✔ HCD-106 Task 1: paintSurface y themeFingerprint compartidos, y overlays /context y Socrática con superficie (1.010125ms)
      ✔ HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior (0.418708ms)
      ✔ HCD-106 Task 3: diffCache se invalida al cambiar de tema y setWorkingIndicator se refresca en turn_start (0.534667ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.411583
- 2026-12-10 20:30 -05:00 · tarea 5 · rojo observado · caducada · `node --test tests/gomemory-glyphs.test.mjs` (salida 1)
        -   powerlineRight: '',
        -   running: '●',
        -   update: '↑',
        -   warn: '⚠'
          }
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-glyphs.test.mjs:43:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: { mode: 'nerd', brand: '', branch: ' ', folder: ' ', hcd: '', mcpActive: '', mcpInactive: '', ok: '', fail: '', warn: '', running: '', pending: '', update: '', powerlineLeft: '', powerlineRight: '' },
          expected: { mode: 'unicode', brand: '◆', branch: '', folder: '', hcd: '◆', mcpActive: '●', mcpInactive: '○', ok: '✓', fail: '×', warn: '⚠', running: '●', pending: '○', update: '↑', powerlineLeft: '', powerlineRight: '' },
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 20:30 -05:00 · tarea 5 · verde · caducada · `node --test tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ readConfiguredGlyphMode lee ui.json y respeta override PI_GOMEMORY_GLYPHS (1.631667ms)
      ✔ resolveGlyphs selecciona nerd o unicode según preferencia y detección de Nerd Fonts (1.036625ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 90.430042
- 2026-12-10 20:30 -05:00 · tarea 6 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD110WizardAutoGlyphPreview$'` (salida 1)
      --- FAIL: TestHCD110WizardAutoGlyphPreview (0.00s)
          wizard_test.go:111: auto sin fuentes debe usar Unicode, sin afectar Nerd explícito
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.210s
      FAIL
- 2026-12-10 20:30 -05:00 · tarea 6 · verde · caducada · `go test ./pkg/installer -run '^TestHCD110WizardAutoGlyphPreview$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.222s
- 2026-12-10 20:31 -05:00 · tarea 7 · falló · caducada · `bash scripts/verify-visual-tui.sh && go test -timeout=15s ./pkg/tui && go test -timeout=15s ./pkg/installer -run "Test.*(Palette|Theme|Font|TUI|Wizard)" && node --test tests/*.test.mjs` (salida 1)
                                                  ⣼⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣧⡀
                                         ⠂        ⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠇
                                                 ⢠⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⡿⠟⠁⠈⠙⠿⣿⣿⣿⣿⡿⠁                              ⠠
                                        ⠁        ⢸⣿⣿⣿⣿⣿⣿⣿⡿⠿⠛⠉      ⠈⠙⢿⠏
                                          ⡀      ⣼⣿⣿⣿⣿⣿⣿⡏                                                 ⡀
                             ⢀                   ⠙⠻⢿⡿⠿⠟⠛⠃
       ⠄                                                                                          ⠠
                                                                                    ⡀
                    ⠈ ⠠           ⠐                      ⠠  ⢀
      ⠐                     ⠄
                                ⠈
                                                  Radius e⠨⠤⠃⠉⠢⡂ ⡠
                                 ⠠          ⠈
         ⠁                            ⢀                                                       ⠄             ⠐
                            ⠁                                              ⠠                  ⠄ ⠐
                                                    ⠈                         ⡀             ⠠    ⠈                ⠄
                                                        ⡀
                                             ⠠     ⠁                                                   ⠂           ⠠
                                             ⠐                                   ⡀              ⠁       ⠈
- 2026-12-10 20:31 -05:00 · tarea 7 · falló · caducada · `bash scripts/verify-visual-tui.sh && go test -timeout=15s ./pkg/tui && go test -timeout=15s ./pkg/installer -run "Test.*(Palette|Theme|Font|TUI|Wizard)" && node --test tests/*.test.mjs` (salida 1)
                                                 ⢰⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⣦⣀
                                         ⠂       ⢸⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣷⡄
                                                 ⣸⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⣿⠟⠋⠙⢿⣿⣿⣿⣿⣿⣿⡿⠃                             ⠠
                                        ⠁        ⣿⣿⣿⣿⣿⣿⣿⡿⠿⠟⠛⠉     ⠈⠻⣿⣿⣿⠋
                                          ⡀      ⣿⣿⣿⣿⣿⣿⣿⡇           ⠈⠙⠁                                   ⡀
                             ⢀                   ⠉⠛⠛⠛⠛⠛⠉
       ⠄                                                                                          ⠠
                                                                                    ⡀
                    ⠈ ⠠           ⠐                      ⠠  ⢀
      ⠐                     ⠄
                                ⠈
                                                  Radius extends y⣀⠑⠌ ⠃⠌
                                 ⠠          ⠈
         ⠁                            ⢀                                                       ⠄             ⠐
                            ⠁                                              ⠠                  ⠄ ⠐
                                                    ⠈                         ⡀             ⠠    ⠈                ⠄
                                                        ⡀
                                             ⠠     ⠁                                                   ⠂           ⠠
                                             ⠐                                   ⡀              ⠁       ⠈
- 2026-12-10 20:32 -05:00 · tarea 7 · falló · caducada · `bash scripts/verify-visual-tui.sh && go test -timeout=15s ./pkg/tui && go test -timeout=15s ./pkg/installer -run "Test.*(Palette|Theme|Font|TUI|Wizard)" && node --test tests/*.test.mjs` (salida 1)
      OK: selector de 38 columnas repinta y limpia sin residuos.
      No apareció [−] en pi
                 ⠂   ⠂          ⠄                                        ⠈                            ⠂⠐
                                                                                              ⠂
                        ⠠                 ⠂                                     ⠈
                              ⠈           ⢀                      ⡀                 ⠁                  ⠈
                                     ⠂      ⠐
                                            ⡀
                                                                      ⠄
                                                                   ⣀⣠⣤⣦
- 2026-12-10 20:33 -05:00 · tarea 7 · verde · vigente · `bash scripts/verify-visual-tui.sh && go test -timeout=15s ./pkg/tui && go test -timeout=15s ./pkg/installer -run "Test.*(Palette|Theme|Font|TUI|Wizard)" && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (113.49275ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.398833ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.049167ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.037792ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.353209ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.060041ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.035583ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.297291ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1102.416916ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.213708ms)
      ✔ single-tag byte-exact snapshot ignores working tree (160.137292ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (254.958334ms)
      ℹ tests 94
      ℹ suites 0
      ℹ pass 93
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1522.129833
- 2026-12-10 20:33 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestHCD110WizardNarrowFrame$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.188s
- 2026-12-10 20:33 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern HCD-110 tests/gomemory-render-integration.test.mjs` (salida 0)
      ✔ HCD-110: /context suspende el sidebar solo mientras está abierto (805.215708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1217.157583
- 2026-12-10 20:33 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/installer -run '^TestHCD110ThemeTextContrast$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.178s
- 2026-12-10 20:33 -05:00 · tarea 4 · verde · vigente · `node --test tests/gomemory-hcd106-theme-surface.test.mjs` (salida 0)
      ✔ HCD-106 Task 1: paintSurface y themeFingerprint compartidos, y overlays /context y Socrática con superficie (2.378833ms)
      ✔ HCD-110: un cambio aislado de toolDiffAdded invalida el diff anterior (1.033125ms)
      ✔ HCD-106 Task 3: diffCache se invalida al cambiar de tema y setWorkingIndicator se refresca en turn_start (0.730667ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 135.098
- 2026-12-10 20:33 -05:00 · tarea 5 · verde · vigente · `node --test tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ readConfiguredGlyphMode lee ui.json y respeta override PI_GOMEMORY_GLYPHS (1.21275ms)
      ✔ resolveGlyphs selecciona nerd o unicode según preferencia y detección de Nerd Fonts (1.72925ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 93.873125
- 2026-12-10 20:33 -05:00 · tarea 6 · verde · vigente · `go test ./pkg/installer -run '^TestHCD110WizardAutoGlyphPreview$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión d510aed13576.
