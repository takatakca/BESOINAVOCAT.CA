import { toDatabase } from './db.mjs';
// Lot 91 : rapports de blocage du navigateur (Content-Security-Policy). Quand un navigateur refuse un script, un style
// ou une connexion qui n'est pas permis, il l'envoie ici. Cela révèle une extension qui injecte du code, une tentative
// d'attaque ou une page du portail cassée par un changement. Rien de personnel n'est gardé : pas d'adresse IP, pas de
// session, pas de paramètres d'adresse; seulement la règle, l'origine bloquée, le chemin de la page et un compteur.
const MAX_BYTES = 16 * 1024;
const MAX_ROWS = 500;
const PER_MINUTE = 120;
const KEYWORDS = new Set(['inline', 'eval', 'data', 'blob', 'self', 'wasm-eval', 'trusted-types-policy', 'trusted-types-sink']);

export async function readReportBody(req) {
  const length = req.headers['content-length'];
  if (length !== undefined && (!/^\d+$/u.test(length) || Number(length) > MAX_BYTES)) return null;
  if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') return null;
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BYTES) return null;
    chunks.push(chunk);
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); } catch { return null; }
}

function directiveOf(value) {
  const first = String(value || '').trim().split(/\s+/u)[0].toLowerCase();
  return /^[a-z-]{2,40}$/u.test(first) ? first : null;
}
function blockedOf(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (!raw) return 'inline';
  if (KEYWORDS.has(raw)) return raw;
  try {
    const url = new URL(raw);
    if (['http:', 'https:', 'ws:', 'wss:'].includes(url.protocol)) return url.origin.slice(0, 120);
    return url.protocol.replace(/:$/u, '').slice(0, 40) || 'autre';
  } catch { return /^[a-z-]{2,40}$/u.test(raw) ? raw : 'autre'; }
}
function pageOf(value) {
  try {
    const path = new URL(String(value || '')).pathname;
    return /^\/[A-Za-z0-9/_.-]{0,119}$/u.test(path) ? path : '/';
  } catch { return null; }
}

// Les deux formats des navigateurs : l'ancien { "csp-report": {...} } et l'API Reporting [{ type, body }].
export function parseReports(payload) {
  const items = Array.isArray(payload) ? payload.filter(r => r && r.type === 'csp-violation').map(r => r.body)
    : payload && typeof payload === 'object' && payload['csp-report'] ? [payload['csp-report']] : [];
  const out = [];
  for (const r of items.slice(0, 20)) {
    if (!r || typeof r !== 'object') continue;
    const directive = directiveOf(r.effectiveDirective ?? r['effective-directive'] ?? r['violated-directive']);
    const page = pageOf(r.documentURL ?? r['document-uri']);
    if (!directive || !page) continue;
    out.push({ directive, blocked: blockedOf(r.blockedURL ?? r['blocked-uri']), page });
  }
  return out;
}

export function createCspReports({ db, clock = Date.now }) {
  db = toDatabase(db);
  // DDL mis en file : l'adaptateur l'exécute avant la première requête (db.ready).
  db.exec(`
    CREATE TABLE IF NOT EXISTS csp_reports (
      directive TEXT NOT NULL, blocked TEXT NOT NULL, page TEXT NOT NULL,
      count INTEGER NOT NULL, firstSeen TEXT NOT NULL, lastSeen TEXT NOT NULL,
      PRIMARY KEY (directive, blocked, page)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS csp_reports_recent ON csp_reports(lastSeen);
  `);
  const sql = query => db.prepare(query);
  let windowStart = 0, used = 0;
  async function record(payload) {
    const at = clock();
    if (at - windowStart >= 60_000) { windowStart = at; used = 0; }
    const reports = parseReports(payload);
    let kept = 0;
    for (const r of reports) {
      if (used >= PER_MINUTE) break;
      used++; kept++;
      const iso = new Date(at).toISOString();
      // `count=count+1` seul est refusé par PostgreSQL (42702, « column reference "count" is ambiguous » : ligne
      // existante ou ligne proposée ?). Le nom de la table lève l'ambiguïté sur les deux moteurs. Constat du
      // 11 décembre 2026 : depuis la bascule PostgreSQL, ce rapport répondait 500 au lieu de 204.
      await sql(`INSERT INTO csp_reports (directive,blocked,page,count,firstSeen,lastSeen) VALUES (?,?,?,1,?,?)
        ON CONFLICT(directive,blocked,page) DO UPDATE SET count=csp_reports.count+1, lastSeen=excluded.lastSeen`).run(r.directive, r.blocked, r.page, iso, iso);
    }
    if (kept) await sql(`DELETE FROM csp_reports WHERE rowid IN (SELECT rowid FROM csp_reports ORDER BY lastSeen DESC LIMIT -1 OFFSET ${MAX_ROWS})`).run();
    return kept;
  }
  async function summary(days = 7) {
    const since = new Date(clock() - days * 86_400_000).toISOString();
    const rows = await sql('SELECT directive, blocked, page, count, firstSeen, lastSeen FROM csp_reports WHERE lastSeen>? ORDER BY count DESC, lastSeen DESC LIMIT 10').all(since);
    const total = (await sql('SELECT COALESCE(SUM(count),0) AS n FROM csp_reports WHERE lastSeen>?').get(since)).n;
    return { days, total, top: rows.map(r => ({ ...r })) };
  }
  return { record, summary };
}
