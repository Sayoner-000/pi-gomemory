# Subir el pin de pi-cc-extensions a 1.0.24

ID: HCD-087
Tipo: technical
Carril: fast
Motivo: Cambio acotado de una constante con precedente (HCD-078) y sin decisiones abiertas

## Intención
pi-gomemory instala pi-cc-extensions 1.0.24, la versión que npm publica, tras validarla contra sus contratos, y pins-check vuelve a estar al día para publicar v1.32.0 sin PI_GOMEMORY_ALLOW_STALE_PINS


## Alcance
Incluido: `CCExtensionsVersion` pasa a 1.0.24 en `pkg/installer/plugin.go`, 1.0.22 entra en `historicPins` para que `uninstall --packages` la retire, `TestHCD040PinsBumped` espera 1.0.24, y `README.md`, `docs/index.md`, `CHANGELOG.md` y `docs/releases/v1.32.0.md` nombran el pin nuevo. La 1.0.23 nunca se fijó, así que no entra en `historicPins`.
Excluido: cambios en la configuración embebida `config/pi-cc-extensions.json`, otros paquetes y publicar la release (va aparte, con v1.32.0).

## ¿Qué pasa si no lo hacemos?
`scripts/build-release.sh` detiene la release de v1.32.0 en pins-check (npm publica 1.0.24 frente al pin 1.0.22) y hay que saltarlo con `PI_GOMEMORY_ALLOW_STALE_PINS=1`. Las instalaciones se quedan en una versión de pi-cc-extensions dos por detrás de npm.

## Alternativa más barata
Publicar con `PI_GOMEMORY_ALLOW_STALE_PINS=1` y dejar el pin en 1.0.22. La persona eligió validar y subir el pin. Registrar 1.0.24 en `RejectedVersions` solo tiene sentido si `pins-validate` falla.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Validar el candidato `pi-cc-extensions@1.0.24` contra los contratos de pi-gomemory (sin rojo: evalúa el paquete publicado) → `PINS_CANDIDATE=pi-cc-extensions@1.0.24 go test -tags pins -count=1 ./pkg/installer -run '^TestPinsValidate$'`
- [x] 2. Subir el pin en `pkg/installer/plugin.go` a 1.0.24 con 1.0.22 en `historicPins` → `go test -count=1 ./pkg/installer -run '^TestHCD040PinsBumped$'`
- [x] 3. Comprobar con npm que el pin queda al día (pins-check sin escape) → `PI_GOMEMORY_ALLOW_STALE_PINS= go test -tags pins -count=1 ./pkg/installer -run '^TestPinsCheck$'`
- [x] 4. Instalar 1.0.24 con Pi real en un directorio de agente temporal (sin rojo: comprueba el paquete publicado, no código nuestro) → `D=$(mktemp -d) && PI_CODING_AGENT_DIR=$D pi install npm:pi-cc-extensions@1.0.24 && grep -q '"version": "1.0.24"' $D/npm/node_modules/pi-cc-extensions/package.json && test -f $D/npm/node_modules/pi-cc-extensions/extensions/config/config.ts; S=$?; rm -rf $D; exit $S`
- [x] 5. Nombrar el pin nuevo en `README.md`, `docs/index.md`, `CHANGELOG.md` y `docs/releases/v1.32.0.md` → `grep -q 'pi-cc-extensions@1.0.24' README.md && grep -q '1.0.24' docs/index.md && grep -q 'pi-cc-extensions` 1.0.24' CHANGELOG.md && grep -q '1.0.24' docs/releases/v1.32.0.md`
- [x] 6. Regresión completa (sin rojo: es la suite entera) → `go vet ./... && go vet -tags pins ./pkg/installer && go test -race -count=1 ./...`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-11-29 08:03 -05:00 · tarea 1 · verde · caducada · `PINS_CANDIDATE=pi-cc-extensions@1.0.24 go test -tags pins -count=1 ./pkg/installer -run '^TestPinsValidate$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.762s
- 2026-11-29 08:04 -05:00 · tarea 2 · rojo observado · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD040PinsBumped$'` (salida 1)
      --- FAIL: TestHCD040PinsBumped (0.00s)
          hcd040_test.go:147: pi-cc-extensions: 1.0.22 / npm:pi-cc-extensions@1.0.22, se espera 1.0.24
          hcd040_test.go:151: 1.0.22 debe quedar como pin histórico para que uninstall --packages lo retire
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.209s
      FAIL
- 2026-11-29 08:04 -05:00 · tarea 2 · verde · caducada · `go test -count=1 ./pkg/installer -run '^TestHCD040PinsBumped$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.328s
- 2026-11-29 08:04 -05:00 · tarea 3 · verde · caducada · `PI_GOMEMORY_ALLOW_STALE_PINS= go test -tags pins -count=1 ./pkg/installer -run '^TestPinsCheck$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.298s
- 2026-11-29 08:04 -05:00 · tarea 4 · verde · caducada · `D=$(mktemp -d) && PI_CODING_AGENT_DIR=$D pi install npm:pi-cc-extensions@1.0.24 && grep -q '"version": "1.0.24"' $D/npm/node_modules/pi-cc-extensions/package.json && test -f $D/npm/node_modules/pi-cc-extensions/extensions/config/config.ts; S=$?; rm -rf $D; exit $S` (salida 0)
      Installing npm:pi-cc-extensions@1.0.24...
      added 51 packages in 5s
      Installed npm:pi-cc-extensions@1.0.24
- 2026-11-29 08:04 -05:00 · tarea 5 · rojo observado · caducada · `grep -q 'pi-cc-extensions@1.0.24' README.md && grep -q '1.0.24' docs/index.md && grep -q 'pi-cc-extensions' 1.0.24' CHANGELOG.md && grep -q '1.0.24' docs/releases/v1.32.0.md` (salida 1)
- 2026-11-29 08:04 -05:00 · tarea 5 · verde · vigente · `grep -q 'pi-cc-extensions@1.0.24' README.md && grep -q '1.0.24' docs/index.md && grep -q 'pi-cc-extensions' 1.0.24' CHANGELOG.md && grep -q '1.0.24' docs/releases/v1.32.0.md` (salida 0)
- 2026-11-29 08:05 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go vet -tags pins ./pkg/installer && go test -race -count=1 ./...` (salida 0)
      ok  	pi-gomemory	1.199s
      ok  	pi-gomemory/pkg/installer	85.778s
- 2026-11-29 08:06 -05:00 · tarea 1 · verde · vigente · `PINS_CANDIDATE=pi-cc-extensions@1.0.24 go test -tags pins -count=1 ./pkg/installer -run '^TestPinsValidate$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.065s
- 2026-11-29 08:06 -05:00 · tarea 2 · verde · vigente · `go test -count=1 ./pkg/installer -run '^TestHCD040PinsBumped$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.195s
- 2026-11-29 08:06 -05:00 · tarea 3 · verde · vigente · `PI_GOMEMORY_ALLOW_STALE_PINS= go test -tags pins -count=1 ./pkg/installer -run '^TestPinsCheck$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.265s
- 2026-11-29 08:06 -05:00 · tarea 4 · verde · vigente · `D=$(mktemp -d) && PI_CODING_AGENT_DIR=$D pi install npm:pi-cc-extensions@1.0.24 && grep -q '"version": "1.0.24"' $D/npm/node_modules/pi-cc-extensions/package.json && test -f $D/npm/node_modules/pi-cc-extensions/extensions/config/config.ts; S=$?; rm -rf $D; exit $S` (salida 0)
      Installing npm:pi-cc-extensions@1.0.24...
      added 51 packages in 442ms
      Installed npm:pi-cc-extensions@1.0.24

## Siguiente
Cerrada con aprobación sobre la revisión 9927dd2dfebd.
