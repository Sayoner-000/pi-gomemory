# install respalda y avisa ante un manifest.json ilegible (H-05)

ID: HCD-124
Tipo: fix
Carril: fast
Motivo: fix acotado (H-05, ACR C-005) con reproducción clara; la política la eligió la persona

## Intención
Que install y update no sobrescriban en silencio un manifest.json ilegible: lo respaldan junto al original, avisan con ⚠ y escriben uno nuevo, y fallan si no pueden respaldarlo

## Reproducción
Origen: hallazgo H-05 (ACR C-005) de la auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

`WriteManifestWithMeta` (`pkg/installer/manifest.go`) ejecuta `prev, _ := ReadManifest(opts.HomeDir)` y descarta el error. Si `~/.pi-gomemory/manifest.json` no es JSON válido, no es un archivo regular o no se puede leer, `prev` queda en nil. El último paso de install y de update lo reescribe sin decir nada. Con eso se pierden, sin aviso ni copia, la huella del tema anterior y las fuentes Nerd instaladas, que son la prueba de propiedad que usa uninstall.

1. Escribe `{roto` en `~/.pi-gomemory/manifest.json`.
2. Llama a `WriteManifestWithMeta`.
3. Termina sin error, sin aviso y sin copia del contenido anterior.

Test de regresión: `go test -run TestHCD124ManifestIlegibleSeRespalda ./pkg/installer/`

## Alcance
Incluido: el tratamiento del manifiesto ilegible en `pkg/installer/manifest.go`.
- Si `ReadManifest` falla, el manifiesto se mueve con `os.Rename` a `manifest.json.corrupt-<marca UTC>`, en el mismo directorio. Se imprime un ⚠ con el motivo y la ruta de la copia, y se escribe un manifiesto nuevo. Esta política la eligió la persona.
- Si no se puede respaldar, `WriteManifestWithMeta` devuelve un error y no escribe nada. Así nunca se pierde el original.
- El aviso se escribe en un `io.Writer` inyectable: una función interna recibe la salida y `WriteManifestWithMeta` conserva su firma pública con `os.Stdout`.
- Test de regresión en `pkg/installer/hcd124_manifest_test.go`. Cubre el respaldo y el aviso con JSON inválido, el error cuando no se puede respaldar y que un manifiesto válido no genere aviso ni copia.

Excluido: las demás lecturas del manifiesto.
- `RetireResources`, `BuildUninstallPlan`, `CheckDowngrade`, `main.go` (`verifyUpdate`) y doctor ya tratan el error o lo toleran a propósito.
- Abortar install antes del paso 1, que fue la alternativa descartada.
- H-06 y H-07.

## ¿Qué pasa si no lo hacemos?
Un manifiesto dañado por un corte, una edición a mano o un disco lleno se reemplaza sin dejar rastro. uninstall deja de reconocer como propios los temas y las fuentes que instaló antes, y la persona no sabe que el registro anterior existió ni que se perdió.

## Alternativa más barata
Lo que propone el informe: devolver el error al final de install. Es más corto, pero deja la instalación hecha, falla en el último paso y obliga a arreglar el JSON a mano para que update vuelva a funcionar. Respaldar y avisar cuesta unas pocas líneas más, no bloquea a nadie y conserva el original para recuperarlo.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `pkg/installer/manifest.go`, con el test de `pkg/installer/hcd124_manifest_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:34 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD124ManifestIlegibleSeRespalda ./pkg/installer/` (salida 1)
      --- FAIL: TestHCD124ManifestIlegibleSeRespalda (0.02s)
          --- FAIL: TestHCD124ManifestIlegibleSeRespalda/JSON_inválido:_respalda,_avisa_y_escribe_uno_nuevo (0.01s)
              hcd124_manifest_test.go:31: se esperaba una copia manifest.json.corrupt-*, hay []
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.396s
      FAIL
- 2026-12-12 12:34 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD124ManifestIlegibleSeRespalda ./pkg/installer/` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.243s

## Siguiente
Cerrada con aprobación sobre la revisión d929f5398694.
