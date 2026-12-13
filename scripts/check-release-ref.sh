#!/usr/bin/env bash
# Validar que el tag remoto autoriza este commit de main, no elegir qué compilar.
set -euo pipefail

ref=${1:-}
protected=${2:-}
sha=${3:-}
tag=${4:-}
remote=${5:-origin}

if [[ "$ref" != refs/heads/main || "$protected" != true ]]; then
  echo 'La release debe ejecutarse desde main protegido.' >&2
  exit 1
fi
if [[ ! "$sha" =~ ^[0-9a-f]{40}$ || ! "$tag" =~ ^v(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)\.(0|[1-9][0-9]*)$ ]]; then
  echo 'Se requiere un SHA completo y una etiqueta estable vX.Y.Z.' >&2
  exit 1
fi

ref="refs/tags/$tag"
if ! refs=$(git ls-remote --exit-code -- "$remote" "$ref" "$ref^{}"); then
  echo "No se pudo confirmar el tag remoto $tag." >&2
  exit 1
fi
# Usar el commit desreferenciado si el tag es anotado.
resolved=$(printf '%s\n' "$refs" | awk -v ref="$ref" '$2==ref {tag=$1} $2==ref "^{}" {peeled=$1} END {print (peeled != "" ? peeled : tag)}')
if [[ "$resolved" != "$sha" ]]; then
  echo "El tag remoto $tag no apunta al commit de esta ejecución." >&2
  exit 1
fi
