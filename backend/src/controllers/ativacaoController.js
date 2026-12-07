const bcrypt = require("bcrypt");
const { Op } = require("sequelize");
const { Utilizador, DadosPessoais } = require("../models");
const { hashToken, enviarConvite } = require("../utils/ativacao");

const MSG_RECUPERAR = "Se o email existir, enviámos um link para definir a palavra-passe.";
const pedidos = new Map(); // email -> instantes dos últimos pedidos (limite por email)

exports.ativarConta = async (req, res, next) => {
  try {
    const { token, password } = req.body;
    if (String(password).length < 8)
      return res.status(400).json({ erro: "A palavra-passe tem de ter pelo menos 8 caracteres" });
    const u = await Utilizador.unscoped().findOne({
      where: { resetTokenHash: hashToken(String(token)), resetTokenExpira: { [Op.gt]: new Date() } },
    });
    if (!u) return res.status(400).json({ erro: "Link inválido ou expirado" });
    await u.update({
      passwordHash: await bcrypt.hash(password, 10),
      estado: u.estado === "pendente" ? "ativo" : u.estado, // uma conta inativa não se reativa por aqui
      resetTokenHash: null,
      resetTokenExpira: null,
    });
    res.json({ mensagem: "Palavra-passe definida. Já pode iniciar sessão." });
  } catch (e) { next(e); }
};

// Responde sempre o mesmo, para não revelar que emails existem. Máximo de 3 emails por hora por endereço.
exports.recuperar = async (req, res, next) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    const agora = Date.now();
    const recentes = (pedidos.get(email) || []).filter((t) => agora - t < 3600 * 1000);
    if (recentes.length >= 3) return res.json({ mensagem: MSG_RECUPERAR });
    recentes.push(agora);
    if (pedidos.size > 1000) pedidos.clear();
    pedidos.set(email, recentes);

    const dp = email ? await DadosPessoais.findOne({ where: { email } }) : null;
    if (dp) {
      const u = await Utilizador.unscoped().findByPk(dp.utilizadorId);
      if (u && u.estado !== "inativo") {
        await enviarConvite({
          utilizadorId: u.id, nome: dp.nome, email: dp.email,
          tipo: u.estado === "pendente" ? "ativacao" : "recuperacao",
        });
      }
    }
    res.json({ mensagem: MSG_RECUPERAR });
  } catch (e) { next(e); }
};