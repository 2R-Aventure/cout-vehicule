// ─── AXES D'ACTION CIBLÉS (bilan) ─────────────────────────────────────────────
// Moteur de recommandations : analyse le profil saisi (géo, distances,
// salaires, part modale vélo, absentéisme) et produit les blocs "Axes
// d'action prioritaires" injectés dans #axes_recap par renderBilan().

import { AXES, SECTEURS_PRESENTIEL } from "./config.js";
import { data } from "./data.js";
import { state } from "./state.js";
import {
  isHdF, isParis, isIDF, isBdx, isLyon, isNts, isGrn,
  isCornouaille, isFougeres, isBretagne, isHavre, isSIMOUV, isMar, isPACA,
  lookupAOM
} from "./geo.js";

export function buildAxesCibles() {
  const SAL_BAS = AXES.SAL_BAS;      // seuil bas salaire brut mensuel
  const SAL_HAUT = AXES.SAL_HAUT;    // seuil haut salaire brut mensuel
  const DIST_VELO = AXES.DIST_VELO;  // km : vélo / VAE recommandé en dessous
  const DIST_COURT = AXES.DIST_COURT; // km : vélo levier efficace (déplacements pro inclus)
  const DIST_MOYEN = AXES.DIST_MOYEN; // km : zone intermédiaire transports en commun + covoiturage
  const ABS_ELEVE = AXES.ABS_ELEVE;  // % d'absentéisme considéré élevé

  const cp_val = state.cp_val;
  const secteur = state.secteur;
  const nb_sal = state.nb_sal;
  const sal_moy = state.sal_moy;
  const dist_val = state.dist_val;
  const nb_veh = state.nb_veh;
  const rbt_tc = state.rbt_tc;
  const abs_tx = state.abs_tx;
  const gare_rb_val = state.gare_rb;
  const C = state.C;

  const isCambraisis = /^59/.test(cp_val || "");
  const hdf = isHdF(cp_val);
  const paris = isParis(cp_val), idf = isIDF(cp_val);
  const bordeaux = isBdx(cp_val), lyon = isLyon(cp_val), nantes = isNts(cp_val), grenoble = isGrn(cp_val);
  const cornouaille = isCornouaille(cp_val), fougeres = isFougeres(cp_val), bretagne = isBretagne(cp_val);
  const havre = isHavre(cp_val), simouv = isSIMOUV(cp_val), marseille = isMar(cp_val), paca = isPACA(cp_val);
  const _dept = (cp_val || "").substring(0, 2);
  // Cherche l'AOM précise dans AOM_DIR (base CEREMA enrichie)
  // Priorité 1 : cprt (table directe CP/INSEE → nom AOM_DIR, construite depuis RT 2022)
  // Priorité 2 : mots-clés sur nom AOM issu de lookupAOM (cp/dept)
  const _dirList = data.aomdir[_dept] || [];
  let _matchedAom = null;
  // Priorité 1 : lookup direct dans cprt
  const _rtName = cp_val && data.cprt ? data.cprt[cp_val] : null;
  if (_rtName) {
    for (let _ri = 0; _ri < _dirList.length; _ri++) {
      if (_dirList[_ri].nom === _rtName) { _matchedAom = _dirList[_ri]; break; }
    }
  }
  // Priorité 2 : matching par mots-clés sur nom issu de lookupAOM
  if (!_matchedAom) {
    const _SKIP = { ca: 1, cc: 1, sm: 1, cu: 1, smt: 1, petr: 1, smtc: 1, agglo: 1, agglomeration: 1, communaute: 1, metropole: 1, syndicat: 1, intercommunal: 1, mixte: 1, pays: 1, grand: 1, grande: 1 };
    function _keyWords(s) {
      return (s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]/g, " ").split(/\s+/).filter(function (w) { return w.length > 4 && !_SKIP[w]; });
    }
    function _nameScore(a, b) {
      const wa = _keyWords(a), wb = _keyWords(b);
      let sc = 0;
      for (let _k = 0; _k < wa.length; _k++) { for (let _l = 0; _l < wb.length; _l++) { if (wa[_k] === wb[_l] || (wa[_k].length > 5 && wb[_l].indexOf(wa[_k]) >= 0) || (wb[_l].length > 5 && wa[_k].indexOf(wb[_l]) >= 0)) sc++; } }
      return sc;
    }
    if (_dirList.length === 1) {
      _matchedAom = _dirList[0];
    } else if (_dirList.length > 1) {
      const _lu = cp_val && cp_val.length === 5 ? lookupAOM(cp_val) : null;
      if (_lu && _lu.name) {
        let _best = 0, _bestIdx = -1;
        for (let _j = 0; _j < _dirList.length; _j++) {
          const _sc = _nameScore(_lu.name, _dirList[_j].nom);
          if (_sc > _best) { _best = _sc; _bestIdx = _j; }
        }
        if (_best >= 1) _matchedAom = _dirList[_bestIdx];
      }
    }
  }
  // Construit le bloc AOM enrichi
  let _aomBloc = "";
  if (_matchedAom || _dirList.length > 0) {
    const _aomToShow = _matchedAom || (_dirList.length === 1 ? _dirList[0] : null);
    let _aomLinks = "";
    if (_aomToShow) {
      // AOM unique identifiée : afficher les aides spécifiques
      const _badges = [];
      if (_aomToShow.pdme_online) _badges.push("📋 PDME en ligne");
      if (_aomToShow.aide_velo) _badges.push("🚲 Aide vélo");
      if (_aomToShow.aide_tc) _badges.push("🚌 Tarif TC entreprise");
      if (_aomToShow.aide_cov) _badges.push("🤝 Aide covoiturage");
      const _badgeStr = _badges.length > 0 ? "<div style='font-size:.7rem;color:#555;margin:4px 0 6px'>" + _badges.join(" · ") + "</div>" : "";
      _aomLinks = (_aomToShow.site ? "<a href='" + _aomToShow.site + "' target='_blank' class='aom-lnk-local'>🏛️ " + _aomToShow.nom + "</a>" : "<span class='aom-lnk-local' style='opacity:.7'>🏛️ " + _aomToShow.nom + "</span>")
        + (_aomToShow.lien_velo ? "<a href='" + _aomToShow.lien_velo + "' target='_blank' class='aom-lnk-local'>🚲 Location VAE</a>" : "")
        + (_aomToShow.lien_cov ? "<a href='" + _aomToShow.lien_cov + "' target='_blank' class='aom-lnk-local'>🤝 Plateforme covoit</a>" : "");
      _aomBloc = "<div class='aom-local-wrap' style='margin-top:8px'><div class='aom-local-label'>📋 Votre AOM : " + _aomToShow.nom + "</div>"
        + _badgeStr
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>" + _aomLinks
        + "<a href='https://dispositifs-mobilite.netlify.app/' target='_blank' class='aom-lnk'>🗺️ Annuaire 1kmàpied</a>"
        + "</div></div>";
    } else {
      // Plusieurs AOM dans le département, pas de match précis — liste toutes
      _aomLinks = _dirList.map(function (a) { return a.site ? "<a href='" + a.site + "' target='_blank' class='aom-lnk-local'>🏛️ " + a.nom + "</a>" : "<span class='aom-lnk-local' style='opacity:.7'>🏛️ " + a.nom + "</span>"; }).join("");
      _aomBloc = "<div class='aom-local-wrap' style='margin-top:8px'><div class='aom-local-label'>📋 AOM de votre département</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>" + _aomLinks
        + "<a href='https://dispositifs-mobilite.netlify.app/' target='_blank' class='aom-lnk'>🗺️ Annuaire 1kmàpied</a>"
        + "</div></div>";
    }
  }
  // Secteurs sans télétravail possible : industrie, logistique, agriculture, BTP, santé, hôtellerie-restauration
  const estPresentiel = SECTEURS_PRESENTIEL.indexOf(secteur || "") >= 0;
  const pm_velo_v = state.pm_velo;
  const fmd_actif = state.fmd_mt > 0;

  const axes = [];

  // ── AXE VELO FORT : part modale vélo déjà ≥ 15% → plan vélo accentué ──────
  if (pm_velo_v >= 15) {
    let veloFortDetail = "<p style='margin-bottom:8px'><strong>" + pm_velo_v.toFixed(0) + " % de vos salariés viennent déjà à vélo</strong> : c'est un signal fort. Il est temps de passer à un plan vélo accentué et d'en faire un marqueur de votre culture d'entreprise.</p>";
    veloFortDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Exemplarité de l'équipe dirigeante</strong> : dirigeants et managers à vélo, communication interne sur leurs trajets — l'effet d'entraînement est immédiat sur les équipes</li>"
      + "<li><strong>Label Employeur pro-Vélo (FUB)</strong> : audit, plan d'action, reconnaissance externe — différenciateur RH puissant pour le recrutement et la fidélisation</li>"
      + "<li><strong>Vélo de fonction</strong> : un vélo affecté à un collaborateur, pour ses trajets domicile-travail et ses déplacements pro. Peut ne rien coûter à l'employeur via la <a href='https://2raventure.com/2026/03/06/combien-coute-vraiment-un-velo-pour-aller-travailler/' target='_blank' style='color:var(--v)'>conversion salariale</a> : le salarié renonce à une partie de sa rémunération brute, neutre pour l'employeur.</li>"
      + (fmd_actif ? "" : "<li><strong>Forfait Mobilités Durables (FMD)</strong> : non encore activé dans votre structure — fort potentiel sur une base vélo déjà élevée</li>")
      + "</ul>";
    veloFortDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://app.notion.com/p/Tous-Biclou-2071d74b98228231939f8134b6e42bc4' target='_blank' class='aom-lnk-local'>🚴 Kit Tous à Biclou</a>"
        + "<a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' class='aom-lnk-local'>Kit de com’ employeur</a>"
        + "</div></div>"
        : paris ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Paris</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://www.veligo-location.fr/professionnels/comment-s-abonnner' target='_blank' class='aom-lnk-local'>🚲 Véligo Location — VAE longue durée</a>"
          + "<a href='https://www.paris.fr/pages/lutte-contre-la-pollution-les-aides-a-la-mobilite-5373' target='_blank' class='aom-lnk-local'>💶 Aides écomobilité Ville de Paris</a>"
          + "</div></div>"
          : idf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Île-de-France</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://www.veligo-location.fr/professionnels/comment-s-abonnner' target='_blank' class='aom-lnk-local'>🚲 Véligo Location — VAE longue durée</a>"
            + "</div></div>"
            : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE longue durée</a>"
              + "</div></div>"
              : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://fougeres-agglo.bzh/mobilites-transports/velo/experimentation-velo-en-entreprise/' target='_blank' class='aom-lnk-local'>🚲 Prêt vélos — Fougères Agglomération</a>"
                + "<a href='https://www.velos-surf.fr/' target='_blank' class='aom-lnk-local'>🚲 Les vélos SURF — location VAE</a>"
                + "</div></div>"
                : bretagne ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bretagne</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE</a>"
                  + "</div></div>"
                  : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
                    + "</div></div>"

                    : marseille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Aix-Marseille</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée (PACA)</a>"
                      + "</div></div>"
                      : paca ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales PACA</div>"
                        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                        + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                        + "</div></div>"
                        : "");
    axes.push({ impact: (C.c_abs_mob || 0) * 0.15 + (C.c_park || 0) * 0.1, ico: "🚲", titre: "Plan vélo accentué : passez à la vitesse supérieure", contenu: veloFortDetail, couleur: "#e0f7e9", bordure: "#1b5e20" });
  }

  // ── AXE 1 : Distance courte (≤ 12 km) → plan vélo prioritaire ───────────────
  if (dist_val <= DIST_VELO && pm_velo_v < 15) {
    let veloDetail = "<p style='margin-bottom:8px'>Vos salariés parcourent <strong>" + dist_val + " km de distance domicile / travail</strong> en moyenne. Cette distance est <strong>idéale pour le vélo</strong> : c'est le levier le plus rentable à court terme, sans dépendance à un opérateur extérieur.</p>";
    veloDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Plan vélo entreprise</strong> : facilitez les trajets domicile-travail de moins de " + DIST_COURT + " km et les déplacements professionnels à vélo — stationnement sécurisé, local vélos" + (fmd_actif ? "" : ", Forfait Mobilités Durables (FMD) jusqu'à 600 €/an exonéré de charges ; obligatoire dans la FP d'État et hospitalière, facultatif dans le privé") + ", ateliers d'entretien</li>"
      + "<li><strong>Vélo de fonction</strong> : un vélo affecté à un collaborateur pour ses trajets et déplacements pro. Peut ne rien coûter à l'employeur via la <a href='https://2raventure.com/2026/03/06/combien-coute-vraiment-un-velo-pour-aller-travailler/' target='_blank' style='color:var(--v)'>conversion salariale</a></li>"
      + "<li><strong>Label Employeur pro-Vélo</strong> (FUB) : reconnaissance externe, recrutement différenciant, kit de communication clé en main</li>"
      + "</ul>";
    veloDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://app.notion.com/p/Tous-Biclou-2071d74b98228231939f8134b6e42bc4' target='_blank' class='aom-lnk-local'>🚴 Kit Tous à Biclou</a>"
        + "<a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' class='aom-lnk-local'>Kit de com’ employeur</a>"
        + "</div></div>"
        : paris ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Paris</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://www.veligo-location.fr/professionnels/comment-s-abonnner' target='_blank' class='aom-lnk-local'>🚲 Véligo Location — VAE longue durée</a>"
          + "<a href='https://www.paris.fr/pages/lutte-contre-la-pollution-les-aides-a-la-mobilite-5373' target='_blank' class='aom-lnk-local'>💶 Aides écomobilité Ville de Paris</a>"
          + "</div></div>"
          : idf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Île-de-France</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://www.veligo-location.fr/professionnels/comment-s-abonnner' target='_blank' class='aom-lnk-local'>🚲 Véligo Location — VAE longue durée</a>"
            + "</div></div>"
            : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE longue durée</a>"
              + "</div></div>"
              : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://fougeres-agglo.bzh/mobilites-transports/velo/experimentation-velo-en-entreprise/' target='_blank' class='aom-lnk-local'>🚲 Prêt vélos — Fougères Agglomération</a>"
                + "<a href='https://www.velos-surf.fr/' target='_blank' class='aom-lnk-local'>🚲 Les vélos SURF — location VAE</a>"
                + "</div></div>"
                : bretagne ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bretagne</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE</a>"
                  + "</div></div>"
                  : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
                    + "</div></div>"

                    : marseille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Aix-Marseille</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée (PACA)</a>"
                      + "</div></div>"
                      : paca ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales PACA</div>"
                        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                        + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                        + "</div></div>"
                        : "");
    axes.push({ impact: (C.c_abs_mob || 0) * 0.1 + (C.c_park || 0) * 0.08, ico: "🚲", titre: "Plan vélo : un levier efficace et économique", contenu: veloDetail, couleur: "#e8f5e9", bordure: "#2e7d32" });
  }

  // ── AXE AUTOPARTAGE : flotte d’entreprise + distances courtes + tertiaire ───────
  if (nb_veh > 0 && dist_val <= DIST_VELO && SECTEURS_PRESENTIEL.indexOf(secteur || "") < 0) {
    let autoDetail = "<p style='margin-bottom:8px'>Votre entreprise dispose de <strong>" + nb_veh + " véhicule" + (nb_veh > 1 ? "s" : "") + " de société</strong> utilisés. Vos salariés parcourent <strong>" + dist_val + " km de distance domicile / travail</strong>. Pour un secteur tertiaire, l’<strong>autopartage</strong> peut remplacer avantageusement une partie de la flotte : moins de charges fixes, moins de stationnement, meilleure traçabilité.</p>";
    autoDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Autopartage en pool interne</strong> : mutualiser les véhicules existants grâce à une application de réservation, réduire le nombre de véhicules nécessaires et les coûts associés</li>"
      + "<li><strong>Autopartage opérateur</strong> : adhérer à un réseau coopératif et n’avoir que les véhicules vraiment utilisés</li>"
      + "<li><strong>Combo vélo + autopartage</strong> : vélo pour les trajets domicile–travail, véhicule partagé pour les déplacements pro — souvent moins coûteux qu’un véhicule de fonction</li>"
      + "</ul>";
    autoDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + "<a href='https://www.citiz.coop/' target='_blank' class='aom-lnk'>🚗 Citiz — autopartage coopératif national</a>"
      + "</div>";
    axes.push({ impact: (C.c_fleet || 0) * 0.1, ico: "🚗", titre: "Flotte entreprise : l’autopartage comme alternative", contenu: autoDetail, couleur: "#fff8e1", bordure: "#f9a825" });
  }

  // ── AXE 1b : Distance intermédiaire (18–30 km) → transports en commun + covoiturage + vélo+train ──
  else if (dist_val > DIST_VELO && dist_val <= DIST_MOYEN) {
    let midDetail = "<p style='margin-bottom:8px'>À <strong>" + dist_val + " km</strong> en moyenne, misez sur la combinaison transports en commun + covoiturage et l'intermodalité vélo + train pour les salariés proches d'une gare.</p>";
    midDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + (gare_rb_val === "oui"
        ? "<li><strong>Vélo + train</strong> : combinez un stationnement vélo sécurisé à la gare avec le remboursement de l'abonnement transports en commun à " + rbt_tc + " % (taux de votre structure, minimum légal : 50 %). Rappelez à vos salariés les itinéraires et horaires de train disponibles.</li>"
        : "<li><strong>Vélo + train</strong> : si une gare est accessible, combinez stationnement vélo sécurisé sur votre site avec le remboursement de l’abonnement transports en commun à " + rbt_tc + " % (taux de votre structure, minimum légal : 50 %). Rappelez à vos salariés les itinéraires et horaires de train disponibles.</li>")
      + "<li><strong>Covoiturage domicile-travail</strong> : encouragez les trajets entre collègues avec des places réservées au parking, des bonus covoitureurs, et rappel du nombre de collègues habitant à proximité</li>"
      + "<li><strong>Plan vélo entreprise</strong> : toujours pertinent pour les salariés proches (≤ " + DIST_COURT + " km) et pour tous les déplacements professionnels à vélo</li>"
      + "</ul>";
    midDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://www.passpasscovoiturage.fr/' target='_blank' class='aom-lnk-local'>🤝 PassPass Covoiturage HDF</a>"
        + "<a href='https://app.notion.com/p/Tous-Biclou-2071d74b98228231939f8134b6e42bc4' target='_blank' class='aom-lnk-local'>🚴 Kit Tous à Biclou</a>"
        + "<a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' class='aom-lnk-local'>Kit de com’ employeur</a>"
        + "</div></div>"
        : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit</a>"
          + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE</a>"
          + "</div></div>"
          : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit</a>"
            + "</div></div>"
            : bretagne ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bretagne</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit (Bretagne)</a>"
              + "</div></div>"
              : havre ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Le Havre</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://www.transports-lia.fr/fr/flexilia' target='_blank' class='aom-lnk-local'>🚌 FlexiLiA — transport à la demande ZI</a>"
                + "</div></div>"
                : simouv ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Valenciennois</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://www.simouv.fr/' target='_blank' class='aom-lnk-local'>🚌 Réseau Transvilles SIMOUV — gratuit</a>"
                  + "</div></div>"
                  : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
                    + "<a href='https://pro.naolib.fr/#decouvertepro' target='_blank' class='aom-lnk-local'>📋 Packs Mobilité Nantes Métropole</a>"
                    + "</div></div>"
                    : marseille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Aix-Marseille</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                      + "<a href='https://mobipro.ampmetropole.fr/' target='_blank' class='aom-lnk-local'>📋 Mobipro — accompagnement Plan de mobilité</a>"
                      + "</div></div>"
                      : paca ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales PACA</div>"
                        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                        + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                        + "</div></div>"
                        : "")
      + (!hdf && !cornouaille && !fougeres && !bretagne && !havre && !simouv && !nantes && !marseille && !paca ? "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' class='aom-lnk'>🤝 Employeurs Pro-Covoiturage ADEME</a>"
        + "</div>" : "");
    axes.push({ impact: (C.c_ik || 0) * 0.1 + (C.c_park || 0) * 0.08, ico: "🚆", titre: "Distance intermédiaire : vélo + train, transports en commun et covoiturage", contenu: midDetail, couleur: "#e8f5e9", bordure: "#388e3c" });
  }

  // ── AXE 2 : Distance longue (> 30 km) + bas salaires ────────────────────────
  if (dist_val > DIST_MOYEN && sal_moy <= SAL_BAS) {
    let covDetail = "<p style='margin-bottom:8px'>Avec <strong>" + dist_val + " km</strong> en moyenne et un salaire moyen de <strong>" + sal_moy.toLocaleString("fr-FR") + " € brut/mois</strong>, la mobilité pèse lourd dans le budget de vos salariés. Plusieurs leviers réduisent cette charge sans investissement lourd de votre part.</p>";
    covDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Covoiturage domicile-travail</strong> : encouragez les trajets entre collègues avec des places réservées, des bonus covoitureurs et le rappel du nombre de collègues habitant à proximité — plateforme <a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' style='color:var(--v)'>Employeurs Pro-Covoiturage ADEME</a></li>"
      + (gare_rb_val === "oui"
        ? "<li><strong>Vélo + train</strong> : une gare de rabattement est accessible — combinez stationnement vélo sécurisé sur votre site avec le remboursement de l’abonnement transports en commun à " + rbt_tc + " % (taux de votre structure, minimum légal : 50 %). Rappelez à vos salariés les itinéraires et horaires de train disponibles.</li>"
        : "")
      + "<li><strong>Leasing social véhicule électrique</strong> : informez vos salariés éligibles (revenus ≤ 23 400 €/an) — moins de 100 €/mois tout compris</li>"
      + "<li><strong>Garages solidaires</strong> (CareMakers, Manaara) : entretien à petit prix pour les salariés contraints à la voiture thermique</li>"
      + (isCambraisis ? "<li><strong>Solimob</strong> : location courte durée de voiture (y compris électrique et sans permis) — spécifiquement actif sur votre territoire <a href='https://solimob.fr/' target='_blank' style='color:var(--v)'>→ solimob.fr</a></li>" : "")
      + "</ul>";
    covDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://www.passpasscovoiturage.fr/' target='_blank' class='aom-lnk-local'>🤝 PassPass Covoiturage HDF</a>"
        + (isCambraisis ? "<a href='https://solimob.fr/' target='_blank' class='aom-lnk-local'>🚗 Solimob — Cambrésis</a>" : "")
        + "<a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' class='aom-lnk-local'>Kit de com’ employeur</a>"
        + "</div></div>"
        : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage régulier gratuit</a>"
          + "<a href='mailto:plateforme-mobilemploi@orange.fr' class='aom-lnk-local'>🗺️ Mobil'iD — plateforme mobilité Pays de Cornouaille</a>"
          + "</div></div>"
          : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage régulier gratuit</a>"
            + "</div></div>"
            : bretagne ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bretagne</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage régulier gratuit (Bretagne)</a>"
              + "</div></div>"
              : "")
      + (!hdf && !cornouaille && !fougeres && !bretagne ? "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' class='aom-lnk'>🤝 Employeurs Pro-Covoiturage ADEME</a>"
        + (gare_rb_val === "oui" ? "<a href='https://www.sncf-connect.com/' target='_blank' class='aom-lnk'>🚂 Abonnement train SNCF</a>" : "")
        + "</div>" : "");
    axes.push({ impact: (C.c_to_mob || 0) * 0.2 + (C.c_abs_mob || 0) * 0.1, ico: "🤝", titre: "Trajets longs + bas salaires : cap sur le covoiturage et les alternatives solidaires", contenu: covDetail, couleur: "#fff8e1", bordure: "#F08030" });
  }

  // ── AXE 3 : Distance longue (> 30 km) + hauts salaires ──────────────────────
  if (dist_val > DIST_MOYEN && sal_moy > SAL_HAUT) {
    let orgDetail = "<p style='margin-bottom:8px'>Les salariés parcourent en moyenne <strong>" + dist_val + " km</strong>. Sur un profil de salaires élevés, les leviers organisationnels ont un impact fort sur l'attractivité et la rétention, en plus de réduire les coûts de mobilité.</p>";
    orgDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>";
    if (!estPresentiel) {
      orgDetail += "<li><strong>Accord de télétravail</strong> : réduire les déplacements 1 à 2 jours/semaine réduit les coûts directs et renforce la marque employeur</li>";
    }
    orgDetail += "<li><strong>Semaine de 4 jours</strong> : réduction de 20 % des trajets domicile-travail, levier fort de qualité de vie et de fidélisation des talents"
      + (estPresentiel ? " — <em>particulièrement adapté aux secteurs en présentiel</em>" : "")
      + "</li>"
      + "<li><strong>Covoiturage organisé</strong> : encouragez les trajets entre collègues avec des places réservées, des bonus covoitureurs et le rappel du nombre de collègues habitant à proximité — plateforme <a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' style='color:var(--v)'>Employeurs Pro-Covoiturage ADEME</a></li>"
      + "</ul>";
    if (estPresentiel) {
      orgDetail += "<div style='font-size:.79rem;padding:7px 10px;background:rgba(21,101,192,.08);border-radius:6px;margin-bottom:8px;color:#1565c0'>ℹ️ Secteur en présentiel : le télétravail n'est pas applicable. La semaine de 4 jours et le covoiturage organisé restent des leviers puissants.</div>";
    }
    orgDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://www.passpasscovoiturage.fr/' target='_blank' class='aom-lnk-local'>🤝 PassPass Covoiturage HDF</a>"
        + "<a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' class='aom-lnk-local'>Kit de com’ employeur</a>"
        + "</div></div>"
        : bordeaux ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bordeaux</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://entreprendre.bordeaux-metropole.fr/accompagnement-plans-mobilite-employeurs' target='_blank' class='aom-lnk-local'>📋 Accompagnement Plan de mobilité — Bordeaux Métropole</a>"
          + "</div></div>"
          : lyon ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Lyon</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://mobilites.grandlyon.com/mobilite-durable-au-travail' target='_blank' class='aom-lnk-local'>📋 Agence des Mobilités Grand Lyon</a>"
            + "</div></div>"
            : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://pro.naolib.fr/#decouvertepro' target='_blank' class='aom-lnk-local'>📋 Packs Mobilité — Nantes Métropole</a>"
              + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
              + "</div></div>"
              : grenoble ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Grenoble</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://www.mobilites-m.fr/demarche-mpro' target='_blank' class='aom-lnk-local'>📋 Démarche M’PRO — accompagnement gratuit SMAG</a>"
                + "</div></div>"
                : idf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Île-de-France</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://www.iledefrance.fr/toutes-les-actualites/promobilite' target='_blank' class='aom-lnk-local'>📋 ProMobilité / MaMob — accompagnement gratuit IDF</a>"
                  + "</div></div>"
                  : marseille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Aix-Marseille</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://mobipro.ampmetropole.fr/' target='_blank' class='aom-lnk-local'>📋 Mobipro — accompagnement Plan de mobilité gratuit (Métropole AMP)</a>"
                    + "</div></div>"
                    : paca ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales PACA</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://mobipro.ampmetropole.fr/' target='_blank' class='aom-lnk-local'>📋 Mobipro — Plan de mobilité employeur</a>"
                      + "</div></div>"
                      : "")
      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + "<a href='https://www.francetravail.org/accueil/actualites/2023/la-semaine-de-4-jours-la-cle-de-lequilibre-entre-vie-personnelle-et-vie-professionnelle.html?type=article' target='_blank' class='aom-lnk'>📅 Semaine de 4 jours — France Travail</a>"
      + (!hdf && !bordeaux && !lyon && !nantes && !grenoble && !idf ? "<a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' class='aom-lnk'>🤝 Employeurs Pro-Covoiturage ADEME</a>"
        + "</div>" : "</div>");
    axes.push({ impact: (C.c_park || 0) * 0.15 + (C.c_to_mob || 0) * 0.1, ico: "📅", titre: "Trajets longs + salaires hauts : leviers organisationnels et covoiturage", contenu: orgDetail, couleur: "#e3f2fd", bordure: "#1565c0" });
  }

  // ── AXE 3b : Distance longue + salaires intermédiaires (2200–2800) ───────────
  if (dist_val > DIST_MOYEN && sal_moy > SAL_BAS && sal_moy <= SAL_HAUT) {
    let midSalDetail = "<p style='margin-bottom:8px'>À <strong>" + dist_val + " km</strong> avec un salaire moyen de <strong>" + sal_moy.toLocaleString("fr-FR") + " €/mois</strong>, le covoiturage est le levier le plus accessible. Le leasing social peut concerner une partie de l'effectif.</p>";
    midSalDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Covoiturage domicile-travail</strong> : encouragez les trajets entre collègues avec des places réservées, des bonus covoitureurs et le rappel du nombre de collègues habitant à proximité — plateforme <a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' style='color:var(--v)'>Employeurs Pro-Covoiturage ADEME</a></li>"
      + "<li><strong>Leasing social</strong> : pour les salariés éligibles (≤ 23 400 €/an)</li>"
      + (!estPresentiel ? "<li><strong>Accord de télétravail partiel</strong> : 1 jour/semaine réduit significativement les coûts de déplacement</li>" : "<li><strong>Semaine de 4 jours</strong> : réduction de 20 % des trajets sans changer l'organisation productive</li>")
      + "</ul>";
    midSalDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://www.passpasscovoiturage.fr/' target='_blank' class='aom-lnk-local'>🤝 PassPass Covoiturage HDF</a>"
        + "</div></div>"
        : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit</a>"
          + "<a href='https://www.coralie-velos.fr/' target='_blank' class='aom-lnk-local'>🚲 Coralie Vélos — location VAE</a>"
          + "</div></div>"
          : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit</a>"
            + "<a href='https://fougeres-agglo.bzh/mobilites-transports/velo/experimentation-velo-en-entreprise/' target='_blank' class='aom-lnk-local'>🚲 Prêt vélos — Fougères Agglomération</a>"
            + "</div></div>"
            : bretagne ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bretagne</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit (Bretagne)</a>"
              + "</div></div>"
              : simouv ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Valenciennois</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://www.simouv.fr/' target='_blank' class='aom-lnk-local'>🚌 Réseau Transvilles SIMOUV — gratuit</a>"
                + "</div></div>"
                : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
                  + "<a href='https://pro.naolib.fr/#decouvertepro' target='_blank' class='aom-lnk-local'>📋 Packs Mobilité Nantes Métropole</a>"
                  + "</div></div>"

                  : marseille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Aix-Marseille</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                    + "<a href='https://mobipro.ampmetropole.fr/' target='_blank' class='aom-lnk-local'>📋 Mobipro — accompagnement Plan de mobilité</a>"
                    + "</div></div>"
                    : paca ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales PACA</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://www.leveloplus.com/' target='_blank' class='aom-lnk-local'>🚲 Le Vélo+ — location longue durée</a>"
                      + "</div></div>"
                      : "")
      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (!hdf && !cornouaille && !fougeres && !bretagne && !simouv && !nantes && !havre && !marseille && !paca ? "<a href='https://employeursprocovoiturage.ademe.fr/strategie-covoiturage/' target='_blank' class='aom-lnk'>🤝 Employeurs Pro-Covoiturage ADEME</a>"
        + "</div>" : "</div>");
    axes.push({ impact: (C.c_ik || 0) * 0.1 + (C.c_to_mob || 0) * 0.1, ico: "🚗", titre: "Trajets longs : covoiturage et alternatives selon le profil de l'effectif", contenu: midSalDetail, couleur: "#fce4ec", bordure: "#c2185b" });
  }

  // ── AXE 4 : Absentéisme élevé + bas salaires ────────────────────────────────
  if (abs_tx >= ABS_ELEVE && sal_moy <= SAL_BAS) {
    let absDetail = "<p style='margin-bottom:8px'>Un absentéisme de <strong>" + abs_tx + " %</strong> combiné à des salaires bas (moy. " + sal_moy.toLocaleString("fr-FR") + " €/mois) est souvent le signe de <strong>difficultés de mobilité</strong> : pannes, coût de l'entretien, absence de permis ou de véhicule. Les dispositifs solidaires permettent un accompagnement individuel là où les incitations collectives ne suffisent pas.</p>";
    absDetail += "<ul style='margin:0 0 8px 16px;line-height:1.7;font-size:.82rem'>"
      + "<li><strong>Plateformes de mobilité inclusive</strong> : accompagnement individuel (diagnostic, formation, accès au permis, prêt de véhicule), disponibles sur de nombreux territoires</li>"
      + "<li><strong>Ateliers d'autoréparation vélo</strong> (Heureux Cyclages / FUB) : entretien gratuit ou à petit prix, dans un cadre convivial</li>"
      + (isCambraisis ? "<li><strong>Solimob</strong> (Cambraisis) : location courte durée, vélo à assistance électrique (VAE), voiture sans permis électrique pour les salariés en situation précaire <a href='https://solimob.fr/' target='_blank' style='color:var(--v)'>→ solimob.fr</a></li>" : "")
      + "</ul>";
    absDetail += "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + (hdf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales HDF</div>"
        + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
        + "<a href='https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/jai-un-projet-rh-ou-dorganisation-du-travail/' target='_blank' class='aom-lnk-local'>📋 Évolution RH et organisation — ADEME</a>"
        + (isCambraisis ? "<a href='https://solimob.fr/' target='_blank' class='aom-lnk-local'>🚗 Solimob — Cambrésis</a>" : "")
        + "</div></div>"
        : cornouaille ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Cornouaille</div>"
          + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
          + "<a href='mailto:plateforme-mobilemploi@orange.fr' class='aom-lnk-local'>🗺️ Mobil'iD — plateforme mobilité Pays de Cornouaille</a>"
          + "<a href='https://www.ouestgo.fr/' target='_blank' class='aom-lnk-local'>🤝 OuestGo — covoiturage gratuit</a>"
          + "</div></div>"
          : fougeres ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Fougères</div>"
            + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
            + "<a href='mailto:contact@mlf.bzh' class='aom-lnk-local'>🗺️ Plateforme mobilité — Mission Locale Fougères</a>"
            + "</div></div>"
            : bordeaux ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Bordeaux</div>"
              + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
              + "<a href='https://entreprendre.bordeaux-metropole.fr/accompagnement-plans-mobilite-employeurs' target='_blank' class='aom-lnk-local'>📋 Accompagnement RH mobilité — Bordeaux Métropole</a>"
              + "</div></div>"
              : lyon ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Lyon</div>"
                + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                + "<a href='https://mobilites.grandlyon.com/mobilite-durable-au-travail' target='_blank' class='aom-lnk-local'>📋 Agence des Mobilités Grand Lyon</a>"
                + "</div></div>"
                : nantes ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Nantes Métropole</div>"
                  + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                  + "<a href='https://pro.naolib.fr/#decouvertepro' target='_blank' class='aom-lnk-local'>📋 Packs Mobilité — Nantes Métropole</a>"
                  + "<a href='https://naolib.fr/fr/velos/velos-en-location-longue-duree' target='_blank' class='aom-lnk-local'>🚲 Naolib — location VAE longue durée</a>"
                  + "</div></div>"
                  : grenoble ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Grenoble</div>"
                    + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                    + "<a href='https://www.mobilites-m.fr/demarche-mpro' target='_blank' class='aom-lnk-local'>📋 Démarche M’PRO — accompagnement SMAG</a>"
                    + "</div></div>"
                    : idf ? "<div class='aom-local-wrap'><div class='aom-local-label'>📍 Ressources locales Île-de-France</div>"
                      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
                      + "<a href='https://www.iledefrance.fr/toutes-les-actualites/promobilite' target='_blank' class='aom-lnk-local'>📋 ProMobilité / MaMob — IDF</a>"
                      + "</div></div>"
                      : "")
      + "<div style='display:flex;flex-wrap:wrap;gap:6px'>"
      + "<a href='https://www.heureux-cyclage.org/les-ateliers-en-france.html' target='_blank' class='aom-lnk'>🔧 Ateliers Heureux Cyclages</a>"
      + "<a href='https://www.mobiliteinclusive.com/cartographie-des-plateformes/' target='_blank' class='aom-lnk'>🗺️ Carte plateformes mobilité inclusive</a>"
      + "</div>";
    axes.push({ impact: (C.c_abs_mob || 0) * 0.15, ico: "🫲", titre: "Absentéisme + précarité mobilité : miser sur l'accompagnement individuel", contenu: absDetail, couleur: "#f3e5f5", bordure: "#9c27b0" });
  }

  // ── AXE : Frais de déplacement élevés ───────────────────────────────────────
  if ((C.c_dep || 0) >= (C.grand || 1) * 0.15) {
    const depPct = Math.round((C.c_dep / C.grand) * 100);
    const depDetail = "Les frais de déplacements professionnels représentent <strong>" + depPct + "% de votre budget mobilité total</strong>. C'est un levier d'optimisation prioritaire."
      + "<ul style='margin:6px 0 0 14px;padding:0;font-size:.8rem'>"
      + "<li>Plafonnement des nuitées hôtel (100–130 €/nuit en région, 160 € à Paris)</li>"
      + "<li>Voyages en 2nde classe par défaut pour les trajets &lt; 2h30</li>"
      + "<li>Limitation des taxis/VTC — priorité aux transports en commun</li>"
      + "<li>Visioconférence systématique pour les réunions &lt; 2h de route</li>"
      + "<li>Carte logée ou outil de réservation centralisé</li>"
      + "</ul>";
    axes.push({ impact: (C.c_dep || 0) * 0.2, ico: "✈️", titre: "Politique de déplacements professionnels", contenu: depDetail, couleur: "#f3f0ff", bordure: "#7c3aed" });
  }

  // Tri par impact budgétaire décroissant
  axes.sort(function (a, b) { return (b.impact || 0) - (a.impact || 0); });

  // ── Encart kit de com' (toujours présent) ───────────────────────────────────
  // Plan de mobilité employeur obligatoire pour les +250 salariés
  const planMobBlock = nb_sal >= 250
    ? "<div style='margin-top:8px;padding:8px 12px;background:#FFF8E1;border-radius:8px;border:1px solid #F9A825;font-size:.79rem'>"
    + "📋 <strong>Plan de mobilité employeur</strong> : à partir d'une certaine taille, c'est l'outil idéal pour comprendre l'ensemble des impacts et dialoguer avec la collectivité."
    + " <a href='https://employeursprocovoiturage.ademe.fr/centre-de-ressources-mobilite-durable-employeur/mettre-en-place-un-plan-de-mobilite-employeur/' target='_blank' style='color:var(--v);font-weight:600'>→ Guide ADEME plan de mobilité</a>"
    + "</div>"
    : "";
  const kitBlock = "<div style='margin-top:10px;padding:8px 12px;background:#E8F5F4;border-radius:8px;border:1px solid var(--bd);font-size:.79rem'>"
    + "📦 <strong>Kit de com’ employeur clé en main</strong> : affiches, posts réseaux sociaux, messages internes — tout pour sensibiliser vos salariés sans partir de zéro."
    + " <a href='https://wind-rhodium-dc5.notion.site/Kit-mobilit-Employeur-des-outils-pratico-pratique-pour-sensibiliser-vos-salari-s-38b1d74b9822835eab7301dd00e820c8?pvs=74' target='_blank' style='color:var(--v);font-weight:600'>→ Accéder au kit (Notion)</a>"
    + "</div>";

  if (!axes.length) {
    return "<div style='background:var(--cr);border-radius:12px;border:1.5px solid var(--bd);padding:14px 16px;margin-bottom:12px'>"
      + "<div style='font-weight:700;color:var(--v);font-size:.88rem;margin-bottom:6px'>💡 Axes d’action personnalisés</div>"
      + "<p style='font-size:.82rem;color:#666;margin-bottom:8px'>Aucun signal fort identifié sur votre profil. Les leviers ci-dessous sont classés par potentiel d'économies estimé pour votre structure.</p>"
      + planMobBlock
      + kitBlock
      + "</div>";
  }

  let html = "<div style='background:var(--cr);border-radius:12px;border:2px solid var(--t);padding:16px;margin-bottom:14px;box-shadow:var(--sh)'>"
    + "<div style='font-weight:700;color:var(--v);font-size:.9rem;margin-bottom:12px;display:flex;align-items:center;gap:7px'><span style='background:var(--t);color:#fff;border-radius:50%;width:22px;height:22px;display:inline-flex;align-items:center;justify-content:center;font-size:.75rem;font-weight:800;flex-shrink:0'>!</span>Axes d’action prioritaires pour votre profil</div>";
  axes.forEach(function (ax) {
    html += "<div style='margin-bottom:12px;padding:12px 14px;background:" + ax.couleur + ";border-radius:10px;border-left:4px solid " + ax.bordure + "'>"
      + "<div style='font-weight:700;color:var(--v);font-size:.85rem;margin-bottom:7px'>" + ax.ico + " " + ax.titre + "</div>"
      + "<div style='font-size:.81rem;color:var(--tx)'>" + ax.contenu + "</div>"
      + "</div>";
  });
  html += _aomBloc + planMobBlock + kitBlock + "</div>";
  return html;
}
