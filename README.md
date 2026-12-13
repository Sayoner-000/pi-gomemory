<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/pi-gomemory-dark.svg">
    <img src="assets/pi-gomemory-light.svg" alt="pi-gomemory" width="280">
  </picture>
</p>

<h3 align="center">Pi Coding Agent con memoria persistente y grafo de código</h3>

<p align="center">
  <a href="https://github.com/Sayoner-000/pi-gomemory/releases/latest"><img src="https://img.shields.io/github/v/release/Sayoner-000/pi-gomemory?color=blue" alt="Última release publicada"></a>
  <a href="https://github.com/Sayoner-000/pi-gomemory/actions/workflows/ci.yml"><img src="https://github.com/Sayoner-000/pi-gomemory/actions/workflows/ci.yml/badge.svg" alt="CI"></a>
  <a href="https://golang.org"><img src="https://img.shields.io/badge/go-1.27+-00ADD8?logo=go&logoColor=white" alt="Go 1.27+"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-yellow.svg" alt="License: MIT"></a>
  <img src="https://img.shields.io/badge/platform-darwin%20%7C%20linux-lightgrey" alt="Platform">
  <a href="https://github.com/Sayoner-000/gomemory"><img src="https://img.shields.io/badge/ecosystem-gomemory-3926e3" alt="Ecosystem"></a>
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#temas-nerd-fonts-y-asistente-visual">Temas</a> ·
  <a href="#qué-obtienes">Qué obtienes</a> ·
  <a href="#interfaz-en-pi">Interfaz</a> ·
  <a href="#cómo-funciona">Cómo funciona</a> ·
  <a href="#referencia">Referencia</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

pi-gomemory deja Pi Coding Agent listo para trabajar con memoria persistente
([gomemory](https://github.com/Sayoner-000/gomemory)), grafo de código
([CodeGraph](https://github.com/colbymchenry/codegraph)), skills de trabajo y una
interfaz de terminal propia. Registra los servidores MCP, instala las
extensiones y prepara el launcher para Herdr.

Es un solo binario de Go. Las skills, los temas, las Nerd Fonts, las extensiones
y los motores de render de la TUI van embebidos; solo los paquetes npm y las
consultas de versiones requieren red. Al iniciar cada sesión, la extensión
`gomemory-context.ts` carga las reglas y la memoria del proyecto con
`mem context`, sin depender de una copia del protocolo en `AGENTS.md`.

## Inicio rápido

En macOS o Linux, instala primero [GitHub CLI (`gh`)](https://cli.github.com/)
desde su canal oficial o un gestor de paquetes de confianza. Sigue la
[instalación verificada](docs/installation.md#instalación-verificada): descarga
el paquete de tu plataforma y su atestación, y comprueba la firma **antes de
extraer o ejecutar** el binario. No necesitas iniciar sesión en `gh`.

**Si tienes v1.48.4**, no uses `pi-gomemory-setup update` para este salto. Si
necesitas abrir Pi antes, ejecuta `PI_GOMEMORY_NO_UPDATE_CHECK=1 pi-gomemory`.
Sigue la [migración](docs/installation.md#migrar-desde-v1484) para conservar tu
directorio de binarios.

En una terminal interactiva, `install` y `update` abren un asistente visual para
elegir tema con vista previa en vivo, glifos, Nerd Fonts, herramientas y
servidores MCP. En scripts o CI usa `--yes` o `--no-wizard`.

Después, desde la carpeta de tu proyecto:

```bash
pi-gomemory
```

Si el directorio tiene memoria de gomemory, el launcher inyecta el contexto del
proyecto en Pi antes de empezar. `pi-gomemory-setup doctor` comprueba cada pieza
y te dice qué falta.

<details>
<summary><b>Herramientas que instala o actualiza</b></summary>

El primer paso deja cada herramienta del meta-harness instalada y al día. Si
falta, la trae de su canal oficial; si está vieja, la actualiza con su propio
comando.

| Herramienta | Canal oficial | Actualización | Si falla |
|---|---|---|---|
| `pi` | `https://pi.dev/install.sh` (antes comprueba Node.js 22.19+ y npm) | `pi update --self` | se detiene la instalación |
| `mem` (gomemory) | `scripts/install.sh` de gomemory, con `GOMEMORY_BIN_DIR` = tu directorio de binarios | `mem update -y` | se detiene la instalación |
| `codegraph` | `install.sh` de colbymchenry/codegraph | `codegraph upgrade` | avisa y sigue |
| `herdr` | `https://herdr.dev/install.sh`, con `HERDR_INSTALL_DIR` = tu directorio de binarios | `herdr update` | avisa y sigue |

En una terminal verás la versión instalada y la publicada de cada una; escribe
los números de las opcionales que no quieras y pulsa Enter (`pi` y `mem` no se
pueden desmarcar). Sin terminal, o si solo pulsas Enter, se tratan todas. Los
scripts se ejecutan con la entrada en `/dev/null` y un límite de 10 minutos, y
pueden añadir su directorio al `PATH` en `~/.zshrc` o `~/.bashrc`.

Para omitir este paso define `PI_GOMEMORY_SKIP_DEPS=1` (vacía, `0` o `false` lo
dejan activo); con el modo lite las opcionales salen desmarcadas. `uninstall`
conserva estas herramientas y te dice cómo quitar cada una.

</details>

<details>
<summary><b>Compilar desde el código fuente</b></summary>

Requiere Go 1.27 o superior. Es solo para desarrollo: la instalación normal
usa la [instalación verificada](docs/installation.md#instalación-verificada).

```bash
git clone https://github.com/Sayoner-000/pi-gomemory.git
cd pi-gomemory
make install DEV=1
```

Sin `DEV=1`, `make install` se niega. El binario queda marcado como build
local (`pi-gomemory-setup version --verbose`). Nunca sustituye una versión
más nueva ya instalada, salvo con `ALLOW_DOWNGRADE=1`. La próxima vez que
abras `pi-gomemory`, `auto-update` lo reemplaza por la release oficial.

</details>

> **Anthropic:** si inicias sesión en Pi con tu suscripción de Claude, las
> solicitudes se facturan por token como [uso extra](https://claude.ai/settings/usage),
> fuera de los límites de tu plan. En la primera instalación pi-gomemory muestra
> esta nota y desactiva el aviso de arranque si no configuraste esa preferencia;
> las actualizaciones no la cambian. Puedes reactivarlo en `/settings` →
> **Anthropic extra usage**. Este ajuste no cambia la facturación.

## Temas, Nerd Fonts y asistente visual

<p align="center">
  <img src="assets/theme-selector-preview.jpg" alt="Selector interactivo de paletas y temas de pi-gomemory con vista previa en vivo" width="760">
</p>

Incluye 9 paletas Truecolor con contraste WCAG ≥ 4.5:1: `gomemory`, `claude`,
`tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian` y `emerald`.

```bash
pi-gomemory-setup theme          # selector en vivo: ↑/↓ para previsualizar, Enter aplica, Esc sale
pi-gomemory-setup theme --list   # lista las paletas
pi-gomemory-setup theme tokyo    # aplica una por nombre
```

En Herdr, confirmar una paleta desde `theme` o desde `/settings` → **Theme**
sincroniza los 18 tokens de interfaz de Herdr v0.9.5 bajo `[theme.custom]` y
recarga la configuración sin cambiar `panel_bg` ni `[theme].name`. Consulta los
[límites de la sincronización](docs/usage.md#temas-nerd-fonts-y-glifos-theme-fonts).

El binario embebe cuatro Nerd Fonts (`JetBrainsMono`, `FiraCode`, `MesloLGS` y
`Symbols`) que se instalan sin conexión y se retiran limpiamente con
`uninstall`:

```bash
pi-gomemory-setup fonts          # instala las 4 Nerd Fonts
pi-gomemory-setup fonts status   # muestra las fuentes detectadas
```

Tema, estilo de cabecera (`mascot`, `block`, `signal`, `minimal`), glifos
(`auto`, `nerd` o `unicode`) y fuentes se guardan en `~/.pi-gomemory/ui.json`.
Las extensiones usan glifos Nerd Font cuando están disponibles y pasan a
Unicode si faltan; puedes forzarlo con `PI_GOMEMORY_GLYPHS=nerd` o
`PI_GOMEMORY_GLYPHS=unicode`, y la cabecera con `PI_GOMEMORY_HEADER`.

## Qué obtienes

| Pieza | Qué hace en Pi | Dónde queda |
|---|---|---|
| **Memoria persistente** | `gomemory` guarda decisiones, bugs y convenciones y las devuelve en cada sesión | `~/.pi/agent/mcp.json` |
| **Grafo de código** | `codegraph` responde quién llama a qué y qué rompe un cambio | `~/.pi/agent/mcp.json` |
| **21 skills embebidas y `gitlab-release` desde gomemory** | Ciclo HCD (`hcd` … `hcd-close`), verificación (`verify-loop`, `search-first`), revisión adversarial, auditoría defensiva, diseño de datos y protocolo de publicación | `~/.pi-gomemory/skills/` |
| **Skills de skills.sh** | `impeccable`, `frontend-design` y `playwright-cli`, instaladas con `npx skills` desde un commit fijado y enlazadas solo si coinciden con esa revisión | `~/.agents/skills/` → `~/.pi-gomemory/skills/` |
| **Contexto y protocolo** | Carga `mem context` por sesión y exige medir impacto con `codegraph` antes de editar o abrir un HCD | `~/.pi/agent/extensions/gomemory-context.ts` |
| **Interfaz** | Cabecera adaptable al tema (mascota pixel-art + wordmark del logotipo, `/header` y `/settings` → **Header style**), pie con ruta HCD y actividad del modelo, `/context`, Mermaid, thinking con duración, `/tasks`, `/sidebar`, ventana de preguntas (`socratica_questions`, `socratica_review`) y sugerencias con `Tab`; ver [Interfaz en Pi](#interfaz-en-pi) | `~/.pi/agent/extensions/` |
| **Motores TUI en Go** | `render-context`, `render-diff` y `render-mermaid`: las extensiones les pasan JSON por stdin y reciben texto listo para la terminal | binario `pi-gomemory-setup` |
| **Revisión Splash** | `splash_review` ejecuta una revisión independiente con herramientas de solo lectura; ver [Splash](docs/SPLASH.md) | `~/.pi/agent/extensions/` |
| **Launcher** | `pi-gomemory` prepara el entorno de Herdr y carga el contexto del proyecto | `~/.local/bin/` |

Al actualizar se retiran, conservando con un aviso lo que hayas editado:

- El inspector `/tdd` y la integración con Antigravity (`pi-antigravity`,
  la cuota en `/sidebar` y `usage`), desde HCD-085. Tu sesión de Google en
  `~/.pi/agent/antigravity-accounts.json` no se toca.
- El paquete `pi-cc-extensions`, desde HCD-097. `install` y `update` ejecutan
  `pi remove`, limpian `settings.json` y borran `pi-cc-extensions.json`. Si lo
  instalaste desde otra fuente, se conserva con un aviso. Sus funciones las
  cubren las extensiones propias que siguen.

## Interfaz en Pi

Las piezas visuales son extensiones de TypeScript delgadas. La maquetación
la hace el binario de Go, así que se ven igual en cualquier terminal y pasan a
texto plano si el binario no responde. Todas usan los colores del tema activo,
con contraste revisado en las 9 paletas, y solo glifos que existen en las Nerd
Fonts embebidas.

- Con una unidad activa, el pie muestra la ruta de su carril HCD. Las cápsulas
  distinguen las etapas completadas (`✓`), la actual (`●`) y las pendientes (`○`).
  Otra cápsula indica cuándo Pi espera respuesta, recibe texto o razonamiento,
  o ejecuta herramientas. Debajo siguen las métricas y los datos del proyecto.
  En paneles estrechos se priorizan la etapa actual y la actividad del modelo.
  `/tokens` alterna entre este pie y el de Pi.
- `/context` abre un panel centrado con el uso de la ventana de contexto por
  categorías (barra con umbrales 50 %/80 % y tabla), calculado por
  `render-context`. Se cierra con `Esc` o `q`, y el panel lateral se oculta
  mientras está abierto.
- Pi ya dibuja los bloques ```` ```mermaid ````; la extensión
  convierte también los bloques escritos solo con el dialecto
  (```` ```sequenceDiagram ````, `stateDiagram-v2`, `classDiagram`, `erDiagram`)
  y respeta los demás bloques y los que no están cerrados.
  `pi-gomemory-setup render-mermaid` dibuja `flowchart`/`graph`,
  `sequenceDiagram`, `stateDiagram`, `classDiagram` y `erDiagram` en
  ASCII/Unicode, con un recuadro de código como respaldo.
- Pi arranca con el razonamiento colapsado (`Ctrl+T` o un clic lo abre o lo
  cierra). Pi guarda cada `Ctrl+T`, así que el launcher vuelve a plegarlo en
  cada arranque; `PI_GOMEMORY_THINKING_DEFAULT=1` lo desactiva. Colapsado ocupa una línea con el indicador, la duración y el titular
  (`◆ Pensó · 1.4s · <titular>`). Si defines `PI_GOMEMORY_THINKING_LINES`, la
  vista en vivo añade las últimas líneas. Expandido se dibuja sin cursivas, con
  los colores del tema y una guía ` │ ` en la columna 1.
- Cada llamada a una herramienta usa la misma columna 1 que el razonamiento
  (` │ ` en las líneas intermedias y ` ╰ ` en el cierre). Mientras corre muestra
  la duración y las últimas líneas de salida (`PI_GOMEMORY_TOOL_PREVIEW_LINES`, 3
  por defecto). La cabecera tiene la forma `Read(ruta:1-120)` o `Bash(npm test)`
  y al terminar queda una línea de resumen, como `Listo · 131 líneas · 6.4s`,
  `120 líneas` o `+3 −1`. `codemode` lista cada llamada interna con ✓ o × y
  cierra con `Listo · N llamadas`; `tool_search` muestra las herramientas que
  cargó, y las MCP usan la misma vista. Los errores empiezan por `Error ·` y
  `Ctrl+O` o un clic expanden el resultado completo. `/toolview native` vuelve
  a la vista de Pi y `/toolview compact` a la compacta (se guarda en
  `~/.pi-gomemory/ui.json`; `PI_GOMEMORY_TOOL_VIEW` fija el valor inicial). `write` muestra el diff de `render-diff`
  (resumen `+N −M`, barras laterales y dos columnas desde 120 de ancho) y
  `edit`, el que calcula Pi. Las imágenes y las herramientas con presentación
  propia, como Socrática, conservan su render.

## Cómo funciona

```mermaid
flowchart LR
    A[install.sh] -->|descarga y verifica SHA256| B[pi-gomemory-setup]
    B -->|embed.FS| C[~/.pi/agent<br/>mcp.json · skills · tema<br/>extensiones]
    B --> D[~/.local/bin/pi-gomemory]
    D -->|mem context| E[Pi con memoria<br/>y grafo de código]
    C --> E
    E -->|render-context · render-diff<br/>render-mermaid| B
```

El instalador fusiona tu configuración en lugar de reemplazarla:

- En `mcp.json` solo toca sus dos entradas (`gomemory` y `codegraph`) y retira la
  heredada de `codebase-memory` si la gestionaba pi-gomemory. Tus otros
  servidores se conservan con todos sus campos.
- En `AGENTS.md` retira el bloque heredado de pi-gomemory y conserva tu texto,
  permisos y enlaces. Si solo había protocolo, elimina el archivo (o vacía el
  destino del enlace); si los marcadores son ambiguos, no toca nada y avisa.
- Respeta los enlaces simbólicos de la configuración de Pi: escribe en el
  archivo de destino y rechaza los enlaces rotos.
- Si un JSON existente es inválido, se detiene sin modificarlo.
- No escribe nada en el directorio desde el que lo ejecutas ni en la
  configuración de otros agentes.

## Otros agentes

pi-gomemory es específico de Pi. Si en Herdr también usas Claude Code, Codex,
Antigravity (`agy`) u OpenCode, la memoria y los grafos les llegan a través de
gomemory:

```bash
mem setup-mcp --scope global --agents claude,codex,agy,opencode
```

| | Pi | Claude Code | Codex | agy | OpenCode |
|---|:-:|:-:|:-:|:-:|:-:|
| MCP gomemory y codegraph | pi-gomemory | gomemory | gomemory | gomemory | gomemory |
| Skills | pi-gomemory | gomemory | gomemory | gomemory | gomemory |
| Tema, interfaz y launcher | pi-gomemory | no aplica | no aplica | no aplica | no aplica |

`doctor` detecta qué agentes tienes y muestra el comando de cada uno. Separa lo
que puede comprobar en disco (las carpetas de skills) de lo que no sabe (si el
agente carga el MCP o CodeGraph), sin ejecutar esos agentes.

## Referencia

<details>
<summary><b>Comandos de <code>pi-gomemory-setup</code></b></summary>

| Comando | Qué hace |
| :--- | :--- |
| `install [--yes] [--no-wizard] [--theme=<paleta>] [--glyphs=<auto\|nerd\|unicode>] [--fonts\|--no-fonts]` | Instalación completa con asistente visual (o desatendida con `--yes`) |
| `update` (mismas banderas) | Comprueba la suma y la procedencia del paquete oficial antes de extraerlo y abrir el asistente precargado |
| `doctor` | Diagnóstico de Pi, MCP, temas, Nerd Fonts, launcher y otros agentes |
| `mcp` | Solo los servidores MCP |
| `codemode <on\|off\|status>` | Modo codemode híbrido o directo en Pi y MCP |
| `theme [nombre\|--list]` | Selector de tema en vivo, listado o aplicación directa |
| `fonts [install\|status]` | Instala las Nerd Fonts embebidas o muestra su estado |
| `plugin` | Retira `pi-cc-extensions` si lo instaló pi-gomemory |
| `skills` / `skills-sync` | Reúne las skills en `~/.pi-gomemory/skills` y purga copias legadas |
| `skills-sync --check` | Solo comprueba; sale con 10 si hay skills desfasadas o editadas |
| `skills-sync --restore <skill>…` | Repone skills de gomemory editadas localmente |
| `skills-update [--if-due]` | Instala las skills de skills.sh en su revisión fijada; `--if-due`, como mucho cada 24 h |
| `profile export` / `profile import` | Exporta o importa en JSON las preferencias permitidas, sin sobrescribir lo existente |
| `harness` | Solo el launcher |
| `sync [--yes] [--json] [--only=a,b \| --skip=c]` | Instala lo que falta y actualiza `pi`, `mem`, `codegraph` y `herdr` |
| `components --names \| --json` | Lista los componentes del meta-harness y su estado |
| `deps-refresh` / `deps-status` / `deps-update` | Consulta, muestra (sale con 10 si hay pendientes) o actualiza dependencias |
| `version` / `check-update` | Versión instalada; aviso de release nueva (caché de 24 h) |
| `render-context` / `render-diff` / `render-mermaid` | Motores de la TUI: JSON o texto por stdin, salida lista para la terminal |
| `claude-usage` / `anthropic-usage` / `codex-usage` | Consumo y límites de plan en JSON (los usa `/sidebar`) |
| `uninstall [--dry-run] [--yes] [--verbose] [--packages] [--self]` | Retira lo instalado por pi-gomemory; conserva la memoria de gomemory |

</details>

<details>
<summary><b>Comandos dentro de Pi</b></summary>

| Comando | Qué hace |
|---|---|
| `/header [mascot\|block\|signal\|minimal]` | Cambia el estilo de la cabecera en vivo y guarda `header_style` en `~/.pi-gomemory/ui.json` (también disponible en `/settings` → **Header style**) |
| `/context` | Panel con el uso de la ventana de contexto por categorías (`Esc`/`q` cierra) |
| `/plan [petición]` | Sin argumentos alterna el modo plan; con una petición lo activa y la envía |
| `/plan on` · `off` · `status` · `run` | Activa, desactiva o consulta el modo plan; `run` lo desactiva sin ejecutar el plan |
| `Alt+Ctrl+P` (`Alt+P` en Linux) | Alterna el modo plan sin iniciar un turno. En macOS, Alt es Option (⌥) |
| `/tasks` | Muestra u oculta las tareas HCD y su árbol de actividad |
| `/tasks expand [N]` · `collapse [N]` · `focus N` | Abre o cierra el detalle y elige la tarea que recibe las próximas llamadas |
| `/sidebar` · `/sidebar min` · `/min` | Panel lateral (sesión, HCD, límites de Anthropic y Codex, uso de Claude Code, MCP), abierto al iniciar cada sesión, y su versión minimizada |
| `/tokens` | Alterna entre el pie de pi-gomemory y el de Pi; avisa si el contexto supera el 60 % |
| `/pack <max-tokens> <tarea>` | Paquete de contexto para la tarea con `mem pack build`, dentro del presupuesto |
| `/componentes` | Versiones instaladas y publicadas del meta-harness; reconcilia las que marques |

El clic en `[−]` / `[+]` del panel lateral funciona en el modo `fullscreen` de
Pi (el predeterminado). Detalle en [docs/usage.md](docs/usage.md).

</details>

<details>
<summary><b>Codemode y contexto por sesión</b></summary>

`install` y `update` dejan Pi en modo **codemode híbrido**: el modelo recibe
directas las tools de uso diario (contexto y memoria de gomemory y
`codegraph_explore`) y llega al resto desde `codemode` con
`tools.<nombre>(args)`. Para tenerlas todas directas:

```bash
pi-gomemory-setup codemode off
pi-gomemory-setup codemode status
```

La elección queda en `~/.pi-gomemory/codemode.json` y se respeta al reinstalar.
Si `status` responde `parcial`, Pi y los servidores están en modos distintos;
elige uno con `on` u `off`.

- La extensión de contexto ejecuta `mem context` una vez por sesión (timeout de
  3 s) y conserva hasta 24 576 bytes, con aviso si recorta. Si falla, carga solo
  el bloque específico de Pi.
- En proyectos con `.memory/` que no eligieron nivel, el launcher fija la
  compresión de contexto en `max`. `PI_GOMEMORY_COMPRESSION_DEFAULT=1` lo
  desactiva.
- Cuando el agente termina una tarea con más de 200k tokens de contexto, `gomemory-compact.ts`
  compacta la sesión aunque el modelo tenga 1M de ventana (Pi solo lo haría
  cerca de 984k). «Auto-compact» en `/settings` la apaga junto con la de Pi, y
  `PI_GOMEMORY_COMPACT_DEFAULT=1` apaga solo esta.
- Antes de `edit` o `write`, la extensión avisa si en la sesión no hubo una
  exploración de CodeGraph que cubra la ruta. Es solo un aviso.

Consulta los [límites conocidos](docs/known-issues.md) antes de automatizar
cambios de configuración.

</details>

<details>
<summary><b>Portada, modo plan, tareas y skills</b></summary>

- La portada muestra por defecto (`mascot`) la mascota pixel-art oficial de
  gomemory adaptada a los colores del tema activo junto al wordmark oficial
  `pi-gomemory` trazado del logotipo, y debajo la tarjeta con versión, rama Git, ruta
  y conteos de skills, extensiones y servidores MCP. Puedes cambiar entre
  `mascot`, `block`, `signal` y `minimal` en `/settings` → **Header style** (con
  vista previa en vivo) o con `/header`. `PI_GOMEMORY_HEADER` sobreescribe la
  preferencia en la sesión, `pi-gomemory --verbose` recupera el listado de
  recursos y `NO_COLOR=1` quita el color.
- `/plan` bloquea `edit`, `write` y los comandos de consola que modifican
  archivos (lista en `~/.pi/agent/extensions/gomemory-plan-patterns.json`) y
  añade el método de `mem plan-context`. Bloquea las modificaciones comunes,
  aunque no aísla del todo. Se apaga al abrir otra sesión y se conserva con
  `/reload`.
- `/tasks` muestra las tareas de la unidad HCD activa (`mem hcd show
  --json`): `○` pendiente, `●` verificada, `◇` caducada por revalidar, `×` con
  fallo, y una barra `━━━───` con el avance.
- Solo se aceptan copias de gomemory con
  `.gomemory-skill.json` válido y hash coincidente; gana la de mayor
  `mem_version` y, sin copia íntegra, la embebida. Ver
  [procedencia embebida](docs/usage.md#procedencia-de-las-skills-embebidas).
  `gitlab-release` no va embebida: Pi la obtiene de `mem skill gitlab-release`
  y actualiza solo las copias gestionadas que no se hayan editado.
- `~/.pi-gomemory/skills` reúne las embebidas, las de
  skills.sh y enlaces a las de otros agentes (`~/.agents/skills`,
  `~/.config/opencode/skills`, `~/.claude/skills`, `~/.codex/skills`,
  `~/.gemini/config/skills`, en ese orden). Se sincroniza al instalar y en cada
  arranque sin sobrescribir tus ediciones; si `mem update` trae skills nuevas,
  Pi avisa de que `/reload` las carga.

</details>

<details>
<summary><b>Actualizaciones del meta-harness</b></summary>

Cada vez que abres `pi-gomemory`, el launcher ejecuta
`pi-gomemory-setup auto-update` antes de abrir Pi. Comprueba pi-gomemory, `pi`,
`mem`, `codegraph` y `herdr` (consulta la red como mucho una vez por hora, con
un límite de 8 s) e instala sin preguntar lo que esté desactualizado, siempre
por el canal oficial de cada componente. Desde la primera release con
atestaciones, el actualizador verifica la procedencia del paquete de
pi-gomemory. Si la verificación falla, conserva el binario anterior y Pi se abre
con un aviso.

`pi-gomemory-setup update` termina comprobando que el binario y el manifiesto
quedaron en la release nueva y muestra un resumen de los componentes. `install`
nunca deja una versión más vieja que la instalada (`--allow-downgrade` para
forzarlo), y `doctor` muestra la versión del binario, la del manifiesto y la
última release. `PI_GOMEMORY_NO_UPDATE_CHECK=1` desactiva la actualización
automática.

</details>

<details>
<summary><b>Cuota de OpenAI Codex y portapapeles</b></summary>

Con el proveedor `openai-codex` activo, `/sidebar` muestra el porcentaje
restante y el tiempo hasta el reinicio de las ventanas primaria y secundaria;
`pi-gomemory-setup codex-usage` devuelve el porcentaje usado en JSON. Ambos usan
la sesión OAuth de Pi sin renovar tokens.

`doctor` también detecta las herramientas de portapapeles de macOS, X11 y
Wayland. En Linux y WSLg son dependencias del sistema; ver
[Portapapeles](docs/PORTAPAPELES.md).

</details>

## Seguridad y privacidad

- En las releases con atestación, el actualizador exige tanto el SHA-256 como
  una firma que vincule el paquete al workflow oficial. Los clientes antiguos
  no adquieren esta protección hasta [migrar](docs/installation.md#migrar-desde-v1484).
- La memoria vive en gomemory, fuera del repositorio; `uninstall` no la toca.
- `uninstall` queda acotado a su `HOME`, conserva lo que cambió después del
  plan y mantiene el manifiesto si algo falla.
- `install`, `update` y `uninstall` conservan los permisos y los enlaces
  simbólicos de tu configuración.

Los límites vigentes están en [problemas conocidos](docs/known-issues.md).

## Desarrollo

```bash
make build                     # bin/pi-gomemory-setup
go test ./...                  # pruebas del instalador y de pkg/tui en un HOME aislado
node --test tests/*.test.mjs   # pruebas de las extensiones de Pi
make dist                      # tarballs darwin/linux × amd64/arm64 y SHA256SUMS
```

La suite de Go ejecuta las extensiones con Node.js y falla si falta `node`.

`install.sh` acepta `PI_GOMEMORY_VERSION`, `PI_GOMEMORY_BIN_DIR`,
`PI_GOMEMORY_BASE_URL`, `PI_GOMEMORY_LATEST_URL` y `PI_GOMEMORY_SKIP_DEPS`.
`PI_GOMEMORY_BASE_URL=file://$PWD/dist` permite probar la descarga desde un
lote local, pero sigue exigiendo una atestación oficial. Para probar el build
local sin descargarlo, `bash scripts/clean-install-check.sh` ejecuta la
instalación en un `HOME` temporal (requiere red para las dependencias).

## Documentación

| Documento | Contenido |
| :--- | :--- |
| [`docs/installation.md`](docs/installation.md) | Requisitos y opciones de instalación |
| [`docs/usage.md`](docs/usage.md) | Comandos, cuotas y comandos dentro de Pi |
| [`docs/architecture.md`](docs/architecture.md) | Cómo se embeben y fusionan los recursos |
| [`docs/known-issues.md`](docs/known-issues.md) | Limitaciones conocidas |
| [`docs/SPLASH.md`](docs/SPLASH.md) | Revisión independiente Splash |
| [`docs/PORTAPAPELES.md`](docs/PORTAPAPELES.md) | Portapapeles en macOS, X11, Wayland y WSLg |
| [`docs/Guia-PI-GOMEMORY.html`](docs/Guia-PI-GOMEMORY.html) | Guía HTML: instalación, interfaz, HCD y mantenimiento |
| [`CHANGELOG.md`](CHANGELOG.md) | Cambios por release |

<details>
<summary><b>Notas de release</b></summary>

- [v2.1.0](docs/releases/v2.1.0.md): Muestra en Pi qué componentes tienen actualización disponible y re-comprueba en sesión, traslada el resumen del `auto-update` de arranque, corrige la vista previa de cabecera en `/settings` y verifica en borrador los nueve assets de release (HCD-130, HCD-131).
- [v2.0.0](docs/releases/v2.0.0.md): Exige verificar la procedencia de los paquetes oficiales antes de extraerlos (HCD-129).
- [v1.48.4](docs/releases/v1.48.4.md): Reanuda actualizaciones desatendidas que quedaron incompletas y protege `ui.json` al cambiar la cabecera o la vista de herramientas (HCD-128).
- [v1.48.3](docs/releases/v1.48.3.md): mantenimiento sin cambios de comportamiento. Retira código sin usar y evita fallos falsos por SIGPIPE en los scripts de prueba (`HCD-127`).
- [v1.48.2](docs/releases/v1.48.2.md): cierra los siete hallazgos de la auditoría del 2026-12-12. Los renderers neutralizan las secuencias de control, `theme`, `sync`, `install` y `doctor` dejan de ocultar errores, el toolchain pasa a `go1.27.5` y se añade el primer CI (`go vet`, `go test -race`, `govulncheck` y `gitleaks`).
- [v1.48.1](docs/releases/v1.48.1.md): wordmark de `mascot` y `block` trazado del logotipo oficial en lugar de Nunito 900, con bordes suavizados según el tema y el texto centrado junto a la mascota.
- [v1.48.0](docs/releases/v1.48.0.md): selector de cabecera en `/settings` y `/header` con mascota pixel-art orgánica y wordmark oficial Nunito 900 (`HCD-119`), sincronización de los 18 tokens de UI de Herdr v0.9.5 y paletas `claude`/`emerald` sin tonos violetas (`HCD-118`).
- [v1.47.3](docs/releases/v1.47.3.md): Pi sincroniza `gitlab-release` desde gomemory y conserva las ediciones personales.
- [v1.47.2](docs/releases/v1.47.2.md): Herdr sigue cada cambio de tema en `settings.json` aunque Pi se abra con `pi`, la respuesta usa `text` y `accent` del tema, y abortar git ya no puede cerrar Pi
- [v1.47.1](docs/releases/v1.47.1.md): input centrado con media línea de aire, niveles de esfuerzo con los tonos de cada paleta y actividad del modelo separada en el pie
- [v1.47.0](docs/releases/v1.47.0.md): sincronización de las nueve paletas con Herdr y ruta HCD con actividad del modelo en el pie
- [v1.46.1](docs/releases/v1.46.1.md): contraste ≥ 3:1 en la barra del input en los 9 temas, sincronización del tema de herdr y vista compacta en vivo de `codemode` (HCD-114)
- [v1.46.0](docs/releases/v1.46.0.md): autocompactación a 200k tokens por defecto en modelos de 1M, al terminar cada tarea (HCD-113)
- [v1.45.0](docs/releases/v1.45.0.md): vista compacta de herramientas con cabecera `Tool(arg)`, árbol de `codemode`, `tool_search`, MCP y `/toolview`, y razonamiento plegado en cada arranque (HCD-112)
- [v1.44.0](docs/releases/v1.44.0.md): cápsulas para `mem`, HCD y PLAN en el pie y en la vista previa de temas, y un progreso de herramientas y razonamiento más compacto (HCD-111)
- [v1.43.1](docs/releases/v1.43.1.md): corrige el repintado en terminales estrechas, el solapamiento de `/context` con el panel lateral y ajustes de contraste, diffs y glifos (HCD-110).
- [v1.43.0](docs/releases/v1.43.0.md): actualización automática al abrir `pi-gomemory` por el canal oficial, bloqueo de la vuelta atrás, `make install` solo con `DEV=1` y `update` que comprueba binario y manifiesto (HCD-109)
- [v1.42.0](docs/releases/v1.42.0.md): `/sidebar` enmarcado y abierto al iniciar, caja de entrada al estilo OpenCode, fondo propio para `/tasks`, `/context` y Socrática sin recuadros negros y más contraste en el texto secundario (HCD-106)
- [v1.41.1](docs/releases/v1.41.1.md): corrige el fondo del tema en `/sidebar` (sin recuadros negros al cambiar de paleta), colorea `Claude Code Usage` y evita truncados en 36 columnas (HCD-105)
- [v1.41.0](docs/releases/v1.41.0.md): caja de inferencia pulida en Pi con razonamiento en modo documento sin cursivas, rejilla `│`/`╰` en columna 1 y progreso en vivo de herramientas (HCD-104)
- [v1.40.0](docs/releases/v1.40.0.md): pie propio, avances en vivo, diffs, `/context` y Mermaid con los colores del tema; contraste por paleta, glifos con cobertura y retirada de `pi-cc-extensions` (HCD-097 a HCD-103)
- [v1.39.1](docs/releases/v1.39.1.md): teclas de flecha en el selector y el asistente TUI en macOS y Linux
- [v1.39.0](docs/releases/v1.39.0.md): asistente visual, 9 temas con selector en vivo, 4 Nerd Fonts y glifos adaptativos (HCD-096)
- [v1.38.1](docs/releases/v1.38.1.md): modo decisión por defecto en la ventana de preguntas
- [v1.38.0](docs/releases/v1.38.0.md): ventana interactiva para Socrática, `/plan` y `hcd-clarify`
- [v1.37.0](docs/releases/v1.37.0.md): nota de facturación de Anthropic en la primera instalación
- [v1.36.0](docs/releases/v1.36.0.md): portada compacta, estado del modo plan y atajos por plataforma
- [v1.35.0](docs/releases/v1.35.0.md): procedencia de skills de `mem`, avisos de `doctor` y `data-intensive-design`
- [v1.34.0](docs/releases/v1.34.0.md): aviso de impacto antes de editar, `/pack`, skills externas verificadas y perfil portable (HCD-093)
- [v1.33.0](docs/releases/v1.33.0.md): compresión de contexto `max` por defecto en el launcher (HCD-091)
- [v1.32.3](docs/releases/v1.32.3.md): `/plan` bloquea más tools de escritura (HCD-090)
- [v1.32.2](docs/releases/v1.32.2.md): `/plan` bloquea órdenes en cualquier línea y las tools `hcd_*` (HCD-089)
- [v1.32.1](docs/releases/v1.32.1.md): espera de 5 min tras un error de la cuota de Codex (HCD-088)
- [v1.32.0](docs/releases/v1.32.0.md): `/sidebar` deja de consultar el uso de Anthropic por su cuenta salvo con `PI_GOMEMORY_ANTHROPIC_USAGE=1` (HCD-086, HCD-087)
- [v1.31.0](docs/releases/v1.31.0.md): retira `/tdd` y Antigravity (HCD-085)
- [v1.30.0](docs/releases/v1.30.0.md): skills de skills.sh y `gitlab-release` embebida (HCD-084)
- [v1.29.3](docs/releases/v1.29.3.md) · [v1.29.2](docs/releases/v1.29.2.md) · [v1.29.1](docs/releases/v1.29.1.md) · [v1.29.0](docs/releases/v1.29.0.md): adaptación a gomemory 2.59.0 y correcciones
- [v1.28.0](docs/releases/v1.28.0.md): CodeGraph como único grafo externo
- [v1.27.0](docs/releases/v1.27.0.md): foco y colores de `/tasks` y protocolo de impacto
- [v1.26.1](docs/releases/v1.26.1.md) · [v1.26.0](docs/releases/v1.26.0.md): catálogo de componentes, `sync` y `/componentes` (HCD-076, HCD-078)
- [v1.25.1](docs/releases/v1.25.1.md) · [v1.25.0](docs/releases/v1.25.0.md): sincronización de skills desde `mem` (HCD-073, HCD-075)
- [v1.24.1](docs/releases/v1.24.1.md) · [v1.24.0](docs/releases/v1.24.0.md): codemode híbrido por defecto (HCD-071, HCD-072)
- [v1.15.4](docs/releases/v1.15.4.md) · [v1.15.3](docs/releases/v1.15.3.md) · [v1.15.2](docs/releases/v1.15.2.md) · [v1.15.1](docs/releases/v1.15.1.md) · [v1.15.0](docs/releases/v1.15.0.md): contexto vivo y codemode
- [v1.14.0](docs/releases/v1.14.0.md): modo codemode híbrido y cierre de hallazgos ACR/ADM
- [v1.13.8](docs/releases/v1.13.8.md) · [v1.13.7](docs/releases/v1.13.7.md) · [v1.13.6](docs/releases/v1.13.6.md) · [v1.13.5](docs/releases/v1.13.5.md) · [v1.13.4](docs/releases/v1.13.4.md) · [v1.13.3](docs/releases/v1.13.3.md) · [v1.13.2](docs/releases/v1.13.2.md) · [v1.13.1](docs/releases/v1.13.1.md) · [v1.13.0](docs/releases/v1.13.0.md): robustez de `install`, `update` y `uninstall`
- [v1.12.1](docs/releases/v1.12.1.md) · [v1.12.0](docs/releases/v1.12.0.md): correcciones de HCD-027 y cuota de OpenAI Codex
- [Antigravity: HTTP 429 y mitigación local](docs/antigravity.md) (histórico; Retirado en HCD-085)

</details>

## Proyectos relacionados

- [gomemory](https://github.com/Sayoner-000/gomemory): memoria colectiva para agentes, sinapsis entre memorias y protocolo HCD.
- [CodeGraph](https://github.com/colbymchenry/codegraph): grafo AST en SQLite para más de 30 lenguajes.

## Licencia

MIT, ver [`LICENSE`](LICENSE).
