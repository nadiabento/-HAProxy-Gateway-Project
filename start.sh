#!/usr/bin/env bash
# start.sh - arranca tudo com um comando (correr no Git Bash)
set -e
cd "$(dirname "$0")"

[ -f .env ] || { echo "Falta o .env (copiar de .env.example e preencher)"; exit 1; }

# 1) Cria e provisiona as 3 VMs
echo "[1/4] A criar as VMs..."
vagrant up

# Sobe contentores numa VM: sobe <vm> <migracoes> <ficheiros compose...>
sobe() {
  vm=$1; migr=$2; shift 2
  args=""
  for f in "$@"; do args="$args -f $f"; done
  vagrant ssh "$vm" -c "cd /vagrant && VM_NAME=$vm RUN_MIGRATIONS=$migr docker compose --env-file .env $args up -d --build"
}

# Espera até 3 minutos que um contentor fique saudável: espera <vm> <nome>
espera() {
  for i in $(seq 1 60); do
    if [ -n "$(vagrant ssh "$1" -c "docker ps -q --filter name=$2 --filter health=healthy" 2>/dev/null | tr -d '\r')" ]; then
      return 0
    fi
    sleep 3
  done
  echo "  AVISO: $2 não ficou saudável a tempo, a continuar."
  return 0
}

# 2) Contentores: BD primeiro (vm3), depois vm1 e vm2
echo "[2/4] A subir os contentores..."
sobe vm3 false compose/db.yml
echo "  A esperar que a base de dados fique saudável..."
espera vm3 clinica-db
sobe vm1 true  compose/backend.yml compose/frontend.yml compose/haproxy.yml
sobe vm1 true  extensions/e3-redis-sessions/compose.redis.yml
sobe vm2 false compose/backend.yml compose/frontend.yml compose/haproxy.yml
sobe vm2 false extensions/e3-redis-sessions/compose.redis-replica.yml
sobe vm1 true  compose/promtail.yml
sobe vm2 false compose/promtail.yml

# 3) Réplica da MariaDB na vm2 (só se o ficheiro tiver conteúdo)
echo "[3/4] Réplica da base de dados..."
if [ -s compose/db-replica.yml ]; then
  sobe vm2 false compose/db-replica.yml
  espera vm2 clinica-db-replica
  vagrant ssh vm2 -c "cd /vagrant && bash scripts/db-replica-setup.sh" || echo "  AVISO: a réplica não ficou configurada (ver mensagem acima)."
else
  echo "  compose/db-replica.yml vazio, a saltar."
fi

# 4) Monitorização no Control Plane (só se o ficheiro já tiver conteúdo)
echo "[4/4] Monitorização..."
if [ -s compose/monitoring.yml ]; then
  docker compose -f compose/monitoring.yml up -d
else
  echo "  compose/monitoring.yml vazio, a saltar."
fi

echo "Pronto. Portal: http://192.168.56.10"