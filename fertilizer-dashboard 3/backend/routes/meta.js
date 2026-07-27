const express = require("express");
const router = express.Router();
const db = require("../db");

router.get("/fertilizers", (req, res) => {
  const rows = db.prepare("SELECT * FROM fertilizers ORDER BY name").all();
  const grades = db.prepare("SELECT * FROM grades ORDER BY name").all();
  res.json(rows.map((f) => ({ ...f, grades: grades.filter((g) => g.fertilizer_id === f.id) })));
});

router.get("/countries", (req, res) => {
  res.json(db.prepare("SELECT * FROM countries ORDER BY name").all());
});

router.post("/countries", (req, res) => {
  const { name, iso_code } = req.body;
  if (!name || !iso_code) return res.status(400).json({ error: "name and iso_code are required" });
  try {
    const info = db
      .prepare("INSERT INTO countries (iso_code, name) VALUES (?, ?)")
      .run(iso_code.toUpperCase(), name);
    res.json({ id: info.lastInsertRowid });
  } catch (e) {
    res.status(400).json({ error: "That ISO code may already exist: " + e.message });
  }
});

router.get("/companies", (req, res) => {
  const { country_id, role } = req.query;
  let sql = "SELECT * FROM companies WHERE 1=1";
  const params = [];
  if (country_id) { sql += " AND country_id = ?"; params.push(country_id); }
  if (role) { sql += " AND (role = ? OR role = 'BOTH')"; params.push(role); }
  res.json(db.prepare(sql + " ORDER BY name").all(...params));
});

router.post("/companies", (req, res) => {
  const { name, role, country_id } = req.body;
  if (!name || !role) return res.status(400).json({ error: "name and role are required" });
  const info = db
    .prepare("INSERT INTO companies (name, role, country_id) VALUES (?, ?, ?)")
    .run(name, role, country_id || null);
  res.json({ id: info.lastInsertRowid });
});

router.get("/ports", (req, res) => {
  const { country_id } = req.query;
  let sql = "SELECT * FROM ports WHERE 1=1";
  const params = [];
  if (country_id) { sql += " AND country_id = ?"; params.push(country_id); }
  res.json(db.prepare(sql + " ORDER BY name").all(...params));
});

router.post("/ports", (req, res) => {
  const { name, country_id } = req.body;
  if (!name || !country_id) return res.status(400).json({ error: "name and country_id are required" });
  const info = db.prepare("INSERT INTO ports (name, country_id) VALUES (?, ?)").run(name, country_id);
  res.json({ id: info.lastInsertRowid });
});

module.exports = router;
