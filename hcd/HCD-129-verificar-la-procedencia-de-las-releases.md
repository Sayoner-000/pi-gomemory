# Verificar la procedencia de las releases oficiales

ID: HCD-129
Tipo: fix
Carril: full
Motivo: La raíz de confianza, la primera instalación y la transición de clientes existentes son decisiones de seguridad interdependientes.

## Intención
Cerrar H-03: autenticar el origen de los paquetes oficiales antes de ejecutarlos o reemplazar un binario, sin depender únicamente de SHA256SUMS servido junto al paquete.

## Reproducción
`gh release view v1.48.4 --repo Sayoner-000/pi-gomemory --json assets --jq '.assets[].name'` enumera cuatro paquetes y `SHA256SUMS`. `install.sh` y `pkg/installer/update.go` comparan la suma antes de extraer el paquete, pero ninguno autentica su procedencia. `gh api 'repos/Sayoner-000/pi-gomemory/attestations/sha256:e3c7449625c883424237148b3916c7b6ae61689976da4fa3a2c3296c172fe756'` devolvió HTTP 404 para el paquete macOS ARM64; por sí solo no distingue ausencia de atestación de falta de acceso. Esta observación histórica explica el hallazgo, pero no es la prueba de cierre.

## Alcance
Incluido: generación y distribución de evidencia de procedencia para los cuatro paquetes oficiales; verificación antes de extraer o ejecutar en `install.sh` y antes de sustituir el binario en `DownloadAndReplace` (actualización manual y al arranque); documentación de la raíz de confianza y la transición de clientes existentes.
Excluido: H-04 y H-05; autenticación de paquetes de terceros y builds locales; volver a publicar releases históricas.

## ¿Qué pasa si no lo hacemos?
`SHA256SUMS` sigue detectando corrupción, pero compartir origen con el paquete impide usarlo como prueba independiente de quién publicó el binario.

## Alternativa más barata
Publicar evidencia de procedencia y documentar su verificación manual. Ayuda a quien verifica la descarga por su cuenta, pero deja sin protección automática `install.sh` y `update`.

## Historias
### US1. Verificar antes de instalar o actualizar
Como persona que instala o actualiza pi-gomemory, quiero verificar que el paquete procede del publicador autorizado para no ejecutar un binario cuyo origen no se haya comprobado.
- C-01: Dado un paquete oficial para una etiqueta y plataforma, cuando se verifica, entonces se exige una atestación válida con identidad exacta `https://github.com/Sayoner-000/pi-gomemory/.github/workflows/release.yml@refs/heads/main` y ref de origen `refs/heads/main`. El mismo sujeto autenticado debe contener el digest de los bytes descargados y el nombre canónico esperado (etiqueta, SO y arquitectura). No se confía en el nombre local ni se combinan campos de sujetos distintos.
- C-02: Dado un paquete sin evidencia válida o que no coincide con el digest, repositorio, workflow, etiqueta o plataforma esperados, cuando se intenta instalar o actualizar, entonces se detiene la operación antes de extraer, ejecutar o sustituir el binario. La regresión incluye un paquete auténtico de otra plataforma renombrado con el nombre esperado. Si falla al arrancar, se conserva el binario anterior y Pi abre con un diagnóstico. No se acepta SHA-256 como sustituto de la atestación.
- C-04: Dado el candidato originado por `.github/workflows/release.yml`, cuando se valida el lote autorizado, entonces se comprueban desde GitHub las cuatro parejas tarball–bundle antes de publicar el borrador y, tras publicar, por las URL públicas sin sesión de `gh`. Cada bundle se publica como `<nombre-del-tarball>.bundle.jsonl` junto al tarball. La atestación y la verificación obligatoria entran en vigor en la misma release para los clientes que incorporan el verificador.
- C-05: Dada una ejecución manual del workflow dedicado desde `main` protegido, cuando se solicita publicar una etiqueta estable, entonces el acto que acredita la aprobación es la creación de esa etiqueta remota protegida por un publicador autorizado tras confirmar la pareja etiqueta–SHA. El despacho no acredita aprobación, no recibe un SHA como autorización y no puede crear la etiqueta. Antes de firmar, la etiqueta debe existir y resolver, desreferenciada si es anotada, al commit inmutable de la ejecución en `main`. El workflow compila el SHA de la ejecución, no hace checkout de la etiqueta ni permite que el input elija código distinto. Se comprueba de nuevo la asociación etiqueta–SHA antes de promover el borrador. Antes de habilitar la publicación se exige un ruleset activo de GitHub para etiquetas estables `v*`, con creación reservada a los publicadores autorizados y sin movimiento ni borrado por operadores ordinarios. Una etiqueta que apunte a otro commit se rechaza antes de firmar, y una atestación emitida desde una ref distinta de `main` no supera C-01. La protección de la ref y el ruleset se comprueban en GitHub; no se dan por configurados en esta definición.

### US2. Transición de clientes existentes
Como persona con una versión previa a la verificación de procedencia, quiero instrucciones para pasar a una versión verificable y saber desde qué momento se aplica la nueva comprobación.
- C-03: Dado un entorno limpio o una instalación v1.48.4, cuando se sigue la guía de `README.md` y `docs/installation.md`, entonces se obtiene GitHub CLI por un canal confiable ajeno al paquete y se verifica el tarball antes de extraerlo o ejecutar código del proyecto. Esta ruta sustituye a `curl | bash` como recomendación principal. En v1.48.4 la guía indica no invocar `update` y, si se abre Pi antes de completar la migración, iniciarlo con `PI_GOMEMORY_NO_UPDATE_CHECK=1` para omitir la autoactualización antigua. Se verifica esa secuencia desde v1.48.4: arranque sin descarga antigua, instalación del paquete comprobado y restauración del comportamiento normal después de migrar. La migración conserva el destino efectivo del launcher (incluido `bin_dir` personalizado), y la prueba comprueba qué ejecutable usa el launcher antes de reactivar la autoactualización. Publicar como `latest` no cambia el verificador de v1.48.4: un cliente no migrado que ignore la guía todavía puede descargar con solo SHA-256. La garantía empieza con la migración verificada o con una instalación nueva; no es retroactiva.

## Límites de confianza
La instalación y las actualizaciones manuales y al arranque requieren un `gh` confiable ya instalado y con soporte para `attestation verify`, bundle local, comprobación de identidad y salida verificable. El flujo recomendado usa el bundle distribuido con el paquete y las raíces del verificador; no obtiene `gh` del paquete ni solicita credenciales interactivamente. Si falta `gh`, alguna capacidad necesaria, la red o las raíces requeridas, o la verificación devuelve error, se informa el motivo y no se instala. Antes de publicar, se fija y documenta la versión mínima comprobada con pruebas en macOS y Linux, incluida una ejecución sin sesión iniciada; no se promete funcionamiento sin red. Una atestación del paquete no autentica un `install.sh` mutable servido por separado.

## Aclaraciones
- [x] Q1. ¿Debe la primera entrega exigir procedencia en instalación y actualización, con una transición documentada para clientes antiguos, o publicar primero evidencia verificable y dejar la obligatoriedad para una segunda entrega? → Una entrega: publicar evidencia y exigirla desde el inicio
- [x] Q2. ¿Qué raíz de confianza usaremos: atestaciones de GitHub Actions vinculadas al workflow autorizado o firma con clave del proyecto distribuida por un canal independiente? → Atestaciones de GitHub Actions
- [x] Q3. ¿Aceptamos exigir GitHub CLI previamente instalado desde un canal confiable para la primera instalación y la migración, o debe conservarse el arranque sin ese requisito mediante un verificador independiente? → Sí, exigir GitHub CLI de confianza para la primera descarga
- [x] Q4. ¿Qué acredita la aprobación del SHA: la creación de la etiqueta protegida por un publicador autorizado, o una segunda aprobación independiente vinculada al SHA? → La etiqueta protegida acredita la aprobación del SHA

## Slices
Los incrementos se validan con candidatos; no son publicaciones separadas. La primera entrega pública activa la verificación obligatoria junto con los paquetes atestados.

### VS-01. Un candidato autorizado produce cuatro paquetes verificables
Tareas: 2, 3
Criterios: C-01, C-05

El workflow rechaza antes de firmar tanto una ejecución fuera de `refs/heads/main` como una etiqueta remota que falta o resuelve a otro SHA. Tras comprobar la política de GitHub, construye el commit de la ejecución y genera las cuatro parejas tarball–bundle. Se comprueba que los sujetos autenticados identifican el digest, la etiqueta y la plataforma de cada candidato; no se publica en este incremento.

### VS-02. La primera instalación verifica el paquete antes de extraerlo
Tareas: 4
Criterios: C-01, C-02

Depende de VS-01 para la comprobación integrada. En un entorno limpio, un `gh` de confianza acepta el candidato de su plataforma y la instalación continúa; ante un verificador no disponible o evidencia incorrecta, no se extrae ni ejecuta nada. Se prueban los límites de identidad y el vínculo entre digest y nombre dentro del mismo sujeto.

### VS-03. La actualización manual y al arrancar conserva el binario si falla la verificación
Tareas: 1, 5
Criterios: C-01, C-02

Depende de VS-01 para la comprobación integrada. Un candidato válido reemplaza el binario en el destino efectivo; una atestación ausente o no válida deja intacta la instalación. Si la comprobación falla al arrancar, Pi abre con el binario anterior y muestra el diagnóstico.

### VS-04. La migración y la publicación verifican lo que se distribuye
Tareas: 6, 7, 8
Criterios: C-01, C-02, C-03, C-04, C-05

Depende de VS-01, VS-02 y VS-03. Se migra desde v1.48.4 sin usar el actualizador antiguo y se demuestra que el launcher utiliza el binario verificado, también con `bin_dir` personalizado. La prueba de entrega comprueba las cuatro parejas desde el borrador y, solo tras autorización de publicar, desde las URL públicas sin sesión de `gh`. La primera release no se considera verificada hasta completar ambas comprobaciones.

## Checklist
- [x] 1. Rechazar paquetes sin procedencia en `pkg/installer/update.go` sin reemplazar el binario → `go test ./pkg/installer -run '^TestUpdateRejectsMissingAttestation$' -count=1`
- [x] 2. Bloquear el flujo de release desde otra ref o con una etiqueta no autorizada en `.github/workflows/release.yml` y `scripts/check-release-ref.sh` → `bash tests/check-release-ref.test.sh` (el ruleset remoto se verifica antes de publicar en la tarea 7).
- [x] 3. Emitir las cuatro parejas tarball–bundle en `.github/workflows/release.yml` → verificar los cuatro sujetos de un lote de candidato y sus nombres canónicos.
- [x] 4. Aplicar la política de procedencia antes de extraer en `install.sh` → probar candidato válido, verificador ausente, firma inválida y paquete renombrado, con extracción observable solo en el caso válido.
- [x] 5. Verificar la política de procedencia de `pkg/installer/update.go` → comprobar aceptación de paquete válido, rechazo por identidad de repositorio, workflow y ref incorrectos, digest cambiado y sujetos mezclados, y arranque con binario anterior si falla la verificación.
- [x] 6. Documentar la primera instalación y migración verificadas en `README.md` y `docs/installation.md` → demostrar la migración desde v1.48.4 en macOS y Linux, sin sesión de `gh` y con `bin_dir` personalizado.
- [x] 7. Cotejar las parejas distribuidas por `.github/workflows/release.yml` → verificar desde el borrador y, solo si se autoriza publicar, desde las URL públicas sin sesión de `gh`.
- [x] 8. Ejecutar la regresión final de `pkg/installer/`, `install.sh` y `.github/workflows/release.yml` → `go vet ./... && go test -race ./... && node --test tests/*.test.mjs && bash -n install.sh && git diff --check`, más comprobación estática del workflow. No requiere rojo propio: reejecuta pruebas de la implementación existente.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 18:06 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestUpdateRejectsMissingAttestation$' -count=1` (salida 1)
      --- FAIL: TestUpdateRejectsMissingAttestation (0.00s)
          update_provenance_test.go:24: un paquete con SHA-256 correcto pero sin atestación debe rechazarse por procedencia; error=<nil>
          update_provenance_test.go:28: el binario anterior debe quedar intacto: "CANDIDATE", <nil>
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.403s
      FAIL
- 2026-12-12 18:07 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestUpdateRejectsMissingAttestation$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.391s
- 2026-12-12 18:08 -05:00 · tarea 2 · rojo observado · caducada · `bash tests/check-release-ref.test.sh` (salida 1)
      Falta la guardia de autorización de release
- 2026-12-12 18:09 -05:00 · tarea 2 · verde · caducada · `bash tests/check-release-ref.test.sh` (salida 0)
- 2026-12-12 18:11 -05:00 · tarea 3 · rojo observado · caducada · `bash tests/release-bundles.test.sh` (salida 1)
      Falta el paquete pi-gomemory-setup_v1.49.0_linux_arm64.tar.gz
      Falta el flujo autorizado de compilación, atestación y empaquetado
- 2026-12-12 18:27 -05:00 · tarea 2 · rojo observado · caducada · `bash tests/check-release-ref.test.sh` (salida 1)
      Falta la guardia de release
- 2026-12-12 18:27 -05:00 · tarea 2 · verde · caducada · `bash tests/check-release-ref.test.sh && go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml` (salida 0)
      La release debe ejecutarse desde main protegido.
      La release debe ejecutarse desde main protegido.
      El tag remoto v1.2.3 no apunta al commit de esta ejecución.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
      No se pudo confirmar el tag remoto v1.2.5.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
- 2026-12-12 18:27 -05:00 · tarea 3 · rojo observado · caducada · `bash tests/release-bundles.test.sh` (salida 1)
      Falta la preparación de los paquetes atestados
- 2026-12-12 19:00 -05:00 · tarea 3 · verde · caducada · `set -euo pipefail; repo=Sayoner-000/pi-gomemory; run=49042872346; job=150853216517; test "$(gh run view "$run" --repo "$repo" --json conclusion,headSha,headBranch --jq "[.conclusion,.headSha,.headBranch]|join(\" \" )")" = "success 75a19383a22d0c065b265b60acad0bb02400afbc test/hcd-129-attestation"; log=$(gh run view "$run" --repo "$repo" --job "$job" --log); printf "%s\n" "$log" | grep -F "Attestation created for 4 subjects"; for p in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do printf "%s\n" "$log" | grep -F "Verificado: pi-gomemory-setup_v0.0.0_${p}.tar.gz"; done; go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml` (salida 0)
      package	Run actions/attest-build-provenance@4d101475d8b20a2381f78447822ac1eab6504dd8	2026-12-12T23:59:03.3833190Z Attestation created for 4 subjects
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1080920Z Verificado: pi-gomemory-setup_v0.0.0_darwin_arm64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1092767Z Verificado: pi-gomemory-setup_v0.0.0_darwin_amd64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1105060Z Verificado: pi-gomemory-setup_v0.0.0_linux_amd64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1117182Z Verificado: pi-gomemory-setup_v0.0.0_linux_arm64.tar.gz
- 2026-12-12 19:04 -05:00 · tarea 4 · rojo observado · caducada · `go test ./pkg/installer -run '^TestInstallShVerifiesBeforeExtraction$' -count=1` (salida 1)
                  [38;2;34;227;247m║         INSTALADOR DE PI-GOMEMORY PARA PI CODING AGENT             ║[0m
                  [38;2;6;193;238m╚════════════════════════════════════════════════════════════════════╝[0m
                  [38;2;145;169;197m==> Descargando pi-gomemory-setup_v1.2.3_darwin_arm64.tar.gz desde file:///var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallShVerifiesBeforeExtractionsujetos_mezclados326855159/001/release...[0m
                  [38;2;145;169;197m==> Verificando suma SHA256...[0m
                  [38;2;145;169;197m==> Extrayendo binario...[0m
                  [38;2;46;204;113m✓ Binario instalado en: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallShVerifiesBeforeExtractionsujetos_mezclados326855159/001/custom-bin/pi-gomemory-setup[0m
                  [38;2;34;227;247mNota importante sobre PATH:[0m
                  [38;2;145;169;197mAgrega estos directorios a tu PATH en tu shell profile (~/.zshrc o ~/.bashrc):[0m
                    export PATH="/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallShVerifiesBeforeExtractionsujetos_mezclados326855159/001/custom-bin:$PATH"
                  [38;2;46;204;113m✓ Instalación finalizada. Ahora puedes ejecutar '[38;2;34;227;247mpi-gomemory[38;2;46;204;113m' para iniciar Pi en Herdr.[0m
              install_sh_provenance_test.go:124: el paquete rechazado alcanzó extracted: <nil>
              install_sh_provenance_test.go:124: el paquete rechazado alcanzó installed: <nil>
              install_sh_provenance_test.go:128: el paquete rechazado reemplazó el binario anterior
      FAIL
      FAIL	pi-gomemory/pkg/installer	1.881s
      FAIL
- 2026-12-12 19:05 -05:00 · tarea 4 · verde · caducada · `bash -n install.sh && go test ./pkg/installer -run '^(TestInstallShVerifiesBeforeExtraction|TestADM20261120InstallShStagingCleanup)$' -count=1 && git diff --check` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.073s
- 2026-12-12 19:08 -05:00 · tarea 5 · rojo observado · caducada · `go test ./pkg/installer -run '^(TestUpdateRejects(MissingAttestation|InvalidProvenance)|TestAutoUpdateRetainsPreviousBinaryWithoutAttestation)$' -count=1` (salida 1)
          --- FAIL: TestUpdateRejectsInvalidProvenance/firma_incorrecta (0.00s)
              update_provenance_test.go:58: se esperaba rechazo por "gh no pudo verificar": <nil>
              update_provenance_test.go:61: el binario anterior cambió: "CANDIDATE"
          --- FAIL: TestUpdateRejectsInvalidProvenance/otro_digest (0.00s)
              update_provenance_test.go:58: se esperaba rechazo por "ningún sujeto": <nil>
              update_provenance_test.go:61: el binario anterior cambió: "CANDIDATE"
          --- FAIL: TestUpdateRejectsInvalidProvenance/otra_plataforma (0.00s)
              update_provenance_test.go:58: se esperaba rechazo por "ningún sujeto": <nil>
              update_provenance_test.go:61: el binario anterior cambió: "CANDIDATE"
          --- FAIL: TestUpdateRejectsInvalidProvenance/sujetos_mezclados (0.00s)
              update_provenance_test.go:58: se esperaba rechazo por "ningún sujeto": <nil>
              update_provenance_test.go:61: el binario anterior cambió: "CANDIDATE"
      ==> pi-gomemory dev es un build local: instalando la release oficial antes de abrir Pi...
      ✓ Todo al día.
      --- FAIL: TestAutoUpdateRetainsPreviousBinaryWithoutAttestation (0.02s)
          update_provenance_test.go:85: el arranque debía informar sin impedir abrir Pi: code=0, 
          update_provenance_test.go:88: el binario anterior cambió: "CANDIDATE"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.641s
      FAIL
- 2026-12-12 19:09 -05:00 · tarea 5 · verde · caducada · `go test ./... -run '^(TestUpdate|TestAutoUpdateRetainsPreviousBinaryWithoutAttestation|TestHCD034|TestHCD109)' -count=1 && test -z "$(gofmt -l pkg/installer/release_provenance.go pkg/installer/install_sh_provenance_test.go pkg/installer/update_provenance_test.go pkg/installer/update.go pkg/installer/update_test.go pkg/installer/adm20261120_test.go pkg/installer/hcd034_update_test.go)" && git diff --check` (salida 0)
      ok  	pi-gomemory	0.253s
      ok  	pi-gomemory/pkg/installer	7.278s
      ok  	pi-gomemory/pkg/tui	0.134s [no tests to run]
- 2026-12-12 20:01 -05:00 · tarea 6 · rojo observado · caducada · `bash tests/migrate-release.test.sh --doc-check` (salida 1)
      Falta la receta de instalación verificada.
- 2026-12-12 20:08 -05:00 · tarea 6 · falló · caducada · `set -euo pipefail; d=/tmp/hcd129-migracion.Blt5Eu; ref=refs/heads/test/hcd-129-attestation; bash tests/migrate-release.test.sh "$d/legacy" "$d/candidate" v1.48.5 "$ref"; docker run --rm --mount "type=bind,source=$PWD/docs/installation.md,target=/src/docs/installation.md,readonly" --mount "type=bind,source=$PWD/tests/migrate-release.test.sh,target=/src/tests/migrate-release.test.sh,readonly" --mount "type=bind,source=$d/legacy,target=/fixture/legacy,readonly" --mount "type=bind,source=$d/candidate,target=/fixture/candidate,readonly" --mount "type=bind,source=$d/gh-bin,target=/fixture/gh-bin,readonly" --entrypoint bash h07-go-node:latest -c "export PATH=/fixture/gh-bin:\$PATH; bash /src/tests/migrate-release.test.sh /fixture/legacy /fixture/candidate v1.48.5 refs/heads/test/hcd-129-attestation"; git diff --check` (salida 1)
- 2026-12-12 20:09 -05:00 · tarea 6 · verde · caducada · `set -euo pipefail; d=/tmp/hcd129-migracion.Blt5Eu; ref=refs/heads/test/hcd-129-attestation; bash tests/migrate-release.test.sh "$d/legacy" "$d/candidate" v1.48.5 "$ref"; docker run --rm --mount "type=bind,source=$PWD/docs/installation.md,target=/src/docs/installation.md,readonly" --mount "type=bind,source=$PWD/tests/migrate-release.test.sh,target=/src/tests/migrate-release.test.sh,readonly" --mount "type=bind,source=$d/legacy,target=/fixture/legacy,readonly" --mount "type=bind,source=$d/candidate,target=/fixture/candidate,readonly" --mount "type=bind,source=$d/gh-bin,target=/fixture/gh-bin,readonly" --entrypoint bash h07-go-node:latest -c "export PATH=/fixture/gh-bin:\$PATH; bash /src/tests/migrate-release.test.sh /fixture/legacy /fixture/candidate v1.48.5 refs/heads/test/hcd-129-attestation"; git diff --check` (salida 0)
      Pi: v1.48.4 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.AUc2Sg68sC/home/bin personalizado/pi-gomemory-setup]
      No se pudo verificar la procedencia. No se ha instalado el paquete.
      Pi: v1.48.4 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.AUc2Sg68sC/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.AUc2Sg68sC/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.AUc2Sg68sC/home/bin personalizado/pi-gomemory-setup]
      auto-update
      darwin/arm64: migración v1.48.4 -> v1.48.5, bin_dir conservado. Firmante: refs/heads/test/hcd-129-attestation
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      Pi: v1.48.4 [/tmp/tmp.scf3MZTIm2/home/bin personalizado/pi-gomemory-setup]
      No se pudo verificar la procedencia. No se ha instalado el paquete.
      Pi: v1.48.4 [/tmp/tmp.scf3MZTIm2/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/tmp/tmp.scf3MZTIm2/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/tmp/tmp.scf3MZTIm2/home/bin personalizado/pi-gomemory-setup]
      auto-update
      linux/arm64: migración v1.48.4 -> v1.48.5, bin_dir conservado. Firmante: refs/heads/test/hcd-129-attestation
- 2026-12-12 20:33 -05:00 · tarea 8 · verde · caducada · `set -euo pipefail; go vet ./...; go test -race ./...; node --test tests/*.test.mjs; bash -n install.sh; git diff --check; go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml; docker run --rm --mount "type=bind,source=$PWD,target=/src,readonly" koalaman/shellcheck:stable --severity=warning /src/install.sh /src/scripts/check-release-ref.sh /src/scripts/prepare-release-bundles.sh /src/tests/migrate-release.test.sh /src/tests/check-release-ref.test.sh /src/tests/release-bundles.test.sh; echo "Go, Node, sintaxis y análisis estático correctos."` (salida 0)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.180458ms)
      ✔ header_style: crea preferencias privadas (2.279584ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.348875ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.036125ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.667084ms)
      ✔ tool_view: crea preferencias privadas (0.936125ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.161333ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.715ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.43ms)
      ✔ single-tag byte-exact snapshot ignores working tree (208.257917ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (286.570708ms)
      ℹ tests 129
      ℹ suites 0
      ℹ pass 128
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2348.487833
      Go, Node, sintaxis y análisis estático correctos.
- 2026-12-13 06:22 -05:00 · tarea 7 · verde · vigente · `set -euo pipefail; d=/tmp/hcd129-v2-release.12nxp9; f=/tmp/hcd129-migracion.Blt5Eu; sha=0d8fa41904a4e9adf03aefdc8da2f85de267abdc; tag=v2.0.0; repo=Sayoner-000/pi-gomemory; base=https://github.com/$repo/releases; work=$(mktemp -d); trap "rm -rf -- \"$work\"" EXIT; mkdir "$work/public"; bash scripts/check-release-ref.sh refs/heads/main true "$sha" "$tag"; for file in "$d/candidate/"*; do name=${file##*/}; env -i PATH="$PATH" HOME="$work" curl -q --proto "=https" --retry 2 --connect-timeout 15 --max-time 75 -fsSL "$base/download/$tag/$name" -o "$work/public/$name"; done; bash "$d/verify-pairs.sh" "$d/candidate" "$d/draft" "$work/public"; latest=$(env -i PATH="$PATH" HOME="$work" curl -q --proto "=https" -fsSL -o /dev/null -w "%{url_effective}" "$base/latest"); test "$latest" = "$base/tag/$tag"; echo "Latest público: $latest"; bash tests/migrate-release.test.sh "$f/legacy" "$work/public" "$tag"` (salida 0)
      5cb0511d4f1bbc948a8987081aca8e11e8340edce02ee9527e818f9a80cb787  pi-gomemory-setup_v2.0.0_linux_arm64.tar.gz
      candidate: cuatro firmas, SHA de origen y manifiesto verificados
      draft: 3630251e3bad71b870447c1700f31bf6ab1b542df7aa93c69549ac5e4e1721ce  pi-gomemory-setup_v2.0.0_darwin_amd64.tar.gz
      draft: ead8fb22b6ef6513428feb0c2f454214773f509e74eb8467e90b462ea21fb324  pi-gomemory-setup_v2.0.0_darwin_arm64.tar.gz
      draft: 329d6d5b2e3f931e2cc2f164e09e91d1b039fc6f2f681bbdeda0ff3526bf28b7  pi-gomemory-setup_v2.0.0_linux_amd64.tar.gz
      draft: 35cb0511d4f1bbc948a8987081aca8e11e8340edce02ee9527e818f9a80cb787  pi-gomemory-setup_v2.0.0_linux_arm64.tar.gz
      draft: cuatro firmas, SHA de origen y manifiesto verificados
      /tmp/hcd129-v2-release.12nxp9/draft: los nueve archivos coinciden con el artefacto de Actions
      public: 3630251e3bad71b870447c1700f31bf6ab1b542df7aa93c69549ac5e4e1721ce  pi-gomemory-setup_v2.0.0_darwin_amd64.tar.gz
      public: ead8fb22b6ef6513428feb0c2f454214773f509e74eb8467e90b462ea21fb324  pi-gomemory-setup_v2.0.0_darwin_arm64.tar.gz
      public: 329d6d5b2e3f931e2cc2f164e09e91d1b039fc6f2f681bbdeda0ff3526bf28b7  pi-gomemory-setup_v2.0.0_linux_amd64.tar.gz
      public: 35cb0511d4f1bbc948a8987081aca8e11e8340edce02ee9527e818f9a80cb787  pi-gomemory-setup_v2.0.0_linux_arm64.tar.gz
      public: cuatro firmas, SHA de origen y manifiesto verificados
      /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.F95NN4yrCJ/public: los nueve archivos coinciden con el artefacto de Actions
      Latest público: https://github.com/Sayoner-000/pi-gomemory/releases/tag/v2.0.0
      Pi: v1.48.4 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Hp93KautFh/home/bin personalizado/pi-gomemory-setup]
      Pi: v2.0.0 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Hp93KautFh/home/bin personalizado/pi-gomemory-setup]
      Pi: v2.0.0 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Hp93KautFh/home/bin personalizado/pi-gomemory-setup]
      auto-update
      darwin/arm64: migración v1.48.4 -> v2.0.0, bin_dir conservado. Firmante: refs/heads/main
- 2026-12-13 06:23 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestUpdateRejectsMissingAttestation$' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.291s
- 2026-12-13 06:23 -05:00 · tarea 2 · verde · vigente · `bash tests/check-release-ref.test.sh && go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml` (salida 0)
      La release debe ejecutarse desde main protegido.
      La release debe ejecutarse desde main protegido.
      El tag remoto v1.2.3 no apunta al commit de esta ejecución.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
      No se pudo confirmar el tag remoto v1.2.5.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
- 2026-12-13 06:23 -05:00 · tarea 3 · verde · vigente · `set -euo pipefail; repo=Sayoner-000/pi-gomemory; run=49042872346; job=150853216517; test "$(gh run view "$run" --repo "$repo" --json conclusion,headSha,headBranch --jq "[.conclusion,.headSha,.headBranch]|join(\" \" )")" = "success 75a19383a22d0c065b265b60acad0bb02400afbc test/hcd-129-attestation"; log=$(gh run view "$run" --repo "$repo" --job "$job" --log); printf "%s\n" "$log" | grep -F "Attestation created for 4 subjects"; for p in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do printf "%s\n" "$log" | grep -F "Verificado: pi-gomemory-setup_v0.0.0_${p}.tar.gz"; done; go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml` (salida 0)
      package	Run actions/attest-build-provenance@4d101475d8b20a2381f78447822ac1eab6504dd8	2026-12-12T23:59:03.3833190Z Attestation created for 4 subjects
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1080920Z Verificado: pi-gomemory-setup_v0.0.0_darwin_arm64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1092767Z Verificado: pi-gomemory-setup_v0.0.0_darwin_amd64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1105060Z Verificado: pi-gomemory-setup_v0.0.0_linux_amd64.tar.gz
      package	Verificar los cuatro paquetes sin credenciales	2026-12-12T23:59:16.1117182Z Verificado: pi-gomemory-setup_v0.0.0_linux_arm64.tar.gz
- 2026-12-13 06:23 -05:00 · tarea 4 · verde · vigente · `bash -n install.sh && go test ./pkg/installer -run '^(TestInstallShVerifiesBeforeExtraction|TestADM20261120InstallShStagingCleanup)$' -count=1 && git diff --check` (salida 0)
      ok  	pi-gomemory/pkg/installer	1.363s
- 2026-12-13 06:23 -05:00 · tarea 5 · verde · vigente · `go test ./... -run '^(TestUpdate|TestAutoUpdateRetainsPreviousBinaryWithoutAttestation|TestHCD034|TestHCD109)' -count=1 && test -z "$(gofmt -l pkg/installer/release_provenance.go pkg/installer/install_sh_provenance_test.go pkg/installer/update_provenance_test.go pkg/installer/update.go pkg/installer/update_test.go pkg/installer/adm20261120_test.go pkg/installer/hcd034_update_test.go)" && git diff --check` (salida 0)
      ok  	pi-gomemory	0.363s
      ok  	pi-gomemory/pkg/installer	7.403s
      ok  	pi-gomemory/pkg/tui	0.135s [no tests to run]
- 2026-12-13 06:23 -05:00 · tarea 6 · verde · vigente · `set -euo pipefail; d=/tmp/hcd129-migracion.Blt5Eu; ref=refs/heads/test/hcd-129-attestation; bash tests/migrate-release.test.sh "$d/legacy" "$d/candidate" v1.48.5 "$ref"; docker run --rm --mount "type=bind,source=$PWD/docs/installation.md,target=/src/docs/installation.md,readonly" --mount "type=bind,source=$PWD/tests/migrate-release.test.sh,target=/src/tests/migrate-release.test.sh,readonly" --mount "type=bind,source=$d/legacy,target=/fixture/legacy,readonly" --mount "type=bind,source=$d/candidate,target=/fixture/candidate,readonly" --mount "type=bind,source=$d/gh-bin,target=/fixture/gh-bin,readonly" --entrypoint bash h07-go-node:latest -c "export PATH=/fixture/gh-bin:\$PATH; bash /src/tests/migrate-release.test.sh /fixture/legacy /fixture/candidate v1.48.5 refs/heads/test/hcd-129-attestation"; git diff --check` (salida 0)
      Pi: v1.48.4 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.xyzQeg7uZS/home/bin personalizado/pi-gomemory-setup]
      No se pudo verificar la procedencia. No se ha instalado el paquete.
      Pi: v1.48.4 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.xyzQeg7uZS/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.xyzQeg7uZS/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.xyzQeg7uZS/home/bin personalizado/pi-gomemory-setup]
      auto-update
      darwin/arm64: migración v1.48.4 -> v1.48.5, bin_dir conservado. Firmante: refs/heads/test/hcd-129-attestation
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      tar: Ignoring unknown extended header keyword 'LIBARCHIVE.xattr.com.apple.provenance'
      Pi: v1.48.4 [/tmp/tmp.dx5LOFajJx/home/bin personalizado/pi-gomemory-setup]
      No se pudo verificar la procedencia. No se ha instalado el paquete.
      Pi: v1.48.4 [/tmp/tmp.dx5LOFajJx/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/tmp/tmp.dx5LOFajJx/home/bin personalizado/pi-gomemory-setup]
      Pi: v1.48.5 [/tmp/tmp.dx5LOFajJx/home/bin personalizado/pi-gomemory-setup]
      auto-update
      linux/arm64: migración v1.48.4 -> v1.48.5, bin_dir conservado. Firmante: refs/heads/test/hcd-129-attestation
- 2026-12-13 06:24 -05:00 · tarea 8 · verde · vigente · `set -euo pipefail; go vet ./...; go test -race ./...; node --test tests/*.test.mjs; bash -n install.sh; git diff --check; go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml; docker run --rm --mount "type=bind,source=$PWD,target=/src,readonly" koalaman/shellcheck:stable --severity=warning /src/install.sh /src/scripts/check-release-ref.sh /src/scripts/prepare-release-bundles.sh /src/tests/migrate-release.test.sh /src/tests/check-release-ref.test.sh /src/tests/release-bundles.test.sh; echo "Go, Node, sintaxis y análisis estático correctos."` (salida 0)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.496917ms)
      ✔ header_style: crea preferencias privadas (3.584167ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (9.852ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (2.699833ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (2.04675ms)
      ✔ tool_view: crea preferencias privadas (1.807542ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.198042ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.422208ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (1.008833ms)
      ✔ single-tag byte-exact snapshot ignores working tree (422.953833ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (423.848291ms)
      ℹ tests 129
      ℹ suites 0
      ℹ pass 128
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 3208.6725
      Go, Node, sintaxis y análisis estático correctos.

## Siguiente
Cerrada con aprobación sobre la revisión e8c7a073f758.
