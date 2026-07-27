const API = "/api";
const el = (id) => document.getElementById(id);
let fertilizers = [];
let countries = [];

async function loadMeta() {
  fertilizers = await fetch(`${API}/meta/fertilizers`).then((r) => r.json());
  countries = await fetch(`${API}/meta/countries`).then((r) => r.json());

  const fertOptions = fertilizers.map((f) => `<option value="${f.id}">${f.name} (${f.code})</option>`).join("");
  el("p_fertilizer").innerHTML = fertOptions;
  el("t_fertilizer").innerHTML = fertOptions;

  const countryOptions = countries.map((c) => `<option value="${c.id}">${c.name}</option>`).join("");
  el("p_country").innerHTML = countryOptions;
  el("td_fertilizer").innerHTML = fertOptions;
  el("td_country").innerHTML = countryOptions;

  updateGrades();
  updateTenderGrades();
}

function updateTenderGrades() {
  const fid = parseInt(el("td_fertilizer").value);
  const fert = fertilizers.find((f) => f.id === fid);
  const grades = fert ? fert.grades : [];
  el("td_grade").innerHTML =
    `<option value="">— none —</option>` + grades.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");
}
el("td_fertilizer") && el("td_fertilizer").addEventListener("change", updateTenderGrades);

let tenderQueue = [];

function addTenderToList() {
  const fid = parseInt(el("td_fertilizer").value);
  const fert = fertilizers.find((f) => f.id === fid);
  if (!fert) {
    showMsg("td_msg", "Pick a fertilizer first.", false);
    return;
  }
  const entry = {
    fertilizer_id: fid,
    fertilizer_name: fert.name,
    grade_id: el("td_grade").value || null,
    country_id: el("td_country").value || null,
    price: el("td_price").value ? parseFloat(el("td_price").value) : null,
    currency: el("td_currency").value,
    volume_tons: el("td_volume").value ? parseFloat(el("td_volume").value) : null,
    tender_holder: el("td_holder").value.trim(),
    issue_date: el("td_issue").value,
    close_date: el("td_close").value,
    arrival_port: el("td_port").value.trim(),
    destination: el("td_dest").value.trim(),
    notes: el("td_notes").value.trim(),
  };
  tenderQueue.push(entry);
  renderTenderQueue();
  ["td_price", "td_volume", "td_holder", "td_issue", "td_close", "td_port", "td_dest", "td_notes"].forEach(
    (id) => (el(id).value = "")
  );
  showMsg("td_msg", `${tenderQueue.length} entr${tenderQueue.length === 1 ? "y" : "ies"} queued. Add more, or click Show Analysis.`, true);
}

function renderTenderQueue() {
  const tbody = document.querySelector("#tenderQueueTable tbody");
  if (!tenderQueue.length) {
    tbody.innerHTML = `<tr><td colspan="7" class="muted">No entries queued yet.</td></tr>`;
    return;
  }
  tbody.innerHTML = tenderQueue
    .map(
      (t, i) => `<tr>
        <td>${t.fertilizer_name}</td>
        <td>${t.price != null ? t.currency + " " + t.price : "-"}</td>
        <td>${t.volume_tons ?? "-"}</td>
        <td>${t.tender_holder || "-"}</td>
        <td>${t.issue_date || "-"}</td>
        <td>${t.close_date || "-"}</td>
        <td><button class="btn-secondary btn" style="padding:3px 8px;font-size:11px;" onclick="removeTenderFromList(${i})">Remove</button></td>
      </tr>`
    )
    .join("");
}

function removeTenderFromList(i) {
  tenderQueue.splice(i, 1);
  renderTenderQueue();
}

async function submitTenderList() {
  if (!tenderQueue.length) {
    showMsg("td_msg", "Queue is empty — add at least one entry first.", false);
    return;
  }
  showMsg("td_msg", "Saving entries...", true);
  const ids = [];
  for (const entry of tenderQueue) {
    const res = await fetch(`${API}/tenders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry),
    });
    const data = await res.json();
    if (res.ok) ids.push(data.id);
  }
  tenderQueue = [];
  renderTenderQueue();
  window.location.href = `analysis.html?ids=${ids.join(",")}`;
}

function updateGrades() {
  const fid = parseInt(el("p_fertilizer").value);
  const fert = fertilizers.find((f) => f.id === fid);
  const grades = fert ? fert.grades : [];
  el("p_grade").innerHTML =
    `<option value="">— none —</option>` + grades.map((g) => `<option value="${g.id}">${g.name}</option>`).join("");
}
el("p_fertilizer") && el("p_fertilizer").addEventListener("change", updateGrades);

function showMsg(id, text, ok) {
  const box = el(id);
  box.textContent = text;
  box.className = "msg " + (ok ? "ok" : "err");
}

async function submitPrice() {
  const body = {
    fertilizer_id: el("p_fertilizer").value,
    grade_id: el("p_grade").value || null,
    country_id: el("p_country").value,
    entry_date: el("p_date").value,
    price: parseFloat(el("p_price").value),
    currency: el("p_currency").value,
    unit: el("p_unit").value,
    volume_tons: el("p_volume").value ? parseFloat(el("p_volume").value) : null,
    source_type: el("p_sourcetype").value,
    source_name: el("p_sourcename").value,
    notes: el("p_notes").value,
  };
  if (!body.entry_date || isNaN(body.price)) {
    showMsg("p_msg", "Please fill in at least Date and Price.", false);
    return;
  }
  const res = await fetch(`${API}/prices`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (res.ok) {
    showMsg("p_msg", `Added price entry #${data.id}. Check the Dashboard tab.`, true);
    el("p_price").value = "";
    el("p_notes").value = "";
  } else {
    showMsg("p_msg", "Error: " + data.error, false);
  }
}

async function uploadExcel() {
  const file = el("excelFile").files[0];
  if (!file) {
    showMsg("x_msg", "Choose a .xlsx file first.", false);
    return;
  }
  const fd = new FormData();
  fd.append("file", file);
  showMsg("x_msg", "Uploading and parsing...", true);
  const res = await fetch(`${API}/upload/prices-excel`, { method: "POST", body: fd });
  const data = await res.json();
  if (res.ok) {
    let msg = `Inserted: ${data.inserted}, Skipped: ${data.skipped}`;
    if (data.errors.length) msg += "\n\nErrors:\n" + data.errors.join("\n");
    showMsg("x_msg", msg, data.skipped === 0);
  } else {
    showMsg("x_msg", "Error: " + data.error, false);
  }
}

async function submitTrade() {
  async function resolveCompany(name) {
    if (!name) return null;
    const res = await fetch(`${API}/meta/companies`);
    const list = await res.json();
    const existing = list.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const created = await fetch(`${API}/meta/companies`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, role: "BOTH" }),
    }).then((r) => r.json());
    return created.id;
  }
  async function resolvePort(name, countryId) {
    if (!name) return null;
    const res = await fetch(`${API}/meta/ports`);
    const list = await res.json();
    const existing = list.find((p) => p.name.toLowerCase() === name.toLowerCase());
    if (existing) return existing.id;
    const created = await fetch(`${API}/meta/ports`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, country_id: countryId || countries[0].id }),
    }).then((r) => r.json());
    return created.id;
  }

  const buyerId = await resolveCompany(el("t_buyer").value.trim());
  const sellerId = await resolveCompany(el("t_seller").value.trim());
  const originPortId = await resolvePort(el("t_originport").value.trim());
  const destPortId = await resolvePort(el("t_destport").value.trim());

  const body = {
    fertilizer_id: el("t_fertilizer").value,
    direction: el("t_direction").value,
    shipment_date: el("t_date").value,
    quantity_tons: parseFloat(el("t_qty").value),
    buyer_company_id: buyerId,
    seller_company_id: sellerId,
    origin_port_id: originPortId,
    destination_port_id: destPortId,
    price: el("t_price").value ? parseFloat(el("t_price").value) : null,
    currency: el("t_currency").value,
    source_type: "COMPANY",
  };
  if (!body.shipment_date || isNaN(body.quantity_tons)) {
    showMsg("t_msg", "Please fill in at least Date and Quantity.", false);
    return;
  }
  const res = await fetch(`${API}/trade`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  showMsg("t_msg", res.ok ? `Added shipment record #${data.id}.` : "Error: " + data.error, res.ok);
}

async function submitFx() {
  const body = { currency: el("fx_currency").value, rate_to_inr: parseFloat(el("fx_rate").value) };
  if (isNaN(body.rate_to_inr)) {
    showMsg("fx_msg", "Enter a valid rate.", false);
    return;
  }
  const res = await fetch(`${API}/fx`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  showMsg("fx_msg", res.ok ? `Updated ${body.currency} rate.` : "Error updating rate.", res.ok);
}

async function submitCountry() {
  const body = { name: el("c_name").value.trim(), iso_code: el("c_iso").value.trim() };
  if (!body.name || body.iso_code.length !== 2) {
    showMsg("c_msg", "Enter a name and a 2-letter ISO code.", false);
    return;
  }
  const res = await fetch(`${API}/meta/countries`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (res.ok) {
    showMsg("c_msg", `Added ${body.name}. Reloading lists...`, true);
    await loadMeta();
  } else {
    showMsg("c_msg", "Error: " + data.error, false);
  }
}

async function refreshWorldBank() {
  showMsg("wb_msg", "Fetching from World Bank... this can take a few seconds.", true);
  try {
    const res = await fetch(`${API}/worldbank/refresh`, { method: "POST" });
    const data = await res.json();
    if (data.ok) {
      showMsg("wb_msg", `Success — upserted ${data.count} price points.`, true);
    } else {
      showMsg("wb_msg", `Failed: ${data.error}`, false);
    }
  } catch (e) {
    showMsg("wb_msg", "Request failed: " + e.message, false);
  }
}

loadMeta();
