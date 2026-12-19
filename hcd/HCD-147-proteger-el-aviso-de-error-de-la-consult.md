# Proteger el aviso de error de la consulta en segundo plano de publicación

ID: HCD-147
Tipo: fix
Carril: fast
Motivo: Defecto bajo confirmado por consenso ACR, cambio local de una línea con prueba

## Intención
Que un fallo de notify en la consulta en segundo plano de /publish no deje un rechazo sin capturar

## Reproducción
Con ctx.mode "tui" y un ui.notify que lanza, /publish status termina la consulta, notify lanza dentro de finish() y el .catch() vuelve a llamar a ctx.ui.notify sin protección: queda un unhandledRejection «notify No se pudo consultar el estado de publicación». En 51d0b62 el error llegaba a Pi por el await del handler.

## Alcance
Incluido: el .catch() de la consulta en segundo plano en extensions/gomemory-publish.ts y su prueba en tests/gomemory-publish.test.mjs. Referencia: ACR acr_9f01891f-7378-4e71-aca9-a06d7449d582, C-001.
Excluido: C-002 (preexistente en v2.5.3), C-003, otros avisos y cualquier cambio visual.

## ¿Qué pasa si no lo hacemos?
Un fallo de la UI durante una consulta en segundo plano escapa como rechazo sin capturar, que según la configuración de Node puede terminar el proceso.

## Alternativa más barata
Volver a esperar la consulta reabre el bloqueo de la TUI corregido en HCD-146. Proteger solo esa llamada con encadenamiento opcional y try/catch. Playbook HCD-TRACE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Proteger el aviso del .catch() en extensions/gomemory-publish.ts y probar en tests/gomemory-publish.test.mjs que no queda ningún rechazo sin capturar → node --test --test-name-pattern="HCD-147|HCD-146" tests/gomemory-publish.test.mjs
- [x] 2. Verificar el lote en tests/ y Go (sin rojo: regresión final) → node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 10:21 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="HCD-147|HCD-146" tests/gomemory-publish.test.mjs` (salida 1)
      ✔ HCD-146: no avisar tras clear con consulta pendiente (0.081ms)
      ✔ HCD-146: no avisar tras session_start con consulta pendiente (0.080042ms)
      ✔ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.083708ms)
      ﹣ HCD-146: pi-tui real cubre celdas Unicode incluso tras resets ANSI (0.020292ms) # SKIP
      ℹ tests 9
      ℹ suites 0
      ℹ pass 7
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 130.558084
      ✖ failing tests:
      test at tests/gomemory-publish.test.mjs:109:1
      ✖ HCD-147: un notify que falla en la consulta en segundo plano no deja rechazos sin capturar (1.990125ms)
        Error: notify No se pudo consultar el estado de publicación
            at Object.notify (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:120:28)
            at file:///Users/josegomezj/home/rcw/pi-gomemory/extensions/gomemory-publish.ts:651:29
- 2026-12-19 10:21 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="HCD-147|HCD-146" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-147: un notify que falla en la consulta en segundo plano no deja rechazos sin capturar (22.44175ms)
      ✔ HCD-146 TUI: Pi puede despachar collapse sin esperar a gh (1.112542ms)
      ✔ HCD-146: colapso y clic responden antes y después de obtener datos (0.360166ms)
      ✔ HCD-146: una consulta en cola no anuncia un resultado anticipado (0.134375ms)
      ✔ HCD-146: no avisar tras ocultar con consulta pendiente (0.115917ms)
      ✔ HCD-146: no avisar tras clear con consulta pendiente (0.079417ms)
      ✔ HCD-146: no avisar tras session_start con consulta pendiente (0.076541ms)
      ✔ HCD-146: no avisar tras session_shutdown con consulta pendiente (0.158209ms)
      ﹣ HCD-146: pi-tui real cubre celdas Unicode incluso tras resets ANSI (0.018084ms) # SKIP
      ℹ tests 9
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 129.880666
- 2026-12-19 10:21 -05:00 · tarea 2 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.169625ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.744375ms)
      ✔ tool_view: crea preferencias privadas (0.800459ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.166375ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.850167ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.41325ms)
      ✔ single-tag byte-exact snapshot ignores working tree (140.042167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (226.924541ms)
      ℹ tests 193
      ℹ suites 0
      ℹ pass 191
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 2394.185
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	4.919s
      ok  	pi-gomemory/pkg/installer	71.486s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 9fca34c01cd8.
