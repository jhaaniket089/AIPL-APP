const express = require("express");
const multer = require("multer");
const XLSX = require("xlsx");
const router = express.Router();
const db = require("../db");

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 10 * 1024 * 1024 } });

const getFert = db.prepare("SELECT id FROM fertilizers WHERE code = ?");
const getCountry = db.prepare("SELECT id FROM countries WHERE iso_code = ?");
const getGrade = db.prepare("SELECT id FROM grades WHERE fertilizer_id = ? AND name = ?");
const insertGrade = db.prepare("INSERT INTO grades (fertilizer_id, name) VALUES (?, ?)");
const getCompany = db.prepare("SELECT id FROM companies WHERE name = ?");
const insertCompany = db.prepare("INSERT INTO companies (name, role, country_id) VALUES (?, 'BOTH', NULL)");
const getPort = db.prepare("SELECT id FROM ports WHERE name = ? AND country_id = ?");
const insertPort = db.prepare("INSERT INTO ports (name, country_id) VALUES (?, ?)");

const insertPrice = db.prepare(`
  INSERT INTO price_entries
  (fertilizer_id, grade_id, country_id, entry_date, price, currency, unit,
   volume_tons, source_type, source_name, company_id, port_id, notes)
  VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)
`);

// Expected Excel columns (header row, case-insensitive, order doesn't matter):
// fertilizer_code | grade_name | country_iso | entry_date | price | currency |
// unit | volume_tons | source_type | source_name | company_name | port_name | notes
//
// entry_date must be YYYY-MM-DD text, or an Excel date cell (auto-converted).
// source_type must be COMPANY or MARKET_REFERENCE.

router.post("/prices-excel", upload.single("file"), (req, res) => {
  if (!req.file) return res.status(400).json({ error: "No file uploaded (field name must be 'file')" });

  let rows;
  try {
    const wb = XLSX.read(req.file.buffer, { type: "buffer", cellDates: true });
    const sheet = wb.Sheets[wb.SheetNames[0]];
    rows = XLSX.utils.sheet_to_json(sheet, { defval: "" });
  } catch (e) {
    return res.status(400).json({ error: "Could not parse Excel file: " + e.message });
  }

  const results = { inserted: 0, skipped: 0, errors: [] };

  const runAll = db.transaction((rows) => {
    rows.forEach((row, i) => {
      const rowNum = i + 2; // account for header row
      try {
        const norm = {};
        for (const k of Object.keys(row)) norm[k.trim().toLowerCase()] = row[k];

        const fert = getFert.get(String(norm.fertilizer_code || "").trim().toUpperCase());
        if (!fert) throw new Error(`unknown fertilizer_code "${norm.fertilizer_code}"`);

        const country = getCountry.get(String(norm.country_iso || "").trim().toUpperCase());
        if (!country) throw new Error(`unknown country_iso "${norm.country_iso}"`);

        let gradeId = null;
        if (norm.grade_name) {
          let grade = getGrade.get(fert.id, String(norm.grade_name).trim());
          if (!grade) {
            const info = insertGrade.run(fert.id, String(norm.grade_name).trim());
            gradeId = info.lastInsertRowid;
          } else gradeId = grade.id;
        }

        let entryDate = norm.entry_date;
        if (entryDate instanceof Date) entryDate = entryDate.toISOString().slice(0, 10);
        if (!entryDate) throw new Error("missing entry_date");

        const price = parseFloat(norm.price);
        if (isNaN(price)) throw new Error(`invalid price "${norm.price}"`);

        const sourceType = String(norm.source_type || "").trim().toUpperCase();
        if (!["COMPANY", "MARKET_REFERENCE"].includes(sourceType)) {
          throw new Error(`source_type must be COMPANY or MARKET_REFERENCE, got "${norm.source_type}"`);
        }

        let companyId = null;
        if (norm.company_name) {
          let c = getCompany.get(String(norm.company_name).trim());
          companyId = c ? c.id : insertCompany.run(String(norm.company_name).trim()).lastInsertRowid;
        }

        let portId = null;
        if (norm.port_name) {
          let p = getPort.get(String(norm.port_name).trim(), country.id);
          portId = p ? p.id : insertPort.run(String(norm.port_name).trim(), country.id).lastInsertRowid;
        }

        insertPrice.run(
          fert.id, gradeId, country.id, entryDate, price,
          String(norm.currency || "INR").trim().toUpperCase(),
          String(norm.unit || "MT").trim(),
          norm.volume_tons ? parseFloat(norm.volume_tons) : null,
          sourceType,
          norm.source_name || null,
          companyId, portId,
          norm.notes || null
        );
        results.inserted++;
      } catch (e) {
        results.skipped++;
        results.errors.push(`Row ${rowNum}: ${e.message}`);
      }
    });
  });

  runAll(rows);
  res.json(results);
});

module.exports = router;
