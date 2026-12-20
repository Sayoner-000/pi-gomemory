# Guía de uso

Esta guía cubre los comandos cotidianos y opciones del lanzador pi-gomemory.

## Inicio rápido

Para iniciar Pi con la paleta de color gomemory y contexto de memoria activo:

```bash
pi-gomemory
```

Si estás dentro de un proyecto donde ya ejecutaste `mem init` o existe `.gomemory/memories.db`, el lanzador inyecta las memorias más recientes con el parámetro `--append-system-prompt` de Pi.

## Antigravity (Google AI Pro): retirado

HCD-085 retiró toda la integración con Antigravity: el plugin `pi-antigravity`, la cuota de `/sidebar`, los comandos `pi-gomemory usage` y `pi-gomemory-setup usage`, y el workaround `antigravity-prompt-guard.js`. Consultar la API interna de Google con el token OAuth de la cuenta expone esa cuenta a bloqueos y observaciones.

`install` y `update` retiran de `settings.json` las entradas de `pi-antigravity` que escribió pi-gomemory, y borran las copias intactas del guard. Si añadiste `pi-antigravity` por tu cuenta, con otra versión, se conserva con un aviso. `~/.pi/agent/antigravity-accounts.json` guarda tu sesión OAuth y no se toca: bórralo o revoca el acceso desde tu cuenta de Google si ya no lo usas. El [diagnóstico de Antigravity](antigravity.md) queda como referencia histórica.

## Referencia de comandos CLI

El binario `pi-gomemory-setup` acepta los siguientes argumentos:

```text
Uso: pi-gomemory-setup [comando]

Comandos:
  install       Ejecuta la instalación completa (opción por defecto); su primer paso es sync
  claude-usage  Muestra telemetría agregada de tokens de Claude Code (hoy, semana, total)
  anthropic-usage  Devuelve los límites del plan de Anthropic en JSON
  codex-usage   Devuelve los límites del plan de OpenAI Codex en JSON
  doctor        Verifica binarios, tema, MCP, plugins, launcher y otros agentes detectados
  mcp           Registra gomemory y codegraph en mcp.json
  codemode      Activa, desactiva o consulta el modo codemode híbrido (on | off | status)
  theme         Sin argumentos abre el selector en vivo de las 9 paletas; [nombre] la aplica y --list las lista
  fonts         Instala las 4 Nerd Fonts embebidas ([install]) o muestra las detectadas (status)
  plugin        Retira pi-cc-extensions si lo instaló pi-gomemory (Pi usa el pie y las extensiones propias)
  skills        Reúne las skills de gomemory y del anfitrión en ~/.pi-gomemory/skills/
  skills-sync   Sincroniza el repositorio central de skills y purga copias legadas
                --check: solo comprueba; sale con 10 si hay skills desfasadas o editadas que difieren de la fuente elegida
                --restore <skill>…: repone skills de gomemory editadas localmente
  skills-update Instala impeccable, frontend-design y playwright-cli en su revisión fijada (npx skills)
                y solo las publica si su contenido coincide con el árbol Git fijado en el catálogo
                --if-due: solo actúa si pasaron 24 h desde la última revisión (respeta PI_GOMEMORY_NO_UPDATE_CHECK)
  harness       Genera el launcher pi-gomemory en ~/.local/bin (o PI_GOMEMORY_BIN_DIR)
                Al arrancar deja la compresión de contexto de mem en max si el proyecto no eligió
                otro nivel; PI_GOMEMORY_COMPRESSION_DEFAULT=1 lo desactiva
  profile       export: escribe en JSON theme, hideThinkingBlock y las skills enlazadas gestionadas
                import: lee ese JSON de stdin; rechaza destinos fuera de HOME, enlaces y colisiones
  render-context  Panel de /context a partir de JSON por stdin ([--width=N] [--no-color])
  render-diff   Diff de edit/write a partir de JSON por stdin ([--mode=auto|split|unified] [--width=N] [--max-lines=N])
  render-mermaid  Diagrama Mermaid en texto a partir de stdin ([--width=N] [--palette=JSON])
                Motores de la TUI: los usan las extensiones y aceptan los colores del tema (palette)
  version       Muestra la versión instalada
  deps-status   Lista los componentes desactualizados frente a la versión instalada real (sale con 10)
  deps-update   Actualiza los componentes desactualizados (las herramientas, en un solo sync)
  deps-install  Ya no instala nada: codebase-memory-mcp se retiró en v1.28.0 (sale con 2)
  sync          Instala lo que falta y actualiza lo desactualizado de pi, mem, codegraph
                y herdr ([--yes] [--json] [--only=a,b | --skip=c])
  components    Lista los componentes del meta-harness (--names sin red; --json con su estado)
  update        Actualiza pi-gomemory desde la última release verificada y después ejecuta sync
  uninstall     Retira lo instalado por pi-gomemory (ver «Desinstalar» en installation.md)
  help          Muestra este mensaje de ayuda
```

## Codemode y contexto vivo

`install` y `update` dejan Pi en modo **codemode híbrido** por defecto: `gomemory` declara directas solo sus tools de protocolo y consulta diaria, `codegraph` sigue directo y el resto se llama desde `codemode`. Con `codemode off` vuelves al modo directo, y esa elección se respeta en las siguientes instalaciones:

```bash
pi-gomemory-setup codemode on
pi-gomemory-setup codemode off
pi-gomemory-setup codemode status
```

La preferencia y la propiedad de `+codemode` se guardan en `~/.pi-gomemory/codemode.json`. Las herramientas MCP declaradas se llaman directamente; el resto se consulta desde `codemode` con `tools.<nombre>(args)`. `mcp` regenera los servidores y conserva un perfil híbrido ya activo.

Si una skill nombra una tool que el modelo no ve declarada (por ejemplo `socratica_flow`), el protocolo que inyecta `gomemory-context.ts` le pide buscarla con `searchTools` desde `codemode` antes de darla por inexistente.

Cuando `settings.json` tiene `+codemode` y `mcp.json` sigue en directo, o al revés, `codemode status` responde `parcial`. Con el híbrido por defecto solo pasa si elegiste `codemode off` y otra herramienta añadió `+codemode`. En ese estado Pi carga todas las tools directas y además `codemode`, así que pagas las dos cosas en cada turno. `install`, `update` y `doctor` lo avisan. Para salir, elige un modo con `codemode on` u `codemode off`.

pi-gomemory ya no instala codebase-memory-mcp desde v1.28.0, y al instalar retira la entrada heredada `codebase-memory` de `mcp.json` si la había escrito él. Si la registraste tú y además `codebase-memory-mcp install` dejó una extensión para Pi (normalmente `~/.pi/agent/extensions/cbmem.ts`), Pi ve esas tools dos veces. pi-gomemory ya no lo avisa desde v1.28.0 ni borra la extensión, porque no la instaló. Bórrala tú y, si reinstalas codebase-memory-mcp, usa `--clients` sin `pi`; `codebase-memory-mcp uninstall` quita la integración de todos los agentes.

`pi-gomemory-setup lite on` retira los servidores de grafo gestionados por pi-gomemory y conserva los personalizados. El modo se mantiene al ejecutar `install`, `update`, `mcp` o cambiar codemode. Usa `lite status` para consultarlo y `lite off` para restaurar los servidores gestionados que falten.

Al abrir o cambiar una sesión, `gomemory-context.ts` carga `mem context` una vez con el directorio del proyecto y un timeout de 3000 ms. Inyecta hasta 24 576 bytes de texto UTF-8 más el aviso de recorte, si hace falta, y el bloque de protocolo de Pi. Ese bloque pide validar el impacto del proyecto en solo lectura con `codegraph` (`codegraph_explore`) antes de editar código o abrir una unidad HCD, con o sin `/plan`. Después de escrituras de código (`edit`, `write`), guardados de memoria (`save_memory`) y al cierre de turno (`agent_end`), la extensión dispara `mem code-refresh` en segundo plano con un cooldown de 15 segundos para mantener al día tanto CodeGraph como el índice interno de gomemory. Si `mem context` falla o no devuelve contenido, muestra una advertencia por sesión y mantiene el bloque de protocolo. `/plan` añade su método y el protocolo de Mapa de impacto en otra sección del prompt. Mientras `/plan` está activo no se lanza `mem code-refresh`.

Desde v1.34.0, antes de `edit` o `write` la extensión avisa si en la sesión no hay una exploración de CodeGraph del mismo proyecto que cubra la ruta que vas a modificar. Cuenta `codegraph_explore` por MCP (también dentro de `codemode`) y `codegraph explore` por consola. Saber que el índice está al día no basta, y una exploración de otro proyecto o de otra sesión tampoco. El aviso no bloquea la edición. Las rutas con alias, como `/tmp` y `/private/tmp` en macOS, cuentan como el mismo proyecto.

`AGENTS.md` queda para tus instrucciones. `install` retira el protocolo antiguo de pi-gomemory, conservando el texto propio. Abre una sesión nueva o ejecuta `/reload` después de actualizar las extensiones. Consulta las [limitaciones](known-issues.md) de cambios parciales de configuración y del bloqueo de `/plan`.

## Otros agentes (Claude Code, Codex, agy, OpenCode)

pi-gomemory configura solo Pi. La integración de los demás agentes la hace gomemory:

```bash
mem setup-mcp --scope global --agents claude,codex,agy,opencode
```

`pi-gomemory-setup doctor` lista los agentes que encuentra en el `PATH` junto con este comando, sin modificar su configuración. Desde v1.34.0 indica por cada uno cuántas carpetas con `SKILL.md` hay en sus directorios conocidos y declara como desconocido lo que no puede comprobar: si el agente tiene el MCP registrado y conectado, si carga las skills y si usa CodeGraph. No ejecuta esos agentes. El aviso de `pi-antigravity` solo aparece con ese paquete npm exacto en `settings.json`; tener `agy` en el `PATH` o un paquete de nombre parecido no lo dispara.

## Perfil portable

Desde v1.34.0 puedes llevar tus preferencias gestionadas a otra máquina:

```bash
pi-gomemory-setup profile export > perfil.json
pi-gomemory-setup profile import < perfil.json
```

El perfil solo lleva `theme` (si es `gomemory`), `hideThinkingBlock` y las referencias a skills enlazadas en `~/.pi-gomemory/skills` que apuntan a las carpetas de skills de otros agentes dentro de HOME. No copia archivos ni incluye secretos, comandos, paquetes u otra configuración. La importación valida todo antes de escribir: rechaza destinos fuera de HOME o ausentes, rutas que atraviesan enlaces, skills externas sin verificar y cualquier colisión con una preferencia o un enlace distinto que ya tengas. Si una escritura falla, retira los enlaces que acaba de crear.

## Comandos dentro de Pi

Durante una sesión interactiva de Pi:

### Banner de inicio
Al abrir Pi con `pi-gomemory`, el cuadro de inicio muestra la versión del lanzador, la rama Git, el directorio de trabajo y los conteos de skills cargadas, extensiones visibles y servidores MCP habilitados. Contar un servidor MCP no significa que esté conectado. Si Pi no facilita un inventario, el cuadro muestra `—` en lugar de `0`.

La versión de gomemory y el estado del modo plan aparecen en el pie. El lanzador obtiene las versiones después de ofrecer la actualización y las exporta en `PI_GOMEMORY_RUNNING_VERSION` y `GOMEMORY_INSTALLED_VERSION`. Si una versión no está disponible, se omite. Para volver a ver los nombres de los recursos al iniciar, usa `pi-gomemory --verbose`. `NO_COLOR=1` quita el color del banner.

Antes de abrir Pi, el launcher también revisa la compresión de contexto de gomemory. Si el proyecto tiene `.memory/` en su raíz git y en `.memory/settings.json` no aparece `context_compression_level`, ejecuta `mem settings --compression-level=max` sin mostrar nada. Un nivel que ya hayas elegido se respeta, y en carpetas sin `.memory/` no se crea nada. `PI_GOMEMORY_COMPRESSION_DEFAULT=1` desactiva este paso; vacía, `0` o `false` lo dejan activo (desde v1.33.0, HCD-091).

Pi solo admite una cabecera. Desde HCD-097, pi-gomemory ya no instala `pi-cc-extensions`: `install` y `update` retiran las versiones que fijó y borran su `pi-cc-extensions.json`. Si instalaste el paquete por tu cuenta, se conserva con un aviso, y con `showStartupHeader: true` su cabecera sustituye al banner. En ese caso `doctor` avisa en «Banner gomemory»; ponlo en `false` o retira el paquete con `pi remove`.

### Thinking colapsado e indicador animado
Desde `v1.22.0`, la instalación activa `hideThinkingBlock: true` en `~/.pi/agent/settings.json` si el usuario no había fijado otro valor, de modo que Pi inicia con los bloques de razonamiento colapsados (`Ctrl+T` los expande o colapsa en cualquier momento).

Mientras el modelo razona, `gomemory-status.ts` muestra una sola línea con el indicador animado, la duración y el titular. Si quieres ver también las últimas líneas del razonamiento, define `PI_GOMEMORY_THINKING_LINES` (de 1 a 20); sin esa variable no se muestran. Cuando empieza la respuesta, el indicador se detiene y queda `◆ Pensó · 1.4s · <titular>`. Los mensajes de una sesión reanudada solo muestran el titular, porque su duración no se midió en vivo (HCD-099, HCD-101, HCD-111).

### Modo plan (`/plan`)
Mientras el modo plan está activo, Pi bloquea las modificaciones comunes del agente (`edit`, `write`, `powershell`, comandos destructivos en `bash`, en cualquier línea del comando o entre comillas invertidas), las mutaciones de estado HCD (`mem hcd start`, `clarify`, `approve`, `verify`, `close`, `cancel`, `promote`, `rename`, y toda tool MCP `hcd_*` o `mcp__gomemory__hcd_*` salvo `hcd_history`, también desde codemode), `codegraph index` y las tools de gomemory que borran datos o equivalen a una modificación: `forget_memory`, `index_project`, `review_fix_record` y `judge_memories`. Siguen permitidas `save_memory`, el resto de `review_*` y `pack_*`, que registran en gomemory sin tocar el repositorio ni las unidades HCD. Las consultas de solo lectura de `codegraph` y de gomemory siguen permitidas. Antes de proponer el árbol de tareas en `/plan`, el protocolo exige entregar un Mapa de impacto con símbolos, llamadores, archivos afectados y cobertura; al aprobarse el plan, se pasa a HCD con `mem hcd start --from-plan` sin volver a descomponer. Fuera de `/plan`, el protocolo pide el impacto con CodeGraph antes de editar código (no antes de proponer ni al abrir un HCD).

- `/plan on` activa el modo sin enviar una petición.
- `/plan off` lo desactiva sin iniciar un turno. El siguiente turno ya no recibe las instrucciones de modo plan.
- `/plan status` muestra si está activo, sin cambiar el estado.
- `/plan run` conserva el comportamiento anterior: desactiva el modo, pero no ejecuta el plan automáticamente.
- `/plan` sin argumentos alterna el modo; `/plan <petición>` lo activa y envía la petición.
- `Alt+Ctrl+P` alterna el modo en macOS, Windows y WSL sin iniciar un turno. En macOS, Alt es Option (⌥). Linux también admite `Alt+P`. Si la terminal intercepta el atajo, usa `/plan`.

Desde v1.34.0, abrir otra sesión con `new`, `resume` o `fork` apaga el modo plan (indicador, prompt y bloqueo). `/reload` de la misma sesión lo deja como estaba, activo o apagado.

Cuando el modo plan está activo, la fila del proyecto en el pie muestra la cápsula `◆ PLAN ON` y, a su lado, el atajo de la plataforma. Se actualiza al pulsar el atajo o usar `/plan`.

### Panel de tareas (`/tasks`)
`/tasks` muestra u oculta las tareas de la unidad HCD activa encima del editor. La cabecera lleva una barra de progreso (`━━━━──────  5/13 · 38 %`): tramo grueso para lo hecho y fino para lo que falta. El estado de cada tarea viene del motor y se dibuja como un círculo que se llena:

| Glifo | Estado |
|---|---|
| `○` | pendiente |
| `●` (parpadea) | en curso: la tarea activa, aunque no haya ninguna llamada en marcha; alterna `●` y `○` cada medio segundo |
| `●` | verificada |
| `●` (atenuado) | caducada mientras la unidad sigue en `implement`: con gomemory ≥ 2.59.0 cuenta como progreso y no hace falta reverificarla todavía |
| `◇` | caducada en `verify`/`close`: el código cambió y hay que revalidarla con `mem hcd verify --stale` |
| `✗` | fallida |

Cada estado tiene también su color; el glifo se mantiene para quien no distingue colores o usa un tema monocromo. El panel tiene un fondo propio, un escalón más oscuro que la caja de entrada (1.05:1 frente a la terminal en temas oscuros y 1.20:1 en claros), y el texto secundario usa `muted`. Debajo de cada tarea, el árbol (`├─`, `└─`) muestra las llamadas de la sesión con su estado y duración; la que está en marcha usa el spinner braille de Pi.

Mientras está visible, el panel vuelve a consultar el motor cada 10 segundos. Si la unidad se cierra o se cancela, también desde otra sesión de Pi, el panel desaparece en ese plazo. Con todas las tareas verificadas pero la unidad aún abierta, sigue visible hasta el cierre.

La tarea en curso muestra por defecto sus últimas cinco llamadas y el sufijo `· en curso` mientras el agente trabaja. El foco automático prioriza tareas `pending`, luego `failed` y por último `stale`/`unverified`, así editar una tarea nueva no hace saltar el foco atrás a una tarea anterior caducada. Las llamadas terminadas se marcan con `✓` en verde en lugar de gris atenuado (`dim`), que queda reservado para tareas pendientes sin iniciar. Las tareas completadas quedan resumidas; usa `/tasks expand N` o haz clic en el resumen para abrirlas y `/tasks collapse N` para cerrarlas. Con `/tasks focus N` puedes decidir a qué tarea se asignan las próximas llamadas.

Si la unidad tiene más de 8 tareas, se ven 8 alrededor de la que está en curso, con `↑ N más` y `↓ N más` en los bordes. Para ver el resto usa la rueda del ratón sobre el panel, `Alt+Shift+↑` / `Alt+Shift+↓` desde el input o un clic en esas líneas. `↑` y `↓` solos siguen recorriendo el historial, y `Alt+↑` sigue recuperando los mensajes en cola.

### Sugerencia del siguiente comando
Con el input vacío, Pi muestra en gris lo que probablemente quieras escribir a continuación. `Tab` lo copia al input sin enviarlo; si ya escribiste algo, `Tab` vuelve a ser el autocompletado de siempre.

- Con una unidad HCD activa, la sugerencia es el siguiente paso que indica el motor (por ejemplo, `/hcd-implement`). Sale de `mem hcd show` y no consume tokens.
- Sin unidad activa, al terminar cada turno se pide al modelo de la sesión una propuesta de una línea. La petición lleva el último mensaje tuyo y la última respuesta del agente, usa el razonamiento mínimo y un tope de 300 tokens; con Claude Opus cuesta unos 0,002-0,003 USD. Si empiezas a escribir o lanzas otro turno, se cancela.

La extensión `gomemory-suggest.ts` envuelve el editor que haya instalado otra extensión en lugar de sustituirlo. La sugerencia se pinta en cursiva con el color `muted` del tema, que llega a 4.5:1 en las 9 paletas (HCD-101).

La caja de entrada sigue el estilo de OpenCode: una barra `┃` a la izquierda en el color del borde del editor (cambia con el nivel de razonamiento y en modo bash), el texto en `text` y un fondo calculado desde el `muted` del tema hasta 1.12:1 frente a la terminal. Ocupa las mismas filas que el editor de Pi, así que el cursor y los clics no se desplazan. En terminales de 256 colores el fondo es `toolPendingBg` (HCD-106).

Desde v1.47.1 los bordes superior e inferior ocupan media fila: el texto queda centrado y hay media línea de aire antes del pie. Con autocompletado o indicador de desplazamiento, los bordes vuelven a ocupar la fila completa. Al cambiar el nivel de esfuerzo con `Shift+Tab`, la barra recorre los tonos de la paleta activa: `off` dim, `minimal` muted, `low` azur, `medium` cian, `high` el acento, `xhigh` lila y `max` warning.

### Panel lateral estilo OpenCode (`/sidebar`)
El panel lateral se abre al iniciar cada sesión en la esquina superior derecha (`anchor: "top-right"`, 36 columnas y margen de 1) y `/sidebar` lo oculta o lo vuelve a mostrar. Tiene un marco redondeado en el color `border`, cabeceras `▼` en `success` y cifras en `accent`, sobre el fondo de la terminal. Muestra la sesión/HCD activo, el consumo de ventana de contexto en tiempo real (tokens, porcentaje y coste), límites de Anthropic u OpenAI Codex y telemetría de Claude Code, y los servidores MCP declarados en `mcp.json` con el estado `Configured` (no se comprueba la conexión en vivo; sin `mcp.json` válido la lista queda vacía). El panel flota sin capturar el teclado, así que puedes seguir escribiendo; el título incluye la versión instalada. Se oculta con `/sidebar` o automáticamente si el terminal mide menos de 100 columnas. Queda por encima de los demás paneles flotantes y por debajo de las ventanas que piden respuesta (Socrática, `/context`, selectores), que así se ven completas. En `fullscreen`, pi-tui borra las imágenes Kitty o iTerm2 del chat que quedan debajo del panel; ocúltalo con `/sidebar` si necesitas verlas.

Límites del plan de Anthropic: si Pi está conectado a Anthropic con OAuth (suscripción Claude Pro/Max, `/login` en pi), el bloque «▼ Anthropic · plan» muestra el porcentaje usado de la **sesión** (ventana de 5 h) y de la **semana**, con el tiempo hasta cada reinicio. Si Anthropic los envía, añade también los límites semanales de Opus o Sonnet. Los límites se obtienen de forma pasiva a partir de las cabeceras `anthropic-ratelimit-unified-*` que llegan en cada respuesta del modelo (`after_provider_response`), recalculando la cuenta atrás en cada renderizado. El sidebar no hace peticiones propias a Anthropic. Hasta la primera respuesta del modelo, el bloque muestra «Sin lectura: se actualiza con la próxima respuesta del modelo». Si quieres ver el uso antes de escribir, define `PI_GOMEMORY_ANTHROPIC_USAGE=1`: al abrir el panel sin respuesta previa, el sidebar consultará una vez `pi-gomemory-setup anthropic-usage`, que llama a `api.anthropic.com` con tu token OAuth (HCD-086).

Límites del proveedor (429 o resource exhausted): cuando el proveedor responde con un HTTP 429, o un turno termina con un error de límite (`rate_limit_error`, `RESOURCE_EXHAUSTED`, resource exhausted), Pi muestra un aviso como mucho una vez por minuto. Reintentar solo alarga el límite, así que cambia de modelo o de proveedor con `/model`. Si el error se repite, actualiza Pi y sus plugins con `pi-gomemory-setup update`: los proveedores cambian sus endpoints y un cliente desactualizado puede fallar de formas inesperadas.

Con `PI_GOMEMORY_ANTHROPIC_USAGE=1`, si la consulta falla, el bloque muestra el error completo y nunca cifras viejas o inventadas; por ejemplo, token caducado (abre pi para renovarlo) o binario sin `anthropic-usage` (ejecuta `pi-gomemory-setup update`).

- Clic en `[−]` de la cabecera: minimiza el panel a una sola fila (`[ HCD · ... [+] ]`); clic en `[+]`: lo restaura. El ratón solo funciona en el modo `fullscreen` de Pi (el predeterminado); en `--tui-mode regular` usa los comandos.
- `/sidebar min` (o alias `/sidebar m`, `/sidebar -`): alterna el modo minimizado desde el teclado.
- `/min`: atajo de `/sidebar min`.
- `/sidebar` con el panel minimizado lo oculta; al volver a abrirlo aparece completo.

Con un título largo, el título se recorta con `…` y el control `[−]` sigue visible.

### Cuota de OpenAI Codex

Desde v1.12.0, cuando el proveedor activo es Codex (`openai-codex`), `/sidebar` muestra «▼ Codex Quota» con las ventanas primaria y secundaria del plan, habitualmente cinco horas y una semana. Cada fila indica el porcentaje **restante**, una barra y el tiempo hasta el reinicio. La barra cambia a amarillo por debajo del 50 % restante y a rojo por debajo del 20 %.

```bash
pi-gomemory-setup codex-usage
```

El JSON devuelve `planType` y `limits`; cada límite contiene `name`, `percent` (porcentaje **usado**), `resetsAt` y `resetIn`. El panel calcula lo restante como `100 - percent`. La consulta usa el token de `openai-codex` y, si existe, `accountId` en `~/.pi/agent/auth.json`, contra `https://chatgpt.com/backend-api/wham/usage`. Es una API externa sin contrato estable garantizado por este proyecto.

El comando no renueva tokens. Sin sesión OAuth, con token caducado, respuesta HTTP distinta de 200, JSON inválido, respuesta superior a 1 MiB o ventanas ausentes, termina con código 1. No imprime el token ni el cuerpo de errores HTTP. Renueva la sesión en Pi con `/login` cuando corresponda.

El panel consulta al abrirse, al seleccionar modelo, al iniciar sesión, al terminar respuestas y mediante un heartbeat de 30 segundos mientras está abierto. Estas rutas fuerzan la consulta; el TTL no es un límite global de frecuencia. Una guarda evita consultas simultáneas. Si falla, se muestra el error en lugar de conservar cifras anteriores. Después de actualizar, usa `/reload` en Pi.

### Inspector de pruebas: retirado

HCD-085 retiró el TDD Live Inspector y su tool `run_test_suite`. El progreso de las tareas HCD y sus comprobaciones sigue en `/tasks`. Si una versión anterior dejó `~/.pi/agent/extensions/gomemory-tdd.ts` sin editar, `install` y `update` lo borran; si lo editaste, se conserva con un aviso y puedes borrarlo y ejecutar `/reload`.

### Barra de tokens (`/tokens`)
Alterna la visibilidad de la barra inferior con el consumo acumulado de tokens de entrada, salida, lecturas de caché y coste estimado.

### Pie de estado
Con una unidad activa, el pie muestra la ruta de su carril, incluso si ocultas `/tasks`. Cada etapa usa el nombre del motor y una marca: `✓` completada, `●` actual, `○` pendiente.

- **Completo:** `define → clarify → approve → slice → tasks → implement → verify → close`.
- **Rápido:** `define → tasks → implement → verify → close`. Si el motor activa `clarify`, aparece después de `define`.

La ruta empieza en la primera etapa del carril y ocupa una sola fila. Si falta espacio, el pie abrevia las etapas o muestra solo la actual entre puntos suspensivos. En terminales con color real, la etapa actual se distingue por su fondo `accent` aclarado y el texto en negrita. Los remates redondeados requieren una Nerd Font.

Una cápsula separada muestra la actividad que Pi observa en el turno: espera, razonamiento, texto o herramientas. Desaparece al terminar el turno y no cambia la etapa HCD. Las filas inferiores conservan las métricas de contexto y tokens junto con `mem`, y los datos del proyecto con `PLAN`. El pie deja más espacio entre filas cuando el panel es alto; desde v1.47.1 también separa la actividad del modelo de `mem` cuando no hay unidad activa. Si el ancho no alcanza, recorta los detalles antes que la etapa actual y la actividad.

Las cápsulas toman sus colores del tema, con remates redondeados si hay Nerd Font. Cuando el texto no llega a 4.5:1 sobre el fondo, se usa negro o blanco, según cuál contraste más. Con `NO_COLOR` no se pinta el fondo.

Desde v1.34.0, al usar `/tokens` también avisa si el uso de contexto que reporta Pi supera el 60 % de la ventana del modelo, medido antes de redondear. Si Pi no da una medición fiable, no avisa. Es el uso de la ventana del modelo, sin relación con la cuota del proveedor.

### Paquete de contexto por tarea (`/pack`)
`/pack <max-tokens> <tarea>` ejecuta `mem pack build --task <tarea> --max-tokens <max-tokens> --json` y muestra el paquete en la conversación con su recuento, por ejemplo `Paquete de tarea: 812/1500 tokens`. Comprueba que el paquete no supera el presupuesto pedido; si no es válido, avisa y no inserta nada. El recuento es el de `mem` y no mide la ventana del modelo. Solo se construye cuando lo pides: al arrancar Pi se sigue cargando `mem context` como siempre (desde v1.34.0).

### Aviso de actualizaciones
Cuando `pi-gomemory-setup deps-status` sale con código 10, el pie muestra qué componentes tienen actualización disponible y sus versiones (por ejemplo `↑ mem 2.71.0→2.72.0 · /update`), conservando el indicador junto a `PLAN` en terminales compactas. Pi emite además una notificación deduplicada con la lista exacta y el comando `/update`.

La comprobación corre al abrir la sesión y se repite cada 15 minutos mientras Pi permanece abierto (`PI_GOMEMORY_UPDATE_POLL_MS` cambia el intervalo en milisegundos). `deps-refresh` sigue limitando las consultas de red a una por hora, sin frenar el arranque. Si `auto-update` actualizó algún componente, encontró un fallo o no pudo ejecutar alguna sonda al abrir `pi-gomemory`, el launcher pasa un resumen breve que Pi muestra una sola vez al entrar. Con `/tokens` apagado, el aviso aparece en el pie por defecto de Pi. `PI_GOMEMORY_NO_UPDATE_CHECK=1` lo desactiva; vacía, `0` o `false` lo dejan activo.

### Actualización de `pi-gomemory` y componentes (`/update`)
Reemplaza a `/componentes` desde v2.4.0. Lista `pi-gomemory`, `pi`, `mem`, `codegraph` y `herdr` con su versión instalada, la publicada y su estado: al día, actualización disponible o error de sonda (`error al comprobar: …`). Marca o desmarca `pi-gomemory` y las herramientas opcionales y elige **Aplicar** para ejecutar `pi-gomemory-setup update --yes` (si marcaste `pi-gomemory`) y `pi-gomemory-setup sync --only=…` con un plazo de 60 minutos; `pi` y `mem` no se pueden desmarcar. Al terminar, Pi muestra qué se instaló, qué se actualizó y qué falló, y refresca al momento el indicador del pie. Si `pi-gomemory` o `pi` se actualizaron, reinicia Pi para usar la versión nueva. Funciona aunque `PI_GOMEMORY_NO_UPDATE_CHECK` esté activa.

### Diagnóstico y remediación (`/doctor`)
Disponible desde v2.4.0 (respaldado por `pi-gomemory-setup doctor --json` y `doctor --fix [--only=memories,codegraph,skills,harness] [--json]`). Muestra el estado de memorias (`mem doctor --json`), índice CodeGraph, skills y symlinks, y artefactos del meta-harness. Si existen hallazgos remediables de forma segura, ofrece «Remediar todo lo seguro», remediar solo una categoría o cancelar, y re-diagnostica al terminar. `/doctor --fix` aplica directamente las remediaciones seguras (sin tocar skills editadas localmente ni sobrescribir `settings.json` si `ui.json` es ilegible) e indica si requiere `/reload` o reiniciar Pi.

### Ventana de contexto (`/context`)
Muestra el desglose de espacio ocupado en la ventana de contexto del modelo para identificar qué archivos o mensajes consumen más memoria.

### Autocompactación a 200k tokens
Pi autocompacta cuando el contexto supera la ventana del modelo menos `reserveTokens` (16 384 por defecto). Con modelos de 1M eso ocurre cerca de 984k, y una sesión larga reenvía cientos de miles de tokens en cada turno. Desde HCD-113, la extensión `gomemory-compact.ts` llama a la compactación de Pi cuando el agente termina la tarea y queda inactivo, si el contexto supera 200k, en cualquier modelo cuya ventana sea mayor; con ventanas de 200k o menos actúa solo Pi. No compacta a mitad de una tarea, porque la compactación de Pi la cortaría; ahí sigue protegiendo el límite propio de Pi. Avisa con «Compactando el contexto: N tokens superan 200k» y, si falla, no reintenta hasta que el contexto vuelva a bajar del umbral.

- «Auto-compact» en `/settings` (`compaction.enabled`) apaga la de Pi y también esta. Un `compaction.enabled` en `<proyecto>/.pi/settings.json` prevalece sobre el global.
- `PI_GOMEMORY_COMPACT_DEFAULT=1` apaga solo la de pi-gomemory; vacía, `0` o `false` la dejan activa.
- El umbral es fijo. `/settings` no permite cambiar `reserveTokens`; si lo necesitas, edítalo en `settings.json` (`compaction.reserveTokens` o `compaction.modelOverrides`).

### Caja de inferencia (razonamiento y herramientas)
Desde v1.41.0 (HCD-104), el bloque de razonamiento y las tarjetas de herramientas comparten la misma rejilla en columna 1 con los colores del tema activo y sin cursivas forzadas:

- El razonamiento colapsado ocupa una línea con el indicador, la duración y el titular (`◆ Pensó · 1.4s · <titular>`). Un clic expande o colapsa cada bloque de forma independiente; `Ctrl+T` alterna todos. Al expandir aparecen la pista `clic · Ctrl+T`, la guía ` │ ` y las secciones en negrita. `PI_GOMEMORY_THINKING_LINES` (de 1 a 20) añade las últimas líneas del razonamiento en vivo. Pi guarda en `settings.json` cada pulsación de `Ctrl+T`; desde v1.45.0 el launcher ejecuta `pi-gomemory-setup thinking-default` antes de abrir Pi para que cada sesión arranque plegada. `PI_GOMEMORY_THINKING_DEFAULT=1` desactiva este paso; vacía, `0` o `false` lo dejan activo (HCD-112).
- Las herramientas, mientras corren, muestran la duración y las últimas líneas de salida parcial (` │ ` en las intermedias y ` ╰ ` en el cierre); `PI_GOMEMORY_TOOL_PREVIEW_LINES` ajusta cuántas (3 por defecto, de 0 a 20). La cabecera usa la forma `Tool(argumento)`: `Read(ruta:1-120)` cuando hay `offset` o `limit`, `Bash(npm test)`, `Codemode(primera línea … (+N líneas))`, `Tool Search(consulta)` o `servidor.tool(argumento)` en las MCP. Al terminar, una llamada colapsada se resume en una línea: `Listo · 131 líneas · 6.4s` en `bash`, `120 líneas` en `read`, `+3 −1` en las ediciones o la salida si es de una línea. Los errores empiezan por `Error ·` y muestran su salida. `Ctrl+O` o un clic expanden la salida completa o el diff (HCD-111, HCD-112).
- `codemode` muestra una fila por llamada interna (`✓ Read(src/config.ts) · 12ms`, `×` si falló), cierra con `Listo · N llamadas · duración` y debajo la última línea útil de la salida. Colapsado lista hasta 8 llamadas; `Ctrl+O` las muestra todas. `tool_search` resume `Cargó N herramientas` con sus nombres, o `Sin coincidencias` (HCD-112).
- Desde v1.47.2, el texto de la respuesta usa el color `text` del tema y la negrita el `accent`, también después de cada negrita o fragmento de código.
- `/toolview native` vuelve al render original de Pi y `/toolview compact` a la vista compacta; sin argumento alterna. La elección se guarda en `~/.pi-gomemory/ui.json` (`tool_view`), y si no hay ninguna guardada se usa `PI_GOMEMORY_TOOL_VIEW` (`compact` por defecto).

### Ventana interactiva de preguntas y revisión (`/socratica`, `/plan`, `hcd-clarify`)
Desde v1.38.0, `gomemory-socratica.ts` abre un overlay centrado cuando hace falta recoger decisiones con opciones:

- `socratica_questions` muestra hasta tres preguntas con pestañas (`Tab` / `←→`), selección con `↑↓` o teclas `1`–`6`, respuesta libre en línea («Otra»), «Omitir» y «Omitir el resto». Admite los modos de Socrática (`refine`, `scrutiny`, `specify`), `/plan` (`mode='plan'`), `hcd-clarify` (`mode='hcd'`, una pregunta a la vez) y `mode='decision'` para decisiones puntuales. Desde v2.2.1 (HCD-132), el protocolo de sesión (`piBlock`) la reserva a `/plan`, Socrática y `hcd-clarify` para evitar sobregestión en otros flujos.
- `socratica_review` muestra el Paso 4 de Socrática con conteo de palabras, vistas **Propuesto**, **Comparar** y **Qué añadí**, copia al portapapeles del sistema sin cerrar la ventana y acciones de aprobación, edición o cancelación. Solo recoge la decisión; nunca ejecuta por su cuenta.
- Los comandos `/socratica`, `/socratic-q` y `/socratica-hu` reenvían la invocación a la skill `socratica` de gomemory. Si se llaman sin argumento en terminal interactiva, piden el texto antes de enviarlo. Sin TUI, ambas tools devuelven `ui_unavailable` y el flujo continúa en texto.

### Cabecera y selector de estilo (`/header`, `/settings`)
Desde v1.48.0 (HCD-119), la portada de Pi reemplaza la gota ASCII fija por cuatro estilos seleccionables que se adaptan automáticamente a los colores del tema activo:

- `mascot` *(predeterminado)*: mascota pixel-art oficial de gomemory en medios bloques (`▀ ▄ █`, 15 filas, fondo transparente) con remapeo dinámico de sus 7 colores RGB al tema activo; desde 107 columnas añade a su derecha, centrados en vertical respecto a la mascota, el wordmark `pi-gomemory` trazado del logotipo oficial (`pi-` en `muted`, `go` en `accent` con degradado hacia un tono más profundo, `memory` en `text`) y el subtítulo `Harness Continual Development`. Desde v1.48.1 el wordmark usa sextantes (U+1FB00–U+1FB3B) con los bordes fundidos hacia el fondo del tema; para verlo bien hace falta una terminal que los dibuje de forma nativa, como Ghostty, kitty o WezTerm.
- `block`: el mismo wordmark del logotipo, centrado (6 filas × 79 columnas).
- `signal`: emblema `PI ◆ GOMEMORY` con subtítulo.

En `mascot` y `block` el subtítulo termina bajo la `y` de `memory`. La tarjeta de detalles toma el ancho del arte y comparte sus bordes (106 columnas en `mascot`, 79 en `block`); en `signal` y `minimal` mide 70 columnas centradas.
- `minimal`: solo la tarjeta compacta de detalles, sin arte superior.

Puedes cambiar el estilo en vivo desde `/settings` → **Header style** (con vista previa inmediata y `Esc` para cancelar) o ejecutando `/header [mascot|block|signal|minimal]`. La preferencia se guarda en `~/.pi-gomemory/ui.json` (`header_style`) y se puede sobreescribir en una sesión con `PI_GOMEMORY_HEADER`. En terminales estrechas hace fallback limpio sin desbordar el ancho, y `NO_COLOR=1` elimina el color.

### Temas, Nerd Fonts y glifos (`theme`, `fonts`)
Desde v1.39.0, `pi-gomemory-setup` trae 9 paletas Truecolor con contraste WCAG ≥ 4.5:1 (`gomemory`, `claude`, `tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian` y `emerald`) y cuatro Nerd Fonts embebidas (`JetBrainsMono`, `FiraCode`, `MesloLGS` y `Symbols`). Desde v1.48.0 (HCD-118), `claude` y `emerald` sustituyen los tonos violetas fuera de paleta (`Lila`, `Violeta`, `LilaBg`) por tonos cálidos y esmeralda propios.

- `pi-gomemory-setup theme`: en una terminal interactiva abre el selector de paletas con vista previa en vivo (`↑`/`↓`, `Enter` para aplicar, `Esc` para cancelar). Sin TTY reaplica el tema guardado en `~/.pi-gomemory/ui.json`.
- `pi-gomemory-setup theme --list` y `pi-gomemory-setup theme <nombre>`: listan o aplican una paleta concreta sin abrir el selector.
- `pi-gomemory-setup fonts` y `pi-gomemory-setup fonts status`: instalan las 4 Nerd Fonts embebidas o comprueban las fuentes detectadas en el sistema. `uninstall` retira únicamente las fuentes registradas en el manifiesto.
- `PI_GOMEMORY_GLYPHS=auto|nerd|unicode`: sobreescribe en la sesión el estilo de glifos configurado en `~/.pi-gomemory/ui.json` para la barra de estado, el panel lateral, `/tasks` y la portada.

Al confirmar una de las nueve paletas desde `theme` o **Theme** en `/settings`, pi-gomemory actualiza los 18 tokens de UI de Herdr v0.9.5 bajo `[theme.custom]` (`subtext0`, `overlay1`, `overlay0`, `surface0`, `surface1`, `peach`, `surface_dim = Abismo`, además de los roles de texto, acentos y bordes; HCD-118). Usa `HERDR_CONFIG_PATH` si está definido, o `~/.config/herdr/config.toml`. Si Herdr está en ejecución, solicita la recarga sin reiniciar el panel. Conserva `[theme].name`, `panel_bg`, la paleta ANSI y los colores personalizados. Previsualizar, cancelar o usar `theme --list` no escribe en Herdr. El asistente de instalación y `install --theme` solo configuran Pi.

Desde v1.47.2, Herdr sigue el campo `theme` de `~/.pi/agent/settings.json` mientras haya un Pi abierto dentro de Herdr (`HERDR_ENV=1`), tanto si lo abriste con `pi-gomemory` como con `pi`. Cada cambio de ese campo ejecuta `pi-gomemory-setup theme-sync-herdr <tema>`, venga del selector de Pi, de una edición a mano o de otro proceso. Al iniciar la sesión, Pi aplica a Herdr el tema guardado, así que un cambio hecho con Pi cerrado se recoge al volver a abrirlo. Para sincronizar sin abrir Pi, ejecuta `pi-gomemory-setup theme-sync-herdr <tema>`.

## Catálogo de skills instaladas

Pi embebe 21 skills de gomemory. `gitlab-release` se sincroniza desde `mem skill gitlab-release`, incluso si no se usa otro agente. Con un `mem` anterior que no admita el comando, Pi usa una copia con marca íntegra de gomemory si existe. Si ambas fuentes faltan, no instala un homónimo sin procedencia; `doctor` indica que hay que actualizar `mem`. Una copia ya instalada se conserva hasta que haya una fuente válida.

El instalador copia y sanitiza las skills embebidas en `~/.pi-gomemory/skills/`, junto con enlaces a las skills de los demás agentes. Para los nombres embebidos acepta una copia de `mem` solo si su marca `.gomemory-skill.json`, en la carpeta nominal, es un objeto JSON de hasta 4 KiB: `schema` numérico exactamente 1, `skill` igual al nombre de carpeta y `sha256` de 64 hexadecimales minúsculos coincidente con los bytes actuales de `SKILL.md`. Los campos desconocidos se ignoran. Un `SKILL.md` enlazado se admite; una carpeta de skill enlazada no. Una marca ausente, inválida o de esquema desconocido no acredita procedencia.

Entre copias íntegras gana la de mayor `mem_version` comparable; empate o versiones no comparables conservan el orden Claude, OpenCode, Codex y Gemini. Solo se comparan versiones decimales `MAJOR.MINOR.PATCH`, tolerando `v` y sin sufijos. `mem_version` ausente, vacío o no textual no invalida la integridad. Sin copia íntegra gana la embebida, también para instalaciones anteriores sin marca; el lector no escribe ni repara los destinos de `mem`.

`doctor` informa del fallback y recomienda `mem update` cuando la copia elegida es anterior a una base embebida verificable, o `mem setup-mcp --scope global` cuando es anterior al `mem` instalado (último campo de `mem version`). No emite el aviso correspondiente si no puede comparar las versiones o falla el comando.

### Sincronización tras `mem update`

Al iniciar cada sesión y después de un `mem update` ejecutado desde Pi, `gomemory-status` lanza `pi-gomemory-setup skills-sync --check`. Si hay copias desfasadas, sincroniza y avisa de que `/reload` carga la versión nueva. Las copias de gomemory editadas a mano en Pi no se sobrescriben: si difieren de la fuente elegida, Pi avisa en amarillo y `pi-gomemory-setup skills-sync --restore <skill>` las repone, salvo que la carpeta tenga otros archivos tuyos.

### Procedencia de las skills embebidas

`skills/provenance.json` registra un tag publicado de gomemory y el SHA256 original por skill. Solo una base completa idéntica byte a byte a las rutas canónicas del mismo tag acredita `mem_version`; si alguna skill no coincide o no existe allí, la base queda **sin versión verificable** y no se compara su versión. No se infiere del binario `mem` de la máquina. Desde HCD-149, la base está sincronizada con `v2.75.0` (antes `v2.73.0`, HCD-132): las 20 skills con plantilla canónica (incluidas `hcd-fusion`, `data-intensive-design` y `defensive-qa-audit`) están verificadas byte a byte contra `refs/tags/v2.75.0`, mientras que `atomic-decomposition` y `constitution` mantienen `source: ""` y `mem_version: ""` porque gomemory las genera en Go.

Para mantener el repositorio: `make skills-provenance GOMEMORY_TAG=vX.Y.Z` registra el estado sin copiar; `make skills-embed GOMEMORY_TAG=vX.Y.Z` copia exclusivamente desde ese tag en `../gomemory` (configurable con `GOMEMORY_SOURCE`). La copia rechaza un inventario sin ruta canónica antes de escribir: no mezcla tags ni toma archivos del working tree o de otros agentes. Tras una interrupción, los hashes inconsistentes invalidan la versión declarada. `TestHCD095EmbeddedProvenance` comprueba el tag `v2.75.0`, el inventario (incluida `hcd-fusion`), los hashes, los `source` canónicos (contrastados contra `../gomemory` cuando está presente) y los marcadores del protocolo v2.75.0.

### Skills por función

Harness Continual Development (HCD):
`hcd`, `hcd-define`, `hcd-clarify`, `hcd-approve`, `hcd-slice`, `hcd-tasks`, `hcd-implement`, `hcd-verify`, `hcd-fusion`, `hcd-analyze`, `hcd-close`. `hcd-fusion` revisa la mantenibilidad del cambio antes de `verify --stale`: es obligatoria en la ceremonia completa y, en la Vía rápida, solo se activa con sus señales.

Rigor y expansión:
`verify-loop`, `search-first`, `iterative-retrieval`, `strategic-compact`, `instincts`, `atomic-decomposition`.

Auditoría y control de calidad:
`adversarial-consensus-review`, `defensive-qa-audit`.

Memoria y asistencia técnica:
`constitution`, `socratica`, `data-intensive-design`.

Publicación de versiones:
`gitlab-release`.

## Supresión y prevención de advertencias (warnings)

El instalador `pi-gomemory-setup` previene y elimina en origen las advertencias habituales de Pi Coding Agent:

1. **Colisiones de nombres de skills (`name "<skill>" collision`):**
   - Pi emite warnings al inicio si descubre skills con el mismo nombre en múltiples rutas del anfitrión (`~/.agents/skills`, `~/.claude/skills`, `~/.config/opencode/skills`, etc.).
   - `pi-gomemory-setup` consolida todas las skills en un repositorio central unificado (`~/.pi-gomemory/skills`), resolviendo colisiones mediante prioridad determinista (los 22 nombres embebidos primero, seguidos por el orden de precedencia del anfitrión) y registrando solo esta ruta única en `~/.pi/agent/settings.json`.

2. **Formato YAML frontmatter en skills (`failed to parse skill file`):**
   - Si un archivo `SKILL.md` contiene caracteres de dos puntos (`:`) sin comillas en el campo `description:`, el analizador de YAML de Pi emite warnings o descarta la skill.
   - La función `SanitizeFrontmatter` del instalador detecta descripciones con `:` no entrecomilladas y las asegura automáticamente con comillas dobles.

3. **Superposición de cabecera visual:**
   - Desde HCD-097, pi-gomemory retira `pi-cc-extensions` y no escribe `pi-cc-extensions.json`. Si lo instalaste por tu cuenta y su cabecera tapa el banner de gomemory, `doctor` lo avisa: pon `showStartupHeader` en `false` o retira el paquete con `pi remove`.

