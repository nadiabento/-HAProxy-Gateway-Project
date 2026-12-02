// ---------------------------------------------------------------
// Proteção contra adivinhar palavras-passe à força (muitas tentativas).
// - 5 tentativas falhadas para o mesmo email, a partir do mesmo IP → bloqueia 15 min
// - 30 tentativas falhadas do mesmo IP (qualquer email)            → bloqueia 15 min
// Um login certo limpa o contador desse email.
// Fica em memória de cada API (vm1 e vm2 contam em separado).
// ---------------------------------------------------------------
const JANELA_MS = 15 * 60 * 1000;
const tentativas = new Map(); // chave -> { n, inicio }

const contar = (chave) => {
  const agora = Date.now();
  const t = tentativas.get(chave);
  if (!t || agora - t.inicio > JANELA_MS) tentativas.set(chave, { n: 1, inicio: agora });
  else t.n += 1;
};
const bloqueado = (chave, max) => {
  const t = tentativas.get(chave);
  if (!t) return 0;
  const resta = JANELA_MS - (Date.now() - t.inicio);
  if (resta <= 0) { tentativas.delete(chave); return 0; }
  return t.n >= max ? resta : 0;
};

// Limpa entradas velhas de vez em quando para a memória não crescer
setInterval(() => {
  const agora = Date.now();
  for (const [k, t] of tentativas) if (agora - t.inicio > JANELA_MS) tentativas.delete(k);
}, 60 * 1000).unref();

// estadosFalha: códigos de resposta que contam como tentativa falhada
function limitarTentativas({ porEmail = 5, porIp = 30, estadosFalha = [401, 410] } = {}) {
  return (req, res, next) => {
    const ip = req.ip || "desconhecido";
    // Quem está a tentar: o email do login ou, com sessão iniciada, o id do utilizador
    const email = String(req.user?.id || req.body?.email || "").toLowerCase().trim();
    const chaveEmail = `e:${ip}:${email}`;
    const chaveIp = `i:${ip}`;

    const resta = Math.max(bloqueado(chaveEmail, porEmail), bloqueado(chaveIp, porIp));
    if (resta) {
      const minutos = Math.ceil(resta / 60000);
      res.set("Retry-After", String(Math.ceil(resta / 1000)));
      return res.status(429).json({ erro: `Demasiadas tentativas. Tente novamente daqui a ${minutos} min.` });
    }

    res.on("finish", () => {
      if (estadosFalha.includes(res.statusCode)) {
        contar(chaveEmail);
        contar(chaveIp);
      } else if (res.statusCode < 400) {
        tentativas.delete(chaveEmail);
      }
    });
    next();
  };
}

module.exports = limitarTentativas;