package ca.besoinavocat.amazoniap

import android.content.Context
import com.amazon.device.iap.PurchasingListener
import com.amazon.device.iap.PurchasingService
import com.amazon.device.iap.model.FulfillmentResult
import com.amazon.device.iap.model.Product
import com.amazon.device.iap.model.ProductDataResponse
import com.amazon.device.iap.model.PurchaseResponse
import com.amazon.device.iap.model.PurchaseUpdatesResponse
import com.amazon.device.iap.model.Receipt
import com.amazon.device.iap.model.UserDataResponse
import expo.modules.kotlin.Promise

// Version Amazon Appstore (Appstore SDK 3.x). Chaque demande au SDK rend un RequestId; la réponse arrive plus tard
// dans le PurchasingListener, qui règle la promesse JavaScript gardée sous ce RequestId.
// Le forfait n'est jamais accordé ici : l'app envoie le reçu au portail, qui le vérifie auprès d'Amazon
// (platform/lib/billing-amazon.mjs). L'app ne confirme la livraison (fulfill) qu'après cette vérification.
object AmazonBridge {
  const val STORE = "amazon"

  private val lock = Any()
  private val pending = HashMap<String, Promise>()
  @Volatile private var registered = false

  private fun take(requestId: Any?): Promise? = synchronized(lock) { pending.remove(requestId.toString()) }

  private fun keep(promise: Promise, call: () -> Any) {
    synchronized(lock) { pending[call().toString()] = promise }
  }

  private fun receipt(r: Receipt): Map<String, Any?> = mapOf(
    "receiptId" to r.receiptId,
    "sku" to r.sku,
    "termSku" to r.termSku,
    "productType" to r.productType?.name,
    "purchaseDate" to r.purchaseDate?.time?.toDouble(),
    "cancelDate" to r.cancelDate?.time?.toDouble(),
    "canceled" to r.isCanceled,
  )

  private fun product(p: Product): Map<String, Any?> = mapOf(
    "sku" to p.sku,
    "price" to p.price,
    "title" to p.title,
    "description" to p.description,
    "productType" to p.productType?.name,
    "subscriptionPeriod" to p.subscriptionPeriod,
    "freeTrialPeriod" to p.freeTrialPeriod,
  )

  private val listener = object : PurchasingListener {
    override fun onUserDataResponse(response: UserDataResponse) {
      val promise = take(response.requestId) ?: return
      if (response.requestStatus == UserDataResponse.RequestStatus.SUCCESSFUL && response.userData != null) {
        promise.resolve(mapOf("userId" to response.userData.userId, "marketplace" to response.userData.marketplace))
      } else {
        promise.reject("E_AMAZON_USER", response.requestStatus?.name ?: "FAILED", null)
      }
    }

    override fun onProductDataResponse(response: ProductDataResponse) {
      val promise = take(response.requestId) ?: return
      if (response.requestStatus == ProductDataResponse.RequestStatus.SUCCESSFUL) {
        promise.resolve(mapOf(
          "products" to (response.productData?.values ?: emptyList()).map { product(it) },
          "unavailable" to (response.unavailableSkus ?: emptySet()).toList(),
        ))
      } else {
        promise.reject("E_AMAZON_PRODUCTS", response.requestStatus?.name ?: "FAILED", null)
      }
    }

    override fun onPurchaseResponse(response: PurchaseResponse) {
      val promise = take(response.requestId) ?: return
      val status = response.requestStatus?.name ?: "FAILED"
      promise.resolve(mapOf(
        "status" to status,
        "userId" to response.userData?.userId,
        "receipt" to if (response.requestStatus == PurchaseResponse.RequestStatus.SUCCESSFUL && response.receipt != null) receipt(response.receipt) else null,
      ))
    }

    override fun onPurchaseUpdatesResponse(response: PurchaseUpdatesResponse) {
      val promise = take(response.requestId) ?: return
      if (response.requestStatus == PurchaseUpdatesResponse.RequestStatus.SUCCESSFUL) {
        promise.resolve(mapOf(
          "userId" to response.userData?.userId,
          "receipts" to (response.receipts ?: emptyList()).map { receipt(it) },
          "hasMore" to response.hasMore(),
        ))
      } else {
        promise.reject("E_AMAZON_UPDATES", response.requestStatus?.name ?: "FAILED", null)
      }
    }
  }

  fun start(context: Context, promise: Promise) {
    if (!registered) {
      synchronized(lock) {
        if (!registered) {
          PurchasingService.registerListener(context.applicationContext, listener)
          registered = true
        }
      }
    }
    promise.resolve(true)
  }

  fun userData(promise: Promise) = keep(promise) { PurchasingService.getUserData() }

  fun products(skus: List<String>, promise: Promise) = keep(promise) { PurchasingService.getProductData(skus.toHashSet()) }

  fun purchase(sku: String, promise: Promise) = keep(promise) { PurchasingService.purchase(sku) }

  fun purchases(reset: Boolean, promise: Promise) = keep(promise) { PurchasingService.getPurchaseUpdates(reset) }

  // Seulement FULFILLED : tout autre résultat annulerait et rembourserait l'achat chez Amazon.
  fun fulfill(receiptId: String): Boolean {
    PurchasingService.notifyFulfillment(receiptId, FulfillmentResult.FULFILLED)
    return true
  }
}
