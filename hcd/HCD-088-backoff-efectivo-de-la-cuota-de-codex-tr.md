# Backoff efectivo de la cuota de Codex tras un error (C-002) y ajustes C-003 y C-004 del ACR v1.32.0

ID: HCD-088
Tipo: fix
Carril: fast
Motivo: Fallo acotado con causa localizada; una sola decisión (duración del backoff) que se aclara con la persona

## Intención
Tras un error de codex-usage (incluido un HTTP 429), el sidebar deja de consultar la API de ChatGPT hasta que pase el backoff, aunque el refresco venga forzado por apertura, heartbeat o eventos de turno. anthropicOAuthToken resuelve un piAgentDir vacío a ~/.pi/agent como codexOAuthToken, y el comentario de SPINNER_FRAMES deja de citar /tdd.

## Reproducción
Con un `pi` simulado cuyo `pi-gomemory-setup codex-usage` responde `HTTP 429` y modelo `openai-codex`, abrir `/sidebar` y disparar `turn_end`, `agent_end` y `model_select` varias veces dentro del mismo minuto: hoy cada evento lanza una consulta nueva a `codex-usage`, porque las cinco llamadas a `refreshCodexQuotaIfNeeded` pasan `force=true` y `shouldRefreshQuota` ignora `hasError`/`backoffMs` cuando `force` es verdadero. Comando: `go test -count=1 ./pkg/installer -run '^TestHCD088CodexBackoffAfterError$'` (falla mostrando el número de consultas).

## Alcance
Incluido: `shouldRefreshQuota` y `refreshCodexQuotaIfNeeded` en `extensions/gomemory-sidebar.ts` para que, con un error vigente, el backoff se aplique aunque el refresco sea forzado; `anthropicOAuthToken` en `pkg/installer/anthropic_usage.go` resuelve `piAgentDir` vacío a `~/.pi/agent` (C-003); el comentario de `SPINNER_FRAMES` en `extensions/gomemory-tasks.ts` deja de citar `/tdd` (C-004); pruebas en `pkg/installer/hcd088_test.go`; CHANGELOG [Unreleased] y el párrafo de la cuota de Codex en `docs/architecture.md`.
Excluido: C-001 (refutado: `os/exec` deduplica `cmd.Env` quedándose con el último valor; probado con go1.27.4, ver memoria 654); el refresco forzado sin error (HCD-017 lo exige y se conserva); la consulta de Anthropic (ya opcional desde HCD-086); publicar una release.

## ¿Qué pasa si no lo hacemos?
Tras un 429 de `chatgpt.com/backend-api/wham/usage`, el sidebar sigue consultando con el token OAuth de la persona en cada apertura, cada 30 s y en cada turno. Es el patrón que llevó al 429 de Anthropic (HCD-024) y al riesgo de bloqueo que retiró Antigravity (HCD-085).

## Alternativa más barata
Quitar `force=true` de los call sites. Se descarta: HCD-017 exige el refresco forzado en fin de turno cuando no hay error, y quitarlo cambiaría ese comportamiento.


## Aclaraciones
Duración del backoff tras un error: 5 minutos tras cualquier error de `codex-usage`, igual que Anthropic (HCD-024), aunque el refresco venga forzado (Q1).
- [x] Q1. ¿Cuánto espera el sidebar antes de volver a consultar codex-usage tras un error (429 incluido), aunque el refresco venga forzado? → B: 5 minutos tras cualquier error de codex-usage, igual que Anthropic (HCD-024), aunque el refresco venga forzado

## Checklist
- [x] 1. La reproducción ya no falla: tras un error de codex-usage no se consulta de nuevo en 5 min aunque el refresco sea forzado → `go test -count=1 ./pkg/installer -run '^(TestHCD088CodexBackoffAfterError|TestHCD017SidebarHeartbeatTimer)$'`
- [x] 2. Resolver un piAgentDir vacío a ~/.pi/agent en anthropicOAuthToken (C-003) → `go test -count=1 ./pkg/installer -run '^TestHCD088AnthropicTokenDefaultDir$'`
- [x] 3. Quitar la mención a /tdd del comentario de SPINNER_FRAMES (C-004) → `go test -count=1 ./pkg/installer -run '^TestHCD088TasksCommentNoTDD$'`
- [x] 4. Registrar el cambio en CHANGELOG [Unreleased] → `go test -count=1 ./pkg/installer -run '^TestHCD088Changelog$'`
- [x] 5. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-11-29 10:57 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^(TestHCD088CodexBackoffAfterError|TestHCD017SidebarHeartbeatTimer)$'` (salida 1)
      --- FAIL: TestHCD088CodexBackoffAfterError (0.36s)
          hcd088_test.go:90: TestHCD088CodexBackoffAfterError: FAIL con error y force, no debe refrescar antes del backoff | tras un 429, 9 eventos forzados no deben consultar de nuevo: 10 consultas | pasados 5 min debe reintentar una vez: 11
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.717s
      FAIL
- 2026-11-29 10:57 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run '^(TestHCD088CodexBackoffAfterError|TestHCD017SidebarHeartbeatTimer)$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.439s
- 2026-11-29 10:57 -05:00 · tarea 2 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088AnthropicTokenDefaultDir$'` (salida 1)
      --- FAIL: TestHCD088AnthropicTokenDefaultDir (0.00s)
          hcd088_test.go:102: piAgentDir vacío debe resolver a ~/.pi/agent: token "", error Pi no tiene una sesión OAuth de Anthropic (auth.json): inicia sesión con /login en pi
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.271s
      FAIL
- 2026-11-29 10:57 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088AnthropicTokenDefaultDir$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.204s
- 2026-11-29 10:57 -05:00 · tarea 3 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088TasksCommentNoTDD$'` (salida 1)
      --- FAIL: TestHCD088TasksCommentNoTDD (0.00s)
          hcd088_test.go:119: el comentario de SPINNER_FRAMES aún cita /tdd: "/** Frames del spinner de /tdd (gomemory-tdd.ts): misma animación en ambos paneles (HCD-057). */"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.168s
      FAIL
- 2026-11-29 10:57 -05:00 · tarea 3 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088TasksCommentNoTDD$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.237s
- 2026-11-29 10:57 -05:00 · tarea 4 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088Changelog$'` (salida 1)
      --- FAIL: TestHCD088Changelog (0.00s)
          hcd088_test.go:133: CHANGELOG.md debe registrar HCD-088 en [Unreleased]
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.199s
      FAIL
- 2026-11-29 10:57 -05:00 · tarea 4 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD088Changelog$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.173s
- 2026-11-29 10:57 -05:00 · tarea 5 · verde · caducada · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.142709ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.577083ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.108458ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.17225ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.358125ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.056709ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.041541ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.300292ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.060958ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.047417ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.266417ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (570.068542ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 728.300459
- 2026-11-29 10:59 -05:00 · tarea 1 · verde · vigente · `go test -count=1 ./pkg/installer -run '^(TestHCD088CodexBackoffAfterError|TestHCD017SidebarHeartbeatTimer)$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.465s
- 2026-11-29 10:59 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD088AnthropicTokenDefaultDir$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.177s
- 2026-11-29 10:59 -05:00 · tarea 3 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD088TasksCommentNoTDD$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.144s
- 2026-11-29 10:59 -05:00 · tarea 4 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD088Changelog$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.173s
- 2026-11-29 10:59 -05:00 · tarea 5 · verde · vigente · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.098167ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.474583ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.38475ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.371833ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.378042ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.060583ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.047375ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.316292ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.071708ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.05ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.279ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (555.893667ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 711.472625

## Siguiente
Cerrada con aprobación sobre la revisión c03e73471168.
