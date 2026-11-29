# Corregir B-001, A-001, A-002 y B-003 del ACR 3b07f2e y bloquear por patrón las tools MCP de HCD en /plan

ID: HCD-089
Tipo: fix
Carril: fast
Motivo: Fix con reproducción clara; la única decisión (bloqueo por patrón) ya la tomó la persona

## Intención
Que /plan bloquee comandos mutadores en cualquier línea o entre comillas invertidas y toda tool MCP de HCD salvo hcd_history; que deps-update no anuncie «al día» sin leer la versión instalada; que SyncSkillRepo no sustituya enlaces creados por la persona; y que el comentario de la caché diga 1 h

## Reproducción
Hallazgos de la revisión ACR `acr_134ecf9c-35ca-4a61-ae35-b8fadb2e8f74` sobre `3b07f2e` y del seguimiento posterior (memorias 665 y 667):

- **B-001** (confirmado): con `/plan` activo, `bashBlocked("rm -rf /tmp/x")` da `true`, pero `bashBlocked("echo hola\nrm -rf /tmp/x")`, `"echo a\ngit commit -m x"`, `"ls\nmem hcd close"`, `"echo a\r\nrm x"` y ``"echo `rm x`"`` dan `false`. El separador `(^|[;&|(]|&&|\|\|)` de `extensions/gomemory-plan-patterns.json` no incluye `\n`, `\r` ni la comilla invertida.
- **Bloqueo por patrón** (decisión de la persona tras refutar B-002): `toolBlocked` solo bloquea `hcd_rename` y `mcp__gomemory__hcd_rename` mediante la lista fija `BLOCKED_MCP_TOOLS`. Una tool MCP de HCD que gomemory añada después (por ejemplo `mcp__gomemory__hcd_close`) pasaría hoy sin bloqueo.
- **A-001**: `effectiveDepState` conserva el `Current` de la caché cuando `liveVersion` falla, y `RunDepsUpdate` puede imprimir «✓ El meta-harness y sus dependencias están al día» sin haber leído la versión instalada (abierto en `docs/known-issues.md`).
- **A-002**: `SyncSkillRepo` borra y vuelve a enlazar cualquier symlink de `~/.pi-gomemory/skills/<nombre>` cuyo destino no coincida con la skill del anfitrión, aunque lo haya creado la persona apuntando fuera de las fuentes del anfitrión.
- **B-003**: el comentario de `checkUpdates` en `extensions/gomemory-status.ts` dice «caché de 24 h», pero `depsCacheTTL = time.Hour`.

Comando: `go test -count=1 ./pkg/installer -run '^TestHCD089'` (falla en cada caso).

## Alcance
Incluido: el separador de los patrones `block` en `extensions/gomemory-plan-patterns.json` acepta `\n`, `\r` y la comilla invertida; `toolBlocked` en `extensions/gomemory-plan.ts` bloquea por patrón `^(mcp__gomemory__)?hcd_` toda tool salvo `hcd_history`, y la lista fija desaparece; `RunDepsUpdate` en `pkg/installer/deps.go` trata como estado desconocido un componente cuya versión instalada no se puede leer en vivo, y `effectiveDepState` conserva su contrato para los demás llamadores; `SyncSkillRepo` en `pkg/installer/hostskills.go` trata un symlink que no apunta bajo `hostSkillSources` como propio de la persona (colisión, sin tocarlo); corrección del comentario de `gomemory-status.ts`; pruebas en `pkg/installer/hcd089_test.go` y `tests/gomemory-plan.test.mjs`; CHANGELOG [Unreleased], `docs/usage.md` (modo plan) y la fila de deps-update en `docs/known-issues.md`.
Excluido: B-002 (refutado: gomemory 2.61.2 solo expone `hcd_history` y `hcd_rename` como tools MCP de HCD); bloquear en `/plan` las tools MCP que escriben memoria o índices (`save_memory`, `forget_memory`, `index_project`, `review_*`, `pack_build`), que `docs/usage.md` no promete; analizar el shell completo (heredocs, cadenas entre comillas); el estado desconocido en `DepsStatusFor`, `components` y `sync`; publicar una release.

## ¿Qué pasa si no lo hacemos?
Con `/plan` activo, el agente puede borrar archivos, hacer commit o cerrar unidades HCD con solo poner el comando en una segunda línea, algo habitual en los comandos que genera. Si gomemory añade tools MCP de HCD, `/plan` dejaría de bloquearlas sin aviso. `deps-update` puede dar por buena una versión que no comprobó, y `install`/`update` pueden sustituir sin aviso un enlace de skill que puso la persona.

## Alternativa más barata
Para B-001, compilar los patrones con la flag `m`. Se descarta porque solo cubre el salto de línea y deja fuera la comilla invertida y `\r` sin `\n`. Para A-001, quedarse con el aviso en `docs/known-issues.md`. Se descarta porque el mensaje «al día» sigue siendo falso.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla: /plan bloquea comandos mutadores tras \n, \r o comilla invertida (B-001) → `go test -count=1 ./pkg/installer -run '^TestHCD089PlanMultiline$'`
- [x] 2. Bloquear por patrón en /plan toda tool MCP hcd_* salvo hcd_history → `go test -count=1 ./pkg/installer -run '^TestHCD089PlanHCDToolPattern$'`
- [x] 3. Tratar como desconocido en deps-update un componente cuya versión instalada no se lee en vivo (A-001) → `go test -count=1 ./pkg/installer -run '^TestHCD089DepsUpdateLiveVersionFails$'`
- [x] 4. Conservar en SyncSkillRepo los symlinks de la persona que no apuntan a fuentes del anfitrión (A-002) → `go test -count=1 ./pkg/installer -run '^TestHCD089SkillRepoKeepsUserSymlink$'`
- [x] 5. Corregir el comentario de la caché de extensions/gomemory-status.ts a 1 h (B-003) → `go test -count=1 ./pkg/installer -run '^TestHCD089StatusCacheComment$'`
- [x] 6. Registrar el cambio en CHANGELOG [Unreleased], docs/usage.md y docs/known-issues.md → `go test -count=1 ./pkg/installer -run '^TestHCD089Docs$'`
- [x] 7. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-11-29 11:28 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanMultiline$'` (salida 1)
      --- FAIL: TestHCD089PlanMultiline (0.19s)
          hcd089_test.go:37: FAIL no bloquea "echo hola\nrm -rf /tmp/x" | no bloquea "echo hola\r\nrm -rf /tmp/x" | no bloquea "echo hola\rrm -rf /tmp/x" | no bloquea "echo a\ngit commit -m x" | no bloquea "ls\nmem hcd close" | no bloquea "ls\n  sudo rm x" | no bloquea "echo hola\n\tgit push" | no bloquea "ls\nsed -i s/a/b/ f" | no bloquea "echo `rm x`"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.536s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 2 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanHCDToolPattern$'` (salida 1)
      --- FAIL: TestHCD089PlanHCDToolPattern (0.13s)
          hcd089_test.go:56: FAIL no bloquea hcd_start | no bloquea hcd_close | no bloquea hcd_verify | no bloquea hcd_promote | no bloquea hcd_cancel | no bloquea mcp__gomemory__hcd_close | no bloquea mcp__gomemory__hcd_approve | no bloquea mcp__gomemory__hcd_futura
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.292s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 3 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089DepsUpdateLiveVersionFails$'` (salida 1)
      --- FAIL: TestHCD089DepsUpdateLiveVersionFails (0.00s)
          hcd089_test.go:69: rc=0 stdout="✓ El meta-harness y sus dependencias están al día.\n" stderr=""
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.295s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 4 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089SkillRepoKeepsUserSymlink$'` (salida 1)
      --- FAIL: TestHCD089SkillRepoKeepsUserSymlink (0.18s)
          hcd089_test.go:100: enlace de la persona sustituido: "/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD089SkillRepoKeepsUserSymlink3322020907/001/.claude/skills/mia" <nil>
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.387s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 5 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089StatusCacheComment$'` (salida 1)
      --- FAIL: TestHCD089StatusCacheComment (0.00s)
          hcd089_test.go:132: gomemory-status.ts debe describir la caché de deps como de 1 h
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.162s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 6 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089Docs$'` (salida 1)
      --- FAIL: TestHCD089Docs (0.00s)
          hcd089_test.go:151: CHANGELOG.md debe registrar HCD-089 por encima de v1.32.1
          hcd089_test.go:154: docs/usage.md debe describir el bloqueo por patrón de las tools hcd_* y el de cualquier línea
          hcd089_test.go:157: docs/known-issues.md debe marcar como corregido el caso de deps-update
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.170s
      FAIL
- 2026-11-29 11:28 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanMultiline$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.315s
- 2026-11-29 11:28 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanHCDToolPattern$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.311s
- 2026-11-29 11:29 -05:00 · tarea 3 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089DepsUpdateLiveVersionFails$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.206s
- 2026-11-29 11:29 -05:00 · tarea 4 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089SkillRepoKeepsUserSymlink$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.622s
- 2026-11-29 11:29 -05:00 · tarea 5 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089StatusCacheComment$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.162s
- 2026-11-29 11:29 -05:00 · tarea 6 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089Docs$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.167s
- 2026-11-29 11:29 -05:00 · tarea 7 · falló · caducada · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 1)
      dr.dev/install.sh | sh)[0m
        [38;2;34;227;247m✓[0m Tema gomemory en Pi              [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean3505049399/001/.pi/agent/themes/gomemory.json[0m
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
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean3505049399/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
      FAIL
      FAIL	pi-gomemory/pkg/installer	90.786s
      FAIL
- 2026-11-29 11:33 -05:00 · tarea 7 · verde · caducada · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.1215ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.590208ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.202666ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.229792ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.367083ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.060125ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.046042ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.323542ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.067708ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.045042ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.286ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (574.422958ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 741.110291
- 2026-11-29 11:34 -05:00 · tarea 1 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanMultiline$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.299s
- 2026-11-29 11:34 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanHCDToolPattern$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.289s
- 2026-11-29 11:34 -05:00 · tarea 3 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089DepsUpdateLiveVersionFails$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.160s
- 2026-11-29 11:34 -05:00 · tarea 4 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089SkillRepoKeepsUserSymlink$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.552s
- 2026-11-29 11:34 -05:00 · tarea 5 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089StatusCacheComment$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.157s
- 2026-11-29 11:34 -05:00 · tarea 6 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD089Docs$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.166s
- 2026-11-29 11:35 -05:00 · tarea 1 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanMultiline$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.297s
- 2026-11-29 11:35 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089PlanHCDToolPattern$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.280s
- 2026-11-29 11:35 -05:00 · tarea 3 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089DepsUpdateLiveVersionFails$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.221s
- 2026-11-29 11:35 -05:00 · tarea 4 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089SkillRepoKeepsUserSymlink$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.527s
- 2026-11-29 11:35 -05:00 · tarea 5 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089StatusCacheComment$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.156s
- 2026-11-29 11:35 -05:00 · tarea 6 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD089Docs$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.153s
- 2026-11-29 11:35 -05:00 · tarea 7 · verde · vigente · `go vet ./... && go test -race -count=1 ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ off no deja que una carga tardía vuelva a activar el modo (0.227125ms)
      ✔ modo plan permite lecturas de codegraph y bloquea mutaciones HCD o de índice (0.547834ms)
      ✔ planShortcutKeys: Alt+P y Ctrl+Alt+P; en Windows y WSL solo Ctrl+Alt+P (0.075041ms)
      ✔ Alt+P alterna el modo plan, bloquea y publica el estado para el header (0.153666ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.375625ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.054625ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.043625ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.332125ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.108167ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.064458ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.371166ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (531.026709ms)
      ℹ tests 18
      ℹ suites 0
      ℹ pass 18
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 696.151375

## Siguiente
Cerrada con aprobación sobre la revisión 5607cf33f07c.
