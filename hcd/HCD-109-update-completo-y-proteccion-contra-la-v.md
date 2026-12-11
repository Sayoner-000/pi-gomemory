# update completo y protección contra la vuelta atrás de versión

ID: HCD-109
Tipo: fix
Carril: fast
Motivo: Vía rápida: fallo reproducido y decisiones (bloquear, 6 cambios) ya tomadas por la persona

## Intención
Que ningún install (make install, build local o binario viejo) sustituya una versión más nueva instalada, y que pi-gomemory-setup update termine solo cuando el binario, el manifiesto y los componentes quedan en la última release, comprobándolo. Además, al abrir `pi-gomemory`, el launcher trae e instala las versiones nuevas de pi-gomemory y de sus componentes antes de abrir Pi, siempre por el canal oficial de cada uno (GitHub Releases con SHA256SUMS, `mem update -y`, `pi update --self`, `codegraph upgrade`, `herdr update`).

Decisiones de la persona (memorias 866 y 868):
- Vuelta atrás: `install` la bloquea con salida ≠ 0; solo continúa con `--allow-downgrade`.
- Alcance: los 6 cambios (bloqueo, Makefile, marca de build local, comprobación final del update, resumen final y doctor) más la autoactualización al abrir.
- Al abrir: automático y bloqueante, sin preguntar; consulta en red como mucho una vez por hora con timeout corto; sin red o con un fallo, Pi se abre igual.
- Builds locales: `make install` falla salvo con `DEV=1`; con `DEV=1` el build queda marcado como local y el siguiente arranque lo reemplaza por la release oficial.
- Desactivar: con la variable que ya existe, `PI_GOMEMORY_NO_UPDATE_CHECK` (HCD-037).

## Reproducción
1. Instalación con la release v1.42.0 (`~/.pi-gomemory/manifest.json` con `"version": "v1.42.0"`).
2. Desde un clon atrasado (tag v1.40.0) se ejecuta `make install` (o `go build` seguido de `./pi-gomemory-setup install`).
3. Resultado observado el 2026-12-10 a las 18:41 (memoria 865): `~/.local/bin/pi-gomemory-setup version` devuelve `v1.40.0` (`go version -m` da `CGO_ENABLED=1`, `vcs.revision=23eb264`), el manifiesto vuelve a `v1.40.0` y nada avisa.
4. Al abrir `pi-gomemory`, el launcher solo lee la caché del arranque anterior, pregunta `[s/N]` con 10 s de espera (si no hay respuesta, no actualiza) y refresca en segundo plano: la release nueva no se instala.

Comprobación automatizada: `go test ./pkg/installer -run TestHCD109Downgrade -count=1` (un install v1.40.0 sobre un manifiesto v1.42.0 debe fallar sin tocar nada).

## Alcance
Incluido: bloqueo de la vuelta atrás en `install` (`--allow-downgrade`, que también reenvía `update`); `make install` solo con `DEV=1`, validación antes de copiar y marca `main.buildSource=local`; `version --verbose` y `doctor` muestran el origen del build; `update` reemplaza un build local por la release aunque tenga la misma versión base, comprueba al terminar el binario y el manifiesto y muestra un resumen; nuevo subcomando `auto-update` (consulta con TTL de 1 h y timeout corto, actualización no interactiva por el canal oficial de cada componente); el launcher llama a `auto-update` antes de abrir Pi en lugar de preguntar; ítem «Versión pi-gomemory» en doctor; pruebas y documentación (README, CHANGELOG).
Excluido: firmar los binarios o cambiar el canal de publicación; actualizar las skills externas desde el launcher (ya lo hace la extensión `extensions/gomemory-status.ts` con `skills-update --if-due`); cambiar la salida de `pi-gomemory-setup version` sin opciones, que consumen el banner y el launcher; actualizar paquetes npm fijados fuera de su pin (HCD-039).

## ¿Qué pasa si no lo hacemos?
Cualquier `make install` o build desde un clon atrasado vuelve a dejar una versión vieja sin avisar, como pasó con v1.42.0. Las releases nuevas tampoco llegan solas: hay que acordarse de ejecutar `update` o responder "s" en 10 s, y doctor no detecta el desfase.

## Alternativa más barata
Solo documentar «no uses make install» y dejar el aviso actual del launcher. Se descarta: no evita el error humano que ya ocurrió y la persona pidió que la actualización llegue sola y siempre por el canal oficial.


## Aclaraciones
<!-- - [ ] Q1. pregunta abierta   ·   - [x] Q1. pregunta → respuesta -->


## Checklist
- [x] 1. La reproducción ya no falla → go test ./pkg/installer -run '^TestHCD109Downgrade' -count=1
- [x] 2. Aceptar --allow-downgrade en install y reenviarlo desde update → go test ./pkg/installer ./ -run '^TestHCD109AllowDowngrade' -count=1
- [x] 3. Exponer en main.go el origen del build con main.buildSource y version --verbose → go test . -run '^TestHCD109BuildSource' -count=1
- [x] 4. Exigir DEV=1 en el Makefile (make install), marcar el build local y validar antes de copiar → go test . -run '^TestHCD109Makefile' -count=1
- [x] 5. Reemplazar con update (main.go) un build local por la release de igual versión base → go test . -run '^TestHCD109UpdateReplacesLocal' -count=1
- [x] 6. Comprobar al final de update (main.go) el binario y el manifiesto y mostrar el resumen → go test . -run '^TestHCD109UpdateVerifies' -count=1
- [x] 7. Añadir el subcomando auto-update no interactivo con TTL de 1 h y timeout corto → go test ./pkg/installer -run '^TestHCD109AutoUpdate' -count=1
- [x] 8. Hacer que el launcher llame a auto-update antes de abrir Pi, sin preguntar → go test ./pkg/installer -run '^TestHCD109Launcher' -count=1
- [x] 9. Añadir a doctor el ítem «Versión pi-gomemory» → go test ./pkg/installer -run '^TestHCD109Doctor' -count=1
- [x] 10. Documentar el comportamiento en README.md, docs/installation.md y CHANGELOG.md → go test . -run '^TestHCD109Docs' -count=1
- [x] 11. Regresión completa (sin rojo: tarea final de regresión) → go vet ./... && go test ./... -count=1 && node --test tests/
- [x] 12. Validación real en un HOME temporal: auto-update sube de v1.40.0 a v1.42.0 y un install viejo queda bloqueado (sin rojo: observación de extremo a extremo) → bash scripts/hcd109-e2e.sh

## Evidencia
<!-- La escribe `mem hcd verify`. Lo escrito a mano aquí no cuenta. -->
- 2026-12-10 18:54 -05:00 · tarea 1 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD109Downgrade' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd109_test.go:62:12: undefined: CheckDowngrade
      pkg/installer/hcd109_test.go:71:13: undefined: CheckDowngrade
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 18:55 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Downgrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.410s
- 2026-12-10 18:55 -05:00 · tarea 2 · rojo observado · caducada · `go test ./pkg/installer ./ -run '^TestHCD109AllowDowngrade' -count=1` (salida 1)
      --- FAIL: TestHCD109AllowDowngradeFlag (0.00s)
          hcd109_test.go:81: --allow-downgrade no se interpretó: {Yes:false NoWizard:false Theme: GlyphStyle: InstallFonts:<nil> FromUpdate:false AllowDowngrade:false} opción desconocida: --allow-downgrade
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.213s
      --- FAIL: TestHCD109AllowDowngradeForwarded (0.00s)
          main_hcd109_test.go:14: update no reenvía --allow-downgrade: ""
      FAIL
      FAIL	pi-gomemory	0.203s
      FAIL
- 2026-12-10 18:55 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer ./ -run '^TestHCD109AllowDowngrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.227s
      ok  	pi-gomemory	0.210s
- 2026-12-10 18:55 -05:00 · tarea 3 · rojo observado · caducada · `go test . -run '^TestHCD109BuildSource' -count=1` (salida 1)
      # pi-gomemory [pi-gomemory.test]
      ./main_hcd109_test.go:12:27: undefined: buildSource
      ./main_hcd109_test.go:13:30: undefined: buildSource
      ./main_hcd109_test.go:15:2: undefined: buildSource
      ./main_hcd109_test.go:16:12: undefined: versionLine
      ./main_hcd109_test.go:19:12: undefined: versionLine
      ./main_hcd109_test.go:22:2: undefined: buildSource
      ./main_hcd109_test.go:23:12: undefined: versionLine
      FAIL	pi-gomemory [build failed]
      FAIL
- 2026-12-10 18:55 -05:00 · tarea 3 · verde · caducada · `go test . -run '^TestHCD109BuildSource' -count=1` (salida 0)
      ok  	pi-gomemory	0.219s
- 2026-12-10 18:55 -05:00 · tarea 4 · rojo observado · caducada · `go test . -run '^TestHCD109Makefile' -count=1` (salida 1)
      --- FAIL: TestHCD109Makefile (0.00s)
          main_hcd109_test.go:40: make build no marca el binario como build local
      FAIL
      FAIL	pi-gomemory	0.191s
      FAIL
- 2026-12-10 18:56 -05:00 · tarea 4 · verde · caducada · `go test . -run '^TestHCD109Makefile' -count=1` (salida 0)
      ok  	pi-gomemory	0.213s
- 2026-12-10 18:56 -05:00 · tarea 5 · rojo observado · caducada · `go test . -run '^TestHCD109UpdateReplacesLocal' -count=1` (salida 1)
      # pi-gomemory [pi-gomemory.test]
      ./main_hcd109_test.go:82:3: unknown field download in struct literal of type updateDeps
      ./main_hcd109_test.go:91:3: unknown field installedVersion in struct literal of type updateDeps
      ./main_hcd109_test.go:92:3: unknown field outdated in struct literal of type updateDeps
      ./main_hcd109_test.go:158:4: d.outdated undefined (type updateDeps has no field or method outdated)
      FAIL	pi-gomemory [build failed]
      FAIL
- 2026-12-10 18:56 -05:00 · tarea 6 · rojo observado · caducada · `go test . -run '^TestHCD109UpdateVerifies' -count=1` (salida 1)
      # pi-gomemory [pi-gomemory.test]
      ./main_hcd109_test.go:82:3: unknown field download in struct literal of type updateDeps
      ./main_hcd109_test.go:91:3: unknown field installedVersion in struct literal of type updateDeps
      ./main_hcd109_test.go:92:3: unknown field outdated in struct literal of type updateDeps
      ./main_hcd109_test.go:158:4: d.outdated undefined (type updateDeps has no field or method outdated)
      FAIL	pi-gomemory [build failed]
      FAIL
- 2026-12-10 18:57 -05:00 · tarea 5 · verde · caducada · `go test . -run '^TestHCD109UpdateReplacesLocal' -count=1` (salida 0)
      ok  	pi-gomemory	0.344s
- 2026-12-10 18:57 -05:00 · tarea 6 · verde · caducada · `go test . -run '^TestHCD109UpdateVerifies' -count=1` (salida 0)
      ok  	pi-gomemory	0.197s
- 2026-12-10 18:58 -05:00 · tarea 7 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD109AutoUpdate' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd109_test.go:41:13: undefined: RunAutoUpdate
      pkg/installer/hcd109_test.go:51:2: undefined: RunAutoUpdate
      pkg/installer/hcd109_test.go:52:2: undefined: RunAutoUpdate
      pkg/installer/hcd109_test.go:66:13: undefined: RunAutoUpdate
      pkg/installer/hcd109_test.go:77:10: undefined: autoUpdateProbeTimeout
      pkg/installer/hcd109_test.go:78:2: undefined: autoUpdateProbeTimeout
      pkg/installer/hcd109_test.go:79:21: undefined: autoUpdateProbeTimeout
      pkg/installer/hcd109_test.go:90:10: undefined: RunAutoUpdate
      pkg/installer/hcd109_test.go:103:14: undefined: autoUpdateSelf
      pkg/installer/hcd109_test.go:104:2: undefined: autoUpdateSelf
      pkg/installer/hcd109_test.go:104:2: too many errors
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 18:58 -05:00 · tarea 7 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109AutoUpdate' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.518s
- 2026-12-10 18:58 -05:00 · tarea 8 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD109Launcher' -count=1` (salida 1)
      --- FAIL: TestHCD109LauncherAutoUpdates (0.00s)
          hcd109_test.go:189: el launcher no ejecuta "pi-gomemory-setup auto-update || true"
      FAIL
      FAIL	pi-gomemory/pkg/installer	0.214s
      FAIL
- 2026-12-10 18:59 -05:00 · tarea 8 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Launcher' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.221s
- 2026-12-10 18:59 -05:00 · tarea 9 · rojo observado · caducada · `go test ./pkg/installer -run '^TestHCD109Doctor' -count=1` (salida 1)
      # pi-gomemory/pkg/installer [pi-gomemory/pkg/installer.test]
      pkg/installer/hcd109_test.go:229:11: undefined: versionDoctorItem
      FAIL	pi-gomemory/pkg/installer [build failed]
      FAIL
- 2026-12-10 18:59 -05:00 · tarea 9 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Doctor' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.231s
- 2026-12-10 19:00 -05:00 · tarea 10 · rojo observado · caducada · `go test . -run '^TestHCD109Docs' -count=1` (salida 1)
      --- FAIL: TestHCD109Docs (0.00s)
          main_hcd109_test.go:179: README sigue describiendo la pregunta [s/N] del launcher
          main_hcd109_test.go:183: README y docs/installation.md deben explicar make install DEV=1 y auto-update
          main_hcd109_test.go:183: README y docs/installation.md deben explicar make install DEV=1 y auto-update
          main_hcd109_test.go:188: CHANGELOG [Unreleased] no recoge HCD-109
          main_hcd109_test.go:192: la ayuda no documenta version [--verbose]
      FAIL
      FAIL	pi-gomemory	0.218s
      FAIL
- 2026-12-10 19:00 -05:00 · tarea 10 · verde · caducada · `go test . -run '^TestHCD109Docs' -count=1` (salida 0)
      ok  	pi-gomemory	0.225s
- 2026-12-10 19:00 -05:00 · tarea 11 · falló · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/` (salida 1)
       settings.json[0m
        [38;2;34;227;247m✓[0m Banner gomemory                  [38;2;145;169;197mcabecera gomemory activa[0m
        [38;2;34;227;247m✓[0m Skills gomemory en Pi            [38;2;145;169;197m22 skills cargadas[0m
        [38;2;34;227;247m✓[0m Skills de gomemory al día        [38;2;145;169;197m22 coinciden con la fuente elegida[0m
        [38;2;145;169;197m→[0m Procedencia de skills de gomemory [38;2;145;169;197m0 copias íntegras de mem seleccionadas · base embebida sin versión verificable · sin copia íntegra de mem; fuente elegida embebida (se conservan ediciones de Pi): adversarial-consensus-review, atomic-decomposition, constitution, data-intensive-design, defensive-qa-audit, hcd, hcd-analyze, hcd-approve, hcd-clarify, hcd-close, hcd-define, hcd-implement, hcd-slice, hcd-tasks, hcd-verify, instincts, iterative-retrieval, search-first, socratica, strategic-compact, verify-loop[0m
        [38;2;244;198;107m⚠[0m Skills externas                  [38;2;145;169;197mfaltan impeccable, frontend-design, playwright-cli en ~/.agents/skills; ejecuta pi-gomemory-setup skills-update (requiere npx)[0m
        [38;2;145;169;197m→[0m Repositorio de skills            [38;2;145;169;197m~/.pi-gomemory/skills · 22 de gomemory, 0 del anfitrión, 0 colisiones resueltas[0m
        [38;2;34;227;247m✓[0m TUI Status Bar & Tokens          [38;2;145;169;197mextensión gomemory-status activa[0m
        [38;2;34;227;247m✓[0m Launcher Herdr (pi-gomemory)     [38;2;145;169;197m/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/TestInstallAllUsesEmbeddedAssetsAndLeavesCwdClean2855786895/001/.local/bin/pi-gomemory[0m
        Nota de Anthropic: con una suscripción de Claude en Pi, las solicitudes se facturan por token como uso extra, fuera de tu plan.
        Gestiona el uso extra en https://claude.ai/settings/usage
        Aviso de arranque desactivado. Puedes reactivarlo en /settings → Anthropic extra usage.
      FAIL
      FAIL	pi-gomemory/pkg/installer	100.703s
      ok  	pi-gomemory/pkg/tui	0.116s
      FAIL
- 2026-12-10 19:06 -05:00 · tarea 11 · verde · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (113.833583ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.426292ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (1.011791ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.215084ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.704583ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.082958ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.058416ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.399833ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1099.308541ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.170292ms)
      ✔ single-tag byte-exact snapshot ignores working tree (162.323167ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (240.309416ms)
      ℹ tests 92
      ℹ suites 0
      ℹ pass 91
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1454.9015
- 2026-12-10 19:08 -05:00 · tarea 12 · falló · caducada · `bash scripts/hcd109-e2e.sh` (salida 1)
      .49.0/term_plan9.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/term_unix_bsd.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/go.sum: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/term.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/README.md: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/term_test.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/CONTRIBUTING.md: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/term_unsupported.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/term_unix.go: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0/codereview.cfg: Permission denied
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x/term@v0.49.0: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org/x: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod/golang.org: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg/mod: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go/pkg: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v/go: Directory not empty
      rm: /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.fPX8KjbV8v: Directory not empty
- 2026-12-10 19:09 -05:00 · tarea 12 · verde · caducada · `bash scripts/hcd109-e2e.sh` (salida 0)
      Última release oficial: v1.42.0
      == A) auto-update desde v1.40.0
      ==> Actualizando por el canal oficial antes de abrir Pi:
      ==> Actualizando pi-gomemory (v1.40.0 → v1.42.0)...
      ==> Actualizando v1.40.0 → v1.42.0 (release oficial)...
      Resumen del update:
        ✓ binario     v1.42.0 (release oficial) · /private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.WP2bLyk3zN/bin/pi-gomemory-setup
        ✓ manifiesto  v1.42.0 · /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.WP2bLyk3zN/.pi-gomemory/manifest.json
      ✓ A) binario y manifiesto en v1.42.0
      == B) install v1.40.0 sobre v1.42.0
      [38;2;255;119;127m✗ Falló la instalación: vuelta atrás bloqueada: este binario es v1.40.0 y ya está instalada v1.42.0 (manifiesto /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.WP2bLyk3zN/.pi-gomemory/manifest.json). Actualiza por el canal oficial con `pi-gomemory-setup update`; para forzarlo usa --allow-downgrade[0m
      ✓ B) bloqueado; la instalación sigue en v1.42.0
- 2026-12-10 19:09 -05:00 · tarea 1 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Downgrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.300s
- 2026-12-10 19:09 -05:00 · tarea 2 · verde · caducada · `go test ./pkg/installer ./ -run '^TestHCD109AllowDowngrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.188s
      ok  	pi-gomemory	0.177s
- 2026-12-10 19:10 -05:00 · tarea 3 · verde · caducada · `go test . -run '^TestHCD109BuildSource' -count=1` (salida 0)
      ok  	pi-gomemory	0.179s
- 2026-12-10 19:10 -05:00 · tarea 4 · verde · caducada · `go test . -run '^TestHCD109Makefile' -count=1` (salida 0)
      ok  	pi-gomemory	0.175s
- 2026-12-10 19:10 -05:00 · tarea 5 · verde · caducada · `go test . -run '^TestHCD109UpdateReplacesLocal' -count=1` (salida 0)
      ok  	pi-gomemory	0.182s
- 2026-12-10 19:10 -05:00 · tarea 6 · verde · caducada · `go test . -run '^TestHCD109UpdateVerifies' -count=1` (salida 0)
      ok  	pi-gomemory	0.185s
- 2026-12-10 19:10 -05:00 · tarea 7 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109AutoUpdate' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.420s
- 2026-12-10 19:10 -05:00 · tarea 8 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Launcher' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.185s
- 2026-12-10 19:10 -05:00 · tarea 9 · verde · caducada · `go test ./pkg/installer -run '^TestHCD109Doctor' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.192s
- 2026-12-10 19:10 -05:00 · tarea 10 · verde · caducada · `go test . -run '^TestHCD109Docs' -count=1` (salida 0)
      ok  	pi-gomemory	0.182s
- 2026-12-10 19:10 -05:00 · tarea 11 · verde · caducada · `go vet ./... && go test ./... -count=1 && node --test tests/` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (113.376667ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (1.002166ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.09ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.049084ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.363584ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.06375ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.046041ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.292875ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1027.830084ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.168292ms)
      ✔ single-tag byte-exact snapshot ignores working tree (149.533834ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (239.093792ms)
      ℹ tests 92
      ℹ suites 0
      ℹ pass 91
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1350.048125
- 2026-12-10 19:12 -05:00 · tarea 1 · verde · vigente · `go test ./pkg/installer -run '^TestHCD109Downgrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.279s
- 2026-12-10 19:12 -05:00 · tarea 2 · verde · vigente · `go test ./pkg/installer ./ -run '^TestHCD109AllowDowngrade' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.244s
      ok  	pi-gomemory	0.234s
- 2026-12-10 19:12 -05:00 · tarea 3 · verde · vigente · `go test . -run '^TestHCD109BuildSource' -count=1` (salida 0)
      ok  	pi-gomemory	0.189s
- 2026-12-10 19:12 -05:00 · tarea 4 · verde · vigente · `go test . -run '^TestHCD109Makefile' -count=1` (salida 0)
      ok  	pi-gomemory	0.184s
- 2026-12-10 19:12 -05:00 · tarea 5 · verde · vigente · `go test . -run '^TestHCD109UpdateReplacesLocal' -count=1` (salida 0)
      ok  	pi-gomemory	0.170s
- 2026-12-10 19:12 -05:00 · tarea 6 · verde · vigente · `go test . -run '^TestHCD109UpdateVerifies' -count=1` (salida 0)
      ok  	pi-gomemory	0.173s
- 2026-12-10 19:12 -05:00 · tarea 7 · verde · vigente · `go test ./pkg/installer -run '^TestHCD109AutoUpdate' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.426s
- 2026-12-10 19:12 -05:00 · tarea 8 · verde · vigente · `go test ./pkg/installer -run '^TestHCD109Launcher' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.179s
- 2026-12-10 19:12 -05:00 · tarea 9 · verde · vigente · `go test ./pkg/installer -run '^TestHCD109Doctor' -count=1` (salida 0)
      ok  	pi-gomemory/pkg/installer	0.223s
- 2026-12-10 19:12 -05:00 · tarea 10 · verde · vigente · `go test . -run '^TestHCD109Docs' -count=1` (salida 0)
      ok  	pi-gomemory	0.212s
- 2026-12-10 19:12 -05:00 · tarea 11 · verde · vigente · `go vet ./... && go test ./... -count=1 && node --test tests/` (salida 0)
      ✔ HCD-104 thinking patch: sustituye MouseRegion por runIndex, preserva clic/Ctrl+T, ticks sin /tokens y limpia en shutdown (112.278834ms)
      ✔ resolveActiveTaskId: no salta atrás a tareas stale/unverified mientras haya pending (0.601792ms)
      ✔ resolveActiveTaskId: sin pending, prioriza failed antes que stale (0.128916ms)
      ✔ resolveActiveTaskId: cuando no quedan pending ni failed, enfoca la primera stale (0.084916ms)
      ✔ HCD-079 stale en implement: se pinta como progreso, sin warning ni ◇ (0.680333ms)
      ✔ HCD-079 stale en verify: mantiene ◇ warning (0.137167ms)
      ✔ HCD-079 stale en close: mantiene ◇ warning (0.141375ms)
      ✔ renderTasksTree: stale inactiva en verify usa warning ◇ y llamadas completadas no quedan grises (dim) (0.915542ms)
      ✔ HCD-079 mem real: stale sin alerta en implement y verify --stale sin comando la revalida (1092.865625ms)
      ✔ HCD-106 tasks contraste: tareas pendientes y pistas de scroll/resumen usan muted (>=4.5:1) (0.222459ms)
      ✔ single-tag byte-exact snapshot ignores working tree (170.920792ms)
      ✔ record-only mismatches are unknown; export missing canonical fails before writes (243.964167ms)
      ℹ tests 92
      ℹ suites 0
      ℹ pass 91
      ℹ fail 0
      ℹ cancelled 0
      ℹ skipped 1
      ℹ todo 0
      ℹ duration_ms 1428.458791
- 2026-12-10 19:14 -05:00 · tarea 12 · verde · vigente · `bash scripts/hcd109-e2e.sh` (salida 0)
      Última release oficial: v1.42.0
      == A) auto-update desde v1.40.0
      ==> Actualizando por el canal oficial antes de abrir Pi:
      ==> Actualizando pi-gomemory (v1.40.0 → v1.42.0)...
      ==> Actualizando v1.40.0 → v1.42.0 (release oficial)...
      Resumen del update:
        ✓ binario     v1.42.0 (release oficial) · /private/var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Sc6g2BeFYu/bin/pi-gomemory-setup
        ✓ manifiesto  v1.42.0 · /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Sc6g2BeFYu/.pi-gomemory/manifest.json
      ✓ A) binario y manifiesto en v1.42.0
      == B) install v1.40.0 sobre v1.42.0
      [38;2;255;119;127m✗ Falló la instalación: vuelta atrás bloqueada: este binario es v1.40.0 y ya está instalada v1.42.0 (manifiesto /var/folders/34/jwxjynms09b21_4rb72hqxk80000gn/T/tmp.Sc6g2BeFYu/.pi-gomemory/manifest.json). Actualiza por el canal oficial con `pi-gomemory-setup update`; para forzarlo usa --allow-downgrade[0m
      ✓ B) bloqueado; la instalación sigue en v1.42.0

## Siguiente
Cerrada con aprobación sobre la revisión 92cb77344b41.
