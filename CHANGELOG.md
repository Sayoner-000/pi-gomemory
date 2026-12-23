# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/).

## [Unreleased]

## [v2.7.0] - 2026-12-23

### Added
- Pie de Pi: durante `/hcd-fusion` la ruta HCD muestra la subetapa `✓ verify → ◎ fusión → ○ close`, con el glifo alternando ◎/◉ y un subrayado que recorre la palabra; fija con `NO_COLOR` y sin temporizador fuera de la fusión. El estado HCD compartido guarda `next_action.skill`, porque `mem` 2.77 informa la etapa `close` durante la fusión (HCD-151).

### Changed
- Revisión externa de `/hcd-fusion`: mientras dura la fusión, Pi pide hacer la pregunta de la skill (No por defecto · ADM · ACR · ACR+ADM) en una sola ventana `socratica_questions` en lugar de prosa. La skill sigue decidiendo cuándo preguntar, y el bloque de protocolo normal no crece. Amplía HCD-132 solo en ese tramo (HCD-151).
- El instalador distribuye `extensions/lib/hcd-fusion.ts` (HCD-151).

## [v2.6.1] - 2026-12-22

### Fixed
- `/update`: si `sync` actualiza o instala `mem`, Pi sincroniza en el acto las skills de `~/.pi-gomemory/skills` (`skills-sync --check` y, si hay deriva, `skills-sync`). Respeta las copias editadas y avisa de `/reload`, sin esperar a la siguiente sesión (HCD-150).

## [v2.6.0] - 2026-12-20

### Added
- Skill embebida `hcd-fusion`: el paso `/hcd-fusion` de gomemory v2.75.0 (HCD-120), una revisión de mantenibilidad antes de `verify --stale`. Pi la instala como copia gestionada con marca y ya no depende del enlace a la carpeta de OpenCode (HCD-149).

### Changed
- Skills HCD embebidas sincronizadas byte a byte con gomemory `v2.75.0` (antes `v2.73.0`). Incluyen los enlaces a `/hcd-fusion` y la sección «## Fusión» del cierre; `skills/provenance.json` registra el tag nuevo (HCD-149).

### Fixed
- Panel de publicación (`/publish`, `/release`): ignora consultas de solo lectura de release (`gh release view`, `glab release view`) y de `git tag` (`--list`, `-l`, `--sort`, `--points-at`, `--contains`, `--no-contains`, `--merged`, `--no-merged`, `-n`, `-v`, `--verify`, y `git <flags> tag` sin argumentos), evitando falsos errores `× Release` y permitiendo el autocierre normal (HCD-148).
- Panel de publicación: al fallar un comando de shell, omite el pie genérico `Command/Process exited with code N` cuando existe un mensaje previo y muestra la causa real del error (HCD-148).

## [v2.5.4] - 2026-12-19

### Fixed
- Panel de publicación: `/publish`, `refresh`, `status` y `expand` (y `/release`) abren el panel en el acto con estado de carga, sin esperar a `gh` o `glab` (HCD-141).
- Panel de publicación: en la TUI la consulta remota corre en segundo plano, así que Pi procesa `collapse` u ocultar mientras tanto; la vista de carga se colapsa por comando o clic, y se descartan los avisos de consultas superadas o de otra sesión (HCD-146).
- Panel de publicación: el fondo cubre todo el ancho de cada fila, también con caracteres anchos (HCD-145).
- Cabecera: deja el hueco del sidebar sin solaparse y usa la visibilidad del frame actual al redimensionar (HCD-142, HCD-146).
- Panel de publicación: un fallo de `notify` en la consulta en segundo plano ya no deja un rechazo sin capturar (HCD-147).

### Changed
- Publicación: columnas de duración alineadas, indicador de carga estático, «◇ Modo local · motivo» y pistas en español (HCD-143).
- `/tasks`: resumen de llamadas y líneas de salida en español con singular y plural, y pistas traducidas (HCD-143).
- Pie: la segunda línea usa el ancho real disponible en lugar de recortes fijos (HCD-143).
- Snapshots visuales deterministas de banner, publicación, tareas y pie (HCD-144).

## [v2.5.3] - 2026-12-19

### Fixed
- Panel de publicación: `/publish expand` muestra el panel en el acto, sin esperar a la consulta a `gh` o `glab`, y consulta el remoto si aún no hay estado real (HCD-140, C-001 y C-002 de la revisión ACR+ADM).

### Changed
- Panel de publicación: un paso solo se cierra con el `toolCallId` del evento de Pi; un id desconocido o vacío no cierra ninguno. Se retira el criterio de «exactamente un paso en vuelo» para eventos sin id (HCD-140).
- `extensions/gomemory-publish.ts` pasa de 1309 a 709 líneas. El clasificador de comandos va a `extensions/lib/publish-classify.ts` y el cliente de `gh`/`glab` a `extensions/lib/publish-remote.ts`; el instalador copia ambos y los retira al desinstalar. El estado de vista es un único modo con una sola función de reconciliación (HCD-140).

## [v2.5.2] - 2026-12-18

### Fixed
- Panel de publicación (`/publish`, `/release`): se cierra automáticamente al finalizar la ceremonia sin errores (tras `agent_end` y con un breve margen de confirmación, o de inmediato al iniciar el siguiente turno). Permanece visible si algún paso falló, si hay CI remoto en curso o si la persona lo fijó con `/publish` o clic en la cabecera.
- Al iniciar una nueva ceremonia tras el auto-cierre, el panel limpia los pasos de la ceremonia anterior para empezar desde cero.

## [v2.5.1] - 2026-12-18

### Fixed
- Panel de publicación: los fallos de `gh` y `glab` se tratan como error salvo «no hay PR/MR», el texto remoto se limpia de secuencias ANSI y OSC antes de pintarlo, el proveedor se detecta por dominio exacto y el estado se reinicia al empezar y cerrar la sesión (HCD-138).
- Panel de publicación: el fin de un comando bash ajeno ya no cierra un paso de publicación en curso ni le atribuye su salida. Un evento sin id solo cierra el paso si hay exactamente uno en vuelo (HCD-139).
- El panel recupera el fondo de superficie del tema, limpia el detalle anterior al reiniciar un paso y difiere el refresco remoto para evitar recursión (HCD-138).
- Las pruebas del panel fallan si se quita el saneamiento ANSI o el fondo `taskBg`, y cubren dos pasos en vuelo con un bash ajeno (HCD-139).

## [v2.5.0] - 2026-12-18

### Added
- Panel en vivo de publicación y guardado Git/GitHub/GitLab (`extensions/gomemory-publish.ts`) tipo `/tasks`, con barra de progreso `━─`, pasos alineados con spinner/estado/duración y modo colapsable al terminar (HCD-137).
- Activación automática al detectar comandos de ceremonia (`commit`, `push`, `PR/MR`, `CI/pipeline`, `release`/`tag`) ignorando lecturas, más comandos dedicados `/publish` y `/release` (`[refresh|expand|collapse|clear]`).
- Consulta real del estado remoto de PR/MR y checks/pipelines mediante `gh` (GitHub) y `glab` (GitLab) con sondeo acotado y degradación limpia si faltan la CLI, la sesión o el remoto.
- Pulido de terminal (`tui-design`): cabecera adaptable por ancho, pistas keyboard-first, truncado Unicode con `truncateToWidth` y soporte para `TERM=dumb` y `REDUCED_MOTION`.
- Registro de `extensions/gomemory-publish.ts` en `tuiResources` (`pkg/installer/extension.go`) y cobertura con pruebas Node (`tests/gomemory-publish.test.mjs`) y Go (`pkg/installer/hcd137_publish_test.go`).

## [v2.4.2] - 2026-12-17

### Changed
- macOS vuelve a instalarse sin avisos, como en gomemory: `install.sh` ya no muestra «macOS no tiene soporte oficial» y README y CI dejan de marcar darwin como «sin soporte». Los paquetes darwin se siguen compilando en cruzado y las pruebas corren en Linux. Windows sigue funcionando mediante WSL 2.

## [v2.4.1] - 2026-12-17

### Added
- `RELEASING.md` en la raíz: procedimiento completo para publicar (preparar el PR, subir el tag, qué hace cada job y qué hacer si algo falla). Sustituye a la sección de `docs/releases/README.md`.

### Changed
- La lógica de `pi-gomemory-setup` pasa de `main.go` a `internal/cli` junto con sus tests. En la raíz solo quedan `main.go`, que llama a `cli.Run`, y `embed.go`. No cambian `-X main.version`, `-X main.buildSource` ni `go build .`.
- Publicar una release solo requiere subir el tag `vX.Y.Z` sobre el HEAD de `main`. El nuevo `release-tag.yml` despacha `release.yml` en `main`, así que la identidad firmante `release.yml@refs/heads/main` no cambia. `release.yml` añade el job `publish` (`scripts/promote-release.sh`): revalida el tag, publica el borrador como latest y comprueba sin credenciales que las URL públicas sirven los mismos bytes y que `/releases/latest` apunta al tag. Ya no hacen falta el despacho manual ni `gh release edit`.

## [v2.4.0] - 2026-12-17

### Added
- Comando `/doctor` (y `/doctor --fix [--only=<categorías>]`) en Pi respaldado por `pi-gomemory-setup doctor --json` y `doctor --fix [--only=memories,codegraph,skills,harness] [--json]`: diagnostica y remedia de forma segura memorias (`mem doctor --fix --yes`), índice CodeGraph (`codegraph index`), symlinks rotos y sincronización de skills, y artefactos del meta-harness (MCP, tema, extensión, launcher), con re-diagnóstico automático y aviso posterior según `post_action` (`restart_pi`, `reload`, `none`) (HCD-136).

### Changed
- `/update` reemplaza a `/componentes` en Pi y en los avisos del pie y notificaciones: además de reconciliar `pi`, `mem`, `codegraph` y `herdr`, permite seleccionar y actualizar `pi-gomemory` directamente desde Pi vía `pi-gomemory-setup update --yes` con aviso de reinicio al terminar (HCD-136).
- `pi-gomemory-setup doctor` incorpora el estado de memorias (`mem doctor --json`), la detección de enlaces simbólicos rotos en `~/.pi-gomemory/skills`, categorías y metadatos `fixable`/`fix_id`, salida acotada a 64 KiB por comando externo y código de salida no cero cuando persiste algún `FAIL` tras `--fix` (HCD-136).

- Soporte oficial: Linux (`amd64` y `arm64`, binario estático para cualquier distribución) y Windows mediante WSL 2. macOS pasa a no tener soporte: sus paquetes `darwin` se siguen publicando (compilación cruzada, sin pruebas en macOS) para que las instalaciones existentes se actualicen sin errores. `install.sh` avisa en macOS, informa cuando detecta WSL y rechaza Windows nativo (Git Bash, MSYS, Cygwin) antes de descargar nada. El README explica cómo instalar en WSL 2.
- CI ejecuta `go vet` y `go test -race` solo en `ubuntu-latest`. Además compila `linux/arm64` y, para no romper los paquetes sin soporte, `darwin`. Se retira `macos-latest`.
- `update`, `check-update`, `auto-update`, `components` y `/update` solo ofrecen una release si publica paquete para la plataforma del equipo (se comprueba en `SHA256SUMS`). Si no lo publica, no hay aviso ni descarga, se explica el motivo y la instalación actual se mantiene, en lugar de fallar en cada arranque.

### Fixed
- Aislada la prueba de permisos MCP respecto al `PATH` del runner en CI para evitar ejecuciones lentas o acopladas al entorno.
- `/doctor` indica que se actualice con `/update` cuando el `pi-gomemory-setup` instalado es anterior a `/doctor` y devuelve texto en lugar de JSON, en vez de fallar al interpretar la salida.

## [v2.3.1] - 2026-12-15

### Fixed
- El pie vuelve a mostrar los iconos y remates de Nerd Font desde el primer renderizado, sin depender de la carga de la cabecera.

### Changed
- La ruta HCD ocupa una sola fila y conserva la cápsula activa resaltada. Se retiran el láser de la cabecera y del pie, el latido y su temporizador.
- Pi recibe instrucciones más breves para limitar los cambios a lo solicitado. El aviso de impacto no verificado deja de repetirse para el mismo archivo en una petición, salvo que falle la exploración.

## [v2.3.0] - 2026-12-15

### Added
- Con una unidad HCD activa, el pie dibuja bajo la ruta un riel láser de progreso: estela bajo las etapas completadas, haz hasta la actual, cabeza `█` bajo su cápsula y una marca `·` por etapa pendiente, con los colores del tema y alineado con la ruta que cabe en el ancho. La cabeza recorre el riel al cambiar de etapa y salta directa con movimiento reducido (HCD-133).
- En reposo, la cabeza del riel late con 8 tonos cada 175 ms (ciclo de 1,4 s) y opacidad entre 1 y 0,7. Queda fija con movimiento reducido, `NO_COLOR` o temas sin RGB. Un único temporizador sirve al recorrido y al latido (HCD-134).

### Changed
- La ruta HCD del pie deja de empezar por la píldora `/hcd` y arranca en la primera etapa del carril (HCD-133).
- La cápsula de la etapa activa usa fondo `accent` aclarado con un 15 % de `text` y texto `scrollbarTrack` en negrita, en lugar de los colores de mensaje del tema, que apenas la distinguían. Contraste comprobado en las 9 paletas integradas; sin truecolor conserva el estilo anterior (HCD-134).

## [v2.2.1] - 2026-12-14

### Changed
- `extensions/gomemory-context.ts` (`piBlock`) se alinea con `gomemory` v2.73.0 y reduce la sobregestión en Pi: pide impacto con CodeGraph antes de editar código (no antes de proponer ni al abrir un HCD), limita Modo plan a `/plan` con traspaso vía `mem hcd start --from-plan`, refleja `hcd_git_flow=off` (`gitlab-release`) y el tope de una ronda completa más `--recheck` en `splash_review`, y acota `socratica_questions` a `/plan`, Socrática y `hcd-clarify` (HCD-132).
- `skills/*/SKILL.md` (las diez skills de HCD, `defensive-qa-audit` y `atomic-decomposition`) y `skills/provenance.json` se sincronizan con el tag `v2.73.0` de `gomemory` (19/21 skills con `source` canónico verificado; `atomic-decomposition` y `constitution` mantienen `source: ""` y `mem_version: ""` por generarse en Go). `TestHCD095EmbeddedProvenance` valida el tag, los `source` canónicos y los marcadores v2.73.0 también en CI sin `../gomemory` (HCD-132).

### Fixed
- `extensions/gomemory-context.ts` deja de emitir el aviso «Impacto no verificado» de CodeGraph al editar o escribir archivos de documentación (`.md`, `.mdx`, `.markdown`, `.html`, `.htm`, `.txt`), que CodeGraph no indexa.

## [v2.2.0] - 2026-12-13

### Added
- Las cabeceras `mascot`, `block` y `signal` muestran un láser pixelado bajo el wordmark: estela de puntos que se enciende, haz fino y cabeza brillante, en sextantes y con los colores del tema activo. En `mascot` y `block` el láser arranca en la `p` y el subtítulo `Harness Continual Development` termina bajo la `y` de `memory`. En `signal` sustituye la barra `━┃─` y va de la `P` a la `Y`.

### Changed
- La tarjeta de detalles de la portada toma el ancho del arte de la cabecera y comparte sus bordes: 106 columnas en `mascot` y 79 en `block`. En `signal`, cuyo emblema es más estrecho, mantiene 70 columnas centradas en el eje del arte. Antes la tarjeta medía siempre 70 y quedaba desplazada respecto al wordmark.

## [v2.1.0] - 2026-12-13

### Added
- El pie de Pi y las notificaciones muestran los componentes concretos con actualización disponible y sus versiones (`mem`, `pi-gomemory`, `codegraph`, `herdr` o `pi`), conviviendo con `PLAN` en anchos compactos. La comprobación se repite en sesión cada 15 minutos (`PI_GOMEMORY_UPDATE_POLL_MS`) sin salir de Pi y deduplica avisos (HCD-131).
- El launcher `pi-gomemory` traslada a Pi el resumen del `auto-update` de arranque (actualizados, fallos o errores de sonda) mediante un archivo temporal que borra antes de `exec pi`, evitando que la pantalla completa oculte ese resultado (HCD-131).
- `/componentes` indica de forma explícita si cada herramienta está al día, tiene actualización disponible o falló al consultarse, orienta con `pi-gomemory-setup update` al seleccionar `pi-gomemory` y actualiza el aviso del pie tras `sync` (HCD-131).

### Fixed
- `/settings` → **Header style** deja de escribir `~/.pi-gomemory/ui.json` durante la vista previa o al cancelar con `Esc`, y notifica con advertencia si falla el guardado en lugar de silenciar el error (H-01, HCD-130).
- `.github/workflows/release.yml` añade el job `draft` (`needs: package`, `contents: write` acotado solo a ese job) y `scripts/publish-release-draft.sh` para subir y verificar en borrador los nueve assets (cuatro tarballs, cuatro `.bundle.jsonl` y `SHA256SUMS`) sin autopublicar ni sobrescribir releases ya publicadas (C-001, HCD-130).

## [v2.0.0] - 2026-12-13

### Security
- La instalación y las actualizaciones verifican la atestación de GitHub Actions antes de extraer un paquete oficial. Se exige que el nombre y el SHA-256 correspondan al mismo sujeto firmado por el workflow de releases en `main`. Si la comprobación falla, no se reemplaza el binario; al arrancar, Pi se abre con un aviso (HCD-129).
- El canal oficial requiere GitHub CLI de confianza (2.107.0 o posterior, sin iniciar sesión). Si vienes de v1.48.4, sigue la [migración verificada](docs/installation.md#migrar-desde-v1484) sin usar su actualizador.

## [v1.48.4] - 2026-12-12

### Removed
- Las seis guías HTML anteriores se retiran de la documentación vigente. La [guía de esa release](https://github.com/Sayoner-000/pi-gomemory/blob/v1.48.4/docs/Guia-PI-GOMEMORY-v1.48.html) queda en el historial.

### Fixed
- `update --yes` reanuda la instalación sin repetir la descarga cuando el binario oficial ya está actualizado y falta el manifiesto o conserva otra versión (HCD-128).
- `/header` y `/toolview` conservan las demás preferencias, los permisos y el destino de los enlaces válidos de `ui.json`. Si el archivo no se puede leer o el enlace está roto, lo dejan intacto (HCD-128).

## [v1.48.3] - 2026-12-12

No cambia ningún comportamiento del instalador ni de Pi. Corrige los avisos de `staticcheck` y `shellcheck` registrados en la adenda de la auditoría del 2026-12-12 ([`docs/audits/2026-12-12-acr-adm.md`](docs/audits/2026-12-12-acr-adm.md)).

### Removed
- Ocho funciones y tipos que nada llamaba (U1000 de `staticcheck`), sobrantes de cambios anteriores: `runUpdate`, `duplicateExtensionsHint`, `skillLockEntry`, `skillLockEntries`, `writeMCPServers`, `historicPinnedSources`, `runQuiet` y `jsStr` (HCD-127).

### Fixed
- `scripts/e2e-hcd084.sh` y `scripts/verify-compact-tui.sh` ya no dan un fallo falso cuando `grep -q` encuentra el texto antes de que termine el comando que lo produce. Con `pipefail`, ese comando recibía SIGPIPE y la comprobación daba ✗. `scripts/hcd056-suite-time.sh` termina si no puede entrar en el repositorio (HCD-127).

## [v1.48.2] - 2026-12-12

Cierra los siete hallazgos de la auditoría ACR + ADM del 2026-12-12 ([`docs/audits/2026-12-12-acr-adm.md`](docs/audits/2026-12-12-acr-adm.md)).

### Security
- `render-diff`, `render-context` y `render-mermaid` dejan de enviar a la terminal los caracteres de control que llegan con los datos, como OSC 52 (que escribe en el portapapeles), el borrado de pantalla, CSI en C1 o un `\r` suelto. Ahora se muestran como símbolos visibles (`␛`, `␇`, `␍`, `␡`, y `�` para C1). Solo se conservan los colores que genera la paleta (H-04, HCD-123).
- `go.mod` fija `toolchain go1.27.5`. Con `go1.27.4`, `govulncheck` encontraba cuatro vulnerabilidades alcanzables de la biblioteca estándar: GO-2026-7052, GO-2026-7051 y GO-2026-7049 en `net/http`, y GO-2026-7038 en `encoding/json` (HCD-126).

### Fixed
- `pi-gomemory-setup theme` falla si no puede leer `~/.pi-gomemory/ui.json`, en vez de sobrescribirlo. También informa del error si no puede guardar la preferencia, en lugar de mostrar ✓ (H-01, HCD-120).
- `sync` solo da una herramienta por actualizada si su versión avanzó de verdad. Si no avanzó, la marca como fallida con ⚠ e indica el comando manual (H-02, HCD-121).
- `install.sh` marca su compilación como `(build local)`, de modo que la autoactualización la sustituye por la release oficial (H-03, HCD-122).
- `install` y `update` ya no sobrescriben en silencio un `manifest.json` ilegible. Lo mueven a `manifest.json.corrupt-<fecha>`, avisan con ⚠ y escriben uno nuevo. Si no pueden hacer la copia, se detienen (H-05, HCD-124).
- `doctor` muestra la causa real cuando no puede leer `~/.pi-gomemory/skills` («no se pudo leer <ruta>: <error>»), en lugar de decir que no hay skills instaladas (H-06, HCD-125).

### Added
- CI en GitHub Actions (`.github/workflows/ci.yml`) en cada PR y en cada push a `main`. Ejecuta `go vet` y `go test -race` en Ubuntu y macOS, y además `govulncheck` y `gitleaks` sobre todo el historial. Las acciones están fijadas por SHA y los permisos son de solo lectura (H-07, HCD-126).

## [v1.48.1] - 2026-12-12

### Fixed
- El wordmark `pi-gomemory` de los estilos `mascot` y `block` ya no usa Nunito 900. Se traza a partir del logotipo oficial (`logo-gomemory_v2.png` del manual de marca), que es una imagen y no corresponde a ninguna fuente. Se rasteriza en sextantes (79 columnas × 6 filas), con `o` circulares, trazo uniforme y `go` algo mayor que `memory`.
- Los bordes del wordmark se funden con el fondo del tema según la cobertura real del trazo, de modo que las curvas ya no se ven escalonadas y los trazos rectos quedan sólidos.
- En el estilo `mascot`, el texto queda centrado en vertical respecto al cuerpo de la mascota (aparece desde 107 columnas). El contorno de la mascota se deriva del tema cuando `border` no sirve para marcar la silueta (`claude`, `tokyo`, `catppuccin`, `nord`, `rosepine`).

## [v1.48.0] - 2026-12-12

### Added
- Selector `Header style` integrado en `/settings` (junto a **Theme**, con vista previa en vivo y `Esc` para revertir) y comando `/header [mascot|block|signal|minimal]`, persistido en `~/.pi-gomemory/ui.json` (`header_style`) y sobreescribible con `PI_GOMEMORY_HEADER` (HCD-119).
- Nueva cabecera por defecto (`mascot`) con la mascota pixel-art oficial de gomemory en medios bloques (`▀ ▄ █`, 15 filas, fondo transparente) cuyos 7 colores RGB se remapean dinámicamente al tema activo, acompañada del wordmark oficial `pi-gomemory` rasterizado desde **Nunito 900** (partición bicolor `pi-` en `muted`, `go` en degradado `accent`→`border` y `memory` en `text`), reutilizado también en el estilo `block` (HCD-119).

### Fixed
- Sincronización completa de los 18 tokens de UI de Herdr v0.9.5 bajo `[theme.custom]` (`subtext0`, `overlay1`, `overlay0`, `surface0`, `surface1`, `peach` y `surface_dim = Abismo`), sin modificar `panel_bg` ni `[theme].name = "terminal"` (HCD-118).
- Eliminados los tonos violetas fuera de paleta (`Lila`, `Violeta` y `LilaBg`) en `claude` y `emerald`, reemplazados por tonos cálidos y esmeralda coherentes con contraste WCAG ≥ 4.5:1 (HCD-118).

## [v1.47.3] - 2026-12-12

### Fixed
- Pi sincroniza `gitlab-release` desde gomemory en lugar de distribuir una segunda copia. La actualización sustituye las copias gestionadas intactas y conserva las ediciones personales (HCD-117).

## [v1.47.2] - 2026-12-11

### Fixed
- Herdr sigue cada cambio de `theme` en `~/.pi/agent/settings.json`, hecho desde el selector de Pi, a mano o desde otro proceso, y recibe el tema guardado al iniciar la sesión. También funciona al abrir Pi con `pi`: antes la sincronización solo arrancaba con el lanzador `pi-gomemory`, que exporta `GOMEMORY_CLIENT=pi`.
- El texto de la respuesta usa el color `text` del tema y la negrita el `accent`, sin franjas con el color por defecto de la terminal o de Herdr.
- El pie de estado ya no puede terminar Pi al abortar una consulta a git que falló al arrancar. Sin `pid`, el aviso de parada acababa en `kill(0, SIGTERM)` y alcanzaba a todo el grupo de procesos.

## [v1.47.1] - 2026-12-11

### Fixed
- La caja de entrada usa bordes de media fila arriba y abajo: el texto queda centrado y hay media línea de aire antes del pie.
- Los niveles de esfuerzo (`Shift+Tab`) usan los tonos de cada paleta: `medium` pasa de lila a cian, `high` usa el acento y `xhigh` lila.
- La actividad del modelo en el pie se separa de `mem` también sin unidad HCD activa.

## [v1.47.0] - 2026-12-11

### Added
- El pie de Pi muestra la ruta del carril HCD activo con una cápsula por etapa y un indicador separado para la actividad del modelo. Ambos siguen visibles aunque se oculte `/tasks`. El pie añade separación vertical cuando el panel tiene espacio (HCD-116).

### Fixed
- Las nueve paletas se sincronizan con la interfaz de Herdr al confirmarlas con `pi-gomemory-setup theme` o en `/settings` → **Theme**. La recarga es automática si Herdr está en ejecución y no cambia el fondo del panel ni las personalizaciones (HCD-115).
- El lanzador respeta el tema guardado en Pi en lugar de forzar `gomemory` al arrancar (HCD-115).

## [v1.46.1] - 2026-12-11

### Fixed
- Los roles `thinkingOff..thinkingMax` y `bashMode` alcanzan al menos 3:1 de contraste sobre la superficie del input en los 9 temas (`PiThemeJSON` y `themes/gomemory.json`): `thinkingMinimal` pasa de `indigo` (`p.LilaBg`) a `muted` y `thinkingMedium` de `violeta` a `lila` (HCD-114).
- `pi-gomemory-setup theme` sincroniza `[theme] name` en `~/.config/herdr/config.toml` cuando el archivo existe y herdr tiene un tema equivalente (`tokyo`→`tokyo-night`, `nord`, `catppuccin`, `rosepine`→`rose-pine`, `dracula`), preservando comentarios y demás secciones (HCD-114).
- La vista compacta de `codemode` (`extensions/gomemory-diff.ts`) muestra las llamadas internas en vivo durante `isPartial`, conserva la pista cuando Pi trunca `call.args` a 200 caracteres y distingue los estados `running` (`…`) y `cancelled` (`○`) (HCD-114).

## [v1.46.0] - 2026-12-11

### Added
- `gomemory-compact.ts` compacta la sesión cuando el agente termina una tarea con más de 200k tokens de contexto, en cualquier modelo con ventana mayor. Respeta «Auto-compact» de `/settings` (`compaction.enabled`) y `PI_GOMEMORY_COMPACT_DEFAULT=1` la desactiva (HCD-113).

## [v1.45.0] - 2026-12-11

### Added
- `codemode` muestra una fila por llamada interna con ✓ o × y su duración, y cierra con `Listo · N llamadas` y la última línea útil de la salida (HCD-112).
- `tool_search` resume las herramientas cargadas, y las herramientas MCP usan la misma vista compacta (HCD-112).
- `/toolview compact|native` cambia en vivo entre la vista compacta y la de Pi y guarda la elección en `~/.pi-gomemory/ui.json`; `PI_GOMEMORY_TOOL_VIEW` fija el valor inicial (HCD-112).
- `pi-gomemory-setup thinking-default` deja `hideThinkingBlock: true` en `settings.json` sin tocar las demás claves (HCD-112).

### Changed
- La cabecera de cada herramienta usa la forma `Tool(argumento)`, con rango en `read` (`Read(ruta:1-120)`). Al terminar, la duración pasa al resumen: `Listo · 131 líneas · 6.4s` en `bash`, y los errores empiezan por `Error ·` (HCD-112).

### Fixed
- El razonamiento vuelve a arrancar plegado en cada sesión. Pi guardaba cada `Ctrl+T`, así que una sola expansión lo dejaba desplegado para siempre; el launcher lo restablece antes de abrir Pi y `PI_GOMEMORY_THINKING_DEFAULT=1` lo desactiva (HCD-112).

## [v1.44.0] - 2026-12-10

### Added
- `mem`, la unidad HCD activa y `PLAN` se dibujan como cápsulas en el pie de Pi, con el fondo del tema, remates redondeados solo si hay Nerd Font y texto ajustado a 4.5:1 de contraste. `NO_COLOR` las desactiva (HCD-111).

### Changed
- La vista previa del selector de temas dibuja las mismas dos filas y roles de color que el pie real (HCD-111).
- En terminales estrechas, el pie quita primero la caché y el coste, los tokens, los servidores MCP y la versión. Conserva la unidad HCD y `PLAN`, y no parte una cápsula (HCD-111).
- Una herramienta terminada y colapsada muestra la llamada y una línea de resumen, y los errores siguen mostrando su salida. Mientras corre, la cabecera reserva la duración y recorta el destino de la llamada (HCD-111).
- El razonamiento colapsado ocupa una línea. `PI_GOMEMORY_THINKING_LINES` añade las últimas líneas en vivo, y la pista `clic · Ctrl+T` aparece solo al expandir (HCD-111).

## [v1.43.1] - 2026-12-10

### Fixed
- El selector de temas y el asistente ajustan sus filas al ancho de la terminal para evitar texto duplicado o residual al navegar y cancelar (HCD-110).
- `/context` oculta temporalmente el panel lateral y lo restaura al cerrar, sin cambiar su configuración (HCD-110).
- El tema `gomemory` usa un lila más legible para el código en línea y las etiquetas de mensajes personalizados (HCD-110).
- Los diffs dejan de reutilizar colores antiguos cuando cambian los roles del tema que usan. El modo de glifos `auto` ignora directorios y archivos ajenos a fuentes; la vista previa aplica el mismo criterio (HCD-110).

## [v1.43.0] - 2026-12-10

### Changed
- Al abrir `pi-gomemory`, el launcher ejecuta `pi-gomemory-setup auto-update` antes de abrir Pi. Consulta la red como mucho una vez por hora, con un límite de 8 s, e instala sin preguntar las versiones nuevas por el canal oficial de cada componente. Sustituye a la pregunta `¿Actualizar ahora? [s/N]` y a la consulta en segundo plano. Sin red, Pi se abre igualmente. `PI_GOMEMORY_NO_UPDATE_CHECK` lo desactiva (HCD-109).
- `make install` exige `DEV=1`, marca el binario como build local y ejecuta `check-downgrade` antes de copiarlo. El siguiente arranque lo reemplaza por la release oficial (HCD-109).
- `update` reemplaza un build local por la release aunque tengan la misma versión. Al terminar comprueba que el binario y el manifiesto quedaron en la release y muestra un resumen de los componentes (HCD-109).

### Added
- `install` se niega a dejar una versión más vieja que la del manifiesto o la del binario instalado, salvo con `--allow-downgrade` (HCD-109).
- `version --verbose` indica si el binario es una release oficial o un build local. `doctor` añade el ítem «Versión pi-gomemory», que compara el binario, el manifiesto y la última release (HCD-109).

### Fixed
- Un `make install` hecho desde un clon atrasado dejaba v1.40.0 encima de v1.42.0 sin avisar (HCD-109).

## [v1.42.0] - 2026-12-10

### Added
- `/sidebar` se abre al iniciar cada sesión. `/sidebar` lo oculta y `/sidebar min` o `/min` lo reducen a una fila (HCD-106).
- Caja de entrada al estilo OpenCode: barra `┃` en el color del borde del editor, texto `text` y fondo calculado desde el `muted` de cada tema hasta 1.12:1 frente a la terminal (`paintInputBox`, HCD-106).
- `paintSurface`, `sidebarSurface` y `themeFingerprint` en `extensions/lib/gomemory-render.ts`, compartidos por `/context`, Socrática, `/tasks`, la caja de entrada, los diffs y el pie (HCD-106).

### Changed
- `/sidebar` vuelve al marco de v1.41.0 (`╭╮╰╯` y `├─┤` en `border`, `▼` en `success`, cifras en `accent`, medidores `█░`) sobre el fondo de la terminal, como panel flotante arriba a la derecha de 36 columnas (HCD-106).
- La capa del sidebar se recoloca en cada frame: encima de los paneles flotantes que no capturan el teclado y debajo de las ventanas modales (`raiseSidebarLayer`, HCD-106).
- `/tasks` pinta su panel con un fondo un escalón más oscuro que la caja de entrada (1.05:1 en temas oscuros, 1.20:1 en claros) (HCD-106).
- El texto secundario legible de `/sidebar` y `/tasks` pasa de `dim` a `muted` (≥ 4.5:1 en las 9 paletas) (HCD-106).

### Fixed
- `/context` y las ventanas de Socrática pintan su fondo de borde a borde y no dejan recuadros negros sobre el chat al cambiar de paleta (HCD-106).
- Los diffs en caché y el indicador de trabajo se actualizan al cambiar de tema sin reiniciar Pi (HCD-106).
- `TestHCD057Glyphs` y `TestHCD057TaskWindow` esperan `muted` en la tarea pendiente y en los indicadores `↑`/`↓`, como decidió HCD-106, y `go test -race ./...` vuelve a pasar (HCD-108).

## [v1.41.1] - 2026-12-10

### Fixed
- `/sidebar` (completo y minimizado) pinta el fondo de superficie del tema activo (`toolPendingBg`) de borde a borde y lo reaplica tras resets ANSI internos (`\x1b[0m` / `\x1b[49m`), evitando recuadros negros sobre el chat al cambiar de paleta (HCD-105).
- Las etiquetas de `Claude Code Usage` en `/sidebar` usan tokens del tema (`muted`, `accent`, `dim`) en lugar de heredar el color por defecto del terminal, y tanto las filas de uso como el pie `/sidebar min: compactar` caben sin truncarse en 36 columnas (HCD-105).

## [v1.41.0] - 2026-12-10

### Added
- Bloque de razonamiento en modo documento dentro de `gomemory-status.ts` (HCD-104): sustituye cada `MouseRegion` por `runIndex` sin cursivas forzadas, aplica la jerarquía cromática del tema activo (`accent`, `text`, `muted`, `dim`), adapta el recorte al ancho real del terminal, mantiene estado independiente por bloque al hacer clic con precedencia global de `Ctrl+T` y destaca títulos de sección (`**...**` y `# ...`) en la vista expandida.
- Progreso en vivo durante la ejecución de herramientas en `gomemory-diff.ts` (HCD-104): muestra duración transcurrida y vista previa parcial en streaming (`PI_GOMEMORY_TOOL_PREVIEW_LINES`, 3 por defecto, rango `0..20`), con refresco mediante `this.ui.requestRender()`.

### Changed
- Rejilla vertical compartida en columna 1 para toda la caja de inferencia (HCD-104): el razonamiento usa ` │ ` continua en el cuerpo y las herramientas usan ` │ ` en líneas intermedias y ` ╰ ` en el cierre.
- La animación del bloque de razonamiento usa `tui.requestRender()` (con un widget vacío de respaldo si `/tokens` desactiva el pie) y cancela todos los temporizadores en fin de bloque, `turn_end`, `agent_end` y `session_shutdown`.
- `TestHCD101GlyphCoverage` escanea también `extensions/lib/*.ts` además de `extensions/*.ts` y `pkg/tui/*.go`.

## [v1.40.0] - 2026-12-10

### Added
- Pie propio de 2 líneas en Pi (HCD-097): uso de contexto con barra `━─` (umbrales 50 % y 80 %), tokens de entrada y salida, caché, coste, unidad HCD activa y modelo en la primera línea; carpeta, rama y estado de git, servidores MCP, versión, modo plan y avisos de actualización en la segunda. `/tokens` alterna entre este pie y el de Pi.
- Motores TUI en Go (HCD-098): `pi-gomemory-setup render-context`, `render-diff` y `render-mermaid` reciben los datos por stdin y devuelven texto listo para la terminal.
- `/context` muestra en un panel centrado el uso de la ventana de contexto por categorías; se cierra con `Esc` o `q` (HCD-098, HCD-100).
- Los bloques escritos solo con el dialecto de Mermaid (`sequenceDiagram`, `stateDiagram-v2`, `classDiagram`, `erDiagram`) se convierten en bloques `mermaid` que Pi dibuja (HCD-098).
- Avances en vivo para herramientas y razonamiento (HCD-099): indicador, nombre, argumento, duración y salida sangrada bajo `╰`, con el diff de `edit` y `write` integrado; el thinking muestra su titular, su duración y las últimas líneas, y al terminar queda `◆ Pensó durante Xs · <titular>`.

### Changed
- Toda la TUI usa los colores del tema activo (HCD-101): avances, diffs, `/context`, portada, sugerencia del input y thinking. Las extensiones envían a los motores Go una `palette` con las secuencias del tema, y Go descarta cualquier secuencia que no sea de color.
- Contraste revisado en las 9 paletas (HCD-101): `dim` llega a ≥3:1 en los 5 fondos y queda para separadores y números de línea; las pistas, duraciones y la sugerencia del input pasan a `muted` (≥4.5:1). Se corrigen `azur` en rosepine y dracula y `error` en nord. `doctor` y el asistente comprueban ahora todos esos fondos.
- Glifos con cobertura en las 4 Nerd Fonts embebidas (HCD-101): `↻→◇`, `✗→×`, `⇡⇣→↑↓`, `◔→◶`, `⊘→∅`, `▸→❯`, `✎→»` y `↳→╰`. Una prueba lee la tabla de glifos de las fuentes y falla ante cualquier glifo que no exista en ellas.
- El ancho del texto se mide con la anchura de Asia oriental y el recorte conserva el color; el diff dividido queda alineado con texto en chino o japonés y sin espacios al final (HCD-101).
- La ayuda de `pi-gomemory-setup`, el README y la documentación describen las extensiones TUI propias, los motores `render-*` y la retirada de `pi-cc-extensions` (HCD-102, HCD-103).

### Fixed
- `/context` y el diff de `write` llegan a los motores Go por stdin, que `pi.exec` no conecta en Pi 1.9; el diff de `edit` usa el que calcula Pi con sus `edits[]`, y las imágenes de las herramientas vuelven a verse (HCD-100).
- Las herramientas con renderizador propio, como `socratica_questions` y `socratica_review`, vuelven a verse como las diseñó su extensión (HCD-101).
- Los mensajes de una sesión reanudada ya no muestran «Pensó durante 1ms», y el indicador del thinking se detiene cuando empieza la respuesta (HCD-101).
- `render-mermaid` reconoce `-->>`, `-x`, `--x`, `-)` y `--)` en `sequenceDiagram` (HCD-101).
- `doctor` deja de aconsejar `install` cuando un `pi-cc-extensions.json` instalado por la persona tapa el banner; ahora indica cómo resolverlo (HCD-103).

### Removed
- `pi-cc-extensions` deja de instalarse: `install` y `update` retiran las versiones que fijó pi-gomemory y su `pi-cc-extensions.json`; si la persona lo instaló desde otra fuente, se conserva con un aviso (HCD-097).

## [v1.39.1] - 2026-12-10

### Fixed
- El selector interactivo de temas (`pi-gomemory-setup theme`) y el asistente visual ya no se cancelan al pulsar las teclas de flecha en macOS ni en Linux. `hasPendingByte` usa `select(2)` en macOS (donde `poll(2)` sobre `/dev/tty` devuelve `POLLNVAL`) y `poll(2)` en Linux con reintento ante `EINTR`. `readKey` lee secuencias completas en un buffer interno, reconoce flechas CSI y SS3 e ignora secuencias de escape desconocidas sin cerrar el selector.

## [v1.39.0] - 2026-12-10

### Added
- Asistente visual interactivo en Go para `install` y `update`, con vista previa en vivo, soporte `/dev/tty` y modo desatendido mediante `--yes` o `--no-wizard` (HCD-096).
- 9 paletas de tema Truecolor con contraste WCAG ≥ 4.5:1 para Pi (`gomemory`, `claude`, `tokyo`, `nord`, `catppuccin`, `rosepine`, `dracula`, `obsidian` y `emerald`), seleccionables desde el asistente o con `pi-gomemory-setup theme` (selector interactivo en vivo sin argumentos, `--list` o `theme <nombre>`).
- 4 Nerd Fonts embebidas en el binario (`JetBrainsMono`, `FiraCode`, `MesloLGS` y `Symbols`) con instalación atómica mediante `pi-gomemory-setup fonts`, comprobación en `doctor` y retirada limpia en `uninstall`.
- Persistencia atómica de preferencias visuales (tema, glifos y fuentes) en `~/.pi-gomemory/ui.json`, incluida en `profile export` e `import`.
- Extensión `extensions/gomemory-glyphs.ts` integrada en `gomemory-status.ts`, `gomemory-sidebar.ts`, `gomemory-tasks.ts` y `gomemory-banner.ts`, con modos `auto`, `nerd` y `unicode` y variable `PI_GOMEMORY_GLYPHS`.

### Changed
- `install` y `update` admiten las banderas `--yes`, `--no-wizard`, `--theme=<paleta>`, `--glyphs=<auto|nerd|unicode>`, `--fonts` y `--no-fonts`.
- `pi-cc-extensions` se fija en `1.0.26`.

## [v1.38.1] - 2026-12-08

### Changed
- `socratica_questions` incorpora el modo por defecto `decision` (`◆ Decisión`) y `gomemory-context.ts` indica usar la ventana interactiva ante cualquier pregunta con opciones en Pi (despliegues, releases, arquitectura, Socrática, `/plan` o `hcd-clarify`).

## [v1.38.0] - 2026-12-08

### Added
- Extensión `gomemory-socratica.ts` con ventana interactiva centrada en Pi para responder preguntas con pestañas (`socratica_questions`) y revisar la propuesta antes de aprobar (`socratica_review`).
- Comandos `/socratica`, `/socratic-q` y `/socratica-hu` que conservan el flujo y la invocación de gomemory.
- Activación de la misma ventana para aclaraciones en `/plan` (`mode='plan'`) y en `hcd-clarify` (`mode='hcd'`, una pregunta a la vez), con respaldo automático en texto cuando no hay TUI.

## [v1.37.0] - 2026-12-06

### Changed
- La primera instalación explica que Anthropic factura por token el uso de Pi con una suscripción de Claude. Si no hay una preferencia explícita, desactiva el aviso de arranque repetitivo. Las actualizaciones y reinstalaciones no cambian esa preferencia. Para reactivar el aviso, usa `/settings` → **Anthropic extra usage**.

## [v1.36.0] - 2026-12-06

### Added
- La portada de Pi muestra la rama Git, la ruta de trabajo y los conteos de skills cargadas, extensiones visibles y servidores MCP habilitados.

### Changed
- El instalador usa `quietStartup: "header"` si no has elegido otro valor. El listado de recursos se oculta sin desactivar nada; `pi-gomemory --verbose` lo vuelve a mostrar.
- La versión de gomemory y el estado de `/plan` pasan al pie. La portada conserva la versión del lanzador.
- `pi-cc-extensions` se fija en `1.0.25`.

### Fixed
- El pie indica el atajo que Pi registra: `Alt+Ctrl+P` en macOS, Windows y WSL; `Alt+P` en Linux, donde `Alt+Ctrl+P` también funciona.

## [v1.35.0] - 2026-12-05

### Added
- Skill `data-intensive-design` para diseñar, revisar y diagnosticar sistemas que almacenan o transforman datos. Viaja embebida y se instala en el repositorio de skills de Pi (HCD-094).
- `doctor` informa de la procedencia de las skills. Recomienda `mem update` si la copia elegida es anterior a una base embebida verificable, o `mem setup-mcp --scope global` si es anterior al `mem` instalado.

### Changed
- Una skill de `mem` solo tiene prioridad si su marca `.gomemory-skill.json` valida el esquema, el nombre y el SHA256 actual. Gana la copia íntegra con mayor versión comparable; sin ninguna se usa la embebida, también en instalaciones antiguas sin marca. Las ediciones de Pi se conservan (HCD-095, gemela de gomemory HCD-079).
- `make skills-embed GOMEMORY_TAG=vX.Y.Z` toma las skills de un único tag de gomemory y rechaza un inventario incompleto antes de copiar. `skills/provenance.json` registra las huellas; la base de esta entrega queda sin versión verificable y no se usa para avisos de versión embebida.

## [v1.34.0] - 2026-12-03

Varias reglas que dependían del agente pasan a comprobarse en el harness: impacto antes de editar, ciclo de `/plan`, revisiones de las skills externas y diagnóstico de otros agentes (HCD-093).

### Added
- Aviso antes de `edit` o `write` cuando en la sesión no hay una exploración de CodeGraph del mismo proyecto que cubra la ruta. No bloquea la edición.
- `/pack <max-tokens> <tarea>`: paquete de contexto bajo demanda con `mem pack build`, validado contra el presupuesto.
- `/tokens` avisa cuando el uso de contexto que reporta Pi supera el 60 % de la ventana del modelo.
- `pi-gomemory-setup profile export` y `profile import`: perfil portable con `theme`, `hideThinkingBlock` y referencias a skills enlazadas, sin copiar archivos ni secretos y sin sobrescribir colisiones.
- `doctor` clasifica el índice de CodeGraph del proyecto (ausente, desfasado, vigente o no verificable) y, por cada agente detectado, separa lo comprobado en disco de lo desconocido.

### Changed
- `impeccable`, `frontend-design` y `playwright-cli` se instalan desde un commit fijado y solo se publican y enlazan si su contenido coincide con el árbol Git del catálogo. Si no coincide, se conserva la copia anterior.
- `/plan` se apaga al abrir otra sesión (`new`, `resume` o `fork`) y conserva su estado con `/reload`.
- Durante `/plan` no se lanza `mem code-refresh`.

### Fixed
- `/plan` activa la guardia antes de empezar a cargar el método.
- El aviso de `pi-antigravity` solo aparece con el paquete npm exacto; un nombre parecido o `agy` en el `PATH` ya no lo disparan.
- Las rutas con alias (`/tmp` y `/private/tmp` en macOS) ya no generan avisos de impacto falsos.

## [v1.33.0] - 2026-12-01

La compresión de contexto de gomemory pasa a `max` por defecto en los proyectos que abres con el launcher.

### Changed
- Al arrancar en un proyecto con `.memory/` en la raíz git, el launcher `pi-gomemory` ejecuta `mem settings --compression-level=max` si el proyecto aún no tiene un nivel elegido. Si ya fijaste uno con `mem settings`, se queda como está, y en carpetas sin `.memory/` no se crea nada. Para desactivarlo, `PI_GOMEMORY_COMPRESSION_DEFAULT=1`; vacía, `0` o `false` lo dejan activo, como `PI_GOMEMORY_NO_UPDATE_CHECK`. Codemode sigue en híbrido por defecto (HCD-091).

## [v1.32.3] - 2026-11-29

`/plan` bloquea también las tools de gomemory que borran datos o equivalen a una modificación.

### Changed
- `/plan` bloquea también las tools de gomemory que borran datos o equivalen a una modificación: `forget_memory`, `index_project`, `review_fix_record` y `judge_memories`, con o sin el prefijo `mcp__gomemory__` y también desde codemode. `save_memory`, el resto de `review_*` y `pack_*` siguen permitidas (HCD-090).

## [v1.32.2] - 2026-11-29

Corrige los hallazgos del ACR sobre v1.32.1. El principal: `/plan` dejaba pasar órdenes que modifican si iban en una segunda línea del comando.

### Fixed
- `/plan` bloquea las órdenes que modifican aunque vayan en una segunda línea del comando (`\n` o `\r`) o entre comillas invertidas. Antes, `echo hola` seguido de `rm -rf ...` en la línea siguiente, `git commit` o `mem hcd close` pasaban sin bloqueo (HCD-089).
- `/plan` bloquea por patrón toda tool MCP de HCD de gomemory (`hcd_*` y `mcp__gomemory__hcd_*`, también desde codemode) salvo `hcd_history`, que solo lee. Antes solo bloqueaba `hcd_rename`, y una tool de HCD nueva habría pasado sin bloqueo (HCD-089).
- `pi-gomemory-setup deps-update` ya no anuncia «al día» cuando no puede leer la versión instalada de un componente: lo marca como estado desconocido y pide `deps-refresh`, en lugar de dar por buena la versión que quedaba en la caché (HCD-089).
- `install` y `update` ya no sustituyen un enlace de `~/.pi-gomemory/skills` que apunte fuera de las carpetas de skills de los agentes. Lo conservan y avisan de la colisión si coincide en nombre con una skill del anfitrión (HCD-089).

## [v1.32.1] - 2026-11-29

Corrige tres hallazgos del ACR sobre v1.32.0. El principal: tras un 429, `/sidebar` seguía consultando la cuota de Codex en cada evento.

### Fixed
- Tras un error de `codex-usage`, incluido un HTTP 429, `/sidebar` espera 5 minutos antes de volver a consultar la cuota de Codex. Antes, abrir el panel, el heartbeat de 30 s y cada `turn_end`, `agent_end` o `model_select` forzaban una consulta nueva a la API de ChatGPT con tu token OAuth, porque el refresco forzado saltaba el backoff de 15 s. Sin error, el refresco forzado de cada turno sigue igual (HCD-088).
- `anthropicOAuthToken` usa `~/.pi/agent` cuando recibe un directorio vacío, como ya hacía el token de Codex (HCD-088).

## [v1.32.0] - 2026-11-29

`/sidebar` deja de hacer peticiones propias a Anthropic con el token OAuth de tu suscripción, Pi avisa qué hacer cuando un proveedor te limita y `pi-cc-extensions` sube a 1.0.24.

### Added
- Aviso ante un HTTP 429 o un error de límite del proveedor (`rate_limit_error`, `RESOURCE_EXHAUSTED`). Pide no reintentar, cambiar de modelo o de proveedor con `/model` y, si se repite, actualizar Pi y sus plugins con `pi-gomemory-setup update`. Sale como mucho una vez por minuto, aunque Pi reintente (HCD-086).

### Changed
- `/sidebar` ya no llama a `api.anthropic.com/api/oauth/usage` al abrirse. El uso del plan sale solo de las cabeceras de las respuestas del modelo, y hasta la primera el bloque indica que se actualizará con la próxima. La consulta de respaldo sigue disponible con `PI_GOMEMORY_ANTHROPIC_USAGE=1` (HCD-086).
- `pi-cc-extensions` 1.0.24 pasa a ser la versión fijada, la última que publica npm, después de validarla con `pins-validate` e instalarla con Pi en un directorio aislado. `uninstall --packages` sigue reconociendo el pin anterior, 1.0.22 (HCD-087).

## [v1.31.0] - 2026-11-26

Esta versión quita dos piezas: el inspector `/tdd` y la integración con Antigravity. La segunda consultaba la API interna de Google con el token OAuth de tu cuenta y un User-Agent copiado del cliente oficial, y Google bloquea o marca las cuentas que hacen eso.

### Removed
- `/tdd`, su panel y la tool `run_test_suite` (`extensions/gomemory-tdd.ts`). El progreso de las tareas HCD sigue en `/tasks`, y `/min` pasa a ser un atajo de `/sidebar min` (HCD-085).
- El plugin `pi-antigravity`. `install` ya no lo instala ni lo fija, y `doctor`, `deps-status` y `pins-validate` dejan de comprobarlo (HCD-085).
- La sección «Google AI Pro Quota» de `/sidebar` y los comandos `pi-gomemory-setup usage`, `quota` y `pi-gomemory usage` (HCD-085).
- `antigravity-prompt-guard.js`, sus pruebas offline y `scripts/antigravity-pin-check.sh`, que probaba contra una cuenta real (HCD-085).

### Changed
- `install` y `update` limpian lo que dejaron versiones anteriores. Quitan de `settings.json` las entradas `npm:pi-antigravity@…` que escribió pi-gomemory (y llaman a `pi remove`) y borran `gomemory-tdd.ts` y `antigravity-prompt-guard.js` si su huella coincide con el manifiesto. Una copia editada o una entrada que añadiste tú se conserva con un aviso (HCD-085).
- `uninstall` retira esas mismas extensiones, y `uninstall --packages` sigue reconociendo los pins antiguos de `pi-antigravity` (HCD-085).

### Actualizar desde v1.30.0
- Ejecuta `pi-gomemory-setup update` y luego `/reload` en Pi.
- `~/.pi/agent/antigravity-accounts.json` no se borra porque es tu sesión de Google. `install` te avisa si existe; bórralo o revoca el acceso desde tu cuenta si ya no lo usas.

## [v1.30.0] - 2026-11-25

### Added
- Skills externas `impeccable` (`pbakaus/impeccable`), `frontend-design` (`anthropics/skills`) y `playwright-cli` (`microsoft/playwright-cli`) desde su fuente oficial en skills.sh. `install` las instala con `npx skills add <fuente> -g -a pi -s <skill> -y` y actualiza las presentes con `npx skills update`; `update` las revisa también cuando pi-gomemory ya está al día, y Pi las revisa en segundo plano al arrancar una vez cada 24 h. Quedan en `~/.agents/skills` y se enlazan en `~/.pi-gomemory/skills`. Las copias manuales o registradas en el lockfile bajo otro repositorio se adoptan desde la fuente oficial. Cada llamada a `npx` tiene un límite de 2 minutos y la pasada completa de 8 minutos; si falla con `--if-due`, la marca de 24 h se limpia para reintentar en el siguiente arranque. Sin `npx`, con `PI_GOMEMORY_SKIP_DEPS` o en modo lite avisa con el comando manual y sigue (HCD-084).
- Subcomando `pi-gomemory-setup skills-update [--if-due]`, comprobación «Skills externas» en `doctor` y comandos de retirada en `uninstall` (que conserva las skills instaladas por el usuario).
- Skill `gitlab-release` embebida junto a las de gomemory (21 skills embebidas).

## [v1.29.3] - 2026-11-25

### Fixed
- `scripts/clean-install-check.sh` deja de exigir `codebase-memory-mcp`, que salió del catálogo en v1.28.0. La prueba `TestHCD083CleanInstallCheckMatchesCatalog` comprueba que el script coincida con `Catalog()` (HCD-083).
- `extensions/gomemory-context.ts` omite `mem code-refresh` al terminar un turno cuando el modo `/plan` está activo, y limpia el estado de error de `mem context` para reintentar en el turno siguiente si hubo un fallo transitorio (HCD-083).
- `Sync` en `pkg/installer/sync.go` comprueba que la clave exista en `byState` antes de indexar `states`, evitando un pánico si el conjunto de sondas llega vacío (HCD-083).
- `InstallAntigravityPlugin` e `InstallCCExtensions` en `pkg/installer/plugin.go` ejecutan `pi install` con `exec.CommandContext` (límite de dos minutos) y entrada estándar cerrada, para no bloquear la instalación ante cuelgues de red (HCD-083).
- `Sync` y `EnsureTools` leen `~/.pi-gomemory/lite.json` con `GetLiteStatus` y devuelven error si el archivo está corrupto o es ilegible, en lugar de asumir modo completo (HCD-083).
- `scripts/build-release.sh` ya no usa `v1.26.1` como versión por defecto; toma la etiqueta exacta del `HEAD` cuando no recibe argumento y rechaza versiones con formato inválido antes de compilar (HCD-083).

## [v1.29.2] - 2026-11-24

### Fixed
- La skill embebida `adversarial-consensus-review` usa finales de línea LF, igual que la versión de gomemory. Antes `pi-gomemory-setup` la instalaba con CRLF. `TestHCD074SkillsSinCR` impide que una skill embebida vuelva a tener retornos de carro (HCD-074).

### Removed
- `constitution.md`: la Constitución Técnica es una plantilla de gomemory para los proyectos que lo usan y no aplica a pi-gomemory.

## [v1.29.1] - 2026-11-24

### Fixed
- `pi-gomemory-setup skills-sync --restore` (`RestoreSkills`) ya no elimina carpetas de skills ni devuelve éxito cuando `pi-gomemory` está desinstalado; falla antes de tocar el disco y pide ejecutar `install`.
- `pi-gomemory-setup doctor` (`RunDoctor`) omite la exigencia de `MCP codegraph` cuando el modo `lite` está activo y lo informa como `INFO` en lugar de marcar `FAIL`.

## [v1.29.0] - 2026-11-24

Pensada para gomemory 2.59.0. Si aún no lo tienes, ejecuta `mem update`.

### Added
- `pi-gomemory-setup skills-sync --check` compara las skills que carga Pi (`~/.pi-gomemory/skills`) con la versión vigente sin escribir nada. Sale con 10 si alguna está desfasada o si una copia editada a mano ya no coincide con la de `mem`.
- `pi-gomemory-setup skills-sync --restore <skill>…` repone skills de gomemory editadas localmente. Se niega si la carpeta tiene otros archivos aparte de `SKILL.md`.
- Pi comprueba las skills al iniciar la sesión y después de un `mem update` lanzado desde Pi. Sincroniza las desfasadas y avisa de que `/reload` las carga; de las editadas solo avisa, con el comando para reponerlas. `PI_GOMEMORY_NO_UPDATE_CHECK=1` también desactiva esta comprobación. (HCD-080)
- `make skills-embed` copia en `skills/` las skills que instaló `mem`, y `TestHCD080EmbeddedSkillsMatchMem` falla si las embebidas se quedan atrás.

### Changed
- En `/tasks`, una tarea `stale` cuenta como progreso mientras la unidad está en `implement`: se ve como ● atenuado y suma en la barra. En `verify` y `close` sigue apareciendo ↻ en amarillo. (HCD-079)
- Las skills `hcd-verify` y `hcd-implement` y el protocolo HCD que recibe el agente siguen a gomemory 2.59.0. Con tareas pendientes no se reverifica nada por caducidad, y al cierre `mem hcd verify --stale` sin comando revalida todas las caducadas. (HCD-079)
- La ayuda del CLI, `/componentes` y la documentación dejan de presentar codebase-memory-mcp como componente instalado. (HCD-081)

### Fixed
- Cuatro tests seguían esperando codebase-memory o 21 skills después de v1.28.0. `TestHCD048H03UninstallMarkerOnFail` se omite al ejecutarse como root, porque ahí `chmod 0500` no impide escribir.

## [v1.28.0] - 2026-11-24

### Removed
- Retirado `codebase-memory-mcp` del catálogo de componentes (`pkg/installer/components.go`), del instalador (`pkg/installer/tools_cbm.go`) y de las skills embebidas (`skills/codebase-memory/`).
- Retiradas las comprobaciones de `codebase-memory` en `doctor`, los avisos de extensiones duplicadas en `exposure.go` y las reglas específicas de `mcp__codebase_memory__*` en `extensions/gomemory-plan.ts`.

### Changed
- `DefaultMCPServers` y `CodemodeMCPServers` registran únicamente `gomemory` y `codegraph` en `~/.pi/agent/mcp.json`. Al ejecutar `install`, `update`, `mcp` o `codemode`, `pi-gomemory` retira automáticamente la entrada heredada de `codebase-memory` si fue creada por el instalador y conserva cualquier definición personalizada del usuario.
- `pi-gomemory-setup deps-install` informa que `codebase-memory-mcp` fue retirado y lista los comandos oficiales de actualización de `pi`, `mem`, `codegraph` y `herdr`.

## [v1.27.0] - 2026-11-24

### Added
- Heartbeat interno no bloqueante en `extensions/gomemory-context.ts` (cooldown de 15 s) que dispara `mem code-refresh` tras `edit`, `write`, `mcp__gomemory__save_memory` y `agent_end` para mantener actualizados el índice interno de gomemory y CodeGraph.
- Pruebas unitarias en `tests/gomemory-tasks.test.mjs` para la prioridad de foco y el renderizado de tareas `stale` y activas en `/tasks`.

### Changed
- El protocolo de impacto en `gomemory-context.ts` y `gomemory-plan.ts` usa `codegraph` (`codegraph_explore`) como grafo único y retira las referencias a `codebase-memory`. El protocolo HCD incluye `mem hcd verify --stale` para revalidar tareas caducadas en una sola llamada.
- En `/tasks`, las llamadas completadas (`done`) se muestran con `✓` en tono `success` en lugar de `dim`, y la tarea activa muestra `· en curso` mientras el agente trabaja.

### Fixed
- `resolveActiveTaskId` en `gomemory-tasks.ts` prioriza tareas `pending`, después `failed`/`red` y por último `stale`/`unverified`. Al editar código de una tarea posterior ya no salta el foco atrás a la primera tarea caducada ni queda en gris la tarea en curso.

## [v1.26.1] - 2026-11-24

### Changed
- `pi-cc-extensions` pasa de 1.0.21 a 1.0.22, la versión que publica npm. Cumple el contrato que pi-gomemory usa de ella y se instala con Pi sin errores. `uninstall --packages` retira también la entrada 1.0.21 que dejaron versiones anteriores. ([HCD-078](hcd/HCD-078-subir-el-pin-de-pi-cc-extensions-a-1-0-2.md))

## [v1.26.0] - 2026-11-24

### Added
- `pi-gomemory-setup sync` instala las herramientas que faltan y actualiza las desactualizadas (`pi`, `mem`, `codegraph`, `codebase-memory-mcp` y `herdr`) con su comando oficial, sin preguntar una por una. Acepta `--yes`, `--json`, `--only=a,b` y `--skip=c`; `pi` y `mem` se tratan siempre. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- Lista numerada en la terminal para elegir qué herramientas opcionales tratar antes de `install` o `sync`. Se lee de `/dev/tty`, así que también aparece con `curl | bash`. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- `herdr` como herramienta opcional: se instala con `https://herdr.dev/install.sh` y se actualiza con `herdr update`. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- Comando `/componentes` en Pi para ver el estado del meta-harness y reconciliar las herramientas marcadas; avisa de reiniciar Pi si se actualizó `pi`. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- `pi-gomemory-setup components --names | --json` lista los componentes y su estado. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))

### Changed
- `install.sh` descarga la última release en lugar de una versión escrita en el script. `PI_GOMEMORY_VERSION` sigue fijando una versión y `PI_GOMEMORY_LATEST_URL` cambia de dónde se resuelve. Al compilar desde el código fuente no consulta la red. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- El primer paso de `install` ejecuta `sync`: ahora también actualiza las herramientas que ya estaban instaladas. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- `update` ejecuta `sync` una sola vez, también cuando pi-gomemory ya está al día, y `deps-update` pasa las herramientas desactualizadas a un único `sync`. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- Antes de instalar `pi` se comprueba Node.js 22.19+ y npm; si faltan, la instalación se detiene y explica cómo instalarlos. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- `doctor` marca una herramienta opcional ausente con `⚠` en vez de `✗`. ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))
- Instalación, `deps-*`, `doctor` y `uninstall` leen los componentes de un único catálogo (`pkg/installer/components.go`). ([HCD-076](hcd/HCD-076-catalogo-unico-de-componentes-con-sync-s.md))

## [v1.25.1] - 2026-11-23

### Fixed
- El launcher `pi-gomemory` trunca `CTX` por bytes (`wc -c` y `LC_ALL=C`) y retrocede sobre bytes de continuación UTF-8 antes de pasar `--append-system-prompt`, evitando partir secuencias multibyte o superar `MAX_ARG_STRLEN` en Linux con contextos largos. ([HCD-075](hcd/HCD-075-corregir-hallazgos-c-001-a-c-004-del-inf.md))
- `doctor` comprueba el error de `os.ReadDir` en `skillDriftItem` y muestra `WARN` cuando `~/.pi-gomemory/skills` falta o no se puede leer. ([HCD-075](hcd/HCD-075-corregir-hallazgos-c-001-a-c-004-del-inf.md))
- Añade `DepsCacheError` para distinguir una caché de dependencias ausente de un `pi-gomemory-deps.json` ilegible o con JSON corrupto. ([HCD-075](hcd/HCD-075-corregir-hallazgos-c-001-a-c-004-del-inf.md))
- `gomemory-plan.ts` envuelve la carga de `gomemory-plan-patterns.json` en `try/catch` y usa un conjunto mínimo de patrones de respaldo si el archivo falta o está dañado. ([HCD-075](hcd/HCD-075-corregir-hallazgos-c-001-a-c-004-del-inf.md))

## [v1.25.0] - 2026-11-23

### Added
- `SyncSkillRepo` toma las 21 skills HCD de la copia instalada por `mem` en el anfitrión (`~/.claude`, `~/.config/opencode`, `~/.codex` o `~/.gemini/config`) antes que el recurso embebido, y recurre al embebido si no hay copia de `mem` ni personalización del usuario. ([HCD-073](hcd/HCD-073-instalar-en-pi-las-skills-de-gomemory-de.md))
- `doctor` comprueba si las skills de Pi coinciden con la copia instalada por `mem` y avisa con `⚠` indicando las que difieren. ([HCD-073](hcd/HCD-073-instalar-en-pi-las-skills-de-gomemory-de.md))

### Changed
- El protocolo de impacto en `gomemory-context.ts` y `gomemory-plan.ts` (`IMPACT_PROTOCOL`) usa `codegraph` como grafo principal y deja `codebase-memory` para huecos de cobertura o trazas que `codegraph` no cubre; la regla de una verificación por llamada Bash pasa al protocolo de Pi en `gomemory-context.ts`. ([HCD-073](hcd/HCD-073-instalar-en-pi-las-skills-de-gomemory-de.md))
- Actualiza en `skills/` las 6 copias embebidas que diferían de `mem` (`hcd`, `hcd-approve`, `hcd-define`, `hcd-verify`, `adversarial-consensus-review` y `defensive-qa-audit`). ([HCD-073](hcd/HCD-073-instalar-en-pi-las-skills-de-gomemory-de.md))

### Fixed
- `hostSkillSources` apunta a `~/.gemini/config/skills`, donde instala `mem`, en lugar de `~/.gemini/skills`. ([HCD-073](hcd/HCD-073-instalar-en-pi-las-skills-de-gomemory-de.md))

## [v1.24.1] - 2026-11-23

### Fixed
- Actualiza las skills embebidas `hcd-implement` y `hcd-verify` para alinearlas con el flujo HCD vigente de `mem`: durante la implementación se verifica solo la tarea actual, sin revalidar tareas anteriores por caducidad tras cada edición ni repetir la misma comprobación fuera y dentro de `mem hcd verify`. Las revalidaciones de evidencia caducada quedan para antes del cierre, sobre código estable. ([HCD-072](hcd/HCD-072-actualizar-skills-hcd-embebidas-para-evi.md))
- Actualiza `TestHCD056SkillsTDD` y añade `TestHCD072EmbeddedScheduling` para validar el contenido embebido y confirmar que `SyncSkillRepo` conserva las skills personalizadas del usuario. ([HCD-072](hcd/HCD-072-actualizar-skills-hcd-embebidas-para-evi.md))

## [v1.24.0] - 2026-11-22

### Changed
- `install` y `update` dejan Pi en codemode híbrido por defecto. El modelo recibe directas solo las tools de uso diario y llega al resto desde `codemode`: en una instalación típica son 27 tools por turno en lugar de unas 80. Quien haya elegido `codemode off` sigue en modo directo. Revierte el valor por defecto de v1.15.4. ([HCD-071](hcd/HCD-071-codemode-hibrido-por-defecto-en-install.md))
- `codemode status`, `codemode on` y `codemode off` describen el nuevo valor por defecto y cómo cambiarlo. ([HCD-071](hcd/HCD-071-codemode-hibrido-por-defecto-en-install.md))

### Fixed
- Con codemode activo, una skill que nombraba una tool no declarada, como `socratica_flow`, podía concluir que no existía y seguir solo en texto. El protocolo que inyecta `gomemory-context.ts` pide ahora buscarla con `searchTools` desde `codemode` antes. ([HCD-071](hcd/HCD-071-codemode-hibrido-por-defecto-en-install.md))

## [v1.23.2] - 2026-11-22

### Added
- `doctor` incluye las comprobaciones «Modo codemode» y «Tools de codebase-memory». ([HCD-070](hcd/HCD-070-exposicion-mcp-duplicada-y-codemode-parc.md))

### Fixed
- `install` y `update` ya no dejan pasar en silencio un `+codemode` que no añadió pi-gomemory cuando los servidores MCP están en directo. En ese estado Pi cargaba todas las tools directas y además `codemode`. Ahora avisan del estado `parcial` y sugieren `codemode on` u `codemode off`, igual que `codemode status`. ([HCD-070](hcd/HCD-070-exposicion-mcp-duplicada-y-codemode-parc.md))
- `install`, `update` y `doctor` detectan la extensión para Pi que genera `codebase-memory-mcp install` (`cbmem.ts`) cuando también está registrado el servidor MCP `codebase-memory`, porque Pi ve sus 17 tools dos veces. Muestran la ruta y cómo quitarla, sin tocar el archivo. ([HCD-070](hcd/HCD-070-exposicion-mcp-duplicada-y-codemode-parc.md))

## [v1.23.1] - 2026-11-21

### Fixed
- Cancelar una ejecución de pruebas en `/tdd` (o cerrar la sesión con una suite en curso) ya no deja la suite ni el estado global bloqueados en `running`; `doRunTestSuite` limpia la suite y la marca como saltada antes de salir. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))
- `go test ./... -skip <patrón>` y `go test -short ./...` ahora se clasifican como ejecuciones parciales en `/tdd` y no suprimen la regresión completa de Watch. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))
- El modo `/plan` bloquea también la tool MCP `hcd_rename` (`mcp__gomemory__hcd_rename`), igual que ya bloqueaba `mem hcd rename` por Bash. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))
- Si cambias de sesión mientras un `refresh` anterior de `/tasks` sigue en vuelo, el refresco pendiente de la nueva sesión ya no se descarta al resolver la llamada vieja. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))
- Los temporales de descarga de `pi-gomemory-setup` usan un bloqueo de archivo del kernel (`.lock` con `flock`), de modo que `RemoveStaleDepsTemps` limpia directorios huérfanos incluso cuando otro proceso vivo reutiliza el mismo PID. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))
- Los directorios de staging (`.pi-gomemory-staging-*`) quedan registrados desde su creación para limpieza por señal y también se barren en `RemoveStaleDepsTemps` si un proceso muere antes de `os.Rename`. ([HCD-069](hcd/HCD-069-corregir-hallazgos-h-01-a-h-06-de-la-aud.md))

## [v1.23.0] - 2026-11-21

### Added
- `Alt+P` activa o desactiva el modo plan sin iniciar un turno. `Ctrl+Alt+P` hace lo mismo en terminales de macOS que no envían Option como Alt. En Windows y WSL solo se registra `Ctrl+Alt+P`, porque Pi ya usa `Alt+P` para volver al modelo anterior. ([HCD-067](hcd/HCD-067-atajo-alt-p-para-el-modo-plan-y-aviso-en.md))
- La cabecera de Pi muestra el estado del modo plan: `◆ MODO PLAN ON · Alt+P` en ámbar o `○ plan off · Alt+P` atenuado. Se actualiza al momento con el atajo o con `/plan`. ([HCD-067](hcd/HCD-067-atajo-alt-p-para-el-modo-plan-y-aviso-en.md))

### Changed
- `/tasks` dibuja la barra de progreso con `━` y `─` en lugar de `▰▱`, que muchas fuentes no incluyen y la terminal pintaba a trozos. La tarea caducada usa `↻` en lugar de `◍`. ([HCD-068](hcd/HCD-068-glifos-de-tasks-legibles-barra-y-tarea-c.md))

### Fixed
- Si aceptabas actualizar al abrir `pi-gomemory`, la cabecera seguía mostrando las versiones anteriores de gomemory y pi-gomemory. El launcher las leía antes de `deps-update`; ahora las lee después.

## [v1.22.0] - 2026-11-21

### Added
- `install` y `theme` activan `hideThinkingBlock: true` por defecto en `~/.pi/agent/settings.json` para que Pi inicie con los bloques de razonamiento colapsados (`Ctrl+T`). Si ya existe una preferencia explícita en el archivo, se respeta sin sobrescribirla. `doctor` incluye el chequeo `Thinking colapsado (Ctrl+T)`.
- `gomemory-status.ts` configura al iniciar sesión un indicador animado en glifos de texto puro (`· • ●`) mediante `setWorkingIndicator` y fija la etiqueta `(thinking...)` con `setHiddenThinkingLabel`, restaurando los valores por defecto en `session_shutdown`. Convive con `pi-cc-extensions` sin interferencias.
- `/plan` inyecta un protocolo de análisis de impacto previo a HCD en `gomemory-plan.ts` (tanto con `mem plan-context` como en el texto de respaldo) que exige consultar `codegraph` y `codebase-memory` y presentar un Mapa de impacto antes del árbol de tareas.
- `gomemory-context.ts` incluye la validación previa de impacto con `codegraph` y `codebase-memory` como regla permanente en todas las sesiones de Pi, esté o no activo `/plan`.

### Changed
- En modo `/plan`, `gomemory-plan.ts` y `gomemory-plan-patterns.json` bloquean las mutaciones de estado HCD (`mem hcd start|clarify|approve|verify|close|cancel|promote|rename`), `codegraph index`, `delete_project`, `manage_adr` en modo escritura (`update`, `set_sections`) e `index_repository` con `persistence: true`. Las consultas de grafos y el refresco del índice externo (`persistence: false`) permanecen permitidos.

### Fixed
- `scripts/clean-install-check.sh` ya no rechaza una compilación local cuando el commit lleva el mismo tag que la versión fijada en `install.sh`; ahora comprueba únicamente si se descargó el tarball de la release.
- En `/tdd`, `finishBashRun` ejecuta siempre `parser.finish(res)` aunque el comando termine con error, cerrando los tests interrumpidos en lugar de dejar el estado global en `running`.
- En `/tasks`, un `refresh` en vuelo que responde después de `session_shutdown` queda descartado por época de sesión y no vuelve a montar el widget ni a reactivar los intervalos de 500 ms y 10 s.
- `/sidebar` y el pie de estado (`gomemory-status.ts`) suman `cacheRead` y `cacheWrite` (con respaldo en `totalTokens`) al calcular el uso de ventana de contexto. En sesiones con prompt caching ya no informan 0% cuando la ventana está ocupada.
- En `/tdd`, ejecutar `go test` sin argumentos de paquete se clasifica como ejecución parcial (`partial: true`) porque solo prueba el paquete actual, evitando que suprima la regresión recursiva `./...` del modo watch.
- Al cerrar una sesión (`session_shutdown`), `/tdd` cancela `watchAbort` y las ejecuciones activas de `/tdd run`, terminando los grupos de procesos detached y limpiando sus timers.
- `depsTempOwnedByLiveProcess` ignora entradas cuyo `.pid` coincide con `os.Getpid()` si el directorio no está en `liveTemps`, permitiendo limpiar temporales huérfanos tras reciclaje de PID.
- `depsTempDir` crea primero el directorio en `.pi-gomemory-staging-*`, propaga cualquier error al escribir `.pid` y lo renombra al prefijo final para cerrar la ventana TOCTOU frente a `RemoveStaleDepsTemps`.
- `uninstall` limpia temporales huérfanos tanto en `PI_GOMEMORY_BIN_DIR` como en el `bin_dir` del manifiesto (deduplicados), sin que el manifiesto anule la variable de entorno.

## [v1.21.1] - 2026-11-20

### Added
- `scripts/antigravity-pin-check.sh` prueba una versión candidata de `pi-antigravity` con la cuenta real (modelos Gemini, Claude, llamadas a `bash` y `google_search`) y comprueba la instalación activa con `--installed`.

### Changed
- Sube el pin fijado de `pi-antigravity` a `0.15.0`, que incluye la corrección upstream de `pi-antigravity#152`, y añade `0.14.0` a `historicPins` para que `uninstall --packages` siga retirando el pin anterior.

### Fixed
- Al recibir `SIGINT` o `SIGTERM` durante la instalación de herramientas, el manejador detiene el grupo o árbol de procesos hijo antes de limpiar temporales y devuelve el código convencional `143` en `SIGTERM`.
- `uninstall` retira los directorios temporales huérfanos (`.pi-gomemory-deps-*`) solo después de comprobar la terminal interactiva y recibir confirmación. Si el usuario cancela o falta `--yes`, no se borra nada.
- `depsTempDir` escribe un archivo `.pid` de forma atómica y `RemoveStaleDepsTemps` omite los temporales cuyo proceso propietario sigue vivo, evitando colisiones entre ejecuciones simultáneas de `install` y `uninstall`.
- `PI_GOMEMORY_BIN_DIR` se normaliza a ruta absoluta en `DefaultOptions`, `depsTempDir` e `installCodebaseMemory`, corrigiendo el fallo por doble resolución cuando se pasa una ruta relativa.
- Cuando vence el plazo de un instalador ejecutado con terminal interactiva (TTY), `runInstaller` termina también sus procesos descendientes.
- `extractExact` acepta tarballs de `codebase-memory-mcp` con entradas de directorio (`./`, `dir/`) y nombres benignos que contengan `..`, manteniendo el bloqueo frente a rutas `..` de traversal y enlaces simbólicos.
- `scripts/clean-install-check.sh` lee la versión fijada directamente desde `install.sh` en lugar de compararla contra una cadena literal.

## [v1.21.0] - 2026-11-20

### Added
- `install` instala `pi`, `mem`, `codegraph` y `codebase-memory-mcp` si no están. Usa el canal oficial de cada uno: `pi.dev/install.sh`, el `scripts/install.sh` de gomemory, el `install.sh` de codegraph y el último release de codebase-memory-mcp verificado contra su `checksums.txt`. Si fallan `pi` o `mem`, la instalación se detiene con el comando manual; si fallan los otros dos, avisa y sigue. Lo que ya tienes no se reinstala.
- `pi-gomemory-setup deps-install codebase-memory-mcp` instala el último release verificado. `deps-update` lo usa en lugar de pedir una descarga manual.
- `PI_GOMEMORY_SKIP_DEPS` omite el paso de herramientas, con la misma regla que `PI_GOMEMORY_NO_UPDATE_CHECK`. En modo lite solo se comprueban `pi` y `mem`.
- `scripts/clean-install-check.sh` hace una instalación real en un HOME temporal y comprueba que las cuatro herramientas responden. Con `--no-node` comprueba el fallo rápido cuando falta Node.js.

### Changed
- El launcher añade `~/.pi/agent/bin` a su `PATH`, que es donde el instalador de Pi deja `pi` si no encuentra otro directorio en el `PATH`. `doctor` busca en los mismos directorios.
- `install.sh` muestra la nota de `PATH` también cuando la instalación falla, termina con el código de `install` y solo lista directorios donde quedó alguna herramienta.
- `uninstall` conserva `pi`, `mem`, `codegraph` y `codebase-memory-mcp` y explica cómo quitar cada una.

### Fixed
- Con `curl … | bash`, `install` y los instaladores que lanza ya no leen el resto de `install.sh` como entrada: reciben `/dev/null`. `update` tampoco pasa su entrada al `install` que relanza.

### Security
- Las descargas del paso solo aceptan HTTPS (también en las redirecciones), exigen HTTP 200 y tienen límite de tamaño. Del `.tar.gz` de codebase-memory-mcp solo se extrae el binario, y se rechaza el archivo entero si trae rutas con `..`, rutas absolutas o enlaces.
- Los scripts de Pi, gomemory y codegraph se ejecutan sin versión fija, igual que sus propias actualizaciones. Está documentado en la guía de instalación.

## [v1.20.0] - 2026-11-20

### Changed
- En `/tasks`, la tarea en curso parpadea alternando `●` y `○` cada medio segundo en lugar de girar (`◐◓◑◒`). Una tarea verificada sigue siendo `●` fijo y en verde.

### Fixed
- `/tasks` se oculta en unos 10 segundos cuando la unidad HCD se cierra o se cancela desde otra sesión de Pi. Antes, las demás sesiones seguían mostrando las tareas hasta su siguiente turno.

## [v1.19.2] - 2026-11-20

### Fixed
- `/tdd` vuelve a recoger las últimas líneas de un Bash de tests cuya salida Pi truncó o que terminó con error. El aviso de truncado y el estado de salida que Pi añade al resultado final desplazaban la reconciliación de v1.19.1.
- `install.sh` borra el binario temporal (`pi-gomemory-setup.tmp.*`) si falla al copiarlo, darle permisos o moverlo a su sitio.

## [v1.19.1] - 2026-11-20

### Fixed
- `/tdd` ya no pierde lo que un Bash de tests imprime después de la última actualización en vivo. Antes, un fallo real podía aparecer como «error de ejecución» y algunos tests quedaban en curso.
- Un `mem hcd verify` encadenado tras otros comandos (`cd sub && mem hcd verify …`) también muestra sus tests en `/tdd`.
- Watch vuelve a comprobar el frontend o Playwright después de un `go test ./...` lanzado por Bash; solo da los cambios por cubiertos si esa era la única suite de tests del proyecto.
- La sugerencia del input no aparece en el turno siguiente cuando la respuesta del motor o del modelo llega tarde, y el fin de turno ya no espera a la petición al modelo.
- Los reintentos que preparan el editor al arrancar la sesión se cancelan al cerrarla.

## [v1.19.0] - 2026-11-20

### Added
- `run_test_suite` acepta `filter` para correr solo los tests de un cambio. Se traduce a `go test -run`, `pytest -k`, `vitest -t`, `playwright -g`, `phpunit --filter`, `mvn -Dtest` y `gradle --tests`, y la suite queda marcada como parcial.
- `/tdd` muestra en vivo los tests que el agente lanza por Bash, incluido `go test -v`, y los de la comprobación de `mem hcd verify`.
- `/tdd` aprovecha el paralelismo que el proyecto ya tenga: `pytest -n auto` con `pytest-xdist` y `paratest` en lugar de `phpunit`.
- `/tasks` tiene barra de progreso en la cabecera y muestra 8 tareas alrededor de la activa. El resto se recorre con la rueda, con `Alt+Shift+↑/↓` o con un clic en `↑/↓ N más`.
- Sugerencia del siguiente comando en el input (`gomemory-suggest.ts`). Con una unidad HCD activa es el siguiente paso del motor; sin ella, una propuesta breve del modelo al acabar el turno. `Tab` la acepta sin enviarla.

### Changed
- Los estados de `/tasks` se dibujan como un círculo que se llena: `○` pendiente, `◐` en curso (gira aunque no haya llamadas), `●` verificada, `◍` caducada y `✗` fallida. Las llamadas usan `├─`/`└─` y el spinner de `/tdd`.
- Una ejecución pedida con `/tdd run` o `run_test_suite` cancela la de watch en vez de esperar a que termine.
- `hcd-tasks` y `hcd-implement` piden una comprobación acotada por tarea, una única regresión completa al final y el rojo en toda tarea con un test automatizable.

### Fixed
- La sugerencia del input no desaparece cuando otra extensión, como pi-cc-extensions, instala su propio editor después.
- Un Bash que ejecuta la suite completa ya no hace que watch la repita al terminar el turno.

### Performance
- La suite de `pkg/installer` baja de unos 100 s a menos de 50 s con `t.Parallel()`, y sigue estable con `-race -shuffle=on -count=3`.

## [v1.18.0] - 2026-11-19

### Added
- Subcomandos explícitos `/plan on`, `/plan off` y `/plan status` en `extensions/gomemory-plan.ts` para activar, desactivar o consultar el modo plan sin iniciar un turno. Se conservan `/plan` (alternar), `/plan run` (desactivar sin ejecutar) y `/plan <petición>`.
- Pruebas unitarias en `tests/gomemory-plan.test.mjs` que cubren el ciclo `on`/`off`/`status`/`run` y la sincronización de estado ante carga asíncrona.

### Fixed
- Evita que una resolución tardía de `mem plan-context` reactive el modo plan o reinyecte la sección `gomemory-plan` después de ejecutar `/plan off`.

### Documentation
- Notas de [v1.18.0](docs/releases/v1.18.0.md), actualización de `README.md`, `docs/usage.md`, `docs/installation.md`, `docs/index.md`, `install.sh` y `scripts/build-release.sh`.

## [v1.17.0] - 2026-11-19

### Added
- `/tasks` muestra un árbol de llamadas por tarea HCD, con estado, duración y un resumen de actividad de la sesión. Puedes abrir o cerrar el detalle y elegir la tarea que recibe las próximas llamadas (HCD-054).
- `/tdd` muestra una fila por tarea de `mem hcd verify` desde que arranca la llamada de Bash. Watch conserva esas filas al actualizar las suites (HCD-053).

### Fixed
- El modo `lite` conserva las definiciones MCP personalizadas y permanece activo al reinstalar, actualizar o cambiar codemode. Un fallo al aplicar el perfil no deja `lite status` desincronizado (HCD-052).
- `/tdd` distingue las invocaciones de prueba de las menciones en texto, y `/tasks` ya no bloquea una llamada por encontrar `mem hcd verify` dentro de un argumento citado (HCD-052).

## [v1.16.0] - 2026-11-19

### Added
- Soporte multi-lenguaje en `extensions/gomemory-tdd.ts` (`detectSuites()` y parsers de salida): **Python** (`pytest` vía `.venv/bin/pytest` o `uv run pytest`, más `ruff` y `mypy`), **PHP** (`phpunit`/`composer test` y `php -l`), **Java** (`mvnw`/`mvn test` y `gradlew`/`gradle test`), **JavaScript/Vitest** (`vitest.config.*`) y checks estáticos de **HTML/CSS/JS** (`htmlhint`, `stylelint`, `eslint`).
- Escucha de ejecuciones `bash` en `extensions/gomemory-tdd.ts`: `tool_result` de comandos de prueba (`pytest`, `vitest`, `npm test`, `go test`, `phpunit`, `mvn`/`gradle test`, `playwright`, `mem hcd verify`) actualiza el `TDDStore` y el panel `/tdd` en vivo.
- Refresco periódico cada 1.5 s en `extensions/gomemory-tasks.ts` mientras hay una llamada `bash` con `mem hcd` en curso (`tool_execution_start` → `tool_execution_end`), además de bloqueo en `tool_call` si una llamada `bash` agrupa múltiples `mem hcd verify` o los envuelve en funciones/bucles.
- Subcomando `pi-gomemory-setup lite [on|off|status]` (`pkg/installer/lite.go`) para dejar solo `gomemory` en `mcp.json` (sin `codegraph` ni `codebase-memory`) y reducir el consumo de RAM cuando corren múltiples sesiones de Pi en entornos acotados.
- Integración temporal de `extensions/antigravity-prompt-guard.js` en `tuiResources` (`pkg/installer/extension.go`) hasta que upstream resuelva [pi-antigravity#152](https://github.com/Rahularya01/pi-antigravity/issues/152) (desactivable por proceso con `ANTIGRAVITY_PROMPT_GUARD=off` y cubierto por `TestEmbeddedAntigravityPromptGuardRegression`).

### Changed
- Regla explícita en `skills/hcd-verify/SKILL.md` para ejecutar un único `mem hcd verify` por llamada `bash` y permitir la entrega de *steering* en Pi entre verificaciones.
- Las versiones predeterminadas de `install.sh` y `scripts/build-release.sh` apuntan a v1.16.0.

### Documentation
- Notas de [v1.16.0](docs/releases/v1.16.0.md), actualización de [Antigravity](docs/antigravity.md), badge, `README.md` e índices de documentación.

## [v1.15.4] - 2026-11-19

### Changed
- `install` y `update` vuelven a dejar los servidores MCP (`gomemory`, `codegraph` y `codebase-memory`) en modo directo (`codemode off`) por defecto (HCD-050).
- Quien quiera trabajar con el perfil híbrido puede activarlo con `pi-gomemory-setup codemode on`; la elección queda guardada en `~/.pi-gomemory/codemode.json` y se respeta en siguientes instalaciones y actualizaciones.
- Al actualizar desde v1.15.0 a v1.15.3 sin una preferencia explícita (`preference == ""`), `install` retira `+codemode` cuando consta que lo añadió `pi-gomemory` en el mismo `settings.json` y restaura los tres servidores a `direct` bajo rollback, evitando dejar configuraciones en estado parcial. Si `+codemode` es propio del usuario o apunta a otro archivo, se conserva sin tocar `defaultTools`.
- Las versiones predeterminadas de `install.sh` y `scripts/build-release.sh` apuntan a v1.15.4.

### Documentation
- Notas de [v1.15.4](docs/releases/v1.15.4.md), enmienda en [ADR-0004](docs/adr/0004-contexto-vivo-y-codemode.md), badge, `README.md` y guías de instalación, uso y arquitectura actualizados.

## [v1.15.3] - 2026-11-19

### Added
- Referencia opt-in del guard de Antigravity y 22 pruebas offline en `tests/antigravity-prompt-guard/`, ejecutadas también desde `TestHCD040PromptGuardRegression`. La suite de Go requiere Node.js para esta comprobación; no consulta Google ni lee credenciales.

### Changed
- Las versiones predeterminadas de `install.sh` y `scripts/build-release.sh` apuntan a v1.15.3. Los pins se mantienen en `pi-antigravity@0.14.0` y `pi-cc-extensions@1.0.21`.

### Documentation
- Diagnóstico del HTTP 429 de Antigravity mediante comparación controlada A/B/A con la misma credencial. OAuth y cuota disponibles no bastaban: el patrón reproducido dependía del contenido o ubicación de las instrucciones de Pi.
- Mitigación local reversible: conserva las instrucciones, pero las mueve a un mensaje de usuario y reduce su prioridad. **No está embebida ni se instala por defecto**; actualizar el binario no la activa y no se garantiza seguridad equivalente frente a inyección de instrucciones.
- Cierre aprobado de HCD-040 tras validar la instalación real, el ciclo de herramientas, la exclusión de otros proveedores, la desactivación y la confirmación visual de la persona. La evidencia de rojo/verde reconstruida queda identificada como nueva, no como evidencia histórica.
- README, badge, guías de instalación/uso/arquitectura, problemas conocidos, guía HTML vigente e índices de releases actualizados; el histórico se conserva.

## [v1.15.2] - 2026-11-18

### Fixed
- `openSidebar` en `gomemory-sidebar.ts` protege contra re-entrancia y aborta si ocurrió `session_shutdown` durante `fetchTitle`, evitando overlays duplicados huérfanos y temporizadores activos en sesiones cerradas.
- `playwrightLineParser.finish` en `gomemory-tdd.ts` registra un fallo de proceso y retorna error cuando `res.code !== 0`, incluso si el reporte JSON previo marcó todos los tests en `passed`.
- `Uninstall` escribe la marca `~/.pi-gomemory/uninstalled` únicamente cuando `counts[ActionFail] == 0`.
- `SanitizeFrontmatter` reemplaza `bufio.Scanner` por `bytes.SplitAfter` para procesar líneas mayores a 64 KiB sin truncamiento silencioso.
- `refresh(ctx)` en `gomemory-tasks.ts` encola actualizaciones cuando `busy` está activo y vuelve a comprobar `visible` antes de `setWidget`.

### Documentation
- Informe de la [auditoría ACR/ADM de v1.15.1](docs/audits/2026-11-18-acr-adm-v1.15.1.md), notas de `v1.15.2` y referencias en `README.md` y `docs/` actualizadas (HCD-048).

## [v1.15.1] - 2026-11-17

### Fixed
- `codemode on`, `install` y `update` restauran `settings.json` y `mcp.json` si fallan a medias; el reintento registra la propiedad de `+codemode`.
- Con `codemode off`, `install` y `update` dejan directos los servidores MCP propios sin tocar `defaultTools`.
- La propiedad de `+codemode` queda ligada al archivo real de `settings.json`; si el destino cambia, o el registro de v1.15.0 no lo identifica, `uninstall` lo conserva con aviso.
- El protocolo heredado se retira de `AGENTS.md` solo después de instalar `gomemory-context.ts`, junto con todas las copias históricas sin marcas. Con marcadores ambiguos, el archivo se conserva completo y se avisa.
- `uninstall` reconoce el perfil híbrido de v1.14.0 y falla, conservándolo, ante un `codemode.json` ilegible o inválido.

### Documentation
- Notas de v1.15.1, referencias de instalación y problemas conocidos actualizadas. El [ACR de v1.15.0](docs/audits/2026-11-17-acr-v1.15.0.md) se publica con sus adjuntos y sin cambios (HCD-047).

## [v1.15.0] - 2026-11-17

### Added
- `gomemory-context.ts` carga `mem context` al iniciar cada sesión de Pi y lo incorpora al prompt. La consulta tiene un timeout de tres segundos y conserva hasta 24 576 bytes de texto UTF-8; si falla, muestra una advertencia y mantiene el bloque de protocolo de Pi.

### Changed
- `install` y `update` activan codemode híbrido por defecto. La elección `codemode off` persiste en `~/.pi-gomemory/codemode.json` y se respeta al reinstalar.
- El perfil híbrido mantiene directas las herramientas de memoria y consulta frecuente, incluidas `search_code`, `get_symbol`, `start_session`, `octopus_route_task` y `judge_memories`. Las demás siguen disponibles desde codemode.
- `/plan` añade su método en una sección del prompt sin sustituir la sección de gomemory.
- `AGENTS.md` deja de recibir el protocolo de pi-gomemory. La instalación retira las variantes históricas publicadas y conserva las instrucciones del usuario, permisos y enlaces.

### Fixed
- `uninstall` reconoce tanto el perfil MCP directo como el híbrido intactos. Retira `+codemode` solo cuando consta que lo añadió pi-gomemory.
- La migración reconoce el protocolo antiguo sin marcadores mediante fixtures históricos, en lugar de compararlo con una versión modificada del texto.
- `doctor` advierte si `AGENTS.md` todavía conserva el protocolo heredado.

### Documentation
- README, referencias de instalación, uso y arquitectura, guía HTML v1.15, problemas conocidos e índices de auditorías y releases actualizados.
- Se conservan los informes ACR/ADM anteriores con sus límites originales. Las incidencias todavía abiertas se detallan en `docs/known-issues.md`; esta entrega no declara una aprobación ACR global.

## [v1.14.0] - 2026-11-17

### Added
- **Subcomando `pi-gomemory-setup codemode <on|off|status>` (HCD-043):** activa o desactiva el modo `codemode` híbrido de Pi desde una sola orden. `on` añade `+codemode` a `defaultTools` en `settings.json` (sandbox QuickJS para paralelizar llamadas y filtrar salidas `>20 KB` antes de entrar al contexto) y configura `gomemory` y `codebase-memory` en `exposure: "codemode"` manteniendo `direct` las herramientas de protocolo y consulta diaria (`get_context`, `get_plan_context`, `search_memories`, `get_memory`, `save_memory`, `save_session_summary`, `end_session`, `search_graph`, `trace_path`, `get_code_snippet`, `check_index_coverage`). `off` retira `+codemode` y restaura `exposure: "direct"`. `install` y `mcp` preservan este estado al regenerar `mcp.json`.
- **Control y validación de paquetes de Pi fijados frente a npm (HCD-039):** añadidos `pins-check`, `pins-validate` (contratos A1, A3 y C1 sobre el tarball de cada candidato) y aviso en `doctor` cuando un pin queda por detrás de npm, integrado como puerta en `scripts/build-release.sh`.

### Changed
- **Actualización de paquetes fijados de Pi (HCD-040):** `pi-antigravity` pasa a `0.14.0` y `pi-cc-extensions` a `1.0.21`, validados con `pins-validate` y probados en Pi real (cuota, sidebar y banner).

### Fixed
- **Cierre de H-02 a H-05 de la ACR/ADM 2026-11-17 (HCD-041):** `uninstall` conserva un enlace simbólico en `pi-cc-extensions.json` sobrevenido tras el plan; `runOutput` en `deps.go` no acepta la salida de un comando fallido como versión; `RunDepsUpdate` no declara al día un estado desconocido con caché ausente; la extracción de candidatos acota el número de entradas y bytes descomprimidos.
- **Cierre de F-01 y F-02 del seguimiento ACR/ADM 2026-11-17 (HCD-042):** `RunDepsUpdate` ya no declara al día versiones no comparables y `uninstall` preserva entradas no regulares o sustituidas tras el plan al retirar cachés y manifiesto.

### Documentation
- Auditorías ACR/ADM del 2026-11-17 y seguimiento en `docs/audits/`; `docs/known-issues.md` actualizado con los hallazgos cerrados.
- `README.md`, `docs/index.md`, `docs/installation.md`, `docs/usage.md`, `docs/releases/v1.14.0.md`, `docs/Guia-PI-GOMEMORY-v1.14.html` e `install.sh` sincronizados con `v1.14.0`.

## [v1.13.8] - 2026-11-17

### Fixed
- **`/tdd` acota la salida que guarda (HCD-038, H-01):** una línea de más de 64 Ki caracteres termina el proceso y la ejecución falla con «Salida rechazada: una línea excede el límite de 64 Ki caracteres». Antes, una línea de 8 MiB sin salto se acumulaba entera en memoria y se conservaba en el diagnóstico. El diagnóstico guarda ahora las últimas 40 líneas, recortadas a 1 Ki caracteres y 64 KiB en total. El check de la unidad HCD activa sigue leyendo el JSON completo de `mem hcd show --json`.
- **La cuota de Antigravity no da por buena una respuesta vacía (HCD-038, H-02):** `usage` y `usage --json` rechazan una respuesta 200 sin límites (`null`, `{}`, grupos vacíos) o con porcentajes fuera de rango, y prueban el endpoint de respaldo, que antes nunca se consultaba. Si ninguno responde con cuotas, terminan con código 1 y el panel lateral muestra el error en vez de quedarse en «Cargando cuota...».
- **«Plan no informado» cuando Google no envía el plan (HCD-038):** antes la etiqueta de respaldo era «Google AI Pro (g1-pro-tier)», aunque la respuesta no dijera nada del plan.

### Documentation
- Auditoría defensiva del 2026-11-17 y su reproductor en `docs/audits/`; problemas conocidos con sus dos hallazgos cerrados.
- Uso, arquitectura y guía HTML describen el límite por línea de `/tdd` y la validación de la cuota.
- Badge, referencias de descarga, guía HTML e instaladores sincronizados con `v1.13.8`.

## [v1.13.7] - 2026-11-14

### Fixed
- **`PI_GOMEMORY_NO_UPDATE_CHECK` tiene el mismo efecto en todos los componentes (HCD-037):** el binario, el launcher y el pie de Pi siguen la misma regla. Vacía, `0` o `false` (sin distinguir mayúsculas ni espacios) dejan la comprobación activa; cualquier otro valor la desactiva. Antes, el launcher y el pie la desactivaban con cualquier valor, incluso `=0` o `=false`, mientras que `check-update` seguía comprobando.
- **`deps-refresh` respeta la variable (HCD-037):** con la comprobación desactivada no consulta la red ni reescribe la caché, y devuelve la última consulta tal como esté. `update` y `deps-update` siguen consultando siempre, porque los pides tú.

### Documentation
- Problemas conocidos sin la nota de semántica pendiente; instalación, uso y README explican qué valores desactivan la comprobación.
- Badge, referencias de descarga, guía HTML e instaladores sincronizados con `v1.13.7`.

## [v1.13.6] - 2026-11-14

### Fixed
- **Las configuraciones de Pi enlazadas con symlinks siguen enlazadas (HCD-036, H-02):** `install`, `update`, `uninstall` y los subcomandos `mcp`, `theme`, `plugin` y `skills-sync` escriben en el archivo de destino de `mcp.json`, `settings.json`, `AGENTS.md` y `pi-cc-extensions.json` cuando son enlaces simbólicos, también relativos o en cadena, y conservan sus bits de permiso. Antes sustituían el enlace por un archivo normal, y el repositorio de dotfiles dejaba de recibir los cambios, incluso al abrir Pi por el `skills-sync` del launcher.
- **Un enlace que no apunta a un archivo se rechaza (HCD-036):** si uno de esos cuatro archivos es un enlace roto, un bucle o un enlace a un directorio, `install` y `plugin` fallan con «el enlace no apunta a un archivo» sin tocar nada. `plugin` lo comprueba antes de ejecutar `pi install`. Antes, un enlace roto se sustituía en silencio por un archivo nuevo casi vacío.
- **`uninstall` nunca borra un enlace de configuración (HCD-036):** retira lo de pi-gomemory en el archivo de destino. Un `AGENTS.md` enlazado que queda vacío se vacía en el destino, y un `pi-cc-extensions.json` enlazado se omite con aviso. Un enlace roto aparece como `[fallido]` en el plan o al aplicar, y conserva el manifiesto. `pi-cc-extensions.json` solo se comprueba con `--packages`.

### Documentation
- Problemas conocidos: H-02 de la auditoría ACR/ADM del 2026-11-14 pasa a corregido. Los cinco hallazgos quedan cerrados.
- Badge, referencias de descarga, guía HTML e instaladores sincronizados con `v1.13.6`.

## [v1.13.5] - 2026-11-14

### Fixed
- **`uninstall` conserva el manifiesto si algo falla (HCD-035, H-01):** la retirada de `~/.pi-gomemory/manifest.json` pasa a ser la última del plan y solo se aplica si ninguna otra acción falló. Si se conserva, la salida lo indica siempre (`[conservar] … — conservado por fallos previos`) y el comando termina con error, así que un reintento todavía encuentra el `BIN_DIR` y las huellas de la instalación. Un archivo que cambió después del plan no cuenta como fallo, y un manifiesto ilegible se retira igualmente. `--dry-run` lo muestra como «se retira si no hay fallos».
- **Cancelar `/tdd` no deja procesos de prueba vivos (HCD-035, H-03):** si la suite se cancela o agota su tiempo, el SIGKILL al grupo de procesos se mantiene aunque el proceso principal ya haya terminado. Antes, un descendiente que ignoraba SIGTERM sobrevivía.
- **`update` reinstala en el `BIN_DIR` de la instalación (HCD-035, H-04):** el `install` que relanza `update` recibe el `bin_dir` del manifiesto, salvo que `PI_GOMEMORY_BIN_DIR` esté definida y no vacía. Antes, desde una shell sin esa variable, se creaba un segundo launcher en `~/.local/bin` y el manifiesto pasaba a apuntar allí. Si el manifiesto existe pero no se puede leer, `update` falla antes de descargar nada.
- **`update` consulta siempre (HCD-035, H-05):** `PI_GOMEMORY_NO_UPDATE_CHECK` ya no hace que `update` diga «ya está al día» sin haber consultado. La variable sigue desactivando las comprobaciones automáticas del launcher, del pie de Pi y de `check-update`.

### Documentation
- Auditoría ACR/ADM del 2026-11-14 con sus reproducciones (`docs/audits/2026-11-14-*`) y problemas conocidos: H-01, H-03, H-04 y H-05 corregidos; H-02 (configuración gestionada con enlaces simbólicos) sigue abierto.
- Badge, referencias de descarga, guía HTML e instaladores sincronizados con `v1.13.5`.

## [v1.13.4] - 2026-11-13

### Fixed
- **`uninstall` no borra lo que cambió después del plan (HCD-034, H-01):** cada retirada comprueba, justo antes de escribir, que el archivo, la skill, el enlace, la entrada de `mcp.json` o `settings.json`, el bloque de `AGENTS.md`, la entrada `packages` (antes de `pi remove`) o `pi-cc-extensions.json` siguen como los examinó el plan. Lo que cambió se conserva y aparece como `[omitir] … — cambió después del plan`; lo que desapareció, como `[omitir] … — ya no existe`. El mensaje final indica cuántos elementos se conservaron por cambio.
- **`uninstall` no anuncia éxito si no pudo leer algo (HCD-034, H-02):** solo la ausencia de un recurso es inocua. Cualquier otro error al inspeccionar o al releer da `[fallido]` y el comando termina con error, en lugar de mostrar «No queda nada que retirar». Un launcher ilegible en una carpeta que no respalda la instalación se omite e informa, aunque no quede nada que retirar.
- **`update` no instala un ejecutable incompleto (HCD-034, H-03):** `extractBinary` rechaza un ejecutable vacío, mayor de 200 MiB o truncado; el binario instalado no cambia.

### Documentation
- Auditoría defensiva del 2026-11-13 con su reproducción (`docs/audits/2026-11-13-adm-repro.sh`) y problemas conocidos con H-01, H-02 y H-03 corregidos.
- Badge, referencias de descarga, guía HTML e instaladores sincronizados con `v1.13.4`.

## [v1.13.3] - 2026-11-13

### Fixed
- **Timeout propio en `httpJSON` (HCD-033, C-002):** la consulta de versiones en npm usa un cliente HTTP con límite de 20 s en lugar de `http.DefaultClient`, de modo que no depende de que quien llama pase un plazo.

### Changed
- **`-race` al empaquetar (HCD-033, C-003):** `scripts/build-release.sh` ejecuta `go test -race ./...` antes de compilar los binarios.

### Documentation
- Problemas conocidos marca C-002 y C-003 como corregidos: los cuatro hallazgos de la auditoría ACR/ADM de v1.12.1 quedan cerrados.
- Badge, referencias de descarga e instaladores sincronizados con `v1.13.3`.

## [v1.13.2] - 2026-11-13

### Security
- **Permisos de `AGENTS.md` (HCD-032, C-001):** `install`, `update` y `uninstall` reescribían `~/.pi/agent/AGENTS.md` con modo `0644` fijo y ampliaban el acceso de un archivo restringido a `0600`. Ahora conservan el modo existente; uno nuevo se crea con `0644`. Si no se puede leer el modo, el archivo no se modifica.

### Documentation
- Problemas conocidos marca C-001 como corregido; README, instalación y arquitectura retiran la mitigación `chmod 600`.
- Badge, referencias de descarga e instaladores sincronizados con `v1.13.2`.

## [v1.13.1] - 2026-11-13

### Fixed
- **Releases nuevas anunciadas con hasta un día de retraso (HCD-031):** la comprobación de versiones del launcher y del pie de Pi reutilizaba su caché durante 24 h, así que una release publicada poco después de la última consulta no se anunciaba hasta el día siguiente. Ahora vuelve a la red como mucho una vez por hora (`depsCacheTTL`).

### Documentation
- La entrada de v1.13.0 afirmaba que una release nueva se anunciaba «en la misma apertura». Solo era cierto si la última consulta tenía más de 24 h; desde esta versión el retraso máximo es de una hora. README, uso, instalación, guía HTML v1.13, notas de v1.13.0 y problemas conocidos describen el comportamiento real.
- Badge, referencias de descarga e instaladores sincronizados con `v1.13.1`.

## [v1.13.0] - 2026-11-13

### Added
- **Aviso de actualizaciones en el pie de Pi (HCD-029):** `↑ actualizaciones disponibles` aparece en el extremo derecho del pie de gomemory cuando `pi-gomemory-setup deps-status` sale con 10. Al iniciar la sesión consulta, refresca en segundo plano y vuelve a consultar, así que una release nueva se anuncia en la misma apertura sin retrasar el arranque. Con `/tokens` apagado, el aviso se publica en el pie por defecto de Pi. Respeta `PI_GOMEMORY_NO_UPDATE_CHECK`.

### Fixed
- **Avisos de versiones ya instaladas (HCD-029):** `deps-status` y la pregunta del launcher comparaban con la versión guardada en la caché. Tras actualizar por otra vía seguían anunciando versiones ya instaladas. Ahora la versión instalada se relee de cada componente (límite de 3 s); si no se puede leer, se conserva la de la caché.
- **`uninstall` con otro `HOME` borraba el launcher real (HCD-030, C-004):** la búsqueda junto a `pi-gomemory-setup` ya no retira un launcher fuera de `HOME` sin respaldo del manifiesto ni de `PI_GOMEMORY_BIN_DIR`: se lista como `[omitir]` con su motivo.

### Documentation
- README, uso, instalación, arquitectura, índice, guía HTML v1.13 y notas de versión describen el aviso en el pie y el nuevo alcance de `uninstall`.
- Problemas conocidos recoge la auditoría ACR/ADM de v1.12.1 (`docs/audits/2026-11-13-acr-adm-v1.12.1.md`): C-004 corregido; C-001 (`AGENTS.md` reescrito con `0644`, también en `install`), C-002 y C-003 siguen abiertos.
- Badge, referencias de descarga e instaladores sincronizados con `v1.13.0`.

## [v1.12.1] - 2026-11-13

### Fixed
- **Permisos de configuración JSON (HCD-027, C-002):** reescribir `mcp.json` y otros JSON conserva el modo existente; los archivos nuevos se crean con `0600` y, ante un error de escritura, el original queda intacto y sin temporales residuales.
- **Limpieza de skills legacy (HCD-027, C-001):** solo se retiran copias gestionadas intactas que contienen únicamente `SKILL.md` y su marca; scripts, notas y subdirectorios añadidos conservan sus bytes.
- **Terminación del ejecutor TDD (HCD-027, C-003):** timeout y aborto son causas explícitas no exitosas, aunque el proceso salga con 0 tras SIGTERM. Se termina el grupo de procesos propio (SIGTERM y luego SIGKILL) y la siguiente ejecución en cola arranca a tiempo.
- **Resultados Go interrumpidos (HCD-027, C-005):** las pruebas Go pendientes al terminar el proceso quedan como fallidas con diagnóstico; ninguna queda en `running`.
- **Resultados Playwright (HCD-027, C-004 y C-006):** cada prueba se identifica por proyecto y ubicación, y su estado final sale del informe JSON oficial. Una salida parcial o interrumpida ya no aparece como aprobada. Las pruebas recuperadas en un reintento se cuentan como `flaky`, aparte, y un fallo definitivo prevalece.
- **Bucle de `/tdd watch`:** el modo watch se ejecutaba en cada `turn_end`, que Pi espera en cada turno, así que la suite completa corría entre tool calls y bloqueaba al agente. Ahora corre una sola vez cuando el agente termina (`agent_settled`), solo si hubo `edit`, `write` o `bash`, y sin bloquear. Si el agente ya ejecutó `run_test_suite all` tras su último cambio, no se repite.

### Changed
- La prueba de integración con Playwright real es opcional: sin `PLAYWRIGHT_TEST_CLI` se omite con su motivo, en lugar de dejar `/tdd`, `go test ./...` y CI en rojo. Con la variable apuntando a una ruta inexistente sigue fallando.

### Documentation
- Problemas conocidos, guía HTML, uso, instalación y arquitectura reflejan el cierre de HCD-027 y el nuevo disparador del modo watch. Matriz de verificación e informes de dos revisores independientes en `docs/audits/`.
- Badge, referencias de descarga e instaladores sincronizados con `v1.12.1`.

## [v1.12.0] - 2026-11-12

### Added
- **Cuota de OpenAI Codex (HCD-026):** `/sidebar` muestra «▼ Codex Quota» cuando Codex es el proveedor activo, con porcentaje restante, barras y tiempo hasta el reinicio de las ventanas primaria y secundaria.
- **`pi-gomemory-setup codex-usage`:** devuelve el plan y los límites en JSON con porcentaje usado. Usa la sesión OAuth `openai-codex` de Pi y el endpoint `wham/usage`; no renueva tokens. Rechaza errores HTTP, respuestas ilegibles, ventanas ausentes y cuerpos mayores que 1 MiB.

### Documentation
- Referencia CLI y guías de uso, instalación y arquitectura actualizadas; guía HTML v1.12, notas de versión y documento de problemas conocidos.
- Badge, referencias de descarga e instaladores sincronizados con `v1.12.0`; distribución para macOS y Linux en amd64 y arm64 con `SHA256SUMS`.

### Known Issues
- **HCD-027 permanece pendiente de aprobación e implementación:** esta versión no corrige sus seis hallazgos sobre permisos MCP, archivos añadidos a skills legacy y resultados/terminación TDD. La política `flaky` acordada para esa unidad tampoco está implementada. Véase `docs/known-issues.md`.

## [v1.11.1] - 2026-11-11

### Fixed
- **Límites de Anthropic sin sondeo ni HTTP 429 (HCD-024):** el bloque «▼ Anthropic · plan» del sidebar ahora obtiene la utilización y tiempos de reinicio de la sesión (5 h) y de la semana directamente a partir de las cabeceras `anthropic-ratelimit-unified-*` que Anthropic envía en cada respuesta del modelo (`after_provider_response`), de forma pasiva e instantánea. Se eliminó el sondeo recurrente cada 30 s y en cada turno que saturaba el endpoint `/api/oauth/usage` con errores 429. El comando `anthropic-usage` actúa ahora solo como respaldo de una única consulta al abrir el panel si aún no hay lecturas previas, con tiempo de reintento acotado.
- **Banner ASCII predeterminado:** restaurado el banner ASCII en color de alta resolución como predeterminado en Pi, eliminando la dependencia de secuencias gráficas en el arranque.

### Documentation
- **Guía del harness pi-gomemory (`docs/Guia-PI-GOMEMORY-v1.11.html`):** guía integral en formato HTML interactivo que abarca arquitectura, instalación, herramientas MCP, extensiones TUI, flujo HCD y casos de uso de punta a punta.
- Actualizados badges, referencias de versión e instaladores a `v1.11.1`.

## [v1.11.0] - 2026-11-11

### Added
- **Límites del plan de Anthropic en `/sidebar` (HCD-023):** con Pi conectado a Anthropic por OAuth (Claude Pro/Max), el bloque «▼ Anthropic · plan» muestra el porcentaje usado de la sesión (ventana de 5 h) y de la semana, con el tiempo hasta cada reinicio y una barra que cambia a amarillo al 50 % y a rojo al 80 %. Si Anthropic envía límites semanales por modelo (Opus, Sonnet), también aparecen. Se actualiza al abrir el panel, en cada turno y cada 30 s.
- **Comando `pi-gomemory-setup anthropic-usage`:** devuelve esos límites en JSON. Usa el token OAuth que Pi guarda en `~/.pi/agent/auth.json` y consulta la API de uso de Anthropic, la misma que usan claude.ai y el `/usage` de Claude Code. No renueva el token, porque eso lo hace Pi.

### Changed
- Los errores del bloque de Anthropic se muestran completos en varias líneas en lugar de recortarse, para no perder la parte accionable («abre pi para renovarlo», «ejecuta pi-gomemory-setup update»).

### Security
- `anthropic-usage` lee como máximo 1 MiB de respuesta y sus errores nunca incluyen el token. Sin sesión OAuth, con el token caducado, ante una respuesta distinta de HTTP 200 o sin límites, devuelve un error explícito y nunca cifras viejas o inventadas.

### Documentation
- Bloque de Anthropic en `docs/usage.md`, comando `anthropic-usage` en el README y referencias de versión, badge, instalador y script de build actualizados a `v1.11.0`.

## [v1.10.1] - 2026-11-11

### Fixed
- **`/min` alterna ambos paneles (HCD-022):** antes solo minimizaba el sidebar aunque su descripción hablaba de «los paneles». Ahora, si alguno de `/sidebar` o `/tdd` está expandido, minimiza los dos; si los dos están minimizados, los restaura.
- **`/tdd report` muestra el informe:** antes construía el texto pero solo notificaba «Reporte generado». Ahora publica en el chat el informe de la última ejecución, con el resultado por suite y cada fallo con mensaje, archivo:línea, paso, diagnóstico y sugerencia. Queda también en el contexto del modelo, sin iniciar un turno, para pedir la corrección sin volver a ejecutar. Sin ejecución previa, indica que se use `/tdd run`.
- **Barra inferior sin emoji:** `⚡` (lecturas de caché) pasa a `↺` y `[🧠 nivel]` a `[thinking nivel]`, con el mismo criterio de glifos de texto que los paneles.

### Documentation
- `/min` y `/tdd report` descritos en `docs/usage.md` y en la tabla de comandos del README; referencias de versión, badge, instalador y script de build actualizados a `v1.10.1`.

## [v1.10.0] - 2026-11-11

### Added
- **Ejecución real en `/tdd` (HCD-020):** las suites se detectan según el proyecto abierto (`go.mod` → `go test -json ./...` y `go vet ./...`; `package.json` con script `test` → `npm test`; `tsconfig.json` → `npx tsc --noEmit`; `playwright.config.*` → `npx playwright test --reporter=line`). Lo que no aplica, o cuya herramienta falta, aparece como «omitida» con su motivo.
- **Recorrido en vivo:** los procesos se lanzan con `spawn` (sin shell) y la salida se procesa línea a línea, así que el panel avanza test a test mientras corren, con la duración real de cada uno.
- **Detalle de cada fallo:** mensaje real, `archivo:línea`, paso fallido de Playwright (`› título › paso`) y un resumen `Expected · Received`, además del diagnóstico.
- **Bucle con el agente:** `run_test_suite` devuelve cada fallo con su suite, test, mensaje, ubicación, paso, diagnóstico y sugerencia, y envía avances mientras corre.
- **Clic para minimizar y expandir (HCD-019):** clic en `[−]` o `[+]` en la cabecera de `/sidebar` y `/tdd` (modo `fullscreen` de Pi).
- **Referencia de comandos** en el README: comandos del CLI que faltaban (`check-update`, `deps-refresh`, `claude-usage`, `uninstall`) y una tabla de los comandos dentro de Pi.

### Changed
- **Panel `/tdd`:** muestra solo las suites habilitadas y, dentro de cada una, los tests en curso y los fallidos; los aprobados se resumen en un conteo y las omitidas se agrupan al final. Sin emoji: el test en curso usa el spinner braille de pi-tui y el resto, `✓ ✗ ○ –`.
- **Paneles apilados:** `/tdd` se coloca debajo de `/sidebar`, en la misma columna, y se reubica cuando el sidebar cambia de altura.
- **Modo minimizado:** ocupa una sola fila, sin el relleno de 26 filas en blanco que tapaba la conversación.
- **Modo watch:** varios turnos durante una ejecución se agrupan en una sola ejecución pendiente, y `/tdd run` avisa cuando queda en cola.

### Fixed
- **Clic sin efecto:** pi-tui entrega un clic como `press → release → click` y los paneles alternaban en `press` y en `click`, así que se minimizaban y restauraban en el mismo gesto. Ahora solo alterna el `click`.
- **Resultados falsos en `/tdd`:** Playwright se marcaba como aprobado sin ejecutar nada; Frontend fallaba siempre porque `node --check` no admite TypeScript; Data fallaba sin unidad HCD activa. Hallazgos C-001 y C-002 de la auditoría v1.9.0.
- **Rutas fijas:** `/tdd` ya no asume `./pkg/installer` y funciona en cualquier repositorio Go (C-006).
- **`[−]` oculto con títulos largos:** el título del sidebar se recorta reservando el espacio del control (C-004).
- **Diagnóstico de errores de sintaxis:** «unexpected token» ya no se clasifica como discrepancia de contrato.

### Security
- **`fetchQuota` limitado a 1 MiB:** una respuesta mayor se rechaza con un error explícito, en lugar de cargarse entera en memoria (C-005).

### Documentation
- Guía de `/tdd` y `/sidebar` en `docs/usage.md`, arquitectura de `gomemory-tdd.ts` en `docs/architecture.md`, informe de la auditoría ACR/ADM v1.9.0 en `docs/audits/`, y referencias de versión, badge, instalador y script de build actualizados a `v1.10.0`.

## [v1.9.0] - 2026-11-11

### Added
- **Inspector de pruebas en tiempo real (`/tdd`):** Nueva extensión `gomemory-tdd.ts` con visualizador reactivo TDD Live Inspector: soporte multi-suite (Backend con `go test -json`, Frontend con chequeo sintáctico TypeScript, Playwright E2E, CI estático con `go vet`, y Data & Graph con estado HCD y memoria), seguimiento de latencia y porcentaje de aprobación, y diagnóstico heurístico de fallos (`code_defect`, `selector_or_timeout`, `env_or_service`).
- **Tool `run_test_suite`:** Herramienta directa registrada en Pi para que el modelo o subagentes invoquen suites de pruebas de forma programática y reciban resultados estructurados.
- **Modo minimizado y comando `/min`:** Subcomando `/sidebar min` (y alias `/sidebar m`, `/sidebar -`) y `/tdd min` (alias `/tdd m`, `/tdd -`), además del comando global `/min` para compactar o restaurar ambos paneles a una sola fila enmarcada (`[ HCD · ... [+] ]` y `[ TDD · ... [+] ]`).
- **Apilamiento vertical sin colisión:** El overlay de TDD minimizado se posiciona con margen vertical coordinado debajo del sidebar para convivir simultáneamente en la esquina superior derecha sin solapamiento visual.
- **Registro de distribución:** Inclusión de `extensions/gomemory-tdd.ts` en `pkg/installer/extension.go` para empaquetado embebido y despliegue automático.

### Fixed
- **Crash en `/reload` por stale `ctx`:** Limpieza estricta de temporizadores activos (`setInterval`) y cierre de overlays en el evento `session_shutdown`, evitando excepciones no capturadas al acceder a propiedades de `ctx` invalidado tras recargas o cambios de sesión.
- **Acceso defensivo a contexto de Pi:** Protección con `try/catch` y fallbacks garantizados (`process.env.PI_PROVIDER`, `process.env.PI_MODEL`, `process.cwd()`) en todas las lecturas de propiedades dinámicas de `ctx` (`ctx.model`, `ctx.cwd`, `ctx.sessionManager`).
- **Limpieza de buffer residual al minimizar:** Sobreescritura completa con espacios en blanco en las filas inferiores del overlay para que el compositor diferencial de la terminal borre de inmediato los restos del panel expandido.
- **Eliminado widget superior fijo:** Retirado el widget estático en la cabecera para no ocupar espacio permanente sobre el editor.

### Documentation
- Actualización de badges de versión, instalador, documentación de instalación (`docs/installation.md`), guía de uso (`docs/usage.md`) y scripts de compilación a `v1.9.0`.

## [v1.8.1] - 2026-11-11

### Added
- Detección integral de proveedores activos (`detectProvider`) cubriendo Antigravity/Agy (`Google AI Pro`), Claude Code, OpenCode, Codex y OpenAI, combinando `ctx.model` con fallback a variables de entorno del harness (`PI_PROVIDER`, `PI_MODEL`).
- Tarjeta de conexión y estado (heartbeat en vivo) para proveedores activos no-Antigravity en el panel lateral `/sidebar`.

### Changed
- Sincronización del heartbeat periódico del panel (`autoRefreshTimer` a 30 s) con refresco forzado en cada tick para mantener actualizados los porcentajes y tiempos de reinicio sin descarte por TTL.
- Ajuste del TTL de cuota (`QUOTA_TTL_MS`) y telemetría a 30 s con backoff de 15 s ante fallos.

### Fixed
- **Refresco por turnos en sidebar (HCD-017):** Suscripción al ciclo de vida `turn_end` y actualización forzada en `agent_end` para que cada turno consumido refresque inmediatamente las cuotas y métricas sin quedar bloqueado por TTL.
- **Cierre formal HCD-016:** Verificación y registro formal de cierre de las 8 tareas de auditoría ACR/ADM followup en el motor HCD y en memoria persistente.

### Documentation
- Actualización de badges de versión, instalador y referencias documentales de instalación a `v1.8.1`.

## [v1.8.0] - 2026-11-11

### Added
- Integración en el panel lateral (`/sidebar`) de cuotas de Antigravity (Google AI Pro) con barras continuas Unicode (`████░░░░`), porcentajes restantes y tiempos de reinicio.
- Telemetría agregada de Claude Code en el panel lateral (`/sidebar`) y comando CLI `claude-usage` (`--json`), calculando consumo de hoy, semana y total acumulado con porcentaje de ahorro de lectura en caché a partir de `~/.claude/token-usage-cache.json`.
- Comando CLI `usage --json` para consumir la cuota de Antigravity estructurada.
- Enmienda en `constitution.md` formalizando los 5 principios de diseño SOLID (SRP, OCP, LSP, ISP, DIP).
- Timer periódico en background (30 s) dentro de `gomemory-sidebar.ts` para refrescar métricas automáticamente mientras el sidebar está visible.

### Changed
- Endpoints de consulta de cuota de Antigravity actualizados al servicio oficial de Google Cloud Code PA (`daily-cloudcode-pa.googleapis.com`) con User-Agent de Antigravity CLI 1.4.0.
- `RefreshDeps` en `deps.go` respeta un TTL de 24 horas sobre la caché de dependencias para evitar consultas de red innecesarias en cada arranque del launcher.
- El lanzador `pi-gomemory` (`harness.go`) trunca el contexto inyectado de gomemory a 64 KiB para no desbordar los límites del kernel de Linux.

### Fixed
- **Integridad de datos (H-01):** `pruneLegacyPiSkills` en `hostskills.go` no elimina carpetas de skills si contienen archivos o scripts adicionales del usuario además de `SKILL.md`.
- **Desinstalador (H-02):** `pi-gomemory-setup uninstall` y `--dry-run` devuelven código de error si existen acciones fallidas (`ActionFail`), aun cuando `Pending()` sea 0.
- **Diagnóstico (H-03):** `pi-gomemory-setup doctor` invoca `pi mcp list` con timeout de 10 segundos y emite advertencia `[WARN]` si la consulta falla o el JSON es ilegible.
- **Guardarraíl Modo Plan (H-04):** `gomemory-plan-patterns.json` bloquea evasiones de comandos mediante intérpretes (`bash -c`, `sh -c`, `zsh -c`, `python -c`, `node -e`, `perl -e`, `ruby -e`) y herramientas mutables (`make`, `xargs`, `env`, `find -delete/-exec`, `dd of=`, `git apply/clean/pull`, `patch`, `curl -o`, `wget -O`, `install`, `rsync`, `unlink`, `go build -o`).
- **Telemetría Claude Code (H-05, H-06):** Fechas comparadas en zona horaria local mediante parseo RFC3339 y ordenamiento determinista de claves de caché para evitar variaciones en el ranking de proyectos.
- **Sidebar (H-08):** Saneamiento de mensajes de error de stderr en JSON, guarda contra llamadas concurrentes (`inflight`), backoff ante fallos y validación defensiva de la estructura de cuota.
- **Sincronización y paquetes (H-09):** `SyncSkillRepo` solo elimina symlinks huérfanos cuyo destino apunte a fuentes del host, conservando enlaces personalizados del usuario; `planPackages` invoca `pi remove` con timeout y propaga errores.

### Documentation
- Actualiza badges de versión y referencias documentales de instalación y uso a `v1.8.0`.

## [v1.7.4] - 2026-11-11

### Documentation
- Agrega el comando `skills-sync` a la lista de comandos CLI en `README.md`, `docs/usage.md` y a la ayuda interactiva del binario instalador (`main.go`).
- Actualiza badges de versión y referencias documentales de instalación a `v1.7.4`.

## [v1.7.3] - 2026-11-11

### Fixed
- `pruneLegacyPiSkills` retira de `~/.pi/agent/skills` las copias heredadas de versiones previas que no tenían la marca `.pi-gomemory` cuando su contenido coincide con el del repositorio central. Esto erradica por completo los avisos `[Skill warnings] collision` al iniciar Pi.

### Documentation
- Actualiza badges de versión y referencias documentales de instalación a `v1.7.3`.

## [v1.7.2] - 2026-11-11

### Documentation
- Documenta en `docs/usage.md` el mecanismo de supresión y saneamiento de advertencias (warnings) de Pi Coding Agent implementado en el instalador: resolución previa de colisiones de skills vía repositorio centralizado `~/.pi-gomemory/skills`, saneamiento de YAML frontmatter en `SKILL.md` (`SanitizeFrontmatter`), y normalización de dependencias de host (`peerDependencies` en `pi-antigravity`).
- Actualiza badges de versión y referencias documentales de instalación a `v1.7.2`.

## [v1.7.1] - 2026-11-11

### Fixed
- El banner de gomemory vuelve a verse tras `install` o `update` en cualquier sistema. El instalador ahora impone `showStartupHeader: false` en `~/.pi/agent/pi-cc-extensions.json`; antes solo añadía claves ausentes y una configuración previa con `true` dejaba la cabecera de pi-cc-extensions encima del banner. El resto de preferencias de pi-cc-extensions se conserva.

### Added
- `pi-gomemory-setup doctor` incluye la comprobación «Banner gomemory», que avisa si la cabecera de pi-cc-extensions está tapando el banner.

## [v1.7.0] - 2026-11-11

### Added
- `pi-gomemory-setup uninstall` retira solo lo que instaló pi-gomemory, comprobado con un manifiesto SHA256 que escribe cada `install`. Opciones `--dry-run`, `--verbose` (con log en `~/.pi-gomemory/uninstall.log`), `--yes`, `--packages` y `--self`. Conserva la memoria de gomemory y `doctor` informa «pi-gomemory no instalado».

### Changed
- El panel lateral (`/sidebar`) muestra los servidores MCP declarados en `mcp.json` como `Configured` y ya no afirma una conexión que no comprueba; sin `mcp.json` válido la lista queda vacía.
- codebase-memory-mcp ya no se actualiza automáticamente: `deps-status` y `deps-update` indican la URL del release para actualizarlo a mano.

### Fixed
- `deps-update` ya no dice «Dependencias actualizadas» cuando quedan componentes manuales pendientes.
- `extractBinary` y `lookupChecksum` leen los datos sin copiarlos a texto.

### Security
- Se elimina la ejecución de `curl | bash` sin verificar al actualizar codebase-memory-mcp.
- `deps-update` ejecuta los comandos definidos en el binario y no los guardados en la caché `pi-gomemory-deps.json`.
- `splash_review` rechaza documentos fuera del repositorio, incluidos `..`, rutas absolutas y enlaces simbólicos.
- El modo plan bloquea la herramienta `powershell`.
- El instalador escribe extensiones, tema, launcher, `AGENTS.md`, skills y cachés de forma atómica.
- Informe completo en `docs/audits/2026-11-11-acr-adm-review.md`; queda como riesgo pendiente que las herramientas de la sesión Splash aceptan rutas absolutas.

## [v1.6.3] - 2026-11-11

### Changed
- Nueva identidad visual: logotipo de pi-gomemory en SVG y WebP con variantes clara y oscura, más icono en SVG y PNG (`assets/`). El README usa los SVG según el tema del sistema.

## [v1.6.2] - 2026-11-11

### Changed
- El banner identifica el enfoque HCD: la línea de versiones pasa a `HCD · pi - gomemory  vX.Y.Z · gomemory vX.Y.Z` y debajo aparece `HCD · Harness Continual Development`.
- El título del panel lateral (`/sidebar`) empieza por `HCD ·`.

## [v1.6.1] - 2026-11-11

### Fixed
- El panel lateral (`/sidebar`) ya no captura el teclado: flota sin quitar el foco al editor, se oculta con `/sidebar` y refresca tokens y coste al terminar cada respuesta.
- El banner y el panel lateral muestran la versión instalada aunque Pi se lance con `pi` en lugar del launcher `pi-gomemory`: si faltan las variables de entorno, la consultan con `pi-gomemory-setup version` y `mem --version`.

## [v1.6.0] - 2026-11-11

### Added
- Panel lateral de estado inspirado en OpenCode para Pi (`gomemory-sidebar.ts`): overlay interactivo en la esquina superior derecha (`anchor: "top-right"`, 36 columnas, responsive $\ge 100$ columnas) que consolida la sesión/HCD activo, métricas de contexto en tiempo real (tokens usados, porcentaje de ventana y gasto acumulado en USD) y lista de servidores MCP (`codebase-memory-mcp`, `codegraph`, `context7`, `gomemory`) con estado de conexión. Se activa y desactiva con el comando `/sidebar`.

## [v1.5.1] - 2026-11-11

### Added
- Registro de decisiones de arquitectura en `docs/adr/` (repositorio central de skills, extensiones TUI de HCD y orquestación de dependencias).

### Fixed
- `pi-gomemory-setup update`, `check-update` y la comprobación de dependencias ya no fallan con HTTP 403 cuando se agota el límite de la API de GitHub (60 consultas por hora y por IP). La última versión de pi-gomemory y de `codebase-memory-mcp` se lee de la redirección de `github.com/<repo>/releases/latest`, sin token.

## [v1.5.0] - 2026-11-11

### Added
- El banner de inicio muestra, junto a la versión de pi-gomemory, la de gomemory instalada (`pi - gomemory  v1.5.0 · gomemory v2.54.1`). El launcher la lee de `mem --version` y la exporta en `GOMEMORY_INSTALLED_VERSION`; si `mem` no está, se omite.

## [v1.4.1] - 2026-11-11

### Added
- Panel de tareas HCD en Pi (`gomemory-tasks.ts`): muestra sobre el editor las tareas de la unidad activa con su estado, leídas de `mem hcd show --json`, y se actualiza tras cada `mem hcd` y al terminar cada respuesta. `/tasks` lo muestra u oculta.

### Fixed
- `/plan <petición>` ya no se rechaza como argumento desconocido: activa el modo plan y envía la petición.

## [v1.4.0] - 2026-11-11

### Added
- Repositorio central de skills `~/.pi-gomemory/skills`: reúne las 21 skills de gomemory y enlaces a las de `~/.agents`, OpenCode, Claude Code, Codex y Gemini. Pi carga solo ese repositorio y se sincroniza en cada arranque (`pi-gomemory-setup skills-sync`).
- Comprobación de actualizaciones de pi-gomemory, `pi`, `mem`, `codegraph`, `codebase-memory-mcp`, `pi-antigravity` y `pi-cc-extensions` en cada arranque, en segundo plano, con pregunta de 10 s en terminal interactiva. Comandos `deps-refresh`, `deps-status` y `deps-update`.

### Changed
- `pi-antigravity` y `pi-cc-extensions` se instalan fijados a la versión del catálogo oficial de Pi (0.12.0 y 1.0.16).
- Las skills de gomemory adaptadas para Pi ganan a las copias de otros agentes; antes ganaba la de OpenCode.
- `check-update` deja de llamarse desde el launcher; lo sustituye `deps-status`.

### Fixed
- La instalación ya no borra skills propias de `~/.pi/agent/skills` con el mismo nombre que una del anfitrión.
- `PI_GOMEMORY_BIN_DIR` se aplica también al launcher, que encuentra `pi-gomemory-setup` en su propio directorio.
- `install.sh` reemplaza el binario con un renombrado atómico (evita `Killed: 9` en macOS) y la compilación local lleva la versión de git en lugar de `dev`.
- Las escrituras de `settings.json`, `mcp.json` y `pi-cc-extensions.json` son atómicas.
- Los fallos de `pi install` dejan de ignorarse en silencio.

### Security
- Los binarios de la release se compilan con Go 1.27.4, que incluye correcciones de seguridad para cgo, el comando go, el compilador, el enlazador y `net/http`.
- `build-release.sh` ejecuta `go vet` y `go test`, compila con `-trimpath` y se detiene si no puede generar `SHA256SUMS`.

## [v1.3.0] - 2026-11-10

### Added
- Banner de inicio con el logo de gomemory y la versión en ejecución (`gomemory-banner.ts`).
- Modo de planificación `/plan` (`gomemory-plan.ts`): bloquea las herramientas y comandos que modifican archivos mientras se planifica.
- Aviso de nuevas releases en el launcher (consulta como máximo cada 24 h, sin bloquear) y comandos `pi-gomemory-setup version`, `check-update` y `update`, este último con verificación de checksum.
- Pi carga las skills de OpenCode y Claude Code instaladas en el equipo.

### Changed
- El binario lleva su versión, inyectada al compilar con `-X main.version`.
- `doctor` cuenta todas las skills distintas que Pi tiene disponibles.

### Fixed
- Pi ya no avisa de colisiones de skills: se registra solo `~/.config/opencode/skills`, las skills que solo existen en `~/.claude/skills` se enlazan en `~/.pi/agent/skills` y se retiran las copias que ya ofrece el anfitrión.
- La cabecera de `pi-cc-extensions` ya no tapa el banner de gomemory (`showStartupHeader: false` por defecto).

## [v1.2.0] - 2026-11-10

### Added
- Herramienta `splash_review` en Pi: ejecuta al revisor en una sesión independiente, sin historial ni memoria del proyecto, con herramientas de lectura, cancelación y límite de cinco minutos.
- Definición neutral de Splash incluida en el paquete; no requiere archivos de Claude Code. El adaptador incluido corresponde a Pi.
- Diagnóstico de herramientas del portapapeles para macOS, X11/WSLg y Wayland, con indicaciones para instalar las dependencias ausentes.
- Pruebas de instalación de los recursos de Splash y del diagnóstico multiplataforma del portapapeles.

### Changed
- El instalador incluye la extensión y la definición de Splash junto con las instrucciones para ejecutarlo y registrar el resultado real.
- Documentación de Splash y de los requisitos del portapapeles. `xclip` continúa siendo una dependencia del sistema; no se incluye en los binarios.

### Fixed
- Pi dispone de una herramienta para ejecutar Splash y ya no necesita buscar su definición en la configuración de otro agente.
- Se declara Go 1.27.0 como mínimo y Go 1.27.4 como toolchain para evitar la descarga fallida de `go1.27` desde instalaciones anteriores de Go.

## [v1.1.0] - 2026-11-10

### Fixed
- `usage` ya no inventa cuotas cuando la API falla: devuelve un error y termina con código 1.
- `mcp.json`: se conservan todos los campos de los servidores ajenos (`url`, `headers`, `type`…). Un JSON inválido detiene la instalación sin sobrescribirlo. Mismo criterio para `settings.json` y `pi-cc-extensions.json`.
- `AGENTS.md`: el protocolo se escribe entre marcadores `<!-- pi-gomemory:start/end -->` y conserva el contenido propio. Las instalaciones v1.0.0 se migran sin duplicar.
- `install` y `harness` ya no crean `./bin/pi-gomemory` en el directorio actual.
- Se elimina el respaldo que leía y reescribía skills en `~/.config/opencode/skills`.
- El tema y la configuración de `pi-cc-extensions` se leen de `themes/` y `config/` embebidos, que antes no se usaban. En `pi-cc-extensions.json` solo se añaden las claves que falten.
- `install.sh` compila desde fuente solo si el directorio es este módulo, y verifica el tarball contra `SHA256SUMS`.

### Added
- `doctor` lista los otros agentes detectados (Claude Code, Codex, agy, OpenCode) y el comando de gomemory que los integra.
- Variable `PI_GOMEMORY_BASE_URL` en `install.sh` para probar contra un `dist/` local.
- Pruebas del instalador en un HOME aislado (`go test ./...`).

## [v1.0.0] - 2026-11-09

### Added
- Binario Go (`pi-gomemory-setup`) con recursos de configuración, temas y skills embebidos en el binario mediante `embed.FS`.
- Comando de instalación en un solo paso (`install`) que configura MCPs, tema, plugins, skills y lanzador.
- Integración de tres servidores MCP en `mcp.json`: `gomemory`, `codegraph` y `codebase-memory`.
- Configuración del plugin `npm:pi-antigravity` para modelos de Google AI Pro con parche de dependencias `typebox`.
- Monitor de cuotas `pi-gomemory usage` para consultar límites y tiempos de reinicio de Google AI Pro.
- Tema gomemory con paleta oscura en Truecolor de 24 bits.
- Extensión Claude Code TUI (`pi-cc-extensions`) con diffs visuales e inspección de ventana con `/context`.
- Extensión `gomemory-status.ts` para Pi con contadores de tokens y coste en el pie de terminal.
- 21 skills oficiales de gomemory con sanitización de frontmatter YAML para HCD (Harness Continual Development), revisión y auditoría.
- Lanzador `pi-gomemory` para Herdr con inyección de contexto de memoria en el arranque.
- Script instalador `install.sh` y script de empaquetado multiplataforma `scripts/build-release.sh`.
- Documentación técnica en `/docs` sobre arquitectura, instalación y comandos de uso.
