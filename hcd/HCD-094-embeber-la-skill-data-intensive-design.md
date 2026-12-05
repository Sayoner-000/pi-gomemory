# Embeber la skill data-intensive-design

ID: HCD-094
Tipo: feature
Carril: fast
Motivo: Vía rápida decidida por la persona: copia idéntica de una skill de gomemory, sin decisiones abiertas

## Intención
Embeber skills/data-intensive-design/SKILL.md idéntica byte a byte a la que publica gomemory (HCD-078), para que installEmbeddedSkills la sincronice y SkillRepoDrift/EmbeddedSkillDrift queden limpios


## Alcance
Incluido: `skills/data-intensive-design/SKILL.md` (embebida por `embed.go`, recogida por `installEmbeddedSkills` sin cambios de código: no hay listas cerradas de skills en `pkg/installer/hostskills.go`, `pkg/installer/skills.go` ni `pkg/installer/uninstall.go`); el conteo fijo de skills embebidas en `pkg/installer/installer_test.go` (21 → 22, como hicieron HCD-079 y HCD-084); entrada de CHANGELOG.
Excluido: cambios en el instalador; cualquier referencia, cita o texto de obras de terceros en la skill o el CHANGELOG; commit y release.

## ¿Qué pasa si no lo hacemos?
Con `mem` nuevo la skill llega a `~/.pi-gomemory/skills` como enlace del anfitrión y no como copia gestionada, y `EmbeddedSkillDrift` no la compara; quien use pi-gomemory sin `mem` actualizado no la recibe.

## Alternativa más barata
No embeberla y depender del enlace desde `~/.claude/skills`. Se descarta: rompe el criterio de HCD-073 (las skills de gomemory se gestionan como copia, con prioridad de la de `mem`) y deja la skill fuera de `skills-sync --restore`.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Añadir `skills/data-intensive-design/SKILL.md` idéntica a la de gomemory → `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md`
- [x] 4. Ajustar el conteo de skills embebidas a 22 → `go test ./pkg/installer -run '^TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean$'`
- [x] 2. Regresión del instalador (sin rojo: es la suite) → `go vet ./... && go test ./pkg/installer/...`
- [x] 3. Repositorio central sin desfase tras `mem setup-mcp --scope global` y `pi-gomemory-setup skills-sync` (sin rojo: estado del entorno) → `go run . skills-sync --check`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-05 07:00 -05:00 · tarea 1 · rojo observado · caducada · `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md` (salida 2)
      cmp: skills/data-intensive-design/SKILL.md: No such file or directory
- 2026-12-05 07:17 -05:00 · tarea 1 · verde · caducada · `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md` (salida 0)
- 2026-12-05 07:17 -05:00 · tarea 2 · falló · caducada · `go vet ./... && go test ./pkg/installer/...` (salida 1)
      09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean254599710/001/.pi/agent/themes/gomemory.json[0m
        [38;2;244;198;107m⚠[0m MCP en Pi                        [38;2;145;169;197mno se pudo consultar `pi mcp list`[0m
        [38;2;34;227;247m✓[0m Modo codemode                    [38;2;145;169;197mhíbrido (codemode on)[0m
        [38;2;34;227;247m✓[0m Thinking colapsado (Ctrl+T)      [38;2;145;169;197mhideThinkingBlock activo en settings.json[0m
        [38;2;34;227;247m✓[0m Claude Code TUI (pi-cc-extensions) [38;2;145;169;197mactivo (diffs, summaries, /context)[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;145;169;197m→[0m Skills de gomemory al día        [38;2;145;169;197mmem no instaló skills en ningún agente; Pi usa las embebidas[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean254599710/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
      --- FAIL: TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean (0.28s)
          installer_test.go:188: skills instaladas = 22, se esperan 21
      FAIL
      FAIL	pi-gomemory/pkg/installer	113.229s
      FAIL
- 2026-12-05 07:19 -05:00 · tarea 4 · rojo observado · caducada · `go test ./pkg/installer -run '^TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean$'` (salida 1)
      09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2629685502/001/.pi/agent/themes/gomemory.json[0m
        [38;2;244;198;107m⚠[0m MCP en Pi                        [38;2;145;169;197mno se pudo consultar `pi mcp list`[0m
        [38;2;34;227;247m✓[0m Modo codemode                    [38;2;145;169;197mhíbrido (codemode on)[0m
        [38;2;34;227;247m✓[0m Thinking colapsado (Ctrl+T)      [38;2;145;169;197mhideThinkingBlock activo en settings.json[0m
        [38;2;34;227;247m✓[0m Claude Code TUI (pi-cc-extensions) [38;2;145;169;197mactivo (diffs, summaries, /context)[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;145;169;197m→[0m Skills de gomemory al día        [38;2;145;169;197mmem no instaló skills en ningún agente; Pi usa las embebidas[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2629685502/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
      --- FAIL: TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean (0.33s)
          installer_test.go:188: skills instaladas = 22, se esperan 21
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.724s
      FAIL
- 2026-12-05 07:19 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.728s
- 2026-12-05 07:19 -05:00 · tarea 2 · verde · caducada · `go vet ./... && go test ./pkg/installer/...` (salida 0)
      ok  	pi-gomemory/pkg/installer	108.420s
- 2026-12-05 07:22 -05:00 · tarea 3 · verde · caducada · `go run . skills-sync --check` (salida 0)
- 2026-12-05 07:22 -05:00 · tarea 1 · verde · caducada · `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md` (salida 0)
- 2026-12-05 07:23 -05:00 · tarea 1 · verde · caducada · `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md` (salida 0)
- 2026-12-05 07:23 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-05 07:23 -05:00 · tarea 2 · verde · caducada · `go vet ./... && go test ./pkg/installer/...` (salida 0)
      ok  	pi-gomemory/pkg/installer	113.194s
- 2026-12-05 07:25 -05:00 · tarea 3 · verde · caducada · `go run . skills-sync --check` (salida 0)
- 2026-12-05 07:28 -05:00 · tarea 1 · verde · vigente · `cmp skills/data-intensive-design/SKILL.md ../gomemory/skills/data-intensive-design/SKILL.md` (salida 0)
- 2026-12-05 07:28 -05:00 · tarea 4 · verde · vigente · `go test ./pkg/installer -run '^TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-05 07:28 -05:00 · tarea 2 · verde · vigente · `go vet ./... && go test ./pkg/installer/...` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-05 07:28 -05:00 · tarea 3 · verde · vigente · `go run . skills-sync --check` (salida 0)

## Siguiente
Cerrada con aprobación sobre la revisión 01e3c7916319.
