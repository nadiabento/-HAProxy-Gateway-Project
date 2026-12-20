#!/usr/bin/env bash
# D3 na nuvem: falha de um servidor web (RNF-02 e RNF-03).
# Faz pedidos contínuos ao portal durante uns segundos. A meio, alguém pára
# um frontend no Portainer (ex.: clinica-frontend-2) e volta a ligá-lo.
# No fim mostra quantos pedidos falharam e quanto tempo durou a interrupção.
#
# Uso:  bash demo-d3-nuvem.sh [duração em segundos]
#       URL=https://outro.endereco:8443 bash demo-d3-nuvem.sh 90
set -uo pipefail

URL="${URL:-https://clinicaprc.duckdns.org:8443}"
DURACAO="${1:-60}"
LOG="$(mktemp)"; trap 'rm -f "$LOG"' EXIT

agora_ms() { echo $(( $(date +%s%N) / 1000000 )); }

echo "=== D3: falha de um servidor web ($URL/api/health durante ${DURACAO} s) ==="
echo "Quando aparecerem os primeiros pedidos, pare um frontend no Portainer."
echo "Volte a ligá-lo antes do fim, para ver o servidor regressar."
echo

inicio=$(agora_ms)
fim=$(( inicio + DURACAO * 1000 ))
while [ "$(agora_ms)" -lt "$fim" ]; do
  t=$(agora_ms)
  resp="$(curl -s -m 3 -o /dev/null -D - "$URL/api/health" | tr -d '\r')"
  codigo="$(echo "$resp" | awk 'NR==1{print $2}')"
  servidor="$(echo "$resp" | awk 'tolower($1)=="x-servidor:"{print $2}')"
  codigo="${codigo:-000}"; servidor="${servidor:--}"
  printf "  %s  HTTP %s  %s\n" "$(date +%T)" "$codigo" "$servidor"
  echo "$t $codigo $servidor" >> "$LOG"
  sleep 0.5
done

echo
echo "=== Resultado ==="
TOTAL=$(wc -l < "$LOG" | tr -d ' ')
FALHAS=$(awk '$2!=200' "$LOG" | wc -l | tr -d ' ')
echo "  Pedidos: $TOTAL   com sucesso: $((TOTAL - FALHAS))   falhados: $FALHAS"
echo "  Respostas por servidor:"
awk '$2==200{print $3}' "$LOG" | sort | uniq -c | awk '{printf "    %-10s %d\n", $2, $1}'
# maior interrupção: do último pedido bom antes de uma falha ao primeiro bom depois dela
INTERRUPCAO=$(awk '
  $2==200 { if (falhou) { d=$1-ultimo_ok; if (d>maior) maior=d; falhou=0 } ultimo_ok=$1; next }
  { if (ultimo_ok) falhou=1 }
  END { printf "%.2f", maior/1000 }' "$LOG")
echo "  Maior interrupção: ${INTERRUPCAO} s"

if [ "$FALHAS" -eq 0 ]; then
  echo "D3 OK: o portal respondeu sempre, sem nenhum pedido falhado."
else
  echo "D3: $FALHAS pedido(s) falharam, durante no máximo ${INTERRUPCAO} s; depois o portal continuou a responder."
fi