// ─── MAIN — bootstrap & event wiring ─────────────────────────────────────────
// Charge les jeux de données, branche tous les événements (remplace les
// anciens handlers inline), puis lance le calcul initial.

import { loadData } from "./data.js";
import {
  syncSal, syncSalMoy, syncVeh,
  onCP, onVMTauxCustom,
  onModalRange, onModalNum, syncDist, onTT,
  onFleetRange, onFleetNum,
  onMultiPark, onParkType, onMultiVeloPark, onVeloParkType,
  syncTO, syncAbs, onTO, updateAbsTip,
  updateDepSuggest, onDepTotal, onDepSuggest
} from "./inputs.js";
import { updateModalTips } from "./render.js";
import { calc } from "./calc.js";
import { updEco, toggleEco } from "./eco.js";
import { goTo, showTab, scrollToSection, toggleBilanSection, togAcc } from "./nav.js";
import { doPrint } from "./pdf.js";

function on(id, event, fn) {
  const el = document.getElementById(id);
  if (el) el.addEventListener(event, fn);
}

function bindInputs() {
  // Étape 1 — structure
  on("nb_sal_r", "input", () => syncSal("r"));
  on("nb_sal_n", "input", () => syncSal("n"));
  on("sal_moy_r", "input", () => syncSalMoy("r"));
  on("sal_moy_n", "input", () => syncSalMoy("n"));
  on("secteur", "change", calc);
  on("cp_in", "input", (e) => onCP(e.target.value));
  on("vm_taux_r", "input", onVMTauxCustom);

  // Étape 2 — déplacements
  ["voit", "tc", "velo", "cov", "aut"].forEach((k) => {
    on("pm_" + k, "input", () => onModalRange(k));
    on("pm_" + k + "_n", "input", () => onModalNum(k));
  });
  on("dist_r", "input", () => syncDist("r"));
  on("dist_n", "input", () => syncDist("n"));
  on("gare_rb", "change", calc);
  on("tt_pct_r", "input", onTT);
  on("tt_j_r", "input", calc);

  // Étape 3 — flotte & budget
  on("nb_veh_r", "input", () => syncVeh("r"));
  on("nb_veh_n", "input", () => syncVeh("n"));
  on("km_an", "input", calc);
  ["e", "d", "el"].forEach((k) => {
    on("pct_" + k, "input", () => onFleetRange(k));
    on("pct_" + k + "_n", "input", () => onFleetNum(k));
  });
  // Parking voiture — multi-types (cases + nb + proprio + loyer)
  ["surface", "silo", "souterrain", "loue"].forEach((t) => {
    on("pt_" + t, "change", onMultiPark);
    on("nb_park_" + t, "input", onMultiPark);
    on("park_proprio_" + t, "change", onMultiPark);
  });
  on("loyer_park", "input", onMultiPark);
  on("type_park", "change", onParkType); // champ caché legacy
  // Parking vélo — multi-types (arceau / abri / cargo)
  ["arceau", "abri", "cargo"].forEach((t) => {
    on("vt_" + t, "change", onMultiVeloPark);
    on("nb_park_" + t, "input", onMultiVeloPark);
  });
  on("type_park_velo", "change", onVeloParkType); // champ caché legacy
  on("nb_park_velo_r", "input", onMultiVeloPark);
  on("nb_park_velo_n", "input", onMultiVeloPark);
  on("rbt_tc", "input", calc);
  on("abo_tc", "input", calc);
  on("pct_ik", "input", calc);
  on("km_ik", "input", calc);
  on("tx_ik", "input", calc);
  on("fmd_mt", "input", calc);
  on("fmd_adh", "input", calc);
  on("prime_carb", "input", calc);
  on("prime_carb_adh", "input", calc);
  on("dep_total", "input", onDepTotal);
  on("dep_suggest", "click", onDepSuggest);
  on("dep_bgt", "input", calc);
  on("dep_nb", "input", calc);

  // Étape 4 — RH
  on("to_tx_r", "input", () => syncTO("r"));
  on("to_tx", "input", () => syncTO("n"));
  on("to_mob", "input", calc);
  on("abs_tx_r", "input", () => syncAbs("r"));
  on("abs_tx", "input", () => syncAbs("n"));
}

function bindDelegated() {
  // Navigation : tout élément [data-goto] (stepper, boutons, CTA)
  document.addEventListener("click", (e) => {
    const g = e.target.closest("[data-goto]");
    if (g) { goTo(parseInt(g.dataset.goto)); return; }
    const s = e.target.closest("[data-scroll]");
    if (s) { scrollToSection(s.dataset.scroll); return; }
    const t = e.target.closest("[data-tab]");
    if (t) { showTab(parseInt(t.dataset.tab)); return; }
    const p = e.target.closest("[data-print]");
    if (p) doPrint();
  });

  // Contenu généré dans l'écran Bilan (sc6) :
  //   .bilan-section-hdr → toggleBilanSection (sections repliables)
  //   .eco-header        → toggleEco           (cartes plan d'action)
  //   .ach               → togAcc              (accordéons ressources / FAQ)
  document.getElementById("sc6").addEventListener("click", (e) => {
    const bh = e.target.closest(".bilan-section-hdr");
    if (bh) { toggleBilanSection(bh.dataset.bs); return; }
    const eh = e.target.closest(".eco-header");
    if (eh) { toggleEco(eh.dataset.id); return; }
    const ah = e.target.closest(".ach");
    if (ah) togAcc(ah);
  });
  // Sliders du plan d'action → updEco
  document.getElementById("eco_actions").addEventListener("input", (e) => {
    if (e.target.type === "range") updEco(e.target.id);
  });
}

async function init() {
  try {
    await loadData();
  } catch (err) {
    console.error("CalMob — échec du chargement des données :", err);
    document.body.insertAdjacentHTML("afterbegin",
      "<div style='background:#E05252;color:#fff;padding:12px 18px;font-size:.85rem;text-align:center'>" +
      "Le calculateur n'a pas pu charger ses données de référence. " +
      "Vérifiez que la page est servie via HTTP(S) puis rechargez-la.</div>");
    return;
  }

  bindInputs();
  bindDelegated();

  document.getElementById("vm_taux_r").value = 2.0;
  document.getElementById("vm_taux_custom_v").textContent = "2.00%";
  syncDist("r"); updateModalTips(); onMultiPark(); onMultiVeloPark(); onTO(); updateAbsTip(); updateDepSuggest(); calc();
}

init();
