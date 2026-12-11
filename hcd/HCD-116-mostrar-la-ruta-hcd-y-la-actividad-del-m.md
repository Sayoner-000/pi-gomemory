# Mostrar la ruta HCD y la actividad del modelo en el pie de Pi

ID: HCD-116
Tipo: evolution
Carril: fast
Motivo: Cambio visual acotado, con alcance ya elegido y sin cambios de protocolo

## Intención
Mostrar en el pie todas las etapas del carril HCD activo y una cápsula separada para la actividad observable del modelo; mantener el paso activo visible a ancho estrecho, sin modificar el protocolo.


## Alcance
Incluido: ruta HCD en el pie existente de Pi, visualmente coherente con HCD-111. Distingue etapas previas, activa y posteriores mediante texto y glifos, con el carril y etapa que publica el motor. Una aclaración de Vía rápida aparece cuando está activa; un retroceso refleja la etapa del motor sin deducir progreso de actividad del agente. Una cápsula independiente informa actividad observable de Pi; ambas se abrevían en ancho estrecho priorizando la etapa activa. Sin unidad activa no hay ruta. Verificar en Pi real el redimensionado, el avance/retroceso y el funcionamiento del pie.
Ajuste tras prueba manual: usar `/hcd` como inicio visual y los nombres del motor (`define`, `clarify`, `approve`, `slice`, `tasks`, `implement`, `verify`, `close`) en las cápsulas del carril efectivo, con flechas y estados distinguibles. Añadir margen lateral y separar visualmente el progreso de las métricas; separar también la fila `mem` de la fila del proyecto con una línea vacía cuando el panel tenga altura suficiente.
Excluido: cambiar el motor HCD, persistir progreso sintético, mostrar inferencia no observable, alterar el panel /tasks o los controles del editor. HCD-111 se amplía sin reemplazar los indicadores existentes.

## ¿Qué pasa si no lo hacemos?
El pie solo enseña una etapa aislada y no distingue con claridad cuándo el agente ejecuta una herramienta sin que avance HCD.

## Alternativa más barata
Conservar el indicador de etapa y consultar el panel /tasks y el indicador de actividad actual por separado. No proporciona la ruta completa en el pie.

Normas: Constitución §10 y §21 (pruebas y verificación); Playbook HCD-TDD-01 y HCD-EVIDENCE-01.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Publicar el carril y renderizar la ruta HCD en `extensions/gomemory-status.ts` y `extensions/gomemory-tasks.ts` → `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs`
- [x] 2. Renderizar la actividad separada con eventos reales de Pi en `extensions/gomemory-status.ts` → `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs`
- [x] 3. Validar el pie en Pi 1.9.1 con `tests/fixtures/hcd116-pi-smoke.ts` → observación del cliente real aislado a dos anchos, con transiciones HCD y de actividad independientes. Sin rojo propio: comprobación de integración.
- [x] 4. Regresión de TUI y Go en `extensions/` y `pkg/installer/` → `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (regresión final, sin rojo propio).

- [x] 5. Dar margen al pie y mostrar `/hcd` y los identificadores exactos del carril en `extensions/gomemory-status.ts` → `node --test --test-name-pattern='ajuste visual HCD' tests/gomemory-hcd116-footer.test.mjs`

- [x] 6. Separar las filas de `mem` y proyecto en `extensions/gomemory-status.ts` sin restar espacio en paneles bajos → `node --test --test-name-pattern='margen entre mem y proyecto' tests/gomemory-hcd116-footer.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-11 10:44 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
          lane: 'fast'
          stage: 'define'
        actual:
          unitId: 'HCD-116'
          stage: 'define'
        operator: 'deepStrictEqual'
        stack: |-
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory-hcd-footer/tests/gomemory-hcd116-footer.test.mjs:50:10)
          async Test.run (node:internal/test_runner/test:1054:7)
          async Test.processPendingSubtests (node:internal/test_runner/test:744:7)
        ...
      1..2
      # tests 2
      # suites 0
      # pass 0
      # fail 2
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 201.724155
- 2026-12-11 10:45 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ok 1 - ruta HCD: carril, avance, retroceso y ancho
        ---
        duration_ms: 17.945651
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 2 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.489503
        type: 'test'
        ...
      1..2
      # tests 2
      # suites 0
      # pass 2
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 190.702275
- 2026-12-11 10:46 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
        failureType: 'testCodeFailure'
        error: 'status.observeModelActivity is not a function'
        code: 'ERR_TEST_FAILURE'
        name: 'TypeError'
        stack: |-
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory-hcd-footer/tests/gomemory-hcd116-footer.test.mjs:30:9)
          Test.runInAsyncScope (node:async_hooks:214:14)
          Test.run (node:internal/test_runner/test:1047:25)
          Test.start (node:internal/test_runner/test:944:17)
          startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 169.610581
- 2026-12-11 10:46 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: actividad del modelo: streaming, herramientas paralelas, fin y ancho
      ok 1 - actividad del modelo: streaming, herramientas paralelas, fin y ancho
        ---
        duration_ms: 19.455021
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 191.864099
- 2026-12-11 10:48 -05:00 · tarea 3 · manual · caducada
      Pi 1.9.1 real bajo tmux con HOME temporal y proveedor local determinista offline. A 132 columnas, la ruta completa de 8 pasos pasó de Implementar a Verificar y volvió a Implementar al cambiar el estado de la unidad de prueba. Un turno real mostró Modelo: Razonando sin mover la etapa. En la misma ejecución, a 38 columnas se vio … › ● Implementar › … · M: Herr.; al terminar el turno desapareció solo la actividad. Al retirar la unidad del fixture desapareció la ruta y el editor aceptó texto visible. El lector del motor real se cubre por separado con el contrato de mem hcd show en el test Node.
- 2026-12-11 10:48 -05:00 · tarea 4 · falló · caducada · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (salida 1)
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/tmp/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean3012490635/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestHCD048H05TasksConcurrentToggle (0.15s)
          hcd048_test.go:136: node falló: exit status 13
              Warning: Detected unsettled top-level await at file:///tmp/TestHCD048H05TasksConcurrentToggle3265714247/001/test.mjs:42
              await Promise.all([bg, toggle]);
              ^
      FAIL
      FAIL	pi-gomemory/pkg/installer	188.426s
      ok  	pi-gomemory/pkg/tui	0.003s
      FAIL
- 2026-12-11 10:51 -05:00 · tarea 4 · verde · caducada · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (salida 0)
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 12 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.145872
        type: 'test'
        ...
      1..12
      # tests 12
      # suites 0
      # pass 12
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 223.53702
      ok  	pi-gomemory	2.624s
      ok  	pi-gomemory/pkg/installer	189.861s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 10:55 -05:00 · tarea 3 · manual · caducada
      Pi 1.9.1 real bajo tmux: con proveedor local determinista y unidad de prueba, a 132 columnas la ruta completa de 8 pasos pasó de Implementar a Verificar y volvió a Implementar. Un turno mostró Razonando sin mover la etapa; a 38 columnas se vio … › ● Implementar › … · M: Herr. Tras el turno desapareció la actividad y al retirar la unidad desapareció la ruta sin interceptar el editor. En una segunda sesión con los dos archivos finales y el motor mem real de este worktree, a 94 columnas se mostró HCD-116 en Verificar; /tasks ocultó el panel y la ruta siguió visible.
- 2026-12-11 10:55 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ok 1 - ruta HCD: carril, avance, retroceso y ancho
        ---
        duration_ms: 18.167733
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 2 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.398073
        type: 'test'
        ...
      1..2
      # tests 2
      # suites 0
      # pass 2
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 195.362888
- 2026-12-11 10:55 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: actividad del modelo: streaming, herramientas paralelas, fin y ancho
      ok 1 - actividad del modelo: streaming, herramientas paralelas, fin y ancho
        ---
        duration_ms: 17.0354
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 183.415861
- 2026-12-11 11:09 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern='ajuste visual HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
          8: '● close'
        actual:
          0: '● Cerrar'
        operator: 'deepStrictEqual'
        stack: |-
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory-hcd-footer/tests/gomemory-hcd116-footer.test.mjs:81:9)
          Test.runInAsyncScope (node:async_hooks:214:14)
          Test.run (node:internal/test_runner/test:1047:25)
          Test.start (node:internal/test_runner/test:944:17)
          startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 282.979016
- 2026-12-11 11:09 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern='ajuste visual HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable
      ok 1 - ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable
        ---
        duration_ms: 22.666953
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 230.847298
- 2026-12-11 11:10 -05:00 · tarea 3 · manual · caducada
      Pi 1.9.1 en tmux: captura ANSI del carril completo con fixture a 132×40 confirmó 9 cápsulas (/hcd + 8 etapas) y del carril rápido con mem hcd show real a 110×36 confirmó 6 (/hcd + 5 etapas). Ambos presentaron margen lateral y una línea vacía antes de métricas. El completo avanzó de implement a verify y retrocedió a implement. En 38×24 la separación vertical se omitió y durante una herramienta apareció ● implement · M: Herr. sin perder el estado activo. El carril y estado provienen del motor, no de la actividad del modelo.
- 2026-12-11 11:10 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ok 1 - ruta HCD: carril, avance, retroceso y ancho
        ---
        duration_ms: 19.748589
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 2 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.449881
        type: 'test'
        ...
      1..2
      # tests 2
      # suites 0
      # pass 2
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 232.188831
- 2026-12-11 11:10 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: actividad del modelo: streaming, herramientas paralelas, fin y ancho
      ok 1 - actividad del modelo: streaming, herramientas paralelas, fin y ancho
        ---
        duration_ms: 26.165499
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 248.76325
- 2026-12-11 11:10 -05:00 · tarea 4 · falló · caducada · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (salida 1)
      7;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/tmp/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean1880937541/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      --- FAIL: TestRound3DoctorDescendant (15.01s)
          acradm_round3_test.go:150: doctor exceeded safe budget 15s (elapsed=15.006360088s): signal: killed output="entered synthetic probe\n"
      FAIL
      FAIL	pi-gomemory/pkg/installer	216.894s
      ok  	pi-gomemory/pkg/tui	(cached)
      FAIL
- 2026-12-11 11:14 -05:00 · tarea 4 · verde · caducada · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (salida 0)
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 13 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.069921
        type: 'test'
        ...
      1..13
      # tests 13
      # suites 0
      # pass 13
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 262.259342
      ok  	pi-gomemory	(cached)
      ok  	pi-gomemory/pkg/installer	215.583s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 11:21 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern='margen entre mem y proyecto' tests/gomemory-hcd116-footer.test.mjs` (salida 1)
        error: 'status.layoutFooterRows is not a function'
        code: 'ERR_TEST_FAILURE'
        name: 'TypeError'
        stack: |-
          render (file:///home/admindocker/data/pi-gomemory-hcd-footer/tests/gomemory-hcd116-footer.test.mjs:92:17)
          TestContext.<anonymous> (file:///home/admindocker/data/pi-gomemory-hcd-footer/tests/gomemory-hcd116-footer.test.mjs:94:19)
          Test.runInAsyncScope (node:async_hooks:214:14)
          Test.run (node:internal/test_runner/test:1047:25)
          Test.start (node:internal/test_runner/test:944:17)
          startSubtestAfterBootstrap (node:internal/test_runner/harness:296:17)
        ...
      1..1
      # tests 1
      # suites 0
      # pass 0
      # fail 1
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 204.929332
- 2026-12-11 11:21 -05:00 · tarea 6 · verde · vigente · `node --test --test-name-pattern='margen entre mem y proyecto' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: margen entre mem y proyecto: una fila vacía solo con altura suficiente
      ok 1 - margen entre mem y proyecto: una fila vacía solo con altura suficiente
        ---
        duration_ms: 1.192958
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 208.424989
- 2026-12-11 11:21 -05:00 · tarea 3 · manual · vigente
      Se conserva la observación anterior de los dos carriles y actividad (no se cambió su renderizador). En Pi 1.9.1 real con glifos Nerd, motor HCD y worktree actual, a 110×34 `mem` y ` pi-gomemory-hcd-footer` quedaron separados por exactamente una fila vacía; al reducir la altura a 24, ambas filas siguieron visibles sin la separación.
- 2026-12-11 11:22 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern='ruta HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      ok 1 - ruta HCD: carril, avance, retroceso y ancho
        ---
        duration_ms: 16.180151
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 2 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.558669
        type: 'test'
        ...
      1..2
      # tests 2
      # suites 0
      # pass 2
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 231.701041
- 2026-12-11 11:22 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern='actividad del modelo' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: actividad del modelo: streaming, herramientas paralelas, fin y ancho
      ok 1 - actividad del modelo: streaming, herramientas paralelas, fin y ancho
        ---
        duration_ms: 20.623388
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 232.106424
- 2026-12-11 11:22 -05:00 · tarea 4 · verde · vigente · `node --test tests/gomemory-hcd116-footer.test.mjs tests/gomemory-hcd112-tools.test.mjs && go vet ./... && go test ./...` (salida 0)
        type: 'test'
        ...
      # Subtest: ruta HCD: recibe cambios del motor con el panel de tareas oculto
      ok 14 - ruta HCD: recibe cambios del motor con el panel de tareas oculto
        ---
        duration_ms: 1.008819
        type: 'test'
        ...
      1..14
      # tests 14
      # suites 0
      # pass 14
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 266.777696
      ok  	pi-gomemory	2.637s
      ok  	pi-gomemory/pkg/installer	201.900s
      ok  	pi-gomemory/pkg/tui	(cached)
- 2026-12-11 11:25 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern='ajuste visual HCD' tests/gomemory-hcd116-footer.test.mjs` (salida 0)
      TAP version 13
      # Subtest: ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable
      ok 1 - ajuste visual HCD: cápsulas separadas, nombres del motor y margen adaptable
        ---
        duration_ms: 21.504832
        type: 'test'
        ...
      1..1
      # tests 1
      # suites 0
      # pass 1
      # fail 0
      # cancelled 0
      # skipped 0
      # todo 0
      # duration_ms 217.498374

## Siguiente
Cerrada con aprobación sobre la revisión eb5d9840b3ff.
