# Informe ACR + ADM — Ronda 2 (remediación HCD-138 del panel de publicación)

**Fecha:** 2026-12-18
**Revisión auditada:** commit `dc25363` en `fix/publish-panel-acr-adm` (tree del diff base `726b7dc`). Durante la ronda, el trabajo pasó de árbol de trabajo modificado a commit; el digest del contenido es idéntico, por lo que no se invalidó la ronda.
**Digest congelado:** `4a98dc61418a1969684c1cf1244883fe9188120072afa6e0f8b84790507f76c7` (`git diff 726b7dc HEAD -- extensions/gomemory-publish.ts tests/gomemory-publish.test.mjs`, sha256).
**Objetivo:** el delta de remediación de `extensions/gomemory-publish.ts` y `tests/gomemory-publish.test.mjs`. Informe de ronda 1 y HCD-138 se leyeron como contexto.
**Autorización:** solo lectura. `fix_authorized=false`; **no se modificó código de producción en esta ronda**.
**Nota de proceso:** la remediación fue consignada en `dc25363` aunque la entrega a `agy` pedía no hacer commit; no hay push, PR ni release. HCD-138 sigue en `stage: close`, sin aprobación de cierre.

---

## Parte A — Adversarial Consensus Review (ACR)

| Campo | Valor |
|---|---|
| ID del ledger | `acr_7d96a12d-ac7b-4957-8366-e08fce9aaef2` |
| Revisión vinculada | `acr_639b0942-1e66-4afe-a41f-c3c08c38d630` (APPROVED, ronda 1) |
| Tipo | Follow-up: solo el delta de remediación; hallazgos heredados no se re-adjudican |
| Revisores | A y B (subagentes `general`, contextos aislados, sin intercambio de hallazgos) |
| Independencia | **degraded** — mismo modelo (`hy4-flash-free`) |
| Rondas de revisión / corrección | 1 / 0 (corrección no autorizada en esta ronda) |
| Conteo | 2 confirmados (1 HIGH, 1 MEDIA), 1 sospechoso (BAJA), 0 contradicciones |

### Consenso

| ID | Estado | Severidad | Defecto | Fuentes |
|---|---|---|---|---|
| C-001 | **CONFIRMED** | **HIGH** | Regresión introducida por el fix de H-03: el fallback de `recordCommandFinish` cierra el último `inFlight` cuando el `callId` no coincide. Cualquier fin de bash ajeno (o sin id) marca `done` el paso de publicación más reciente con salida de otro comando, dispara `syncWidget`/`refreshRemote` espurios y apaga el spinner | A-001 + B-001 |
| C-002 | **CONFIRMED** | MEDIA | La prueba de cierre H-02 no ejerce el saneamiento de producción: el stub de `truncateToWidth` elimina CSI/OSC por sí mismo, así que pasa aunque `sanitizeTerminalText` sea identidad o se elimine su llamada en `paintPublishRows` | A-002 + B-002 |
| C-003 | SUSPECT | BAJA | La prueba H-05 no ejercita `surface?.taskBg`: su tema falso no expone `getColorMode`/`colors.muted`, `sidebarSurface` devuelve `null` y quitar el cuarto argumento sigue dando verde | B-003 |

**Evidencia de C-001:** ambos revisores reprodujeron el fallo a nivel de tracker y de handlers. Con `push-1` en vuelo, un `tool_execution_end` con `toolCallId: "ls-9"` y salida `README.md package.json` produce `✓ Push · README.md package.json`; con dos pasos en vuelo los resultados se intercambian. Antes del cambio esos eventos se descartaban sin efecto. Confirmado además con reproducción propia R7. Es una regresión **nueva**, no la reaparición del heredado C-002 (`settled_ref` 146): allí el paso no se cerraba; aquí se cierra el paso **incorrecto**.

**Evidencia de C-002:** copias aisladas con `sanitizeTerminalText` neutralizado y con su llamada eliminada en `paintPublishRows` dan 20/20 en verde con H-02 pasando; la suite nueva contra el módulo base (sin ningún fix) da 11 pass / 9 fail, con H-02 verde. El saneamiento de producción sí funciona (R11: sin ESC/BEL en el widget), pero su prueba de cierre no lo mide.

> **VERDICT: ESCALATED.** Queda un defecto **HIGH confirmado y sin corregir**; la corrección no estaba autorizada en esta ronda y requiere decisión humana. El hallazgo de severidad MEDIA confirmado también queda abierto. Los seis hallazgos heredados de la ronda 1 no reaparecieron: C-001 (fondo de superficie), C-004 (ANSI), C-005 (`detail`), C-006 (recursión) y los dos MEDIOS están cerrados en producción; solo sus pruebas tienen lagunas (C-002, C-003 de esta ronda). ESCALATED no autoriza commit, push, merge ni release.

---

## Parte B — Auditoría Defensiva Multilenguaje (ADM)

### 1. Resumen de salud del código

**Lenguajes / tecnologías detectadas**
- Producción: TypeScript (`extensions/gomemory-publish.ts`), Go (sin cambios en esta ronda).
- Pruebas: Node (`tests/gomemory-publish.test.mjs`, 20 pruebas: 11 originales + 9 de regresión).

**Nivel de riesgo general:** **Alto**. Las nueve correcciones son pequeñas y están localizadas, pero una de ellas sustituye un `return false` seguro por un fallback que adivina qué paso cerrar. En uso ordinario (comandos bash concurrentes), eso corrompe el estado mostrado, atribuye salida ajena al panel y provoca consultas remotas innecesarias. Además, dos pruebas de cierre aprobadas no ejercen el código que pretenden verificar, de modo que la evidencia rojo→verde de HCD-138 sobreestima la cobertura.

**Evaluación breve.** El resto de la remediación es correcta y verificable: `classifyCliFailure` ahora falla cerrado salvo "no hay PR/MR" (H-01, reproducido R8); `sanitizeTerminalText` limpia CSI, OSC, BEL y ESC suelto y se aplica en el borde de render (H-02, reproducido R11); `detectRemoteProvider` usa dominio exacto (H-06, R10); `tracker.reset()` y `visible=false` se ejecutan en ambos extremos de la sesión (H-04); `paintSurface(colored, theme, "toolPendingBg", surface?.taskBg)` restaura el fondo (H-05); `st.detail=""` y `queueMicrotask` cierran H-07 y H-08. El punto débil es la corrección de la asimetría de `callId`: cambió "no cerrar" por "cerrar el último", y esa heurística es alcanzable por eventos que nunca fueron clasificados como publicación.

**Resultado:** 3 hallazgos — 0 críticos, 1 alto, 1 medio, 1 bajo. Inspección dirigida al delta congelado; no garantiza ausencia de defectos fuera del alcance.

#### Cobertura y validación

| Comprobación | Resultado |
|---|---|
| `git log`/`git status` + digest del delta | Pasa — HEAD `dc25363`, árbol limpio; digest `4a98dc…` idéntico al congelado |
| `codegraph_explore` (contrato de `paintSurface`/`sidebarSurface`, callers) | Pasa |
| `node --test tests/gomemory-publish.test.mjs tests/gomemory-tasks.test.mjs` | **Pasa** — 29/29 (9 pruebas H-01…H-09 nuevas) |
| `go vet ./...` | **Pasa** (exit 0, sin salida) |
| `go test -race ./pkg/installer` | **Pasa** — 83.814 s, sin carreras |
| `git diff --check 726b7dc` | **Pasa** (exit 0) |
| Reproducciones propias R7–R11 con datos `SYNTH-*` | **Pasa** — regresión H-01 confirmada; cierres de H-01/H-02/H-06/H-10 verificados |
| Reproducciones aisladas de los revisores (base, `neutralized`, `neutralized-call`, `neutralized-bg`) | **Pasa** — evidencia de C-001, C-002 y C-003 |
| `tsc --noEmit` / `npm audit` | No disponibles — sin `package.json`/`tsconfig.json`/lockfile |
| `staticcheck`, `govulncheck`, `gitleaks`, `semgrep` | No disponibles — no instalados; no se instaló nada en el host |
| Búsqueda de secretos/PII en el delta | Sin secretos reales; solo marcadores sintéticos |

---

### 2. Hallazgos y fugas detectadas

| ID | Severidad | Estado | Problema |
|---|---|---|---|
| H-01 | Alta | CONFIRMADO (regresión; ACR C-001) | Fallback de `recordCommandFinish` cierra el paso de publicación equivocado con salida de un comando ajeno |
| H-02 | Media | CONFIRMADO (ACR C-002) | La prueba H-02 pasa sin el saneamiento de producción porque el stub sanea por sí mismo |
| H-03 | Baja | SOSPECHOSO (ACR C-003) | La prueba H-05 no ejerce `surface?.taskBg`; el fix de producción sí está bien |

#### H-01 — Cierre del paso equivocado por fallback de `callId`

- **Categoría:** Integridad / Error lógico — regresión de H-03.
- **Severidad:** Alta · **Estado:** CONFIRMADO.
- **Ubicación:** `extensions/gomemory-publish.ts:689-698` (`recordCommandFinish`), `:1183-1195` (`tool_execution_start`/`end`), `:961-966` (`callIdOf`).
- **Ruta de alcance:** Pi `tool_execution_end` de **cualquier** bash → `tracker.recordCommandFinish(id, …)` → `steps.get(tracked.step)` → `syncWidget` + `refreshRemote` → `renderPublishPanel`.
- **Análisis:** el handler llama a `recordCommandFinish` para todo fin de bash, incluso cuando el inicio no fue clasificado como publicación. Con `callId` desconocido o vacío, el fallback `[...inFlight.entries()].pop()` elige el último paso en vuelo sin comprobar pertenencia. El resultado: se marca `done` un `git push` todavía en curso, se le atribuye la salida de otro comando (`ls`, `npm test`), se calcula una duración falsa, se apaga el spinner y se lanza un refresco remoto espurio. Con varios pasos en vuelo los resultados se intercambian. Antes del cambio esos eventos se descartaban (`return false`), que es el comportamiento seguro.
- **Evidencia:** reproducción R7 (propia) y A-001/B-001:

  ```
  start p1="git push origin main"
  finish("otro-id", false, "SYNTH: echo hola") -> true
  push: status=done, detail="SYNTH: echo hola", durationMs=500
  finish("p1", false, "main -> main") -> false   // el resultado real se descarta
  ```

  A nivel de handlers: `✓ Push  0.0s · README.md package.json`.
- **Código corregido propuesto (mínimo, fail-closed):**
  ```ts
  recordCommandFinish(callId, isError, outputOrResult, now = Date.now()) {
  	let tracked = callId ? inFlight.get(callId) : undefined;
  	if (!tracked) {
  		// Solo el caso sin id de H-03: un único paso en vuelo y ningún id que contradiga.
  		// Nunca adivinar ante un id ajeno: eso cerraría el paso equivocado.
  		if (callId || inFlight.size !== 1) return false;
  		const only = [...inFlight.entries()][0];
  		tracked = only[1];
  		inFlight.delete(only[0]);
  	} else {
  		inFlight.delete(callId);
  	}
  	// ... resto sin cambios ...
  }
  ```
  Con esto, `finish("ls-9", …)` vuelve a ser `false`, y la prueba H-03 (start y end sin id) sigue cerrando el único paso en vuelo. Para correlación estricta con concurrentes, guardar el id sintético generado en el inicio y reutilizarlo al cerrar.
- **Validación del cierre:** ampliar la prueba H-03: tras `start` con `toolCallId: "push-1"`, un `end` con `toolCallId: "ls-9"` y salida ajena debe dejar `Push` en curso (`⠋`) y sin ese detalle; el `end` posterior con `"push-1"` debe marcarlo `✓` con su salida real. Con el código actual la primera aserción falla.

#### H-02 — Prueba de cierre H-02 insensible al fix de saneamiento

- **Categoría:** Calidad de pruebas / validación engañosa.
- **Severidad:** Media · **Estado:** CONFIRMADO.
- **Ubicación:** `tests/gomemory-publish.test.mjs:11-20` (stub), `:442-488` (H-02), `:662-667` (H-09); `extensions/gomemory-publish.ts:959-967` (`paintPublishRows`).
- **Ruta de alcance:** `node --test` → hook `registerHooks` sustituye `@earendil-works/pi-tui` → `truncateToWidth` del stub → aserción de H-02 sobre el texto renderizado.
- **Análisis:** el stub añadido para H-09 sanea CSI/OSC antes de contar celdas. Como H-02 inyecta `\x1b[2J\x1b]0;SYNTH-PWN\x07texto` y solo comprueba que no queden ESC/BEL en la salida, el stub hace el trabajo del código bajo prueba. La prueba pasa con `sanitizeTerminalText` neutralizado y con su llamada eliminada: el criterio del informe de ronda 1 ("debe fallar sin `sanitizeTerminalText`") no se cumple. El fix de producción es correcto (R11), pero carece de verificación automática de su cableado.
- **Evidencia:** copias aisladas de los revisores: `neutralized` → H-02 ✔ (único fallo H-09); `neutralized-call` → 20/20 ✔; suite nueva contra módulo base → H-02 ✔ con otras 9 pruebas fallando.
- **Código corregido propuesto (mínimo):**
  ```js
  // stub: recortar por celdas SIN saneamiento (el saneamiento lo hace la producción)
  url: "data:text/javascript," + encodeURIComponent(`
    export function truncateToWidth(s, w) {
      const text = String(s);
      const cells = Array.from(text);
      return cells.length <= w ? text : cells.slice(0, Math.max(0, w - 1)).join("") + "…";
    }
  `),
  ```
  Mantener la aserción directa de H-09 sobre `sanitizeTerminalText` y añadir una comprobación en H-02 de que el widget renderiza `texto` sin ESC/BEL.
- **Validación del cierre:** con el stub sin saneamiento, neutralizar `sanitizeTerminalText` o quitar su llamada debe hacer fallar H-02; con el fix presente, H-02 y H-09 pasan.

#### H-03 — Prueba H-05 no ejercita `surface?.taskBg`

- **Categoría:** Calidad de pruebas / cobertura engañosa.
- **Severidad:** Baja · **Estado:** SOSPECHOSO (un solo revisor).
- **Ubicación:** `tests/gomemory-publish.test.mjs:554-586`; `extensions/gomemory-publish.ts:959-967`; `extensions/lib/gomemory-render.ts:271-299,307-328`.
- **Ruta de alcance:** `node --test` → prueba H-05 con `bgTheme` falso → `sidebarSurface(bgTheme)` → `paintSurface`.
- **Análisis:** `bgTheme` solo expone `fg` y `getBgAnsi`; sin `getColorMode()` ni `colors.muted`, `sidebarSurface` devuelve `null` y `surface?.taskBg` es `undefined`. La prueba comprueba solo que la línea empieza con algún SGR de fondo, que ya proviene de `getBgAnsi("toolPendingBg")`. Quitar el cuarto argumento de `paintSurface` deja la suite en verde aunque, con un tema truecolor real, el panel usaría el fondo del input en vez de `taskBg`. El código de producción pasa el parámetro correctamente: el defecto es únicamente de cobertura.
- **Evidencia:** copia aislada `neutralized-bg` (`paintSurface(colored, theme, "toolPendingBg")`) → 20/20 verde, H-05 ✔.
- **Código corregido propuesto (mínimo):** en la prueba, usar un tema con `getColorMode: () => "truecolor"`, `appearance: "dark"` y `colors: { muted: { kind: "rgb", r, g, b } }`, y afirmar que la línea renderizada empieza exactamente por `sidebarSurface(bgTheme).taskBg` (no solo por `\x1b[48;`).
- **Validación del cierre:** con ese tema, eliminar `surface?.taskBg` del código debe hacer fallar H-05.

---

### 3. Estado de cierre de la ronda 1

| Hallazgo | Cierre en producción | Evidencia |
|---|---|---|
| H-01 (fail-open CLI) | Cerrado | `classifyCliFailure` falla cerrado; R8 `degraded=true` con motivo |
| H-02 (ANSI en TUI) | Cerrado en código; **prueba insensible** (H-02 de esta ronda) | `sanitizeTerminalText` + R11 sin ESC/BEL |
| H-03 (`callId`) | Cerrado para el caso sin id; **regresión nueva** (H-01 de esta ronda) | Prueba H-03 verde; fallback ajeno abre H-01 |
| H-04 (sesiones) | Cerrado | `tracker.reset()` + `visible=false` en start/shutdown; prueba H-04 |
| H-05 (`paintSurface`) | Cerrado en código; **prueba insensible** (H-03 de esta ronda) | Argumento correcto en `:965`; tema falso no ejercita `taskBg` |
| H-06 (proveedor) | Cerrado | Dominio exacto; R10 `unknown` |
| H-07 (`detail`) | Cerrado | `st.detail=""` en start; prueba H-07 |
| H-08 (recursión) | Cerrado | `queueMicrotask` en `finally`; prueba H-08 |
| H-09 (stub) | Cerrado para ancho; **reescribió la evidencia de H-02** | Stub recorta por celdas; ver H-02 de esta ronda |

---

### 4. Recomendaciones de resiliencia

1. **Fail-closed en correlación de eventos:** ante un `callId` desconocido, no adivinar. Solo usar el fallback sin id cuando haya exactamente un paso en vuelo; cualquier id no coincidente se descarta. Nunca atribuir la salida de un comando no clasificado a un paso de publicación.
2. **Pruebas que fallan sin el fix:** todo criterio de cierre debe validarse neutralizando la corrección en una copia aislada. Si la prueba sigue verde, no demuestra nada. Aplicar a H-02 y H-05 antes de cerrar HCD-138.
3. **Stubs con límites claros:** un stub que además de simular la API realiza el saneamiento que se quiere probar destruye la señal. El stub de `truncateToWidth` debe recortar, no sanear; el saneamiento se comprueba en la función de producción y en el borde de render.
4. **Temas falsos realistas:** para probar superficies dependientes de `sidebarSurface`, el tema debe exponer `getColorMode`, `appearance` y `colors.muted`; si no, las ramas de truecolor nunca se ejecutan.
5. **Regresión de concurrencia:** añadir una prueba con dos pasos en vuelo y un fin de bash ajeno; es el escenario que la ronda 2 encontró y que las 29 pruebas actuales no cubren.
6. **Proceso:** no consignar la remediación en un commit hasta que la revisión de seguimiento esté cerrada; HCD-138 sigue en `close` y esta ronda terminó en ESCALATED.

---

**Cierre:** revisión de solo lectura; no se aplicaron correcciones. Verdicto ACR: **ESCALATED** por un defecto HIGH confirmado. NO se autoriza publicar ni liberar sobre `dc25363` sin corregir H-01 de esta ronda y revalidar H-02/H-03 de esta ronda.
