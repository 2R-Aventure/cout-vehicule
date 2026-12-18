// ─── DATA ────────────────────────────────────────────────────────────────────
// Jeux de données de référence chargés depuis data/*.json au démarrage :
//   aom    — liste des autorités organisatrices de mobilité (BANATIC)
//   cp     — code postal → [indice AOM, ville, taux VM spécifique?]
//   dept   — département → indice AOM (fallback)
//   aomdir — annuaire détaillé des AOM (dispositifs locaux), par département
//   tc     — réseau de transport en commun par département (nom + site)
//   cprt   — code postal → nom d'AOM (complément du mapping cp → indice)

export const data = { aom: null, cp: null, dept: null, aomdir: null, tc: null, cprt: null };

export async function loadData() {
  const keys = Object.keys(data);
  const values = await Promise.all(keys.map(async (name) => {
    const r = await fetch("data/" + name + ".json");
    if (!r.ok) throw new Error("data/" + name + ".json : HTTP " + r.status);
    return r.json();
  }));
  keys.forEach((name, i) => { data[name] = values[i]; });
  return data;
}
