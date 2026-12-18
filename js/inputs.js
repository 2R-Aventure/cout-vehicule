// ─── INPUTS ──────────────────────────────────────────────────────────────────
// Handlers des champs des étapes 1–4 : synchronisation range ↔ number,
// rééquilibrage des parts modales et de la flotte, puis recalcul via calc().

import { MODAL_KEYS, FLEET_KEYS, PARK_COSTS } from "./config.js";
import { lookupAOM } from "./geo.js";
import { state } from "./state.js";
import {
  showAOM, showTC, updateVMCard, updateOblig0, updateModalTips,
  updateParkInfo, updateHuwart, updateVMRRBanner
} from "./render.js";
import { calc } from "./calc.js";
import { fmt } from "./utils.js";

// ─── SYNC range ↔ number ──────────────────────────────────────────────────────
export function syncSal(src) {
  const v = src === "r" ? parseInt(document.getElementById("nb_sal_r").value) || 50 : parseInt(document.getElementById("nb_sal_n").value) || 50;
  if (src === "r") document.getElementById("nb_sal_n").value = v; else document.getElementById("nb_sal_r").value = v;
  state.nb_sal = v;
  document.getElementById("nb_sal_v").textContent = v;
  updateDepSuggest();
  updateOblig0(); updateVMCard(); calc();
}

export function syncSalMoy(src) {
  const v = src === "r" ? parseInt(document.getElementById("sal_moy_r").value) || 2400 : parseInt(document.getElementById("sal_moy_n").value) || 2400;
  if (src === "r") document.getElementById("sal_moy_n").value = v; else document.getElementById("sal_moy_r").value = Math.min(v, 8000);
  state.sal_moy = v;
  document.getElementById("sal_moy_v").textContent = v.toLocaleString("fr-FR") + " €";
  updateVMCard(); calc();
}

export function syncVeh(src) {
  const v = src === "n" ? parseInt(document.getElementById("nb_veh_n").value) || 0 : parseInt(document.getElementById("nb_veh_r").value) || 0;
  if (src === "n") document.getElementById("nb_veh_r").value = Math.min(v, 200); else document.getElementById("nb_veh_n").value = v;
  state.nb_veh = v;
  document.getElementById("vtfe_ob").style.display = v >= 100 ? "block" : "none";
  calc();
}

// Estimation frais de déplacement : ~15 % de la masse salariale, arrondie à 500 €
export function updateDepSuggest() {
  const ms = state.nb_sal * state.sal_moy * 12;
  const el = document.getElementById("dep_suggest");
  if (!el || ms <= 0) return;
  const sugg = Math.round(ms * 0.15 / 500) * 500;
  el.dataset.val = sugg;
  el.textContent = "💡 Estimation : ~15% de la masse salariale = " + fmt(sugg) + "/an — cliquez pour utiliser";
  el.style.cursor = "pointer";
}

export function onDepSuggest() {
  const el = document.getElementById("dep_suggest");
  const v = el && el.dataset.val;
  if (!v) return;
  document.getElementById("dep_total").value = v;
  state.dep_edited = true;
  calc();
}

export function onDepTotal() {
  state.dep_edited = true;
  calc();
}

// ─── AOM (code postal + taux VM) ───────────────────────────────────────────────
export function onCP(v) {
  state.cp_val = v;
  if (v.length === 5) { state.cp_aom = lookupAOM(v); showAOM(state.cp_aom); showTC(v); }
  else { state.cp_aom = null; document.getElementById("aombox").classList.remove("vis"); document.getElementById("tc_box").classList.remove("vis"); }
  document.getElementById("cb_aom_name").textContent = state.cp_aom ? state.cp_aom.name : "—";
  updateVMRRBanner(); updateVMCard(); calc();
}

export function onVMTauxCustom() {
  const v = parseFloat(document.getElementById("vm_taux_r").value) || 2.0;
  state.vm_taux_custom = v;
  document.getElementById("vm_taux_custom_v").textContent = v.toFixed(2) + "%";
  updateVMCard(); calc();
}

// ─── MODAL — parts modales auto-rééquilibrées à 100% ───────────────────────────
// Algorithme « mode suivant ajusté » : l'écart par rapport à 100 % est absorbé
// par le(s) mode(s) suivant(s) dans l'ordre cyclique.
let lockM = false;

export function syncModalUI(v) {
  MODAL_KEYS.forEach((k) => {
    const x = Math.max(0, Math.min(100, v[k]));
    document.getElementById("pm_" + k).value = x.toFixed(1);
    const nEl = document.getElementById("pm_" + k + "_n");
    if (nEl) nEl.value = Math.round(x);
  });
  const tot = MODAL_KEYS.reduce((a, k) => a + (parseFloat(document.getElementById("pm_" + k).value) || 0), 0);
  const badge = document.getElementById("pm_total_badge");
  if (badge) {
    const totR = Math.round(tot);
    badge.textContent = totR + "%";
    badge.style.background = (totR === 100) ? "var(--vc)" : "#FEE2E2";
    badge.style.color = (totR === 100) ? "var(--v)" : "#B91C1C";
  }
}

export function onModal(changed) {
  if (lockM) return;
  lockM = true;
  const v = {};
  MODAL_KEYS.forEach((k) => { v[k] = Math.max(0, parseFloat(document.getElementById("pm_" + k).value) || 0); });
  const idx = MODAL_KEYS.indexOf(changed);
  const total = MODAL_KEYS.reduce((a, k) => a + v[k], 0);
  let diff = total - 100;
  if (Math.abs(diff) > 0.01) {
    for (let i = 1; i < MODAL_KEYS.length; i++) {
      const nextK = MODAL_KEYS[(idx + i) % MODAL_KEYS.length];
      const newVal = v[nextK] - diff;
      if (newVal >= 0) { v[nextK] = newVal; break; }
      diff -= v[nextK]; v[nextK] = 0;
    }
  }
  MODAL_KEYS.forEach((k) => { v[k] = Math.max(0, Math.min(100, v[k])); });
  syncModalUI(v);
  state.pm_voit = v["voit"]; state.pm_tc = v["tc"];
  state.pm_velo = v["velo"]; state.pm_cov = v["cov"];
  state.pm_aut = v["aut"];
  lockM = false;
  updateModalTips(); calc();
}

export function onModalRange(k) { onModal(k); }

export function onModalNum(k) {
  if (lockM) return;
  const nEl = document.getElementById("pm_" + k + "_n");
  const val = Math.max(0, Math.min(100, parseInt(nEl.value) || 0));
  document.getElementById("pm_" + k).value = val;
  onModal(k);
}

// ─── DISTANCE — champ numérique (dist_r caché pour compat.) ───────────────────
export function syncDist(src) {
  const r = document.getElementById("dist_r"), n = document.getElementById("dist_n");
  if (src === "r") { state.dist_val = parseInt(r.value) || 0; if (n) n.value = state.dist_val; }
  else { state.dist_val = Math.min(200, Math.max(0, parseInt(n.value) || 0)); r.value = Math.min(60, state.dist_val); }
  const tip = document.getElementById("dist_tip");
  if (tip) {
    if (state.dist_val <= 12) tip.innerHTML = "<span class='al-ico'>🚲</span><span>Distance ≤ 12 km : le vélo peut être un <strong>levier efficace et économique</strong>.</span>";
    else if (state.dist_val <= 20) tip.innerHTML = "<span class='al-ico'>⚡</span><span>Distance 12–20 km : le <strong>vélo à assistance électrique (VAE)</strong> peut faciliter la mise en selle.</span>";
    else if (state.dist_val <= 30 && state.gare_rb === "oui") tip.innerHTML = "<span class='al-ico'>🚉</span><span>Distance 20–30 km + gare à proximité : <strong>intermodalité vélo + train</strong> très favorable.</span>";
    else tip.innerHTML = "<span class='al-ico'>🚗</span><span>Distance supérieure à 20 km : covoiturage, intermodalité (vélo ou voiture + train) et télétravail sont des leviers à explorer.</span>";
    tip.style.display = "flex";
  }
  calc();
}

export function onTT() {
  state.tt_pct = parseInt(document.getElementById("tt_pct_r").value) || 0;
  document.getElementById("tt_pct_v").textContent = state.tt_pct + "%";
  calc();
}

// ─── FLEET — répartition auto-rééquilibrée (mode suivant ajusté) ───────────────
let lockF = false;

export function syncFleetUI(fv) {
  FLEET_KEYS.forEach((k) => {
    const x = Math.max(0, Math.min(100, fv[k]));
    document.getElementById("pct_" + k).value = x.toFixed(1);
    const nEl = document.getElementById("pct_" + k + "_n");
    if (nEl) nEl.value = Math.round(x);
  });
  const tot = FLEET_KEYS.reduce((a, k) => a + (parseFloat(document.getElementById("pct_" + k).value) || 0), 0);
  const badge = document.getElementById("fl_total_badge");
  if (badge) {
    const totR = Math.round(tot);
    badge.textContent = totR + "%";
    badge.style.background = (totR === 100) ? "var(--vc)" : "#FEE2E2";
    badge.style.color = (totR === 100) ? "var(--v)" : "#B91C1C";
  }
}

export function onFleet(changed) {
  if (lockF) return;
  lockF = true;
  const fv = {};
  FLEET_KEYS.forEach((k) => { fv[k] = Math.max(0, parseFloat(document.getElementById("pct_" + k).value) || 0); });
  const idx = FLEET_KEYS.indexOf(changed);
  const total = FLEET_KEYS.reduce((a, k) => a + fv[k], 0);
  let diff = total - 100;
  if (Math.abs(diff) > 0.01) {
    for (let i = 1; i < FLEET_KEYS.length; i++) {
      const nextK = FLEET_KEYS[(idx + i) % FLEET_KEYS.length];
      const newVal = fv[nextK] - diff;
      if (newVal >= 0) { fv[nextK] = newVal; break; }
      diff -= fv[nextK]; fv[nextK] = 0;
    }
  }
  FLEET_KEYS.forEach((k) => { fv[k] = Math.max(0, Math.min(100, fv[k])); });
  syncFleetUI(fv);
  state.pct_e = fv["e"]; state.pct_d = fv["d"]; state.pct_el = fv["el"];
  lockF = false;
  calc();
}

export function onFleetRange(k) { onFleet(k); }

export function onFleetNum(k) {
  if (lockF) return;
  const nEl = document.getElementById("pct_" + k + "_n");
  const val = Math.max(0, Math.min(100, parseInt(nEl.value) || 0));
  document.getElementById("pct_" + k).value = val;
  onFleet(k);
}

// ─── PARKING — multi-types voiture + vélo ──────────────────────────────────────
export function onMultiPark() {
  const types = ["surface", "silo", "souterrain", "loue"];
  types.forEach((t) => {
    const chk = document.getElementById("pt_" + t);
    const nbDiv = document.getElementById("pt_" + t + "_nb");
    if (chk && nbDiv) nbDiv.style.display = chk.checked ? "flex" : "none";
  });
  syncParkState();
  updateParkInfo(); updateHuwart(); calc();
}

// Relecture des champs parking → state.park + champs legacy dérivés
export function syncParkState() {
  const p = state.park;
  ["surface", "silo", "souterrain"].forEach((t) => {
    const chk = document.getElementById("pt_" + t);
    p[t].nb = (chk && chk.checked) ? (parseInt(document.getElementById("nb_park_" + t).value) || 0) : 0;
    p[t].proprio = (document.getElementById("park_proprio_" + t) || { value: "actif" }).value;
  });
  const chkL = document.getElementById("pt_loue");
  p.loue.nb = (chkL && chkL.checked) ? (parseInt(document.getElementById("nb_park_loue").value) || 0) : 0;
  p.loue.loyer = parseFloat((document.getElementById("loyer_park") || { value: "130" }).value) || 130;
  state.loyer_park = p.loue.loyer;
  // Champs dérivés (compat. formules eco + obligations)
  const owned = ["surface", "silo", "souterrain"].filter((t) => p[t].nb > 0);
  state.nb_park = owned.reduce((a, t) => a + p[t].nb, 0) + p.loue.nb;
  state.type_park = owned.length ? owned[0] : (p.loue.nb > 0 ? "loue" : "none");
  state.park_proprio = owned.length && owned.every((t) => p[t].proprio === "amorti") ? "oui_amorti" : "oui_actif";
  const rEl = document.getElementById("nb_park_r"); if (rEl) rEl.value = state.nb_park;
  const tEl = document.getElementById("type_park"); if (tEl) tEl.value = state.type_park;
  const pEl = document.getElementById("park_proprio"); if (pEl) pEl.value = state.park_proprio;
}

export function onParkType() { onMultiPark(); } // alias legacy

export function onMultiVeloPark() {
  const types = ["arceau", "abri", "cargo"];
  let totalVelo = 0;
  types.forEach((t) => {
    const chk = document.getElementById("vt_" + t);
    const nbDiv = document.getElementById("vt_" + t + "_nb");
    if (chk && nbDiv) {
      nbDiv.style.display = chk.checked ? "flex" : "none";
      state.velo_park[t] = chk.checked ? (parseInt(document.getElementById("nb_park_" + t).value) || 0) : 0;
      totalVelo += state.velo_park[t];
    }
  });
  const totEl = document.getElementById("velo_park_nb_total");
  if (totEl) totEl.textContent = totalVelo > 0 ? "Total : " + totalVelo + " places vélo" : "";
  const info = document.getElementById("velo_park_info");
  if (info) info.style.display = totalVelo > 0 ? "flex" : "none";
  const rEl = document.getElementById("nb_park_velo_r"); if (rEl) rEl.value = totalVelo;
  const nEl = document.getElementById("nb_park_velo_n"); if (nEl) nEl.value = totalVelo;
  calc();
}

export function onVeloParkType() { onMultiVeloPark(); } // alias legacy

// ─── RH — turn-over / absentéisme ──────────────────────────────────────────────
export function syncTO(src) {
  const r = document.getElementById("to_tx_r"), n = document.getElementById("to_tx");
  if (src === "r") n.value = r.value; else r.value = Math.min(60, parseFloat(n.value) || 0);
  onTO();
}

export function syncAbs(src) {
  const r = document.getElementById("abs_tx_r"), n = document.getElementById("abs_tx");
  if (src === "r") n.value = r.value; else r.value = Math.min(20, parseFloat(n.value) || 0);
  calc();
  updateAbsTip();
}

export function updateAbsTip() {
  const el = document.getElementById("abs_tip_txt");
  if (!el) return;
  const tx = parseFloat(document.getElementById("abs_tx").value) || 0;
  const nb = parseInt(document.getElementById("nb_sal_r").value) || 0;
  const sal = parseFloat(document.getElementById("sal_moy_n").value) || 2400;
  const coutJour = Math.round(sal * 1.45 / 220);
  const base = "Le vélo réduit l'absentéisme de 15% en moyenne. Avec un salaire moyen de " + sal.toLocaleString("fr-FR") + " €/mois, une journée d'absence coûte <strong>~" + coutJour + " € charges comprises</strong> (salaire brut × 1,45 ÷ 220 jours).";
  let concrete = "";
  if (tx > 0 && nb > 0) {
    const jours = Math.round(nb * (tx / 100) * 220);
    const absParJour = (nb * (tx / 100)).toFixed(1);
    const coutTotal = Math.round(jours * coutJour);
    concrete = " <strong>Équivalent concret avec vos données :</strong> " + tx + "% d'absentéisme sur " + nb + " salariés → ~" + absParJour + " salarié(s) absents/jour ouvré, soit <strong>~" + jours.toLocaleString("fr-FR") + " jours/an</strong> (~" + coutTotal.toLocaleString("fr-FR") + " € de coût brut, hors impact production).";
  } else {
    concrete = " <strong>Équivalent concret :</strong> à 4% d'absentéisme sur 100 salariés → ~4 salariés absents/jour ouvré, soit ~880 jours/an.";
  }
  el.innerHTML = base + concrete + " <em>Note : ce calcul ne prend en compte que l'équivalent salaire — l'impact sur la production (remplacement, retards, perte de clients) peut être 2 à 3× supérieur.</em>";
}

export function onTO() {
  state.to_tx = parseFloat(document.getElementById("to_tx").value) || 0;
  const al = document.getElementById("to_alert");
  if (state.to_tx > 20) { al.className = "al al-d"; al.style.display = "flex"; al.innerHTML = "<span class='al-ico'>⚠️</span><span>Turn-over <strong>" + state.to_tx + "%</strong> : signal d’alerte.</span>"; }
  else if (state.to_tx > 15) { al.className = "al al-w"; al.style.display = "flex"; al.innerHTML = "<span class='al-ico'>⚠️</span><span>Turn-over <strong>" + state.to_tx + "%</strong> légèrement au-dessus de la normale.</span>"; }
  else al.style.display = "none";
  calc();
}
