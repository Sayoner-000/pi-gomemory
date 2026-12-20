# Embeber hcd-fusion y sincronizar las skills con gomemory v2.75.0

ID: HCD-149
Tipo: evolution
Carril: fast
Motivo: Vía rápida — sincronización mecánica desde un tag publicado (v2.75.0), sin decisiones abiertas

## Intención
Que Pi instale /hcd-fusion como skill embebida gestionada y que las skills HCD embebidas coincidan byte a byte con gomemory v2.75.0, con procedencia y pruebas actualizadas.


## Alcance
Incluido: añadir `skills/hcd-fusion/SKILL.md`, copiada del tag `v2.75.0` de gomemory; actualizar desde ese tag las 10 skills HCD embebidas que difieren y registrar `skills/provenance.json` con `tag: v2.75.0`; endurecer `TestHCD095EmbeddedProvenance` (`internal/cli/hcd095_test.go`) para que exija el tag v2.75.0, la skill `hcd-fusion` y sus marcadores (`mem hcd impact --cycles`, `## Fusión`); subir de 21 a 22 el inventario esperado en `TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean` (`pkg/installer/installer_test.go`); actualizar `docs/usage.md` (lista de skills HCD y párrafo de procedencia) y el CHANGELOG.
Excluido: cambios en gomemory (ya publicados en v2.75.0 por HCD-120); cambios en `piBlock` (el protocolo de `/hcd-fusion` vive en las skills y no se duplica, criterio de HCD-132); cambios en el instalador Go (`installEmbeddedSkills` ya reemplaza un enlace del anfitrión por la copia gestionada); modificación de la skill de terceros thermo-nuclear; la unidad HCD-148, activa en otra sesión; operaciones git y release, que quedan en `gitlab-release`.

## ¿Qué pasa si no lo hacemos?
En Pi, `/hcd-fusion` solo existe como enlace simbólico a `~/.config/opencode/skills/hcd-fusion` (observado en `~/.pi-gomemory/skills`). Así depende de que OpenCode esté instalado, `doctor` no la gestiona ni detecta su deriva, y una instalación sin `mem` en el anfitrión no la recibe. Además, las 10 skills HCD embebidas siguen en v2.73.0: no citan `/hcd-fusion` antes de `verify --stale` ni las reglas HCD-QUALITY, de modo que el respaldo embebido contradice la ceremonia vigente.

## Alternativa más barata
Embeber solo `hcd-fusion` sin actualizar las otras skills dejaría el inventario mezclando dos tags, y `provenance.json` declararía una base sin versión verificable (el script rechaza tags mezclados). Sincronizar todo el inventario con un único tag cuesta lo mismo, porque es una sola ejecución de `skills-embed`.

## Antecedentes e impacto
- gomemory HCD-120 (cerrada en `738924d4b86f`, publicada en v2.75.0): crea `/hcd-fusion`, la §16.1 de la constitución, HCD-QUALITY-01..07 y los enlaces desde hcd, hcd-define, hcd-verify y hcd-close.
- HCD-132: método de sincronización con `scripts/skills-embed.mjs` y `--record`; `atomic-decomposition` y `constitution` se sintetizan en Go, así que `mem_version` sigue vacío y su `source` queda en `""`. HCD-095 y HCD-073 cubren la procedencia y la elección de la copia de `mem` (`selectMemSkill` rechaza carpetas enlazadas).
- Mapa de impacto (CodeGraph 1.6.7, índice completo): `installEmbeddedSkills` (`pkg/installer/skills.go:112`) recorre `managedSkillNames` sobre `skills/`, así que el inventario nuevo entra sin tocar código. `case fi.Mode()&os.ModeSymlink` sustituye el enlace actual por la copia con marca. `EmbeddedSkillsVersion` y `TestHCD095EmbeddedProvenance` (`internal/cli/hcd095_test.go:76`) validan el manifiesto. Cobertura parcial declarada para los assets Markdown/JSON, inspeccionados directamente.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Endurecer `TestHCD095EmbeddedProvenance` para exigir el tag v2.75.0 y `hcd-fusion` con sus marcadores, y sincronizar `skills/` y `skills/provenance.json` desde ese tag → `go test ./internal/cli -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs`
- [x] 2. Documentar `hcd-fusion` y la base v2.75.0 en `docs/usage.md` y en el CHANGELOG → `grep -q 'hcd-fusion' docs/usage.md && grep -q 'v2.75.0' docs/usage.md && grep -q 'hcd-fusion' CHANGELOG.md`
- [x] 3. Ejecutar la regresión completa de Go y Node (regresión, sin rojo) → `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-20 07:06 -05:00 · tarea 1 · rojo observado · caducada · `go test ./internal/cli -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 1)
      --- FAIL: TestHCD095EmbeddedProvenance (0.01s)
          hcd095_test.go:113: provenance tag = "v2.73.0", want v2.75.0
      FAIL
      FAIL	pi-gomemory/internal/cli	0.457s
      FAIL
- 2026-12-20 07:06 -05:00 · tarea 1 · verde · caducada · `go test ./internal/cli -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory/internal/cli	0.707s
      ✔ single-tag byte-exact snapshot ignores working tree (245.072416ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (427.505666ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 805.243042
- 2026-12-20 07:06 -05:00 · tarea 2 · rojo observado · caducada · `grep -q 'hcd-fusion' docs/usage.md && grep -q 'v2.75.0' docs/usage.md && grep -q 'hcd-fusion' CHANGELOG.md` (salida 1)
- 2026-12-20 07:07 -05:00 · tarea 2 · verde · caducada · `grep -q 'hcd-fusion' docs/usage.md && grep -q 'v2.75.0' docs/usage.md && grep -q 'hcd-fusion' CHANGELOG.md` (salida 0)
- 2026-12-20 07:07 -05:00 · tarea 3 · falló · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 1)
       fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-fusion, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop · no hay una copia de gitlab-release verificable; actualiza mem y vuelve a sincronizar[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean183909065/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean (0.39s)
          installer_test.go:185: skills embebidas instaladas = 22, se esperan 21
      ==> pi-gomemory dev es un build local: instalando la release oficial antes de abrir Pi...
      FAIL
      FAIL	pi-gomemory/pkg/installer	77.165s
      ok  	pi-gomemory/pkg/tui	0.195s
      FAIL
- 2026-12-20 07:09 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1793.549375ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.465333ms)
      ✔ header_style: crea preferencias privadas (2.962ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (1.980958ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.760458ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.053083ms)
      ✔ tool_view: crea preferencias privadas (1.299542ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.68575ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.072959ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.854ms)
      ✔ single-tag byte-exact snapshot ignores working tree (198.984417ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (352.65225ms)
      ℹ tests 195
      ℹ suites 0
      ℹ pass 193
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 2515.734541
- 2026-12-20 07:11 -05:00 · tarea 1 · verde · vigente · `go test ./internal/cli -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory/internal/cli	0.653s
      ✔ single-tag byte-exact snapshot ignores working tree (209.064875ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (369.656125ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 691.790084
- 2026-12-20 07:11 -05:00 · tarea 2 · verde · vigente · `grep -q 'hcd-fusion' docs/usage.md && grep -q 'v2.75.0' docs/usage.md && grep -q 'hcd-fusion' CHANGELOG.md` (salida 0)

## Siguiente
Cerrada con aprobación sobre la revisión 556ad204f795.

## Fusión
work_revision: 556ad204f795
Huella: constitution_revision b1ba8bb4d6a2 · playbook_revision 8bda95f63d4c
Resultado: omitida: Vía rápida sin señales. Ningún archivo pasa de 1000 líneas (el mayor es `skills/hcd-fusion/SKILL.md`, con 58), no hay ciclos nuevos porque no cambia código de producción y no se añaden líneas de producción: solo assets Markdown copiados del tag v2.75.0 y dos tests.
