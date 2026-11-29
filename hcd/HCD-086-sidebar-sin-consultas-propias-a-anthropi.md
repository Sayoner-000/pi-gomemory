# Sidebar sin consultas propias a Anthropic y aviso ante 429 o resource exhausted

ID: HCD-086
Tipo: evolution
Carril: fast
Motivo: Cambio acotado de una extensión con reproducción clara y sin decisiones interdependientes

## Intención
El sidebar no llama por su cuenta a la API de Anthropic salvo que la persona lo active (PI_GOMEMORY_ANTHROPIC_USAGE=1); el uso del plan llega solo de las cabeceras de las respuestas del modelo. Ante un 429 o un resource exhausted del proveedor, Pi avisa de cambiar de modelo o proveedor con /model en lugar de reintentar y de actualizar Pi y sus plugins si se repite.


## Alcance
Incluido: en `extensions/gomemory-sidebar.ts`, que `refreshAnthropicPlanIfNeeded` solo llame a `pi-gomemory-setup anthropic-usage` si `PI_GOMEMORY_ANTHROPIC_USAGE=1` (apagado por defecto) y que, sin lectura, el bloque de Anthropic diga que espera la primera respuesta del modelo; un aviso (`ctx.ui.notify`, como mucho uno por minuto) cuando `after_provider_response` trae un 429 o un mensaje del asistente termina con un error que contiene 429 o «resource exhausted»: no reintentar, cambiar de modelo o proveedor con `/model` y, si se repite, actualizar Pi y sus plugins con `pi-gomemory-setup update`; pruebas en `pkg/installer/hcd086_test.go` y ajuste de `TestHCD024NoPolling`; `docs/usage.md`, `README.md` y `CHANGELOG.md`.
Excluido: borrar el comando Go `anthropic-usage` (sigue disponible a mano y con la variable); cambiar de modelo automáticamente o desactivar los reintentos internos de Pi; la cuota de Codex; publicar una release.

Cambia a propósito el respaldo de una sola consulta que definió HCD-024: la persona prefiere que el sidebar no haga ninguna llamada propia a Anthropic.

## ¿Qué pasa si no lo hacemos?
Al abrir `/sidebar` sin respuesta previa del modelo, el sidebar hace una llamada propia a `api.anthropic.com/api/oauth/usage` con el token OAuth de la suscripción y un User-Agent propio. Es tráfico ajeno a Pi que la persona no quiere exponer. Ante un 429 o un resource exhausted, nada le indica que reintentar empeora el límite y que la salida es `/model` o actualizar los clientes.

## Alternativa más barata
Documentar que no se abra `/sidebar` antes del primer mensaje. Se descarta porque depende de que la persona lo recuerde en cada sesión y no cubre el aviso ante 429.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Apagar por defecto la consulta de respaldo a anthropic-usage (solo con PI_GOMEMORY_ANTHROPIC_USAGE=1) → `go test -count=1 ./pkg/installer -run '^(TestHCD086NoUsageFetchByDefault|TestHCD086UsageFetchOptIn|TestHCD024NoPolling|TestHCD024PlanFromHeaders)$'`
- [x] 2. Avisar ante 429 o resource exhausted con /model y actualizar Pi y plugins → `go test -count=1 ./pkg/installer -run '^TestHCD086RateLimitAdvice$'`
- [x] 3. Documentar la variable y el aviso en docs/usage.md, README.md y CHANGELOG.md → `go test -count=1 ./pkg/installer -run '^TestHCD086DocsUpdated$'`
- [x] 4. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-11-29 07:46 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^(TestHCD086NoUsageFetchByDefault|TestHCD086UsageFetchOptIn|TestHCD024NoPolling|TestHCD024PlanFromHeaders)$'` (salida 1)
      --- FAIL: TestHCD086NoUsageFetchByDefault (0.23s)
          hcd086_test.go:39: TestHCD086NoUsageFetchByDefault: FAIL sin PI_GOMEMORY_ANTHROPIC_USAGE no debe consultar anthropic-usage: 1 llamadas | leer cabeceras no debe consultar anthropic-usage
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.441s
      FAIL
- 2026-11-29 07:48 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run '^(TestHCD086NoUsageFetchByDefault|TestHCD086UsageFetchOptIn|TestHCD024NoPolling|TestHCD024PlanFromHeaders)$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.647s
- 2026-11-29 07:48 -05:00 · tarea 2 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD086RateLimitAdvice$'` (salida 1)
      --- FAIL: TestHCD086RateLimitAdvice (0.12s)
          hcd086_test.go:62: node falló: exit status 1
              file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD086RateLimitAdvice2002412276/001/test.mjs:43
              import { isRateLimitError } from "./gomemory-sidebar.ts";
                       ^^^^^^^^^^^^^^^^
              SyntaxError: The requested module './gomemory-sidebar.ts' does not provide an export named 'isRateLimitError'
                  at #asyncInstantiate (node:internal/modules/esm/module_job:463:21)
                  at async ModuleJob.run (node:internal/modules/esm/module_job:561:5)
                  at async node:internal/modules/esm/loader:650:26
                  at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:105:5)
              Node.js v26.13.1
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.276s
      FAIL
- 2026-11-29 07:49 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD086RateLimitAdvice$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.295s
- 2026-11-29 07:49 -05:00 · tarea 3 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD086DocsUpdated$'` (salida 1)
      --- FAIL: TestHCD086DocsUpdated (0.00s)
          hcd086_test.go:107: docs/usage.md debe mencionar "PI_GOMEMORY_ANTHROPIC_USAGE=1"
          hcd086_test.go:107: docs/usage.md debe mencionar "/model"
          hcd086_test.go:107: docs/usage.md debe mencionar "resource exhausted"
          hcd086_test.go:111: docs/usage.md no debe describir la consulta de respaldo como comportamiento por defecto
          hcd086_test.go:114: README.md debe mencionar PI_GOMEMORY_ANTHROPIC_USAGE
          hcd086_test.go:117: CHANGELOG.md debe registrar HCD-086
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.284s
      FAIL
- 2026-11-29 07:49 -05:00 · tarea 3 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD086DocsUpdated$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.179s
- 2026-11-29 07:51 -05:00 · tarea 4 · falló · caducada · `go vet ./... && go test -count=1 ./... && node --test tests/*.test.mjs` (salida 1)
      dr.dev/install.sh | sh)[0m
        [38;2;34;227;247m✓[0m Tema gomemory en Pi              [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean4156618971/001/.pi/agent/themes/gomemory.json[0m
        [38;2;244;198;107m⚠[0m MCP en Pi                        [38;2;145;169;197mno se pudo consultar `pi mcp list`[0m
        [38;2;34;227;247m✓[0m Modo codemode                    [38;2;145;169;197mhíbrido (codemode on)[0m
        [38;2;34;227;247m✓[0m Thinking colapsado (Ctrl+T)      [38;2;145;169;197mhideThinkingBlock activo en settings.json[0m
        [38;2;34;227;247m✓[0m Claude Code TUI (pi-cc-extensions) [38;2;145;169;197mactivo (diffs, summaries, /context)[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m21 skills cargadas[0m
        [38;2;145;169;197m→[0m Skills de gomemory al día        [38;2;145;169;197mmem no instaló skills en ningún agente; Pi usa las embebidas[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 21 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean4156618971/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
      FAIL
      FAIL	pi-gomemory/pkg/installer	83.636s
      FAIL
- 2026-11-29 07:56 -05:00 · tarea 4 · verde · vigente · `go vet ./... && go test -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.325958ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.978167ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.183917ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.313541ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.367417ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.050584ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.039875ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.317541ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.077834ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.049542ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.268167ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (480.570083ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 638.591416
- 2026-11-29 07:57 -05:00 · tarea 1 · verde · vigente · `go test -count=1 ./pkg/installer -run '^(TestHCD086NoUsageFetchByDefault|TestHCD086UsageFetchOptIn|TestHCD024NoPolling|TestHCD024PlanFromHeaders)$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.649s
- 2026-11-29 07:57 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD086RateLimitAdvice$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.452s
- 2026-11-29 07:57 -05:00 · tarea 3 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD086DocsUpdated$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.191s

## Siguiente
Cerrada con aprobación sobre la revisión 204b12e40a6b.
