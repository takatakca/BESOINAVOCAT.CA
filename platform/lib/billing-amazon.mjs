import { createHash } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, invalid } from './validation.mjs';
import { CLIENT_PLANS, TRIAL_DAYS, storeAmount } from './pricing.mjs';

// Paiement par l'Amazon Appstore pour l'app native Android (mobile/). Amazon a refusé l'app le 1er décembre 2026 : une
// app de l'Appstore qui vend un abonnement numérique doit passer par l'achat intégré d'Amazon. Le propriétaire a choisi
// « Paiement par Amazon » puis « +30% » : Membre et Premium vendus par Amazon coûtent 30 % de plus que sur le site
// (lib/pricing.mjs, STORE_MARKUP_PERCENT), avec les mêmes 14 jours gratuits, offerts par Amazon.
//
// L'app achète un abonnement (SKU de durée ci-dessous), puis envoie le reçu ici. Le portail le vérifie auprès du
// Receipt Verification Service d'Amazon avec la clé partagée du compte développeur (BESOINAVOCAT_AMAZON_SHARED_SECRET,
// posée dans Coolify par le propriétaire; jamais dans le dépôt ni dans un journal) et l'inscrit dans la même table que
// les abonnements Stripe (lib/billing.mjs, recordStoreSubscription). L'état payé vient seulement de cette vérification,
// jamais de l'app. Un reçu ne sert qu'à un seul compte BesoinAvocat. Ce n'est pas un second module de facturation :
// les droits, limites et forfaits restent ceux de lib/billing.mjs.
//
// Amazon plafonne un abonnement en dollars canadiens à 399,99 $ par période. Premium à l'année (390 $ + 30 % = 507 $)
// dépasse ce plafond : la console n'accepte que les durées sous le plafond (amazonCatalog, withinCap). La durée de six
// mois (la moitié du prix annuel, + 30 %) garde 507 $ par année en deux prélèvements. Le portail reconnaît toutes les
// durées ci-dessous; l'app n'affiche que celles qu'Amazon lui rend comme offertes.
export const AMAZON_SKUS = Object.freeze({
  'ca.besoinavocat.membre.annuel': Object.freeze({ item: 'member', interval: 'year', parent: 'ca.besoinavocat.membre' }),
  'ca.besoinavocat.membre.mensuel': Object.freeze({ item: 'member', interval: 'month', parent: 'ca.besoinavocat.membre' }),
  'ca.besoinavocat.premium.annuel': Object.freeze({ item: 'premium', interval: 'year', parent: 'ca.besoinavocat.premium' }),
  'ca.besoinavocat.premium.semestriel': Object.freeze({ item: 'premium', interval: 'halfyear', parent: 'ca.besoinavocat.premium' }),
  'ca.besoinavocat.premium.mensuel': Object.freeze({ item: 'premium', interval: 'month', parent: 'ca.besoinavocat.premium' }),
});
// Durées autorisées par le propriétaire : Membre mensuel/annuel et Premium mensuel seulement.
// Les autres SKU restent dans AMAZON_SKUS uniquement pour vérifier d'éventuels reçus historiques.
export const AMAZON_OFFERED_SKUS = Object.freeze([
  'ca.besoinavocat.membre.annuel', 'ca.besoinavocat.membre.mensuel', 'ca.besoinavocat.premium.mensuel',
]);
export const AMAZON_CAD_MAX_CENTS = 39999;
const RVS = 'https://appstore-sdk.amazon.com';
const ID = /^[A-Za-z0-9._:=+/-]{1,512}$/u;
const DAY = 86_400_000;
const RECHECK = 12 * 3_600_000;

// Les SKU historiques semestriel/annuel restent décodables pour les reçus déjà émis, mais ne figurent pas dans le
// catalogue offert (AMAZON_OFFERED_SKUS) depuis la décision du propriétaire : Premium mensuel seulement.
const webAmountFor = (item, interval) => (interval === 'halfyear' ? Math.round(CLIENT_PLANS[item].prices.year / 2) : CLIENT_PLANS[item].prices[interval]);
export function amazonCatalog() {
  return AMAZON_OFFERED_SKUS.map(sku => {
    const { item, interval, parent } = AMAZON_SKUS[sku];
    const web = webAmountFor(item, interval);
    const amount = storeAmount(web, 'amazon');
    return { sku, parentSku: parent, item, label: CLIENT_PLANS[item].label, interval, currency: 'CAD', webAmount: web, amount, freeTrialDays: TRIAL_DAYS, withinCap: amount <= AMAZON_CAD_MAX_CENTS };
  });
}

// Seul nom lu : BESOINAVOCAT_AMAZON_SHARED_SECRET, posé en production dans Coolify par le propriétaire (1er décembre
// 2026). Le nom BESOINAVOCAT_AMAZON_SHARED_KEY a été retiré de Coolify et n'est plus lu.
export const AMAZON_SHARED_SECRET_NAME = 'BESOINAVOCAT_AMAZON_SHARED_SECRET';

export function amazonConfiguration(env = process.env) {
  const value = env[AMAZON_SHARED_SECRET_NAME];
  const raw = typeof value === 'string' ? value.trim() : '';
  const secret = /^[\x21-\x7e]{16,512}$/u.test(raw) ? raw : null;
  // Achats faits avec l'App Tester d'Amazon : vérifiés par le bac à sable d'Amazon, seulement si on l'ouvre exprès.
  const sandbox = env.BESOINAVOCAT_AMAZON_RVS_SANDBOX === 'true';
  return Object.freeze({ secret, sandbox, configured: Boolean(secret) });
}

// Lecture d'une réponse du Receipt Verification Service (champs en millisecondes depuis l'époque).
export function interpretReceipt(body, now) {
  if (!body || typeof body !== 'object' || body.productType !== 'SUBSCRIPTION') return null;
  const sku = typeof body.termSku === 'string' && Object.hasOwn(AMAZON_SKUS, body.termSku) ? body.termSku
    : typeof body.productId === 'string' && Object.hasOwn(AMAZON_SKUS, body.productId) ? body.productId : null;
  if (!sku) return null;
  const ms = v => (Number.isSafeInteger(v) && v > 0 ? v : null);
  const cancel = ms(body.cancelDate), renewal = ms(body.renewalDate), trialEnd = ms(body.freeTrialEndDate), grace = ms(body.gracePeriodEndDate);
  const ended = Boolean(cancel && cancel <= now);
  const status = ended ? 'canceled' : trialEnd && trialEnd > now ? 'trialing' : grace && grace > now ? 'past_due' : 'active';
  // Sans date connue, la période est courte : le reçu est revérifié le lendemain.
  const periodEnd = ended ? cancel : cancel ?? renewal ?? grace ?? trialEnd ?? now + DAY;
  return { sku, ...AMAZON_SKUS[sku], status, periodEnd, cancelAtPeriodEnd: body.autoRenewing === false || Boolean(cancel), test: body.testTransaction === true || body.betaProduct === true };
}

export function createAmazonBilling({ db, billing, config = amazonConfiguration(), fetch = globalThis.fetch, clock = Date.now }) {
  db = toDatabase(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS billing_store_receipts (
      receiptHash TEXT PRIMARY KEY, store TEXT NOT NULL, accountKey TEXT NOT NULL, receiptId TEXT NOT NULL, storeUserId TEXT NOT NULL,
      sku TEXT NOT NULL, test INTEGER NOT NULL DEFAULT 0, createdAt TEXT NOT NULL, checkedAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS billing_store_receipts_account ON billing_store_receipts(accountKey);
  `);
  const sql = query => db.prepare(query);
  const iso = ms => new Date(ms).toISOString();
  const hashOf = receiptId => createHash('sha256').update(`amazon\u0000${receiptId}`).digest('hex');
  const unreachable = () => new HttpError(502, 'STORE_UNAVAILABLE', 'Amazon n’a pas pu confirmer l’achat pour l’instant. Rien n’est perdu : réessayez dans quelques minutes avec « Restaurer mes achats ».');

  // Une seule requête au service d'Amazon. L'adresse contient le secret partagé : elle n'est jamais journalisée.
  async function rvs(userId, receiptId, sandbox) {
    const enc = encodeURIComponent;
    const url = `${RVS}${sandbox ? '/sandbox' : ''}/version/1.0/verifyReceiptId/developer/${enc(config.secret)}/user/${enc(userId)}/receiptId/${enc(receiptId)}`;
    let response;
    try { response = await fetch(url, { method: 'GET', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(15000) }); } catch { throw unreachable(); }
    if (response.status === 200) {
      const body = await response.json().catch(() => null);
      if (!body || typeof body !== 'object') throw unreachable();
      return { body };
    }
    if (response.status === 410) return { gone: true };
    if (response.status === 400 || response.status === 497) return { invalid: true };
    if (response.status === 496) throw new HttpError(502, 'STORE_MISCONFIGURED', 'La vérification des achats Amazon est mal configurée. Aucun achat n’est perdu; l’équipe BesoinAvocat est avisée.');
    throw unreachable();
  }
  async function check(userId, receiptId) {
    const first = await rvs(userId, receiptId, false);
    if (first.invalid && config.sandbox) return { ...(await rvs(userId, receiptId, true)), sandbox: true };
    return first;
  }

  async function record(accountKey, hash, receipt) {
    const periodEnd = iso(receipt.periodEnd);
    await billing.recordStoreSubscription({
      accountKey, subscriptionId: `amzn_${hash.slice(0, 40)}`, item: receipt.item, status: receipt.status, priceId: receipt.sku,
      currentPeriodEnd: periodEnd, cancelAtPeriodEnd: receipt.cancelAtPeriodEnd, eventId: `amazon:${hash.slice(0, 32)}:${receipt.status}:${periodEnd}`, type: 'amazon.receipt',
    });
  }
  async function cancelRow(accountKey, hash, at) {
    const row = await sql('SELECT * FROM billing_subscriptions WHERE subscriptionId=?').get(`amzn_${hash.slice(0, 40)}`);
    if (row) await billing.recordStoreSubscription({ accountKey, subscriptionId: row.subscriptionId, item: row.item, status: 'canceled', priceId: row.priceId, currentPeriodEnd: iso(at), cancelAtPeriodEnd: true, eventId: `amazon:${hash.slice(0, 32)}:gone`, type: 'amazon.receipt' });
  }

  return {
    configured: () => config.configured,
    // Vrai seulement pendant les essais App Tester (BESOINAVOCAT_AMAZON_RVS_SANDBOX=true) : à retirer avant la resoumission.
    sandbox: () => config.configured && config.sandbox,
    catalog: amazonCatalog,
    // POST /api/billing/amazon : { userId, receiptId } donnés par l'achat Amazon de l'app.
    async receipt(user, body) {
      if (!config.configured) throw new HttpError(503, 'STORE_NOT_CONFIGURED', 'L’achat par Amazon n’est pas encore ouvert. Aucun achat n’a été vérifié.');
      const { userId, receiptId } = fields(body, ['userId', 'receiptId'], ['userId', 'receiptId']);
      if (typeof userId !== 'string' || typeof receiptId !== 'string' || !ID.test(userId) || !ID.test(receiptId)) throw invalid('Reçu Amazon invalide.');
      const e = await billing.entitlements(user);
      if (!e || e.kind !== 'client') throw new HttpError(403, 'NOT_A_CLIENT', 'Les forfaits Membre et Premium sont offerts aux comptes clients.');
      const accountKey = e.account.accountKey;
      const hash = hashOf(receiptId);
      const bound = await sql('SELECT accountKey FROM billing_store_receipts WHERE receiptHash=?').get(hash);
      if (bound && bound.accountKey !== accountKey) throw new HttpError(409, 'RECEIPT_IN_USE', 'Cet achat Amazon est déjà rattaché à un autre compte BesoinAvocat.');
      const result = await check(userId, receiptId);
      if (result.gone) { await cancelRow(accountKey, hash, clock()); throw new HttpError(410, 'RECEIPT_ENDED', 'Cet abonnement Amazon est terminé ou remboursé.'); }
      if (result.invalid) throw new HttpError(400, 'RECEIPT_INVALID', 'Amazon ne reconnaît pas cet achat.');
      const receipt = interpretReceipt(result.body, clock());
      if (!receipt || (typeof result.body.receiptId === 'string' && result.body.receiptId !== receiptId)) throw new HttpError(400, 'RECEIPT_INVALID', 'Cet achat Amazon ne correspond à aucun forfait BesoinAvocat.');
      const at = iso(clock());
      await sql(`INSERT INTO billing_store_receipts (receiptHash,store,accountKey,receiptId,storeUserId,sku,test,createdAt,checkedAt) VALUES (?,?,?,?,?,?,?,?,?)
        ON CONFLICT(receiptHash) DO UPDATE SET storeUserId=excluded.storeUserId, sku=excluded.sku, test=excluded.test, checkedAt=excluded.checkedAt`)
        .run(hash, 'amazon', accountKey, receiptId, userId, receipt.sku, receipt.test || result.sandbox ? 1 : 0, at, at);
      await record(accountKey, hash, receipt);
      return { verified: true, item: receipt.item, interval: receipt.interval, status: receipt.status, currentPeriodEnd: iso(receipt.periodEnd), cancelAtPeriodEnd: receipt.cancelAtPeriodEnd };
    },
    // Revérifie les reçus Amazon d'un compte dont la période arrive à terme ou qui n'ont pas été vus depuis 12 heures
    // (appelé à la lecture de « Mon forfait »). Une panne d'Amazon ne change rien : on réessaiera.
    async refresh(user) {
      if (!config.configured) return 0;
      const e = await billing.entitlements(user);
      if (!e || e.kind !== 'client') return 0;
      const now = clock();
      const rows = await sql(`SELECT r.*, s.currentPeriodEnd AS periodEnd, s.status AS status FROM billing_store_receipts r
        LEFT JOIN billing_subscriptions s ON s.subscriptionId = 'amzn_' || substr(r.receiptHash, 1, 40) WHERE r.accountKey=? AND r.store='amazon' LIMIT 10`).all(e.account.accountKey);
      let checked = 0;
      for (const row of rows) {
        const seen = Date.parse(row.checkedAt);
        // Toutes les 12 heures, et chaque heure quand une période en cours arrive à terme (renouvellement).
        const due = seen + RECHECK < now || (row.status !== 'canceled' && row.periodEnd && Date.parse(row.periodEnd) < now + DAY && seen + 3_600_000 < now);
        if (!due) continue;
        try {
          const result = await check(row.storeUserId, row.receiptId);
          if (result.gone) await cancelRow(row.accountKey, row.receiptHash, now);
          else if (result.body) { const receipt = interpretReceipt(result.body, now); if (receipt) await record(row.accountKey, row.receiptHash, receipt); }
          await sql('UPDATE billing_store_receipts SET checkedAt=? WHERE receiptHash=?').run(iso(now), row.receiptHash);
          checked++;
        } catch { /* Amazon indisponible : on garde l'état connu et on réessaiera */ }
      }
      return checked;
    },
  };
}
