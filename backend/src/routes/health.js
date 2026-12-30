// Jéssica: GET /api/health, usado pelo HAProxy (a cada 2 s) e pelo HEALTHCHECK do Docker.
// Devolve sempre 200, com a VM que respondeu e o estado da BD (up/down). A BD está na vm3 e é a mesma
// para as duas VMs: se o health desse erro sem BD, o HAProxy tirava as duas APIs ao mesmo tempo.
const express = require("express");
const sequelize = require("../config/sequelize");

const router = express.Router();

router.get("/health", async (req, res) => {
  let db = "up";
  try {
    await sequelize.authenticate();
  } catch (e) {
    db = "down";
  }
  res
    .status(200)
    .json({ status: "ok", vm: process.env.VM_NAME || "desconhecida", db });
});

module.exports = router;
