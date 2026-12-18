// ─── ÉCONOMIES — ARCHITECTURE DÉCOUPLÉE ──────────────────────────────────────
// state.ECO_ITEMS = array of {id, name, cur, max, unit, saving, cost, impl, tools,
//   priority, hidden, ...}
// buildEcoItems()  crée le tableau depuis l'état courant
// renderEcoHTML()  construit le HTML une fois (appelé par calc)
// renderEcoValues() met à jour les valeurs sans reconstruire le HTML
// updEco(el)       = slider déplacé → met à jour les valeurs, SANS rebuild
// Les clics (accordion) et inputs (sliders) sont délégués dans main.js.

import { PARK_COSTS, SECTEURS_PRESENTIEL } from "./config.js";
import { fmt } from "./utils.js";
import { isIDF, isHdF } from "./geo.js";
import { state } from "./state.js";

export function buildEcoItems() {
  const vc = Math.round(state.pm_velo), cc = Math.round(state.pm_cov), ec = Math.round(state.pct_el), ttc = state.tt_pct;
  const dist_val = state.dist_val;
  const estPresentielEco = SECTEURS_PRESENTIEL.indexOf(state.secteur || "") >= 0;
  const C = state.C;
  // Coût annuel d'une place (référence = type dominant, amorti → entretien seul)
  const coutPlace = () => {
    const pc = PARK_COSTS[state.type_park] || PARK_COSTS.surface;
    return state.type_park === "loue" ? state.loyer_park * 12
      : (state.park_proprio === "oui_amorti" ? pc.entretien : pc.invest / 20 + pc.entretien);
  };
  state.ECO_ITEMS = [
    {
      id: "sl_dep_pol", ico: "✈️", name: "Politique de déplacements professionnels",
      detail: "Les frais de déplacements professionnels (missions, visites clients, formations) représentent un levier d'optimisation souvent sous-estimé. Encadrer les pratiques peut réduire les coûts de 15 à 25% sans nuire à l'activité.",
      impl: ["Plafonnement des nuitées hôtel (100–130 €/nuit en région, 160 € à Paris)", "Obligation de voyage en 2nde classe pour les trajets < 2h30", "Limitation des taxis/VTC aux cas justifiés — priorité transports en commun", "Politique de visioconférence systématique pour les réunions < 2h de route", "Carte logée ou outil de réservation centralisé pour négocier des tarifs groupés"],
      priority: () => (C.c_dep || 0) >= (C.grand || 1) * 0.15,
      cur: 0, max: 25, unit: "% de réduction des frais dépl.",
      saving: (v) => (C.c_dep || 0) * v / 100,
      cost: () => 0,
      tools: [{ l: "ADEME — Mobilité durable : déplacements professionnels", u: "https://expertises.ademe.fr/professionnels/entreprises/passer-a-laction/mobilite/dossier/mobilite-durable-entreprises/mobilite-durable-deplacements-professionnels" }]
    },
    {
      id: "sl_velo", ico: "🚲", name: "Encourager le vélo",
      hidden: dist_val > 12,
      detail: dist_val > 12
        ? "⚠️ Distance moyenne > 12 km : le vélo seul n’est pas adapté sur ces distances. Privilégiez les transports en commun, le covoiturage et le vélo + train."
        : "Part modale du vélo cible. Coût FMD : 600 €/salarié/an (exonéré de charges). Économies : 1 500–3 000 €/place de parking libérée/an, absentéisme −15 %, fidélisation améliorée.",
      impl: ["Forfait Mobilités Durables (jusqu’à 600€/an, exonéré de charges)", "Abris vélo sécurisés", "Ateliers vélo / marquage", "Label Employeur pro-Vélo"],
      cur: vc, max: dist_val > 12 ? vc : 40, unit: "% part modale vélo",
      saving: (v) => { const dl = Math.max(0, v - vc); return dl > 0 ? dl / 100 * state.nb_sal * (200 + (C.c_abs_mob || 0) / Math.max(1, state.nb_sal) * 0.15 + (C.c_park || 0) / Math.max(1, Math.max(1, state.nb_park)) * 0.08) : 0; },
      cost: (v) => { const dl = Math.max(0, v - vc); if (dl <= 0) return 0; const nbV = Math.round(state.nb_sal * v / 100); return nbV * 300 + nbV * 50; },
      tools: [{ l: "Kit Tous à Biclou — ressources vélo employeur", u: "https://app.notion.com/p/Tous-Biclou-2071d74b98228231939f8134b6e42bc4", local: true }, { l: "Label Employeur pro-Vélo", u: "https://employeurprovelo.fr/" }, { l: "ADEME — ressources Plan de mobilité employeur", u: "https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/mettre-en-place-un-plan-de-mobilite-employeur/" }]
    },
    {
      id: "sl_cov", ico: "🤝", name: "Déployer le covoiturage",
      detail: "Part modale du covoiturage cible. Chaque 10 % de salariés covoitureurs libère ~5 places de stationnement (1 500–3 000 €/place/an). Peut réduire l'absentéisme mobilité de 20 %.",
      impl: ["Convention avec une plateforme de covoiturage", "Communication interne", "Incitation au premier trajet"],
      priority: (dist_val > 12 || estPresentielEco), cur: cc, max: 30, unit: "% part modale covoiturage",
      saving: (v) => { const dl = Math.max(0, v - cc); if (dl <= 0) return 0; const pl = Math.round(state.nb_park * (dl / 100) * 0.5); return pl * coutPlace(); },
      cost: (v) => v > cc ? (state.nb_sal < 50 ? 3000 : state.nb_sal < 200 ? 6000 : 12000) : 0,
      tools: (isHdF(state.cp_val) ? [{ l: "PassPass Covoiturage — plateforme régionale HDF", u: "https://www.passpasscovoiturage.fr/", local: true }, { l: "Employeurs Pro-Covoiturage ADEME", u: "https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/" }, { l: "Ecov — lignes de covoiturage", u: "https://www.ecov.fr/" }, { l: "Mobicoop", u: "https://www.mobicoop.fr/" }] : [{ l: "Employeurs Pro-Covoiturage ADEME", u: "https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/" }, { l: "Ecov — lignes de covoiturage", u: "https://www.ecov.fr/" }, { l: "Mobicoop", u: "https://www.mobicoop.fr/" }])
    },
    {
      id: "sl_elec", ico: "⚡", name: "Électrifier la flotte de véhicules",
      detail: "% de véhicules électriques dans la flotte cible. Économies carburant : ~1 500€/véhicule/an. Coût : borne ~1 500€ + surcoût véhicule réduit par aides (jusqu’à5 000€ bonus leasing).",
      impl: ["Audit de flotte (MobiliPro — ADEME)", "Bornes de recharge (~1 500€/borne)", "Aides à l’achat de véhicules électriques"],
      cur: ec, max: 70, unit: "% flotte électrique",
      saving: (v) => { const dl = Math.max(0, v - ec) / 100; return Math.round(dl * state.nb_veh * 3124); },
      cost: (v) => { const dl = Math.max(0, v - ec) / 100; return Math.round(dl * state.nb_veh * 150); },
      tools: [{ l: "MobiliPro — audit flotte (ADEME)", u: "https://www.mobilipro.fr/" },
      ...(isIDF(state.cp_val) ? [{ l: "Véligo pro (Ile-de-France) — location vélo à assistance électrique", u: "https://www.veligo-location.fr/professionnels/comment-s-abonnner" }] : [])]
    },
    {
      id: "sl_park", ico: "🅿️", name: "Réduire les places de stationnement",
      detail: (function () {
        if (state.pm_voit > 50 && state.pm_tc > 15) return "Voiture solo dominante (" + Math.round(state.pm_voit) + "%) et bonne desserte en transports en commun (" + Math.round(state.pm_tc) + "%) : réduire l’offre de stationnement est un levier puissant de report modal — et libère du foncier pour végétalisation, espaces conviviaux ou extension du bâti.";
        if (state.pm_voit > 50) return "Voiture solo dominante (" + Math.round(state.pm_voit) + "%) : limiter le stationnement gratuit encourage le changement de comportement et libère du foncier (végétalisation, espaces partagés).";
        return "Nombre de places libérées via report modal. Chaque place récupérée représente une économie directe et un potentiel de réaffectation foncière.";
      })(),
      impl: (function () {
        const base = ["Réalisation d’un Plan de mobilité employeur", "Animation mobilité interne", "Communication"];
        if (state.pm_voit > 50 && state.pm_tc > 15) {
          base.push("Politique de stationnement différenciée (priorité covoiturage, PMR, véhicules propres)");
          base.push("Réaffectation du foncier libéré : végétalisation, espace de vie, extension");
        }
        return base;
      })(),
      cur: 0, max: Math.max(1, state.nb_park), unit: " places",
      saving: (v) => v * coutPlace(),
      cost: (v) => { if (v <= 0) return 0; const base = state.nb_sal < 50 ? 3000 : state.nb_sal < 250 ? 6000 : state.nb_sal < 1000 ? 12000 : 20000; const local = isHdF(state.cp_val) ? 0.8 : 1; return Math.round(base * local / 5); },
      tools: [{ l: "ADEME — mettre en place un Plan de mobilité employeur", u: "https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/mettre-en-place-un-plan-de-mobilite-employeur/" }, { l: "2R Aventure — accompagnement Plan de mobilité", u: "https://2raventure.com/plan-de-mobilite/" }]
    },
    {
      id: "sl_tt", ico: "🏠", name: "Développer le télétravail",
      detail: estPresentielEco
        ? "⚠️ Secteur en présentiel : le télétravail n'est pas applicable dans ce type d'activité. Privilégiez la semaine de 4 jours et le covoiturage."
        : "% du temps de travail en télétravail cible. 1 j/semaine = −20 % de déplacements. Économies estimées : 500–1 500 €/salarié/an (parking + absentéisme). Coût de mise en place : ~2 000 €.",
      impl: ["Accord ou charte de télétravail", "Organisation des présences sur site", "Équipement des salariés"],
      cur: ttc, max: 80, unit: "% du temps en télétravail",
      saving: (v) => { const dl = Math.max(0, v - ttc) / 100; const ps = Math.round(state.nb_park * dl * 0.3) * coutPlace(); const rs = dl * state.nb_sal * (C.c_abs_mob || 0) / Math.max(1, state.nb_sal) * 0.2; return ps + rs; },
      cost: (v) => v > ttc ? 2000 : 0,
      tools: [{ l: "Travailler l’organisation du travail", u: "https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/jai-un-projet-rh-ou-dorganisation-du-travail/" }]
    },
    {
      id: "sl_dist", ico: "📍", name: "Réduire les distances domicile–travail",
      detail: "Via recrutement local ou mobilité interne géographique. Réduit les indemnités kilométriques et l’abcéisme. Impact RH : -15 % de turn-over sur les postes à faible salaire. Facilite l’accès à l’emploi local.",
      impl: ["Outil Kelsite (mobilité interne géographique)", "Aide à la mobilité pour les candidats éloignés", "Partenariat avec les acteurs de l’insertion"],
      cur: 0, max: 50, unit: "% de réduction des coûts mob.",
      saving: (v) => v > 0 ? ((C.c_ik || 0) * v / 100 + (C.c_to_mob || 0) * v / 200) : 0,
      cost: (v) => v > 0 ? 1500 : 0,
      tools: [{ l: "Kelsite — outil de mobilité interne géographique", u: "https://www.1kmapied.com/outil/kelsite" }]
    },
    {
      id: "sl_to", ico: "📉", name: "Initier un plan de mobilité employeur",
      detail: "Démarche structurée : diagnostic, enquête salariés, plan d’actions, dépôt. Ouvre droit à des aides ADEME et AOM. Coût AMO : 3 000–15 000€ selon la taille. La démarche génère en moyenne 10 % de réduction des coûts de mobilité totaux (stationnement + indemnités + abséntéisme). Réduit le turn-over et renforce l’attractivité candidats.",
      impl: ["Diagnostic d’accessibilité", "Enquête salariés", "Plan d’actions", "Dépôt auprès de l’autorité organisatrice de mobilité"],
      cur: 0, max: 50, unit: "% de réduction des coûts mob.",
      saving: (v) => (C.c_to_mob || 0) * v / 100,
      cost: (v) => { if (v <= 0) return 0; const base = state.nb_sal < 50 ? 3000 : state.nb_sal < 250 ? 6000 : state.nb_sal < 1000 ? 12000 : 20000; const local = isHdF(state.cp_val) ? 0.8 : 1; return Math.round(base * local / 5); },
      tools: [{ l: "ADEME — mettre en place un Plan de mobilité employeur", u: "https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/mettre-en-place-un-plan-de-mobilite-employeur/" }, { l: "2R Aventure — accompagnement Plan de mobilité", u: "https://2raventure.com/plan-de-mobilite/" }]
    }
  ];
}

export function curV(item) {
  const el = document.getElementById(item.id);
  return el ? parseInt(el.value) : Math.min(item.cur + 10, item.max);
}

// BUILD HTML ONCE — called only from calc()
export function renderEcoHTML() {
  // Sort items: items with saving > 0 or priority flag first (by saving desc), then optional
  const defaultVals = state.ECO_ITEMS.map((item) => Math.min(item.cur + 10, item.max));
  const sorted = state.ECO_ITEMS.slice().map((item) => ({ item: item, v: defaultVals[state.ECO_ITEMS.indexOf(item)] }));
  sorted.sort((a, b) => {
    const sa = a.item.saving(a.v), sb = b.item.saving(b.v);
    const pa = typeof a.item.priority === "function" ? a.item.priority() : !!a.item.priority;
    const pb = typeof b.item.priority === "function" ? b.item.priority() : !!b.item.priority;
    const aMain = sa > 0 || pa, bMain = sb > 0 || pb;
    if (!aMain && !bMain) return 0;
    if (!aMain) return 1;
    if (!bMain) return -1;
    return sb - sa;
  });

  let mainHtml = "", optHtml = "";
  sorted.forEach((s) => {
    const item = s.item, v = s.v;
    const saving = item.saving(v);
    const isHidden = item.hidden === true;
    const itemPriority = typeof item.priority === "function" ? item.priority() : !!item.priority;
    const isOptional = (saving <= 0) && !itemPriority;
    const implH = item.impl.map((i) => "<span class='eco-impl-tag'>" + i + "</span>").join("");
    const localTools = item.tools.filter((t) => t.local);
    const natTools = item.tools.filter((t) => !t.local);
    const localH = localTools.map((t) => "<a href='" + t.u + "' target='_blank' class='eco-tool-link local'>" + t.l + "</a>").join("");
    const natH = natTools.map((t) => "<a href='" + t.u + "' target='_blank' class='eco-tool-link'>" + t.l + "</a>").join("");
    const toolsH = (localH ? "<div class='eco-tools-sep'>Ressources locales</div>" + localH + (natH ? "<div class='eco-tools-sep'>Ressources nationales</div>" : "") : "") + natH;
    const toolsSec = item.tools.length ? "<div class='eco-tools-section'><div class='eco-impl-title'>Outils et ressources</div><div class='eco-tools-links'>" + toolsH + "</div></div>" : "";
    let optStyle = isOptional ? "opacity:.65;" : "";
    if (isHidden) optStyle += "border-left:3px solid #F08030;";
    let optBadge = isOptional ? "<span style='display:inline-block;background:#e0e0e0;color:#666;border-radius:10px;padding:1px 8px;font-size:.68rem;margin-left:6px;vertical-align:middle'>optionnel</span>" : "";
    if (isHidden) optBadge += "<span style='display:inline-block;background:#FEF3C7;color:#92400E;border-radius:10px;padding:1px 8px;font-size:.68rem;margin-left:6px;vertical-align:middle'>distance > 25 km</span>";
    const card =
      "<div class='eco-item" + (isOptional ? " secondary" : "") + "' id='wi_" + item.id + "' style='" + optStyle + "'>" +
      "<div class='eco-header' data-id='" + item.id + "'>" +
      "<div class='eco-ico-wrap'>" + item.ico + "</div>" +
      "<div class='eco-title-wrap'>" +
      "<div class='eco-n'>" + item.name + optBadge + "</div>" +
      "<div class='eco-d'>" + item.detail + "</div>" +
      "</div>" +
      "<div class='eco-arr' id='arr_" + item.id + "'>▼</div>" +
      "</div>" +
      "<div class='eco-body" + (!isOptional ? " open" : "") + "' id='body_" + item.id + "'>" +
      "<div class='eco-slider-row'>" +
      "<label>Cible :</label>" +
      "<input type='range' id='" + item.id + "' min='" + item.cur + "' max='" + item.max + "' value='" + v + "' step='1' data-unit='" + item.unit + "' aria-label='Cible — " + item.name + "'>" +
      "<span id='" + item.id + "_v'>" + v + item.unit + "</span>" +
      "</div>" +
      "<div class='eco-impl-section'><div class='eco-impl-title'>Ce que cela implique</div><div class='eco-impl-tags'>" + implH + "</div></div>" +
      toolsSec +
      "</div>" +
      "</div>";
    if (isOptional) optHtml += card; else mainHtml += card;
  });

  let finalHtml = mainHtml;
  if (optHtml) {
    finalHtml += "<div style='margin-top:12px;padding:8px 12px;background:#f5f5f5;border-radius:8px;font-size:.76rem;color:#666;font-weight:600'>□ Actions optionnelles (économies négligeables ou négatives)</div>" + optHtml;
  }
  document.getElementById("eco_actions").innerHTML = finalHtml;
  renderEcoValues(); // populate with current values
}

// UPDATE VALUES ONLY — no HTML rebuild, called by updEco and renderEcoHTML
export function renderEcoValues() {
  let total = 0;
  state.ECO_ITEMS.forEach((item) => {
    const v = curV(item);
    const saving = item.saving(v);
    const cost = item.cost(v);
    const net = saving - cost;
    if (saving > 0) total += saving;
    const netCls = net >= 0 ? "eco-badge-net-pos" : "eco-badge-net-neg";
    const netSign = net >= 0 ? "+" : "";
    // Update badge row (absent des cartes simplifiées — gardé pour compat.)
    const savEl = document.getElementById("sav_" + item.id);
    const costEl = document.getElementById("cost_" + item.id);
    const netEl = document.getElementById("net_" + item.id);
    if (savEl) savEl.textContent = "+" + fmt(saving);
    if (costEl) costEl.textContent = "Coût : " + fmt(cost);
    if (netEl) { netEl.textContent = "Net : " + netSign + fmt(net); netEl.className = "eco-badge " + netCls; }
    const bsavEl = document.getElementById("bsav_" + item.id);
    const bcostEl = document.getElementById("bcost_" + item.id);
    const bnetEl = document.getElementById("bnet_" + item.id);
    if (bsavEl) bsavEl.textContent = "+" + fmt(saving);
    if (bcostEl) bcostEl.textContent = fmt(cost);
    if (bnetEl) bnetEl.textContent = "Solde net : " + netSign + fmt(net) + " / an";
    // Update slider value display
    const el = document.getElementById(item.id);
    const vEl = document.getElementById(item.id + "_v");
    if (el && vEl) vEl.textContent = el.value + (el.dataset.unit || "%");
  });
  // Update totals
  const _teEl = document.getElementById("total_eco");
  if (_teEl) _teEl.textContent = fmt(total);
  document.getElementById("eco_teaser_val").textContent = fmt(total);
}

// CALLED BY SLIDER — targeted update only, NO HTML rebuild
export function updEco(id) {
  // Update the display value of the moved slider
  const el = document.getElementById(id);
  const vEl = document.getElementById(id + "_v");
  if (el && vEl) vEl.textContent = el.value + (el.dataset.unit || "%");
  // Recalculate and update all displayed values
  renderEcoValues();
}

// TOGGLE ACCORDION — pure CSS class toggle, slider stays alive
export function toggleEco(id) {
  const body = document.getElementById("body_" + id);
  const arr = document.getElementById("arr_" + id);
  const hdr = document.querySelector("#wi_" + id + " .eco-header");
  if (!body) return;
  const isOpen = body.classList.contains("open");
  body.classList.toggle("open", !isOpen);
  if (arr) arr.classList.toggle("open", !isOpen);
  if (hdr) hdr.classList.toggle("open", !isOpen);
}
