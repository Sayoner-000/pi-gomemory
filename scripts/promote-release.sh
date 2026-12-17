#!/usr/bin/env bash
# Publica como latest el borrador verificado de una release y comprueba, sin
# sesión de gh, que las URL públicas sirven los mismos bytes del candidato.
set -euo pipefail

tag=${1:?falta la etiqueta}
dist=${2:?falta el directorio de paquetes}
repo=${3:-Sayoner-000/pi-gomemory}
base="https://github.com/$repo/releases"
attempts=${PROMOTE_ATTEMPTS:-20}
pause=${PROMOTE_SLEEP:-15}

if [[ ! "$tag" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  echo "Etiqueta estable no válida: $tag" >&2
  exit 1
fi
[[ -s "$dist/SHA256SUMS" ]] || { echo "Falta o está vacío $dist/SHA256SUMS." >&2; exit 1; }
(cd "$dist" && sha256sum --check --strict SHA256SUMS >/dev/null)

files=("$dist/SHA256SUMS")
for platform in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do
  archive="$dist/pi-gomemory-setup_${tag}_${platform}.tar.gz"
  [[ -s "$archive" && -s "${archive}.bundle.jsonl" ]] || { echo "Falta la pareja de $platform en $dist." >&2; exit 1; }
  files+=("$archive" "${archive}.bundle.jsonl")
done

# Repetir la ejecución no falla: si ya está publicada solo se verifica.
is_draft=$(gh release view "$tag" --repo "$repo" --json isDraft --jq .isDraft)
if [[ "$is_draft" == "true" ]]; then
  gh release edit "$tag" --repo "$repo" --draft=false --latest
else
  echo "La release $tag ya estaba publicada; solo se verifica."
fi

# Descargas anónimas: sin GH_TOKEN ni configuración de gh.
public_get() {
  env -i PATH="$PATH" HOME="$work" curl -q --proto '=https' --connect-timeout 15 --max-time 120 -fsSL "$@"
}

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT

for f in "${files[@]}"; do
  name=${f##*/}
  ok=0
  for ((i = 1; i <= attempts; i++)); do
    if public_get "$base/download/$tag/$name" -o "$work/$name" 2>/dev/null && cmp -s "$f" "$work/$name"; then
      ok=1
      break
    fi
    sleep "$pause"
  done
  ((ok)) || { echo "La URL pública de $name no sirve los bytes del candidato." >&2; exit 1; }
done

# La caché de GitHub tarda en mover /releases/latest.
for ((i = 1; i <= attempts; i++)); do
  latest=$(public_get -o /dev/null -w '%{url_effective}' "$base/latest" 2>/dev/null || true)
  if [[ "$latest" == "$base/tag/$tag" ]]; then
    printf 'Release %s publicada como latest; %d archivos verificados desde las URL públicas.\n' "$tag" "${#files[@]}"
    exit 0
  fi
  sleep "$pause"
done
echo "/releases/latest no apunta a $tag (último: ${latest:-sin respuesta})." >&2
exit 1
