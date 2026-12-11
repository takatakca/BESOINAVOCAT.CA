// Lot 65 : « Déconnecter mes autres appareils » et relance unique d'une lecture refusée par le plafond de requêtes.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile, readFile } from 'node:fs/promises';
import { randomBytes } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createBrowserSessions } from '../lib/browser-session.mjs';
import { createLoginDevices } from '../lib/login-devices.mjs';
import { createSecurityActivity } from '../lib/security-activity.mjs';
import { createApp } from '../server.mjs';

const SUBJECT = '11111111-1111-4111-8111-111111111111';
const cookie = login => login.setCookie.split(';')[0];
const json = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

async function fixture(t, persistent) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-sign-out-'));
  const config = { supabaseUrl: 'https://auth.example.test', appOrigin: 'https://portal.example.test', publishableKey: 'sb_publishable_SYNTHETIC_NOT_A_REAL_KEY',
    grantsFile: path.join(directory, 'grants.json') };
  if (persistent) {
    Object.assign(config, { sessionDbPath: path.join(directory, 'sessions.sqlite'), sessionKeyFile: path.join(directory, 'key.bin'), requirePersistent: true });
    await writeFile(config.sessionKeyFile, randomBytes(32), { mode: 0o600 });
  }
  await writeFile(config.grantsFile, JSON.stringify({ version: 1, grants: { [SUBJECT]: { tenantId: 'synthetic-tenant', product: 'besoinavocat', active: true } } }), { mode: 0o600 });
  let time = Date.parse('2026-12-01T02:00:00Z');
  const db = new DatabaseSync(':memory:');
  const audits = [];
  const devices = createLoginDevices({ db, clock: () => time, audit: (u, c, action) => audits.push(action) });
  const fetchImpl = async url => json(url.includes('/token?')
    ? { access_token: `SYNTHETIC_ACCESS_${time}`, token_type: 'bearer', expires_in: 3600, user: { id: SUBJECT } }
    : { id: SUBJECT, email_confirmed_at: '2026-01-01T00:00:00Z' });
  const sessions = createBrowserSessions({ config, fetchImpl, now: () => time, sessionCutoff: (tenantId, subject) => devices.cutoff(tenantId, subject) });
  assert.equal(sessions.configured, true);
  t.after(async () => { await sessions.clear(); await rm(directory, { recursive: true, force: true }); });
  return { sessions, devices, audits, advance: ms => { time += ms; },
    login: async client => (await sessions.login('synthetic@example.test', 'SYNTHETIC_PASSWORD', { clientKey: client })) };
}

for (const persistent of [false, true]) {
  test(`lot 65: signing out other devices ends every older session but this one (${persistent ? 'sqlite' : 'memory'} store)`, async t => {
    const f = await fixture(t, persistent);
    const phone = cookie(await f.login('phone'));
    await f.advance(1000);
    const laptop = cookie(await f.login('laptop'));
    const identity = await f.sessions.resolve(phone);
    assert.equal(identity.subject, SUBJECT);
    assert.equal((await f.sessions.resolve(laptop)).subject, SUBJECT);
    const key = f.sessions.sessionKey(phone);
    assert.match(key, /^[a-f0-9]{64}$/u, 'only a hash of the token, never the token');
    assert.notEqual(key, phone.split('=')[1]);
    await f.advance(1000);
    const result = await f.devices.signOutOthers(identity, key);
    assert.equal(result.signedOutOthers, true);
    assert.deepEqual(f.audits, ['security.sign_out_others']);
    assert.equal((await f.sessions.resolve(phone)).subject, SUBJECT, 'the device that asked stays signed in');
    await assert.rejects(f.sessions.resolve(laptop), error => error.status === 401);
    await assert.rejects(f.sessions.resolve(laptop), error => error.status === 401, 'the old session is gone for good');
    await f.advance(1000);
    const again = cookie(await f.login('laptop'));
    assert.equal((await f.sessions.resolve(again)).subject, SUBJECT, 'a new code opens a fresh session');
    assert.equal(f.sessions.sessionKey('autre=1'), null);
  });
}

test('lot 65: the cutoff is per person and the activity journal names it', async () => {
  const db = new DatabaseSync(':memory:');
  await db.exec(`CREATE TABLE audit_events (tenantId TEXT, subject TEXT, caseId TEXT, action TEXT, details TEXT, createdAt TEXT);
    CREATE TABLE cases (tenantId TEXT, id TEXT, title TEXT); CREATE TABLE members (tenantId TEXT, caseId TEXT, subject TEXT, role TEXT);`);
  const now = Date.parse('2026-12-01T02:00:00Z');
  const audit = async (u, c, action, t, d) => await db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?)').run(u.tenantId, u.subject, c, action, JSON.stringify(d ?? {}), new Date(now).toISOString());
  const devices = createLoginDevices({ db, audit, clock: () => now });
  const me = { tenantId: 't1', subject: 'moi' };
  assert.equal(await devices.cutoff('t1', 'moi'), null);
  await assert.rejects(devices.signOutOthers(me, ''), /browser session/u);
  await devices.signOutOthers(me, 'a'.repeat(64));
  assert.deepEqual({ ...(await devices.cutoff('t1', 'moi')) }, { cutoff: now, keepKey: 'a'.repeat(64) });
  assert.equal(await devices.cutoff('t1', 'autre'), null);
  const activity = await createSecurityActivity({ db, clock: () => now + 1000 }).read(me);
  assert.equal(activity.mine[0].label, 'Autres appareils déconnectés');
});

test('lot 65: bearer callers cannot sign out others; the security panel says when the button applies', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-sign-out-http-'));
  const users = { a: { subject: 'personne-fictive', tenantId: 't1', product: 'besoinavocat', active: true } };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => users[t] ?? null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const headers = { Authorization: 'Bearer a', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' };
    const activity = await (await fetch(`${base}/api/security/activity`, { headers })).json();
    assert.equal(activity.canSignOutOthers, false);
    const refused = await fetch(`${base}/api/security/sign-out-others`, { method: 'POST', headers, body: '{}' });
    assert.equal(refused.status, 409);
    assert.equal((await refused.json()).error.code, 'SESSION_REQUIRED');
    assert.equal((await fetch(`${base}/api/security/sign-out-others`, { headers })).status, 405);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 65: the portal retries a refused read once after the pause, never a write; the panel arms before acting', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(app, /response\.status === 429 && \['GET', 'HEAD'\]\.includes\(method\) && !options\.rateRetried/u);
  assert.match(app, /Math\.min\(5, Math\.max\(1, Number\(response\.headers\.get\('Retry-After'\)\)/u);
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(live, /if \(!signOutArmed\) \{ signOutArmed = true; repaint\('security'\); return; \}/u);
  assert.match(live, /Confirmer : déconnecter les autres appareils/u);
  assert.match(live, /o\.canSignOutOthers \?/u);
});
