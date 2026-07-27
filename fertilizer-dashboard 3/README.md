# Fertilizer Market Dashboard — Preview Edition

A simple, public, read-only website showing **real** global reference prices
for fertilizers, automatically updated from a free official source — no
admin panel, nothing for you to fill in.

Click a fertilizer at the top:
- **DAP, Urea, MOP, Phosphate Rock, TSP** show a real price chart, auto-updated
  from the World Bank's Commodity Markets "Pink Sheet" (free, official, no
  signup) — monthly, since that's how often the World Bank itself
  republishes it.
- **NPK, Sulphur, Phosphoric Acid, SSP, SOP** show a plain message saying no
  free real-time source exists for them, instead of a fake or empty chart.
- The Import/Export & Tender section shows a similar honest message — that
  level of detail (buyer/seller/tender-holder company names) is licensed
  trade data (sold by Volza, Seair, Cybex, etc.), not available for free
  anywhere, so this page doesn't pretend to have it.

There's also an `admin.html` and `analysis.html` still in this project from
an earlier version (for manually entering your own company data/tenders) —
they're not linked from the main page since you said you don't need them,
but they still work if you ever want to switch back to that mode.


---

## 1. What's inside

```
fertilizer-dashboard/
  backend/
    server.js              Express server (API + serves the website)
    db/
      schema.sql            The database structure (SQL)
      index.js               Opens/creates the database file
      seed.js                 Fills in fertilizer names, grades, countries, starter FX rates (NO price data)
    routes/
      meta.js       -> fertilizers, grades, countries, companies, ports
      prices.js     -> add/list price history entries
      trade.js      -> add/list import/export shipment records
      upload.js     -> Excel (.xlsx) bulk import
      fx.js         -> currency conversion rates (you update these manually)
    public/
      index.html    -> the dashboard (charts, tables, country/currency selectors)
      admin.html    -> the data-entry screen (forms + Excel upload)
      app.js / admin.js / style.css
  sample-data/
    price_upload_template.xlsx   -> example file for the bulk importer
  README.md   (this file)
```

## 2. Requirements

- [Node.js](https://nodejs.org) version 18 or newer (you have v22 tested working)
- No other installs needed — the database (SQLite) is a single file, nothing
  to configure.

## 3. Run it on your computer (5 minutes)

```bash
cd fertilizer-dashboard/backend
npm install        # installs Express, SQLite driver, Excel parser, etc.
npm start           # starts the website -- automatically seeds fertilizer/country
                     # names into the database on every boot, so this works even
                     # on hosts with no Shell/SSH access (like Render's free tier)
```

Then open **http://localhost:4000** in your browser — that's the dashboard.
Open **http://localhost:4000/admin.html** to add data.

Stop the server any time with `Ctrl+C`. Your data stays saved in
`backend/db/fertilizer.db` between restarts.

## 4. How to add your data

You have three ways in, all feeding the same database:

### A. One entry at a time (Admin page, section 1)
Fill in the form: fertilizer, grade, country, date, price, currency, volume,
and whether it's `COMPANY` or `MARKET_REFERENCE` data. Click **Add Price
Entry**. It shows up on the dashboard immediately.

### B. Bulk import from Excel (Admin page, section 2)
Open `sample-data/price_upload_template.xlsx` for the exact column layout,
or use this table:

| Column | Required | Example | Notes |
|---|---|---|---|
| `fertilizer_code` | yes | `MOP` | Must match a code below |
| `grade_name` | no | `Standard Grade` | Left blank = no sub-grade |
| `country_iso` | yes | `IN` | 2-letter code |
| `entry_date` | yes | `2026-06-01` | YYYY-MM-DD |
| `price` | yes | `17400` | Number only |
| `currency` | no | `INR` | INR / USD / EUR (default INR) |
| `unit` | no | `MT` | default MT (metric ton) |
| `volume_tons` | no | `3000` | Tender/shipment quantity |
| `source_type` | yes | `COMPANY` | `COMPANY` or `MARKET_REFERENCE` |
| `source_name` | no | `Our PO #101` | Free text |
| `company_name` | no | `Acme Traders` | Auto-created if new |
| `port_name` | no | `Kandla` | Auto-created if new |
| `notes` | no | | Free text |

Fertilizer codes already set up: `MOP`, `SOP`, `DAP`, `UREA`, `NPK`, `SSP`,
`PHOSPHORIC_ACID`, `SULPHUR`. Countries: `IN`, `CN`, `RU`, `JO`, `MA`, `BY`,
`IL`, `SA`, `OM`, `CA`, `US`, `QA`, `EG` — add more from Admin section 5, or
directly in SQL (see below).

Upload the file on the Admin page — it tells you exactly how many rows were
inserted and lists the row number + reason for any it skipped.

### C. Directly in SQL
If you're comfortable with SQL, open `backend/db/fertilizer.db` with any
SQLite tool (e.g. [DB Browser for SQLite](https://sqlitebrowser.org/), free)
and insert rows straight into the `price_entries` or `trade_shipments`
tables — the column meanings are documented as comments in
`backend/db/schema.sql`.

## 5. Scanned PDF reports (OCR)

## 4.5. Real auto-fetched data — World Bank Pink Sheet

This project automatically pulls **real, free, official** global reference
prices for **DAP, Urea, MOP (Potassium Chloride), Phosphate Rock, and TSP**
from the World Bank's Commodity Markets "Pink Sheet"
(`https://pubdocs.worldbank.org/en/561011486076393416/CMO-Historical-Data-Monthly.xlsx`).
No signup, no API key, no scraping of a paywalled site — it's a public file
the World Bank itself publishes.

- Runs automatically once when the server boots, then every 24 hours
- Stored under the "Global" country (these are global benchmark prices, not
  India-specific or company-specific)
- Shown as a banner on the Dashboard with the last run time and status
- You can force an immediate refresh from Admin, section 0 ("Refresh now")
- Check `GET /api/worldbank/status` any time to see the last run's result

**Important limits, so expectations stay accurate:**
- The World Bank itself only republishes this **once a month** — there is
  no free source anywhere for daily fertilizer prices, for any commodity.
  Re-running every 24h just means you catch the new month's figure as soon
  as it's published, not that new numbers appear daily.
- **NPK, Sulfur, and Phosphorus have no free public price series anywhere**
  — those stay in the manual-entry system (sections 1–3 below), same as before.
- This was built and unit-tested against a mock file matching the real
  workbook's structure, but could not be tested against the live file itself
  from this project's dev sandbox (which blocks all outbound internet access
  except a small package-registry allowlist). If the Admin status message
  shows an error after you deploy, send it back — it'll say exactly what
  failed and is generally a quick fix (World Bank occasionally tweaks column
  labels).

## 5. Scanned PDF reports (OCR)

Your PDFs are image-scans, so this project does **not** try to auto-read
them — that needs a proper OCR step first (Tesseract, AWS Textract, Google
Document AI, etc.) which is a separate, non-trivial pipeline to get accurate
on a specific report layout. The realistic workflow right now:

1. Open the PDF, read the numbers you need
2. Type them into the Admin form, or add a row to an Excel file and bulk
   upload it, tagged `MARKET_REFERENCE` with `source_name` = the report name

If you want, I can build and test a real OCR extraction step with you next —
upload one actual sample scanned PDF in the chat and I'll run OCR on it here
so you can see genuine extracted text before we wire it into this app.

## 6. Currency switching

The dashboard's currency dropdown (₹ / $ / €) converts every price using the
rates in the `fx_rates` table. There is **no live FX feed** wired in on
purpose — update the rate yourself from Admin section 4 whenever you want
(e.g. weekly, from RBI's published rate or your bank). Until you update it,
it uses the starting rates set in `db/seed.js`.

## 7. Countries section

Each price entry and shipment is tied to a country. Add a new country from
Admin section 5, then select it from the Dashboard's Country dropdown to see
only that country's data.

## 8. Import/export shipment section

Admin section 3 records one shipment: direction (import/export), buyer
company, seller company, origin port, destination port, quantity in tons,
and price. Buyer/seller/port names you type in are created automatically if
they don't exist yet — no need to pre-register them.

This is the same kind of data that paid platforms like Volza, Seair, and
Cybex sell (buyer/seller/port-level shipment records) — since that data is
licensed/commercial, feed in the ones from your own shipments or from any
report you have rights to use.

## 9. Deploying so it's reachable outside your computer

Right now this only runs on your own machine at `localhost:4000`. To make it
a real website your team can reach:

1. **Simplest**: deploy the `backend/` folder as-is to
   [Render](https://render.com) or [Railway](https://railway.app) (both have
   free tiers) — they run `npm install && npm start` automatically. Add a
   persistent disk (Render: "Disks" tab) mounted at `backend/db/` so your
   SQLite file survives restarts.
2. **More scalable**: swap SQLite for a hosted Postgres database (e.g.
   [Supabase](https://supabase.com) or [Neon](https://neon.tech), free tiers
   available) if you expect many simultaneous users — this needs changing
   `db/index.js` and the SQL syntax slightly (I can do this with you when
   you're ready).
3. Put a login/password on `/admin.html` before deploying publicly, so
   strangers can't add or delete your data — right now anyone who can reach
   the site can use the Admin page. Ask me and I'll add basic auth.

## 10. What this does NOT do (by design, for now)

- No automatic internet scraping of prices — real fertilizer price data is
  sold by subscription (Argus, ICIS, Profercy, Green Markets) and licensed
  EXIM data (Volza, Seair, Cybex) — wiring those in means paying for and
  connecting their APIs, which I can help with once you have an account.
- No automatic OCR of scanned PDFs yet — see section 5.
- No live currency feed — see section 6.
- No user accounts/login yet — anyone with the URL can add data via Admin.

## 11. Next steps I can help with

- Add login/password protection to the Admin page
- Add OCR extraction for your actual PDF reports (send me one to test)
- Switch the database to Postgres for a multi-user production deployment
- Add more chart views (e.g. side-by-side fertilizer comparison, % change
  over custom date ranges)
- Wire in a real paid data source once you have API access to one
