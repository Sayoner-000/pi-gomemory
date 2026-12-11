#!/usr/bin/env bash
# HCD-109 — validación real de extremo a extremo, con red y en un HOME temporal:
#   A) auto-update sobre un binario v1.40.0 instala la última release oficial
#      (binario y manifiesto en esa versión);
#   B) un install v1.40.0 sobre esa instalación queda bloqueado y no toca nada.
# No escribe fuera del HOME temporal.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
T="$(mktemp -d)"
trap 'chmod -R u+w "$T" 2>/dev/null; rm -rf "$T"' EXIT
mkdir -p "$T/bin" "$T/old"
# Se compila con el HOME real (caché de módulos de Go) y después se aísla.
(cd "$ROOT" && go build -ldflags="-X main.version=v1.40.0" -o "$T/bin/pi-gomemory-setup" .)
cp "$T/bin/pi-gomemory-setup" "$T/old/pi-gomemory-setup"
export HOME="$T" PI_GOMEMORY_BIN_DIR="$T/bin" PI_GOMEMORY_NO_UPDATE_CHECK=

latest="$(curl -fsSI https://github.com/Sayoner-000/pi-gomemory/releases/latest | tr -d '\r' | awk -F/ 'tolower($1) ~ /^location:/ {print $NF}')"
[ -n "$latest" ] || { echo "✗ no se pudo leer la última release"; exit 1; }
echo "Última release oficial: $latest"

echo "== A) auto-update desde v1.40.0"
"$T/bin/pi-gomemory-setup" auto-update </dev/null >"$T/a.log" 2>&1 || { tail -30 "$T/a.log"; echo "✗ auto-update falló"; exit 1; }
got="$("$T/bin/pi-gomemory-setup" version)"
manifest="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$T/.pi-gomemory/manifest.json")"
grep -E 'Actualizando|Resumen|binario|manifiesto' "$T/a.log" | head -8
[ "$got" = "$latest" ] || { echo "✗ binario en $got, esperaba $latest"; exit 1; }
[ "$manifest" = "$latest" ] || { echo "✗ manifiesto en $manifest, esperaba $latest"; exit 1; }
echo "✓ A) binario y manifiesto en $latest"

echo "== B) install v1.40.0 sobre $latest"
if "$T/old/pi-gomemory-setup" install --yes </dev/null >"$T/b.log" 2>&1; then
  tail -20 "$T/b.log"; echo "✗ el install viejo no se bloqueó"; exit 1
fi
grep -q 'vuelta atrás' "$T/b.log" || { tail -20 "$T/b.log"; echo "✗ falta el mensaje de vuelta atrás"; exit 1; }
grep 'vuelta atrás' "$T/b.log"
after="$(sed -n 's/.*"version": *"\([^"]*\)".*/\1/p' "$T/.pi-gomemory/manifest.json")"
[ "$after" = "$latest" ] && [ "$("$T/bin/pi-gomemory-setup" version)" = "$latest" ] || { echo "✗ el bloqueo tocó la instalación"; exit 1; }
echo "✓ B) bloqueado; la instalación sigue en $latest"
