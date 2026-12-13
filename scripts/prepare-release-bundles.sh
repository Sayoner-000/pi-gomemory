#!/usr/bin/env bash
# Un bundle de GitHub puede firmar varios paquetes; comprobar los cuatro antes de adjuntarlo.
set -euo pipefail

tag=${1:?falta la etiqueta}
dist=${2:?falta el directorio de paquetes}
bundle=${3:?falta el bundle de GitHub}
[[ -s "$bundle" ]] || { echo 'El bundle de GitHub no existe o está vacío.' >&2; exit 1; }

clean_home=$(mktemp -d)
trap 'rm -rf -- "$clean_home"' EXIT
packages=()
for platform in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do
  name="pi-gomemory-setup_${tag}_${platform}.tar.gz"
  archive="$dist/$name"
  [[ -f "$archive" ]] || { echo "Falta $name." >&2; exit 1; }
  sum=$(shasum -a 256 -- "$archive")
  if ! env -i PATH="$PATH" HOME="$clean_home" GH_PROMPT_DISABLED=1 \
    gh attestation verify "$archive" --bundle "$bundle" \
    --repo Sayoner-000/pi-gomemory \
    --cert-identity 'https://github.com/Sayoner-000/pi-gomemory/.github/workflows/release.yml@refs/heads/main' \
    --source-ref refs/heads/main --deny-self-hosted-runners --format json | \
    jq -e --arg name "$name" --arg digest "${sum%% *}" \
      'any(.[].verificationResult.statement.subject[]; .name == $name and .digest.sha256 == $digest)' >/dev/null; then
    echo "No se pudo verificar nombre y digest de $name en la atestación." >&2
    exit 1
  fi
  packages+=("$archive")
done

for archive in "${packages[@]}"; do
  cp -- "$bundle" "$archive.bundle.jsonl"
  printf 'Verificado: %s\n' "${archive##*/}"
done
