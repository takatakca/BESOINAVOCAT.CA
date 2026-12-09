#!/usr/bin/env node
// Vérificateur des finances du portail contre Stripe — LECTURE SEULE, MODE TEST SEULEMENT (mission Finances, 9 décembre 2026).
//
//   BESOINAVOCAT_STRIPE_SECRET_KEY=rk_test_… (ou sk_test_…) et les variables BESOINAVOCAT_STRIPE_PRICE_* du portail,
//   BESOINAVOCAT_STRIPE_TAX_RATES, BESOINAVOCAT_WELCOME_OFFER_CODE (FIRST10), puis :
//   node platform/tools/verifier-finances-stripe.mjs
//
// Ce que l'outil fait : des requêtes GET seulement (prix, taux de taxe, codes promotionnels, réglages du compte). Il
// refuse toute clé « live ». Il n'écrit rien, ne crée, ne supprime, n'expire ni ne renouvelle aucune clé ni aucun objet
// Stripe. Il compare chaque prix posé dans le portail à la grille de lib/pricing.mjs, au cent près, et écrit un rapport
// (OK / ÉCART / ABSENT) sans jamais afficher la clé.
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { CLIENT_PLANS, INTEGRATIONS_SUBSCRIPTION, LAWYER_PLANS, PLUGIN_ACTIVATION, STORAGE_PACK } from '../lib/pricing.mjs';

// Variable d'environnement du portail → montant attendu (cents CAD), récurrence attendue (null = paiement unique).
export const EXPECTED = Object.freeze([
  { env: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_MONTHLY', label: 'Client · Membre · mois', amount: CLIENT_PLANS.member.prices.month, interval: 'month' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_YEARLY', label: 'Client · Membre · année', amount: CLIENT_PLANS.member.prices.year, interval: 'year' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_MONTHLY', label: 'Client · Premium · mois', amount: CLIENT_PLANS.premium.prices.month, interval: 'month' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_YEARLY', label: 'Client · Premium · année', amount: CLIENT_PLANS.premium.prices.year, interval: 'year' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_STORAGE_PACK_MONTHLY', label: 'Client · Espace 50 Go · mois', amount: STORAGE_PACK.prices.month, interval: 'month' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_PLUGIN_ACTIVATION', label: 'Module · activation unique', amount: PLUGIN_ACTIVATION.prices.once, interval: null },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_INTEGRATIONS_MONTHLY', label: 'Intégrations · mois', amount: INTEGRATIONS_SUBSCRIPTION.prices.month, interval: 'month' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_INTEGRATIONS_YEARLY', label: 'Intégrations · année', amount: INTEGRATIONS_SUBSCRIPTION.prices.year, interval: 'year' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_LAWYER_YEARLY', label: 'Avocat · année', amount: LAWYER_PLANS.yearly.amount, interval: 'year' },
  { env: 'BESOINAVOCAT_STRIPE_PRICE_MONTHLY', label: 'Avocat · mois', amount: LAWYER_PLANS.monthly.amount, interval: 'month' },
]);
// Taux québécois en vigueur (TPS 5 %, TVQ 9,975 %), toujours en sus (« taxes en sus » affiché par le portail).
export const QC_TAXES = Object.freeze([{ name: 'TPS', percentage: 5 }, { name: 'TVQ', percentage: 9.975 }]);

const money = cents => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);

export function assertTestKey(key) {
  if (typeof key !== 'string' || !/^(sk|rk)_(test|live)_[A-Za-z0-9]{16,250}$/u.test(key)) throw new Error('Clé Stripe absente ou mal formée (BESOINAVOCAT_STRIPE_SECRET_KEY).');
  if (key.includes('_live_')) throw new Error('Clé « live » refusée : cet outil ne travaille qu’en mode test (règle permanente du propriétaire).');
}

export function checkPrice(expected, price) {
  if (!price) return { ...expected, status: 'ABSENT', problems: ['identifiant de prix non posé ou introuvable chez Stripe'] };
  const problems = [];
  if (price.active !== true) problems.push('prix inactif');
  if (price.currency !== 'cad') problems.push(`devise ${String(price.currency).toUpperCase()} au lieu de CAD`);
  if (price.unit_amount !== expected.amount) problems.push(`montant ${Number.isSafeInteger(price.unit_amount) ? money(price.unit_amount) : '?'} au lieu de ${money(expected.amount)}`);
  if (expected.interval === null) { if (price.recurring) problems.push('prix récurrent au lieu d’un paiement unique'); }
  else if (!price.recurring) problems.push('paiement unique au lieu d’un abonnement');
  else {
    if (price.recurring.interval !== expected.interval) problems.push(`facturé par ${price.recurring.interval} au lieu de ${expected.interval}`);
    if ((price.recurring.interval_count ?? 1) !== 1) problems.push(`intervalle de ${price.recurring.interval_count}`);
  }
  if (price.tax_behavior !== 'exclusive') problems.push(`tax_behavior « ${price.tax_behavior ?? 'unspecified'} » : le portail affiche « taxes en sus », Stripe doit avoir « exclusive »`);
  const product = typeof price.product === 'object' && price.product ? price.product : null;
  if (product && product.active === false) problems.push('produit archivé');
  return { ...expected, status: problems.length ? 'ÉCART' : 'OK', problems, priceId: price.id, productName: product?.name ?? null };
}

export function checkTaxRates(rates) {
  const found = QC_TAXES.map(want => {
    const rate = rates.find(r => r && Math.abs(Number(r.percentage) - want.percentage) < 1e-9);
    const problems = [];
    if (!rate) problems.push(`aucun taux de ${want.percentage} % parmi BESOINAVOCAT_STRIPE_TAX_RATES`);
    else {
      if (rate.active !== true) problems.push('taux inactif');
      if (rate.inclusive !== false) problems.push('taux « inclus » : le portail promet les taxes en sus');
      if (rate.country && rate.country !== 'CA') problems.push(`pays ${rate.country}`);
      if (want.name === 'TVQ' && rate.state && rate.state !== 'QC') problems.push(`province ${rate.state}`);
    }
    return { name: want.name, percentage: want.percentage, status: problems.length ? 'ÉCART' : 'OK', problems, id: rate?.id ?? null };
  });
  return found;
}

export function checkPromotion(code, promos) {
  const promo = promos.find(p => p?.code?.toUpperCase() === code);
  if (!promo) return { code, status: 'ABSENT', problems: [`aucun code promotionnel ${code} en mode test`] };
  const problems = [];
  const coupon = promo.coupon ?? promo.promotion?.coupon ?? {};
  if (promo.active !== true) problems.push('code inactif');
  if (coupon.valid === false) problems.push('coupon invalide');
  if (coupon.percent_off !== 10) problems.push(`rabais ${coupon.percent_off ?? coupon.amount_off ?? '?'} au lieu de 10 %`);
  if (coupon.duration !== 'once') problems.push(`durée « ${coupon.duration} » au lieu de « once »`);
  if (promo.restrictions?.first_time_transaction !== true) problems.push('pas restreint aux nouveaux clients (first_time_transaction)');
  if (promo.max_redemptions == null && coupon.max_redemptions == null) problems.push('note : aucun plafond global d’utilisations (acceptable si voulu)');
  if (promo.customer) problems.push('code réservé à un seul client');
  const blocking = problems.filter(p => !p.startsWith('note :'));
  return { code, status: blocking.length ? 'ÉCART' : 'OK', problems, id: promo.id, timesRedeemed: promo.times_redeemed ?? null };
}

export async function verify({ env = process.env, fetch = globalThis.fetch } = {}) {
  const key = env.BESOINAVOCAT_STRIPE_SECRET_KEY;
  assertTestKey(key);
  const get = async path => {
    const response = await fetch(`https://api.stripe.com/v1/${path}`, { method: 'GET', headers: { Authorization: `Bearer ${key}`, 'Stripe-Version': '2024-06-20' } });
    const body = await response.json().catch(() => null);
    return response.ok ? body : null;
  };
  const prices = [];
  for (const expected of EXPECTED) {
    const id = env[expected.env];
    const price = typeof id === 'string' && /^price_[A-Za-z0-9]{8,100}$/u.test(id) ? await get(`prices/${encodeURIComponent(id)}?expand[]=product`) : null;
    prices.push(checkPrice(expected, price));
  }
  const rateIds = String(env.BESOINAVOCAT_STRIPE_TAX_RATES ?? '').split(',').map(s => s.trim()).filter(s => /^txr_[A-Za-z0-9]{8,100}$/u.test(s));
  const rates = [];
  for (const id of rateIds) rates.push(await get(`tax_rates/${encodeURIComponent(id)}`));
  const automaticTax = env.BESOINAVOCAT_STRIPE_AUTOMATIC_TAX === 'true';
  const taxes = automaticTax ? [{ name: 'Stripe Tax', status: 'À VÉRIFIER', problems: ['calcul automatique : vérifier l’enregistrement TPS/TVQ dans Stripe Tax'] }] : checkTaxRates(rates.filter(Boolean));
  const code = String(env.BESOINAVOCAT_WELCOME_OFFER_CODE ?? 'FIRST10').trim().toUpperCase();
  const promos = (await get(`promotion_codes?code=${encodeURIComponent(code)}&limit=10&expand[]=data.coupon`))?.data ?? [];
  const promotion = checkPromotion(code, promos);
  const ok = prices.every(p => p.status === 'OK') && taxes.every(t => t.status === 'OK') && promotion.status === 'OK';
  return { mode: 'test', ok, prices, taxes, promotion };
}

export function report(result) {
  const lines = [`Vérification Stripe (mode ${result.mode}, lecture seule) — ${result.ok ? 'TOUT CONFORME' : 'ÉCARTS À CORRIGER'}`, ''];
  for (const p of result.prices) lines.push(`${p.status.padEnd(6)} ${p.label} — attendu ${money(p.amount)} CAD${p.interval ? ` / ${p.interval}` : ' (unique)'}, taxes en sus${p.problems.length ? ` — ${p.problems.join('; ')}` : ''}`);
  lines.push('');
  for (const t of result.taxes) lines.push(`${t.status.padEnd(6)} ${t.name}${t.percentage ? ` ${t.percentage} %` : ''}${t.problems.length ? ` — ${t.problems.join('; ')}` : ''}`);
  lines.push('', `${result.promotion.status.padEnd(6)} Code ${result.promotion.code}${result.promotion.problems.length ? ` — ${result.promotion.problems.join('; ')}` : ''}`);
  return lines.join('\n');
}

if (import.meta.url === pathToFileURL(resolve(process.argv[1] ?? '')).href) {
  try {
    const result = await verify();
    console.log(report(result));
    process.exitCode = result.ok ? 0 : 1;
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}
