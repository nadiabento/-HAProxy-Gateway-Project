#!/usr/bin/env bash
# D2 na nuvem: balanceamento de carga (RNF-03).
# Faz N pedidos ao portal público e conta que servidor respondeu a cada um,
# pelo cabeçalho X-Servidor que o HAProxy acrescenta às respostas.
#
# Uso:  bash demo-d2-nuvem.sh [número de pedidos]
#       URL=https://outro.endereco:8443 bash demo-d2-nuvem.sh 30
set -uo pipefail

URL="${URL:-https://clinicaprc.duckdns.org:8443}"
N="${1:-20}"
LOG="$(mktemp)"; trap 'rm -f "$LOG"' EXIT

echo "=== D2: balanceamento de carga ($N pedidos a $URL/api/health) ==="
for i in $(seq 1 "$N"); do
  # -D - escreve os cabeçalhos no ecrã; o corpo vai para /dev/null
  resp="$(curl -s -m 5 -o /dev/null -D - "$URL/api/health" | tr -d '\r')"
  codigo="$(echo "$resp" | awk 'NR==1{print $2}')"
  servidor="$(echo "$resp" | awk 'tolower($1)=="x-servidor:"{print $2}')"
  codigo="${codigo:-000}"; servidor="${servidor:-nenhum}"
  printf "  pedido %2d -> %-10s (HTTP %s)\n" "$i" "$servidor" "$codigo"
  echo "$codigo $servidor" >> "$LOG"
  sleep 0.2
done

echo
echo "=== Resultado ==="
awk '{print $2}' "$LOG" | sort | uniq -c | awk '{printf "  %-10s %d pedidos\n", $2, $1}'
SERVIDORES=$(awk '$1==200{print $2}' "$LOG" | sort -u | grep -vc '^nenhum$')
FALHAS=$(awk '$1!=200' "$LOG" | wc -l | tr -d ' ')

if [ "$SERVIDORES" -ge 2 ] && [ "$FALHAS" -eq 0 ]; then
  echo "D2 OK: os pedidos foram repartidos por $SERVIDORES servidores (round-robin), sem erros."
else
  echo "D2 FALHOU: $SERVIDORES servidor(es) a responder, $FALHAS pedido(s) com erro."
  exit 1
fi