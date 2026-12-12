# Unificar las cápsulas del pie y simplificar el progreso compacto de Pi

ID: HCD-111
Tipo: evolution
Carril: fast
Motivo: Evolución visual acotada: ya se eligieron las cápsulas selectivas; se conservan la estructura, los controles y el comportamiento

## Intención
Alinear el pie real y la vista previa de temas con cápsulas para mem, HCD y PLAN, y recuperar la sobriedad de v1.40.x en el progreso compacto, usando agy-gomemory y pi-open-tui como referencias visuales.


## Alcance
Incluido: cápsulas selectivas para `mem`, `HCD` y `PLAN` en el pie real y en la vista previa de temas; simplificación visual del progreso compacto de herramientas y razonamiento; contraste, variantes con y sin Nerd Font y comprobación en Pi real.
Excluido: instalar, integrar o copiar código de `pi-open-tui` o de `agy-gomemory`; volver atrás de versión; cambiar las dos filas del pie, las métricas, los contratos de eventos, las preferencias persistentes o los atajos de expansión; rediseñar el editor, `/sidebar`, `/context` o `/tasks`.

## ¿Qué pasa si no lo hacemos?
No se pierde funcionalidad. El selector sigue mostrando cápsulas que no aparecen en el pie real, y la presentación del progreso compacto puede ocupar más espacio visual del necesario.

## Alternativa más barata
Retirar las cápsulas del selector y dejar el progreso como está eliminaría parte de la discrepancia sin tocar el pie. Se descarta porque perdería la identidad visual selectiva elegida. No se necesita instalar otra extensión para adoptar la jerarquía de la referencia.

## Referencias y mapa de impacto
- `agy-gomemory/DESIGN.md`: cápsulas por rol, remates Powerline opcionales y pérdida progresiva de detalle en anchos estrechos. Se mantiene la distribución de dos filas acordada en HCD-097, además de caché, cuota de contexto, coste, modelo, rama y demás estados ya presentes según el ancho.
- [`pi-open-tui`, vista Compact](https://pi.dev/packages/pi-open-tui?name=tui): la documentación muestra un encabezado de llamada y un resumen subordinado, con duración o contador cuando aportan información. Es referencia de jerarquía y densidad, no un contrato de colores, atajos o dependencias.
- `v1.40.0` y HCD-098 a HCD-101 son la referencia histórica: avances breves, glifos que distinguen estados y detalles bajo demanda. Conservar también los controles y fallbacks del pulido posterior, incluido HCD-104, y la ausencia de solapamientos de HCD-110.
- Pie real: `setupFooter` → `renderFooterLine1` y `renderFooterLine2` en `extensions/gomemory-status.ts`. Vista previa: selector `selectPalette` → `RenderPiPreview` en `pkg/installer/wizard_preview.go`; ahí ya existe `Chip`/`PowerlineChip`, pero el pie real no pinta esos fondos.
- Progreso compacto: `renderThinkingProgressLines` en `extensions/gomemory-status.ts` y `installToolProgressPatch` → `formatToolProgressLines` en `extensions/gomemory-diff.ts`. Preservar el render nativo de imágenes, los renderizadores propios y los diffs auténticos. CodeGraph estricto al día (225 archivos, sin cambios pendientes); la composición ANSI, la fuente activa y el ancho efectivo se comprueban en ejecución.

## Resultado observable
- El pie real y la vista previa comparten jerarquía y roles de tema: cápsulas solo para marca `mem`, HCD activo y PLAN cuando corresponda. El resto conserva tratamiento de texto. Sin Nerd Font, las cápsulas mantienen su fondo sin caracteres Powerline; el texto legible sobre el fondo de cada cápsula alcanza 4,5:1. No hay recortes de ANSI ni desbordes en terminal estrecha.
- El progreso da prioridad a estado, título y duración disponible; mantiene una sola línea de resumen en los casos simples y los detalles bajo demanda. Los errores siguen visibles, el shell activo conserva feedback útil y la expansión conserva sus atajos. No se ocultan diffs ni imágenes al expandir.
- Validar en Pi real con un tema de referencia y otro alternativo, en al menos 48 y 110 columnas, con estados activo/finalizado/error y con y sin glifos Nerd. Complementar con pruebas de ancho, contraste y paridad de la vista previa, según Playbook HCD §§7–8 (la Constitución de plantilla no aplica).


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Pintar cápsulas selectivas en `extensions/gomemory-status.ts`: `mem`, HCD activo y PLAN cuando exista, con roles del tema, remates solo en Nerd y texto legible ≥ 4,5:1 sobre cada cápsula → `node --test --test-name-pattern 'HCD-111 capsulas' tests/gomemory-status.test.mjs`; comprobar con fixtures de las nueve paletas y fallback sin color, sin convertir las métricas en cápsulas.
- [x] 2. Ajustar el pie de `extensions/gomemory-status.ts` al ancho disponible quitando primero detalles opcionales de menor prioridad, sin partir cápsulas ni dejar estilos ANSI abiertos (dep. 1) → `node --test --test-name-pattern 'HCD-111 ancho del pie' tests/gomemory-status.test.mjs`; demostrar dos filas dentro del ancho a 48 y 110 columnas con ruta, rama y modelo largos.
- [x] 3. Alinear `pkg/installer/wizard_preview.go` con las cápsulas y el orden de las dos filas reales (dep. 1–2), manteniendo la línea auxiliar del selector fuera del pie de muestra → `go test ./pkg/installer -run '^TestHCD111FooterPreview$'`; comprobar identidad de los tres estados en Unicode y Nerd, y texto legible con `NO_COLOR`.
- [x] 4. Resumir las herramientas completadas y colapsadas en `extensions/gomemory-diff.ts` con una línea de llamada y, cuando aporte información, una de resumen → `node --test --test-name-pattern 'HCD-111 resumen de herramientas' tests/gomemory-diff.test.mjs`; comprobar lectura, shell y edición simples, error visible, expansión de la salida/diff y delegación nativa de imágenes y renderizadores propios.
- [x] 5. Simplificar el encabezado del shell en ejecución en `extensions/gomemory-diff.ts` sin quitar la duración viva ni las últimas líneas útiles ya configuradas → `node --test --test-name-pattern 'HCD-111 shell en curso' tests/gomemory-diff.test.mjs`; comprobar el encabezado y el final de los refrescos al terminar la llamada.
- [x] 6. Simplificar el bloque colapsado de razonamiento en `extensions/gomemory-status.ts` a estado, titular útil y duración disponible, sin duplicar etiquetas ni cambiar la expansión → `node --test --test-name-pattern 'HCD-111 razonamiento compacto' tests/gomemory-status.test.mjs`; comprobar actividad, finalización, expansión y Ctrl+T/clic con los límites de ancho.
- [x] 7. Verificar el pie y el progreso en Pi real con `scripts/verify-visual-tui.sh` o una ampliación aislada de ese script (dep. 1–6) → registrar evidencia de dos temas, 48 y 110 columnas, modos Unicode y Nerd, cambio de tema, estados en curso/finalizado/error y expansión; distinguir la emisión de glifos de la comprobación de la fuente seleccionada (sin rojo adicional: verificación de integración).
- [x] 8. Ejecutar la regresión de `pkg/installer/`, `pkg/tui/` y `tests/` (dep. 1–7) → `go vet ./... && go test -race ./... && node --test tests/*.test.mjs` (sin rojo adicional: regresión final).

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 20:57 -05:00 · tarea 1 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-111 capsulas' tests/gomemory-status.test.mjs` (salida 1)
        + []
        - [
        -   '◆ mem',
        -   '◆ HCD-111 implement',
        -   '◆ PLAN ON'
        - ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:181:11)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [],
          expected: [ '◆ mem', '◆ HCD-111 implement', '◆ PLAN ON' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 20:58 -05:00 · tarea 1 · verde · caducada · `node --test --test-name-pattern 'HCD-111 capsulas' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 capsulas selectivas: roles, contraste y variantes Nerd/Unicode (1.803667ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.363042
- 2026-12-10 20:58 -05:00 · tarea 2 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-111 ancho del pie' tests/gomemory-status.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-status.test.mjs:233:1
      ✖ HCD-111 ancho del pie conserva HCD y PLAN sin cortar capsulas (1.0675ms)
        AssertionError [ERR_ASSERTION]: The input did not match the regular expression /mem.*40%.*HCD-111/. Input:
        ' ◆ mem   ━━━───── 40% (4.0k/10.0k) │ ↑5.0k ↓1…'
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:241:10)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: ' ◆ mem   ━━━───── 40% (4.0k/10.0k) │ ↑5.0k ↓1…',
          expected: /mem.*40%.*HCD-111/,
          operator: 'match',
          diff: 'simple'
        }
- 2026-12-10 20:59 -05:00 · tarea 2 · verde · caducada · `node --test --test-name-pattern 'HCD-111 ancho del pie' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 ancho del pie conserva HCD y PLAN sin cortar capsulas (1.185333ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 105.664875
- 2026-12-10 20:59 -05:00 · tarea 3 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD111FooterPreview$'` (salida 1)
      --- FAIL: TestHCD111FooterPreview (0.00s)
          wizard_test.go:129: la muestra no comparte las dos filas del pie: ["\x1b[38;2;34;227;247m\ue0b6\x1b[0m\x1b[1;38;2;6;19;40;48;2;34;227;247m \uf0e7 mem \x1b[0m\x1b[38;2;34;227;247m\ue0b4\x1b[0m  \x1b[38;2;34;227;247m━━━━━━\x1b[0m\x1b[38;2;99;120;151m────\x1b[0m \x1b[38;2;6;193;238m42%\x1b[0m \x1b[38;2;99;120;151m │ \x1b[0m\x1b[38;2;157;140;240;48;2;35;29;71m \uf02c HCD-096 · implement \x1b[0m\x1b[38;2;99;120;151m │ \x1b[0m\x1b[1;38;2;229;244;255mpi-gomemory\x1b[0m \x1b[38;2;145;169;197m(\ue0a0 main)\x1b[0m" "  \x1b[1;38;2;34;227;247m\uf00c\x1b[0m \x1b[38;2;145;169;197mmcp:\x1b[0m \x1b[38;2;34;227;247;48;2;12;31;61m \uf1e6 gomemory \x1b[0m \x1b[38;2;6;193;238;48;2;12;31;61m \uf1e6 codegraph \x1b[0m\x1b[38;2;99;120;151m │ \x1b[0m\x1b[38;2;244;198;107mcuota 84%\x1b[0m \x1b[38;2;145;169;197m· codemode híbrido\x1b[0m" "  \x1b[38;2;99;120;151m────────────────────────────────────────────────────────\x1b[0m \x1b[38;2;145;169;197mtema=gomemory · glifos=nerd\x1b[0m"]
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.211s
      FAIL
- 2026-12-10 21:00 -05:00 · tarea 3 · verde · caducada · `go test ./pkg/installer -run '^TestHCD111FooterPreview$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.230s
- 2026-12-10 21:00 -05:00 · tarea 4 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-111 resumen de herramientas' tests/gomemory-diff.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-diff.test.mjs:93:1
      ✖ HCD-111 resumen de herramientas conserva detalles bajo demanda (1.101167ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
        5 !== 2
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-diff.test.mjs:99:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: 5,
          expected: 2,
          operator: 'strictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:01 -05:00 · tarea 4 · verde · caducada · `node --test --test-name-pattern 'HCD-111 resumen de herramientas' tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-111 resumen de herramientas conserva detalles bajo demanda (2.313167ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 102.420917
- 2026-12-10 21:01 -05:00 · tarea 5 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-111 shell en curso' tests/gomemory-diff.test.mjs` (salida 1)
      ✖ failing tests:
      test at tests/gomemory-diff.test.mjs:125:1
      ✖ HCD-111 shell en curso reserva la duracion y mantiene la salida viva (5.541958ms)
        AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
          assert.ok(rows.every((line) => Array.from(line).length <= 24))
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-diff.test.mjs:130:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-10 21:01 -05:00 · tarea 5 · verde · caducada · `node --test --test-name-pattern 'HCD-111 shell en curso' tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-111 shell en curso reserva la duracion y mantiene la salida viva (71.637542ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 165.855667
- 2026-12-10 21:02 -05:00 · tarea 6 · rojo observado · caducada · `node --test --test-name-pattern 'HCD-111 razonamiento compacto' tests/gomemory-status.test.mjs` (salida 1)
          [
        +   ' ⠋ Pensando · 1.2s · Razonando',
        +   ' │ Una primera línea con detalle',
        +   ' │ Otra segunda línea'
        -   ' ⠋ Pensando · 1.2s'
          ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:546:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.start (node:internal/test_runner/test:1307:17)
            at startSubtestAfterBootstrap (node:internal/test_runner/harness:358:17) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [ ' ⠋ Pensando · 1.2s · Razonando', ' │ Una primera línea con detalle', ' │ Otra segunda línea' ],
          expected: [ ' ⠋ Pensando · 1.2s' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-10 21:02 -05:00 · tarea 6 · falló · caducada · `node --test --test-name-pattern 'HCD-111 razonamiento compacto|HCD-104 thinking patch' tests/gomemory-status.test.mjs` (salida 1)
      test at tests/gomemory-status.test.mjs:556:1
      ✖ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (2.02675ms)
        AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value:
          assert.ok(run1Lines.length >= 2)
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-status.test.mjs:636:9)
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
- 2026-12-10 21:03 -05:00 · tarea 6 · verde · caducada · `node --test --test-name-pattern 'HCD-111 razonamiento compacto|HCD-104 thinking patch' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles (0.99625ms)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (113.650375ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 209.091708
- 2026-12-10 21:05 -05:00 · tarea 7 · falló · caducada · `bash scripts/verify-compact-tui.sh` (salida 1)
       × Bash printf 'fallo fixture\n' >&2; exi… · 4ms
       │ fallo fixture
       │
       │
       ╰ … +1 líneas más (clic o Ctrl+O para expandir)
       FIN TUI FIXTURE
      ────────────────────────────────────────────────
      ────────────────────────────────────────────────
        mem  1% (717/64.0k)             HCD-111 
       tmp.8vh7tKChPO       ◆ PLAN ON  · Alt+Ctrl+P
- 2026-12-10 21:05 -05:00 · tarea 7 · verde · caducada · `bash scripts/verify-compact-tui.sh` (salida 0)
      ✓ Tema rosepine instalado y activado en Pi.
      OK: cápsulas Unicode a 110 columnas y cambio de tema con colores ANSI nuevos.
      OK: cápsulas Nerd a 48 columnas, progreso real en curso, éxito/error y expansión Ctrl+O/Ctrl+T.
- 2026-12-10 21:06 -05:00 · tarea 8 · falló · caducada · `d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; ln -s "$(command -v go)" "$d/go" && ln -s "$(command -v node)" "$d/node" && PATH="$d:/usr/bin:/bin:/usr/sbin:/sbin" go vet ./... && PATH="$d:/usr/bin:/bin:/usr/sbin:/sbin" go test -race -timeout=100s ./... && node --test tests/*.test.mjs` (salida 1)
          diff: 'simple'
        }
      test at tests/gomemory-hcd101-tools.test.mjs:44:1
      ✖ HCD-101 avances: recortan por columnas sin perder el color (0.832709ms)
        AssertionError [ERR_ASSERTION]: el cuerpo recortado conserva toolOutput
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd101-tools.test.mjs:51:9)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async startSubtestAfterBootstrap (node:internal/test_runner/harness:358:3) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: false,
          expected: true,
          operator: '==',
          diff: 'simple'
        }
- 2026-12-10 21:08 -05:00 · tarea 8 · verde · vigente · `d=$(mktemp -d); trap 'rm -rf "$d"' EXIT; ln -s "$(command -v go)" "$d/go" && ln -s "$(command -v node)" "$d/node" && PATH="$d:/usr/bin:/bin:/usr/sbin:/sbin" go vet ./... && PATH="$d:/usr/bin:/bin:/usr/sbin:/sbin" go test -race -timeout=100s ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (114.815083ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.445584ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.063084ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.047875ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.372375ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.068083ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.037625ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.308417ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1229.761709ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.184042ms)
      ✔ single-tag byte-exact snapshot ignores working tree (217.350167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (264.158208ms)
      ℹ tests 99
      ℹ suites 0
      ℹ pass 98
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1593.916625
- 2026-12-10 21:09 -05:00 · tarea 1 · verde · vigente · `node --test --test-name-pattern 'HCD-111 capsulas' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 capsulas selectivas: roles, contraste y variantes Nerd/Unicode (1.9285ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 102.466667
- 2026-12-10 21:09 -05:00 · tarea 2 · verde · vigente · `node --test --test-name-pattern 'HCD-111 ancho del pie' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 ancho del pie conserva HCD y PLAN sin cortar capsulas (1.118833ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 103.504583
- 2026-12-10 21:09 -05:00 · tarea 3 · verde · vigente · `go test ./pkg/installer -run '^TestHCD111FooterPreview$'` (salida 0)
      ok  	pi-gomemory/pkg/installer	(cached)
- 2026-12-10 21:09 -05:00 · tarea 4 · verde · vigente · `node --test --test-name-pattern 'HCD-111 resumen de herramientas' tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-111 resumen de herramientas conserva detalles bajo demanda (1.621417ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 97.463792
- 2026-12-10 21:09 -05:00 · tarea 5 · verde · vigente · `node --test --test-name-pattern 'HCD-111 shell en curso' tests/gomemory-diff.test.mjs` (salida 0)
      ✔ HCD-111 shell en curso reserva la duracion y mantiene la salida viva (72.043834ms)
      ℹ tests 1
      ℹ suites 0
      ℹ pass 1
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 166.388166
- 2026-12-10 21:09 -05:00 · tarea 6 · verde · vigente · `node --test --test-name-pattern 'HCD-111 razonamiento compacto|HCD-104 thinking patch' tests/gomemory-status.test.mjs` (salida 0)
      ✔ HCD-111 razonamiento compacto deja una cabecera util y detalles expandibles (1.1665ms)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (112.99325ms)
      ℹ tests 2
      ℹ suites 0
      ℹ pass 2
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 212.948167
- 2026-12-10 21:09 -05:00 · tarea 7 · verde · vigente · `bash scripts/verify-compact-tui.sh` (salida 0)
      ✓ Tema rosepine instalado y activado en Pi.
      OK: cápsulas Unicode a 110 columnas y cambio de tema con colores ANSI nuevos.
      OK: cápsulas Nerd a 48 columnas, progreso real en curso, éxito/error y expansión Ctrl+O/Ctrl+T.

## Siguiente
Cerrada con aprobación sobre la revisión 7ec4b31c3416.
