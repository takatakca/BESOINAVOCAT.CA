// Mission Finances (9 décembre 2026) : le vérificateur Stripe en lecture seule compare chaque prix du portail à la grille,
// au cent près, refuse les clés live et ne fait que des GET. Stripe est simulé; aucun appel ni paiement réel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { EXPECTED, assertTestKey, report, verify } from '../tools/verifier-finances-stripe.mjs';

const KEY = `rk_test_${'k'.repeat(24)}`;
const env = { BESOINAVOCAT_STRIPE_SECRET_KEY: KEY, BESOINAVOCAT_STRIPE_TAX_RATES: 'txr_tps00000001,txr_tvq00000001', BESOINAVOCAT_WELCOME_OFFER_CODE: 'FIRST10' };
EXPECTED.forEach((e, i) => { env[e.env] = `price_grid000${String(i).padStart(3, '0')}`; });

function fakeStripe(overrides = {}) {
  const calls = [];
  const prices = Object.fromEntries(EXPECTED.map((e, i) => [`price_grid000${String(i).padStart(3, '0')}`, {
    id: `price_grid000${String(i).padStart(3, '0')}`, active: true, currency: 'cad', unit_amount: e.amount, tax_behavior: 'exclusive',
    recurring: e.interval ? { interval: e.interval, interval_count: 1 } : null, product: { name: e.label, active: true } }]));
  const rates = { txr_tps00000001: { id: 'txr_tps00000001', percentage: 5, inclusive: false, active: true, country: 'CA' },
    txr_tvq00000001: { id: 'txr_tvq00000001', percentage: 9.975, inclusive: false, active: true, country: 'CA', state: 'QC' } };
  const promo = { id: 'promo_1', code: 'FIRST10', active: true, restrictions: { first_time_transaction: true }, max_redemptions: null,
    coupon: { percent_off: 10, duration: 'once', valid: true, max_redemptions: null } };
  overrides.mutate?.({ prices, rates, promo });
  const fetch = async (url, options) => {
    calls.push({ url, method: options.method });
    const u = new URL(url);
    const [, , kind, id] = u.pathname.split('/');
    if (kind === 'prices') return prices[id] ? Response.json(prices[id]) : Response.json({ error: {} }, { status: 404 });
    if (kind === 'tax_rates') return rates[id] ? Response.json(rates[id]) : Response.json({ error: {} }, { status: 404 });
    if (kind === 'promotion_codes') return Response.json({ data: overrides.noPromo ? [] : [promo] });
    return Response.json({ error: {} }, { status: 404 });
  };
  return { fetch, calls };
}

test('a Stripe account that matches the grid is reported compliant, with GET requests only', async () => {
  const { fetch, calls } = fakeStripe();
  const result = await verify({ env, fetch });
  assert.equal(result.ok, true, report(result));
  assert.equal(result.prices.length, 10, 'every product sold: 8 client/plugin prices + 2 lawyer prices');
  assert.ok(calls.length > 0 && calls.every(c => c.method === 'GET'), 'read-only');
  assert.ok(calls.every(c => c.url.startsWith('https://api.stripe.com/v1/')));
  assert.doesNotMatch(report(result), /rk_test_/u, 'the key is never printed');
});

test('live keys are refused before any request', async () => {
  assert.throws(() => assertTestKey(`sk_live_${'x'.repeat(24)}`), /live/u);
  assert.throws(() => assertTestKey(`rk_live_${'x'.repeat(24)}`), /live/u);
  let called = false;
  await assert.rejects(verify({ env: { ...env, BESOINAVOCAT_STRIPE_SECRET_KEY: `sk_live_${'x'.repeat(24)}` }, fetch: async () => { called = true; } }), /live/u);
  assert.equal(called, false);
});

test('every money mistake is caught to the cent: amount, currency, interval, tax behaviour, inactive, missing', async () => {
  const ids = EXPECTED.map((_, i) => `price_grid000${String(i).padStart(3, '0')}`);
  const { fetch } = fakeStripe({ mutate: ({ prices }) => {
    prices[ids[0]].unit_amount = 1899;                 // Membre mois : 18,99 $ au lieu de 19,00 $
    prices[ids[1]].currency = 'usd';                   // Membre année en USD
    prices[ids[3]].recurring = { interval: 'month', interval_count: 1 }; // Premium année facturé au mois
    prices[ids[5]].recurring = { interval: 'month', interval_count: 1 }; // activation unique devenue récurrente
    prices[ids[8]].tax_behavior = 'inclusive';         // avocat année : taxes comprises au lieu d'en sus
    prices[ids[9]].active = false;                     // avocat mois inactif
    delete prices[ids[6]];                             // Intégrations mois introuvable
  } });
  const result = await verify({ env, fetch });
  assert.equal(result.ok, false);
  const by = label => result.prices.find(p => p.label === label);
  assert.match(by('Client · Membre · mois').problems.join(), /18,99/u);
  assert.match(by('Client · Membre · année').problems.join(), /USD/u);
  assert.match(by('Client · Premium · année').problems.join(), /month au lieu de year/u);
  assert.match(by('Module · activation unique').problems.join(), /récurrent/u);
  assert.match(by('Avocat · année').problems.join(), /exclusive/u);
  assert.match(by('Avocat · mois').problems.join(), /inactif/u);
  assert.equal(by('Intégrations · mois').status, 'ABSENT');
  assert.equal(by('Client · Premium · mois').status, 'OK');
});

test('TPS 5 % and TVQ 9,975 % must be exclusive; FIRST10 must be 10 %, once, new customers only', async () => {
  const { fetch } = fakeStripe({ mutate: ({ rates, promo }) => {
    rates.txr_tvq00000001.percentage = 9.5;
    rates.txr_tps00000001.inclusive = true;
    promo.restrictions.first_time_transaction = false;
    promo.coupon.duration = 'forever';
  } });
  const result = await verify({ env, fetch });
  assert.equal(result.taxes.find(t => t.name === 'TPS').status, 'ÉCART');
  assert.match(result.taxes.find(t => t.name === 'TVQ').problems.join(), /9\.975/u);
  assert.match(result.promotion.problems.join(), /nouveaux clients/u);
  assert.match(result.promotion.problems.join(), /forever/u);
  const absent = await verify({ env, fetch: fakeStripe({ noPromo: true }).fetch });
  assert.equal(absent.promotion.status, 'ABSENT');
});

test('the tax-included totals shown before the card (Québec, TPS 5 %, TVQ 9,975 %) are exact to the cent and match /forfaits', async () => {
  const { quebecTotal, CLIENT_PLANS, LAWYER_PLANS, STORAGE_PACK, PLUGIN_ACTIVATION, INTEGRATIONS_SUBSCRIPTION, publicPricing } = await import('../lib/pricing.mjs');
  const { readFile } = await import('node:fs/promises');
  assert.deepEqual(quebecTotal(15000), { subtotal: 15000, taxes: [{ code: 'TPS', cents: 750 }, { code: 'TVQ', cents: 1496 }], total: 17246 });
  const expected = [[CLIENT_PLANS.member.prices.year, '172,46'], [CLIENT_PLANS.member.prices.month, '21,85'], [CLIENT_PLANS.premium.prices.year, '448,40'],
    [CLIENT_PLANS.premium.prices.month, '56,34'], [STORAGE_PACK.prices.month, '5,75'], [PLUGIN_ACTIVATION.prices.once, '34,49'],
    [INTEGRATIONS_SUBSCRIPTION.prices.year, '218,45'], [INTEGRATIONS_SUBSCRIPTION.prices.month, '27,59'], [LAWYER_PLANS.yearly.amount, '4&nbsp;139,10'], [LAWYER_PLANS.monthly.amount, '517,39']];
  const page = await readFile(new URL('../public/forfaits.html', import.meta.url), 'utf8');
  for (const [cents, shown] of expected) {
    const total = quebecTotal(cents).total;
    assert.equal(new Intl.NumberFormat('fr-CA', { minimumFractionDigits: 2 }).format(total / 100).replace(/\s/gu, ' ').replace(' ', '&nbsp;').replace(/ /gu, ''), shown.replace(/&nbsp;/u, '&nbsp;'), `${cents}`);
    assert.ok(page.includes(`${shown}&nbsp;$`), `/forfaits shows ${shown} $`);
  }
  assert.deepEqual(publicPricing().quebecTaxes, [{ code: 'TPS', percent: 5 }, { code: 'TVQ', percent: 9.975 }]);
});
