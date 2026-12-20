#!/usr/bin/env bash
# D1 na nuvem: failover do IP virtual (RNF-01 e RNF-02).
# Faz pedidos contínuos ao VIP. A meio, alguém pára os 2 HAProxy da vm1 no
# Portainer (haproxy1 e haproxy2). O check_haproxy.sh falha, o Keepalived da
# vm1 baixa a prioridade e a vm2 fica com o VIP.
# No fim mostra quanto tempo o VIP esteve sem responder (limite: 2 s).
#
# Tem de correr num PC da MESMA REDE do servidor: o VIP não se vê da Internet.
#
# Uso:  bash d1-vip-failover.sh [duração em segundos]
#       VIP=192.168.1.250 bash d1-vip-failover.sh 90
set -uo pipefail

VIP="${VIP:-192.168.1.250}"
URL="${URL:-http://$VIP/api/health}"
DURACAO="${1:-60}"
LIMITE_MS=2000
LOG="$(mktemp)"
trap 'rm -f "$LOG"' EXIT

agora_ms() { echo $(( $(date +%s%N) / 1000000 )); }

echo "=== D1: failover do VIP ($URL durante ${DURACAO} s) ==="
echo "Quando aparecerem os primeiros pedidos, pare o haproxy1 e o haproxy2 da vm1 no Portainer."
echo "No fim, volte a ligá-los (Start) para a vm1 recuperar o VIP."
echo

inicio=$(agora_ms)
fim=$(( inicio + DURACAO * 1000 ))
while [ "$(agora_ms)" -lt "$fim" ]; do
  t=$(agora_ms)                                   # hora ANTES do pedido
  codigo="$(curl -s -k -o /dev/null -m 1 -w '%{http_code}' "$URL")"
  # qualquer resposta HTTP abaixo de 500 quer dizer que há um HAProxy a responder no VIP
  if [ "$codigo" != "000" ] && [ "$codigo" -lt 500 ]; then estado=ok; else estado=FALHA; fi
  printf "  %s  HTTP %s  %s\n" "$(date +%T)" "$codigo" "$estado"
  echo "$t $estado" >> "$LOG"
  sleep 0.2
done

echo
echo "=== Resultado ==="
TOTAL=$(wc -l < "$LOG" | tr -d ' ')
FALHAS=$(grep -c ' FALHA$' "$LOG")
echo "  Pedidos: $TOTAL   com resposta: $((TOTAL - FALHAS))   sem resposta: $FALHAS"

# corte = do último pedido bom antes da falha até ao primeiro pedido bom depois dela
CORTE_MS=$(awk '
  $2=="ok"    { if (falhou) { d=$1-ultimo_ok; if (d>maior) maior=d; falhou=0 } ultimo_ok=$1; next }
  $2=="FALHA" { if (ultimo_ok) falhou=1 }
  END { if (falhou) print -1; else print maior+0 }' "$LOG")

if [ "$CORTE_MS" -lt 0 ]; then
  echo "D1 FALHOU: o VIP deixou de responder e não voltou durante o teste."
  exit 1
elif [ "$FALHAS" -eq 0 ]; then
  echo "D1 OK: o VIP respondeu sempre, sem nenhum pedido falhado."
else
  printf "  Corte do VIP: %d.%02d s (limite: 2 s)\n" $((CORTE_MS / 1000)) $(((CORTE_MS % 1000) / 10))
  if [ "$CORTE_MS" -le "$LIMITE_MS" ]; then
    echo "D1 OK: a vm2 assumiu o VIP dentro do limite de 2 s."
  else
    echo "D1 FALHOU: o corte passou o limite de 2 s."
    exit 1
  fi
fi