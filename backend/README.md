# CalMob backend — API d'ingestion + backoffice

Stack self-hosted sur **delos** qui remplace Supabase : `postgres` + un petit
service `node:http` (`server.js`, dépendance unique : `pg`). En production le
service tourne comme **binaire natif unique** compilé AOT (voir plus bas) —
le dev local reste du Node classique.

| Surface | URL | Accès |
| --- | --- | --- |
| Front calculateur | `https://cout-vehicule.abc-lab.dev/` | public |
| Ingestion snapshots | `POST https://api.cout-vehicule.abc-lab.dev/snapshots` | public, CORS restreint (`ALLOWED_ORIGINS`) |
| Backoffice | `https://cout-vehicule.abc-lab.dev/admin` | Basic Auth (`ADMIN_USER`/`ADMIN_PASSWORD`) |
| Healthcheck | `GET /healthz` | public |

Le même processus sert les deux vhosts : les routes sont décidées par path,
Traefik route `Host(cout-vehicule.…)` et `Host(api.cout-vehicule.…)` vers :3000.

## Déploiement (delos)

Le repo est checkouté sous `~/containers/cout-vehicule` (branche `main`) :

```bash
cp .env.example .env        # renseigner les CHANGE_ME
chmod 600 .env
docker compose up -d --build
```

Mise à jour :

```bash
cd ~/containers/cout-vehicule
git pull
docker compose up -d --build   # --build nécessaire seulement si backend/ change
```

Le front statique est monté en lecture seule (`./:/srv/front`) — un `git pull`
le met à jour sans rebuild.

## Variables (.env)

- `POSTGRES_PASSWORD` — `openssl rand -hex 32`
- `ADMIN_USER` / `ADMIN_PASSWORD` — Basic Auth du backoffice
- `ALLOWED_ORIGINS` — origines autorisées à POST `/snapshots` (CSV)
- `DB_MEM_LIMIT` / `API_MEM_LIMIT` — overrides optionnels (défauts 256m / 128m)

## Migration depuis Supabase

1. Export de la table côté Supabase — dashboard *Table Editor → Export CSV*, ou :

   ```bash
   psql "$SUPABASE_DB_URL" -c "\copy public.calmob_snapshots to 'snapshots.csv' csv header"
   ```

2. Import dans le cluster self-hosted (schéma identique, `id`/`created_at`
   conservés) :

   ```bash
   docker compose exec -T db psql -U calmob -d calmob \
     -c "\copy calmob_snapshots from stdin csv header" < snapshots.csv
   # resynchroniser la séquence après import d'ids explicites
   docker compose exec -T db psql -U calmob -d calmob \
     -c "select setval('calmob_snapshots_id_seq', coalesce((select max(id) from calmob_snapshots), 1))"
   ```

3. Vérifier `select count(*) from calmob_snapshots;`, puis mettre à jour
   `STORE.URL` côté front (fait dans `js/config.js`) et décommissionner le
   projet Supabase quand tout est confirmé.

## Image Docker — binaire AOT (bun compile)

L'image finale ne contient **qu'un seul exécutable natif** : `server.js` +
`pg` + le backoffice `admin/` sont compilés en machine code par `bun compile`
(AOT, Bun 1.5) et le runtime est distroless — pas de Node, pas de Bun, pas
de `node_modules`, pas de shell, utilisateur nonroot.

- `admin/` est embarqué dans le système de fichiers virtuel du binaire
  (`--asset`) — les lectures relatives à `import.meta.url` fonctionnent
  telles quelles, zéro changement de code.
- Le front reste un montage runtime (`FRONT_DIR=/srv/front`) — les chemins
  fs absolus ne sont pas affectés par la compilation.
- Étage `deps` en Node véritable (`npm ci`) pour honorer exactement
  `package-lock.json` ; l'étage `oven/bun` ne fait que compiler.
- Pas de cross-compile AOT : le build à l'intérieur du conteneur cible
  automatiquement l'arch de delos.
- Mesuré sur le smoke test local : image 135 Mo vs 239 Mo, RAM au repos
  ~6 Mio vs ~17 Mio pour le même service sous Node 22.
- La CI builde l'image à chaque push — une cassure du compile (ex. bump
  de `pg`) échoue là, pas pendant le déploiement delos.

## Backups

Pas d'automatisation pour l'instant — dump manuel :

```bash
docker compose exec -T db pg_dump -U calmob calmob | gzip > calmob-$(date +%F).sql.gz
```

## Notes

- Backoffice API : `/admin/api/snapshots` (liste, `?latest=1`, `limit`,
  `offset`), `/admin/api/filters` (AOM et mois distincts pour les selects),
  `/admin/api/export.{csv,json}` — tous acceptent `aom`, `month=YYYY-MM`
  (bornes Europe/Paris) et `consent=aom`.
- `db/init.sql` ne s'exécute **qu'à la création** du cluster (`./db` vide) —
  pour le rejouer, dump → `mv db db.old` → `up -d` → restore.
- `postgres:18+` : le cluster vit dans `./db/<major>/docker` (montage
  `/var/lib/postgresql`) — un upgrade de majeure = dump/restore dans un
  nouveau `./db/<major>`, pas un changement de tag.
- `POST /snapshots` est public (même exposition que l'ancienne clé publishable,
  sans la clé). Validation minimale + cap 512 Ko côté serveur ; un middleware
  `ratelimit` Traefik peut être ajouté si nécessaire.
- Dev local sans Docker : `PGHOST/PGUSER/…` ou `DATABASE_URL` + `node server.js`,
  `FRONT_DIR=..` pour servir le front du repo.
