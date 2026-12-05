// Achat intégré de l'Amazon Appstore (module natif local, Android seulement). Dans la version Google Play et sur
// iOS, le module répond « play » ou n'existe pas : l'app n'affiche alors aucun achat Amazon.
import { requireOptionalNativeModule } from 'expo';

export type AmazonReceipt = {
  receiptId: string; sku: string; termSku?: string | null; productType?: string | null;
  purchaseDate?: number | null; cancelDate?: number | null; canceled: boolean;
};
export type AmazonProduct = {
  sku: string; price?: string | null; title?: string | null; description?: string | null;
  productType?: string | null; subscriptionPeriod?: string | null; freeTrialPeriod?: string | null;
};
export type AmazonPurchase = { status: string; userId?: string | null; receipt?: AmazonReceipt | null };
export type AmazonUpdates = { userId?: string | null; receipts: AmazonReceipt[]; hasMore: boolean };

type Native = {
  store(): string;
  start(): Promise<boolean>;
  userData(): Promise<{ userId: string; marketplace?: string | null }>;
  products(skus: string[]): Promise<{ products: AmazonProduct[]; unavailable: string[] }>;
  purchase(sku: string): Promise<AmazonPurchase>;
  purchases(reset: boolean): Promise<AmazonUpdates>;
  fulfill(receiptId: string): boolean;
};

const native = requireOptionalNativeModule<Native>('AmazonIap');

/** true seulement dans l'APK construit pour l'Amazon Appstore (-PbesoinavocatStore=amazon). */
export const isAmazonBuild: boolean = (() => { try { return native?.store() === 'amazon'; } catch { return false; } })();

export const AmazonIap = isAmazonBuild ? native : null;
