#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "$0")/.." && pwd)
script="$root/scripts/publish-release-draft.sh"
workflow="$root/.github/workflows/release.yml"

[[ -f "$script" ]] || { echo 'Falta scripts/publish-release-draft.sh' >&2; exit 1; }
[[ -f "$workflow" ]] || { echo 'Falta .github/workflows/release.yml' >&2; exit 1; }

# Comprobación estática del workflow: el job draft depende de package, tiene
# contents: write acotado, revalida el tag y sube + verifica el borrador.
awk '
  /^  package:/ { in_pkg=1; in_draft=0 }
  /^  draft:/   { in_pkg=0; in_draft=1; has_draft=1 }
  in_pkg && /contents: write/ { pkg_write=1 }
  in_draft && /needs: package/ { draft_needs=1 }
  in_draft && /contents: write/ { draft_write=1 }
  in_draft && /scripts\/check-release-ref\.sh/ { draft_ref=1 }
  in_draft && /actions\/download-artifact@[0-9a-f]{40}/ { draft_dl=1 }
  in_draft && /scripts\/publish-release-draft\.sh/ { draft_pub=1 }
  END {
    if (pkg_write) { print "package no debe tener contents: write" > "/dev/stderr"; exit 1 }
    if (!has_draft || !draft_needs || !draft_write || !draft_ref || !draft_dl || !draft_pub) {
      print "release.yml no declara el job draft completo con permisos acotados" > "/dev/stderr"; exit 1
    }
  }
' "$workflow"

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/bin" "$work/dist" "$work/state"

# Doble de gh: simula release view / create / upload y registra las llamadas.
cat > "$work/bin/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail

state_dir="${MOCK_GH_STATE:?}"
printf '%s\n' "$*" >> "$state_dir/calls.log"

[[ "${1:-}" == "release" ]] || { echo "subcomando inesperado: $*" >&2; exit 2; }
sub="${2:-}"
shift 2

case "$sub" in
  view)
    mode=$(cat "$state_dir/mode")
    case "$mode" in
      absent)
        exit 1
        ;;
      published)
        printf 'false\n'
        ;;
      existing-draft)
        if [[ "$*" == *"--jq .isDraft"* ]]; then
          printf 'true\n'
        else
          cat "$state_dir/assets.json"
        fi
        ;;
      created|missing-bundle|wrong-size)
        if [[ "$*" == *"--jq .isDraft"* ]]; then
          printf 'true\n'
        else
          cat "$state_dir/assets.json"
        fi
        ;;
      *)
        echo "modo desconocido: $mode" >&2
        exit 2
        ;;
    esac
    ;;
  create)
    has_draft=0
    has_verify_tag=0
    files=()
    shift # tag
    while (($# > 0)); do
      case "$1" in
        --draft) has_draft=1; shift ;;
        --verify-tag) has_verify_tag=1; shift ;;
        --repo|--title|--notes-file|--notes) shift 2 ;;
        --generate-notes) shift ;;
        -*) shift ;;
        *) files+=("$1"); shift ;;
      esac
    done
    [[ "$has_draft" -eq 1 ]] || { echo "gh release create sin --draft" >&2; exit 1; }
    [[ "$has_verify_tag" -eq 1 ]] || { echo "gh release create sin --verify-tag" >&2; exit 1; }

    mode=$(cat "$state_dir/next_mode")
    printf '%s' "$mode" > "$state_dir/mode"
    items=()
    for f in "${files[@]}"; do
      name=${f##*/}
      size=$(wc -c < "$f" | tr -d ' ')
      if [[ "$mode" == "missing-bundle" && "$name" == *linux_arm64.tar.gz.bundle.jsonl ]]; then
        continue
      fi
      if [[ "$mode" == "wrong-size" && "$name" == *linux_amd64.tar.gz.bundle.jsonl ]]; then
        size=$((size + 1))
      fi
      items+=("{\"name\":\"$name\",\"size\":$size}")
    done
    IFS=,
    printf '{"isDraft":true,"assets":[%s]}\n' "${items[*]}" > "$state_dir/assets.json"
    ;;
  upload)
    has_clobber=0
    files=()
    shift # tag
    while (($# > 0)); do
      case "$1" in
        --clobber) has_clobber=1; shift ;;
        --repo) shift 2 ;;
        -*) shift ;;
        *) files+=("$1"); shift ;;
      esac
    done
    [[ "$has_clobber" -eq 1 ]] || { echo "gh release upload en borrador sin --clobber" >&2; exit 1; }
    items=()
    for f in "${files[@]}"; do
      name=${f##*/}
      size=$(wc -c < "$f" | tr -d ' ')
      items+=("{\"name\":\"$name\",\"size\":$size}")
    done
    IFS=,
    printf '{"isDraft":true,"assets":[%s]}\n' "${items[*]}" > "$state_dir/assets.json"
    ;;
  *)
    echo "acción release inesperada: $sub" >&2
    exit 2
    ;;
esac
MOCK
chmod +x "$work/bin/gh"

export PATH="$work/bin:$PATH"
export MOCK_GH_STATE="$work/state"

tag="v2.0.1"
make_dist() {
  rm -rf "$work/dist"
  mkdir -p "$work/dist"
  for platform in linux_amd64 linux_arm64; do
    tarball="$work/dist/pi-gomemory-setup_${tag}_${platform}.tar.gz"
    printf 'tarball %s\n' "$platform" > "$tarball"
    printf '{"bundle":"%s"}\n' "$platform" > "${tarball}.bundle.jsonl"
  done
  (
    cd "$work/dist"
    if command -v sha256sum >/dev/null 2>&1; then
      sha256sum ./*.tar.gz | sed 's| \./| |' > SHA256SUMS
    else
      shasum -a 256 -- *.tar.gz > SHA256SUMS
    fi
  )
}

reset_state() {
  rm -f "$work/state/calls.log" "$work/state/assets.json"
  printf '%s' "$1" > "$work/state/mode"
  printf '%s' "${2:-created}" > "$work/state/next_mode"
}

# 1. Falta un .bundle.jsonl: debe fallar antes de invocar gh.
make_dist
rm "$work/dist/pi-gomemory-setup_${tag}_linux_arm64.tar.gz.bundle.jsonl"
reset_state absent created
if bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory 2>/dev/null; then
  echo 'Se aceptó un dist sin un archivo .bundle.jsonl' >&2
  exit 1
fi
[[ ! -e "$work/state/calls.log" ]] || { echo 'Se invocó gh pese a faltar un .bundle.jsonl' >&2; exit 1; }

# 2. Checksum alterado: debe fallar antes de invocar gh.
make_dist
printf 'corrupto\n' >> "$work/dist/pi-gomemory-setup_${tag}_linux_amd64.tar.gz"
reset_state absent created
if bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory 2>/dev/null; then
  echo 'Se aceptó un dist con SHA256SUMS inválido' >&2
  exit 1
fi
[[ ! -e "$work/state/calls.log" ]] || { echo 'Se invocó gh pese a fallar SHA256SUMS' >&2; exit 1; }

# 3. Creación limpia de borrador con los 5 archivos y verificación remota.
make_dist
reset_state absent created
bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory
grep -q '^release create v2\.0\.1 ' "$work/state/calls.log"
# Solo Linux: ningún paquete de macOS llega al borrador.
if grep -q 'darwin' "$work/state/assets.json"; then
  echo 'El borrador incluye paquetes de macOS' >&2
  exit 1
fi
[[ $(jq '.assets | length' "$work/state/assets.json") -eq 5 ]] || { echo 'El borrador no tiene 5 assets' >&2; exit 1; }

# 4. Si GitHub omite un .bundle.jsonl tras subir, la verificación falla.
make_dist
reset_state absent missing-bundle
if bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory 2>/dev/null; then
  echo 'No se detectó un .bundle.jsonl ausente en el borrador remoto' >&2
  exit 1
fi

# 5. Si un asset remoto tiene tamaño distinto al local, la verificación falla.
make_dist
reset_state absent wrong-size
if bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory 2>/dev/null; then
  echo 'No se detectó discrepancia de tamaño en un .bundle.jsonl remoto' >&2
  exit 1
fi

# 6. Si la release ya está publicada (isDraft=false), rechaza sin subir.
make_dist
reset_state published created
if bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory 2>/dev/null; then
  echo 'Se permitió modificar una release ya publicada' >&2
  exit 1
fi
! grep -q '^release upload ' "$work/state/calls.log"
! grep -q '^release create ' "$work/state/calls.log"

# 7. Si ya existe un borrador previo (isDraft=true), reintenta con upload --clobber y verifica.
make_dist
reset_state existing-draft created
bash "$script" "$tag" "$work/dist" Sayoner-000/pi-gomemory
grep -q '^release upload v2\.0\.1 ' "$work/state/calls.log"
