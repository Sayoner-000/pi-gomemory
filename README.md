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
  <img src="https://img.shields.io/badge/platform-linux%20%7C%20windows%20(WSL%202)-lightgrey" alt="Platform">
  <a href="https://github.com/Sayoner-000/gomemory"><img src="https://img.shields.io/badge/ecosystem-gomemory-3926e3" alt="Ecosystem"></a>
</p>

<p align="center">
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#temas-y-nerd-fonts">Temas</a> ·
  <a href="#qué-incluye">Qué incluye</a> ·
  <a href="#seguridad-y-privacidad">Seguridad</a> ·
  <a href="#documentación">Documentación</a> ·
  <a href="CHANGELOG.md">Changelog</a>
</p>

---

pi-gomemory configura Pi Coding Agent para trabajar con memoria persistente
([gomemory](https://github.com/Sayoner-000/gomemory)), grafo de código
([CodeGraph](https://github.com/colbymchenry/codegraph)), skills HCD y una
interfaz de terminal propia. Registra los servidores MCP, instala las
extensiones y prepara el launcher para Herdr.

Es un solo binario estático de Go para Linux (`amd64` y `arm64`), sin
dependencias de la distribución. En Windows se usa dentro de WSL 2. Desde v2.4.0,
macOS no tiene soporte oficial: se siguen publicando sus paquetes, pero no se
prueban en macOS. Las skills,
los temas, las Nerd Fonts, las extensiones y los motores TUI van embebidos. Al
iniciar cada sesión, `gomemory-context.ts` carga las reglas y la memoria del
proyecto con `mem context`, sin depender de una copia en `AGENTS.md`.

## Inicio rápido

En **Linux** (cualquier distribución), instala [GitHub CLI](https://cli.github.com/) (`gh` 2.107.0 o posterior).
Si aún no tienes Pi, necesitas también Node.js 22.19 o posterior y npm.

Recomendamos la [instalación verificada](docs/installation.md#instalación-verificada).
Si prefieres ejecutar el [script de instalación](https://github.com/Sayoner-000/pi-gomemory/blob/main/install.sh) directamente, usa:

```bash
curl -fsSL https://raw.githubusercontent.com/Sayoner-000/pi-gomemory/main/install.sh | bash
```

El script verifica la firma del paquete que descarga, pero esa firma no cubre el propio script.

En **Windows**, abre Ubuntu en WSL 2 y sigue los pasos de Linux. Si aún no tienes
Ubuntu, ejecuta `wsl --install -d Ubuntu` en PowerShell como administrador.
No hay instalador nativo para Windows: fuera de WSL, `install.sh` se detiene y lo indica.

Desde la raíz de tu proyecto, abre Pi:

```bash
pi-gomemory
```

> **¿Usas `v1.48.4`?** Sigue la [guía de migración](docs/installation.md#migrar-desde-v1484)
> en lugar de ejecutar `pi-gomemory-setup update`. Si necesitas abrir Pi antes
> de migrar, usa `PI_GOMEMORY_NO_UPDATE_CHECK=1 pi-gomemory`.

Al abrirse, el launcher ejecuta `auto-update` si hay versiones nuevas (salvo con
`PI_GOMEMORY_NO_UPDATE_CHECK=1`), aplica el preset de compresión de gomemory
(salvo con `PI_GOMEMORY_COMPRESSION_DEFAULT=1`) y carga el contexto del proyecto
antes de iniciar Pi. `pi-gomemory-setup doctor` comprueba el estado de cada
componente.

<details>
<summary><b>Herramientas que instala o actualiza</b></summary>

| Herramienta | Canal oficial | Actualización | Si falla |
|---|---|---|---|
| `pi` | `https://pi.dev/install.sh` (requiere Node.js 22.19+ y npm) | `pi update --self` | detiene la instalación |
| `mem` (gomemory) | `scripts/install.sh` de gomemory | `mem update -y` | detiene la instalación |
| `codegraph` | `install.sh` de colbymchenry/codegraph | `codegraph upgrade` | avisa y continúa |
| `herdr` | `https://herdr.dev/install.sh` | `herdr update` | avisa y continúa |

Para omitir este paso define `PI_GOMEMORY_SKIP_DEPS=1`. `uninstall` conserva
estas herramientas e indica cómo retirar cada una.

</details>

<details>
<summary><b>Compilar desde el código fuente (desarrollo)</b></summary>

Requiere Go 1.27 o superior:

```bash
git clone https://github.com/Sayoner-000/pi-gomemory.git
cd pi-gomemory
make install DEV=1
```

Sin `DEV=1`, `make install` se detiene. El binario queda marcado como build
local y no sustituye una versión más nueva salvo con `ALLOW_DOWNGRADE=1`.

</details>

> **Anthropic:** si inicias sesión en Pi con tu suscripción de Claude, las
> solicitudes se facturan por token como [uso extra](https://claude.ai/settings/usage),
> fuera de los límites de tu plan. En la primera instalación pi-gomemory muestra
> esta nota y puedes ajustar el aviso en `/settings` → **Anthropic extra usage**
> (la consulta de cuota de Anthropic solo se activa con `PI_GOMEMORY_ANTHROPIC_USAGE=1`).

## Temas y Nerd Fonts

<p align="center">
  <img src="assets/theme-selector-preview.jpg" alt="Selector interactivo de paletas y temas de pi-gomemory con vista previa en vivo" width="760">
</p>

Incluye 9 paletas Truecolor con contraste WCAG ≥ 4.5:1 (`gomemory`, `claude`,
`tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian` y `emerald`) y
4 Nerd Fonts embebidas (`JetBrainsMono`, `FiraCode`, `MesloLGS` y `Symbols`).
En Herdr, elegir una paleta sincroniza también los 18 tokens de interfaz bajo
`[theme.custom]`.

```bash
pi-gomemory-setup theme          # selector en vivo (↑/↓, Enter, Esc)
pi-gomemory-setup theme tokyo    # aplica una paleta por nombre
pi-gomemory-setup fonts          # instala las 4 Nerd Fonts embebidas
```

## Qué incluye

| Pieza | Qué hace | Dónde queda |
|---|---|---|
| **Memoria persistente** | `gomemory` guarda decisiones, bugs y convenciones entre sesiones | `~/.pi/agent/mcp.json` |
| **Grafo de código** | `codegraph` responde quién llama a qué y el impacto de un cambio | `~/.pi/agent/mcp.json` |
| **Skills HCD y revisión** | 21 skills embebidas, `gitlab-release` desde `mem` y 3 skills fijadas de skills.sh | `~/.pi-gomemory/skills/` |
| **Contexto y protocolo** | Inyecta `mem context` en cada sesión y recuerda consultar el grafo antes de editar | `~/.pi/agent/extensions/gomemory-context.ts` |
| **Extensiones y motores TUI** | Cabecera, pie HCD, `/context`, `/tasks`, `/sidebar`, `/plan`, `/update`, `/doctor`, diffs y Mermaid | `~/.pi/agent/extensions/` y `pi-gomemory-setup` |
| **Revisión Splash** | `splash_review` lanza una revisión aislada de solo lectura ([docs/SPLASH.md](docs/SPLASH.md)) | `~/.pi/agent/extensions/` |
| **Launcher** | `pi-gomemory` actualiza dependencias, sincroniza skills y abre Pi con el contexto del proyecto | `~/.local/bin/pi-gomemory` |

El instalador fusiona `mcp.json`, `settings.json` y `AGENTS.md` sin reemplazar
tu configuración previa, respeta enlaces simbólicos y se detiene si encuentra
un JSON inválido. Los detalles de la interfaz, comandos dentro de Pi, codemode
y actualizaciones están en [docs/usage.md](docs/usage.md) y en la
[guía HTML](docs/Guia-PI-GOMEMORY.html).

Si también usas Claude Code, Codex, Antigravity (`agy`) u OpenCode en Herdr,
comparte la misma memoria y grafo con:

```bash
mem setup-mcp --scope global --agents claude,codex,agy,opencode
```

## Seguridad y privacidad

- Las releases oficiales verifican tanto el SHA-256 como la atestación de
  GitHub Actions que vincula el paquete al workflow de `main` antes de extraer
  o reemplazar el binario.
- La memoria vive en gomemory, fuera del repositorio; `uninstall` no la toca.
- `uninstall` opera sobre los archivos registrados en `~/.pi-gomemory/manifest.json`,
  conserva los que hayas editado y mantiene el manifiesto si algo falla.
- `install`, `update` y `uninstall` conservan permisos y enlaces simbólicos.

Consulta los límites vigentes en [docs/known-issues.md](docs/known-issues.md).
Retirado en HCD-085: la integración de Antigravity y los paneles legacy de
cuota y pruebas ya no forman parte del instalador (ver [CHANGELOG.md](CHANGELOG.md)).

## Desarrollo

```bash
make build                     # compila bin/pi-gomemory-setup
go vet ./...                   # análisis estático en Go
go test -race ./...            # pruebas del instalador y de pkg/tui
node --test tests/*.test.mjs   # pruebas de las extensiones de Pi
```

## Documentación

| Documento | Contenido |
| :--- | :--- |
| [`docs/Guia-PI-GOMEMORY.html`](docs/Guia-PI-GOMEMORY.html) | Guía completa en HTML (imprimible a PDF): instalación, interfaz, HCD y mantenimiento |
| [`docs/installation.md`](docs/installation.md) | Instalación verificada, migración desde v1.48.4 y compilación local |
| [`docs/usage.md`](docs/usage.md) | Comandos de CLI, comandos en Pi, interfaz TUI, cuotas y actualizaciones |
| [`docs/architecture.md`](docs/architecture.md) | Binario autocontenido, fusión de archivos y procedencia de skills |
| [`docs/known-issues.md`](docs/known-issues.md) | Limitaciones conocidas |
| [`docs/SPLASH.md`](docs/SPLASH.md) | Revisión independiente Splash |
| [`docs/PORTAPAPELES.md`](docs/PORTAPAPELES.md) | Portapapeles en macOS, X11, Wayland y WSLg |
| [`docs/releases/README.md`](docs/releases/README.md) | Índice de notas de release ([v2.4.1](docs/releases/v2.4.1.md), [v2.4.0](docs/releases/v2.4.0.md), [v2.3.1](docs/releases/v2.3.1.md) y anteriores) |
| [`RELEASING.md`](RELEASING.md) | Cómo publicar una release: PR de versión, tag y verificación |
| [`CHANGELOG.md`](CHANGELOG.md) | Historial detallado de cambios |

## Proyectos relacionados

- [gomemory](https://github.com/Sayoner-000/gomemory): memoria colectiva para agentes, sinapsis entre memorias y protocolo HCD.
- [CodeGraph](https://github.com/colbymchenry/codegraph): grafo AST en SQLite para más de 30 lenguajes.

## Licencia

MIT, ver [`LICENSE`](LICENSE).
