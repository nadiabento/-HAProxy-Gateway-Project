// ---------------------------------------------------------------
// Segredo dos tokens de sessão (JWT). Usado no login e na verificação.
// Quem souber este segredo consegue fabricar um token de administrador,
// por isso: tem de vir do .env, tem de ser comprido e igual na vm1 e vm2.
// Gerar um novo:  openssl rand -hex 32
// ---------------------------------------------------------------
const JWT_SECRET = process.env.JWT_SECRET;
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h";
const FRACOS = ["mudar", "teste", "secret", "segredo", "chave_secreta_padrao_ha_gateway"];

if (!JWT_SECRET) {
  // Sem segredo a API não arranca (antes usava um segredo fixo escrito no código)
  throw new Error("JWT_SECRET não está definido no .env. Gere um com: openssl rand -hex 32");
}
if (JWT_SECRET.length < 32 || FRACOS.includes(JWT_SECRET)) {
  console.warn(
    "[seguranca] AVISO: o JWT_SECRET é fraco. Qualquer pessoa que o adivinhe consegue entrar como administrador. " +
      "Troque-o no .env por um valor gerado com: openssl rand -hex 32",
  );
}

module.exports = { JWT_SECRET, JWT_EXPIRES_IN, ALGORITMO: "HS256" };