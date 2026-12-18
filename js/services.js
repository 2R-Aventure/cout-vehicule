// ─── SERVICES EXTERNES ───────────────────────────────────────────────────────
// Brevo : envoi des coordonnées (étape 5, avec consentement)
// API self-hosted : snapshot complet du bilan (étape 6, silencieux)

import { BREVO, STORE } from "./config.js";
import { fv, normTel } from "./utils.js";
import { getVMTaux } from "./geo.js";
import { curV } from "./eco.js";
import { state } from "./state.js";

// ─── BREVO — envoi des coordonnées (étape 5) ──────────────────────────────────
let lastBrevoSig = "";
let brevoSending = false;

function brevoFormData() {
  const F = BREVO.F;
  const pairs = [
    [F.email, fv("c_email")],
    [F.prenom, fv("c_prenom")],
    [F.nom, fv("c_nom")],
    [F.tel, normTel(fv("c_tel"))],
    [F.structure, fv("c_struct")],
    [F.role, fv("c_role")],
    [F.cp, state.cp_val],
    [F.aom, state.cp_aom ? state.cp_aom.name : ""]
  ];
  const fd = new FormData();
  pairs.forEach((p) => { if (p[1]) fd.append(p[0], p[1]); });
  if (normTel(fv("c_tel"))) fd.append("SMS__COUNTRY_CODE", "+33");
  fd.append("email_address_check", "");
  fd.append("locale", "en");
  return fd;
}

function brevoToast(type, msg) {
  const t = document.getElementById("brevo_toast");
  if (!t) return;
  clearTimeout(t._timer);
  t.textContent = msg;
  t.className = "show " + type;
  t._timer = setTimeout(() => { t.className = ""; }, type === "err" ? 12000 : 6000);
}

function brevoErrMsg(errs) {
  const f = errs ? Object.keys(errs)[0] : "";
  const map = {
    EMAIL: "adresse email invalide",
    SMS: "numéro de téléphone invalide ou déjà associé à un autre contact",
    PRENOM: "prénom manquant",
    NOM: "nom manquant"
  };
  return map[f] || "données invalides";
}

export function sendBrevo(done) {
  done = done || (() => { });
  const aom = document.getElementById("cb_aom").checked;
  const nl = document.getElementById("cb_nl").checked;
  if (!aom && !nl) return done(true);
  const email = fv("c_email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    brevoToast("err", "Coordonnées non envoyées : renseignez un email valide ci-dessus.");
    return done(false);
  }
  const sig = email + "|" + aom + "|" + nl + "|" + fv("c_tel");
  if (sig === lastBrevoSig || !BREVO.URL) return done(true);
  if (brevoSending) return done(false);
  brevoSending = true;
  brevoToast("ok", "Envoi de vos coordonnées…");
  const fd = brevoFormData();
  if (aom) fd.append(BREVO.F.consentAom, "1");
  if (nl) fd.append(BREVO.F.consentNl, "1");
  const timer = setTimeout(() => {
    if (brevoSending) {
      brevoSending = false;
      brevoToast("err", "L'envoi de vos coordonnées a échoué : délai dépassé.");
      done(false);
    }
  }, 15000);
  try {
    fetch(BREVO.URL, { method: "POST", body: fd })
      .then((r) => r.json().catch(() => ({})))
      .then((res) => {
        clearTimeout(timer);
        brevoSending = false;
        if (res && res.success) {
          lastBrevoSig = sig;
          brevoToast("ok", "Vos coordonnées ont bien été envoyées.");
          done(true);
        } else {
          brevoToast("err", "L'envoi de vos coordonnées a échoué : " + brevoErrMsg(res && res.errors) + ".");
          done(false);
        }
      })
      .catch(() => {
        clearTimeout(timer);
        brevoSending = false;
        brevoToast("err", "L'envoi de vos coordonnées a échoué : vérifiez votre connexion.");
        done(false);
      });
  } catch (e) { clearTimeout(timer); brevoSending = false; done(false); }
}

// ─── STORE — snapshot complet (étapes 1–6) vers l'API self-hosted ─────────────
// Une ligne par envoi (append-only), à chaque arrivée sur le Bilan si le
// snapshot a changé. Les coordonnées (PII) ne sont incluses que si au
// moins un consentement de l'étape 5 est coché — sinon ligne anonyme.
// Silencieux : n'affiche rien et ne bloque jamais la navigation.

const storeSessionId = (window.crypto && crypto.randomUUID) ? crypto.randomUUID()
  : "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (c) => {
    const r = Math.random() * 16 | 0;
    return (c === "x" ? r : (r & 0x3 | 0x8)).toString(16);
  });
let lastStoreSig = "";
let storeSending = false;

function storePayload() {
  const consent = document.getElementById("cb_aom").checked || document.getElementById("cb_nl").checked;
  const eco = state.ECO_ITEMS.map((item) => {
    const v = curV(item);
    const s = item.saving(v);
    const c = item.cost(v);
    return { id: item.id, name: item.name, value: v, saving: Math.round(s), cost: Math.round(c), net: Math.round(s - c) };
  });
  return {
    session_id: storeSessionId,
    email: consent ? fv("c_email") || null : null,
    code_postal: state.cp_val || null,
    aom: state.cp_aom ? state.cp_aom.name : null,
    secteur: state.secteur,
    nb_sal: state.nb_sal,
    grand_total: Math.round(state.C.grand || 0),
    consent_aom: document.getElementById("cb_aom").checked,
    consent_nl: document.getElementById("cb_nl").checked,
    payload: {
      v: 1,
      ts: new Date().toISOString(),
      contact: consent ? {
        prenom: fv("c_prenom"), nom: fv("c_nom"), structure: fv("c_struct"),
        role: fv("c_role"), email: fv("c_email"), tel: fv("c_tel")
      } : null,
      geo: {
        code_postal: state.cp_val,
        ville: state.cp_aom ? state.cp_aom.ville : null,
        aom: state.cp_aom ? { name: state.cp_aom.name, vm: state.cp_aom.vm, lien: state.cp_aom.lien, fallback: state.cp_aom.fallback } : null
      },
      inputs: {
        nb_sal: state.nb_sal, sal_moy: state.sal_moy, secteur: state.secteur,
        pm_voit: state.pm_voit, pm_tc: state.pm_tc, pm_velo: state.pm_velo, pm_cov: state.pm_cov, pm_aut: state.pm_aut,
        dist_val: state.dist_val, gare_rb: state.gare_rb, tt_pct: state.tt_pct, tt_j: state.tt_j,
        nb_veh: state.nb_veh, km_an: state.km_an, pct_e: state.pct_e, pct_d: state.pct_d, pct_el: state.pct_el,
        nb_park: state.nb_park, type_park: state.type_park, loyer_park: state.loyer_park, park_proprio: state.park_proprio,
        park: state.park, velo_park: state.velo_park,
        rbt_tc: state.rbt_tc, abo_tc: state.abo_tc,
        pct_ik: state.pct_ik, km_ik: state.km_ik, tx_ik: state.tx_ik,
        fmd_mt: state.fmd_mt, fmd_adh: state.fmd_adh,
        prime_carb: state.prime_carb, prime_carb_adh: state.prime_carb_adh,
        dep_total: state.dep_total,
        to_tx: state.to_tx, to_mob: state.to_mob, abs_tx: state.abs_tx,
        vm_taux: getVMTaux()
      },
      results: state.C,
      eco: eco,
      meta: {
        ua: navigator.userAgent,
        lang: navigator.language,
        page: location.href,
        referrer: document.referrer || null
      }
    }
  };
}

export function sendStore() {
  if (!STORE.URL) return;
  const row = storePayload();
  const p = row.payload;
  const sig = storeSessionId + "|" + JSON.stringify([p.contact, p.geo, p.inputs, p.results, p.eco, p.meta]);
  if (sig === lastStoreSig || storeSending) return;
  storeSending = true;
  lastStoreSig = sig;
  setTimeout(() => { storeSending = false; }, 15000);
  fetch(STORE.URL + "/snapshots", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(row)
  }).catch((e) => { console.warn("CalMob store:", e); lastStoreSig = ""; })
    .then(() => { storeSending = false; });
}
