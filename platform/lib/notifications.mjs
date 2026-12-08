import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, invalid, text } from './validation.mjs';
import { sendSmtp } from './smtp.mjs';

// Courriels d'avis. The portal knows people only by their identity subject, so each person who wants email notices
// gives an address in Réglages, consents, and confirms it with a six-digit code sent to it. Notices say only that
// something is waiting in the portal: no client name, no case title, no document name, nothing of the file. They are
// sent through an email API (Resend), never more than one notice of a kind per case and person every 10 minutes, and
// never more than 20 per person per day. Each send is recorded (kind, case, status, never the content). Off unless
// BESOINAVOCAT_EMAIL_PROVIDER, _EMAIL_API_KEY, _EMAIL_FROM and APP_ORIGIN are set.
// 7 décembre 2026 (consigne du propriétaire : « courriel = SMTP seulement, jamais Resend ») : l'envoi par SMTP est ajouté
// par-dessus. Dès que BESOINAVOCAT_SMTP_HOST, _SMTP_USER et _SMTP_PASSWORD sont posés (avec _EMAIL_FROM et APP_ORIGIN),
// le portail envoie par SMTP et n'appelle plus jamais Resend, même si l'ancienne configuration Resend est encore là.
// Port 465 = TLS direct; tout autre port exige STARTTLS (lib/smtp.mjs).
const EMAIL = /^[^\s@<>()[\]\\,;:"]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/u;
const FROM = /^(?:[^<>\r\n"]{1,80} )?<?[^\s@<>]{1,64}@[A-Za-z0-9.-]{3,253}>?$/u;
const CODE_TTL_MS = 15 * 60 * 1000;
const MAX_CODE_ATTEMPTS = 5;
const MAX_CODES_PER_HOUR = 3;
const DEDUPE_MS = 10 * 60 * 1000;
const MAX_PER_DAY = 20;
const SEND_TIMEOUT_MS = 10000;
const MANAGERS = ['owner', 'lawyer'];
export const NOTICE_KINDS = Object.freeze({
  document_requested: { audience: 'clients', subject: 'Une pièce vous est demandée', body: 'Votre avocat vous demande une pièce dans votre dossier BesoinAvocat.' },
  deadline_shared: { audience: 'clients', subject: 'Une nouvelle date dans votre dossier', body: 'Votre avocat a ajouté une date à votre dossier BesoinAvocat.' },
  document_provided: { audience: 'managers', subject: 'Une pièce demandée est arrivée', body: 'Une pièce que vous aviez demandée a été déposée dans un dossier BesoinAvocat.' },
  signature_completed: { audience: 'sender', subject: 'Un document a été signé', body: 'Un document que vous avez envoyé pour signature est signé. Versez la version signée au dossier depuis le portail.' },
  case_accepted: { audience: 'clients', subject: 'Un avocat a accepté votre dossier', body: 'Un avocat a accepté votre dossier BesoinAvocat. Convenez maintenant ensemble des conditions du mandat, dans le dossier.' },
  // Lot 54 : 5 codes d'appel faux d'affilée dans un dossier. Les autres membres sont avisés tout de suite.
  verification_blocked: { audience: 'others', subject: 'Alerte : code d’appel refusé dans votre dossier', body: 'Quelqu’un a saisi 5 codes de vérification d’appel faux dans votre dossier BesoinAvocat. Si on vous appelle en se présentant comme membre du dossier, exigez le code affiché dans le portail; sinon raccrochez. Détails : Réglages, Sécurité de mon compte.' },
  // Lot 55 : service à la clientèle. Ces deux avis visent des personnes précises (pas les membres d'un dossier).
  support_answered: { audience: 'direct', subject: 'Le service à la clientèle vous a répondu', body: 'L’équipe BesoinAvocat a répondu à votre demande d’aide. Lisez la réponse dans le portail : Réglages, « Service à la clientèle ».' },
  support_urgent: { audience: 'direct', subject: 'Demande urgente : sécurité ou appel suspect', body: 'Une personne signale un problème de sécurité ou un appel suspect. La demande est en tête de la file de soutien du portail.' },
  // Lot 57 : nouvelle connexion; avis à la personne elle-même seulement.
  new_device: { audience: 'direct', subject: 'Nouvelle connexion à votre compte', body: 'Votre compte BesoinAvocat vient d’être ouvert sur un appareil ou un navigateur qu’il n’avait jamais utilisé. Si c’était vous, rien à faire. Sinon, ouvrez Réglages, « Sécurité de mon compte », touchez « Déconnecter mes autres appareils », vérifiez votre accès Google ou votre courriel, puis écrivez au service à la clientèle (catégorie « Sécurité »).' },
  // Lot 67 : comme une banque, la personne est avisée quand le numéro de téléphone de son compte change.
  phone_changed: { audience: 'direct', subject: 'Le numéro de téléphone de votre compte a changé', body: 'Le numéro où votre avocat peut vous joindre a été modifié ou retiré dans votre compte BesoinAvocat. Si c’était vous, rien à faire. Sinon, ouvrez Réglages, « Sécurité de mon compte », touchez « Déconnecter mes autres appareils », remettez votre numéro, puis écrivez au service à la clientèle (catégorie « Sécurité »).' },
  // Lot 73 : un service externe (agenda, signature, comptabilité…) vient d'être relié au compte; la personne le sait tout de suite.
  integration_connected: { audience: 'direct', subject: 'Un service externe a été relié à votre compte', body: 'Un service externe (agenda, visioconférence, signature ou comptabilité) vient d’être relié à votre compte BesoinAvocat. Si c’était vous, rien à faire. Sinon, ouvrez la section « Intégrations », touchez « Déconnecter » sur ce service, puis dans Réglages, « Sécurité de mon compte », « Déconnecter mes autres appareils », et écrivez au service à la clientèle (catégorie « Sécurité »).' },
  // Lot 99 : comme les grandes plateformes, la personne est avisée quand une copie de ses renseignements est téléchargée.
  privacy_exported: { audience: 'direct', subject: 'Une copie de vos renseignements a été téléchargée', body: 'Une copie de vos renseignements BesoinAvocat vient d’être téléchargée depuis votre compte. Si c’était vous, rien à faire. Sinon, ouvrez Réglages, « Sécurité de mon compte », touchez « Déconnecter mes autres appareils », vérifiez votre accès Google ou votre courriel, puis écrivez au service à la clientèle (catégorie « Sécurité »).' },
  // Lot 75 : l'avocat apprend le résultat de la vérification de son numéro du Barreau par l'équipe (lot 58 et 74).
  bar_verified: { audience: 'direct', subject: 'Votre numéro du Barreau est vérifié', body: 'L’équipe BesoinAvocat a confirmé votre numéro de membre du Barreau. Vos clients voient désormais « Membre du Barreau vérifié » dans leur dossier.' },
  bar_rejected: { audience: 'direct', subject: 'Votre numéro du Barreau n’a pas pu être confirmé', body: 'L’équipe BesoinAvocat n’a pas pu confirmer votre numéro de membre du Barreau. Vous gardez vos dossiers actuels, mais vous ne pouvez pas en prendre de nouveaux. Corrigez le numéro dans votre espace avocat, « Mon profil », ou écrivez au service à la clientèle depuis le portail.' },
  // Lot 70 : quelqu'un rejoint un dossier avec un code d'invitation; les autres membres le savent tout de suite.
  member_joined: { audience: 'others', subject: 'Une nouvelle personne a accès à votre dossier', body: 'Une personne vient de rejoindre votre dossier BesoinAvocat avec un code d’invitation. Vous la voyez dans l’équipe du dossier. Si vous ne l’attendiez pas, écrivez au service à la clientèle (catégorie « Sécurité ») depuis le portail.' },
  // Lot 103 : comme une plateforme de location avertit d'un changement de profil d'hôte, les membres d'un dossier
  // apprennent que l'avocat du dossier a changé le nom affiché (sa vérification du Barreau est alors relancée).
  lawyer_renamed: { audience: 'others', subject: 'Le nom de l’avocat de votre dossier a changé', body: 'L’avocat de votre dossier BesoinAvocat a modifié le nom affiché dans son profil. L’équipe BesoinAvocat vérifiera de nouveau son inscription au Barreau. Si ce changement vous surprend, ne payez rien et ne transmettez aucun document hors du portail : écrivez au service à la clientèle (catégorie « Sécurité ») depuis le portail.' },
  message_posted: { audience: 'others', subject: 'Nouveau message dans votre dossier', body: 'Un nouveau message vous attend dans votre dossier BesoinAvocat.' },
});
// Personnes à aviser d'un événement de dossier, rôle relu maintenant; jamais l'auteur de l'événement.
export async function caseAudience(db, actor, caseId, kind, sender) {
  const audience = NOTICE_KINDS[kind]?.audience;
  if (!audience || audience === 'direct') return [];
  if (audience === 'sender') return (await db.prepare('SELECT subject FROM members WHERE tenantId=? AND caseId=? AND subject=?').all(actor.tenantId, caseId, sender ?? '')).map(m => m.subject);
  return (await db.prepare('SELECT subject, role FROM members WHERE tenantId=? AND caseId=?').all(actor.tenantId, caseId))
    .filter(m => m.subject !== actor.subject && (audience === 'others' || (audience === 'clients' ? !MANAGERS.includes(m.role) : MANAGERS.includes(m.role))))
    .map(m => m.subject);
}
const hash = value => createHash('sha256').update(value, 'utf8').digest('hex');
const same = (a, b) => { const x = Buffer.from(a), y = Buffer.from(b); return x.length === y.length && timingSafeEqual(x, y); };
const mask = email => { const [local, domain] = email.split('@'); return `${local.slice(0, 1)}${'•'.repeat(Math.max(1, Math.min(6, local.length - 1)))}@${domain}`; };

export function notificationConfiguration(env = process.env) {
  let origin = null;
  try { const u = new URL(env.APP_ORIGIN || ''); if (u.protocol === 'https:' || u.hostname === '127.0.0.1' || u.hostname === 'localhost') origin = u.origin; } catch { origin = null; }
  const from = typeof env.BESOINAVOCAT_EMAIL_FROM === 'string' && FROM.test(env.BESOINAVOCAT_EMAIL_FROM.trim()) ? env.BESOINAVOCAT_EMAIL_FROM.trim() : null;
  const smtp = smtpConfiguration(env);
  if (smtp.requested || env.BESOINAVOCAT_EMAIL_PROVIDER !== 'resend') {
    const missing = [...smtp.missing, !from && 'BESOINAVOCAT_EMAIL_FROM', !origin && 'APP_ORIGIN'].filter(Boolean);
    return Object.freeze({ configured: missing.length === 0, provider: 'smtp', apiKey: null, smtp: missing.length === 0 ? smtp.settings : null, from, origin, missing });
  }
  // Ancienne voie (Resend), gardée seulement tant que le SMTP n'est pas posé.
  const provider = 'resend';
  const apiKey = typeof env.BESOINAVOCAT_EMAIL_API_KEY === 'string' && /^[\x21-\x7e]{8,512}$/u.test(env.BESOINAVOCAT_EMAIL_API_KEY) ? env.BESOINAVOCAT_EMAIL_API_KEY : null;
  const missing = [!apiKey && 'BESOINAVOCAT_EMAIL_API_KEY', !from && 'BESOINAVOCAT_EMAIL_FROM', !origin && 'APP_ORIGIN'].filter(Boolean);
  return Object.freeze({ configured: missing.length === 0, provider, apiKey, from, origin, missing });
}

const HOST = /^(?=.{1,253}$)[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/u;
export function smtpConfiguration(env = process.env) {
  const raw = name => typeof env[name] === 'string' ? env[name].trim() : '';
  const requested = Boolean(raw('BESOINAVOCAT_SMTP_HOST') || raw('BESOINAVOCAT_SMTP_USER') || raw('BESOINAVOCAT_SMTP_PASSWORD') || env.BESOINAVOCAT_EMAIL_PROVIDER === 'smtp');
  const host = HOST.test(raw('BESOINAVOCAT_SMTP_HOST')) ? raw('BESOINAVOCAT_SMTP_HOST').toLowerCase() : null;
  const portText = raw('BESOINAVOCAT_SMTP_PORT') || '465';
  const port = /^\d{2,5}$/u.test(portText) && Number(portText) > 0 && Number(portText) < 65536 ? Number(portText) : null;
  const user = /^[^\s\r\n]{1,320}$/u.test(raw('BESOINAVOCAT_SMTP_USER')) ? raw('BESOINAVOCAT_SMTP_USER') : null;
  const password = typeof env.BESOINAVOCAT_SMTP_PASSWORD === 'string' && /^[^\r\n]{1,512}$/u.test(env.BESOINAVOCAT_SMTP_PASSWORD) ? env.BESOINAVOCAT_SMTP_PASSWORD : null;
  const missing = [!host && 'BESOINAVOCAT_SMTP_HOST', !port && 'BESOINAVOCAT_SMTP_PORT', !user && 'BESOINAVOCAT_SMTP_USER', !password && 'BESOINAVOCAT_SMTP_PASSWORD'].filter(Boolean);
  return { requested, missing, settings: missing.length ? null : Object.freeze({ host, port, secure: port === 465, user, password }) };
}

export function createNotifications({ db, audit, config = notificationConfiguration({}), fetch: fetchImpl = globalThis.fetch, smtpSend = sendSmtp, clock = Date.now, log = () => {} }) {
  db = toDatabase(db);
  if (!db || typeof audit !== 'function') throw new Error('Notifications require db and audit');
  db.exec(`
    CREATE TABLE IF NOT EXISTS notification_contacts (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, email TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('pending','verified')), paused INTEGER NOT NULL DEFAULT 0 CHECK(paused IN (0,1)),
      codeHash TEXT, codeExpiresAt INTEGER, attempts INTEGER NOT NULL DEFAULT 0,
      consentAt TEXT NOT NULL, verifiedAt TEXT, updatedAt TEXT NOT NULL,
      PRIMARY KEY(tenantId,subject)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS notification_log (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, subject TEXT NOT NULL, caseId TEXT, kind TEXT NOT NULL,
      status TEXT NOT NULL CHECK(status IN ('queued','sent','failed','skipped')), detail TEXT NOT NULL, createdAt TEXT NOT NULL, at INTEGER NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS notification_log_recent ON notification_log(tenantId,subject,kind,at);
    CREATE TABLE IF NOT EXISTS notification_tokens (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, email TEXT NOT NULL, token TEXT NOT NULL UNIQUE, createdAt TEXT NOT NULL,
      PRIMARY KEY(tenantId,subject)
    ) STRICT;
  `);
  const sql = query => db.prepare(query);
  const iso = () => new Date(clock()).toISOString();
  const contact = async user => await sql('SELECT * FROM notification_contacts WHERE tenantId=? AND subject=?').get(user.tenantId, user.subject);
  const unavailable = () => new HttpError(503, 'EMAIL_UNAVAILABLE', 'Les courriels d’avis ne sont pas activés sur ce serveur.');
  const publicContact = row => row ? { email: mask(row.email), status: row.status, paused: Boolean(row.paused), consentAt: row.consentAt, verifiedAt: row.verifiedAt } : null;
  const record = async (row, caseId, kind, status, detail = '') => await sql('INSERT INTO notification_log VALUES (?,?,?,?,?,?,?,?,?)').run(randomUUID(), row.tenantId, row.subject, caseId, kind, status, detail, iso(), clock());

  // Lot 93 : désabonnement en un clic (RFC 8058). Chaque adresse confirmée a un jeton aléatoire qui ne sert qu'à
  // suspendre ses avis; il change quand l'adresse change. Les courriels de sécurité (code, changement d'adresse) n'en
  // portent pas : ils doivent toujours arriver.
  async function stopUrl(row) {
    let entry = await sql('SELECT * FROM notification_tokens WHERE tenantId=? AND subject=?').get(row.tenantId, row.subject);
    if (!entry || entry.email !== row.email) {
      const token = randomBytes(24).toString('base64url');
      await sql(`INSERT INTO notification_tokens (tenantId,subject,email,token,createdAt) VALUES (?,?,?,?,?)
        ON CONFLICT(tenantId,subject) DO UPDATE SET email=excluded.email, token=excluded.token, createdAt=excluded.createdAt`).run(row.tenantId, row.subject, row.email, token, iso());
      entry = { token };
    }
    return `${config.origin}/api/notifications/stop?t=${entry.token}`;
  }
  async function deliver(to, subject, lines, { stop = null } = {}) {
    const portal = `${config.origin}/`;
    const leave = stop ? `Pour suspendre ces avis en un clic : ${stop}` : 'Pour ne plus recevoir ces avis : Réglages, « Courriels d’avis », dans le portail.';
    const textBody = `${lines.join('\n\n')}\n\nOuvrir le portail : ${portal}\n\n—\nBesoinAvocat n’est pas un cabinet d’avocats et ne donne pas d’avis juridique. ${leave}`;
    const headers = stop ? { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' } : undefined;
    if (config.provider === 'smtp') {
      let helo = 'localhost';
      try { helo = new URL(config.origin).hostname; } catch { helo = 'localhost'; }
      try { return await smtpSend({ ...config.smtp, from: config.from, to, subject, text: textBody, headers, heloName: helo, timeoutMs: SEND_TIMEOUT_MS }); } catch { return { ok: false, detail: 'smtp unreachable' }; }
    }
    let response;
    try {
      response = await fetchImpl('https://api.resend.com/emails', { method: 'POST', redirect: 'error', signal: AbortSignal.timeout(SEND_TIMEOUT_MS),
        headers: { Authorization: `Bearer ${config.apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ from: config.from, to: [to], subject, text: textBody, ...(headers ? { headers } : {}) }) });
    } catch { return { ok: false, detail: 'unreachable' }; }
    let id = null;
    try { const body = await response.json(); id = typeof body?.id === 'string' ? body.id.slice(0, 100) : null; } catch { id = null; }
    return response.status >= 200 && response.status < 300 ? { ok: true, detail: id ? `id ${id}` : '' } : { ok: false, detail: `http ${response.status}` };
  }

  // Lot 69 : l'ancienne adresse confirmée est prévenue quand l'adresse des avis change ou est retirée (même si les avis
  // étaient en pause). La nouvelle adresse n'y est jamais écrite en entier. Jamais bloquant.
  const maskEmail = email => { const [name, domain] = String(email).split('@'); return `${name.slice(0, 1)}•••@${domain || ''}`; };
  async function warnOldAddress(user, old, next) {
    if (!config.configured || !old || old.status !== 'verified' || (next && old.email === next)) return false;
    const lines = [next
      ? `L’adresse qui reçoit les avis de votre compte BesoinAvocat vient d’être remplacée par ${maskEmail(next)}. Cette adresse-ci (${old.email}) ne recevra plus d’avis.`
      : `L’adresse ${old.email} a été retirée des avis de votre compte BesoinAvocat. Vous ne recevrez plus d’avis par courriel.`,
    'Si c’était vous, rien à faire. Sinon, ouvrez le portail, Réglages, « Sécurité de mon compte », touchez « Déconnecter mes autres appareils », puis écrivez au service à la clientèle (catégorie « Sécurité »).'];
    try {
      const result = await deliver(old.email, 'BesoinAvocat · L’adresse de vos avis a changé', lines);
      await record({ tenantId: user.tenantId, subject: user.subject }, null, 'email_changed', result.ok ? 'sent' : 'failed', result.detail);
      return result.ok;
    } catch { return false; }
  }

  // Recipients of a case event, with their role re-read now. Never the person who caused the event.
  async function recipients(actor, caseId, kind, sender) {
    const subjects = await caseAudience(db, actor, caseId, kind, sender);
    const rows = await Promise.all(subjects.map(async subject => sql("SELECT * FROM notification_contacts WHERE tenantId=? AND subject=? AND status='verified' AND paused=0").get(actor.tenantId, subject)));
    return rows.filter(Boolean);
  }

  async function sendTo(rows, caseId, kind) {
    const notice = NOTICE_KINDS[kind];
    let sent = 0;
    for (const row of rows) {
      const time = clock();
      const recent = (await sql('SELECT COUNT(*) AS n FROM notification_log WHERE tenantId=? AND subject=? AND caseId IS ? AND kind=? AND status=? AND at>?').get(row.tenantId, row.subject, caseId, kind, 'sent', time - DEDUPE_MS)).n;
      const today = (await sql("SELECT COUNT(*) AS n FROM notification_log WHERE tenantId=? AND subject=? AND status='sent' AND at>?").get(row.tenantId, row.subject, time - 86400000)).n;
      if (recent || today >= MAX_PER_DAY) { await record(row, caseId, kind, 'skipped', recent ? 'déjà avisé' : 'limite quotidienne'); continue; }
      const result = await deliver(row.email, `BesoinAvocat · ${notice.subject}`, [notice.body], { stop: await stopUrl(row) });
      await record(row, caseId, kind, result.ok ? 'sent' : 'failed', result.detail);
      if (result.ok) sent++;
      else log(`notification ${kind} failed: ${result.detail}`);
    }
    return { sent };
  }

  async function caseEvent(actor, caseId, kind, { sender } = {}) {
    if (!config.configured || !Object.hasOwn(NOTICE_KINDS, kind) || NOTICE_KINDS[kind].audience === 'direct') return { sent: 0 };
    return sendTo(await recipients(actor, caseId, kind, sender), caseId, kind);
  }

  // Avis à des personnes nommées (service à la clientèle). Jamais l'auteur de l'événement.
  async function direct(actor, subjects, kind, { includeActor = false } = {}) {
    if (!config.configured || NOTICE_KINDS[kind]?.audience !== 'direct') return { sent: 0 };
    const rows = (await Promise.all([...new Set(subjects)].filter(subject => subject && (includeActor || subject !== actor.subject))
      .map(async subject => sql("SELECT * FROM notification_contacts WHERE tenantId=? AND subject=? AND status='verified' AND paused=0").get(actor.tenantId, subject)))).filter(Boolean);
    return sendTo(rows, null, kind);
  }

  // Suspend les avis de l'adresse liée au jeton, seulement si c'est encore l'adresse confirmée du compte.
  async function stopByToken(token) {
    if (typeof token !== 'string' || !/^[A-Za-z0-9_-]{32}$/u.test(token)) return false;
    const entry = await sql('SELECT * FROM notification_tokens WHERE token=?').get(token);
    if (!entry) return false;
    const row = await sql("SELECT * FROM notification_contacts WHERE tenantId=? AND subject=? AND email=? AND status='verified'").get(entry.tenantId, entry.subject, entry.email);
    if (!row) return false;
    if (!row.paused) {
      await sql('UPDATE notification_contacts SET paused=1, updatedAt=? WHERE tenantId=? AND subject=?').run(iso(), row.tenantId, row.subject);
      await audit({ tenantId: row.tenantId, subject: row.subject }, null, 'notifications.paused', null, { via: 'one-click' });
    }
    return true;
  }

  return {
    configured: () => config.configured,
    transport: () => (config.configured ? config.provider : null),
    stopByToken,
    direct,
    async status(user) {
      const row = config.configured ? await contact(user) : null;
      const recent = row ? (await sql('SELECT kind, status, createdAt FROM notification_log WHERE tenantId=? AND subject=? ORDER BY at DESC, rowid DESC LIMIT 10').all(user.tenantId, user.subject)) : [];
      return { configured: config.configured, missing: config.missing, contact: publicContact(row), recent, kinds: Object.fromEntries(Object.entries(NOTICE_KINDS).map(([k, v]) => [k, v.subject])) };
    },
    // Records the address with the person's consent and sends a confirmation code to it.
    async register(user, body) {
      if (!config.configured) throw unavailable();
      const value = fields(body, ['email', 'consent'], ['email', 'consent']);
      const email = text(value.email, 'Adresse courriel', 254).trim().toLowerCase();
      if (!EMAIL.test(email)) throw invalid('Adresse courriel invalide.');
      if (value.consent !== true) throw invalid('Le consentement est requis pour recevoir des courriels d’avis.');
      const time = clock();
      const codes = (await sql("SELECT COUNT(*) AS n FROM notification_log WHERE tenantId=? AND subject=? AND kind='verification' AND at>?").get(user.tenantId, user.subject, time - 3600000)).n;
      if (codes >= MAX_CODES_PER_HOUR) throw new HttpError(429, 'TOO_MANY_CODES', 'Trop de codes envoyés. Réessayez dans une heure.');
      const code = String(randomInt(0, 1_000_000)).padStart(6, '0');
      const previous = await contact(user);
      const at = iso();
      await sql(`INSERT INTO notification_contacts (tenantId,subject,email,status,paused,codeHash,codeExpiresAt,attempts,consentAt,verifiedAt,updatedAt) VALUES (?,?,?,'pending',0,?,?,0,?,NULL,?)
        ON CONFLICT(tenantId,subject) DO UPDATE SET email=excluded.email, status='pending', paused=0, codeHash=excluded.codeHash, codeExpiresAt=excluded.codeExpiresAt, attempts=0, consentAt=excluded.consentAt, verifiedAt=NULL, updatedAt=excluded.updatedAt`)
        .run(user.tenantId, user.subject, email, hash(`${user.tenantId}\n${user.subject}\n${code}`), time + CODE_TTL_MS, at, at);
      const result = await deliver(email, 'BesoinAvocat · Code de confirmation', [`Votre code de confirmation : ${code}`, 'Saisissez-le dans Réglages, « Courriels d’avis ». Il expire dans 15 minutes. Si vous n’avez rien demandé, ignorez ce message.']);
      await record({ tenantId: user.tenantId, subject: user.subject }, null, 'verification', result.ok ? 'sent' : 'failed', result.detail);
      await audit(user, null, 'notifications.email_registered', null, { sent: result.ok });
      await warnOldAddress(user, previous, email);
      if (!result.ok) throw new HttpError(502, 'EMAIL_NOT_SENT', 'Le code n’a pas pu être envoyé. Vérifiez l’adresse, puis réessayez.');
      return { contact: publicContact(await contact(user)) };
    },
    async verify(user, body) {
      if (!config.configured) throw unavailable();
      const value = fields(body, ['code'], ['code']);
      const code = text(value.code, 'Code', 10).trim();
      const row = await contact(user);
      if (!row || row.status !== 'pending' || !row.codeHash) throw new HttpError(409, 'NO_PENDING_CODE', 'Aucun code en attente. Demandez un nouveau code.');
      if (row.codeExpiresAt <= clock() || row.attempts >= MAX_CODE_ATTEMPTS) throw new HttpError(410, 'CODE_EXPIRED', 'Ce code a expiré. Demandez un nouveau code.');
      if (!/^[0-9]{6}$/u.test(code) || !same(hash(`${user.tenantId}\n${user.subject}\n${code}`), row.codeHash)) {
        await sql('UPDATE notification_contacts SET attempts=attempts+1, updatedAt=? WHERE tenantId=? AND subject=?').run(iso(), user.tenantId, user.subject);
        throw invalid('Code incorrect.');
      }
      const at = iso();
      await sql("UPDATE notification_contacts SET status='verified', codeHash=NULL, codeExpiresAt=NULL, attempts=0, verifiedAt=?, updatedAt=? WHERE tenantId=? AND subject=?").run(at, at, user.tenantId, user.subject);
      await audit(user, null, 'notifications.email_verified', null, {});
      return { contact: publicContact(await contact(user)) };
    },
    async pause(user, body) {
      if (!config.configured) throw unavailable();
      const value = fields(body, ['paused'], ['paused']);
      if (typeof value.paused !== 'boolean') throw invalid('Valeur invalide.');
      const changes = (await sql('UPDATE notification_contacts SET paused=?, updatedAt=? WHERE tenantId=? AND subject=?').run(value.paused ? 1 : 0, iso(), user.tenantId, user.subject)).changes;
      if (!changes) throw new HttpError(404, 'NOT_FOUND', 'Aucune adresse enregistrée.');
      await audit(user, null, value.paused ? 'notifications.paused' : 'notifications.resumed', null, {});
      return { contact: publicContact(await contact(user)) };
    },
    async remove(user) {
      const previous = await contact(user);
      const changes = (await sql('DELETE FROM notification_contacts WHERE tenantId=? AND subject=?').run(user.tenantId, user.subject)).changes;
      if (changes) await audit(user, null, 'notifications.email_removed', null, {});
      if (changes) await warnOldAddress(user, previous, null);
      return { removed: changes > 0, contact: null };
    },
    caseEvent,
  };
}
