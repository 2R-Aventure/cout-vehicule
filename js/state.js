// ─── STATE ───────────────────────────────────────────────────────────────────
// État partagé de l'application. Les handlers d'inputs (inputs.js) écrivent
// ici ; calc() relit le DOM à chaque appel puis recalcule state.C.

export const state = {
  // Étape 1 — structure
  nb_sal: 50,
  sal_moy: 2400,
  secteur: "gen",
  cp_val: "",
  cp_aom: null,
  vm_taux_custom: null,

  // Étape 2 — déplacements
  pm_voit: 69,
  pm_tc: 15,
  pm_velo: 4,
  pm_cov: 4,
  pm_aut: 8,
  dist_val: 12,
  gare_rb: "ne_sait_pas",
  tt_pct: 0,
  tt_j: 1,

  // Étape 3 — flotte & budget
  nb_veh: 5,
  km_an: 11600,
  pct_e: 46.7,
  pct_d: 48.3,
  pct_el: 5.0,
  // Parking voiture multi-types (mis à jour par onMultiPark / calcPark)
  park: {
    surface: { nb: 0, proprio: "actif" },
    silo: { nb: 0, proprio: "actif" },
    souterrain: { nb: 0, proprio: "actif" },
    loue: { nb: 0, loyer: 130 }
  },
  // Parking vélo multi-types (mis à jour par onMultiVeloPark)
  velo_park: { arceau: 0, abri: 0, cargo: 0 },
  nb_park: 0,            // total places voiture (alimente Huwart + eco)
  type_park: "none",     // type dominant (dérivé — compat. eco/formules)
  park_proprio: "oui_actif",
  loyer_park: 130,
  rbt_tc: 50,
  abo_tc: 65,
  pct_ik: 0,             // champs IK legacy repliés dans dep_total
  km_ik: 0,
  tx_ik: 0.32,
  fmd_mt: 420,
  fmd_adh: 49,
  prime_carb: 0,
  prime_carb_adh: 0,
  dep_total: 0,
  dep_edited: false,     // true dès que l'utilisateur saisit dep_total
  dep_bgt: 0,            // legacy (non utilisé — gardé pour le payload)
  dep_nb: 0,

  // Étape 4 — RH
  to_tx: 0,
  to_mob: 20,
  abs_tx: 0,

  // Résultats calculés (remplis par calc() / buildEcoItems())
  C: {},
  ECO_ITEMS: []
};
