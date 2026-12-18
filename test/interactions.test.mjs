// Interaction tests — wiring réel de main.js
// Importe js/main.js (init automatique), attend le premier rendu, puis
// simule de vrais événements DOM : navigation data-goto/data-scroll,
// inputs, sections repliables déléguées (bilan-section-hdr, ach).

import { test, before } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";
import { JSDOM } from "jsdom";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "index.html"), "utf8");

let window;
const fetchCalls = [];

function click(el) {
  el.dispatchEvent(new window.MouseEvent("click", { bubbles: true }));
}
function fire(el, type) {
  el.dispatchEvent(new window.Event(type, { bubbles: true }));
}
async function waitFor(fn, timeout = 3000) {
  const t0 = Date.now();
  while (!fn()) {
    if (Date.now() - t0 > timeout) throw new Error("waitFor timeout");
    await new Promise((r) => setTimeout(r, 10));
  }
}

before(async () => {
  const dom = new JSDOM(html, { url: "https://example.test/" });
  window = dom.window;
  globalThis.window = window;
  globalThis.document = window.document;
  globalThis.FormData = window.FormData;
  globalThis.Blob = window.Blob;
  globalThis.URL = window.URL;
  Object.defineProperty(globalThis, "navigator", { value: window.navigator, configurable: true });
  Object.defineProperty(globalThis, "location", { value: window.location, configurable: true });

  globalThis.fetch = async (url, opts) => {
    fetchCalls.push({ url: String(url), opts });
    const m = String(url).match(/^data\/(aom|aomdir|cp|cprt|dept|tc)\.json$/);
    if (m) {
      return {
        ok: true,
        json: async () => JSON.parse(readFileSync(join(root, "data", m[1] + ".json"), "utf8"))
      };
    }
    return { ok: true, json: async () => ({ success: true }) };
  };

  await import("../js/main.js"); // init() auto
  await waitFor(() => document.querySelector("#kpi_direct .bc"));
});

test("data-goto : click landing CTA → étape 1 active", async () => {
  click(document.querySelector(".landing-hero [data-goto='1']"));
  await waitFor(() => document.getElementById("sc1").classList.contains("active"));
  assert.ok(document.getElementById("sb1").classList.contains("active"));
  assert.ok(!document.getElementById("sc0").classList.contains("active"));
});

test("code postal input → AOM box visible", async () => {
  const cp = document.getElementById("cp_in");
  cp.value = "59000";
  fire(cp, "input");
  assert.ok(document.getElementById("aombox").classList.contains("vis"));
  assert.match(document.getElementById("aom_name").textContent, /Lille/);
});

test("code postal → réseau TC (ilévia 59, exception Envibus CASA)", () => {
  const cp = document.getElementById("cp_in");
  cp.value = "59000";
  fire(cp, "input");
  const box = document.getElementById("tc_box");
  assert.ok(box.classList.contains("vis"));
  assert.equal(document.getElementById("tc_name").textContent, "ilévia");
  assert.equal(document.getElementById("tc_url").href, "https://www.ilevia.fr/");

  cp.value = "06270"; // Sophia Antipolis → Envibus, pas Lignes d'Azur
  fire(cp, "input");
  assert.equal(document.getElementById("tc_name").textContent, "Envibus");
  assert.equal(document.getElementById("tc_url").href, "https://www.envibus.fr/");

  cp.value = "99999"; // dept 99 absent de tc.json → box masquée
  fire(cp, "input");
  assert.ok(!box.classList.contains("vis"));
});

test("parking multi-types : checkbox pt_loue → bascule nb sans erreur", () => {
  const chk = document.getElementById("pt_loue");
  chk.checked = true;
  fire(chk, "change");
  assert.equal(document.getElementById("pt_loue_nb").style.display, "flex");
  chk.checked = false;
  fire(chk, "change");
  assert.equal(document.getElementById("pt_loue_nb").style.display, "none");
});

test("slider nb_sal range → synchro champ nombre", () => {
  const r = document.getElementById("nb_sal_r");
  r.value = "120";
  fire(r, "input");
  assert.equal(document.getElementById("nb_sal_n").value, "120");
  assert.equal(document.getElementById("nb_sal_v").textContent, "120");
});

test("stepper Bilan avant étape 5 → redirige vers Contact", async () => {
  click(document.getElementById("sb6"));
  await waitFor(() => document.getElementById("sc5").classList.contains("active"));
});

test("step5 → Bilan : navigation + sections repliables + accordéons délégués", async () => {
  // sans consentement coché → sendBrevo passe direct, navTo(6)
  click(document.getElementById("sb6"));
  await waitFor(() => document.getElementById("sc6").classList.contains("active"));

  // data-scroll : click tb2 → section bs2 ouverte + bouton actif
  click(document.getElementById("tb2"));
  assert.ok(!document.getElementById("body_bs2").classList.contains("collapsed"));
  assert.ok(document.getElementById("chev_bs2").classList.contains("up"));
  assert.ok(document.getElementById("tb2").classList.contains("active"));
  assert.ok(!document.getElementById("tb0").classList.contains("active"));

  // section repliable : click hdr bs1 → body toggle collapsed (délégation data-bs)
  const body1 = document.getElementById("body_bs1");
  const wasCollapsed = body1.classList.contains("collapsed");
  click(document.querySelector('[data-bs="bs1"]'));
  assert.equal(body1.classList.contains("collapsed"), !wasCollapsed);

  // accordéon eco : click .eco-header → body toggle (délégation sc6)
  const hdr = document.querySelector("#eco_actions .eco-header");
  const id = hdr.dataset.id;
  const ecoBody = document.getElementById("body_" + id);
  const wasOpen = ecoBody.classList.contains("open");
  click(hdr);
  assert.equal(ecoBody.classList.contains("open"), !wasOpen);

  // slider eco délégué → met à jour l'affichage
  const slider = document.getElementById(id);
  if (slider) {
    fire(slider, "input");
    assert.equal(document.getElementById(id + "_v").textContent, slider.value + (slider.dataset.unit || "%"));
  }

  // section FAQ → accordéon .ach délégué
  const ach = document.querySelector("#faq_acc .ach");
  click(ach);
  assert.ok(ach.classList.contains("open"));
  assert.ok(ach.nextElementSibling.classList.contains("open"));
});

test("sendStore → POST vers l'API self-hosted /snapshots", async () => {
  const { STORE } = await import("../js/config.js");
  const call = fetchCalls.find((c) => c.url === STORE.URL + "/snapshots");
  assert.ok(call, "aucun appel vers " + STORE.URL + "/snapshots");
  assert.equal(call.opts.method, "POST");
  assert.equal(call.opts.headers["Content-Type"], "application/json");
  const row = JSON.parse(call.opts.body);
  assert.match(row.session_id, /^[0-9a-f-]{36}$/);
  assert.equal(typeof row.payload, "object");
});

test("bouton Retour depuis Bilan → étape 5", async () => {
  click(document.querySelector("#sc6 .br [data-goto='5']"));
  await waitFor(() => document.getElementById("sc5").classList.contains("active"));
});
