#!/usr/bin/env bash
# HCD-151, tarea 1: con todas las tareas en verde y sin ## Fusión, el motor mem dirige
# next_action a `hcd-fusion`. La etapa que informa no distingue la fusión (mem 2.77
# devuelve `close`), así que el pie de Pi la detecta solo por next_action.
# Corre en un repositorio temporal y desechable.
set -euo pipefail

command -v mem >/dev/null || { echo "mem no está en el PATH" >&2; exit 2; }
dir=$(mktemp -d)
trap 'rm -rf "$dir"' EXIT
cd "$dir"
git init -q
git -c user.email=t@t -c user.name=t commit -q --allow-empty -m init

field() { python3 -c "import sys,json;d=json.load(sys.stdin);print($1)"; }

doc=$(mem hcd start --kind technical --lane fast --title "prueba fusion" --why "prueba" \
	--intent "probar la fusión" --json --client terminal | field "d['doc_path']")

cat >"$doc" <<'EOF'
# prueba fusion

ID: HCD-001
Tipo: technical
Carril: fast
Motivo: prueba

## Intención
Probar que el motor dirige a hcd-fusion con todo en verde.

## Alcance
Incluido: una tarea trivial.
Excluido: todo lo demás.

## ¿Qué pasa si no lo hacemos?
No sabemos qué señal emite el motor.

## Alternativa más barata
Ninguna: es la comprobación mínima.

## Aclaraciones

## Checklist
- [ ] 1. Comprobar que true termina bien → `true`

## Evidencia

## Siguiente
pendiente
EOF

mem hcd verify --task 1 --json --client terminal -- 'true' >/dev/null
out=$(mem hcd show --json --client terminal)
stage=$(printf '%s' "$out" | field "d['stage']")
skill=$(printf '%s' "$out" | field "d['next_action']['skill']")
echo "stage=$stage next_action.skill=$skill"
case "$stage" in verify|close) ;; *) echo "etapa inesperada: $stage" >&2; exit 1 ;; esac
[ "$skill" = "hcd-fusion" ] || { echo "se esperaba next_action hcd-fusion" >&2; exit 1; }

# Con ## Fusión vigente, el motor deja de dirigir a hcd-fusion.
rev=$(printf '%s' "$out" | field "d['work_revision']")
printf '\n## Fusión\nwork_revision: %s\nResultado: omitida: Vía rápida sin señales\n' "$rev" >>"$doc"
after=$(mem hcd show --json --client terminal | field "d['next_action']['skill']")
echo "tras ## Fusión: next_action.skill=$after"
[ "$after" != "hcd-fusion" ] || { echo "con ## Fusión vigente no debía seguir en hcd-fusion" >&2; exit 1; }
