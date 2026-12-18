// ─── MAIN CALC ───────────────────────────────────────────────────────────────
// Relit tous les inputs du DOM → met à jour state → calcule les coûts →
// déclenche tous les rendus.

import { PARK_COSTS, VELO_COSTS } from "./config.js";
import { getVMTaux, getVMRRInfo } from "./geo.js";
import { state } from "./state.js";
import {
  updateVMCard, updateOblig0, updateParkInfo,
  renderBilan, renderOblig, renderRes, renderFAQ
} from "./render.js";
import { buildEcoItems, renderEcoHTML, renderEcoValues } from "./eco.js";

// Coût annuel du parking : multi-types voiture (propriétaire amorti → entretien
// seul ; sinon amortissement 20 ans + entretien ; loué → loyer × 12) + vélo
// (arceau/abri/cargo, cofinancement moyen 40 % pour abri & cargo).
export function calcPark() {
  const p = state.park;
  let total = 0, totalPlaces = 0;
  ["surface", "silo", "souterrain"].forEach((t) => {
    const pc = PARK_COSTS[t];
    total += p[t].proprio === "amorti" ? p[t].nb * pc.entretien : p[t].nb * (pc.invest / 20 + pc.entretien);
    totalPlaces += p[t].nb;
  });
  total += p.loue.nb * p.loue.loyer * 12;
  totalPlaces += p.loue.nb;
  state.nb_park = totalPlaces;

  Object.keys(state.velo_park).forEach((vt) => {
    const nbV = state.velo_park[vt];
    const vcost = VELO_COSTS[vt];
    const cofin = (vt === "abri" || vt === "cargo") ? 0.40 : 0;
    if (nbV > 0) total += nbV * (vcost.invest * (1 - cofin) / vcost.amort + vcost.entretien);
  });

  return total;
}

export function calc() {
  // 1. Relecture des inputs
  state.nb_sal = Math.max(0, parseInt(document.getElementById("nb_sal_r").value) || 0);
  state.sal_moy = parseFloat(document.getElementById("sal_moy_n").value) || 2400;
  state.secteur = document.getElementById("secteur").value;
  const isPub = state.secteur === "pub";
  // ── Auto-set selon secteur public (avant lecture des champs) ────────────────
  const _rbtEl = document.getElementById("rbt_tc");
  const _fmdEl = document.getElementById("fmd_mt");
  if (isPub) {
    if (_rbtEl && _rbtEl.dataset.autoset !== "user") { _rbtEl.value = 75; _rbtEl.dataset.autoset = "pub"; }
    if (_fmdEl && _fmdEl.dataset.autoset !== "user") { _fmdEl.value = 300; _fmdEl.dataset.autoset = "pub"; }
  } else {
    if (_rbtEl && _rbtEl.dataset.autoset === "pub") { _rbtEl.value = 50; _rbtEl.dataset.autoset = ""; }
    if (_fmdEl && _fmdEl.dataset.autoset === "pub") { _fmdEl.value = 420; _fmdEl.dataset.autoset = ""; }
  }
  state.nb_veh = parseInt(document.getElementById("nb_veh_r").value) || 0;
  state.km_an = parseInt(document.getElementById("km_an").value) || 11600;
  // nb_park / type_park / park_proprio alimentés par syncParkState (onMultiPark)
  state.rbt_tc = parseFloat(document.getElementById("rbt_tc").value) || 50;
  state.abo_tc = parseFloat(document.getElementById("abo_tc").value) || 65;
  state.pct_ik = parseFloat(document.getElementById("pct_ik").value.trim()) || 0;
  state.km_ik = parseFloat(document.getElementById("km_ik").value) || 3000;
  state.tx_ik = parseFloat(document.getElementById("tx_ik").value) || 0.32;
  const fmdV = parseFloat(document.getElementById("fmd_mt").value);
  state.fmd_mt = isNaN(fmdV) ? 420 : fmdV;
  const fmdA = parseFloat(document.getElementById("fmd_adh").value);
  state.fmd_adh = isNaN(fmdA) ? 49 : fmdA;
  const gareEl = document.getElementById("gare_rb");
  state.gare_rb = gareEl ? gareEl.value : "ne_sait_pas";
  state.dep_bgt = 0; state.dep_nb = 0; // champs legacy — dep_total remplace
  state.prime_carb = parseFloat((document.getElementById("prime_carb") || { value: "0" }).value) || 0;
  state.prime_carb_adh = parseFloat((document.getElementById("prime_carb_adh") || { value: "0" }).value) || 0;
  state.to_tx = parseFloat(document.getElementById("to_tx").value) || 0;
  state.to_mob = parseFloat(document.getElementById("to_mob").value) || 0;
  state.abs_tx = parseFloat(document.getElementById("abs_tx").value) || 0;
  state.tt_pct = parseFloat(document.getElementById("tt_pct_r").value) || 0;
  state.tt_j = parseInt(document.getElementById("tt_j_r").value) || 0;
  state.dist_val = parseInt(document.getElementById("dist_r").value) || 0;

  // 2. Affichage des valeurs courantes
  document.getElementById("nb_sal_v").textContent = state.nb_sal;
  document.getElementById("sal_moy_v").textContent = state.sal_moy.toLocaleString("fr-FR") + " €";
  document.getElementById("to_mob_v").textContent = state.to_mob + "%";
  document.getElementById("tt_pct_v").textContent = state.tt_pct + "%";
  document.getElementById("tt_j_v").textContent = state.tt_j + " j";
  const _dv = document.getElementById("dist_v"); if (_dv) _dv.textContent = state.dist_val + " km";
  const _ikv = document.getElementById("pct_ik_v"); if (_ikv) _ikv.textContent = state.pct_ik + "%";
  const _nvv = document.getElementById("nb_veh_v"); if (_nvv) _nvv.textContent = state.nb_veh;

  updateVMCard(); updateOblig0(); updateParkInfo();

  // 3. Calcul des coûts
  const PRK_E = 0.429, PRK_D = 0.397, PRK_EL = 0.357;
  const avg_prk = PRK_E * (state.pct_e / 100) + PRK_D * (state.pct_d / 100) + PRK_EL * (state.pct_el / 100);
  const c_fleet = state.nb_veh * state.km_an * avg_prk * 1.35 + state.nb_veh * ((state.pct_d / 100) * 1200 + (state.pct_e / 100) * 200) + state.sal_moy * 12 * 1.45 * (state.nb_veh <= 5 ? 0.05 : state.nb_veh <= 15 ? 0.10 : 0.15);
  const c_park = calcPark();
  const nb_tc = Math.round(state.nb_sal * (state.pm_tc / 100));
  const c_tc = nb_tc * state.abo_tc * (state.rbt_tc / 100) * 12;
  const nb_ik = Math.round(state.nb_sal * (state.pct_ik / 100));
  const c_ik = nb_ik * state.km_ik * state.tx_ik;
  const nb_fmd = Math.round(state.nb_sal * (state.fmd_adh / 100));
  const c_fmd = nb_fmd * state.fmd_mt;
  let c_vm = 0;
  const taux = getVMTaux();
  if (state.nb_sal >= 11 && taux != null) c_vm = state.nb_sal * state.sal_moy * 12 * (taux / 100);
  // VMRR — Versement Mobilité Régional et Rural (cumulatif, max 0,15 %)
  let c_vmrr = 0;
  const vmrr_info = getVMRRInfo(state.cp_val);
  if (state.nb_sal >= 11 && vmrr_info && vmrr_info.data) c_vmrr = state.nb_sal * state.sal_moy * 12 * (vmrr_info.data[0] / 100);
  c_vm += c_vmrr;
  const nb_prime_carb = Math.round(state.nb_sal * (state.prime_carb_adh / 100));
  const c_prime_carb = nb_prime_carb * state.prime_carb;
  const ms_an = state.nb_sal * state.sal_moy * 12;
  // Auto-fill frais déplacements à 15 % de la masse salariale si non édité
  if (!state.dep_edited && ms_an > 0) {
    const _depEl = document.getElementById("dep_total");
    if (_depEl) _depEl.value = Math.round(ms_an * 0.15 / 500) * 500;
  }
  const c_dep = parseFloat((document.getElementById("dep_total") || { value: "0" }).value) || 0;
  state.dep_total = c_dep;
  const c_mob = c_fleet + c_park + c_tc + c_ik + c_fmd + c_vm + c_dep + c_prime_carb;
  const nb_dep = Math.round(state.nb_sal * (state.to_tx / 100));
  const c_to_mob = Math.round(nb_dep * (state.to_mob / 100)) * state.sal_moy * 12 * 0.75;
  const c_abs_mob = state.nb_sal * (state.abs_tx / 100) * 220 * (state.sal_moy * 1.45 / 220) * 0.25;
  const c_rh = c_to_mob + c_abs_mob;
  const grand = c_mob + c_rh;
  state.C = {
    c_fleet: c_fleet, c_park: c_park, c_tc: c_tc, nb_tc: nb_tc, c_ik: c_ik, nb_ik: nb_ik,
    c_fmd: c_fmd, nb_fmd: nb_fmd, c_vm: c_vm, c_dep: c_dep,
    c_prime_carb: c_prime_carb, nb_prime_carb: nb_prime_carb, c_mob: c_mob,
    c_to_mob: c_to_mob, nb_dep: nb_dep, c_abs_mob: c_abs_mob, c_rh: c_rh, grand: grand, ms_an: ms_an
  };

  // 4. Textes légaux dynamiques selon secteur
  const tcObligEl = document.getElementById("tc_oblig_txt");
  if (tcObligEl) {
    if (isPub) {
      tcObligEl.innerHTML = "<strong>Obligation légale :</strong> l’employeur public doit rembourser au minimum <strong>75 % du coût des abonnements de transport en commun</strong> des agents (<a href='https://www.legifrance.gouv.fr/loda/id/JORFTEXT000020576153' target='_blank' style='color:var(--t)'>décret n°2010-676</a>). Ce remboursement est exonéré de cotisations sociales dans la limite du montant pris en charge.";
    } else {
      tcObligEl.innerHTML = "<strong>Obligation légale :</strong> l’employeur doit rembourser au minimum <strong>50 % du coût des abonnements de transport en commun</strong> des salariés (article L. 3261-2 du Code du travail). Ce remboursement est exonéré de cotisations sociales dans la limite du montant pris en charge.";
    }
  }
  const fmdHint = document.getElementById("fmd_hint");
  if (fmdHint) {
    if (isPub) {
      fmdHint.innerHTML = "Barème réglementaire : 30–59 j = 100€ · 60–99 j = 200€ · ≥100 j = <strong>300€</strong> · <a href='https://www.fonction-publique.gouv.fr/etre-agent-public/ma-remuneration/les-elements-accessoires-de-remuneration/forfait-mobilite-durable-fmd' target='_blank' style='color:var(--t)'>→ Fonction publique</a> · <a href='https://www.legifrance.gouv.fr/jorf/id/JORFTEXT000041954476' target='_blank' style='color:var(--t)'>→ Décret 2020-543</a>";
    } else {
      fmdHint.innerHTML = "Plafond légal : 600€/an — <strong>1 000€ en 2026</strong> (exceptionnel) · <a href='https://www.urssaf.fr/accueil/actualites/prime-carburant-2026.html' target='_blank' style='color:var(--t)'>→ URSSAF 2026</a>";
    }
  }
  const lomEl = document.getElementById("velo_lom_obligation");
  if (lomEl) lomEl.style.display = (state.secteur === "gen" || isPub) ? "" : "none";

  // 5. Rendus
  renderBilan();
  buildEcoItems();   // build ECO_ITEMS array
  renderEcoHTML();   // build HTML once
  renderEcoValues(); // update all displayed values
  renderOblig(); renderRes(); renderFAQ();
}
