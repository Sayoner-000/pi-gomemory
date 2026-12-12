#!/usr/bin/env bash
# Exercise a real upgrade using the previous installer, the candidate and mem.
set -euo pipefail

if [[ $# != 3 || $1 != /* || $2 != /* || $3 != /* ]]; then
  echo "Usage: bash $0 /path/to/previous/pi-gomemory-setup /path/to/candidate/pi-gomemory-setup /path/to/mem" >&2
  exit 2
fi
for executable in "$@"; do
  [[ -x "$executable" ]] || { echo "Not executable: $executable" >&2; exit 2; }
done

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir -p "$work/bin"
ln -s "$3" "$work/bin/mem"

run() {
  local home=$1
  shift
  env -i HOME="$home" PATH="$work/bin:/usr/bin:/bin" "$@"
}

for scenario in managed personalized; do
  home="$work/$scenario"
  mkdir -p "$home"
  dir="$home/.pi-gomemory/skills/gitlab-release"
  run "$home" "$3" skill gitlab-release > "$work/canonical"
  [[ -s "$work/canonical" ]]
  run "$home" "$1" skills-sync
  [[ -s "$dir/SKILL.md" && -s "$dir/.pi-gomemory" && ! -L "$dir" ]]
  if cmp -s "$work/canonical" "$dir/SKILL.md"; then
    echo "The previous installer did not reproduce the stale embedded copy" >&2
    exit 2
  fi

  if [[ $scenario == personalized ]]; then
    printf '\n# Personal release instructions\n' >> "$dir/SKILL.md"
    cp "$dir/SKILL.md" "$work/personal"
    cp "$dir/.pi-gomemory" "$work/original-marker"
  fi
  run "$home" "$2" skills-sync

  if [[ $scenario == personalized ]]; then
    cmp "$work/personal" "$dir/SKILL.md"
    cmp "$work/original-marker" "$dir/.pi-gomemory"
  else
    cmp "$work/canonical" "$dir/SKILL.md"
    sum=$(shasum -a 256 "$dir/SKILL.md")
    [[ $(< "$dir/.pi-gomemory") == "${sum%% *}" ]]
    run "$home" "$2" skills-sync --check
  fi
  printf 'OK: %s\n' "$scenario"
done
