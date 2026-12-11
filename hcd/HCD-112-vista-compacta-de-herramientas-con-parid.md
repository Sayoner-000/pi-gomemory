# Vista compacta de herramientas con paridad pi-open-tui

ID: HCD-112
Tipo: evolution
Carril: fast
Motivo: Evolución visual acotada; alcance (paridad completa) y conector (mantener ╰/│ de HCD-101) ya decididos por la persona

## Intención
Que el avance compacto de herramientas en Pi cubra codemode (árbol de llamadas internas), tool_search y MCP, con cabecera Tool(arg[:rango]), resúmenes Done · N · duración y un conmutador Native/Compact, conservando el conector ╰/│ de HCD-101. Además, cada arranque de Pi empieza con el razonamiento compacto (Ctrl+T plegado)


## Alcance
Incluido: en `extensions/gomemory-diff.ts` y sus tests: (1) cabecera `● Tool(arg)` con paréntesis; `read` añade `:offset-fin` cuando hay offset/limit; `codemode` muestra la primera línea de `args.code` con `(+N líneas)`; `tool_search` usa el nombre «Tool Search»; las MCP se muestran como `servidor.tool(arg)`. (2) Resúmenes en español con duración en la última fila: `bash` «Listo · N líneas · 6.4s», `read` «N líneas», `edit/write` «+A −B», errores «Error · …». (3) Árbol de `codemode` a partir de `details.calls[]` (name, args, status, durationMs): una fila por llamada interna `✓/× Tool(arg) · dur` y cierre «Listo · N llamadas · dur» más la última línea útil de la salida. (4) `tool_search` con «Cargó N herramientas · dur» y los nombres de `details.loaded`. (5) Las MCP sin renderizador propio entran en la vista compacta. (6) Conmutador: comando `/toolview [compact|native]` que cambia en vivo y persiste `tool_view` en `~/.pi-gomemory/ui.json` sin tocar las demás claves; si no hay valor guardado se usa `PI_GOMEMORY_TOOL_VIEW`, y si tampoco existe, `compact`. En `native` se usa el render original de Pi. Se conserva el conector `╰`/`│` de HCD-101 (memoria 858). (7) Razonamiento compacto por defecto: subcomando `pi-gomemory-setup thinking-default` (Go, `pkg/installer`) que deja `hideThinkingBlock: true` en `~/.pi/agent/settings.json` sin tocar las demás claves ni reescribir si ya vale `true`; el lanzador (`GenerateHarnessScript`, paso 3e) lo ejecuta antes de abrir Pi. `PI_GOMEMORY_THINKING_DEFAULT` lo desactiva con la regla de HCD-037: vacío, `0` o `false` lo dejan activo y cualquier otro valor lo desactiva. Ctrl+T sigue alternando dentro de la sesión. Esto cambia HCD-066, que solo ponía `true` si faltaba la clave para no pisar una elección explícita. Pi guarda cada pulsación de Ctrl+T (`settingsManager.setHideThinkingBlock`), así que una sola expansión dejaba `false` para siempre: es lo que le pasó a la persona, que pidió que el modo compacto sea el valor por defecto.
Excluido: instalar, integrar o copiar código de `pi-open-tui` (igual que HCD-111); cambiar el conector a `└`/`├`; tocar herramientas con renderizador propio de extensión (socratica_questions, socratica_review, splash, etc.), resultados con imágenes, el pie, el razonamiento compacto de `gomemory-status.ts` y el render de diffs en Go; menú de ajustes estilo «General → Messages & tools».

## ¿Qué pasa si no lo hacemos?
La vista compacta de v1.44.0 se queda a medias: `codemode`, `tool_search` y las MCP siguen con el render nativo de Pi, que es justo lo que la persona ve hoy y la razón de esta unidad. El razonamiento es la otra mitad del ruido y ya está compacto, así que la sesión mezcla dos estilos y las llamadas más voluminosas (codemode y codegraph_explore, con 280–340k caracteres por sesión) ocupan más pantalla. Además no hay forma de volver a la vista nativa si la compacta oculta algo.

## Alternativa más barata
Quitar `codemode` de la exclusión de `hasOwnRenderer` y mostrar solo una cabecera. Es más barato, pero pierde el árbol de llamadas internas, que es la información útil, y deja sin resolver el formato `Tool(arg)`, `tool_search` y el conmutador que pidió la persona (paridad completa). Instalar `pi-open-tui` se descarta porque duplicaría el parche de `ToolExecutionComponent` y entraría en conflicto con el de pi-gomemory.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Formatear la cabecera como `● Tool(arg)` con rango en read, MCP `servidor.tool` y «Tool Search» → `node --test --test-name-pattern='HCD-112 cabecera' tests/gomemory-hcd112-tools.test.mjs`
- [x] 2. Resumir bash como «Listo · N líneas · dur» y los errores como «Error · …» en la última fila → `node --test --test-name-pattern='HCD-112 resumen' tests/gomemory-hcd112-tools.test.mjs`
- [x] 3. Pintar el árbol de codemode desde `details.calls[]` con cierre «Listo · N llamadas · dur» → `node --test --test-name-pattern='HCD-112 codemode' tests/gomemory-hcd112-tools.test.mjs`
- [x] 4. Resumir tool_search como «Cargó N herramientas · dur» con los nombres de `details.loaded` → `node --test --test-name-pattern='HCD-112 tool_search' tests/gomemory-hcd112-tools.test.mjs`
- [x] 5. Llevar codemode, tool_search y MCP a la vista compacta sin tocar los renderizadores de extensión → `node --test --test-name-pattern='HCD-112 cobertura' tests/gomemory-hcd112-tools.test.mjs`
- [x] 6. Resolver `tool_view` (primero ui.json, luego PI_GOMEMORY_TOOL_VIEW, si no compact) y persistirlo sin perder otras claves → `node --test --test-name-pattern='HCD-112 preferencia' tests/gomemory-hcd112-tools.test.mjs`
- [x] 7. Registrar `/toolview` para cambiar en vivo, con el render original de Pi en `native` → `node --test --test-name-pattern='HCD-112 toolview' tests/gomemory-hcd112-tools.test.mjs`
- [x] 8. Implementar `ApplyThinkingDefault` y el subcomando `thinking-default` que fijan `hideThinkingBlock: true` sin tocar otras claves → `go test ./pkg/installer -run '^TestHCD112ThinkingDefault$'`
- [x] 9. Añadir al lanzador el paso 3e con el opt-out `PI_GOMEMORY_THINKING_DEFAULT` → `go test ./pkg/installer -run '^TestHCD112HarnessThinkingDefault$'`
- [x] 10. Observar en Pi real, tras instalar, Read/Edit/Bash/Codemode/Tool Search compactos, `/toolview native` y el razonamiento plegado al abrir aunque settings tenía `false` → manual: captura o descripción de la sesión
- [x] 11. Ejecutar la regresión completa → `go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 21:45 -05:00 · tarea 8 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD112ThinkingDefault$'` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd112_thinking_test.go:20:12: undefined: ApplyThinkingDefault
      pkg/installer/hcd112_thinking_test.go:41:12: undefined: ApplyThinkingDefault
      pkg/installer/hcd112_thinking_test.go:51:12: undefined: ApplyThinkingDefault
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 21:45 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 cabecera' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ✖ HCD-112 cabecera: Tool(arg) con rango en read, MCP servidor.tool y Tool Search (4.239041ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + ' ● Read footer.ts'
        - ' ● Read(footer.ts:1-120)'
                  ^
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:16:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: ' ● Read footer.ts',
          expected: ' ● Read(footer.ts:1-120)',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 codemode' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
        -   ' ● Codemode(await tools.read())',
        -   ' │ ✓ Read(src/config.ts) · 12ms',
        -   ' │ ✓ Find(*test.ts) · 18ms',
        -   ' │ × Bash(npm test) · 2.6s',
        -   ' ╰ Listo · 3 llamadas · 2.7s',
        -   '   42 tests passed'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:44:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' ● Codemode · 2.7s', ' ╰ 2 líneas' ],
          expected: [ ' ● Codemode(await tools.read())', ' │ ✓ Read(src/config.ts) · 12ms', ' │ ✓ Find(*test.ts) · 18ms', ' │ × Bash(npm test) · 2.6s', ' ╰ Listo · 3 llamadas · 2.7s', '   42 tests passed' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 resumen' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
          [
        +   ' ● Bash npm test · 6.4s',
        +   ' ╰ 3 líneas'
        -   ' ● Bash(npm test)',
        -   ' ╰ Listo · 3 líneas · 6.4s'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:29:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' ● Bash npm test · 6.4s', ' ╰ 3 líneas' ],
          expected: [ ' ● Bash(npm test)', ' ╰ Listo · 3 líneas · 6.4s' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 tool_search' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
          [
        +   ' ● Tool_search browser · 24ms',
        +   ' ╰ Loaded 3 tools.'
        -   ' ● Tool Search(browser)',
        -   ' ╰ Cargó 3 herramientas · 24ms',
        -   '   browser_snapshot · browser_click · browser_screenshot'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:62:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' ● Tool_search browser · 24ms', ' ╰ Loaded 3 tools.' ],
          expected: [ ' ● Tool Search(browser)', ' ╰ Cargó 3 herramientas · 24ms', '   browser_snapshot · browser_click · browser_screenshot' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 7 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 toolview' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 184.658625
      ✖ failing tests:
      test at tests/gomemory-hcd112-tools.test.mjs:98:1
      ✖ HCD-112 toolview: /toolview cambia en vivo y native usa el render original de Pi (11.412084ms)
        AssertionError [ERR_ASSERTION]: debe registrar /toolview
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:108:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: undefined,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 preferencia' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ✖ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (5.518375ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 187.383625
      ✖ failing tests:
      test at tests/gomemory-hcd112-tools.test.mjs:83:1
      ✖ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (5.518375ms)
        TypeError [Error]: mod.resolveToolView is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:86:20)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-10 21:45 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 cobertura' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ℹ todo 0
      ℹ duration_ms 184.824584
      ✖ failing tests:
      test at tests/gomemory-hcd112-tools.test.mjs:71:1
      ✖ HCD-112 cobertura: codemode, tool_search y MCP compactos; extensiones con su renderizador (1.043625ms)
        AssertionError [ERR_ASSERTION]: codemode
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:77:11)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: [ 'NATIVO' ],
          expected: [ 'NATIVO' ],
          operator: 'notDeepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:45 -05:00 · tarea 9 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD112HarnessThinkingDefault$'` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd112_thinking_test.go:20:12: undefined: ApplyThinkingDefault
      pkg/installer/hcd112_thinking_test.go:41:12: undefined: ApplyThinkingDefault
      pkg/installer/hcd112_thinking_test.go:51:12: undefined: ApplyThinkingDefault
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 21:45 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern='HCD-112 preferencia' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ✖ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (0.918958ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 107.104042
      ✖ failing tests:
      test at tests/gomemory-hcd112-tools.test.mjs:83:1
      ✖ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (0.918958ms)
        TypeError [Error]: mod.resolveToolView is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:86:20)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-10 21:48 -05:00 · tarea 8 · verde · caducada · `go test ./pkg/installer -run '^TestHCD112ThinkingDefault$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.359s
- 2026-12-10 21:48 -05:00 · tarea 9 · verde · caducada · `go test ./pkg/installer -run '^TestHCD112HarnessThinkingDefault$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.852s
- 2026-12-10 21:48 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern='HCD-112 codemode' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 codemode: árbol de llamadas internas con cierre Listo · N llamadas (1.96625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 169.180958
- 2026-12-10 21:48 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern='HCD-112 tool_search' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 tool_search: Cargó N herramientas · duración y sus nombres (4.150583ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 165.522292
- 2026-12-10 21:48 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='HCD-112 resumen' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 resumen: Listo · N líneas · duración y Error · … (2.874625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 182.069583
- 2026-12-10 21:48 -05:00 · tarea 6 · verde · caducada · `node --test --test-name-pattern='HCD-112 preferencia' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (7.555791ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 161.952375
- 2026-12-10 21:48 -05:00 · tarea 7 · verde · caducada · `node --test --test-name-pattern='HCD-112 toolview' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 toolview: /toolview cambia en vivo y native usa el render original de Pi (13.375292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 166.763792
- 2026-12-10 21:48 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern='HCD-112 cobertura' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 cobertura: codemode, tool_search y MCP compactos; extensiones con su renderizador (1.853333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 166.025875
- 2026-12-10 21:48 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='HCD-112 cabecera' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 cabecera: Tool(arg) con rango en read, MCP servidor.tool y Tool Search (1.102542ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 163.305583
- 2026-12-10 21:52 -05:00 · tarea 11 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (111.864791ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.431209ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.121458ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.086ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.733166ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.177416ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.077625ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.7635ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1208.160958ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.169709ms)
      ✔ single-tag byte-exact snapshot ignores working tree (132.337958ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (253.831292ms)
      ℹ tests 106
      ℹ suites 0
      ℹ pass 105
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1570.187791
- 2026-12-10 21:52 -05:00 · tarea 10 · manual · vigente
      La persona abrió Pi real con el build local (PI_GOMEMORY_NO_UPDATE_CHECK=1 pi-gomemory) y confirmó «funcionó»: razonamiento plegado al abrir, filas compactas de Read/Edit/Bash/Codemode/Tool Search y /toolview native. Antes, settings.json tenía hideThinkingBlock=false; pi-gomemory-setup thinking-default lo dejó en true conservando compaction.
- 2026-12-10 21:54 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern='HCD-112 cabecera' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 cabecera: Tool(arg) con rango en read, MCP servidor.tool y Tool Search (0.973333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 99.647375
- 2026-12-10 21:54 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern='HCD-112 resumen' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 resumen: Listo · N líneas · duración y Error · … (1.111708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 100.764208
- 2026-12-10 21:54 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern='HCD-112 codemode' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 codemode: árbol de llamadas internas con cierre Listo · N llamadas (1.289541ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 102.34625
- 2026-12-10 21:54 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern='HCD-112 tool_search' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 tool_search: Cargó N herramientas · duración y sus nombres (1.13175ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 105.136417
- 2026-12-10 21:54 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern='HCD-112 cobertura' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 cobertura: codemode, tool_search y MCP compactos; extensiones con su renderizador (1.308ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 101.735542
- 2026-12-10 21:54 -05:00 · tarea 6 · verde · vigente · `node --test --test-name-pattern='HCD-112 preferencia' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 preferencia: ui.json → PI_GOMEMORY_TOOL_VIEW → compact, sin perder otras claves (1.914417ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 109.723125
- 2026-12-10 21:54 -05:00 · tarea 7 · verde · vigente · `node --test --test-name-pattern='HCD-112 toolview' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-112 toolview: /toolview cambia en vivo y native usa el render original de Pi (2.50675ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 98.832416
- 2026-12-10 21:54 -05:00 · tarea 8 · verde · vigente · `go test ./pkg/installer -run '^TestHCD112ThinkingDefault$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 21:54 -05:00 · tarea 9 · verde · vigente · `go test ./pkg/installer -run '^TestHCD112HarnessThinkingDefault$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)

## Siguiente
Redactar las tareas atómicas con su comprobación (`/hcd-tasks`).
