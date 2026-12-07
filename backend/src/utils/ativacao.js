const crypto = require("crypto");
const nodemailer = require("nodemailer");
const { Utilizador } = require("../models");

const VALIDADE_HORAS = 48;
const hashToken = (t) => crypto.createHash("sha256").update(t).digest("hex");
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

// Envio por SMTP com uma conta Google criada só para o projeto (palavra-passe de app).
// .env: SMTP_USER=conta@gmail.com  SMTP_PASS=palavra-passe de app (16 letras)
let transporte = null;
function obterTransporte() {
  if (!process.env.SMTP_USER || !process.env.SMTP_PASS) return null;
  if (!transporte) {
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 465),
      secure: Number(process.env.SMTP_PORT || 465) === 465, // 465 = SSL; 587 = STARTTLS
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS.replace(/\s/g, "") },
    });
  }
  return transporte;
}

async function enviarEmail({ para, nome, assunto, html }) {
  const t = obterTransporte();
  if (!t) return false;
  await t.sendMail({
    // O Gmail obriga a que o remetente seja a própria conta
    from: { name: process.env.MAIL_FROM_NAME || "Clínica PRC", address: process.env.SMTP_USER },
    to: { name: nome, address: para },
    subject: assunto,
    html,
  });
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
      if (process.env.NODE_ENV !== "production") console.log(`[mail] SMTP não configurado. Link para ${email}: ${link}`);
      else console.warn("[mail] não enviado: SMTP_USER ou SMTP_PASS em falta");
    }
    return enviado;
  } catch (e) {
    console.error("[mail] falhou:", e.message);
    return false;
  }
}

module.exports = { hashToken, enviarConvite };