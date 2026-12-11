#!/usr/bin/env node
// Read-only deploy readiness report for the portal container: `node tools/deploy-readiness.mjs`.
// It reads the same environment and /data files as the server and says, line by line, what is ready,
// what is missing and why the cases or the login would not appear. It never prints a secret value,
// never writes, and opens every database read-only. Exit code 1 when a blocking item fails.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createDatabase } from '../lib/db.mjs';
import { reviewerDirectory } from '../lib/intake.mjs';
import { apiKeyConfiguration } from '../lib/api-keys.mjs';
import { telephonyConfiguration } from '../lib/telephony.mjs';
import { AMAZON_SHARED_SECRET_NAME, amazonCatalog, amazonConfiguration } from '../lib/billing-amazon.mjs';

function httpsOrigin(value) {
  if (typeof value !== 'string' || value.length > 300) return null;
  try { const url = new URL(value); return url.protocol === 'https:' && url.origin === value && !url.username && !url.password ? value : null; }
  catch { return null; }
}

function mode(file) { return statSync(file).mode & 0o777; }
const octal = value => '0' + value.toString(8);
const INTAKE_APP_ID = 0x4241494e; // the same marker lib/intake.mjs writes

// Opens the portal database (PostgreSQL when DATABASE_URL is set, the SQLite file otherwise).
// The report only issues SELECTs, never writes.
function openDb({ databaseUrl, dbPath }) { return createDatabase({ databaseUrl: databaseUrl ?? null, dbPath }); }

export async function readiness(env = process.env) {
  const items = [];
  const add = (level, area, message) => items.push({ level, area, message });

  // Runtime
  if (env.NODE_ENV !== 'production') add('warn', 'runtime', 'NODE_ENV is not "production": sessions are not required to persist.');
  if (env.BESOINAVOCAT_TRUST_PROXY !== '1') add('warn', 'runtime', 'BESOINAVOCAT_TRUST_PROXY is not 1: behind the Coolify proxy every visitor shares one rate limit.');
  const appOrigin = httpsOrigin(env.APP_ORIGIN);
  if (appOrigin) add('ok', 'runtime', `APP_ORIGIN is ${appOrigin}.`);
  else add('fail', 'runtime', 'APP_ORIGIN must be the portal https origin, for example https://portail.besoinavocat.ca (no path, no trailing slash).');

  // Cases: the corpus database and its files.
  const dbPath = env.DATABASE_PATH, blobDir = env.BLOB_DIR;
  if (env.DATABASE_URL) {
    try {
      const db = openDb({ databaseUrl: env.DATABASE_URL });
      try {
        const count = async sql => { try { return (await db.prepare(sql).get()).n; } catch { return null; } };
        const cases = await count('SELECT count(*) AS n FROM cases'), members = await count('SELECT count(*) AS n FROM members'),
          documents = await count('SELECT count(*) AS n FROM documents');
        if (cases === null) add('fail', 'cases', 'PostgreSQL database has no cases table: wrong database?');
        else add(cases > 0 ? 'ok' : 'warn', 'cases', `${cases} case(s), ${documents ?? 0} document(s), ${members ?? 0} membership(s) in PostgreSQL (DATABASE_URL).`);
      } finally { await db.close(); }
    } catch { add('fail', 'cases', 'PostgreSQL database at DATABASE_URL cannot be opened.'); }
  } else if (!dbPath || !existsSync(dbPath)) add('fail', 'cases', `Case database not found at DATABASE_PATH (${dbPath || 'unset'}).`);
  else {
    try {
      const db = openDb({ dbPath });
      try {
        const count = async sql => { try { return (await db.prepare(sql).get()).n; } catch { return null; } };
        const cases = await count('SELECT count(*) AS n FROM cases'), members = await count('SELECT count(*) AS n FROM members'),
          documents = await count('SELECT count(*) AS n FROM documents');
        if (cases === null) add('fail', 'cases', `${dbPath} has no cases table: wrong file?`);
        else add(cases > 0 ? 'ok' : 'warn', 'cases', `${cases} case(s), ${documents ?? 0} document(s), ${members ?? 0} membership(s) in ${dbPath}.`);
      } finally { await db.close(); }
    } catch { add('fail', 'cases', `Case database at ${dbPath} cannot be opened read-only.`); }
  }
  if (!blobDir || !existsSync(blobDir)) add('fail', 'cases', `Document storage not found at BLOB_DIR (${blobDir || 'unset'}).`);
  const blobKey = env.BESOINAVOCAT_BLOB_KEY_FILE;
  if (!blobKey) add('warn', 'cases', 'Documents are stored unencrypted on disk (BESOINAVOCAT_BLOB_KEY_FILE not set).');
  else if (!existsSync(blobKey) || statSync(blobKey).size !== 32) add('fail', 'cases', `Document key ${blobKey} is missing or not 32 bytes: the server will not start.`);
  else if (mode(blobKey) & 0o077) add('fail', 'cases', `Document key ${blobKey} is ${octal(mode(blobKey))}; it must be 0600 or the server will not start.`);
  else add('ok', 'cases', `New documents are encrypted with ${blobKey}. Back this key up separately: without it, encrypted documents cannot be read.`);

  // Login: Supabase identity, grants, persistent sessions bound to (Supabase URL, APP_ORIGIN).
  const supabaseUrl = httpsOrigin(env.TAKATAK_SUPABASE_URL);
  if (!supabaseUrl) add('fail', 'login', 'TAKATAK_SUPABASE_URL is missing or not an https origin: nobody can sign in.');
  if (!env.TAKATAK_SUPABASE_PUBLISHABLE_KEY) add('fail', 'login', 'TAKATAK_SUPABASE_PUBLISHABLE_KEY is missing (publishable key only, never service_role).');
  if (env.BESOINAVOCAT_EMAIL_OTP_ENABLED === 'true') add('ok', 'login', 'Email login code is enabled. Delivery still depends on the Supabase SMTP sender (domain verified, recipient allowed).');
  else add('warn', 'login', 'BESOINAVOCAT_EMAIL_OTP_ENABLED is not true: only the password form is offered.');
  if (env.BESOINAVOCAT_GOOGLE_SIGNIN_ENABLED === 'true') add('ok', 'login', 'Google sign-in is enabled. The Supabase Redirect URLs must include APP_ORIGIN/** or users land on the Site URL.');
  else add('warn', 'login', 'BESOINAVOCAT_GOOGLE_SIGNIN_ENABLED is not true: the free « Continuer avec Google » button is not offered.');

  const grantsFile = env.BESOINAVOCAT_GRANTS_FILE;
  if (!grantsFile || !existsSync(grantsFile)) add('fail', 'login', `Access grants not found at BESOINAVOCAT_GRANTS_FILE (${grantsFile || 'unset'}): a signed-in person sees no case.`);
  else {
    try {
      const payload = JSON.parse(readFileSync(grantsFile, 'utf8'));
      const count = payload && typeof payload.grants === 'object' && !Array.isArray(payload.grants) ? Object.keys(payload.grants).length : 0;
      add(count > 0 ? 'ok' : 'fail', 'login', `${count} person(s) granted access in ${grantsFile}.`);
      if (mode(grantsFile) & 0o077) add('warn', 'login', `${grantsFile} is ${octal(mode(grantsFile))}; expected 0600.`);
    } catch { add('fail', 'login', `${grantsFile} is not valid JSON.`); }
  }

  const keyFile = env.BESOINAVOCAT_SESSION_KEY_FILE, sessionDb = env.BESOINAVOCAT_SESSION_DB_PATH;
  let fingerprint = null;
  if (!keyFile || !existsSync(keyFile)) add('fail', 'login', `Session key not found at BESOINAVOCAT_SESSION_KEY_FILE (${keyFile || 'unset'}). Create it once (docs/COOLIFY.md); never recreate it.`);
  else {
    const bytes = readFileSync(keyFile);
    if (bytes.length !== 32) add('fail', 'login', `Session key at ${keyFile} is ${bytes.length} bytes; expected 32.`);
    else fingerprint = createHash('sha256').update(bytes).digest('hex');
    bytes.fill(0);
    if (mode(keyFile) & 0o077) add('warn', 'login', `${keyFile} is ${octal(mode(keyFile))}; expected 0600.`);
  }
  if (env.DATABASE_URL && supabaseUrl && appOrigin) {
    // Sessions live in the portal database after the migration: same binding check, no file.
    try {
      const db = openDb({ databaseUrl: env.DATABASE_URL });
      try {
        const meta = Object.fromEntries((await db.prepare('SELECT name,value FROM ba_session_meta').all()).map(row => [row.name, row.value]));
        const expected = JSON.stringify([supabaseUrl, appOrigin]);
        if (meta.binding && meta.binding !== expected) {
          let origin = '';
          try { origin = JSON.parse(meta.binding)[1]; } catch { /* unreadable binding */ }
          add('fail', 'login', `Session store in PostgreSQL was created for ${origin || 'another origin'}, not ${appOrigin}: sign-in answers 503.`);
        } else if (meta.key_fingerprint && fingerprint && meta.key_fingerprint !== fingerprint) {
          add('fail', 'login', 'Session store in PostgreSQL was created with another session key: sign-in answers 503. Restore the original key.');
        } else add('ok', 'login', 'Session store in PostgreSQL matches this origin and key.');
      } finally { await db.close(); }
    } catch { add('warn', 'login', 'Session store in PostgreSQL could not be read (it is created on first sign-in).'); }
  } else if (sessionDb && existsSync(sessionDb) && supabaseUrl && appOrigin) {
    try {
      const db = openDb({ dbPath: sessionDb });
      try {
        const meta = Object.fromEntries((await db.prepare('SELECT name,value FROM ba_session_meta').all()).map(row => [row.name, row.value]));
        const expected = JSON.stringify([supabaseUrl, appOrigin]);
        if (meta.binding && meta.binding !== expected) {
          let origin = '';
          try { origin = JSON.parse(meta.binding)[1]; } catch { /* unreadable binding */ }
          add('fail', 'login', `Session database ${sessionDb} was created for ${origin || 'another origin'}, not ${appOrigin}: sign-in answers 503. ` +
            'Point BESOINAVOCAT_SESSION_DB_PATH to a new file (for example /data/sessions-portail.sqlite); the old one is kept.');
        } else if (meta.key_fingerprint && fingerprint && meta.key_fingerprint !== fingerprint) {
          add('fail', 'login', `Session database ${sessionDb} was created with another session key: sign-in answers 503. Restore the original key or use a new session database file.`);
        } else add('ok', 'login', `Session database ${sessionDb} matches this origin and key.`);
      } finally { await db.close(); }
    } catch { add('warn', 'login', `Session database ${sessionDb} could not be read (it is created on first start).`); }
  } else if (sessionDb) add('ok', 'login', `Session database ${sessionDb} will be created on first sign-in.`);
  else if (!env.DATABASE_URL) add('fail', 'login', 'BESOINAVOCAT_SESSION_DB_PATH is unset.');

  // Requests from the website (intake).
  let origins = null;
  try { origins = JSON.parse(env.BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS || 'null'); } catch { origins = null; }
  if (!Array.isArray(origins) || !origins.length || origins.some(value => !httpsOrigin(value)))
    add('warn', 'requests', 'BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS is not a JSON array of https origins: the request page is closed.');
  else {
    add('ok', 'requests', `Requests accepted from ${origins.join(', ')}.`);
    if (appOrigin && !origins.includes(appOrigin)) add('warn', 'requests', `${appOrigin} is not in BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS: the portal's own /demande page cannot submit.`);
  }
  const intakeDb = env.BESOINAVOCAT_INTAKE_DB_PATH;
  if (intakeDb && existsSync(path.dirname(intakeDb)) && mode(path.dirname(intakeDb)) & 0o077)
    add('fail', 'requests', `${path.dirname(intakeDb)} is ${octal(mode(path.dirname(intakeDb)))}; the request database directory must be 0700.`);
  // The request database itself: unset means no request is accepted or shown; present means its queue is counted.
  if (!intakeDb) add('warn', 'requests', 'BESOINAVOCAT_INTAKE_DB_PATH is unset: no request is accepted and /demandes shows nothing.');
  else if (!existsSync(intakeDb)) add(existsSync(path.dirname(intakeDb)) ? 'ok' : 'fail', 'requests', existsSync(path.dirname(intakeDb))
    ? `Request database ${intakeDb} will be created at first start.` : `Request database directory ${path.dirname(intakeDb)} does not exist.`);
  else if (env.DATABASE_URL) {
    // Requests live in the portal database after the migration: same queue count, no file.
    try {
      const db = openDb({ databaseUrl: env.DATABASE_URL });
      try {
        const hasRequests = await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ba_intakes'").get();
        if (!hasRequests) add('fail', 'requests', 'PostgreSQL database has no ba_intakes table: the server refuses requests.');
        else {
          const counts = { received: 0, in_review: 0, contacted: 0, closed: 0, spam: 0 };
          for (const row of await db.prepare(`SELECT COALESCE(r.status, 'received') AS status, COUNT(*) AS n FROM ba_intakes i
            LEFT JOIN ba_intake_reviews r ON r.reference = i.reference GROUP BY 1`).all()) counts[row.status] = row.n;
          const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
          add(counts.received ? 'warn' : 'ok', 'requests', `${total} request(s) in PostgreSQL (DATABASE_URL): ${counts.received} waiting, ${counts.in_review} in review, ${counts.contacted} contacted, ${counts.closed} closed, ${counts.spam} spam.`);
        }
      } finally { await db.close(); }
    } catch { add('fail', 'requests', 'Request database in PostgreSQL cannot be opened.'); }
  } else {
    try {
      const db = openDb({ dbPath: intakeDb });
      try {
        const id = (await db.prepare('PRAGMA application_id').get()).application_id;
        const hasRequests = await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ba_intakes'").get();
        if (id !== INTAKE_APP_ID || !hasRequests) add('fail', 'requests', `${intakeDb} is not the request database (another application id or no ba_intakes table): the server refuses it and no request is accepted.`);
        else {
          const counts = { received: 0, in_review: 0, contacted: 0, closed: 0, spam: 0 };
          for (const row of await db.prepare(`SELECT COALESCE(r.status, 'received') AS status, COUNT(*) AS n FROM ba_intakes i
            LEFT JOIN ba_intake_reviews r ON r.reference = i.reference GROUP BY 1`).all()) counts[row.status] = row.n;
          const total = Object.values(counts).reduce((sum, n) => sum + n, 0);
          add(counts.received ? 'warn' : 'ok', 'requests', `${total} request(s) in ${intakeDb}: ${counts.received} waiting, ${counts.in_review} in review, ${counts.contacted} contacted, ${counts.closed} closed, ${counts.spam} spam.`);
        }
      } finally { await db.close(); }
    } catch { add('fail', 'requests', `Request database ${intakeDb} cannot be opened read-only.`); }
  }
  if (env.BESOINAVOCAT_INTAKE_REQUEST_ENABLED === 'true') add('ok', 'requests', 'The detailed request form is open.');
  else add('warn', 'requests', 'BESOINAVOCAT_INTAKE_REQUEST_ENABLED is not true: only the short request is open (open it after the consent text is reviewed).');
  // The same parser as the server: one malformed entry empties the whole list, and the report must say so.
  let reviewers = [];
  try { reviewers = JSON.parse(env.BESOINAVOCAT_INTAKE_REVIEWERS || '[]'); } catch { reviewers = null; }
  const directory = reviewerDirectory(env.BESOINAVOCAT_INTAKE_REVIEWERS);
  if (!Array.isArray(reviewers)) add('warn', 'requests', 'BESOINAVOCAT_INTAKE_REVIEWERS is not a JSON array: nobody can read received requests at /demandes.');
  else if (reviewers.length && !directory.length) add('fail', 'requests', 'BESOINAVOCAT_INTAKE_REVIEWERS has an invalid or duplicate entry (each one is a subject or {subject, name}, 32 at most): the server ignores the whole list and nobody can read received requests at /demandes.');
  else add(directory.length ? 'ok' : 'warn', 'requests', `${directory.length} team member(s) can read received requests at /demandes${directory.length ? ` (${directory.filter(entry => entry.name).length} with a display name)` : ''}.`);

  // Service à la clientèle (lot 52) : les réviseurs des demandes répondent déjà; BESOINAVOCAT_SUPPORT_AGENTS en ajoute.
  const supportAgents = reviewerDirectory(env.BESOINAVOCAT_SUPPORT_AGENTS);
  if (env.BESOINAVOCAT_SUPPORT_AGENTS && !supportAgents.length) add('fail', 'support', 'BESOINAVOCAT_SUPPORT_AGENTS has an invalid entry (same format as BESOINAVOCAT_INTAKE_REVIEWERS): the server ignores the whole list.');
  else add(supportAgents.length || directory.length ? 'ok' : 'warn', 'support', `${new Set([...supportAgents, ...directory].map(entry => entry.subject)).size} person(s) answer help requests (support queue in Réglages).`);

  // Platform API keys (site besoinavocat.ca, TAKATAK tools): optional; a malformed list disables every key.
  const apiKeys = apiKeyConfiguration(env);
  if (apiKeys.malformed) add('fail', 'api', 'BESOINAVOCAT_API_KEYS is not a valid JSON array of {id, name, sha256, scopes}: every platform key is ignored and /api/v1 refuses all calls.');
  else if (apiKeys.configured) add('ok', 'api', `${apiKeys.keys.length} platform API key(s) accepted on /api/v1: ${apiKeys.keys.map(entry => `${entry.id} [${entry.scopes.join(' ')}]`).join(', ')}.`);
  else add('warn', 'api', 'No BESOINAVOCAT_API_KEYS: the site and the owner\'s tools cannot call /api/v1 (create one with node platform/tools/api-key.mjs).');

  // Connectors are optional; report only whether the encryption key exists.
  const integrationsKey = env.BESOINAVOCAT_INTEGRATIONS_KEY_FILE;
  const anyConnector = ['ZOOM', 'MICROSOFT', 'GOOGLE', 'DOCUSIGN', 'CLIO', 'QUICKBOOKS'].some(p => env[`BESOINAVOCAT_${p}_CLIENT_ID`] && env[`BESOINAVOCAT_${p}_CLIENT_SECRET`]);
  if (!integrationsKey) add('warn', 'connectors', 'BESOINAVOCAT_INTEGRATIONS_KEY_FILE is unset: Zoom, Outlook, Google and the other connectors stay off.');
  else if (!existsSync(integrationsKey)) add(anyConnector ? 'ok' : 'warn', 'connectors', anyConnector ? 'Connector key file will be created at start (D-048). Back it up privately once created.' : 'No connector credentials yet: Zoom, Outlook, Google and the other connectors stay off.');
  for (const [name, value] of [['DOCUSIGN', 'production'], ['QUICKBOOKS', 'production']]) {
    if (env[`BESOINAVOCAT_${name}_CLIENT_ID`] && env[`BESOINAVOCAT_${name}_ENVIRONMENT`] !== value) add('warn', 'connectors', `BESOINAVOCAT_${name}_ENVIRONMENT is not ${value}: this connector reaches the provider's test environment only.`);
  }

  // Phone calls through MIMT and the built-in video room. Only names and counts are reported.
  const mimtMissing = ['BESOINAVOCAT_MIMT_API_KEY', 'BESOINAVOCAT_MIMT_WEBHOOK_SECRET'].filter(name => !env[name]);
  if (mimtMissing.length) add('warn', 'calls', `Phone calls are off: ${mimtMissing.join(' and ')} not set.`);
  else add('ok', 'calls', 'MIMT key and webhook secret are set (MIMT still checks their validity on the first call).');
  if (!env.BESOINAVOCAT_MIMT_PUBLIC_NUMBER) add('warn', 'calls', 'BESOINAVOCAT_MIMT_PUBLIC_NUMBER is not set: the public line does not ring the team.');
  else if (telephonyConfiguration(env).publicNumberInvalid) add('fail', 'calls', 'BESOINAVOCAT_MIMT_PUBLIC_NUMBER is not a 10-digit Canadian or US number (expected form +1XXXXXXXXXX): the server ignores it and the public line does not ring the team.');
  else add(mimtMissing.length ? 'warn' : 'ok', 'calls', mimtMissing.length ? 'BESOINAVOCAT_MIMT_PUBLIC_NUMBER is set but the MIMT key or webhook secret is missing: the public line stays off.' : 'Public number is set and valid. It is in service once MIMT accepts the team group on it with an active lawyer (/api/health then says publicLine: true); after changing the number, a team lawyer synchronizes the group in « Équipe ».');
  let team = [];
  try { team = JSON.parse(env.BESOINAVOCAT_TEAM_MEMBERS || '[]'); } catch { team = null; }
  if (!Array.isArray(team)) add('warn', 'calls', 'BESOINAVOCAT_TEAM_MEMBERS is not a JSON array of "tenantId/subject".');
  else add(team.length ? 'ok' : 'warn', 'calls', `${team.length} lawyer(s) answer the public line (BESOINAVOCAT_TEAM_MEMBERS).`);
  // Amazon Appstore purchases of the native app (Receipt Verification Service). Names and counts only.
  const amazon = amazonConfiguration(env);
  if (!env[AMAZON_SHARED_SECRET_NAME]) add('warn', 'amazon', `${AMAZON_SHARED_SECRET_NAME} is not set: the Amazon app cannot sell Membre or Premium (the screen says purchases are not open yet).`);
  else if (!amazon.configured) add('fail', 'amazon', `${AMAZON_SHARED_SECRET_NAME} is not usable (16 to 512 printable characters, no space): Amazon purchases stay closed.`);
  else add('ok', 'amazon', `Amazon shared key is set. Console terms the portal recognizes: ${amazonCatalog().filter(term => term.withinCap).map(term => term.sku).join(', ')}.`);
  if (env.BESOINAVOCAT_AMAZON_RVS_SANDBOX === 'true') add('warn', 'amazon', 'BESOINAVOCAT_AMAZON_RVS_SANDBOX is true: App Tester (test) receipts activate real plans. Remove it before the app is resubmitted to Amazon.');
  else if (env.BESOINAVOCAT_AMAZON_RVS_SANDBOX) add('warn', 'amazon', 'BESOINAVOCAT_AMAZON_RVS_SANDBOX is set to something other than "true": it has no effect. Remove it.');

  if (!env.BESOINAVOCAT_TURN_URLS || !env.BESOINAVOCAT_TURN_SECRET)
    add('warn', 'video', 'No TURN relay (BESOINAVOCAT_TURN_URLS and BESOINAVOCAT_TURN_SECRET): video may fail on strict office or mobile networks.');
  else add('ok', 'video', 'TURN relay configured for video.');

  return items;
}

export function report(items) {
  const mark = { ok: 'OK  ', warn: 'WARN', fail: 'FAIL' };
  const lines = items.map(item => `${mark[item.level]} ${item.area.padEnd(10)} ${item.message}`);
  const fails = items.filter(item => item.level === 'fail').length;
  lines.push('', fails ? `${fails} blocking item(s).` : 'No blocking item.');
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const items = await readiness();
  console.log(report(items));
  process.exitCode = items.some(item => item.level === 'fail') ? 1 : 0;
}
