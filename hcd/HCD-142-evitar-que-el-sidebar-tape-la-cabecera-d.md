# Evitar que el sidebar tape la cabecera de Pi

ID: HCD-142
Tipo: fix
Carril: fast
Motivo: Solapamiento reproducido en Pi; corrección local de geometría

## Intención
Mantener visibles arte y tarjeta sin modificar temas ni reservar espacio en el chat

## Reproducción
Pi 1.10 en tmux a 120×42 con sidebar: se corta el borde derecho de la tarjeta; a 140×32 también puede cubrir arte. Comparar con /sidebar min y /sidebar. Esperado: arte y tarjeta caben en el ancho libre con una celda de separación.

## Alcance
Incluido: geometría de cabecera en extensions/gomemory-banner.ts y espacio del overlay en extensions/gomemory-sidebar.ts; pruebas de ambos.
Excluido: tema, arte, glyphs, renderer compartido, foco, layout del chat y cambios de HCD-141.

## ¿Qué pasa si no lo hacemos?
El overlay oculta información y rompe el marco de la cabecera en terminales anchas.

## Alternativa más barata
Ocultar el sidebar evitaría la interferencia pero quitaría información. Se mantiene como overlay y se adapta solo la cabecera. Constitución no aplicable al harness; Playbook HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Reproducir el cruce en tests/gomemory-banner.test.mjs → node --test --test-name-pattern="HCD-142" tests/gomemory-banner.test.mjs
- [x] 2. Registrar referencia de cabecera con sidebar abierto, minimizado y oculto en extensions/gomemory-banner.ts → captura manual en Pi (sin rojo: línea base)
- [x] 3. Coordinar el espacio útil entre extensions/gomemory-sidebar.ts y extensions/gomemory-banner.ts → node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs
- [x] 4. Validar el redimensionamiento de extensions/gomemory-banner.ts y la instalación completa → comprobación visual en Pi y regresión final sin rojo propio: node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 08:43 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-142" tests/gomemory-banner.test.mjs` (salida 1)
      ▀██████████▀█▄', '                     ████▀█████████████▀█', '                    █▀▀██▀▀▀██████▀▀▀███▀█', '                   ██▀▀█████████████████▀██', '                   ███████▀▀███████▀▀██▀███', '                   ▀█▀██▀████▀▀▀▀███▀▀▀▀██▀', '                    ▀███▀▀▀████████▀▀████', '                       ████████████████', '', '                       ▄▄▄▄███████████▄▄', '                       ▀▀▀███████████▀▀', '╭────────────────────────────────────────────────────────────╮', '│                      HCD  pi-gomemory                      │', '│               Harness Continual Development                │', '├────────────────────────────────────────────────────────────┤', '│ Rama Git:  —                                               │', '│ Ruta:      /fixture/project                                │', '├────────────────────────────────────────────────────────────┤', '│ Skills: —          Extensiones: —     MCP: —               │', '╰────────────────────────────────────────────────────────────╯' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-19 08:53 -05:00 · tarea 3 · rojo observado · caducada · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 1)
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
      test at tests/gomemory-sidebar.test.mjs:146:1
      ✖ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (34.437167ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        undefined !== 37
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-sidebar.test.mjs:200:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: undefined,
          expected: 37,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-19 08:54 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-142" tests/gomemory-banner.test.mjs` (salida 0)
      ✔ HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho (5.705042ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 121.969083
- 2026-12-19 08:54 -05:00 · tarea 2 · manual · vigente
      Pi 1.10, tmux 120×42: abierto corta el borde derecho a la altura de context7; min deja una fila [+] sobre el arte; oculto restaura la tarjeta completa.
- 2026-12-19 08:54 -05:00 · tarea 3 · verde · vigente · `node --test tests/gomemory-banner.test.mjs tests/gomemory-sidebar.test.mjs` (salida 0)
      ✔ MCP cuenta servidores habilitados y respeta la precedencia por namespace (0.18025ms)
      ✔ rama Git: nombre, HEAD separado y fuera de repositorio (0.140292ms)
      ✔ HCD-142: arte y tarjeta se ajustan juntos al sidebar y recuperan su ancho (3.948833ms)
      ✔ el banner publica la versión del plugin en el pie y la retira al cerrar (1.549958ms)
      ✔ HCD-119: la mascota pixel-art remapea los 7 colores al tema activo y las 4 variantes respetan ancho y persistencia (6.719083ms)
      ✔ HCD-119: inyecta Header style junto a Theme en /settings con vista previa y comando /header (2.423875ms)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (2.593ms)
      ✔ HCD-106 sidebarSurface: superficie 1.12:1 y pista 1.40:1 desde el fondo de la terminal, como OpenCode (1.072459ms)
      ✔ raiseSidebarLayer: encima de overlays no modales, debajo de los modales (0.099584ms)
      ﹣ raiseSidebarLayer con el compositeOverlays real de pi-tui (0.198625ms) # pi-tui real no disponible
      ✔ Sidebar flota como overlay v1.41.0: abierto por defecto, no reserva columna ni toca el layout (33.052625ms)
      ✔ Sidebar enmarcado estilo v1.41.0: marco border, ▼ success, cifras accent, bloques y sin truncar (0.457083ms)
      ℹ tests 15
      ℹ suites 0
      ℹ pass 14
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 154.00425
- 2026-12-19 08:54 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.478625ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.926292ms)
      ✔ tool_view: crea preferencias privadas (0.851791ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.066459ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (2.339084ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (1.17775ms)
      ✔ single-tag byte-exact snapshot ignores working tree (190.825167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (344.338875ms)
      ℹ tests 177
      ℹ suites 0
      ℹ pass 176
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2683.402042
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	5.996s
      ok  	pi-gomemory/pkg/installer	77.504s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión d51b6a3f1b5e.
