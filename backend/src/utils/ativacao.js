const crypto = require("crypto");
const { Utilizador } = require("../models");

const VALIDADE_HORAS = 48;
const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function enviarEmail({ para, nome, assunto, html }) {
  if (!process.env.BREVO_API_KEY || !process.env.MAIL_FROM) return false;
  const r = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({
      sender: { name: process.env.MAIL_FROM_NAME || "Clínica PRC", email: process.env.MAIL_FROM },
      to: [{ email: para, name: nome }],
      subject: assunto,
      htmlContent: html,
    }),
  });
  if (!r.ok) throw new Error(`Brevo respondeu ${r.status}`);
  return true;
}

// Gera o token, guarda só o hash e envia o email. Nunca lança erro: se falhar, a conta fica criada.
// tipo: "ativacao" (conta nova) ou "recuperacao" (palavra-passe esquecida)
async function enviarConvite({ utilizadorId, nome, email, tipo = "ativacao" }) {
  try {
    const token = crypto.randomBytes(32).toString("hex");
    await Utilizador.unscoped().update(
      { resetTokenHash: hashToken(token), resetTokenExpira: new Date(Date.now() + VALIDADE_HORAS * 3600 * 1000) },
      { where: { id: utilizadorId } },
    );
    // Endereço do site: APP_URL do .env; se faltar, usa o do portal das VMs
    const base = (process.env.APP_URL || "http://192.168.56.10").replace(/\/$/, "");
    const link = `${base}/ativar-conta?token=${token}`;
    const ativacao = tipo === "ativacao";
    const assunto = ativacao ? "Ative a sua conta na Clínica PRC" : "Definir nova palavra-passe";
    const html =
      `<p>Olá ${esc(nome)},</p>` +
      `<p>${ativacao ? "Foi criada uma conta para si na Clínica PRC." : "Pediu para definir uma nova palavra-passe."} ` +
      `Para ${ativacao ? "a ativar" : "a definir"}, abra o link (válido ${VALIDADE_HORAS} horas):</p>` +
      `<p><a href="${link}">${link}</a></p><p>Se não estava à espera deste email, ignore-o.</p>`;
    const enviado = await enviarEmail({ para: email, nome, assunto, html });
    if (!enviado) {
      if (process.env.NODE_ENV !== "production") console.log(`[mail] Brevo não configurado. Link para ${email}: ${link}`);
      else console.warn("[mail] não enviado: BREVO_API_KEY ou MAIL_FROM em falta");
    }
    return enviado;
  } catch (e) {
    console.error("[mail] falhou:", e.message);
    return false;
  }
}

module.exports = { hashToken, enviarConvite };