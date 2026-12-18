// ─── CONFIGURATION & CONSTANTES ──────────────────────────────────────────────

// BREVO — endpoint du formulaire d'inscription (sibforms)
// Formulaire Brevo "Calculateur mobilité" — les clés de F correspondent aux
// attributs name= des champs du formulaire généré par Brevo.
// consentAom/consentNl : attributs case à cocher (booleans) envoyés = "1"
// uniquement quand la case correspondante de l'étape 5 est cochée.
export const BREVO = {
  URL: "https://b6ddf32d.sibforms.com/serve/MUIFAGlr_IZrUIfCMAU5fkB0HYiV9V7MCA8uE6X5cq85fYBa8n39dH72uoTJP0UAQcmxEmeTf5VGV2lopITTN_-_VqP17M92cjEl89x2VqsTSGxyR7w_iLPvmjtgNAIl0Pl1yXuKX6Rq_OL3d-73gaDKCFiLRL74JMHEofHIilvg0W6FL-IF0Az9-2kEtisU9mjypKUQU5cYQF7P",
  F: {
    email: "EMAIL", prenom: "PRENOM", nom: "NOM", tel: "SMS",
    structure: "STRUCTURE", role: "ROLE", cp: "CODE_POSTAL", aom: "AOM",
    consentAom: "CONSENT_AOM", consentNl: "CONSENT_NL"
  }
};

// STORE — archivage du bilan via l'API self-hosted (étape 6)
// POST {URL}/snapshots — endpoint public, insertion seule (aucune lecture
// possible). Pas de clé à embarquer. Laisser vide pour désactiver l'envoi.
export const STORE = {
  URL: "https://api.cout-vehicule.abc-lab.dev"
};

// Vélo : moyenne pondérée arceaux couverts 80€ / abris 650€ / consignes 1200€ — cofinancement moyen 40%
// Déductibilité IS 25% si mise à disposition vélos salariés (bofip 10630)
// Sources voiture : ADETEC/FNAUT 2023, amort. 20 ans CRC 2002-10
export const PARK_COSTS = {
  none: { invest: 0, entretien: 0 },
  velo: { invest: 600, entretien: 40, cofin: 0.40, isded: 0.25 },
  surface: { invest: 4000, entretien: 60 },
  silo: { invest: 17000, entretien: 900 },
  souterrain: { invest: 30000, entretien: 1100 }
};

// Stationnement vélo — coûts par type de place (arceau / abri / box cargo)
export const VELO_COSTS = {
  arceau: { invest: 80, entretien: 5, amort: 20 },
  abri: { invest: 650, entretien: 35, amort: 20 },
  cargo: { invest: 1600, entretien: 60, amort: 20 }
};

// VMRR — Versement Mobilité Régional (régions ayant institué une cotisation
// additionnelle au versement mobilité). Format : [taux_pct, date_début, note]
export const VMRR_DATA = {
  "PACA": [0.08, "2026-01", "Réduit à 0.08% depuis jan. 2026 (était 0.15% depuis juil. 2025)"],
  "Occitanie": [0.15, "2025-11", "0.15% depuis nov. 2025 sur une partie du territoire"],
  "Centre-Val de Loire": [0.15, "2026-01", "0.15% depuis jan. 2026"],
  "Bourgogne-Franche-Comté": [0.15, "2026-01", "0.15% depuis jan. 2026"],
  "Bretagne": [0.08, "2026-01", "0.15% (réduit à 0.08% pour certaines CC) depuis jan. 2026"],
  "Nouvelle-Aquitaine": [0.15, "2026-01", "0.15% sur une partie du territoire depuis jan. 2026"]
};

export const DEPT_TO_VMRR_REGION = {
  "13": "PACA", "83": "PACA", "84": "PACA", "04": "PACA", "05": "PACA", "06": "PACA",
  "09": "Occitanie", "11": "Occitanie", "12": "Occitanie", "30": "Occitanie", "31": "Occitanie", "32": "Occitanie", "34": "Occitanie", "46": "Occitanie", "48": "Occitanie", "65": "Occitanie", "66": "Occitanie", "81": "Occitanie", "82": "Occitanie",
  "18": "Centre-Val de Loire", "28": "Centre-Val de Loire", "36": "Centre-Val de Loire", "37": "Centre-Val de Loire", "41": "Centre-Val de Loire", "45": "Centre-Val de Loire",
  "21": "Bourgogne-Franche-Comté", "25": "Bourgogne-Franche-Comté", "39": "Bourgogne-Franche-Comté", "58": "Bourgogne-Franche-Comté", "70": "Bourgogne-Franche-Comté", "71": "Bourgogne-Franche-Comté", "89": "Bourgogne-Franche-Comté", "90": "Bourgogne-Franche-Comté",
  "22": "Bretagne", "29": "Bretagne", "35": "Bretagne", "56": "Bretagne",
  "16": "Nouvelle-Aquitaine", "17": "Nouvelle-Aquitaine", "19": "Nouvelle-Aquitaine", "23": "Nouvelle-Aquitaine", "24": "Nouvelle-Aquitaine", "33": "Nouvelle-Aquitaine", "40": "Nouvelle-Aquitaine", "47": "Nouvelle-Aquitaine", "64": "Nouvelle-Aquitaine", "79": "Nouvelle-Aquitaine", "86": "Nouvelle-Aquitaine", "87": "Nouvelle-Aquitaine"
};

// Secteurs à forte présence physique (télétravail peu mobilisable)
export const SECTEURS_PRESENTIEL = ["industrie", "btp", "logistique", "agriculture", "hotellerie", "sante", "restauration", "med"];

// Seuils du moteur "Axes d'action ciblés" (bilan)
export const AXES = {
  SAL_BAS: 2200,   // salaire brut mensuel bas
  SAL_HAUT: 2800,  // salaire brut mensuel haut
  DIST_VELO: 12,   // km : vélo / VAE recommandé en dessous
  DIST_COURT: 15,  // km : vélo levier efficace (déplacements pro inclus)
  DIST_MOYEN: 30,  // km : zone intermédiaire TC + covoiturage
  ABS_ELEVE: 5     // % d'absentéisme élevé
};

// Régions → départements
export const HDF = { "02": 1, "59": 1, "60": 1, "62": 1, "80": 1 };
export const IDF_D = { "75": 1, "77": 1, "78": 1, "91": 1, "92": 1, "93": 1, "94": 1, "95": 1 };
export const PACA_D = { "04": 1, "05": 1, "06": 1, "13": 1, "83": 1, "84": 1 };

// Parts modales — clés des curseurs auto-rééquilibrés
export const MODAL_KEYS = ["voit", "tc", "velo", "cov", "aut"];

// Répartition de la flotte — clés des curseurs pct_* (essence/diesel/électrique)
export const FLEET_KEYS = ["e", "d", "el"];

// Progression (%) affichée par étape du wizard
export const STEP_PROGRESS = [0, 17, 28, 45, 62, 79, 100];
