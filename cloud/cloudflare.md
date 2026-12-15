# Cloudflare (Quick Tunnels)

O portal fica acessível da internet por um **Quick Tunnel** da Cloudflare: não é preciso domínio próprio, conta na Cloudflare nem abrir portas no servidor.
O contentor `cloudflared` abre uma ligação de saída para a Cloudflare, e a Cloudflare dá um endereço público `https://<palavras-ao-acaso>.trycloudflare.com` com HTTPS.

## Como está montado (`cloud/compose.cloud.haproxy.yml`)

| Contentor | Comando | O que publica |
| --------- | ------- | ------------- |
| `cloudflared` | `tunnel --no-autoupdate --url http://haproxy:80` | o portal. Aponta para o nome comum `haproxy`, por isso continua a funcionar se um dos dois HAProxy cair |
| `cloudflared-stats` | `tunnel --no-autoupdate --url http://haproxy1:8404` | a página de estatísticas do haproxy1 (com `STATS_USER`/`STATS_PASSWORD`) |

O `deploy.sh` sobe-os com o resto. Não há nada a configurar.

## Saber o endereço

O endereço muda sempre que o contentor reinicia. Para o ver, no servidor:

```bash
docker logs cloudflared 2>&1 | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1
docker logs cloudflared-stats 2>&1 | grep -o 'https://[a-z0-9-]*\.trycloudflare\.com' | tail -1
```

## Limitações (dizer na apresentação)

- O endereço é aleatório e muda a cada reinício: serve para demonstrar, não para produção.
- A Cloudflare não dá garantias de disponibilidade aos Quick Tunnels (sem SLA) e limita o número de pedidos em simultâneo.
- Há um só túnel: se o `cloudflared` cair, o portal deixa de estar acessível de fora até o `restart: always` o voltar a ligar (com outro endereço).
- O `cloudflared-stats` deixa a página de estatísticas visível na internet, só protegida por palavra-passe. Decidir antes da entrega se fica ligado.

## Em produção

Com um domínio na Cloudflare, usava-se um **túnel com nome** (`cloudflared tunnel create`), com endereço fixo, vários `cloudflared` ligados ao mesmo túnel (redundância) e Cloudflare Access à frente das estatísticas.
