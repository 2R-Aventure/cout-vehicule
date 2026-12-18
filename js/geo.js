// ─── GEOGRAPHY ───────────────────────────────────────────────────────────────
// Localisation : région, AOM et annuaire des dispositifs locaux.

import { HDF, IDF_D, PACA_D, VMRR_DATA, DEPT_TO_VMRR_REGION } from "./config.js";
import { data } from "./data.js";
import { state } from "./state.js";

export function dp(cp) { return cp ? cp.slice(0, 2) : ""; }
export function isHdF(cp) { return HDF[dp(cp)]; }
export function isIDF(cp) { return IDF_D[dp(cp)]; }
export function isParis(cp) { return cp && dp(cp) === "75"; }
export function isPACA(cp) { return PACA_D[dp(cp)]; }
export function isMar(cp) { return dp(cp) === "13"; }
export function isBdx(cp) { return dp(cp) === "33"; }
export function isLyon(cp) { return dp(cp) === "69"; }
export function isNts(cp) { return dp(cp) === "44"; }
export function isGrn(cp) { return dp(cp) === "38"; }
export function isCornouaille(cp) { return dp(cp) === "29"; }
export function isHavre(cp) { return dp(cp) === "76"; }
export function isBretagne(cp) { return ["22", "29", "35", "56"].indexOf(dp(cp)) >= 0; }
export function isCambraisis(cp) { return dp(cp) === "59"; }
export function isFougeres(cp) {
  var CPC = { "35300": 1, "35133": 1, "35560": 1, "35460": 1, "35380": 1, "35320": 1, "35370": 1 };
  return cp ? !!CPC[cp.slice(0, 5)] : false;
}

// VMRR — Versement Mobilité Régional (régions concernées : voir config.VMRR_DATA)
export function getVMRRInfo(cp) {
  if (!cp || cp.length < 2) return null;
  var region = DEPT_TO_VMRR_REGION[dp(cp)];
  if (!region) return null;
  var d = VMRR_DATA[region];
  if (!d) return null;
  return { region: region, data: d };
}

// Réseau Transvilles gratuit depuis sept. 2026 — SIMOUV (Valenciennois + Porte du Hainaut)
// AOM indice 676 dans data/aom (les deux SIREN SIMOUV y sont fusionnés)
export function isSIMOUV(cp) {
  if (!cp || cp.length < 2) return false;
  const entry = data.cp[cp];
  if (!entry) return false;
  return entry[0] === 676;
}

// Résout le code postal → AOM + taux de versement mobilité
// Priorités : cp.json (CP → indice AOM) → cprt.json (CP → nom AOM) → dept.json
export function lookupAOM(cp) {
  const e = data.cp[cp];
  if (e) {
    const a = data.aom[e[0]];
    const vm = e[2] != null ? e[2] : a[1];
    return { name: a[0], vm: vm, lien: a[2], ville: e[1], fallback: false };
  }
  if (data.cprt && data.cprt[cp]) {
    const rtn = data.cprt[cp];
    for (let i = 0; i < data.aom.length; i++) {
      if (data.aom[i][0] === rtn) return { name: data.aom[i][0], vm: data.aom[i][1], lien: data.aom[i][2], ville: null, fallback: false };
    }
  }
  const di = data.dept[dp(cp)];
  if (di != null) {
    const a2 = data.aom[di];
    return { name: a2[0], vm: a2[1], lien: a2[2], ville: null, fallback: true };
  }
  return null;
}

// Taux de versement mobilité effectif (surchargé manuellement ou issu de l'AOM)
export function getVMTaux() {
  if (state.vm_taux_custom !== null) return state.vm_taux_custom;
  return state.cp_aom && state.cp_aom.vm != null ? state.cp_aom.vm : null;
}

// Entrées de l'annuaire AOM pour un département, filtrées par nom si connu
export function getAOMDirEntry(cp, aomName) {
  if (!cp || cp.length < 2) return null;
  const entries = data.aomdir[cp.slice(0, 2)];
  if (!entries || !entries.length) return null;
  // If we know the specific AOM name, return only matching entry
  if (aomName) {
    const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
    const nName = norm(aomName);
    const exact = entries.filter((e) => norm(e.nom) === nName);
    if (exact.length) return exact;
    // Partial match: check if either contains the other
    const partial = entries.filter((e) => {
      const ne = norm(e.nom);
      return ne.indexOf(nName) >= 0 || nName.indexOf(ne) >= 0;
    });
    if (partial.length) return partial;
  }
  // Fallback: return only first entry (avoid showing all AOM of dept)
  return [entries[0]];
}
