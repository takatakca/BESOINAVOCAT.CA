import { createHash, randomBytes } from 'node:crypto';
import { open, lstat, realpath } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HttpError, externalIdentifier } from './validation.mjs';
import { createSessionStore } from './browser-session-store.mjs';
import { hookSecretKey } from './auth-email-secret.mjs';

export const BROWSER_SESSION_COOKIE = '__Host-ba_session';
// Connexion « Continuer avec Google » (PKCE côté serveur) : ce cookie ne porte qu'un identifiant de parcours à usage
// unique, valable 10 minutes. SameSite=Lax parce que le retour de Google est une navigation venant d'un autre site.
export const OAUTH_FLOW_COOKIE = '__Host-ba_oauth';
const OAUTH_FLOW_TTL_MS = 10 * 60_000;
const MAX_OAUTH_FLOWS = 512;
const APP_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const REPO_PARENT = path.dirname(APP_ROOT);
const PRIVATE_EXCLUSIONS = [APP_ROOT, ...(existsSync(path.join(REPO_PARENT, '.git')) ? [REPO_PARENT] : [])];
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu;
const SESSION_TTL_MS = 60 * 60_000;
const COOKIE_ATTRIBUTES = 'Path=/; HttpOnly; Secure; SameSite=Strict';
const MAX_PROVIDER_BYTES = 65536;
const MAX_GRANTS_BYTES = 1024 * 1024;
const unavailable = () => new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
const unauthenticated = () => new HttpError(401, 'UNAUTHENTICATED', 'Connexion ou session non valide.');
const denied = () => new HttpError(403, 'PRODUCT_ACCESS_DENIED', 'Cet accès au portail n’est pas autorisé.');
const limited = () => new HttpError(429, 'LOGIN_RATE_LIMIT', 'Trop de tentatives. Réessayez plus tard.');
const hash = value => createHash('sha256').update(value).digest('hex');

export function httpsOrigin(value) {
  if (typeof value !== 'string') return null;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash &&
      url.pathname === '/' && (value === url.origin || value === url.origin + '/') ? url.origin : null;
  } catch { return null; }
}

function publicProviderKey(key) {
  if (typeof key !== 'string' || key.length > 8192) return false;
  if (/^sb_publishable_[A-Za-z0-9_-]{16,}$/u.test(key)) return true;
  // Legacy anon keys are public configuration. Never accept a service-role key.
  // This is key classification only; no user is authenticated by decoding a JWT.
  if (!/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/u.test(key)) return false;
  try { return JSON.parse(Buffer.from(key.split('.')[1], 'base64url')).role === 'anon'; }
  catch { return false; }
}

function normalizeConfiguration(config) {
  const supabaseUrl = httpsOrigin(config?.supabaseUrl);
  const appOrigin = httpsOrigin(config?.appOrigin);
  if (!supabaseUrl || !appOrigin || !publicProviderKey(config?.publishableKey) ||
      typeof config?.grantsFile !== 'string' || !path.isAbsolute(config.grantsFile)) return null;
  const grantsFile = path.resolve(config.grantsFile);
  for (const root of PRIVATE_EXCLUSIONS) {
    const relative = path.relative(root, grantsFile);
    if (!relative || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) return null;
  }
  const persistent = Boolean(config.sessionDbPath || config.sessionKeyFile);
  if ((config.requirePersistent || process.env.NODE_ENV === 'production') && !persistent) return null;
  // Bascule PostgreSQL (correction du 11 décembre 2026) : quand la base PostgreSQL du portail est
  // configurée, les sessions persistantes y vivent (lib/browser-session-store.mjs). Jusque-là
  // l'adresse n'était jamais transmise au magasin : les sessions restaient dans le fichier SQLite
  // alors que tout le reste était déjà dans PostgreSQL. La clé de session reste obligatoire. Le
  // fichier SQLite devient facultatif; s'il est encore indiqué, ses sessions sont reprises une fois.
  const databaseUrl = persistent && typeof config.databaseUrl === 'string' && config.databaseUrl ? config.databaseUrl : null;
  const dbPathGiven = config.sessionDbPath !== undefined && config.sessionDbPath !== null && config.sessionDbPath !== '';
  if (persistent && (typeof config.sessionKeyFile !== 'string' || !path.isAbsolute(config.sessionKeyFile))) return null;
  if (persistent && (dbPathGiven || !databaseUrl) && (typeof config.sessionDbPath !== 'string' || !path.isAbsolute(config.sessionDbPath))) return null;
  return Object.freeze({ supabaseUrl, appOrigin, publishableKey: config.publishableKey, grantsFile, emailCodeEnabled: config.emailCodeEnabled === true,
    googleEnabled: config.googleEnabled === true,
    // D-060: active seulement quand le secret du hook produit est valide.
    productHint: config.productHint === true,
    ...(persistent ? { ...(dbPathGiven ? { sessionDbPath: path.resolve(config.sessionDbPath) } : {}), sessionKeyFile: path.resolve(config.sessionKeyFile),
      ...(databaseUrl ? { databaseUrl } : {}) } : {}),
    requirePersistent: Boolean(config.requirePersistent) });
}

export function browserSessionConfiguration(env = process.env) {
  return normalizeConfiguration({ supabaseUrl: env.TAKATAK_SUPABASE_URL,
    publishableKey: env.TAKATAK_SUPABASE_PUBLISHABLE_KEY,
    grantsFile: env.BESOINAVOCAT_GRANTS_FILE, appOrigin: env.APP_ORIGIN,
    sessionDbPath: env.BESOINAVOCAT_SESSION_DB_PATH, sessionKeyFile: env.BESOINAVOCAT_SESSION_KEY_FILE,
    // Même base que les dossiers (server.mjs : createStore({ databaseUrl: env.DATABASE_URL })).
    databaseUrl: env.DATABASE_URL,
    requirePersistent: env.NODE_ENV === 'production', emailCodeEnabled: env.BESOINAVOCAT_EMAIL_OTP_ENABLED === 'true',
    googleEnabled: env.BESOINAVOCAT_GOOGLE_SIGNIN_ENABLED === 'true',
    productHint: Boolean(hookSecretKey(env.BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET)) });
}

function cookieToken(header) {
  if (typeof header !== 'string' || header.length > 16384) return null;
  const matches = header.split(';').map(part => part.trim()).filter(part => part.split('=', 1)[0].trim() === BROWSER_SESSION_COOKIE);
  if (matches.length !== 1) return null;
  const match = matches[0].match(/^__Host-ba_session=([A-Za-z0-9_-]{43})$/u);
  if (!match || Buffer.from(match[1], 'base64url').toString('base64url') !== match[1]) return null;
  return match[1];
}

function flowCookie(header) {
  if (typeof header !== 'string' || header.length > 16384) return null;
  const matches = header.split(';').map(part => part.trim()).filter(part => part.split('=', 1)[0].trim() === OAUTH_FLOW_COOKIE);
  if (matches.length !== 1) return null;
  const match = matches[0].match(/^__Host-ba_oauth=([A-Za-z0-9_-]{43})$/u);
  return match ? match[1] : null;
}

function headerValue(req, name) {
  if (Array.isArray(req.rawHeaders)) {
    const count = req.rawHeaders.filter((value, index) => index % 2 === 0 && value.toLowerCase() === name).length;
    if (count !== 1) return null;
  }
  const value = req.headers?.get ? req.headers.get(name) : req.headers?.[name];
  return typeof value === 'string' ? value : null;
}

export function assertBrowserMutation(req, appOrigin) {
  if (!httpsOrigin(appOrigin) || headerValue(req, 'origin') !== appOrigin ||
      headerValue(req, 'x-requested-with') !== 'XMLHttpRequest') {
    throw new HttpError(403, 'CSRF_REJECTED', 'Origine de la demande non autorisée.');
  }
}

// Habilitation : le fichier privé de grants d'abord; sinon la source supplémentaire du serveur (comptes avocats
// inscrits eux-mêmes, lib/lawyer-accounts.mjs), relue elle aussi à chaque requête. Même forme, même tenant obligatoire.
async function readGrant(config, subject, extraGrants) {
  let handle;
  try {
    const target = await realpath(config.grantsFile);
    for (const root of PRIVATE_EXCLUSIONS) {
      const relative = path.relative(await realpath(root), target);
      if (!relative || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) throw unavailable();
    }
    if ((await lstat(config.grantsFile)).isSymbolicLink()) throw unavailable();
    handle = await open(config.grantsFile, 'r');
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > MAX_GRANTS_BYTES ||
        (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) throw unavailable();
    const buffer = Buffer.alloc(MAX_GRANTS_BYTES + 1);
    const { bytesRead } = await handle.read(buffer, 0, buffer.length, 0);
    if (bytesRead > MAX_GRANTS_BYTES) throw unavailable();
    const payload = JSON.parse(buffer.subarray(0, bytesRead).toString('utf8'));
    if (!payload || Object.keys(payload).length !== 2 || payload.version !== 1 ||
        !payload.grants || typeof payload.grants !== 'object' || Array.isArray(payload.grants) ||
        Object.keys(payload.grants).length > 2048) throw unavailable();
    for (const [id, grant] of Object.entries(payload.grants)) {
      if (!UUID.test(id) || !grant || Object.keys(grant).length !== 3 ||
          !externalIdentifier(grant.tenantId) || grant.product !== 'besoinavocat' || typeof grant.active !== 'boolean') throw unavailable();
    }
    const grant = Object.hasOwn(payload.grants, subject) ? payload.grants[subject] : null;
    if (grant && grant.active) return Object.freeze({ subject, tenantId: grant.tenantId, product: 'besoinavocat', active: true });
    if (grant) throw denied();
    const extra = typeof extraGrants === 'function' ? await extraGrants(subject) : null;
    if (!extra || extra.subject !== subject || !externalIdentifier(extra.tenantId) || extra.product !== 'besoinavocat' || extra.active !== true) throw denied();
    return Object.freeze({ subject, tenantId: extra.tenantId, product: 'besoinavocat', active: true });
  } catch (error) {
    if (error instanceof HttpError) throw error;
    throw unavailable();
  } finally { await handle?.close(); }
}

export function createBrowserSessions({ config = browserSessionConfiguration(), fetchImpl = fetch, now = Date.now, extraGrants = null, sessionCutoff = null } = {}) {
  const settings = normalizeConfiguration(config);
  let sessions = null;
  try { if (settings) sessions = createSessionStore(settings); } catch { /* fail closed; no private paths or provider details logged */ }

  async function provider(endpoint, options) {
    if (!settings || !sessions) throw unavailable();
    try {
      const response = await fetchImpl(settings.supabaseUrl + endpoint, {
        ...options, redirect: 'error', signal: AbortSignal.timeout(5000),
        headers: { Accept: 'application/json', apikey: settings.publishableKey, ...options.headers },
      });
      if ([400, 401, 403, 422].includes(response.status)) { await response.body?.cancel(); throw unauthenticated(); }
      if (response.status === 429) { await response.body?.cancel(); throw limited(); }
      if (!response.ok || !/^application\/json(?:\s*;|$)/iu.test(response.headers.get('content-type') ?? '') ||
          Number(response.headers.get('content-length') ?? 0) > MAX_PROVIDER_BYTES) {
        await response.body?.cancel(); throw unavailable();
      }
      const chunks = []; let length = 0;
      for await (const chunk of response.body) {
        length += chunk.length;
        if (length > MAX_PROVIDER_BYTES) throw unavailable();
        chunks.push(chunk);
      }
      const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      if (!result || typeof result !== 'object' || Array.isArray(result)) throw unavailable();
      return result;
    } catch (error) {
      if (error instanceof HttpError) throw error;
      throw unavailable();
    }
  }

  async function verifiedSubject(accessToken, expectedEmail) { return (await verifiedUser(accessToken, expectedEmail)).id; }

  async function verifiedUser(accessToken, expectedEmail) {
    const user = await provider('/auth/v1/user', { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` } });
    if (typeof user.id !== 'string' || !UUID.test(user.id) || user.is_anonymous === true ||
        typeof user.email_confirmed_at !== 'string' || !Number.isFinite(Date.parse(user.email_confirmed_at)) ||
        (user.banned_until && (!Number.isFinite(Date.parse(user.banned_until)) || Date.parse(user.banned_until) > now())) ||
        (expectedEmail !== undefined && (typeof user.email !== 'string' || user.email.trim().toLowerCase() !== expectedEmail))) throw unauthenticated();
    const email = typeof user.email === 'string' && user.email.length <= 320 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(user.email.trim()) ? user.email.trim().toLowerCase() : null;
    const meta = user.user_metadata && typeof user.user_metadata === 'object' ? user.user_metadata : {};
    const rawName = [meta.full_name, meta.name].find(value => typeof value === 'string' && value.trim());
    const name = rawName ? rawName.replace(/[\u0000-\u001f\u007f]/gu, '').trim().slice(0, 160) || null : null;
    return { id: user.id, email, name };
  }

  function loginEmail(email, clientKey) {
    if (!settings || !sessions) throw unavailable();
    if (typeof email !== 'string' || email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email.trim()) ||
        typeof clientKey !== 'string' || clientKey.length > 256) throw unauthenticated();
    return email.trim().toLowerCase();
  }

  async function establishSession(result, startedAt, reservation, expectedEmail, onVerified) {
    // The refresh token is deliberately discarded; no automatic renewal or persistence.
    delete result.refresh_token;
    const accessToken = result.access_token;
    if (typeof accessToken !== 'string' || accessToken.length > 8192 || !/^[A-Za-z0-9._~+\/-]+=*$/u.test(accessToken) ||
        typeof result.token_type !== 'string' || result.token_type.toLowerCase() !== 'bearer' || !Number.isSafeInteger(result.expires_in) || result.expires_in <= 0 ||
        (result.expires_at !== undefined && (!Number.isSafeInteger(result.expires_at) || result.expires_at <= 0))) throw unavailable();
    const expiresAt = Math.min(startedAt + SESSION_TTL_MS, startedAt + result.expires_in * 1000,
      result.expires_at === undefined ? Infinity : result.expires_at * 1000);
    const verified = await verifiedUser(accessToken, expectedEmail);
    const subject = verified.id;
    if (result.user?.id !== subject || expiresAt <= now()) throw unauthenticated();
    // Inscription : le serveur enregistre l'habilitation du compte confirmé juste avant qu'elle soit relue.
    if (typeof onVerified === 'function') await onVerified(subject, expectedEmail ?? verified.email, { name: verified.name });
    const identity = await readGrant(settings, subject, extraGrants);
    if (expiresAt <= now()) throw unauthenticated();
    const token = randomBytes(32).toString('base64url');
    await sessions.set(hash(token), { accessToken, subject, tenantId: identity.tenantId, expiresAt, issuedAt: now() }, now(), reservation);
    return Object.freeze({ identity, expiresAt,
      setCookie: `${BROWSER_SESSION_COOKIE}=${token}; ${COOKIE_ATTRIBUTES}; Max-Age=${Math.max(0, Math.floor((expiresAt - now()) / 1000))}` });
  }

  async function login(email, password, { clientKey = 'unknown' } = {}) {
    const normalizedEmail = loginEmail(email, clientKey);
    if (typeof password !== 'string' || password.length < 1 || password.length > 4096) throw unauthenticated();
    let reservation;
    try {
      reservation = await sessions.reserveLogin(normalizedEmail, clientKey, now());
      const startedAt = now();
      const result = await provider('/auth/v1/token?grant_type=password', { method: 'POST',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: normalizedEmail, password }) });
      return await establishSession(result, startedAt, reservation);
    } finally { if (reservation) await Promise.resolve(sessions.release(reservation)).catch(() => {}); }
  }

  // createUser: true = inscription (le fournisseur crée le compte au premier code); false = connexion seule.
  async function requestEmailCode(email, { clientKey = 'unknown', createUser = false } = {}) {
    if (settings?.emailCodeEnabled !== true) throw unavailable();
    const normalizedEmail = loginEmail(email, clientKey);
    // Share the same durable account/client/global budgets with verification and password login.
    let reservation;
    try {
      reservation = await sessions.reserveLogin(normalizedEmail, clientKey, now());
      try {
        const endpoint = settings.productHint ? `/auth/v1/otp?redirect_to=${encodeURIComponent(`${settings.appOrigin}/auth/callback`)}` : '/auth/v1/otp';
        await provider(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail, create_user: createUser === true }) });
      } catch (error) {
        // Provider account-specific rejection/rate limits must not enumerate accounts.
        // Local admission limits above remain a genuine, uniform 429 response.
        if (!(error instanceof HttpError) || ![401, 429].includes(error.status)) throw error;
      }
      return Object.freeze({ accepted: true,
        message: createUser === true ? 'Un code vous a été envoyé par courriel pour confirmer votre adresse. Consultez votre courriel et vos indésirables.'
          : 'Si cette adresse correspond à un compte existant, un code pourra être envoyé. Consultez votre courriel et vos indésirables.' });
    } finally { if (reservation) await Promise.resolve(sessions.release(reservation)).catch(() => {}); }
  }

  async function verifyEmailCode(email, code, { clientKey = 'unknown', onVerified = null } = {}) {
    if (settings?.emailCodeEnabled !== true) throw unavailable();
    const normalizedEmail = loginEmail(email, clientKey);
    // Preserve leading zeroes and accept the provider-configured length (6–10 digits).
    if (typeof code !== 'string' || !/^[0-9]{6,10}$/u.test(code)) throw unauthenticated();
    let reservation;
    try {
      reservation = await sessions.reserveLogin(normalizedEmail, clientKey, now());
      const startedAt = now();
      const result = await provider('/auth/v1/verify', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, token: code, type: 'email' }) });
      return await establishSession(result, startedAt, reservation, normalizedEmail, onVerified);
    } finally { if (reservation) await Promise.resolve(sessions.release(reservation)).catch(() => {}); }
  }

  // Parcours Google : le vérificateur PKCE reste sur le serveur; le navigateur ne voit que l'adresse de Google et un
  // identifiant de parcours opaque. intent = { signup: { name } } pour une inscription (consentement déjà donné).
  const oauthFlows = new Map();
  const pruneFlows = time => { for (const [id, flow] of oauthFlows) if (flow.expires <= time) oauthFlows.delete(id); };
  function googleStart({ intent = null } = {}) {
    if (settings?.googleEnabled !== true || !sessions) throw unavailable();
    const time = now(); pruneFlows(time);
    if (oauthFlows.size >= MAX_OAUTH_FLOWS) throw limited();
    const flowId = randomBytes(32).toString('base64url');
    const verifier = randomBytes(48).toString('base64url');
    const challenge = createHash('sha256').update(verifier).digest('base64url');
    oauthFlows.set(hash(flowId), { verifier, intent, expires: time + OAUTH_FLOW_TTL_MS });
    const location = `${settings.supabaseUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(settings.appOrigin + '/auth/callback')}` +
      `&code_challenge=${challenge}&code_challenge_method=s256`;
    return Object.freeze({ location, setCookie: `${OAUTH_FLOW_COOKIE}=${flowId}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${OAUTH_FLOW_TTL_MS / 1000}` });
  }
  const clearFlowCookie = `${OAUTH_FLOW_COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
  async function googleCallback(cookieHeader, code, { clientKey = 'unknown', onVerified = null } = {}) {
    if (settings?.googleEnabled !== true || !sessions) throw unavailable();
    const flowId = flowCookie(cookieHeader);
    const key = flowId ? hash(flowId) : null;
    const flow = key ? oauthFlows.get(key) : null;
    if (key) oauthFlows.delete(key); // usage unique, réussite ou échec
    if (!flow || flow.expires <= now() || typeof code !== 'string' || !/^[A-Za-z0-9._~-]{8,512}$/u.test(code) ||
        typeof clientKey !== 'string' || clientKey.length > 256) throw unauthenticated();
    let reservation;
    try {
      reservation = await sessions.reserveLogin(`oauth-${key.slice(0, 32)}@oauth.invalid`, clientKey, now());
      const startedAt = now();
      const result = await provider('/auth/v1/token?grant_type=pkce', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ auth_code: code, code_verifier: flow.verifier }) });
      const session = await establishSession(result, startedAt, reservation, undefined,
        typeof onVerified === 'function' ? (subject, email, profile) => onVerified(subject, email, { ...profile, intent: flow.intent }) : null);
      return Object.freeze({ ...session, clearFlowCookie });
    } finally { if (reservation) await Promise.resolve(sessions.release(reservation)).catch(() => {}); }
  }

  async function resolve(cookieHeader) {
    if (!settings || !sessions) throw unavailable();
    const token = cookieToken(cookieHeader);
    const key = token ? hash(token) : null;
    const session = key ? await sessions.get(key, now()) : null;
    if (!session) throw unauthenticated();
    // Lot 65 : « Déconnecter mes autres appareils ». Une session ouverte avant la coupure est refusée, sauf celle qui l'a demandée.
    const cut = typeof sessionCutoff === 'function' ? await sessionCutoff(session.tenantId, session.subject) : null;
    if (cut && (Number(session.issuedAt) || 0) <= cut.cutoff && key !== cut.keepKey) { await Promise.resolve(sessions.delete(key)).catch(() => {}); throw unauthenticated(); }
    let reservation;
    try {
      reservation = await sessions.reserveResolve(now());
      const subject = await verifiedSubject(session.accessToken);
      if (subject !== session.subject) throw unauthenticated();
      const identity = await readGrant(settings, subject, extraGrants);
      if (identity.tenantId !== session.tenantId) throw unauthenticated();
      // Logout or expiry during a provider request must not revive a session.
      if (!(await sessions.isCurrent(key, session, now()))) throw unauthenticated();
      return identity;
    } catch (error) {
      if (error instanceof HttpError && [401, 403].includes(error.status)) await Promise.resolve(sessions.delete(key)).catch(() => {});
      else if (error instanceof HttpError && error.status === 503) {
        // The session was readable a moment ago: if it cannot be read again, it is gone (the
        // store closed under us while resolving) rather than the service being broken.
        let readable = false;
        try { readable = Boolean(await sessions.get(key, now())); } catch { readable = false; }
        if (!readable) throw unauthenticated();
        // Certification passe 1 : « La connexion est momentanément indisponible »
        // s'affichait dans Réglages alors que l'utilisateur était connecté et vérifié.
        // Le problème est la vérification de la session, pas la connexion : le dire,
        // sans changer le statut ni le code (IDENTITY_UNAVAILABLE).
        throw new HttpError(503, error.code, 'La vérification de la session est momentanément indisponible. Réessayez dans un instant.');
      }
      throw error;
    } finally { if (reservation) await Promise.resolve(sessions.release(reservation)).catch(() => {}); }
  }

  // Empreinte du jeton de cette session (jamais le jeton) : sert à garder la session qui déconnecte les autres.
  function sessionKey(cookieHeader) { const token = cookieToken(cookieHeader); return token ? hash(token) : null; }

  function logout(cookieHeader) {
    const token = cookieToken(cookieHeader);
    if (token && sessions) Promise.resolve(sessions.delete(hash(token))).catch(() => {});
    return { setCookie: `${BROWSER_SESSION_COOKIE}=; ${COOKIE_ATTRIBUTES}; Max-Age=0` };
  }

  return Object.freeze({ configured: Boolean(settings && sessions), emailCodeConfigured: Boolean(settings && sessions && settings.emailCodeEnabled),
    googleConfigured: Boolean(settings && sessions && settings.googleEnabled), clearFlowCookie,
    login, requestEmailCode, verifyEmailCode, googleStart, googleCallback, resolve, logout, sessionKey,
    // Où vivent réellement les sessions (« postgres », « sqlite » ou « memory ») : annoncé par /api/health.
    sessionEngine: settings && sessions ? (sessions.engine ?? null) : null,
    assertMutation: req => assertBrowserMutation(req, settings?.appOrigin),
    clear: () => sessions?.close() });
}
