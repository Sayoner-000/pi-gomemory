# Footer propio de pi-gomemory alineado con el lenguaje visual de agy-gomemory

ID: HCD-097
Tipo: evolution
Carril: fast
Motivo: Evolución acotada del pie de Pi y su configuración de instalación, sin riesgo de datos ni decisiones interdependientes de alto impacto

## Intención
Desactivar el footer de `pi-cc-extensions` y pasar el control total del pie de Pi a `pi-gomemory`, adoptando el lenguaje visual de `agy-gomemory` (glifo `mem`, barra fina `━─`, tokens `↑/↓`, acierto de caché `· caché XX%` si > 0, `$coste` y distribución en 2 líneas) sin `tok/s` ni `TTFT`.

Cambia explícitamente la decisión previa #738 (2026-12-06), que había delegado el pie a `pi-cc-extensions` inyectando `gomemory-version` y `gomemory-plan` en una tercera línea vía `setStatus` (perdiendo ANSI y control de layout). Preserva las garantías de HCD-022 (sin emojis), HCD-029/037 (aviso de actualizaciones sujeto a `PI_GOMEMORY_NO_UPDATE_CHECK`), HCD-093 (`/tokens` con aviso > 60 %) y HCD-096 (9 temas y glifos `auto/nerd/unicode` de `gomemory-glyphs.ts`).


## Alcance
Incluido: retirar `pi-cc-extensions` por completo de `pi-gomemory` de forma transparente en `install`/`update` (Q3, mismo patrón que HCD-085 con `pi-antigravity`): mover `1.0.26` a `historicPins`, vaciar `pinnedPackages`, añadir `RetireCCExtensionsPackage` en `pkg/installer/plugin.go` (ejecuta `pi remove` sobre pins históricos, actualiza `settings.json`, retira `pi-cc-extensions.json` si no queda una fuente manual de la persona y conserva con aviso cualquier fuente instalada manualmente), conectarlo en `pkg/installer/installer.go` y `main.go`, retirar `pi-cc-extensions` de `Catalog()` en `pkg/installer/components.go` y actualizar `pkg/installer/doctor.go`; publicar la unidad HCD activa (`unit_id`, `stage`) desde `extensions/gomemory-tasks.ts` mediante estado compartido en `globalThis` (`Symbol.for("pi-gomemory.hcd")`, sin subprocesos extra); rediseñar el pie propio en `extensions/gomemory-status.ts` con el lenguaje visual de `agy-gomemory` (glifo `mem`, barra fina `━─` con umbrales 50 %/80 %, tokens `↑/↓`, `· caché XX%` si > 0, coste, chip HCD activo `◆ HCD-NNN <stage>`, modelo/thinking, proyecto/rama git con estado de trabajo y diff `[=!?⇡⇣](+N −M)` refrescado sin bloquear, versión de `pi-gomemory`, estado `PLAN ON/OFF` con ANSI real, aviso de actualizaciones y soporte a otros chips de `footerData.getExtensionStatuses()`); actualizar las pruebas Go y Node afectadas.
Excluido: implementar `tok/s`, `TTFT`, cuotas externas (`pi-usage`/xAI), el cuadro inferior multi-columna de `agy-gomemory` o reimplementar renderizadores de diffs/Mermaid de `pi-cc-extensions`.

## ¿Qué pasa si no lo hacemos?
El pie de Pi sigue dependiendo de un paquete externo (`pi-cc-extensions`) que ocupa tres líneas con métricas que no aportan valor (`tok/s`, `TTFT`), elimina los códigos ANSI de los chips de `pi-gomemory` (como `PLAN ON` ámbar), deja el footer de `extensions/gomemory-status.ts` como código solapado y expone la interfaz a cambios visuales upstream.

## Alternativa más barata
Ajustar solo `footerLine1Keys`, `footerLine2Keys` y `footerHiddenKeys` en `config/pi-cc-extensions.json` (Estrategia 1). Descartada porque mantiene la dependencia de un paquete externo para la identidad visual del pie, impide usar la barra `━─` y la paleta de `agy-gomemory`, y continúa eliminando ANSI en los chips propios.


## Aclaraciones
- [x] Q1. ¿Incluir el porcentaje de acierto de caché (· caché XX%) en la línea de métricas como en agy-gomemory, u omitirlo por completo? → 1 — Mostrar «· caché XX%» como en agy-gomemory (solo cuando haya lecturas de caché > 0)
- [x] Q2. ¿Cómo distribuir las líneas del pie propio (2 líneas con métricas arriba y contexto/proyecto/PLAN/versión abajo, otra distribución de 2 líneas, o 1 sola línea compacta)? → 1 — 2 líneas: arriba [glifo mem · barra ━─ % (usado/límite) │ ↑in ↓out ·   ···  modelo · thinking]; abajo [dir · rama │ MCP N  ···  vX.Y.Z · PLAN ON/OFF · actualizaciones]
- [x] Q3. Ampliación de alcance: ¿retirar pi-cc-extensions por completo en install/update (pi remove transparente de nuestros pins, igual que HCD-085 con pi-antigravity) o mantenerlo con solo su footer desactivado? → 1 — Retirar pi-cc-extensions por completo en install/update (pi remove transparente de nuestros pins, igual que HCD-085 con pi-antigravity; Pi usa su UI nativa para diffs/tools/markdown)

## Checklist
- [x] 1. Retirar `pi-cc-extensions` en `pkg/installer/plugin.go` (`RetireCCExtensionsPackage`, `historicPins`, `pinnedPackages`), `pkg/installer/installer.go`, `pkg/installer/components.go`, `pkg/installer/doctor.go` y `main.go` de forma transparente para el usuario (Q3) → `go test ./pkg/installer -run '^TestHCD097RetireCCExtensionsPackage$'`
- [x] 2. Implementar y probar el renderizador puro de la línea 1 del pie en `extensions/gomemory-status.ts` (glifo `mem`, barra `━─` con umbrales 50 %/80 %, porcentaje y ventana, `↑in ↓out`, `· caché XX%` si > 0, `$coste`; a la derecha chip HCD activo `◆ HCD-NNN <stage>` + `modelo · thinking`) → `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs`
- [x] 3. Implementar y probar el lector y parser de estado/diff de Git (`git --no-optional-locks status --porcelain --branch` y `diff-index -M --numstat HEAD --`) para producir `[=!?⇡⇣](+N −M)` sin bloquear el render → `node --test --test-name-pattern="HCD-097 git stats" tests/gomemory-status.test.mjs`
- [x] 4. Implementar y probar el renderizador puro de la línea 2 del pie en `extensions/gomemory-status.ts` (`dir · rama [=!?⇡⇣](+N −M) │ MCP N` a la izquierda; versión `gomemory`, `PLAN ON` ámbar / `plan off` con ANSI real, aviso `↑ actualizaciones` y otros chips de `footerData.getExtensionStatuses()` a la derecha) con recorte seguro por ancho → `node --test --test-name-pattern="HCD-097 linea 2" tests/gomemory-status.test.mjs`
- [x] 5. Publicar la unidad HCD activa (`Symbol.for("pi-gomemory.hcd")`) desde `extensions/gomemory-tasks.ts` e integrar el pie de 2 líneas y el refresco de git stats en `setupFooter` de `extensions/gomemory-status.ts` preservando `/tokens` (aviso > 60 %) y repintado ante cambios de unidad HCD, rama git, fin de herramienta o estado del modo plan → `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs`
- [x] 6. Ejecutar regresión completa de pruebas Go y Node y verificación estática → `go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 05:30 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD097EnableCustomFooterManaged$'` (salida 1)
      --- FAIL: TestHCD097EnableCustomFooterManaged (0.01s)
          hcd097_test.go:35: enableCustomFooter = true (presente=true), quiero false
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.373s
      FAIL
- 2026-12-10 05:30 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD097EnableCustomFooterManaged$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.229s
- 2026-12-10 05:31 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs` (salida 1)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
      test at tests/gomemory-status.test.mjs:85:1
      ✖ HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80% (0.069792ms)
        TypeError [Error]: statusMod.renderFooterLine1 is not a function
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:86:24)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3)
- 2026-12-10 05:31 -05:00 · tarea 2 · falló · caducada · `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:85:1
      ✖ HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80% (0.171875ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /\$1\.50.*sub/. Input:
        '<accent:b>◆ mem</accent>  <error>━━━━━━━━━━</error><dim>──</dim> <error:b>85%</error> <muted>(85.0k/100.0k)</muted><dim…'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:113:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: '<accent:b>◆ mem</accent>  <error>━━━━━━━━━━</error><dim>──</dim> <error:b>85%</error> <muted>(85.0k/100.0k)</muted><dim…',
          expected: /\$1\.50.*sub/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-10 05:31 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 1: marca mem, barra ━─, tokens, caché > 0, coste, HCD y modelo (0.549667ms)
      ✔ HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80% (0.107625ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 90.170709
- 2026-12-10 05:31 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern="HCD-097 git stats" tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:125:1
      ✖ HCD-097 git stats: parsea numstat, estado porcelain y ejecuta --no-optional-locks (0.748667ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:126:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 05:31 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern="HCD-097 git stats" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 git stats: parsea numstat, estado porcelain y ejecuta --no-optional-locks (0.722375ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 93.529916
- 2026-12-10 05:32 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern="HCD-097 linea 2" tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:161:1
      ✖ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.757ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:162:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 05:32 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern="HCD-097 linea 2" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.597625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 90.429667
- 2026-12-10 05:32 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:200:1
      ✖ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (0.839334ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'undefined'
        - 'function'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:201:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'undefined',
          expected: 'function',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 05:33 -05:00 · tarea 5 · falló · caducada · `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs` (salida 1)
      ℹ duration_ms 100.252625
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:200:1
      ✖ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (4.5775ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /◆ mem/. Input:
        ' mem  ━━────────── 21% (205.0k/1.00M) │ ↑50.0k ↓5.0k · caché 75% │ $0.25                                HCD-097 implement · claude-opus-5-5 ◔ medium'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:271:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: ' mem  ━━────────── 21% (205.0k/1.00M) │ ↑50.0k ↓5.0k · caché 75% │ $0.25                                HCD-097 implement · claude-opus-5-5 ◔ medium',
          expected: /◆ mem/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-10 05:33 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (5.099375ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 99.436625
- 2026-12-10 05:34 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 1)
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestHCD029StatusExtensionUpdateIndicator (0.16s)
          hcd029_status_test.go:73: el pie no anuncia la actualización:
              ◆ mem  ──────────── 0% (0/200.0k) │ ↑0 ↓0                                                                                            default
      --- FAIL: TestHCD048H05TasksConcurrentToggle (0.15s)
          hcd048_test.go:136: node falló: exit status 13
              Warning: Detected unsettled top-level await at file:///private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD048H05TasksConcurrentToggle3061101465/001/test.mjs:42
              await Promise.all([bg, toggle]);
              ^
      --- FAIL: TestHCD022StatusNoEmoji (0.15s)
          hcd022_test.go:77: TestHCD022StatusNoEmoji: FAIL debe seguir mostrando las lecturas de caché :: ◆ mem  ━─────────── 3% (6.5k/200.0k) │ ↑1.2k ↓300 · caché 81% │ $0.01                                                                                                                 claude-test ◕ highmain │ MCP 2
      FAIL
      FAIL	pi-gomemory/pkg/installer	105.885s
      FAIL
- 2026-12-10 05:36 -05:00 · tarea 6 · verde · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.5025ms)
      ✔ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (12.118208ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.399625ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.051375ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.033458ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.352792ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.059958ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.032834ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.296875ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1127.45625ms)
      ✔ single-tag byte-exact snapshot ignores working tree (175.686042ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (211.180667ms)
      ℹ tests 55
      ℹ suites 0
      ℹ pass 55
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1301.659541
- 2026-12-10 05:38 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD097EnableCustomFooterManaged$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.206s
- 2026-12-10 05:38 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 1: marca mem, barra ━─, tokens, caché > 0, coste, HCD y modelo (0.718084ms)
      ✔ HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80% (0.136792ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 99.953458
- 2026-12-10 05:38 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern="HCD-097 git stats" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 git stats: parsea numstat, estado porcelain y ejecuta --no-optional-locks (0.935417ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 102.336459
- 2026-12-10 05:38 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern="HCD-097 linea 2" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.709584ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 95.289459
- 2026-12-10 05:38 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (6.494333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 103.470792
- 2026-12-10 05:42 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD097RetireCCExtensionsPackage$'` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd097_test.go:28:12: undefined: RetireCCExtensionsPackage
      pkg/installer/hcd097_test.go:51:12: undefined: RetireCCExtensionsPackage
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 05:43 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD097RetireCCExtensionsPackage$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.866s
- 2026-12-10 05:43 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 1)
      ase embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean1472216517/001/.local/bin/pi-gomemory[0m
        [38;2;145;169;197m→[0m Paquete fijado pi-cc-extensions  [38;2;145;169;197msin datos de npm; ejecuta pi-gomemory-setup deps-refresh[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean (0.28s)
          installer_test.go:167: open /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean1472216517/001/.pi/agent/pi-cc-extensions.json: no such file or directory
      --- FAIL: TestPinnedDepProbes (0.00s)
          hcd005_test.go:60: falta la sonda de pi-cc-extensions
      FAIL
      FAIL	pi-gomemory/pkg/installer	97.889s
      FAIL
- 2026-12-10 05:47 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 1)
      9;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean1541864391/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestACRADM01NewPinOverridesOldCache (0.00s)
          hcd040_test.go:25: old cache hides new approved pin 1.0.26: got []
      FAIL
      FAIL	pi-gomemory/pkg/installer	107.832s
      FAIL
- 2026-12-10 05:49 -05:00 · tarea 6 · falló · caducada · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 1)
      ;197mhideThinkingBlock activo en settings.json[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2434208892/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      FAIL
      FAIL	pi-gomemory/pkg/installer	105.648s
      FAIL
- 2026-12-10 05:53 -05:00 · tarea 6 · verde · vigente · `go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.201375ms)
      ✔ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (6.548583ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.362708ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.041625ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.029125ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ↻ (0.323875ms)
      ✔ HCD-079 stale en verify: mantiene ↻ warning (0.058541ms)
      ✔ HCD-079 stale en close: mantiene ↻ warning (0.033125ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ↻ y llamadas completadas no quedan grises (dim) (0.295125ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (975.543917ms)
      ✔ single-tag byte-exact snapshot ignores working tree (133.073584ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (189.216ms)
      ℹ tests 55
      ℹ suites 0
      ℹ pass 55
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1125.956959
- 2026-12-10 05:55 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestHCD097RetireCCExtensionsPackage$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.343s
- 2026-12-10 05:55 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern="HCD-097 linea 1" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 1: marca mem, barra ━─, tokens, caché > 0, coste, HCD y modelo (0.557042ms)
      ✔ HCD-097 linea 1: omite caché cuando cacheRead es 0 y aplica umbrales 50%/80% (0.094ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 85.203291
- 2026-12-10 05:55 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern="HCD-097 git stats" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 git stats: parsea numstat, estado porcelain y ejecuta --no-optional-locks (0.748292ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 84.865292
- 2026-12-10 05:55 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern="HCD-097 linea 2" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 linea 2: dir, rama con [=!?](+N −M), MCP, version, PLAN ON con ANSI real, updates y plugins (0.562167ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 86.280583
- 2026-12-10 05:55 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern="HCD-097 integracion" tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-097 integracion: setupFooter renderiza 2 lineas, reacciona a HCD/plan/rama y limpia recursos (4.933333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 91.473208

## Siguiente
Cerrada con aprobación sobre la revisión 7a7c315f780a.
