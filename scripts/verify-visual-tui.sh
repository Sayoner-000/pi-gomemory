#!/usr/bin/env bash
# Smoke visual reproducible en un servidor tmux y un HOME desechables.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
pi=$(command -v pi)
command -v tmux >/dev/null
scratch=$(mktemp -d)
sock="pi-visual-audit-$$"
cleanup() {
  tmux -L "$sock" kill-server 2>/dev/null || true
  rm -rf "$scratch"
}
trap cleanup EXIT
mkdir -p "$scratch/home/.pi/agent"
# Pi 1.9.1 reproduce una animación de bienvenida a pantalla completa en un HOME nuevo.
printf '%s\n' '{"radiusIntroShown":true}' > "$scratch/home/.pi/agent/settings.json"
go build -o "$scratch/pi-gomemory-setup" .
tmux_run() { tmux -L "$sock" -f /dev/null "$@"; }
capture() { tmux_run capture-pane -p -t "$1"; }
wait_for() {
  local target=$1 expected=$2 frame i
  for ((i=0; i<50; i++)); do
    frame=$(capture "$target") || return 1
    if [[ "$frame" == *"$expected"* ]]; then return 0; fi
    sleep 0.1
  done
  printf 'No apareció %s en %s\n' "$expected" "$target" >&2
  printf '%s\n' "$frame" | head -n 8 >&2
  return 1
}

tmux_run new-session -d -s selector -x 38 -y 70 \
  "env HOME='$scratch/home' PI_GOMEMORY_FONT_DIR='$scratch/no-fonts' '$scratch/pi-gomemory-setup' theme; printf '\nAUDITORIA_FIN\n'; sleep 15"
wait_for selector 'Vista previa en vivo'
tmux_run send-keys -t selector Down
wait_for selector '● claude'
frame=$(capture selector)
count=$(printf '%s\n' "$frame" | grep -Fc 'Paleta y tema de Pi')
[[ "$count" == 1 ]] || { printf 'Cabeceras duplicadas: %s\n%s\n' "$count" "$frame" >&2; exit 1; }
tmux_run send-keys -t selector Escape
wait_for selector 'AUDITORIA_FIN'
frame=$(capture selector)
[[ "$frame" != *'Paleta y tema de Pi'* && "$frame" != *'Vista previa en vivo'* && "$frame" != *'catppuccin'* ]] || { printf 'Restos tras Esc:\n%s\n' "$frame" >&2; exit 1; }
printf 'OK: selector de 38 columnas repinta y limpia sin residuos.\n'

tmux_run new-session -d -s pi -x 110 -y 35 -c "$scratch" \
  "env PATH='$scratch:$PATH' HOME='$scratch/home' PI_CODING_AGENT_DIR='$scratch/home/.pi/agent' COLORTERM=truecolor PI_EXPERIMENTAL=0 PI_GOMEMORY_GLYPHS=unicode OPENAI_API_KEY=local-smoke-test-placeholder '$pi' --provider openai --model gpt-4o --offline --no-session -ne -ns -na --no-themes --theme '$root/themes/gomemory.json' --use-theme gomemory -e '$root/extensions/gomemory-context-view.ts' -e '$root/extensions/gomemory-sidebar.ts' -e '$root/extensions/gomemory-status.ts'"
wait_for pi '[−]'
tmux_run send-keys -t pi '/context' Enter
wait_for pi 'Contexto ·'
frame=$(capture pi)
[[ "$frame" != *'[−]'* && "$frame" == *'╰─'* ]] || { printf 'Solapamiento o borde incompleto:\n%s\n' "$frame" >&2; exit 1; }
tmux_run resize-window -t pi -x 48 -y 24
wait_for pi 'Contexto ·'
tmux_run send-keys -t pi Escape
tmux_run resize-window -t pi -x 110 -y 35
wait_for pi '[−]'
frame=$(capture pi)
[[ "$frame" != *'Contexto ·'* ]] || { printf 'El modal no se cerró:\n%s\n' "$frame" >&2; exit 1; }
printf 'OK: /context sin solapamiento; sidebar restaurado después de cerrar.\n'
