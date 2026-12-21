#!/bin/bash
# Copia os backups da VM3 para a VM2 e guarda so os ultimos 7 la
set -e

ORIGEM="${BACKUP_DIR:-/home/naida/backups}"
DESTINO_IP="${DESTINO_IP:-192.168.1.219}"
CHAVE="${CHAVE:-/root/.ssh/backup_key}"

scp -i "$CHAVE" "$ORIGEM"/*.sql.gz naida@"$DESTINO_IP":backups-vm3/

# apaga na VM2 os backups mais antigos (fica com os 7 mais recentes)
ssh -i "$CHAVE" naida@"$DESTINO_IP" 'ls -1t ~/backups-vm3/*.sql.gz | tail -n +8 | xargs -r rm --'

echo "Backups copiados para $DESTINO_IP"