import { createHash } from 'node:crypto';
import { toDatabase } from './db.mjs';

// Lot 57 : avis « Nouvelle connexion à votre compte », comme les grandes plateformes. À chaque ouverture du portail,
// le navigateur est reconnu par une empreinte de son identifiant (User-Agent, haché, jamais l'adresse IP). Le premier
// appareil d'un compte est simplement noté; un appareil jamais vu ensuite déclenche un avis à la personne elle-même
// (courriel confirmé + appareils inscrits) et une ligne dans « Sécurité de mon compte ». Au plus 20 appareils gardés.
const MAX_DEVICES = 20;
const TOUCH_MS = 60 * 60 * 1000;

export function deviceLabel(userAgent = '') {
  const ua = String(userAgent);
  const browser = /Edg\//u.test(ua) ? 'Edge' : /OPR\//u.test(ua) ? 'Opera' : /Firefox\//u.test(ua) ? 'Firefox' : /Chrome\//u.test(ua) ? 'Chrome' : /Safari\//u.test(ua) ? 'Safari' : 'Navigateur';
  const os = /iPhone/u.test(ua) ? 'iPhone' : /iPad/u.test(ua) ? 'iPad' : /Android/u.test(ua) ? 'Android' : /Windows/u.test(ua) ? 'Windows' : /Mac OS X|Macintosh/u.test(ua) ? 'Mac' : /Linux/u.test(ua) ? 'Linux' : 'appareil inconnu';
  return `${browser} sur ${os}`;
}

export function createLoginDevices({ db, audit, onNewDevice = () => {}, clock = Date.now }) {
  db = toDatabase(db);
  if (!db || typeof audit !== 'function') throw new Error('Login devices requires db and audit');
  db.exec(`
    CREATE TABLE IF NOT EXISTS login_devices (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, deviceHash TEXT NOT NULL, label TEXT NOT NULL,
      firstSeen TEXT NOT NULL, lastSeen TEXT NOT NULL, PRIMARY KEY (tenantId, subject, deviceHash)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS session_cutoffs (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, cutoff INTEGER NOT NULL, keepKey TEXT NOT NULL, PRIMARY KEY (tenantId, subject)
    ) STRICT;
  `);
  const sql = query => db.prepare(query);
  return {
    // Appelé à l'ouverture du portail (GET /api/me). Ne bloque jamais la connexion.
    async seen(user, userAgent) {
      if (!user?.tenantId || !user?.subject) return { known: true };
      const ua = String(userAgent || '').slice(0, 512);
      const deviceHash = createHash('sha256').update(`${user.tenantId}\u0000${user.subject}\u0000${ua}`).digest('base64url');
      const now = new Date(clock()).toISOString();
      const row = await sql('SELECT lastSeen FROM login_devices WHERE tenantId=? AND subject=? AND deviceHash=?').get(user.tenantId, user.subject, deviceHash);
      if (row) {
        if (Date.parse(now) - Date.parse(row.lastSeen) > TOUCH_MS) await sql('UPDATE login_devices SET lastSeen=? WHERE tenantId=? AND subject=? AND deviceHash=?').run(now, user.tenantId, user.subject, deviceHash);
        return { known: true };
      }
      const count = (await sql('SELECT COUNT(*) AS n FROM login_devices WHERE tenantId=? AND subject=?').get(user.tenantId, user.subject)).n;
      const label = deviceLabel(ua);
      await sql('INSERT INTO login_devices (tenantId,subject,deviceHash,label,firstSeen,lastSeen) VALUES (?,?,?,?,?,?)').run(user.tenantId, user.subject, deviceHash, label, now, now);
      if (count + 1 > MAX_DEVICES) await sql('DELETE FROM login_devices WHERE rowid IN (SELECT rowid FROM login_devices WHERE tenantId=? AND subject=? ORDER BY lastSeen ASC LIMIT ?)').run(user.tenantId, user.subject, count + 1 - MAX_DEVICES);
      if (count === 0) return { known: false, first: true, label };
      await audit(user, null, 'security.new_device', null, { label });
      try { onNewDevice(user, label); } catch { /* l'avis ne bloque jamais la connexion */ }
      return { known: false, first: false, label };
    },
    // Lot 65 : « Déconnecter mes autres appareils ». Toute session ouverte avant ce moment est refusée, sauf celle
    // qui a fait la demande (keepKey = empreinte de son jeton, jamais le jeton lui-même). Les autres appareils
    // devront entrer un nouveau code. Rien n'est supprimé du journal.
    async signOutOthers(user, keepKey) {
      if (!user?.tenantId || !user?.subject || typeof keepKey !== 'string' || !keepKey) throw new Error('signOutOthers requires a browser session');
      const at = clock();
      await sql('INSERT INTO session_cutoffs (tenantId,subject,cutoff,keepKey) VALUES (?,?,?,?) ON CONFLICT(tenantId,subject) DO UPDATE SET cutoff=excluded.cutoff, keepKey=excluded.keepKey')
        .run(user.tenantId, user.subject, at, keepKey);
      await audit(user, null, 'security.sign_out_others', null, {});
      return { signedOutOthers: true, at: new Date(at).toISOString() };
    },
    async cutoff(tenantId, subject) {
      return (await sql('SELECT cutoff, keepKey FROM session_cutoffs WHERE tenantId=? AND subject=?').get(tenantId, subject)) ?? null;
    },
    async list(user) {
      return await sql('SELECT label, firstSeen, lastSeen FROM login_devices WHERE tenantId=? AND subject=? ORDER BY lastSeen DESC').all(user.tenantId, user.subject);
    },
  };
}
