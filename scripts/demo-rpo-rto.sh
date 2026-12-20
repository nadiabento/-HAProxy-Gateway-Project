#!/usr/bin/env bash
# Mede o RPO (atraso da réplica) e o RTO (tempo de restauro da base de dados).
# Corre na VM3, como root:  sudo bash scripts/demo-rpo-rto.sh
set -euo pipefail

CONTAINER="${DB_CONTAINER:-clinica-db}"
REPLICA="${REPLICA_HOST:-192.168.1.219}"
DESTINO="${BACKUP_DIR:-/tmp/backups-teste}"
RONDAS="${RONDAS:-10}"
RAIZ="$(cd "$(dirname "$0")/.." && pwd)"

# Tempo atual em milissegundos
agora_ms() { echo $(( $(date +%s%N) / 1000000 )); }

# Corre uma instrução SQL na primária (dentro do contentor)
sql_p() {
  docker exec "$CONTAINER" sh -c 'MYSQL_PWD="$MARIADB_ROOT_PASSWORD" mariadb -uroot "$MARIADB_DATABASE" -N -e "$1"' _ "$1"
}

# Corre uma instrução SQL na réplica (a partir do contentor da primária)
sql_r() {
  docker exec "$CONTAINER" sh -c 'MYSQL_PWD="$MARIADB_ROOT_PASSWORD" mariadb -h"$1" -uroot "$MARIADB_DATABASE" -N -e "$2"' _ "$REPLICA" "$1"
}

echo "=== RPO: atraso da réplica ($REPLICA) ==="
sql_p "DROP TABLE IF EXISTS rpo_marca"
sql_p "CREATE TABLE rpo_marca (id INT PRIMARY KEY)"

# Espera que a tabela chegue à réplica
for _ in $(seq 1 100); do
  if [ -n "$(sql_r "SHOW TABLES LIKE 'rpo_marca'" 2>/dev/null || true)" ]; then break; fi
  sleep 0.1
done

soma=0; min=999999; max=0
for i in $(seq 1 "$RONDAS"); do
  t0=$(agora_ms)
  sql_p "INSERT INTO rpo_marca VALUES ($i)"
  tentativas=0
  # Espera até a linha aparecer na réplica (máximo 10 s)
  until [ "$(sql_r "SELECT COUNT(*) FROM rpo_marca WHERE id=$i" 2>/dev/null || echo 0)" = "1" ]; do
    tentativas=$((tentativas + 1))
    if [ "$tentativas" -gt 200 ]; then echo "ERRO: a réplica não recebeu a linha $i"; exit 1; fi
    sleep 0.05
  done
  ms=$(( $(agora_ms) - t0 ))
  echo "  ronda $i: ${ms} ms"
  soma=$((soma + ms))
  [ "$ms" -lt "$min" ] && min=$ms
  [ "$ms" -gt "$max" ] && max=$ms
done
sql_p "DROP TABLE rpo_marca"
echo "RPO: mínimo ${min} ms, média $((soma / RONDAS)) ms, máximo ${max} ms"
echo "(inclui o tempo dos próprios comandos, por isso é um valor máximo)"

echo
echo "=== RTO: backup e restauro ==="
NOME=$(docker exec "$CONTAINER" printenv MARIADB_DATABASE)
TAB_ORIGEM=$(sql_p "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema=DATABASE()")

t0=$(agora_ms)
BACKUP_DIR="$DESTINO" bash "$RAIZ/cloud/db/backup.sh"
t_backup=$(( $(agora_ms) - t0 ))
FICHEIRO=$(ls -1t "$DESTINO"/clinica-*.sql.gz | head -1)

# Base de dados temporária, para não tocar na verdadeira
docker rm -f teste-restauro >/dev/null 2>&1 || true
t0=$(agora_ms)
docker run -d --name teste-restauro -e MARIADB_ROOT_PASSWORD=teste mariadb:11.8 >/dev/null
until [ "$(docker logs teste-restauro 2>&1 | grep -c 'ready for connections')" -ge 2 ]; do sleep 1; done
t_pronta=$(( $(agora_ms) - t0 ))

t0=$(agora_ms)
zcat "$FICHEIRO" | docker exec -i teste-restauro mariadb -uroot -pteste
t_restauro=$(( $(agora_ms) - t0 ))

TAB_RESTAURO=$(docker exec teste-restauro mariadb -uroot -pteste -N -e "SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='$NOME'")
docker rm -f teste-restauro >/dev/null

echo "  Backup:                 ${t_backup} ms"
echo "  Base de dados nova:     ${t_pronta} ms"
echo "  Restauro dos dados:     ${t_restauro} ms"
echo "  Tabelas (origem / restauro): ${TAB_ORIGEM} / ${TAB_RESTAURO}"
echo "RTO (nova + restauro): $(( (t_pronta + t_restauro) / 1000 )) s"

if [ "$TAB_ORIGEM" = "$TAB_RESTAURO" ]; then
  echo "RPO/RTO OK: o backup restaura as mesmas tabelas."
else
  echo "ERRO: o número de tabelas é diferente."
  exit 1
fi