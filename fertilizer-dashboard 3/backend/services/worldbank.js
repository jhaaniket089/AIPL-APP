// Fetches the World Bank's "Pink Sheet" commodity price workbook -- a real,
// free, official, publicly published data file (no API key, no scraping of
// a paywalled site) -- and pulls out the fertilizer-related series it
// actually contains: DAP, Urea, Phosphate Rock, TSP, and Potassium Chloride
// (which is the same commodity as MOP / Muriate of Potash).
//
// IMPORTANT HONESTY NOTE: the World Bank publishes this ONCE A MONTH, not
// daily. There is no free source anywhere that updates fertilizer prices
// daily -- if you ever see a product claiming that for free, be skeptical.
// These are also GLOBAL benchmark prices (stored under the "Global" country),
// not country-specific or company-specific -- for India-specific or your
// own company's numbers, use the Admin page as before.
//
// This only works where outbound internet access is allowed (e.g. Render).
const XLSX = require("xlsx");
const db = require("../db");

const SOURCE_NAME = "World Bank Pink Sheet (auto-fetched)";
const FILE_URL = "https://pubdocs.worldbank.org/en/561011486076393416/CMO-Historical-Data-Monthly.xlsx";

// Maps our fertilizer codes to substrings we look for in the workbook's
// header row. Matching is case-insensitive "contains" -- kept loose because
// the World Bank tweaks exact label wording occasionally (e.g. which port/
// origin is named) and we'd rather match loosely than silently match nothing.
const COMMODITY_MATCHERS = [
  { code: "DAP", contains: ["dap"] },
  { code: "UREA", contains: ["urea"] },
  { code: "MOP", contains: ["potassium chloride"] },
  { code: "PHOSPHATE_ROCK", contains: ["phosphate rock"] },
  { code: "TSP", contains: ["tsp"] },
];

const YEARS_OF_HISTORY = 5;

function findHeaderRow(rows) {
  // Scan the first ~20 rows for one that contains at least 3 of our target
  // commodity labels -- that's the real header row in this workbook.
  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const row = rows[r].map((c) => String(c || "").toLowerCase());
    let hits = 0;
    for (const m of COMMODITY_MATCHERS) {
      if (row.some((cell) => m.contains.some((needle) => cell.includes(needle)))) hits++;
    }
    if (hits >= 3) return r;
  }
  return -1;
}

function findColumns(headerRow) {
  const cells = headerRow.map((c) => String(c || "").toLowerCase());
  const columns = {};
  for (const m of COMMODITY_MATCHERS) {
    const idx = cells.findIndex((cell) => m.contains.some((needle) => cell.includes(needle)));
    if (idx !== -1) columns[m.code] = idx;
  }
  return columns;
}

function parseDateLabel(label) {
  // World Bank monthly labels look like "1960M01"
  const s = String(label || "").trim();
  const match = s.match(/^(\d{4})M(\d{2})$/i);
  if (!match) return null;
  const year = parseInt(match[1]);
  const month = match[2];
  return { year, entryDate: `${year}-${month}-01` };
}

async function fetchAndParse() {
  const res = await fetch(FILE_URL, {
    headers: {
      "User-Agent":
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
      Accept: "*/*",
    },
  });
  if (!res.ok) throw new Error(`World Bank file request failed: HTTP ${res.status}`);
  const buffer = Buffer.from(await res.arrayBuffer());

  const wb = XLSX.read(buffer, { type: "buffer" });
  const sheetName =
    wb.SheetNames.find((n) => /monthly.*price/i.test(n)) || wb.SheetNames[0];
  const sheet = wb.Sheets[sheetName];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "" });

  const headerIdx = findHeaderRow(rows);
  if (headerIdx === -1) throw new Error("Could not locate the commodity header row in the workbook");
  const columns = findColumns(rows[headerIdx]);
  if (Object.keys(columns).length === 0) throw new Error("Could not match any known fertilizer columns");

  const cutoffYear = new Date().getFullYear() - YEARS_OF_HISTORY;
  const records = [];

  for (let r = headerIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    const dateInfo = parseDateLabel(row[0]);
    if (!dateInfo || dateInfo.year < cutoffYear) continue;

    for (const [code, colIdx] of Object.entries(columns)) {
      const raw = row[colIdx];
      const price = parseFloat(raw);
      if (isNaN(price)) continue;
      records.push({ code, entryDate: dateInfo.entryDate, price });
    }
  }
  return records;
}

function upsertRecords(records) {
  const getFert = db.prepare("SELECT id FROM fertilizers WHERE code = ?");
  const getGlobalCountry = db.prepare("SELECT id FROM countries WHERE iso_code = 'GL'");
  const globalCountry = getGlobalCountry.get();
  if (!globalCountry) throw new Error("Global reference country not seeded yet");

  const upsert = db.prepare(`
    INSERT INTO price_entries
      (fertilizer_id, grade_id, country_id, entry_date, price, currency, unit,
       volume_tons, source_type, source_name, company_id, port_id, notes)
    VALUES (?, NULL, ?, ?, ?, 'USD', 'MT', NULL, 'MARKET_REFERENCE', ?, NULL, NULL, NULL)
    ON CONFLICT(fertilizer_id, country_id, entry_date, source_name)
    DO UPDATE SET price = excluded.price
  `);

  let count = 0;
  const runAll = db.transaction((records) => {
    for (const rec of records) {
      const fert = getFert.get(rec.code);
      if (!fert) continue;
      upsert.run(fert.id, globalCountry.id, rec.entryDate, rec.price, SOURCE_NAME);
      count++;
    }
  });
  runAll(records);
  return count;
}

async function runWorldBankFetch() {
  const logStmt = db.prepare(`
    INSERT INTO fetch_log (source, last_run_at, status, detail, rows_upserted)
    VALUES ('WORLD_BANK_PINK_SHEET', datetime('now'), ?, ?, ?)
    ON CONFLICT(source) DO UPDATE SET
      last_run_at = excluded.last_run_at, status = excluded.status,
      detail = excluded.detail, rows_upserted = excluded.rows_upserted
  `);

  try {
    const records = await fetchAndParse();
    const count = upsertRecords(records);
    logStmt.run("OK", `Fetched and upserted ${count} price points from World Bank Pink Sheet.`, count);
    console.log(`[worldbank] OK - upserted ${count} rows`);
    return { ok: true, count };
  } catch (err) {
    logStmt.run("ERROR", err.message, 0);
    console.error("[worldbank] fetch failed:", err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = { runWorldBankFetch };
