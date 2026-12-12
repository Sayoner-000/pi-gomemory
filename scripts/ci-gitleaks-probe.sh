#!/usr/bin/env bash
# Sonda de HCD-126 (H-07): comprueba que la versión de gitleaks fijada en
# .github/workflows/ci.yml detecta un token sintético en un repositorio
# temporal y no da falsos positivos en uno limpio. Sale con 0 si las dos
# cosas se cumplen.
set -euo pipefail

root="$(cd "$(dirname "$0")/.." && pwd)"
wf="$root/.github/workflows/ci.yml"
[ -f "$wf" ] || { echo "falta $wf" >&2; exit 1; }

module="$(grep -o 'github.com/zricethezav/gitleaks/v8@v[0-9.]*' "$wf" | head -1)"
[ -n "$module" ] || { echo "el workflow no fija una versión de gitleaks" >&2; exit 1; }

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
GOBIN="$work/bin" go install "$module"
gitleaks="$work/bin/gitleaks"

new_repo() {
  git init -q "$1"
  git -C "$1" config user.email probe@example.invalid
  git -C "$1" config user.name probe
  git -C "$1" config commit.gpgsign false
}

# Limpio: debe salir con 0.
new_repo "$work/clean"
echo "sin secretos" > "$work/clean/README.md"
git -C "$work/clean" add -A && git -C "$work/clean" commit -qm limpio
"$gitleaks" git --no-banner --redact "$work/clean" >/dev/null 2>&1 \
  || { echo "gitleaks marca un repositorio limpio" >&2; exit 1; }

# Token sintético con forma de token de GitHub (SYNTH: no es real).
new_repo "$work/leak"
token="ghp_$(printf 'SYNTHTOKEN0001%.0s' 1 2 3 | cut -c1-36)"
printf 'GITHUB_TOKEN=%s\n' "$token" > "$work/leak/config.env"
git -C "$work/leak" add -A && git -C "$work/leak" commit -qm fuga
if "$gitleaks" git --no-banner --redact "$work/leak" >/dev/null 2>&1; then
  echo "gitleaks ($module) no detectó el token sintético" >&2
  exit 1
fi
echo "ok: $module detecta el token sintético y no marca el repositorio limpio"
