# sync solo marca updated si la versión instalada avanzó (H-02)

ID: HCD-121
Tipo: fix
Carril: fast
Motivo: fix con reproducción clara (H-02, ACR C-004), criterio de cierre definido en el informe

## Intención
Que pi-gomemory-setup sync compruebe tras el actualizador que la versión instalada avanzó y, si no, informe failed con el motivo en vez de un éxito falso

## Reproducción
Origen: hallazgo H-02 (ACR C-004) del informe de auditoría ACR + ADM del 2026-12-12 sobre 4e15f07. El informe llega a main con el PR #30.

En `pkg/installer/sync.go`, la función `Sync` solo considera un fallo si `updateTool` termina con un código distinto de 0. Después asigna `r.Action = "updated"` y `r.To = liveVersion(p)` sin comparar con `r.From`, y escribe `states[i].Current = r.To` con `Error` vacío.

1. Un tool está en 1.0.0 y la última versión publicada es 2.0.0.
2. Su comando de actualización termina con código 0, pero no cambia el binario.
3. `pi-gomemory-setup sync --yes` imprime `✓ <tool> actualizado a 1.0.0`, el JSON informa `action="updated"` y la persona da por actualizado algo que no lo está.

Test de regresión: `go test -run TestHCD121SyncVerifiesVersionAdvanced ./pkg/installer/`

## Alcance
Incluido: tras un `updateTool` sin error, `Sync` (`pkg/installer/sync.go`) relee la versión instalada. Solo informa `updated` si avanzó respecto a `From`, según el criterio que eligió la persona: con versiones semver estables, `To` debe ser mayor que `From`; si `To` no es comparable, basta con que no esté vacía y sea distinta de `From`. Un avance parcial, de 1.0 a 1.5 con 2.0 publicada, cuenta como `updated`. En cualquier otro caso informa `failed` con un `Error` que dice en qué versión sigue el tool, muestra `⚠` con el comando manual y no da por buena la versión en la caché. Se añade el test de regresión en `pkg/installer/hcd121_sync_test.go`.
Excluido: la rama de instalación (`installed`), que ya comprueba que el binario aparece; H-01 y H-03 a H-07; `RunDepsUpdate` y `UpdateDeps`; exigir que se alcance la versión `Latest`, que la persona descartó.

## ¿Qué pasa si no lo hacemos?
`sync` puede informar de que un tool está actualizado cuando el actualizador oficial no hizo nada: sin red, por un canal fijado o con un binario de otro PATH. La persona y los scripts que leen `--json` confían en un `updated` falso, y el problema solo se ve en el siguiente aviso de versión.

## Alternativa más barata
Comparar solo `To != From`. Se descarta como único criterio porque daría por actualizado un cambio a una versión menor. Con semver estable se usa `IsNewer`, que ya existe, y la igualdad queda como respaldo para versiones no comparables. El coste es el mismo.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `pkg/installer/sync.go` (`Sync`), con el test de `pkg/installer/hcd121_sync_test.go` → re-ejecutar la reproducción

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-12 12:15 -05:00 · tarea 1 · rojo observado · caducada · `go test -count=1 -run TestHCD121SyncVerifiesVersionAdvanced ./pkg/installer/` (salida 1)
      --- FAIL: TestHCD121SyncVerifiesVersionAdvanced (0.45s)
          --- FAIL: TestHCD121SyncVerifiesVersionAdvanced/actualizador_sin_efecto (0.15s)
              hcd121_sync_test.go:53: acción = "updated", quería "failed" ({Name:codegraph Action:updated From:1.0.0 To:1.0.0 Error:})
                  [38;2;145;169;197m    ✓ pi al día (1.0.0)[0m
                  [38;2;145;169;197m    → actualizando codegraph (1.0.0 → 2.0.0)…[0m
                  [38;2;145;169;197m    ✓ codegraph actualizado a 1.0.0[0m
          --- FAIL: TestHCD121SyncVerifiesVersionAdvanced/actualizador_que_retrocede (0.13s)
              hcd121_sync_test.go:53: acción = "updated", quería "failed" ({Name:codegraph Action:updated From:1.5.0 To:1.0.0 Error:})
                  [38;2;145;169;197m    ✓ pi al día (1.0.0)[0m
                  [38;2;145;169;197m    → actualizando codegraph (1.5.0 → 2.0.0)…[0m
                  [38;2;145;169;197m    ✓ codegraph actualizado a 1.0.0[0m
      FAIL
      FAIL	pi-gomemory/pkg/installer	1.053s
      FAIL
- 2026-12-12 12:16 -05:00 · tarea 1 · verde · vigente · `go test -count=1 -run TestHCD121SyncVerifiesVersionAdvanced ./pkg/installer/` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.886s

## Siguiente
Cerrada con aprobación sobre la revisión 9c111e2af66b.
