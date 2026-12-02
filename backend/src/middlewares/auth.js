// Importação da biblioteca JWT para validação criptográfica de assinaturas
const jwt = require("jsonwebtoken");
const { JWT_SECRET, ALGORITMO } = require("../config/jwt");
const { Utilizador, Perfil } = require("../models");

/**
 * Middleware: verificarToken
 * Interceta o pedido e verifica se existe um token JWT válido no cabeçalho Authorization.
 * Além da assinatura e da validade, confirma na base de dados que a conta ainda existe
 * e está ativa: um funcionário apagado ou desativado perde o acesso logo, mesmo que o
 * token dele ainda não tenha expirado. Os perfis também vêm da BD (não do token).
 */
async function verificarToken(req, res, next) {
  // 1. Procura o cabeçalho "Authorization" no pedido HTTP
  const authHeader = req.headers["authorization"];

  if (!authHeader) {
    return res.status(401).json({
      erro: "Acesso não autorizado: token de autenticação em falta.",
    });
  }

  // 2. O formato padrão esperado é "Bearer <token>"
  const partes = authHeader.split(" ");
  if (partes.length !== 2 || partes[0] !== "Bearer") {
    return res.status(401).json({
      erro: "Formato de token inválido. O cabeçalho deve ser 'Bearer <token>'.",
    });
  }

  const token = partes[1];

  // 3. Validação da assinatura e da expiração do token (só aceita o algoritmo HS256)
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET, { algorithms: [ALGORITMO] });
  } catch (err) {
    // Tratamento diferenciado caso o token apenas tenha expirado
    if (err.name === "TokenExpiredError") {
      return res.status(401).json({
        erro: "Sessão expirada. Por favor, inicie sessão novamente.",
      });
    }
    // Caso de assinatura forjada, token adulterado ou mal formatado
    return res.status(401).json({
      erro: "Token de autenticação inválido ou corrompido.",
    });
  }

  // 4. A conta tem de existir e estar ativa
  try {
    const u = await Utilizador.findByPk(payload.id, {
      attributes: ["id", "estado"],
      include: [{ model: Perfil, as: "perfis", attributes: ["tipoPerfil"], through: { attributes: [] } }],
    });
    if (!u || u.estado !== "ativo") {
      return res.status(401).json({ erro: "Sessão inválida: a conta já não está ativa." });
    }

    // Injeta os dados do utilizador ({ id, email, perfis }) no objeto do pedido
    req.user = {
      ...payload,
      perfis: (u.perfis || []).map((p) => String(p.tipoPerfil).toLowerCase()),
    };
    return next();
  } catch (err) {
    return next(err);
  }
}

/*Middleware de Autorização: autorizarPerfis
 * Recebe uma lista de papéis e verifica se o utilizador autenticado tem pelo menos um deles.
 * Exemplo de uso na rota: autorizarPerfis('administrador', 'rececionista')
 */
function autorizarPerfis(...perfisPermitidos) {
  const permitidos = perfisPermitidos.map((p) => p.toLowerCase());
  return (req, res, next) => {
    // 1. Confirma se o utilizador passou previamente pelo middleware de autenticação
    if (!req.user || !req.user.perfis) {
      return res.status(403).json({
        erro: "Acesso proibido: perfil de utilizador não encontrado.",
      });
    }

    // 2. Verifica se algum dos perfis do utilizador consta na lista de permitidos
    const temPermissao = req.user.perfis.some((perfil) => permitidos.includes(perfil));

    // 3. Se não tiver privilégios suficientes, bloqueia com 403 (Forbidden)
    if (!temPermissao) {
      return res.status(403).json({
        erro: "Acesso negado: não tem permissões para aceder a este recurso.",
      });
    }

    // Utilizador autorizado, avança para o controlador
    return next();
  };
}

module.exports = {
  verificarToken,
  autorizarPerfis,
};