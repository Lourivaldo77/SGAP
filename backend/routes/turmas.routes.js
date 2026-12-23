const express = require("express");
const controller = require("../controllers/turmas.controller");
const { requirePermission, requireSession } = require("../middleware/require-auth");

const router = express.Router();
router.use("/turmas", requireSession, requirePermission("TURMAS_GERIR"));
router.get("/turmas/opcoes", controller.options);
router.get("/turmas/indicadores", controller.indicators);
router.get("/turmas/:id/formandos/disponiveis", controller.availableStudents);
router.get("/turmas/:id/formandos", controller.students);
router.post("/turmas/:id/formandos", controller.enrolStudent);
router.patch("/turmas/:id/formandos/:id_formando", controller.updateEnrolment);
router.get("/turmas", controller.list);
router.get("/turmas/:id", controller.get);
router.post("/turmas", controller.create);
router.put("/turmas/:id", controller.replace);
router.patch("/turmas/:id", controller.patch);

module.exports = router;
