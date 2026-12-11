# Contraste de barra del input, tema de herdr y vista de codemode

ID: HCD-114
Tipo: fix
Carril: fast
Motivo: Decisiones de contraste y herdr ya cerradas en memoria 900; cambio visual acotado sin decisiones interdependientes

## Intención
Asegurar contraste >=3:1 en thinkingOff..thinkingMax y bashMode en los 9 temas, sincronizar [theme] name en ~/.config/herdr/config.toml desde pi-gomemory-setup theme cuando exista equivalente, y diagnosticar/corregir la vista de codemode.

## Reproducción
1. **Contraste de la barra `┃` del input (memoria 899):** en `pkg/installer/theme.go` (`PiThemeJSON`) y `themes/gomemory.json`, `thinkingMinimal` apunta a `indigo` (`p.LilaBg`, color de fondo: 1.0–2.0:1 sobre `panelBg`), y `thinkingMedium` apunta a `violeta` (baja de 3:1/3.6:1 en varios temas). Ejecutar `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$'` falla sobre el estado actual.
2. **Tema de herdr desincronizado (memoria 899 y 900):** `pi-gomemory-setup theme <tema>` solo escribe `~/.pi/agent/themes/<tema>.json`, `~/.pi/agent/settings.json` y `~/.pi-gomemory/ui.json`, dejando `~/.config/herdr/config.toml` en otro tema (p. ej. `dracula`), por lo que el fondo y texto por defecto de herdr se cuelan en Pi (HCD-107 canceló OSC 11).
3. **Vista compacta de `codemode` (`extensions/gomemory-diff.ts`):**
   - Mientras `codemode` corre (`isPartial: true`), `formatToolProgressLines` retorna antes de inspeccionar `result.details.calls`, ocultando las llamadas internas en vivo (incluido `bash`).
   - Cuando Pi trunca `call.args` a 200 caracteres (`previewArgs` en Pi 1.9.1), `JSON.parse` falla silenciosamente y deja la llamada sin pista de argumentos (`Bash` en lugar de `Bash(<comando>...)`).
   - Los estados `"running"` y `"cancelled"` de `details.calls` se pintan como error rojo `×` en lugar de `…` / `○`.
   - Ejecutar `node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` falla antes del fix.

## Alcance
Incluido: corregir roles `thinkingOff..thinkingMax` y `bashMode` (contraste ≥ 3:1 sobre `panelBg` y `abismo`) en los 9 temas (`pkg/installer/theme.go` y `themes/gomemory.json`, conservando `╰`/`│` de HCD-101); sincronizar `[theme] name` en `~/.config/herdr/config.toml` desde `pi-gomemory-setup theme` cuando exista el archivo y haya equivalente en herdr (`tokyo`→`tokyo-night`, `nord`→`nord`, `catppuccin`→`catppuccin`, `rosepine`→`rose-pine`, `dracula`→`dracula`); corregir vista compacta de `codemode` en `extensions/gomemory-diff.ts` (llamadas en vivo durante `isPartial`, `call.args` truncados e iconos `running`/`ok`/`error`/`cancelled`); tests en Go y Node con rojo observado.
Excluido: barra fija en `accent` (descartada en memoria 900); retomar OSC 11 (HCD-107 cancelada); crear `~/.config/herdr/config.toml` si no existe o inventar temas sin equivalente en herdr (`gomemory`, `claude`, `obsidian`, `emerald`); cambios en banner, footer o `/toolview native`.

## ¿Qué pasa si no lo hacemos?
La barra izquierda del input resulta ilegible en nivel `minimal` (~1:1) y por debajo de 3:1 en `off`/`medium`, el cambio de tema en `pi-gomemory-setup theme` sigue chocando con el fondo de herdr, y durante la ejecución de `codemode` (o con comandos `bash` largos truncados por Pi) la vista compacta oculta las llamadas internas y sus argumentos.

## Alternativa más barata
Fijar la barra `┃` a `accent` y dejar herdr en `dracula` manualmente — ambas opciones fueron evaluadas y descartadas explícitamente por la persona en la memoria 900.

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$' && node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs
- [x] 2. Asegurar contraste >=3:1 en thinkingOff..thinkingMax y bashMode en los 9 temas (PiThemeJSON y themes/gomemory.json) → go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$'
- [x] 3. Sincronizar [theme] name en ~/.config/herdr/config.toml desde pi-gomemory-setup theme cuando exista equivalente en herdr → go test ./pkg/installer -run '^TestHCD114HerdrThemeSync$' && go test . -run '^TestRunThemeCmdSyncsHerdr$'
- [x] 4. Corregir vista compacta de codemode (llamadas en vivo, args truncados y estados) en extensions/gomemory-diff.ts → node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs
- [x] 5. Validar regresión completa (Go vet, Go test y tests Node) → go vet ./... && go test ./... && node --test tests/*.test.mjs

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 22:36 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$' && node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      heme_palettes_test.go:121: PiThemeJSON(nord): thinkingMinimal (#362d3f) sobre panelBg (#2e3440): 1.05:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(nord): thinkingMinimal (#362d3f) sobre abismo (#242933): 1.11:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/catppuccin (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(catppuccin): thinkingMinimal (#322745) sobre panelBg (#313244): 1.10:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(catppuccin): thinkingMinimal (#322745) sobre abismo (#1e1e2e): 1.18:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/rosepine (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(rosepine): thinkingMinimal (#31284a) sobre panelBg (#26233a): 1.11:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(rosepine): thinkingMinimal (#31284a) sobre abismo (#191724): 1.29:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/dracula (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(dracula): thinkingMinimal (#32284a) sobre panelBg (#282a36): 1.04:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(dracula): thinkingMinimal (#32284a) sobre abismo (#1f202a): 1.18:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/obsidian (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(obsidian): thinkingMinimal (#272140) sobre panelBg (#1b1f2a): 1.08:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(obsidian): thinkingMinimal (#272140) sobre abismo (#0f1117): 1.24:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/emerald (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(emerald): thinkingMinimal (#1f2542) sobre panelBg (#0e2c24): 1.00:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(emerald): thinkingMinimal (#1f2542) sobre abismo (#071a15): 1.20:1, se requiere >=3.0:1
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.332s
      FAIL
- 2026-12-10 22:36 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$'` (salida 1)
      heme_palettes_test.go:121: PiThemeJSON(nord): thinkingMinimal (#362d3f) sobre panelBg (#2e3440): 1.05:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(nord): thinkingMinimal (#362d3f) sobre abismo (#242933): 1.11:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/catppuccin (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(catppuccin): thinkingMinimal (#322745) sobre panelBg (#313244): 1.10:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(catppuccin): thinkingMinimal (#322745) sobre abismo (#1e1e2e): 1.18:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/rosepine (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(rosepine): thinkingMinimal (#31284a) sobre panelBg (#26233a): 1.11:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(rosepine): thinkingMinimal (#31284a) sobre abismo (#191724): 1.29:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/dracula (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(dracula): thinkingMinimal (#32284a) sobre panelBg (#282a36): 1.04:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(dracula): thinkingMinimal (#32284a) sobre abismo (#1f202a): 1.18:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/obsidian (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(obsidian): thinkingMinimal (#272140) sobre panelBg (#1b1f2a): 1.08:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(obsidian): thinkingMinimal (#272140) sobre abismo (#0f1117): 1.24:1, se requiere >=3.0:1
          --- FAIL: TestHCD114ThinkingBorderContrast/emerald (0.00s)
              theme_palettes_test.go:121: PiThemeJSON(emerald): thinkingMinimal (#1f2542) sobre panelBg (#0e2c24): 1.00:1, se requiere >=3.0:1
              theme_palettes_test.go:121: PiThemeJSON(emerald): thinkingMinimal (#1f2542) sobre abismo (#071a15): 1.20:1, se requiere >=3.0:1
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.312s
      FAIL
- 2026-12-10 22:36 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 1)
      ✖ HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ⊘ en cancelled (0.234875ms)
        AssertionError [ERR_ASSERTION]:  ● Codemode(await tools.bash())
         │ ✓ Bash · 55ms
         │ × Bash(sleep 99)
         ╰ Listo · 2 llamadas · 80ms
           ok
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd112-tools.test.mjs:158:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-10 22:36 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.241s
- 2026-12-10 22:37 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD114HerdrThemeSync$' && go test . -run '^TestRunThemeCmdSyncsHerdr$'` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/herdr_theme_test.go:28:14: undefined: HerdrThemeForPalette
      pkg/installer/herdr_theme_test.go:36:20: undefined: SyncHerdrTheme
      pkg/installer/herdr_theme_test.go:39:23: undefined: HerdrConfigPath
      pkg/installer/herdr_theme_test.go:45:13: undefined: HerdrConfigPath
      pkg/installer/herdr_theme_test.go:54:17: undefined: SyncHerdrTheme
      pkg/installer/herdr_theme_test.go:77:20: undefined: SyncHerdrTheme
      pkg/installer/herdr_theme_test.go:90:20: undefined: SyncHerdrTheme
      pkg/installer/herdr_theme_test.go:103:20: undefined: SyncHerdrTheme
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 22:37 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD114HerdrThemeSync$' && go test . -run '^TestRunThemeCmdSyncsHerdr$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.258s
      ok  	pi-gomemory	0.271s
- 2026-12-10 22:38 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-114 codemode en vivo: muestra llamadas internas durante isPartial con iconos de estado (0.762042ms)
      ✔ HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ⊘ en cancelled (0.197875ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 89.2355
- 2026-12-10 22:38 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$' && node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.210s
      ✔ HCD-114 codemode en vivo: muestra llamadas internas durante isPartial con iconos de estado (0.727625ms)
      ✔ HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ⊘ en cancelled (0.201708ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 89.036208
- 2026-12-10 22:38 -05:00 · tarea 5 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 1)
      ettings.json[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2174687662/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      FAIL
      FAIL	pi-gomemory/pkg/installer	116.726s
      ok  	pi-gomemory/pkg/tui	(cached)
      FAIL
- 2026-12-10 22:44 -05:00 · tarea 5 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (112.498875ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.4005ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.046584ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.036958ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.41225ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.064833ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.036625ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.294875ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (953.914917ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.169041ms)
      ✔ single-tag byte-exact snapshot ignores working tree (126.211375ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (215.505792ms)
      ℹ tests 111
      ℹ suites 0
      ℹ pass 110
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1340.5075
- 2026-12-10 22:46 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$' && node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
      ✔ HCD-114 codemode en vivo: muestra llamadas internas durante isPartial con iconos de estado (0.798958ms)
      ✔ HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ○ en cancelled (0.215458ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 87.896375
- 2026-12-10 22:46 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer -run '^TestHCD114ThinkingBorderContrast$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 22:46 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/installer -run '^TestHCD114HerdrThemeSync$' && go test . -run '^TestRunThemeCmdSyncsHerdr$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
      ok  	pi-gomemory	0.242s
- 2026-12-10 22:46 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern='HCD-114' tests/gomemory-hcd112-tools.test.mjs` (salida 0)
      ✔ HCD-114 codemode en vivo: muestra llamadas internas durante isPartial con iconos de estado (0.785625ms)
      ✔ HCD-114 codemode args truncados y cancelados: conserva pista en JSON truncado y pinta ○ en cancelled (0.20375ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 86.0405

## Siguiente
Cerrada con aprobación sobre la revisión 62615cd8e16f.
