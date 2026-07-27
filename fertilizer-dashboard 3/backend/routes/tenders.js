const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /api/tenders?fertilizer_id=1&ids=1,2,3
router.get("/", (req, res) => {
  const { fertilizer_id, ids } = req.query;
  let sql = `
    SELECT t.*, f.name AS fertilizer_name, f.code AS fertilizer_code, g.name AS grade_name
    FROM tenders t
    JOIN fertilizers f ON f.id = t.fertilizer_id
    LEFT JOIN grades g ON g.id = t.grade_id
    WHERE 1=1`;
  const params = [];
  if (fertilizer_id) { sql += " AND t.fertilizer_id = ?"; params.push(fertilizer_id); }
  if (ids) {
    const idList = ids.split(",").map((x) => parseInt(x)).filter((x) => !isNaN(x));
    if (idList.length) sql += ` AND t.id IN (${idList.map(() => "?").join(",")})`;
    params.push(...idList);
  }
  sql += " ORDER BY t.issue_date DESC, t.id DESC";
  res.json(db.prepare(sql).all(...params));
});

router.post("/", (req, res) => {
  const {
    fertilizer_id, grade_id, country_id, price, currency, unit, volume_tons,
    tender_holder, issue_date, close_date, arrival_port, destination, notes,
  } = req.body;

  if (!fertilizer_id) return res.status(400).json({ error: "fertilizer_id is required" });

  const info = db
    .prepare(
      `INSERT INTO tenders
       (fertilizer_id, grade_id, country_id, price, currency, unit, volume_tons,
        tender_holder, issue_date, close_date, arrival_port, destination, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      fertilizer_id, grade_id || null, country_id || null,
      price != null && price !== "" ? parseFloat(price) : null,
      currency || "USD", unit || "MT",
      volume_tons != null && volume_tons !== "" ? parseFloat(volume_tons) : null,
      tender_holder || null, issue_date || null, close_date || null,
      arrival_port || null, destination || null, notes || null
    );
  res.json({ id: info.lastInsertRowid });
});

router.delete("/:id", (req, res) => {
  db.prepare("DELETE FROM tenders WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
