const express = require("express");
const router = express.Router();
const db = require("../db");
const { runWorldBankFetch } = require("../services/worldbank");

router.get("/status", (req, res) => {
  const row = db.prepare("SELECT * FROM fetch_log WHERE source = 'WORLD_BANK_PINK_SHEET'").get();
  res.json(row || { source: "WORLD_BANK_PINK_SHEET", status: "NEVER_RUN" });
});

// Lets you force a refresh from the Admin page instead of waiting for the
// next scheduled run, or restarting the server.
router.post("/refresh", async (req, res) => {
  const result = await runWorldBankFetch();
  res.json(result);
});

module.exports = router;
