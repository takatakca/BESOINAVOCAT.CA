import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, invalid } from './validation.mjs';
import { qrSvgPath } from './qr.mjs';

// Lot 51 : code de vérification des appels, contre l'usurpation de numéro et d'identité.
// Chaque dossier a sa propre clé secrète (jamais envoyée au navigateur). Tous les membres du dossier voient le même
// code à 6 chiffres, recalculé toutes les 5 minutes (HMAC-SHA256, à la manière d'un TOTP). Quand quelqu'un appelle en
// disant être l'avocat ou la personne cliente du dossier, il doit lire ce code : l'autre le compare à son écran, ou le
// tape dans « Vérifier un code » (le serveur répond et l'écrit au journal du dossier). En personne, le code QR mène au
// portail avec le code dans le fragment de l'adresse (#verifier=…), jamais dans le chemin ni dans la requête.
// Les essais ratés sont limités (5 par 15 minutes, par personne et par dossier) pour empêcher de deviner.
export const PERIOD_SECONDS = 300;
const MAX_FAILURES = 5;
const FAILURE_WINDOW_MS = 15 * 60 * 1000;
const CODE = /^\d{6}$/u;

export function codeFor(secret, counter) {
  const mac = createHmac('sha256', secret).update(String(counter)).digest();
  const offset = mac[mac.length - 1] & 0x0f;
  const value = ((mac[offset] & 0x7f) << 24) | (mac[offset + 1] << 16) | (mac[offset + 2] << 8) | mac[offset + 3];
  return String(value % 1_000_000).padStart(6, '0');
}
const same = (a, b) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function createCallVerification({ db, access, audit, clock = Date.now, origin = 'https://portail.besoinavocat.ca', onBlocked = () => {} }) {
  db = toDatabase(db);
  if (!db || typeof access !== 'function' || typeof audit !== 'function') throw new Error('Call verification requires db, access and audit');
  db.exec(`
    CREATE TABLE IF NOT EXISTS case_call_keys (
      tenantId TEXT NOT NULL, caseId TEXT NOT NULL, secret BLOB NOT NULL, createdAt TEXT NOT NULL,
      PRIMARY KEY (tenantId, caseId)
    ) STRICT;
  `);
  const base = /^https:\/\/[a-z0-9.-]+$/u.test(origin) ? origin : 'https://portail.besoinavocat.ca';
  const failures = new Map();
  // Lot 54 : la mémoire des essais ratés est purgée (pas de croissance sans fin) et l'alerte n'est donnée qu'une fois
  // par fenêtre de 15 minutes, par personne et par dossier.
  const alerted = new Map();
  let lastSweep = 0;
  const sweep = now => {
    if (now - lastSweep < 60_000) return;
    lastSweep = now;
    for (const [key, list] of failures) if (!list.some(at => now - at < FAILURE_WINDOW_MS)) failures.delete(key);
    for (const [key, at] of alerted) if (now - at >= FAILURE_WINDOW_MS) alerted.delete(key);
  };
  const secretOf = async (tenantId, caseId) => {
    const row = await db.prepare('SELECT secret FROM case_call_keys WHERE tenantId=? AND caseId=?').get(tenantId, caseId);
    if (row) return Buffer.from(row.secret);
    const secret = randomBytes(32);
    await db.prepare('INSERT OR IGNORE INTO case_call_keys (tenantId,caseId,secret,createdAt) VALUES (?,?,?,?)').run(tenantId, caseId, secret, new Date(clock()).toISOString());
    return Buffer.from((await db.prepare('SELECT secret FROM case_call_keys WHERE tenantId=? AND caseId=?').get(tenantId, caseId)).secret);
  };
  const counterAt = ms => Math.floor(ms / 1000 / PERIOD_SECONDS);

  async function current(user, caseId) {
    const row = await access(user, caseId);
    const now = clock(), counter = counterAt(now), code = codeFor(await secretOf(user.tenantId, row.id), counter);
    const expiresAt = new Date((counter + 1) * PERIOD_SECONDS * 1000).toISOString();
    const url = `${base}/#verifier=${row.id}.${code}`;
    return { code, expiresAt, periodSeconds: PERIOD_SECONDS, secondsLeft: Math.max(1, Math.ceil(((counter + 1) * PERIOD_SECONDS * 1000 - now) / 1000)), url, qr: qrSvgPath(url), role: row.role };
  }

  async function check(user, caseId, body) {
    const row = await access(user, caseId);
    const { code } = fields(body, ['code'], ['code']);
    const typed = String(code ?? '').replace(/\s+/gu, '');
    if (!CODE.test(typed)) throw invalid('Le code compte 6 chiffres.');
    const key = `${user.tenantId}/${user.subject}/${row.id}`, now = clock();
    sweep(now);
    const recent = (failures.get(key) || []).filter(at => now - at < FAILURE_WINDOW_MS);
    if (recent.length >= MAX_FAILURES) {
      await audit(user, row.id, 'call.verification.blocked');
      if (!alerted.has(key)) { alerted.set(key, now); try { onBlocked(user, row.id); } catch { /* l'alerte ne bloque jamais la réponse */ } }
      throw new HttpError(429, 'VERIFICATION_LIMIT', 'Trop d’essais ratés. Attendez quelques minutes, puis réessayez. Si quelqu’un insiste au téléphone, raccrochez.');
    }
    const secret = await secretOf(user.tenantId, row.id), counter = counterAt(now);
    const valid = [counter, counter - 1].some(n => same(codeFor(secret, n), typed));
    if (valid) failures.delete(key); else { recent.push(now); failures.set(key, recent); }
    await audit(user, row.id, valid ? 'call.verification.valid' : 'call.verification.invalid');
    // Le 5e essai raté déclenche l'alerte tout de suite (sans attendre un 6e essai).
    if (!valid && recent.length >= MAX_FAILURES && !alerted.has(key)) {
      alerted.set(key, now);
      await audit(user, row.id, 'call.verification.blocked');
      try { onBlocked(user, row.id); } catch { /* idem */ }
    }
    return { valid, checkedAt: new Date(now).toISOString(), triesLeft: valid ? MAX_FAILURES : Math.max(0, MAX_FAILURES - recent.length) };
  }

  return { current, check, trackedCount: () => failures.size };
}
