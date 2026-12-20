# Ignorar consultas de solo lectura de release/tag y mostrar el error real en /publish

ID: HCD-148
Tipo: fix
Carril: fast
Motivo: fix con reproducción clara, sin decisiones abiertas

## Intención
Evitar falsos errores de Release en /publish por consultas de solo lectura (gh/glab release view y git tag de lectura) y mostrar el mensaje real de error en lugar de 'Command exited with code N'.

## Reproducción
1. Al publicar o integrar un PR en Pi, el agente ejecuta consultas de solo lectura como `gh release view vX.Y.Z` o `git tag --list` / `git tag --sort=-v:refname` (por ejemplo, para comprobar si ya existe una release o tag).
2. `classifyPublishCommand` clasifica `gh release view`, `glab release view` y `git tag --list` (la regex `/\s-(?:l|--list)\b/` busca `---list`) como paso `release`.
3. Cuando la consulta devuelve código `1` (p. ej. `release not found`), Pi añade `Command exited with code 1` al final de la salida; `summarizeOutput` toma siempre la última línea, dejando el panel `/publish` bloqueado en error con `× Release · Command exited with code 1` y `3/4 · 75 %` sin autocierre.

## Alcance
Incluido: `extensions/lib/publish-classify.ts` (excluir `gh/glab release view` y flags de solo lectura de `git tag`), `extensions/gomemory-publish.ts` (omitir el pie `Command exited with code N` al resumir errores cuando hay mensaje previo) y pruebas de regresión en `tests/gomemory-publish.test.mjs`.
Excluido: cambios en la clasificación de `gh pr view`/`glab mr view` (cubierta por HCD-140 C-002), en el cliente remoto `publish-remote.ts` o en otras extensiones.

## ¿Qué pasa si no lo hacemos?
Cualquier consulta de solo lectura sobre releases o tags que devuelva código 1 (como comprobar que una release aún no existe) ensucia el panel `/publish` con un falso error `× Release · Command exited with code 1`, deja la barra incompleta e impide el autocierre; además, en fallos reales de cualquier paso se oculta el mensaje real del error.

## Alternativa más barata
Solo quitar `view` de `gh release` sin arreglar `git tag --list`/flags de lectura ni `summarizeOutput`, pero dejaría vivo el bug de la regex `---list` y seguiría ocultando la causa real en cualquier fallo de `bash`.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. `classifyPublishCommand` ignora `gh/glab release view` y variantes de solo lectura de `git tag`, manteniendo operaciones mutantes de release y tag → `node --test --test-name-pattern "HCD-148 clasificador" tests/gomemory-publish.test.mjs`
- [x] 2. `summarizeOutput` omite el pie genérico `Command exited with code N` cuando existe un mensaje de error previo y conserva la causa real → `node --test --test-name-pattern "HCD-148 resumen" tests/gomemory-publish.test.mjs`
- [x] 3. Suite completa de `/publish` en verde sin regresiones → `node --test tests/gomemory-publish.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-20 07:04 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-148 clasificador' tests/gomemory-publish.test.mjs` (salida 1)
        + {
        +   label: 'gh release view',
        +   providerHint: 'github',
        +   step: 'release'
        + }
        - null
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:63:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: { step: 'release', providerHint: 'github', label: 'gh release view' },
          expected: null,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-20 07:04 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-148 resumen' tests/gomemory-publish.test.mjs` (salida 1)
      test at tests/gomemory-publish.test.mjs:86:1
      ✖ HCD-148 resumen: muestra el error real antes de 'Command exited with code N' (2.335125ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        + actual - expected
        + 'Command exited with code 1'
        - 'GraphQL: Tag name already exists'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-publish.test.mjs:97:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 'Command exited with code 1',
          expected: 'GraphQL: Tag name already exists',
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-20 07:05 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-148 clasificador' tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-148 clasificador: ignora consultas de solo lectura de release y git tag, mantiene mutaciones (2.939917ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 181.422042
- 2026-12-20 07:05 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern 'HCD-148 resumen' tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-148 resumen: muestra el error real antes de 'Command exited with code N' (2.285ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 167.454709
- 2026-12-20 07:05 -05:00 · tarea 3 · verde · caducada · `node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.193125ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.166875ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.36225ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.036666ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.062167ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.480208ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.159167ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.379958ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.964834ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.720208ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.899ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (1.766917ms)
      ℹ tests 48
      ℹ suites 0
      ℹ pass 47
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 441.717333
- 2026-12-20 07:09 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern 'HCD-148 clasificador' tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-148 clasificador: ignora consultas de solo lectura de release y git tag, mantiene mutaciones (2.5395ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 180.377083
- 2026-12-20 07:09 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern 'HCD-148 resumen' tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-148 resumen: muestra el error real antes de 'Command exited with code N' (2.426625ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 177.481917
- 2026-12-20 07:09 -05:00 · tarea 3 · verde · vigente · `node --test tests/gomemory-publish.test.mjs` (salida 0)
      ✔ HCD-140: tool_execution_end con toolCallId desconocido no cierra ningún paso (0.2065ms)
      ✔ H-04: session_shutdown y session_start reinician tracker y visible sin arrastrar pasos previos (0.170792ms)
      ✔ H-05: paintPublishRows aplica exactamente sidebarSurface.taskBg del tema con paintSurface (0.389375ms)
      ✔ H-06: detectRemoteProvider rechaza hosts con subcadena github/gitlab fuera del dominio oficial (0.05075ms)
      ✔ H-07: recordCommandStart limpia detail previo al re-ejecutar el mismo paso (0.065334ms)
      ✔ H-08: refreshRemote coalescido usa queueMicrotask y no encadena await recursivo en finally (32.338125ms)
      ✔ H-09: stub de truncateToWidth trunca por ancho real y sanitizeTerminalText sanea en producción (0.192458ms)
      ✔ R2-H01: recordCommandFinish descarta tool_execution_end ajeno con dos pasos en vuelo y solo cierra por id correcto (0.399166ms)
      ✔ auto-cierre: desmonta el panel tras terminar la ceremonia y agent_end, y reinicia en la siguiente ceremonia (92.907792ms)
      ✔ auto-cierre: mantiene el panel abierto si hubo error o si la persona lo fijó con /publish (92.9795ms)
      ✔ auto-cierre: si empieza un nuevo turno mientras corre la cuenta regresiva, cierra de inmediato (0.572125ms)
      ✔ HCD-140 C-002: /publish expand sin estado remoto real consulta el remoto y monta el panel antes de que responda (1.088459ms)
      ℹ tests 48
      ℹ suites 0
      ℹ pass 47
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 431.055083

## Siguiente
Cerrada con aprobación sobre la revisión f6c97c404f90.

## Fusión
work_revision: f6c97c404f90
Huella: constitution_revision b1ba8bb4d6a2 · playbook_revision 8bda95f63d4c
Resultado: sin hallazgos
- Señales de vía rápida: ningún archivo de producción cruza 1000 líneas (`extensions/gomemory-publish.ts`: 733, `extensions/lib/publish-classify.ts`: 171), `mem hcd impact --cycles` (`coverage: complete`) reporta `0` ciclos, y el diff de producción suma +13/-6 líneas.
- Bloqueos presuntos revisados a petición explícita: sin capas passthrough, sin casts/aserciones que oculten invariantes, sin lógica duplicada ni fuera de su hogar canónico (`publish-classify.ts` para clasificación, `gomemory-publish.ts` para resumen de salida), sin cambios de estado multipaso ni complejidad redistribuida.
