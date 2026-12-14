// ─── CalMob API — self-hosted (remplace Supabase) ─────────────────────────────
// - POST /snapshots            ingestion publique d'un snapshot (CORS restreint)
// - GET  /healthz              healthcheck
// - GET  /admin/*              backoffice + API exports (Basic Auth .env)
// - GET  /*                    front statique du repo (allowlist, monté ro)
//
// Aucune dépendance web — node:http + pg uniquement.

import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { timingSafeEqual } from "node:crypto";
import pg from "pg";

const {
  PORT = "3000",
  DATABASE_URL,               // sinon fallback sur les env PG* standard
  ADMIN_USER = "",
  ADMIN_PASSWORD = "",
  ALLOWED_ORIGINS = "",
  FRONT_DIR = "/srv/front"
} = process.env;

const ADMIN_DIR = fileURLToPath(new URL("./admin/", import.meta.url));
const ORIGINS = new Set(ALLOWED_ORIGINS.split(",").map((s) => s.trim()).filter(Boolean));
const MAX_BODY = 512 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const pool = new pg.Pool({ connectionString: DATABASE_URL, max: 5 });

// ─── Helpers réponse ──────────────────────────────────────────────────────────

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".pdf": "application/pdf",
  ".txt": "text/plain; charset=utf-8"
};

function send(res, status, body, headers = {}) {
  res.writeHead(status, headers).end(body);
}

function json(res, status, obj, headers = {}) {
  send(res, status, JSON.stringify(obj), { "Content-Type": "application/json; charset=utf-8", ...headers });
}

function corsHeaders(req) {
  const origin = req.headers.origin;
  if (!origin || !ORIGINS.has(origin)) return {};
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin"
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (c) => {
      size += c.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("body too large"), { status: 413 }));
        req.destroy();
      } else {
        chunks.push(c);
      }
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

// Fichier statique sous root — refuse tout ce qui sort de root ou n'est pas
// dans l'allowlist passée en `allowed(path)`.
async function serveFile(res, root, path, allowed) {
  const base = root.endsWith(sep) ? root.slice(0, -1) : root;
  const clean = normalize(decodeURIComponent(path));
  if (clean.includes("..") || !allowed(clean)) return send(res, 403, "forbidden", { "Content-Type": "text/plain" });
  const file = join(base, clean);
  if (!file.startsWith(base + sep)) return send(res, 403, "forbidden", { "Content-Type": "text/plain" });
  try {
    const content = await readFile(file);
    send(res, 200, content, { "Content-Type": MIME[extname(file)] || "application/octet-stream" });
  } catch {
    send(res, 404, "not found", { "Content-Type": "text/plain" });
  }
}

// ─── Auth backoffice (Basic Auth, identifiants dans .env) ─────────────────────

function checkAuth(req) {
  const m = (req.headers.authorization || "").match(/^Basic (.+)$/i);
  if (!m || !ADMIN_USER || !ADMIN_PASSWORD) return false;
  const got = Buffer.from(Buffer.from(m[1], "base64").toString("utf8"));
  const want = Buffer.from(`${ADMIN_USER}:${ADMIN_PASSWORD}`);
  return got.length === want.length && timingSafeEqual(got, want);
}

function requireAuth(req, res) {
  if (checkAuth(req)) return true;
  send(res, 401, "auth required", {
    "WWW-Authenticate": 'Basic realm="calmob"',
    "Content-Type": "text/plain; charset=utf-8"
  });
  return false;
}

// ─── Ingestion — POST /snapshots ──────────────────────────────────────────────

const str = (v, n = 500) => (v == null ? null : String(v).slice(0, n));
const int = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : Math.trunc(+v));
const num = (v) => (v == null || v === "" || !Number.isFinite(+v) ? null : +v);
const bool = (v) => (v == null ? null : !!v);

async function postSnapshot(req, res, headers) {
  const raw = await readBody(req);
  let row;
  try { row = JSON.parse(raw); } catch { return json(res, 400, { error: "invalid json" }, headers); }
  if (typeof row !== "object" || row === null || Array.isArray(row)) {
    return json(res, 400, { error: "expected a single object" }, headers);
  }
  if (typeof row.session_id !== "string" || !UUID_RE.test(row.session_id)) {
    return json(res, 400, { error: "session_id must be a uuid" }, headers);
  }
  if (typeof row.payload !== "object" || row.payload === null || Array.isArray(row.payload)) {
    return json(res, 400, { error: "payload must be an object" }, headers);
  }
  await pool.query(
    `insert into calmob_snapshots
       (session_id, email, code_postal, aom, secteur, nb_sal, grand_total, consent_aom, consent_nl, payload)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      row.session_id,
      str(row.email, 320),
      str(row.code_postal, 10),
      str(row.aom),
      str(row.secteur, 20),
      int(row.nb_sal),
      num(row.grand_total),
      bool(row.consent_aom),
      bool(row.consent_nl),
      JSON.stringify(row.payload)
    ]
  );
  send(res, 204, null, headers);
}

// ─── API backoffice — GET /admin/api/* ────────────────────────────────────────

const LIST_COLS = "id, session_id, created_at, email, code_postal, aom, secteur, nb_sal, grand_total, consent_aom, consent_nl";
const FULL_COLS = LIST_COLS + ", updated_at, payload";

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

// Filtres backoffice : ?aom=<nom exact>&month=YYYY-MM&consent=aom
// → { where, params } prêts à concaténer dans les requêtes list/export.
// Le mois est borné en heure de Paris (un snapshot 31/10 23:30 UTC = novembre).
function parseFilters(u) {
  const conds = [];
  const params = [];
  const aom = (u.searchParams.get("aom") || "").trim();
  if (aom) {
    params.push(aom.slice(0, 300));
    conds.push(`aom = $${params.length}`);
  }
  const month = u.searchParams.get("month") || "";
  if (MONTH_RE.test(month)) {
    params.push(`${month}-01`);
    conds.push(`created_at >= $${params.length}::timestamp at time zone 'Europe/Paris'`);
    conds.push(`created_at < ($${params.length}::timestamp + interval '1 month') at time zone 'Europe/Paris'`);
  }
  if (u.searchParams.get("consent") === "aom") conds.push("consent_aom is true");
  return { where: conds.length ? " where " + conds.join(" and ") : "", params };
}

const latestQuery = (cols, where = "") =>
  `select * from (select distinct on (session_id) ${cols} from calmob_snapshots${where}
   order by session_id, created_at desc) t order by created_at desc`;

async function listSnapshots(u) {
  const latest = u.searchParams.get("latest") === "1";
  const { where, params } = parseFilters(u);
  const limit = Math.min(parseInt(u.searchParams.get("limit") || "500", 10) || 500, 2000);
  const offset = Math.max(parseInt(u.searchParams.get("offset") || "0", 10) || 0, 0);
  const p = params.length;
  const sql = (latest ? latestQuery(LIST_COLS, where)
    : `select ${LIST_COLS} from calmob_snapshots${where} order by created_at desc`)
    + ` limit $${p + 1} offset $${p + 2}`;
  const countSql = (latest
    ? "select count(distinct session_id) as n from calmob_snapshots"
    : "select count(*) as n from calmob_snapshots") + where;
  const [rows, cnt] = await Promise.all([
    pool.query(sql, [...params, limit, offset]),
    pool.query(countSql, params)
  ]);
  return { count: +cnt.rows[0].n, rows: rows.rows };
}

async function exportRows(u) {
  const latest = u.searchParams.get("latest") === "1";
  const { where, params } = parseFilters(u);
  const sql = latest ? latestQuery(FULL_COLS, where)
    : `select ${FULL_COLS} from calmob_snapshots${where} order by created_at desc`;
  return (await pool.query(sql, params)).rows;
}

const csvCell = (v) => {
  if (v == null) return "";
  const s = v instanceof Date ? v.toISOString()
    : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

const CSV_BASE_COLS = ["id", "created_at", "updated_at", "session_id", "email", "code_postal", "aom", "secteur", "nb_sal", "grand_total", "consent_aom", "consent_nl"];

// Aplatit payload en colonnes "a.b.c" — objets imbriqués concaténés par ".",
// tableaux indexés par item.id quand présent (eco.sl_velo.net…), sinon par
// position. L'union des clés de toutes les lignes forme les colonnes.
function flatten(v, prefix, out) {
  if (v && typeof v === "object") {
    if (Array.isArray(v)) {
      v.forEach((item, i) => {
        const k = item && typeof item === "object" && item.id != null ? item.id : i;
        flatten(item, prefix ? `${prefix}.${k}` : String(k), out);
      });
    } else {
      for (const k of Object.keys(v)) flatten(v[k], prefix ? `${prefix}.${k}` : k, out);
    }
  } else if (v != null) {
    out[prefix] = v;
  }
}

const slug = (s) => s.normalize("NFD").replace(/\p{M}/gu, "")
  .toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

// Suffixe du nom de fichier d'export reflétant les filtres actifs :
// "-2026-11-bordeaux-metropole" — vide sans filtre.
function exportTag(u) {
  const parts = [];
  const month = u.searchParams.get("month") || "";
  const aom = (u.searchParams.get("aom") || "").trim();
  if (MONTH_RE.test(month)) parts.push(month);
  if (aom) parts.push(slug(aom).slice(0, 60));
  return parts.length ? "-" + parts.join("-") : "";
}

async function adminApi(req, res, u) {
  if (req.method !== "GET") return json(res, 405, { error: "method not allowed" });
  const p = u.pathname;
  if (p === "/admin/api/snapshots") {
    const id = u.searchParams.get("id");
    if (id != null) {
      const idN = parseInt(id, 10);
      if (!Number.isInteger(idN)) return json(res, 400, { error: "invalid id" });
      const r = await pool.query(`select ${FULL_COLS} from calmob_snapshots where id = $1`, [idN]);
      return r.rows.length ? json(res, 200, r.rows[0]) : json(res, 404, { error: "not found" });
    }
    return json(res, 200, await listSnapshots(u));
  }
  if (p === "/admin/api/filters") {
    const [aoms, months] = await Promise.all([
      pool.query("select distinct aom from calmob_snapshots where aom is not null order by 1"),
      pool.query(`select distinct to_char(created_at at time zone 'Europe/Paris', 'YYYY-MM') as m
                  from calmob_snapshots order by m desc`)
    ]);
    return json(res, 200, { aoms: aoms.rows.map((r) => r.aom), months: months.rows.map((r) => r.m) });
  }
  if (p === "/admin/api/export.json" || p === "/admin/api/export.csv") {
    const rows = await exportRows(u);
    const stamp = new Date().toISOString().slice(0, 10);
    const base = `calmob-snapshots${exportTag(u)}-${stamp}`;
    if (p.endsWith(".json")) {
      return send(res, 200, JSON.stringify(rows, null, 2), {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="${base}.json"`
      });
    }
    const flats = rows.map((r) => { const f = {}; flatten(r.payload, "", f); return f; });
    const paths = [...new Set(flats.flatMap((f) => Object.keys(f)))];
    const cols = [...CSV_BASE_COLS, ...paths];
    const lines = [
      cols.join(";"),
      ...rows.map((r, i) => [
        ...CSV_BASE_COLS.map((c) => csvCell(r[c])),
        ...paths.map((p) => csvCell(flats[i][p]))
      ].join(";"))
    ];
    return send(res, 200, "\uFEFF" + lines.join("\r\n"), {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${base}.csv"`
    });
  }
  return json(res, 404, { error: "not found" });
}

// ─── Front statique — allowlist stricte ───────────────────────────────────────

const FRONT_FILES = new Set(["/index.html", "/calculateur_mobilite_2raventure.html"]);
const FRONT_DIRS = ["/assets/", "/data/", "/js/"];

const frontAllowed = (p) => FRONT_FILES.has(p) || FRONT_DIRS.some((d) => p.startsWith(d));

const ADMIN_FILES = new Set(["/index.html", "/admin.js", "/admin.css"]);

// ─── Router ───────────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  const u = new URL(req.url, "http://internal");
  const p = u.pathname;
  try {
    if (p === "/healthz") return send(res, 200, "ok", { "Content-Type": "text/plain" });

    if (p === "/snapshots") {
      const ch = corsHeaders(req);
      if (req.method === "OPTIONS") return send(res, 204, null, ch);
      if (req.method !== "POST") return json(res, 405, { error: "method not allowed" }, ch);
      return await postSnapshot(req, res, ch);
    }

    if (p === "/admin" || p.startsWith("/admin/")) {
      if (!requireAuth(req, res)) return;
      if (p === "/admin") {
        return send(res, 302, null, { Location: "/admin/" });
      }
      if (p.startsWith("/admin/api/")) return await adminApi(req, res, u);
      if (req.method !== "GET" && req.method !== "HEAD") return send(res, 405, "method not allowed", { "Content-Type": "text/plain" });
      const sub = p === "/admin/" ? "/index.html" : p.slice("/admin".length);
      return await serveFile(res, ADMIN_DIR, sub, (f) => ADMIN_FILES.has(f));
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      return send(res, 405, "method not allowed", { "Content-Type": "text/plain" });
    }
    return await serveFile(res, FRONT_DIR, p === "/" ? "/index.html" : p, frontAllowed);
  } catch (e) {
    if (e && e.status === 413) return send(res, 413, "body too large", { "Content-Type": "text/plain" });
    console.error(req.method, p, e);
    return json(res, 500, { error: "internal error" });
  }
});

server.listen(+PORT, () => console.log(`calmob-api listening on :${PORT}`));

process.on("SIGTERM", () => {
  server.close(() => pool.end(() => process.exit(0)));
  setTimeout(() => process.exit(0), 5000).unref();
});
