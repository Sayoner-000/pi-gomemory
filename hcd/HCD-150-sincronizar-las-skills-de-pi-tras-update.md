# Sincronizar las skills de Pi tras /update de mem

ID: HCD-150
Tipo: fix
Carril: fast
Motivo: Fix con reproducción clara y causa localizada en el handler de /update; sin decisiones abiertas

## Intención
Cuando /update actualiza o instala mem, Pi sincroniza en el acto las skills de ~/.pi-gomemory/skills (skills-sync --check y, si hay deriva, skills-sync) en vez de dejarlas atrasadas hasta la siguiente sesión

## Reproducción
Observada el 2026-12-22 tras publicar gomemory v2.77.0: `mem` pasó de 2.76.2 a 2.77.0. Las skills de Claude, Codex, agy y OpenCode quedaron al día, pero en `~/.pi-gomemory/skills` las copias de `hcd`, `hcd-close`, `hcd-fusion` y `hcd-verify` seguían siendo anteriores a HCD-131. `pi-gomemory-setup doctor --only=skills` avisaba «4 difieren de la fuente elegida … ejecuta pi-gomemory-setup skills-sync», y hubo que ejecutar `pi-gomemory-setup skills-sync` a mano (después: 23 coinciden).

Causa: el handler de `/update` (`pi.registerCommand("update"` en `extensions/gomemory-status.ts`) actualiza los tools con `pi-gomemory-setup sync --json --only=<tools>` y nunca llama a `syncSkills(ctx)`. HCD-080 solo lo llama en `session_start` y en `tool_result` cuando un bash ejecuta `mem update` (`MEM_UPDATE_RE`). `Sync` (`pkg/installer/sync.go`) tampoco llama a `SyncSkillRepo`.

Reproducción automática (hoy falla): `node --test tests/gomemory-hcd150-update-skills.test.mjs`. Simula `/update` con `sync` devolviendo `mem` → `updated` y comprueba que se ejecutan `pi-gomemory-setup skills-sync --check` y `pi-gomemory-setup skills-sync`. Hoy no se ejecuta ninguno de los dos.

## Alcance
Incluido: en el handler de `/update` de `extensions/gomemory-status.ts`, cuando el resultado de `sync` incluye `mem` con `action` `updated` o `installed`, esperar a `syncSkills(ctx)`. Esa función ya existe (HCD-080): comprueba con `--check`, sincroniza solo si hay deriva, respeta las copias editadas y avisa de `/reload`. La llamada no depende de `PI_GOMEMORY_NO_UPDATE_CHECK`, porque `/update` es una acción explícita de la persona y `skills-sync` es local, sin red. Así se aplica la misma excepción que ya tiene `/update` para el propio `sync`. Prueba nueva en `tests/gomemory-hcd150-update-skills.test.mjs` (estilo `node:test` de `tests/gomemory-status.test.mjs`) con cuatro casos: `mem` `updated` e `installed` → comprueba y sincroniza; `mem` `current`, o solo `pi` actualizado → no toca las skills. Línea en CHANGELOG.md (sección sin publicar).
Hogar canónico: el handler de `/update` en `extensions/gomemory-status.ts`, reutilizando `syncSkills` (HCD-080) sin duplicar su lógica.
Excluido: que la CLI (`pi-gomemory-setup sync` o `deps-update` desde la terminal) ejecute `skills-sync` tras actualizar `mem`. `Sync` no tiene acceso a `EmbeddedAssets`, así que habría que hacerlo en `internal/cli`; queda para otra unidad. También queda fuera dividir `gomemory-status.ts`, que ya supera las 1000 líneas antes de este cambio (HCD-QUALITY-01; el cambio añade unas pocas líneas y no cruza el umbral). No se recarga Pi automáticamente: lo sigue decidiendo la persona con `/reload` (HCD-080).

Antecedentes: HCD-080 excluyó solo «detectar un `mem update` ejecutado fuera de Pi en una sesión ya abierta». `/update` se ejecuta dentro de Pi, así que esta unidad completa HCD-080 sin contradecirla. HCD-095 (procedencia de las skills) no se ve afectada.

## ¿Qué pasa si no lo hacemos?
Después de `/update`, `mem` queda nuevo, pero Pi sigue cargando skills HCD antiguas hasta la siguiente sesión, y esas skills contradicen al motor. Es lo que pasó con v2.77.0: `hcd-fusion` y `hcd-verify` anteriores a HCD-131.

## Alternativa más barata
Pedir a la persona que ejecute `pi-gomemory-setup skills-sync` o que reinicie la sesión tras `/update`. Es un paso manual que se olvida, y `/update` ya existe precisamente para no salir de Pi. La otra opción, llamar a `syncSkills` tras cualquier `/update` aunque `mem` no cambie, lanzaría `--check` sin necesidad; filtrar por `mem` cuesta lo mismo.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Llamar a `syncSkills(ctx)` en el handler de `/update` de extensions/gomemory-status.ts cuando `sync` devuelve `mem` `updated` o `installed` → `node --test tests/gomemory-hcd150-update-skills.test.mjs`
- [x] 2. Anotar el arreglo en CHANGELOG.md (documentación: sin rojo) → `grep -n "HCD-150" CHANGELOG.md`
- [x] 3. Regresión de la extensión y de HCD-076/HCD-080 (regresión final: sin rojo) → `node --test tests/*.test.mjs && go test -count=1 ./pkg/installer -run '^TestHCD0(76|80)'`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-22 06:43 -05:00 · tarea 1 · rojo observado · caducada · `node --test tests/gomemory-hcd150-update-skills.test.mjs` (salida 1)
      ✖ HCD-150: /update con mem installed sincroniza las skills de Pi y avisa de /reload (0.150625ms)
        AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
        + actual - expected
        + []
        - [
        -   'pi-gomemory-setup skills-sync --check',
        -   'pi-gomemory-setup skills-sync'
        - ]
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-hcd150-update-skills.test.mjs:64:10)
            at async Test.run (node:internal/test_runner/test:1453:7)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1018:7) {
          generatedMessage: true,
          code: 'ERR_ASSERTION',
          actual: [],
          expected: [ 'pi-gomemory-setup skills-sync --check', 'pi-gomemory-setup skills-sync' ],
          operator: 'deepStrictEqual',
          diff: 'simple'
        }
- 2026-12-22 06:43 -05:00 · tarea 1 · verde · caducada · `node --test tests/gomemory-hcd150-update-skills.test.mjs` (salida 0)
      ✔ HCD-150: /update con mem updated sincroniza las skills de Pi y avisa de /reload (1.154166ms)
      ✔ HCD-150: /update con mem installed sincroniza las skills de Pi y avisa de /reload (0.115833ms)
      ✔ HCD-150: /update sin cambios en mem no toca las skills (0.062625ms)
      ✔ HCD-150: /update que solo reconcilia pi no toca las skills (0.054334ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 108.223875
- 2026-12-22 06:43 -05:00 · tarea 2 · verde · caducada · `grep -n "HCD-150" CHANGELOG.md` (salida 0)
      10:- `/update`: si `sync` actualiza o instala `mem`, Pi sincroniza en el acto las skills de `~/.pi-gomemory/skills` (`skills-sync --check` y, si hay deriva, `skills-sync`). Respeta las copias editadas y avisa de `/reload`, sin esperar a la siguiente sesión (HCD-150).
- 2026-12-22 06:43 -05:00 · tarea 3 · verde · caducada · `node --test tests/*.test.mjs && go test -count=1 ./pkg/installer -run '^TestHCD0(76|80)'` (salida 0)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.251708ms)
      ✔ header_style: crea preferencias privadas (1.809583ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (1.406667ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (0.97775ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.635167ms)
      ✔ tool_view: crea preferencias privadas (0.887458ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.006667ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.667083ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.444042ms)
      ✔ single-tag byte-exact snapshot ignores working tree (138.400458ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (236.117333ms)
      ℹ tests 199
      ℹ suites 0
      ℹ pass 197
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 1919.563542
      ok  	pi-gomemory/pkg/installer	2.858s
- 2026-12-22 06:44 -05:00 · tarea 1 · verde · caducada · `node --test tests/gomemory-hcd150-update-skills.test.mjs` (salida 0)
      ✔ HCD-150: /update con mem updated sincroniza las skills de Pi y avisa de /reload (1.26475ms)
      ✔ HCD-150: /update con mem installed sincroniza las skills de Pi y avisa de /reload (0.117458ms)
      ✔ HCD-150: /update sin cambios en mem no toca las skills (0.064ms)
      ✔ HCD-150: /update que solo reconcilia pi no toca las skills (0.054542ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 98.624084
- 2026-12-22 06:44 -05:00 · tarea 1 · verde · vigente · `node --test tests/gomemory-hcd150-update-skills.test.mjs` (salida 0)
      ✔ HCD-150: /update con mem updated sincroniza las skills de Pi y avisa de /reload (1.157583ms)
      ✔ HCD-150: /update con mem installed sincroniza las skills de Pi y avisa de /reload (0.134375ms)
      ✔ HCD-150: /update sin cambios en mem no toca las skills (0.064333ms)
      ✔ HCD-150: /update que solo reconcilia pi no toca las skills (0.055209ms)
      ℹ tests 4
      ℹ suites 0
      ℹ pass 4
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 101.678875
- 2026-12-22 06:44 -05:00 · tarea 2 · verde · vigente · `grep -n "HCD-150" CHANGELOG.md` (salida 0)
      10:- `/update`: si `sync` actualiza o instala `mem`, Pi sincroniza en el acto las skills de `~/.pi-gomemory/skills` (`skills-sync --check` y, si hay deriva, `skills-sync`). Respeta las copias editadas y avisa de `/reload`, sin esperar a la siguiente sesión (HCD-150).
- 2026-12-22 06:44 -05:00 · tarea 3 · verde · vigente · `node --test tests/*.test.mjs && go test -count=1 ./pkg/installer -run '^TestHCD0(76|80)'` (salida 0)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.381417ms)
      ✔ header_style: crea preferencias privadas (1.660042ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (1.172959ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.211292ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (1.061083ms)
      ✔ tool_view: crea preferencias privadas (0.856583ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.017375ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (0.673958ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.431042ms)
      ✔ single-tag byte-exact snapshot ignores working tree (187.346834ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (247.510625ms)
      ℹ tests 199
      ℹ suites 0
      ℹ pass 197
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 2
      ℹ todo 0
      ℹ duration_ms 1873.033125
      ok  	pi-gomemory/pkg/installer	2.858s

## Siguiente
Cerrada con aprobación sobre la revisión 0c87ed84a6ee.

## Fusión
work_revision: 0c87ed84a6ee
Huella: constitution_revision c6817f49005c · playbook_revision 7b71397043de
Resultado: omitida: Vía rápida sin señales medibles. El diff de producción son 5 líneas en extensions/gomemory-status.ts. Ese archivo ya tenía 1929 líneas en main y pasa a 1934, así que este cambio no cruza las 1000 líneas (dividirlo queda excluido en el Alcance). `mem hcd impact --cycles` no encuentra ciclos (0, cobertura completa). La lógica vive en el hogar canónico declarado y reutiliza syncSkills sin duplicarla.
