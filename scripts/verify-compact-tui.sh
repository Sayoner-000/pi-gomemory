#!/usr/bin/env bash
# Pi real, modelo local determinista y configuración descartable.
set -euo pipefail
root=$(cd "$(dirname "$0")/.." && pwd)
cd "$root"
pi=$(command -v pi)
command -v tmux >/dev/null
scratch=$(mktemp -d)
sock="pi-compact-audit-$$"
cleanup() { tmux -L "$sock" kill-server 2>/dev/null || true; rm -rf "$scratch"; }
trap cleanup EXIT
mkdir -p "$scratch/home/.pi/agent"
printf '%s\n' '{"radiusIntroShown":true,"hideThinkingBlock":true}' > "$scratch/home/.pi/agent/settings.json"
go build -o "$scratch/pi-gomemory-setup" .
HOME="$scratch/home" "$scratch/pi-gomemory-setup" theme rosepine

tmux_run() { tmux -L "$sock" -f /dev/null "$@"; }
frame() { tmux_run capture-pane -p -t "$1"; }
ansi() { tmux_run capture-pane -ep -t "$1"; }
check() {
  local target=$1 expected=$2 buf i
  for ((i=0; i<85; i++)); do
    buf=$(frame "$target") || return 1
    if printf '%s\n' "$buf" | grep -Eq "$expected"; then return 0; fi
    sleep 0.1
  done
  printf 'No apareció %s en %s:\n%s\n' "$expected" "$target" "$buf" >&2
  return 1
}
launch() {
  tmux_run new-session -d -s "$1" -x "$2" -y 42 -c "$scratch" \
    "env PATH='$scratch:$PATH' HOME='$scratch/home' PI_CODING_AGENT_DIR='$scratch/home/.pi/agent' COLORTERM=truecolor PI_EXPERIMENTAL=0 PI_GOMEMORY_GLYPHS='$1' '$pi' --model footer-smoke/fixture --no-session --offline -ne -ns -na --no-mcp --tools bash --no-themes --theme '$root/themes/gomemory.json' --theme '$scratch/home/.pi/agent/themes/rosepine.json' --use-theme gomemory -e '$root/extensions/gomemory-status.ts' -e '$root/extensions/gomemory-diff.ts' -e '$root/tests/fixtures/hcd111-pi-smoke.ts'"
}
launch unicode 110
check unicode 'mem.*HCD-111'
check unicode 'PLAN ON'
first=$(ansi unicode | grep 'mem.*HCD-111')
[[ "$first" == *$'\033[48;'* && "$first" != *''* && "$first" != *''* ]]
tmux_run send-keys -t unicode '/smoketheme' Enter
for ((i=0; i<40; i++)); do
  changed=$(ansi unicode | grep 'mem.*HCD-111')
  [[ "$changed" == *$'\033[48;'* && "$changed" != "$first" ]] && break
  sleep 0.1
done
[[ "$changed" == *$'\033[48;'* && "$changed" != "$first" ]]
printf 'OK: cápsulas Unicode a 110 columnas y cambio de tema con colores ANSI nuevos.\n'

launch nerd 48
check nerd '.*mem.*.*HCD-111'
check nerd '.*PLAN ON.*'
tmux_run send-keys -t nerd 'Ejecutar fixture local' Enter
check nerd 'Pensando.*Verificando la TUI'
check nerd '^[[:space:]]*[│╰].*avance fixture'
check nerd 'FIN TUI FIXTURE'
check nerd 'Pensó.*Verificando la TUI'
check nerd '● Bash.*'
check nerd '× Bash.*|Error.*fallo'
check nerd '^[[:space:]]*[│╰].*fallo fixture'
tmux_run send-keys -t nerd C-o
check nerd '^[[:space:]]*[│╰].*linea final fixture'
tmux_run send-keys -t nerd C-t
check nerd '^[[:space:]]*│.*Razonamiento despliegue fixture'
printf 'OK: cápsulas Nerd a 48 columnas, progreso real en curso, éxito/error y expansión Ctrl+O/Ctrl+T.\n'
