// ─── PDF EXPORT — BLOB URL APPROACH (bypasses iframe restriction) ────────────

import { fmt } from "./utils.js";
import { getVMTaux } from "./geo.js";
import { curV } from "./eco.js";
import { pctT, pctMS } from "./render.js";
import { state } from "./state.js";

export function doPrint() {
  const taux = getVMTaux();
  let ecoRows = "";
  state.ECO_ITEMS.forEach((item) => {
    const v = curV(item);
    const saving = item.saving(v);
    const cost = item.cost(v);
    const net = saving - cost;
    const sign = net >= 0 ? "+" : "";
    ecoRows += "<tr style='border-bottom:1px solid #eee'><td style='padding:6px 8px'>" + item.ico + " " + item.name + "</td><td style='padding:6px 8px;color:#2e7d32;font-weight:700'>+" + fmt(saving) + "</td><td style='padding:6px 8px;color:#F08030'>" + fmt(cost) + "</td><td style='padding:6px 8px;font-weight:700;color:" + (net >= 0 ? "#2e7d32" : "#E05252") + "'>" + sign + fmt(net) + "</td></tr>";
  });
  const d = state.C;
  const tautxt = taux ? taux.toFixed(2) + "% → " + fmt(d.c_vm) : "Non applicable";
  const html = "<!DOCTYPE html><html lang='fr'><head><meta charset='UTF-8'><title>Bilan Mobilité Employeur — 2R Aventure</title>" +
    "<style>body{font-family:Arial,sans-serif;font-size:12px;color:#333;padding:20px;max-width:900px;margin:0 auto}" +
    "h1{color:#004A4F;border-bottom:3px solid #3ECDC5;padding-bottom:8px;margin-bottom:16px}" +
    "h2{color:#004A4F;margin:18px 0 8px;font-size:14px;border-left:4px solid #3ECDC5;padding-left:10px}" +
    ".grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:10px 0}" +
    ".card{background:#f5f5f5;padding:10px 12px;border-radius:6px;border:1px solid #ddd}" +
    ".card-label{font-size:10px;color:#888;text-transform:uppercase}" +
    ".card-val{font-size:15px;font-weight:700;color:#004A4F;margin:3px 0}" +
    ".total-card{background:#004A4F;color:white}" +
    ".total-card .card-label{color:rgba(255,255,255,.7)}" +
    ".total-card .card-val{color:#3ECDC5;font-size:18px}" +
    "table{width:100%;border-collapse:collapse;margin:10px 0}" +
    "th{background:#004A4F;color:#fff;padding:8px;text-align:left;font-size:11px}" +
    "td{font-size:11px;vertical-align:top}" +
    ".oblig{background:#FFF3E0;border-left:4px solid #F08030;padding:8px 10px;margin:6px 0;font-size:11px}" +
    "footer{margin-top:20px;font-size:10px;color:#aaa;border-top:1px solid #eee;padding-top:10px}" +
    "@media print{button{display:none}}</style></head><body>" +
    "<h1>Bilan Mobilité Employeur — 2R Aventure</h1>" +
    "<p style='color:#888;font-size:11px'>Diagnostic réalisé avec le Calculateur Mobilité Employeur. Ratios de simplification — statistiques nationales 2024.</p>" +
    "<h2>Votre structure</h2>" +
    "<div class='grid'>" +
    "<div class='card'><div class='card-label'>Salariés</div><div class='card-val'>" + state.nb_sal + "</div></div>" +
    "<div class='card'><div class='card-label'>Salaire moyen brut</div><div class='card-val'>" + state.sal_moy.toLocaleString("fr-FR") + " €/mois</div></div>" +
    "<div class='card'><div class='card-label'>Code postal</div><div class='card-val'>" + (state.cp_val || "Non renseigné") + "</div></div>" +
    "<div class='card'><div class='card-label'>Autorité organisatrice</div><div class='card-val'>" + (state.cp_aom ? state.cp_aom.name : "Non détectée") + "</div></div>" +
    "<div class='card'><div class='card-label'>Flotte de véhicules</div><div class='card-val'>" + state.nb_veh + "</div></div>" +
    "<div class='card'><div class='card-label'>Places de parking</div><div class='card-val'>" + state.nb_park + "</div></div>" +
    "</div>" +
    "<h2>Coûts de mobilité estimés</h2>" +
    "<table><tr><th>Poste</th><th>Montant annuel</th><th>% du total</th></tr>" +
    "<tr><td>Flotte de véhicules</td><td>" + fmt(d.c_fleet) + "</td><td>" + pctT(d.c_fleet, d.grand) + "</td></tr>" +
    "<tr><td>Parking</td><td>" + fmt(d.c_park) + "</td><td>" + pctT(d.c_park, d.grand) + "</td></tr>" +
    "<tr><td>Transport en commun</td><td>" + fmt(d.c_tc) + "</td><td>" + pctT(d.c_tc, d.grand) + "</td></tr>" +
    "<tr><td>Forfait Mobilités Durables</td><td>" + fmt(d.c_fmd) + "</td><td>" + pctT(d.c_fmd, d.grand) + "</td></tr>" +
    "<tr><td>Versement mobilité</td><td>" + fmt(d.c_vm) + "</td><td>" + tautxt + "</td></tr>" +
    "<tr><td>Frais de déplacement (missions)</td><td>" + fmt(d.c_dep) + "</td><td>" + pctT(d.c_dep, d.grand) + "</td></tr>" +
    "<tr style='background:#e8f5f4'><td><strong>Total mobilité directe</strong></td><td><strong>" + fmt(d.c_mob) + "</strong></td><td>" + pctMS(d.c_mob) + " masse sal.</td></tr>" +
    "<tr><td>Turn-over lié à la mobilité</td><td>" + fmt(d.c_to_mob) + "</td><td>" + pctT(d.c_to_mob, d.grand) + "</td></tr>" +
    "<tr><td>Absentéisme lié à la mobilité</td><td>" + fmt(d.c_abs_mob) + "</td><td>" + pctT(d.c_abs_mob, d.grand) + "</td></tr>" +
    "<tr style='background:#e8f5f4'><td><strong>Total coûts ressources humaines</strong></td><td><strong>" + fmt(d.c_rh) + "</strong></td><td>" + pctMS(d.c_rh) + " masse sal.</td></tr>" +
    "<tr style='background:#004A4F;color:white'><td><strong>TOTAL ESTIMÉ</strong></td><td><strong style='color:#3ECDC5'>" + fmt(d.grand) + "</strong></td><td>" + (d.ms_an > 0 ? Math.round(d.grand / d.ms_an * 100) + "% masse sal." : "") + "</td></tr>" +
    "</table>" +
    "<h2>Plan d’actions — Potentiel d’économies</h2>" +
    "<table><tr><th>Levier</th><th style='color:#3ECDC5'>Économies</th><th>Coût</th><th>Solde net</th></tr>" + ecoRows + "</table>" +
    "<h2>Obligations réglementaires</h2>" +
    (state.nb_sal >= 11 ? "<div class='oblig'>ℹ️ <strong>Versement mobilité</strong> (dès 11 salariés) — " + tautxt + "</div>" : "") +
    (state.nb_sal >= 50 && state.secteur !== "pub" ? "<div class='oblig'>⚖️ <strong>Accord de mobilité</strong> (dès 50 salariés) — Négociations Annuelles Obligatoires</div>" : "") +
    (state.nb_veh >= 100 ? "<div class='oblig'>🟡 <strong>Verdissement de flotte</strong> (+100 véhicules) — 20% électriques en 2024, 40% en 2027</div>" : "") +
    "<footer>Généré par le Calculateur Mobilité Employeur — 2R Aventure · DGITM · CEREMA · 1kmàpied | 2raventure.com</footer>" +
    "<" + "script>window.onload=function(){setTimeout(function(){window.print();},400);}<" + "/script>" +
    "</body></html>";
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const w = window.open(url, "_blank");
  if (!w) alert("Autorisez les pop-ups pour ce site, puis réessayez.");
  setTimeout(() => { URL.revokeObjectURL(url); }, 10000);
}
