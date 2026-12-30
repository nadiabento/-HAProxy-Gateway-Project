#!/bin/bash
# Deploy das 3 VMs na nuvem.
# No PC (Git Bash): bash cloud/deploy-vms.sh [subir|estado]
# Dentro da VM (chamado pelo proprio script): sudo bash cloud/deploy-vms.sh remoto vm1|vm2|vm3
set -euo pipefail

ACAO="${1:-subir}"

# ---------- Parte que corre DENTRO da VM ----------
remoto() {
  local vm="$1"
  cd "$(dirname "$0")/.."

  # Ficheiro da stack (o nome do projeto e igual ao da stack no Portainer)
  local ficheiro projeto
  case "$vm" in
    vm1) ficheiro="portainer/vm1.yml"; projeto="clinica-vm1" ;;
    vm2) ficheiro="portainer/vm2.yml"; projeto="clinica-vm2" ;;
    vm3) ficheiro="portainer/vm3-db.yml"; projeto="clinica-db" ;;
    *) echo "VM invalida: $vm" >&2; exit 1 ;;
  esac

  echo "A subir $ficheiro (projeto $projeto)"
  docker compose -p "$projeto" -f "$ficheiro" --env-file .env.cloud pull --quiet || echo "aviso: pull falhou, uso as imagens que ja existem"
  docker compose -p "$projeto" -f "$ficheiro" --env-file .env.cloud up -d

  # Verificacao
  if [ "$vm" = "vm3" ]; then
    echo -n "A espera da base de dados "
    for i in $(seq 1 40); do
      if [ "$(docker inspect -f '{{.State.Health.Status}}' clinica-db 2>/dev/null || true)" = "healthy" ]; then
        echo "ok"; return 0
      fi
      echo -n "."; sleep 3
    done
    echo; echo "ERRO: a base de dados nao ficou healthy" >&2; exit 1
  else
    echo -n "A espera do portal "
    for i in $(seq 1 40); do
      if curl -fsS --max-time 3 http://localhost/api/health >/dev/null 2>&1; then
        echo "ok"; return 0
      fi
      echo -n "."; sleep 3
    done
    echo; echo "ERRO: o portal nao respondeu nesta VM" >&2; exit 1
  fi
}

if [ "$ACAO" = "remoto" ]; then
  remoto "${2:?Uso: remoto vm1|vm2|vm3}"
  exit 0
fi

# ---------- Parte que corre no PC ----------
HOST="perrry.ddns.net"
UTILIZADOR="naida"

# Porta SSH de cada VM
porta() {
  case "$1" in
    vm1) echo 2222 ;;
    vm2) echo 2223 ;;
    vm3) echo 2224 ;;
  esac
}

# Ordem: base de dados primeiro, entrada (VM1) no fim
ORDEM="vm3 vm2 vm1"

verificar() {
  if [ ! -f cloud/.env.cloud ]; then
    echo "ERRO: falta cloud/.env.cloud (copia o .env.cloud.example e preenche)" >&2
    exit 1
  fi
  if grep -q '=mudar$' cloud/.env.cloud; then
    echo "ERRO: ainda ha valores 'mudar' em cloud/.env.cloud" >&2
    exit 1
  fi
}

subir() {
  verificar
  for vm in $ORDEM; do
    echo "=== $vm ==="
    # envia as variaveis (o ficheiro nao vai para o Git)
    scp -P "$(porta $vm)" cloud/.env.cloud "$UTILIZADOR@$HOST:projeto/.env.cloud"
    # atualiza o codigo e sobe a stack (pede a password do sudo)
    ssh -t -p "$(porta $vm)" "$UTILIZADOR@$HOST" "chmod 600 ~/projeto/.env.cloud && cd ~/projeto && git pull --ff-only && sudo bash cloud/deploy-vms.sh remoto $vm"
  done
  echo "=== Verificar a partir do PC ==="
  curl -fsS --max-time 5 http://clinicaprc.duckdns.org:8880/api/health && echo
  echo "Deploy concluido."
}

estado() {
  for vm in $ORDEM; do
    echo "=== $vm ==="
    ssh -t -p "$(porta $vm)" "$UTILIZADOR@$HOST" "sudo docker ps --format '{{.Names}} {{.Status}}'"
  done
}

case "$ACAO" in
  subir)  subir ;;
  estado) estado ;;
  *) echo "Uso: bash cloud/deploy-vms.sh [subir|estado]" >&2; exit 1 ;;
esac