# Fondo del tema, colores de Claude Code Usage y ajuste de ancho en /sidebar

ID: HCD-105
Tipo: fix
Carril: fast
Motivo: Fix visual acotado con reproducción exacta en captura, sin decisiones abiertas

## Intención
Pintar `/sidebar` (completo y minimizado) con el fondo de superficie del tema activo (`toolPendingBg` / `panelBg`) sin recortar recuadros negros sobre el chat ni perder el fondo tras resets ANSI internos, colorear con tokens del tema todas las etiquetas de `Claude Code Usage` y ajustar las líneas truncadas al ancho interno del panel.

## Reproducción
Al cambiar a un tema como `rosepine` (`pi-gomemory-setup theme rosepine`) y abrir `/sidebar` en Pi 1.9.0:
1. `renderSidebar` y `renderSidebarMinimized` en `extensions/gomemory-sidebar.ts` no aplican `theme.bg("toolPendingBg", ...)`, por lo que el overlay pinta fondo negro del terminal y recorta un rectángulo negro sobre los mensajes con `userMessageBg` (`#26233a` en `rosepine`).
2. Las filas de `Claude Code Usage` (`Hoy:`, `Semana:`, `Total:` y `tokens (N msgs)`) no pasan por `theme.fg(...)` y heredan el color por defecto del terminal (verde en la captura).
3. El pie ` /sidebar min: compactar / restaurar` (37 cols) y `Semana: 121.1M tokens (361 msgs)` desbordan el ancho interno de 34 columnas y se truncan con `…`.

Comprobación automatizada de reproducción: `node --test tests/gomemory-sidebar.test.mjs`.

## Alcance
Incluido: (1) envolver cada fila de `renderSidebar` y `renderSidebarMinimized` en `extensions/gomemory-sidebar.ts` con el fondo de superficie del tema (`theme.bg("toolPendingBg", ...)`), reaplicando el fondo tras cualquier reset completo (`\x1b[0m` / `\x1b[49m`) que emitan estilos internos (`theme.style`) para que el fondo cubra de borde a borde sin huecos negros; (2) pintar con `theme.fg("muted", ...)` / `theme.fg("text", ...)` las etiquetas y sufijos de `Claude Code Usage` (sin texto sin colorear); (3) acortar la línea de ayuda inferior (` /sidebar min: compactar`) y compactar las filas de `Claude Code Usage` para que quepan completas en `OVERLAY_WIDTH = 36` (34 cols internas) sin truncarse; (4) añadir pruebas unitarias en `tests/gomemory-sidebar.test.mjs`, validar cobertura de glifos (`TestHCD101GlyphCoverage`) y verificar en Pi 1.9.0 real con el tema `rosepine`.
Excluido: rediseñar la estructura de secciones de `/sidebar`, cambiar el ancho `OVERLAY_WIDTH = 36`, tocar el compositor interno de Pi (`@earendil-works/pi-tui`) o modificar otras extensiones.

## ¿Qué pasa si no lo hacemos?
Al cambiar a cualquier tema con `userMessageBg` más claro que negro (como `rosepine`, `nord`, `catppuccin` o `claude`), `/sidebar` recorta recuadros negros sobre el chat, muestra texto verde sin tematizar en `Claude Code Usage` y trunca el pie y los contadores de mensajes.

## Alternativa más barata
Cambiar solo `Claude Code Usage` sin pintar el fondo del overlay dejaría intactos los recuadros negros sobre el chat al cambiar de tema. Normas aplicables: Constitución §0, §3, §10; Playbook `HCD-FLOW-01`, `HCD-TDD-01`, `HCD-EVIDENCE-01`.

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->

## Checklist
- [x] 1. La reproducción ya no falla: `renderSidebar` y `renderSidebarMinimized` en `extensions/gomemory-sidebar.ts` aplican el fondo `toolPendingBg` de borde a borde sin huecos tras resets ANSI, colorean toda la sección `Claude Code Usage` con tokens del tema y evitan truncado en 36 columnas → `node --test tests/gomemory-sidebar.test.mjs`
- [x] 2. Validar cobertura de glifos en las 4 Nerd Fonts y regresión completa de extensiones Node (sin rojo previo: regresión de cobertura y extensiones) → `go test ./pkg/installer -run "TestHCD101GlyphCoverage|TestHCD101PaletteContrast" -count=1 && node --test tests/*.test.mjs`
- [x] 3. Compilar e instalar en Pi local y verificar el render real de `/sidebar` en Pi 1.9.0 con tema `rosepine` (sin rojo previo: observación directa sobre Pi real) → observación directa sobre Pi 1.9.0 real con tema rosepine

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 10:57 -05:00 · tarea 1 · rojo observado · caducada · `node --test tests/gomemory-sidebar.test.mjs` (salida 1)
        name: 'AssertionError'
        expected: true
        actual: false
        operator: '=='
        stack: |-
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory/tests/gomemory-sidebar.test.mjs:79:10)
          Test.runInAsyncScope (node:async_hooks:214:14)
          Test.run (node:internal/test_runner/test:1047:25)
          Test.start (node:internal/test_runner/test:944:17)
          startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 148.341983
- 2026-12-10 10:57 -05:00 · tarea 1 · falló · caducada · `node --test tests/gomemory-sidebar.test.mjs` (salida 1)
        code: 'ERR_ASSERTION'
        name: 'AssertionError'
        expected: true
        operator: '=='
        stack: |-
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory/tests/gomemory-sidebar.test.mjs:94:9)
          Test.runInAsyncScope (node:async_hooks:214:14)
          Test.run (node:internal/test_runner/test:1047:25)
          Test.start (node:internal/test_runner/test:944:17)
          startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 116.514045
- 2026-12-10 10:58 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-sidebar.test.mjs` (salida 0)
      TAP version 13
      # Subtest: HCD-105 sidebar: fondo del tema de borde a borde, Claude Code Usage coloreado y sin truncado en 36 cols
      ok 1 - HCD-105 sidebar: fondo del tema de borde a borde, Claude Code Usage coloreado y sin truncado en 36 cols
        ---
        duration_ms: 13.682951
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 144.970068
- 2026-12-10 10:58 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer -run "TestHCD101GlyphCoverage|TestHCD101PaletteContrast" -count=1 && node --test tests/*.test.mjs` (salida 0)
      ok 80 - single-tag byte-exact snapshot ignores working tree
        ---
        duration_ms: 83.775924
        type: 'test'
        ...
      # Subtest: record-only mismatches are unknown; export missing canonical fails before writes
      ok 81 - record-only mismatches are unknown; export missing canonical fails before writes
        ---
        duration_ms: 125.006397
        type: 'test'
        ...
      1..81
      # tests 81
      # suites 0
      # pass 81
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 2201.690086
- 2026-12-10 10:59 -05:00 · tarea 3 · manual · vigente
      Compilado e instalado en /root/.pi/agent/extensions/gomemory-sidebar.ts y verificado sobre Pi 1.9.0 real con tema rosepine: todas las filas llevan toolPendingBg (#26233a) de borde a borde preservado tras resets ANSI, Claude Code Usage totalmente coloreado con tokens del tema y 0 líneas truncadas en 36 columnas.

## Siguiente
Cerrada con aprobación sobre la revisión 407067eecd9f.
