# install.sh marca su build local como local (H-03)

ID: HCD-122
Tipo: fix
Carril: fast
Motivo: fix acotado con reproducción clara (H-03, ACR C-002), alineado con la decisión de HCD-109

## Intención
Que el binario que install.sh compila desde un checkout se identifique como build local, para que version --verbose lo diga y update/autoactualización lo sustituyan por la release oficial

## Reproducción
Origen: hallazgo H-03 (ACR C-002) del informe de auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

`install.sh` compila desde el código fuente si se ejecuta en un checkout de pi-gomemory que tenga Go instalado. Lo hace con `-ldflags="-s -w -X main.version=${LOCAL_VERSION}"`, sin `-X main.buildSource=local`. `make build`, en `Makefile`, sí incluye esa marca.

1. Ejecuta `./install.sh` desde un checkout que va por delante del último tag. `LOCAL_VERSION` vale entonces `vX.Y.Z-N-gSHA`.
2. `pi-gomemory-setup version --verbose` muestra `(release oficial)`.
3. `installer.IsLocalBuild()` devuelve false. Como `parseSemver` rechaza `vX.Y.Z-N-gSHA`, `needsRelease` en `main.go` devuelve false: `update` anuncia «ya está al día» y la autoactualización nunca sustituye ese binario. Esto contradice HCD-109 (memoria 868), según la cual lo instalado viene siempre del canal oficial y un build local se sustituye en el siguiente arranque.

Test de regresión: `go test -run TestHCD122InstallShMarksLocalBuild .`, que compila con las `-ldflags` reales de `install.sh` y ejecuta `version --verbose`.

## Alcance
Incluido: añadir `-X main.buildSource=local` a la orden `go build` de la rama de compilación local de `install.sh` y añadir el test de regresión en `main_hcd122_test.go`. El test toma de `install.sh` las `-ldflags`, compila un binario con ellas y comprueba que `version --verbose` termina en `(build local)`.
Excluido: `scripts/build-release.sh`, que produce las releases oficiales y debe seguir sin la marca; la lógica de `needsRelease` y `IsLocalBuild`, ya cubierta por HCD-109; exigir `DEV=1` en `install.sh`, que sería un cambio de comportamiento no pedido; H-01, H-02 y H-04 a H-07.

## ¿Qué pasa si no lo hacemos?
Quien instala con `./install.sh` desde un clon queda con un binario de desarrollo que se presenta como oficial y que `update` y la autoactualización no sustituyen nunca. Esa instalación se queda atrás sin aviso, que es el mismo problema que originó HCD-109 con `make install`.

## Alternativa más barata
Documentar que `./install.sh` desde un clon compila en local. Se descarta porque no corrige el diagnóstico de `version --verbose` ni la autoactualización, y el arreglo es una sola opción en una línea.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `install.sh` (rama de compilación local), con el test de `main_hcd122_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:22 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD122InstallShMarksLocalBuild .` (salida 1)
      --- FAIL: TestHCD122InstallShMarksLocalBuild (0.99s)
          main_hcd122_test.go:40: el build de install.sh debe reportarse como build local; got "v1.48.1-3-gabc1234 (release oficial)" (ldflags "-s -w -X main.version=v1.48.1-3-gabc1234")
      FAIL
      FAIL	pi-gomemory	1.283s
      FAIL
- 2026-12-12 12:22 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD122InstallShMarksLocalBuild .` (salida 0)
      ok  	pi-gomemory	0.741s

## Siguiente
Cerrada con aprobación sobre la revisión 9eed528e8a6d.
