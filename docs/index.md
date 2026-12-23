# Documentación de pi-gomemory

Esta carpeta contiene la documentación técnica de pi-gomemory, el instalador y lanzador en Go para configurar Pi Coding Agent dentro de Herdr.

## Contenido

[Guía del harness pi-gomemory (HTML)](Guia-PI-GOMEMORY.html)
Guía de uso con el formato de la Guía SDD_HCD de gomemory: instalación, qué cambia en tu máquina, launcher y actualización automática, memoria y grafos, skills, temas y glifos, la interfaz en Pi (incluida la cabecera adaptable con mascota y el wordmark del logotipo), HCD, revisión con Splash, ACR y ADM, una sesión completa y mantenimiento. Se puede imprimir o guardar como PDF.

[Arquitectura del sistema](architecture.md)
Detalla el binario autocontenido con `embed.FS`, la integración de los servidores MCP, la retirada de Antigravity y de `/tdd` (HCD-085), la interfaz TUI y la selección, procedencia y sanitización de skills.

[Guía de instalación](installation.md)
Verificación del paquete antes de instalar, migración desde v1.48.4 y compilación local para desarrollo.

[Guía de uso y comandos](usage.md)
Referencia de comandos de la CLI, límites de Anthropic y OpenAI Codex y atajos en la terminal interactiva.

[Antigravity: HTTP 429 y mitigación temporal](antigravity.md)
Histórico: la integración con Antigravity se retiró en HCD-085.

[Notas de v2.7.0](releases/v2.7.0.md)
Durante `/hcd-fusion` el pie muestra la subetapa animada `◎ fusión` y la revisión externa (ACR/ADM) llega en una sola ventana de opciones (HCD-151).

[Notas de v2.6.1](releases/v2.6.1.md)
`/update` sincroniza en el acto las skills de Pi cuando actualiza o instala `mem` (HCD-150).

[Notas de v2.6.0](releases/v2.6.0.md)
Embebe `/hcd-fusion`, sincroniza las skills HCD con `gomemory v2.75.0` y corrige los falsos errores de `Release` y el detalle de error en `/publish` (HCD-148, HCD-149).

[Notas de v2.5.4](releases/v2.5.4.md)
El panel de publicación se abre en el acto sin bloquear Pi y pinta su fondo a todo el ancho; la cabecera ya no se solapa con el sidebar, y `/tasks` y el pie se pulen (HCD-141 a HCD-147).

[Notas de v2.5.3](releases/v2.5.3.md)
`/publish expand` muestra el panel sin esperar a la consulta remota, y el código del panel de publicación se simplifica y se divide en módulos (HCD-140).

[Notas de v2.5.2](releases/v2.5.2.md)
Cierre automático del panel de publicación (`/publish`, `/release`) al finalizar la ceremonia sin errores y reinicio limpio entre ceremonias.

[Notas de v2.5.1](releases/v2.5.1.md)
Corrige el panel de publicación: pasos bien atribuidos con comandos concurrentes, errores de `gh`/`glab` visibles y texto remoto sin secuencias de terminal (HCD-138, HCD-139).

[Notas de v2.5.0](releases/v2.5.0.md)
Panel en vivo de publicación y guardado Git/GitHub/GitLab (`/publish`, `/release`) tipo `/tasks`, con estado remoto real vía `gh` y `glab` (HCD-137).

[Notas de v2.4.2](releases/v2.4.2.md)
macOS se instala sin avisos, igual que Linux; Windows funciona mediante WSL 2.

[Notas de v2.4.1](releases/v2.4.1.md)
Publicar una release es subir el tag: se publica y se verifica sola, con la firma desde `main`. Añade `RELEASING.md` y mueve la lógica del CLI a `internal/cli`.

[Notas de v2.4.0](releases/v2.4.0.md)
Reemplaza `/componentes` por `/update` (con actualización directa de `pi-gomemory`) y añade `/doctor` / `doctor --fix` para diagnosticar y remediar memorias, CodeGraph, skills y meta-harness (HCD-136).

[Notas de v2.3.1](releases/v2.3.1.md)
Recupera los iconos de Nerd Font, conserva las cápsulas HCD en una fila y retira el láser de la cabecera y del pie.

[Notas de v2.3.0](releases/v2.3.0.md)
Riel láser de progreso bajo la ruta HCD del pie, ruta sin `/hcd`, etapa activa resaltada y cabeza del riel que late (HCD-133 y HCD-134).

[Notas de v2.2.1](releases/v2.2.1.md)
Alinea `piBlock` con `gomemory` v2.73.0 sin sobregestión y sincroniza las skills embebidas y `skills/provenance.json` con `v2.73.0` (HCD-132).

[Notas de v2.2.0](releases/v2.2.0.md)
Láser pixelado bajo el wordmark en las cabeceras `mascot`, `block` y `signal`, y tarjeta de detalles alineada con el logo.

[Notas de v2.1.0](releases/v2.1.0.md)
Muestra qué componentes tienen actualización disponible en sesión y al arrancar Pi, corrige la vista previa de `/settings` en cabecera y verifica en borrador los nueve assets de cada release (HCD-130, HCD-131).

[Notas de v2.0.0](releases/v2.0.0.md)
La instalación y las actualizaciones oficiales requieren una atestación válida. Incluye la ruta de migración desde v1.48.4 (HCD-129).

[Notas de v1.48.4](releases/v1.48.4.md)
Reanuda actualizaciones desatendidas que quedaron incompletas y protege `ui.json` al cambiar la cabecera o la vista de herramientas (HCD-128).

[Notas de v1.48.3](releases/v1.48.3.md)
Mantenimiento sin cambios de comportamiento: retira código sin usar y evita fallos falsos en los scripts de prueba (HCD-127).

[Notas de v1.48.2](releases/v1.48.2.md)
Cierra los siete hallazgos de la auditoría del 2026-12-12: neutraliza las secuencias de control en diff, `/context` y Mermaid, hace visibles errores que antes se ocultaban, sube el toolchain a `go1.27.5` y añade el primer CI.

[Notas de v1.48.1](releases/v1.48.1.md)
El wordmark de `mascot` y `block` se traza a partir del logotipo oficial en lugar de Nunito 900, con bordes suavizados según el tema y el texto centrado junto a la mascota.

[Notas de v1.48.0](releases/v1.48.0.md)
Selector de cabecera en `/settings` y `/header` (`mascot`, `block`, `signal`, `minimal`) con la mascota pixel-art orgánica y el wordmark oficial `pi-gomemory` en Nunito 900 (HCD-119), sincronización de los 18 tokens de UI de Herdr v0.9.5 y paletas `claude`/`emerald` sin tonos violetas (HCD-118).

[Notas de v1.47.3](releases/v1.47.3.md)
Pi sincroniza `gitlab-release` desde `mem skill gitlab-release` y conserva las ediciones personales (HCD-117).

[Notas de v1.47.2](releases/v1.47.2.md)
Herdr sigue cada cambio de tema en `settings.json` aunque Pi se abra con `pi`. La respuesta usa los colores `text` y `accent` del tema, y abortar una consulta a git ya no puede cerrar Pi.

[Notas de v1.47.1](releases/v1.47.1.md)
Input centrado con media línea de aire, niveles de esfuerzo con los tonos de cada paleta y actividad del modelo separada en el pie.

[Notas de v1.47.0](releases/v1.47.0.md)
Las nueve paletas se sincronizan con la interfaz de Herdr. El pie de Pi distingue la etapa HCD de la actividad del modelo (HCD-115 y HCD-116).

[Notas de v1.46.1](releases/v1.46.1.md)
Contraste ≥ 3:1 en los roles de la barra del input en los 9 temas, sincronización del tema de herdr desde `pi-gomemory-setup theme` y vista compacta en vivo de `codemode` (HCD-114).

[Notas de v1.46.0](releases/v1.46.0.md)
Autocompactación a 200k tokens por defecto en modelos de 1M, al terminar cada tarea (HCD-113).

[Notas de v1.43.1](releases/v1.43.1.md)
El selector de temas repinta sin dejar filas residuales en terminales estrechas. `/context` oculta temporalmente el panel lateral para evitar cruces. Incluye correcciones de contraste, colores de diffs y detección de Nerd Fonts (HCD-110).

[Notas de v1.43.0](releases/v1.43.0.md)
Al abrir `pi-gomemory`, el launcher instala sin preguntar las versiones nuevas por el canal oficial de cada componente. `install` ya no deja una versión más vieja que la instalada, `make install` exige `DEV=1` y `update` comprueba el binario y el manifiesto al terminar (HCD-109).

[Notas de v1.42.0](releases/v1.42.0.md)
`/sidebar` vuelve al marco de v1.41.0 y se abre al iniciar cada sesión, la caja de entrada adopta el estilo de OpenCode, `/tasks` tiene un fondo propio más oscuro, `/context` y Socrática dejan de recortar recuadros negros y el texto secundario gana contraste (HCD-106).

[Notas de v1.41.1](releases/v1.41.1.md)
Corrige el fondo de superficie del tema (`toolPendingBg`) en `/sidebar` para evitar recuadros negros al cambiar de paleta, colorea `Claude Code Usage` con tokens del tema y evita truncados en 36 columnas (HCD-105).

[Notas de v1.41.0](releases/v1.41.0.md)
Caja de inferencia pulida en Pi: bloque de razonamiento en modo documento sin cursivas, rejilla vertical `│`/`╰` compartida en columna 1, duración viva y vista previa parcial en herramientas, y cobertura de glifos ampliada a `extensions/lib/*.ts` (HCD-104).

[Notas de v1.40.0](releases/v1.40.0.md)
Interfaz de terminal propia: pie de dos líneas, avances en vivo, diffs, `/context` y Mermaid con los colores del tema activo; contraste por paleta, glifos con cobertura en las Nerd Fonts y retirada de `pi-cc-extensions` (HCD-097 a HCD-103).

[Notas de v1.39.1](releases/v1.39.1.md)
Corrige las teclas de flecha en el selector visual y el asistente TUI en macOS y Linux.

[Notas de v1.39.0](releases/v1.39.0.md)
Asistente visual interactivo en `install` y `update`, 9 paletas Truecolor con selector en vivo (`theme`), 4 Nerd Fonts embebidas (`fonts`) y glifos adaptativos en las extensiones de Pi (HCD-096).

[Notas de v1.38.1](releases/v1.38.1.md)
Generaliza la ventana interactiva con el modo por defecto `decision` para cualquier pregunta con opciones en Pi.

[Notas de v1.38.0](releases/v1.38.0.md)
Ventana interactiva en Pi para las preguntas y la revisión de Socrática, además de las aclaraciones de `/plan` y `hcd-clarify`.

[Notas de v1.37.0](releases/v1.37.0.md)
La primera instalación avisa de la facturación de Anthropic y evita repetir el aviso al arrancar Pi si no habías elegido otra preferencia.

[Notas de v1.36.0](releases/v1.36.0.md)
Describe la portada compacta, el nuevo pie y los atajos del modo plan.

[Notas de v1.35.0](releases/v1.35.0.md)
Nueva skill `data-intensive-design`, lector de procedencia `.gomemory-skill.json`, selección por versión de las copias íntegras de `mem` y avisos de `doctor`. Incluye el cambio de comportamiento para instalaciones sin marca y los límites de la base embebida.

[Notas de v1.34.0](releases/v1.34.0.md)
Aviso antes de editar sin exploración de CodeGraph, `/pack`, aviso de contexto en `/tokens`, `/plan` que se apaga al cambiar de sesión, skills externas fijadas y verificadas, perfil portable y `doctor` más preciso con el índice, `pi-antigravity` y los otros agentes (HCD-093).

[Notas de v1.33.0](releases/v1.33.0.md)
El launcher deja la compresión de contexto de gomemory en `max` en los proyectos que no eligieron otro nivel; `PI_GOMEMORY_COMPRESSION_DEFAULT=1` lo desactiva (HCD-091).

[Notas de v1.32.3](releases/v1.32.3.md)
`/plan` bloquea también `forget_memory`, `index_project`, `review_fix_record` y `judge_memories`; `save_memory`, el resto de `review_*` y `pack_*` siguen permitidas (HCD-090).

[Notas de v1.32.2](releases/v1.32.2.md)
`/plan` bloquea las órdenes que modifican en cualquier línea del comando o entre comillas invertidas, y toda tool MCP `hcd_*` salvo `hcd_history`. `deps-update` ya no anuncia «al día» sin leer la versión instalada, y `install` conserva los enlaces de skills de la persona (HCD-089).

[Notas de v1.32.1](releases/v1.32.1.md)
Tras un error de `codex-usage`, incluido un 429, `/sidebar` espera 5 minutos antes de volver a consultar la cuota de Codex, aunque el refresco venga forzado. También corrige el directorio por defecto del token de Anthropic y un comentario obsoleto de `/tasks` (HCD-088).

[Notas de v1.32.0](releases/v1.32.0.md)
`/sidebar` deja de consultar por su cuenta el uso del plan en `api.anthropic.com` (opcional con `PI_GOMEMORY_ANTHROPIC_USAGE=1`) y Pi avisa ante un 429 o resource exhausted de cambiar de modelo con `/model` y actualizar Pi (HCD-086). Fija `pi-cc-extensions` en 1.0.24 tras validarla (HCD-087).

[Notas de v1.31.0](releases/v1.31.0.md)
Retira `/tdd` y la integración con Antigravity (plugin, cuota de `/sidebar`, `usage` y guard), y limpia al actualizar lo que dejaron versiones anteriores sin tocar lo que editaste (HCD-085).

[Notas de v1.30.0](releases/v1.30.0.md)
Integra las skills externas `impeccable`, `frontend-design` y `playwright-cli` desde skills.sh (`npx skills`) en `install`, `update` y el arranque de Pi (`skills-update --if-due` cada 24 h), añade la comprobación de `doctor` y embebe `gitlab-release` (21 skills embebidas, HCD-084).

[Notas de v1.29.3](releases/v1.29.3.md)
Corrige siete hallazgos de validación y robustez (HCD-083): retira `codebase-memory-mcp` de `scripts/clean-install-check.sh`, respeta el modo `/plan` en el auto-refresh de `gomemory-context.ts`, reintenta `mem context` tras fallos transitorios, añade timeout a `pi install`, evita un pánico en `Sync` sin sondas, propaga errores de `lite.json` corrupto y valida la versión en `scripts/build-release.sh`.

[Notas de v1.29.2](releases/v1.29.2.md)
La skill ACR que instala `pi-gomemory-setup` usa finales de línea LF, igual que la de gomemory, y una prueba impide que una skill embebida vuelva a tener CRLF. El repositorio retira `constitution.md`, porque la Constitución Técnica de gomemory no aplica a pi-gomemory.

[Notas de v1.29.1](releases/v1.29.1.md)
Corrige dos fallos de estado de `v1.29.0`: `skills-sync --restore` ya no borra skills ni devuelve éxito cuando `pi-gomemory` está desinstalado, y `doctor` informa `MCP codegraph` como `INFO` cuando el modo `lite` está activo.

[Notas de v1.29.0](releases/v1.29.0.md)
Adapta pi-gomemory a gomemory 2.59.0: en `/tasks`, una tarea `stale` cuenta como progreso mientras la unidad sigue en `implement`. Pi comprueba sus skills al iniciar la sesión y tras `mem update` (`skills-sync --check`), avisa de las copias editadas que se quedaron atrás y las repone con `skills-sync --restore`.

[Notas de v1.28.0](releases/v1.28.0.md)
Retira codebase-memory-mcp del catálogo, del instalador, de `mcp.json` y de las skills. CodeGraph queda como único grafo externo.

[Notas de v1.27.0](releases/v1.27.0.md)
Corrige el foco y el tono gris en `/tasks` (prioridad `pending` → `failed` → `stale`, indicador `· en curso`, llamadas terminadas en verde), unifica el protocolo de impacto a `codegraph` único y añade auto-refresh debounced de `mem code-refresh`.

[Notas de v1.26.1](releases/v1.26.1.md)
Fija `pi-cc-extensions` en 1.0.22, la versión que publica npm, después de validarla contra lo que pi-gomemory usa de ella.

[Notas de v1.26.0](releases/v1.26.0.md)
Un solo catálogo de componentes alimenta la instalación, `doctor`, `deps-*` y `uninstall`. El nuevo `sync` instala lo que falta y actualiza lo desactualizado (ahora también `herdr`, opcional), con una lista para elegir en la terminal y el comando `/componentes` dentro de Pi. `install.sh` instala siempre la última release.

[Notas de v1.25.1](releases/v1.25.1.md)
Cierra los cuatro hallazgos del ACR sobre `v1.25.0`: truncado de contexto por bytes UTF-8 en el launcher `pi-gomemory`, aviso en `doctor` si falla la lectura de `~/.pi-gomemory/skills`, detección de caché corrupta en `DepsCacheError` y respaldo seguro si falta `gomemory-plan-patterns.json`.

[Notas de v1.25.0](releases/v1.25.0.md)
Sincroniza las skills de Pi desde la copia vigente de `mem` en el anfitrión, añade comprobación de desfase en `doctor`, corrige la ruta de Gemini a `~/.gemini/config/skills` y prioriza `codegraph` como grafo principal en el protocolo de impacto.

[Notas de v1.24.1](releases/v1.24.1.md)
Actualiza las skills embebidas `hcd-implement` y `hcd-verify` para que Pi evite revalidar tareas anteriores por caducidad durante la implementación y no duplique comprobaciones fuera y dentro de `mem hcd verify`.

[Notas de v1.24.0](releases/v1.24.0.md)
`install` y `update` vuelven a dejar Pi en codemode híbrido por defecto (27 tools por turno en lugar de unas 80) y respetan `codemode off`. El protocolo de Pi pide buscar por `codemode` una tool antes de darla por inexistente.

[Notas de v1.23.2](releases/v1.23.2.md)
Avisa cuando codemode queda a medias (`+codemode` con los servidores MCP en directo) y cuando la extensión `cbmem.ts` de codebase-memory-mcp repite las tools del servidor MCP. Lo hacen `install`, `update`, `doctor` y `codemode status`.

[Notas de v1.23.1](releases/v1.23.1.md)
Corrige seis hallazgos de la auditoría de `v1.23.0`: cancelación de suites en `/tdd`, detección de `-skip` y `-short` en `go test`, bloqueo de `hcd_rename` en `/plan`, refresco de `/tasks` al cambiar de sesión y limpieza de temporales con `flock` y staging.

[Notas de v1.23.0](releases/v1.23.0.md)
Añade `Alt+P` (y `Ctrl+Alt+P`) para el modo plan con su estado en la cabecera, cambia la barra y el glifo de tarea caducada de `/tasks` y corrige la versión que mostraba la cabecera tras actualizar.

[Notas de v1.22.0](releases/v1.22.0.md)
Activa `hideThinkingBlock` (`Ctrl+T`) e indicador animado `(thinking...)` por defecto, exige análisis de impacto con `codegraph` y `codebase-memory` siempre y en `/plan`, y corrige los nueve hallazgos de la auditoría de `v1.21.1`.

[Notas de v1.21.1](releases/v1.21.1.md)
Sube `pi-antigravity` a `0.15.0` y corrige señales, limpieza concurrente de temporales, rutas relativas en `PI_GOMEMORY_BIN_DIR` y extracción de tarballs en el paso de herramientas.

[Notas de v1.21.0](releases/v1.21.0.md)
La instalación trae `pi`, `mem`, `codegraph` y `codebase-memory-mcp` desde su canal oficial cuando faltan, y `deps-install` actualiza codebase-memory-mcp desde su release verificado.

[Notas de v1.20.0](releases/v1.20.0.md)
La tarea en curso de `/tasks` parpadea con `●` y el panel se oculta cuando la unidad se cierra, también desde otra sesión de Pi.

[Notas de v1.19.2](releases/v1.19.2.md)
Cierre de los dos hallazgos de la auditoría defensiva del 2026-11-20: `/tdd` no pierde el final de una salida de Bash truncada o con error, e `install.sh` no deja el binario temporal si falla al colocarlo.

[Notas de v1.19.1](releases/v1.19.1.md)
Correcciones de la auditoría de v1.19.0: `/tdd` conserva la salida final de los tests lanzados por Bash, la sugerencia del input no se cuela en el turno siguiente y watch no da por comprobado el frontend tras un `go test`.

[Notas de v1.19.0](releases/v1.19.0.md)
Suite de pruebas el doble de rápida, `/tdd` que muestra en vivo lo que corre por Bash y un filtro para el ciclo rojo-verde, `/tasks` con progreso y ventana desplazable, y sugerencia del siguiente comando en el input.

[Notas de v1.18.0](releases/v1.18.0.md)
Subcomandos explícitos `/plan on`, `/plan off` y `/plan status`, corrección de carga tardía de `mem plan-context` y pruebas unitarias en `tests/gomemory-plan.test.mjs`.

[Notas de v1.17.0](releases/v1.17.0.md)
Árbol de actividad por tarea en `/tasks`, progreso de las verificaciones HCD en `/tdd` y correcciones al modo `lite`.

[Notas de v1.16.0](releases/v1.16.0.md)
Soporte multi-lenguaje y escucha en `bash` en `/tdd`, refresco vivo y guardrail en `/tasks`, modo liviano (`lite on|off`) y guard temporal de Antigravity (HCD-051).

[Notas de v1.15.4](releases/v1.15.4.md)
Modo MCP directo (`codemode off`) por defecto en `install` y `update`, con `codemode on` opt-in persistente y transición limpia desde v1.15.x (HCD-050).

[Notas de v1.15.3](releases/v1.15.3.md)
Regresión offline de Antigravity, cierre verificado de HCD-040 y documentación de la mitigación local opt-in.

[Notas de v1.15.2](releases/v1.15.2.md)
Cierre de los cinco hallazgos (dos medios y tres bajos) de la [auditoría ACR/ADM de v1.15.1](audits/2026-11-18-acr-adm-v1.15.1.md) (HCD-048): re-entrancia en `openSidebar`, códigos de salida en `playwrightLineParser.finish`, marca `.uninstalled` ante fallos parciales, líneas >64 KiB en `SanitizeFrontmatter` y carrera en `/tasks`.

[Notas de v1.15.1](releases/v1.15.1.md)
Corrección de los ocho hallazgos del ACR de v1.15.0: codemode se restaura si falla a medias y respeta `off` sin tocar `defaultTools`, la migración de `AGENTS.md` conserva el texto propio y `uninstall` solo retira lo que puede probar como propio.

[Notas de v1.15.0](releases/v1.15.0.md)
Contexto de gomemory cargado por sesión, codemode híbrido por defecto con elección off persistente y retirada del protocolo heredado de AGENTS.md.

[Notas de v1.14.0](releases/v1.14.0.md)
Modo `codemode` híbrido (`pi-gomemory-setup codemode on|off|status`), validación y subida de pins de Pi (`pi-antigravity@0.14.0`, `pi-cc-extensions@1.0.21`), y cierre de los hallazgos ACR/ADM H-02..H-05 y F-01..F-02.

[Notas de v1.13.8](releases/v1.13.8.md)
Cierre de los dos hallazgos de la auditoría defensiva del 2026-11-17: `/tdd` falla en lugar de acumular sin límite una línea de salida enorme, y la cuota de Antigravity rechaza una respuesta vacía, prueba el endpoint de respaldo y no inventa el plan.

[Notas de v1.13.7](releases/v1.13.7.md)
`PI_GOMEMORY_NO_UPDATE_CHECK` se interpreta igual en el binario, el launcher y el pie de Pi: vacía, `0` o `false` dejan la comprobación activa. `deps-refresh` la respeta.

[Notas de v1.13.6](releases/v1.13.6.md)
Cierre de H-02, el último hallazgo de la auditoría ACR/ADM del 2026-11-14: la configuración de Pi enlazada con symlinks sigue enlazada tras `install`, `update` y `uninstall`, y los enlaces rotos se rechazan sin tocar nada.

[Notas de v1.13.5](releases/v1.13.5.md)
Cierre de H-01, H-03, H-04 y H-05 de la auditoría ACR/ADM del 2026-11-14: `uninstall` conserva el manifiesto si algo falla, cancelar `/tdd` no deja procesos vivos y `update` reinstala en el `BIN_DIR` de la instalación y consulta siempre. H-02 sigue abierto.

[Notas de v1.13.4](releases/v1.13.4.md)
Cierre de H-01, H-02 y H-03 de la auditoría defensiva del 2026-11-13: `uninstall` revalida cada retirada antes de escribir y falla si no pudo leer algo; `update` rechaza un ejecutable vacío, truncado o mayor de 200 MiB.

[Notas de v1.13.3](releases/v1.13.3.md)
Cierre de C-002 y C-003: las consultas de versiones tienen timeout propio y el empaquetado ejecuta las pruebas con el detector de carreras.

[Notas de v1.13.2](releases/v1.13.2.md)
`install`, `update` y `uninstall` conservan los permisos que tenga `~/.pi/agent/AGENTS.md` (C-001 de la auditoría de v1.12.1).

[Notas de v1.13.1](releases/v1.13.1.md)
La comprobación de versiones vuelve a la red cada hora: una release nueva se anuncia como mucho una hora después de publicarse.

[Notas de v1.13.0](releases/v1.13.0.md)
Aviso de actualizaciones que compara con la versión instalada real y aparece en el pie de Pi; `uninstall` acotado a la instalación de su `HOME`.

[Notas de v1.12.1](releases/v1.12.1.md)
Cierre de los seis hallazgos de HCD-027 y corrección del bucle de `/tdd watch`.

[Notas de v1.12.0](releases/v1.12.0.md)
Cambios de cuota Codex, plataformas, verificación de binarios y límites de la entrega.

[Problemas conocidos](known-issues.md)
Estado de los hallazgos recientes, correcciones históricas, mitigaciones y límites de validación.

[Decisiones de arquitectura (ADR)](adr/README.md)
Registro de decisiones sobre el repositorio central de skills, su procedencia y versiones, las extensiones TUI de HCD y la orquestación de dependencias.

## Histórico

Las [notas de release](releases/README.md), las guías HTML de versiones anteriores, los [informes de auditoría](audits/README.md) y los ADR conservan la revisión y el alcance que documentan. Para el comportamiento actual, consulta instalación, uso, arquitectura y problemas conocidos.

## Por qué existe este proyecto

Configurar un agente de código como Pi para trabajar en equipo con memoria persistente suele requerir editar varios archivos JSON a mano, registrar plugins de npm, instalar temas y copiar carpetas de skills una por una.

pi-gomemory empaqueta todo ese proceso en un único binario compilado en Go. No necesita conectarse a internet para copiar las skills o los temas porque todo viaja dentro del ejecutable. Tampoco sobrescribe configuraciones existentes de otros servidores MCP que ya tengas instalados.

## Proyectos vinculados

* [gomemory](https://github.com/Sayoner-000/gomemory): memoria colectiva persistente, sinapsis y protocolo de checkpoints y HCD.
* [CodeGraph](https://github.com/colbymchenry/codegraph): inteligencia de código mediante grafo SQLite AST local para más de 30 lenguajes.
