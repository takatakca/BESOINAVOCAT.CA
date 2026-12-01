// Logique pure de l'achat Amazon (testée par test/logic.test.mjs). Les SKU doivent être ceux de la console Amazon et
// de platform/lib/billing-amazon.mjs (AMAZON_SKUS) : un abonnement par forfait, une durée par SKU.
// Amazon plafonne une période à 399,99 $ CAD : Premium à l'année (507 $) peut être remplacé par six mois (253,50 $). L'app
// n'affiche que les durées qu'Amazon rend comme offertes (offeredTerms), donc la liste peut en contenir une de trop.
export type AmazonInterval = 'month' | 'halfyear' | 'year';
export type AmazonTerm = { sku: string; plan: 'member' | 'premium'; interval: AmazonInterval };

export const AMAZON_TERMS: readonly AmazonTerm[] = Object.freeze([
  { sku: 'ca.besoinavocat.membre.annuel', plan: 'member', interval: 'year' },
  { sku: 'ca.besoinavocat.membre.mensuel', plan: 'member', interval: 'month' },
  { sku: 'ca.besoinavocat.premium.annuel', plan: 'premium', interval: 'year' },
  { sku: 'ca.besoinavocat.premium.semestriel', plan: 'premium', interval: 'halfyear' },
  { sku: 'ca.besoinavocat.premium.mensuel', plan: 'premium', interval: 'month' },
]);

export const termsFor = (plan: string) => AMAZON_TERMS.filter(t => t.plan === plan);

export const intervalLabel = (interval: AmazonInterval) => (interval === 'year' ? 'par année' : interval === 'halfyear' ? 'tous les 6 mois' : 'par mois');

type ProductLike = { sku: string; price?: string | null };
/** Durées d'un forfait qu'Amazon offre vraiment (produit rendu, avec un prix), dans l'ordre année, six mois, mois. */
export function offeredTerms<P extends ProductLike>(plan: string, products: readonly P[]): (AmazonTerm & { price: string })[] {
  const bySku = new Map(products.filter(p => typeof p.price === 'string' && p.price).map(p => [p.sku, p.price as string]));
  return termsFor(plan).flatMap(t => (bySku.has(t.sku) ? [{ ...t, price: bySku.get(t.sku)! }] : []));
}

type SubscriptionLike = { live?: boolean; store?: string } | null | undefined;
/** Abonnement Membre ou Premium en cours (Amazon ou site). Un seul à la fois : pas de second achat par-dessus. */
export function liveSubscription(subscriptions: { member?: SubscriptionLike; premium?: SubscriptionLike } | null | undefined) {
  for (const plan of ['premium', 'member'] as const) {
    const s = subscriptions?.[plan];
    if (s?.live) return { plan, store: s.store === 'amazon' ? 'amazon' as const : 'web' as const };
  }
  return null;
}

export const isKnownSku = (sku: unknown): sku is string => typeof sku === 'string' && AMAZON_TERMS.some(t => t.sku === sku);

type ReceiptLike = { receiptId?: unknown; sku?: unknown; termSku?: unknown; productType?: unknown; canceled?: unknown };

/** Reçus à faire vérifier par le portail : abonnements BesoinAvocat, sans doublon, annulés compris (le portail les ferme). */
export function receiptsToVerify<R extends ReceiptLike>(receipts: readonly R[]): R[] {
  const seen = new Set<string>();
  return receipts.filter(r => {
    if (typeof r.receiptId !== 'string' || !r.receiptId || seen.has(r.receiptId)) return false;
    if (r.productType != null && r.productType !== 'SUBSCRIPTION') return false;
    if (!isKnownSku(r.termSku) && !isKnownSku(r.sku) && !String(r.sku ?? '').startsWith('ca.besoinavocat.')) return false;
    seen.add(r.receiptId);
    return true;
  });
}

/** Message affiché après un achat Amazon, selon le statut rendu par l'Appstore. null : rien à dire (succès). */
export function purchaseMessage(status: string): string | null {
  switch (status) {
    case 'SUCCESSFUL': return null;
    case 'ALREADY_PURCHASED': return 'Cet abonnement est déjà actif sur votre compte Amazon. Nous le rattachons à votre espace.';
    case 'PENDING': return 'Amazon traite votre achat. Votre forfait s’activera dès sa confirmation.';
    case 'INVALID_SKU': return 'Ce forfait n’est pas offert sur Amazon pour le moment.';
    case 'NOT_SUPPORTED': return 'Cet appareil ne permet pas les achats Amazon.';
    default: return 'L’achat n’a pas abouti. Aucun montant n’a été facturé.';
  }
}

/** Dans la version Amazon, les refus « forfait requis » du portail renvoient à l'achat Amazon, jamais à une carte. */
export function amazonErrorMessage(code: string, message: string): string {
  if (code === 'CARD_REQUIRED') return 'Choisissez votre forfait dans Compte, « Mon forfait », pour commencer vos 14 jours gratuits avec Amazon. Rien n’est facturé avant la fin de l’essai.';
  return message.replace(/Réglages, « Mon forfait »/gu, 'Compte, « Mon forfait »');
}
