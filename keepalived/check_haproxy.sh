#!/bin/bash
# Verifica se pelo menos um dos contentores HAProxy (haproxy1 ou haproxy2) está a correr
if [ -n "$(docker ps -q -f name=^/haproxy1$ -f status=running)" ] || \
   [ -n "$(docker ps -q -f name=^/haproxy2$ -f status=running)" ]; then
    exit 0
else
    exit 1
fi