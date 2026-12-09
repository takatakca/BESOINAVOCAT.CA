// Pure logic of the app, run with Node's own test runner (type stripping, no build step).
import test from 'node:test';
import assert from 'node:assert/strict';
import { sessionFromSetCookie } from '../src/lib/cookie.ts';
import { readinessSteps, readinessRatio } from '../src/lib/readiness.ts';
import { bytes, daysLabel, mimeFor, initials } from '../src/lib/format.ts';

test('session cookie is read from Set-Cookie', () => {
  assert.equal(sessionFromSetCookie('__Host-ba_session=abc123; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=86400'), 'abc123');
  assert.equal(sessionFromSetCookie('__Host-ba_oauth=; Path=/; Max-Age=0, __Host-ba_session=tok%2Bx; Path=/; Max-Age=60'), 'tok+x');
  assert.equal(sessionFromSetCookie('__Host-ba_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0'), null);
  assert.equal(sessionFromSetCookie('other=1; Path=/'), undefined);
  assert.equal(sessionFromSetCookie(null), undefined);
});

test('a file is ready step by step', () => {
  const base = { case: { profile: { domain: null, summary: '', status: 'preparation' } }, documents: [] };
  assert.equal(readinessRatio(readinessSteps(base)), 0);
  const full = { case: { profile: { domain: 'famille', summary: 'Situation décrite en plus de vingt caractères.', status: 'pret' } }, documents: [{ id: 'd' }] };
  assert.equal(readinessRatio(readinessSteps(full)), 1);
});

test('French formatting', () => {
  assert.equal(bytes(1536), '2 Ko');
  assert.equal(bytes(5 * 1024 * 1024), '5,0 Mo');
  assert.equal(daysLabel(0), 'Aujourd’hui');
  assert.equal(daysLabel(-2), 'En retard de 2 j');
  assert.equal(mimeFor('scan.PDF', null), 'application/pdf');
  assert.equal(mimeFor('photo.heic', 'image/heic'), 'image/heic');
  assert.equal(initials('Marie Tremblay'), 'MT');
});

test('Amazon: only owner-approved terms are requested and displayed', async () => {
  const { AMAZON_TERMS, offeredTerms, intervalLabel, isKnownSku } = await import('../src/lib/amazon.ts');
  // L'app ne propose que les durées autorisées par Matt; le serveur garde les anciens SKU pour vérifier d'anciens reçus.
  const server = await import('../../platform/lib/billing-amazon.mjs');
  assert.deepEqual(AMAZON_TERMS.map(t => t.sku), server.AMAZON_OFFERED_SKUS);
  assert.deepEqual(AMAZON_TERMS.map(t => t.sku).sort(), [
    'ca.besoinavocat.membre.annuel', 'ca.besoinavocat.membre.mensuel', 'ca.besoinavocat.premium.mensuel',
  ].sort());
  for (const t of AMAZON_TERMS) assert.equal(server.AMAZON_SKUS[t.sku].interval, t.interval);
  assert.ok(server.AMAZON_SKUS['ca.besoinavocat.premium.semestriel'], 'server keeps legacy receipt recognition');
  const products = [
    { sku: 'ca.besoinavocat.premium.mensuel', price: 'CDN$ 63.70' },
    { sku: 'ca.besoinavocat.premium.semestriel', price: 'CDN$ 253.50' },
    { sku: 'ca.besoinavocat.premium.annuel', price: null },
    { sku: 'ca.besoinavocat.membre.annuel', price: 'CDN$ 195.00' },
  ];
  assert.deepEqual(offeredTerms('premium', products).map(t => [t.interval, t.price]), [['month', 'CDN$ 63.70']]);
  assert.deepEqual(offeredTerms('member', products).map(t => t.interval), ['year']);
  assert.deepEqual(offeredTerms('free', products), []);
  assert.equal(intervalLabel('halfyear'), 'tous les 6 mois');
  assert.equal(isKnownSku('ca.besoinavocat.membre.mensuel'), true);
  assert.equal(isKnownSku('autre.sku'), false);
});

test('Amazon: receipts sent to the portal are BesoinAvocat subscriptions, once each', async () => {
  const { receiptsToVerify } = await import('../src/lib/amazon.ts');
  const r = (receiptId, sku, extra = {}) => ({ receiptId, sku, termSku: sku, productType: 'SUBSCRIPTION', canceled: false, ...extra });
  const kept = receiptsToVerify([
    r('a', 'ca.besoinavocat.membre.annuel'), r('a', 'ca.besoinavocat.membre.annuel'),
    r('b', 'ca.besoinavocat.premium.mensuel', { canceled: true }),
    r('c', 'ca.besoinavocat.membre.mensuel', { productType: 'CONSUMABLE' }),
    r('d', 'other.app.sku'), r('', 'ca.besoinavocat.membre.annuel'),
    r('e', 'ca.besoinavocat.premium', { termSku: null }),
  ]);
  assert.deepEqual(kept.map(x => x.receiptId), ['a', 'b', 'e']);
});

test('Amazon: one subscription at a time, and messages never point to a card', async () => {
  const { liveSubscription, purchaseMessage, amazonErrorMessage } = await import('../src/lib/amazon.ts');
  assert.equal(liveSubscription(null), null);
  assert.equal(liveSubscription({ member: { live: false, store: 'amazon' } }), null);
  assert.deepEqual(liveSubscription({ member: { live: true, store: 'amazon' }, premium: null }), { plan: 'member', store: 'amazon' });
  assert.deepEqual(liveSubscription({ member: { live: true, store: 'stripe' }, premium: { live: true, store: 'stripe' } }), { plan: 'premium', store: 'web' });
  assert.equal(purchaseMessage('SUCCESSFUL'), null);
  assert.match(purchaseMessage('FAILED'), /Aucun montant/u);
  const card = amazonErrorMessage('CARD_REQUIRED', 'Ajoutez votre carte dans Réglages, « Mon forfait ».');
  assert.doesNotMatch(card, /carte/u);
  assert.match(card, /Amazon/u);
  assert.equal(amazonErrorMessage('PLAN_REQUIRED', 'Passez au forfait Membre dans Réglages, « Mon forfait ».'), 'Passez au forfait Membre dans Compte, « Mon forfait ».');
});

test('Amazon: the Amazon build shows no link to the web portal, where plans are paid by card', async () => {
  const { readFile } = await import('node:fs/promises');
  const source = await readFile(new URL('../src/app/(tabs)/account.tsx', import.meta.url), 'utf8');
  // La ligne « Ouvrir le portail Web » n'existe que hors de la version Amazon (refus Amazon du 1er décembre 2026).
  assert.match(source, /isAmazonBuild \? null : <Row icon="globe" title="Ouvrir le portail Web"/);
  assert.equal((source.match(/LINKS\.web/g) ?? []).length, 1);
  // L'écran des forfaits ne renvoie au portail que hors de la version Amazon.
  const plans = await readFile(new URL('../src/app/plans.tsx', import.meta.url), 'utf8');
  assert.match(plans, /\) : isAmazonBuild \? null : \(\s*<Notice icon="globe">Pour changer de forfait/);
});

test('Amazon: help and legal pages open with ?app=amazon in the Amazon build, so the portal hides card-paid plans there', async () => {
  const { readFile } = await import('node:fs/promises');
  const config = await readFile(new URL('../src/lib/config.ts', import.meta.url), 'utf8');
  assert.match(config, /const PAGE_MODE = isAmazonBuild \? '\?app=amazon' : '';/);
  for (const page of ['confidentialite', 'conditions', 'suppression-compte', 'aide']) assert.ok(config.includes(`/${page}\${PAGE_MODE}\``), page);
  assert.match(config, /web: PORTAL_ORIGIN,/);
});
