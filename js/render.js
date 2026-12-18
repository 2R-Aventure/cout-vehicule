// ─── RENDER ──────────────────────────────────────────────────────────────────
// Toutes les fonctions qui écrivent dans le DOM (KPI, alertes, obligations,
// ressources, FAQ).

import { PARK_COSTS } from "./config.js";
import { fmt } from "./utils.js";
import { data } from "./data.js";
import {
  dp, isHdF, isIDF, isParis, isPACA, isMar, isBdx, isLyon, isNts, isGrn,
  isCornouaille, isFougeres, isHavre, isBretagne,
  isSIMOUV, getVMTaux, getVMRRInfo
} from "./geo.js";
import { state } from "./state.js";
import { buildAxesCibles } from "./axes.js";

// ─── KPI CARDS ────────────────────────────────────────────────────────────────
function mkbc(ico, lbl, val, sub, cls, isTot, tip, pct, nat) {
  const c = isTot ? "bc bc-total" : "bc";
  const tipH = tip ? "<span class='tw'><span class='ti'>?</span><span class='tb'>" + tip + "</span></span>" : "";
  const pctH = pct ? "<div class='bc-pct'>" + pct + "</div>" : "";
  const natH = nat && !isTot ? "<div class='bc-nat'>" + nat + "</div>" : "";
  return "<div class='" + c + "'><div class='bc-ico'>" + ico + "</div><div class='bc-lbl'>" + lbl + tipH + "</div><div class='bc-val " + (cls || "") + "'>" + val + "</div>" + pctH + natH + "<div class='bc-sub'>" + (sub || "") + "</div></div>";
}
export function pctT(v, t) { return t > 0 ? Math.round(v / t * 100) + "% du total" : ""; }
export function pctMS(v) { return state.C.ms_an > 0 ? Math.round(v / state.C.ms_an * 100) + "% masse sal." : ""; }

// ─── BREAKDOWN VISUEL DES COÛTS ──────────────────────────────────────────────
export function renderTotalsBreakdown(d) {
  const items = [
    { lbl: "Flotte", val: d.c_fleet, col: "#4e79a7" },
    { lbl: "Parking", val: d.c_park, col: "#f28e2b" },
    { lbl: "Transport en commun", val: d.c_tc, col: "#59a14f" },
    { lbl: "FMD", val: d.c_fmd, col: "#76b7b2" },
    { lbl: "Frais dépl.", val: d.c_dep, col: "#b07aa1" },
    { lbl: "Prime carburant", val: d.c_prime_carb || 0, col: "#ff9da7" },
    { lbl: "Turn-over (mob.)", val: d.c_to_mob, col: "#9c755f" },
    { lbl: "Absentéisme (mob.)", val: d.c_abs_mob, col: "#bab0ac" }
  ].filter((x) => x.val > 0);
  const vmVal = d.c_vm || 0;
  const total = d.grand;
  if (total <= 0) return "";

  const barSegs = items.map((it) => {
    const pct = Math.round(it.val / total * 1000) / 10;
    return "<div title='" + it.lbl + " : " + Math.round(it.val).toLocaleString("fr-FR") + " €' style='width:" + pct + "%;background:" + it.col + ";height:100%;display:inline-block;min-width:2px'></div>";
  }).join("");
  const vmPct = vmVal > 0 ? Math.round(vmVal / total * 1000) / 10 : 0;

  const rows = items.map((it) => {
    const pct = Math.round(it.val / total * 100);
    return "<div style='display:flex;align-items:center;gap:8px;margin:3px 0'>" +
      "<div style='width:10px;height:10px;border-radius:2px;background:" + it.col + ";flex-shrink:0'></div>" +
      "<div style='flex:1;font-size:.75rem'>" + it.lbl + "</div>" +
      "<div style='font-size:.75rem;font-weight:600;color:var(--tx)'>" + fmt(it.val) + "</div>" +
      "<div style='font-size:.7rem;opacity:.6;width:38px;text-align:right'>" + pct + "%</div>" +
      "</div>";
  }).join("");

  return "<div class='totals-breakdown'>" +
    "<div style='font-size:.72rem;font-weight:700;color:var(--v);text-transform:uppercase;letter-spacing:.04em;margin-bottom:8px'>Répartition des coûts</div>" +
    "<div style='width:100%;height:14px;border-radius:7px;overflow:hidden;background:var(--bd2);margin-bottom:4px'>" + barSegs + "</div>" +
    "<div style='font-size:.67rem;opacity:.5;margin-bottom:10px'>Hors versement mobilité</div>" +
    rows +
    (vmVal > 0 ? "<div style='margin-top:10px;padding-top:8px;border-top:1px dashed var(--bd);font-size:.75rem'>" +
      "<div style='font-size:.7rem;font-weight:700;color:var(--tx);opacity:.7;margin-bottom:4px'>⚠️ Versement mobilité — cotisation obligatoire (hors maîtrise directe employeur)</div>" +
      "<div style='display:flex;align-items:center;gap:8px'>" +
      "<div style='flex:1'><div style='width:100%;height:6px;border-radius:3px;background:var(--bd2)'><div style='width:" + vmPct + "%;height:6px;border-radius:3px;background:#e15759'></div></div></div>" +
      "<div style='font-size:.75rem;font-weight:600;color:var(--tx)'>" + fmt(vmVal) + "</div>" +
      "<div style='font-size:.7rem;opacity:.6;width:38px;text-align:right'>" + Math.round(vmPct) + "%</div>" +
      "</div>" +
      "<div style='font-size:.67rem;opacity:.55;margin-top:3px'>Taux fixé par l'AOM — l'employeur ne peut pas l'optimiser directement</div>" +
      "</div>" : "") +
    ((d.c_rh > 0) ? "<div style='margin-top:10px;padding-top:8px;border-top:1px dashed var(--bd)'>" +
      "<div style='font-size:.7rem;font-weight:700;color:var(--tx);opacity:.7;margin-bottom:6px'>📉 Coûts RH indirects liés à la mobilité</div>" +
      (d.c_to_mob > 0 ? "<div style='display:flex;align-items:center;gap:8px;margin:3px 0'>" +
        "<div style='width:10px;height:10px;border-radius:2px;background:#9c755f;flex-shrink:0'></div>" +
        "<div style='flex:1;font-size:.75rem'>Turn-over lié mobilité</div>" +
        "<div style='font-size:.75rem;font-weight:600;color:var(--tx)'>" + fmt(d.c_to_mob) + "</div>" +
        "<div style='font-size:.7rem;opacity:.6;width:38px;text-align:right'>" + Math.round(d.c_to_mob / total * 100) + "%</div>" +
        "</div>" : "") +
      (d.c_abs_mob > 0 ? "<div style='display:flex;align-items:center;gap:8px;margin:3px 0'>" +
        "<div style='width:10px;height:10px;border-radius:2px;background:#bab0ac;flex-shrink:0'></div>" +
        "<div style='flex:1;font-size:.75rem'>Absentéisme lié mobilité</div>" +
        "<div style='font-size:.75rem;font-weight:600;color:var(--tx)'>" + fmt(d.c_abs_mob) + "</div>" +
        "<div style='font-size:.7rem;opacity:.6;width:38px;text-align:right'>" + Math.round(d.c_abs_mob / total * 100) + "%</div>" +
        "</div>" : "") +
      "<div style='font-size:.67rem;opacity:.55;margin-top:4px'>Sources : <a href='https://newsroom.malakoffhumanis.com/barometre-absenteisme-engagement-2024' target='_blank' style='color:var(--t)'>Malakoff Humanis 2024</a> · <a href='https://www.andrh.fr/' target='_blank' style='color:var(--t)'>ANDRH 2024</a> · <a href='https://www.inrs.fr/risques/troubles-psychosociaux/ce-qu-il-faut-retenir.html' target='_blank' style='color:var(--t)'>INRS</a></div>" +
      "</div>" : "") +
    "</div>";
}

export function renderBilan() {
  const d = state.C;
  const taux = getVMTaux();
  // Résumé plan d'action sous le bilan
  const arEl = document.getElementById("axes_recap");
  if (arEl) {
    const _axHtml = buildAxesCibles();
    arEl.innerHTML = _axHtml
      ? "<div style='margin-top:12px;border-top:2px dashed var(--bd);padding-top:12px'>"
      + "<div style='font-size:.8rem;font-weight:700;color:var(--v);margin-bottom:8px'>🎯 Résumé du plan d'action</div>"
      + _axHtml + "</div>"
      : "";
  }
  document.getElementById("kpi_direct").innerHTML =
    mkbc("🚗", "Flotte de véhicules", fmt(d.c_fleet), state.nb_veh + " véh. · " + state.km_an.toLocaleString("fr-FR") + " km/an", "rd", false,
      "Barème kilométrique × kilométrage × 1,35 (frais réels) + Taxe sur les véhicules de société + gestion administrative.", pctT(d.c_fleet, d.grand), "Nat. : 5 000–10 000€/véh./an") +
    mkbc("🅿️", "Parking", fmt(d.c_park), state.nb_park + " places", "or", false,
      "Calcul : nb places × coût annuel selon type. Surface : 4 000 €/pl ÷ 20 ans amort. + 60 € entretien. Silo : 17 000 €/pl ÷ 20 ans + 900 €. Souterrain : 30 000 €/pl ÷ 20 ans + 1 100 €. Source : ADETEC/FNAUT 2023, amort. CRC 2002-10. Loué : loyer mensuel × 12. <strong>Note</strong> : uniquement les places dont vous avez la maîtrise (propriété ou bail). Places sur voirie publique non comptées.", pctT(d.c_park, d.grand), "") +
    mkbc("🚌", "Transport en commun", fmt(d.c_tc), d.nb_tc + " salariés · " + state.rbt_tc + "% remb.", "", false,
      "Nombre de salariés × abonnement mensuel × taux de remboursement × 12. Minimum légal : 50%.", pctT(d.c_tc, d.grand), "Min. 50% abonnement") +
    mkbc("💶", "Forfait Mobilités Durables", fmt(d.c_fmd), state.fmd_mt > 0 ? d.nb_fmd + " bénéficiaires" : "Non activé", "", false,
      "Versé aux salariés venant à vélo, trottinette ou covoiturage. Exonéré de charges. Plafond : 600€/an.", state.fmd_mt > 0 ? pctT(d.c_fmd, d.grand) : "") +
    mkbc("💼", "Versement mobilité", fmt(d.c_vm), state.nb_sal >= 11 && taux ? taux.toFixed(2) + "% masse sal." : state.nb_sal < 11 ? "Exonéré (<11 salariés)" : "Code postal requis", "", false,
      "Cotisation obligatoire dès 11 salariés. Finance les transports en commun de l’autorité organisatrice de mobilité.", d.c_vm > 0 ? pctMS(d.c_vm) : "", (state.nb_sal >= 11 ? "Oblig. dès 11 salariés" : "")) +
    mkbc("✈️", "Frais de déplacement (missions)", fmt(d.c_dep), "Budget annuel du site", "", false,
      "Missions, voyages d’affaires hors coût de la flotte.", pctT(d.c_dep, d.grand)) +
    (d.c_prime_carb > 0 ? mkbc("⛽", "Prime carburant / mobilité", fmt(d.c_prime_carb), d.nb_prime_carb + " bénéficiaires", "", false,
      "Prime facultative exonérée de charges dans la limite légale. Plafond 2026 : 1 000€/an (exceptionnel). Source : URSSAF 2026.", pctT(d.c_prime_carb, d.grand)) : "") +
    mkbc("💰", "Total mobilité directe", fmt(d.c_mob), "", "", true, null, pctMS(d.c_mob));

  const sb = document.getElementById("simouv_banner");
  if (isSIMOUV(state.cp_val)) {
    sb.style.display = "";
    sb.innerHTML = "<div class='al al-i' style='font-size:.79rem;border:1.5px solid var(--t)'><span class='al-ico'>🎉</span><span><strong>Réseau Transvilles GRATUIT</strong> — Depuis septembre 2026, les transports en commun SIMOUV sont entièrement gratuits sur votre territoire (Valenciennes Métropole + Porte du Hainaut). Vos salariés n'ont plus à financer leur abonnement. <a href='https://www.simouv.fr/le-syndicat/lactualite/2026-septembre/3096-reseau-transvilles-gratuit' target='_blank' style='color:var(--v)'>→ Voir l'annonce</a></span></div>";
  } else sb.style.display = "none";

  document.getElementById("kpi_rh").innerHTML = "";

  document.getElementById("grand_total").textContent = fmt(d.grand);
  document.getElementById("grand_total_pct").textContent = d.ms_an > 0 ? Math.round(d.grand / d.ms_an * 100) + "% de la masse salariale annuelle" : "";
  const tbEl = document.getElementById("totals_breakdown_box");
  if (tbEl) tbEl.innerHTML = renderTotalsBreakdown(d);
}

// ─── AOM / VERSEMENT MOBILITÉ (étape 1) ─────────────────────────────────────────
export function showAOM(aom) {
  const box = document.getElementById("aombox");
  if (!aom) { box.classList.remove("vis"); return; }
  box.classList.add("vis");
  document.getElementById("aom_name").textContent = aom.name + (aom.fallback ? " (approximatif)" : "");
  document.getElementById("aom_ville").textContent = aom.ville || "";
  document.getElementById("aom_vm_line").innerHTML = aom.vm != null
    ? "Taux de versement mobilité : <strong style='color:var(--t)'>" + aom.vm + " %</strong>"
    : "<span style='color:#999'>Taux non renseigné — contactez votre autorité organisatrice de mobilité</span>";
}

// Réseau de transport en commun du département (data/tc.json).
// Exception CASA : réseau Envibus (et non Lignes d'Azur, réseau de Nice Métropole).
export function showTC(cp) {
  let tc = data.tc[dp(cp)];
  if (state.cp_aom && state.cp_aom.name === "CA de Sophia Antipolis") {
    tc = { name: "Envibus", url: "https://www.envibus.fr/" };
  }
  const box = document.getElementById("tc_box");
  if (!tc) { box.classList.remove("vis"); return; }
  box.classList.add("vis");
  document.getElementById("tc_name").textContent = tc.name;
  document.getElementById("tc_url").href = tc.url;
}

export function updateVMCard() {
  const taux = getVMTaux();
  const show = state.nb_sal >= 11 && taux != null;
  document.getElementById("vm_card").classList.toggle("vis", show);
  if (!show) return;
  const ms = state.nb_sal * state.sal_moy * 12;
  document.getElementById("vm_tx").textContent = taux.toFixed(2) + "%";
  document.getElementById("vm_aom_s").textContent = state.cp_aom ? state.cp_aom.name : "(taux ajusté manuellement)";
  document.getElementById("vm_ms").textContent = fmt(ms);
  document.getElementById("vm_mt").textContent = fmt(ms * (taux / 100));
  document.getElementById("vm_taux_r").value = taux;
  document.getElementById("vm_taux_custom_v").textContent = taux.toFixed(2) + "%";
  // VMRR — ligne de détail dans la carte si la région est concernée
  const vmrrCard = getVMRRInfo(state.cp_val);
  let vmrr_line = document.getElementById("vm_vmrr_line");
  if (!vmrr_line) {
    vmrr_line = document.createElement("div");
    vmrr_line.id = "vm_vmrr_line";
    vmrr_line.style.cssText = "font-size:.72rem;margin-top:6px;padding-top:6px;border-top:1px dashed var(--bd)";
    const vmtEl = document.getElementById("vm_mt");
    if (vmtEl && vmtEl.parentNode && vmtEl.parentNode.parentNode)
      vmtEl.parentNode.parentNode.insertAdjacentElement("afterend", vmrr_line);
  }
  if (vmrr_line) {
    if (vmrrCard) {
      const c_vmrr_card = ms * (vmrrCard.data[0] / 100);
      const c_total_vm = ms * (taux / 100) + c_vmrr_card;
      vmrr_line.innerHTML = "<span style='color:#888'>+ VMRR " + vmrrCard.region + " (" + vmrrCard.data[0].toFixed(2) + "%) : <strong style='color:var(--rd)'>" + fmt(c_vmrr_card) + " /an</strong></span>" +
        " — <strong>Total VM + VMRR : " + fmt(c_total_vm) + " /an</strong>";
    } else { vmrr_line.innerHTML = ""; }
  }
}

// ─── VMRR — bandeau étape 1 ───────────────────────────────────────────────────
export function updateVMRRBanner() {
  const el = document.getElementById("vmrr_banner");
  if (!el) return;
  const info = getVMRRInfo(state.cp_val);
  if (!info) {
    // CP saisi mais région sans VMRR — silence (dispositif non généralisé)
    el.innerHTML = "";
    return;
  }
  el.innerHTML = "<div class='al al-w' style='font-size:.74rem'><span class='al-ico'>⚠️</span><span><strong>VMRR — Versement Mobilité Régional et Rural (" + info.region + ")</strong><br>" + info.data[2] + ". Ce taux s’ajoute au versement mobilité classique (cumulatif). <a href='https://www.urssaf.fr/accueil/employeur/calculer-les-cotisations/taux-cotisations-charges-patrona/versement-mobilite.html' target='_blank' style='color:var(--t)'>→ URSSAF</a></span></div>";
}

// ─── OBLIGATIONS (étape 1 inline + section Bilan) ───────────────────────────────
export function updateOblig0() {
  let h = "";
  if (state.nb_sal >= 50 && state.secteur !== 'pub') h += "<div class='ob'>⚖️ <strong>Accord de mobilité (dès 50 salariés)</strong> négocié lors des Négociations Annuelles Obligatoires. <a href='https://travail-emploi.gouv.fr/les-negociations-obligatoires-dans-lentreprise-theme-periodicite-et-deroulement' target='_blank'>→ Détail</a></div>";
  if (state.cp_aom && state.cp_aom.name && state.cp_aom.name.indexOf("Lille") >= 0 && state.nb_sal >= 250) h += "<div class='ob'>⚖️ <strong>Plan de mobilité employeur obligatoire — Métropole Européenne de Lille (+250 salariés)</strong>. <a href='https://www.nord.gouv.fr/Actions-de-l-Etat/Environnement/Air-climat-energie/Plan-de-protection-de-l-atmosphere-des-agglomerations-de-Lille-et-du-bassin-minier' target='_blank'>→ PPA MEL</a></div>";
  document.getElementById("oblig0").innerHTML = h;
}

export function renderOblig() {
  const taux = getVMTaux();
  let h = "";
  if (state.nb_sal >= 11) h += "<div class='ob'>ℹ️ <strong>Versement mobilité (dès 11 salariés)</strong> : cotisation patronale obligatoire qui finance les transports en commun. " + (taux ? "Taux : " + taux.toFixed(2) + "%." : "Renseignez votre code postal.") + " <a href='https://www.urssaf.fr/accueil/employeur/calculer-les-cotisations/taux-cotisations-charges-patrona/versement-mobilite.html' target='_blank'>→ URSSAF</a></div>";
  if (state.nb_sal >= 50 && state.secteur !== 'pub') h += "<div class='ob'>⚖️ <strong>Accord de mobilité (dès 50 salariés)</strong> : négocié lors des Négociations Annuelles Obligatoires. <a href='https://travail-emploi.gouv.fr/les-negociations-obligatoires-dans-lentreprise-theme-periodicite-et-deroulement' target='_blank'>→ Détail</a></div>";
  if (state.cp_aom && state.cp_aom.name && state.cp_aom.name.indexOf("Lille") >= 0 && state.nb_sal >= 250) h += "<div class='ob'>⚖️ <strong>Plan de mobilité employeur obligatoire — Métropole Européenne de Lille (+250 salariés)</strong>. <a href='https://www.nord.gouv.fr/Actions-de-l-Etat/Environnement/Air-climat-energie/Plan-de-protection-de-l-atmosphere-des-agglomerations-de-Lille-et-du-bassin-minier' target='_blank'>→ Plan de protection de l’atmosphère</a></div>";
  if (state.nb_veh >= 100) h += "<div class='ob'>⚖️ <strong>Obligation de verdissement de flotte (+100 véhicules)</strong> : 🟡 10% depuis jan. 2022 · 🟠 20% depuis 2024 · 🔴 40% en 2027 · 🔴 70% en 2030. <a href='https://www.ecologie.gouv.fr/politiques-publiques/verdissement-du-parc-automobile' target='_blank'>→ Détail</a></div>";
  // Obligation Huwart/APER : parking surface >= 1 500 m² (100 places × 15 m²)
  if (state.park.surface.nb >= 100) {
    const sMin2 = state.park.surface.nb * 15, sMax2 = state.park.surface.nb * 20;
    const hDeadline = sMax2 > 10000 ? "1ᵉʳ juillet 2026 (parc &gt;10 000 m²)" : "1ᵉʳ juillet 2028 (report possible 2030)";
    h += "<div class='ob'>⚖️ <strong>Loi APER et Huwart — Ombrières photovoltaïques ou végétalisation (+1 500 m² de surface)</strong> : votre parking d'au moins <strong>" + state.park.surface.nb + " places</strong> (surface estimée : " + sMin2.toLocaleString('fr-FR') + "–" + sMax2.toLocaleString('fr-FR') + " m²) est soumis à l'obligation. Échéance : " + hDeadline + ". Risque d'inaction : 20 000–140 000 €/an (sanction préfectorale). <a href='https://www.ecologie.gouv.fr/politiques-publiques/photovoltaique-parkings' target='_blank'>→ Détail Ministère</a></div>";
  }
  if (!h) h = "<p style='font-size:.83rem;color:#888'>Aucune obligation spécifique détectée. Vous pouvez néanmoins engager une démarche volontaire.</p>";
  document.getElementById("oblig_box").innerHTML = h;
}

// ─── PARKING (étape 3) — récap multi-types ─────────────────────────────────────
export function updateParkInfo() {
  const el = document.getElementById("park_info");
  if (!el) return;
  const lines = [];
  const lp = state.park.loue.loyer;
  const typeData = [
    { id: "surface", label: "Surface", pc: PARK_COSTS.surface },
    { id: "silo", label: "Silo", pc: PARK_COSTS.silo },
    { id: "souterrain", label: "Souterrain", pc: PARK_COSTS.souterrain }
  ];
  typeData.forEach((td) => {
    const nb = state.park[td.id].nb;
    if (nb <= 0) return;
    const cAnn = state.park[td.id].proprio === "amorti" ? nb * td.pc.entretien : nb * (td.pc.invest / 20 + td.pc.entretien);
    lines.push(td.label + ": " + nb + " pl. → " + fmt(cAnn) + "/an");
  });
  if (state.park.loue.nb > 0) lines.push("Loué: " + state.park.loue.nb + " pl. → " + fmt(state.park.loue.nb * lp * 12) + "/an");
  if (lines.length === 0) { el.innerHTML = "<small>Cochez les types de parking présents.</small>"; }
  else { el.innerHTML = "<span class='al-ico'>🅿️</span><span>" + lines.join(" · ") + "</span>"; }
}

export function updateHuwart() {
  const hEl = document.getElementById("huwart_ob");
  if (!hEl) return;
  // APER/Huwart : applicable uniquement sur les places en surface
  const nbSurface = state.park.surface.nb;
  if (nbSurface < 100) { hEl.style.display = "none"; return; }
  const sMin = nbSurface * 15;
  const sMax = nbSurface * 20;
  const assuj = sMin >= 1500;
  if (!assuj) { hEl.style.display = "none"; return; }
  hEl.style.display = "block";
  const deadline = sMax > 10000 ? "<strong style='color:#C62828'>1ᵉʳ juillet 2026</strong> (parc &gt;10 000 m²)" : "<strong>1ᵉʳ juillet 2028</strong> (report possible jusqu'en 2030 — contrat signé avant juin 2027)";
  const pvMin = Math.round(sMin * 0.175), pvMax = Math.round(sMax * 0.175);
  const vegMin = Math.round(sMin * 0.325), vegMax = Math.round(sMax * 0.325);
  const pvCostMin = pvMin * 700, pvCostMax = pvMax * 1000;
  const pv100Min = Math.round(sMin * 0.5) * 700, pv100Max = Math.round(sMax * 0.5) * 1000;
  hEl.innerHTML = "<div style='background:#FFF8E1;border:1.5px solid #F9A825;border-radius:8px;padding:10px 12px;font-size:.76rem'>" +
    "<strong>⚖️ Loi APER / Huwart — Obligation ombrières</strong><br>" +
    "<span style='color:#555'>Surface estimée : <strong>" + sMin.toLocaleString('fr-FR') + " m²–" + sMax.toLocaleString('fr-FR') + " m²</strong> (15–20 m²/place) · Échéance : " + deadline + "</span>" +
    "<table style='width:100%;margin-top:7px;border-collapse:collapse;font-size:.74rem'>" +
    "<tr style='background:#FFF3CD'><th style='text-align:left;padding:4px 6px;font-weight:700'>Option</th><th style='padding:4px 6px'>Surface PV (m²)</th><th style='padding:4px 6px'>Surface végétale (m²)</th><th style='padding:4px 6px'>Coût invest. HT</th></tr>" +
    "<tr><td style='padding:4px 6px'>🌿 Mixte (Loi Huwart)</td><td style='padding:4px 6px;text-align:center'>" + pvMin + "–" + pvMax + " m²</td><td style='padding:4px 6px;text-align:center'>" + vegMin + "–" + vegMax + " m²</td><td style='padding:4px 6px;font-weight:700;text-align:center'>" + fmt(pvCostMin) + "–" + fmt(pvCostMax) + "</td></tr>" +
    "<tr style='background:#FFF3CD'><td style='padding:4px 6px'>⚡ 100% PV</td><td style='padding:4px 6px;text-align:center'>" + (Math.round(sMin * 0.5)) + "–" + (Math.round(sMax * 0.5)) + " m²</td><td style='padding:4px 6px;text-align:center'>—</td><td style='padding:4px 6px;font-weight:700;text-align:center'>" + fmt(pv100Min) + "–" + fmt(pv100Max) + "</td></tr>" +
    "</table>" +
    "<div style='margin-top:6px;padding:6px 8px;background:#FFF3E0;border-left:3px solid #E65100;border-radius:4px;font-size:.78rem'><strong>⚠️ Risque d'inaction :</strong> 20 000–40 000 €/an par parc non conforme (sanction préfectorale). Plafond : 20 000 € si superficie < 10 000 m² · 40 000 € si superficie ≥ 10 000 m² (article L.111-19-1 V du Code de l'urbanisme).</div>" +
    "<div style='margin-top:4px;font-size:.72rem;color:#777'>Tiers-investissement possible (opérateur finance l'ombrière, se rémunère sur l'électricité) — hors chiffrage. <a href='https://www.ecologie.gouv.fr/politiques-publiques/parcs-stationnement' target='_blank' style='color:var(--v)'>→ ecologie.gouv.fr</a></div>" +
    "</div>";
}

// ─── TIPS (étape 2) ────────────────────────────────────────────────────────────
export function updateModalTips() {
  const t = [];
  if (state.pm_voit > 60) t.push("Voiture seule dominante (" + Math.round(state.pm_voit) + "%). Un plan de mobilité peut réduire ce ratio.");
  if (state.dist_val > 12) {
    t.push("Distance > 12 km : covoiturage, transports en commun et vélo + train peuvent être des leviers pertinents.");
  } else if (state.pm_velo < 5) {
    t.push("Part vélo faible : Forfait Mobilités Durables + abris + ateliers peuvent atteindre 40% de part modale.");
  }
  if (state.pm_cov < 5) t.push("Covoiturage : aide à l'inscription sur une appli + challenges pour provoquer l'adoption.");
  const el = document.getElementById("modal_tips");
  el.style.display = t.length ? "flex" : "none";
  if (t.length) el.innerHTML = "<span class='al-ico'>💡</span><span>" + t.join(" ") + "</span>";
}

// ─── RESSOURCES (section Bilan) ──────────────────────────────────────────────────
export function renderRes() {
  const mel = state.cp_aom && state.cp_aom.name && state.cp_aom.name.indexOf("Lille") >= 0;
  const simouv = isSIMOUV(state.cp_val);
  const paris = isParis(state.cp_val), idf = isIDF(state.cp_val), paca = isPACA(state.cp_val), marseille = isMar(state.cp_val);
  const bordeaux = isBdx(state.cp_val), lyon = isLyon(state.cp_val), nantes = isNts(state.cp_val), grenoble = isGrn(state.cp_val);
  const hdf = isHdF(state.cp_val), isSm = state.nb_sal < 20;
  const cornouaille = isCornouaille(state.cp_val), fougeres = isFougeres(state.cp_val);
  const havre = isHavre(state.cp_val), bretagne = isBretagne(state.cp_val);
  const isMed = state.secteur === "med", isPro = state.secteur === "pro", isPub = state.secteur === "pub", isAsso = state.secteur === "asso";

  function sec(t, items) {
    const inner = items.filter(Boolean).map((i) => i.raw ? i.raw : "<a href='" + i.u + "' target='_blank' class='rli'><span>→</span>" + i.l + "</a>").join("");
    return "<div class='acc'><div class='ach'><span>" + t + "</span><span class='aar'>▼</span></div><div class='acb'><div class='rl'>" + inner + "</div></div></div>";
  }

  const aides = [];
  if (paris) {
    aides.push({ l: "Aides écomobilité Ville de Paris (vélo cargo, utilitaire électrique, Mobilib’, abri vélo)", u: "https://www.paris.fr/pages/lutte-contre-la-pollution-les-aides-a-la-mobilite-5373" });
    aides.push({ l: "Véligo Location — location vélo à assistance électrique longue durée (50-100% employeur)", u: "https://www.veligo-location.fr/professionnels/comment-s-abonnner" });
    aides.push({ l: "ProMobilité / MaMob — accompagnement gratuit Ile-de-France", u: "https://www.iledefrance.fr/toutes-les-actualites/promobilite" });
  } else if (idf) {
    aides.push({ l: "Véligo Location — location vélo à assistance électrique longue durée", u: "https://www.veligo-location.fr/professionnels/comment-s-abonnner" });
    aides.push({ l: "ProMobilité / MaMob — accompagnement gratuit Ile-de-France", u: "https://www.iledefrance.fr/toutes-les-actualites/promobilite" });
  }
  if (marseille) {
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>Mobipro — service gratuit Métropole Aix-Marseille-Provence</strong><br>Analyse de fichiers RH, enquête collaborateurs, co-construction, rédaction et dépôt du Plan de mobilité employeur. <a href='https://mobipro.ampmetropole.fr/' target='_blank'>mobipro.ampmetropole.fr</a> — Fabien Palate 07 56 82 82 19 / <a href='mailto:mobipro@ampmetropole.fr'>mobipro@ampmetropole.fr</a></div>" });
    aides.push({ l: "Le Vélo+ — location vélo longue durée salariés (Provence-Alpes-Côte d'Azur)", u: "https://www.leveloplus.com/" });
  } else if (paca) {
    aides.push({ l: "Le Vélo+ — location vélo longue durée salariés (Provence-Alpes-Côte d'Azur)", u: "https://www.leveloplus.com/" });
    aides.push({ l: "Mobipro — Aix-Marseille-Provence", u: "https://mobipro.ampmetropole.fr/" });
  }
  if (bordeaux) aides.push({ l: "Accompagnement Plan de mobilité employeur — Bordeaux Métropole", u: "https://entreprendre.bordeaux-metropole.fr/accompagnement-plans-mobilite-employeurs" });
  if (lyon) aides.push({ l: "Agence des Mobilités Grand Lyon — accompagnement gratuit", u: "https://mobilites.grandlyon.com/mobilite-durable-au-travail" });
  if (nantes) aides.push({ l: "Packs Mobilité — Nantes Métropole", u: "https://pro.naolib.fr/#decouvertepro" });
  if (grenoble) aides.push({ l: "Démarche M'PRO — accompagnement gratuit (Syndicat des Mobilités de l'Aire Grenobloise)", u: "https://www.mobilites-m.fr/demarche-mpro" });
  if (mel) aides.push({ l: "Diagnostic accessibilité gratuit — ilévia (Métropole Européenne de Lille)", u: "https://www.ilevia.fr/" });
  if (simouv) aides.push({ raw: "<div style='background:#E8F5F4;border-radius:8px;padding:10px 12px;border:1.5px solid var(--t);font-size:.79rem;margin:3px 0'><strong>🎉 Réseau Transvilles GRATUIT sur votre territoire</strong><br>Depuis septembre 2026, le réseau de transport en commun SIMOUV (Valenciennes Métropole + Porte du Hainaut) est <strong>entièrement gratuit</strong> pour tous les usagers. Levier fort pour réduire les coûts de mobilité de vos salariés et votre versement mobilité. <a href='https://www.simouv.fr/le-syndicat/lactualite/2026-septembre/3096-reseau-transvilles-gratuit' target='_blank' style='color:var(--v)'>→ Voir l'annonce SIMOUV</a></div>" });
  if (hdf) aides.push({ l: "Booster REV3 (jusqu’à 10 000€ — Hauts-de-France, <250 salariés)", u: "https://www.rev3.fr/" });
  aides.push({ l: "ADEME — aides à la transition écologique pour les employeurs", u: "https://agirpourlatransition.ademe.fr/entreprises/" });

  // Ressources locales territoire
  if (cornouaille) {
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🚌 Coralie covoiturage (Concarneau Cornouaille) — trajets ponctuels</strong><br>Mise en relation conducteurs/passagers sur le territoire. <a href='mailto:coralie@ideabus.fr'>coralie@ideabus.fr</a> · 07 57 40 20 58</div>" });
    aides.push({ l: "OuestGo — covoiturage régulier gratuit (Bretagne)", u: "https://ouestgo.fr/" });
    aides.push({ l: "Coralie Vélos — location longue durée VAE (à partir de 70€/3 mois, 35€ tarif solidaire)", u: "https://www.coralie29.fr/" });
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🗺️ Mobil'iD — plateforme mobilité Pays de Cornouaille</strong><br>Diagnostic individuel, parcours personnalisé. <a href='mailto:plateforme-mobilemploi@orange.fr'>plateforme-mobilemploi@orange.fr</a> · Concarneau : 52 rue Bayard · Quimper : 71 av. Jacques Le Viol</div>" });
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🚐 La navette de Cornouaille</strong> — transport collectif électrique 24h/24 lun–sam pour entreprises en horaires atypiques. 06 04 44 85 45</div>" });
  }
  if (bretagne && !cornouaille && !fougeres) {
    aides.push({ l: "OuestGo — covoiturage local gratuit (Bretagne)", u: "https://ouestgo.fr/" });
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🤝 éhop — covoiturage domicile-travail (Bretagne)</strong><br>Accès à l'emploi, horaires atypiques, ambassadeurs covoiturage. <a href='https://ehop.bzh/covoiturer/ehop-solidaires' target='_blank'>ehop.bzh</a> · 06 71 84 41 70</div>" });
  }
  if (fougeres) {
    aides.push({ l: "Prêt de vélos en entreprise — Fougères Agglomération", u: "https://fougeres-agglo.bzh/mobilites-transports/velo/experimentation-velo-en-entreprise/" });
    aides.push({ l: "Les vélos SURF — location vélo à assistance électrique (VAE) longue durée (90€/3 mois, cargo dès 50€/mois)", u: "https://www.lesurf.fr/location-de-velo-a-assistance-electrique/" });
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🗺️ Plateforme mobilité — Mission Locale Fougères</strong><br>Diagnostic individuel, location solidaire (vélo à assistance électrique (VAE), trottinette, scooter), aide au permis. 02 30 27 01 60 · <a href='mailto:contact@mlf.bzh'>contact@mlf.bzh</a></div>" });
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🚗 Atchoum — transport solidaire à la demande (Fougères Agglomération)</strong><br>Conducteurs bénévoles, trajets dès 3,75€. <a href='https://www.atchoum.eu' target='_blank'>atchoum.eu</a> · 0 806 110 444</div>" });
    aides.push({ l: "OuestGo — covoiturage local (Bretagne)", u: "https://ouestgo.fr/" });
  }
  if (havre) {
    aides.push({ raw: "<div style='background:var(--cr);border-radius:8px;padding:10px 12px;border:1.5px solid var(--bd);font-size:.79rem;margin:3px 0'><strong>🚌 FlexiLiA — desserte Zone Industrielle et Portuaire à la demande (Le Havre)</strong><br>Lignes 15, 18, 25 · lun–ven 5h–20h, réservation obligatoire. <a href='https://www.transports-lia.fr/fr/flexilia' target='_blank'>transports-lia.fr</a></div>" });
    aides.push({ l: "Location longue durée vélos LiA — gratuit (musculaire), vélo à assistance électrique (VAE) dès 24€/mois", u: "https://www.transports-lia.fr/fr/component/louer-un-velo" });
    aides.push({ l: "Mécanos solidaires Le Havre — réparation vélo accessible", u: "https://www.helloasso.com/associations/nouvelle-association-des-mecanos-solidaires" });
  }
  if (nantes) {
    aides.push({ l: "Déclic Mobilité — parcours mobilité insertion (Nantes Métropole)", u: "https://www.declicmobilite.fr/" });
    aides.push({ l: "Naolib — location vélo à assistance électrique (VAE) longue durée et covoiturage (Nantes)", u: "https://naolib.fr/fr/velos/velos-en-location-longue-duree" });
    aides.push({ l: "L'Atelier — mobilité solidaire (Nantes)", u: "https://associationlatelier.org/" });
  }

  let sections = "";
  aides.push({ l: "mesaidesvelo.fr — toutes les aides à l'achat d'un vélo", u: "https://mesaidesvelo.fr/" });
  aides.push({ l: "CareMakers Mobility — garages solidaires (réseau national)", u: "https://www.caremakersmobility.com/fr" });
  aides.push({ l: "Manaara — garage associatif et mobilité inclusive", u: "https://manaara.org/" });
  aides.push({ l: "Leasing social véhicule électrique — kit de com' employeur (2R Aventure)", u: "https://2raventure.com/2026/08/17/leasing-social/" });
  sections += sec("💰 Aides financières et accompagnements sur votre territoire", aides);
  sections += sec("🎓 Se former et s'initier", [
    { l: "Parcours Déclic Mobilités — Réseau Alliances", u: "https://www.declic-mobilites.org/" },
    { l: "Réseau Alliances — formations et webinaires", u: "https://www.reseau-alliances.org/" },
    { l: "Newsletter Déclic Mobilités", u: "https://www.declic-mobilites.org/inscription-newsletter" },
    { l: "Newsletter 2R Aventure", u: "https://2raventure.com/newsletter/" },
    { l: "Newsletter employeurs pro-vélo (FUB — Fédération des usagers de la bicyclette)", u: "https://447a20d1.sibforms.com/serve/MUIFAGaaNTlpIxrXYWljinKjb-Xx2TV7p5rFA12II_V9OPsTB1NY2vEV_QJRlRwDi7MgdCBJ1RwEeV5Amc_b6Y31Jj1GwCAmvAJDWjjoqwCARg8AYZZTKTiVl78PpP06mTxhgxgo013Kn0XUFjZ-RVVMauYFQWt2esC0dXpp7X7pYESNS8VlDZ9IGCXawdKGOdEaYEGcR6Z2yV-x" },
    { l: "Livre blanc FAVE — conversion de salaire en mobilité", u: "https://lnkd.in/p/e4ZZkSiS" },
  ]);
  sections += sec("📋 Réaliser un Plan de mobilité employeur", [
    { l: "Outils et templates — 2R Aventure", u: "https://2raventure.com/plan-de-mobilite/" },
    { l: "ADEME — centre de ressources Plan de mobilité employeur", u: "https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/mettre-en-place-un-plan-de-mobilite-employeur/" },
    { l: "Accords de mobilité signés — Légifrance", u: "https://www.legifrance.gouv.fr/search?fonds=ACCO&searchField=ALL&query=v%C3%A9lo+forfait+mobilit%C3%A9&page=1&init=true" },
    { l: "Portail RSE — obligations extra-financières", u: "https://portail-rse.beta.gouv.fr/" },
  ]);
  sections += sec("🔗 Solutions référencées", [
    { l: "Citiz — autopartage (réseau coopératif national)", u: "https://www.citiz.coop/" },
    { l: "Heureux Cyclage — ateliers vélo participatifs (réseau FUB)", u: "https://www.heureux-cyclage.org/les-ateliers-en-france.html" },
    { l: "CareMakers Mobility — garages solidaires (réseau national)", u: "https://www.caremakersmobility.com/fr" },
    { l: "Manaara — garage associatif et mobilité inclusive", u: "https://manaara.org/" },
  ]);
  sections += sec("🚴 Animer la démarche mobilité", [
    (isHdF(state.cp_val) ? { l: "Challenge Mobilité Hauts-de-France", u: "https://challenge-mobilite-hdf.fr/" } : null),
    { l: "Mai à Vélo 2026", u: "https://maiavelo.fr/" },
    { l: "Jeu des 7 familles de la mobilité durable (2R Aventure)", u: "https://2raventure.com/produit/jeu-des-7-familles-de-la-mobilite-durable/" },
    (mel ? { l: "MobiliMEL — dispositifs sociaux mobilité (Métropole Européenne de Lille)", u: "https://mobilimel.fr/" } : null),
  ].filter(Boolean));
  // Section covoiturage étendue si fort usage
  if (state.pm_cov > 10) {
    sections += sec("🤝 Covoiturage — acteurs incontournables", [
      { raw: "<div style='background:var(--vc);border-radius:8px;padding:9px 12px;border:1.5px solid var(--t);font-size:.79rem;margin:3px 0'>🔍 Le covoiturage est un levier fort dans votre structure (part modale : " + Math.round(state.pm_cov) + " %). Voici les opérateurs à solliciter en priorité.</div>" },
      { l: "Mobicoop — covoiturage associatif et territoire", u: "https://www.mobicoop.fr/" },
      { l: "Ecov — lignes de covoiturage (arrêts dédiés)", u: "https://www.ecov.fr/" },
      { l: "Employeurs Pro-Covoiturage ADEME", u: "https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/" },
      { l: "BlaBlaCar Daily — covoiturage quotidien", u: "https://www.blablacar.fr/carpooling" },
    ]);
  }
  sections += sec("🛠️ Outils gratuits", [
    { l: "Leasing social — kit de communication employeur (2R Aventure)", u: "https://2raventure.com/2026/08/17/leasing-social/" },
    { l: "Simulateur leasing social — pour vos salariés", u: "https://2raventure.github.io/cout-vehicule/calculateur_mobilite_LS" },
    { l: "Livre blanc FAVE — conversion de salaire en mobilité", u: "https://lnkd.in/p/e4ZZkSiS" },
    { l: "Calculateur conversion salariale vélo (2R Aventure)", u: "https://2raventure.github.io/calcul-cout-velo/conversion-salariale.html" },
  ]);
  sections += sec("🏷️ Labellisation et réseaux professionnels", [
    { l: "Label Employeur pro-Vélo", u: "https://employeurprovelo.fr/" },
    { l: "Bipiz — entreprises responsables", u: "https://www.bipiz.org/fr/" },
    { l: "Communauté Déclic Mobilités", u: "https://www.declic-mobilites.org/" },
    (mel ? { l: "Tous à Biclou (Métropole Européenne de Lille)", u: "https://www.linkedin.com/company/tous-a-biclou/" } : null),
  ].filter(Boolean));
  // Ressources sectorielles en tête
  let sec_top = "";
  if (isMed) sec_top += sec("🏥 Secteur médico-social", [{ l: "Ressources ANAP mobilité", u: "https://www.anap.fr/" }]);
  if (isPro) sec_top += sec("🧹 Secteur propreté", [{ l: "FARE propreté", u: "https://www.fare-proprete.fr/" }]);
  if (isPub) sec_top += sec("🏛️ Secteur — Fonction publique", [
    { l: "Obligations FMD dans la fonction publique (État et hospitalière : obligatoire ; Territoriale : délibération)", u: "https://www.fonction-publique.gouv.fr/etre-agent-public/ma-remuneration/les-elements-accessoires-de-remuneration/forfait-mobilite-durable-fmd" },
    { l: "Remboursement TC 75% (FP d'État et Hospitalière) — obligation depuis 2022", u: "https://www.service-public.fr/particuliers/vosdroits/F19866" },
    { l: "Portail RSE", u: "https://portail-rse.beta.gouv.fr/" },
  ]);
  if (isAsso) sec_top += sec("🤝 Secteur associatif / ESS", [
    { l: "Remboursement 50% abonnement TC — obligation légale (y compris associations)", u: "https://www.service-public.fr/professionnels-entreprises/vosdroits/F19846" },
    { l: "Forfait Mobilités Durables — facultatif mais levier RSE fort", u: "https://www.ecologie.gouv.fr/politiques-publiques/soutien-employeurs-aux-mobilites-durables" },
    { l: "URSSAF — avantages frais de transport employeurs secteur privé / associatif", u: "https://www.urssaf.fr/accueil/employeur/bases-et-taux-et-assiettes/remuneration/avantages-frais-transport.html" },
  ]);
  document.getElementById("res_acc").innerHTML = sec_top + sections;
}

// ─── FAQ (section Bilan) ────────────────────────────────────────────────────────
export function renderFAQ() {
  const isPub = state.secteur === "pub";
  const items = [
    { q: "Qu’est-ce qu’un Plan de mobilité employeur ?", a: "Le Plan de mobilité employeur optimise les déplacements liés au travail en termes de coût, qualité de vie et impact carbone. Il comprend un diagnostic, une enquête, un plan d’actions et un suivi. Obligatoire dans certaines zones (Métropole Européenne de Lille +250 salariés), recommandé partout. <a href='https://2raventure.com/plan-de-mobilite/' target='_blank'>→ Outils 2R Aventure</a>" },
    { q: "Qu’est-ce qu’un accord de mobilité ?", a: "Négocié lors des Négociations Annuelles Obligatoires pour les structures de plus de 50 salariés. Définit les engagements (Forfait Mobilités Durables, transports en commun, covoiturage…). <a href='https://www.1kmapied.com/post/accord-mobilite-entreprise' target='_blank'>→ Exemples d’accords</a>" },
    { q: "Le Forfait Mobilités Durables (FMD) est-il obligatoire ?", a: isPub ? "<strong>Obligatoire pour la fonction publique d'État et la fonction publique hospitalière.</strong> Soumis à délibération pour la fonction publique territoriale. Barème : 30–59 jours = 100 € · 60–99 jours = 200 € · ≥100 jours = 300 € (plafond 600 € — <strong>1 000 € en 2026</strong>, exceptionnel). <a href='https://www.fonction-publique.gouv.fr/etre-agent-public/ma-remuneration/les-elements-accessoires-de-remuneration/forfait-mobilite-durable-fmd' target='_blank'>→ Détail fonction publique</a>" : "<strong>Facultatif dans le secteur privé</strong> — applicable par accord d'entreprise ou de branche, à tous les salariés concernés (hors volontaires en service civique). Barème : 30–59 jours = 100 € · 60–99 jours = 200 € · ≥100 jours = 300 € (plafond légal 600 € — <strong>1 000 € en 2026</strong>, exceptionnel). <a href='https://www.urssaf.fr/accueil/outils-documentation/themes/remboursement-des-frais-profes/les-frais-de-transport-domicile-/le-forfait-mobilites-durables.html' target='_blank'>→ URSSAF 2026</a> · <a href='https://www.ecologie.gouv.fr/politiques-publiques/soutien-employeurs-aux-mobilites-durables' target='_blank'>→ Ministère Écologie</a> · <a href='https://www.francemobilites.fr/actualites/barometre-fmd-edition-2025' target='_blank'>→ Baromètre 2025</a>" },
    { q: "Qu’est-ce que le leasing social ?", a: "Permet à des personnes à revenus modestes d’accéder à un véhicule électrique à moins de 100 €/mois. Levier fort pour l’accès à l’emploi. Mobilisez vos salariés éligibles avec un kit de com’ clé en main. <a href='https://2raventure.com/2026/08/17/leasing-social/' target='_blank'>→ Kit employeur 2R Aventure</a> · <a href='https://2raventure.github.io/cout-vehicule/calculateur_mobilite_LS' target='_blank'>→ Simulateur salarié</a>" },
    { q: "Quelles sont les limites de ce calculateur ?", a: "Ratios de simplification basés sur les statistiques nationales 2024. Intègre flotte, parking, transports en commun, indemnités kilométriques, Forfait Mobilités Durables, versement mobilité, frais de déplacement et coûts de ressources humaines. Ne couvre pas l’accidentologie. <strong>Pour des chiffres précis, réalisez un Plan de mobilité employeur complet.</strong>" },
    { q: "Comment la CARSAT peut-elle aider ?", a: "La CARSAT accompagne sur la prévention des risques routiers. Faites un bilan des accidents de trajet (obligatoire) et rapprochez-vous de la CARSAT régionale si besoin." },
  ];
  document.getElementById("faq_acc").innerHTML = items.map((f) =>
    "<div class='acc'><div class='ach'><span>" + f.q + "</span><span class='aar'>▼</span></div><div class='acb'>" + f.a + "</div></div>"
  ).join("");
}
