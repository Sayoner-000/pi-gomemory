# Reparar el reintento de actualización y la escritura de preferencias

ID: HCD-128
Tipo: fix
Carril: fast
Motivo: Dos fallos reproducidos con correcciones acotadas y pruebas de regresión

## Intención
Corregir H-01 y H-02 del ACR/ADM de v1.48.3

## Reproducción
Tras reemplazar el binario e inyectar un fallo de `install`, el siguiente `update --yes` declara éxito sin reinstalar. En un HOME temporal con umask 022, cambiar la cabecera o `/toolview` transforma 0600 en 0644, sustituye enlaces y sobreescribe JSON ilegible. Evidencia original: ADM v1.48.3 (memoria 983).

## Alcance
Incluido: reintentar la instalación desatendida sin descargar de nuevo cuando la release ya coincide con el binario oficial pero el manifiesto falta o está desfasado; verificar el resultado según HCD-109. Compartir la escritura defensiva entre los dos comandos TypeScript, siguiendo el contrato de HCD-120 para JSON ilegible, con pruebas y comprobación del empaquetado.
Excluido: firma de releases, escáneres de CI, cambios visuales, publicación y despliegue.

## ¿Qué pasa si no lo hacemos?
Un reintento sigue pudiendo anunciar éxito con componentes sin instalar, y cambiar una preferencia sigue pudiendo alterar permisos o perder la configuración anterior.

## Alternativa más barata
Ejecutar `install` manualmente y editar preferencias a mano evita las rutas defectuosas, pero no corrige el reintento desatendido ni protege el archivo cuando se usan los comandos normales. Se aplica Playbook §4 (definición), §7 (tareas) y §8 (rojo/verde); la Constitución del proyecto no aplica como plantilla.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. Reanudar la instalación tras un reemplazo parcial en `main.go` → `go test . -run '^TestUpdateResumesIncompleteInstall$' -count=1`
- [x] 2. Proteger la escritura de preferencias de ambos comandos en `extensions/lib/gomemory-ui-prefs.ts` → `node --test tests/gomemory-ui-prefs.test.mjs`
- [x] 3. Verificar la regresión integral sin rojo propio (los rojos se comprueban en 1 y 2) → `go build ./... && go vet ./... && go test -race ./... && node --test --test-reporter=dot tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 16:52 -05:00 · tarea 1 · rojo observado · caducada · `go test . -run '^TestUpdateResumesIncompleteInstall$' -count=1` (salida 1)
      --- FAIL: TestUpdateResumesIncompleteInstall (0.01s)
          --- FAIL: TestUpdateResumesIncompleteInstall/ausente (0.00s)
              main_update_resume_test.go:53: reintento sin reparar o verificar: installs=1 downloads=[v1.42.0] syncs=1 skills=1
                  ✓ pi-gomemory-setup ya está al día (v1.42.0). Reconciliando herramientas...
                  ==> Revisando las skills externas (skills.sh)...
          --- FAIL: TestUpdateResumesIncompleteInstall/desfasado (0.01s)
              main_update_resume_test.go:53: reintento sin reparar o verificar: installs=1 downloads=[v1.42.0] syncs=1 skills=1
                  ✓ pi-gomemory-setup ya está al día (v1.42.0). Reconciliando herramientas...
                  ==> Revisando las skills externas (skills.sh)...
      FAIL
      FAIL	pi-gomemory	0.370s
      FAIL
- 2026-12-12 16:53 -05:00 · tarea 1 · verde · caducada · `go test . -run '^TestUpdateResumesIncompleteInstall$' -count=1` (salida 0)
      ok  	pi-gomemory	0.272s
- 2026-12-12 16:54 -05:00 · tarea 2 · rojo observado · caducada · `node --test tests/gomemory-ui-prefs.test.mjs` (salida 1)
          diff: 'simple'
        }
      test at tests/gomemory-ui-prefs.test.mjs:52:3
      ✖ tool_view: no reemplaza un enlace roto ni crea su destino (1.108584ms)
        AssertionError [ERR_ASSERTION]: Missing expected exception.
            at TestContext.<anonymous> (file:///Users/josegomezj/home/rcw/pi-gomemory/tests/gomemory-ui-prefs.test.mjs:56:12)
            at Test.runInAsyncScope (node:internal/test_runner/test:897:14)
            at Test.run (node:internal/test_runner/test:1447:25)
            at Test.processPendingSubtests (node:internal/test_runner/test:1019:18)
            at Test.postRun (node:internal/test_runner/test:1587:19)
            at Test.run (node:internal/test_runner/test:1512:12)
            at async Test.processPendingSubtests (node:internal/test_runner/test:1019:7) {
          generatedMessage: false,
          code: 'ERR_ASSERTION',
          actual: undefined,
          expected: { code: 'ENOENT' },
          operator: 'throws',
          diff: 'simple'
        }
- 2026-12-12 16:55 -05:00 · tarea 2 · verde · caducada · `node --test tests/gomemory-ui-prefs.test.mjs` (salida 0)
      ✔ header_style: crea preferencias privadas (3.144042ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.587625ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.735833ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.991458ms)
      ✔ tool_view: crea preferencias privadas (1.676167ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (2.284542ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.509458ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.771625ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 204.182792
- 2026-12-12 16:55 -05:00 · tarea 3 · verde · caducada · `go build ./... && go vet ./... && go test -race ./... && node --test --test-reporter=dot tests/*.test.mjs` (salida 0)
      ok  	pi-gomemory	6.164s
      ok  	pi-gomemory/pkg/installer	123.464s
      ok  	pi-gomemory/pkg/tui	(cached)
      ....................
      ....................
      ....................
      ....................
      ....................
      ....................
      .........
- 2026-12-12 16:57 -05:00 · tarea 1 · verde · caducada · `go test . -run '^TestUpdateResumesIncompleteInstall$' -count=1` (salida 0)
      ok  	pi-gomemory	0.287s
- 2026-12-12 16:58 -05:00 · tarea 1 · verde · vigente · `go test . -run '^TestUpdateResumesIncompleteInstall$' -count=1` (salida 0)
      ok  	pi-gomemory	0.260s
- 2026-12-12 16:58 -05:00 · tarea 2 · verde · vigente · `node --test tests/gomemory-ui-prefs.test.mjs` (salida 0)
      ✔ header_style: crea preferencias privadas (2.959417ms)
      ✔ header_style: actualiza el destino del enlace sin perder permisos ni otras claves (2.05275ms)
      ✔ header_style: conserva el archivo si no contiene un objeto JSON válido (1.453791ms)
      ✔ header_style: no reemplaza un enlace roto ni crea su destino (0.997375ms)
      ✔ tool_view: crea preferencias privadas (1.252583ms)
      ✔ tool_view: actualiza el destino del enlace sin perder permisos ni otras claves (1.744292ms)
      ✔ tool_view: conserva el archivo si no contiene un objeto JSON válido (1.151292ms)
      ✔ tool_view: no reemplaza un enlace roto ni crea su destino (0.706291ms)
      ℹ tests 8
      ℹ suites 0
      ℹ pass 8
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 200.56575
- 2026-12-12 16:58 -05:00 · tarea 3 · verde · vigente · `go build ./... && go vet ./... && go test -race ./... && node --test --test-reporter=dot tests/*.test.mjs` (salida 0)
      ok  	pi-gomemory	(cached)
      ok  	pi-gomemory/pkg/installer	127.457s
      ok  	pi-gomemory/pkg/tui	(cached)
      ....................
      ....................
      ....................
      ....................
      ....................
      ....................
      .........

## Siguiente
Cerrada con aprobación sobre la revisión f7be7d8a24a2.
