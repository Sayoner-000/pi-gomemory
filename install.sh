#!/usr/bin/env bash
# ==============================================================================
# pi-gomemory — Script de instalación del harness todo-en-uno
# Repositorio: https://github.com/Sayoner-000/pi-gomemory
# ==============================================================================
set -euo pipefail

# Colores y estilo
C_RESET="\033[0m"
C_CYAN="\033[38;2;6;193;238m"
C_BRILLO="\033[38;2;34;227;247m"
C_MUTED="\033[38;2;145;169;197m"
C_ERROR="\033[38;2;255;119;127m"
C_SUCCESS="\033[38;2;46;204;113m"

REPO="Sayoner-000/pi-gomemory"
INSTALL_DIR="${PI_GOMEMORY_BIN_DIR:-${HOME}/.local/bin}"
# Sin PI_GOMEMORY_VERSION se instala la última release (HCD-076): la etiqueta
# concreta se resuelve solo al descargar. Se comprueban suma y procedencia.
VERSION="${PI_GOMEMORY_VERSION:-}"
LATEST_URL="${PI_GOMEMORY_LATEST_URL:-https://github.com/${REPO}/releases/latest}"

echo -e "${C_CYAN}╔════════════════════════════════════════════════════════════════════╗${C_RESET}"
echo -e "${C_BRILLO}║         INSTALADOR DE PI-GOMEMORY PARA PI CODING AGENT             ║${C_RESET}"
echo -e "${C_CYAN}╚════════════════════════════════════════════════════════════════════╝${C_RESET}"
echo ""

# 1. Detección de Sistema Operativo y Arquitectura
OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
ARCH="$(uname -m)"

case "${ARCH}" in
  x86_64|amd64)
    ARCH="amd64"
    ;;
  arm64|aarch64)
    ARCH="arm64"
    ;;
  *)
    echo -e "${C_ERROR}✗ Arquitectura no soportada: ${ARCH}${C_RESET}" >&2
    exit 1
    ;;
esac

# Soporte oficial: Linux (cualquier distribución) y Windows mediante WSL 2, que
# se identifica como linux y usa el mismo binario. macOS se instala sin soporte
# (paquete de compilación cruzada, sin pruebas) para no romper los Mac existentes.
case "${OS}" in
  linux)
    if grep -qiE 'microsoft|wsl' /proc/version 2>/dev/null; then
      echo -e "${C_MUTED}→ Entorno WSL detectado: se usa el binario de Linux.${C_RESET}"
    fi
    ;;
  darwin)
    echo -e "${C_MUTED}⚠ macOS no tiene soporte oficial (solo Linux y Windows con WSL 2): se instala el paquete sin pruebas en macOS.${C_RESET}"
    ;;
  mingw*|msys*|cygwin*)
    echo -e "${C_ERROR}✗ Windows nativo no está soportado. Abre una distribución Linux en WSL 2 (wsl --install -d Ubuntu) y ejecuta allí el instalador.${C_RESET}" >&2
    exit 1
    ;;
  *)
    echo -e "${C_ERROR}✗ Sistema operativo no soportado: ${OS}. Usa Linux o Windows con WSL 2.${C_RESET}" >&2
    exit 1
    ;;
esac

mkdir -p "${INSTALL_DIR}"

# 2. Obtener o compilar el binario pi-gomemory-setup
SETUP_BIN="${INSTALL_DIR}/pi-gomemory-setup"

# Opción A: compilar solo si el directorio actual es el código fuente de pi-gomemory
if [ -f "./go.mod" ] && grep -q '^module pi-gomemory$' ./go.mod && command -v go &>/dev/null; then
  echo -e "${C_MUTED}==> Compilando binario autocontenido desde código fuente local con Go...${C_RESET}"
  LOCAL_VERSION="$(git describe --tags --always --dirty 2>/dev/null || echo dev)"
  BUILD_TMP="$(mktemp "${INSTALL_DIR}/.pi-gomemory-setup.XXXXXX")"
  trap 'rm -f "${BUILD_TMP}"' EXIT
  # buildSource=local, como make build: update y la autoactualización lo
  # sustituyen por la release oficial (HCD-109, HCD-122).
  go build -trimpath -ldflags="-s -w -X main.version=${LOCAL_VERSION} -X main.buildSource=local" -o "${BUILD_TMP}" .
  chmod +x "${BUILD_TMP}"
  mv -f "${BUILD_TMP}" "${SETUP_BIN}"
  echo -e "${C_SUCCESS}✓ Binario ${LOCAL_VERSION} compilado en: ${SETUP_BIN}${C_RESET}"
else
  # Opción B: Descargar release desde GitHub (o desde PI_GOMEMORY_BASE_URL)
  if ! command -v gh &>/dev/null; then
    echo -e "${C_ERROR}✗ Se requiere GitHub CLI (gh) para verificar el paquete. Instálalo desde https://cli.github.com/ o desde tu gestor de paquetes de confianza.${C_RESET}" >&2
    exit 1
  fi
  VERSION_PATTERN='^v[0-9]+\.[0-9]+\.[0-9]+([.+-][0-9A-Za-z.+-]*)?$'
  if [ -z "${VERSION}" ]; then
    echo -e "${C_MUTED}==> Resolviendo la última release desde ${LATEST_URL}...${C_RESET}"
    LOCATION=""
    if command -v curl &>/dev/null; then
      LOCATION="$(curl -sS -o /dev/null -w '%{redirect_url}' "${LATEST_URL}" 2>/dev/null || true)"
    elif command -v wget &>/dev/null; then
      LOCATION="$(wget --max-redirect=0 -S -O /dev/null "${LATEST_URL}" 2>&1 | awk 'tolower($1) == "location:" {print $2}' | tail -n 1 | tr -d '\r' || true)"
    fi
    VERSION="${LOCATION##*/releases/tag/}"
    VERSION="${VERSION%/}"
    if ! [[ "${VERSION}" =~ ${VERSION_PATTERN} ]]; then
      echo -e "${C_ERROR}✗ No se pudo resolver la última release desde ${LATEST_URL}. Fija una versión con PI_GOMEMORY_VERSION=vX.Y.Z y repite.${C_RESET}" >&2
      exit 1
    fi
    echo -e "${C_MUTED}    Última release: ${VERSION}${C_RESET}"
  elif ! [[ "${VERSION}" =~ ${VERSION_PATTERN} ]]; then
    echo -e "${C_ERROR}✗ Fija una versión válida con PI_GOMEMORY_VERSION=vX.Y.Z.${C_RESET}" >&2
    exit 1
  fi
  TARBALL="pi-gomemory-setup_${VERSION}_${OS}_${ARCH}.tar.gz"
  BASE_URL="${PI_GOMEMORY_BASE_URL:-https://github.com/${REPO}/releases/download/${VERSION}}"
  TMP_DIR="$(mktemp -d 2>/dev/null || mktemp -d -t 'pi-gomemory')"
  # Temporal junto al binario final: si cp, chmod o mv fallan, el trap lo retira.
  STAGE="${SETUP_BIN}.tmp.$$"
  trap 'rm -rf "${TMP_DIR}"; rm -f "${STAGE}"' EXIT

  download() { # download <url> <destino>
    if command -v curl &>/dev/null; then
      curl -fsSL "$1" -o "$2"
    elif command -v wget &>/dev/null; then
      wget -qO "$2" "$1"
    else
      echo -e "${C_ERROR}✗ Se requiere 'curl' o 'wget' para descargar el paquete.${C_RESET}" >&2
      exit 1
    fi
  }

  echo -e "${C_MUTED}==> Descargando ${TARBALL} desde ${BASE_URL}...${C_RESET}"
  if ! download "${BASE_URL}/${TARBALL}" "${TMP_DIR}/${TARBALL}" \
     || ! download "${BASE_URL}/SHA256SUMS" "${TMP_DIR}/SHA256SUMS"; then
    echo -e "${C_ERROR}✗ No se pudo descargar el paquete o SHA256SUMS desde ${BASE_URL}${C_RESET}" >&2
    exit 1
  fi

  echo -e "${C_MUTED}==> Verificando suma SHA256...${C_RESET}"
  EXPECTED="$(awk -v f="${TARBALL}" '$2 == f || $2 == "*"f {print $1}' "${TMP_DIR}/SHA256SUMS")"
  if command -v sha256sum &>/dev/null; then
    ACTUAL="$(sha256sum "${TMP_DIR}/${TARBALL}" | awk '{print $1}')"
  else
    ACTUAL="$(shasum -a 256 "${TMP_DIR}/${TARBALL}" | awk '{print $1}')"
  fi
  if [ -z "${EXPECTED}" ] || [ "${EXPECTED}" != "${ACTUAL}" ]; then
    echo -e "${C_ERROR}✗ La suma SHA256 de ${TARBALL} no coincide con SHA256SUMS; se aborta.${C_RESET}" >&2
    exit 1
  fi

  BUNDLE="${TARBALL}.bundle.jsonl"
  if ! download "${BASE_URL}/${BUNDLE}" "${TMP_DIR}/${BUNDLE}"; then
    echo -e "${C_ERROR}✗ No se pudo descargar la atestación de ${TARBALL}; se aborta.${C_RESET}" >&2
    exit 1
  fi

  echo -e "${C_MUTED}==> Verificando procedencia...${C_RESET}"
  mkdir "${TMP_DIR}/gh-home"
  # Solo cuentan los sujetos que devuelve gh después de verificar la firma.
  # Cada fila conserva nombre y digest del mismo sujeto, sin necesitar jq aparte.
  if ! env -i PATH="${PATH}" HOME="${TMP_DIR}/gh-home" GH_PROMPT_DISABLED=1 \
    gh attestation verify "${TMP_DIR}/${TARBALL}" --bundle "${TMP_DIR}/${BUNDLE}" \
    --repo "${REPO}" --cert-identity "https://github.com/${REPO}/.github/workflows/release.yml@refs/heads/main" \
    --source-ref refs/heads/main --deny-self-hosted-runners --format json \
    --jq '.[].verificationResult.statement.subject[] | [.name, .digest.sha256] | @tsv' | \
    grep -Fx -- "$(printf '%s\t%s' "${TARBALL}" "${ACTUAL}")" >/dev/null; then
    echo -e "${C_ERROR}✗ No se pudo verificar la procedencia de ${TARBALL}; se aborta. Comprueba la conexión y que gh admite attestation verify.${C_RESET}" >&2
    exit 1
  fi

  echo -e "${C_MUTED}==> Extrayendo binario...${C_RESET}"
  tar -xzf "${TMP_DIR}/${TARBALL}" -C "${TMP_DIR}"
  # Temporal + rename en el mismo directorio: sobrescribir en su sitio un binario
  # en ejecución falla en Linux con "Text file busy".
  cp "${TMP_DIR}/pi-gomemory-setup" "${STAGE}"
  chmod +x "${STAGE}"
  mv -f "${STAGE}" "${SETUP_BIN}"
  echo -e "${C_SUCCESS}✓ Binario instalado en: ${SETUP_BIN}${C_RESET}"
fi

chmod +x "${SETUP_BIN}"

# 3. Ejecutar la orquestación de instalación completa. La entrada va a
#    /dev/null: con `curl | bash` la entrada de este script es el propio script
#    y los instaladores que lance `install` no deben consumirla (HCD-062).
#    Las preguntas que necesiten hacer las leen ellos de /dev/tty.
echo ""
INSTALL_STATUS=0
PI_GOMEMORY_BIN_DIR="${INSTALL_DIR}" "${SETUP_BIN}" install </dev/null || INSTALL_STATUS=$?

# 4. Verificación de PATH, también si install falló: solo los directorios
#    conocidos donde quedó alguna herramienta y que el shell no tiene.
echo ""
MISSING_DIRS=()
# Los tool salen del catálogo único del binario (HCD-076).
TOOLS="$("${SETUP_BIN}" components --names </dev/null 2>/dev/null || true)"
for dir in "${INSTALL_DIR}" "${HOME}/.local/bin" "${HOME}/.pi/agent/bin" "${HOME}/.gomemory/bin"; do
  [[ ":${PATH}:" == *":${dir}:"* ]] && continue
  # shellcheck disable=SC2086 # TOOLS es una lista de nombres separados por líneas
  for tool in pi-gomemory-setup pi-gomemory ${TOOLS}; do
    if [ -x "${dir}/${tool}" ]; then
      case " ${MISSING_DIRS[*]:-} " in *" ${dir} "*) ;; *) MISSING_DIRS+=("${dir}") ;; esac
      break
    fi
  done
done
if [ "${#MISSING_DIRS[@]}" -gt 0 ]; then
  echo -e "${C_BRILLO}Nota importante sobre PATH:${C_RESET}"
  echo -e "${C_MUTED}Agrega estos directorios a tu PATH en tu shell profile (~/.zshrc o ~/.bashrc):${C_RESET}"
  for dir in "${MISSING_DIRS[@]}"; do
    echo -e "  export PATH=\"${dir}:\$PATH\""
  done
  echo ""
fi

if [ "${INSTALL_STATUS}" -ne 0 ]; then
  echo -e "${C_ERROR}✗ La instalación no terminó (código ${INSTALL_STATUS}). Revisa el mensaje anterior y vuelve a ejecutar el instalador.${C_RESET}" >&2
  exit "${INSTALL_STATUS}"
fi

echo -e "${C_SUCCESS}✓ Instalación finalizada. Ahora puedes ejecutar '${C_BRILLO}pi-gomemory${C_SUCCESS}' para iniciar Pi en Herdr.${C_RESET}"
