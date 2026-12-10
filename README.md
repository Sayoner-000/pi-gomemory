<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/pi-gomemory-dark.svg">
    <img src="assets/pi-gomemory-light.svg" alt="pi-gomemory" width="280">
  </picture>
</p>

<h3 align="center">Pi Coding Agent con memoria persistente y grafo de código, listo en un solo comando</h3>

<p align="center">
  <a href="https://github.com/Sayoner-000/pi-gomemory/releases/tag/v1.39.1"><img src="https://img.shields.io/badge/version-1.39.1-blue" alt="Version 1.39.1"></a>
  <a href="https://golang.org"><img src="https://img.shields.io/badge/go-1.27+-00ADD8?logo=go&logoColor=white" alt="Go 1.27+"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/platform-darwin%20%7C%20linux-lightgrey" alt="Platform">
  <a href="https://github.com/Sayoner-000/gomemory"><img src="https://img.shields.io/badge/ecosystem-gomemory-3926e3" alt="Ecosystem"></a>
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#temas-nerd-fonts-y-asistente-visual">Temas</a> ·
  <a href="#qué-obtienes">Qué obtienes</a> ·
  <a href="#cómo-funciona">Cómo funciona</a> ·
  <a href="#otros-agentes">Otros agentes</a> ·
  <a href="docs/">Documentación</a>
</p>

---

pi-gomemory configura Pi Coding Agent con memoria persistente, grafos de código, skills de trabajo y extensiones de terminal. Registra los servidores MCP, instala los plugins fijados y prepara el launcher para Herdr.

Las skills, el tema y las extensiones van embebidos en el binario. Los paquetes npm y las consultas de versiones requieren red. Al iniciar una sesión, la extensión `gomemory-context.ts` carga las reglas y la memoria del proyecto con `mem context`; no depende de una copia del protocolo en `AGENTS.md`.

## Inicio rápido

En macOS o Linux:

```bash
curl -fsSL https://raw.githubusercontent.com/Sayoner-000/pi-gomemory/main/install.sh | bash
```

El script resuelve la última release, descarga el binario de tu plataforma, verifica su SHA256 contra `SHA256SUMS` y ejecuta la instalación. Para instalar una versión concreta, exporta antes `PI_GOMEMORY_VERSION=v1.39.1`.

Si ejecutas `install` o `update` en una terminal interactiva, se abre un asistente visual guiado para elegir tema con vista previa en vivo, estilo de glifos, Nerd Fonts embebidas, herramientas y servidores MCP. Para omitirlo en scripts o entornos desatendidos usa `--yes` o `--no-wizard`.

El primer paso deja cada herramienta del meta-harness instalada y en su última versión. Si falta, la trae de su canal oficial; si está vieja, la actualiza con su propio comando, sin preguntar una por una:

| Herramienta | Canal oficial | Actualización | Si falla |
|---|---|---|---|
| `pi` | `https://pi.dev/install.sh` (antes comprueba Node.js 22.19+ y npm) | `pi update --self` | si no se puede instalar, se detiene la instalación |
| `mem` (gomemory) | `scripts/install.sh` de gomemory, con `GOMEMORY_BIN_DIR` = tu directorio de binarios | `mem update -y` | si no se puede instalar, se detiene la instalación |
| `codegraph` | `install.sh` de colbymchenry/codegraph | `codegraph upgrade` | avisa y sigue |
| `herdr` | `https://herdr.dev/install.sh`, con `HERDR_INSTALL_DIR` = tu directorio de binarios | `herdr update` | avisa y sigue |

Si lo ejecutas desde una terminal, antes de empezar ves la lista con la versión instalada y la publicada de cada una. Escribe los números de las opcionales que no quieras y pulsa Enter; `pi` y `mem` no se pueden desmarcar. Sin terminal, o si solo pulsas Enter, se tratan todas.

Si falta Node.js 22.19 o npm, la instalación se detiene antes de lanzar el instalador de Pi y te dice cómo instalarlos. Los scripts se ejecutan con la entrada en `/dev/null` y un límite de 10 minutos. Los instaladores oficiales pueden añadir su directorio al `PATH` en `~/.zshrc` o `~/.bashrc`. Para omitir este paso define `PI_GOMEMORY_SKIP_DEPS=1` (vacía, `0` o `false` lo dejan activo); con el modo lite las opcionales salen desmarcadas. `uninstall` conserva estas herramientas y te dice cómo quitar cada una.

> **Anthropic:** Si inicias sesión en Pi con tu suscripción de Claude, las solicitudes se facturan por token como [uso extra](https://claude.ai/settings/usage), fuera de los límites de tu plan. En la primera instalación, pi-gomemory muestra esta nota y desactiva el aviso de arranque si no has configurado esa preferencia. Las actualizaciones y reinstalaciones no la cambian. Puedes reactivar el aviso en `/settings` → **Anthropic extra usage**. Este ajuste no cambia la facturación.

Después:

```bash
pi-gomemory
```

Si el directorio tiene una memoria de gomemory (`.gomemory/memories.db`), el launcher inyecta el contexto del proyecto en Pi antes de empezar.

<details>
<summary>Compilar desde el código fuente</summary>

Requiere Go 1.27 o superior.

```bash
git clone https://github.com/Sayoner-000/pi-gomemory.git
cd pi-gomemory
make install
```

</details>

## Temas, Nerd Fonts y asistente visual

<p align="center">
  <img src="assets/theme-selector-preview.jpg" alt="Selector interactivo de paletas y temas de pi-gomemory con vista previa en vivo" width="760">
</p>

`pi-gomemory-setup` incluye 9 paletas Truecolor con contraste WCAG ≥ 4.5:1 para Pi: `gomemory`, `claude`, `tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian` y `emerald`.

Para elegir un tema viendo la vista previa en vivo en la terminal, ejecuta el comando sin argumentos:

```bash
pi-gomemory-setup theme
```

Muévete con `↑`/`↓` para ver cómo cambian la barra de estado, los chips y los colores, pulsa `Enter` para aplicarlo o `Esc` para salir sin cambios. También puedes listar las paletas o aplicar una directamente por nombre:

```bash
pi-gomemory-setup theme --list
pi-gomemory-setup theme tokyo
```

El binario embebe cuatro Nerd Fonts (`JetBrainsMono`, `FiraCode`, `MesloLGS` y `Symbols`) para instalarlas sin conexión y retirarlas de forma limpia con `uninstall`:

```bash
pi-gomemory-setup fonts          # instala las 4 Nerd Fonts embebidas
pi-gomemory-setup fonts status   # comprueba las fuentes detectadas en el sistema
```

La elección de tema, glifos (`auto`, `nerd` o `unicode`) y fuentes se guarda en `~/.pi-gomemory/ui.json`. Las extensiones de barra, panel lateral, tareas y portada usan glifos Nerd Font cuando están disponibles y cambian a Unicode automáticamente si faltan. Puedes forzar el modo en cualquier sesión con `PI_GOMEMORY_GLYPHS=nerd` o `PI_GOMEMORY_GLYPHS=unicode`.

## Qué obtienes

| Pieza | Qué hace en Pi | Dónde queda |
|---|---|---|
| **Memoria persistente** | `gomemory` guarda decisiones, bugs y convenciones y las devuelve en cada sesión | `~/.pi/agent/mcp.json` |
| **Grafo de código** | `codegraph` responde quién llama a qué y qué rompe un cambio, sin recorrer archivos a ciegas | `~/.pi/agent/mcp.json` |
| **22 skills embebidas** | El ciclo HCD (`hcd`, `hcd-define` … `hcd-close`), verificación (`verify-loop`, `search-first`), revisión adversarial, auditoría defensiva, diseño de datos (`data-intensive-design`) y `gitlab-release` (commit, tag y changelog) | `~/.pi-gomemory/skills/` |
| **Skills de skills.sh** | `impeccable` ([pbakaus/impeccable](https://www.skills.sh/pbakaus/impeccable/impeccable)), `frontend-design` ([anthropics/skills](https://www.skills.sh/anthropics/skills/frontend-design)) y `playwright-cli` ([microsoft/playwright-cli](https://www.skills.sh/microsoft/playwright-cli/playwright-cli)), instaladas con `npx skills` desde un commit fijado en `install`, `update` y al arrancar Pi (una vez cada 24 h); solo se enlazan si su contenido coincide con la revisión fijada | `~/.agents/skills/`, enlazadas en `~/.pi-gomemory/skills/` |
| **Contexto y protocolo** | Carga `mem context` por sesión y exige medir impacto con `codegraph` antes de editar o abrir un HCD | `~/.pi/agent/extensions/gomemory-context.ts` |
| **Interfaz** | `pi-cc-extensions` (diffs laterales, `/context`), thinking colapsado por defecto (`Ctrl+T`) con indicador animado y etiqueta `(thinking...)`, barra de tokens y coste (`/tokens`), panel `/tasks`, ventana interactiva para preguntas, decisiones y revisión (`socratica_questions`, `socratica_review`), sugerencia en el input (`Tab`) y el tema gomemory en Truecolor | `~/.pi/agent/` |
| **Launcher** | `pi-gomemory` prepara el entorno de Herdr y carga el contexto del proyecto | `~/.local/bin/` |

Retirado en HCD-085 (v1.31.0): el inspector `/tdd` y la integración con Antigravity, es decir, el plugin `pi-antigravity`, la cuota en `/sidebar`, el comando `usage` y el arreglo `antigravity-prompt-guard.js`. Consultar la API interna de Google con el token de tu cuenta la expone a un bloqueo. Al actualizar, `install` borra lo que dejaron versiones anteriores si nadie lo tocó y conserva con un aviso lo que editaste. Tu sesión de Google en `~/.pi/agent/antigravity-accounts.json` no se toca; bórrala o revoca el acceso desde tu cuenta si ya no la usas.

`pi-gomemory-setup doctor` comprueba cada pieza y te dice qué falta.

Incluye `splash_review`, que ejecuta una revisión independiente con herramientas de
lectura y una definición neutral de Splash. Después de actualizar, usa `/reload`
en Pi para cargar la herramienta. Consulta [Splash](docs/SPLASH.md) para conocer
su aislamiento y compatibilidad con proveedores.

El diagnóstico también detecta las herramientas del portapapeles de macOS, X11 y
Wayland. En Linux y WSLg son dependencias del sistema y no van embebidas en el
binario; consulta [Portapapeles](docs/PORTAPAPELES.md).

## Cómo funciona

```mermaid
flowchart LR
    A[install.sh] -->|descarga y verifica SHA256| B[pi-gomemory-setup]
    B -->|embed.FS| C[~/.pi/agent<br/>mcp.json · skills · tema<br/>extensiones]
    B --> D[~/.local/bin/pi-gomemory]
    D -->|mem context| E[Pi con memoria<br/>y grafo de código]
    C --> E
```

El instalador fusiona tu configuración en lugar de reemplazarla:

- En `mcp.json` solo cambia sus dos entradas (`gomemory` y `codegraph`) y retira la entrada heredada de `codebase-memory` si fue gestionada por pi-gomemory. Tus otros servidores se conservan tal cual, con todos sus campos.
- En `pi-cc-extensions.json` conserva tus claves; `showStartupHeader` se desactiva para evitar que tape el banner de gomemory.
- En `AGENTS.md` retira el bloque heredado de pi-gomemory, después de instalar la extensión que lo sustituye, y conserva tu texto, permisos y enlaces. Si solo había protocolo, elimina el archivo normal o vacía el destino del enlace. Si los marcadores de pi-gomemory son ambiguos, conserva el archivo completo y avisa.
- Si un JSON existente es inválido, la instalación se detiene sin modificarlo.
- No escribe nada en el directorio desde el que lo ejecutas ni en la configuración de otros agentes.

## Otros agentes

pi-gomemory es específico de Pi. Si en Herdr también usas Claude Code, Codex, Antigravity (`agy`) u OpenCode, la memoria y los grafos llegan a ellos a través de gomemory, no de este instalador:

```bash
mem setup-mcp --scope global --agents claude,codex,agy,opencode
```

| | Pi | Claude Code | Codex | agy | OpenCode |
|---|:-:|:-:|:-:|:-:|:-:|
| MCP gomemory y codegraph | pi-gomemory | gomemory | gomemory | gomemory | gomemory |
| Skills | pi-gomemory | gomemory | gomemory | gomemory | gomemory |
| Tema y launcher | pi-gomemory | no aplica | no aplica | no aplica | no aplica |

`pi-gomemory-setup doctor` detecta qué agentes tienes instalados y te muestra el comando que corresponde a cada uno. Desde v1.34.0 separa lo que puede comprobar en disco (las carpetas de skills) de lo que no sabe (si el agente carga el MCP, las skills o CodeGraph), sin ejecutar esos agentes ni tocar su configuración.

## Comandos

```text
pi-gomemory-setup [install] [--yes] [--no-wizard] [--theme=<paleta>] [--glyphs=<auto|nerd|unicode>] [--fonts|--no-fonts]
                              Instalación completa con asistente visual interactivo (o desatendida con --yes)
pi-gomemory-setup doctor      Diagnóstico de Pi, MCP, temas, Nerd Fonts, plugins, launcher y otros agentes
pi-gomemory-setup mcp         Solo los servidores MCP
pi-gomemory-setup codemode <on|off|status>  Activa o desactiva el modo codemode híbrido en Pi y MCP
pi-gomemory-setup theme [nombre|--list]  Selector visual de tema en vivo, listado o aplicación directa de una paleta
pi-gomemory-setup fonts [install|status] Instala las 4 Nerd Fonts embebidas o muestra su estado
pi-gomemory-setup plugin      Solo pi-cc-extensions
pi-gomemory-setup skills      Reúne las skills de gomemory y del anfitrión en ~/.pi-gomemory/skills
pi-gomemory-setup skills-sync Sincroniza el repositorio central de skills y purga copias legadas
pi-gomemory-setup skills-sync --check  Solo comprueba; sale con 10 si hay skills desfasadas o editadas que difieren de la fuente elegida
pi-gomemory-setup skills-sync --restore <skill>…  Repone skills de gomemory editadas localmente
pi-gomemory-setup skills-update [--if-due]  Instala impeccable, frontend-design y playwright-cli en su revisión fijada y verificada (npx skills); --if-due, una vez cada 24 h
pi-gomemory-setup profile export  Exporta en JSON las preferencias permitidas y las referencias de skills enlazadas
pi-gomemory-setup profile import  Importa ese JSON desde stdin sin copiar archivos ni sobrescribir lo que ya tengas
pi-gomemory-setup harness     Solo el launcher
pi-gomemory-setup version     Versión instalada
pi-gomemory-setup check-update  Avisa si hay una release nueva (caché de 24 h)
pi-gomemory-setup update [--yes] [--no-wizard] [--theme=<paleta>] [--glyphs=<auto|nerd|unicode>] [--fonts|--no-fonts]
                              Descarga la última release, verifica SHA256SUMS y abre el asistente precargado (--yes para desatendido)
pi-gomemory-setup sync [--yes] [--json] [--only=a,b | --skip=c]
                              Instala lo que falta y actualiza lo desactualizado de pi, mem, codegraph y herdr
pi-gomemory-setup components --names | --json  Lista los componentes del meta-harness y su estado
pi-gomemory-setup deps-refresh  Consulta las últimas versiones de pi-gomemory y sus dependencias
pi-gomemory-setup deps-status   Componentes desactualizados según la última consulta (sale con 10)
pi-gomemory-setup deps-update   Actualiza los componentes desactualizados
pi-gomemory-setup claude-usage  Consumo de tokens de Claude Code en JSON (lo usa /sidebar)
pi-gomemory-setup anthropic-usage  Límites del plan de Anthropic (sesión de 5 h y semana) en JSON (lo usa /sidebar)
pi-gomemory-setup codex-usage      Límites del plan de OpenAI Codex (ventanas primaria y secundaria) en JSON
pi-gomemory-setup uninstall [--dry-run] [--yes] [--verbose] [--packages] [--self]
                              Retira lo instalado por pi-gomemory; conserva la memoria de gomemory
```

### Codemode y contexto por sesión

Desde v1.24.0, `install` y `update` dejan Pi en modo **codemode híbrido**. El modelo recibe directas solo las tools que usa a diario (contexto y memoria de gomemory y `codegraph_explore`) y llega al resto desde `codemode`. Si prefieres todas directas:

```bash
pi-gomemory-setup codemode off
pi-gomemory-setup codemode status
```

La elección queda en `~/.pi-gomemory/codemode.json` y se respeta al reinstalar o actualizar. `codemode on` vuelve al híbrido. En modo híbrido se conservan herramientas MCP de consulta frecuente como directas y las demás siguen disponibles desde `codemode` mediante `tools.<nombre>(args)`. CodeGraph permanece siempre directo.

Si `codemode status` responde `parcial`, Pi tiene `+codemode` activo pero los servidores siguen en directo (o al revés) y carga las dos cosas a la vez. Elige un modo con `codemode on` u `codemode off`.

Desde v1.33.0, el launcher `pi-gomemory` pone la compresión de contexto en `max` cuando arranca en un proyecto de gomemory (con `.memory/` en la raíz git) que todavía no tiene un nivel elegido. Es lo mismo que ejecutar `mem settings --compression-level=max` en ese proyecto. Si eliges otro nivel con `mem settings --compression-level=…`, el launcher no lo toca, y en carpetas sin `.memory/` no crea nada. Para desactivarlo, define `PI_GOMEMORY_COMPRESSION_DEFAULT=1`. Vacía, `0` o `false` lo dejan activo, igual que `PI_GOMEMORY_NO_UPDATE_CHECK`.

Desde v1.34.0, antes de `edit` o `write` la extensión avisa si en la sesión no hay una exploración de CodeGraph del mismo proyecto que cubra la ruta. Es solo un aviso. El estado del índice no cuenta como exploración, y durante `/plan` no se lanza `mem code-refresh`.

La extensión de contexto ejecuta `mem context` una vez por sesión con un timeout de tres segundos. Conserva hasta 24 576 bytes de texto UTF-8 y añade un aviso si lo recorta. Si la consulta falla, muestra una advertencia y carga solo el bloque específico de Pi. `/plan` añade su método en una sección separada del prompt.

`uninstall` reconoce los perfiles MCP directo e híbrido intactos y retira `+codemode` solo cuando hay constancia de que lo añadió pi-gomemory. Consulta los [límites conocidos](docs/known-issues.md) antes de automatizar cambios de configuración.

### Comandos dentro de Pi

| Comando | Qué hace |
|---|---|
| `/plan [petición]` | Sin argumentos alterna el modo plan; con una petición lo activa y envía el texto |
| `/plan on`, `/plan off`, `/plan status` | Activa, desactiva o consulta el modo plan sin iniciar un turno |
| `/plan run` | Desactiva el modo plan; no ejecuta el plan automáticamente |
| Modo plan | `Alt+Ctrl+P` en macOS, Windows y WSL; en Linux también `Alt+P`. En macOS, Alt es la tecla Option (⌥). Alterna el modo sin iniciar un turno. |
| `/tasks` | Muestra u oculta las tareas HCD y su árbol de actividad |
| `/tasks expand [N]`, `/tasks collapse [N]`, `/tasks focus N` | Abre o cierra el detalle y elige la tarea que recibe las próximas llamadas |
| `/sidebar` | Panel lateral: sesión/HCD, contexto, coste, límites de Anthropic y OpenAI Codex, y servidores MCP. Los de Anthropic salen de las respuestas del modelo; la consulta propia solo se hace con `PI_GOMEMORY_ANTHROPIC_USAGE=1`. Ante un 429 o resource exhausted, Pi avisa de cambiar de modelo con `/model` |
| `/sidebar min` | Minimiza o restaura el panel lateral a una fila (también con clic en `[−]` / `[+]`) |
| `/min` | Atajo de `/sidebar min` |
| `/tokens` | Muestra u oculta la barra de tokens y coste; el aviso de actualizaciones pasa al pie por defecto de Pi. Avisa si el contexto supera el 60 % de la ventana |
| `/pack <max-tokens> <tarea>` | Construye bajo demanda un paquete de contexto para la tarea con `mem pack build`, dentro del presupuesto indicado |
| `/componentes` | Lista los componentes del meta-harness con su versión instalada y la publicada, y reconcilia los que marques |

El clic en `[−]` / `[+]` funciona en el modo `fullscreen` de Pi (el predeterminado). Detalle en [docs/usage.md](docs/usage.md).

### Banner, modo /plan y repositorio de skills

- **Portada:** el cuadro bajo el logo muestra la versión de pi-gomemory, la rama Git, la ruta de trabajo y los conteos de skills, extensiones visibles y servidores MCP habilitados. La versión de gomemory aparece en el pie. Usa `pi-gomemory --verbose` para recuperar el listado de recursos y `NO_COLOR=1` para quitar el color del banner.
- **`/plan`:** activa el modo plan. Bloquea `edit`, `write` y los comandos de consola que modifican archivos (lista en `~/.pi/agent/extensions/gomemory-plan-patterns.json`) y añade al contexto el método de `mem plan-context`. Usa `/plan on` para activarlo, `/plan off` para salir y `/plan status` para consultar el estado. `/plan` sin argumentos lo alterna y `/plan run` sigue desactivándolo sin ejecutar el plan. Con `/plan <petición>` activa el modo y envía la petición en el mismo paso. El pie muestra `◆ PLAN ON` u `○ plan off` junto al atajo: `Alt+Ctrl+P` en macOS, Windows y WSL, y `Alt+P` en Linux (también admite `Alt+Ctrl+P`). En macOS, Alt corresponde a Option (⌥). Si la terminal intercepta la combinación, usa `/plan`. Bloquea las modificaciones comunes, aunque no aísla del todo. Desde v1.34.0 se apaga al abrir otra sesión (`new`, `resume` o `fork`) y conserva su estado con `/reload`.
- **Panel de tareas (`/tasks`):** encima del editor muestra las tareas de la unidad HCD activa, leídas de `mem hcd show --json`: `○` pendiente, `●`/`○` parpadeando en curso, `●` verificada (atenuado si caducó durante `implement`, que gomemory ≥ 2.59.0 cuenta como progreso), `↻` verificación caducada que hay que revalidar en `verify`, `✗` con fallo. La cabecera lleva una barra continua `━━━───` con el avance. El árbol de actividad muestra el estado y la duración de las llamadas de esta sesión.
- **Procedencia de skills de gomemory:** solo se aceptan copias con `.gomemory-skill.json` válido y hash coincidente. Gana la copia íntegra con mayor `mem_version` comparable; con empate o versiones no comparables se conserva el orden Claude, OpenCode, Codex y Gemini. Sin copia íntegra se usa la embebida, incluso en instalaciones antiguas sin marca. `doctor` informa de la fuente de respaldo y recomienda `mem update` si la copia es anterior a una base embebida verificable, o `mem setup-mcp --scope global` si es anterior al `mem` instalado. Las ediciones de Pi se conservan. La base actual está sin versión verificable; véase [procedencia embebida](docs/usage.md#procedencia-de-las-skills-embebidas).
- **Repositorio de skills:** `~/.pi-gomemory/skills` reúne las skills embebidas (las de gomemory y `gitlab-release`, con prioridad de nombre; el contenido sigue las reglas de procedencia anteriores), las de skills.sh (`impeccable`, `frontend-design`, `playwright-cli`) y enlaces a las skills de los demás agentes, en este orden de prioridad: `~/.agents/skills`, `~/.config/opencode/skills`, `~/.claude/skills`, `~/.codex/skills` y `~/.gemini/config/skills`. La configuración de Pi registra ese repositorio para evitar duplicados entre las fuentes reunidas. Se sincroniza al instalar y en cada arranque de `pi-gomemory`, sin escribir en las carpetas de otros agentes ni sobrescribir tus ediciones. Si `mem update` trae skills nuevas, Pi lo detecta al iniciar la sesión o justo después de un `mem update` lanzado desde Pi (`pi-gomemory-setup skills-sync --check`), sincroniza y avisa de que `/reload` las carga. Las copias de gomemory que se editaron a mano no se sobrescriben: Pi avisa en amarillo de las que quedaron desfasadas y `pi-gomemory-setup skills-sync --restore <skill>` las repone.

### Actualizaciones del meta-harness

Cada vez que abres `pi-gomemory`, el launcher comprueba pi-gomemory, `pi`, `mem`, `codegraph`, `herdr` y `pi-cc-extensions`. La consulta en red corre en segundo plano y no retrasa Pi; el aviso usa la última publicada según la consulta anterior (`~/.pi/agent/pi-gomemory-deps.json`) y, desde v1.13.0, compara con la versión que tienes instalada ahora, así que no anuncia algo que ya actualizaste por otra vía. Si hay algo desactualizado, lo lista con el comando de actualización y, en una terminal interactiva, pregunta `¿Actualizar ahora? [s/N]` durante 10 s. Sin respuesta, sigue sin actualizar.

Dentro de Pi, el pie muestra **`↑ actualizaciones disponibles`** en su extremo derecho mientras haya algo desactualizado. Al abrir la sesión consulta el estado, refresca en segundo plano si la última consulta en red tiene más de una hora y vuelve a consultar, de modo que una release se anuncia como mucho una hora después de publicarse. El aviso solo informa: para instalar, responde a la pregunta del launcher, ejecuta `pi-gomemory-setup deps-update` o usa `/componentes` sin salir de Pi. Si se actualizó `pi`, `/componentes` te pide reiniciar Pi. Para desactivar el aviso y la pregunta, define `PI_GOMEMORY_NO_UPDATE_CHECK=1`. Vacía, `0` o `false` la dejan activa. `sync`, `update` y `/componentes` consultan igualmente, porque los pides tú.

`pi-gomemory-setup sync` es la forma directa de dejar las herramientas al día. `update` lo ejecuta al terminar, y `deps-update` le pasa las herramientas desactualizadas en una sola llamada, así que ninguna se actualiza dos veces.

`pi-cc-extensions` se instala fijado a una versión exacta (`npm:pi-cc-extensions@1.0.26`); cambia solo con una release nueva de pi-gomemory, que antes valida cada versión candidata contra lo que pi-gomemory necesita de ella. Si npm publica una versión más nueva que todavía no se ha validado, `pi-gomemory-setup doctor` lo avisa con `⚠`, pero `deps-update` sigue instalando solo la versión fijada.

### Cuota de OpenAI Codex

Desde v1.12.0, con el proveedor `openai-codex` activo, `/sidebar` muestra «▼ Codex Quota»: porcentaje **restante**, barras y tiempo hasta el reinicio de las ventanas primaria y secundaria. El comando `pi-gomemory-setup codex-usage` devuelve porcentaje **usado** en JSON. Ambos usan la sesión OAuth de Pi; no consultan la caché de la aplicación Codex ni renuevan tokens.

## Limitaciones conocidas

Desde v1.12.1 están corregidos los seis hallazgos de [HCD-027](hcd/HCD-027-cierre-de-los-seis-defectos-reproducidos.md) (permisos de configuración MCP, limpieza de skills legacy y resultados/terminación TDD), así como el bucle de `/tdd watch`. v1.13.0 corrige que `uninstall` con otro `HOME` borrara el launcher de la instalación real ([HCD-030](hcd/HCD-030-uninstall-no-debe-tocar-un-launcher-fuer.md)). `install`, `update` y `uninstall` conservan los permisos que tenga `~/.pi/agent/AGENTS.md` ([HCD-032](hcd/HCD-032-install-y-uninstall-conservan-los-permis.md)). v1.13.4 hace que `uninstall` conserve lo que cambió después del plan y falle si no pudo leer algo, y que `update` rechace un ejecutable incompleto ([HCD-034](hcd/HCD-034-uninstall-y-update-no-pierden-datos-ni-a.md)). v1.13.5 conserva el manifiesto si `uninstall` falla, mata los procesos de prueba que ignoran SIGTERM al cancelar `/tdd` y hace que `update` reinstale en el `BIN_DIR` de la instalación y consulte siempre ([HCD-035](hcd/HCD-035-cerrar-h-01-a-h-05-de-la-auditoria-acr-a.md)). v1.13.6 conserva los enlaces simbólicos de `mcp.json`, `settings.json`, `AGENTS.md` y `pi-cc-extensions.json`: escribe en el archivo de destino y rechaza los enlaces rotos sin tocar nada ([HCD-036](hcd/HCD-036-las-configuraciones-de-pi-enlazadas-con.md)). Los límites vigentes están en [problemas conocidos](docs/known-issues.md).

## Desarrollo

```bash
make build      # bin/pi-gomemory-setup
go test ./...   # pruebas del instalador en un HOME aislado
make dist       # tarballs para darwin/linux × amd64/arm64 y SHA256SUMS
```

La suite de Go ejecuta las extensiones de Pi con Node.js; requiere `node` en el PATH y falla si falta.

`install.sh` acepta `PI_GOMEMORY_VERSION`, `PI_GOMEMORY_BIN_DIR`, `PI_GOMEMORY_BASE_URL`, `PI_GOMEMORY_LATEST_URL` y `PI_GOMEMORY_SKIP_DEPS`. Sin `PI_GOMEMORY_VERSION` lee la etiqueta de la redirección de `PI_GOMEMORY_LATEST_URL` (por defecto, `releases/latest` del repositorio); si no la obtiene, se detiene y sugiere fijar la versión. `PI_GOMEMORY_BASE_URL` permite probar el instalador contra un `dist/` local, por ejemplo `file://$PWD/dist`. Al compilar desde el código fuente no consulta la red. `bash scripts/clean-install-check.sh` ejecuta la instalación completa en un HOME temporal con compilación local y comprueba que `pi`, `mem`, `codegraph` y `herdr` respondan (requiere red).

## Documentación

- [Guía HTML v1.15](docs/Guia-PI-GOMEMORY-v1.15.html): instalación, contexto por sesión y referencia de comandos
- [Notas de v1.39.1](docs/releases/v1.39.1.md): corrige las teclas de flecha en el selector visual y el asistente TUI en macOS y Linux
- [Notas de v1.39.0](docs/releases/v1.39.0.md): asistente visual interactivo, 9 temas Pi con selector en vivo, 4 Nerd Fonts embebidas y glifos adaptativos (HCD-096)
- [Notas de v1.38.1](docs/releases/v1.38.1.md): modo decisión por defecto en la ventana interactiva de preguntas
- [Notas de v1.38.0](docs/releases/v1.38.0.md): ventana interactiva en Pi para Socrática, `/plan` y `hcd-clarify`
- [Notas de v1.37.0](docs/releases/v1.37.0.md): nota de facturación de Anthropic en la primera instalación.
- [Notas de v1.36.0](docs/releases/v1.36.0.md): portada compacta, estado del modo plan y atajos por plataforma.
- [Notas de v1.35.0](docs/releases/v1.35.0.md): procedencia y versiones de las skills de `mem`, avisos de `doctor` y nueva skill `data-intensive-design`
- [Notas de v1.34.0](docs/releases/v1.34.0.md): aviso de impacto antes de editar, `/pack`, aviso de contexto en `/tokens`, skills externas verificadas, perfil portable y `doctor` más preciso (HCD-093)
- [Notas de v1.33.0](docs/releases/v1.33.0.md): el launcher deja la compresión de contexto en `max` en los proyectos que no eligieron otro nivel; `PI_GOMEMORY_COMPRESSION_DEFAULT=1` lo desactiva (HCD-091)
- [Notas de v1.32.3](docs/releases/v1.32.3.md): `/plan` bloquea también `forget_memory`, `index_project`, `review_fix_record` y `judge_memories` (HCD-090)
- [Notas de v1.32.2](docs/releases/v1.32.2.md): `/plan` bloquea órdenes que modifican en cualquier línea del comando y las tools `hcd_*` salvo `hcd_history` (HCD-089)
- [Notas de v1.32.1](docs/releases/v1.32.1.md): `/sidebar` espera 5 minutos tras un error de la cuota de Codex antes de volver a consultarla (HCD-088)
- [Notas de v1.32.0](docs/releases/v1.32.0.md): `/sidebar` deja de consultar por su cuenta el uso del plan de Anthropic, aviso ante un 429 y `pi-cc-extensions` en 1.0.24 (HCD-086, HCD-087)
- [Notas de v1.31.0](docs/releases/v1.31.0.md): retira `/tdd` y la integración con Antigravity (HCD-085)
- [Notas de v1.30.0](docs/releases/v1.30.0.md): skills externas de skills.sh (`impeccable`, `frontend-design`, `playwright-cli`) y `gitlab-release` embebida (HCD-084)
- [Notas de v1.29.3](docs/releases/v1.29.3.md): siete correcciones de validación y robustez en instalador, contexto y script de release (HCD-083)
- [Notas de v1.29.2](docs/releases/v1.29.2.md): la skill ACR se instala con finales de línea LF y se retira `constitution.md`
- [Notas de v1.29.1](docs/releases/v1.29.1.md): `skills-sync --restore` no actúa con pi-gomemory desinstalado y `doctor` trata `codegraph` como `INFO` en modo lite
- [Notas de v1.29.0](docs/releases/v1.29.0.md): adaptación a gomemory 2.59.0, comprobación de skills al iniciar Pi y `skills-sync --restore`
- [Notas de v1.28.0](docs/releases/v1.28.0.md): retira codebase-memory-mcp; CodeGraph queda como único grafo externo
- [Notas de v1.27.0](docs/releases/v1.27.0.md): foco y colores de `/tasks`, protocolo de impacto con `codegraph` y refresco automático de `mem code-refresh`
- [Notas de v1.26.1](docs/releases/v1.26.1.md): `pi-cc-extensions` fijado en 1.0.22 (HCD-078)
- [Notas de v1.26.0](docs/releases/v1.26.0.md): catálogo único de componentes, `sync`, herdr opcional, selector en la terminal, `/componentes` en Pi e `install.sh` sobre la última release (HCD-076)
- [Notas de v1.25.1](docs/releases/v1.25.1.md): correcciones del ACR de v1.25.0 en launcher, doctor, caché de dependencias y modo plan (HCD-075)
- [Notas de v1.25.0](docs/releases/v1.25.0.md): sincronización de skills desde `mem`, aviso de desfase en `doctor` y `codegraph` como grafo principal (HCD-073)
- [Notas de v1.24.1](docs/releases/v1.24.1.md): actualización de las skills embebidas `hcd-implement` y `hcd-verify` para evitar revalidaciones innecesarias (HCD-072)
- [Notas de v1.24.0](docs/releases/v1.24.0.md): `install` y `update` dejan Pi en codemode híbrido por defecto (HCD-071)
- [Notas de v1.15.4](docs/releases/v1.15.4.md): modo MCP directo (`codemode off`) por defecto y transición limpia desde v1.15.x (HCD-050)
- [Notas de v1.15.3](docs/releases/v1.15.3.md): regresión de Antigravity, cierre verificado de HCD-040 y mitigación local opt-in
- [Antigravity: HTTP 429 y mitigación local](docs/antigravity.md): histórico; la integración se retiró en HCD-085
- [Notas de v1.15.2](docs/releases/v1.15.2.md): cierre de cinco hallazgos ACR/ADM de v1.15.1 (HCD-048)
- [Notas de v1.15.1](docs/releases/v1.15.1.md): corrección de los ocho hallazgos del ACR de v1.15.0
- [Notas de v1.15.0](docs/releases/v1.15.0.md): contexto vivo, codemode por defecto y migración del protocolo
- [Notas de v1.14.0](docs/releases/v1.14.0.md): modo `codemode` híbrido (`on`/`off`/`status`), validación y subida de pins de Pi (`pi-antigravity@0.14.0`, `pi-cc-extensions@1.0.21`), y cierre de los hallazgos ACR/ADM H-02..H-05 y F-01..F-02
- [Notas de v1.13.8](docs/releases/v1.13.8.md): `/tdd` falla en lugar de acumular sin límite una línea de salida enorme, y la cuota de Antigravity ya no da por buena una respuesta vacía ni le atribuye un plan
- [Notas de v1.13.7](docs/releases/v1.13.7.md): `PI_GOMEMORY_NO_UPDATE_CHECK` se interpreta igual en el binario, el launcher y el pie de Pi, y `deps-refresh` la respeta
- [Notas de v1.13.6](docs/releases/v1.13.6.md): la configuración de Pi enlazada con symlinks (por ejemplo, desde dotfiles) sigue enlazada tras `install`, `update` y `uninstall`; los enlaces rotos se rechazan sin tocar nada
- [Notas de v1.13.5](docs/releases/v1.13.5.md): `uninstall` conserva el manifiesto si algo falla; cancelar `/tdd` no deja procesos vivos; `update` reinstala en el `BIN_DIR` de la instalación y consulta siempre
- [Notas de v1.13.4](docs/releases/v1.13.4.md): `uninstall` no borra lo que cambió después del plan ni anuncia éxito si no pudo leer algo; `update` rechaza ejecutables incompletos
- [Notas de v1.13.3](docs/releases/v1.13.3.md): timeout propio en las consultas de versiones y `-race` al empaquetar
- [Notas de v1.13.2](docs/releases/v1.13.2.md): `install`, `update` y `uninstall` conservan los permisos de `AGENTS.md`
- [Notas de v1.13.1](docs/releases/v1.13.1.md): las releases nuevas se anuncian como mucho una hora después de publicarse
- [Notas de v1.13.0](docs/releases/v1.13.0.md): aviso de actualizaciones fiable y en el pie de Pi; `uninstall` acotado a su HOME
- [Notas de v1.12.1](docs/releases/v1.12.1.md): correcciones de HCD-027 y del modo watch
- [Notas de v1.12.0](docs/releases/v1.12.0.md): cuota de OpenAI Codex
- [Arquitectura](docs/architecture.md): cómo se embeben y fusionan los recursos
- [Instalación](docs/installation.md): requisitos y opciones
- [Uso](docs/usage.md): comandos, cuotas y comandos dentro de Pi

## Proyectos relacionados

- [gomemory](https://github.com/Sayoner-000/gomemory): memoria colectiva para agentes, sinapsis entre memorias y protocolo HCD.
- [CodeGraph](https://github.com/colbymchenry/codegraph): grafo AST en SQLite para más de 30 lenguajes.

## Licencia

[MIT](LICENSE)
