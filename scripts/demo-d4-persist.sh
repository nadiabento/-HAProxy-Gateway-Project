#!/usr/bin/env bash
# D4 na nuvem: os dados sobrevivem à destruição do contentor da BD (RNF-04).
# 1) insere um registo de teste;
# 2) alguém APAGA o contentor clinica-db no Portainer e volta a fazer deploy da stack da vm3;
# 3) verifica que o contentor é outro e que o registo continua lá (está no volume clinica_db_data);
# 4) apaga o registo de teste.
#
# Corre DENTRO da vm3 (por SSH), onde está o contentor da MariaDB.
# Não precisa do .env: usa a palavra-passe que já está dentro do contentor.
#
# Uso:  sudo bash d4-data-persistence.sh
#       DB_CONTAINER=outro-nome sudo bash d4-data-persistence.sh
set -uo pipefail

CONTAINER="${DB_CONTAINER:-clinica-db}"
MARK="D4-$(date +%s)"

sql() {
  docker exec -i "$CONTAINER" sh -c \
    'MYSQL_PWD="$MARIADB_ROOT_PASSWORD" mariadb -uroot -N "$MARIADB_DATABASE"' <<< "$1"
}
saude() { docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null || echo ausente; }
id_contentor() { docker inspect -f '{{.Id}}' "$CONTAINER" 2>/dev/null | cut -c1-12; }
volume() { docker inspect -f '{{range .Mounts}}{{if eq .Destination "/var/lib/mysql"}}{{.Name}}{{end}}{{end}}' "$CONTAINER"; }

echo "=== D4: persistência dos dados (contentor $CONTAINER) ==="
if [ "$(saude)" != healthy ]; then
  echo "A base de dados não está healthy (estado: $(saude)). Nada foi alterado."; exit 1
fi

echo "1) A inserir uma técnica de teste ($MARK)"
sql "INSERT INTO tecnica (nome, categoria, ativa) VALUES ('$MARK', 'teste D4', 0);" || { echo "D4 FALHOU ao inserir"; exit 1; }
ANTES=$(sql "SELECT COUNT(*) FROM tecnica;")
ID_ANTES=$(id_contentor)
echo "   técnicas: $ANTES | contentor: $ID_ANTES | volume: $(volume)"

echo
echo "2) Agora, no Portainer (ambiente da vm3):"
echo "   a) Containers -> clinica-db -> Remove (o volume NÃO é apagado);"
echo "   b) Stacks -> stack da base de dados -> Update the stack / Redeploy."
read -r -p "   Carregue em Enter quando o novo contentor estiver criado... " _

echo "   À espera que a base de dados fique healthy..."
for i in $(seq 1 90); do [ "$(saude)" = healthy ] && break; sleep 2; done
ID_DEPOIS=$(id_contentor)
echo "   estado: $(saude) | contentor novo: ${ID_DEPOIS:-nenhum}"
if [ "$(saude)" != healthy ]; then
  echo "D4 FALHOU: a base de dados não voltou (o registo $MARK pode ter ficado na tabela tecnica)."; exit 1
fi

echo
echo "3) Verificação"
DEPOIS=$(sql "SELECT COUNT(*) FROM tecnica;")
ACHADO=$(sql "SELECT COUNT(*) FROM tecnica WHERE nome='$MARK';")
echo "   técnicas: $DEPOIS | registo de teste encontrado: $ACHADO"
sql "DELETE FROM tecnica WHERE nome='$MARK';" >/dev/null   # limpa o registo de teste
echo "   registo de teste apagado"

echo
if [ "$ID_ANTES" = "$ID_DEPOIS" ]; then
  echo "D4 INCONCLUSIVO: o contentor é o mesmo ($ID_DEPOIS); não foi apagado e recriado."; exit 1
elif [ "$DEPOIS" = "$ANTES" ] && [ "$ACHADO" = "1" ]; then
  echo "D4 OK: o contentor foi apagado e recriado e os dados continuaram lá."
else
  echo "D4 FALHOU: o registo de teste não estava na base de dados nova."; exit 1
fi