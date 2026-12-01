# TestHCD064SignalKillsChildGroup espera a que el grupo desaparezca

ID: HCD-092
Tipo: fix
Carril: fast
Motivo: Fallo intermitente con causa identificada; solo cambia la prueba

## Intención
La prueba comprueba el grupo de procesos con un sondeo acotado en lugar de una sola vez justo tras SIGTERM, para no fallar mientras el init recoge los zombis del grupo ya muerto

## Reproducción
`go test -count=30 ./pkg/installer -run ^TestHCD064SignalKillsChildGroup$` falla en algunas pasadas con «el grupo de procesos -N sigue vivo tras SIGTERM: <nil>». El 2026-12-01 falló entre 0 y 6 de 20 pasadas, tanto en v1.32.3 como en v1.33.0.

Causa: `done` llega cuando `cmd.Wait` recoge al `sh` líder del grupo, pero el `sleep 30` es otro proceso del grupo. Recibe SIGKILL, queda huérfano y sigue contando como miembro hasta que init lo recoge. Si `kill(-pgid, 0)` se ejecuta antes, devuelve éxito aunque el grupo ya esté muerto. Con `setsid sh -c 'sleep 30'`, `kill -9` y `kill -0` inmediato al grupo se reprodujo 30 de 30 veces.

## Alcance
Incluido: en `TestHCD064SignalKillsChildGroup` (`pkg/installer/hcd064_fixes_test.go`), sustituir la comprobación única de `kill(-pgid, 0)` por un sondeo con plazo de 3 s, que falla con el último error si el grupo no desaparece.
Excluido: el código de producción (`runInstaller`, `killLiveChildren`, `trackTemp`), que ya envía SIGKILL al grupo; el resto de pruebas de HCD-064 y HCD-062.

## ¿Qué pasa si no lo hacemos?
`go test -race ./...` y `scripts/build-release.sh` fallan de vez en cuando sin que haya un defecto, y una release puede detenerse o un fallo real quedar oculto entre falsos positivos.

## Alternativa más barata
Marcar la prueba con `t.Skip` o reintentarla entera. Se descarta porque dejaría sin cubrir el SIGKILL al grupo.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → `go test -count=30 ./pkg/installer -run ^TestHCD064SignalKillsChildGroup$`
- [x] 2. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-01 13:42 -05:00 · tarea 1 · falló · caducada · `go test -count=30 ./pkg/installer -run ^TestHCD064SignalKillsChildGroup$` (salida 1)
      --- FAIL: TestHCD064SignalKillsChildGroup (0.02s)
          hcd064_fixes_test.go:88: el grupo de procesos -59911 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -59919 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -59925 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.02s)
          hcd064_fixes_test.go:88: el grupo de procesos -59931 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -59941 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -59945 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -59955 sigue vivo tras SIGTERM: <nil>
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.813s
      FAIL
- 2026-12-01 13:42 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=30 ./pkg/installer -run ^TestHCD064SignalKillsChildGroup$` (salida 1)
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -60144 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.02s)
          hcd064_fixes_test.go:88: el grupo de procesos -60154 sigue vivo tras SIGTERM: <nil>
      --- FAIL: TestHCD064SignalKillsChildGroup (0.03s)
          hcd064_fixes_test.go:88: el grupo de procesos -60163 sigue vivo tras SIGTERM: <nil>
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.781s
      FAIL
- 2026-12-01 13:43 -05:00 · tarea 1 · verde · vigente · `go test -count=30 ./pkg/installer -run ^TestHCD064SignalKillsChildGroup$` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.802s
- 2026-12-01 13:43 -05:00 · tarea 2 · verde · vigente · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ok 17 - renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim)
        ---
        duration_ms: 0.637637
        type: 'test'
        ...
      # Subtest: HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
      ok 18 - HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida
        ---
        duration_ms: 257.548662
        type: 'test'
        ...
      1..18
      # tests 18
      # suites 0
      # pass 18
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 416.44625

## Siguiente
Cerrada con aprobación sobre la revisión 8b10f0d8f0d6.
