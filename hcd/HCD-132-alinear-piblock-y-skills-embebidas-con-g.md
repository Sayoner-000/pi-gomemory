# Alinear piBlock y skills embebidas con gomemory v2.73.0 (P6-P7)

ID: HCD-132
Tipo: evolution
Carril: fast
Motivo: Vía rápida — alcance cerrado por diagnóstico P6-P7 y publicación de gomemory v2.73.0, sin decisiones abiertas.

## Intención
Eliminar la sobregestión del protocolo inyectado en piBlock (extensions/gomemory-context.ts) alineándolo con gomemory v2.73.0 y sincronizar skills/ y skills/provenance.json con el tag v2.73.0 con cobertura de pruebas.


## Alcance
Incluido: (P6/A1) alinear `piBlock` en `extensions/gomemory-context.ts` con gomemory v2.73.0 —impacto CodeGraph antes de editar código (no antes de proponer ni abrir HCD), quitar «o abrir un HCD» de Modo plan e indicar traspaso con `--from-plan`, acotar `socratica_questions` a `/plan`, Socrática y `hcd-clarify`, mencionar git desacoplado y tope de splash sin duplicar las skills de gomemory— y actualizar las pruebas de contrato en `tests/gomemory-context.test.mjs`; (P7/A2) sincronizar `skills/*/SKILL.md` y `skills/provenance.json` con el tag `v2.73.0` de gomemory y reforzar `TestHCD095EmbeddedProvenance` en `main_hcd095_test.go` para validar el tag, los `source` canónicos y el contrato v2.73.0 sin romper CI cuando `../gomemory` no está clonado.
Excluido: cambios en `gomemory` (ya cerrados en HCD-107/v2.73.0), cambios en `extensions/gomemory-plan.ts` o `extensions/gomemory-socratica.ts`, operaciones git (ramas, commits, PR y release quedan en `gitlab-release`), modificación del runtime `~/.pi-gomemory/skills` fuera del repositorio.

## ¿Qué pasa si no lo hacemos?
Pi sigue inyectando un protocolo que contradice gomemory v2.73.0 (obliga a planificar y detenerse al abrir cualquier HCD, pide impacto antes de proponer y exige `socratica_questions` en cualquier flujo) y las instalaciones nuevas desde el repositorio reciben skills embebidas de v2.64.0 sin las reglas de git desacoplado, `--from-plan` ni tope de splash.

## Alternativa más barata
Actualizar solo `skills/provenance.json` sin tocar `piBlock` dejaría activa la amplificación A1 en cada turno de Pi; tocar solo `piBlock` dejaría las skills embebidas en v2.64.0 para instalaciones nuevas o sin copia íntegra de `mem`. Ambos cambios son acotados y cierran P6–P7 en una sola unidad.

## Antecedentes e impacto
- Diagnóstico `diagnostico-protocolo-hcd.md` (memorias gomemory 2618, 2621, 2624, 2628): P1–P5 cerrados en gomemory v2.73.0; quedan P6 (A1) y P7 (A2) en `pi-gomemory`.
- Normas: Constitución no aplica a `pi-gomemory` (`a9287cc03af1`); Playbook (`fd576035ef3f`).
- Antecedentes locales: HCD-066 (exigía impacto obligatorio siempre antes de proponer o abrir HCD; se acota a antes de editar código según el diagnóstico A1/P6 para eliminar la sobregestión sin perder la cobertura de CodeGraph ni la regla C-04 de HCD-045), HCD-073 (CodeGraph como grafo único y una verificación por llamada Bash para el panel `/tasks`, preservados), HCD-093 (evidencia de CodeGraph y aviso antes de editar, preservados en `extensions/gomemory-context.ts`) y HCD-095 (`skills/provenance.json`: `mem_version` queda vacío mientras `atomic-decomposition` y `constitution` no tengan `SKILL.md` estático en el tag, pero cada `source` canónico queda verificado contra `refs/tags/v2.73.0`).
- Mapa de impacto (CodeGraph 1.6.7, índice completo, 258 archivos, 0 pendientes): `piBlock` (`extensions/gomemory-context.ts:55`) con 2 llamadores internos y tests en `tests/gomemory-context.test.mjs`; `EmbeddedSkillsVersion` (`pkg/installer/embeddedprovenance.go:10`) llamado en `pkg/installer/skilldoctor.go:41` y probado en `main_hcd095_test.go`. Cobertura parcial declarada para assets JSON/Markdown (`skills/provenance.json`, `skills/*/SKILL.md`), inspeccionados directamente.

## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Alinear `piBlock` en `extensions/gomemory-context.ts` con gomemory v2.73.0 (P6/A1) y cubrir el nuevo contrato en `tests/gomemory-context.test.mjs` → `node --test tests/gomemory-context.test.mjs`
- [x] 2. Sincronizar `skills/*/SKILL.md` y `skills/provenance.json` con `gomemory v2.73.0` (P7/A2) y reforzar `TestHCD095EmbeddedProvenance` en `main_hcd095_test.go` → `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs`
- [x] 3. Ejecutar la regresión completa Go y Node tras P6 y P7 (regresión, sin rojo) → `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-14 20:39 -05:00 · tarea 1 · falló · caducada · `node --test tests/gomemory-context.test.mjs` (salida 1)
          diff: 'simple'
        }
      test at tests/gomemory-context.test.mjs:208:1
      ✖ piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6) (0.184459ms)
        AssertionError [ERR_ASSERTION]: abrir un HCD no debe forzar modo plan ni detenerse
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-context.test.mjs:212:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: "- Modo plan: antes de redactar un plan o abrir un HCD, llama a get_plan_context() o 'mem plan-context', valida el impacto del proyecto en solo lectura con codegraph (codegraph_explore), entrega el Mapa de impacto y el árbol de tareas atómicas y detente.",
          expected: /abrir un HCD/i,
          operator: 'doesNotMatch',
          diff: 'simple'
        }
- 2026-12-14 20:40 -05:00 · tarea 1 · verde · caducada · `node --test tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: paquete bajo demanda (2.049084ms)
      ✔ contexto: límite UTF-8 del contenido (0.40525ms)
      ✔ impacto: aviso antes de editar (0.926958ms)
      ✔ impacto: aviso antes de editar reconoce alias del proyecto (1.76775ms)
      ✔ impacto: aviso antes de editar reconoce exploración CLI (0.330667ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.308167ms)
      ✔ el prompt base pide evidencia de CodeGraph antes de editar y declara cobertura parcial (P6) (0.2645ms)
      ✔ impacto: no inicia refresco en plan (0.216292ms)
      ✔ H-02: agent_end no ejecuta mem code-refresh mientras /plan está activo (0.151291ms)
      ✔ H-07: before_agent_start reintenta mem context tras un fallo transitorio (0.20475ms)
      ✔ piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6) (0.211333ms)
      ℹ tests 11
      ℹ suites 0
      ℹ pass 11
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 239.955875
- 2026-12-14 20:40 -05:00 · tarea 2 · falló · caducada · `bash -c go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 2)
      	buildjson       build -json encoding
      	buildmode       build modes
      	c               calling between Go and C
      	cache           build and test caching
      	environment     environment variables
      	filetype        file types
      	goauth          GOAUTH environment variable
      	go.mod          the go.mod file
      	gopath          GOPATH environment variable
      	goproxy         module proxy protocol
      	importpath      import path syntax
      	modules         modules, module versions, and more
      	module-auth     module authentication using go.sum
      	packages        package lists and patterns
      	private         configuration for downloading non-public code
      	testflag        testing flags
      	testfunc        testing functions
      	vcs             controlling version control with GOVCS
      Use "go help <topic>" for more information about that topic.
- 2026-12-14 20:41 -05:00 · tarea 2 · falló · caducada · `bash -c go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 2)
      	buildjson       build -json encoding
      	buildmode       build modes
      	c               calling between Go and C
      	cache           build and test caching
      	environment     environment variables
      	filetype        file types
      	goauth          GOAUTH environment variable
      	go.mod          the go.mod file
      	gopath          GOPATH environment variable
      	goproxy         module proxy protocol
      	importpath      import path syntax
      	modules         modules, module versions, and more
      	module-auth     module authentication using go.sum
      	packages        package lists and patterns
      	private         configuration for downloading non-public code
      	testflag        testing flags
      	testfunc        testing functions
      	vcs             controlling version control with GOVCS
      Use "go help <topic>" for more information about that topic.
- 2026-12-14 20:41 -05:00 · tarea 2 · verde · caducada · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory	0.636s
      ✔ single-tag byte-exact snapshot ignores working tree (214.304708ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (364.901ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 695.901708
- 2026-12-14 20:41 -05:00 · tarea 3 · falló · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 1)
       fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop · no hay una copia de gitlab-release verificable; actualiza mem y vuelve a sincronizar[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 21 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean389878145/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      ==> pi-gomemory dev es un build local: instalando la release oficial antes de abrir Pi...
      --- FAIL: TestHCD073Protocolo (0.25s)
          hcd073_test.go:62: TestHCD073Protocolo: FAIL impacto: falta codegraph | HCD: falta una verificación por llamada Bash para el panel de tareas
      --- FAIL: TestHCD066AlwaysOnImpactProtocol (0.16s)
          hcd066_test.go:310: TestHCD066AlwaysOnImpactProtocol: FAIL falta viñeta dedicada de Impacto obligatorio independiente de /plan
      FAIL
      FAIL	pi-gomemory/pkg/installer	112.994s
      ok  	pi-gomemory/pkg/tui	0.159s
      FAIL
- 2026-12-14 20:44 -05:00 · tarea 3 · falló · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 1)
      pkg/installer/hcd073_test.go:57:68: illegal character U+005C '\'
- 2026-12-14 20:44 -05:00 · tarea 3 · verde · vigente · `go vet ./... && go test ./... -count=1 && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1978.588833ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.355583ms)
      ✔ header_style: crea preferencias privadas (5.293458ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (3.694667ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (2.255334ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.758042ms)
      ✔ tool_view: crea preferencias privadas (1.912459ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (3.373958ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (2.321792ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (1.04925ms)
      ✔ single-tag byte-exact snapshot ignores working tree (303.801459ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (391.763125ms)
      ℹ tests 133
      ℹ suites 0
      ℹ pass 132
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 2803.558167
- 2026-12-14 20:46 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-context.test.mjs` (salida 0)
      ✔ contexto: paquete bajo demanda (1.685459ms)
      ✔ contexto: límite UTF-8 del contenido (0.275584ms)
      ✔ impacto: aviso antes de editar (0.769584ms)
      ✔ impacto: aviso antes de editar reconoce alias del proyecto (1.179833ms)
      ✔ impacto: aviso antes de editar reconoce exploración CLI (0.248458ms)
      ✔ impacto: aviso antes de editar write y guardia plan (0.240666ms)
      ✔ el prompt base pide evidencia de CodeGraph antes de editar y declara cobertura parcial (P6) (0.229958ms)
      ✔ impacto: no inicia refresco en plan (0.192792ms)
      ✔ H-02: agent_end no ejecuta mem code-refresh mientras /plan está activo (0.135875ms)
      ✔ H-07: before_agent_start reintenta mem context tras un fallo transitorio (0.194542ms)
      ✔ piBlock alinea HCD, Modo plan, Splash y socratica_questions con gomemory v2.73.0 (P6) (0.189583ms)
      ℹ tests 11
      ℹ suites 0
      ℹ pass 11
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 171.262
- 2026-12-14 20:46 -05:00 · tarea 2 · verde · vigente · `go test . -run '^TestHCD095EmbeddedProvenance$' -count=1 && node --test tests/skills-embed.test.mjs` (salida 0)
      ok  	pi-gomemory	0.677s
      ✔ single-tag byte-exact snapshot ignores working tree (205.929833ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (384.377959ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 707.223875

## Siguiente
Cerrada con aprobación sobre la revisión f45f8832c5df.
