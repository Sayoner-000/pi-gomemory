# Informe ACR + ADM — `feature/publish-panel` (HCD-137)

**Fecha:** 2026-12-18
**Revisión auditada:** `d5d17ab24fe2112d0ff63f170e521b95770ed8b2` (tree `9feefba0f19062e03db783058823f829fc8e5c86`), rama `feature/publish-panel`, **árbol limpio** salvo dos archivos no rastreados fuera del alcance (`.tmp-ver-hcd135.sh`, `hcd/HCD-135-recuperar-las-capsulas-nerd-font-del-pie.md`).
**Digest congelado:** `5400839d5e38ea5bd8a546815d48da29397416d0ccd5fb2d862a550913fef27d` (`git diff d1a40ba HEAD`, sha256). Digests de archivos: `gomemory-publish.ts` `d9c8fbbb…`, `gomemory-publish.test.mjs` `50cfbb7b…`, `extension.go` `fd6207d7…`, `hcd137_publish_test.go` `0151c0b6…`.
**Objetivo:** `extensions/gomemory-publish.ts` (nuevo), `tests/gomemory-publish.test.mjs` (nuevo), `pkg/installer/extension.go`, `pkg/installer/hcd137_publish_test.go` (nuevo). `hcd/HCD-137-…md` se leyó como contexto (intención y criterios), no se audita.
**Autorización:** solo lectura. `fix_authorized=false`; **no se modificó código de producción**.

---

## Parte A — Adversarial Consensus Review (ACR)

| Campo | Valor |
|---|---|
| ID del ledger | `acr_639b0942-1e66-4afe-a41f-c3c08c38d630` |
| Target | Commit `d5d17ab` congelado, digest `5400839d…` |
| Revisores | A y B (subagentes `general`, prompts independientes, sin intercambio de hallazgos) |
| Independencia | **degraded** — mismo modelo (`hy4-flash-free`), contextos aislados |
| Rondas de revisión / corrección | 1 / 0 (corrección no autorizada) |
| Conteo | 1 confirmado, 5 sospechosos, 0 contradicciones, 0 info |

### Consenso

| ID | Estado | Severidad | Defecto | Fuentes |
|---|---|---|---|---|
| C-001 | **CONFIRMED** | MEDIA | `paintPublishRows` invoca `paintSurface(colored, w, surface)` con los argumentos intercambiados: pasa el ancho numérico como `theme` y el objeto `SidebarSurface` como `token`; `paintSurface` hace `return line` y el panel no recibe el fondo que sí tiene `/tasks` | A-001 + B-001 |
| C-002 | SUSPECT | MEDIA | Asimetría de `callId`: `callIdOf` sintetiza `pub-call-N` en `tool_execution_start`, pero `tool_execution_end` descarta eventos sin id string; el paso queda `running` y el spinner sigue hasta el shutdown | A-002 |
| C-003 | SUSPECT | MEDIA | `session_start`/`session_shutdown` no reinician `tracker` ni `visible`: una nueva sesión en el mismo proceso muestra pasos y estado remoto de la anterior | A-003 |
| C-004 | SUSPECT | BAJA | Salida externa (`bash`, `gh`, `glab`) se guarda como `detail` y se renderiza sin quitar secuencias ANSI/caracteres de control | A-004 |
| C-005 | SUSPECT | BAJA | `recordCommandStart` no limpia `st.detail` al reutilizar un paso; la segunda ejecución hereda el detalle de la primera | B-002 |
| C-006 | SUSPECT | BAJA | `refreshRemote` hace `await` recursivo desde su propio `finally`; con CI larga y sondeo de 8 s la cadena de promesas crece sin límite | B-003 |

**Evidencia de C-001:** la firma real es `paintSurface(line, theme, token = "toolPendingBg", bgOverride?)` (`extensions/lib/gomemory-render.ts:307`) y solo aplica fondo si `theme.getBgAnsi` o `theme.bg` es función (`:309-327`). En `extensions/gomemory-publish.ts:938-943`, `w` es un número y `surface` un objeto, intercambiados. La referencia correcta es `extensions/gomemory-tasks.ts:839-847` (`paintSurface(text, theme, "toolPendingBg", surface.taskBg)`). Ambos revisores llegaron al mismo mecanismo de forma independiente; confirmado además con sonda runtime (`HAS_BG: false`).

> **VERDICT: APPROVED.** No hay defectos CRÍTICOS ni ALTOS confirmados por ambos revisores, ni contradicciones severas. C-001 queda abierta como MEDIA confirmada. APPROVED **no** autoriza commit, push, merge, publicación ni release, y **no** implica ausencia de defectos de la ADM (ver H-01 a H-09).

---

## Parte B — Auditoría Defensiva Multilenguaje (ADM)

### 1. Resumen de salud del código

**Lenguajes / tecnologías detectadas**
- Producción: TypeScript (`extensions/gomemory-publish.ts`, sobre `lib/gomemory-render.ts`), Go (`pkg/installer/extension.go`), Markdown (HCD y documentación de release).
- Pruebas: Node (`tests/gomemory-publish.test.mjs`), Go (`pkg/installer/hcd137_publish_test.go`).
- Fuera de alcance: shell no rastreado (`.tmp-ver-hcd135.sh`).

**Nivel de riesgo general:** **Medio**. La extensión solo observa y consulta: no ejecuta commits, pushes ni releases, no maneja credenciales propias y usa listas de argumentos en `pi.exec` (sin concatenación de shell). El riesgo está en la fidelidad de lo que se muestra y en el ciclo de vida del widget: un error de CLI no clasificado se informa como "sin CI" sin aviso de degradación, la salida externa se pinta sin saneamiento, y el estado del tracker sobrevive al cierre de sesión. El acoplamiento con `gomemory-render.ts` tiene un error de orden de argumentos que deja el panel sin superficie visual.

**Evaluación breve.** La implementación es sólida en lo estructural: clasificación de comandos con separación de segmentos y prefijos `env`/`command`, detección de proveedor por SSH y HTTPS, parsers de `gh`/`glab` con degradación explícita ante CLI ausente o sin sesión, `safeExec` con timeout, coalescencia de refrescos por `remoteBusy` con guardia de época de sesión, temporizadores `unref` y desmontaje del widget en `session_shutdown`. El talón de Aquiles es decidir con datos no confiables: cualquier error de CLI que no coincide con las dos expresiones regulares conocidas se trata como ausencia de datos, y la salida que se pinta se asume inofensiva. Las pruebas son verdes pero stubbean `truncateToWidth` como identidad, por lo que no validan el saneamiento real del renderizador.

**Resultado:** 9 hallazgos — 0 críticos, 0 altos, 5 medios, 4 bajos. Inspección dirigida sobre el diff congelado; no garantiza ausencia de defectos fuera del alcance.

#### Cobertura y validación

| Comprobación | Resultado |
|---|---|
| `git rev-parse HEAD` + `git status --short` + SHA del diff | Pasa — HEAD, tree y digest coinciden; árbol limpio |
| `git diff --check d1a40ba HEAD` | Pasa (exit 0) |
| `codegraph_explore` (símbolos, callers, blast radius, contratos) | Pasa — usado para verificar C-001 y rutas de alcance |
| `node --test tests/gomemory-publish.test.mjs` | **Pasa** — 11/11 |
| `go vet ./...` | **Pasa** (exit 0, sin salida) |
| `go test -race ./pkg/installer` | **Pasa** — 85.074 s, sin carreras |
| Reproducciones aisladas R1–R6 con datos `SYNTH-*` | **Pasa** — H-01 a H-05 y H-08 reproducidos sin tocar producción |
| `tsc --noEmit` | **No disponible** — sin `package.json`/`tsconfig.json`/`tsc` en PATH; se usaron las pruebas Node |
| `npm audit` | **No aplicable** — sin lockfile de Node |
| `govulncheck`, `staticcheck`, `gitleaks`, `semgrep` | **No disponibles** — no instalados; no se instaló nada en el host |
| Búsqueda de secretos/PII en el diff | Sin secretos reales; solo marcadores sintéticos en reproducciones |

---

### 2. Hallazgos y fugas detectadas

| ID | Severidad | Estado | Problema |
|---|---|---|---|
| H-01 | Media | CONFIRMADO | Error de `gh`/`glab` no clasificado → `degraded=false`, CI nula y PR "none": se informa estado limpio sin evidencia |
| H-02 | Media | CONFIRMADO (ACR C-004) | Secuencias ANSI/caracteres de control de salida externa llegan crudas al widget |
| H-03 | Media | CONFIRMADO (ACR C-002) | Asimetría de `callId`: paso `running` permanente y timer de spinner fugado |
| H-04 | Media | CONFIRMADO (ACR C-003) | Estado del tracker filtrado entre sesiones |
| H-05 | Media | CONFIRMADO (ACR C-001) | `paintSurface` con argumentos intercambiados: panel sin fondo de superficie |
| H-06 | Baja | CONFIRMADO | Detección de proveedor por subcadena: `github.attacker.example` se trata como GitHub |
| H-07 | Baja | SOSPECHOSO (ACR C-005) | `detail` de una ejecución anterior se atribuye a la siguiente |
| H-08 | Baja | CONFIRMADO (ACR C-006) | Cadena recursiva de `refreshRemote` crece con cada sondeo de CI |
| H-09 | Baja | CONFIRMADO | El stub de `truncateToWidth` en pruebas enmascara el saneamiento/ancho real |

#### H-01 — Error de CLI no clasificado se informa como ausencia de datos

- **Categoría:** Éxito falso / Integridad de información expuesta.
- **Severidad:** Media · **Estado:** CONFIRMADO.
- **Ubicación:** `extensions/gomemory-publish.ts:396-406` (`classifyCliFailure`), `:455-490` y `:495-518` (`fetchRemotePublishStatus`).
- **Ruta de alcance:** Pi `tool_execution_end` o `/publish refresh` → `refreshRemote` → `fetchRemotePublishStatus` → `gh pr view` / `gh run list` / `glab mr view` / `glab ci get` → `tracker.applyRemoteStatus` → `renderPublishPanel`.
- **Análisis:** `classifyCliFailure` solo reconoce CLI ausente (`ENOENT`, 127, "command not found") y error de autenticación (`AUTH_ERROR_RE`). Cualquier otro fallo —403 por límite de tasa, `permission denied`, timeout del propio `exec`, error de red, `no such ref`— devuelve `null`. Entonces `fetchRemotePublishStatus` sigue, no encuentra PR ni CI, y devuelve `degraded: false`, `ci: null`, `prState: "none"`. El panel pinta la barra como completada con `0 checks` y **sin** el aviso `◇ … (modo local)`. Es información engañosa: "sin CI" en lugar de "no se pudo consultar".
- **Evidencia:** reproducción R4 con `gh` sintético que devuelve `code: 1, stderr: "SYNTH-ERROR: permission denied"`:

  ```
  {"provider":"github","degraded":false,"degradedReason":"","ci":null,"prState":"none"}
  ```

  Mismo patrón que ya se corrigió en el repo para `mem doctor --json` (ACR 2026-12-17, H-03): salida de comando fallida tratada como diagnóstico limpio.
- **Código corregido propuesto (mínimo):**
  ```ts
  function classifyCliFailure(cli: "gh" | "glab", errOrRes: any): string | null {
  	const code = errOrRes?.code;
  	const msg = `${errOrRes?.message ?? ""} ${errOrRes?.stderr ?? ""} ${errOrRes?.stdout ?? ""}`;
  	if (code === "ENOENT" || code === 127 || NOT_FOUND_CLI_RE.test(msg)) return `${cli} no disponible`;
  	if (AUTH_ERROR_RE.test(msg)) return `${cli} sin sesión`;
  	if (code !== 0 || errOrRes?.message) return `${cli} sin estado (fallo no clasificado)`;
  	return null;
  }
  ```
- **Validación del cierre:** ampliar `T2` con un `gh` que devuelve `code: 1` y `stderr: "SYNTH-ERROR: permission denied"`; afirmar `degraded === true`, `degradedReason` no vacío y que `renderPublishPanel` incluye la línea `◇`. Sin el cambio, `degraded` es `false` y no aparece el aviso.

#### H-02 — Inyección de secuencias de terminal desde salida externa

- **Categoría:** Fuga / inyección en TUI (ANSI, OSC, caracteres de control).
- **Severidad:** Media · **Estado:** CONFIRMADO en la capa del módulo (el impacto final depende de `pi-tui`, no verificado).
- **Ubicación:** `extensions/gomemory-publish.ts:604-642` (`extractTextFromResult`/`summarizeOutput`), `:697-717` (`applyRemoteStatus`), `:910-912` y `:937-945` (`paintPublishRows`).
- **Ruta de alcance:** `tool_execution_end` (`event.result`) o salida JSON de `gh`/`glab` → `step.detail` / `prUrl` / `ci.label` → `renderPublishPanel` → `paintPublishRows` → `theme.fg` + `truncateToWidth` → terminal de Pi.
- **Análisis:** el módulo no elimina `\x1b`, BEL ni otros caracteres de control antes de concatenarlos en el texto de la fila. Un título de PR, URL o salida de comando manipulada puede incluir `\x1b[2J` (limpiar pantalla), `\x1b]0;…\x07` (cambiar título) o BEL. La librería `pi-tui` podría sanear en `truncateToWidth`, pero las pruebas la sustituyen por identidad (H-09), así que no hay evidencia de esa defensiva.
- **Evidencia:** reproducción R2 con `prUrl: "https://x.example/\u001b[31mSYNTH-PWN"`:

  ```
  {"rawEscInRenderedText":true}
  ```

- **Código corregido propuesto (mínimo, defensa en profundidad en el último punto):**
  ```ts
  function sanitizeTerminalText(text: string): string {
  	return text.replace(
  		/\x1b\[[0-9;?]*[ -\/]*[@-~]|\x1b\][^\x07\x1b]*(?:\x07|\x1b\\)|[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g,
  		"",
  	);
  }

  function paintPublishRows(rows: RenderedPublishLine[], width: number, theme: any): string[] {
  	const surface = sidebarSurface(theme);
  	const w = Math.max(1, width);
  	return rows.map((row) => {
  		const clipped = truncateToWidth(sanitizeTerminalText(row.text), w);
  		const colored = row.tone && typeof theme?.fg === "function" ? theme.fg(row.tone, clipped) : clipped;
  		return paintSurface(colored, theme, "toolPendingBg", surface?.taskBg);
  	});
  }
  ```
  Sanear antes de `truncateToWidth` mantiene correcto el ancho en celdas; el color del tema se aplica después.
- **Validación del cierre:** prueba con `detail = "\x1b[2J\x1b]0;SYNTH-PWN\x07texto"` que afirme `!render(...).join("").includes("\x1b")` y `!includes("\u0007")`; debe fallar sin `sanitizeTerminalText`.

#### H-03 — `callId` sintético inalcanzable en `tool_execution_end`

- **Categoría:** Fuga de recursos / consistencia de estado (ACR C-002, SUSPECT).
- **Severidad:** Media · **Estado:** CONFIRMADO por reproducción; **no** confirmado por los dos revisores (solo A).
- **Ubicación:** `extensions/gomemory-publish.ts:961-966` (`callIdOf`), `:665-678` (`recordCommandStart`), `:680-691` (`recordCommandFinish`), `:1153-1169` (handlers), `:982-993` (`syncSpinner`).
- **Ruta de alcance:** Pi `tool_execution_start` sin `toolCallId`/`id` → `callIdOf` genera `pub-call-N` → `inFlight` crece → `tool_execution_end` sin id hace `return` → el paso nunca se cierra.
- **Análisis:** `start` siempre produce un id string (real o sintético); `end` exige un id string preexistente. Si el evento de inicio no trae id, el id sintético no puede coincidir con nada y `recordCommandFinish` nunca se llama: `status` queda `running`, `inFlight` no se limpia, `isFinished()` nunca es true y `spinnerTimer` sigue disparando `requestRender` cada 80 ms hasta `session_shutdown`.
- **Evidencia:** reproducción R1:

  ```
  {"started":"push","finished":false,"hasRunning":true,"isFinished":false}
  ```

  y salida del widget tras el fin: `"  ⠸ Push      0.0s"` (spinner activo).
- **Código corregido propuesto (mínimo):**
  ```ts
  recordCommandFinish(callId, isError, outputOrResult, now = Date.now()) {
  	let tracked = callId ? inFlight.get(callId) : undefined;
  	if (!tracked) {
  		const last = [...inFlight.entries()].pop(); // fallback: el paso más reciente
  		if (!last) return false;
  		tracked = last[1];
  		inFlight.delete(last[0]);
  	} else {
  		inFlight.delete(callId);
  	}
  	// ... resto sin cambios ...
  }
  ```
  Y en `tool_execution_end`, pasar `event?.toolCallId ?? event?.id` sin filtrar. El fallback cierra el paso aunque el evento no repita el id; para correlación estricta puede usarse un `WeakMap<event, string>` en `start`.
- **Validación del cierre:** prueba con `tool_execution_start` y `tool_execution_end` sin ids que afirme `hasRunning() === false`, `isFinished() === true` y que el timer no quede activo tras `syncWidget`.

#### H-04 — Estado de la sesión anterior visible en la siguiente

- **Categoría:** Fuga de estado entre sesiones / integridad (ACR C-003, SUSPECT).
- **Severidad:** Media · **Estado:** CONFIRMADO por reproducción; no confirmado por ambos revisores.
- **Ubicación:** `extensions/gomemory-publish.ts:947-959` (estado de la extensión), `:1148-1151` (`session_start`), `:1171-1181` (`session_shutdown`).
- **Ruta de alcance:** sesión 1 con `git commit`/`git push` → `session_shutdown` → `session_start` en el mismo proceso → `/publish` → `syncWidget` → panel con pasos stale.
- **Análisis:** `session_shutdown` pone `disposed`, incrementa `sessionEpoch`, para timers y desmonta el widget, pero no llama a `tracker.reset()` ni pone `visible = false`. `session_start` solo rehabilita `disposed` y aumenta la época. El tracker conserva `steps`, `inFlight`, `remoteStatus`, `providerHint` y `collapsed`. El propio panel ofrece el texto `○ Sin actividad de commit/push/release en esta sesión` (`:919`), que queda falsificado.
- **Evidencia:** reproducción R6:

  ```
  {"staleStepVisibleInNewSession":true,
   "rendered":["Publicación · GitHub · org/repo · main · ──────────  0/1 · 0 %","  ⠋ Push      0.0s"]}
  ```

- **Código corregido propuesto (mínimo):**
  ```ts
  pi.on("session_start", async () => {
  	disposed = false;
  	sessionEpoch++;
  	tracker.reset();
  	visible = false;
  });

  pi.on("session_shutdown", async (_event, ctx) => {
  	disposed = true;
  	sessionEpoch++;
  	// ... temporizadores y setWidget(undefined) ...
  	tracker.reset();
  	visible = false;
  });
  ```
- **Validación del cierre:** extender `T4`: tras `session_shutdown` + `session_start`, `commands.get("publish").handler("status", ctx)` debe renderizar solo `Sin actividad…`, sin `Commit`/`Push` de la sesión anterior.

#### H-05 — Fondo de superficie nunca aplicado (ACR C-001, CONFIRMED)

- **Categoría:** Integridad de salida / coherencia visual (HCD-106/HCD-137).
- **Severidad:** Media · **Estado:** CONFIRMADO por A-001 + B-001.
- **Ubicación:** `extensions/gomemory-publish.ts:937-945` (llamada en `:943`); contrato en `extensions/lib/gomemory-render.ts:307-328`; referencia correcta en `extensions/gomemory-tasks.ts:839-847`.
- **Ruta de alcance:** cualquier render del widget `gomemory-publish` → `paintPublishRows` → `paintSurface`.
- **Análisis:** `paintSurface(line, theme, token = "toolPendingBg", bgOverride?)` aplica fondo solo si `theme` expone `getBgAnsi` o `bg`. La extensión pasa `w` (número) como `theme` y `surface` (objeto) como `token`, así que ambas ramas se omiten y devuelve la línea sin estilo. El fondo calculado por `sidebarSurface(theme)` se descarta.
- **Evidencia:** sonda de ambos revisores con tema que expone `getBgAnsi`: `HAS_BG: false`; el patrón correcto produce `\x1b[48;2;…m  ✓ Push\x1b[49m`.
- **Código corregido propuesto (mínimo):**
  ```ts
  return paintSurface(colored, theme, "toolPendingBg", surface?.taskBg);
  ```
- **Validación del cierre:** prueba con un `theme` falso que exponga `getBgAnsi(token)` y `getColorMode/theme.colors` para que `sidebarSurface` devuelva un objeto; afirmar que cada línea renderizada empieza con `\x1b[48;` y termina con `\x1b[49m`. Hoy falla.

#### H-06 — Proveedor deducido por subcadena del host

- **Categoría:** Inseguridad / suposición no verificada.
- **Severidad:** Baja · **Estado:** CONFIRMADO.
- **Ubicación:** `extensions/gomemory-publish.ts:212-216` (`detectRemoteProvider`).
- **Ruta de alcance:** `/publish refresh` → `fetchRemotePublishStatus` → `git remote get-url origin` → `detectRemoteProvider` → decide si llama `gh` o `glab`.
- **Análisis:** `host.includes("github")` / `host.includes("gitlab")` clasifica como GitHub o GitLab cualquier host que contenga esa subcadena. Un remoto `https://github.attacker.example/org/repo.git` se marca `provider: "github"` y provoca una consulta `gh pr view` fuera del proveedor esperado, con badge y detalle engañosos.
- **Evidencia:** reproducción R3:

  ```
  {"provider":"github","host":"github.attacker.example","repo":"org/repo"}
  ```

- **Código corregido propuesto (mínimo):**
  ```ts
  if (host === "github.com" || host.endsWith(".github.com")) provider = "github";
  else if (host === "gitlab.com" || host.endsWith(".gitlab.com")) provider = "gitlab";
  ```
  Para autoservicio con dominio propio, añadir un mapeo explícito configurado por la persona; fail-closed (`unknown`) es preferible a adivinar.
- **Validación del cierre:** añadir a `T1` la afirmación de que `detectRemoteProvider("https://github.attacker.example/o/r.git").provider === "unknown"`.

#### H-07 — `detail` heredado entre ejecuciones del mismo paso

- **Categoría:** Error lógico / consistencia de estado (ACR C-005, SUSPECT).
- **Severidad:** Baja · **Estado:** SOSPECHOSO (evidencia determinista por razonamiento; 1 solo revisor).
- **Ubicación:** `extensions/gomemory-publish.ts:651-662` (`ensureStep`), `:669-674` (`recordCommandStart`), `:688-689` (`recordCommandFinish`).
- **Ruta de alcance:** segunda ejecución de `git commit` o `git push` en la misma sesión.
- **Análisis:** `recordCommandStart` reinicia `status`, `commandLabel`, `startedAt` y `durationMs`, pero no `detail`; `recordCommandFinish` solo lo sobrescribe si el nuevo resumen no es vacío. Si la segunda salida no produce resumen, se muestra el detalle de la primera atribuyéndolo al comando nuevo.
- **Código corregido propuesto (mínimo):** en `recordCommandStart`, añadir `st.detail = "";` junto a `st.durationMs = undefined;`.
- **Validación del cierre:** prueba con dos `git commit` seguidos, el segundo con salida vacía; afirmar que la fila Commit no contiene el hash del primero.

#### H-08 — Cadena recursiva de `refreshRemote` sin límite

- **Categoría:** Fuga de recursos / concurrencia (ACR C-006, SUSPECT).
- **Severidad:** Baja · **Estado:** CONFIRMADO por análisis estático; no confirmado por ambos revisores.
- **Ubicación:** `extensions/gomemory-publish.ts:1068-1092`, specifically `:1087` (`await refreshRemote(next)` en `finally`).
- **Ruta de alcance:** CI remota en `running` → `syncRemotePoll` agenda `refreshRemote` cada 8 s → cada refresco coalescido encadena una llamada awaited desde el `finally`.
- **Análisis:** `remoteBusy` evita ejecuciones simultáneas, pero el `pendingCtx` se drena con `await refreshRemote(next)` dentro del `finally` del padre. Cada sondeo añade un eslabón a la cadena de promesas y closures; con CI de larga duración la profundidad crece linealmente hasta el shutdown. No es una fuga de memoria acumulativa infinita porque `pendingCtx` se establece para el siguiente disparo del temporizador, pero la recursión async es innecesaria y dificulta el razonamiento sobre la finalización.
- **Código corregido propuesto (mínimo):**
  ```ts
  if (!disposed && pendingCtx) {
  	const next = pendingCtx;
  	pendingCtx = null;
  	queueMicrotask(() => { void refreshRemote(next); });
  }
  ```
- **Validación del cierre:** prueba con 20 disparos de sondeo y CI en `running`; afirmar que no queda más de un `refreshRemote` activo a la vez (`remoteBusy` vuelve a false) y que la pila de llamadas no crece.

#### H-09 — El stub de `truncateToWidth` enmascara el renderizador real

- **Categoría:** Calidad de pruebas / cobertura engañosa.
- **Severidad:** Baja · **Estado:** CONFIRMADO.
- **Ubicación:** `tests/gomemory-publish.test.mjs:5-15` (hook `registerHooks` que sustituye `@earendil-works/pi-tui` por `truncateToWidth(s){return s;}`), usado por las afirmaciones de ancho en `T7` (`:393-395`).
- **Ruta de alcance:** ejecución de la suite Node → módulo importado con el stub → todas las afirmaciones sobre ancho, Unicode y saneamiento se evalúan contra una identidad.
- **Análisis:** el proyecto no tiene `package.json`/`tsconfig.json`, así que la dependencia real no está disponible en el entorno de pruebas. El stub es una salida razonable, pero convierte las pruebas de "cabecera ≤ 56 columnas" y "reducedMotion" en comprobaciones sobre `String.length`, no sobre celdas de terminal reales ni sobre saneamiento ANSI. Por eso H-02 y la pérdida de superficie (H-05) pasan con 11/11 verdes.
- **Código corregido propuesto (mínimo):** sustituir el stub por una implementación de prueba que elimine SGR/OSC y cuente puntos de código (con稠 carácter ancho si se quiere fidelity):
  ```js
  url: "data:text/javascript," + encodeURIComponent(`
    export function truncateToWidth(s, w) {
      const clean = s.replace(/\\x1b\\[[0-9;?]*[ -\\/]*[@-~]|\\x1b\\][^\\x07\\x1b]*(?:\\x07|\\x1b\\\\)/g, "");
      const cells = Array.from(clean);
      return cells.length <= w ? clean : cells.slice(0, Math.max(0, w - 1)).join("") + "…";
    }
  `),
  ```
  Y añadir una prueba explícita de que la producción sanea (no el stub), como la descrita en H-02.
- **Validación del cierre:** con el stub mejorado, la suite sigue en verde y una prueba que inyecte `\x1b[2J` en `result.content[0].text` falla hasta que se añada `sanitizeTerminalText`.

---

### 3. Recomendaciones de resiliencia

1. **Fail-closed para CLI externos:** todo código de salida distinto de 0 debe producir `degraded: true` con un motivo visible. Nunca interpretar "no datos" como "todo bien"; aplicar la misma disciplina ya corregida en `doctor --fix` (informe 2026-12-17, H-03).
2. **Saneamiento en el borde de render:** una única función `sanitizeTerminalText` aplicada justo antes de `truncateToWidth` en `paintPublishRows` cubre `bash`, `gh`, `glab`, `git remote` y cualquier futura fuente. Añadir prueba de regresión con secuencias `CSI`, `OSC` y BEL sintéticas.
3. **Contratos de ciclo de vida explícitos:** emparejar `session_start`/`session_shutdown` con `tracker.reset()` y `visible = false`; derivar el `callId` de un único lugar (o un `WeakMap`) para que `start` y `end` no puedan divergir; cubrir con pruebas el caso "evento sin id".
4. **Alinearse con `/tasks`:** usar siempre `paintSurface(texto, theme, token, surface.taskBg)`; cualquier otro orden de argumentos debe ser detectado por un test con `getBgAnsi` falso.
5. **Detección de proveedor por dominio exacto:** solo `github.com`/`gitlab.com` y sus subdominios, o un mapeo explícito del repositorio; ante duda, `unknown` y aviso de degradación.
6. **Cobertura honesta:** si `pi-tui` no está instalado en el entorno de pruebas, declararlo y hacer que el stub sea lo más fiel posible; no usar identidad para afirmar comportamiento de ancho o saneamiento.
7. **CI/CD:** cuando estén disponibles, añadir `tsc --noEmit`, `govulncheck`, `staticcheck` y `gitleaks` sobre el diff; hoy no están instalados y no se instaló nada en el host.

---

**Cierre:** revisión de solo lectura. No se aplicaron correcciones (`fix_authorized=false`, 0 rondas de fix). Los hallazgos MEDIA/BAJA quedan abiertos para su priorización en una unidad HCD posterior; la aprobación ACR no autoriza publicar ni liberar v2.5.0.
