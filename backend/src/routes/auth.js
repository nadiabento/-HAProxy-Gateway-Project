// Criação do router modular do Express
const express = require("express");
const router = express.Router();

// Importação do controlador de autenticação e dos middlewares de controlo de acesso
const authController = require("../controllers/authController");
const { verificarToken, autorizarPerfis } = require("../middlewares/auth");
const limitarTentativas = require("../utils/limitarTentativas");

// --- ROTAS PÚBLICAS ---
// Submissão de credenciais para autenticação e obtenção do JWT
// (com limite de tentativas, para não se conseguir adivinhar palavras-passe à força)
router.post("/login", limitarTentativas(), authController.login);

// --- ROTAS PROTEGIDAS ---
// Consulta dos dados do perfil atual (exige que o cliente envie o token Bearer válido)
router.get("/me", verificarToken, authController.me);

// O próprio utilizador altera os seus dados e a sua palavra-passe.
// O paciente não altera os seus dados (quem o faz é a receção); só a palavra-passe.
router.put("/me", verificarToken, autorizarPerfis("administrador", "rececionista", "fisioterapeuta"), authController.atualizarMe);
router.put("/me/password", verificarToken, limitarTentativas({ estadosFalha: [400] }), authController.mudarPassword);

// Exportação do router para montagem no app.js principal (ex: app.use("/api/auth", authRoutes))
module.exports = router;