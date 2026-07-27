// Seeds ONLY the reference lists (fertilizers, grades, countries, starting
// FX rates). It does NOT insert any price or shipment data -- that part is
// entirely yours to feed via the Admin page, the Excel importer, or SQL.
const db = require("./index");

const fertilizers = [
  { code: "MOP", name: "Muriate of Potash", grades: ["Standard Grade", "Granular Grade"] },
  { code: "SOP", name: "Sulphate of Potash", grades: ["Standard Grade"] },
  { code: "DAP", name: "Di-Ammonium Phosphate", grades: ["Standard Grade"] },
  { code: "UREA", name: "Urea", grades: ["Neem Coated", "Standard"] },
  { code: "NPK", name: "NPK Complex", grades: ["10:26:26", "12:32:16", "20:20:0:13", "19:19:19"] },
  { code: "SSP", name: "Single Super Phosphate", grades: ["Powdered", "Granulated"] },
  { code: "PHOSPHORIC_ACID", name: "Phosphoric Acid", grades: ["52% Grade", "54% Grade"] },
  { code: "SULPHUR", name: "Sulphur", grades: ["Granular", "Lump"] },
  { code: "PHOSPHATE_ROCK", name: "Phosphate Rock", grades: [] },
  { code: "TSP", name: "Triple Superphosphate", grades: [] },
];

const countries = [
  ["GL", "Global (World Bank reference price)"],
  ["IN", "India"], ["CN", "China"], ["RU", "Russia"],
  ["JO", "Jordan"], ["MA", "Morocco"], ["BY", "Belarus"], ["IL", "Israel"],
  ["SA", "Saudi Arabia"], ["OM", "Oman"], ["CA", "Canada"], ["US", "United States"],
  ["QA", "Qatar"], ["EG", "Egypt"],
];

const insertFert = db.prepare("INSERT OR IGNORE INTO fertilizers (code, name) VALUES (?, ?)");
const getFertId = db.prepare("SELECT id FROM fertilizers WHERE code = ?");
const insertGrade = db.prepare("INSERT OR IGNORE INTO grades (fertilizer_id, name) VALUES (?, ?)");
const insertCountry = db.prepare("INSERT OR IGNORE INTO countries (iso_code, name) VALUES (?, ?)");
const insertFx = db.prepare("INSERT OR IGNORE INTO fx_rates (currency, rate_to_inr) VALUES (?, ?)");

function runSeed() {
  const seedAll = db.transaction(() => {
    for (const f of fertilizers) {
      insertFert.run(f.code, f.name);
      const fid = getFertId.get(f.code).id;
      for (const g of f.grades) insertGrade.run(fid, g);
    }
    for (const [iso, name] of countries) insertCountry.run(iso, name);

    // Starting FX rates -- EDIT THESE to today's actual rate, then keep
    // updating via the Admin page. No live feed is wired in by default.
    insertFx.run("INR", 1);
    insertFx.run("USD", 87.5);
    insertFx.run("EUR", 95.0);
  });
  seedAll();
}

module.exports = runSeed;

// Only auto-run + log when this file is executed directly
// (`node db/seed.js` or `npm run seed`) -- when required by server.js it
// just exposes the function without printing anything.
if (require.main === module) {
  runSeed();
  console.log("Seeded reference lists (fertilizers, grades, countries, starting FX rates).");
  console.log("No price or shipment data was added -- add that via the Admin page, Excel upload, or SQL.");
}
