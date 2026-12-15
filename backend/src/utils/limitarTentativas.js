// ---------------------------------------------------------------
// Proteção contra adivinhar palavras-passe à força (muitas tentativas).
// - 5 tentativas falhadas para o mesmo email, a partir do mesmo IP → bloqueia 15 min
// - 30 tentativas falhadas do mesmo IP (qualquer email)            → bloqueia 15 min
// Um login certo limpa o contador desse email.
// As contagens ficam no Redis, por isso a vm1 e a vm2 contam em conjunto.
// Se o Redis não estiver disponível, cada API conta na sua memória.
// ---------------------------------------------------------------
const { redis } = require("./redis");

const JANELA_MS = 15 * 60 * 1000;
const tentativas = new Map(); // memória: chave -> { n, inicio }

// ----- memória (plano B) -----
const contarMem = (chave) => {
  const agora = Date.now();
  const t = tentativas.get(chave);
  if (!t || agora - t.inicio > JANELA_MS)
    tentativas.set(chave, { n: 1, inicio: agora });
  else t.n += 1;
};
const bloqueadoMem = (chave, max) => {
  const t = tentativas.get(chave);
  if (!t) return 0;
  const resta = JANELA_MS - (Date.now() - t.inicio);
  if (resta <= 0) {
    tentativas.delete(chave);
    return 0;
  }
  return t.n >= max ? resta : 0;
};

// Limpa entradas velhas de vez em quando para a memória não crescer
setInterval(() => {
  const agora = Date.now();
  for (const [k, t] of tentativas)
    if (agora - t.inicio > JANELA_MS) tentativas.delete(k);
}, 60 * 1000).unref();

// ----- funções que escolhem Redis ou memória -----
// devolve os ms que faltam para acabar o bloqueio (0 = não está bloqueado)
async function bloqueado(chave, max) {
  const r = redis();
  if (r) {
    try {
      const [n, ttl] = await Promise.all([
        r.get(`lt:${chave}`),
        r.pTTL(`lt:${chave}`),
      ]);
      return Number(n) >= max && ttl > 0 ? ttl : 0;
    } catch (e) {
      /* se o Redis falhar, usa a memória */
    }
  }
  return bloqueadoMem(chave, max);
}

async function contar(chave) {
  const r = redis();
  if (r) {
    try {
      // soma 1 e, só na primeira vez, põe o prazo de 15 min (NX precisa de Redis 7)
      await r
        .multi()
        .incr(`lt:${chave}`)
        .pExpire(`lt:${chave}`, JANELA_MS, "NX")
        .exec();
      return;
    } catch (e) {
      /* se o Redis falhar, usa a memória */
    }
  }
  contarMem(chave);
}

async function limpar(chave) {
  tentativas.delete(chave);
  const r = redis();
  if (r) {
    try {
      await r.del(`lt:${chave}`);
    } catch (e) {
      /* ignora */
    }
  }
}

// estadosFalha: códigos de resposta que contam como tentativa falhada
function limitarTentativas({
  porEmail = 5,
  porIp = 30,
  estadosFalha = [401, 410],
} = {}) {
  return async (req, res, next) => {
    const ip = req.ip || "desconhecido";
    // Quem está a tentar: o email do login ou, com sessão iniciada, o id do utilizador
    const email = String(req.user?.id || req.body?.email || "")
      .toLowerCase()
      .trim();
    const chaveEmail = `e:${ip}:${email}`;
    const chaveIp = `i:${ip}`;

    try {
      const resta = Math.max(
        await bloqueado(chaveEmail, porEmail),
        await bloqueado(chaveIp, porIp),
      );
      if (resta) {
        const minutos = Math.ceil(resta / 60000);
        res.set("Retry-After", String(Math.ceil(resta / 1000)));
        return res
          .status(429)
          .json({
            erro: `Demasiadas tentativas. Tente novamente daqui a ${minutos} min.`,
          });
      }
    } catch (e) {
      // um erro aqui nunca deve impedir o login
      console.error("limitarTentativas:", e.message);
    }

    res.on("finish", () => {
      if (estadosFalha.includes(res.statusCode)) {
        contar(chaveEmail).catch(() => {});
        contar(chaveIp).catch(() => {});
      } else if (res.statusCode < 400) {
        limpar(chaveEmail).catch(() => {});
      }
    });
    next();
  };
}

module.exports = limitarTentativas;
