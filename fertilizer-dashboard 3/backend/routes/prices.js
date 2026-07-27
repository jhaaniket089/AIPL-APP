const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /api/prices?fertilizer_id=1&country_id=1&source_type=COMPANY&from=2023-01-01&to=2026-07-25
router.get("/", (req, res) => {
  const { fertilizer_id, grade_id, country_id, source_type, from, to } = req.query;
  let sql = "SELECT * FROM price_entries WHERE 1=1";
  const params = [];
  if (fertilizer_id) { sql += " AND fertilizer_id = ?"; params.push(fertilizer_id); }
  if (grade_id) { sql += " AND grade_id = ?"; params.push(grade_id); }
  if (country_id) { sql += " AND country_id = ?"; params.push(country_id); }
  if (source_type) { sql += " AND source_type = ?"; params.push(source_type); }
  if (from) { sql += " AND entry_date >= ?"; params.push(from); }
  if (to) { sql += " AND entry_date <= ?"; params.push(to); }
  sql += " ORDER BY entry_date ASC";
  res.json(db.prepare(sql).all(...params));
});

// POST /api/prices  -- add one manual entry (Admin page "Add Price" form)
router.post("/", (req, res) => {
  const {
    fertilizer_id, grade_id, country_id, entry_date, price, currency,
    unit, volume_tons, source_type, source_name, company_id, port_id, notes,
  } = req.body;

  if (!fertilizer_id || !country_id || !entry_date || price == null || !source_type) {
    return res.status(400).json({
      error: "fertilizer_id, country_id, entry_date, price and source_type are required",
    });
  }

  const info = db
    .prepare(
      `INSERT INTO price_entries
       (fertilizer_id, grade_id, country_id, entry_date, price, currency, unit,
        volume_tons, source_type, source_name, company_id, port_id, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      fertilizer_id, grade_id || null, country_id, entry_date, price,
      currency || "INR", unit || "MT", volume_tons || null, source_type,
      source_name || null, company_id || null, port_id || null, notes || null
    );
  res.json({ id: info.lastInsertRowid });
});

router.delete("/:id", (req, res) => {
  db.prepare("DELETE FROM price_entries WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
