// Achat d'un forfait par l'Amazon Appstore (version Amazon de l'app seulement). Amazon encaisse; le portail vérifie
// chaque reçu auprès d'Amazon (POST /api/billing/amazon) et c'est cette vérification seule qui active le forfait.
// L'achat n'est confirmé à Amazon (fulfill) qu'après la vérification du portail : un achat non vérifié reste en
// attente chez Amazon et revient au prochain « Restaurer mes achats ».
import { AmazonIap, isAmazonBuild, type AmazonProduct, type AmazonReceipt } from '../../modules/amazon-iap';
import { api, ApiError } from './api';
import { AMAZON_TERMS, purchaseMessage, receiptsToVerify } from './amazon';

export { isAmazonBuild };

let started: Promise<boolean> | null = null;
function ready(): Promise<boolean> {
  const iap = AmazonIap;
  if (!iap) return Promise.resolve(false);
  started ??= iap.start().catch(() => { started = null; return false; });
  return started;
}

/** Prix et disponibilité des abonnements, tels qu'Amazon les affiche dans la région du compte. */
export async function amazonProducts(): Promise<AmazonProduct[]> {
  if (!(await ready()) || !AmazonIap) return [];
  const { products } = await AmazonIap.products(AMAZON_TERMS.map(t => t.sku));
  return products;
}

// Codes du portail pour lesquels le reçu ne sera jamais accepté : inutile de le renvoyer.
const FINAL = new Set(['RECEIPT_ENDED', 'RECEIPT_INVALID', 'RECEIPT_IN_USE', 'NOT_A_CLIENT']);

async function verify(userId: string, receipt: AmazonReceipt): Promise<boolean> {
  await api.amazonReceipt({ userId, receiptId: receipt.receiptId });
  AmazonIap?.fulfill(receipt.receiptId);
  return true;
}

/**
 * Fait vérifier par le portail les abonnements Amazon du compte. `all` relit tout l'historique (Restaurer mes achats);
 * sinon seulement les changements depuis la dernière lecture. Rend le nombre de reçus acceptés et la dernière erreur.
 */
export async function syncAmazon(all = false): Promise<{ verified: number; error: ApiError | null }> {
  if (!(await ready()) || !AmazonIap) return { verified: 0, error: null };
  let verified = 0;
  let error: ApiError | null = null;
  let reset = all;
  for (let page = 0; page < 20; page++) {
    const updates = await AmazonIap.purchases(reset);
    reset = false;
    for (const receipt of receiptsToVerify(updates.receipts)) {
      if (!updates.userId) break;
      try {
        if (await verify(updates.userId, receipt)) verified++;
      } catch (e) {
        if (!(e instanceof ApiError)) throw e;
        if (e.code === 'STORE_NOT_CONFIGURED') return { verified, error: e };
        if (!FINAL.has(e.code) || !receipt.canceled) error = e;
      }
    }
    if (!updates.hasMore) break;
  }
  return { verified, error };
}

/** Achat d'une durée d'abonnement. Rend ok quand le forfait est actif sur le portail, sinon le message à afficher. */
export async function buyOnAmazon(sku: string): Promise<{ ok: boolean; message: string | null }> {
  if (!(await ready()) || !AmazonIap) return { ok: false, message: purchaseMessage('NOT_SUPPORTED') };
  const result = await AmazonIap.purchase(sku);
  if (result.status === 'SUCCESSFUL' && result.receipt && result.userId) {
    try {
      await verify(result.userId, result.receipt);
      return { ok: true, message: null };
    } catch (e) {
      if (e instanceof ApiError) return { ok: false, message: e.message };
      throw e;
    }
  }
  if (result.status === 'ALREADY_PURCHASED') {
    const { verified, error } = await syncAmazon(true);
    return { ok: verified > 0, message: verified > 0 ? purchaseMessage('ALREADY_PURCHASED') : error?.message ?? purchaseMessage('ALREADY_PURCHASED') };
  }
  return { ok: false, message: purchaseMessage(result.status) };
}
