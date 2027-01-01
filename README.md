# CalMob — Calculateur Mobilité Employeur (2R Aventure)

Static web app (vanilla JS + ES modules, no build step) for simulating and
comparing employer mobility costs in France. A 7-step wizard (Accueil →
Structure → Déplacements → Flotte & Budget → RH → Contact → Bilan) produces
an employer mobility assessment: estimated mobility costs, a savings action
plan, and regulatory obligations (PDME).

Deployed on delos (self-hosted): <https://cout-vehicule.abc-lab.dev/>
(frozen legacy copy on GitHub Pages: <https://2raventure.github.io/cout-vehicule/>)

## Structure

```
index.html          markup only — 7 wizard screens + bilan tabs
assets/
  css/main.css      styles (brand: dark teal #004A4F / teal #3ECDC5, Asap)
  img/              images
  favicon.svg
data/               reference datasets loaded at startup (fetch)
  aom.json          autorités organisatrices de mobilité (BANATIC)
  cp.json           code postal → [indice AOM, ville, taux VM?]
  dept.json         département → indice AOM (fallback)
  aomdir.json       annuaire AOM détaillé (dispositifs locaux)
  tc.json           réseaux de transport en commun par département
js/                 ES modules (loaded by index.html via js/main.js)
  config.js         BREVO / STORE / constants
  state.js          shared mutable state
  data.js           dataset loading
  utils.js          fmt / field helpers
  geo.js            régions, lookupAOM, getVMTaux, isSIMOUV, getAOMDirEntry
  inputs.js         handlers des champs (étapes 1–4)
  calc.js           moteur de calcul
  render.js         rendus DOM (KPI, obligations, ressources, FAQ)
  eco.js            plan d'action (leviers, économies)
  services.js       Brevo (étape 5) + snapshot store (étape 6)
  nav.js            stepper, onglets, accordéons
  pdf.js            export PDF du bilan
  main.js           bootstrap : loadData → bindings → init
test/               smoke tests (node --test + jsdom, dev only)
backend/            stack self-hosted (delos) — voir backend/README.md
  server.js         API node:http : ingestion /snapshots + backoffice /admin
  admin/            backoffice statique (Basic Auth, export CSV/JSON)
  db/init.sql       DDL calmob_snapshots (init du cluster postgres)
compose.yml         stack docker : postgres + api (Traefik labels)
.env.example        template des secrets (POSTGRES_PASSWORD, ADMIN_*)
```

## Dev

Requires any static HTTP server (ES modules + fetch don't work over `file://`):

```bash
npm run dev          # npx serve .
# ou : python3 -m http.server 8000
```

Then open <http://localhost:3000> (or :8000).

Tests (dev-only dependencies) :

```bash
npm install          # once — installs jsdom
npm test             # node --test test/*.test.mjs
```

## Release flow

- Daily work happens on **`develop`** (or feature branches merged into it).
- Merging `develop` → **`main`** triggers `.github/workflows/release.yml`:
  smoke tests → tag `vYYYY.MM.DD` (+ GitHub Release with auto notes) →
  SSH deploy on delos (`git pull && docker compose up -d --build` in
  `~/containers/cout-vehicule`).
- `.github/workflows/ci.yml` runs the same smoke tests on pushes to
  `develop` and on pull requests.
- **Prerequisite**: `DELOS_SSH_KEY` repo secret — ed25519 private key whose
  public key is in `~alex/.ssh/authorized_keys` on delos (sshd :2001).
- See [backend/README.md](backend/README.md) for the stack itself.

## Integrations

- **Brevo capture** (step 5): contact info is POSTed to a Brevo
  subscription-form endpoint (`BREVO` in `js/config.js`) when at least one
  consent box is checked; `CONSENT_AOM` / `CONSENT_NL` flag attributes
  record which. Unchecked boxes or invalid email = nothing sent.
- **Snapshot store** (step 6): on reaching the Bilan step, a full session
  snapshot (all inputs, computed results, action-plan selections) is
  appended to the self-hosted store (`STORE` in `js/config.js` →
  `POST https://api.cout-vehicule.abc-lab.dev/snapshots`). Contact fields
  (PII) are only included when at least one consent box is checked;
  otherwise the row is anonymous. Silent, never blocks navigation.
- Content is in French; cost figures are in EUR with `fr-FR` formatting.

## Data store (self-hosted Postgres on delos)

Every session that reaches the Bilan step is stored in `calmob_snapshots` —
a cold store for later analysis (SQL, exports, BI tools). Rows are
**append-only**: one row per send, `session_id` groups snapshots from the
same browser session (take the latest `created_at` per session for the
current state). Identical repeat visits are deduplicated client-side.
Contact fields (`payload.contact`, `email` column) are only populated when
at least one step-5 consent box is checked — `consent_aom`/`consent_nl`
flag which.

Row shape: a few queryable columns (`email`, `code_postal`, `aom`,
`secteur`, `nb_sal`, `grand_total`, `consent_*`, timestamps) plus a
`payload` jsonb column holding the complete snapshot — `contact`, `geo`,
`inputs`, `results`, `eco`, `meta`. DDL: [`backend/db/init.sql`](backend/db/init.sql).

### Backoffice

`https://cout-vehicule.abc-lab.dev/admin` — Basic Auth (credentials in the
stack `.env` on delos). Snapshot list (option "latest per session"),
per-row JSON detail, CSV/JSON export (`;`-delimited CSV with UTF-8 BOM,
Excel-FR friendly; the `payload` JSON is exploded into one column per
field — dot paths like `inputs.nb_sal`, `results.grand`, `contact.email`,
`eco.sl_velo.net`). List and exports can be filtered by **AOM** (exact
name), **month** (`YYYY-MM`, Europe/Paris boundaries) and **consent**
(`consent=aom` → only `consent_aom` rows) — e.g.
`/admin/api/export.csv?aom=Bordeaux+Métropole&month=2026-11&consent=aom`.
Filters mirror to the page URL (`/admin/?aom=…&month=…`) for bookmarkable
per-AOM monthly exports, and the export filename embeds them
(`calmob-snapshots-2026-11-bordeaux-metropole-<date>.csv`).

### Setup (delos)

See [backend/README.md](backend/README.md): checkout at
`~/containers/cout-vehicule` on `main`, `.env` from `.env.example`,
`docker compose up -d --build`. Includes the Supabase → Postgres
migration procedure.

### Security notes

- `POST /snapshots` is publicly writable (same exposure as the former
  Supabase publishable endpoint): junk inserts are possible, mitigated by
  a 512 KB body cap and minimal validation. Rows can't be read back or
  altered — reads go through `/admin/api/*` behind Basic Auth only.
- No key is embedded in the widget anymore.

### Querying

```sql
-- latest snapshots with key figures
select created_at, email, code_postal, aom, secteur, nb_sal, grand_total
from public.calmob_snapshots
order by created_at desc;

-- latest snapshot per session
select distinct on (session_id) *
from public.calmob_snapshots
order by session_id, created_at desc;

-- anything else lives in payload, e.g. average fleet size
select avg((payload->'inputs'->>'nb_veh')::numeric)
from public.calmob_snapshots;
```

### Manual test

```bash
curl -X POST "https://api.cout-vehicule.abc-lab.dev/snapshots" \
  -H "Content-Type: application/json" \
  -d '{"session_id": "'"$(uuidgen)"'", "consent_aom": true, "payload": {"v":1}}'
# → 204. Reads require /admin/* Basic Auth.
```

## Embed

To embed the widget in a page (e.g. WordPress), iframe the deployed URL and
size the frame to at least ~700px wide.
