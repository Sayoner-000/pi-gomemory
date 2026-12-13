package installer

import (
	"fmt"
	"os"
	"path/filepath"
)

// GenerateHarnessScript genera el contenido del script lanzador pi-gomemory para Herdr.
func GenerateHarnessScript() string {
	return `#!/usr/bin/env bash
# ==============================================================================
# pi-gomemory — Harness para Pi Coding Agent en Herdr con gomemory
# ==============================================================================
set -euo pipefail

# 1. Asegurar entorno de terminal e integración con Herdr
export HERDR_ENV="${HERDR_ENV:-1}"
export COLORTERM="${COLORTERM:-truecolor}"
export TERM="${TERM:-xterm-256color}"
export GOMEMORY_THEME="${GOMEMORY_THEME:-dark}"
export GOMEMORY_CLIENT="pi"

# 2. Asegurar acceso prioritario a binarios locales (incluido el directorio del
#    propio launcher, donde también vive pi-gomemory-setup)
SELF_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
export PATH="${SELF_DIR}:${HOME}/.local/bin:${HOME}/.pi/agent/bin:${HOME}/.gomemory/bin:${PATH}"

# 3b. Actualizaciones del meta-harness y sus dependencias (HCD-109). Antes de
#     abrir Pi, auto-update consulta la red (como mucho una vez por hora y con
#     timeout corto) y, si hay versiones nuevas, las instala sin preguntar por
#     el canal oficial de cada componente; un build local se reemplaza por la
#     release. Sin red o con un fallo, Pi se abre igualmente.
#     PI_GOMEMORY_NO_UPDATE_CHECK sigue la regla de pi-gomemory-setup: vacía, 0 o
#     false (sin distinguir mayúsculas ni espacios) dejan la comprobación activa;
#     cualquier otro valor la desactiva (HCD-037). Compatible con bash 3.2.
update_check_disabled() {
  local v="${PI_GOMEMORY_NO_UPDATE_CHECK:-}"
  v="${v#"${v%%[![:space:]]*}"}"
  v="${v%"${v##*[![:space:]]}"}"
  v="$(printf '%s' "$v" | tr '[:upper:]' '[:lower:]')"
  [ -n "$v" ] && [ "$v" != "0" ] && [ "$v" != "false" ]
}
if ! update_check_disabled && command -v pi-gomemory-setup &>/dev/null; then
  AUTO_UPDATE_REPORT="$(mktemp "${TMPDIR:-/tmp}/pi-gomemory-autoupdate.XXXXXX" 2>/dev/null || true)"
  if [ -n "${AUTO_UPDATE_REPORT}" ]; then
    PI_GOMEMORY_AUTO_UPDATE_REPORT="${AUTO_UPDATE_REPORT}" pi-gomemory-setup auto-update || true
    if [ -s "${AUTO_UPDATE_REPORT}" ]; then
      IFS= read -r PI_GOMEMORY_STARTUP_UPDATE_NOTICE < "${AUTO_UPDATE_REPORT}" || true
      export PI_GOMEMORY_STARTUP_UPDATE_NOTICE
    fi
    rm -f "${AUTO_UPDATE_REPORT}" || true
  else
    pi-gomemory-setup auto-update || true
  fi
fi

#     Las versiones del banner se leen después de auto-update: si la persona
#     acaba de actualizar, Pi debe mostrar las nuevas y no las anteriores.
if command -v pi-gomemory-setup &>/dev/null; then
  export PI_GOMEMORY_RUNNING_VERSION="$(pi-gomemory-setup version 2>/dev/null || true)"
fi
if command -v mem &>/dev/null; then
  export GOMEMORY_INSTALLED_VERSION="$(mem --version 2>/dev/null || true)"
fi

# 3c. Repositorio central de skills: reúne las de gomemory y las de los agentes
#     del anfitrión en ~/.pi-gomemory/skills (solo enlaces, rápido)
if command -v pi-gomemory-setup &>/dev/null; then
  pi-gomemory-setup skills-sync >/dev/null 2>&1 || true
fi

# 3. Comprobar que pi y mem estén presentes
if ! command -v pi &>/dev/null; then
  echo -e "\033[38;2;255;119;127m[ERROR]\033[0m No se encontró 'pi' en PATH." >&2
  exit 1
fi

# 3e. Razonamiento compacto en cada arranque (HCD-112). Pi guarda cada Ctrl+T
#     en settings.json; una expansión dejaba hideThinkingBlock=false para
#     siempre. Se restablece a true antes de abrir Pi; Ctrl+T sigue alternando
#     dentro de la sesión. PI_GOMEMORY_THINKING_DEFAULT lo desactiva con la
#     regla de HCD-037.
thinking_default_disabled() {
  local v="${PI_GOMEMORY_THINKING_DEFAULT:-}"
  v="${v#"${v%%[![:space:]]*}"}"
  v="${v%"${v##*[![:space:]]}"}"
  v="$(printf '%s' "$v" | tr '[:upper:]' '[:lower:]')"
  [ -n "$v" ] && [ "$v" != "0" ] && [ "$v" != "false" ]
}
if ! thinking_default_disabled && command -v pi-gomemory-setup &>/dev/null; then
  pi-gomemory-setup thinking-default >/dev/null 2>&1 || true
fi

# 3d. Compresión de contexto max por defecto (HCD-091). mem guarda el ajuste
#     por proyecto en <raíz git>/.memory/settings.json: solo se aplica si el
#     proyecto ya está inicializado y la persona no eligió un nivel. Se
#     desactiva con PI_GOMEMORY_COMPRESSION_DEFAULT, con la regla de HCD-037.
compression_default_disabled() {
  local v="${PI_GOMEMORY_COMPRESSION_DEFAULT:-}"
  v="${v#"${v%%[![:space:]]*}"}"
  v="${v%"${v##*[![:space:]]}"}"
  v="$(printf '%s' "$v" | tr '[:upper:]' '[:lower:]')"
  [ -n "$v" ] && [ "$v" != "0" ] && [ "$v" != "false" ]
}
if ! compression_default_disabled && command -v mem &>/dev/null; then
  MEM_ROOT="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
  if [ -d "${MEM_ROOT}/.memory" ] && ! grep -q '"context_compression_level"' "${MEM_ROOT}/.memory/settings.json" 2>/dev/null; then
    (cd "${MEM_ROOT}" && mem settings --compression-level=max >/dev/null 2>&1) || true
  fi
fi

# 4. Cargar contexto de gomemory si estamos en un proyecto inicializado
GOMEMORY_ARGS=()
if [ -f ".gomemory/memories.db" ] && command -v mem &>/dev/null; then
  CTX="$(mem context 2>/dev/null || true)"
  if [ -n "${CTX}" ]; then
    # Evitar desbordar el límite de tamaño de argumentos del kernel (≈128 KiB).
    # Si excede 65536 bytes UTF-8, se trunca por bytes sin partir un carácter multibyte.
    if [ "$(printf '%s' "${CTX}" | wc -c)" -gt 65536 ]; then
      CTX="$(printf '%s' "${CTX}" | LC_ALL=C bash -c '
        c="$(head -c 65537)"
        if [ "${#c}" -gt 65536 ]; then
          next="${c:65536:1}"
          c="${c:0:65536}"
          nb="$(printf "%s" "$next" | od -An -tu1 | tr -d "[:space:]")"
          if [ "${nb:-0}" -ge 128 ] && [ "${nb:-0}" -lt 192 ]; then
            while [ -n "$c" ]; do
              last="${c:${#c}-1:1}"
              lb="$(printf "%s" "$last" | od -An -tu1 | tr -d "[:space:]")"
              c="${c:0:${#c}-1}"
              if [ "${lb:-0}" -lt 128 ] || [ "${lb:-0}" -ge 192 ]; then
                break
              fi
            done
          fi
        fi
        printf "%s" "$c"
      ')"
    fi
    GOMEMORY_ARGS+=(--append-system-prompt "${CTX}")
  fi
fi

# 5. Ejecutar Pi respetando el tema guardado por su selector.
if [ ${#GOMEMORY_ARGS[@]} -gt 0 ]; then
  exec pi "${GOMEMORY_ARGS[@]}" "$@"
else
  exec pi "$@"
fi
`
}

// InstallHarness instala el ejecutable pi-gomemory en localBinDir (~/.local/bin).
func InstallHarness(localBinDir string) error {
	if err := os.MkdirAll(localBinDir, 0755); err != nil {
		return fmt.Errorf("crear dir local bin %s: %w", localBinDir, err)
	}
	targetScript := filepath.Join(localBinDir, "pi-gomemory")
	if err := writeFileAtomic(targetScript, []byte(GenerateHarnessScript()), 0755); err != nil {
		return fmt.Errorf("instalar script en %s: %w", targetScript, err)
	}
	return nil
}
