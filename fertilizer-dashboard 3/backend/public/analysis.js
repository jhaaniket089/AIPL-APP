const API = "/api";
const params = new URLSearchParams(window.location.search);
const idsParam = params.get("ids");

async function load() {
  const url = idsParam ? `${API}/tenders?ids=${idsParam}` : `${API}/tenders`;
  const rows = await fetch(url).then((r) => r.json());

  renderPriceChart(rows);
  renderVolumeChart(rows);
  renderTimelineChart(rows);
  renderTable(rows);
}

function labelFor(t) {
  return `${t.fertilizer_code}${t.grade_name ? " (" + t.grade_name + ")" : ""}`;
}

function renderPriceChart(rows) {
  const withPrice = rows.filter((r) => r.price != null);
  new Chart(document.getElementById("priceChart").getContext("2d"), {
    type: "bar",
    data: {
      labels: withPrice.map((r) => labelFor(r) + (r.tender_holder ? " — " + r.tender_holder : "")),
      datasets: [
        {
          label: "Price",
          data: withPrice.map((r) => r.price),
          backgroundColor: "#E8A33D",
        },
      ],
    },
    options: chartOptions(),
  });
}

function renderVolumeChart(rows) {
  const byHolder = {};
  rows.forEach((r) => {
    const key = r.tender_holder || "Unspecified";
    byHolder[key] = (byHolder[key] || 0) + (r.volume_tons || 0);
  });
  new Chart(document.getElementById("volumeChart").getContext("2d"), {
    type: "bar",
    data: {
      labels: Object.keys(byHolder),
      datasets: [{ label: "Volume (t)", data: Object.values(byHolder), backgroundColor: "#3FA796" }],
    },
    options: chartOptions(),
  });
}

function renderTimelineChart(rows) {
  const withDates = rows.filter((r) => r.issue_date && r.close_date);
  const days = withDates.map((r) => {
    const d1 = new Date(r.issue_date);
    const d2 = new Date(r.close_date);
    return Math.max(0, Math.round((d2 - d1) / (1000 * 60 * 60 * 24)));
  });
  new Chart(document.getElementById("timelineChart").getContext("2d"), {
    type: "bar",
    data: {
      labels: withDates.map((r) => labelFor(r) + (r.tender_holder ? " — " + r.tender_holder : "")),
      datasets: [{ label: "Days open (issue → close)", data: days, backgroundColor: "#5C8FE8" }],
    },
    options: chartOptions(),
  });
}

function chartOptions() {
  return {
    responsive: true,
    plugins: { legend: { labels: { color: "#9FB0A7" } } },
    scales: {
      x: { ticks: { color: "#5E7267", font: { size: 10 } }, grid: { color: "#1D2E27" } },
      y: { ticks: { color: "#5E7267", font: { size: 10 } }, grid: { color: "#1D2E27" } },
    },
  };
}

function renderTable(rows) {
  const tbody = document.querySelector("#detailTable tbody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td colspan="9" class="muted">No entries found.</td></tr>`;
    return;
  }
  tbody.innerHTML = rows
    .map(
      (r) => `<tr>
      <td>${r.fertilizer_name}</td>
      <td>${r.grade_name || "-"}</td>
      <td>${r.price != null ? r.currency + " " + r.price : "-"}</td>
      <td>${r.volume_tons ?? "-"}</td>
      <td>${r.tender_holder || "-"}</td>
      <td>${r.issue_date || "-"}</td>
      <td>${r.close_date || "-"}</td>
      <td>${r.arrival_port || "-"}</td>
      <td>${r.destination || "-"}</td>
    </tr>`
    )
    .join("");
}

load();
