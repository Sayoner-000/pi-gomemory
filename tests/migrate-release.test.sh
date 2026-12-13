#!/usr/bin/env bash
# Ejecuta la guía con una release anterior y un candidato firmados/descargados por separado.
set -euo pipefail

root=$(cd -- "$(dirname -- "$0")/.." && pwd)
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
awk '
  /^## Instalación verificada$/ { section=1; next }
  section && /^```bash$/ { block=1; next }
  block && /^```$/ { found=1; exit }
  block { print }
  END { if (!found) exit 1 }
' "$root/docs/installation.md" > "$work/guide.sh" || { echo 'Falta la receta de instalación verificada.' >&2; exit 1; }
bash -n "$work/guide.sh"
[[ ${1:-} != --doc-check ]] || exit 0

legacy=$(cd -- "${1:?directorio de v1.48.4}" && pwd)
candidate=$(cd -- "${2:?directorio del candidato}" && pwd)
tag=${3:?versión del candidato}
ref=${4:-refs/heads/main}
case "$ref" in
  refs/heads/main) ;;
  refs/heads/test/hcd-129-attestation)
    # Adaptar solo el firmante de la copia de prueba, no el texto publicado.
    awk '{ gsub(/refs\/heads\/main/, "refs/heads/test/hcd-129-attestation"); print }' "$work/guide.sh" > "$work/guide-test.sh"
    ;;
  *) echo "Ref de prueba no prevista: $ref" >&2; exit 2 ;;
esac

os=$(uname -s | tr '[:upper:]' '[:lower:]')
case "$(uname -m)" in
  arm64|aarch64) arch=arm64 ;;
  x86_64|amd64) arch=amd64 ;;
  *) exit 2 ;;
esac
old="pi-gomemory-setup_v1.48.4_${os}_${arch}.tar.gz"
archive="$legacy/$old"
if command -v sha256sum >/dev/null; then sum=$(sha256sum "$archive"); else sum=$(shasum -a 256 "$archive"); fi
expected=$(awk -v name="$old" '$2==name {print $1}' "$legacy/SHA256SUMS")
[[ -n $expected && ${sum%% *} == "$expected" ]]

home="$work/home"
bin="$home/bin personalizado"
setup="$bin/pi-gomemory-setup"
mkdir -p "$bin" "$work/shim" "$work/launch"
run() {
  env -i PATH="$work/shim:$PATH" HOME="$home" PI_GOMEMORY_BIN_DIR="$bin" \
    PI_GOMEMORY_SKIP_DEPS=1 PI_GOMEMORY_SYNC_YES=1 PI_GOMEMORY_NO_UPDATE_CHECK="$check" \
    HCD_CALLS="$work/calls" HCD_REAL_SETUP="$real_setup" "$@"
}
cat > "$work/shim/pi" <<'PI'
#!/bin/sh
printf 'Pi: %s [%s]\n' "$PI_GOMEMORY_RUNNING_VERSION" "$(command -v pi-gomemory-setup)"
PI
chmod +x "$work/shim/pi"
wrap_setup() {
  mv "$setup" "$real_setup"
  cat > "$setup" <<'SETUP'
#!/bin/sh
printf '%s\n' "$1" >> "$HCD_CALLS"
# Registrar si el launcher intenta autoactualizar, sin instalar dependencias de terceros.
[ "$1" = auto-update ] && exit 0
exec "$HCD_REAL_SETUP" "$@"
SETUP
  chmod +x "$setup"
}
launch_and_check() {
  local version=$1 output
  output=$(cd "$work/launch"; run "$bin/pi-gomemory")
  if ! printf '%s\n' "$output" | grep -Fx "Pi: $version [$setup]"; then
    printf 'El launcher no usó %s (%s): %s\n' "$setup" "$version" "$output" >&2
    return 1
  fi
}

# Crear una instalación real de v1.48.4, sin descargar dependencias.
check=1
real_setup="$bin/.legacy"
tar -xOzf "$archive" pi-gomemory-setup > "$setup"
chmod +x "$setup"
run "$setup" install --yes --no-fonts > "$work/legacy.log" || { tail -n 30 "$work/legacy.log" >&2; exit 1; }
wrap_setup
launch_and_check v1.48.4
if grep -Fxq auto-update "$work/calls"; then echo 'Se invocó el actualizador antiguo' >&2; exit 1; fi

# Ejecutar los comandos documentados, con gh real y sin token ni sesión previa.
if [[ "$ref" != refs/heads/main ]]; then
  if (cd "$candidate"; printf '%s\n' "$tag" | run bash "$work/guide.sh") > "$work/official.log" 2>&1; then
    echo 'La guía oficial aceptó la firma de la rama de prueba.' >&2
    exit 1
  fi
  grep -F 'No se pudo verificar la procedencia' "$work/official.log"
  launch_and_check v1.48.4
  guide="$work/guide-test.sh"
else
  guide="$work/guide.sh"
fi
(cd "$candidate"; printf '%s\n' "$tag" | run bash "$guide") > "$work/migrate.log" 2>&1 || { tail -n 40 "$work/migrate.log" >&2; exit 1; }
[[ $(run "$setup" version --verbose) == "$tag (release oficial)" ]]
run node -e 'const m = require(process.env.HOME + "/.pi-gomemory/manifest.json"); if (m.version !== process.argv[1] || m.bin_dir !== process.env.PI_GOMEMORY_BIN_DIR) process.exit(1)' "$tag"
launch_and_check "$tag"
if grep -Fxq auto-update "$work/calls"; then echo 'Se actualizó antes de comprobar el binario nuevo.' >&2; exit 1; fi

# Comprobar que quitar la pausa vuelve a conectar el arranque con el binario nuevo.
real_setup="$bin/.migrated"
wrap_setup
check=0
launch_and_check "$tag"
grep -Fx auto-update "$work/calls"
printf '%s/%s: migración v1.48.4 -> %s, bin_dir conservado. Firmante: %s\n' "$os" "$arch" "$tag" "$ref"
