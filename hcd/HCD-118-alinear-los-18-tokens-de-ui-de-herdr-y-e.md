# Alinear los 18 tokens de UI de Herdr y eliminar tonos violeta en claude y emerald

ID: HCD-118
Tipo: fix
Carril: fast
Motivo: Desajuste visual demostrado con decisiones ya cerradas por la persona

## Intención
Completar los 18 tokens de UI de Herdr en [theme.custom] para que name = terminal no herede colores del emulador y armonizar los roles lila/violeta/lila_bg en claude y emerald sin alterar panel_bg

## Reproducción
1. En Herdr 0.9.5 con `[theme].name = "terminal"` y `pi-gomemory` v1.47.2 usando `theme = "claude"`, `~/.config/herdr/config.toml` solo tiene 12 de los 18 tokens de UI bajo `[theme.custom]`. Al faltar `subtext0`, `overlay0`, `overlay1`, `surface0`, `surface1` y `peach`, el sidebar y las pestañas inactivas heredan colores ANSI verdes del emulador, desentonando con la paleta cálida terracota/ámbar.
2. En `~/.pi/agent/themes/claude.json` (generado por `PiThemeJSON("claude")`), `lila` es `#c49bff`, `violeta` `#9f7aea` e `indigo`/`customMessageBg` `#31243b` (y en `emerald`, `#a78bfa`/`#7c6ae6`/`#1f2542`). Como `mdCode`, `customMessageLabel`, `syntaxType` y `thinkingXhigh` usan `lila`, el código inline en respuestas de Pi aparece en violeta brillante fuera de paleta.

## Alcance
Incluido: sustituir `Lila`, `Violeta` y `LilaBg` únicamente en las paletas `claude` (tonos cálidos arena/ámbar/arcilla) y `emerald` (tonos menta/jade/bosque) manteniendo contraste WCAG (≥ 4.5:1 texto, ≥ 3.0:1 dim); ampliar `updateHerdrTheme` en `pkg/installer/herdr_theme_colors.go` para gestionar los 18 tokens de UI de Herdr v0.9.5 (`accent`, `text`, `subtext0`, `overlay1`, `overlay0`, `sidebar_bg`, `surface_dim`, `surface0`, `surface1`, `active_row_bg`, `selection_bg`, `mauve`, `blue`, `teal`, `green`, `yellow`, `peach`, `red`) sin tocar `panel_bg` ni `[theme].name` (respeta HCD-107 y HCD-115); añadir pruebas unitarias y verificar la recarga real en Herdr y el JSON generado para Pi.
Excluido: modificar el lila/lavanda nativo de las otras 7 paletas (`gomemory`, `tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian`); cambiar `mdCode` a otro rol en `pkg/installer/theme.go`; escribir `panel_bg` o cambiar `[theme].name` en Herdr; alterar el perfil ANSI del emulador.

## ¿Qué pasa si no lo hacemos?
Herdr en modo `terminal` sigue pintando el sidebar y pestañas inactivas en verde heredado del emulador aunque Pi use `claude` o cualquier otra paleta curada, y `claude`/`emerald` siguen mostrando código inline y etiquetas en violeta ajeno a su identidad visual.

## Alternativa más barata
Cambiar manualmente `[theme].name` en `~/.config/herdr/config.toml` a un tema integrado de Herdr (p. ej. `vesper` o `gruvbox`), pero rompería la sincronización automática de las 9 paletas curadas de HCD-115 y no eliminaría el violeta de `claude` y `emerald` en Pi.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Armonizar Lila, Violeta y LilaBg en claude y emerald sin violeta y con contraste WCAG → `go test ./pkg/installer -run 'TestHCD118PaletteHarmony|TestPalettePresetsContrastAndThemeJSON|TestHCD110ThemeTextContrast|TestHCD114ThinkingBorderContrast' -count=1`
- [x] 2. Completar los 18 tokens de UI de Herdr v0.9.5 en [theme.custom] sin tocar panel_bg ni name = "terminal" → `go test . ./pkg/installer -run 'TestHCD118HerdrAllUITokens|TestHCD115HerdrCustomPreservesUserConfig|TestHCD115HerdrPaletteSync' -count=1`
- [x] 3. Ejecutar regresión completa de Go y tests Node de sincronización Herdr → `go vet ./... && go test -race ./... && node --test tests/gomemory-hcd115-theme.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 06:56 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run 'TestHCD118PaletteHarmony|TestPalettePresetsContrastAndThemeJSON|TestHCD110ThemeTextContrast|TestHCD114ThinkingBorderContrast' -count=1` (salida 1)
      --- FAIL: TestHCD118PaletteHarmony (0.00s)
          theme_palettes_test.go:182: claude.lila (#c49bff) tiene componente azul/violeta dominante (r=196, b=255)
          theme_palettes_test.go:182: claude.violeta (#9f7aea) tiene componente azul/violeta dominante (r=159, b=234)
          theme_palettes_test.go:182: claude.lila_bg (#31243b) tiene componente azul/violeta dominante (r=49, b=59)
          theme_palettes_test.go:198: emerald.lila (#a78bfa) tiene componente azul/violeta dominante (g=139, b=250)
          theme_palettes_test.go:198: emerald.violeta (#7c6ae6) tiene componente azul/violeta dominante (g=106, b=230)
          theme_palettes_test.go:198: emerald.lila_bg (#1f2542) tiene componente azul/violeta dominante (g=37, b=66)
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.388s
      FAIL
- 2026-12-12 06:57 -05:00 · tarea 2 · rojo observado · caducada · `go test . ./pkg/installer -run 'TestHCD118HerdrAllUITokens|TestHCD115HerdrCustomPreservesUserConfig|TestHCD115HerdrPaletteSync' -count=1` (salida 1)
              [theme]
              name = "terminal"
              auto_switch = false
              [theme.custom]
              text = "#f5efe6" # pi-gomemory: #f5efe6
              sidebar_bg = "#1a1715" # pi-gomemory: #1a1715
              active_row_bg = "#292421" # pi-gomemory: #292421
              selection_bg = "#362f2b" # pi-gomemory: #362f2b
              blue = "#d97757" # pi-gomemory: #d97757
              teal = "#e6a96b" # pi-gomemory: #e6a96b
              green = "#e07a5f" # pi-gomemory: #e07a5f
              yellow = "#f2c16b" # pi-gomemory: #f2c16b
              accent = "#e07a5f" # pi-gomemory: #e07a5f
              surface_dim = "#292421" # pi-gomemory: #292421
              mauve = "#f0b88f" # pi-gomemory: #f0b88f
              red = "#aa1122"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.203s
      FAIL
- 2026-12-12 06:57 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run 'TestHCD118PaletteHarmony|TestPalettePresetsContrastAndThemeJSON|TestHCD110ThemeTextContrast|TestHCD114ThinkingBorderContrast' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.242s
- 2026-12-12 06:57 -05:00 · tarea 2 · verde · vigente · `go test . ./pkg/installer -run 'TestHCD118HerdrAllUITokens|TestHCD115HerdrCustomPreservesUserConfig|TestHCD115HerdrPaletteSync' -count=1` (salida 0)
      ok  	pi-gomemory	0.414s
      ok  	pi-gomemory/pkg/installer	0.225s
- 2026-12-12 06:58 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test -race ./... && node --test tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.229s
      ok  	pi-gomemory/pkg/installer	152.257s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (2.061625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 91.289416

## Siguiente
Cerrada con aprobación sobre la revisión 564c0cf500a7.
