# La ayuda de pi-gomemory-setup describe plugin como retirada de pi-cc-extensions y lista los motores render-*

ID: HCD-102
Tipo: fix
Carril: fast
Motivo: Fix de texto con reproducción clara y sin decisiones abiertas

## Intención
Que pi-gomemory-setup --help y docs/usage.md describan lo que hace hoy cada subcomando: plugin retira pi-cc-extensions (HCD-097) y render-context, render-diff y render-mermaid existen desde HCD-098

## Reproducción
`go test -run TestHCD102Help -count=1 .` captura la salida de `printHelp` (`main.go`). Hoy dice «plugin … Configura pi-cc-extensions», aunque desde HCD-097 el subcomando ejecuta `RetireCCExtensionsPackage` y retira el paquete, y no lista `render-context`, `render-diff` ni `render-mermaid`, que existen desde HCD-098. La lista de comandos de `docs/usage.md` repite el texto antiguo de `plugin`.

## Alcance
Incluido: el texto de `printHelp` en `main.go` para `plugin` y los tres motores `render-*`, y la misma lista en `docs/usage.md`, donde también se actualizan `theme` (9 paletas con selector, HCD-096) y la línea ausente de `fonts`.
Excluido: el comportamiento de los subcomandos y el resto de menciones históricas de `pi-cc-extensions` en `docs/usage.md`, `docs/installation.md` y `docs/architecture.md`, que se proponen como unidad aparte.

## ¿Qué pasa si no lo hacemos?
Quien lea la ayuda creerá que `plugin` instala `pi-cc-extensions`, cuando lo retira, y no sabrá que existen los motores de render que usan `/context` y los diffs.

## Alternativa más barata
Corregir solo la línea de `plugin` dejaría sin documentar los motores `render-*`, que el README ya lista.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `main.go` y `docs/usage.md` → `go test -run TestHCD102Help -count=1 .`
- [x] 2. Verificar la regresión completa Go y Node (no requiere rojo propio) → `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 07:43 -05:00 · tarea 1 · rojo observado · caducada · `go test -run TestHCD102Help -count=1 .` (salida 1)
      --- FAIL: TestHCD102Help (0.00s)
          main_test.go:95: la ayuda aún dice que plugin configura pi-cc-extensions
          main_test.go:98: la ayuda debe decir que plugin retira pi-cc-extensions
          main_test.go:102: la ayuda no lista render-context
          main_test.go:102: la ayuda no lista render-diff
          main_test.go:102: la ayuda no lista render-mermaid
          main_test.go:95: docs/usage.md aún dice que plugin configura pi-cc-extensions
          main_test.go:98: docs/usage.md debe decir que plugin retira pi-cc-extensions
          main_test.go:102: docs/usage.md no lista render-context
          main_test.go:102: docs/usage.md no lista render-diff
          main_test.go:102: docs/usage.md no lista render-mermaid
      FAIL
      FAIL	pi-gomemory	0.350s
      FAIL
- 2026-12-10 07:43 -05:00 · tarea 1 · verde · vigente · `go test -run TestHCD102Help -count=1 .` (salida 0)
      ok  	pi-gomemory	0.241s
- 2026-12-10 07:43 -05:00 · tarea 2 · verde · vigente · `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (16.496084ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.586167ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.820875ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.120292ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.077667ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.662042ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.126084ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.064291ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.574083ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1015.615042ms)
      ✔ single-tag byte-exact snapshot ignores working tree (154.901708ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (233.880167ms)
      ℹ tests 76
      ℹ suites 0
      ℹ pass 76
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1269.527375

## Siguiente
Cerrada con aprobación sobre la revisión 610252de30c9.
