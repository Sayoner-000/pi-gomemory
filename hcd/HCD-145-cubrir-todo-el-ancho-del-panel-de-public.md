# Cubrir todo el ancho del panel de publicación con el fondo del tema

ID: HCD-145
Tipo: fix
Carril: fast
Motivo: Fallo visual reproducido con pi-tui real; mismo contrato que tareas

## Intención
Pintar todas las celdas del widget de publicación y verificar las demás superficies sin alterar temas

## Reproducción
La captura muestra bandas que terminan tras el texto. En pi-tui real con /publish status sin remoto, las filas miden 17 y 55 celdas tanto a 80 como a 120. Deben medir todo el ancho del widget y cerrar el fondo después del relleno.

## Alcance
Incluido: paintPublishRows en extensions/gomemory-publish.ts, sus pruebas y comprobación de las demás superficies de panel. Mantener la alineación actual y la apertura inmediata.
Excluido: nuevos estilos, temas, componentes compartidos y fondos parciales intencionales de cápsulas o selección.

## ¿Qué pasa si no lo hacemos?
El panel aparece fragmentado en bandas de longitud variable, aunque la prueba anterior valida el token de color.

## Alternativa más barata
Rellenar por longitud de cadena falla con Unicode. Usar el relleno de pi-tui como /tasks. Constitución no aplicable al harness; Playbook HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Cubrir el fondo en extensions/gomemory-publish.ts y comprobar todas las celdas en tests/gomemory-publish.test.mjs → node --test --test-name-pattern="HCD-145|H-05" tests/gomemory-publish.test.mjs
- [x] 2. Verificar las superficies restantes en extensions/ (sin rojo: contratos de regresión existentes) → node --test tests/gomemory-tasks.test.mjs tests/gomemory-sidebar.test.mjs tests/gomemory-socratica.test.mjs tests/gomemory-context-view.test.mjs tests/gomemory-render-integration.test.mjs tests/gomemory-hcd106-theme-surface.test.mjs
- [x] 3. Medir las filas de extensions/ en pi-tui y observar Pi real (sin rojo: contraste manual) → comparar ancho visible, fondo y cierre ANSI
- [x] 4. Validar el lote en tests/ (sin rojo propio: regresión final) → node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 09:32 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-145|H-05" tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:100:1
      ✖ HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta (1.925625ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        11 !== 24
            at check (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:109:12)
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:116:3)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 11,
          expected: 24,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-19 09:32 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-145|H-05" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-145: el fondo cubre cada celda en carga, modo local y vista compacta (1.564791ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.621666ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.049458
- 2026-12-19 09:32 -05:00 · tarea 2 · verde · vigente · `node --test tests/gomemory-tasks.test.mjs tests/gomemory-sidebar.test.mjs tests/gomemory-socratica.test.mjs tests/gomemory-context-view.test.mjs tests/gomemory-render-integration.test.mjs tests/gomemory-hcd106-theme-surface.test.mjs` (salida 0)
      ✔ Comandos /socratica, /socratic-q y /socratica-hu preservan la invocación de gomemory (0.090583ms)
      ✔ Modos /plan y hcd-clarify renderizan encabezado propio y respetan 1 pregunta sin barra de pestañas (0.144458ms)
      ✔ HCD-144: actividad de tarea con reloj fijo y resumen en plural (1.682375ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.070292ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.0405ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.035541ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.103416ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.05525ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.0355ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.103458ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1255.805625ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.247166ms)
      ℹ tests 33
      ℹ suites 0
      ℹ pass 32
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2107.647042
- 2026-12-19 09:33 -05:00 · tarea 3 · manual · vigente
      Pi 1.10 local en tmux a 120: /publish status en carga y vacío rellena hasta el borde con el fondo continuo de /tasks; colapsado a 80 también. Con pi-tui real y tema de prueba: 45 filas de publicación a 24/40/80/120/160 en carga, vacío, ejecución, error y compacto. Sin celdas sin pintar en tareas, contexto del binario, preguntas y revisión de Socrática (Type simulado) y cuerpo del editor a 60/80. Sidebar y min miden 36 y usan intencionadamente fondo de terminal.
- 2026-12-19 09:33 -05:00 · tarea 4 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (2.028666ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.734375ms)
      ✔ tool_view: crea preferencias privadas (1.630958ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.63325ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.218959ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.596792ms)
      ✔ single-tag byte-exact snapshot ignores working tree (161.115625ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (288.126ms)
      ℹ tests 184
      ℹ suites 0
      ℹ pass 183
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2464.339958
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	5.237s
      ok  	pi-gomemory/pkg/installer	70.057s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 22b741083d4a.
