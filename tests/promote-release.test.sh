#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "$0")/.." && pwd)
script="$root/scripts/promote-release.sh"
workflow="$root/.github/workflows/release.yml"
trigger="$root/.github/workflows/release-tag.yml"

# Estático: publish depende de draft, revalida el tag y promueve; el disparo por
# tag solo despacha release.yml en main (la firma sigue siendo de main).
awk '
  /^  [a-z]+:$/ { in_pub = ($1 == "publish:") }
  in_pub && /needs: draft/ { needs=1 }
  in_pub && /contents: write/ { write=1 }
  in_pub && /scripts\/check-release-ref\.sh/ { ref=1 }
  in_pub && /scripts\/promote-release\.sh/ { promote=1 }
  END { if (!needs || !write || !ref || !promote) { print "release.yml no declara el job publish completo" > "/dev/stderr"; exit 1 } }
' "$workflow"
grep -q 'workflow_dispatch:' "$workflow" || { echo 'release.yml debe seguir siendo workflow_dispatch' >&2; exit 1; }
if grep -qE '^  push:' "$workflow"; then echo 'release.yml no debe dispararse por push (cambiaría la identidad firmante)' >&2; exit 1; fi
grep -q 'gh workflow run release.yml --repo "$GITHUB_REPOSITORY" --ref main' "$trigger" || { echo 'release-tag.yml no despacha release.yml en main' >&2; exit 1; }
grep -q 'actions: write' "$trigger" || { echo 'release-tag.yml necesita actions: write' >&2; exit 1; }
if grep -q 'contents: write' "$trigger"; then echo 'release-tag.yml no debe escribir contenido' >&2; exit 1; fi

work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir -p "$work/bin" "$work/dist" "$work/public" "$work/state"
tag=v2.0.1
repo=Sayoner-000/pi-gomemory

cat > "$work/bin/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
s="${MOCK_STATE:?}"
printf '%s\n' "$*" >> "$s/gh.log"
case "$1 $2" in
  "release view") cat "$s/is_draft" ;;
  "release edit") printf 'false\n' > "$s/is_draft" ;;
  *) echo "gh inesperado: $*" >&2; exit 2 ;;
esac
MOCK
# El doble de curl sirve state/public y falla si recibe credenciales. El script
# lo llama con env -i, así que localiza el estado junto a sí mismo.
cat > "$work/bin/curl" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
s="$(dirname -- "$0")/../state"
[[ -z "${GH_TOKEN:-}${GITHUB_TOKEN:-}" ]] || { echo 'curl con token' >&2; exit 9; }
out='' fmt='' url=''
while (($#)); do
  case "$1" in
    -o) out=$2; shift 2 ;;
    -w) fmt=$2; shift 2 ;;
    --proto|--connect-timeout|--max-time) shift 2 ;;
    -*) shift ;;
    *) url=$1; shift ;;
  esac
done
if [[ "$url" == */latest ]]; then
  printf '%s' "$(cat "$s/latest")"
  exit 0
fi
name=${url##*/}
[[ -f "$s/public/$name" ]] || exit 22
cp "$s/public/$name" "$out"
MOCK
chmod +x "$work/bin/gh" "$work/bin/curl"
export PATH="$work/bin:$PATH" MOCK_STATE="$work/state" PROMOTE_ATTEMPTS=2 PROMOTE_SLEEP=0 GH_TOKEN=secreto

for p in darwin_arm64 darwin_amd64 linux_amd64 linux_arm64; do
  printf 'tar %s\n' "$p" > "$work/dist/pi-gomemory-setup_${tag}_${p}.tar.gz"
  printf '{"b":"%s"}\n' "$p" > "$work/dist/pi-gomemory-setup_${tag}_${p}.tar.gz.bundle.jsonl"
done
(cd "$work/dist" && sha256sum ./*.tar.gz | sed 's| \./| |' > SHA256SUMS)

reset() {
  rm -rf "$work/state/public" "$work/state/gh.log"
  cp -R "$work/dist" "$work/state/public"
  printf '%s\n' "$1" > "$work/state/is_draft"
  printf 'https://github.com/%s/releases/tag/%s' "$repo" "${2:-$tag}" > "$work/state/latest"
}
fails() { if bash "$script" "$tag" "$work/dist" "$repo" >/dev/null 2>&1; then echo "Se aceptó: $1" >&2; exit 1; fi; }

# 1. Borrador: se publica como latest y se verifican los 9 archivos públicos.
reset true
bash "$script" "$tag" "$work/dist" "$repo"
grep -q "^release edit $tag --repo $repo --draft=false --latest" "$work/state/gh.log"

# 2. Ya publicada: no se edita, solo se verifica (reintento idempotente).
reset false
bash "$script" "$tag" "$work/dist" "$repo"
! grep -q '^release edit' "$work/state/gh.log"

# 3. Un asset público distinto del candidato falla.
reset true
printf 'otro\n' > "$work/state/public/pi-gomemory-setup_${tag}_linux_amd64.tar.gz"
fails 'asset público distinto'

# 4. Falta un bundle público.
reset true
rm "$work/state/public/pi-gomemory-setup_${tag}_linux_arm64.tar.gz.bundle.jsonl"
fails 'bundle público ausente'

# 5. /releases/latest no apunta al tag.
reset true v2.0.0
fails 'latest en otra versión'

# 6. Candidato local alterado: falla antes de llamar a gh.
reset true
printf 'x' >> "$work/dist/pi-gomemory-setup_${tag}_darwin_amd64.tar.gz"
fails 'SHA256SUMS local inválido'
[[ ! -e "$work/state/gh.log" ]] || { echo 'Se llamó a gh con un candidato inválido' >&2; exit 1; }

# 7. Etiqueta no estable.
if bash "$script" v2.0.1-rc.1 "$work/dist" "$repo" >/dev/null 2>&1; then echo 'Se aceptó un prerelease' >&2; exit 1; fi

echo 'promote-release: OK'
