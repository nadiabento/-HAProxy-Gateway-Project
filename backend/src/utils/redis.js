// Ligação ao Redis partilhado pelas duas APIs (primário na vm1).
// Se REDIS_HOST estiver vazio ou o Redis falhar, devolve null e a API continua a funcionar.
const { createClient } = require("redis");

let cliente = null;
let ultimoAviso = 0;

if (process.env.REDIS_HOST) {
  cliente = createClient({
    socket: {
      host: process.env.REDIS_HOST,
      port: Number(process.env.REDIS_PORT) || 6379,
      connectTimeout: 2000,
      // tenta ligar de novo sem desistir, com no máximo 5 s entre tentativas
      reconnectStrategy: (n) => Math.min(n * 200, 5000),
    },
    password: process.env.REDIS_PASSWORD || undefined,
    // sem fila de espera: se o Redis cair, os comandos falham logo
    disableOfflineQueue: true,
  });

  cliente.on("ready", () => console.log("Redis ligado."));
  cliente.on("error", (e) => {
    // avisa no máximo de 30 em 30 segundos, para não encher os logs
    if (Date.now() - ultimoAviso > 30000) {
      ultimoAviso = Date.now();
      console.error("Redis indisponível:", e.message);
    }
  });
  cliente.connect().catch(() => {});
}

// devolve o cliente só se estiver pronto; senão null (e usa-se a memória)
function redis() {
  return cliente && cliente.isReady ? cliente : null;
}

module.exports = { redis };
