# Informe ACR + ADM — `feature/update-y-doctor` (HCD-135/136)

**Fecha:** 2026-12-17
**Revisión auditada:** `fa4aa5e876771ac0a98fe1d47806f6a8f5810695` (tree `d7482d6f8b3c6eb48de90b0617b10e51703e05e2`), rama `feature/update-y-doctor`, **árbol sucio**.
**Digest congelado:** `b3d83e001b92b999036e22521c93813d759cafbfd4edd98be69a467b6fe9c330` (`git diff HEAD`, sha256) + archivos nuevos `pkg/installer/doctor_fix.go` (`719018d4…`) y `pkg/installer/hcd136_doctor_test.go` (`f0d0614b…`).
**Objetivo:** `main.go`, `extensions/gomemory-status.ts`, `pkg/installer/autoupdate.go`, `pkg/installer/doctor.go`, `pkg/installer/doctor_fix.go` (nuevo), `pkg/installer/hcd076_componentes_test.go`, `pkg/installer/hcd131_test.go`, `pkg/installer/hcd136_doctor_test.go` (nuevo), `tests/gomemory-status.test.mjs`. HCD-135/136 se leyeron como contexto, no se auditan.
**Autorización:** solo lectura. `fix_authorized=false`; **no se modificó código de producción**.

---

## Parte A — Adversarial Consensus Review (ACR)

| Campo | Valor |
|---|---|
| ID del ledger | `acr_8e54992e-0247-4a12-984f-77d21156a7e7` |
| Target | Diff de trabajo congelado sobre `fa4aa5e8` + 2 archivos nuevos |
| Revisores | A y B (subagentes `general`, prompts independientes, sin intercambio de hallazgos) |
| Independencia | **degraded** — mismo modelo (`hy4-flash-free`), contextos aislados |
| Rondas de revisión / corrección | 1 / 0 (corrección no autorizada) |
| Conteo | 1 confirmado, 4 sospechosos, 0 contradicciones, 0 info |

### Consenso

| ID | Estado | Severidad | Defecto | Fuentes |
|---|---|---|---|---|
| C-001 | SUSPECT | MEDIA | En `/update`, el `pi-gomemory-setup update --yes` interno reconcilia todos los tools: las desmarcaciones del selector no tienen efecto sobre los tools opcionales | A-001 |
| C-002 | SUSPECT | MEDIA | Tras retirar `/componentes`, las guías (`docs/usage.md`, `docs/installation.md`, `docs/index.md`, `docs/Guia-PI-GOMEMORY.html`) siguen instruyéndolo; solo se actualizó `README.md` | A-002 |
| C-003 | **CONFIRMED** | MEDIA | Timeout de 180 s de `/doctor --fix` inferior al peor caso del CLI Go (~230 s): el handler puede informar fallo genérico tras remediación parcial, sin re-diagnóstico | A-003 + B-002 |
| C-004 | SUSPECT | MEDIA | `cleanBrokenSkillSymlinks` elimina todo symlink roto sin comprobar propiedad, incluidos enlaces creados por la persona; contradice `SyncSkillRepo` y el *Excluido* de HCD-136 | B-001 |
| C-005 | SUSPECT | BAJA | El test de `RunDoctorFix` simula el re-diagnóstico con items `OK` escritos a mano: pasaría aunque `mem`/`codegraph` fueran no-ops | B-003 |

**Evidencia de C-003:** `extensions/gomemory-status.ts` invoca `doctor --fix --json` con `{ timeout: 180_000 }`; `pkg/installer/doctor_fix.go:38,47` fija 60 s (`mem doctor --fix --yes`) y 120 s (`codegraph index`), y ejecuta `RunDoctor` antes y después (`doctor_fix.go:72,116`); cada `RunDoctor` suma ~25 s de sondas (`doctor.go:181,446,544`). 2×25 + 60 + 120 ≈ 230 s > 180 s. Ambos revisores llegaron al mismo mecanismo por rutas distintas (evidencia `probabilistic` y `contract`).

> **VERDICT: APPROVED.** No hay defectos CRÍTICOS ni ALTOS **confirmados por ambos revisores**, ni contradicciones severas. C-003 queda abierta como MEDIA confirmada. APPROVED **no** autoriza commit, push, merge, publicación ni release, y **no** implica ausencia de defectos altos detectados por la ADM (ver H-01).

---

## Parte B — Auditoría Defensiva Multilenguaje (ADM)

### 1. Resumen de salud del código

**Lenguajes / tecnologías detectadas**
- Producción: Go (`main.go`, `pkg/installer/*.go`), TypeScript (`extensions/gomemory-status.ts`), Markdown (HCD/README), shell no auditado (`.tmp-ver-hcd135.sh`, sin seguimiento).
- Pruebas: Go (`pkg/installer/*_test.go`), Node (`tests/*.test.mjs`).

**Nivel de riesgo general:** **Alto** — el cambio añade una superficie de remediación que escribe `settings.json`, `mcp.json`, skills, tema, extensiones y launcher, invocada desde un borde interactivo (`/doctor`, `/update`).

**Evaluación breve.** La implementación es cuidadosa en lo estructural: sustituye `/componentes` por `/update` sin alias, usa listas de argumentos en lugar de shell, aplica timeouts y `WaitDelay`, clasifica hallazgos por categoría, re-diagnostica después de remediar y calcula `post_action`. El punto débil está en decidir con datos no confiables: se ignora un error de lectura de preferencias en una ruta que escribe, se acepta un filtro `--only=` vacío como "sin filtro" y se trata la salida JSON de un comando fallido como diagnóstico limpio. Tres patrones ya corregidos en este repo reaparecen (H-01, H-03; ver memorias 953, 789 y 970), por lo que se califican como **regresiones**.

**Resultado:** 5 hallazgos — 0 críticos, 1 alto, 3 medios, 1 bajo. Inspección dirigida sobre el diff congelado; no garantiza ausencia de defectos fuera del alcance.

#### Cobertura y validación

| Comprobación | Resultado |
|---|---|
| `git rev-parse HEAD` + `git status --short` + SHA del diff | Pasa — HEAD y SHA coinciden; árbol sucio |
| `go vet ./...` | **Pasa** (exit 0, sin salida) |
| `go test ./...` | **Pasa** — `pi-gomemory`, `pkg/installer`, `pkg/tui` |
| `go test -race ./pkg/installer` | **Pasa** — 82.879 s, sin carreras |
| `node --test tests/*.test.mjs` | **Pasa** — 142 tests, 141 pass, 1 skipped |
| `node --test tests/gomemory-status.test.mjs` | **Pasa** — 20/20 |
| `git diff --check` | **Pasa** (exit 0) |
| Reproducciones aisladas con datos `SYNTH-*` (3) | **Pasa** — H-01, H-02 y H-03 reproducidos sin tocar producción |
| `codegraph_explore` (callers, blast radius, contratos) | **Pasa** — usado para verificar H-01 y el consenso ACR |
| `tsc --noEmit` | **No disponible** — sin `package.json`/`tsconfig.json`/`tsc` en PATH; se usaron las pruebas Node |
| `govulncheck`, `staticcheck`, `gitleaks`, `semgrep`, `shellcheck` | **No disponibles** — no instalados; no se instaló nada en el host |
| `npm audit` | **No aplicable** — sin lockfile de Node |
| Búsqueda de secretos/PII en el diff | Sin secretos reales; solo marcadores sintéticos en reproducciones |

---

### 2. Hallazgos y fugas detectadas

| ID | Severidad | Estado | Problema |
|---|---|---|---|
| H-01 | Alta | CONFIRMADO (regresión) | `doctor --fix` repara el tema aunque `ui.json` sea ilegible y reescribe `settings.json` |
| H-02 | Media | CONFIRMADO | `--only=` vacío se interpreta como "sin filtro": remedia todas las categorías |
| H-03 | Media | CONFIRMADO | `mem doctor --json` con error pero JSON válido se informa como `OK` |
| H-04 | Media | CONFIRMADO | `doctor --fix` sale con código 0 aunque el re-diagnóstico siga en `FAIL` |
| H-05 | Baja | SOSPECHOSO | Salida de comandos externos acumulada sin límite de bytes |

#### H-01 — Remediación del tema con preferencias ilegibles (regresión)

- **Categoría:** Integridad / Error lógico — regresión del cierre HCD-120 (memoria 953, ACR 2026-12-12 C-003).
- **Severidad:** Alta · **Estado:** CONFIRMADO.
- **Ubicación:** `pkg/installer/doctor_fix.go:189-206` (`executeDoctorFix`, caso `FixIDHarnessTheme`); agrava `pkg/installer/doctor.go:139-160` y `pkg/installer/theme.go:166-191`.
- **Ruta de alcance:** Pi `/doctor` → «Remediar» o `/doctor --fix` → `pi.exec("pi-gomemory-setup", ["doctor","--fix","--json"])` → `main.go:901 runDoctorCmd` → `RunDoctorFix` → `executeDoctorFix(FixIDHarnessTheme)` → `InstallThemeByName` → `~/.pi/agent/themes/*.json` y `~/.pi/agent/settings.json`.
- **Análisis:** `ReadUIPrefs` está diseñado para devolver error y *no sobrescribir* una configuración ilegible (`pkg/installer/ui_prefs.go:98-100`, `:121-123`). `runThemeCmd` respeta ese contrato y aborta antes de instalar (`main.go:779-784`). El código nuevo hace `prefs, _ := ReadUIPrefs(...)`: con `ui.json` corrupto toma el tema por defecto, instala el tema y activa `theme=gomemory` en `settings.json`. La acción se marca `fixed` aunque se ha sobrescrito una elección ilegible del usuario. Además `RunDoctor` marca `FAIL`/`fixable` cualquier error de `os.Stat` sobre el tema, no solo `fs.ErrNotExist`, ampliando el disparador.
- **Evidencia:** copia aislada con `ui.json` corrupto sintético y `settings.json` con `theme=mi-tema-personal`:

  ```
  ui.json sigue corrupto="{\"theme\":" | acciones=[{ID:harness-theme Category:harness Status:fixed
  Detail:tema gomemory reinstalado en Pi}] | settings.theme=gomemory hideThinkingBlock=false
  ```

  Verificado además en código: `ui_prefs.go:101-137` vs `doctor_fix.go:195` vs `main.go:781-784`.
- **Código corregido propuesto (mínimo, estilo del proyecto):**
  ```go
  case FixIDHarnessTheme:
      if len(assets) == 0 {
          act.Status = "failed"
          act.Detail = "sin assets embebidos para reinstalar el tema"
          return act
      }
      prefs, err := ReadUIPrefs(opts.HomeDir)
      if err != nil {
          act.Status = "failed" // fail-fast: no reescribir tema ni settings.json
          act.Detail = fmt.Sprintf("no se puede reparar el tema: %v", err)
          return act
      }
      themeName := prefs.Theme
      if themeName == "" {
          themeName = DefaultThemeName
      }
      if err := InstallThemeByName(assets[0], opts.PiAgentDir, themeName); err != nil {
          act.Status = "failed"
          act.Detail = fmt.Sprintf("error reinstalando tema %s: %v", themeName, err)
          return act
      }
      act.Detail = fmt.Sprintf("tema %s reinstalado en Pi", themeName)
      return act
  ```
  Complemento: en `doctor.go:145`, tratar `os.Stat` con `errors.Is(err, fs.ErrNotExist)` y reportar otros errores como `FAIL` no remediable con el mensaje real (disciplina de HCD-125).
- **Validación del cierre:** ampliar `TestHCD136DoctorFix`: con `ui.json` corrupto sintético, `rep.Actions[0].Status == "failed"`, `settings.json` byte-idéntico y `themes/gomemory.json` no creado; con `ui.json` legible, la reparación sigue funcionando.

#### H-02 — `--only=` vacío: fail-open que remedia todas las categorías

- **Categoría:** Integridad / Éxito engañoso (fail-open).
- **Severidad:** Media · **Estado:** CONFIRMADO.
- **Ubicación:** `main.go:882-894`, `pkg/installer/doctor_fix.go:75-92`.
- **Ruta de alcance:** `pi-gomemory-setup doctor --fix --only=` o `/doctor --fix --only=` (`extensions/gomemory-status.ts`, `runFix`) → `runDoctorCmd` → `RunDoctorFix`.
- **Análisis:** `runDoctorCmd` omite segmentos vacíos (`if cat == "" { continue }`) y `RunDoctorFix` usa `len(allowed) == 0` como centinela de "sin filtro". Un filtro explícitamente vacío, `--only=,,,` o con coma final se convierte en "remediar todo lo seguro": `mem doctor --fix --yes`, `codegraph index` en el cwd, limpieza de symlinks, `skills-sync`, MCP, tema, extensiones y launcher. `ValidDoctorFixCategory` rechaza nombres desconocidos pero no distingue "ausente" de "presente pero vacío".
- **Evidencia:** copia aislada con dos hallazgos (memories + harness) e `only=[]string{""}`:

  ```
  only=[""] -> memCalled=true acciones=[{ID:mem-doctor-fix Category:memories Status:fixed ...}
  {ID:harness-launcher Category:harness Status:fixed ...}]
  ```
- **Código corregido propuesto (mínimo):**
  ```go
  // main.go, dentro de case strings.HasPrefix(a, "--only="):
  raw := strings.TrimPrefix(a, "--only=")
  if raw == "" {
      fmt.Fprintln(errOut, "--only requiere al menos una categoría")
      return 2
  }
  for _, part := range strings.Split(raw, ",") {
      cat := strings.ToLower(strings.TrimSpace(part))
      if cat == "" || !installer.ValidDoctorFixCategory(cat) {
          fmt.Fprintf(errOut, "categoría no válida en --only: %q (válidas: memories, codegraph, skills, harness)\n", cat)
          return 2
      }
      only = append(only, cat)
  }
  ```
  Y en `RunDoctorFix`, validar cada categoría recibida antes de construir `allowed`; si alguna es inválida, devolver el informe sin `actions` (fail-closed) en lugar de caer en "sin filtro".
- **Validación del cierre:** prueba que `RunDoctorFix(opts, []string{""})` y `RunDoctorFix(opts, []string{"memories,"})` no ejecuten acciones o solo `memories`; comprobación CLI de que `doctor --fix --only=` sale con código 2.

#### H-03 — `mem doctor --json` fallido con salida válida se considera `OK`

- **Categoría:** Éxito falso / Integridad — regresión del patrón corregido en `sync.go` (memoria 953).
- **Severidad:** Media · **Estado:** CONFIRMADO.
- **Ubicación:** `pkg/installer/doctor.go:455-491`, condición crítica en `:460`.
- **Ruta de alcance:** `pi-gomemory-setup doctor [--json] [--fix]` o `/doctor` → `RunDoctor` → `memDoctorItem` → `runMemDoctorJSON`. El resultado alimenta `Fixable`/`FixID` y, por tanto, el plan de `RunDoctorFix`.
- **Análisis:** `if err != nil && len(out) == 0` solo detecta fallos sin salida. `cmd.Output()` devuelve el `stdout` capturado aunque el proceso termine con código distinto de cero: si `mem doctor --json` escribe un JSON válido con `problems:0` y luego falla, el código sigue, hace `json.Unmarshal` con éxito y marca el ítem `OK`, `fixable=false`. El diagnóstico queda limpio y no se planifica remediación.
- **Evidencia:** copia aislada con `runMemDoctorJSON` inyectado con `{"version":"SYNTH-2.74.1","problems":0,...}` y `errors.New("exit status 2 (SYNTH)"`:

  ```
  exit!=0 con JSON válido -> status="OK" details="gomemory SYNTH-2.74.1 sin problemas" fixable=false
  ```
- **Código corregido propuesto (mínimo):**
  ```go
  out, err := runMemDoctorJSON()
  if errors.Is(err, exec.ErrNotFound) {
      item.Details = "mem no está en PATH; instala con /update"
      return item
  }
  if err != nil { // cualquier error, con o sin salida: no confiar en el JSON parcial
      item.Details = "no se pudo consultar `mem doctor --json`"
      return item
  }
  ```
  Si se conserva el JSON para diagnóstico, el estado debe ser `WARN` con el error, nunca `OK`.
- **Validación del cierre:** ampliar `TestHCD136DoctorJSON`: inyectar `(JSON válido, error)` y exigir `Status != "OK"` y `Fixable == false`; mantener `(JSON válido, nil)` → `OK`.

#### H-04 — `doctor --fix` reporta éxito (código 0) aunque persistan fallos

- **Categoría:** Éxito falso / Integridad.
- **Severidad:** Media · **Estado:** CONFIRMADO (demostrado por estructura de código; sin prueba aislada del CLI porque `main` no expone inyección del informe).
- **Ubicación:** `main.go:900-917`, específicamente `:912-917`.
- **Ruta de alcance:** `pi-gomemory-setup doctor --fix` desde script o terminal (y `/doctor --fix` en Pi, aunque el handler TS no lee el código de salida).
- **Análisis:** el código de salida depende solo de que alguna acción tenga `Status == "failed"`. Se ignoran `rep.After.Summary.Fail` y que un fix marcado `fixed` no resolvió el hallazgo. Un script `doctor --fix && ...` continúa aunque el problema persista. El handler de `/doctor --fix` tampoco consulta `r.killed`/`r.code` (solapa parcial con C-003), aunque sí muestra el `after.summary` en la interfaz.
- **Evidencia:** `main.go:912-917` — `for _, a := range rep.Actions { if a.Status == "failed" { return 1 } }; return 0`; sin lectura de `rep.After`.
- **Código corregido propuesto (mínimo):**
  ```go
  for _, a := range rep.Actions {
      if a.Status == "failed" {
          return 1
      }
  }
  if len(rep.Actions) > 0 && rep.After.Summary.Fail > 0 {
      return 1 // se aplicaron remedios pero el re-diagnóstico sigue en FAIL
  }
  return 0
  ```
  Alternativa más precisa: comparar los `FixID` de `rep.Before.Items` con los ítems aún `fixable`/`FAIL` de `rep.After.Items` para no penalizar fallos manuales preexistentes.
- **Validación del cierre:** prueba en `main` con `DoctorFixReport` sintético (`actions=[fixed]`, `after.summary.fail=1`) que exija código 1, y otro con `fail=0` que exija 0; `--json` debe seguir emitiendo el informe completo antes de salir.

#### H-05 — Salida de comandos externos acumulada sin límite

- **Categoría:** Fuga de memoria / Resiliencia.
- **Severidad:** Baja · **Estado:** SOSPECHOSO (plausible; falta reproducir con salida grande real de `mem`/`codegraph`).
- **Ubicación:** `pkg/installer/doctor_fix.go:42`, `:51` (`CombinedOutput`), `pkg/installer/doctor.go:450` (`Output`).
- **Ruta de alcance:** mismos bordes que H-01/H-02/H-03 → `mem doctor --json`, `mem doctor --fix --yes`, `codegraph index`.
- **Análisis:** `CombinedOutput`/`Output` leen toda la salida en `[]byte` sin acotar; el código solo usa la última línea (`formatFixErr`, `doctor_fix.go:280-290`). Un tool de indexación puede acumular varios MB antes de formarse el error. Repite el patrón ya corregido en `streamLines` (memoria 789) de limitar líneas pero no bytes.
- **Evidencia:** no reproducida; no se encontró modo de forzar salida grande sin instalar nada ni mutar producción. Se reporta como sospechosa con esa limitación explícita.
- **Código corregido propuesto (mínimo):** sustituir `CombinedOutput()` por `StdoutPipe`/`StderrPipe` con `io.LimitReader` (p. ej. 64 KiB) y conservar solo la cola; propagar error controlado si se alcanza el límite.
- **Validación del cierre:** prueba con helper inyectado que emita 10 MiB sintéticos; verificar buffer retenido ≤64 KiB y que `act.Detail` siga informando el fallo real.

---

### 3. Recomendaciones de resiliencia

1. **Fail-fast en rutas que escriben:** propagar todo error de `ReadUIPrefs`-like antes de `InstallThemeByName`, `InstallMCPServersForOptions` o cualquier función que modifique `~/.pi/agent`. Fijar prueba de "preferencias corruptas ⇒ cero escrituras" como la de `runThemeCmd` (`main_wizard_test.go:60`).
2. **Validar bordes de CLI con lista blanca:** `--only=` debe rechazar segmentos vacíos; la validación debe vivir en `installer`, no solo en `main.go`, para que llamadores internos no la eludan. Diferenciar "sin filtro" de "filtro inválido".
3. **No confiar en la salida sin verificar el estado:** exigir `err == nil` antes de interpretar JSON de `mem doctor --json`, `codegraph status --strict` y `pi mcp list`; con error, `WARN` con la causa, nunca `OK`. Aplicar la misma regla al `/update` de `extensions/gomemory-status.ts`, que anuncia "pi-gomemory actualizado" basándose solo en `r.code === 0` (solapa con C-001).
4. **Códigos de salida honestos:** `doctor --fix` debe devolver ≠0 si el re-diagnóstico sigue en `FAIL`; `doctor --json` puede devolver 0 porque el estado viaja en el JSON.
5. **Sanear y acotar texto no confiable en la TUI:** los `details` que llegan a `ctx.ui.select`/`notify` desde comandos externos deberían pasar por el saneado anti-OSC/CSI aplicado al pie, y la salida leerse con límite de bytes.
6. **Regresiones a fijar en CI:** añadir casos sintéticos para (a) `ui.json` corrupto + `doctor --fix`, (b) `--only=` vacío, (c) exit≠0 con JSON válido, (d) `after.fail > 0` ⇒ código 1, (e) selector de `/update` con tools desmarcados.
7. **Límites:** revisión dirigida sobre el diff congelado y dos archivos nuevos; no se auditó la cadena de suministro (`install.sh`, `build-release.sh`, workflows) ni se ejecutaron `govulncheck`, `gitleaks`, `semgrep` o `tsc` por no estar disponibles. Las reproducciones se hicieron en copia temporal con datos `SYNTH-*`, sin tocar archivos de producción ni memoria persistente.

---

## Consolidación ACR ↔ ADM

| Tema | ACR | ADM | Lectura conjunta |
|---|---|---|---|
| Timeout `/doctor --fix` | C-003 **CONFIRMED** (MEDIA) | H-04 (MEDIA, solapa parcial: `r.killed`/`r.code`) | Mismo borde, mecanismos complementarios: plazo excedido y código de salida no verificado |
| Regresión `theme` con `ui.json` ilegible | No detectado | H-01 **ALTA CONFIRMADA** | El revisor ACR no cubrió esta ruta; la ADM la reproduce y la vincula al cierre HCD-120 |
| `--only=` vacío | No detectado | H-02 **MEDIA CONFIRMADA** | Fail-open en un borde de CLI nuevo |
| `mem doctor --json` con error y JSON válido | No detectado | H-03 **MEDIA CONFIRMADA** | Éxito falso en el diagnóstico que alimenta el plan de remediación |
| Desmarcación de tools en `/update` | C-001 SUSPECT | Recomendación 3 | Requiere revisión del flujo `update --yes` vs `sync --only` antes de corregir |
| Symlinks rotos de la persona | C-004 SUSPECT | No detectado | Contradicción con `SyncSkillRepo`/HCD-136; no corroborada, no corregir sin evidencia |
| Documentación con `/componentes` | C-002 SUSPECT | No detectado | Fuera del diff; afecta a compatibilidad percibida, no a código |
| Test con re-diagnóstico simulado | C-005 SUSPECT | No detectado | Riesgo de "éxito falso" en la propia suite; no bloqueante |

**Estado final:** ACR **APPROVED** (1 confirmado medio, 4 sospechosos). ADM **riesgo Alto** (1 alto, 3 medios, 1 bajo). Ninguna corrección aplicada: la autorización era de solo lectura. Este informe **no** autoriza commit, push, merge, tag ni release.
