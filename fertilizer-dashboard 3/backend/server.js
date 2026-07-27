const express = require("express");
const cors = require("cors");
const path = require("path");

// Auto-seed reference lists (fertilizer names, countries, starting FX rates)
// on every boot. Safe to run repeatedly -- it only ever INSERTs rows that
// don't already exist yet, never touches price/tender/trade data you add.
// This matters because Render's free tier has no Shell access, so this is
// the only way the dropdowns get populated without a paid plan.
require("./db/seed")();

const app = express();
app.use(cors());
app.use(express.json());

app.use("/api/meta", require("./routes/meta"));
app.use("/api/prices", require("./routes/prices"));
app.use("/api/trade", require("./routes/trade"));
app.use("/api/tenders", require("./routes/tenders"));
app.use("/api/worldbank", require("./routes/worldbank"));
app.use("/api/upload", require("./routes/upload"));
app.use("/api/fx", require("./routes/fx"));

// Serve the frontend (public/) as static files
app.use(express.static(path.join(__dirname, "public")));

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Fertilizer dashboard API + frontend running at http://localhost:${PORT}`);
});

// Auto-fetch real global reference prices (DAP, Urea, MOP, Phosphate Rock,
// TSP) from the World Bank Pink Sheet -- once on boot, then every 24h.
// The World Bank itself only republishes this monthly, so re-running daily
// just picks up the new month's figure as soon as it's out; it does not
// invent daily movement that doesn't exist in the source.
const { runWorldBankFetch } = require("./services/worldbank");
runWorldBankFetch();
setInterval(runWorldBankFetch, 24 * 60 * 60 * 1000);
