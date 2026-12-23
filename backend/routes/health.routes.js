const express = require("express");
const pool = require("../config/database");

const router = express.Router();

router.get("/health", async (_request, response) => {
  const checkedAt = new Date().toISOString();

  try {
    await pool.query("SELECT 1");
    response.status(200).json({
      status: "ok",
      backend: "available",
      database: "connected",
      checkedAt,
    });
  } catch {
    response.status(503).json({
      status: "error",
      backend: "available",
      database: "unavailable",
      checkedAt,
    });
  }
});

module.exports = router;
