#!/usr/bin/env bash
# start.sh - arranca tudo com um comando (correr no Git Bash)
set -e
cd "$(dirname "$0")"

[ -f .env ] || { echo "Falta o .env (copiar de .env.example e preencher)"; exit 1; }

# 1) Cria e provisiona as 3 VMs
echo "[1/3] A criar as VMs..."
vagrant up

# Sobe contentores numa VM: sobe <vm> <migracoes> <ficheiros compose...>
sobe() {
  vm=$1; migr=$2; shift 2
  args=""
  for f in "$@"; do args="$args -f $f"; done
  vagrant ssh "$vm" -c "cd /vagrant && VM_NAME=$vm RUN_MIGRATIONS=$migr docker compose --env-file .env $args up -d --build"
}

# 2) Contentores: BD primeiro (vm3), depois vm1 e vm2
echo "[2/3] A subir os contentores..."
sobe vm3 false compose/db.yml
sobe vm1 true  compose/backend.yml compose/frontend.yml compose/haproxy.yml
sobe vm1 true  extensions/e3-redis-sessions/compose.redis.yml
sobe vm2 false compose/backend.yml compose/frontend.yml compose/haproxy.yml
sobe vm2 false extensions/e3-redis-sessions/compose.redis-replica.yml

# 3) Monitorização no Control Plane (só se o ficheiro já tiver conteúdo)
echo "[3/3] Monitorização..."
if [ -s compose/monitoring.yml ]; then
  docker compose -f compose/monitoring.yml up -d
else
  echo "  compose/monitoring.yml vazio, a saltar."
fi

echo "Pronto. Portal: http://192.168.56.10"