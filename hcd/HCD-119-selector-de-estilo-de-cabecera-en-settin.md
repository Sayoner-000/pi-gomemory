# Selector de estilo de cabecera en /settings y /header con 4 variantes

ID: HCD-119
Tipo: feature
Carril: fast
Motivo: Feature acotada en extensión de cabecera y UIPrefs con decisiones ya cerradas por la persona

## Intención
Reemplazar la gota ASCII antigua por la mascota pixel-art oficial en medios bloques (`mascota-dark.ans`) remapeada dinámicamente a los colores del tema activo de Pi, y ofrecer un selector de 4 estilos limpios (`mascot`, `block`, `signal`, `minimal`) desde `/settings` (con vista previa en vivo) y `/header`, persistiendo en `~/.pi-gomemory/ui.json`.


## Alcance
Incluido: añadir el campo `header_style` (`mascot`, `block`, `signal`, `minimal`; defecto `mascot`) a `UIPrefs` (`pkg/installer/ui_prefs.go`) para preservar la preferencia en `~/.pi-gomemory/ui.json`; reemplazar en `extensions/gomemory-banner.ts` el arte ASCII antiguo de 52 líneas por la mascota pixel-art estática de 15 filas (`▀ ▄ █`, fondo transparente) con remapeo dinámico de sus 7 colores RGB a los tokens del tema activo (`accent`, `border`, `text`, `scrollbarTrack`, `selectedBg`, mezcla `error`+`text` y `error`); ofrecer 4 estilos (`mascot`, `block`, `signal`, `minimal`) con fallback limpio en terminales estrechas y tarjeta de detalles debajo; inyectar `Header style` en `/settings` de Pi (junto a `Theme`, con vista previa en vivo y reversión con Escape) y registrar `/header [estilo]`.
Excluido: animación en Pi (solo mascota estática); gota ASCII antigua, Braille `halo`, `shadow`, `monogram` y `braille`; modificar el archivo de preferencias nativo de Pi; cambiar el pie de estado.

## ¿Qué pasa si no lo hacemos?
Todas las sesiones de `pi-gomemory` quedan fijas en la gota artística grande, sin opción de cambiar a un wordmark tipográfico adaptado al tema ni a una cabecera compacta desde `/settings` o `/header`.

## Alternativa más barata
Controlar el estilo solo mediante una variable de entorno (`PI_GOMEMORY_HEADER`), pero obliga a editar el perfil del shell y no ofrece selector interactivo ni vista previa en vivo dentro de Pi.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Persistir header_style (droplet, block, shadow, minimal) en UIPrefs de Go sin romper preferencias existentes → `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1`
- [x] 2. Renderizar las 4 variantes de cabecera (droplet, block, shadow, minimal) con adaptación al tema, ancho estrecho, selector en /settings y comando /header → `node --test tests/gomemory-banner.test.mjs`
- [x] 3. Ejecutar regresión completa de Go y tests Node → `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 07:15 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/theme_palettes_test.go:156:78: unknown field HeaderStyle in struct literal of type UIPrefs
      pkg/installer/theme_palettes_test.go:156:91: undefined: HeaderDroplet
      pkg/installer/theme_palettes_test.go:170:34: def.HeaderStyle undefined (type UIPrefs has no field or method HeaderStyle)
      pkg/installer/theme_palettes_test.go:170:49: undefined: HeaderDroplet
      pkg/installer/theme_palettes_test.go:171:66: def.HeaderStyle undefined (type UIPrefs has no field or method HeaderStyle)
      pkg/installer/theme_palettes_test.go:171:79: undefined: HeaderDroplet
      pkg/installer/theme_palettes_test.go:174:7: undefined: ValidHeaderStyle
      pkg/installer/theme_palettes_test.go:178:5: undefined: ValidHeaderStyle
      pkg/installer/theme_palettes_test.go:183:26: undefined: HeaderStyle
      pkg/installer/theme_palettes_test.go:183:38: undefined: HeaderBlock
      pkg/installer/theme_palettes_test.go:183:38: too many errors
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-12 07:17 -05:00 · tarea 2 · rojo observado · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 1)
          at ModuleLoader.importForEntryPoint (node:internal/modules/esm/loader:372:21)
          at Module.executeUserEntryPoint [as runMain] (node:internal/modules/run_main:184:34)
          at node:internal/main/run_main_module:33:47
      Node.js v26.15.0
      ✖ tests/gomemory-banner.test.mjs (103.478167ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 109.256041
      ✖ failing tests:
      test at tests/gomemory-banner.test.mjs:1:1
      ✖ tests/gomemory-banner.test.mjs (103.478167ms)
        'test failed'
- 2026-12-12 07:18 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.318s
- 2026-12-12 07:18 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (1.434042ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.143208ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.257959ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.082666ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.084292ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (2.154792ms)
      ✔ HCD-119: las 4 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (2.365666ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.647667ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 160.379458
- 2026-12-12 07:18 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.248s
      ok  	pi-gomemory/pkg/installer	112.269s
      ok  	pi-gomemory/pkg/tui	1.143s
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.79425ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.016333ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.301834ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.089208ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.086584ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.33525ms)
      ✔ HCD-119: las 4 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (1.631917ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.2965ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (3.737875ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 127.504042
- 2026-12-12 07:30 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.376s
- 2026-12-12 07:30 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (1.185042ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.040375ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.241ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.077667ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.086375ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.226708ms)
      ✔ HCD-119: las 6 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (2.235791ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.404792ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 131.601458
- 2026-12-12 07:31 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.318s
      ok  	pi-gomemory/pkg/installer	111.545s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.722333ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.916416ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.218542ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.07175ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.078666ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.32625ms)
      ✔ HCD-119: las 7 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (1.739125ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.530125ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (2.371042ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 117.164167
- 2026-12-12 07:33 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.255s
- 2026-12-12 07:33 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.960167ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.57975ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.234042ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.075917ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.081833ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.411542ms)
      ✔ HCD-119: las 7 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (2.673916ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.592ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 120.806167
- 2026-12-12 07:33 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.248s
      ok  	pi-gomemory/pkg/installer	113.614s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.772709ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.868375ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.231583ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.076416ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.116625ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.987209ms)
      ✔ HCD-119: las 7 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (1.743583ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.582709ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (3.836667ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 103.560083
- 2026-12-12 08:26 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.266s
- 2026-12-12 08:26 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (1.191708ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.099042ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.267583ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.083417ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.092875ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.413375ms)
      ✔ HCD-119: las 7 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (2.66825ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (2.023958ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 126.83975
- 2026-12-12 08:27 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.242s
      ok  	pi-gomemory/pkg/installer	113.436s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.6135ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.745625ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.221042ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.070916ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.079667ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.932417ms)
      ✔ HCD-119: las 7 variantes de cabecera respetan el ancho, usan tokens del tema y persisten en ui.json (1.51225ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.433416ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (2.557166ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 103.684375
- 2026-12-12 08:43 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.374s
- 2026-12-12 08:43 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (1.09675ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.930708ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.246791ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.077167ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.084ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.140833ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (1.880917ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.186041ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 112.661
- 2026-12-12 08:43 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.212s
      ok  	pi-gomemory/pkg/installer	112.419s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.933125ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.893583ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.22325ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.0775ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.081333ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.982291ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (1.538083ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.131917ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (1.937125ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 101.687584
- 2026-12-12 08:47 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.215s
- 2026-12-12 08:47 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.899291ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.272084ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.263542ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.082625ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.085084ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (3.008417ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (3.09875ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (2.286458ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 123.383166
- 2026-12-12 08:47 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.212s
      ok  	pi-gomemory/pkg/installer	106.546s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.79975ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.7445ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.224916ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.073625ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.081458ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.981583ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (1.511083ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.196333ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (3.833834ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 101.87575
- 2026-12-12 08:51 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.370s
- 2026-12-12 08:51 -05:00 · tarea 2 · falló · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 1)
      test at tests/gomemory-banner.test.mjs:125:1
      ✖ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (0.430583ms)
        AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /[^\s▀▄█]/. Input:
        ' ▀█▀██▀████▀▀▀▀███▀▀▀▀██▀   ━━━━━━━━━━━━━━   Harness Continual Development'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-banner.test.mjs:144:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: ' ▀█▀██▀████▀▀▀▀███▀▀▀▀██▀   ━━━━━━━━━━━━━━   Harness Continual Development',
          expected: /[^\s▀▄█]/,
          operator: 'doesNotMatch',
          diff: 'simple'
        }
- 2026-12-12 08:51 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.239s
- 2026-12-12 08:51 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (5.386708ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.421125ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.254375ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.08025ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.088292ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.077167ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (2.505791ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.722791ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 198.373375
- 2026-12-12 08:52 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.207s
      ok  	pi-gomemory/pkg/installer	113.760s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (1.066417ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (1.067292ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.251833ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.0775ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.086458ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.069042ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (1.654459ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.12025ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (4.479542ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 107.778
- 2026-12-12 09:18 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run 'TestHCD119HeaderStylePrefs|TestInstallThemeByNameAndUIPrefs' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.497s
- 2026-12-12 09:18 -05:00 · tarea 2 · verde · vigente · `node --test tests/gomemory-banner.test.mjs` (salida 0)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.739ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.777542ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.200584ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.066209ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.075375ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.949792ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (1.918834ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.161958ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 98.38725
- 2026-12-12 09:18 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test -race ./... && node --test tests/gomemory-banner.test.mjs tests/gomemory-hcd115-theme.test.mjs` (salida 0)
      ok  	pi-gomemory	3.150s
      ok  	pi-gomemory/pkg/installer	111.198s
      ok  	pi-gomemory/pkg/tui	(cached)
      ✔ los estados del plugin tienen su propia fila predeterminada en el pie (0.585375ms)
      ✔ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (0.692916ms)
      ✔ lee el inventario vivo de Pi y restaura el método incluso si falla el montaje (0.209084ms)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.06725ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.07775ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (0.942208ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (2.029666ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (1.130916ms)
      ✔ sincroniza Herdr con cada cambio de theme en settings.json (2.100625ms)
      ℹ tests 9
      ℹ suites 0
      ℹ pass 9
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 96.364917

## Siguiente
Cerrada con aprobación sobre la revisión c146178802ce.
