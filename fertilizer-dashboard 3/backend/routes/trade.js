const express = require("express");
const router = express.Router();
const db = require("../db");

// GET /api/trade?fertilizer_id=1&direction=IMPORT&country_id=1 (country of origin/destination via port)
router.get("/", (req, res) => {
  const { fertilizer_id, direction, from, to } = req.query;
  let sql = `
    SELECT t.*,
           b.name AS buyer_name, s.name AS seller_name,
           op.name AS origin_port, dp.name AS destination_port
    FROM trade_shipments t
    LEFT JOIN companies b ON b.id = t.buyer_company_id
    LEFT JOIN companies s ON s.id = t.seller_company_id
    LEFT JOIN ports op ON op.id = t.origin_port_id
    LEFT JOIN ports dp ON dp.id = t.destination_port_id
    WHERE 1=1`;
  const params = [];
  if (fertilizer_id) { sql += " AND t.fertilizer_id = ?"; params.push(fertilizer_id); }
  if (direction) { sql += " AND t.direction = ?"; params.push(direction); }
  if (from) { sql += " AND t.shipment_date >= ?"; params.push(from); }
  if (to) { sql += " AND t.shipment_date <= ?"; params.push(to); }
  sql += " ORDER BY t.shipment_date DESC";
  res.json(db.prepare(sql).all(...params));
});

router.post("/", (req, res) => {
  const {
    fertilizer_id, direction, shipment_date, buyer_company_id, seller_company_id,
    origin_port_id, destination_port_id, quantity_tons, price, currency, source_type, notes,
  } = req.body;

  if (!fertilizer_id || !direction || !shipment_date || !quantity_tons) {
    return res.status(400).json({
      error: "fertilizer_id, direction, shipment_date and quantity_tons are required",
    });
  }

  const info = db
    .prepare(
      `INSERT INTO trade_shipments
       (fertilizer_id, direction, shipment_date, buyer_company_id, seller_company_id,
        origin_port_id, destination_port_id, quantity_tons, price, currency, source_type, notes)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`
    )
    .run(
      fertilizer_id, direction, shipment_date, buyer_company_id || null, seller_company_id || null,
      origin_port_id || null, destination_port_id || null, quantity_tons, price || null,
      currency || "USD", source_type || "COMPANY", notes || null
    );
  res.json({ id: info.lastInsertRowid });
});

router.delete("/:id", (req, res) => {
  db.prepare("DELETE FROM trade_shipments WHERE id = ?").run(req.params.id);
  res.json({ ok: true });
});

module.exports = router;
