#!/usr/bin/env bash
# Fail2ban (E2): bloqueia IPs que falham o login SSH várias vezes. Corre como root.
set -euo pipefail

# IPs que nunca são bloqueados (a própria máquina e a rede privada)
IGNORAR="${IGNORAR:-127.0.0.1/8 10.0.2.2 192.168.56.0/24}"

apt-get install -y fail2ban

# Configuração local (não mexe no ficheiro original do pacote)
# Atenção: o Fail2ban não aceita comentários na mesma linha do valor.
cat > /etc/fail2ban/jail.local <<EOF
[DEFAULT]
ignoreip = $IGNORAR
# tempo de bloqueio
bantime  = 10m
# janela em que as falhas são contadas
findtime = 10m
# 5 falhas seguidas = bloqueio
maxretry = 5
banaction = nftables-multiport

[sshd]
enabled = true
port    = ssh
# lê os logs do SSH no journal do sistema
backend = systemd
EOF

systemctl enable fail2ban
systemctl restart fail2ban
sleep 5
echo "Fail2ban aplicado."
fail2ban-client status sshd