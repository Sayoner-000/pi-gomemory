# Migrar gitlab-release a la fuente de mem

ID: HCD-117
Tipo: fix
Carril: fast
Motivo: Regresión reproducida con pi-gomemory v1.47.2; corrección acotada al PR #2

## Intención
Migrar automáticamente las copias gestionadas de gitlab-release a mem y conservar las ediciones personales

## Reproducción
Con `pi-gomemory-setup v1.47.2` publicado y `mem v2.71.1`, `skills-sync` en un HOME aislado instala una copia gestionada con el hash de la skill antigua embebida en Pi y distinta de `mem skill gitlab-release`. El lanzador vuelve a sincronizar, pero no cambia esa fuente. El PR #2 ya contiene la corrección, pero no es publicable sin integrar main y comprobar la migración real.

## Alcance
Incluido: actualizar la rama del PR #2 sin reescribirla; conservar la decisión de fuente única de gomemory; comprobar migración y preservación mediante los binarios reales en HOME aislados; armonizar la documentación y las notas de versión del PR.
Excluido: sobrescribir personalizaciones, cambiar otros agentes, preparar HCD-102 de gomemory o etiquetar sin autorización del tag y SHA.

## ¿Qué pasa si no lo hacemos?
La instalación oficial sigue sirviendo el flujo antiguo y puede inducir una ronda extra de CI o un orden de publicación incorrecto.

## Alternativa más barata
`mem skill gitlab-release` permite consultar la fuente correcta hoy, pero no corrige la sincronización automática en otras instalaciones.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → ejecutar `scripts/e2e-release-skill-migration.sh` con el instalador v1.47.2 publicado y `mem` publicado: rojo con v1.47.2 como candidato, verde con el candidato compilado tras integrar main. El verde comprueba reemplazo de la copia marcada, sincronización estable y preservación byte a byte de una edición personal y su marca.
- [x] 2. Ejecutar la regresión del instalador → `git diff --check && go vet ./... && go test -race ./...`; sin rojo propio, es regresión final.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 06:36 -05:00 · tarea 1 · rojo observado · caducada · `bash scripts/e2e-release-skill-migration.sh "$(command -v pi-gomemory-setup)" "$(command -v pi-gomemory-setup)" "$(command -v mem)"` (salida 1)
      /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.YQ7PdcyYgL/canonical /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.YQ7PdcyYgL/managed/.pi-gomemory/skills/gitlab-release/SKILL.md differ: char 39, line 3
- 2026-12-12 06:37 -05:00 · tarea 1 · verde · vigente · `work=$(mktemp -d) && trap 'rm -rf "$work"' EXIT && go build -o "$work/pi-gomemory-setup" . && bash scripts/e2e-release-skill-migration.sh "$(command -v pi-gomemory-setup)" "$work/pi-gomemory-setup" "$(command -v mem)"` (salida 0)
      OK: managed
      OK: personalized
- 2026-12-12 06:38 -05:00 · tarea 2 · verde · vigente · `git diff --check && git diff --cached --check && go vet ./... && go test -race ./...` (salida 0)
      ok  	pi-gomemory	3.175s
      ok  	pi-gomemory/pkg/installer	114.980s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 047d320eb06a.
