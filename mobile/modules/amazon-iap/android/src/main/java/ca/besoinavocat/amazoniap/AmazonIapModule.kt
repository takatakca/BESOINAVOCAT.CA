package ca.besoinavocat.amazoniap

import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

// Pont JavaScript de l'achat intégré Amazon. Toute la logique Amazon est dans AmazonBridge : la version « amazon »
// (src/amazon) appelle l'Appstore SDK, la version « play » (src/play) répond seulement que l'achat Amazon n'existe pas.
class AmazonIapModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AmazonIap")

    Function("store") { AmazonBridge.STORE }

    AsyncFunction("start") { promise: Promise ->
      val context = appContext.reactContext ?: throw Exceptions.ReactContextLost()
      AmazonBridge.start(context, promise)
    }

    AsyncFunction("userData") { promise: Promise -> AmazonBridge.userData(promise) }

    AsyncFunction("products") { skus: List<String>, promise: Promise -> AmazonBridge.products(skus, promise) }

    AsyncFunction("purchase") { sku: String, promise: Promise -> AmazonBridge.purchase(sku, promise) }

    AsyncFunction("purchases") { reset: Boolean, promise: Promise -> AmazonBridge.purchases(reset, promise) }

    Function("fulfill") { receiptId: String -> AmazonBridge.fulfill(receiptId) }
  }
}
