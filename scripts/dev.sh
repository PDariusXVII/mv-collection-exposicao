#!/usr/bin/env bash
# Inicia o servidor de desenvolvimento de forma idempotente.
#
# Motivo: o Vite 8 recusa iniciar quando detecta outro processo Vite deste
# mesmo projeto (erro "Found another Vite dev process for this project").
# Este launcher reaproveita um servidor saudável já em execução, encerra
# processos antigos/travados deste projeto e só então inicia um novo.
#
# Uso:
#   bash scripts/dev.sh             # inicia (ou reaproveita) em http://localhost:3000
#   bash scripts/dev.sh --restart   # encerra o antigo e inicia um novo
#   bash scripts/dev.sh --stop      # apenas encerra
#   PORT=3001 bash scripts/dev.sh   # outra porta
#
# Em discos FAT (vfat) o bit de execução não existe: chame sempre via "bash".
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

PORT="${PORT:-3000}"
HOST="${HOST:-0.0.0.0}"
MODE="start"

for arg in "$@"; do
  case "$arg" in
    --stop) MODE="stop" ;;
    --restart|--force) MODE="restart" ;;
    --port=*) PORT="${arg#--port=}" ;;
    -h|--help)
      sed -n '2,18p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
      exit 0
      ;;
    *)
      echo "Argumento desconhecido: $arg (use --help)" >&2
      exit 1
      ;;
  esac
done

# Lista PIDs de processos Vite deste projeto (ignora zumbis).
project_vite_pids() {
  local proc pid cwd cmd state
  for proc in /proc/[0-9]*; do
    pid="${proc##*/}"
    [ "$pid" = "$$" ] && continue

    cwd="$(readlink -f "$proc/cwd" 2>/dev/null || true)"
    [ "$cwd" = "$ROOT" ] || continue

    state="$(awk '{print $3}' "$proc/stat" 2>/dev/null || true)"
    case "$state" in Z|X) continue ;; esac

    cmd="$(tr '\0' ' ' < "$proc/cmdline" 2>/dev/null || true)"
    case "$cmd" in
      *node_modules/vite*|*node_modules/.bin/vite*|*" bin/vite "*)
        printf '%s\n' "$pid"
        ;;
    esac
  done
}

# PIDs escutando na porta informada.
port_pids() {
  local port="$1"
  if command -v ss >/dev/null 2>&1; then
    ss -ltnpH "sport = :$port" 2>/dev/null \
      | grep -o 'pid=[0-9]*' \
      | cut -d= -f2 \
      | sort -u
  elif command -v fuser >/dev/null 2>&1; then
    fuser -n tcp "$port" 2>/dev/null | tr ' ' '\n' | sed '/^$/d' | sort -u
  fi
}

# Confirma que o servidor na porta responde como Vite (e não é outra app).
vite_healthy() {
  local port="$1" i
  if ! command -v curl >/dev/null 2>&1; then
    return 0
  fi
  for i in $(seq 1 10); do
    if curl -fsS --max-time 1 "http://127.0.0.1:$port/@vite/client" >/dev/null 2>&1; then
      return 0
    fi
    sleep 0.3
  done
  return 1
}

pid_alive() {
  local pid="$1" state
  [ -d "/proc/$pid" ] || return 1
  state="$(awk '{print $3}' "/proc/$pid/stat" 2>/dev/null || true)"
  case "$state" in Z|X) return 1 ;; esac
  return 0
}

terminate_pids() {
  local pids="$1" pid alive i
  [ -n "$pids" ] || return 0

  echo "Encerrando servidor anterior (PID(s): $(echo $pids))..."
  for pid in $pids; do
    kill "$pid" 2>/dev/null || true
  done

  for i in $(seq 1 20); do
    alive=""
    for pid in $pids; do
      pid_alive "$pid" && alive="$alive $pid"
    done
    [ -z "$alive" ] && return 0
    sleep 0.25
  done

  echo "Forçando encerramento dos processos restantes:$alive"
  for pid in $alive; do
    kill -9 "$pid" 2>/dev/null || true
  done
  sleep 0.2
}

PIDS="$(project_vite_pids | sed '/^$/d' | tr '\n' ' ' | sed 's/ *$//')"

if [ "$MODE" = "stop" ]; then
  if [ -z "$PIDS" ]; then
    echo "Nenhum servidor de desenvolvimento deste projeto está rodando."
  else
    terminate_pids "$PIDS"
    echo "Servidor de desenvolvimento encerrado."
  fi
  exit 0
fi

# Reaproveita o servidor existente somente se for exatamente um, estiver
# escutando na porta pedida e responder como Vite.
if [ "$MODE" != "restart" ] && [ -n "$PIDS" ]; then
  PID_COUNT="$(echo $PIDS | wc -w)"
  LISTENERS="$(port_pids "$PORT" | sed '/^$/d' | tr '\n' ' ' | sed 's/ *$//')"

  if [ "$PID_COUNT" -eq 1 ] && echo " $LISTENERS " | grep -q " $PIDS " && vite_healthy "$PORT"; then
    echo "Servidor de desenvolvimento já está rodando em http://localhost:$PORT (PID $PIDS)."
    echo "Nada a fazer. Para reiniciar: npm run dev:restart"
    exit 0
  fi
fi

# Qualquer processo Vite antigo deste projeto é encerrado para evitar o lock.
if [ -n "$PIDS" ]; then
  terminate_pids "$PIDS"
fi

if [ ! -f node_modules/vite/bin/vite.js ]; then
  echo "Dependências não encontradas em node_modules." >&2
  echo "Instale com: bash scripts/install-deps.sh" >&2
  exit 1
fi

echo "Iniciando servidor de desenvolvimento em http://localhost:$PORT ..."
exec node ./node_modules/vite/bin/vite.js --port="$PORT" --host="$HOST"
