const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /api/fx  -> [{currency:'INR', rate_to_inr:1}, {currency:'USD', rate_to_inr:87.5}, ...]
router.get("/", (req, res) => {
  res.json(db.prepare("SELECT * FROM fx_rates").all());
});

// PUT /api/fx  -> update or insert a rate. Body: { currency: 'USD', rate_to_inr: 87.9 }
// There's no live FX feed wired in on purpose (see README) -- update this
// yourself periodically, e.g. weekly, from RBI or any bank rate you trust.
router.put("/", (req, res) => {
  const { currency, rate_to_inr } = req.body;
  if (!currency || !rate_to_inr) return res.status(400).json({ error: "currency and rate_to_inr required" });
  db.prepare(
    `INSERT INTO fx_rates (currency, rate_to_inr, updated_at) VALUES (?, ?, datetime('now'))
     ON CONFLICT(currency) DO UPDATE SET rate_to_inr = excluded.rate_to_inr, updated_at = datetime('now')`
  ).run(currency.toUpperCase(), rate_to_inr);
  res.json({ ok: true });
});

module.exports = router;
