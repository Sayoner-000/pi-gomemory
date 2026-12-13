#!/usr/bin/env bash
set -euo pipefail

root=$(cd -- "$(dirname -- "$0")/.." && pwd)
check="$root/scripts/check-release-ref.sh"
[[ -f "$check" ]] || { echo 'Falta la guardia de release' >&2; exit 1; }
work=$(mktemp -d)
trap 'rm -rf -- "$work"' EXIT
git init -q "$work/repo"
cd "$work/repo"
git -c user.name=Test -c user.email=test@example.com commit -qm base --allow-empty
approved=$(git rev-parse HEAD)
git -c user.name=Test -c user.email=test@example.com tag -am approved v1.2.3
git tag v1.2.4
git -c user.name=Test -c user.email=test@example.com commit -qm other --allow-empty
other=$(git rev-parse HEAD)

default_ref=refs/heads/main
bash "$check" "$default_ref" true "$approved" v1.2.3 .
bash "$check" "$default_ref" true "$approved" v1.2.4 .
reject() {
  if bash "$check" "$@"; then
    echo "Se aceptó una release no autorizada: $*" >&2
    exit 1
  fi
}
reject refs/heads/feature true "$approved" v1.2.3 .
reject "$default_ref" false "$approved" v1.2.3 .
reject "$default_ref" true "$other" v1.2.3 .
reject "$default_ref" true "$approved" v1.2.3-rc.1 .
reject "$default_ref" true "$approved" v1.2.5 .
reject "$default_ref" true "${approved:0:7}" v1.2.3 .
