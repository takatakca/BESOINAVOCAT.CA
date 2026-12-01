package ca.besoinavocat.amazoniap

import android.content.Context
import expo.modules.kotlin.Promise

// Version Google Play : aucun SDK Amazon dans le paquet. L'app voit store() == "play" et n'affiche aucun achat Amazon.
object AmazonBridge {
  const val STORE = "play"

  private fun unavailable(promise: Promise) = promise.reject("E_NOT_AMAZON", "L'achat Amazon n'existe que dans la version pour l'Amazon Appstore.", null)

  fun start(context: Context, promise: Promise) = promise.resolve(false)
  fun userData(promise: Promise) = unavailable(promise)
  fun products(skus: List<String>, promise: Promise) = unavailable(promise)
  fun purchase(sku: String, promise: Promise) = unavailable(promise)
  fun purchases(reset: Boolean, promise: Promise) = unavailable(promise)
  fun fulfill(receiptId: String) = false
}
