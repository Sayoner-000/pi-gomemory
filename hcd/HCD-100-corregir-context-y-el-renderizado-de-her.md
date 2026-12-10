# Corregir /context y el renderizado de herramientas en Pi 1.9

ID: HCD-100
Tipo: fix
Carril: fast
Motivo: Tres fallos reproducidos en Pi 1.9.0 con alcance acotado y sin decisiones de producto abiertas

## Intención
Restaurar el panel /context, los diffs de edit/write y la presentación nativa de imágenes de herramientas en Pi 1.9.0.

## Reproducción
`node --test tests/gomemory-render-integration.test.mjs` compila el binario real y comprueba el panel de contexto, el diff de escritura, el diff de un `edit` con varios bloques y la delegación de imágenes al renderizador original. En Pi 1.9.0 `pi.exec` no conecta stdin, `edit` envía `edits[]` y el parche compacto no muestra contenido no textual; revisión previa registrada en la memoria 854.

## Alcance
Incluido: enviar JSON por stdin a los renderizadores Go de `/context` y `write`, mostrar el diff real de `edit`, conservar el renderizado nativo de imágenes y cubrir las tres regresiones. HCD-098 introdujo el puente Go y HCD-099 su integración en el avance compacto; se conserva el diseño visual y se usa el diff de Pi para no reconstruir cambios disjuntos.
Excluido: cambios en los archivos instalados de Pi, reinstalación de plugins, cambios al protocolo del binario Go y publicación.

## ¿Qué pasa si no lo hacemos?
`/context` solo muestra el respaldo textual, los diffs no aparecen y las imágenes dejan de verse en la salida de herramientas.

## Alternativa más barata
Desactivar el parche dejaría visibles las imágenes y el diff nativo de `edit`, pero no recuperaría el panel de contexto ni el diff de `write`.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → `node --test tests/gomemory-render-integration.test.mjs`
- [x] 2. Verificar la regresión completa Go y Node (no requiere rojo propio) → `go build ./... && go vet ./... && go test -race ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 07:06 -05:00 · tarea 1 · rojo observado · caducada · `node --test tests/gomemory-render-integration.test.mjs` (salida 1)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
        + actual - expected
          [
        +   ' \x1B[38;2;106;224;156m●\x1B[0m \x1B[1;38;2;229;244;255mRead\x1B[0m',
        +   '   \x1B[38;2;83;100;126m↳\x1B[0m \x1B[38;2;145;169;197m1 líneas\x1B[0m'
        -   'imagen nativa 80'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-render-integration.test.mjs:108:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' \x1B[38;2;106;224;156m●\x1B[0m \x1B[1;38;2;229;244;255mRead\x1B[0m', '   \x1B[38;2;83;100;126m↳\x1B[0m \x1B[38;2;145;169;197m1 líneas\x1B[0m' ],
          expected: [ 'imagen nativa 80' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 07:08 -05:00 · tarea 1 · verde · caducada · `node --test tests/gomemory-render-integration.test.mjs` (salida 0)
      ✔ HCD-100: /context abre y cierra un overlay con la salida del binario Go (468.9655ms)
      ✔ HCD-100: /context notifica en texto cuando no encuentra el binario (0.8405ms)
      ✔ HCD-100: write guarda el diff renderizado por el binario Go y lo reutiliza (5.600417ms)
      ✔ HCD-100: edit conserva los dos bloques y sus posiciones reales (0.35725ms)
      ✔ HCD-100: el resultado de imagen se delega al componente original (0.17375ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1597.879709
- 2026-12-10 07:08 -05:00 · tarea 2 · falló · caducada · `go build ./... && go vet ./... && go test -race ./... && node --test tests/*.test.mjs` (salida 1)
      test at tests/gomemory-banner.test.mjs:13:1
      ✖ la tarjeta mantiene el marco alineado, conserva los conteos y cede espacio en terminal estrecha (4.029208ms)
        AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
          assert.ok(colored[0].includes(`38;2;${rgb("dim")}m`))
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-banner.test.mjs:29:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-10 07:31 -05:00 · tarea 2 · verde · vigente · `go build ./... && go vet ./... && go test -race ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (16.832375ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.768459ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.415834ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.066792ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.035208ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.733208ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.124958ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.044208ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.664834ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1035.631791ms)
      ✔ single-tag byte-exact snapshot ignores working tree (154.976959ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (247.508ms)
      ℹ tests 71
      ℹ suites 0
      ℹ pass 71
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1351.38775
- 2026-12-10 07:33 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-render-integration.test.mjs` (salida 0)
      ✔ HCD-100: /context abre y cierra un overlay con la salida del binario Go (212.374875ms)
      ✔ HCD-100: /context notifica en texto cuando no encuentra el binario (1.0575ms)
      ✔ HCD-100: write guarda el diff renderizado por el binario Go y lo reutiliza (7.249875ms)
      ✔ HCD-100: edit conserva los dos bloques y sus posiciones reales (0.594667ms)
      ✔ HCD-100: el resultado de imagen se delega al componente original (0.28725ms)
      ℹ tests 5
      ℹ suites 0
      ℹ pass 5
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 609.435667

## Siguiente
Cerrada con aprobación sobre la revisión f8abc671d501.
