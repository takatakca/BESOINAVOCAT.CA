import { createHmac, timingSafeEqual } from 'node:crypto';
import { notificationConfiguration } from './notifications.mjs';
import { sendSmtp } from './smtp.mjs';
import { hookSecretKey } from './auth-email-secret.mjs';

export { hookSecretKey };

// Courriel du code de connexion, envoyé par BesoinAvocat lui-même (décision de Matt du 9 décembre 2026, 18 h 27 HNE :
// « un expéditeur par produit; pour BesoinAvocat, avis@besoinavocat.ca; chaque produit envoie par son propre serveur »).
//
// Le code reste émis et vérifié par le fournisseur d'identité TAKATAK (Supabase) : rien ne change pour la vérification.
// Seul l'envoi change. Le fournisseur appelle son « Send Email Hook »; le routeur d'identité TAKATAK reconnaît une
// demande BesoinAvocat (redirect_to sur l'origine du portail) et la transmet ici, signée selon Standard Webhooks
// (en-têtes webhook-id, webhook-timestamp, webhook-signature; secret « v1,whsec_… »). Le portail vérifie la signature
// puis envoie le code par son SMTP, depuis l'adresse de BESOINAVOCAT_EMAIL_FROM (avis@besoinavocat.ca).
//
// Rien n'est actif sans BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET : la route répond 404 et les demandes de code partent comme
// avant. Le code n'est écrit dans aucun journal, aucune réponse, aucun objet de courriel.

const TOLERANCE_SECONDS = 5 * 60;
const REPLAY_TTL_MS = 10 * 60 * 1000;
const MAX_REPLAY_ENTRIES = 2000;
const SEND_TIMEOUT_MS = 15000;
const EMAIL = /^[^\s@<>"',;:\\()[\]]{1,64}@[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?(?:\.[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?)+$/u;
const TOKEN = /^\d{6,10}$/u;

// Actions dont le code va à l'adresse du compte. email_change n'est pas traité ici : BesoinAvocat ne change jamais
// l'adresse d'un compte TAKATAK; le routeur ne doit pas transmettre cette action.
const ACTIONS = Object.freeze({
  signup: 'confirm',
  invite: 'signin',
  magiclink: 'signin',
  recovery: 'signin',
  email: 'signin',
  reauthentication: 'verify',
});

const SUBJECTS = Object.freeze({
  confirm: 'Confirmez votre adresse — code BesoinAvocat / Confirm your address — BesoinAvocat code',
  signin: 'Votre code de connexion BesoinAvocat / Your BesoinAvocat sign-in code',
  verify: 'Votre code de vérification BesoinAvocat / Your BesoinAvocat verification code',
});

export function authEmailConfiguration(env = process.env) {
  const key = hookSecretKey(env.BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET);
  if (!key) return Object.freeze({ enabled: false, ready: false, missing: ['BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET'] });
  const mail = notificationConfiguration(env);
  const smtpReady = mail.provider === 'smtp' && mail.configured === true && Boolean(mail.smtp);
  const address = smtpReady ? (/<([^<>\s]+@[^<>\s]+)>/u.exec(mail.from)?.[1] || mail.from).trim() : null;
  return Object.freeze({
    enabled: true,
    ready: Boolean(smtpReady && address && EMAIL.test(address)),
    missing: smtpReady ? [] : (mail.missing?.length ? [...mail.missing] : ['BESOINAVOCAT_SMTP_HOST']),
    key,
    smtp: smtpReady ? mail.smtp : null,
    // Le nom affiché est toujours celui du produit; l'adresse est celle configurée pour les avis (avis@besoinavocat.ca).
    from: address ? `BesoinAvocat <${address}>` : null,
    origin: mail.origin || null,
  });
}

// Standard Webhooks : HMAC-SHA256 de « id.timestamp.corps », en base64; plusieurs signatures « v1,… » séparées par
// des espaces sont permises (rotation du secret). Toute autre forme est refusée.
export function verifyHookSignature({ key, headers, raw, now = Date.now() }) {
  const header = name => { const value = headers?.[name]; return typeof value === 'string' ? value : null; };
  const id = header('webhook-id');
  const timestamp = header('webhook-timestamp');
  const signatures = header('webhook-signature');
  if (!key || !id || !/^[A-Za-z0-9_.:-]{1,200}$/u.test(id) || !timestamp || !/^\d{1,12}$/u.test(timestamp) || !signatures || signatures.length > 2000) return { ok: false };
  const seconds = Number(timestamp);
  if (Math.abs(now / 1000 - seconds) > TOLERANCE_SECONDS) return { ok: false };
  const body = Buffer.isBuffer(raw) ? raw : Buffer.from(String(raw ?? ''), 'utf8');
  const expected = createHmac('sha256', key).update(`${id}.${timestamp}.`).update(body).digest();
  for (const part of signatures.split(' ')) {
    const [version, value] = part.split(',', 2);
    if (version !== 'v1' || !value || !/^[A-Za-z0-9+/]{43}=$/u.test(value)) continue;
    const given = Buffer.from(value, 'base64');
    if (given.length === expected.length && timingSafeEqual(given, expected)) return { ok: true, id };
  }
  return { ok: false };
}

export function renderAuthCodeEmail({ action, token, origin }) {
  const kind = ACTIONS[action];
  if (!kind || !TOKEN.test(String(token || ''))) return null;
  let host = 'portail.besoinavocat.ca';
  try { if (origin) host = new URL(origin).host; } catch { host = 'portail.besoinavocat.ca'; }
  const lines = [
    'Bonjour,',
    '',
    `Voici votre code BesoinAvocat : ${token}`,
    '',
    `Entrez-le dans la page ouverte sur ${host}. Il ne sert qu’une fois et expire bientôt.`,
    'Si vous n’avez rien demandé, ignorez ce courriel : personne n’entre dans votre espace sans ce code.',
    'BesoinAvocat ne vous demandera jamais ce code par téléphone ni par courriel.',
    '',
    '—',
    '',
    'Hello,',
    '',
    `Your BesoinAvocat code: ${token}`,
    '',
    `Enter it on the page open at ${host}. It works once and expires soon.`,
    'If you did not ask for it, ignore this email: nobody can enter your space without this code.',
    '',
    '—',
    '',
    `Su código BesoinAvocat: ${token}`,
    `Escríbalo en la página abierta en ${host}. Sirve una sola vez y caduca pronto.`,
    '',
    '—',
    'BesoinAvocat n’est pas un cabinet d’avocats et ne donne pas d’avis juridique.',
  ];
  return { subject: SUBJECTS[kind], text: lines.join('\n') };
}

const failure = (status, message) => ({ status, body: { error: { http_code: status, message } } });

export function createAuthEmail({ config = authEmailConfiguration({}), smtpSend = sendSmtp, clock = Date.now, log = () => {} } = {}) {
  const seen = new Map();
  function remember(id, at) {
    for (const [key, time] of seen) { if (at - time > REPLAY_TTL_MS || seen.size > MAX_REPLAY_ENTRIES) seen.delete(key); else break; }
    seen.set(id, at);
  }
  async function handle({ headers, raw }) {
    if (!config.enabled) return null;
    const at = clock();
    const signed = verifyHookSignature({ key: config.key, headers, raw, now: at });
    if (!signed.ok) return failure(401, 'Signature invalide.');
    // Le fournisseur peut renvoyer la même demande après un délai : un même webhook-id n'envoie qu'un courriel.
    if (seen.has(signed.id) && at - seen.get(signed.id) <= REPLAY_TTL_MS) return { status: 200, body: {} };
    if (!config.ready) return failure(503, 'Envoi du courriel indisponible.');
    let payload;
    try { payload = JSON.parse(Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw)); } catch { return failure(400, 'Corps illisible.'); }
    const to = typeof payload?.user?.email === 'string' ? payload.user.email.trim() : '';
    const action = typeof payload?.email_data?.email_action_type === 'string' ? payload.email_data.email_action_type : '';
    if (!EMAIL.test(to)) return failure(400, 'Adresse invalide.');
    const message = renderAuthCodeEmail({ action, token: payload?.email_data?.token, origin: config.origin });
    if (!message) return failure(400, 'Demande non prise en charge par ce produit.');
    let helo = 'localhost';
    try { helo = new URL(config.origin).hostname; } catch { helo = 'localhost'; }
    let result;
    try {
      result = await smtpSend({ ...config.smtp, from: config.from, to, subject: message.subject, text: message.text,
        headers: { 'Auto-Submitted': 'auto-generated' }, heloName: helo, timeoutMs: SEND_TIMEOUT_MS });
    } catch { result = { ok: false }; }
    if (!result || result.ok === false) {
      log(`auth email: envoi SMTP refusé (${action})`);
      return failure(502, 'Envoi du courriel refusé.');
    }
    remember(signed.id, at);
    return { status: 200, body: {} };
  }
  return Object.freeze({ enabled: config.enabled, ready: config.ready, handle });
}
