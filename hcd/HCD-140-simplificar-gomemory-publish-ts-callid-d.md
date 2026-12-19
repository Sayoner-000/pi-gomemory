# Simplificar gomemory-publish.ts: callId del contrato, estado de vista, cliente remoto por proveedor y tipos

ID: HCD-140
Tipo: technical
Carril: fast
Motivo: Refactor sin cambio de comportamiento con alcance fijado por la revisión de calidad (memoria 1180); sin decisiones abiertas

## Intención
Aplicar los puntos 1-4 de la revisión de calidad (memoria 1180) a extensions/gomemory-publish.ts: (1) usar toolCallId del contrato de Pi 1.10 y borrar callIdOf y el fallback sin id; (2) reducir el estado del widget a un modo de vista (hidden/auto/pinned), un ctx de sesión y un reconcile() único; (3) unificar fetchRemotePublishStatus con una tabla por proveedor y un tipo PrSnapshot; (4) eliminar campos muertos de CiSummary/RemotePublishStatus, STEP_PRIORITY y el ExecResult local. El comportamiento visible no cambia y el archivo queda por debajo de 1000 líneas.


## Alcance
Incluido: puntos 1-4 de la revisión de calidad en `extensions/gomemory-publish.ts` (callId del contrato, estado de vista, cliente remoto por proveedor, tipos) y el ajuste mínimo de `tests/gomemory-publish.test.mjs` (H-03 y T2), detallados abajo; por Q1, también la división del punto 6 (clasificador a `extensions/lib/publish-classify.ts`, cliente gh/glab a `extensions/lib/publish-remote.ts`, reexportados desde `gomemory-publish.ts`, con sus entradas en el manifiesto de `pkg/installer/extension.go`).
- `extensions/gomemory-publish.ts`:
  1. **callId del contrato.** Los manejadores `tool_execution_start/end` usan los tipos `ToolExecutionStartEvent`/`ToolExecutionEndEvent` de Pi 1.10, donde `toolCallId: string` es obligatorio (`dist/core/extensions/types.d.ts:896-925`). Se borran `callIdOf`, `seqCounter`, la lectura `event.input.command` (no existe en el contrato) y el fallback sin id de `recordCommandFinish`; un id desconocido sigue devolviendo `false` (fail-closed de HCD-139 se conserva).
  2. **Estado de vista.** `visible` + `pinned` pasan a un único modo `hidden | auto | pinned`; un solo `ctx` de sesión sustituye a `pendingCtx`/`pollCtx`/`autoCloseCtx` (cola de refresco pasa a booleano); una función `reconcile()` decide montaje, spinner, sondeo y auto-cierre a partir del estado, en lugar de las llamadas dispersas a `stopAutoClose()`.
  3. **Cliente remoto.** `fetchRemotePublishStatus` recorre una tabla por proveedor (`github`/`gitlab`: consulta y parser de PR/MR, consulta y parser de CI) con un tipo `PrSnapshot` compartido por `parseGitHubPrView` y `parseGitLabMrView`.
  4. **Tipos.** `CiSummary` queda en `{ state, label }`; `RemotePublishStatus` pierde `host` y `prTitle` (no se pintan); `STEP_PRIORITY` se sustituye por `STEP_ORDER.indexOf`; `ExecFn` usa el `ExecResult` de Pi; el tracker expone el proveedor sin fabricar un estado remoto ficticio.
- `tests/gomemory-publish.test.mjs`: ajustar solo lo que prueba lo eliminado: H-03 (eventos sin `toolCallId`) se sustituye por una prueba de que un id desconocido no cierra nada; las aserciones de T2 sobre `passed/failed/pending/total` pasan a `{ state, label }`. Todas las demás pruebas (T1-T7, H-01..H-09, R2-H01, auto-cierre) deben pasar sin cambios.

Excluido: punto 5 de la revisión, detalles menores, cualquier cambio de comportamiento visible y la publicación de versión, detallados abajo.
- Punto 5 de la revisión (extraer spinner, barra y duración a `lib/gomemory-progress.ts` y compartirlos con tasks/diff/status): PR aparte.
- Detalles menores (tabla en `classifySingleSegment`, condición de `applyRemoteStatus`).
- Cualquier cambio de comportamiento visible: textos, glifos, tiempos (`AUTO_CLOSE_MS`, `REMOTE_POLL_MS`), órdenes `/publish` y `/release`, clasificación de comandos y degradación de `gh`/`glab`.
- Publicar versión; integración vía `gitlab-release` tras el cierre.

Antecedente que se revierte: HCD-138 (H-03) introdujo el fallback sin id y HCD-139 (H-01) lo endureció (memorias 1156, 1166, 1169). Se elimina porque el contrato de Pi garantiza `toolCallId`; el riesgo que provocó la regresión alta desaparece con la rama.

## ¿Qué pasa si no lo hacemos?
El panel sigue funcionando, pero cada arreglo futuro añade otra bandera al estado del widget (13 variables, 9 llamadas a `stopAutoClose`, 8 condiciones en `shouldAutoClose`): v2.5.1 y v2.5.2 ya fueron arreglos de ese tipo. La rama sin id, origen de la regresión alta de la ronda 2, sigue viva defendiendo un caso que el contrato no admite, y el archivo se queda en 1309 líneas con tipos que mienten (contadores `1/1` inventados, campos que nadie lee).

## Alternativa más barata
Aplicar solo el punto 1 (callId del contrato): unas 30 líneas, elimina la causa de la última regresión alta y no toca el estado de vista. Se descarta como alcance completo porque deja intacta la fuente de los arreglos recurrentes (punto 2) y el archivo por encima de 1000 líneas; se ordena como primera tarea para que, si el resto se complica, la unidad entregue al menos ese valor.


## Aclaraciones
- [x] Q1. Tras los puntos 1-4 gomemory-publish.ts queda en 1178 líneas (>1000): ¿dividir ahora en lib/publish-classify.ts y lib/publish-remote.ts (punto 6), retirar la tarea 5 y dividir en otra unidad, o aceptar 1178 líneas? → Dividir ahora: clasificador a extensions/lib/publish-classify.ts y cliente gh/glab a extensions/lib/publish-remote.ts, reexportados desde gomemory-publish.ts para que los tests no cambien; sin lógica nueva, en esta misma unidad (la tarea 5 cubre la división).

## Checklist
- [x] 1. Sustituir la prueba H-03 por «HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso» y borrar `callIdOf`, `seqCounter`, `event.input.command` y el fallback sin id de `recordCommandFinish` → `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts`
- [x] 2. Reducir el estado de vista a un modo `hidden|auto|pinned`, un `ctx` de sesión y un `reconcile()` único → `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts`
- [x] 3. Unificar `fetchRemotePublishStatus` con una tabla por proveedor y el tipo `PrSnapshot` → `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/lib/publish-remote.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts extensions/lib/publish-remote.ts` (rutas ajustadas por Q1: el cliente vive en `lib/publish-remote.ts`)
- [x] 4. Recortar los tipos (`CiSummary` a `{ state, label }`, sin `host`/`prTitle` en `RemotePublishStatus`, sin `STEP_PRIORITY`, `ExecResult` de Pi, proveedor sin estado ficticio) y ajustar T2 → `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts`
- [x] 5. Dividir el clasificador en `extensions/lib/publish-classify.ts` y el cliente gh/glab en `extensions/lib/publish-remote.ts`, reexportados e instalados vía manifiesto (Q1) → `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs`
- [x] 7. Cerrar C-002 y C-001 de la revisión ACR+ADM `docs/audits/2026-12-19-acr-adm-hcd-140.md`: probar que `/publish expand` sin estado remoto real consulta el remoto y monta el panel sin esperar a la consulta (`reconcile()` antes de `refreshRemote()`) → `node --test --test-name-pattern="^(HCD-140 C-002|auto-cierre)" tests/gomemory-publish.test.mjs`
- [x] 6. Ejecutar la regresión completa (todas las suites Node, vet, tests Go con race y espacios en blanco; sin rojo: es la regresión final) → `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-19 07:36 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts` (salida 1)
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 99.465792
      ✖ failing tests:
      test at tests/gomemory-publish.test.mjs:493:1
      ✖ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.443083ms)
        AssertionError [ERR_ASSERTION]: id "" no debe cerrar Push:   ✓ Push      0.0s · main -> main
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:518:10)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-19 07:36 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (2.34075ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.329167ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.283ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 111.600792
- 2026-12-19 07:37 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts` (salida 1)
      979:	let visible = false;
      980:	let pinned = false;
      986:	let pendingCtx: any = null;
      987:	let pollCtx: any = null;
      988:	let autoCloseCtx: any = null;
      1013:		autoCloseCtx = null;
      1028:		if (ctx) autoCloseCtx = ctx;
      1029:		if (!autoCloseCtx || autoCloseTimer) return;
      1033:			const targetCtx = autoCloseCtx;
      1034:			autoCloseCtx = null;
      1063:		if (ctx) pollCtx = ctx;
      1064:		if (shouldPollRemote() && pollCtx) {
      1067:					if (pollCtx) void refreshRemote(pollCtx);
      1134:			pendingCtx = ctx;
      1149:			if (!disposed && pendingCtx) {
      1150:				const next = pendingCtx;
      1151:				pendingCtx = null;
      1156:				pendingCtx = null;
      1286:		pendingCtx = null;
      1287:		pollCtx = null;
- 2026-12-19 07:39 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (1.832334ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.260666ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.48675ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.237959ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (93.448666ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.594167ms)
      ℹ tests 6
      ℹ suites 0
      ℹ pass 6
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 313.708
- 2026-12-19 07:39 -05:00 · tarea 3 · rojo observado · caducada · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/gomemory-publish.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts` (salida 1)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.72675ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.092875ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.481375ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.313292ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 98.576833
      0
- 2026-12-19 07:40 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/gomemory-publish.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts` (salida 0)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.994333ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.131875ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.72225ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.462083ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 106.352208
      4
- 2026-12-19 07:40 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts` (salida 1)
        +   passed: 2,
        +   pending: 1,
            state: 'running',
        +   total: 3
          }
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:146:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: { state: 'running', passed: 2, failed: 0, pending: 1, total: 3, label: '2/3 · 1 en curso' },
          expected: { state: 'running', label: '2/3 · 1 en curso' },
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-19 07:41 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts` (salida 0)
      ✔ T1: classifyPublishCommand detecta commit, push, pr_mr, ci y release (1.495125ms)
      ✔ T1: classifyPublishCommand ignora comandos Git de solo lectura y comandos ajenos (0.07125ms)
      ✔ T1: detectRemoteProvider identifica GitHub y GitLab en SSH y HTTPS (0.178ms)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.126167ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.089667ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.382667ms)
      ✔ T3: tracker registra pasos en curso/terminados y renderPublishPanel muestra barra ━─, spinner y duración (0.415834ms)
      ✔ T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error (0.159792ms)
      ✔ T7: alineación tabular de pasos, cabecera responsive en terminales estrechas y pista keyboard-first (0.491542ms)
      ✔ T7: reducedMotion / TERM=dumb usa glifo estático en lugar de spinner animado (0.104ms)
      ℹ tests 10
      ℹ suites 0
      ℹ pass 10
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 105.22575
- 2026-12-19 07:46 -05:00 · tarea 5 · rojo observado · caducada · `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs` (salida 1)
- 2026-12-19 07:49 -05:00 · tarea 5 · verde · caducada · `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar (0.148209ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.128958ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.162917ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.218417ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.0335ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.037208ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.118084ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.177625ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.261625ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.536833ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (93.177666ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.923834ms)
      ℹ tests 24
      ℹ suites 0
      ℹ pass 24
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 321.127375
- 2026-12-19 07:49 -05:00 · tarea 6 · verde · caducada · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (0.880792ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.725833ms)
      ✔ tool_view: crea preferencias privadas (0.746416ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.257209ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.926459ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.591416ms)
      ✔ single-tag byte-exact snapshot ignores working tree (136.075042ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (290.371917ms)
      ℹ tests 166
      ℹ suites 0
      ℹ pass 165
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1737.950042
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	5.623s
      ok  	pi-gomemory/pkg/installer	75.281s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-19 07:50 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (1.982417ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.270583ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.253ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 92.634542
- 2026-12-19 07:50 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (2.000916ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.261666ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (31.98925ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.79825ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.904583ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.343125ms)
      ℹ tests 6
      ℹ suites 0
      ℹ pass 6
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 316.314708
- 2026-12-19 07:50 -05:00 · tarea 3 · falló · caducada · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/gomemory-publish.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts` (salida 1)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.714791ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.080458ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.481417ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.305208ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 92.137
      0
- 2026-12-19 07:50 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts` (salida 0)
      ✔ T1: classifyPublishCommand detecta commit, push, pr_mr, ci y release (1.067292ms)
      ✔ T1: classifyPublishCommand ignora comandos Git de solo lectura y comandos ajenos (0.069625ms)
      ✔ T1: detectRemoteProvider identifica GitHub y GitLab en SSH y HTTPS (0.170916ms)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.1195ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.073208ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.377375ms)
      ✔ T3: tracker registra pasos en curso/terminados y renderPublishPanel muestra barra ━─, spinner y duración (0.452458ms)
      ✔ T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error (0.172042ms)
      ✔ T7: alineación tabular de pasos, cabecera responsive en terminales estrechas y pista keyboard-first (0.506834ms)
      ✔ T7: reducedMotion / TERM=dumb usa glifo estático en lugar de spinner animado (0.10525ms)
      ℹ tests 10
      ℹ suites 0
      ℹ pass 10
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 95.994625
- 2026-12-19 07:50 -05:00 · tarea 5 · verde · caducada · `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar (0.154916ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.14575ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.169209ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.233125ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.025625ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.040333ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.092208ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.1545ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.229583ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (90.864791ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.834667ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.350625ms)
      ℹ tests 24
      ℹ suites 0
      ℹ pass 24
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 317.013458
- 2026-12-19 07:50 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/lib/publish-remote.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts extensions/lib/publish-remote.ts` (salida 0)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.709583ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.088625ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.493167ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.306875ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 112.450334
      4
- 2026-12-19 07:51 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (1.898709ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.204666ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.242125ms)
      ℹ tests 3
      ℹ suites 0
      ℹ pass 3
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 93.800208
- 2026-12-19 07:51 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (2.055542ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.264667ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.145166ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (93.156875ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.854125ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.478166ms)
      ℹ tests 6
      ℹ suites 0
      ℹ pass 6
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 316.921083
- 2026-12-19 07:51 -05:00 · tarea 3 · verde · caducada · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/lib/publish-remote.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts extensions/lib/publish-remote.ts` (salida 0)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.705958ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.097167ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.508084ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.342041ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 95.931125
      4
- 2026-12-19 07:51 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts` (salida 0)
      ✔ T1: classifyPublishCommand detecta commit, push, pr_mr, ci y release (1.085375ms)
      ✔ T1: classifyPublishCommand ignora comandos Git de solo lectura y comandos ajenos (0.062042ms)
      ✔ T1: detectRemoteProvider identifica GitHub y GitLab en SSH y HTTPS (0.166875ms)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.115958ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.076959ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.374166ms)
      ✔ T3: tracker registra pasos en curso/terminados y renderPublishPanel muestra barra ━─, spinner y duración (0.445042ms)
      ✔ T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error (0.170583ms)
      ✔ T7: alineación tabular de pasos, cabecera responsive en terminales estrechas y pista keyboard-first (0.56875ms)
      ✔ T7: reducedMotion / TERM=dumb usa glifo estático en lugar de spinner animado (0.131125ms)
      ℹ tests 10
      ℹ suites 0
      ℹ pass 10
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.278167
- 2026-12-19 07:51 -05:00 · tarea 5 · verde · caducada · `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ H-02: paintPublishRows sanea secuencias ANSI, OSC y BEL de salida externa antes de renderizar (0.146791ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.147959ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.174625ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.221833ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.025375ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.040709ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.910708ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.158458ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.359375ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (91.952084ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.645542ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.345458ms)
      ℹ tests 24
      ℹ suites 0
      ℹ pass 24
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 320.114
- 2026-12-19 07:51 -05:00 · tarea 6 · verde · caducada · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (0.837708ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.555167ms)
      ✔ tool_view: crea preferencias privadas (0.755166ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.219541ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.823833ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.45975ms)
      ✔ single-tag byte-exact snapshot ignores working tree (129.907542ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (230.81275ms)
      ℹ tests 166
      ℹ suites 0
      ℹ pass 165
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1798.745375
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	(cached)
      ok  	pi-gomemory/pkg/installer	(cached)
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-19 08:06 -05:00 · tarea 7 · rojo observado · caducada · `node --test --test-name-pattern="^(HCD-140 C-002|auto-cierre)" tests/gomemory-publish.test.mjs` (salida 1)
      ℹ duration_ms 295.245542
      ✖ failing tests:
      test at tests/gomemory-publish.test.mjs:867:1
      ✖ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (1.304167ms)
        AssertionError [ERR_ASSERTION]: el panel debe montarse sin esperar a la consulta remota (C-001)
        false !== true
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:906:9)
            at async Test.run (node:internal/test_runner/test:1454:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-19 08:06 -05:00 · tarea 7 · verde · vigente · `node --test --test-name-pattern="^(HCD-140 C-002|auto-cierre)" tests/gomemory-publish.test.mjs` (salida 0)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (93.623791ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.707792ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.560958ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (0.676458ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 283.667958
- 2026-12-19 08:06 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern="^(HCD-140|R2-H01|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'callIdOf|seqCounter|input\?\.command|inFlight\.size !== 1' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (2.529917ms)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.275ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.241584ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (0.873667ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 95.116
- 2026-12-19 08:06 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern="^(auto-cierre|H-04|H-08|T4)" tests/gomemory-publish.test.mjs && ! grep -nE 'pendingCtx|pollCtx|autoCloseCtx|let pinned|let visible' extensions/gomemory-publish.ts` (salida 0)
      ✔ T4: extensión Pi activa el panel automáticamente con git push, registra /publish y /release, colapsa y limpia en shutdown (1.987042ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.26525ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.49875ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (91.637917ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (91.7685ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.425042ms)
      ℹ tests 6
      ℹ suites 0
      ℹ pass 6
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 312.895
- 2026-12-19 08:06 -05:00 · tarea 3 · verde · vigente · `node --test --test-name-pattern="^(T2|H-01)" tests/gomemory-publish.test.mjs && grep -c 'PrSnapshot' extensions/lib/publish-remote.ts && ! grep -nE 'base\.prTitle|base\.prNumber = (pr|mr)\.' extensions/gomemory-publish.ts extensions/lib/publish-remote.ts` (salida 0)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (1.023625ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.087042ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.523917ms)
      ✔ H-01: error de CLI no clasificado marca degraded=true y muestra línea ◇ en el panel (0.333791ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.939167
      4
- 2026-12-19 08:06 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern="^(T1|T2|T3|T7)" tests/gomemory-publish.test.mjs && ! grep -nE 'STEP_PRIORITY|passed:|checkedAt: 0|export type ExecResult' extensions/gomemory-publish.ts` (salida 0)
      ✔ T1: classifyPublishCommand detecta commit, push, pr_mr, ci y release (1.078542ms)
      ✔ T1: classifyPublishCommand ignora comandos Git de solo lectura y comandos ajenos (0.077958ms)
      ✔ T1: detectRemoteProvider identifica GitHub y GitLab en SSH y HTTPS (0.177625ms)
      ✔ T2: parseGitHubPrView agrega PR y checks (CheckRun + StatusContext) (0.126417ms)
      ✔ T2: parseGitLabMrView parsea MR y head_pipeline de GitLab (0.079834ms)
      ✔ T2: fetchRemotePublishStatus degrada sin error si gh o glab faltan o no tienen sesión (0.380166ms)
      ✔ T3: tracker registra pasos en curso/terminados y renderPublishPanel muestra barra ━─, spinner y duración (0.456ms)
      ✔ T3: renderPublishPanel soporta modo colapsado al terminar y muestra aviso degradado sin error (0.175917ms)
      ✔ T7: alineación tabular de pasos, cabecera responsive en terminales estrechas y pista keyboard-first (0.51825ms)
      ✔ T7: reducedMotion / TERM=dumb usa glifo estático en lugar de spinner animado (0.094791ms)
      ℹ tests 10
      ℹ suites 0
      ℹ pass 10
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 100.756959
- 2026-12-19 08:06 -05:00 · tarea 5 · verde · vigente · `test $(wc -l < extensions/gomemory-publish.ts) -lt 1000 && go test ./pkg/installer -run '^TestHCD140' && node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.139375ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.174041ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.229333ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.023792ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.036334ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (31.625ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.154417ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.236625ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.262166ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (91.517ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.637ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (0.87825ms)
      ℹ tests 25
      ℹ suites 0
      ℹ pass 25
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 321.552875
- 2026-12-19 08:06 -05:00 · tarea 6 · verde · vigente · `node --test tests/*.test.mjs && go vet ./... && go test -race ./... && git diff --check` (salida 0)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.13575ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.894084ms)
      ✔ tool_view: crea preferencias privadas (0.980709ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.633833ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.716333ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.423209ms)
      ✔ single-tag byte-exact snapshot ignores working tree (155.082959ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (236.312291ms)
      ℹ tests 167
      ℹ suites 0
      ℹ pass 166
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1729.266084
      ?   	pi-gomemory	[no test files]
      ok  	pi-gomemory/internal/cli	5.174s
      ok  	pi-gomemory/pkg/installer	78.103s
      ok  	pi-gomemory/pkg/tui	(cached)

## Siguiente
Cerrada con aprobación sobre la revisión 60c2379468ce.
