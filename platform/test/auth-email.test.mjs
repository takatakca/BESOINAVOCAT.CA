// D-060 (décision de Matt, 9 décembre 2026) : un expéditeur par produit. Le courriel du code de BesoinAvocat part
// de avis@besoinavocat.ca, par le SMTP du portail, sur appel signé (Standard Webhooks) du routeur d'identité TAKATAK.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { authEmailConfiguration, createAuthEmail, hookSecretKey, renderAuthCodeEmail, verifyHookSignature } from '../lib/auth-email.mjs';
import { browserSessionConfiguration, createBrowserSessions } from '../lib/browser-session.mjs';
import { createApp } from '../server.mjs';

const KEY_BYTES = Buffer.alloc(32, 9);
const SECRET = `v1,whsec_${KEY_BYTES.toString('base64')}`;
const OTHER_SECRET = `v1,whsec_${Buffer.alloc(32, 4).toString('base64')}`;
const MAIL = {
  APP_ORIGIN: 'https://portail.example.test',
  BESOINAVOCAT_EMAIL_FROM: 'Avis BesoinAvocat <avis@besoinavocat.example.test>',
  BESOINAVOCAT_SMTP_HOST: 'mail.besoinavocat.example.test',
  BESOINAVOCAT_SMTP_USER: 'avis@besoinavocat.example.test',
  BESOINAVOCAT_SMTP_PASSWORD: 'mot de passe fictif',
};
const NOW = Date.parse('2026-12-10T06:30:00Z');
const CODE = '481516';

function sign(body, { secret = KEY_BYTES, id = 'msg_synthetic_0001', at = NOW } = {}) {
  const timestamp = String(Math.floor(at / 1000));
  const signature = createHmac('sha256', secret).update(`${id}.${timestamp}.${body}`).digest('base64');
  return { 'webhook-id': id, 'webhook-timestamp': timestamp, 'webhook-signature': `v1,${signature}` };
}
const payload = (action = 'magiclink', email = 'client@example.test', token = CODE) =>
  JSON.stringify({ user: { id: 'synthetic-user', email }, email_data: { token, token_hash: 'synthetic-hash', email_action_type: action, redirect_to: 'https://portail.example.test/auth/callback', site_url: 'https://takatak.example.test' } });

test('the secret is required and parsed in the Supabase format; nothing is active without it', () => {
  assert.equal(hookSecretKey(undefined), null);
  assert.equal(hookSecretKey('whsec_short'), null);
  assert.equal(hookSecretKey('pas un secret'), null);
  assert.deepEqual(hookSecretKey(SECRET), KEY_BYTES);
  assert.deepEqual(hookSecretKey(SECRET.slice(3)), KEY_BYTES, 'whsec_ without the v1, prefix is accepted');
  const off = authEmailConfiguration(MAIL);
  assert.equal(off.enabled, false);
  assert.equal(off.ready, false);
  const noSmtp = authEmailConfiguration({ APP_ORIGIN: MAIL.APP_ORIGIN, BESOINAVOCAT_EMAIL_FROM: MAIL.BESOINAVOCAT_EMAIL_FROM, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET });
  assert.equal(noSmtp.enabled, true);
  assert.equal(noSmtp.ready, false, 'never sends without the product SMTP');
  const on = authEmailConfiguration({ ...MAIL, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET });
  assert.equal(on.ready, true);
  assert.equal(on.from, 'BesoinAvocat <avis@besoinavocat.example.test>', 'display name is always the product, address is the notices address');
});

test('Standard Webhooks signature: exact body, right secret, fresh timestamp, rotation list', () => {
  const body = payload();
  const headers = sign(body);
  assert.equal(verifyHookSignature({ key: KEY_BYTES, headers, raw: Buffer.from(body), now: NOW }).ok, true);
  assert.equal(verifyHookSignature({ key: KEY_BYTES, headers, raw: Buffer.from(body + ' '), now: NOW }).ok, false, 'tampered body');
  assert.equal(verifyHookSignature({ key: hookSecretKey(OTHER_SECRET), headers, raw: Buffer.from(body), now: NOW }).ok, false, 'wrong secret');
  assert.equal(verifyHookSignature({ key: KEY_BYTES, headers, raw: Buffer.from(body), now: NOW + 6 * 60 * 1000 }).ok, false, 'too old');
  assert.equal(verifyHookSignature({ key: KEY_BYTES, headers, raw: Buffer.from(body), now: NOW - 6 * 60 * 1000 }).ok, false, 'from the future');
  const rotated = { ...headers, 'webhook-signature': `v1,${Buffer.alloc(32).toString('base64')} ${headers['webhook-signature']}` };
  assert.equal(verifyHookSignature({ key: KEY_BYTES, headers: rotated, raw: Buffer.from(body), now: NOW }).ok, true);
  for (const missing of ['webhook-id', 'webhook-timestamp', 'webhook-signature']) {
    const partial = { ...headers }; delete partial[missing];
    assert.equal(verifyHookSignature({ key: KEY_BYTES, headers: partial, raw: Buffer.from(body), now: NOW }).ok, false, missing);
  }
});

test('message: French first (then English and Spanish), code in the body only, no link', () => {
  const signin = renderAuthCodeEmail({ action: 'magiclink', token: CODE, origin: 'https://portail.example.test' });
  assert.equal(signin.subject, 'Votre code de connexion BesoinAvocat / Your BesoinAvocat sign-in code');
  assert.ok(signin.subject.startsWith('Votre'), 'French first');
  assert.doesNotMatch(signin.subject, /\d{6}/u, 'the code is never in the subject');
  assert.ok(signin.text.indexOf('Voici votre code BesoinAvocat : 481516') < signin.text.indexOf('Your BesoinAvocat code: 481516'));
  assert.match(signin.text, /Su código BesoinAvocat: 481516/u);
  assert.match(signin.text, /portail\.example\.test/u);
  assert.doesNotMatch(signin.text, /https?:\/\//u, 'no clickable link: the portal works by code');
  assert.equal(renderAuthCodeEmail({ action: 'signup', token: CODE }).subject, 'Confirmez votre adresse — code BesoinAvocat / Confirm your address — BesoinAvocat code');
  assert.equal(renderAuthCodeEmail({ action: 'recovery', token: CODE }).subject, signin.subject);
  assert.equal(renderAuthCodeEmail({ action: 'email_change', token: CODE }), null, 'email changes are not BesoinAvocat’s to send');
  assert.equal(renderAuthCodeEmail({ action: 'magiclink', token: 'abc123' }), null);
});

test('handler: one email per signed request, from the product sender, nothing leaks', async () => {
  const sent = [];
  let clock = NOW;
  const auth = createAuthEmail({ config: authEmailConfiguration({ ...MAIL, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET }), smtpSend: async message => { sent.push(message); return { ok: true }; }, clock: () => clock });
  const body = payload('signup');
  const ok = await auth.handle({ headers: sign(body), raw: Buffer.from(body) });
  assert.deepEqual(ok, { status: 200, body: {} });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].from, 'BesoinAvocat <avis@besoinavocat.example.test>');
  assert.equal(sent[0].to, 'client@example.test');
  assert.equal(sent[0].host, 'mail.besoinavocat.example.test');
  assert.ok(sent[0].subject.startsWith('Confirmez votre adresse'));
  assert.match(sent[0].text, /481516/u);
  // Le même webhook-id renvoyé (nouvel essai du fournisseur) ne produit pas un second courriel.
  clock += 1000;
  assert.deepEqual(await auth.handle({ headers: sign(body, { at: clock }), raw: Buffer.from(body) }), { status: 200, body: {} });
  assert.equal(sent.length, 1);
  const bad = await auth.handle({ headers: sign(body, { secret: hookSecretKey(OTHER_SECRET), id: 'msg_2' }), raw: Buffer.from(body) });
  assert.equal(bad.status, 401);
  for (const [raw, expected] of [[payload('email_change'), 400], [payload('magiclink', 'pas une adresse'), 400], ['{', 400]]) {
    const result = await auth.handle({ headers: sign(raw, { id: `msg_${expected}_${raw.length}` }), raw: Buffer.from(raw) });
    assert.equal(result.status, expected);
    assert.deepEqual(Object.keys(result.body), ['error']);
    assert.deepEqual(Object.keys(result.body.error).sort(), ['http_code', 'message']);
  }
  assert.equal(sent.length, 1);
  for (const result of [ok, bad]) assert.doesNotMatch(JSON.stringify(result), /481516|client@example/u);
});

test('handler: an SMTP refusal fails the request so the identity provider does not report success', async () => {
  const logged = [];
  const auth = createAuthEmail({ config: authEmailConfiguration({ ...MAIL, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET }), smtpSend: async () => ({ ok: false, detail: 'refusé' }), clock: () => NOW, log: line => logged.push(line) });
  const body = payload();
  const result = await auth.handle({ headers: sign(body), raw: Buffer.from(body) });
  assert.equal(result.status, 502);
  assert.equal(result.body.error.http_code, 502);
  assert.doesNotMatch(logged.join('\n'), /481516|client@example/u, 'neither the code nor the address is logged');
  // Une nouvelle tentative avec le même identifiant est permise après un échec.
  const retry = createAuthEmail({ config: authEmailConfiguration({ ...MAIL, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET }), smtpSend: async () => ({ ok: true }), clock: () => NOW });
  assert.equal((await retry.handle({ headers: sign(body), raw: Buffer.from(body) })).status, 200);
});

test('the code request carries the portal origin only when the product sender is switched on', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'ba-auth-email-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  const grantsFile = path.join(root, 'grants.json');
  await writeFile(grantsFile, JSON.stringify({ version: 1, grants: {} }), { mode: 0o600 });
  const env = { TAKATAK_SUPABASE_URL: 'https://auth.example.test', APP_ORIGIN: 'https://portal.example.test', TAKATAK_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_SYNTHETIC_NOT_A_REAL_KEY', BESOINAVOCAT_GRANTS_FILE: grantsFile, BESOINAVOCAT_EMAIL_OTP_ENABLED: 'true' };
  for (const [secret, expected] of [[undefined, 'https://auth.example.test/auth/v1/otp'], ['whsec_bad', 'https://auth.example.test/auth/v1/otp'],
    [SECRET, 'https://auth.example.test/auth/v1/otp?redirect_to=https%3A%2F%2Fportal.example.test%2Fauth%2Fcallback']]) {
    const config = browserSessionConfiguration({ ...env, ...(secret ? { BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: secret } : {}) });
    const calls = [];
    const sessions = await createBrowserSessions({ config, now: () => NOW, fetchImpl: async (url, options) => { calls.push({ url, options }); return new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }); } });
    t.after(() => sessions.clear());
    await sessions.requestEmailCode('client@example.test', { createUser: true });
    assert.equal(calls.length, 1);
    assert.equal(calls[0].url, expected);
    assert.deepEqual(JSON.parse(calls[0].options.body), { email: 'client@example.test', create_user: true }, 'the body never changes');
  }
});

test('route: absent without the secret, signed calls send, health tells which sender is in use', async t => {
  const root = await mkdtemp(path.join(tmpdir(), 'ba-auth-email-app-'));
  t.after(() => rm(root, { recursive: true, force: true }));
  async function boot(env, smtpSend) {
    const app = createApp({ dbPath: ':memory:', blobDir: path.join(root, `blobs-${Math.random().toString(36).slice(2)}`), env, authEmailSmtpSend: smtpSend });
    await app.listen(0, '127.0.0.1');
    if (!app.listening) await once(app, 'listening');
    t.after(() => new Promise(resolve => app.close(() => resolve())));
    const base = `http://127.0.0.1:${app.address().port}`;
    return { base };
  }
  const sent = [];
  const off = await boot({ ...MAIL }, async message => { sent.push(message); return { ok: true }; });
  const body = payload();
  assert.equal((await fetch(`${off.base}/api/auth/email-hook`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...sign(body, { at: Date.now() }) }, body })).status, 404);
  assert.equal((await (await fetch(`${off.base}/api/health`)).json()).codeEmailSender, 'identity');
  const on = await boot({ ...MAIL, BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET: SECRET }, async message => { sent.push(message); return { ok: true }; });
  assert.equal((await (await fetch(`${on.base}/api/health`)).json()).codeEmailSender, 'product');
  assert.equal((await fetch(`${on.base}/api/auth/email-hook`)).status, 405);
  const unsigned = await fetch(`${on.base}/api/auth/email-hook`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body });
  assert.equal(unsigned.status, 401);
  assert.equal(sent.length, 0);
  const signed = await fetch(`${on.base}/api/auth/email-hook`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...sign(body, { at: Date.now(), id: 'msg_route_1' }) }, body });
  assert.equal(signed.status, 200);
  assert.deepEqual(await signed.json(), {});
  assert.equal(sent.length, 1);
  assert.equal(sent[0].from, 'BesoinAvocat <avis@besoinavocat.example.test>');
  assert.equal(sent[0].to, 'client@example.test');
});
