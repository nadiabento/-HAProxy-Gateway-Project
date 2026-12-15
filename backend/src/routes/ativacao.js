const router = require("express").Router();
const validate = require("../middlewares/validate");
const c = require("../controllers/ativacaoController");

router.post("/ativar-conta",
  validate({ token: { required: true, type: "string" }, password: { required: true, type: "string" } }),
  c.ativarConta);
router.post("/recuperar", validate({ email: { required: true, type: "string" } }), c.recuperar);

module.exports = router;