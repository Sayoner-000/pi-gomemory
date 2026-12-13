# Mostrar qué componentes tienen actualización disponible y comprobarlos en sesión dentro de Pi

ID: HCD-131
Tipo: evolution
Carril: fast
Motivo: Mejora acotada de visibilidad y refresco de actualizaciones sin cambiar la raíz de confianza ni la política de descargas

## Intención
Hacer visibles en Pi los artefactos con actualización disponible y el resumen de auto-update del arranque, re-comprobar en sesión sin salir de la interfaz y mostrar errores de sonda en /componentes


## Alcance
Incluido: en `extensions/gomemory-status.ts`, parsear los artefactos concretos de `deps-status`, mostrar qué componentes tienen actualización disponible en el pie y en notificaciones deduplicadas con guía a `/componentes` o `pi-gomemory-setup update`, evitar que `PLAN` oculte el aviso en anchos intermedios, re-comprobar periódicamente en sesión (limpiando el temporizador en `session_shutdown`) y refrescar tras `/componentes`; en `pkg/installer/autoupdate.go`, `pkg/installer/harness.go` y `extensions/gomemory-status.ts`, trasladar a Pi el resumen de lo actualizado, fallido o con error de sonda durante `auto-update` al arrancar; en `/componentes`, mostrar explícitamente errores de sonda (`c.error`), estado al día/actualizable y aviso accionable al elegir `pi-gomemory`. Cita HCD-076 (catálogo y `/componentes`) y HCD-109 (`auto-update` al arrancar): conserva el canal oficial, la verificación de procedencia y el caché de 1 h, ampliando solo la observabilidad dentro de Pi.
Excluido: cambiar la raíz de confianza o el mecanismo de verificación de procedencia (HCD-129); auto-actualizar `pi-gomemory` en caliente desde dentro de Pi; modificar el TTL de 1 h de `depsCacheTTL`; commit, push, tag o release.

## ¿Qué pasa si no lo hacemos?
Durante una sesión abierta de Pi nunca se detectan nuevas releases de `gomemory` (`mem`), `pi-gomemory`, `codegraph` ni `herdr` hasta cerrar y reabrir. Cuando se detectan, el pie solo muestra un genérico «↑ actualizaciones disponibles» (desplazado por `PLAN` en anchos compactos) sin nombrar los artefactos ni `/componentes`, y el `auto-update` del arranque queda oculto bajo la pantalla completa de Pi junto con cualquier error de sonda.

## Alternativa más barata
Añadir solo el texto `/componentes` al literal estático del pie. Seguiría sin decir qué artefactos están desactualizados, sin re-comprobar durante sesiones largas, sin mostrar el resultado del `auto-update` del arranque y sin exponer errores de sonda en `/componentes`.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Mostrar en `extensions/gomemory-status.ts` los artefactos concretos con actualización disponible (pie y notificación deduplicada), preservar el aviso junto a `PLAN` y re-comprobar periódicamente en sesión → `node --test --test-name-pattern 'HCD-131.*sesión' tests/gomemory-status.test.mjs`
- [x] 2. Emitir en `pkg/installer/autoupdate.go` y el launcher (`pkg/installer/harness.go`) el resumen estructurado del `auto-update` de arranque (actualizados, fallidos y errores de sonda) y mostrarlo al entrar en Pi (`extensions/gomemory-status.ts`) → `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs`
- [x] 3. Mostrar estado explícito, errores de sonda y guía accionable para `pi-gomemory` en `/componentes` y refrescar el aviso tras `sync` en `extensions/gomemory-status.ts` → `node --test --test-name-pattern 'HCD-131.*componentes' tests/gomemory-status.test.mjs`
- [x] 4. Ejecutar la regresión completa (`go vet`, `go test`, `node --test` y `git diff --check`) → `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check`. No requiere rojo propio: reejecuta pruebas sobre la implementación estable.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-13 06:50 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-131.*sesión' tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:747:1
      ✖ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (1.583375ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:748:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-13 06:50 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-131.*sesión' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (192.797459ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 386.107917
- 2026-12-13 06:51 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd131_test.go:11:2: "sync/atomic" imported and not used
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-13 06:51 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs` (salida -1)
      (tiempo límite agotado)
- 2026-12-13 07:02 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs` (salida 1)
      --- FAIL: TestHCD131AutoUpdateReport (0.08s)
          --- FAIL: TestHCD131AutoUpdateReport/informa_artefactos_actualizados_al_arrancar (0.04s)
              hcd131_test.go:38: reporte esperado con info y fake 2.71.0 -> 2.72.0, obtuve ""
          --- FAIL: TestHCD131AutoUpdateReport/avisa_si_falla_una_actualización_al_arrancar (0.01s)
              hcd131_test.go:62: reporte esperado con warning, fake y /componentes, obtuve ""
          --- FAIL: TestHCD131AutoUpdateReport/avisa_si_falla_la_sonda_de_algún_componente (0.01s)
              hcd131_test.go:92: reporte esperado con warning de sonda para mem, obtuve ""
      --- FAIL: TestHCD131HarnessPassesStartupUpdateNotice (0.00s)
          hcd131_test.go:145: el launcher debe contener "PI_GOMEMORY_AUTO_UPDATE_REPORT"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.385s
      FAIL
- 2026-12-13 07:02 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.365s
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (2.401375ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 245.97425
- 2026-12-13 07:03 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-131.*componentes' tests/gomemory-status.test.mjs` (salida 1)
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 185.602875
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:899:1
      ✖ HCD-131 /componentes: muestra errores de sonda, estado actualizable, guía para pi-gomemory y refresca el aviso tras sync (2.348291ms)
        AssertionError [ERR_ASSERTION]: mem debe marcar actualización: ["[x] pi 1.10.0 · obligatorio","[x] mem 2.71.0 → 2.72.0 · obligatorio","[x] codegraph 1.6.7 · opcional","· pi-gomemory v2.0.0 → v2.0.1 · se actualiza con pi-gomemory-setup update","✓ Aplicar (instala lo que falta y actualiza lo marcado)","× Cancelar"]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:962:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-13 07:04 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern 'HCD-131.*componentes' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-131 /componentes: muestra errores de sonda, estado actualizable, guía para pi-gomemory y refresca el aviso tras sync (1.959417ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 183.272417
- 2026-12-13 07:04 -05:00 · tarea 4 · verde · vigente · `set -euo pipefail; go vet ./...; go test ./...; node --test tests/*.test.mjs; git diff --check; echo "Regresión completa HCD-131 OK."` (salida 0)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.372209ms)
      ✔ header_style: crea preferencias privadas (3.843917ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.422041ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.735ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.173042ms)
      ✔ tool_view: crea preferencias privadas (1.498084ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.511167ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.470458ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.870625ms)
      ✔ single-tag byte-exact snapshot ignores working tree (226.474792ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (354.766458ms)
      ℹ tests 133
      ℹ suites 0
      ℹ pass 132
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2600.323583
      Regresión completa HCD-131 OK.
- 2026-12-13 07:06 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern 'HCD-131.*sesión' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (191.402292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 376.125417
- 2026-12-13 07:06 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131.*arranque' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.328s
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (2.311708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 184.179416

## Siguiente
Cerrada con aprobación sobre la revisión 8d660f2a6d72.
