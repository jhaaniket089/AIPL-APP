-- ===================================================================
-- FERTILIZER MARKET DATABASE SCHEMA
-- Every table below is data YOU control. Nothing here auto-populates
-- from the internet -- you (or the Excel importer) feed it.
-- ===================================================================

-- Master list of fertilizer products
CREATE TABLE IF NOT EXISTS fertilizers (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  code        TEXT UNIQUE NOT NULL,     -- e.g. 'MOP', 'DAP', 'UREA', 'NPK', 'SOP', 'SSP', 'PHOSPHORIC_ACID', 'SULPHUR'
  name        TEXT NOT NULL,            -- e.g. 'Muriate of Potash'
  default_unit TEXT DEFAULT 'MT'        -- metric ton
);

-- Sub-grades within a fertilizer (e.g. NPK 10:26:26, Urea Neem Coated)
CREATE TABLE IF NOT EXISTS grades (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  fertilizer_id INTEGER NOT NULL REFERENCES fertilizers(id),
  name          TEXT NOT NULL,          -- e.g. '10:26:26', 'Granular Grade'
  UNIQUE(fertilizer_id, name)
);

-- Countries you trade with / want a section for
CREATE TABLE IF NOT EXISTS countries (
  id       INTEGER PRIMARY KEY AUTOINCREMENT,
  iso_code TEXT UNIQUE NOT NULL,        -- e.g. 'IN', 'RU', 'CN'
  name     TEXT NOT NULL
);

-- Ports (for import/export section)
CREATE TABLE IF NOT EXISTS ports (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,             -- e.g. 'Kandla', 'Mundra', 'Jamnagar'
  country_id INTEGER NOT NULL REFERENCES countries(id)
);

-- Companies: your own company, buyers, sellers, competitors
CREATE TABLE IF NOT EXISTS companies (
  id         INTEGER PRIMARY KEY AUTOINCREMENT,
  name       TEXT NOT NULL,
  role       TEXT NOT NULL CHECK(role IN ('OWN','BUYER','SELLER','BOTH')),
  country_id INTEGER REFERENCES countries(id)
);

-- ---------------------------------------------------------------
-- PRICE ENTRIES -- the core "stock chart" data.
-- source_type separates YOUR company data from reference/market
-- data you found online and typed in yourself, so the dashboard
-- can show them as two clearly separate sections.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS price_entries (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  fertilizer_id INTEGER NOT NULL REFERENCES fertilizers(id),
  grade_id      INTEGER REFERENCES grades(id),          -- nullable
  country_id    INTEGER NOT NULL REFERENCES countries(id),
  entry_date    TEXT NOT NULL,          -- 'YYYY-MM-DD'
  price         REAL NOT NULL,
  currency      TEXT NOT NULL DEFAULT 'INR',   -- 'INR' | 'USD' | 'EUR'
  unit          TEXT NOT NULL DEFAULT 'MT',
  volume_tons   REAL,                   -- tender / shipment quantity
  source_type   TEXT NOT NULL CHECK(source_type IN ('COMPANY','MARKET_REFERENCE')),
  source_name   TEXT,                   -- e.g. 'Our Kandla purchase order #1123' or 'Argus weekly bulletin 21-Jul-26'
  company_id    INTEGER REFERENCES companies(id),        -- buyer/seller involved, if known
  port_id       INTEGER REFERENCES ports(id),
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now'))
);

-- Import / export shipment records (separate from price history --
-- this is the trade-flow table: who shipped what, where, how much)
CREATE TABLE IF NOT EXISTS trade_shipments (
  id             INTEGER PRIMARY KEY AUTOINCREMENT,
  fertilizer_id  INTEGER NOT NULL REFERENCES fertilizers(id),
  direction      TEXT NOT NULL CHECK(direction IN ('IMPORT','EXPORT')),
  shipment_date  TEXT NOT NULL,
  buyer_company_id  INTEGER REFERENCES companies(id),
  seller_company_id INTEGER REFERENCES companies(id),
  origin_port_id     INTEGER REFERENCES ports(id),
  destination_port_id INTEGER REFERENCES ports(id),
  quantity_tons  REAL NOT NULL,
  price          REAL,
  currency       TEXT DEFAULT 'USD',
  source_type    TEXT NOT NULL CHECK(source_type IN ('COMPANY','MARKET_REFERENCE')) DEFAULT 'COMPANY',
  notes          TEXT
);

-- FX rates -- YOU update these (there's no free live feed wired in).
-- rate = 1 unit of `currency` expressed in INR.
CREATE TABLE IF NOT EXISTS fx_rates (
  currency   TEXT PRIMARY KEY,          -- 'USD', 'EUR', 'INR'
  rate_to_inr REAL NOT NULL,
  updated_at TEXT DEFAULT (datetime('now'))
);

-- ---------------------------------------------------------------
-- TENDERS -- the "Admin: fertilizer tender detail" section.
-- Free-text fields (no need to pre-register companies/ports) so an
-- admin can enter several of these quickly, then view them together
-- as a chart-based analysis.
-- ---------------------------------------------------------------
CREATE TABLE IF NOT EXISTS tenders (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  fertilizer_id INTEGER NOT NULL REFERENCES fertilizers(id),
  grade_id      INTEGER REFERENCES grades(id),
  country_id    INTEGER REFERENCES countries(id),
  price         REAL,
  currency      TEXT DEFAULT 'USD',
  unit          TEXT DEFAULT 'MT',
  volume_tons   REAL,
  tender_holder TEXT,          -- company holding the tender
  issue_date    TEXT,
  close_date    TEXT,
  arrival_port  TEXT,          -- port where cargo will arrive
  destination   TEXT,          -- destination city/region/country text
  notes         TEXT,
  created_at    TEXT DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_price_lookup ON price_entries(fertilizer_id, country_id, entry_date);
CREATE INDEX IF NOT EXISTS idx_trade_lookup ON trade_shipments(fertilizer_id, shipment_date);
CREATE INDEX IF NOT EXISTS idx_tender_lookup ON tenders(fertilizer_id, issue_date);

-- Lets the auto-fetch job re-run safely (e.g. every day) without creating
-- duplicate rows for the same fertilizer/date/source -- it upserts instead.
CREATE UNIQUE INDEX IF NOT EXISTS idx_price_auto_unique
  ON price_entries(fertilizer_id, country_id, entry_date, source_name);

-- Tracks the auto-fetch job's status, shown on the dashboard so it's always
-- clear when data was last actually pulled, and whether it succeeded.
CREATE TABLE IF NOT EXISTS fetch_log (
  source      TEXT PRIMARY KEY,   -- e.g. 'WORLD_BANK_PINK_SHEET'
  last_run_at TEXT,
  status      TEXT,               -- 'OK' or 'ERROR'
  detail      TEXT,               -- row count on success, error message on failure
  rows_upserted INTEGER
);
