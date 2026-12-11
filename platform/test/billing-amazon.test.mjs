// Paiement par l'Amazon Appstore (propriétaire, 1er décembre 2026 : « Paiement par Amazon », « +30% ») : grille Amazon à
// 30 % de plus, vérification du reçu chez Amazon (Receipt Verification Service simulé), même forfait au portail qu'un
// abonnement Stripe, un reçu pour un seul compte, fin et renouvellement suivis. Aucun compte ni achat réel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { AMAZON_SKUS, AMAZON_OFFERED_SKUS, amazonCatalog, AMAZON_SHARED_SECRET_NAME, amazonConfiguration, interpretReceipt } from '../lib/billing-amazon.mjs';
import { CLIENT_PLANS, publicPricing, storeAmount } from '../lib/pricing.mjs';

const ORIGIN = 'https://portal.example.test';
const TENANT = 'synthetic-tenant';
const OWNER = '11111111-1111-4111-8111-111111111111';
const CLIENT = '22222222-2222-4222-8222-222222222222';
const LAWYER = '33333333-3333-4333-8333-333333333333';
const CLIENT_B = '44444444-4444-4444-8444-444444444444';
const SECRET = '2:SYNTHETIC-shared-secret/not-real:AbCd==';
const STRIPE_ENV = {
  BESOINAVOCAT_STRIPE_SECRET_KEY: `sk_test_${'a'.repeat(24)}`, BESOINAVOCAT_STRIPE_WEBHOOK_SECRET: `whsec_${'w'.repeat(32)}`,
  BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_MONTHLY: 'price_memberM001', BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_YEARLY: 'price_memberY001',
  BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_MONTHLY: 'price_premiumM01', BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_YEARLY: 'price_premiumY01',
};
const AMAZON_ENV = { ...STRIPE_ENV, BESOINAVOCAT_AMAZON_SHARED_SECRET: SECRET };
const csrf = { Origin: ORIGIN, 'X-Requested-With': 'XMLHttpRequest' };
const providerJson = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const T0 = Date.parse('2026-12-01T12:00:00Z');
const DAY = 86_400_000;

async function fixture(t, { env: extraEnv = {} } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-amazon-'));
  const grantsFile = path.join(directory, 'grants.json');
  await writeFile(grantsFile, JSON.stringify({ version: 1, grants: { [OWNER]: { tenantId: TENANT, product: 'besoinavocat', active: true } } }), { mode: 0o600 });
  let time = T0;
  const accounts = { 'owner@example.test': OWNER, 'cliente@example.test': CLIENT, 'avocate@example.test': LAWYER, 'cliente2@example.test': CLIENT_B };
  const identityFetch = async (url, options) => {
    if (url.endsWith('/otp')) return providerJson({});
    if (url.endsWith('/verify')) {
      const body = JSON.parse(options.body);
      const subject = accounts[body.email];
      if (body.token !== '00123456' || !subject) return providerJson({ error: 'wrong code' }, 403);
      return providerJson({ access_token: `SYNTHETIC_ACCESS_${subject}`, token_type: 'bearer', expires_in: 3600, user: { id: subject } });
    }
    if (url.endsWith('/user')) {
      const subject = (options.headers.Authorization || '').replace('Bearer SYNTHETIC_ACCESS_', '');
      const email = Object.entries(accounts).find(([, id]) => id === subject)?.[0];
      return email ? providerJson({ id: subject, email, email_confirmed_at: '2026-01-01T00:00:00Z' }) : providerJson({ error: 'no' }, 401);
    }
    throw new Error(`Unexpected provider call ${url}`);
  };
  // Receipt Verification Service simulé : réponses par reçu, chaque appel noté.
  const receipts = new Map();
  const rvsCalls = [];
  const paymentsFetch = async url => {
    const u = new URL(url);
    if (u.hostname === 'appstore-sdk.amazon.com') {
      const m = u.pathname.match(/^(\/sandbox)?\/version\/1\.0\/verifyReceiptId\/developer\/([^/]+)\/user\/([^/]+)\/receiptId\/([^/]+)$/u);
      assert.ok(m, `unexpected RVS path ${u.pathname}`);
      const call = { sandbox: Boolean(m[1]), secret: decodeURIComponent(m[2]), userId: decodeURIComponent(m[3]), receiptId: decodeURIComponent(m[4]) };
      rvsCalls.push(call);
      if (call.secret !== SECRET) return new Response('', { status: 496 });
      const answer = receipts.get(call.receiptId);
      if (!answer) return new Response('', { status: 400 });
      if (typeof answer === 'number') return new Response('', { status: answer });
      return providerJson(answer);
    }
    if (u.pathname === '/v1/checkout/sessions') return Response.json({ id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1' });
    return Response.json({}, { status: 404 });
  };
  const env = { TAKATAK_SUPABASE_URL: 'https://auth.example.test', TAKATAK_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_SYNTHETIC_NOT_A_REAL_KEY', BESOINAVOCAT_GRANTS_FILE: grantsFile,
    APP_ORIGIN: ORIGIN, BESOINAVOCAT_EMAIL_OTP_ENABLED: 'true', BESOINAVOCAT_LAWYER_TENANT: TENANT, ...extraEnv };
  const app = createApp({ dbPath: path.join(directory, 'db.sqlite'), blobDir: path.join(directory, 'blobs'), env, identityFetch, paymentsFetch, authenticate: async () => null, clock: () => time });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(directory, { recursive: true, force: true }); });
  async function request(route, { method = 'GET', body, cookie } = {}) {
    const h = {};
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (cookie) { h.Cookie = cookie; if (method !== 'GET') Object.assign(h, csrf); }
    const response = await fetch(base + route, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    const text = await response.text();
    let json = null; try { json = JSON.parse(text); } catch { json = null; }
    return { status: response.status, json, text };
  }
  const cookieOf = response => response.headers.get('set-cookie').split(';')[0];
  async function clientSignup(email = 'cliente@example.test') {
    assert.equal((await request('/api/auth/client/signup', { method: 'POST', body: { email, name: 'Personne Cliente', consent: true } }).then(r => r.status)), 403, 'signup needs the browser headers');
    const send = (route, body) => fetch(base + route, { method: 'POST', headers: { ...csrf, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await send('/api/auth/client/signup', { email, name: 'Personne Cliente', consent: true })).status, 200);
    const verified = await send('/api/auth/client/verify', { email, code: '00123456' });
    assert.equal(verified.status, 200);
    return cookieOf(verified);
  }
  // A new sign-in after a long jump in time (the browser session lasts hours, not weeks).
  async function login(email = 'cliente@example.test') {
    const send = (route, body) => fetch(base + route, { method: 'POST', headers: { ...csrf, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await send('/api/auth/email/request', { email })).status, 200);
    return cookieOf(await send('/api/auth/email/verify', { email, code: '00123456' }));
  }
  async function lawyerSignup(email = 'avocate@example.test') {
    const send = (route, body) => fetch(base + route, { method: 'POST', headers: { ...csrf, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    assert.equal((await send('/api/auth/lawyer/signup', { email, consent: true, name: 'Me Avocate', domains: ['family'] })).status, 200);
    return cookieOf(await send('/api/auth/lawyer/verify', { email, code: '00123456' }));
  }
  return { request, clientSignup, login, lawyerSignup, receipts, rvsCalls, advance: ms => { time += ms; }, now: () => time };
}

const subscriptionReceipt = (receiptId, termSku, extra = {}) => ({
  receiptId, productType: 'SUBSCRIPTION', productId: termSku, termSku, parentProductId: null, purchaseDate: T0, renewalDate: T0 + 14 * DAY,
  freeTrialEndDate: T0 + 14 * DAY, cancelDate: null, autoRenewing: true, testTransaction: false, quantity: 1, term: '1 Year', ...extra,
});

test('Amazon prices are the web grid plus 30 %, with the same 14 free days', () => {
  const catalog = amazonCatalog();
  assert.deepEqual(catalog.map(c => [c.sku, c.amount]), [
    ['ca.besoinavocat.membre.annuel', 19500], ['ca.besoinavocat.membre.mensuel', 2470],
    ['ca.besoinavocat.premium.mensuel', 6370],
  ]);
  assert.deepEqual(catalog.map(c => c.sku), AMAZON_OFFERED_SKUS);
  assert.deepEqual(catalog.filter(c => !c.withinCap), []);
  // Les SKU Premium semestriel/annuel restent connus pour les reçus historiques, mais ne sont pas proposés.
  assert.ok(AMAZON_SKUS['ca.besoinavocat.premium.semestriel']);
  assert.ok(AMAZON_SKUS['ca.besoinavocat.premium.annuel']);
  for (const c of catalog) {
    assert.equal(c.webAmount, c.interval === 'halfyear' ? CLIENT_PLANS[c.item].prices.year / 2 : CLIENT_PLANS[c.item].prices[c.interval]);
    assert.equal(c.amount, Math.round(c.webAmount * 1.3));
    assert.equal(c.freeTrialDays, 14);
    assert.equal(c.currency, 'CAD');
  }
  assert.equal(storeAmount(15000, 'amazon'), 19500);
  assert.equal(publicPricing().stores.amazon.markupPercent, 30);
  assert.equal(Object.keys(AMAZON_SKUS).length, 5);
  assert.equal(AMAZON_OFFERED_SKUS.length, 3);
});

test('configuration: the shared secret turns Amazon on; the sandbox only on request', () => {
  assert.equal(amazonConfiguration({}).configured, false);
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: 'short' }).configured, false);
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: ` ${SECRET} ` }).secret, SECRET);
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: SECRET }).sandbox, false);
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: SECRET, BESOINAVOCAT_AMAZON_RVS_SANDBOX: 'true' }).sandbox, true);
});

test('configuration: only the Coolify name BESOINAVOCAT_AMAZON_SHARED_SECRET is read', () => {
  assert.equal(AMAZON_SHARED_SECRET_NAME, 'BESOINAVOCAT_AMAZON_SHARED_SECRET');
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: SECRET }).configured, true);
  // Le nom retiré de Coolify ne compte plus, seul ou à côté du bon nom.
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_KEY: SECRET }).configured, false);
  const other = 'another-shared-key-value-1234';
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_KEY: other, BESOINAVOCAT_AMAZON_SHARED_SECRET: SECRET }).secret, SECRET);
  assert.equal(amazonConfiguration({ BESOINAVOCAT_AMAZON_SHARED_SECRET: 42 }).configured, false);
});

test('receipt reading: trial, active, grace, cancelled, unknown products', () => {
  const now = T0 + DAY;
  assert.equal(interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.membre.annuel'), now).status, 'trialing');
  const active = interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.premium.mensuel', { freeTrialEndDate: null, renewalDate: now + 20 * DAY }), now);
  assert.deepEqual([active.status, active.item, active.interval, active.periodEnd, active.cancelAtPeriodEnd], ['active', 'premium', 'month', now + 20 * DAY, false]);
  const half = interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.premium.semestriel', { freeTrialEndDate: null, renewalDate: now + 170 * DAY }), now);
  assert.deepEqual([half.item, half.interval, half.status], ['premium', 'halfyear', 'active']);
  assert.equal(interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.membre.annuel', { freeTrialEndDate: null, gracePeriodEndDate: now + DAY }), now).status, 'past_due');
  const stopping = interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.membre.annuel', { freeTrialEndDate: null, autoRenewing: false, cancelDate: now + 5 * DAY }), now);
  assert.deepEqual([stopping.status, stopping.periodEnd, stopping.cancelAtPeriodEnd], ['active', now + 5 * DAY, true]);
  assert.equal(interpretReceipt(subscriptionReceipt('r', 'ca.besoinavocat.membre.annuel', { cancelDate: now - 1 }), now).status, 'canceled');
  assert.equal(interpretReceipt(subscriptionReceipt('r', 'ailleurs.autre.sku'), now), null);
  assert.equal(interpretReceipt({ ...subscriptionReceipt('r', 'ca.besoinavocat.membre.annuel'), productType: 'CONSUMABLE' }, now), null);
  assert.equal(interpretReceipt(null, now), null);
});

test('without the shared secret nothing is verified and the app is told Amazon is closed', async t => {
  const f = await fixture(t, { env: STRIPE_ENV });
  const client = await f.clientSignup();
  assert.equal((await f.request('/api/capabilities', { cookie: client })).json.billing.amazon, false);
  const r = await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body: { userId: 'amzn1.account.TEST', receiptId: 'rcpt-1' } });
  assert.equal(r.status, 503);
  assert.equal(r.json.error.code, 'STORE_NOT_CONFIGURED');
  assert.equal(f.rvsCalls.length, 0);
});

test('an Amazon purchase verified by Amazon opens the plan like Stripe, once per receipt, for clients only', async t => {
  const f = await fixture(t, { env: AMAZON_ENV });
  const client = await f.clientSignup();
  assert.equal((await f.request('/api/capabilities', { cookie: client })).json.billing.amazon, true);
  assert.equal((await f.request('/api/billing', { cookie: client })).json.cardRequired, true);
  assert.equal((await f.request('/api/cases', { method: 'POST', cookie: client, body: { title: 'Sinistre' } })).status, 402);

  // The app sends what Amazon's purchase gave it; the portal asks Amazon, in production, with the shared secret.
  const receiptId = 'q1YqVbJSyjH28DGPKChw+SYNTHETIC/1=';
  f.receipts.set(receiptId, subscriptionReceipt(receiptId, 'ca.besoinavocat.membre.annuel'));
  const bought = await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body: { userId: 'amzn1.account.SYNTHETIC', receiptId } });
  assert.equal(bought.status, 201, bought.text);
  assert.deepEqual([bought.json.item, bought.json.interval, bought.json.status], ['member', 'year', 'trialing']);
  assert.deepEqual(f.rvsCalls.at(-1), { sandbox: false, secret: SECRET, userId: 'amzn1.account.SYNTHETIC', receiptId });
  assert.ok(!bought.text.includes(SECRET), 'the shared secret never leaves the server');

  const billing = (await f.request('/api/billing', { cookie: client })).json;
  assert.equal(billing.cardRequired, false);
  assert.deepEqual(billing.plan, { id: 'member', label: 'Membre', source: 'subscription' });
  assert.equal(billing.subscriptions.member.store, 'amazon');
  assert.equal(billing.subscriptions.member.status, 'trialing');
  assert.equal((await f.request('/api/cases', { method: 'POST', cookie: client, body: { title: 'Sinistre' } })).status, 201);

  // Sending the same receipt again is harmless; another account cannot reuse it.
  assert.equal((await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body: { userId: 'amzn1.account.SYNTHETIC', receiptId } })).status, 201);
  const other = await f.clientSignup('cliente2@example.test');
  const reused = await f.request('/api/billing/amazon', { method: 'POST', cookie: other, body: { userId: 'amzn1.account.SYNTHETIC', receiptId } });
  assert.equal(reused.status, 409);
  assert.equal(reused.json.error.code, 'RECEIPT_IN_USE');

  // A web checkout on top is refused, and the message points to Amazon.
  const checkout = await f.request('/api/billing/checkout', { method: 'POST', cookie: client, body: { item: 'premium' } });
  assert.equal(checkout.status, 409);
  assert.match(checkout.json.error.message, /Amazon/u);

  // Lawyers do not buy client plans.
  const lawyer = await f.lawyerSignup();
  const refused = await f.request('/api/billing/amazon', { method: 'POST', cookie: lawyer, body: { userId: 'amzn1.account.L', receiptId: 'rcpt-lawyer' } });
  assert.equal(refused.status, 403);
});

test('bad receipts, wrong products and Amazon errors never open a plan', async t => {
  const f = await fixture(t, { env: AMAZON_ENV });
  const client = await f.clientSignup();
  const send = async body => await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body });
  assert.equal((await send({ userId: 'u', receiptId: 'unknown' })).json.error.code, 'RECEIPT_INVALID');
  f.receipts.set('other-app', subscriptionReceipt('other-app', 'com.autre.app.premium'));
  assert.equal((await send({ userId: 'u', receiptId: 'other-app' })).json.error.code, 'RECEIPT_INVALID');
  f.receipts.set('mismatch', subscriptionReceipt('not-the-same', 'ca.besoinavocat.premium.annuel'));
  assert.equal((await send({ userId: 'u', receiptId: 'mismatch' })).json.error.code, 'RECEIPT_INVALID');
  f.receipts.set('busy', 500);
  const busy = await send({ userId: 'u', receiptId: 'busy' });
  assert.deepEqual([busy.status, busy.json.error.code], [502, 'STORE_UNAVAILABLE']);
  f.receipts.set('ended', 410);
  assert.equal((await send({ userId: 'u', receiptId: 'ended' })).status, 410);
  assert.equal((await send({ userId: 'u', receiptId: 'bad id with spaces' })).status, 400);
  assert.equal((await send({ userId: 'u', receiptId: 'x', extra: 1 })).status, 400);
  assert.equal((await f.request('/api/billing', { cookie: client })).json.cardRequired, true);
});

test('a wrong shared secret is reported as a configuration problem without leaking it', async t => {
  const f = await fixture(t, { env: { ...STRIPE_ENV, BESOINAVOCAT_AMAZON_SHARED_SECRET: 'WRONG-but-long-enough-secret' } });
  const client = await f.clientSignup();
  const r = await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body: { userId: 'u', receiptId: 'r' } });
  assert.deepEqual([r.status, r.json.error.code], [502, 'STORE_MISCONFIGURED']);
  assert.ok(!r.text.includes('WRONG-but-long-enough-secret'));
});

test('renewals and cancellations follow Amazon; a lapsed receipt stops counting after 3 days', async t => {
  const f = await fixture(t, { env: AMAZON_ENV });
  let client = await f.clientSignup();
  const receiptId = 'renewing-1';
  f.receipts.set(receiptId, subscriptionReceipt(receiptId, 'ca.besoinavocat.premium.mensuel', { term: '1 Month' }));
  assert.equal((await f.request('/api/billing/amazon', { method: 'POST', cookie: client, body: { userId: 'amzn1.account.R', receiptId } })).status, 201);
  assert.equal((await f.request('/api/billing', { cookie: client })).json.plan.id, 'premium');

  // Amazon renews after the trial: the next reading of « Mon forfait » checks again and keeps the plan.
  f.receipts.set(receiptId, subscriptionReceipt(receiptId, 'ca.besoinavocat.premium.mensuel', { freeTrialEndDate: null, renewalDate: T0 + 44 * DAY }));
  await f.advance(15 * DAY);
  client = await f.login();
  const calls = f.rvsCalls.length;
  const renewed = (await f.request('/api/billing', { cookie: client })).json;
  assert.equal(f.rvsCalls.length, calls + 1);
  assert.deepEqual([renewed.plan.id, renewed.subscriptions.premium.status], ['premium', 'active']);
  assert.equal(renewed.subscriptions.premium.currentPeriodEnd, new Date(T0 + 44 * DAY).toISOString());
  // Read again right away: no new call to Amazon.
  await f.request('/api/billing', { cookie: client });
  assert.equal(f.rvsCalls.length, calls + 1);

  // Amazon unreachable at the end of the period: the plan still counts during 3 days, then stops.
  f.receipts.set(receiptId, 500);
  await f.advance(30 * DAY);
  client = await f.login();
  assert.equal((await f.request('/api/billing', { cookie: client })).json.plan.id, 'premium');
  await f.advance(3 * DAY);
  client = await f.login();
  const lapsed = (await f.request('/api/billing', { cookie: client })).json;
  assert.deepEqual([lapsed.plan.id, lapsed.cardRequired], ['free', true]);

  // The person cancelled at Amazon: once Amazon answers again, the receipt is closed.
  f.receipts.set(receiptId, subscriptionReceipt(receiptId, 'ca.besoinavocat.premium.mensuel', { freeTrialEndDate: null, renewalDate: T0 + 44 * DAY, cancelDate: T0 + 44 * DAY, autoRenewing: false }));
  await f.advance(DAY);
  client = await f.login();
  const closed = (await f.request('/api/billing', { cookie: client })).json;
  assert.deepEqual([closed.plan.id, closed.subscriptions.premium.status, closed.subscriptions.premium.store], ['free', 'canceled', 'amazon']);
});

test('/api/health says whether Amazon purchases are open and whether the test sandbox is, without the key', async t => {
  const closed = await fixture(t, { env: { ...STRIPE_ENV, BESOINAVOCAT_AMAZON_RVS_SANDBOX: 'true' } });
  const off = (await closed.request('/api/health')).json;
  assert.equal(off.amazonBilling, false);
  assert.equal(off.amazonSandbox, false, 'the sandbox flag means nothing without the shared key');
  const open = await fixture(t, { env: AMAZON_ENV });
  const on = await open.request('/api/health');
  assert.equal(on.json.amazonBilling, true);
  assert.equal(on.json.amazonSandbox, false);
  assert.ok(!on.text.includes(SECRET));
  const testing = await fixture(t, { env: { ...AMAZON_ENV, BESOINAVOCAT_AMAZON_RVS_SANDBOX: 'true' } });
  assert.equal((await testing.request('/api/health')).json.amazonSandbox, true);
});
