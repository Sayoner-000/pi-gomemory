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

Tests de regresión: `go test -run TestHCD126CIWorkflow .` y `scripts/ci-gitleaks-probe.sh`.

## Alcance
Incluido: el workflow `.github/workflows/ci.yml` y sus comprobaciones.
- Disparadores: `pull_request` y `push` a `main`. Permisos `contents: read` y `concurrency` que cancela las ejecuciones obsoletas del mismo ref.
- Job `test`, con matriz `ubuntu-latest` y `macos-latest`: `actions/checkout`, `actions/setup-go` (con `go-version-file: go.mod`), `actions/setup-node` (Node 24), `go vet ./...` y `go test -race ./...`.
- Job `scan`, en `ubuntu-latest`: `govulncheck ./...` (v1.11.0) y `gitleaks git` sobre todo el historial (v8.30.1, checkout con `fetch-depth: 0`). Las dos herramientas se instalan con `go install` en versiones fijas, sin acciones de terceros: `gitleaks-action` exige licencia y añade otro proveedor.
- Toda acción va fijada por SHA de commit, con la versión en un comentario: checkout v7.0.1, setup-go v7.1.0, setup-node v7.2.0. `persist-credentials: false`.
- `main_hcd126_ci_test.go` comprueba la estructura del workflow (SHA, permisos, disparadores, matriz y comandos) sin añadir dependencias.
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
- [ ] 3. El workflow `.github/workflows/ci.yml` corre en verde en GitHub sobre el PR de esta rama → `gh pr checks --watch` del PR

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
- 2026-12-12 13:26 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD126CIWorkflow .` (salida 0)
      ok  	pi-gomemory	0.241s
- 2026-12-12 13:26 -05:00 · tarea 2 · verde · vigente · `scripts/ci-gitleaks-probe.sh` (salida 0)
      ok: github.com/zricethezav/gitleaks/v8@v8.30.1 detecta el token sintético y no marca el repositorio limpio

## Siguiente
Escribir el test de estructura y la sonda, ver el rojo, crear el workflow y verificarlo en local y en GitHub.
