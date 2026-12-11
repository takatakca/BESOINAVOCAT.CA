# Amazon IAP — création des articles, essais et resoumission

> **AVERTISSEMENT — décision propriétaire plus récente (10 décembre 2026).** Cette fiche historique n'est plus exacte pour les SKU proposés. La décision de Matt du 1er décembre est Premium **mensuel seulement**. Le code courant de PR #265 n'offre que `ca.besoinavocat.membre.mensuel`, `ca.besoinavocat.membre.annuel` et `ca.besoinavocat.premium.mensuel`. Ne pas créer ni soumettre le Premium semestriel ou annuel. Voir [préparation de vérification Amazon avec Matt](AMAZON-VERIFICATION-MATT-2026-12-10.md). Aucune soumission, signature ou action console n'est autorisée par cette note.


Application : BesoinAvocat (`amzn1.devportal.mobileapp.66649157323e4f3880afa54aa2d082b2`, paquet `ca.besoinavocat.portail`).

**Pourquoi.** Amazon a refusé l'app le 1er décembre 2026 (« Content Policy Validation ») : l'app vendait un
abonnement numérique sans passer par l'API d'achat intégré (IAP) d'Amazon. Règle d'Amazon : tout bien ou service
numérique vendu dans une app de l'Appstore se paie par Amazon IAP, sans exception ni lien de paiement externe.
La correction est donc : la version Amazon de l'app vend Membre et Premium **uniquement** par Amazon IAP; les
versions Google Play et iOS ne contiennent aucun achat (le changement de forfait y reste sur le portail Web).

## État du code (vérifié le 4 décembre 2026, dépôt @ 0c6df354)

Tout le code est déjà en place; il ne manque que les articles dans la console (section suivante) et un nouvel APK.

| Pièce | Où | Rôle |
|---|---|---|
| Module natif Expo | `mobile/modules/amazon-iap/` | Appstore SDK 3.0.9 (`com.amazon.device:amazon-appstore-sdk`). Deux variantes : `src/amazon` (SDK réel) seulement quand l'APK est construit avec `-PbesoinavocatStore=amazon`; `src/play` (répond « play ») pour Google Play. Récepteur du SDK et `<queries>` Appstore/App Tester déclarés dans `src/amazon/AndroidManifest.xml`. |
| Pont d'achat | `mobile/src/lib/amazonStore.ts` | Prix (`getProductData`), achat (`purchase`), restauration (`getPurchaseUpdates`, paginé). Le reçu est envoyé au portail et n'est confirmé à Amazon (`notifyFulfillment(FULFILLED)`) **qu'après** la vérification du portail. |
| SKU et messages | `mobile/src/lib/amazon.ts` | `AMAZON_TERMS` : 3 durées offertes par l'app (Membre mensuel/annuel, Premium mensuel). Le serveur conserve les 5 SKU pour reconnaître d'anciens reçus. Testé par `mobile/test/logic.test.mjs`. |
| Écran « Mon forfait » | `mobile/src/app/plans.tsx` | Version Amazon : boutons d'achat Amazon seulement, prix rendus par Amazon, bouton « Restaurer mes achats », **aucun lien ni bouton vers un paiement externe**. Autres versions : aucun achat dans l'app. Les erreurs « carte requise » du portail sont retraduites en renvoi vers l'achat Amazon (`amazonErrorMessage`, `mobile/src/lib/api.ts`). |
| Vérification serveur | `platform/lib/billing-amazon.mjs` | `POST /api/billing/amazon` : le portail vérifie chaque reçu auprès du Receipt Verification Service (RVS) d'Amazon avec la clé partagée, lie le reçu à un seul compte client, et inscrit l'abonnement dans la même table que Stripe (`recordStoreSubscription`). L'app seule n'active jamais un forfait. Re-vérification automatique toutes les 12 h et aux renouvellements (`refresh`). Testé par `platform/test/billing-amazon.test.mjs`. |
| Ouverture/fermeture | `GET /api/capabilities` → `billing.amazon` | Si la clé partagée est absente, le portail répond `STORE_NOT_CONFIGURED` et l'écran affiche « L'achat des forfaits par Amazon ouvre très bientôt » au lieu des boutons. |

Prix : grille du site + 30 % (décision du propriétaire, 1er décembre 2026, « Paiement par Amazon » puis « +30 % »;
`STORE_MARKUP_PERCENT` dans `platform/lib/pricing.mjs`). Essai gratuit de 14 jours partout, offert par Amazon.

## 1. Articles à créer dans la console Amazon (geste du propriétaire)

Console développeur Amazon → l'app BesoinAvocat → onglet **In-App Items** → **Add Single IAP** → **Subscription**.
Un abonnement = un article parent; chaque durée = un « Subscription Term » sous ce parent, avec son propre SKU.
Les SKU sont **sensibles à la casse** et doivent être copiés caractère pour caractère : ce sont ceux du code.

### Abonnement 1 — Premium

- Titre : `BesoinAvocat Premium`
- SKU du parent : `ca.besoinavocat.premium`
- Description & Images : nom d'affichage « Premium », description du forfait Premium (dossiers illimités, 100 Go,
  soutien prioritaire), icône de l'app.

Termes (Add New Term, un par ligne) :

| Term SKU | Période | Prix (CAD, marché Canada) | Essai gratuit |
|---|---|---|---|
| `ca.besoinavocat.premium.mensuel` | Monthly | **63,70 $** | Oui — 14 jours |


**Décision du propriétaire (1er décembre 2026, confirmée dans EN-ATTENTE le 5 décembre) : Premium mensuel seulement sur Amazon.** Ne pas créer ni soumettre les SKU `ca.besoinavocat.premium.semestriel` ou `ca.besoinavocat.premium.annuel`. La proposition semestrielle antérieure est remplacée par cette décision. Le serveur conserve les anciens SKU dans `AMAZON_SKUS` uniquement pour pouvoir vérifier d'éventuels reçus déjà émis; l'app ne les demande ni ne les affiche.

### Abonnement 2 — Membre

- Titre : `BesoinAvocat Membre`
- SKU du parent : `ca.besoinavocat.membre`
- Description & Images : nom d'affichage « Membre », description du forfait Membre (5 dossiers, 25 Go, vidéos).

| Term SKU | Période | Prix (CAD, marché Canada) | Essai gratuit |
|---|---|---|---|
| `ca.besoinavocat.membre.mensuel` | Monthly | **24,70 $** | Oui — 14 jours |
| `ca.besoinavocat.membre.annuel` | Annually | **195,00 $** | Oui — 14 jours |

Pour chaque abonnement : remplir Description & Images, ajouter les termes, poser le prix **par marché (Canada,
CAD)** — les prix ne se convertissent pas tout seuls d'un marché à l'autre — puis **Submit IAP**. Les articles
doivent être soumis (état « Live »/approuvé) pour que l'app les reçoive et qu'Amazon accepte la resoumission.

### Clé partagée RVS — déjà posée, ne pas toucher

La vérification des reçus utilise la clé partagée du compte développeur (console → Shared Key). Elle est déjà
posée dans Coolify sous `BESOINAVOCAT_AMAZON_SHARED_SECRET` (1er décembre 2026) et le portail la lit sous ce seul
nom. **Ne jamais la régénérer ni la recopier dans le dépôt ou un journal** : si elle change sans mettre Coolify à
jour, le portail cesse de vérifier (achats bloqués, erreur `STORE_NOT_CONFIGURED` ou 496 du RVS).

## 2. Essais avec l'App Tester (avant la resoumission)

1. Installer **Amazon App Tester** sur un appareil Fire ou Android de test, connecté au même compte Amazon que
   la console.
2. Dans la console, sur la page des articles, télécharger le fichier JSON des articles
   (`amazon.sdktester.json`) et le placer à la racine du stockage de l'appareil (`/sdcard/amazon.sdktester.json`) :
   l'App Tester sert alors les 3 durées approuvées ci-dessus sans argent réel.
3. Construire l'APK Amazon (section 3) et l'installer sur l'appareil.
4. Dans Coolify, poser **temporairement** `BESOINAVOCAT_AMAZON_RVS_SANDBOX=true` et redéployer le portail : les
   reçus de l'App Tester se vérifient au bac à sable du RVS (`/sandbox`), pas au serveur de production.
5. Dans l'app : Compte → « Mon forfait » → acheter chaque durée (l'essai de 14 jours doit s'afficher), vérifier
   que le forfait devient actif dans l'app et au portail; tester « Restaurer mes achats » après une
   réinstallation; tester un achat déjà possédé (« déjà actif sur votre compte Amazon »).
6. **Retirer `BESOINAVOCAT_AMAZON_RVS_SANDBOX` de Coolify et redéployer** avant la resoumission : en production,
   seuls les vrais reçus doivent passer (le portail essaie d'abord le RVS de production; le bac à sable ne sert
   qu'aux reçus de test quand la variable est posée).

## 3. Construire l'APK Amazon

- Commande : `./gradlew assembleRelease -PbesoinavocatStore=amazon` (le flux GitHub `mobile.yml` fait la même
  chose). Sans la propriété, l'APK ne contient pas le SDK Amazon et `store()` répond « play » : **ne jamais
  soumettre cet APK-là à Amazon**.
- Signature : `SIGNER.bat` (geste du propriétaire, clé du compte).

## 4. Resoumission — checklist (gestes du propriétaire seulement)

1. ☐ Articles de la section 1 créés et **Submit IAP** fait pour les deux abonnements (3 termes : Membre mensuel/annuel, Premium mensuel).
2. ☐ Essais App Tester de la section 2 réussis; variable `BESOINAVOCAT_AMAZON_RVS_SANDBOX` retirée de Coolify.
3. ☐ `AppstoreAuthenticationKey.pem` copié par le propriétaire dans le dossier `BESOINAVOCAT\AMAZON`
   (voir `docs/EN-ATTENTE-MATT-2026-12-01.md`, §3) — jamais par un agent, jamais dans le dépôt.
4. ☐ Nouvel APK construit **avec** `-PbesoinavocatStore=amazon` et signé avec `SIGNER.bat`.
5. ☐ APK téléversé dans la console (nouvelle version de l'app refusée du 1er décembre).
6. ☐ Réponse à Amazon dans le fil du refus, texte suggéré : « The app now uses the Amazon In-App Purchasing API
   for all digital subscriptions (Monthly Premium, Monthly and Annual Member). The Amazon build
   contains no external payment links or alternative payment methods for digital content; subscriptions are
   verified server-side through the Receipt Verification Service. »
7. ☐ **Submit for review**.

Après l'approbation : vérifier l'installation et la fiche publique sur une tablette Fire, sans effectuer d'achat réel. Aucun achat ni paiement réel n'est requis ou autorisé dans cette mission. Les essais d'achat/restauration se font avec App Tester et ses reçus de test; si un contrôle de gestion d'abonnement exige un achat réel, le laisser au propriétaire avec son accord explicite.

— Taktak, 2026-12-04. Voir aussi `docs/EN-ATTENTE-MATT-2026-12-01.md` (§2–§3) et `docs/MONETISATION.md`.
