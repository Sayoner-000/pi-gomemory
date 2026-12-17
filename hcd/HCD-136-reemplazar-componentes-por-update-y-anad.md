# Reemplazar /componentes por /update y añadir /doctor con remediación en Pi

ID: HCD-136
Tipo: feature
Carril: full
Motivo: Cambia comando público /componentes a /update y añade /doctor con remediación sobre memorias, skills y meta-harness, con decisiones abiertas interdependientes y riesgo sobre configuración/datos

## Intención
Reemplazar el comando `/componentes` por `/update` en Pi para recibir y gestionar el canal de actualizaciones disponibles de `pi-gomemory` y sus componentes (`pi`, `mem`, `codegraph`, `herdr`), y añadir el comando `/doctor` en Pi (respaldado por el CLI `pi-gomemory-setup doctor`) para diagnosticar y remediar fallos de memorias (`mem`), índice CodeGraph, symlinks y repositorio de skills, y artefactos del meta-harness.

## Alcance
Incluido: retirar `/componentes` por completo y reemplazarlo por `/update` en `extensions/gomemory-status.ts`, actualizando todas las referencias visibles en avisos de actualización (`extensions/gomemory-status.ts`, `pkg/installer/autoupdate.go`, documentación y ayuda del CLI) (Q1); gestionar desde `/update` la visualización del canal de actualizaciones disponibles (estado al día, actualizable, errores de sonda) y permitir marcar y actualizar tanto los componentes (`pi`, `mem`, `codegraph`, `herdr`) vía `sync` como el propio `pi-gomemory` ejecutando `pi-gomemory-setup update --yes` desde Pi cuando tenga actualización disponible, avisando para reiniciar Pi al terminar (Q2); añadir salida estructurada (`--json`) y remediación (`--fix`, con filtro opcional por categoría: `memories`, `codegraph`, `skills`, `harness`) en `pi-gomemory-setup doctor` (`main.go`, `pkg/installer/doctor*.go`) cubriendo únicamente **remediaciones seguras**: `memories` (`mem doctor --fix --yes`), `codegraph` (`codegraph index` en el cwd cuando el índice no está inicializado o está desfasado en modo no-lite), `skills` (eliminar symlinks rotos en `~/.pi-gomemory/skills`, ejecutar `skills-sync` sin sobrescribir skills editadas localmente por el usuario y registrar `~/.pi-gomemory/skills` en `settings.json`) y `harness` (reinstalar artefactos gestionados faltantes: MCP `gomemory`/`codegraph`, tema activo, extensión `gomemory-status.ts` y launcher `pi-gomemory`); quedan **excluidas de `--fix` (solo aviso manual)** las skills editadas localmente, paquetes retirados instalados por el usuario (`pi-antigravity`, `pi-cc-extensions`), `AGENTS.md` heredado, Nerd Fonts y binarios ausentes (que se instalan con `/update`); exponer el comando `/doctor` en Pi que muestre primero el diagnóstico agrupado y ofrezca «Remediar todo lo seguro», elegir categoría a remediar o cancelar, re-diagnosticando al terminar, además de admitir `/doctor --fix` para remediar directamente (Q3). Normas vigentes citadas: Constitución `a9287cc03af1` (no aplica la plantilla a pi-gomemory) y Playbook HCD `fd576035ef3f`. Precedentes: cita HCD-076 (catálogo y `/componentes`), HCD-109 (`auto-update` y bloqueo de vuelta atrás), HCD-125 (`doctor` muestra causa real en repositorio de skills) y HCD-131 (visibilidad de actualizaciones en sesión y arranque): se mantiene el canal oficial, la verificación de procedencia y la caché de 1 h, evolucionando la interfaz pública a `/update` (con soporte de actualización de `pi-gomemory`) y añadiendo diagnóstico y remediación integrada en `/doctor`.
Excluido: modificar la raíz de confianza, checksums o política de procedencia de descargas (HCD-109/HCD-129); modificar el comportamiento interno de `mem doctor --fix` o `codegraph index` (se invocan sus CLIs oficiales); eliminar datos del usuario, sobrescribir skills editadas localmente o desinstalar paquetes que el usuario instaló manualmente (`pi-antigravity`, `pi-cc-extensions`); commit, push, PR/MR, tag o publicación de release (corresponde a `gitlab-release`).

## ¿Qué pasa si no lo hacemos?
El comando `/componentes` no comunica de forma intuitiva que sirve para recibir y aplicar actualizaciones de `pi-gomemory` y su ecosistema, obligando además a salir de Pi para actualizar `pi-gomemory` o recordar comandos distintos. Por otro lado, cuando falla la base de memorias, se desincroniza el índice de CodeGraph, se rompe un symlink de skills o falta un artefacto del meta-harness (MCP, tema, extensión, launcher), la persona no tiene un `/doctor` dentro de Pi que diagnostique todo en un solo lugar y ejecute las remediaciones (`mem doctor --fix`, `codegraph index`, reparación de symlinks/skills, reparación del harness) sin tener que salir a la terminal ni recordar cada subcomando.

## Alternativa más barata
Documentar en el README los comandos de terminal (`pi-gomemory-setup update`, `pi-gomemory-setup doctor`, `mem doctor --fix`, `codegraph index`, `pi-gomemory-setup skills-sync`) y dejar `/componentes` tal cual. No resuelve la descubribilidad ni la experiencia integrada dentro de Pi, ni automatiza la remediación coordinada con re-diagnóstico posterior.

## Historias

### US1. Comando /update para el canal de actualizaciones de pi-gomemory y sus componentes
Como usuario de Pi con `pi-gomemory`, quiero usar `/update` en lugar de `/componentes` para ver el canal de actualizaciones disponibles de `pi-gomemory` y sus componentes y aplicarlas desde un único comando.
- C-01: Dado Pi cargado con la extensión `gomemory-status`, cuando el usuario ejecuta `/update`, entonces Pi consulta `pi-gomemory-setup components --json` y muestra el estado actual, actualizaciones disponibles y errores de sonda de `pi-gomemory` y sus componentes (`pi`, `mem`, `codegraph`, `herdr`), sin registrar `/componentes`.
- C-02: Dado que hay actualizaciones disponibles detectadas al arrancar (`auto-update`) o durante la sesión (`deps-status`), cuando Pi muestra notificaciones o avisos en el pie, entonces los mensajes orientan a `/update` en lugar de `/componentes`.
- C-03: Dado que el usuario marca `pi-gomemory` y/o componentes en `/update` y aplica, cuando finalizan `pi-gomemory-setup update --yes` (si `pi-gomemory` estaba marcado/actualizable) y `sync`, entonces Pi muestra el resumen de cambios, avisa de reiniciar Pi si se actualizó `pi` o `pi-gomemory` y refresca inmediatamente el indicador de actualizaciones del pie.

### US2. Diagnóstico unificado con /doctor en Pi y CLI
Como usuario de Pi, quiero ejecutar `/doctor` dentro de Pi para ver en un solo informe el estado de salud de memorias (`mem`), índice CodeGraph, skills y symlinks, y el meta-harness de `pi-gomemory`.
- C-04: Dado `pi-gomemory-setup doctor --json`, cuando se ejecuta desde CLI o desde Pi, entonces emite una estructura JSON estable con el estado (`OK`, `WARN`, `FAIL`, `INFO`), categoría (memorias, codegraph, skills, harness), detalle y si el hallazgo es remediable automáticamente.
- C-05: Dado que existe algún fallo en `mem doctor`, índice de CodeGraph desfasado/no inicializado, symlinks rotos o skills desfasadas/no registradas, o artefactos faltantes del meta-harness (MCP, tema, extensión, launcher), cuando el usuario ejecuta `/doctor` en Pi, entonces ve todos los hallazgos agrupados con su estado real y las acciones de remediación disponibles.

### US3. Remediación y re-diagnóstico desde /doctor
Como usuario de Pi, quiero que `/doctor` pueda remediar los problemas detectados (ejecutando `mem doctor --fix`, reindexado de CodeGraph, reparación de symlinks/skills y reparación del meta-harness) y volver a comprobar el estado para confirmar la recuperación.
- C-06: Dado un diagnóstico con hallazgos remediables en memorias, CodeGraph, skills o meta-harness, cuando el usuario ejecuta `/doctor` en Pi, entonces Pi muestra primero el diagnóstico agrupado y ofrece «Remediar todo lo seguro», elegir categoría (`memories`, `codegraph`, `skills`, `harness`) o cancelar (y con `/doctor --fix` aplica directamente las remediaciones seguras), ejecutando únicamente las remediaciones seguras necesarias (`mem doctor --fix --yes`, `codegraph index` en el cwd, saneamiento de symlinks rotos + `skills-sync` sin sobrescribir skills editadas localmente + registro en `settings.json`, y reinstalación de artefactos faltantes del meta-harness: MCP, tema, extensión `gomemory-status.ts`, launcher) y dejando intactos los hallazgos manuales (skills editadas localmente, paquetes retirados, `AGENTS.md` heredado, Nerd Fonts y binarios ausentes).
- C-07: Dado que finaliza la remediación de `/doctor` o `pi-gomemory-setup doctor --fix`, cuando el proceso re-ejecuta el diagnóstico, entonces informa con claridad qué problemas quedaron resueltos (`OK`), cuáles persisten (`WARN`/`FAIL`) y la acción posterior según lo remediado: pedir reiniciar Pi si se remediaron MCP, extensión `gomemory-status.ts` o launcher `pi-gomemory`; pedir `/reload` si solo se remediaron skills o tema; y no pedir reinicio ni `/reload` si solo se remediaron memorias (`mem`) o índice CodeGraph.

## Aclaraciones
- [x] Q1. ¿Retirar /componentes por completo o mantenerlo temporalmente como alias deprecado hacia /update? → Retirar /componentes por completo para que solo exista /update (interfaz limpia sin duplicados)
- [x] Q2. ¿/update debe ejecutar pi-gomemory-setup update --yes directamente desde Pi cuando pi-gomemory tenga versión nueva, o solo mostrar el comando de terminal? → Sí — permitir marcar y actualizar pi-gomemory desde /update ejecutando pi-gomemory-setup update --yes y avisar de reiniciar Pi al terminar
- [x] Q3. ¿/doctor debe mostrar primero el diagnóstico y pedir confirmación/selección antes de remediar, o aplicar remediaciones seguras automáticamente? → Mostrar primero el diagnóstico agrupado y ofrecer «Remediar todo lo seguro», elegir categoría o cancelar, y re-diagnosticar al terminar (y permitir /doctor --fix para remediar directo)

## Slices
### VS-01. Reemplazar /componentes por /update y actualizar avisos del canal de actualizaciones
Tareas: 1, 2
Criterios: C-01, C-02, C-03

### VS-02. Diagnóstico estructurado (doctor --json) y remediación segura (doctor --fix) en pi-gomemory-setup
Tareas: 3, 4
Criterios: C-04, C-06, C-07

### VS-03. Comando /doctor interactivo y /doctor --fix en Pi con regresión completa
Tareas: 5, 6
Criterios: C-05, C-06, C-07

## Checklist
- [x] 1. Reemplazar `/componentes` por `/update` en `extensions/gomemory-status.ts` con soporte para actualizar `pi-gomemory` vía `pi-gomemory-setup update --yes` y actualizar los avisos de sesión/pie → `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs`
- [x] 2. Actualizar las referencias visibles de `/componentes` a `/update` en `pkg/installer/autoupdate.go`, ayuda CLI (`main.go`) y `README.md` y alinear las pruebas de HCD-131 → `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs`
- [x] 3. Enriquecer `RunDoctor` en `pkg/installer/doctor.go` (memorias vía `mem doctor --json`, symlinks rotos de skills, categoría y `Fixable`) y exponer `pi-gomemory-setup doctor --json` en `main.go` → `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1`
- [x] 4. Implementar `RunDoctorFix` en `pkg/installer/doctor_fix.go` y exponer `pi-gomemory-setup doctor --fix [--only=<cats>] [--json]` con re-diagnóstico y `post_action` (`restart_pi`, `reload`, `none`) → `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1`
- [x] 5. Registrar `/doctor` y `/doctor --fix` en `extensions/gomemory-status.ts` con diagnóstico agrupado, selector de remediación y aviso posterior según `post_action` → `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs`
- [x] 6. Ejecutar la regresión completa (`go vet`, `go test`, `node --test` y `git diff --check`) → `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check`. No requiere rojo propio: reejecuta pruebas sobre la implementación estable.

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-17 04:52 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 1)
      ✖ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (1.174ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 0
      ℹ fail 1
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 212.21875
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:972:1
      ✖ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (1.174ms)
        ReferenceError [Error]: formatUpdatesFooterLabel is not defined
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:980:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17)
- 2026-12-17 04:52 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:972:1
      ✖ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (1.90775ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /\/update/. Input:
        '↑ pi-gomemory v2.3.1→v2.4.0'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:980:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '↑ pi-gomemory v2.3.1→v2.4.0',
          expected: /\/update/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-17 04:52 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (3.310292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 187.897792
- 2026-12-17 04:53 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs` (salida 1)
      --- FAIL: TestHCD131AutoUpdateReport (0.06s)
          --- FAIL: TestHCD131AutoUpdateReport/avisa_si_falla_una_actualización_al_arrancar (0.01s)
              hcd131_test.go:62: reporte esperado con warning, fake y /update, obtuve "warning\tNo se pudo actualizar al arrancar: fake. Usa /componentes o pi-gomemory-setup update."
          --- FAIL: TestHCD131AutoUpdateReport/avisa_si_falla_la_sonda_de_algún_componente (0.01s)
              hcd131_test.go:92: reporte esperado con warning de sonda para mem y /update, obtuve "warning\tNo se pudo comprobar actualización de: mem. Usa /componentes para reintentar."
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.825s
      FAIL
- 2026-12-17 04:55 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.482s
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (193.157958ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.571916ms)
      ✔ HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync (1.469583ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 400.191041
- 2026-12-17 04:56 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd136_doctor_test.go:13:11: undefined: runMemDoctorJSON
      pkg/installer/hcd136_doctor_test.go:14:22: undefined: runMemDoctorJSON
      pkg/installer/hcd136_doctor_test.go:16:3: undefined: runMemDoctorJSON
      pkg/installer/hcd136_doctor_test.go:19:11: undefined: memDoctorItem
      pkg/installer/hcd136_doctor_test.go:20:23: undefined: DoctorCatMemories
      pkg/installer/hcd136_doctor_test.go:21:50: undefined: DoctorCatMemories
      pkg/installer/hcd136_doctor_test.go:26:37: undefined: FixIDMemDoctor
      pkg/installer/hcd136_doctor_test.go:27:79: undefined: FixIDMemDoctor
      pkg/installer/hcd136_doctor_test.go:30:3: undefined: runMemDoctorJSON
      pkg/installer/hcd136_doctor_test.go:33:13: undefined: memDoctorItem
      pkg/installer/hcd136_doctor_test.go:33:13: too many errors
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-17 04:58 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.449s
- 2026-12-17 05:00 -05:00 · tarea 4 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd136_doctor_test.go:119:14: undefined: runMemDoctorFix
      pkg/installer/hcd136_doctor_test.go:120:13: undefined: runCodeGraphIndex
      pkg/installer/hcd136_doctor_test.go:121:16: undefined: runDoctorCheck
      pkg/installer/hcd136_doctor_test.go:123:4: undefined: runMemDoctorFix
      pkg/installer/hcd136_doctor_test.go:124:4: undefined: runCodeGraphIndex
      pkg/installer/hcd136_doctor_test.go:125:4: undefined: runDoctorCheck
      pkg/installer/hcd136_doctor_test.go:130:3: undefined: runMemDoctorFix
      pkg/installer/hcd136_doctor_test.go:134:3: undefined: runCodeGraphIndex
      pkg/installer/hcd136_doctor_test.go:139:3: undefined: runDoctorCheck
      pkg/installer/hcd136_doctor_test.go:158:10: undefined: RunDoctorFix
      pkg/installer/hcd136_doctor_test.go:158:10: too many errors
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-17 05:01 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.483s
- 2026-12-17 05:02 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:1055:1
      ✖ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (2.776166ms)
        AssertionError [ERR_ASSERTION]: /doctor debe estar registrado
        false !== true
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:1100:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-17 05:03 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (2.929792ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 248.77825
- 2026-12-17 05:04 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check` (salida 1)
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      ==> pi-gomemory dev es un build local: instalando la release oficial antes de abrir Pi...
      --- FAIL: TestHCD076ComponentesCommand (0.26s)
          hcd076_componentes_test.go:15: node falló: exit status 1
              file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD076ComponentesCommand2562689292/001/test.mjs:39
              await commands.componentes.handler("", ctx);
                                         ^
              TypeError: Cannot read properties of undefined (reading 'handler')
                  at file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD076ComponentesCommand2562689292/001/test.mjs:39:28
                  at ModuleJobSync.run (node:internal/modules/esm/module_job:679:46)
                  at node:internal/modules/run_main:199:19
                  at async asyncRunEntryPointWithESMLoader (node:internal/modules/run_main:105:5)
              Node.js v26.15.0
      FAIL
      FAIL	pi-gomemory/pkg/installer	74.678s
      ok  	pi-gomemory/pkg/tui	0.645s
      FAIL
- 2026-12-17 05:07 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check` (salida 1)
      laces simbólicos rotos en ~/.pi-gomemory/skills[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m21 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop · no hay una copia de gitlab-release verificable; actualiza mem y vuelve a sincronizar[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 21 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean298572003/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      ==> pi-gomemory dev es un build local: instalando la release oficial antes de abrir Pi...
      FAIL
      FAIL	pi-gomemory/pkg/installer	67.956s
      ok  	pi-gomemory/pkg/tui	(cached)
      FAIL
- 2026-12-17 05:09 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1871.086417ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.363042ms)
      ✔ header_style: crea preferencias privadas (4.066167ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.365041ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.690667ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.132125ms)
      ✔ tool_view: crea preferencias privadas (1.519083ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.202ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.918625ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (1.193292ms)
      ✔ single-tag byte-exact snapshot ignores working tree (198.119584ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (369.143083ms)
      ℹ tests 142
      ℹ suites 0
      ℹ pass 141
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2613.501333
- 2026-12-17 05:11 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (2.360291ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 190.152083
- 2026-12-17 05:11 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.334s
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (191.235709ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.293208ms)
      ✔ HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync (0.875042ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 385.473875
- 2026-12-17 05:11 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.262s
- 2026-12-17 05:11 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.278s
- 2026-12-17 05:11 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (1.8985ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 182.105
- 2026-12-17 05:30 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (2.970625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 193.158375
- 2026-12-17 05:30 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.344s
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (194.1445ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.814833ms)
      ✔ HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync (1.24125ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 393.733084
- 2026-12-17 05:30 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.272s
- 2026-12-17 05:30 -05:00 · tarea 4 · verde · caducada · `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.288s
- 2026-12-17 05:30 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (2.096625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 189.460583
- 2026-12-17 05:30 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (2041.820916ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.44775ms)
      ✔ header_style: crea preferencias privadas (4.55225ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (3.406708ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (2.877583ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.707042ms)
      ✔ tool_view: crea preferencias privadas (1.926916ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (3.005917ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.888125ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.969958ms)
      ✔ single-tag byte-exact snapshot ignores working tree (221.174167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (415.402209ms)
      ℹ tests 142
      ℹ suites 0
      ℹ pass 141
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2880.347666
- 2026-12-17 05:46 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern 'HCD-136.*update' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /update: reemplaza /componentes, actualiza pi-gomemory y componentes, orienta a /update y refresca el pie (2.82575ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 195.678791
- 2026-12-17 05:46 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer -run '^TestHCD131' -count=1 && node --test --test-name-pattern 'HCD-131' tests/gomemory-status.test.mjs` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.326s
      ✔ HCD-131 actualizaciones en sesión: muestra artefactos concretos, convive con PLAN y re-comprueba sin salir de Pi (193.614208ms)
      ✔ HCD-131 resumen de arranque: muestra PI_GOMEMORY_STARTUP_UPDATE_NOTICE saneado y lo consume una sola vez (1.293417ms)
      ✔ HCD-131 /update (antes /componentes): muestra errores de sonda, estado actualizable, actualiza pi-gomemory y refresca el aviso tras sync (1.036292ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 383.165458
- 2026-12-17 05:46 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/installer -run '^TestHCD136DoctorJSON' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.281s
- 2026-12-17 05:46 -05:00 · tarea 4 · verde · vigente · `go test ./pkg/installer -run '^TestHCD136DoctorFix' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.280s
- 2026-12-17 05:46 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern 'HCD-136.*doctor' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-136 /doctor: muestra diagnóstico agrupado, permite remediar todo o por categoría, soporta --fix directo y avisa según post_action (4.493708ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 202.923625
- 2026-12-17 05:46 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs && git diff --check` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (2185.780666ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.3585ms)
      ✔ header_style: crea preferencias privadas (3.559333ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.857834ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (2.404709ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.570542ms)
      ✔ tool_view: crea preferencias privadas (1.824417ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.962917ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.579375ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (1.142583ms)
      ✔ single-tag byte-exact snapshot ignores working tree (224.75225ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (468.011166ms)
      ℹ tests 142
      ℹ suites 0
      ℹ pass 141
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2963.151333

## Siguiente
Cerrada con aprobación sobre la revisión ac221418acd9.
