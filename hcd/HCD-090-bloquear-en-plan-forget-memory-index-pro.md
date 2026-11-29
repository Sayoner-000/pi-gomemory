# Bloquear en /plan forget_memory, index_project, review_fix_record y judge_memories

ID: HCD-090
Tipo: evolution
Carril: fast
Motivo: Cambio acotado de una regla existente; la persona eligió la opción A

## Intención
Que el modo /plan bloquee también las cuatro tools MCP de gomemory que borran datos o equivalen a una modificación (forget_memory, index_project, review_fix_record, judge_memories), con o sin prefijo mcp__gomemory__, y siga permitiendo save_memory, el resto de review_* y pack_*


## Alcance
Incluido: `toolBlocked` en `extensions/gomemory-plan.ts` bloquea, además de `hcd_*` salvo `hcd_history` (HCD-089), las tools `forget_memory`, `index_project`, `review_fix_record` y `judge_memories`, con o sin el prefijo `mcp__gomemory__` y también desde codemode; prueba en `pkg/installer/hcd090_test.go`; `docs/usage.md` (modo plan) y CHANGELOG [Unreleased].
Excluido: `save_memory`, `save_session_summary`, el resto de `review_*` y `pack_*`, que siguen permitidas (decisión de la persona, opción A); tools de otros servidores MCP; la ventana sin bloqueo mientras carga el método (`docs/known-issues.md`); publicar una release.

## ¿Qué pasa si no lo hacemos?
Con `/plan` activo, el agente puede borrar memorias (`forget_memory`), reindexar el grafo de gomemory (`index_project`, aunque `codegraph index` ya está bloqueado), registrar una corrección de ACR (`review_fix_record`) o fijar veredictos entre memorias (`judge_memories`). Son acciones que borran datos o equivalen a una modificación, lo contrario de lo que promete el modo plan.

## Alternativa más barata
Dejarlo solo en el protocolo del prompt del modo plan («no modifiques»). Se descarta porque el agente puede ignorar el prompt, y `/plan` ya bloquea en el hook `tool_call` el resto de modificaciones.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Bloquear en /plan forget_memory, index_project, review_fix_record y judge_memories con y sin prefijo, y permitir save_memory, review_start, review_status y pack_build → `go test -count=1 ./pkg/installer -run '^TestHCD090PlanBlocksWriteTools$'`
- [x] 2. Documentar el bloqueo en docs/usage.md y CHANGELOG [Unreleased] → `go test -count=1 ./pkg/installer -run '^TestHCD090Docs$'`
- [x] 3. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-11-29 12:15 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD090PlanBlocksWriteTools$'` (salida 1)
      --- FAIL: TestHCD090PlanBlocksWriteTools (0.18s)
          hcd090_test.go:27: FAIL no bloquea forget_memory | no bloquea mcp__gomemory__forget_memory | no bloquea index_project | no bloquea mcp__gomemory__index_project | no bloquea review_fix_record | no bloquea mcp__gomemory__review_fix_record | no bloquea judge_memories | no bloquea mcp__gomemory__judge_memories
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.545s
      FAIL
- 2026-11-29 12:15 -05:00 · tarea 2 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD090Docs$'` (salida 1)
      --- FAIL: TestHCD090Docs (0.00s)
          hcd090_test.go:42: CHANGELOG.md debe registrar HCD-090 por encima de v1.32.2
          hcd090_test.go:47: docs/usage.md debe nombrar forget_memory en el modo plan
          hcd090_test.go:47: docs/usage.md debe nombrar index_project en el modo plan
          hcd090_test.go:47: docs/usage.md debe nombrar review_fix_record en el modo plan
          hcd090_test.go:47: docs/usage.md debe nombrar judge_memories en el modo plan
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.169s
      FAIL
- 2026-11-29 12:15 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD090PlanBlocksWriteTools$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.372s
- 2026-11-29 12:15 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD090Docs$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.176s
- 2026-11-29 12:15 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.233833ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (1.040084ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.095708ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.342417ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.37375ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.0645ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.044167ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.323292ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.069458ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.045792ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.286667ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (574.769833ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 735.2135
- 2026-11-29 12:17 -05:00 · tarea 1 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD090PlanBlocksWriteTools$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.582s

## Siguiente
Cerrada con aprobación sobre la revisión 074cb813b7c6.
