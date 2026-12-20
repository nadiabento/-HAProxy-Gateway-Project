#!/usr/bin/env bash
# T5 na nuvem: isolamento de rede (RNF-06).
# Tenta ligar, a partir da Internet, às portas internas do sistema.
# Todas têm de estar fechadas; só a entrada do portal (8443) pode estar aberta.
# Quem as fecha: a firewall (cloud/security/nftables.sh, "policy drop") e o
# router, que só encaminha a porta do portal.
#
# Uso:  bash t5-network-isolation.sh
#       HOST=outro.endereco bash t5-network-isolation.sh
set -uo pipefail

HOST="${HOST:-clinicaprc.duckdns.org}"
ENTRADA=8443

# porta:serviço que NÃO pode estar acessível de fora
FECHADAS=(
  "3306:MariaDB (base de dados)"
  "6379:Redis"
  "3000:API Node.js"
  "8080:Frontend NGINX"
  "8404:Estatísticas do HAProxy"
  "9090:Prometheus"
)

aberta() { timeout 5 bash -c "</dev/tcp/$HOST/$1" 2>/dev/null; }

echo "=== T5: isolamento de rede (ligações de fora a $HOST) ==="
ERROS=0
for item in "${FECHADAS[@]}"; do
  porta="${item%%:*}"; nome="${item#*:}"
  if aberta "$porta"; then
    printf "  porta %-5s %-26s ABERTA  (mau)\n" "$porta" "$nome"
    ERROS=$((ERROS + 1))
  else
    printf "  porta %-5s %-26s fechada (bom)\n" "$porta" "$nome"
  fi
done

echo
echo "=== Controlo: a entrada do portal tem de estar aberta ==="
if aberta "$ENTRADA"; then
  printf "  porta %-5s %-26s aberta  (bom)\n" "$ENTRADA" "Portal em HTTPS"
  CONTROLO=ok
else
  printf "  porta %-5s %-26s FECHADA (o portal não está acessível)\n" "$ENTRADA" "Portal em HTTPS"
  CONTROLO=falhou
fi

echo
if [ "$ERROS" -eq 0 ] && [ "$CONTROLO" = ok ]; then
  echo "T5 OK: só a porta $ENTRADA está acessível de fora; as ${#FECHADAS[@]} portas internas estão fechadas."
else
  [ "$ERROS" -gt 0 ] && echo "T5 FALHOU: $ERROS porta(s) interna(s) acessível(eis) de fora."
  [ "$CONTROLO" != ok ] && echo "T5 INCONCLUSIVO: a porta $ENTRADA também não responde; ver se o portal está em cima."
  exit 1
fi