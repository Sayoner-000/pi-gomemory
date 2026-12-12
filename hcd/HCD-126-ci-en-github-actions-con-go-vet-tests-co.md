# CI en GitHub Actions con go vet, tests con race, govulncheck y gitleaks (H-07)

ID: HCD-126
Tipo: fix
Carril: fast
Motivo: fix de proceso acotado (H-07): un workflow nuevo sin cambios de código; las opciones las eligió la persona

## Intención
Que cada PR y cada push a main ejecuten go vet, go test -race en Ubuntu y macOS, govulncheck y gitleaks, con acciones fijadas por SHA y permisos de solo lectura

## Reproducción
Origen: hallazgo H-07 de la auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

El repositorio no tiene `.github/workflows/`. Ningún PR ejecuta `go vet`, los tests, `govulncheck` ni un escáner de secretos. Las comprobaciones dependen de que alguien las lance a mano, y las releases v1.48.x y el PR #29 se integraron con «CI Skip» autorizado porque no había CI (memorias 939 y 949).

1. Ejecuta `ls .github/workflows`: el directorio no existe.
2. Abre un PR con un token sintético o una dependencia vulnerable: nada lo detecta.

Comprobaciones hechas en local antes de definir la unidad, sobre main 4e15f07:
- `govulncheck` v1.11.0 no encuentra vulnerabilidades.
- `gitleaks` v8.30.1 no encuentra fugas en los 268 commits.
- `go test -race ./...` pasa en macOS.
- En Linux (contenedor `golang:1.27`, usuario no root), `go vet` y `go test -race ./...` pasan solo si hay `node >= 22.18`. Sin Node, 18 tests de `pkg/installer` fallan con «node (>= 22.18) es obligatorio», así que el workflow tiene que instalar Node.

Primera ejecución real del workflow, en el PR #36 (run 49010428333): los tests pasan en Ubuntu y macOS, y gitleaks también, pero `govulncheck` falla con 4 vulnerabilidades alcanzables de la biblioteca estándar en `go1.27.4`: GO-2026-7052, GO-2026-7051 y GO-2026-7049 en `net/http`, y GO-2026-7038 en `encoding/json`. Las cuatro están corregidas en `go1.27.5`. En local no aparecían porque la máquina usa `go1.27.5` con `GOTOOLCHAIN=local`, con el que también se compiló v1.48.1. En cambio, `go.mod` fija `toolchain go1.27.4`, que es el que usa `setup-go` y cualquier compilación con `GOTOOLCHAIN=auto` desde un Go más antiguo.

Tests de regresión: `go test -run TestHCD126CIWorkflow .`, `scripts/ci-gitleaks-probe.sh` y `govulncheck` con el toolchain de `go.mod`.

## Alcance
Incluido: el workflow `.github/workflows/ci.yml` y sus comprobaciones.
- Disparadores: `pull_request` y `push` a `main`. Permisos `contents: read` y `concurrency` que cancela las ejecuciones obsoletas del mismo ref.
- Job `test`, con matriz `ubuntu-latest` y `macos-latest`: `actions/checkout`, `actions/setup-go` (con `go-version-file: go.mod`), `actions/setup-node` (Node 24), `go vet ./...` y `go test -race ./...`.
- Job `scan`, en `ubuntu-latest`: `govulncheck ./...` (v1.11.0) y `gitleaks git` sobre todo el historial (v8.30.1, checkout con `fetch-depth: 0`). Las dos herramientas se instalan con `go install` en versiones fijas, sin acciones de terceros: `gitleaks-action` exige licencia y añade otro proveedor.
- Toda acción va fijada por SHA de commit, con la versión en un comentario: checkout v7.0.1, setup-go v7.1.0, setup-node v7.2.0. `persist-credentials: false`.
- `main_hcd126_ci_test.go` comprueba la estructura del workflow (SHA, permisos, disparadores, matriz y comandos) sin añadir dependencias.
- `go.mod` sube `toolchain` de `go1.27.4` a `go1.27.5`. Lo encontró el propio CI y la persona lo añadió a esta unidad.
- `scripts/ci-gitleaks-probe.sh` lee del workflow la versión de gitleaks y comprueba que detecta un token sintético en un repositorio temporal.

Excluido: lo que la persona no eligió.
- Los tests de Node (`node --test tests/*.test.mjs`): algunos dependen del Pi instalado.
- staticcheck, shellcheck y semgrep.
- Protección de rama y checks obligatorios en GitHub, que se configuran en el repositorio, no en el código.
- Dependabot.
- Los cuatro hallazgos sospechosos del ACR.

## ¿Qué pasa si no lo hacemos?
Una regresión, una carrera de datos, una dependencia con una CVE conocida o un secreto commiteado llegan a main y a una release sin que nadie los vea. Cada integración sigue dependiendo de una validación manual que ya se ha saltado varias veces.

## Alternativa más barata
Solo `go vet` y `go test` en Ubuntu. Es más rápido, pero no cierra H-07 (faltan vulnerabilidades y secretos) y no valida macOS, que es la plataforma principal. Como el repositorio es público, la matriz completa no cuesta minutos.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. `.github/workflows/ci.yml` cumple la estructura pedida (SHA, permisos, disparadores, matriz y comandos), según el test de `main_hcd126_ci_test.go` → `go test -count=1 -run TestHCD126CIWorkflow .`
- [x] 2. La versión de gitleaks fijada en `.github/workflows/ci.yml` detecta un token sintético, según `scripts/ci-gitleaks-probe.sh` → `scripts/ci-gitleaks-probe.sh`
- [x] 3. El workflow `.github/workflows/ci.yml` corre en verde en GitHub sobre el PR de esta rama → `gh pr checks --watch` del PR
- [x] 4. `govulncheck` no encuentra vulnerabilidades con el toolchain que fija `go.mod` → `GOTOOLCHAIN=<toolchain de go.mod> govulncheck ./...`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 13:26 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD126CIWorkflow .` (salida 1)
      --- FAIL: TestHCD126CIWorkflow (0.00s)
          main_hcd126_ci_test.go:16: falta el workflow de CI: open .github/workflows/ci.yml: no such file or directory
      FAIL
      FAIL	pi-gomemory	0.247s
      FAIL
- 2026-12-12 13:26 -05:00 · tarea 2 · rojo observado · caducada · `scripts/ci-gitleaks-probe.sh` (salida 1)
      falta /Users/josegomezj/home/rcw/pi-gomemory/.github/workflows/ci.yml
- 2026-12-12 13:26 -05:00 · tarea 1 · falló · caducada · `go test -count=1 -run TestHCD126CIWorkflow .` (salida 1)
      --- FAIL: TestHCD126CIWorkflow (0.00s)
          main_hcd126_ci_test.go:51: al workflow le falta "govulncheck ./..."
          main_hcd126_ci_test.go:51: al workflow le falta "gitleaks git"
      FAIL
      FAIL	pi-gomemory	0.242s
      FAIL
- 2026-12-12 13:26 -05:00 · tarea 1 · verde · caducada · `go test -count=1 -run TestHCD126CIWorkflow .` (salida 0)
      ok  	pi-gomemory	0.241s
- 2026-12-12 13:26 -05:00 · tarea 2 · verde · caducada · `scripts/ci-gitleaks-probe.sh` (salida 0)
      ok: github.com/zricethezav/gitleaks/v8@v8.30.1 detecta el token sintético y no marca el repositorio limpio
- 2026-12-12 13:34 -05:00 · tarea 4 · rojo observado · caducada · `GOTOOLCHAIN=$(awk "/^toolchain/{print \$2}" go.mod) /tmp/h07bin/govulncheck ./...` (salida 3)
        Standard library
          Found in: encoding/json@go1.27.4
          Fixed in: encoding/json@go1.27.5
          Example traces found:
            #1: pkg/installer/profile_import.go:75:21: installer.importProfile calls json.Decoder.Decode
            #2: pkg/installer/profile_import.go:75:21: installer.importProfile calls json.Decoder.Decode
            #3: pkg/installer/update.go:154:32: installer.CheckUpdate calls json.Marshal, which calls json.Marshal
            #4: pkg/installer/update.go:154:32: installer.CheckUpdate calls json.Marshal, which calls json.Marshal
            #5: pkg/installer/profile.go:129:37: installer.RunProfile calls json.Encoder.Encode, which calls json.MarshalEncode
            #6: pkg/installer/profile.go:129:37: installer.RunProfile calls json.Encoder.Encode, which calls json.MarshalEncode
            #7: pkg/installer/deps.go:462:33: installer.RunDepsUpdate calls json.Unmarshal, which calls json.Unmarshal
            #8: pkg/installer/deps.go:462:33: installer.RunDepsUpdate calls json.Unmarshal
            #9: pkg/installer/deps.go:462:33: installer.RunDepsUpdate calls json.Unmarshal, which calls json.Unmarshal
            #10: pkg/installer/deps.go:462:33: installer.RunDepsUpdate calls json.Unmarshal
      Your code is affected by 4 vulnerabilities from the Go standard library.
      This scan also found 2 vulnerabilities in packages you import and 0
      vulnerabilities in modules you require, but your code doesn't appear to call
      these vulnerabilities.
      Use '-show verbose' for more details.
- 2026-12-12 13:34 -05:00 · tarea 4 · verde · vigente · `GOTOOLCHAIN=$(awk "/^toolchain/{print \$2}" go.mod) /tmp/h07bin/govulncheck ./...` (salida 0)
      No vulnerabilities found.
- 2026-12-12 13:38 -05:00 · tarea 3 · verde · vigente · `gh pr checks 36` (salida 0)
      go vet + go test -race (macos-latest)	pass	2m42s	https://github.com/Sayoner-000/pi-gomemory/actions/runs/49010851570/job/150749477112	
      go vet + go test -race (ubuntu-latest)	pass	2m24s	https://github.com/Sayoner-000/pi-gomemory/actions/runs/49010851570/job/150749477168	
      govulncheck + gitleaks	pass	53s	https://github.com/Sayoner-000/pi-gomemory/actions/runs/49010851570/job/150749476822	
- 2026-12-12 13:38 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD126CIWorkflow .` (salida 0)
      ok  	pi-gomemory	0.374s
- 2026-12-12 13:38 -05:00 · tarea 2 · verde · vigente · `scripts/ci-gitleaks-probe.sh` (salida 0)
      ok: github.com/zricethezav/gitleaks/v8@v8.30.1 detecta el token sintético y no marca el repositorio limpio

## Siguiente
Cerrada con aprobación sobre la revisión cd6611665e61.
