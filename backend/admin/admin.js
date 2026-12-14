// CalMob backoffice — liste des snapshots + exports (Basic Auth navigateur).

const tbody = document.querySelector("#snapshots tbody");
const summary = document.getElementById("summary");
const latest = document.getElementById("latest");
const fAom = document.getElementById("f_aom");
const fMonth = document.getElementById("f_month");
const fConsent = document.getElementById("f_consent");
const detailWrap = document.getElementById("detail_wrap");
const detailId = document.getElementById("detail_id");
const detailPre = document.getElementById("detail");

const eur = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const dtf = new Intl.DateTimeFormat("fr-FR", { dateStyle: "short", timeStyle: "short" });
const monthFmt = new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric" });

const txt = (v) => (v == null || v === "" ? "—" : String(v));
const consents = (r) => [r.consent_aom ? "AOM" : null, r.consent_nl ? "NL" : null].filter(Boolean).join("+") || "—";

const qs = () => {
  const p = new URLSearchParams();
  if (latest.checked) p.set("latest", "1");
  if (fAom.value) p.set("aom", fAom.value);
  if (fMonth.value) p.set("month", fMonth.value);
  if (fConsent.checked) p.set("consent", "aom");
  const s = p.toString();
  return s ? "?" + s : "";
};

// Remplit les selects AOM / mois avec les valeurs réellement présentes en base.
async function loadFilters() {
  const r = await fetch("api/filters");
  if (!r.ok) return;
  const { aoms, months } = await r.json();
  for (const a of aoms) fAom.append(new Option(a, a));
  for (const m of months) {
    const label = monthFmt.format(new Date(m + "-01T12:00:00"));
    fMonth.append(new Option(label.charAt(0).toUpperCase() + label.slice(1), m));
  }
}

// Pré-sélection depuis l'URL (/admin/?aom=…&month=… — liens bookmarkables).
function initFromUrl() {
  const p = new URLSearchParams(location.search);
  latest.checked = p.get("latest") === "1";
  fConsent.checked = p.get("consent") === "aom";
  const opt = (sel, v) => v && [...sel.options].some((o) => o.value === v);
  if (opt(fAom, p.get("aom"))) fAom.value = p.get("aom");
  if (opt(fMonth, p.get("month"))) fMonth.value = p.get("month");
}

function onFilterChange() {
  history.replaceState(null, "", location.pathname + qs());
  load();
}

async function load() {
  summary.textContent = "Chargement…";
  tbody.textContent = "";
  const r = await fetch("api/snapshots" + qs());
  if (!r.ok) {
    summary.textContent = "Erreur de chargement (" + r.status + ").";
    return;
  }
  const data = await r.json();
  const hints = [];
  if (latest.checked) hints.push("dernier par session");
  if (fAom.value || fMonth.value || fConsent.checked) hints.push("filtré");
  summary.textContent =
    data.count + " snapshot" + (data.count > 1 ? "s" : "") +
    (hints.length ? " (" + hints.join(", ") + ")" : "");
  for (const row of data.rows) {
    const tr = document.createElement("tr");
    const cells = [
      dtf.format(new Date(row.created_at)),
      txt(row.email),
      txt(row.code_postal),
      txt(row.aom),
      txt(row.secteur),
      txt(row.nb_sal),
      row.grand_total == null ? "—" : eur.format(row.grand_total),
      consents(row)
    ];
    for (const c of cells) {
      const td = document.createElement("td");
      td.textContent = c;
      tr.appendChild(td);
    }
    const td = document.createElement("td");
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "link";
    btn.textContent = "Détail";
    btn.addEventListener("click", () => showDetail(row.id));
    td.appendChild(btn);
    tr.appendChild(td);
    tbody.appendChild(tr);
  }
}

async function showDetail(id) {
  const r = await fetch("api/snapshots?id=" + encodeURIComponent(id));
  if (!r.ok) return;
  const row = await r.json();
  detailId.textContent = "#" + row.id;
  detailPre.textContent = JSON.stringify(row, null, 2);
  detailWrap.hidden = false;
  detailWrap.scrollIntoView();
}

document.getElementById("detail_close").addEventListener("click", () => {
  detailWrap.hidden = true;
});
document.getElementById("export_csv").addEventListener("click", () => {
  location.href = "api/export.csv" + qs();
});
document.getElementById("export_json").addEventListener("click", () => {
  location.href = "api/export.json" + qs();
});
for (const el of [latest, fAom, fMonth, fConsent]) {
  el.addEventListener("change", onFilterChange);
}
(async () => {
  try { await loadFilters(); } catch { /* selects restent vides */ }
  initFromUrl();
  load();
})();
