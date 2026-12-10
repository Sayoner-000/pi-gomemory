# La documentación y doctor describen pi-cc-extensions como retirado y las extensiones TUI propias

ID: HCD-103
Tipo: fix
Carril: fast
Motivo: Fix de documentación con reproducción clara y sin decisiones abiertas

## Intención
Que usage.md, installation.md, architecture.md y el consejo de doctor reflejen que desde HCD-097 pi-gomemory retira pi-cc-extensions y usa su pie y extensiones TUI propias (HCD-097 a HCD-101)

## Reproducción
`go test ./pkg/installer -run TestHCD103 -count=1` falla. Cuatro sitios siguen describiendo `pi-cc-extensions` como instalado y configurado por pi-gomemory, cuando HCD-097 lo retiró:

- `docs/usage.md`: «install fija `showStartupHeader` en `false`», el thinking «sin interferir con pi-cc-extensions», el `❯` de pi-cc-extensions en el input y la superposición de cabecera.
- `docs/installation.md`: el launcher comprueba `pi-cc-extensions`, y el ejemplo de `doctor` muestra «Claude Code TUI (pi-cc-extensions) activo».
- `docs/architecture.md`: el diagrama, los recursos embebidos, la fusión de `~/.pi/agent/pi-cc-extensions.json`, el tipo `package` del catálogo, la sección `pi-cc-extensions:`, el `PromptEditor` y el glifo `↻` de `/tasks`, que HCD-101 cambió por `◇`.
- `doctor` (`pkg/installer/doctor.go`): ante `showStartupHeader: true` aconseja «ejecuta pi-gomemory-setup install», pero `install` ya no toca esa clave cuando el paquete lo instaló la persona.

## Alcance
Incluido: reescribir esos pasajes de `docs/usage.md`, `docs/installation.md` y `docs/architecture.md` con el comportamiento actual (retirada en HCD-097, pie propio y extensiones `extensions/gomemory-diff.ts`, `extensions/gomemory-context-view.ts` y `extensions/gomemory-mermaid.ts` con los motores de `pkg/tui`), y cambiar el consejo de `doctor` por uno que funcione.
Excluido: el historial de versiones (`docs/index.md`, `docs/releases/`), las tablas de hallazgos de `docs/known-issues.md` y los ADR, que registran decisiones pasadas; también cualquier cambio de comportamiento del instalador.

## ¿Qué pasa si no lo hacemos?
La documentación promete diffs y `/context` de un paquete que ya no se instala, el ejemplo de `doctor` no coincide con la salida real y el consejo de `doctor` manda a ejecutar `install`, que no resuelve el aviso.

## Alternativa más barata
Añadir una nota de «retirado en HCD-097» al principio de cada documento dejaría los pasajes contradictorios en su sitio y no corregiría el consejo de `doctor`.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla en `docs/usage.md`, `docs/installation.md`, `docs/architecture.md` y `pkg/installer/doctor.go` → `go test ./pkg/installer -run TestHCD103 -count=1`
- [x] 2. Verificar la regresión completa Go y Node (no requiere rojo propio) → `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs`

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 07:47 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run TestHCD103 -count=1` (salida 1)
          hcd103_test.go:49: docs/installation.md aún dice "Claude Code TUI (pi-cc-extensions)"
          hcd103_test.go:49: docs/architecture.md aún dice "│ pi-cc-extensions │"
          hcd103_test.go:49: docs/architecture.md aún dice "la configuración predeterminada de `pi-cc-extensions`"
          hcd103_test.go:49: docs/architecture.md aún dice "En `pi-cc-extensions.json` se conservan las claves del usuario"
          hcd103_test.go:49: docs/architecture.md aún dice "`package` (`pi-cc-extensions`"
          hcd103_test.go:49: docs/architecture.md aún dice "Pi-cc-extensions los muestra"
          hcd103_test.go:49: docs/architecture.md aún dice "pi-cc-extensions:"
          hcd103_test.go:49: docs/architecture.md aún dice "`PromptEditor` de pi-cc-extensions"
          hcd103_test.go:49: docs/architecture.md aún dice "se pinta ↻"
          hcd103_test.go:56: docs/architecture.md no describe gomemory-diff.ts
          hcd103_test.go:56: docs/architecture.md no describe gomemory-context-view.ts
          hcd103_test.go:56: docs/architecture.md no describe gomemory-mermaid.ts
          hcd103_test.go:56: docs/architecture.md no describe pkg/tui
          hcd103_test.go:56: docs/architecture.md no describe HCD-097
          hcd103_test.go:60: docs/usage.md no explica la retirada de pi-cc-extensions (HCD-097)
      --- FAIL: TestHCD103DoctorBannerAdvice (0.00s)
          hcd103_test.go:71: doctor aconseja install, que ya no cambia showStartupHeader
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.306s
      FAIL
- 2026-12-10 07:48 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run TestHCD103 -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.505s
- 2026-12-10 07:48 -05:00 · tarea 2 · verde · caducada · `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (17.870417ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (1.107458ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.6685ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.065834ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.040041ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.356458ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.062458ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.035208ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.299458ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1237.122166ms)
      ✔ single-tag byte-exact snapshot ignores working tree (171.691458ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (233.077917ms)
      ℹ tests 76
      ℹ suites 0
      ℹ pass 76
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1548.049042
- 2026-12-10 07:50 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run TestHCD103 -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.212s
- 2026-12-10 07:50 -05:00 · tarea 2 · verde · vigente · `go build ./... && go vet ./... && go test ./... && node --test tests/*.test.mjs` (salida 0)
      ✔ HCD-098 thinking: formatea duración, vista previa colapsada y actualiza setHiddenThinkingLabel (17.216292ms)
      ✔ HCD-099 thinking live: extrae titular, renderiza avances con glifos en vivo y parchea AssistantMessageComponent (0.594291ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.4155ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.049834ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.034833ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.509792ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.090167ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.045125ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.502792ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1120.183333ms)
      ✔ single-tag byte-exact snapshot ignores working tree (167.037167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (263.538125ms)
      ℹ tests 76
      ℹ suites 0
      ℹ pass 76
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 0
      ℹ todo 0
      ℹ duration_ms 1454.805083

## Siguiente
Cerrada con aprobación sobre la revisión 063029ad3017.
