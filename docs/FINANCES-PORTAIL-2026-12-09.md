# Finances du portail — vérification au cent près (9 décembre 2026)

Signé : Claude (Claude Code, mission « Finances du portail », ordre de Matt du 8 décembre, relance du 9 décembre).
Règles suivies : mode test seulement, aucun paiement ni remboursement réel, aucune clé Stripe supprimée, expirée ou
renouvelée, aucun contenu client codé à la main touché (`www/`, `wordpress/` intacts). Aucun secret ici.

## État en une phrase

Côté **portail**, la grille, les taxes envoyées à Stripe, l'essai de 14 jours et l'affichage avant paiement sont vérifiés
et corrigés (668/668 tests). Côté **Stripe**, **rien n'a pu être vérifié** : aucun connecteur Stripe dans la session et le
tableau de bord Stripe (mode test) demande une connexion que l'agent n'a pas le droit de faire. Un outil en lecture seule
fait maintenant toute la comparaison Stripe en une commande dès qu'une clé de test est disponible.

## Ce qui est vérifié (preuves)

| Point | Résultat | Preuve |
|---|---|---|
| Grille publique en production (`/api/pricing`, 8 déc.) | Membre 19 $/mois ou 150 $/an; Premium 49 $/mois ou 390 $/an; espace 5 $/mois par 50 Go; module 30 $ unique; Intégrations 24 $/mois ou 190 $/an; avocats 3 600 $/an ou 450 $/mois; CAD, taxes en sus, essai 14 jours avec carte; `purchaseAvailable` vrai partout | lecture du point d'accès public |
| Taxes envoyées à Stripe | Client : `BESOINAVOCAT_STRIPE_TAX_RATES` posé sur chaque ligne (sinon Stripe Tax si `BESOINAVOCAT_STRIPE_AUTOMATIC_TAX=true`). Avocat : taux posés, sinon Stripe Tax | `lib/billing.mjs` l. 166-173, `lib/membership.mjs` l. 144 |
| FIRST10 côté portail | Annoncé par `/api/health` (10 %, FIRST10), rappelé avant Stripe; le paiement client accepte les codes (`allow_promotion_codes`); le paiement avocat ne les accepte pas (FIRST10 = nouveaux **clients**) | `lib/welcome-offer.mjs`, `lib/billing.mjs` l. 285 |
| Essai de 14 jours (client et avocat) | Premier forfait : `trial_period_days=14` + `payment_method_collection=always` (carte exigée, 0 $ pendant l'essai); jours d'essai restants gardés (`trial_end`, ≥ 48 h); état payé seulement par notification Stripe signée, jamais par la page de retour; annulation et changement par le portail client Stripe | tests `billing`, `membership` (18/18) |
| Prix affiché **avant** la carte | **Corrigé** : seul « taxes en sus » était montré. Le choix du forfait (client), l'espace avocat et `/forfaits` montrent maintenant aussi le total avec TPS 5 % et TVQ 9,975 %, arrondies au cent comme Stripe | `lib/pricing.mjs` (`quebecTotal`), `public/app.js`, `public/avocat.js`, `public/forfaits.html`, test `finances-stripe-2026-12-09` |

Totaux taxes comprises (Québec) : Membre 172,46 $/an ou 21,85 $/mois; Premium 448,40 $/an ou 56,34 $/mois; espace
5,75 $/mois; module 34,49 $; Intégrations 218,45 $/an ou 27,59 $/mois; avocats 4 139,10 $/an ou 517,39 $/mois.

## Écarts et risques trouvés (à trancher ou à prouver dans Stripe test)

1. **FIRST10 et l'essai** : le coupon « une fois » d'un abonnement avec essai risque d'être consommé par la facture
   d'essai à 0 $ — la personne n'aurait alors aucun rabais sur le premier vrai prélèvement. À prouver en mode test
   (abonnement Membre annuel + FIRST10, puis avancer l'horloge de test de 14 jours). Si confirmé : coupon « repeating »
   d'un mois/an, ou rabais appliqué à la fin de l'essai.
2. **Taux fixes TPS + TVQ pour tout le monde** : une personne hors Québec (adresse exigée au paiement) paierait quand même
   la TVQ au lieu de la TVH de sa province. Choix : Stripe Tax (frais par transaction, autorisation de Matt) ou limiter
   la vente au Québec.
3. **Client sans taux ni Stripe Tax** : si `BESOINAVOCAT_STRIPE_TAX_RATES` est vide et Stripe Tax non activé, aucun
   taxe n'est facturée aux clients (l'avocat, lui, retombe sur Stripe Tax). Le vérificateur le signale.
4. **Activation d'un module (paiement unique, 30 $)** : aucune facture Stripe n'est créée (`invoice_creation` absent),
   seulement un reçu. Au Québec, à partir de 30 $ avant taxes, la pièce justificative doit porter les numéros de TPS et
   de TVQ. Activer `invoice_creation` coûte des frais Stripe Invoicing : décision de Matt.
5. **Factures d'abonnement** : numérotation, numéros TPS/TVQ, nom légal (ALKAO.CA), adresse, langue française et envoi
   par courriel sont des **réglages du compte Stripe** — non vérifiables sans accès.
6. **Remboursement** : le portail n'a aucun chemin de remboursement; il se fait dans le tableau de bord Stripe. Les
   conditions disent : annulation effective en fin de période, aucun remboursement proportionnel sauf disposition légale.

## Outil livré : `platform/tools/verifier-finances-stripe.mjs`

Lecture seule (GET), **refuse toute clé live**, n'affiche jamais la clé. Avec les variables du portail et une clé de test
(`rk_test_…` en lecture seule de préférence) :

    node platform/tools/verifier-finances-stripe.mjs

Il compare les 10 prix (8 client/modules + 2 avocat) à la grille : montant au cent, CAD, récurrence, `tax_behavior`
« exclusive », prix et produit actifs; les taux TPS 5 % et TVQ 9,975 % (non inclus, CA/QC); FIRST10 (actif, 10 %,
« once », `first_time_transaction`). Sortie OK / ÉCART / ABSENT, code de sortie 0 seulement si tout est conforme.

## Reste (dans l'ordre)

1. **Accès Stripe test** (Matt) : se connecter au tableau de bord dans Chrome, brancher le connecteur Stripe, ou fournir
   une clé `rk_test_` en lecture seule à une session — puis lancer le vérificateur.
2. **FIRST10 en mode test** : un premier paiement avec FIRST10 accepté (−10 %), un second refusé pour le même client
   (`first_time_transaction`), et le point 1 des écarts (essai + coupon) prouvé par horloge de test.
3. **Essai avocat en mode test** : début, fin (horloge de test), conversion payante, annulation avant la fin sans frais.
4. **Factures** : réglages Stripe (numéros TPS/TVQ, nom légal, français) et une facture test lue ligne par ligne.
5. Décisions de Matt : écarts 2 et 4.

## Reprise du 9-10 décembre — vérifié dans Stripe (compte ALKAO.CA, acct_1RgoaoQohqq0wAv0)

Connexion au tableau de bord Stripe dans le Chrome de Matt, avec takatak.ca@gmail.com (accord de Matt du 9 décembre).
Production : **lecture seule** (rien modifié). Mode test : objets de test créés pour les preuves, aucun paiement réel,
aucune clé touchée.

### Production (live, lecture seule) — conforme sauf les points signalés

| Élément | Constat |
|---|---|
| 10 prix vendus | Membre 19 $/mois (l'ancien 15 $ archivé) et 150 $/an; Premium 49 $/mois (39 $ archivé) et 390 $/an; espace 5 $/mois; module 30 $ unique; Intégrations 24 $/mois (19 $ archivé) et 190 $/an; avocat 3 600 $/an et 450 $/mois (300 $ archivé). Tout en CAD, code fiscal txcd_20030000 (services). **Conforme à la grille.** |
| Produit « Accès avocat (hebdomadaire) » 100 $/sem. | Encore **actif** dans Stripe alors que le forfait n'existe plus (D-046). Sans effet tant qu'aucune variable du portail ne le pointe; à archiver par Matt. |
| Taux de taxe | TPS 5 % « exclusive » (txr_1Ug94z…) et TVQ 9,975 % « exclusive » (txr_1Ug96D…), actifs. **Conforme.** |
| FIRST10 | Coupon 10 %, « une facture seulement », valide; code promotionnel FIRST10 (promo_1UkHWJ…), « First-time order only : Yes », 0 utilisation, créé le 8 déc. **Conforme.** |
| Factures — numéros TPS/TVQ | **ABSENTS** : Réglages > Facturation > Factures > « Tax ID » vide. Les factures ne portent ni numéro de TPS ni numéro de TVQ (exigés au Québec sur la pièce justificative d'une vente de 30 $ ou plus; nécessaires aux avocats pour réclamer les CTI/RTI). Geste de Matt : ajouter les deux numéros (type « CA GST/HST » et « CA QST »). |
| Factures — numérotation | « Séquentielle par client » (préfixe client + -0001, -0002…). Acceptable; « séquentielle pour tout le compte » est plus simple pour la comptabilité (choix de Matt). |
| Factures — arrondi des taxes | « au niveau de la facture ». |
| Nom sur facture / relevé | Raison sociale « 9394-2621 quebec inc », nom public **« ALKAO.CA »**, libellé de relevé bancaire **« TAKATAK.CA »** : le client de BesoinAvocat ne voit le nom BesoinAvocat ni sur sa facture ni sur son relevé (risque de contestation de paiement). Geste de Matt : libellé dynamique ou compte dédié. |
| Pied de facture / mémo | Vides (aucune mention légale, aucune adresse de soutien BesoinAvocat). |

### Mode test (bac à sable) — état trouvé

Le catalogue de test est l'**ancienne grille** (Membre 15 $/mois, Premium 39 $/mois, Intégrations 19 $/mois, avocat
300 $/mois et 100 $/sem.) et il n'y avait **aucun coupon de test**. Si le portail est un jour branché sur une clé de test
avec ces prix, il afficherait les bons montants (lib/pricing.mjs) mais Stripe facturerait les anciens.

Objets de test créés pour les preuves (tous `livemode: false`, nommés « TEST finances ») : horloge de test
clock_1UkuetQohqq0wAv0dZySYBrQ; TPS txr_1UkugDQohqq0wAv0n2KZ0Knv; TVQ txr_1UkuhVQohqq0wAv0NmzJTs6F; Membre annuel
150 $ price_1UkuhxQohqq0wAv0gtdzLpL7; avocat mensuel 450 $ price_1UkuiGQohqq0wAv0avTgXd1b; coupon FIRST10 (10 %, une
fois) et code FIRST10 promo_1UkujHQohqq0wAv0LZExQxRz (« premier achat seulement », comme en production);
client A cus_VmThEDSSPcClWj (carte de test pm_card_visa, Québec).

### Preuve 1 — FIRST10 et l'essai de 14 jours (en cours)

Abonnement sub_1UkukFQohqq0wAv0CalMzYQ0 : Membre annuel, essai 14 jours, FIRST10, TPS + TVQ. Résultat immédiat :
statut « trialing », essai jusqu'au 23 déc., facture d'essai NHVVVAW2-0001 à **0,00 $ payée**, et le rabais
« 10 % une facture » est **toujours attaché à l'abonnement après la facture à 0 $** — premier indice que FIRST10 n'est
pas gaspillé sur l'essai. Reste à avancer l'horloge au-delà du 23 déc. pour lire la première vraie facture (attendu :
150,00 − 15,00 = 135,00 $ + TPS 6,75 $ + TVQ 13,47 $ = 155,22 $), puis tenter FIRST10 une deuxième fois (attendu : refus).

BLOCAGE au moment d'écrire : le Chrome de Matt ne répond plus (l'onglet du Shell Stripe a gelé le navigateur).
