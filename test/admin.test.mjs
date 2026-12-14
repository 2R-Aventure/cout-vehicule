// Backoffice — filtres AOM/mois/consent : selects peuplés via api/filters,
// query string des requêtes liste/export, init depuis l'URL (jsdom).
// admin.js est importé avec un query unique par setup pour réinitialiser le DOM.

import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { JSDOM } from "jsdom";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "backend/admin/index.html"), "utf8");

const FILTERS = {
  aoms: ["Bordeaux Métropole", "Métropole Européenne de Lille"],
  months: ["2026-11", "2026-10"]
};
const ROW = {
  id: 1, session_id: "11111111-1111-1111-1111-111111111111",
  created_at: "2026-11-10T10:00:00Z", email: "a@x.fr", code_postal: "33000",
  aom: "Bordeaux Métropole", secteur: "prive", nb_sal: 50,
  grand_total: 12500, consent_aom: true, consent_nl: false
};

const tick = () => new Promise((r) => setTimeout(r));
const fire = (win, el) => el.dispatchEvent(new win.Event("change", { bubbles: true }));

async function setup(search = "") {
  const dom = new JSDOM(html, { url: "https://example.test/admin/" + search });
  const win = dom.window;
  const calls = [];
  let exportUrl = "";
  const loc = win.location;
  globalThis.document = win.document;
  globalThis.Option = win.Option;
  globalThis.history = win.history;
  globalThis.location = {
    get pathname() { return loc.pathname; },
    get search() { return loc.search; },
    set href(v) { exportUrl = v; }
  };
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("api/filters")) return { ok: true, json: async () => FILTERS };
    return { ok: true, json: async () => ({ count: 3, rows: [ROW] }) };
  };
  await import(`../backend/admin/admin.js?t=${Math.random()}`);
  await tick();
  return { win, doc: win.document, calls, getExport: () => exportUrl };
}

test("selects AOM/mois peuplés depuis api/filters", async () => {
  const { doc } = await setup();
  const aomOpts = [...doc.getElementById("f_aom").options].map((o) => o.value);
  assert.deepEqual(aomOpts, ["", "Bordeaux Métropole", "Métropole Européenne de Lille"]);
  const monthSel = doc.getElementById("f_month");
  assert.deepEqual([...monthSel.options].map((o) => o.value), ["", "2026-11", "2026-10"]);
  assert.match(monthSel.options[1].textContent, /novembre 2026/i);
});

test("filtres → query string liste + URL + export", async () => {
  const { win, doc, calls, getExport } = await setup();
  doc.getElementById("f_aom").value = "Bordeaux Métropole";
  fire(win, doc.getElementById("f_aom"));
  doc.getElementById("f_month").value = "2026-11";
  fire(win, doc.getElementById("f_month"));
  doc.getElementById("f_consent").checked = true;
  fire(win, doc.getElementById("f_consent"));
  doc.getElementById("latest").checked = true;
  fire(win, doc.getElementById("latest"));
  const last = calls.at(-1);
  assert.match(last, /aom=Bordeaux/);
  assert.match(last, /month=2026-11/);
  assert.match(last, /consent=aom/);
  assert.match(last, /latest=1/);
  // l'URL de la page reflète les filtres (lien bookmarkable)
  assert.match(win.location.search, /aom=Bordeaux/);
  assert.match(win.location.search, /month=2026-11/);
  // export CSV reprend la même query string
  doc.getElementById("export_csv").click();
  assert.match(getExport(), /^api\/export\.csv\?/);
  assert.match(getExport(), /month=2026-11/);
  assert.match(getExport(), /consent=aom/);
});

test("init depuis l'URL (aom + month + consent + latest)", async () => {
  const { doc, calls } = await setup(
    "?aom=Bordeaux%20M%C3%A9tropole&month=2026-10&consent=aom&latest=1"
  );
  assert.equal(doc.getElementById("f_aom").value, "Bordeaux Métropole");
  assert.equal(doc.getElementById("f_month").value, "2026-10");
  assert.ok(doc.getElementById("f_consent").checked);
  assert.ok(doc.getElementById("latest").checked);
  const snapCall = calls.find((u) => u.startsWith("api/snapshots"));
  assert.match(snapCall, /aom=Bordeaux/);
  assert.match(snapCall, /month=2026-10/);
  assert.match(snapCall, /consent=aom/);
  assert.match(snapCall, /latest=1/);
});
