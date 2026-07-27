const API = "/api";
let fertilizers = [];
let fxRates = {};
let chart;
let currentFertilizerId = null;

// Codes the World Bank Pink Sheet actually publishes -- everything else has
// no free public price source, and the page says so honestly instead of
// showing an empty, confusing chart.
const WB_CODES = new Set(["DAP", "UREA", "MOP", "PHOSPHATE_ROCK", "TSP"]);
const GLOBAL_COUNTRY_ISO = "GL";

const el = (id) => document.getElementById(id);
const symbols = { INR: "₹", USD: "$", EUR: "€" };

async function loadMeta() {
  fertilizers = await fetch(`${API}/meta/fertilizers`).then((r) => r.json());
  const countries = await fetch(`${API}/meta/countries`).then((r) => r.json());
  const globalCountry = countries.find((c) => c.iso_code === GLOBAL_COUNTRY_ISO);
  window.__globalCountryId = globalCountry ? globalCountry.id : null;

  const fxList = await fetch(`${API}/fx`).then((r) => r.json());
  fxRates = Object.fromEntries(fxList.map((f) => [f.currency, f.rate_to_inr]));

  loadWbStatus();

  el("fertilizerCards").innerHTML = fertilizers
    .map(
      (f) => `<button class="fert-card${WB_CODES.has(f.code) ? "" : " fert-card-nodata"}"
        data-id="${f.id}" onclick="selectFertilizer(${f.id})" title="${
        WB_CODES.has(f.code) ? "Live global reference price available" : "No free real-time source available"
      }">${f.code}</button>`
    )
    .join("");

  const firstWithData = fertilizers.find((f) => WB_CODES.has(f.code));
  selectFertilizer(firstWithData ? firstWithData.id : fertilizers[0].id);
}

async function loadWbStatus() {
  const banner = el("wbBanner");
  try {
    const status = await fetch(`${API}/worldbank/status`).then((r) => r.json());
    if (status.status === "OK") {
      banner.className = "wb-banner ok";
      banner.textContent = `Live global reference prices from the World Bank (Commodity Markets "Pink Sheet") — last checked: ${status.last_run_at}. The World Bank republishes this monthly, so prices update as soon as each new month is released.`;
    } else if (status.status === "ERROR") {
      banner.className = "wb-banner error";
      banner.textContent = `Could not reach the World Bank data source on the last check (${status.last_run_at}). It retries automatically every 24h.`;
    } else {
      banner.className = "wb-banner pending";
      banner.textContent = "Checking for the latest global reference prices...";
    }
  } catch (e) {
    banner.className = "wb-banner pending";
    banner.textContent = "Could not check data status.";
  }
}

function selectFertilizer(id) {
  currentFertilizerId = id;
  document.querySelectorAll(".fert-card").forEach((btn) => {
    btn.classList.toggle("active", parseInt(btn.dataset.id) === id);
  });
  refresh();
}

function convert(price, fromCurrency, toCurrency) {
  if (fromCurrency === toCurrency) return price;
  const inInr = price * (fxRates[fromCurrency] || 1);
  return inInr / (fxRates[toCurrency] || 1);
}

async function refresh() {
  if (!currentFertilizerId || !window.__globalCountryId) return;
  const currency = el("currencySelect").value;
  const fert = fertilizers.find((f) => f.id === currentFertilizerId);
  el("chartTitle").textContent = `${fert.name} — Global Reference Price`;

  const hasFreeSource = WB_CODES.has(fert.code);

  if (!hasFreeSource) {
    if (chart) { chart.destroy(); chart = null; }
    el("lastPoint").textContent = "";
    el("noDataNote").style.display = "block";
    el("noDataNote").innerHTML = `No free real-time price source exists for <b>${fert.name}</b>.
      Global commodity data providers that do cover it (Argus, ICIS, Fertecon, Green Markets) are paid
      subscriptions. This page only shows genuinely free, real data — it will not show a fake number here.`;
    document.querySelector("#priceChart").style.display = "none";
  } else {
    document.querySelector("#priceChart").style.display = "block";
    el("noDataNote").style.display = "none";
    const params = new URLSearchParams({
      fertilizer_id: currentFertilizerId,
      country_id: window.__globalCountryId,
      source_type: "MARKET_REFERENCE",
    });
    const rows = await fetch(`${API}/prices?${params}`).then((r) => r.json());
    renderChart(rows, currency);
    if (rows.length) {
      const last = rows[rows.length - 1];
      el("lastPoint").textContent = `Latest: ${symbols[currency]}${Math.round(
        convert(last.price, last.currency, currency)
      ).toLocaleString("en-IN")} / ${last.unit} on ${last.entry_date} — source: World Bank Pink Sheet`;
    } else {
      el("lastPoint").textContent = "No data fetched yet — the World Bank auto-fetch may not have run yet.";
    }
  }

  // Import/export & tender info -- honest empty state, since no free
  // source exists for company-level trade/tender data.
  const trades = await fetch(`${API}/trade?fertilizer_id=${currentFertilizerId}`).then((r) => r.json());
  const tenders = await fetch(`${API}/tenders?fertilizer_id=${currentFertilizerId}`).then((r) => r.json());

  const tradeNote = el("tradeInfoNote");
  const tradeTable = el("tradeTable");
  const tenderTable = el("tenderTable");

  if (!trades.length && !tenders.length) {
    tradeNote.style.display = "block";
    tradeNote.innerHTML = `No import/export shipment or tender data available. Buyer, seller, and
      tender-holder company data at this level is licensed trade intelligence (sold by providers like
      Volza, Seair, Cybex) — there is no free public source for it. This section will populate
      automatically as soon as such a source is connected.`;
    tradeTable.style.display = "none";
    tenderTable.style.display = "none";
  } else {
    tradeNote.style.display = "none";
    if (trades.length) {
      tradeTable.style.display = "table";
      renderTrade(trades);
    }
    if (tenders.length) {
      tenderTable.style.display = "table";
      renderTenders(tenders, currency);
    }
  }
}

function renderChart(rows, currency) {
  const labels = rows.map((r) => r.entry_date);
  const prices = rows.map((r) => Math.round(convert(r.price, r.currency, currency)));

  if (chart) chart.destroy();
  const ctx = el("priceChart").getContext("2d");
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels,
      datasets: [
        {
          label: `Price (${currency})`,
          data: prices,
          borderColor: "#E8A33D",
          backgroundColor: "#E8A33D",
          tension: 0.25,
          pointRadius: 2,
        },
      ],
    },
    options: {
      responsive: true,
      plugins: { legend: { labels: { color: "#9FB0A7", font: { size: 11 } } } },
      scales: {
        x: { ticks: { color: "#5E7267", font: { size: 10 } }, grid: { color: "#1D2E27" } },
        y: { ticks: { color: "#5E7267", font: { size: 10 } }, grid: { color: "#1D2E27" } },
      },
    },
  });
}

function renderTrade(trades) {
  const tbody = document.querySelector("#tradeTable tbody");
  tbody.innerHTML = trades
    .map(
      (t) => `<tr>
        <td>${t.shipment_date}</td>
        <td>${t.direction}</td>
        <td>${t.buyer_name || "-"}</td>
        <td>${t.seller_name || "-"}</td>
        <td>${t.origin_port || "-"}</td>
        <td>${t.destination_port || "-"}</td>
        <td>${t.quantity_tons.toLocaleString("en-IN")}</td>
        <td>${t.price ? t.currency + " " + t.price.toLocaleString("en-IN") : "-"}</td>
      </tr>`
    )
    .join("");
}

function renderTenders(rows, currency) {
  const tbody = document.querySelector("#tenderTable tbody");
  tbody.innerHTML = rows
    .map(
      (t) => `<tr>
      <td>${t.price != null ? symbols[currency] + Math.round(convert(t.price, t.currency, currency)).toLocaleString("en-IN") : "-"}</td>
      <td>${t.volume_tons ?? "-"}</td>
      <td>${t.tender_holder || "-"}</td>
      <td>${t.issue_date || "-"}</td>
      <td>${t.close_date || "-"}</td>
      <td>${t.arrival_port || "-"}</td>
      <td>${t.destination || "-"}</td>
    </tr>`
    )
    .join("");
}

el("currencySelect").addEventListener("change", refresh);

(async function init() {
  await loadMeta();
  setInterval(refresh, 30000);
  setInterval(loadWbStatus, 30000);
})();
