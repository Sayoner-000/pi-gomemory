# Guía de instalación

Esta guía describe cómo instalar pi-gomemory en macOS y Linux.

## Requisitos

| Herramienta | Estado | Nota |
|---|---|---|
| macOS o Linux | Obligatorio | arm64 o amd64 |
| [GitHub CLI](https://cli.github.com/) (`gh`) | Releases verificadas | Usa 2.107.0 o posterior. Instálalo desde el canal oficial o un gestor de paquetes de confianza. No requiere iniciar sesión. |
| Node.js 22.19+ y npm | Obligatorio para Pi | Si faltan cuando hay que instalar Pi, la instalación se detiene y explica cómo instalarlos |
| Pi (`pi`) | Obligatorio | Si falta, se instala desde `https://pi.dev/install.sh` |
| [gomemory](https://github.com/Sayoner-000/gomemory) (`mem`) | Obligatorio | Si falta, se instala con su `scripts/install.sh` |
| [CodeGraph](https://github.com/colbymchenry/codegraph) (`codegraph`) | Opcional | Si falta, se instala con su `install.sh` |
| [Herdr](https://github.com/herdrdev/herdr) (`herdr`) | Opcional | Si falta, se instala con `https://herdr.dev/install.sh` |
| Go 1.27+ | Solo para compilar | Requerido si instalas desde el código fuente |

Instala `gh` antes de descargar una release. El instalador trae las herramientas del harness que falten; si tiene que instalar Pi, comprueba primero Node.js y npm.

## Instalación verificada

1. En [GitHub Releases](https://github.com/Sayoner-000/pi-gomemory/releases), elige una release con atestaciones. Descarga a una carpeta vacía el paquete `pi-gomemory-setup_<tag>_<sistema>_<arquitectura>.tar.gz` que corresponda a tu equipo y el archivo del mismo nombre con `.bundle.jsonl` al final. v1.48.4 y las versiones anteriores no ofrecen esta comprobación.
2. Abre Bash en esa carpeta y ejecuta el bloque. Escribe la etiqueta de la release que elegiste. El bloque detecta el sistema y la arquitectura.

```bash
(
  set -euo pipefail
  read -r -p 'Etiqueta de la release descargada (vX.Y.Z): ' tag
  [[ "$tag" =~ ^v[0-9]+\.[0-9]+\.[0-9]+$ ]] || { echo 'Etiqueta no válida.' >&2; exit 1; }
  system=$(uname -s | tr '[:upper:]' '[:lower:]')
  case "$system" in darwin|linux) ;; *) echo 'Sistema no compatible.' >&2; exit 1 ;; esac
  case "$(uname -m)" in
    aarch64|arm64) arch=arm64 ;;
    x86_64|amd64) arch=amd64 ;;
    *) echo 'Arquitectura no compatible.' >&2; exit 1 ;;
  esac
  package="pi-gomemory-setup_${tag}_${system}_${arch}.tar.gz"
  bin_dir="${PI_GOMEMORY_BIN_DIR:-$HOME/.local/bin}"
  [[ "$bin_dir" == /* ]] || { echo 'Usa un directorio de binarios absoluto.' >&2; exit 1; }
  clean_home=$(mktemp -d)
  stage=
  trap 'rm -rf -- "$clean_home"; if [ -n "$stage" ]; then rm -f -- "$stage"; fi' EXIT
  if command -v sha256sum >/dev/null; then
    sum=$(sha256sum "$package")
  else
    sum=$(shasum -a 256 "$package")
  fi
  if ! env -i PATH="$PATH" HOME="$clean_home" GH_PROMPT_DISABLED=1 \
    gh attestation verify "$package" --bundle "$package.bundle.jsonl" \
    --repo Sayoner-000/pi-gomemory \
    --cert-identity 'https://github.com/Sayoner-000/pi-gomemory/.github/workflows/release.yml@refs/heads/main' \
    --source-ref refs/heads/main --deny-self-hosted-runners --format json \
    --jq '.[].verificationResult.statement.subject[] | [.name, .digest.sha256] | @tsv' | \
    grep -Fx -- "$(printf '%s\t%s' "$package" "${sum%% *}")" >/dev/null; then
    echo 'No se pudo verificar la procedencia. No se ha instalado el paquete.' >&2
    exit 1
  fi
  mkdir -p -- "$bin_dir"
  stage=$(mktemp "$bin_dir/.pi-gomemory-setup.XXXXXX")
  tar -xOzf "$package" pi-gomemory-setup > "$stage"
  chmod 755 "$stage"
  mv -f -- "$stage" "$bin_dir/pi-gomemory-setup"
  PI_GOMEMORY_BIN_DIR="$bin_dir" "$bin_dir/pi-gomemory-setup" install
)
```

La atestación es una firma que vincula el nombre y el SHA-256 del paquete a la compilación de GitHub Actions. Esto verifica el origen, no que el programa esté libre de fallos. Puede requerir red incluso con el archivo `.bundle.jsonl` local. Si falla, no extraigas el paquete ni uses `SHA256SUMS` como sustituto. El archivo `install.sh` descargado por separado no queda autenticado por la atestación del paquete.

3. Ejecuta `pi-gomemory-setup version` para comprobar la versión instalada. Si la terminal no encuentra el comando, [ajusta tu `PATH`](#ajuste-de-path).

## Migrar desde v1.48.4

- No ejecutes `pi-gomemory-setup update` para este salto: esa versión verifica la suma, no la firma. Si necesitas abrir Pi antes de migrar, usa `PI_GOMEMORY_NO_UPDATE_CHECK=1 pi-gomemory`.
- Si ya tienes `PI_GOMEMORY_BIN_DIR` definido, consérvalo. Si no, consulta `bin_dir` en `~/.pi-gomemory/manifest.json` y exporta `PI_GOMEMORY_BIN_DIR` con esa ruta si no es la predeterminada (`~/.local/bin`). Confirma que ahí están `pi-gomemory` y `pi-gomemory-setup`; así renuevas el binario que usa tu launcher.
- Sigue la [instalación verificada](#instalación-verificada). Comprueba `"${PI_GOMEMORY_BIN_DIR:-$HOME/.local/bin}/pi-gomemory-setup" version` y abre el launcher del mismo directorio. Deja de usar `PI_GOMEMORY_NO_UPDATE_CHECK=1` solo después de confirmar la nueva versión, si quieres recuperar las actualizaciones automáticas. Los clientes que no migren siguen usando la comprobación antigua.

## Instalación y actualización de herramientas

El paso `[1/9]` ejecuta `sync`. Busca `pi`, `mem`, `codegraph` y `herdr` en el `PATH` y en `~/.local/bin`, `~/.pi/agent/bin`, `~/.gomemory/bin` y `/usr/local/bin` (además de `PI_GOMEMORY_BIN_DIR`), consulta su última versión publicada y, para cada una, hace lo que haga falta:

| Herramienta | Si falta | Si está desactualizada | Si falla |
|---|---|---|---|
| `pi` | `https://pi.dev/install.sh` | `pi update --self` | no poder instalarla detiene la instalación; un fallo al actualizar solo avisa |
| `mem` | `scripts/install.sh` de gomemory, con `GOMEMORY_BIN_DIR` apuntando a tu directorio de binarios | `mem update -y` | igual que `pi` |
| `codegraph` | `install.sh` de colbymchenry/codegraph, con `CODEGRAPH_BIN_DIR` igual | `codegraph upgrade` | avisa y sigue |
| `herdr` | `https://herdr.dev/install.sh`, con `HERDR_INSTALL_DIR` igual | `herdr update` | avisa y sigue |

Con terminal, antes de empezar se muestra la lista numerada con la versión instalada, la publicada y si es obligatoria u opcional. Escribe los números que quieras marcar o desmarcar y pulsa Enter. `pi` y `mem` no se desmarcan; en modo lite las opcionales aparecen desmarcadas. Sin terminal, o si pulsas Enter sin cambios, se usa la selección por defecto. La lista se lee de `/dev/tty`.

Antes de instalar `pi` se comprueba que haya Node.js 22.19 o superior y npm. Si faltan, la instalación se detiene sin lanzar el instalador de Pi y explica cómo instalarlos.

Cada script se descarga por HTTPS a un directorio temporal junto a tu directorio de binarios y se ejecuta con la entrada en `/dev/null`. Las actualizaciones también se ejecutan sin entrada. Cada instalador tiene 10 minutos; si se pasa, cuenta como fallo.

`sync` consulta la red aunque `PI_GOMEMORY_NO_UPDATE_CHECK` esté puesta, porque lo pides tú, y al terminar reescribe la caché de versiones (`~/.pi/agent/pi-gomemory-deps.json`).

codebase-memory-mcp se retiró en v1.28.0: la instalación ya no lo trae ni lo actualiza, y CodeGraph es el único grafo externo. Si lo tienes instalado, pi-gomemory no lo desinstala.

Algunos instaladores oficiales añaden su directorio al `PATH` en `~/.zshrc` o `~/.bashrc`, y crean sus propias carpetas (`~/.codegraph`, `~/.pi/agent/install`).

Para saltarte este paso, exporta `PI_GOMEMORY_SKIP_DEPS=1` (vacía, `0` o `false` lo dejan activo). Con el modo lite (`pi-gomemory-setup lite on`) solo se tratan `pi` y `mem`, salvo que marques otra en la lista o la pidas con `sync --only`.

Los scripts de Pi, gomemory, codegraph y herdr se toman de su canal oficial sin fijar versión, igual que sus propias actualizaciones. El script de herdr verifica el SHA-256 del binario contra el manifiesto de su release. HTTPS protege el transporte; el contenido depende de cada proyecto.

## Compilación desde código fuente

Si tienes Go 1.27 o superior instalado:

```bash
git clone https://github.com/Sayoner-000/pi-gomemory.git
cd pi-gomemory
make install DEV=1
```

Es solo para desarrollo (HCD-109). Sin `DEV=1`, `make install` se niega y recomienda `pi-gomemory-setup update`. Con `DEV=1`:

1. Avisa si el clon no tiene la última etiqueta.
2. Compila `bin/pi-gomemory-setup` sin símbolos de depuración y marcado como build local (`-ldflags="-s -w -X main.buildSource=local"`).
3. Ejecuta `check-downgrade`, que se niega si ya hay instalada una versión más nueva (`ALLOW_DOWNGRADE=1` para forzarlo).
4. Copia el binario a `~/.local/bin/` y ejecuta el instalador.

La próxima vez que abras `pi-gomemory`, `auto-update` reemplaza el build local por la release oficial. Para conservarlo mientras desarrollas, exporta `PI_GOMEMORY_NO_UPDATE_CHECK=1`.

## Después de instalar

Ejecuta `/reload` en Pi para cargar las extensiones actualizadas. Desde `v1.22.0`, `install` también activa `hideThinkingBlock: true` (`Ctrl+T`) en `~/.pi/agent/settings.json` cuando esa clave no existe, respetando cualquier preferencia previa del usuario.

Desde `v1.39.0`, `install` y `update` abren un asistente visual interactivo en terminal para elegir paleta de tema con vista previa en vivo, estilo de glifos (`auto`, `nerd`, `unicode`), Nerd Fonts embebidas, herramientas y servidores MCP. En ejecuciones desatendidas puedes pasar `--yes` o `--no-wizard`, junto con `--theme=<paleta>`, `--glyphs=<auto|nerd|unicode>`, `--fonts` o `--no-fonts`.

Si vienes de v1.12.0 o anterior, revisa los permisos de `~/.pi/agent` y los [problemas conocidos](known-issues.md). Desde v1.15.0, `install` no crea un protocolo en `AGENTS.md`: retira el bloque heredado sin modificar el texto propio. Conserva los permisos y los enlaces; si solo había protocolo, borra el archivo normal o vacía el destino enlazado. Desde v1.15.1, lo retira solo después de instalar `gomemory-context.ts`, quita a la vez el bloque marcado y las copias históricas sin marcas, y si los marcadores de pi-gomemory son ambiguos (huérfanos, repetidos o invertidos) conserva el archivo completo y avisa.

**Configuración enlazada (dotfiles):** desde v1.13.6, si `~/.pi/agent/mcp.json`, `settings.json`, `AGENTS.md` o `pi-cc-extensions.json` son enlaces simbólicos, `install`, `update`, `uninstall` y los subcomandos escriben en el archivo de destino y conservan el enlace y sus permisos. Un enlace roto, un bucle o un enlace a un directorio hacen fallar el paso con «el enlace no apunta a un archivo», sin tocar nada. Si una versión anterior ya sustituyó alguno de tus enlaces, vuelve a crearlo a mano.

## Si venías usando Antigravity o /tdd

Desde v1.31.0, pi-gomemory ya no instala `pi-antigravity`, no consulta la cuota de Google y no incluye el inspector `/tdd`. Al actualizar, `install` quita de `settings.json` las entradas de `pi-antigravity` que había escrito y borra `gomemory-tdd.ts` y `antigravity-prompt-guard.js` si siguen como se instalaron. Si los editaste, se quedan donde están y verás un aviso; bórralos tú y ejecuta `/reload`.

`~/.pi/agent/antigravity-accounts.json` guarda tu sesión de Google y no se toca. Si ya no lo usas, bórralo o revoca el acceso desde tu cuenta.

## Codemode y contexto

Desde v1.24.0, la instalación y `update` dejan Pi en modo **codemode híbrido**: añaden `+codemode` a `defaultTools` (y anotan que lo añadió pi-gomemory, para retirarlo al desinstalar) y escriben el perfil híbrido de `gomemory`. Si ejecutaste `pi-gomemory-setup codemode off`, esa preferencia persiste en `~/.pi-gomemory/codemode.json` y la instalación mantiene el modo directo sin tocar `defaultTools`. Consulta el estado con `pi-gomemory-setup codemode status`. Si `codemode on`, `install` o `update` fallan a medias, `settings.json` y `mcp.json` vuelven a su contenido anterior.

Desde v1.23.2, `install` y `update` avisan si el modo queda `parcial` (con `codemode off`, un `+codemode` que no añadió pi-gomemory). El aviso de la extensión duplicada de codebase-memory-mcp se retiró en v1.28.0 junto con esa herramienta. No cambian nada por su cuenta: el aviso dice qué comando ejecutar. Los detalles están en la [guía de uso](usage.md#codemode-y-contexto-vivo).

Después de instalar, usa `/reload` o abre una sesión nueva. `gomemory-context.ts` consulta `mem context` con el directorio del proyecto, espera hasta tres segundos y añade el contexto al prompt. No necesitas iniciar Pi desde el launcher para que se ejecute esta extensión. Si falla, se muestra una advertencia; usa `get_context()` o `mem context` para recuperar la memoria.

El nivel de compresión de ese contexto es un ajuste de cada proyecto en `mem`. Desde v1.33.0, el launcher lo pone en `max` al arrancar en un proyecto con `.memory/` que no tenga un nivel elegido, y respeta el que hayas fijado con `mem settings`. `install` no lo cambia porque no escribe en el directorio actual. Para desactivarlo, exporta `PI_GOMEMORY_COMPRESSION_DEFAULT=1`.

## Repositorio de skills

`pi-gomemory-setup install` reúne las skills en `~/.pi-gomemory/skills` y registra solo esa carpeta en el array `skills` de `~/.pi/agent/settings.json`, sin tocar el resto de tu configuración. Los 21 nombres embebidos tienen prioridad sobre los enlaces del anfitrión. Se elige una copia íntegra de `mem` según su marca `.gomemory-skill.json` y su versión; sin ella se usa la embebida. `gitlab-release` llega directamente de `mem skill gitlab-release`, con una copia íntegra de `mem` como respaldo para versiones anteriores del binario. La marca `.pi-gomemory` protege las copias de Pi que hayas editado. Las de los demás agentes se enlazan, en este orden de prioridad: `~/.agents/skills`, `~/.config/opencode/skills`, `~/.claude/skills`, `~/.codex/skills` y `~/.gemini/config/skills`. El instalador no escribe en esas fuentes. El launcher vuelve a sincronizar en cada arranque (`pi-gomemory-setup skills-sync`) y `pi-gomemory-setup doctor` muestra el total y las colisiones resueltas.

Desde v1.30.0, `install` y `update` también instalan o actualizan las skills externas `impeccable`, `frontend-design` y `playwright-cli` desde skills.sh con `npx skills` en `~/.agents/skills`, y las enlazan en `~/.pi-gomemory/skills`. Al arrancar Pi, `skills-update --if-due` las revisa en segundo plano como mucho una vez cada 24 h (respetando `PI_GOMEMORY_NO_UPDATE_CHECK`). Si falta `npx`, está activo `PI_GOMEMORY_SKIP_DEPS=1` o el modo lite, muestra el comando manual y sigue sin detener la instalación. `uninstall` conserva estas skills e indica cómo retirar cada una con `npx skills remove`.

Desde v1.34.0, cada skill externa está fijada a un commit de su repositorio oficial y al árbol Git de su carpeta. `npx skills add` se ejecuta con un HOME privado dentro de `~/.agents/skills`, y la skill solo se publica si su contenido coincide con el árbol fijado, incluidos los bits de ejecución. Si no coincide o la instalación falla, se conserva la copia anterior y se muestra un aviso con el comando manual. Una copia que ya coincide se deja como está. La sincronización tampoco enlaza en `~/.pi-gomemory/skills` una carpeta con esos nombres que no supere la verificación, venga del agente que venga. Pasar a una revisión nueva requiere una release de pi-gomemory que actualice el catálogo.

Desde v1.29.0, Pi comprueba las skills al iniciar cada sesión y después de un `mem update` lanzado desde Pi, así que no depende de arrancar con el launcher. Si `mem` trajo versiones nuevas, sincroniza y te avisa de que `/reload` las carga. Las copias que editaste a mano no se sobrescriben; si se quedaron atrás, Pi te avisa en amarillo y puedes reponerlas:

```bash
pi-gomemory-setup skills-sync --check                 # sale con 10 si hay skills desfasadas o editadas que difieren
pi-gomemory-setup skills-sync --restore hcd-verify    # repone una skill de gomemory editada
pi-gomemory-setup skills-update                       # instala impeccable, frontend-design y playwright-cli en su revisión fijada
```

`--restore` se niega si la carpeta contiene archivos adicionales a `SKILL.md` y la marca de Pi.

Desde v1.35.0 una instalación de `mem` sin marcas de procedencia no tiene prioridad sobre las embebidas. Para recibir sus copias necesitas una versión de `mem` que escriba `.gomemory-skill.json` y reinstalar su integración global. `doctor` informa del fallback y de los desfases que puede comparar. Consulta el [contrato de selección](usage.md#catálogo-de-skills-instaladas) y las [limitaciones de procedencia](known-issues.md#procedencia-y-versión-de-las-skills).

## Actualización

Al arrancar, `pi-gomemory` llama a `auto-update` antes de abrir Pi. Consulta las versiones de pi-gomemory, `pi`, `mem`, `codegraph` y `herdr` como mucho una vez por hora e instala las actualizaciones sin preguntar. Si falla una actualización, el launcher muestra el aviso y abre Pi.

Dentro de Pi, el pie muestra `↑ actualizaciones disponibles` mientras haya algo desactualizado. Con `/tokens` apagado, el aviso pasa al pie por defecto de Pi. Para instalar, ejecuta `deps-update` o usa `/componentes`. Este comando muestra cada componente con su versión instalada y la publicada, deja marcar o desmarcar las herramientas opcionales y ejecuta `sync` con lo marcado (plazo de 60 minutos). Si se actualizó `pi`, te pide reiniciar Pi.

```bash
pi-gomemory-setup version       # versión instalada
pi-gomemory-setup components --json   # estado de cada componente (consulta la red)
pi-gomemory-setup sync          # instala lo que falta y actualiza lo desactualizado (con lista si hay terminal)
pi-gomemory-setup sync --yes --skip=herdr   # sin lista y sin herdr; también --only=a,b y --json
pi-gomemory-setup deps-status   # lo desactualizado: última publicada según la consulta frente a la versión instalada real (sale con 10)
pi-gomemory-setup deps-update   # pi-gomemory con update; las herramientas, en un solo sync; los paquetes fijados, con pi install
pi-gomemory-setup update        # verifica suma y procedencia, reinstala y ejecuta sync
```

`sync --only` y `--skip` no pueden dejar fuera `pi` ni `mem`. Combinar las dos opciones, o nombrar algo que no es una herramienta (por ejemplo `pi-gomemory` o un paquete fijado), termina con código 2.

Desde la primera release con atestaciones, el actualizador rechaza el paquete si no coincide la suma, falta `gh` o no puede verificar la firma. El binario actual queda intacto. Para desactivar las comprobaciones automáticas (launcher, pie de Pi, `check-update` y `deps-refresh`), exporta `PI_GOMEMORY_NO_UPDATE_CHECK=1`. Desde v1.13.7 todos aplican la misma regla: sin definir, vacía, `0` o `false` (sin distinguir mayúsculas) dejan la comprobación activa, y cualquier otro valor la desactiva. Desde v1.13.5, `update` consulta siempre, aunque esa variable esté puesta, porque lo pides tú.

`deps-install` ya no instala nada desde v1.28.0, cuando se retiró codebase-memory-mcp: indica cómo actualizar cada herramienta con su propio comando y sale con 2. Con una release nueva, `update` vuelve a ejecutar `install` sin mostrar la lista, y ese `install` ejecuta `sync` una vez. Si pi-gomemory ya está al día, `update` ejecuta `sync` directamente. Si no puede consultar la última release, termina con error y sugiere `pi-gomemory-setup sync`.

Desde v1.13.5, `update` reinstala en el `BIN_DIR` registrado en `~/.pi-gomemory/manifest.json`, aunque la shell no tenga `PI_GOMEMORY_BIN_DIR`. Si la variable tiene valor, manda ella. Si el manifiesto existe pero no se puede leer, `update` falla antes de descargar nada y el binario no cambia.

## Desinstalar o reinstalar limpio

Para depurar un fallo o descartar restos de una instalación anterior:

```bash
pi-gomemory-setup uninstall --dry-run     # muestra qué se retiraría, sin tocar nada
pi-gomemory-setup uninstall               # muestra el plan y pide confirmación
pi-gomemory-setup uninstall --yes --verbose   # sin preguntar; detalla cada paso en ~/.pi-gomemory/uninstall.log
pi-gomemory-setup install                 # reinstalación limpia
```

Qué retira: extensiones `gomemory-*`, tema, launcher, skills embebidas intactas y enlaces de `~/.pi-gomemory/skills`, las entradas MCP `gomemory` y `codegraph` (y la heredada `codebase-memory` si la escribió pi-gomemory), el bloque de pi-gomemory en `~/.pi/agent/AGENTS.md`, el registro de skills y el tema en `settings.json`, las cachés y el manifiesto. Desde v1.15.0 reconoce también el perfil híbrido intacto y retira `+codemode` si el registro de propiedad indica que lo añadió pi-gomemory; conserva una activación previa del usuario. Desde v1.15.1 reconoce además el perfil híbrido publicado en v1.14.0, y el registro de propiedad guarda el archivo real de `settings.json`: si el enlace apunta ahora a otro destino, o el registro de v1.15.0 no lo identifica, `+codemode` se conserva con aviso. Un `codemode.json` ilegible o inválido aparece como `[fallido]` y se conserva junto con `+codemode`.

Solo borra lo que puede demostrar que instaló: compara la huella SHA256 de cada archivo con `~/.pi-gomemory/manifest.json`. Lo que editaste, tus skills, otros servidores MCP y cualquier clave ajena se conservan y aparecen como omitidos.

Desde v1.13.4, cada retirada se vuelve a comprobar justo antes de escribir. Si editaste algo mientras `uninstall` esperaba confirmación, se conserva y aparece como `[omitir] … — cambió después del plan`; si ya no existe, como `[omitir] … — ya no existe`. Si un archivo gestionado existe pero no se puede leer, aparece como `[fallido]` y el comando termina con error en lugar de decir que no queda nada.

Desde v1.13.5, el manifiesto es lo último que se retira y solo si nada falló. Si algo falla, se conserva y la salida lo indica con `[conservar] … — conservado por fallos previos`, para que el reintento todavía encuentre tu `BIN_DIR`. `--dry-run` lo muestra como «se retira si no hay fallos».

El launcher se busca en el `BIN_DIR` del manifiesto, en `PI_GOMEMORY_BIN_DIR`, en `~/.local/bin` y junto a `pi-gomemory-setup`. Desde v1.13.0, si esa última carpeta queda fuera de `HOME` y nada la respalda (por ejemplo, al ejecutar `HOME=/tmp/prueba pi-gomemory-setup uninstall` con el binario instalado), el launcher no se borra: aparece como `[omitir]` con el motivo «fuera de HOME y sin manifiesto». Retíralo a mano o repite con `PI_GOMEMORY_BIN_DIR`.

Nunca toca la memoria de gomemory (`mem`, su base de datos, `.gomemory/` ni `hcd/`) ni desinstala `pi`, `mem`, `codegraph` o `herdr`. Al terminar te recuerda cómo quitar cada una con su propio comando. También borra los temporales `.pi-gomemory-deps-*` que hubieran quedado en el directorio de binarios.

| Opción | Efecto |
|---|---|
| `--dry-run` | Lista el plan sin escribir nada. |
| `--yes` | Omite la confirmación. Sin terminal interactiva es obligatoria. |
| `--verbose` | Imprime cada acción y la guarda en `~/.pi-gomemory/uninstall.log`. |
| `--packages` | Quita también las entradas de `pi-cc-extensions` y `pi-antigravity` que fijaron versiones anteriores y `pi-cc-extensions.json` si no lo personalizaste. Desde HCD-097, `install` y `update` ya retiran `pi-cc-extensions` por su cuenta. |
| `--self` | Borra también el binario `pi-gomemory-setup` si está en la carpeta de instalación. |

Tras desinstalar queda la marca `~/.pi-gomemory/uninstalled`: un launcher que siga instalado ya no reinstala skills al arrancar, y `pi-gomemory-setup doctor` muestra «pi-gomemory no instalado». `install` retira la marca.

## Verificación

Ejecuta el diagnóstico integrado para confirmar que cada componente quedó en su lugar:

```bash
pi-gomemory-setup doctor
```

Deberías ver una salida como esta:

```text
╔════════════════════════════════════════════════════════════════════╗
║           DIAGNÓSTICO DEL HARNESS PI-GOMEMORY                      ║
╚════════════════════════════════════════════════════════════════════╝

  ✓ Binario pi                       /Users/usuario/.local/bin/pi
  ✓ Binario mem                      /Users/usuario/.local/bin/mem
  ✓ Binario codegraph                /Users/usuario/.local/bin/codegraph
  ✓ Tema gomemory en Pi              /Users/usuario/.pi/agent/themes/gomemory.json
  ✓ MCP gomemory                     conectado
  ✓ MCP codegraph                    conectado
  ✓ Banner gomemory                 cabecera gomemory activa
  ✓ Skills gomemory en Pi            22 skills cargadas
  ✓ TUI Status Bar & Tokens          extensión gomemory-status activa
  ✓ Launcher Herdr (pi-gomemory)     /Users/usuario/.local/bin/pi-gomemory
```

## Ajuste de PATH

Si tu terminal no encuentra los comandos, agrega `~/.local/bin` a tu archivo de configuración de shell (`~/.zshrc` o `~/.bashrc`):

```bash
export PATH="${HOME}/.local/bin:${PATH}"
```

El instalador de Pi puede dejar `pi` en `~/.pi/agent/bin` cuando ningún otro directorio candidato está en tu `PATH`. El launcher `pi-gomemory` ya busca ahí, y al terminar `install.sh` lista los directorios con herramientas instaladas que tu shell todavía no tiene, aunque la instalación haya fallado.
