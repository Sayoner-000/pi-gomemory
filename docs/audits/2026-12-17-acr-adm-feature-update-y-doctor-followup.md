# Informe ACR + ADM de seguimiento — `feature/update-y-doctor`

**Fecha:** 2026-12-17
**Revisión anterior:** HEAD `fa4aa5e876771ac0a98fe1d47806f6a8f5810695` (tree `d7482d6f…`), digest `b3d83e001b92b999036e22521c93813d759cafbfd4edd98be69a467b6fe9c330`, informe `docs/audits/2026-12-17-acr-adm-feature-update-y-doctor.md`.
**Revisión actual:** mismo HEAD (sin commits nuevos), **árbol sucio**, digest `git diff HEAD` **`efbec90700c2151525db5581f914b723a205c5c3b9c44705ae9971ec1e9b2a31`**; `pkg/installer/doctor_fix.go` `610cda143a1c…` (antes `719018d4…`), `pkg/installer/hcd136_doctor_test.go` `858bd4aa3ff7…` (antes `f0d0614b…`), plus `main_hcd136_test.go` `3ecd7e7badf1…` (nuevo).
**Delta revisado:** `extensions/gomemory-status.ts`, `main.go`, `pkg/installer/doctor.go`, `pkg/installer/doctor_fix.go`, `pkg/installer/hcd136_doctor_test.go`, `main_hcd136_test.go`, `tests/gomemory-status.test.mjs`. El resto del diff y la documentación HCD-135/136 quedan como contexto asentado.
**Autorización:** solo lectura. `fix_authorized=false`; **no se modificó código de producción**.

> El cambio respecto al informe anterior concentra **cuatro cierres limpios** (C-003, H-01, H-03, H-04), **una mitigación parcial** (H-02) y **un defecto nuevo de baja severidad** (N-01). Ningún hallazgo anterior se agravó.

---

## Parte A — ACR de seguimiento

| Campo | Valor |
|---|---|
| Ledger anterior (terminal) | `acr_8e54992e-0247-4a12-984f-77d21156a7e7` — APPROVED |
| Nuevo ledger | `acr_f17126d9-8858-43d9-aca0-9cae879acac1` |
| Revisores | A y B (subagentes `general`, independientes, sin intercambio de hallazgos) |
| Independencia | **degraded** — mismo modelo, contextos aislados |
| Rondas de revisión / corrección | 1 / 0 |
| Conteo de la ronda | 0 confirmados, 2 sospechosos, 0 contradicciones; 3 hallazgos heredados asentados por el motor |

### Cierre del confirmado abierto (C-003)

C-003 (MEDIO, confirmado por A-003 + B-002 en la revisión anterior) era el desajuste entre el timeout de 180 s de `/doctor --fix` en Pi y el peor caso del CLI Go (~230 s). **RESUELTO** según ambos revisores y la ADM:

- `extensions/gomemory-status.ts:1757` eleva el plazo a **`300_000` ms**; `:1759` añade aviso explícito cuando `r.killed` indica corte por timeout.
- `tests/gomemory-status.test.mjs:1135-1150` exige `timeout >= 240_000` y la notificación de timeout; pasa.
- El diagnóstico sin `--fix` usa `60_000` ms (`:1807`), coherente con un único `RunDoctor`.

### Consenso de la ronda

| ID | Estado | Severidad | Defecto | Fuentes |
|---|---|---|---|---|
| C-001 | SUSPECT | MEDIA | `/doctor --fix --only=` desde Pi remedia **todas** las categorías: la extensión convierte el valor vacío en `""` (falsy) y no empuja el flag `--only`, eludiendo el guard `exit 2` de `main.go` | B-001 |
| C-002 | SUSPECT | BAJA | Cola de salida cruda de comandos externos incrustada en `act.Detail` y entregada sin saneado a `ctx.ui.notify` y a las opciones de `ctx.ui.select`; secuencias OSC/CSI podrían alterar la TUI. No reproducido con salida real | B-002 |

C-001 está **corroborado además por la ADM** (P-02), aunque no por el revisor A, por lo que el ledger lo mantiene como SUSPECT.

### Hallazgos heredados asentados por el motor

El ledger asentó (`settled_findings: 3`) los tres hallazgos reintroducidos con `settled_ref` porque sus archivos no figuran como cambiados en el cálculo automático de delta (`delta.files: []`, HEAD inmodificado). **En código siguen presentes según el revisor A y la ADM**; se documentan como pendientes, sin re-adjudicación formal en esta ronda:

| Ref. anterior | Estado en código | Evidencia |
|---|---|---|
| 138 / C-001 (`/update` ignora desmarcaciones) | **UNRESOLVED** | `extensions/gomemory-status.ts:1664` invoca `update --yes` sin filtro; `main.go:714-718` y `installer.go:161-174` reconcilian todos los tools antes del `sync --only=` posterior |
| 141 / C-004 (symlinks de la persona) | **UNRESOLVED** | `doctor_fix.go:243-264` hace `os.Remove` sin `hostSourceLink`; el test `hcd136_doctor_test.go:124-127,173-178` consolida el borrado de un enlace no host |
| 142 / C-005 (re-diagnóstico simulado en test) | **UNRESOLVED** | `hcd136_doctor_test.go:149-165` devuelve items `OK` escritos a mano en la segunda llamada a `runDoctorCheck` |

> **VERDICT: APPROVED.** No hay defectos CRÍTICOS ni ALTOS confirmados en esta ronda, ni contradicciones severas. El confirmado C-003 quedó RESOLVED por ambos revisores. APPROVED **no** autoriza commit, push, merge, publicación ni release, y **no** significa que todos los hallazgos estén corregidos (ver H-02/H-05/N-01 y los heredados).

---

## Parte B — ADM de seguimiento

### 1. Estado de cierre de hallazgos previos

| ID | Severidad previa | Estado ahora | Evidencia |
|---|---|---|---|
| **H-01** | ALTA (regresión HCD-120) | **RESUELTO** | `doctor_fix.go:195-200`: `prefs, err := ReadUIPrefs(...)`; con error, `Status:"failed"` y retorno antes de `InstallThemeByName`. `doctor.go:139-152` emite ahora ítem `WARN` no remediable para `ui.json` ilegible. Prueba `hcd136_doctor_test.go:232-273` (ui.json corrupto, `theme=catppuccin-mocha`) exige `Status=="failed"`, `PostAction=="none"` y conservación del tema; pasa |
| **H-02** | MEDIA | **PERSISTE** (mitigado solo en CLI) | `main.go:882-900` ya rechaza `--only=` con exit 2 y `main_hcd136_test.go:13-28` pasa; pero `doctor_fix.go:75-81,88` sigue usando `len(allowed)>0` como centinela y el handler TS `gomemory-status.ts:1748-1750,1798-1802` suprime el flag vacío |
| **H-03** | MEDIA | **RESUELTO** | `doctor.go:463` inicializa `Status:"WARN"`; `:500-503` añade `if err != nil` tras el `Unmarshal`, convirtiendo en WARN un JSON válido con error. Prueba `hcd136_doctor_test.go:40-47` pasa |
| **H-04** | MEDIA | **RESUELTO** | `main.go:906-926` codifica el JSON y después aplica `if rep.After.Summary.Fail > 0 { return 1 }` (`:923-925`). Prueba `main_hcd136_test.go:30-45` pasa. Nota: ya no hay guard `len(rep.Actions)>0`, así que `doctor --fix` devuelve 1 aunque no aplicara acciones y persista un FAIL manual; el test lo codifica como comportamiento intencionado |
| **H-05** | BAJA (sospechoso) | **PERSISTE** | `doctor_fix.go:42,51` y `doctor.go:459` siguen usando `CombinedOutput`/`Output` sin límite; `formatFixErr` solo acota la última línea a 120 caracteres. Sin reproducción con salida grande real |
| **C-003** (ACR confirmado) | MEDIA | **RESUELTO** | Timeout `300_000` en `gomemory-status.ts:1757`, manejo de `r.killed` en `:1759` y prueba `tests/gomemory-status.test.mjs:1135-1150` (`>=240_000`) en verde |

**Síntesis:** 4 cierres limpios, 1 cierre parcial, 1 persistencia sin cambios, 1 defecto nuevo. Ningún hallazgo agravado.

### 2. Cobertura y validación

| Comprobación | Resultado |
|---|---|
| `git rev-parse HEAD` + `git status --short` + SHA del diff | Pasa — HEAD y digest congelado verificados; árbol sucio |
| `git diff --check` | **Pasa** (exit 0) |
| `go vet ./...` | **Pasa** (exit 0) |
| `go test ./...` | **Pasa** — `pi-gomemory` 3.455 s, `pkg/installer` 67.818 s, `pkg/tui` cached |
| `go test -race ./pkg/installer` | **Pasa** — sin carreras |
| `node --test tests/gomemory-status.test.mjs` | **Pasa** — 20/20 |
| `node --test tests/*.test.mjs` | **Pasa** — 142 tests, 141 pass, 1 skipped |
| `codegraph_explore` (callers, blast radius, fuente verbatim) | **Pasa** |
| grep nativo de patrones residuales | **Pasa** — `prefs, _ := ReadUIPrefs` solo en `wizard.go:133` (fuera de alcance); timeouts `300_000`/`60_000` confirmados |
| `tsc --noEmit` | **No disponible** — sin `package.json`/`tsconfig.json`/`tsc`; cobertura TS con `node --test` |
| `govulncheck`, `staticcheck`, `gitleaks`, `semgrep`, `shellcheck` | **No disponibles** — no instalados; no se instaló nada |
| `npm audit` | **No aplicable** — sin lockfile de Node |
| Búsqueda de secretos/PII en el delta | Sin secretos reales; solo marcadores `SYNTH-*` heredados |

### 3. Hallazgos nuevos o persistentes

| Ref. | Severidad | Estado | Problema |
|---|---|---|---|
| P-02 | Media→Baja | PERSISTE | H-02 sigue abierto en la librería y en el handler TS (`/doctor --fix --only=`) |
| N-01 | Baja | CONFIRMADO (nuevo) | `PrintDoctorFix` pierde el `io.Writer` inyectado en el re-diagnóstico |
| P-05 | Baja | PERSISTE (sospechoso) | Salida de comandos externos sin límite de bytes (H-05) |

#### P-02 — Fail-open residual en `installer` y en `/doctor` de la extensión

- **Categoría:** Integridad / Éxito engañoso · **Severidad:** Media en el borde, degradada a Baja por la mitigación en `main.go` · **Estado:** PERSISTE.
- **Ubicación:** `pkg/installer/doctor_fix.go:75-81,88`; `extensions/gomemory-status.ts:1748-1750,1798-1802`.
- **Ruta de alcance:** (a) llamador interno → `installer.RunDoctorFix(opts, []string{""})`; (b) Pi `/doctor --fix --only=` → `runFix("")` → `pi.exec(["doctor","--fix","--json"])` → `main.go:907` → `RunDoctorFix(opts, nil)`.
- **Análisis:** en (a), `allowed` queda vacío y el filtro `len(allowed)>0 && !allowed[cat]` no actúa → se planifican todas las categorías remediables. En (b), la extensión descarta el argumento vacío y evita justamente el guard `exit 2` recién añadido. La intención del usuario era limitar el alcance, no remediar todo.
- **Evidencia:** `doctor_fix.go:77-81` `if n != "" { allowed[n]=true }`; `:88` condición de filtro; `gomemory-status.ts:1750` `if (onlyCategory) fixArgs.push(...)`; `:1798-1802` `onlyArg.slice("--only=".length)`. `main_hcd136_test.go:13-28` cubre solo el borde CLI; no hay prueba para la librería ni para el handler TS.
- **Código corregido propuesto (mínimo):**
  ```go
  // doctor_fix.go:75-81 — fail-closed también en la librería
  for _, c := range onlyCategories {
      n := strings.ToLower(strings.TrimSpace(c))
      if n == "" || !ValidDoctorFixCategory(n) {
          return DoctorFixReport{Before: before, After: before, PostAction: DoctorPostNone}
      }
      allowed[n] = true
  }
  ```
  ```ts
  // gomemory-status.ts:1799-1802 — reenviar el flag vacío al CLI para que falle con 2
  if (onlyArg) await runFix(onlyArg.slice("--only=".length) || "__invalid__");
  else await runFix();
  ```
- **Validación del cierre:** prueba `RunDoctorFix(opts, []string{""})` con `runDoctorCheck` inyectado que exija `len(rep.Actions)==0` y `memCalled==false`; prueba TS de que `/doctor --fix --only=` no invoque `doctor --fix --json` sin `--only`; mantener `main_hcd136_test.go:13-28` en verde.

#### N-01 — `PrintDoctorFix` pierde el `io.Writer` inyectado

- **Categoría:** Contrato de interfaz / Salida · **Severidad:** Baja · **Estado:** CONFIRMADO por inspección (sin reproducción que capturara `os.Stdout`, para no mutar).
- **Ubicación:** `pkg/installer/doctor_fix.go:297,312`; `pkg/installer/doctor.go:601-624`.
- **Ruta de alcance:** `main.go:73 runDoctorCmd(opts, args, os.Stdout, os.Stderr)` → `main.go:916 installer.PrintDoctorFix(rep, out)` → `doctor_fix.go:312 PrintDoctor(rep.After.Items)` → `doctor.go:602-622 fmt.Printf` (stdout global).
- **Análisis:** `PrintDoctorFix` respeta `out` para cabecera y acciones, pero delega el bloque "después" en `PrintDoctor`, que escribe con `fmt.Printf` a `os.Stdout`. En la CLI real ambos destinos coinciden, así que **no hay impacto visible**; se rompe el contrato del parámetro y un llamador con `bytes.Buffer` pierde el re-diagnóstico. Código nuevo del delta.
- **Evidencia:** `doctor_fix.go:312` → `PrintDoctor(rep.After.Items)`; `doctor.go:601` firma sin writer y `:602-604,622` con `fmt.Printf`. Ninguna prueba ejercita la rama no-JSON con buffer (`main_hcd136_test.go:41` usa `--json`).
- **Código corregido propuesto (mínimo):**
  ```go
  func PrintDoctorTo(items []CheckItem, out io.Writer) { /* fmt.Fprintf(out, …) */ }
  func PrintDoctor(items []CheckItem) { PrintDoctorTo(items, os.Stdout) }
  // doctor_fix.go:312
  PrintDoctorTo(rep.After.Items, out)
  ```
- **Validación del cierre:** prueba en `main_hcd136_test.go` con `runDoctorCmd(opts, []string{"--fix"}, &out, &errOut)` que afirme que `out.String()` contiene tanto `"Remediaciones aplicadas"` como `"DIAGNÓSTICO DEL HARNESS"` y el resumen.

#### P-05 — Salida de comandos externos sin límite de bytes (H-05)

- **Categoría:** Fuga de memoria / Resiliencia · **Severidad:** Baja · **Estado:** PERSISTE, SOSPECHOSO (sin cambio en el delta).
- **Ubicación:** `pkg/installer/doctor_fix.go:42,51`; `pkg/installer/doctor.go:459`.
- **Análisis:** `CombinedOutput()`/`Output()` acumulan toda la salida en `[]byte`; `formatFixErr` acota solo la última línea. Sin `io.LimitReader`/`StdoutPipe`. Sin reproducción con salida grande real.
- **Código corregido propuesto (mínimo):** `StdoutPipe`/`StderrPipe` con `io.LimitReader(..., 64<<10)` en las tres call sites, conservando solo la cola y propagando error controlado al alcanzar el límite.
- **Validación del cierre:** helper inyectado que emita 10 MiB `SYNTH-*`, verificando buffer retenido ≤64 KiB y `act.Detail` con el fallo real.

### 4. Límites y recomendaciones

1. **Cerrar en este orden:** (a) fail-closed en `RunDoctorFix` y reenvío del `--only=` vacío desde la extensión; (b) `PrintDoctorTo(items, out)`; (c) límite de bytes en las tres capturas; (d) reforzar el test H-01 con comparación byte-a-byte de `settings.json` y comprobación de que `themes/gomemory.json` no se crea (hoy solo comprueba `Contains("catppuccin-mocha")`).
2. **No declarar "todo cerrado":** quedan P-02, N-01 y P-05, además de los tres hallazgos ACR asentados por el motor que siguen presentes en código (138, 141, 142) y la recomendación de saneado anti-OSC/CSI (C-002 de esta ronda).
3. **Vigilar fuera de alcance:** `wizard.go:133` mantiene `prefs, _ := ReadUIPrefs` (patrón H-01 en otra ruta, archivo no modificado). Si se baja el timeout de 300 s debe reabrirse C-003. C-004 sigue sin corroborar y no debe corregirse sin evidencia.
4. **Cobertura:** no se auditó la cadena de suministro ni se ejecutaron analizadores estáticos/secretos no disponibles en el host; por tanto, "sin hallazgos" en esas superficies no está afirmado. Solo lectura; sin commit, push, merge, tag ni release.

---

## Consolidación final

| Elemento | Revisión anterior | Seguimiento |
|---|---|---|
| C-003 (timeout `/doctor --fix`) | CONFIRMED MEDIO | **RESUELTO** (300 s + aviso `killed` + test) |
| H-01 (tema con `ui.json` ilegible) | ALTA CONFIRMADA | **RESUELTO** (propagación de error + WARN no remediable + test) |
| H-03 (`mem doctor` error + JSON válido) | MEDIA CONFIRMADA | **RESUELTO** (WARN + test) |
| H-04 (exit 0 con re-diagnóstico FAIL) | MEDIA CONFIRMADA | **RESUELTO** (exit 1 + test) |
| H-02 (`--only=` vacío) | MEDIA CONFIRMADA | **PERSISTE** en librería y handler TS; cerrado solo en CLI |
| H-05 (salida sin límite) | BAJA SOSPECHOSA | **PERSISTE** idéntica |
| C-001 / 138 (`/update` reconcilia todo) | SUSPECT | **PERSISTE** (asentado por el motor, presente en código) |
| C-004 / 141 (symlinks de la persona) | SUSPECT | **PERSISTE** (ídem) |
| C-005 / 142 (test simulado) | SUSPECT | **PERSISTE** (ídem) |
| C-001 nueva ronda (fail-open en extensión) | — | **SUSPECT MEDIO**, corroborado por ADM P-02 |
| C-002 nueva ronda (salida sin sanear en TUI) | — | **SUSPECT BAJO** |
| N-01 (`PrintDoctorFix` pierde writer) | — | **CONFIRMADO BAJO** por ADM |

**Estado final:** ACR de seguimiento **APPROVED** (0 confirmados nuevos, 2 sospechosos, 0 contradicciones). ADM de seguimiento: riesgo **Medio-Bajo** residual, con 4 cierres limpios y 4 elementos pendientes. Sin correcciones aplicadas ni autorización para publicar.
