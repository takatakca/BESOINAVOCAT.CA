import { createHash } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, invalid } from './validation.mjs';
import { CARD_TRIAL, CLIENT_PLANS, DEFAULT_INTERVAL, GB, INTEGRATIONS_SUBSCRIPTION, PAID_PLAN_IDS, PLUGINS, PLUGIN_IDS, STORAGE_PACK, TRIAL_DAYS, publicPricing } from './pricing.mjs';

// Forfaits des comptes clients, espace de stockage et modules d'intégration payants (D-041, docs/MONETISATION.md).
//
// - Un compte client a le forfait Découverte (gratuit), Membre ou Premium (mensuel ou annuel), plus des tranches d'espace
//   (Membre et Premium). Depuis le 27 novembre 2026 (D-046), un nouveau compte client choisit son forfait et donne sa
//   carte dès l'inscription : Stripe offre les 14 premiers jours, puis facture l'année (ou le mois, 50 % plus cher).
//   Sans forfait payé ni essai en cours, le compte ne peut plus ouvrir de dossier ni déposer de pièce (CARD_REQUIRED);
//   ses dossiers restent consultables. Un compte ouvert avant cette règle garde son essai sans carte jusqu'à son terme.
//   Tant que Stripe n'est pas raccordé, l'ancien essai sans carte s'applique (on ne retient personne qui ne peut payer).
//   Grille A choisie par le propriétaire le 20 novembre 2026 (lib/pricing.mjs, docs/TARIFICATION-2026-11-19.md).
// - L'espace se compte par compte : la somme des pièces (sans doublon dans un dossier) des dossiers que la personne a
//   créés. Une pièce versée par l'avocat dans le dossier d'un client compte dans l'espace du client.
// - Les modules d'intégration (Zoom, DocuSign…) s'activent un par un (frais uniques) et restent branchés tant que
//   l'abonnement « Intégrations » est actif. Ils ne font pas partie de l'essai.
// - Les comptes de l'équipe BesoinAvocat (fichier de grants) ne sont jamais facturés ni limités par ce module.
// - Rien n'est bloqué tant que le paiement n'est pas raccordé : on ne retient jamais quelqu'un qui ne peut pas payer.
//   Dès que Stripe est configuré, les limites s'appliquent (BESOINAVOCAT_BILLING_ENFORCED=false les suspend).
// - L'état payé vient seulement des notifications signées de Stripe (vérifiées dans lib/integrations.mjs), jamais de
//   la page de retour du navigateur. Stripe ne reçoit qu'une clé opaque, jamais l'identité TAKATAK.
const PRICE_ENV = Object.freeze({
  member_month: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_MONTHLY',
  member_year: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_MEMBER_YEARLY',
  premium_month: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_MONTHLY',
  premium_year: 'BESOINAVOCAT_STRIPE_PRICE_CLIENT_PREMIUM_YEARLY',
  storage_month: 'BESOINAVOCAT_STRIPE_PRICE_STORAGE_PACK_MONTHLY',
  plugin_once: 'BESOINAVOCAT_STRIPE_PRICE_PLUGIN_ACTIVATION',
  integrations_month: 'BESOINAVOCAT_STRIPE_PRICE_INTEGRATIONS_MONTHLY',
  integrations_year: 'BESOINAVOCAT_STRIPE_PRICE_INTEGRATIONS_YEARLY',
});
const ITEMS = Object.freeze(['member', 'premium', 'storage', 'integrations']);
const LIVE = new Set(['active', 'trialing', 'past_due']);
const STATUSES = new Set(['incomplete', 'incomplete_expired', 'trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused']);
const DAY = 86_400_000;
// Abonnements vendus par une boutique d'applications (Amazon, lib/billing-amazon.mjs) : même table que Stripe, identifiant
// « amzn_… ». Leur fin de période vient du dernier reçu vérifié; au-delà de 3 jours sans nouvelle vérification, le forfait
// ne compte plus (la vérification suivante le rétablit s'il a été renouvelé).
const STORE_PREFIX = 'amzn_';
const STORE_GRACE = 3 * DAY;
const isStore = s => typeof s?.subscriptionId === 'string' && s.subscriptionId.startsWith(STORE_PREFIX);
const unavailable = missing => new HttpError(503, 'PAYMENTS_NOT_CONFIGURED', `Le paiement en ligne n’est pas encore ouvert (${missing.join(', ')}). Aucun paiement n’est possible pour l’instant.`);
const stripeError = () => new HttpError(502, 'STRIPE_UNAVAILABLE', 'Le service de paiement n’a pas répondu correctement. Aucun paiement n’a été effectué.');

export function billingConfiguration(env = process.env) {
  const secretKey = typeof env.BESOINAVOCAT_STRIPE_SECRET_KEY === 'string' && /^(sk|rk)_(test|live)_[A-Za-z0-9]{16,250}$/u.test(env.BESOINAVOCAT_STRIPE_SECRET_KEY) ? env.BESOINAVOCAT_STRIPE_SECRET_KEY : null;
  const prices = {};
  for (const [key, name] of Object.entries(PRICE_ENV)) if (typeof env[name] === 'string' && /^price_[A-Za-z0-9]{8,100}$/u.test(env[name])) prices[key] = env[name];
  const webhook = typeof env.BESOINAVOCAT_STRIPE_WEBHOOK_SECRET === 'string' && env.BESOINAVOCAT_STRIPE_WEBHOOK_SECRET.length >= 16;
  let origin = null;
  try { const u = new URL(env.APP_ORIGIN || ''); if (u.protocol === 'https:' || u.hostname === '127.0.0.1' || u.hostname === 'localhost') origin = u.origin; } catch { origin = null; }
  // Taxes : des taux Stripe créés une fois (TPS, TVQ; gratuits) ou, sur demande, Stripe Tax (frais par transaction).
  const taxRates = String(env.BESOINAVOCAT_STRIPE_TAX_RATES ?? '').split(',').map(s => s.trim()).filter(s => /^txr_[A-Za-z0-9]{8,100}$/u.test(s)).slice(0, 5);
  const automaticTax = env.BESOINAVOCAT_STRIPE_AUTOMATIC_TAX === 'true';
  // Le paiement s'ouvre avec le palier d'entrée (Membre mensuel); chaque autre prix s'affiche dès qu'il est posé.
  const missing = [!secretKey && 'BESOINAVOCAT_STRIPE_SECRET_KEY', !prices.member_month && PRICE_ENV.member_month, !webhook && 'BESOINAVOCAT_STRIPE_WEBHOOK_SECRET', !origin && 'APP_ORIGIN'].filter(Boolean);
  const configured = missing.length === 0;
  const enforced = configured && env.BESOINAVOCAT_BILLING_ENFORCED !== 'false';
  const available = { member: configured, memberYear: configured && Boolean(prices.member_year), premium: configured && Boolean(prices.premium_month), premiumYear: configured && Boolean(prices.premium_year),
    storage: configured && Boolean(prices.storage_month), plugin: configured && Boolean(prices.plugin_once && prices.integrations_month), integrationsYear: configured && Boolean(prices.integrations_year) };
  return Object.freeze({ secretKey, prices: Object.freeze(prices), origin, taxRates: Object.freeze(taxRates), automaticTax, missing: Object.freeze(missing), configured, enforced,
    available: Object.freeze(available), mode: secretKey?.includes('_live_') ? 'live' : 'test' });
}

export function createBilling({ db, config = billingConfiguration(), fetch = globalThis.fetch, clock = Date.now, isClient = () => false, isLawyer = () => false, trialDays = TRIAL_DAYS, cardTrial = CARD_TRIAL }) {
  db = toDatabase(db);
  const cardFirst = Boolean(cardTrial && config.configured);
  db.exec(`
    CREATE TABLE IF NOT EXISTS billing_accounts (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, accountKey TEXT NOT NULL UNIQUE, customerId TEXT,
      trialStartedAt TEXT, trialEndsAt TEXT, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
      PRIMARY KEY(tenantId, subject)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS billing_subscriptions (
      subscriptionId TEXT PRIMARY KEY, accountKey TEXT NOT NULL, item TEXT NOT NULL, status TEXT NOT NULL,
      priceId TEXT, quantity INTEGER NOT NULL DEFAULT 1, currentPeriodEnd TEXT, cancelAtPeriodEnd INTEGER NOT NULL DEFAULT 0, updatedAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS billing_subscriptions_account ON billing_subscriptions(accountKey, item);
    CREATE TABLE IF NOT EXISTS billing_plugins (
      accountKey TEXT NOT NULL, plugin TEXT NOT NULL, activatedAt TEXT NOT NULL, sessionId TEXT, PRIMARY KEY(accountKey, plugin)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS billing_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, eventId TEXT NOT NULL UNIQUE, accountKey TEXT, type TEXT NOT NULL, at TEXT NOT NULL
    ) STRICT;
    CREATE TRIGGER IF NOT EXISTS billing_events_no_update BEFORE UPDATE ON billing_events BEGIN SELECT RAISE(ABORT, 'append-only'); END;
    CREATE TRIGGER IF NOT EXISTS billing_events_no_delete BEFORE DELETE ON billing_events BEGIN SELECT RAISE(ABORT, 'append-only'); END;
  `);
  const sql = query => db.prepare(query);
  const now = () => new Date(clock()).toISOString();
  const keyOf = user => `bc_${createHash('sha256').update(`${user.tenantId}\u0000${user.subject}`).digest('hex').slice(0, 32)}`;
  // Qui paie : une personne cliente (forfaits, espace, modules) ou un avocat inscrit (modules seulement).
  const kindOf = async user => ((await isClient(user)) ? 'client' : (await isLawyer(user)) ? 'lawyer' : null);
  const row = async user => await sql('SELECT * FROM billing_accounts WHERE tenantId=? AND subject=?').get(user.tenantId, user.subject);
  async function ensure(user) {
    const kind = await kindOf(user);
    if (!kind) return null;
    const existing = await row(user);
    if (existing) return existing;
    const at = clock();
    // L'essai Premium sans carte ne concerne que les comptes clients, et seulement tant que la carte n'est pas exigée.
    const trial = kind === 'client' && !cardFirst ? [new Date(at).toISOString(), new Date(at + trialDays * DAY).toISOString()] : [null, null];
    await sql('INSERT OR IGNORE INTO billing_accounts (tenantId,subject,accountKey,trialStartedAt,trialEndsAt,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?)')
      .run(user.tenantId, user.subject, keyOf(user), trial[0], trial[1], new Date(at).toISOString(), new Date(at).toISOString());
    return await row(user);
  }
  const live = s => Boolean(s && LIVE.has(s.status) && !(isStore(s) && s.currentPeriodEnd && Date.parse(s.currentPeriodEnd) + STORE_GRACE < clock()));
  // L'abonnement en vigueur d'un article (Stripe ou boutique), sinon le plus récent.
  const subscription = async (accountKey, item) => {
    const rows = await sql('SELECT * FROM billing_subscriptions WHERE accountKey=? AND item=? ORDER BY updatedAt DESC').all(accountKey, item);
    return rows.find(live) ?? rows[0] ?? null;
  };
  const hadPlan = async accountKey => Boolean(await sql("SELECT 1 FROM billing_subscriptions WHERE accountKey=? AND item IN ('member','premium') LIMIT 1").get(accountKey));
  const trialOf = async r => {
    if (!r?.trialEndsAt) return null;
    const endsAt = Date.parse(r.trialEndsAt);
    return { startedAt: r.trialStartedAt, endsAt: r.trialEndsAt, days: trialDays, daysLeft: Math.max(0, Math.ceil((endsAt - clock()) / DAY)), active: endsAt > clock() };
  };
  async function usedBytes(user) {
    return (await sql(`SELECT COALESCE(SUM(bytes),0) AS n FROM (SELECT d.caseId, d.sha256, MAX(d.bytes) AS bytes FROM documents d
      JOIN cases c ON c.tenantId=d.tenantId AND c.id=d.caseId WHERE c.tenantId=? AND c.createdBy=? GROUP BY d.caseId, d.sha256)`).get(user.tenantId, user.subject)).n;
  }
  const casesCreated = async user => (await sql('SELECT COUNT(*) AS n FROM cases WHERE tenantId=? AND createdBy=?').get(user.tenantId, user.subject)).n;

  // Droits d'un compte. null : compte non facturé (équipe), aucune limite de ce module.
  async function entitlements(user) {
    const kind = await kindOf(user);
    if (!kind) return null;
    const r = await ensure(user);
    const premium = await subscription(r.accountKey, 'premium'), member = await subscription(r.accountKey, 'member'), storage = await subscription(r.accountKey, 'storage'), integrations = await subscription(r.accountKey, 'integrations');
    const trial = await trialOf(r);
    const paidPremium = live(premium), paidMember = live(member);
    const planId = kind !== 'client' ? 'free' : paidPremium ? 'premium' : paidMember ? 'member' : trial?.active ? 'premium' : 'free';
    const plan = CLIENT_PLANS[planId];
    const paid = paidPremium || paidMember;
    // Carte exigée : compte client sans forfait payé (essai Stripe compris) ni essai sans carte en cours.
    const cardRequired = kind === 'client' && cardFirst && config.enforced && !paid && !trial?.active;
    // L'espace additionnel s'ajoute à un forfait payé; il reste compté tant que son abonnement court.
    const packs = live(storage) ? Math.min(Math.max(1, storage.quantity), STORAGE_PACK.maxQuantity) : 0;
    const activated = await sql('SELECT plugin, activatedAt FROM billing_plugins WHERE accountKey=? ORDER BY activatedAt').all(r.accountKey);
    return {
      kind, account: r, cardRequired, planId, plan, source: kind !== 'client' ? null : paid ? 'subscription' : trial?.active ? 'trial' : 'free', trial, paid,
      storageQuotaBytes: kind === 'client' ? plan.storageBytes + packs * STORAGE_PACK.bytes : null, packs,
      video: kind !== 'client' || plan.video, maxCases: kind === 'client' ? plan.maxCases : null,
      integrationsActive: live(integrations), plugins: new Map(activated.map(p => [p.plugin, p.activatedAt])),
      subscriptions: { member, premium, storage, integrations },
    };
  }
  const payerOfCase = async (tenantId, caseId) => {
    const c = await sql('SELECT createdBy FROM cases WHERE tenantId=? AND id=?').get(tenantId, caseId);
    return c ? { tenantId, subject: c.createdBy } : null;
  };
  const human = bytes => `${Math.round((bytes / GB) * 10) / 10} Go`;

  async function stripe(path, form) {
    let response;
    try {
      response = await fetch(`https://api.stripe.com/v1/${path}`, { method: 'POST', headers: { Authorization: `Bearer ${config.secretKey}`, 'Content-Type': 'application/x-www-form-urlencoded', 'Stripe-Version': '2024-06-20' },
        body: new URLSearchParams(form).toString(), signal: AbortSignal.timeout(15000) });
    } catch { throw stripeError(); }
    const body = await response.json().catch(() => null);
    if (!response.ok || !body || typeof body !== 'object') throw stripeError();
    return body;
  }
  const safeUrl = (value, hosts) => { try { const u = new URL(value); return u.protocol === 'https:' && hosts.includes(u.hostname) ? u.href : null; } catch { return null; } };
  const lineItems = lines => {
    const form = {};
    lines.forEach(([price, quantity], i) => {
      form[`line_items[${i}][price]`] = price; form[`line_items[${i}][quantity]`] = String(quantity);
      if (!config.automaticTax) config.taxRates.forEach((rate, j) => { form[`line_items[${i}][tax_rates][${j}]`] = rate; });
    });
    return form;
  };
  const publicSubscription = s => (s ? { status: s.status, live: live(s), quantity: s.quantity, currentPeriodEnd: s.currentPeriodEnd, cancelAtPeriodEnd: Boolean(s.cancelAtPeriodEnd), store: isStore(s) ? 'amazon' : 'stripe' } : null);

  return {
    configured: () => config.configured,
    enforced: () => config.enforced,
    ensure,
    entitlements,
    // Rang de priorité d'une personne cliente auprès des avocats (D-047) : 2 Premium payé, 1 Membre payé, 0 sinon.
    // L'essai Stripe avec carte (« trialing ») compte comme payé; l'essai sans carte et Découverte ne comptent pas.
    async priorityRank(user) {
      if (!(await isClient(user))) return 0;
      const r = await row(user);
      if (!r) return 0;
      if (live(await subscription(r.accountKey, 'premium'))) return 2;
      return live(await subscription(r.accountKey, 'member')) ? 1 : 0;
    },
    pricing: () => publicPricing({ available: config.available }),
    async overview(user) {
      const e = await entitlements(user);
      const base = { configured: config.configured, enforced: config.enforced, mode: config.secretKey ? config.mode : null, missing: config.missing, available: { ...config.available }, pricing: publicPricing({ available: config.available }) };
      if (!e) return { ...base, billed: false };
      const used = await usedBytes(user);
      return { ...base, billed: true, kind: e.kind, cardRequired: e.cardRequired, defaultInterval: DEFAULT_INTERVAL, trialDays, plan: { id: e.planId, label: e.plan.label, source: e.source }, trial: e.trial,
        usage: e.kind === 'client' ? { bytes: used, quotaBytes: e.storageQuotaBytes, percent: Math.min(100, Math.round((used / e.storageQuotaBytes) * 100)), cases: await casesCreated(user), maxCases: e.maxCases } : null,
        features: { video: e.video, storagePacks: e.packs, priority: e.kind === 'client' ? (live(e.subscriptions.premium) ? 2 : live(e.subscriptions.member) ? 1 : 0) : 0, prioritySupport: e.kind === 'client' && live(e.subscriptions.premium) },
        subscriptions: { member: publicSubscription(e.subscriptions.member), premium: publicSubscription(e.subscriptions.premium), storage: publicSubscription(e.subscriptions.storage), integrations: publicSubscription(e.subscriptions.integrations) },
        plugins: PLUGINS.map(p => ({ ...p, activated: e.plugins.has(p.id), active: e.plugins.has(p.id) && e.integrationsActive })),
        canManage: Boolean(e.account.customerId) };
    },
    // Appelé dans la transaction d'ajout d'une pièce (store.addDocument), avant l'écriture.
    async checkUpload(user, caseId, { bytes, hash, mimeType }) {
      if (!config.enforced) return;
      const payer = await payerOfCase(user.tenantId, caseId);
      const e = payer && await entitlements(payer);
      if (!e || e.kind !== 'client') return;
      const own = payer.subject === user.subject;
      if (e.cardRequired) throw new HttpError(402, 'CARD_REQUIRED', own ? 'Choisissez votre forfait pour commencer vos 14 jours gratuits : la carte est demandée, rien n’est facturé avant la fin de l’essai.' : 'La personne cliente doit d’abord activer son forfait pour qu’on puisse déposer des pièces dans ce dossier.');
      if (/^video\//u.test(mimeType) && !e.video) throw new HttpError(402, 'PLAN_REQUIRED', own ? 'Les vidéos sont comprises dans les forfaits Membre et Premium. Choisissez un forfait dans Réglages, « Mon forfait ».' : 'Ce dossier est au forfait Découverte : les vidéos y sont réservées aux forfaits Membre et Premium de la personne cliente.');
      // L'espace du compte remplace alors le plafond fixe par dossier (BA_CASE_STORAGE_QUOTA_BYTES).
      if (await sql('SELECT 1 FROM documents WHERE tenantId=? AND caseId=? AND sha256=? LIMIT 1').get(user.tenantId, caseId, hash)) return { accountQuota: true };
      if (await usedBytes(payer) + bytes > e.storageQuotaBytes) throw new HttpError(402, 'STORAGE_LIMIT', own ? `Votre espace de ${human(e.storageQuotaBytes)} est plein. Choisissez un forfait plus grand ou ajoutez de l’espace dans Réglages, « Mon forfait ».` : 'L’espace du compte de la personne cliente est plein. Elle peut en ajouter depuis son forfait.');
      return { accountQuota: true };
    },
    async checkCaseCreate(user) {
      if (!config.enforced) return;
      const e = await entitlements(user);
      if (!e || e.kind !== 'client') return;
      if (e.cardRequired) throw new HttpError(402, 'CARD_REQUIRED', 'Choisissez votre forfait pour commencer vos 14 jours gratuits : la carte est demandée, rien n’est facturé avant la fin de l’essai.');
      if (e.maxCases === null) return;
      if (await casesCreated(user) >= e.maxCases) throw new HttpError(402, 'PLAN_REQUIRED', `Le forfait ${e.plan.label} comprend ${e.maxCases} dossier${e.maxCases > 1 ? 's' : ''}. ${e.planId === 'free' ? 'Membre en permet 5, Premium sans limite' : 'Premium n’a pas de limite'} : choisissez un forfait dans Réglages, « Mon forfait ».`);
    },
    async checkPlugin(user, provider) {
      if (!config.enforced || !PLUGIN_IDS.includes(provider)) return;
      const e = await entitlements(user);
      if (!e) return;
      if (!e.plugins.has(provider)) throw new HttpError(402, 'PLUGIN_REQUIRED', 'Ce module d’intégration s’active dans Réglages, « Mon forfait », avant la connexion de votre compte.');
      if (!e.integrationsActive) throw new HttpError(402, 'PLUGIN_REQUIRED', 'Votre abonnement Intégrations n’est plus actif. Réactivez-le dans Réglages, « Mon forfait ».');
    },
    async checkout(user, body) {
      if (!config.configured) throw unavailable(config.missing);
      const e = await entitlements(user);
      if (!e) throw new HttpError(403, 'NOT_BILLED', 'Ce compte n’a pas de forfait à gérer.');
      const { item, interval, quantity, plugin } = fields(body, ['item', 'interval', 'quantity', 'plugin'], ['item']);
      const r = e.account, key = r.accountKey;
      const metadata = { client_reference_id: key, 'metadata[bc_account]': key, 'metadata[bc_item]': item };
      const subMeta = { 'subscription_data[metadata][bc_account]': key, 'subscription_data[metadata][bc_item]': item };
      let form;
      if (PAID_PLAN_IDS.includes(item)) {
        if (e.kind !== 'client') throw new HttpError(403, 'NOT_A_CLIENT', `Le forfait ${CLIENT_PLANS[item].label} est offert aux comptes clients.`);
        const every = interval === undefined ? DEFAULT_INTERVAL : interval;
        if (!['month', 'year'].includes(every)) throw invalid('Choisissez une facturation mensuelle ou annuelle.');
        const price = config.prices[`${item}_${every}`];
        if (!price) throw unavailable([PRICE_ENV[`${item}_${every}`]]);
        // Un seul forfait payé à la fois : le changement Membre ↔ Premium se fait dans le portail Stripe.
        if (e.paid) {
          const current = live(e.subscriptions.premium) ? e.subscriptions.premium : e.subscriptions.member;
          throw new HttpError(409, 'ALREADY_SUBSCRIBED', isStore(current) ? `Votre forfait ${e.plan.label} est payé par Amazon. Changez-le ou résiliez-le dans votre compte Amazon (Vos applis, Abonnements).` : `Votre forfait ${e.plan.label} est déjà actif. Changez-le ou résiliez-le avec « Gérer mes paiements ».`);
        }
        // Les jours d'essai qui restent sont gardés (Stripe exige au moins 48 h avant la fin d'un essai).
        // Sinon, un premier forfait commence par les 14 jours gratuits chez Stripe, carte exigée (D-046).
        const keep = e.trial?.active && Date.parse(e.trial.endsAt) - clock() >= 48 * 3600_000 ? { 'subscription_data[trial_end]': String(Math.floor(Date.parse(e.trial.endsAt) / 1000)) }
          : cardTrial && !e.trial?.active && !await hadPlan(key) ? { 'subscription_data[trial_period_days]': String(trialDays), payment_method_collection: 'always' } : {};
        form = { mode: 'subscription', ...lineItems([[price, 1]]), ...metadata, ...subMeta, ...keep };
      } else if (item === 'storage') {
        if (e.kind !== 'client') throw new HttpError(403, 'NOT_A_CLIENT', 'L’espace additionnel est offert aux comptes clients.');
        if (!config.prices.storage_month) throw unavailable([PRICE_ENV.storage_month]);
        if (!e.paid) throw new HttpError(409, 'PLAN_REQUIRED', 'L’espace additionnel s’ajoute à un forfait Membre ou Premium payé. Choisissez d’abord un forfait.');
        const n = quantity === undefined ? 1 : quantity;
        if (!Number.isSafeInteger(n) || n < 1 || n > STORAGE_PACK.maxQuantity) throw invalid(`Choisissez de 1 à ${STORAGE_PACK.maxQuantity} tranches.`);
        if (live(e.subscriptions.storage)) throw new HttpError(409, 'ALREADY_SUBSCRIBED', 'Vous avez déjà de l’espace additionnel. Changez le nombre de tranches avec « Gérer mes paiements ».');
        form = { mode: 'subscription', ...lineItems([[config.prices.storage_month, n]]), ...metadata, ...subMeta };
      } else if (item === 'plugin' || item === 'integrations') {
        if (!config.available.plugin) throw unavailable(['plugin_once', 'integrations_month'].filter(k => !config.prices[k]).map(k => PRICE_ENV[k]));
        if (item === 'integrations') {
          if (live(e.subscriptions.integrations)) throw new HttpError(409, 'ALREADY_SUBSCRIBED', 'Votre abonnement Intégrations est déjà actif.');
          if (!e.plugins.size) throw invalid('Activez d’abord un module.');
          if (interval !== undefined && !['month', 'year'].includes(interval)) throw invalid('Choisissez une facturation mensuelle ou annuelle.');
          const price = interval === 'year' ? config.prices.integrations_year : config.prices.integrations_month;
          if (!price) throw unavailable([PRICE_ENV.integrations_year]);
          form = { mode: 'subscription', ...lineItems([[price, 1]]), ...metadata, ...subMeta };
        } else {
          if (!PLUGIN_IDS.includes(plugin)) throw invalid('Module inconnu.');
          if (e.plugins.has(plugin)) throw new HttpError(409, 'ALREADY_ACTIVATED', 'Ce module est déjà activé.');
          const meta = { ...metadata, 'metadata[bc_plugin]': plugin };
          // Sans abonnement Intégrations actif, il commence dans le même paiement que l'activation du module.
          form = live(e.subscriptions.integrations)
            ? { mode: 'payment', ...lineItems([[config.prices.plugin_once, 1]]), ...meta, ...(r.customerId ? {} : { customer_creation: 'always' }) }
            : { mode: 'subscription', ...lineItems([[config.prices.integrations_month, 1], [config.prices.plugin_once, 1]]), ...meta, 'subscription_data[metadata][bc_account]': key, 'subscription_data[metadata][bc_item]': 'integrations' };
        }
      } else throw invalid('Article inconnu.');
      form = { ...form, success_url: `${config.origin}/#settings`, cancel_url: `${config.origin}/#settings`, locale: 'fr-CA', allow_promotion_codes: 'true', billing_address_collection: 'required',
        ...(config.automaticTax ? { 'automatic_tax[enabled]': 'true' } : {}), ...(r.customerId ? { customer: r.customerId } : {}) };
      const session = await stripe('checkout/sessions', form);
      const url = safeUrl(session.url, ['checkout.stripe.com']);
      if (!url) throw stripeError();
      return { url };
    },
    async portal(user) {
      if (!config.configured) throw unavailable(config.missing);
      const r = await kindOf(user) ? await ensure(user) : null;
      if (!r?.customerId) throw new HttpError(409, 'NO_CUSTOMER', 'Aucun paiement à gérer pour l’instant.');
      const session = await stripe('billing_portal/sessions', { customer: r.customerId, return_url: `${config.origin}/#settings`, locale: 'fr-CA' });
      const url = safeUrl(session.url, ['billing.stripe.com']);
      if (!url) throw stripeError();
      return { url };
    },
    // Appelé seulement avec un événement dont la signature Stripe est vérifiée et qui n'est pas un doublon.
    async stripeEvent(event) {
      const type = typeof event?.type === 'string' ? event.type : '';
      const object = event?.data?.object;
      if (!object || typeof object !== 'object' || typeof event.id !== 'string') return { handled: false };
      const isSession = type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded';
      const isSub = /^customer\.subscription\.(created|updated|deleted|paused|resumed)$/u.test(type);
      if (!isSession && !isSub) return { handled: false };
      const key = isSession ? (object.metadata?.bc_account ?? object.client_reference_id) : object.metadata?.bc_account;
      if (typeof key !== 'string' || !/^bc_[0-9a-f]{32}$/u.test(key)) return { handled: false };
      const account = await sql('SELECT * FROM billing_accounts WHERE accountKey=?').get(key);
      if (!account) return { handled: false };
      const cus = typeof object.customer === 'string' && /^cus_[A-Za-z0-9]{1,250}$/u.test(object.customer) ? object.customer : null;
      await db.transaction(async () => {
        const fresh = await sql('INSERT OR IGNORE INTO billing_events (eventId,accountKey,type,at) VALUES (?,?,?,?)').run(event.id, key, type, now());
        if (fresh.changes) {
          if (cus && cus !== account.customerId) await sql('UPDATE billing_accounts SET customerId=?, updatedAt=? WHERE accountKey=?').run(cus, now(), key);
          if (isSession) {
            const plugin = object.metadata?.bc_plugin;
            const paid = object.payment_status === 'paid' || object.payment_status === 'no_payment_required';
            if (paid && PLUGIN_IDS.includes(plugin)) await sql('INSERT OR IGNORE INTO billing_plugins (accountKey,plugin,activatedAt,sessionId) VALUES (?,?,?,?)').run(key, plugin, now(), typeof object.id === 'string' ? object.id.slice(0, 255) : null);
          } else if (typeof object.id === 'string' && /^sub_[A-Za-z0-9]{1,250}$/u.test(object.id)) {
            const item = ITEMS.includes(object.metadata?.bc_item) ? object.metadata.bc_item : null;
            if (item) {
              const first = object.items?.data?.[0];
              const status = type === 'customer.subscription.deleted' ? 'canceled' : STATUSES.has(object.status) ? object.status : 'incomplete';
              const quantity = Number.isSafeInteger(first?.quantity) && first.quantity > 0 ? first.quantity : 1;
              const periodEnd = object.current_period_end ?? first?.current_period_end;
              await sql(`INSERT INTO billing_subscriptions (subscriptionId,accountKey,item,status,priceId,quantity,currentPeriodEnd,cancelAtPeriodEnd,updatedAt) VALUES (?,?,?,?,?,?,?,?,?)
                ON CONFLICT(subscriptionId) DO UPDATE SET status=excluded.status, priceId=excluded.priceId, quantity=excluded.quantity, currentPeriodEnd=excluded.currentPeriodEnd, cancelAtPeriodEnd=excluded.cancelAtPeriodEnd, updatedAt=excluded.updatedAt`)
                .run(object.id, key, item, status, typeof first?.price?.id === 'string' ? first.price.id.slice(0, 255) : null, quantity,
                  Number.isSafeInteger(periodEnd) ? new Date(periodEnd * 1000).toISOString() : null, object.cancel_at_period_end ? 1 : 0, now());
            }
          }
        }
      });
      return { handled: true };
    },
    // Abonnement vendu par une boutique (Amazon), inscrit seulement après vérification du reçu chez la boutique
    // (lib/billing-amazon.mjs). Même table et mêmes droits qu'un abonnement Stripe.
    async recordStoreSubscription({ accountKey, subscriptionId, item, status, priceId, currentPeriodEnd, cancelAtPeriodEnd, eventId, type }) {
      if (!/^bc_[0-9a-f]{32}$/u.test(accountKey) || !subscriptionId.startsWith(STORE_PREFIX) || !['member', 'premium'].includes(item) || !STATUSES.has(status)) throw new TypeError('Invalid store subscription');
      await db.transaction(async () => {
        await sql('INSERT OR IGNORE INTO billing_events (eventId,accountKey,type,at) VALUES (?,?,?,?)').run(eventId, accountKey, type, now());
        await sql(`INSERT INTO billing_subscriptions (subscriptionId,accountKey,item,status,priceId,quantity,currentPeriodEnd,cancelAtPeriodEnd,updatedAt) VALUES (?,?,?,?,?,1,?,?,?)
          ON CONFLICT(subscriptionId) DO UPDATE SET status=excluded.status, priceId=excluded.priceId, currentPeriodEnd=excluded.currentPeriodEnd, cancelAtPeriodEnd=excluded.cancelAtPeriodEnd, updatedAt=excluded.updatedAt`)
          .run(subscriptionId, accountKey, item, status, priceId, currentPeriodEnd, cancelAtPeriodEnd ? 1 : 0, now());
      });
    },
    subscriptionItems: ITEMS,
    priceEnv: PRICE_ENV,
    INTEGRATIONS_SUBSCRIPTION,
  };
}
