// ─── NAVIGATION ──────────────────────────────────────────────────────────────
// Stepper (étapes 0–6), onglets du Bilan et accordéons.

import { STEP_PROGRESS } from "./config.js";
import { fv } from "./utils.js";
import { calc } from "./calc.js";
import { sendBrevo, sendStore } from "./services.js";

let cur = 0;
let bilanReached = false; // le Bilan n'est accessible qu'après l'étape 5

export function navTo(n) {
  document.getElementById("sc" + cur).classList.remove("active");
  document.getElementById("sb" + cur).classList.remove("active");
  if (n > cur) document.getElementById("sb" + cur).classList.add("done");
  cur = n;
  document.getElementById("sc" + n).classList.add("active");
  document.getElementById("sb" + n).classList.add("active");
  document.querySelectorAll(".pb").forEach((b) => { b.style.width = STEP_PROGRESS[n] + "%"; });
  window.scrollTo(0, 0);
  calc();
  if (n === 6) { bilanReached = true; sendStore(); }
}

export function goTo(n) {
  if (n === 6 && cur === 5) { sendBrevo((ok) => { if (ok) navTo(6); }); return; }
  if (n === 6 && !bilanReached) { navTo(5); return; }
  if (n === 6 && fv("c_email")) sendBrevo();
  navTo(n);
}

// ─── BILAN — sections repliables (remplace les anciens onglets) ────────────────
export function scrollToSection(id) {
  const ids = ["bs0", "bs1", "bs2", "bs3", "bs4"];
  const idx = ids.indexOf(id);
  const body = document.getElementById("body_" + id);
  const chev = document.getElementById("chev_" + id);
  if (body && body.classList.contains("collapsed")) {
    body.classList.remove("collapsed");
    if (chev) chev.classList.add("up");
  }
  document.querySelectorAll(".tab-btn").forEach((b, i) => b.classList.toggle("active", i === idx));
  const el = document.getElementById(id);
  if (el && el.scrollIntoView) setTimeout(() => { el.scrollIntoView({ behavior: "smooth", block: "start" }); }, 50);
}

export function toggleBilanSection(id) {
  const body = document.getElementById("body_" + id);
  const chev = document.getElementById("chev_" + id);
  if (!body) return;
  body.classList.toggle("collapsed");
  if (chev) chev.classList.toggle("up");
}

// Legacy : les anciens onglets pointent désormais vers les sections
export function showTab(n) {
  const ids = ["bs0", "bs1", "bs2", "bs3", "bs4"];
  if (ids[n]) scrollToSection(ids[n]);
}

export function togAcc(h) {
  h.classList.toggle("open");
  h.nextElementSibling.classList.toggle("open");
}
