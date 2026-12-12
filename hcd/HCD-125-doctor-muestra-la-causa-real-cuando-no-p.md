# doctor muestra la causa real cuando no puede leer el repositorio de skills (H-06)

ID: HCD-125
Tipo: fix
Carril: fast
Motivo: fix acotado (H-06) con reproducción clara; el estado FAIL lo confirmó la persona

## Intención
Que InspectSkillRepo no trague el error de ReadDir y doctor diga «no se pudo leer <ruta>: <error>» con FAIL en vez de «no se encontraron skills instaladas»

## Reproducción
Origen: hallazgo H-06 de la auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

`InspectSkillRepo` (`pkg/installer/hostskills.go`) ejecuta `entries, _ := os.ReadDir(repo)` y descarta el error. Si `~/.pi-gomemory/skills` es un archivo regular (ENOTDIR) o no se puede leer (EACCES), el resumen sale con todos los contadores a cero. En ese caso `RunDoctor` (`pkg/installer/doctor.go`) muestra «Skills gomemory en Pi: FAIL, no se encontraron skills instaladas», un diagnóstico falso que manda a reinstalar en vez de a revisar la ruta. Al comprobar el código salió una diferencia con el informe: no se muestra «0 skills sano», sino un FAIL con la causa equivocada.

1. Sustituye `~/.pi-gomemory/skills` por un archivo regular.
2. Ejecuta `RunDoctor`.
3. El ítem dice «no se encontraron skills instaladas» y no nombra ni la ruta ni el error.

Test de regresión: `go test -run TestHCD125DoctorMuestraErrorDelRepoDeSkills ./pkg/installer/`

## Alcance
Incluido: la propagación del error de lectura del repositorio de skills hasta doctor.
- `InspectSkillRepo` pasa a devolver `(SkillRepoSummary, error)`. Si el directorio no existe (`fs.ErrNotExist`), no hay error y el resumen sale vacío, como hasta ahora.
- `RunDoctor` muestra el ítem «Skills gomemory en Pi» con FAIL y «no se pudo leer <ruta>: <error>». Se mantienen la gravedad y el código de salida actuales, como eligió la persona.
- Test de regresión en `pkg/installer/hcd125_doctor_test.go`. Cubre el repositorio convertido en archivo y comprueba que, con el directorio ausente, se conserva el mensaje actual.

Excluido: rebajar el ítem a WARN, que es lo que proponía el informe y la persona descartó.
- `skillDriftItem`, que ya avisa con WARN.
- El resto de comprobaciones de doctor.
- H-07.

## ¿Qué pasa si no lo hacemos?
Con un repositorio de skills dañado o sin permisos, doctor dice que no hay skills instaladas. La persona reinstala, el problema sigue igual y no ve la causa real (la ruta y el error del sistema) que le diría qué hay que arreglar.

## Alternativa más barata
Añadir a `SkillRepoSummary` un campo con el error en vez de cambiar la firma. Cuesta lo mismo, pero esconde el error en un dato que otro llamador podría ignorar. `InspectSkillRepo` tiene un solo llamador, así que devolver el error es lo más directo y lo idiomático en Go.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `pkg/installer/hostskills.go` y `pkg/installer/doctor.go`, con el test de `pkg/installer/hcd125_doctor_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:54 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD125DoctorMuestraErrorDelRepoDeSkills ./pkg/installer/` (salida 1)
      --- FAIL: TestHCD125DoctorMuestraErrorDelRepoDeSkills (0.00s)
          --- FAIL: TestHCD125DoctorMuestraErrorDelRepoDeSkills/repositorio_convertido_en_archivo:_FAIL_con_la_causa_real (0.00s)
              hcd125_doctor_test.go:32: debe decir que no pudo leer /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestHCD125DoctorMuestraErrorDelRepoDeSkillsrepositorio_converti59032046/001/.pi-gomemory/skills, dice: "no se encontraron skills instaladas"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.442s
      FAIL
- 2026-12-12 12:54 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD125DoctorMuestraErrorDelRepoDeSkills ./pkg/installer/` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.281s

## Siguiente
Cerrada con aprobación sobre la revisión ca2354250da6.
