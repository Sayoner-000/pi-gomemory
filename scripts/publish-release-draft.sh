#!/usr/bin/env bash
# Sube y verifica las cuatro parejas tarball-bundle y SHA256SUMS en un borrador de GitHub Release.
set -euo pipefail

tag=${1:?falta la etiqueta}
dist=${2:?falta el directorio de paquetes}
repo=${3:-Sayoner-000/pi-gomemory}

if [[ ! "$tag" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  echo "Etiqueta estable no válida: $tag" >&2
  exit 1
fi

sums="$dist/SHA256SUMS"
[[ -s "$sums" ]] || { echo "Falta o está vacío $sums." >&2; exit 1; }

files=("$sums")
for platform in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do
  name="pi-gomemory-setup_${tag}_${platform}.tar.gz"
  archive="$dist/$name"
  bundle="${archive}.bundle.jsonl"
  [[ -s "$archive" ]] || { echo "Falta o está vacío $name." >&2; exit 1; }
  [[ -s "$bundle" ]] || { echo "Falta o está vacío ${name}.bundle.jsonl." >&2; exit 1; }
  if ! awk -v f="$name" '$2 == f || $2 == "*"f { found=1 } END { exit !found }' "$sums"; then
    echo "SHA256SUMS no incluye $name." >&2
    exit 1
  fi
  files+=("$archive" "$bundle")
done

if command -v sha256sum >/dev/null 2>&1; then
  (cd "$dist" && sha256sum --check --strict SHA256SUMS >/dev/null)
else
  (cd "$dist" && shasum -a 256 -c SHA256SUMS >/dev/null)
fi

if is_draft=$(gh release view "$tag" --repo "$repo" --json isDraft --jq .isDraft 2>/dev/null); then
  if [[ "$is_draft" != "true" ]]; then
    echo "La release $tag ya está publicada; no se sobrescribe." >&2
    exit 1
  fi
  gh release upload "$tag" "${files[@]}" --repo "$repo" --clobber
else
  notes_args=(--generate-notes)
  if [[ -f "docs/releases/${tag}.md" ]]; then
    notes_args=(--notes-file "docs/releases/${tag}.md")
  fi
  gh release create "$tag" "${files[@]}" --repo "$repo" --draft --verify-tag --title "$tag" "${notes_args[@]}"
fi

release_json=$(gh release view "$tag" --repo "$repo" --json isDraft,assets)
if ! printf '%s\n' "$release_json" | jq -e '.isDraft == true' >/dev/null; then
  echo "La release $tag no permanece en borrador." >&2
  exit 1
fi

for f in "${files[@]}"; do
  name=${f##*/}
  size=$(wc -c < "$f" | tr -d ' ')
  if ! printf '%s\n' "$release_json" | jq -e --arg name "$name" --argjson size "$size" \
    'any(.assets[]; .name == $name and .size == $size)' >/dev/null; then
    echo "Falta o no coincide el tamaño del asset $name en el borrador $tag." >&2
    exit 1
  fi
done

printf 'Borrador %s verificado con %d assets (4 tarballs, 4 bundles y SHA256SUMS).\n' "$tag" "${#files[@]}"
