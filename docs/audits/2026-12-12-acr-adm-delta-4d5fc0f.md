# Informe ACR + ADM — follow-up del delta `4e15f07..4d5fc0f`

**Fecha:** 2026-12-12
**Revisión auditada:** `4d5fc0fc91906a939830032028c52f805a25ecee` (rama `bugfix/HCD-129-…`)
**Digest del árbol:** `4e3fda99af9a08be9ef8c0a680a3fa42fc8319c8`
**Digest del delta congelado:** `1819dc32115140633b041b90d548f0ed25e0b40660415171fbd6622e078c0e53`
**Estado del árbol:** limpio salvo `hcd/HCD-129-verificar-la-procedencia-de-las-releases.md` (sin versionar; usado solo como contexto)
**Alcance:** follow-up de la auditoría `acr_50f5b214-8caa-476d-88c1-e7efcc428038`; solo los 69 archivos del delta `4e15f07..HEAD` (HCD-120…129)
**Autorización:** solo lectura. `fix_authorized=false`; **no se modificó código de producción**.

---

## Parte A — Adversarial Consensus Review (ACR)

| Campo | Valor |
|---|---|
| Target | Delta `4e15f07f40d245c301eec4fca4f2e8a8c6acf340..4d5fc0fc91906a939830032028c52f805a25ecee` |
| Ledger | `acr_fe771082-20dc-4aca-9987-19c356db6fd0` |
| Revisores | A (`general`) y B (`splash`, sin contexto ni acceso a A), más un verificador independiente puntual |
| Independencia | **degraded** — mismo modelo (`hy4-flash-free`) en contextos aislados |
| Rondas | 1 de revisión, 0 de corrección, 0 de re-judicación |
| Hallazgos | 0 CONFIRMADOS, 1 SUSPECT, 0 contradicciones, 0 INFO |

### Consenso

| ID | Estado | Severidad | Defecto | Fuente |
|---|---|---|---|---|
| C-001 | SUSPECT | MEDIA | El workflow genera los bundles `.bundle.jsonl` de atestación pero solo los sube como *artifact* de Actions; nunca los publica como assets de GitHub Releases. `install.sh` y `update.go` los exigen y abortan si faltan. | A-001 |

- **Revisor B:** ningún hallazgo. Verificó la cadena `release_provenance.go` → `DownloadAndReplace` → `install.sh` y el reintento HCD-128 sin encontrar defectos nuevos ni regresiones heredadas.
- **Herencia:** los cuatro hallazgos asentados de la auditoría anterior (consensus_id 125, 126, 128 y 129) no reaparecieron; sus cierres siguen vigentes en el delta.
- **Corroboración externa al ledger:** un tercer revisor independiente (sin contexto) **confirmó** el hecho de C-001 leyendo el workflow, los scripts, `install.sh`, `update.go` y la documentación. El ledger permanece SUSPECT porque el protocolo solo registra dos revisores y B no lo reportó; la evidencia es determinística y el hecho está verificado por dos fuentes independientes.
- **Verificación:** `go vet ./...` pasa; `go test ./...` pasa; `node --test tests/*.test.mjs` pasa; `bash -n` sobre los scripts del delta pasa.

> **VERDICT: APPROVED.** No hay defectos CRÍTICOS ni ALTOS confirmados, ni contradicciones severas. APPROVED **no** autoriza commit, push, merge, publicación ni release, y **no** implica que C-001 o los hallazgos de la ADM estén corregidos.

---

## Parte B — Auditoría Defensiva Multilenguaje (ADM)

### 1. Resumen de salud del código

**Lenguajes / tecnologías detectadas**
- Producción: Go (`main.go`, `pkg/installer/*.go`, `pkg/tui/*.go`), TypeScript (`extensions/*.ts`, `extensions/lib/gomemory-ui-prefs.ts`), Bash (`install.sh`, `scripts/*.sh`), YAML (`.github/workflows/*.yml`).
- Pruebas: Go (`*_test.go`), Node (`.mjs`), Bash (`tests/*.test.sh`). Documentación: HTML/CSS y Markdown.

**Nivel de riesgo general:** **Medio-bajo**.

**Evaluación breve.** El delta cierra correctamente HCD-120…127 en Go y refuerza la cadena de suministro: verificación de atestaciones antes de extraer o reemplazar el binario, workflow con comprobación de tag–SHA, acciones fijadas por SHA y CI con `vet`, `test -race`, `govulncheck` y `gitleaks`. La reproducción de OSC 52 con datos sintéticos confirma que el saneamiento de la TUI sigue vigente. La excepción está en TypeScript: la migración HCD-128 dejó una firma sin actualizar en el selector de `/settings`, reintroduciendo el patrón «escribe y no avisa» que la auditoría anterior había cerrado en Go.

**Resultado:** 2 hallazgos — 0 críticos, 0 altos, 1 medio (CONFIRMADO, regresión), 1 informativo (CONFIRMADO). Inspección dirigida al delta; no garantiza ausencia de defectos fuera del alcance.

#### Cobertura y validación

| Comprobación | Resultado |
|---|---|
| `go vet ./...` | **Pasa** (sin salida) |
| `go test ./...` | **Pasa** — `pi-gomemory` 6,73 s; `pkg/installer` 219,69 s; `pkg/tui` en caché |
| `go test -run 'TestHCD12[1-6]…'` | **Pasa** — 12 subcasos de los cierres HCD-121…126 |
| `node --test tests/*.test.mjs` | **Pasa** — 129 tests, 128 ok, 1 omitido (2,28 s) |
| `bash -n` sobre 10 scripts del delta | **Pasa** |
| CodeGraph / gomemory (`get_symbol`, `search_code`) | **Pasa** — usado para callers y radio de impacto |
| Reproducción OSC 52 con `SYNTH-TOKEN-0001` | **Pasa** — sin `ESC` crudo en la salida |
| `git diff --check` | 1 aviso menor: whitespace final en `hcd/HCD-126-…md:107-109` |
| `govulncheck`, `staticcheck`, `shellcheck`, `gitleaks`, `semgrep` | **No disponibles** en el host; no se instalaron. Los resultados de la adenda anterior corresponden a otra revisión |
| Type-check de TypeScript | **No disponible** — sin `tsc`, `tsconfig.json`, `package.json` ni paso en CI (ver H-02) |
| ACR (2 revisores + corroboración) | **Completado** — 1 SUSPECT corroborado, 0 contradicciones |

#### Estado de los cierres anteriores

| Cierre | Hallazgo previo | Estado en `HEAD` | Evidencia |
|---|---|---|---|
| HCD-120 | H-01 `theme` | Vigente | `main.go:773-802`, `TestThemeCmdRespectsUIPrefsErrors` |
| HCD-121 | H-02 `sync` | Vigente | `sync.go:253-299`, 3 subcasos |
| HCD-122 | H-03 `install.sh` | Vigente | `install.sh:65`, `TestHCD122InstallShMarksLocalBuild` |
| HCD-123 | H-04 TUI | Vigente | `style.go:186-222`, `diff.go:136-138`, `context.go`, `mermaid.go`; test + OSC 52 |
| HCD-124 | H-05 manifiesto | Vigente | `manifest.go:71-95,147-161`, test con 3 subcasos |
| HCD-125 | H-06 doctor | Vigente | `hostskills.go:394-398`, `doctor.go:234-237` |
| HCD-126 | H-07 CI | Vigente | `.github/workflows/ci.yml`, acciones por SHA |
| HCD-127 | código muerto | Vigente | 8 símbolos retirados; compila el árbol completo |
| HCD-128 | reintento + `ui.json` | **Parcial** | Go correcto; regresión en TypeScript (H-01 abajo) |

### 2. Hallazgos y fugas detectadas

| ID | Severidad | Estado | Problema |
|---|---|---|---|
| H-01 | Media (subida desde Baja por regresión) | CONFIRMADO | El selector de `/settings` escribe `ui.json` durante la vista previa y cancelación, y silencia fallos de escritura |
| H-02 | Informativo | CONFIRMADO | No hay gate de type-check para TypeScript: el error de H-01 pasó 129 pruebas y el CI |

#### H-01 — Vista previa de `/settings` escribe `ui.json` y silencia fallos (REGRESIÓN)

- **Categoría:** Éxito falso / errores tragados / integridad de preferencias.
- **Severidad:** Media · **Estado:** CONFIRMADO (por evidencia estática y corroboración independiente; no se instrumentó el runtime de Pi).
- **Ubicación:** `extensions/gomemory-banner.ts:678-687`, llamadores en `:698`, `:709`, `:753-755`; escritura en `extensions/lib/gomemory-ui-prefs.ts:9-38`.
- **Ruta de alcance:** Pi `/settings` → `injectHeaderStyleSetting` → submenú *Header style* → `onPreview`/`onSelectionChange`/`onCancel` → `applyHeaderStyle` → `writeHeaderStyle` → `writeUiPref` → `~/.pi-gomemory/ui.json`.
- **Análisis:** la firma pasó de `(style, persist: boolean)` a `(style, ui: ExtensionContext["ui"])` y el cuerpo siempre persiste. Se migraron los dos llamadores de `/header`, pero los tres del submenú siguen pasando `false`/`true`: un booleano no tiene `notify`, así que el `catch` no avisa y hace `return` sin `requestHeaderRender`. Recorrer el submenú con el teclado persiste cada estilo mostrado, aunque el usuario cancele. Es el mismo patrón que HCD-120 cerró en Go. Además, `boolean` no es asignable al tipo `ui`: error de tipos invisible sin `tsc` (H-02).
- **Evidencia:** los cinco llamadores y la semántica de `createSubmenu` (`onSelectionChange` → `onPreview`, `onCancel` → reversión) están en `extensions/gomemory-banner.ts:468-479,678-687,698,709,753-765`. `tests/gomemory-banner.test.mjs:280-286` inyecta callbacks propios y no ejerce `applyHeaderStyle`; el test de `/header` (`:333-346`) sí usa `ctx.ui`. Con `ui.json` legible y `{"theme":"nord","header_style":"mascot"}`, desplazarse hasta `minimal` deja `header_style=minimal` sin confirmación; con `{"theme":` (ilegible), `writeUiPref` lanza y la vista previa se congela sin aviso.
- **Código corregido (mínimo):** restaurar `persist` y conservar `ui` solo para notificar:

  ```ts
  const applyHeaderStyle = (style: HeaderStyle, persist: boolean, ui?: ExtensionContext["ui"]) => {
    const normalized = normalizeHeaderStyle(style);
    if (persist) {
      try {
        writeHeaderStyle(normalized);
      } catch (err) {
        ui?.notify?.(`No se pudo guardar la cabecera: ${err}`, "warning");
        return;
      }
    }
    activeHeaderStyle = normalized;
    requestHeaderRender?.();
    if (persist) ui?.notify?.(`Cabecera cambiada a ${style}.`, "info");
  };
  ```

  Llamadores: `:698`/`:709` → `(x, true, ctx.ui)`; `:753`/`:755` → `(x, false, ctx.ui)`; `:754` → `(x, true, ctx.ui)`.
- **Validación del cierre:** en `tests/gomemory-banner.test.mjs` añadir: (a) `onSelectionChange` y `onCancel` dejan `ui.json` byte-a-byte igual; (b) `onSelect` cambia solo `header_style`; (c) con JSON inválido la vista previa sigue llamando a `requestHeaderRender` y `onSelect` emite `ui.notify`. Sin el cambio, (a) y (c) fallan.

#### H-02 — Sin gate de type-check para TypeScript

- **Categoría:** Proceso / verificación insuficiente.
- **Severidad:** Informativo · **Estado:** CONFIRMADO.
- **Ubicación:** `.github/workflows/ci.yml:27-46`; ausencia de `tsconfig.json` y `package.json`.
- **Ruta de alcance:** cualquier PR que modifique `extensions/*.ts` → CI → `main` → release.
- **Análisis:** `node --test` elimina los tipos en ejecución pero no los comprueba; por eso el error de H-01 pasó las 129 pruebas y `go test ./...`. Es la causa habilitante de H-01.
- **Evidencia:** `command -v tsc` → no disponible; no hay `tsconfig.json`/`package.json`; `grep -nE 'tsc|typescript' .github/workflows/*.yml` → sin resultados.
- **Código corregido (mínimo):** aplicar `search-first` antes de añadir dependencias; preferir Adopt (herramienta ya presente en el entorno de Pi/Node) y, si no existe, un único paso de type-check con TypeScript fijado por versión y `npx --no-install` desde lockfile en el job `test` de `ci.yml`.
- **Validación del cierre:** un PR de prueba con `applyHeaderStyle(x, false)` debe fallar el gate; el workflow actual sale verde.

### 3. Recomendaciones de resiliencia

1. **C-001 / distribución:** publicar `<tarball>.bundle.jsonl` como assets de cada release (paso `gh release upload` con `contents: write` acotado al job de publicación) antes de cualquier release que exija atestación; verificar desde las URLs públicas. Hoy `release.yml:64-69` solo sube un artifact y el job tiene `contents: read`.
2. **H-01:** restaurar el contrato preview/select en `gomemory-banner.ts`; la vista previa nunca escribe, solo `onSelect` persiste y todo fallo se notifica.
3. **H-02:** gate de tipos con criterio `search-first`, fijando versión y SHA de cualquier acción/npm.
4. **Procedencia:** mantener el orden fail-closed de `install.sh:134-152` y `update.go:263-269`; no relajar el acoplamiento nombre–SHA del mismo sujeto (`release_provenance.go:56-63`).
5. **Autorización de tags:** `scripts/check-release-ref.sh` comprueba rama protegida y tag–SHA, pero no el ruleset de `refs/tags/v*`; verificarlo en GitHub antes de publicar (ítem pendiente de HCD-129).
6. **Higiene:** corregir el whitespace final de `hcd/HCD-126-…md:107-109`.

### Límites de la inspección

Auditoría dirigida al delta congelado; no se corrigió código. H-01 se clasifica CONFIRMADO por diff, firma, semántica de JavaScript y corroboración independiente, pero no se instrumentó el runtime de Pi. C-001 está verificado en el código y por dos revisores; la enumeración de assets de la release proviene de la comprobación en vivo del Revisor A (`gh api … releases/latest` → `v1.48.4` con 4 tarballs + `SHA256SUMS`). No había `govulncheck`, `staticcheck`, `shellcheck`, `gitleaks`, `semgrep` ni `tsc` en el host; no se instaló nada. Quedaron fuera credenciales reales, despliegues publicados, atestaciones en GitHub, fuzzing y dependencias transitivas. No se encontraron secretos reales: el único patrón es sintético (`ghp_SYNTH…` en `scripts/ci-gitleaks-probe.sh:37` y `SYNTH-TOKEN-0001` en las pruebas de procedencia).
