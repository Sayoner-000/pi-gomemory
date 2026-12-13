# Corregir regresión de /settings en cabecera y publicación de bundles en borrador de release

ID: HCD-130
Tipo: fix
Carril: fast
Motivo: Reproducción determinística de H-01 y C-001 sin decisiones interdependientes abiertas

## Intención
Restaurar preview/cancel sin escritura y notificación de errores en /settings (H-01) y publicar y verificar las cuatro parejas tarball-bundle en el borrador de release desde release.yml (C-001)

## Reproducción
1. **H-01 (regresión de HCD-128)**: en `extensions/gomemory-banner.ts:678-687` y `:752-755`, `applyHeaderStyle(style, ui)` siempre escribe `~/.pi-gomemory/ui.json`, pero los callbacks de `/settings` (`onPreview`, `onSelect`, `onCancel`) siguen pasando `false`/`true`. Navegar o cancelar en *Header style* modifica `ui.json`, y con JSON corrupto el `catch` intenta `(false)?.notify?.(...)`, no notifica y omite `requestHeaderRender()`. Se reproduce en `tests/gomemory-banner.test.mjs` con el submenú real inyectado en `session_start`.
2. **C-001 (brecha de distribución de HCD-129)**: `.github/workflows/release.yml:64-69` solo sube `dist/` con `actions/upload-artifact` y no crea ni verifica el borrador de GitHub Release con las cuatro parejas tarball–bundle + `SHA256SUMS` que exigen `install.sh:134-152` y `pkg/installer/update.go:263-269`. En `v2.0.0` se mitigó subiendo manualmente los 9 archivos al borrador; cualquier ejecución futura del workflow volvería a dejar los `.bundle.jsonl` fuera de Releases si no se automatiza y verifica el borrador.

## Alcance
Incluido: restaurar `persist` y `ui` opcional en `applyHeaderStyle` de `extensions/gomemory-banner.ts` con pruebas de regresión de preview/cancel/select/error en `tests/gomemory-banner.test.mjs` (H-01); añadir `scripts/publish-release-draft.sh` y el job `draft` con `contents: write` acotado en `.github/workflows/release.yml` para subir y verificar las cuatro parejas tarball–bundle y `SHA256SUMS` en un borrador de GitHub Release sin autopublicar (preservando HCD-129 C-04 y C-05), con pruebas de regresión en `tests/publish-release-draft.test.sh` (C-001).
Excluido: H-02 (gate `tsc` en `.github/workflows/ci.yml`, evaluado con `search-first` para una unidad `technical` aparte sin añadir dependencias npm en este fix); commit, push, tag, publicación o promoción automática de releases; modificar las comprobaciones fail-closed de `install.sh` y `pkg/installer/update.go`.

## ¿Qué pasa si no lo hacemos?
Por H-01, abrir *Header style* en `/settings` sobrescribe `ui.json` al recorrer opciones o cancelar y silencia errores de escritura (reintroduciendo el defecto cerrado por HCD-120/HCD-128). Por C-001, cada release futura depende de subidas manuales propensas a archivos faltantes (como ya ocurrió parcialmente al crear el borrador de `v2.0.0`) y, si falta cualquier `.bundle.jsonl`, `install.sh` y `update` abortan.

## Alternativa más barata
Corregir solo H-01 y seguir subiendo los 9 archivos manualmente desde el artefacto de Actions en cada release. Deja abierto C-001 y expone cada release a omisiones de `.bundle.jsonl` sin verificación automática de los 9 assets del borrador.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Restaurar `persist` y `ui` en `applyHeaderStyle` de `extensions/gomemory-banner.ts` para que preview/cancel no escriban `ui.json` y los errores de guardado se notifiquen en `/settings` y `/header` → `node --test --test-name-pattern 'HCD-130' tests/gomemory-banner.test.mjs`
- [x] 2. Añadir `scripts/publish-release-draft.sh` y el job `draft` acotado en `.github/workflows/release.yml` para subir y verificar los 9 assets (4 tarballs, 4 `.bundle.jsonl`, `SHA256SUMS`) en el borrador de release sin autopublicar → `bash tests/publish-release-draft.test.sh`
- [x] 3. Ejecutar la regresión completa (`go vet`, `go test`, `node --test`, scripts de release y análisis estático `actionlint`/`shellcheck`) → `go vet ./... && go test ./... && node --test tests/*.test.mjs && bash tests/check-release-ref.test.sh && bash tests/release-bundles.test.sh && bash tests/publish-release-draft.test.sh && bash -n install.sh scripts/publish-release-draft.sh`. No requiere rojo propio: reejecuta pruebas sobre la implementación estable.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-13 06:38 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-130' tests/gomemory-banner.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-banner.test.mjs:355:1
      ✖ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (5.711792ms)
        AssertionError [ERR_ASSERTION]: onSelectionChange no debe escribir ui.json
        + actual - expected
        + '{\n  "theme": "nord",\n  "header_style": "minimal"\n}\n'
        - '{"theme":"nord","header_style":"mascot"}\n'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-banner.test.mjs:463:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: '{\n  "theme": "nord",\n  "header_style": "minimal"\n}\n',
          expected: '{"theme":"nord","header_style":"mascot"}\n',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-13 06:38 -05:00 · tarea 1 · falló · caducada · `node --test --test-name-pattern 'HCD-130' tests/gomemory-banner.test.mjs` (salida 1)
      ℹ duration_ms 185.983959
      ✖ failing tests:
      test at tests/gomemory-banner.test.mjs:355:1
      ✖ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (5.124833ms)
        AssertionError [ERR_ASSERTION]: la vista previa debe renderizar el estilo minimal
        11 !== 9
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-banner.test.mjs:464:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: 11,
          expected: 9,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-13 06:39 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-130' tests/gomemory-banner.test.mjs` (salida 0)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (6.986959ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 188.321709
- 2026-12-13 06:39 -05:00 · tarea 2 · rojo observado · caducada · `bash tests/publish-release-draft.test.sh` (salida 1)
      Falta scripts/publish-release-draft.sh
- 2026-12-13 06:40 -05:00 · tarea 2 · verde · vigente · `bash tests/publish-release-draft.test.sh` (salida 0)
      Borrador v2.0.1 verificado con 9 assets (4 tarballs, 4 bundles y SHA256SUMS).
      Borrador v2.0.1 verificado con 9 assets (4 tarballs, 4 bundles y SHA256SUMS).
- 2026-12-13 06:40 -05:00 · tarea 3 · verde · vigente · `set -euo pipefail; go vet ./...; go test ./...; node --test tests/*.test.mjs; bash tests/check-release-ref.test.sh; bash tests/release-bundles.test.sh; bash tests/publish-release-draft.test.sh; bash -n install.sh scripts/publish-release-draft.sh tests/publish-release-draft.test.sh; git diff --check; go run github.com/rhysd/actionlint/cmd/actionlint@v1.7.12 .github/workflows/release.yml; docker run --rm --mount "type=bind,source=$PWD,target=/src,readonly" koalaman/shellcheck:stable --severity=warning /src/scripts/publish-release-draft.sh /src/tests/publish-release-draft.test.sh; echo "Regresión completa y análisis estático OK."` (salida 0)
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2688.18225
      La release debe ejecutarse desde main protegido.
      La release debe ejecutarse desde main protegido.
      El tag remoto v1.2.3 no apunta al commit de esta ejecución.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
      No se pudo confirmar el tag remoto v1.2.5.
      Se requiere un SHA completo y una etiqueta estable vX.Y.Z.
      Falta pi-gomemory-setup_v1.2.3_linux_arm64.tar.gz.
      No se pudo verificar nombre y digest de pi-gomemory-setup_v1.2.3_linux_arm64.tar.gz en la atestación.
      No se pudo verificar nombre y digest de pi-gomemory-setup_v1.2.3_linux_arm64.tar.gz en la atestación.
      Verificado: pi-gomemory-setup_v1.2.3_darwin_arm64.tar.gz
      Verificado: pi-gomemory-setup_v1.2.3_darwin_amd64.tar.gz
      Verificado: pi-gomemory-setup_v1.2.3_linux_amd64.tar.gz
      Verificado: pi-gomemory-setup_v1.2.3_linux_arm64.tar.gz
      Borrador v2.0.1 verificado con 9 assets (4 tarballs, 4 bundles y SHA256SUMS).
      Borrador v2.0.1 verificado con 9 assets (4 tarballs, 4 bundles y SHA256SUMS).
      Regresión completa y análisis estático OK.
- 2026-12-13 06:43 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern 'HCD-130' tests/gomemory-banner.test.mjs` (salida 0)
      ✔ HCD-130: /settings previsualiza y cancela sin escribir ui.json y notifica errores de guardado (6.174292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 190.693292

## Siguiente
Cerrada con aprobación sobre la revisión a1909b8c56db.
