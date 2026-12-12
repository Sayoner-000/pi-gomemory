# Asistente visual interactivo, 9 temas Pi, Nerd Fonts y glifos en install y update

ID: HCD-096
Tipo: feature
Carril: fast
Motivo: Plan ya aprobado con todas las decisiones de alcance y comportamiento cerradas

## Intención
Incorporar en `pi-gomemory-setup install` y `update` un asistente visual interactivo en Go (alineado con `agy-gomemory`) con 9 paletas de temas Pi y vista previa en vivo, 4 Nerd Fonts embebidas (`JetBrainsMono`, `FiraCode`, `MesloLGS`, `Symbols`) con rollback en `uninstall`, selección unificada de componentes del meta-harness y servidores MCP (`gomemory`, `codegraph`, `codemode`), y preferencia de glifos (`auto`/`nerd`/`unicode`) aprovechada por las extensiones de Pi.

## Alcance
Incluido: dependencia `golang.org/x/term`; persistencia atómica de preferencias visuales en `~/.pi-gomemory/ui.json` (tema, estilo de glifos, instalación de fuentes); 9 paletas curadas con contraste WCAG ≥ 4.5:1 y generación de temas Pi JSON (`gomemory`, `claude`, `tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian`, `emerald`); 4 Nerd Fonts `.ttf.gz` embebidas con instalación atómica multiplataforma, registro en `manifest.json`, chequeo en `doctor` y retirada limpia en `uninstall`; motor TUI ligero en Go (`Select`, `MultiSelect`, `ConfirmBox` estilo OpenCode) con vista previa en vivo y soporte `/dev/tty` (HCD-062); integración en `install`, `update`, `theme`, `fonts` y `profile export/import` con `--yes` para modo desatendido; helper `extensions/gomemory-glyphs.ts` integrado en `gomemory-status.ts`, `gomemory-sidebar.ts`, `gomemory-tasks.ts` y `gomemory-banner.ts`.
Excluido: cambios a la arquitectura de `agy-gomemory`, configuración automática de la fuente dentro de emuladores de terminal externos (iTerm2/Kitty/WezTerm/Terminal.app), descarga de fuentes desde internet en tiempo de instalación y modificación de servidores MCP personalizados del usuario (C-003).

## ¿Qué pasa si no lo hacemos?
`pi-gomemory-setup` mantiene un instalador solo de texto plano con un único tema (`gomemory`), un selector numérico básico para herramientas (HCD-076) separado de MCP/codemode, sin instalación asistida de Nerd Fonts y sin aprovechar glifos Nerd Font en Pi, ofreciendo una experiencia inferior a la ya lograda en `agy-gomemory`.

## Alternativa más barata
Añadir únicamente flags de CLI (`--theme`, `--fonts`) sin asistente visual interactivo ni vista previa en vivo; no resuelve la necesidad de asistencia visual ni la exploración en vivo de paletas y glifos al instalar o actualizar.

## Decisiones históricas respetadas
- **HCD-036**: `configTarget` preserva symlinks en `settings.json`, `mcp.json` y `ui.json`.
- **HCD-062**: apertura de `/dev/tty` cuando `stdin` es `/dev/null` (como en `curl | bash`), degradando a modo no interactivo si no hay TTY.
- **HCD-066**: `InstallThemeByName` conserva `hideThinkingBlock` y `quietStartup` sin pisar elecciones previas del usuario.
- **HCD-076**: el asistente consume el catálogo único `Catalog()` manteniendo los componentes obligatorios (`pi`, `mem`) bloqueados.

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->

## Checklist
- [x] 1. Añadir `golang.org/x/term`, preferencias UI (`ui_prefs.go`), 9 paletas WCAG ≥ 4.5:1 (`palettes.go`) y generador de temas Pi (`theme.go`) → `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'`
- [x] 2. Embeber las 4 Nerd Fonts (`JetBrainsMono`, `FiraCode`, `MesloLGS`, `Symbols`), instalar/detectar/desinstalar atómicamente (`fonts.go`) e integrarlas en `manifest.go`, `uninstall.go` y `doctor.go` → `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'`
- [x] 3. Implementar el motor TUI ligero (`tui.go`), vista previa en vivo (`wizard_preview.go`) y el asistente unificado de 7 pasos (`wizard.go`) → `go test -v ./pkg/installer -run 'TestTUI|TestWizard'`
- [x] 4. Integrar el asistente y flags (`--yes`, `--theme`, `--glyphs`, `--fonts/--no-fonts`, subcomandos `theme` y `fonts`) en `install`, `update`, `profile` y `main.go` → `go test -v . ./pkg/installer -run 'TestUpdate|TestInstall|TestProfile|TestCLI'`
- [x] 5. Crear `extensions/gomemory-glyphs.ts`, registrarlo en `extension.go` e integrarlo en `gomemory-status.ts`, `gomemory-sidebar.ts`, `gomemory-tasks.ts` y `gomemory-banner.ts` con fallback Unicode → `node --test tests/gomemory-glyphs.test.mjs`
- [x] 6. Verificar toda la suite sin regresiones (`go vet ./...`, `go test ./...` y tests de extensiones) → `go vet ./... && go test ./...`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 04:05 -05:00 · tarea 1 · verde · caducada · `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'` (salida 0)
      === RUN   TestPalettePresetsContrastAndThemeJSON
      --- PASS: TestPalettePresetsContrastAndThemeJSON (0.00s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.04s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.247s
- 2026-12-10 04:05 -05:00 · tarea 2 · verde · caducada · `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'` (salida 0)
      === RUN   TestBundledFonts
      --- PASS: TestBundledFonts (0.18s)
      === RUN   TestUninstallFonts
      --- PASS: TestUninstallFonts (0.14s)
      === RUN   TestDoctorFontsAndTheme
      --- PASS: TestDoctorFontsAndTheme (0.62s)
      PASS
      ok  	pi-gomemory/pkg/installer	1.147s
- 2026-12-10 04:05 -05:00 · tarea 3 · verde · caducada · `go test -v ./pkg/installer -run 'TestTUI|TestWizard'` (salida 0)
      === RUN   TestTUISelectMultiSelectAndConfirmBox
      --- PASS: TestTUISelectMultiSelectAndConfirmBox (0.00s)
      === RUN   TestWizardFullFlowAndCancel
      --- PASS: TestWizardFullFlowAndCancel (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.241s
- 2026-12-10 04:05 -05:00 · tarea 4 · verde · caducada · `go test -v . ./pkg/installer -run 'TestUpdate|TestInstall|TestProfile|TestCLI'` (salida 0)
          --- PASS: TestProfileImportRejectsUnsafeTargets/foreign-link (0.00s)
          --- PASS: TestProfileImportRejectsUnsafeTargets/unverified-external (0.00s)
          --- PASS: TestProfileImportRejectsUnsafeTargets/unknown-preference (0.00s)
          --- PASS: TestProfileImportRejectsUnsafeTargets/trailing-json (0.00s)
      === RUN   TestProfileExportAllowlist
      --- PASS: TestProfileExportAllowlist (0.39s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.01s)
      === RUN   TestUpdateReplacesBinary
      === PAUSE TestUpdateReplacesBinary
      === RUN   TestUpdateRejectsBadChecksum
      === PAUSE TestUpdateRejectsBadChecksum
      === CONT  TestInstallMCPServersPreservesCodemode
      === CONT  TestUpdateRejectsBadChecksum
      === CONT  TestUpdateReplacesBinary
      --- PASS: TestUpdateRejectsBadChecksum (0.01s)
      --- PASS: TestUpdateReplacesBinary (0.01s)
      --- PASS: TestInstallMCPServersPreservesCodemode (0.02s)
      PASS
      ok  	pi-gomemory/pkg/installer	4.549s
- 2026-12-10 04:05 -05:00 · tarea 5 · verde · caducada · `node --test tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ readConfiguredGlyphMode lee ui.json y respeta override PI_GOMEMORY_GLYPHS (0.855125ms)
      ✔ resolveGlyphs selecciona nerd o unicode según preferencia y detección de Nerd Fonts (0.611583ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 81.0685
- 2026-12-10 04:07 -05:00 · tarea 1 · falló · caducada · `go test -v ./pkg/installer -run TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs` (salida 127)
      sh: TestInstallThemeByNameAndUIPrefs: command not found
- 2026-12-10 04:07 -05:00 · tarea 2 · falló · caducada · `go test -v ./pkg/installer -run TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme` (salida 127)
      sh: TestUninstallFonts: command not found
      sh: TestDoctorFontsAndTheme: command not found
- 2026-12-10 04:07 -05:00 · tarea 3 · falló · caducada · `go test -v ./pkg/installer -run TestTUI|TestWizard` (salida 127)
      sh: TestWizard: command not found
- 2026-12-10 04:07 -05:00 · tarea 4 · falló · caducada · `go test -v . ./pkg/installer -run TestCLI|TestInstallFlagsParsing|TestProfileExportAllowlist|TestProfileRoundTrip|TestHCD084Help|TestHCD084UpdateRunsSkills` (salida 127)
      sh: TestInstallFlagsParsing: command not found
      sh: TestProfileExportAllowlist: command not found
      sh: TestProfileRoundTrip: command not found
      sh: TestHCD084Help: command not found
      sh: TestHCD084UpdateRunsSkills: command not found
- 2026-12-10 04:07 -05:00 · tarea 5 · verde · caducada · `node --test tests/gomemory-glyphs.test.mjs` (salida 0)
      ✔ readConfiguredGlyphMode lee ui.json y respeta override PI_GOMEMORY_GLYPHS (4.708209ms)
      ✔ resolveGlyphs selecciona nerd o unicode según preferencia y detección de Nerd Fonts (8.312ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 96.432875
- 2026-12-10 04:14 -05:00 · tarea 1 · verde · caducada · `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'` (salida 0)
      === RUN   TestPalettePresetsContrastAndThemeJSON
      --- PASS: TestPalettePresetsContrastAndThemeJSON (0.00s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.01s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.202s
- 2026-12-10 04:14 -05:00 · tarea 2 · verde · caducada · `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'` (salida 0)
      === RUN   TestBundledFonts
      --- PASS: TestBundledFonts (0.14s)
      === RUN   TestUninstallFonts
      --- PASS: TestUninstallFonts (0.10s)
      === RUN   TestDoctorFontsAndTheme
      --- PASS: TestDoctorFontsAndTheme (0.66s)
      PASS
      ok  	pi-gomemory/pkg/installer	1.088s
- 2026-12-10 04:14 -05:00 · tarea 3 · verde · caducada · `go test -v ./pkg/installer -run 'TestTUI|TestWizard'` (salida 0)
      === RUN   TestTUISelectMultiSelectAndConfirmBox
      --- PASS: TestTUISelectMultiSelectAndConfirmBox (0.00s)
      === RUN   TestWizardFullFlowAndCancel
      --- PASS: TestWizardFullFlowAndCancel (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.210s
- 2026-12-10 04:14 -05:00 · tarea 4 · verde · caducada · `go test -v . ./pkg/installer -run 'TestCLI|TestInstallFlagsParsing|TestProfileExportAllowlist|TestProfileRoundTrip|TestHCD084Help|TestHCD084UpdateRunsSkills'` (salida 0)
      === RUN   TestHCD084UpdateRunsSkills
      --- PASS: TestHCD084UpdateRunsSkills (0.00s)
      === RUN   TestHCD084Help
      --- PASS: TestHCD084Help (0.00s)
      === RUN   TestCLIThemeAndFontsCommands
      --- PASS: TestCLIThemeAndFontsCommands (0.13s)
      === RUN   TestInstallFlagsParsing
      --- PASS: TestInstallFlagsParsing (0.00s)
      PASS
      ok  	pi-gomemory	0.317s
      === RUN   TestProfileRoundTrip
      --- PASS: TestProfileRoundTrip (0.19s)
      === RUN   TestProfileExportAllowlist
      --- PASS: TestProfileExportAllowlist (0.37s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.762s
- 2026-12-10 04:14 -05:00 · tarea 5 · verde · caducada · `node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.120666ms)
      ✔ tokens: aviso de presupuesto (0.497041ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.501166ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.090125ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.047292ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.516375ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.134417ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.045166ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.347042ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (996.408083ms)
      ✔ single-tag byte-exact snapshot ignores working tree (160.170584ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (196.830833ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1155.2885
- 2026-12-10 04:15 -05:00 · tarea 6 · falló · caducada · `PI_GOMEMORY_SKIP_DEPS=1 go vet ./... && PI_GOMEMORY_SKIP_DEPS=1 go test ./...` (salida 1)
      as[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2802017921/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestHCD012Sidebar (0.11s)
          hcd012_sidebar_test.go:13: gomemory-sidebar.ts todavía contiene Connected
      FAIL
      FAIL	pi-gomemory/pkg/installer	52.921s
      FAIL
- 2026-12-10 04:16 -05:00 · tarea 6 · falló · caducada · `PI_GOMEMORY_SKIP_DEPS=1 go vet ./... && PI_GOMEMORY_SKIP_DEPS=1 go test ./... && node --test tests/*.test.mjs` (salida 1)
      omemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2296673878/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      FAIL
      FAIL	pi-gomemory/pkg/installer	65.469s
      FAIL
- 2026-12-10 04:17 -05:00 · tarea 1 · verde · caducada · `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'` (salida 0)
      === RUN   TestPalettePresetsContrastAndThemeJSON
      --- PASS: TestPalettePresetsContrastAndThemeJSON (0.00s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.04s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.252s
- 2026-12-10 04:17 -05:00 · tarea 2 · verde · caducada · `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'` (salida 0)
      === RUN   TestBundledFonts
      --- PASS: TestBundledFonts (0.17s)
      === RUN   TestUninstallFonts
      --- PASS: TestUninstallFonts (0.13s)
      === RUN   TestDoctorFontsAndTheme
      --- PASS: TestDoctorFontsAndTheme (0.60s)
      PASS
      ok  	pi-gomemory/pkg/installer	1.102s
- 2026-12-10 04:17 -05:00 · tarea 3 · verde · caducada · `go test -v ./pkg/installer -run 'TestTUI|TestWizard'` (salida 0)
      === RUN   TestTUISelectMultiSelectAndConfirmBox
      --- PASS: TestTUISelectMultiSelectAndConfirmBox (0.00s)
      === RUN   TestWizardFullFlowAndCancel
      --- PASS: TestWizardFullFlowAndCancel (0.04s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.265s
- 2026-12-10 04:17 -05:00 · tarea 4 · verde · caducada · `go test -v . ./pkg/installer -run 'TestCLI|TestInstallFlagsParsing|TestProfileExportAllowlist|TestProfileRoundTrip|TestHCD084Help|TestHCD084UpdateRunsSkills'` (salida 0)
      === RUN   TestHCD084UpdateRunsSkills
      --- PASS: TestHCD084UpdateRunsSkills (0.02s)
      === RUN   TestHCD084Help
      --- PASS: TestHCD084Help (0.00s)
      === RUN   TestCLIThemeAndFontsCommands
      --- PASS: TestCLIThemeAndFontsCommands (0.34s)
      === RUN   TestInstallFlagsParsing
      --- PASS: TestInstallFlagsParsing (0.00s)
      PASS
      ok  	pi-gomemory	0.557s
      === RUN   TestProfileRoundTrip
      --- PASS: TestProfileRoundTrip (1.42s)
      === RUN   TestProfileExportAllowlist
      --- PASS: TestProfileExportAllowlist (2.35s)
      PASS
      ok  	pi-gomemory/pkg/installer	3.957s
- 2026-12-10 04:18 -05:00 · tarea 5 · verde · caducada · `node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.148375ms)
      ✔ tokens: aviso de presupuesto (1.355667ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.402125ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.069875ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.047708ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (1.210459ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.20325ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.065458ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.49ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1299.094208ms)
      ✔ single-tag byte-exact snapshot ignores working tree (228.949292ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (335.373125ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1464.46775
- 2026-12-10 04:19 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test -timeout 3m ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.283875ms)
      ✔ tokens: aviso de presupuesto (0.510166ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.979417ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.062625ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.038083ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.349875ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.06175ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.032958ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.575542ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1164.179958ms)
      ✔ single-tag byte-exact snapshot ignores working tree (169.805792ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (213.429208ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1331.337459
- 2026-12-10 04:19 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.49575ms)
      ✔ tokens: aviso de presupuesto (1.033542ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.4175ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.05425ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.034417ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.361708ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.059917ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.032833ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.307ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1049.886042ms)
      ✔ single-tag byte-exact snapshot ignores working tree (157.023125ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (203.564042ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1241.774125
- 2026-12-10 04:33 -05:00 · tarea 1 · verde · caducada · `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'` (salida 0)
      === RUN   TestPalettePresetsContrastAndThemeJSON
      --- PASS: TestPalettePresetsContrastAndThemeJSON (0.00s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.01s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.452s
- 2026-12-10 04:33 -05:00 · tarea 2 · verde · caducada · `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'` (salida 0)
      === RUN   TestBundledFonts
      --- PASS: TestBundledFonts (0.16s)
      === RUN   TestUninstallFonts
      --- PASS: TestUninstallFonts (0.10s)
      === RUN   TestDoctorFontsAndTheme
      --- PASS: TestDoctorFontsAndTheme (0.74s)
      PASS
      ok  	pi-gomemory/pkg/installer	1.208s
- 2026-12-10 04:33 -05:00 · tarea 3 · verde · caducada · `go test -v ./pkg/installer -run 'TestTUI|TestWizard'` (salida 0)
      === RUN   TestTUISelectMultiSelectAndConfirmBox
      --- PASS: TestTUISelectMultiSelectAndConfirmBox (0.00s)
      === RUN   TestWizardFullFlowAndCancel
      --- PASS: TestWizardFullFlowAndCancel (0.00s)
      === RUN   TestWizardThemePicker
      --- PASS: TestWizardThemePicker (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.199s
- 2026-12-10 04:33 -05:00 · tarea 4 · verde · caducada · `go test -v . ./pkg/installer -run 'TestCLI|TestInstallFlagsParsing|TestProfileExportAllowlist|TestProfileRoundTrip|TestHCD084Help|TestHCD084UpdateRunsSkills'` (salida 0)
      === RUN   TestHCD084UpdateRunsSkills
      --- PASS: TestHCD084UpdateRunsSkills (0.00s)
      === RUN   TestHCD084Help
      --- PASS: TestHCD084Help (0.00s)
      === RUN   TestCLIThemeAndFontsCommands
      --- PASS: TestCLIThemeAndFontsCommands (0.13s)
      === RUN   TestInstallFlagsParsing
      --- PASS: TestInstallFlagsParsing (0.00s)
      PASS
      ok  	pi-gomemory	0.312s
      === RUN   TestProfileRoundTrip
      --- PASS: TestProfileRoundTrip (0.20s)
      === RUN   TestProfileExportAllowlist
      --- PASS: TestProfileExportAllowlist (0.38s)
      PASS
      ok  	pi-gomemory/pkg/installer	0.778s
- 2026-12-10 04:33 -05:00 · tarea 5 · verde · caducada · `node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.123458ms)
      ✔ tokens: aviso de presupuesto (0.5645ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.407667ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.059417ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.040292ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.340292ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.061625ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.032959ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.332375ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (987.724166ms)
      ✔ single-tag byte-exact snapshot ignores working tree (185.249917ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (199.558167ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1165.534958
- 2026-12-10 04:33 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.284542ms)
      ✔ tokens: aviso de presupuesto (0.490875ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.399875ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.04725ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.033875ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.374167ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.061334ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.034208ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.2975ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (991.616625ms)
      ✔ single-tag byte-exact snapshot ignores working tree (153.505834ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (203.518ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1137.207833
- 2026-12-10 04:36 -05:00 · tarea 1 · verde · vigente · `go test -v ./pkg/installer -run 'TestPalettePresetsContrastAndThemeJSON|TestInstallThemeByNameAndUIPrefs'` (salida 0)
      === RUN   TestPalettePresetsContrastAndThemeJSON
      --- PASS: TestPalettePresetsContrastAndThemeJSON (0.00s)
      === RUN   TestInstallThemeByNameAndUIPrefs
      --- PASS: TestInstallThemeByNameAndUIPrefs (0.01s)
      PASS
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 04:36 -05:00 · tarea 2 · verde · vigente · `go test -v ./pkg/installer -run 'TestBundledFonts|TestUninstallFonts|TestDoctorFontsAndTheme'` (salida 0)
      === RUN   TestBundledFonts
      --- PASS: TestBundledFonts (0.16s)
      === RUN   TestUninstallFonts
      --- PASS: TestUninstallFonts (0.10s)
      === RUN   TestDoctorFontsAndTheme
      --- PASS: TestDoctorFontsAndTheme (0.74s)
      PASS
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 04:36 -05:00 · tarea 3 · verde · vigente · `go test -v ./pkg/installer -run 'TestTUI|TestWizard'` (salida 0)
      === RUN   TestTUISelectMultiSelectAndConfirmBox
      --- PASS: TestTUISelectMultiSelectAndConfirmBox (0.00s)
      === RUN   TestWizardFullFlowAndCancel
      --- PASS: TestWizardFullFlowAndCancel (0.00s)
      === RUN   TestWizardThemePicker
      --- PASS: TestWizardThemePicker (0.00s)
      PASS
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 04:36 -05:00 · tarea 4 · verde · vigente · `go test -v . ./pkg/installer -run 'TestCLI|TestInstallFlagsParsing|TestProfileExportAllowlist|TestProfileRoundTrip|TestHCD084Help|TestHCD084UpdateRunsSkills'` (salida 0)
      === RUN   TestHCD084UpdateRunsSkills
      --- PASS: TestHCD084UpdateRunsSkills (0.00s)
      === RUN   TestHCD084Help
      --- PASS: TestHCD084Help (0.00s)
      === RUN   TestCLIThemeAndFontsCommands
      --- PASS: TestCLIThemeAndFontsCommands (0.13s)
      === RUN   TestInstallFlagsParsing
      --- PASS: TestInstallFlagsParsing (0.00s)
      PASS
      ok  	pi-gomemory	(cached)
      === RUN   TestProfileRoundTrip
      --- PASS: TestProfileRoundTrip (0.20s)
      === RUN   TestProfileExportAllowlist
      --- PASS: TestProfileExportAllowlist (0.38s)
      PASS
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 04:36 -05:00 · tarea 5 · verde · vigente · `node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.118625ms)
      ✔ tokens: aviso de presupuesto (1.109875ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.715083ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.065458ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.03675ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.625417ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.079417ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.038791ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.374541ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1103.941917ms)
      ✔ single-tag byte-exact snapshot ignores working tree (160.295333ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (249.467125ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1285.212833
- 2026-12-10 04:36 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.120208ms)
      ✔ tokens: aviso de presupuesto (1.074167ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.364833ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.044875ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.034542ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.320458ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.058542ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.033959ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.282709ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (919.048125ms)
      ✔ single-tag byte-exact snapshot ignores working tree (148.557208ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (187.158917ms)
      ℹ tests 50
      ℹ suites 0
      ℹ pass 50
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1066.864333

## Siguiente
Cerrada con aprobación sobre la revisión cf923930fa12.
