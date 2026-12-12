# Retirar código muerto y endurecer scripts de prueba según staticcheck y shellcheck

ID: HCD-127
Tipo: technical
Carril: fast
Motivo: Cambio técnico acotado con evidencia de los escáneres, sin decisiones abiertas: la persona eligió el alcance (código muerto y scripts, sin ST1005 ni CI)

## Intención
Que staticcheck no informe código sin usar (U1000) y que los scripts de prueba no den falsos fallos por SIGPIPE ni sigan tras un cd fallido


## Reproducción
Origen: la adenda «escáneres complementarios» de `docs/audits/2026-12-12-acr-adm.md` (PR #39), ejecutada sobre main 895222c. Los resultados están en la memoria 975.

1. `staticcheck -checks U1000 ./...` (2026.2.2) informa de 8 símbolos sin usar. Ninguno tiene llamadores según el grafo (`get_symbol`) y ninguno está bajo una etiqueta de compilación:
   - `runUpdate` (`main.go`). `update` entra por `runUpdateWithFlags`.
   - `duplicateExtensionsHint` (`pkg/installer/exposure.go`). Quedó sin uso al retirar codebase-memory-mcp (9e7a60d).
   - `skillLockEntry` y `skillLockEntries` (`pkg/installer/externalskills.go`). HCD-093 sustituyó el lock por la verificación del árbol fijado.
   - `writeMCPServers` (`pkg/installer/mcp.go`). Todo pasa ya por `applyMCPServers`.
   - `historicPinnedSources` (`pkg/installer/plugin.go`).
   - `runQuiet` (`pkg/installer/tools_exec.go`).
   - `jsStr` (`pkg/installer/helpers_exec_test.go`). Quedó sin uso al retirar `/tdd` (HCD-085).

   `mem hcd history --file` sobre esos archivos no muestra ninguna unidad que los conservara a propósito.
2. `shellcheck` 0.12.0 informa de tres avisos en scripts de prueba:
   - SC2337 en `scripts/e2e-hcd084.sh:60` y en `scripts/verify-compact-tui.sh:24`. Usan `cmd | grep -q` con `pipefail`: si `grep` encuentra la coincidencia y cierra la tubería antes de que `cmd` termine, `cmd` recibe SIGPIPE, la tubería sale con 141 y la comprobación da ✗ aunque encontró el texto.
   - SC2164 en `scripts/hcd056-suite-time.sh:8`. El script no usa `-e`: si el `cd` falla, mide la suite desde otro directorio.

## Alcance
Incluido: borrar los 8 símbolos sin usar y corregir SC2337 y SC2164 en los tres scripts.
- Para SC2337, guardar la salida en una variable y pasarla a `grep -q` con `<<<`. Así `grep` ya no lee de una tubería que pueda cortar.
- Para SC2164, añadir `|| exit 1` al `cd`.
- Si al borrar algo queda otro símbolo o import sin uso, también se retira.

Excluido: lo que la persona no eligió.
- ST1005 (mensajes de error con mayúscula).
- Los avisos Info de shellcheck: SC2015, SC2010 y SC2035.
- Añadir staticcheck o shellcheck al CI.
- El SHA-1 de `pkg/installer/external_verify.go`, que es necesario porque son IDs de árbol de Git.

## ¿Qué pasa si no lo hacemos?
El código muerto confunde a quien lee y revisa. En la adenda hubo que comprobar a mano que `runUpdate` no saltaba la verificación de HCD-109. Además, cualquier escáner futuro volverá a informar de estos avisos. Los dos SC2337 pueden hacer fallar una verificación e2e o visual sin motivo, y eso hace perder tiempo buscando una regresión que no existe.

## Alternativa más barata
Dejarlo documentado en el informe, sin tocar el código. No cuesta nada, pero los avisos siguen ahí y sería más difícil activar staticcheck en el CI más adelante.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. `staticcheck` no informa de U1000 con y sin la etiqueta `pins` (alcanza `main.go` y `pkg/installer`) → `/tmp/h07bin/staticcheck -checks U1000 ./... && /tmp/h07bin/staticcheck -tags pins -checks U1000 ./...`
- [x] 2. `shellcheck` no informa de SC2337 ni de SC2164 en `scripts/e2e-hcd084.sh`, `scripts/verify-compact-tui.sh` y `scripts/hcd056-suite-time.sh`, y los tres siguen siendo Bash válido → `docker run --rm --network none -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable -f gcc --include=SC2337,SC2164 scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh && for f in scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh; do bash -n "$f" || exit 1; done`
- [x] 3. Sin regresiones: `go vet` (con y sin `pins`) y la suite completa pasan → `go vet ./... && go vet -tags pins ./pkg/installer && go test -count=1 ./...`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 15:38 -05:00 · tarea 1 · rojo observado · caducada · `/tmp/h07bin/staticcheck -checks U1000 ./... && /tmp/h07bin/staticcheck -tags pins -checks U1000 ./...` (salida 1)
      main.go:574:6: func runUpdate is unused (U1000)
      pkg/installer/exposure.go:96:6: func duplicateExtensionsHint is unused (U1000)
      pkg/installer/externalskills.go:88:6: type skillLockEntry is unused (U1000)
      pkg/installer/externalskills.go:95:6: func skillLockEntries is unused (U1000)
      pkg/installer/helpers_exec_test.go:13:6: func jsStr is unused (U1000)
      pkg/installer/mcp.go:184:6: func writeMCPServers is unused (U1000)
      pkg/installer/plugin.go:69:6: func historicPinnedSources is unused (U1000)
      pkg/installer/tools_exec.go:218:6: func runQuiet is unused (U1000)
- 2026-12-12 15:38 -05:00 · tarea 2 · rojo observado · caducada · `docker run --rm --network none -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable --include=SC2337,SC2164 scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh && for f in scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh; do bash -n "$f" || exit 1; done` (salida 2)
      scripts/e2e-hcd084.sh: <stdout>: commitBuffer: invalid argument (cannot encode character '\10003')
      In scripts/e2e-hcd084.sh line 60:
      run "$WORK/pi-gomemory-setup" doctor 2>&1 | grep -q "Skills externas.*desde skills.sh" && echo "
      In scripts/verify-compact-tui.sh line 24:
          if printf '%s\n' "$buf" | grep -Eq "$expected"; then return 0; fi
                                    ^------------------^ SC2337 (warning): In pipefail mode, the exit code of grep -q/-m/-L is subject to a race. Use a non-pipe input like '< <(cmd)' or '<<<' instead.
      In scripts/hcd056-suite-time.sh line 8:
      cd "$(dirname "$0")/.."
      ^---------------------^ SC2164 (warning): Use 'cd ... || exit' or 'cd ... || return' in case cd fails.
      Did you mean:
      cd "$(dirname "$0")/.." || exit
      For more information:
        https://www.shellcheck.net/wiki/SC2164 -- Use 'cd ... || exit' or 'cd ... |...
        https://www.shellcheck.net/wiki/SC2337 -- In pipefail mode, the exit code o...
- 2026-12-12 15:38 -05:00 · tarea 2 · rojo observado · caducada · `docker run --rm --network none -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable -f gcc --include=SC2337,SC2164 scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh && for f in scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh; do bash -n "$f" || exit 1; done` (salida 1)
      scripts/e2e-hcd084.sh:60:45: warning: In pipefail mode, the exit code of grep -q/-m/-L is subject to a race. Use a non-pipe input like '< <(cmd)' or '<<<' instead. [SC2337]
      scripts/verify-compact-tui.sh:24:31: warning: In pipefail mode, the exit code of grep -q/-m/-L is subject to a race. Use a non-pipe input like '< <(cmd)' or '<<<' instead. [SC2337]
      scripts/hcd056-suite-time.sh:8:1: warning: Use 'cd ... || exit' or 'cd ... || return' in case cd fails. [SC2164]
- 2026-12-12 15:39 -05:00 · tarea 1 · verde · caducada · `/tmp/h07bin/staticcheck -checks U1000 ./... && /tmp/h07bin/staticcheck -tags pins -checks U1000 ./...` (salida 0)
- 2026-12-12 15:39 -05:00 · tarea 2 · verde · caducada · `docker run --rm --network none -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable -f gcc --include=SC2337,SC2164 scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh && for f in scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh; do bash -n "$f" || exit 1; done` (salida 0)
- 2026-12-12 15:39 -05:00 · tarea 3 · verde · caducada · `go vet ./... && go vet -tags pins ./pkg/installer && go test -count=1 ./...` (salida 0)
      ok  	pi-gomemory	3.959s
      ok  	pi-gomemory/pkg/installer	113.796s
      ok  	pi-gomemory/pkg/tui	0.598s
- 2026-12-12 15:41 -05:00 · tarea 1 · verde · vigente · `/tmp/h07bin/staticcheck -checks U1000 ./... && /tmp/h07bin/staticcheck -tags pins -checks U1000 ./...` (salida 0)
- 2026-12-12 15:41 -05:00 · tarea 2 · verde · vigente · `docker run --rm --network none -v "$PWD:/mnt:ro" -w /mnt koalaman/shellcheck:stable -f gcc --include=SC2337,SC2164 scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh && for f in scripts/e2e-hcd084.sh scripts/verify-compact-tui.sh scripts/hcd056-suite-time.sh; do bash -n "$f" || exit 1; done` (salida 0)
- 2026-12-12 15:41 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go vet -tags pins ./pkg/installer && go test -count=1 ./...` (salida 0)
      ok  	pi-gomemory	2.845s
      ok  	pi-gomemory/pkg/installer	108.148s
      ok  	pi-gomemory/pkg/tui	0.122s

## Siguiente
Cerrada con aprobación sobre la revisión 321667725eef.
