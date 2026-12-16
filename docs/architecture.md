# Arquitectura de pi-gomemory

Este documento describe la estructura interna, los componentes y las decisiones de diseño de pi-gomemory.

## Flujo general

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           pi-gomemory-setup                             │
│                  Binario Go con recursos en embed.FS                    │
└────────────────────────────────────┬────────────────────────────────────┘
                                     │
         ┌───────────────────────────┼───────────────────────────┐
         ▼                           ▼                           ▼
┌──────────────────┐       ┌──────────────────┐       ┌──────────────────┐
│  Servidores MCP  │       │  Tema gomemory   │       │ Extensiones TUI  │
│  en mcp.json     │       │  themes/         │       │  extensions/     │
├──────────────────┤       ├──────────────────┤       ├──────────────────┤
│ mem (gomemory)   │       │ 9 paletas 24-bit │       │ gomemory-status  │
│ codegraph        │       │ Truecolor        │       │ motores pkg/tui  │
│                  │       │                  │       │ diff · /context  │
└──────────────────┘       └──────────────────┘       └──────────────────┘
         │                           │                           │
         └───────────────────────────┼───────────────────────────┘
                                     │
         ┌───────────────────────────┴──────────────────────────┐
         ▼                                                      ▼
┌──────────────────────────────────┐  ┌──────────────────────────────────┐
│        22 Skills embebidas       │  │   Lanzador Herdr (pi-gomemory)   │
├──────────────────────────────────┤  ├──────────────────────────────────┤
│ Sanitización YAML frontmatter    │  │ Variables de terminal y PATH     │
│ HCD, Expand, Review, QA, etc.    │  │ Inyección automática de mem ctx  │
└──────────────────────────────────┘  └──────────────────────────────────┘
```

## Recursos embebidos en el binario

El instalador compila todos sus activos dentro del propio binario mediante `embed.FS` en `embed.go`:

```go
//go:embed skills/* extensions/* themes/* config/*
var EmbeddedAssets embed.FS
```

El ejecutable contiene 21 skills de gomemory (incluida `data-intensive-design`), el tema (`themes/gomemory.json`) y las extensiones. `config/pi-cc-extensions.json` sigue embebido solo como referencia de `uninstall --packages`, que retira ese archivo si coincide con los valores por defecto que escribían las versiones anteriores a HCD-097. Estos recursos se pueden instalar sin un checkout del proyecto. La instalación no escribe en el directorio desde el que se ejecuta.

`~/.pi-gomemory/skills` reúne las copias gestionadas y los enlaces del anfitrión. Cada copia gestionada tiene una marca `.pi-gomemory` con el SHA256 de su `SKILL.md`; si el contenido cambia, la sincronización lo conserva. Para los nombres embebidos, el contenido puede salir de una copia íntegra de `mem` o del recurso embebido. Las demás skills se enlazan con prioridad `~/.agents/skills` → `~/.config/opencode/skills` → `~/.claude/skills` → `~/.codex/skills` → `~/.gemini/config/skills`. La sincronización solo lee las carpetas de otros agentes. Pi registra el repositorio central en `settings.json`; `doctor` informa del total y las colisiones.

Desde v1.30.0, `pkg/installer/externalskills.go` gestiona las skills externas de skills.sh (`impeccable`, `frontend-design` y `playwright-cli`) mediante `npx skills` en `~/.agents/skills`. Desde v1.34.0 el catálogo fija para cada una el commit (`Revision`) y el árbol Git de su carpeta (`Tree`; `CheckoutTree` admite la variante con CRLF que exige el `.gitattributes` de impeccable). `external_verify.go` calcula ese árbol como lo haría Git, rechaza enlaces y archivos especiales, instala en un HOME privado dentro del mismo sistema de archivos y publica con `rename` solo si coincide; ante un fallo restaura la copia anterior. `planHostLinks` no enlaza una carpeta con esos nombres que no supere la verificación. Ya no se usa `skills update` ni el lockfile para decidir qué actualizar. Cada llamada a `npx` tiene un timeout de 2 minutos dentro de un presupuesto total de 8 minutos; `RunSkillsUpdate` registra la marca de 24 h en `pi-gomemory-skills-update.json` y la borra si alguna skill falla con `--if-due` para reintentar en el próximo arranque.

### Selección y procedencia de skills (v1.35.0)

`selectMemSkill` (`skillprovenance.go`) examina las carpetas de Claude, OpenCode, Codex y Gemini en ese orden. Acepta una copia solo si `.gomemory-skill.json`, junto a `SKILL.md`, cumple el contrato de gomemory HCD-079: objeto JSON de hasta 4096 bytes, `schema` numérico exactamente 1, nombre de carpeta coincidente y SHA256 minúsculo igual al contenido actual. Se puede seguir un enlace de archivo, pero no una carpeta de skill enlazada. La marca describe procedencia e integridad; no es una firma criptográfica. Para `gitlab-release`, Pi consulta primero `mem skill gitlab-release` con plazo y salida acotados. Si el comando no entrega la skill, aplica esta selección de copias íntegras. No hay respaldo embebido para ese nombre; se conserva la copia gestionada existente si falta una fuente válida.

Entre copias íntegras gana la mayor `mem_version` comparable. La comparación es numérica por `MAJOR.MINOR.PATCH`, tolera `v` y rechaza sufijos. Los empates y versiones no comparables conservan el orden de fuentes. Sin copia íntegra se usa la embebida, también para instalaciones antiguas sin marca. El lector no repara ni escribe las fuentes.

`wantedSkillContent` aplica `SanitizeFrontmatter` a los bytes elegidos. Lo usan la instalación, `SkillRepoDrift` (copias intactas distintas o ausentes), `SkillRepoEdited` (ediciones distintas de la fuente elegida) y el diagnóstico de deriva. `skills-sync --check` devuelve 10 cuando detecta diferencias. `--restore` repone las skills solicitadas si sus carpetas solo contienen `SKILL.md` y la marca de Pi. `gomemory-status.ts` comprueba en `session_start` y tras un bash con `mem update`, sincroniza las copias intactas y avisa de las editadas.

`skillSourcesItem` informa de las fuentes y sus versiones. Recomienda `mem update` si la copia elegida es anterior a la base embebida verificable, o `mem setup-mcp --scope global` si es anterior a la última versión que devuelve `mem version`. Si una versión no es comparable, omite su aviso. La consulta a `mem` tiene un plazo de dos segundos.

`skills/provenance.json` registra un tag de gomemory, las rutas canónicas verificadas y el SHA256 original por skill. `EmbeddedSkillsVersion` solo devuelve una versión cuando el inventario y las huellas coinciden con una base completa declarada desde un único tag. Desde v2.2.1 (HCD-132), el manifiesto está sincronizado con `v2.73.0`: las 19 skills con plantilla canónica coinciden byte a byte con `refs/tags/v2.73.0`, y `mem_version` permanece vacío mientras `atomic-decomposition` y `constitution` se sinteticen en Go en `gomemory`. `make skills-embed GOMEMORY_TAG=vX.Y.Z` copia desde un tag; `make skills-provenance GOMEMORY_TAG=vX.Y.Z` registra el estado sin copiar. La copia valida todo el inventario antes de escribir y publica el manifiesto al final. Los hashes inconsistentes tras una interrupción invalidan la versión declarada.

En `mcp.json` solo se actualizan las dos entradas propias, y se retira la entrada heredada `codebase-memory` si la escribió pi-gomemory. Desde HCD-097, `RetireCCExtensionsPackage` (`plugin.go`) retira las versiones de `pi-cc-extensions` que fijó pi-gomemory y borra `pi-cc-extensions.json`; si la persona instaló el paquete desde otra fuente, conserva el paquete y su configuración y avisa. `AGENTS.md` deja de recibir instrucciones nuevas: la instalación retira únicamente el protocolo heredado. Un JSON ilegible detiene su paso; las escrituras de varios archivos no forman una transacción conjunta.

## Herramientas externas

Los componentes del meta-harness están declarados una sola vez en `Catalog()` (`pkg/installer/components.go`), con tres tipos: `self` (pi-gomemory), `tool` (`pi`, `mem`, `codegraph` y `herdr`; codebase-memory-mcp se retiró en v1.28.0) y `package` (paquetes de Pi fijados; ninguno desde que `pi-antigravity` se retiró en HCD-085 y `pi-cc-extensions` en HCD-097). De ahí salen las herramientas del paso de instalación, las sondas de versión de `deps-*`, los binarios que revisa `doctor`, lo que `uninstall` conserva y la salida de `components`.

`InstallAll` empieza por `Sync` (`pkg/installer/sync.go`). Antepone al `PATH` del proceso el directorio de binarios, `~/.local/bin`, `~/.pi/agent/bin`, `~/.gomemory/bin` y `/usr/local/bin`, consulta las versiones de todo el catálogo sin usar la caché y recorre los `tool`: instala con el script de su canal oficial los que faltan y actualiza con su comando oficial los que están desactualizados. Con terminal, antes muestra la lista de `selector.go`, que se lee de `/dev/tty`. `pi` y `mem` son obligatorias: si no se pueden instalar, `InstallAll` se detiene antes de retirar la marca de desinstalado o tocar `~/.pi/agent`. Cualquier otro fallo, incluido el de actualizar una obligatoria que ya estaba, solo genera un aviso. Al terminar, `Sync` reescribe la caché de versiones con lo que dejó instalado.

`runInstaller` (`tools_exec.go`) ejecuta cada instalador con la entrada en `/dev/null`, la salida por una tubería (el hijo nunca ve una terminal en stdout) y un temporal privado junto al directorio de binarios como directorio de trabajo. Con `/dev/tty` disponible, el hijo comparte el grupo de procesos de primer plano para poder preguntar y recibir Ctrl‑C; sin terminal va en su propio grupo, que se mata entero al vencer el plazo. El entorno del hijo no hereda `PI_MANAGED_INSTALL_ROOT`, que el lanzador de Pi exporta y que haría trabajar al instalador de Pi sobre la instalación en uso. `tools_signal.go` borra los temporales vivos si llega SIGINT o SIGTERM, e `install` y `uninstall` retiran los que hayan quedado.

Los tests sustituyen la lista de herramientas y los ganchos de red en `TestMain`, así que ninguna prueba sale a internet. `scripts/clean-install-check.sh` hace la comprobación real en un HOME temporal.

## Configuración de servidores MCP

El instalador actualiza `~/.pi/agent/mcp.json` para conectar dos herramientas:

[gomemory](https://github.com/Sayoner-000/gomemory) (`mem mcp`):
Gestiona la memoria del proyecto, los checkpoints, las sinapsis entre sesiones, el protocolo de revisión adversarial y el flujo de HCD (Harness Continual Development).

[codegraph](https://github.com/colbymchenry/codegraph) (`codegraph serve --mcp`):
Proporciona un grafo de código en SQLite generado a partir de AST para más de 30 lenguajes. Permite buscar símbolos, rutas de llamadas y blast radius en una sola consulta.

La función `InstallMCPServers` lee el archivo `mcp.json` existente y solo agrega o actualiza estas dos entradas. No borra ni altera otros servidores que el usuario ya tenga configurados. La entrada `codebase-memory` que escribía pi-gomemory hasta v1.27.0 se retira solo si coincide exactamente con una de sus definiciones (`legacyCodebaseMemoryDefs`); una personalizada se conserva.

## Contexto por sesión y codemode

`gomemory-context.ts` inicia `mem context` en `session_start`, con el directorio de la sesión y un timeout de 3000 ms. `before_agent_start` espera esa carga y añade la sección `gomemory` a `systemPromptOptions.sections`. La salida se reutiliza dentro de la sesión y conserva hasta 24 576 bytes de texto UTF-8; el aviso de recorte y el bloque Pi se añaden después. Si la consulta falla o llega vacía, la sesión conserva solo el bloque Pi y muestra una advertencia.

Desde v1.34.0 la misma extensión lleva la cuenta, por sesión y proyecto, de las rutas cubiertas por `codegraph_explore` (también anidado en `codemode`) o `codegraph explore` por consola. En `tool_call` de `edit` o `write` avisa si la ruta no está cubierta, sin bloquear. La raíz del proyecto se normaliza con `realpathSync` para que los alias de macOS no generen avisos falsos. `triggerAutoRefresh` no lanza `mem code-refresh` mientras `/plan` está activo. El comando `/pack` delega en `mem pack build` y valida `Budget`, `TokenCount` e `Items` antes de mostrar el paquete.

`gomemory-plan.ts` usa la sección `gomemory-plan`, por lo que no reemplaza el prompt completo. Desde v1.34.0 apaga el modo en `session_start` con `new`, `resume` o `fork` y lo conserva con `reload`. El bloque Pi no enumera servidores según `selectedTools`: en Pi 1.5.2 los MCP pueden seguir conectándose cuando ocurre ese evento. Las declaraciones del prompt determinan qué herramientas se ofrecen directamente.

`InstallAll` deja Pi en codemode híbrido por defecto (HCD-071) y respeta un `codemode off` explícito. Cuando añade `+codemode` anota la propiedad y el destino real de `settings.json`, sin fijar preferencia. `SetCodemodePreference` guarda las órdenes explícitas on/off y la propiedad de `+codemode` en `~/.pi-gomemory/codemode.json`. La desinstalación reconoce las definiciones MCP directas e híbridas exactas y conserva las personalizadas.

`RetireLegacyInstructions` reconoce marcadores y variantes históricas publicadas, almacenadas en `pkg/installer/legacy/`. La migración conserva texto ajeno, permisos y enlaces. Si solo queda el bloque propio, borra el archivo normal o vacía el destino enlazado. `doctor` avisa si el protocolo sigue presente.

## Perfil portable y diagnóstico de otros agentes (v1.34.0)

`profile.go` exporta un JSON versionado con una lista cerrada de claves y valores (`theme` igual a `gomemory` y `hideThinkingBlock` booleano) y las referencias, relativas a HOME, de los enlaces del repositorio central que `planHostLinks` reconoce como propios. `profile_import.go` decodifica en modo estricto, valida todas las preferencias y enlaces antes de escribir, comprueba que ningún tramo de la ruta de escritura sea un enlace y que el destino y su `SKILL.md` se resuelvan dentro de HOME, y deshace los enlaces creados si falla una escritura. No hay opción para sobrescribir colisiones.

`doctor_agents.go` describe cada agente detectado con lo que se puede ver en disco (carpetas con `SKILL.md`) y marca como desconocidos el MCP, la carga de skills y CodeGraph. No interpreta configuraciones ajenas ni ejecuta sus CLIs. `doctor.go` reconoce `pi-antigravity` por el nombre exacto del paquete (`npmPackageName`) y clasifica el índice del proyecto con `codegraph status --strict --json`.

## Retirada de Antigravity y de /tdd (HCD-085)

pi-gomemory ya no instala `pi-antigravity`, ni consulta la cuota de Google con el token OAuth de la cuenta (`usage.go`, retirado), ni distribuye `antigravity-prompt-guard.js` o `gomemory-tdd.ts`. Usar la API interna de Google desde un cliente no oficial expone la cuenta a bloqueos.

- `RetireAntigravityPackage` (`plugin.go`), paso [4/9] de `InstallAll`, quita de `settings.json` las entradas `npm:pi-antigravity@…` que coinciden con un pin que escribió pi-gomemory (`historicPins`), con `pi remove` si `pi` está disponible. Una fuente distinta la añadió la persona y se conserva con aviso. `antigravity-accounts.json` nunca se toca.
- `RetireResources` (`extension.go`), tras `InstallTUIExtension` y antes de `WriteManifest`, borra cada archivo de `retiredResources` solo si su SHA256 coincide con el del manifiesto anterior; si no hay huella o no coincide, se conserva con aviso. `BuildUninstallPlan` aplica la misma regla con `planOwnedFile`.
- `managedPackages` permite que `uninstall --packages` siga retirando los pins históricos de un paquete que ya no se fija.

## Límites del plan de OpenAI Codex

`pkg/installer/codex_usage.go` implementa `FetchCodexUsage`, invocado por el comando `codex-usage` de `main.go`. Lee la entrada OAuth `openai-codex` de `auth.json`, comprueba su vencimiento y envía una petición GET a `https://chatgpt.com/backend-api/wham/usage`, con `Authorization` y, si está disponible, `ChatGPT-Account-Id`.

El cliente tiene un timeout de 10 segundos y un máximo de respuesta de 1 MiB. Solo acepta HTTP 200 y devuelve errores explícitos para autenticación, frecuencia, formato o ventanas ausentes. No refresca ni escribe credenciales. El DTO expone el plan y las ventanas primaria/secundaria con porcentaje usado y reinicio.

`gomemory-sidebar.ts` detecta el proveedor Codex y ejecuta el subcomando mediante `pi.exec`. Conserva una caché de cuota o error y una guarda de consulta en curso. Sin error, los eventos y el heartbeat de 30 segundos fuerzan el refresco, así que el TTL no es un máximo de una petición cada 30 segundos. Con un error vigente, incluido un 429, `shouldRefreshQuota` aplica el backoff de 5 minutos (`CODEX_ERROR_BACKOFF_MS`) aunque el refresco venga forzado (HCD-088). La presentación transforma porcentaje usado en restante, sin cambiar la respuesta JSON del CLI.

## Interfaz visual y extensiones

La portada se instala con `quietStartup: "header"` si el usuario no ha elegido otro valor. `gomemory-banner.ts` consulta el cargador de recursos de la sesión de Pi 1.8 para contar skills y extensiones visibles. Para MCP usa la configuración que resuelve Pi y los registros de extensiones; excluye servidores deshabilitados. Si el inventario no está disponible, muestra `—`. Desde v1.48.0 (HCD-119) renderiza cuatro estilos (`mascot`, `block`, `signal`, `minimal`) leyendo `header_style` desde `~/.pi-gomemory/ui.json` (`UIPrefs.HeaderStyle`, con prioridad para `PI_GOMEMORY_HEADER`): `mascot` remapea dinámicamente los 7 RGB de la mascota pixel-art oficial a los tokens del tema activo mediante resolución segura (`tryAnsi` para respetar el Proxy de planos `ThemeColor`/`ThemeBg` de Pi) y compone a su derecha (desde 107 cols) el wordmark `pi-gomemory`. Desde v1.48.1 ese wordmark se traza del logotipo oficial en sextantes (`LOGO_WORDMARK_GRID`, 79×6), con una matriz de cobertura (`LOGO_WORDMARK_ALPHA`) que funde los bordes hacia `scrollbarTrack`; lo dibuja `renderSextantWordmark`, compartido con `block`. `injectHeaderStyleSetting` inserta de forma idempotente **Header style** junto a **Theme** en `/settings` con vista previa en vivo, además del comando `/header`.

El banner publica `gomemory-version` y `gomemory-plan.ts` publica `gomemory-plan` mediante `ctx.ui.setStatus`. El pie propio de `gomemory-status.ts` los muestra en su segunda línea junto a los estados de otras extensiones.

Motores TUI en Go (`pkg/tui`, HCD-098):
`render-context`, `render-diff` y `render-mermaid` reciben JSON o texto por stdin y devuelven texto listo para la terminal. Miden el ancho con la anchura de Asia oriental, recortan conservando el color y aceptan una `palette` opcional con las secuencias SGR del tema activo (`theme.getFgAnsi`); cualquier secuencia que no sea SGR se descarta y se usa la paleta gomemory (HCD-101). Las extensiones les pasan los datos con `renderWithSetup` (`extensions/lib/gomemory-render.ts`), que escribe por stdin porque `pi.exec` no lo conecta (HCD-100).

gomemory-diff.ts:
Sustituye las cajas con fondo de las herramientas por avances compactos alineados en columna 1 (` <glifo> ` en cabecera, ` │ ` en líneas intermedias y ` ╰ ` en el cierre) con colores del tema. Mientras una herramienta está en ejecución (`isPartial`), muestra duración viva y las últimas líneas de salida parcial (`PI_GOMEMORY_TOOL_PREVIEW_LINES`, 3 por defecto, rango `0..20`), refrescando el spinner con `this.ui.requestRender()` y cancelando el temporizador al terminar o en `session_shutdown`. La cabecera reserva primero la duración y recorta el destino de la llamada. Al terminar, una llamada colapsada se reduce a la cabecera y una línea de resumen (número de líneas, `+N −M` en las ediciones, o la salida cuando es de una sola línea); un error mantiene sus primeras líneas y `Ctrl+O` expande la salida o el diff (HCD-111). Para `write` pide el diff a `render-diff`; para `edit` usa el diff que calculó Pi (`formatAppliedEditDiff`, con respaldo en `render-diff`). Delega en el render original con imágenes y con herramientas que traen su propio `renderCall` o `renderResult`, como las de Socrática (HCD-099 a HCD-101, HCD-104). Desde HCD-112 la cabecera es `Tool(arg)`, la duración final pasa al resumen y entran en la vista compacta `codemode` (árbol desde `details.calls`), `tool_search` (desde `details.loaded`) y las herramientas `mcp__*`, aunque traigan renderizador. `resolveToolView` lee `tool_view` de `~/.pi-gomemory/ui.json`, luego `PI_GOMEMORY_TOOL_VIEW` y, si no hay nada, usa `compact`; `/toolview` lo cambia en vivo y, en `native`, el parche llama al render original. El launcher ejecuta `pi-gomemory-setup thinking-default` (`ApplyThinkingDefault`) para que cada sesión arranque con `hideThinkingBlock: true`.

gomemory-context-view.ts:
Registra `/context`: estima el reparto de tokens por categorías y lo muestra en un panel centrado que dibuja `render-context` (`Esc` o `q` lo cierran). Si el binario no responde, lo resume en una notificación.

gomemory-mermaid.ts:
Registra un transformador de Markdown que convierte los bloques escritos solo con el dialecto (`sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`) en bloques ```` ```mermaid ```` que Pi ya sabe dibujar. Respeta los bloques de otros lenguajes y los que no están cerrados.

gomemory-status.ts:
El pie muestra la ruta del carril a partir de `lane` y `stage`, que comparte `gomemory-tasks.ts` tras consultar `mem hcd show --json`. Desde v2.3.0, `renderHcdRail` dibuja bajo la ruta un riel con los glifos de `renderLaserRow` (`gomemory-banner.ts`), alineado con la geometría de la ruta visible; la etapa activa usa el tipo de cápsula `hcd-active`, pintado por `paintActiveCapsule` (`lib/gomemory-render.ts`), y un único `setTimeout` encadenado (`scheduleRail`) mueve la cabeza cada 28 ms y la hace latir cada 175 ms en reposo (HCD-133 y HCD-134). La actividad del modelo sale de los eventos de turno, streaming y herramientas de Pi y se presenta en una cápsula independiente. `layoutFooterRows` añade separación según el tamaño del panel. Las filas inferiores reúnen métricas y datos del proyecto. `paintFooterCapsule` toma los colores del tema y ajusta el contraste del texto a 4.5:1. `fitFooter` elige la primera variante de cada fila que cabe en el ancho y solo recorta texto sin estilo, de modo que una cápsula o una secuencia SGR nunca queda partida. `/tokens` alterna entre este pie y el de Pi. También reemplaza cada bloque de razonamiento (`runIndex`) dentro de `AssistantMessageComponent` por un componente propio en modo documento sin cursivas (HCD-104): guía vertical ` │ ` en columna 1, jerarquía de colores del tema (`accent`/`text`/`muted`/`dim`), recorte al ancho real, clic individual sobre `MouseRegion` con precedencia global de `Ctrl+T`, animación vía `tui.requestRender()` (con un widget vacío de respaldo cuando `/tokens` desactiva el pie) y limpieza de temporizadores en `turn_end`, `agent_end` y `session_shutdown`. Desde v1.13.0 también anuncia `↑ actualizaciones disponibles` en el extremo derecho: en `session_start` lanza, sin esperarla, la secuencia `deps-status` → `deps-refresh` → `deps-status` mediante `pi.exec` y trata la salida 10 como «hay algo desactualizado». Con el pie propio apagado, publica el aviso con `ctx.ui.setStatus("gomemory-updates", …)`. Desde v1.29.0 también ejecuta `skills-sync --check` al iniciar la sesión y tras un bash con `mem update`: si hay copias desfasadas lanza `skills-sync` y avisa de `/reload`, y de las editadas solo avisa. Desde v1.30.0 encadena después `skills-update --if-due` en segundo plano (timeout de 10 min, una vez cada 24 h) para actualizar las skills externas de skills.sh. Con `PI_GOMEMORY_NO_UPDATE_CHECK` activa no consulta nada. La lógica de versiones sigue en Go: `DepsStatusFor` combina la última publicada de la caché con la versión instalada que relee cada probe (`liveVersion`, límite de 3 s), y la caché solo decide qué es lo último publicado.

gomemory-tasks.ts:
Lee las tareas y su estado de verificación desde `mem hcd show --json`. Los eventos de herramientas alimentan un árbol de actividad por tarea en memoria. El árbol resume las llamadas de la sesión; no cambia el estado que registra el motor HCD. Cada línea renderizada lleva su tono (`success`, `error`, `warning`, `accent`, `muted`, `dim`) y el widget lo aplica con el tema. `paintTaskRows` añade un relleno lateral y pinta cada fila con `taskBg`, el fondo del panel de tareas que calcula `sidebarSurface` (HCD-106). `taskVisual` recibe el paso de la unidad: con gomemory 2.59.0 una tarea `stale` cuenta como progreso mientras el motor sigue en `implement` (● atenuado, y suma en la barra), y en `verify` o `close` se pinta ◇ en tono `warning` (antes ↻, que no existe en JetBrainsMono ni FiraCode Nerd Font; HCD-101). Un temporizador repinta el panel cada 80 ms mientras hay una llamada en marcha y cada 500 ms si solo parpadea la tarea activa; con todo verificado se detiene. Un temporizador consulta `mem hcd show` cada 10 s, incluso con `/tasks` oculto, para actualizar la ruta del pie si otra sesión cambia, cierra o cancela la unidad. Se detiene en `session_shutdown`. La ventana de 8 tareas guarda su desplazamiento en el mismo tracker que el estado de expandir y colapsar, y se reinicia al cambiar de unidad. La rueda llega como evento `wheel` de pi-tui (`wheelDelta` en líneas) y `Alt+Shift+↑/↓` se registra con `pi.registerShortcut`.

gomemory-suggest.ts:
Pinta la sugerencia del siguiente comando en el input. Pi solo admite un editor a la vez y algunas extensiones de terceros lo reemplazan en su propio `session_start` sin envolver el anterior. Por eso la extensión no sustituye el editor: decora `render` y `handleInput` de la instancia que haya, y una comprobación idempotente vuelve a envolver la ranura si otra extensión la ocupó después (al arrancar y en cada frontera de turno, cuando el input está vacío). La misma decoración pasa las filas del editor por `paintInputBox` (`extensions/lib/gomemory-render.ts`), que cambia los bordes `─` por filas de aire, añade la barra `┃` con el `borderColor` del editor y pinta la superficie de `sidebarSurface` sin cambiar el número de filas ni las columnas del texto (HCD-106). La sugerencia del motor sale de `next_action` en `mem hcd show --json`. La del modelo se pide con `ctx.modelRegistry.streamSimple` y `reasoning: "minimal"`, porque omitir el razonamiento no lo apaga en los modelos que piensan por defecto y el tope de tokens se gastaba antes de llegar al texto. Usa `disableContinuation` para no tocar el estado de la conversación real. Un contador de turno, que avanza al empezar o cerrar la sesión y en cada inicio y final de turno, descarta las respuestas que vuelven tarde, y `agent_end` lanza la petición al modelo sin esperarla.

gomemory-herdr-theme.ts:
Se activa con `HERDR_ENV=1`, sin depender de `GOMEMORY_CLIENT`, que solo exporta el lanzador. Observa `settings.json` y llama a `theme-sync-herdr` cada vez que cambia `theme` a una de las nueve paletas, y una vez al iniciar la sesión con el tema guardado. La vista previa del selector de Pi no escribe `settings.json`, así que no llega a Herdr (v1.47.2). El binario (`pkg/installer/herdr_theme_colors.go`) actualiza los 18 tokens de UI de Herdr v0.9.5 bajo `[theme.custom]` (HCD-118) y solicita `herdr server reload-config` con un límite de 3 s. No modifica `panel_bg` ni reemplaza `[theme].name`. El observador se cierra en `session_shutdown` (HCD-115). En `pkg/installer/palettes.go`, `claude` y `emerald` prescinden de tonos violetas fuera de paleta manteniendo contraste WCAG ≥ 4.5:1 (HCD-118).

gomemory-compact.ts:
Autocompactación a 200k tokens (HCD-113). En `agent_settled`, con `ctx.isIdle()` a `true`, lee `ctx.getContextUsage()` y llama a `ctx.compact()` cuando `tokens` supera `AUTO_COMPACT_THRESHOLD` (200 000) y la ventana del modelo es mayor; con `tokens` nulo, justo tras compactar, no hace nada. No usa `turn_end` ni `agent_end`: en Pi 1.9.1 `ctx.compact()` empieza con `abort()` y ahí cortaría la tarea en curso (comprobado en Pi real). Así cubre todos los modelos sin escribir `compaction.modelOverrides` por modelo. `createAutoCompactor` guarda el estado por sesión: no repite mientras su compactación sigue en curso y, tras un `onError`, espera a que el contexto baje del umbral para no entrar en bucle. Antes de disparar comprueba `PI_GOMEMORY_COMPACT_DEFAULT` (regla de HCD-037) y `compaction.enabled` en `<cwd>/.pi/settings.json` y luego en `~/.pi/agent/settings.json`, que es lo que cambia «Auto-compact» en `/settings`.

gomemory-socratica.ts:
Registra las tools `socratica_questions` y `socratica_review` mediante `defineTool` y los comandos `/socratica`, `/socratic-q` y `/socratica-hu`. Abre overlays centrados con `ctx.ui.custom` y `Editor` de `pi-tui`, respetando el tema activo y devolviendo `ui_unavailable` cuando no hay TUI. El bloque de protocolo en `gomemory-context.ts` indica al agente usar `socratica_questions` en `/plan`, Socrática y `hcd-clarify` (desde v2.2.1, HCD-132). No modifica `skills/socratica/SKILL.md`.

gomemory-sidebar.ts:
Extensión en TypeScript inspirada en OpenCode que renderiza un overlay lateral derecho (`anchor: "top-right"`, 36 cols, margen `{top: 1, right: 1}`, visible desde 100 columnas) con la sesión/HCD activo, límites del proveedor, telemetría de Claude Code y servidores MCP. `renderSidebar` dibuja el marco de v1.41.0 (`╭╮╰╯`, `├─┤` en `border`, cabeceras `▼` en `success`, cifras en `accent`, medidores `█░`) sobre el fondo de la terminal, y `renderSidebarMinimized` la fila `[ HCD · … [+] ]`. Se abre en `session_start`, se activa o desactiva con `/sidebar` y no captura el teclado (`nonCapturing`). pi-tui no tiene `zIndex`: ordena los overlays por `focusOrder` después de llamar a `visible()`, así que `raiseSidebarLayer` se ejecuta ahí y coloca el panel justo debajo del primer overlay modal o, si no hay ninguno, encima de los no modales (HCD-106). Publica su altura en un estado compartido (`globalThis[Symbol.for("pi-gomemory.dock")]`), que leía el panel `/tdd` retirado en HCD-085. En `fullscreen`, pi-tui entrega un clic como `press → release → click`; el panel alterna solo con el `click` de su cabecera.

Los límites del plan de Anthropic salen de las cabeceras `anthropic-ratelimit-unified-*` que trae cada respuesta (`after_provider_response`). Desde HCD-086, `refreshAnthropicPlanIfNeeded` solo ejecuta `pi-gomemory-setup anthropic-usage` si `anthropicUsageFetchEnabled()` ve `PI_GOMEMORY_ANTHROPIC_USAGE=1`; la variable se lee en cada apertura del panel. El mismo módulo avisa de los límites del proveedor: un `status` 429 en `after_provider_response` o, en `agent_end`, un mensaje del asistente con `stopReason: "error"` cuyo `errorMessage` reconoce `isRateLimitError` (429, `rate_limit_error`, `RESOURCE_EXHAUSTED`). Los errores que llegan dentro del stream no pasan por `after_provider_response`, por eso hace falta la segunda vía. `adviseRateLimit` limita el aviso a uno por minuto, porque Pi reintenta y cada intento repite el evento.

lib/gomemory-render.ts:
Funciones compartidas de pintado y tema. `paintSurface` pinta una línea con un fondo de borde a borde (`toolPendingBg` o el que se le pase) y lo reaplica tras cada reset ANSI interno; la usan `/context`, Socrática y `/tasks`. `sidebarSurface` calcula, por firma de color del tema y no por objeto (Pi entrega el tema como un Proxy de identidad fija), tres colores desde el fondo de la terminal hacia `muted`: la superficie de la caja de entrada (1.12:1), la pista de medidores (1.40:1) y el fondo de `/tasks` (1.05:1 oscuro, 1.20:1 claro); en 256 colores devuelve `null` y el llamador usa `toolPendingBg`. `themeFingerprint` resume los colores del tema que usan los diffs, más el fondo de superficie, para que `gomemory-diff.ts` invalide su caché y `gomemory-status.ts` rehaga el indicador de trabajo al cambiar de tema (HCD-106, HCD-110). `paintFooterCapsule` calcula el contraste de cada cápsula del pie y `contextOverlays` marca los modales de `/context` para que el panel lateral se oculte mientras están abiertos (HCD-110, HCD-111).

gomemory-glyphs.ts:
Módulo auxiliar embebido junto al resto de extensiones que lee `~/.pi-gomemory/ui.json` (con prioridad para `PI_GOMEMORY_GLYPHS`) y detecta Nerd Fonts instaladas en el sistema: solo cuenta archivos regulares con extensión de fuente (`.ttf`, `.otf`, `.ttc`, `.otc`) cuyo nombre contiene `nerd`, igual que `DetectInstalledNerdFonts` en Go (HCD-110). Devuelve glifos Nerd Font o su equivalente Unicode para `gomemory-status.ts`, `gomemory-sidebar.ts`, `gomemory-tasks.ts` y `gomemory-banner.ts`. En Go, `pkg/installer` gestiona las 9 paletas Truecolor (`palettes.go`), la persistencia atómica de `~/.pi-gomemory/ui.json` (`ui_prefs.go`), las 4 fuentes `.ttf.gz` embebidas (`fonts.go`) y el asistente TUI con vista previa en vivo (`tui.go`, `wizard.go`, `wizard_preview.go`).

## Riesgos y límites

Las escrituras JSON conservan permisos y crean los archivos nuevos con modo `0600`. La retirada de archivos revalida su identidad antes de ejecutar la acción; no promete atomicidad frente a sustituciones durante esa acción. La migración de `AGENTS.md` conserva su modo y no crea uno nuevo si no existe. Los fallos y límites que siguen vigentes están en [problemas conocidos](known-issues.md).

## Sanitización de skills

Pi utiliza un analizador estricto de YAML para leer el bloque inicial de metadatos (`---`) de cada archivo `SKILL.md`. Si el campo `description:` contiene dos puntos sin comillas, el analizador falla y la skill no se carga.

La función `SanitizeFrontmatter` procesa el contenido antes de copiarlo a `~/.pi-gomemory/skills/`. Si detecta dos puntos dentro del texto de la descripción, escapa las comillas existentes y envuelve todo el valor entre comillas dobles.

## Lanzador para Herdr

El script `pi-gomemory` en `~/.local/bin/` prepara el entorno antes de invocar el binario de Pi:

* Establece `HERDR_ENV=1` y `COLORTERM=truecolor`.
* Prioriza `~/.local/bin`, `~/.pi/agent/bin` y `~/.gomemory/bin` en el `PATH`.
* Deja que Pi lea de `settings.json` el tema guardado; no le pasa `--use-theme`.
* Comprueba si el directorio actual tiene una base de datos de gomemory (`.gomemory/memories.db`). Si existe, ejecuta `mem context` y pasa el resultado mediante `--append-system-prompt` para que el agente arranque con el historial reciente del proyecto.
