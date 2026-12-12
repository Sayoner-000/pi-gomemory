# Alinear TestHCD057 con el tono muted de /tasks (HCD-106)

ID: HCD-108
Tipo: fix
Carril: fast
Motivo: Fix con rojo observado en make dist; una sola aserción desfasada, sin decisiones abiertas

## Intención
Que TestHCD057Glyphs y TestHCD057TaskWindow esperen muted en la tarea pendiente y en los indicadores ↑/↓, como decidió HCD-106, para que go test -race ./... vuelva a pasar y se pueda publicar v1.42.0

## Reproducción
`make dist VERSION=v1.42.0` (que ejecuta `go test -race ./...`) se detiene sobre `main` (`781a3f6`):
- `TestHCD057Glyphs`: «tarea 5 tono muted, se esperaba dim».
- `TestHCD057TaskWindow`: «los indicadores van atenuados» (`↑ N más` y `↓ N más` llegan con tono `muted`).

Causa: HCD-106 (tarea 2) subió a propósito el texto secundario legible de `/tasks` de `dim` a `muted` (≥ 4.5:1 en las 9 paletas), y la prueba Node «HCD-106 tasks contraste» lo cubre. Las dos aserciones de `pkg/installer/hcd057_test.go` siguen esperando `dim`. La regresión de HCD-106 filtraba `TestHCD0(10|12|15|18|19|21|23|26)|TestHCD101` y no ejecutó `TestHCD057*`.

## Alcance
Incluido: cambiar en `pkg/installer/hcd057_test.go` el tono esperado de la tarea pendiente (`"5": "dim"`) y de los indicadores `↑`/`↓` a `muted`.
Excluido: tocar `extensions/gomemory-tasks.ts` (su comportamiento es el decidido en HCD-106) y el resto de pruebas.

## ¿Qué pasa si no lo hacemos?
`go test -race ./...` sigue en rojo en `main`, `scripts/build-release.sh` no empaqueta y v1.42.0 no se puede publicar.

## Alternativa más barata
Volver a `dim` en `gomemory-tasks.ts`. Se descarta porque deshace una decisión de HCD-106 aprobada al cerrar la unidad: `dim` no llega a 4.5:1 en texto que hay que leer.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Alinear en `pkg/installer/hcd057_test.go` el tono esperado de la tarea pendiente y de los indicadores `↑`/`↓` con `muted` (rojo observado en `make dist` antes del cambio) → `go test ./pkg/installer -run 'TestHCD057' -count=1`
- [x] 2. Suite completa con detector de carreras, la misma que exige `make dist` (sin rojo previo: regresión) → `go test -race ./... && node --test --test-force-exit tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 14:18 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run 'TestHCD057' -count=1` (salida 1)
      --- FAIL: TestHCD057TaskWindow (0.39s)
          hcd057_test.go:175: TestHCD057TaskWindow: FAIL los indicadores van atenuados
      --- FAIL: TestHCD057Glyphs (1.69s)
          hcd057_test.go:95: TestHCD057Glyphs: FAIL tarea 5 tono muted, se esperaba dim
      FAIL
      FAIL	pi-gomemory/pkg/installer	1.794s
      FAIL
- 2026-12-10 14:18 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run 'TestHCD057' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.774s
- 2026-12-10 14:19 -05:00 · tarea 2 · verde · vigente · `go test -race ./... && node --test --test-force-exit tests/*.test.mjs` (salida 0)
      ok 91 - single-tag byte-exact snapshot ignores working tree
        ---
        duration_ms: 199.365902
        type: 'test'
        ...
      # Subtest: record-only mismatches are unknown; export missing canonical fails before writes
      ok 92 - record-only mismatches are unknown; export missing canonical fails before writes
        ---
        duration_ms: 204.340823
        type: 'test'
        ...
      1..92
      # tests 92
      # suites 0
      # pass 92
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 1958.594844

## Siguiente
Cerrada con aprobación sobre la revisión c692249025d9.
