#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "$0")/.." && pwd)
prepare="$root/scripts/prepare-release-bundles.sh"
[[ -f "$prepare" ]] || { echo 'Falta la preparación de los paquetes atestados' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
mkdir "$work/bin" "$work/dist"
printf 'bundle de prueba\n' > "$work/bundle.jsonl"

# Doble de gh: prueba la selección del sujeto, no la firma de GitHub.
cat > "$work/bin/gh" <<'MOCK'
#!/usr/bin/env bash
set -euo pipefail
[[ "$1 $2" == 'attestation verify' && -z "${GH_TOKEN:-}" ]]
name=${3##*/}
sum=$(shasum -a 256 -- "$3")
read -r mode < "$3"
case "$mode" in
  valido) jq -nc --arg n "$name" --arg d "${sum%% *}" '[{verificationResult:{statement:{subject:[{name:$n,digest:{sha256:$d}}]}}}]' ;;
  mezclado) jq -nc --arg n "$name" --arg d "${sum%% *}" '[{verificationResult:{statement:{subject:[{name:$n,digest:{sha256:"incorrecto"}},{name:"otro.tar.gz",digest:{sha256:$d}}]}}}]' ;;
  invalido) exit 1 ;;
esac
MOCK
chmod +x "$work/bin/gh"
export PATH="$work/bin:$PATH" GH_TOKEN=no-se-debe-propagar

run_prepare() { bash "$prepare" v1.2.3 "$work/dist" "$work/bundle.jsonl"; }
reject() {
  if run_prepare; then echo 'Se aceptó un lote incompleto o no verificable' >&2; exit 1; fi
  if compgen -G "$work/dist/*.bundle.jsonl" >/dev/null; then
    echo 'Se prepararon adjuntos antes de validar todos los paquetes' >&2; exit 1
  fi
}

for platform in darwin_arm64 darwin_amd64 linux_amd64; do
  printf 'valido\n' > "$work/dist/pi-gomemory-setup_v1.2.3_$platform.tar.gz"
done
last="$work/dist/pi-gomemory-setup_v1.2.3_linux_arm64.tar.gz"
reject
printf 'mezclado\n' > "$last"
reject
printf 'invalido\n' > "$last"
reject
printf 'valido\n' > "$last"
run_prepare
for archive in "$work/dist/"*.tar.gz; do
  cmp "$work/bundle.jsonl" "$archive.bundle.jsonl"
done
