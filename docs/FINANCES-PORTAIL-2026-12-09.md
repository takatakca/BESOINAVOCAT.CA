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

### Preuve 1 — FIRST10 et l'essai de 14 jours : PROUVÉ (mode test, horloge de test)

Abonnement sub_1UkukFQohqq0wAv0CalMzYQ0 (Membre annuel, essai 14 jours, FIRST10, TPS + TVQ), client A, horloge
avancée du 9 décembre 2026 au 9 janvier 2027 :

| Étape | Résultat Stripe |
|---|---|
| Début (9 déc.) | statut « trialing », essai jusqu'au 23 déc.; facture **NHVVVAW2-0001 = 0,00 $**, payée; aucun prélèvement |
| Pendant l'essai | rabais « 10 % une facture » toujours attaché; aperçu de la prochaine facture : 155,22 $ le 23 déc. |
| Fin de l'essai (23 déc.) | facture **NHVVVAW2-0002**, créée le 23 déc. 23:53, finalisée 1 h plus tard, **payée 155,22 $** avec la carte enregistrée; abonnement « Active » |
| Lignes de NHVVVAW2-0002 | Membre annuel 23 déc. 2026 – 23 déc. 2027 : 150,00 $ · **FIRST10 (10 %) −15,00 $** · total avant taxes 135,00 $ · **TPS 5 % sur 135,00 $ = 6,75 $** · **TVQ 9,975 % sur 135,00 $ = 13,47 $** · **total 155,22 $** |

Conclusions :
- **L'écart 1 du 9 décembre est levé** : FIRST10 n'est PAS consommé par la facture d'essai à 0 $; il s'applique à la
  première vraie facture, une seule fois (coupon « once »).
- Les taxes sont calculées **après** le rabais, au cent, et correspondent au total affiché par le portail
  (`quebecTotal(13500)` = 155,22 $).
- Essai de 14 jours : début, 0 $ pendant l'essai, conversion automatique en abonnement payé au jour 14 avec la carte
  enregistrée — prouvé (forfait client; le mécanisme avocat est le même dans le code : `trial_period_days=14` +
  `payment_method_collection=always`, lib/membership.mjs).
- Facture : numérotation par client (préfixe NHVVVAW2-0001, -0002), « Liable for tax : ALKAO.CA », **mémo et pied
  vides, aucun numéro de TPS ni de TVQ** (même réglage qu'en production).

### Non prouvé — reste

1. **Deuxième usage de FIRST10 refusé** pour le même client (attendu : refus « premier achat seulement », le client A a
   maintenant un paiement réussi). À faire dans le Shell Stripe (mode test) :
   `stripe subscriptions create -d customer=cus_VmThEDSSPcClWj -d "items[0][price]=price_1UkuhxQohqq0wAv0gtdzLpL7" -d "discounts[0][promotion_code]=promo_1UkujHQohqq0wAv0LZExQxRz"`.
2. **Essai avocat annulé avant la fin, aucun frais** : client B sur l'horloge, abonnement 450 $/mois
   (price_1UkuiGQohqq0wAv0avTgXd1b) avec 14 jours d'essai, annulation au jour 5, horloge avancée d'un mois : attendu
   aucune facture payée autre que 0 $.
3. **Remboursement** : chemin = tableau de bord Stripe (aucun dans le portail); à démontrer sur la facture de test
   NHVVVAW2-0002 seulement si Matt le veut (remboursement de test, aucun argent réel).

Blocage : la fenêtre Chrome de Matt est réduite à 276 × 258 px et ne se redimensionne pas; le Shell Stripe n'y
affiche plus de champ de saisie. Les étapes ci-dessus demandent une fenêtre normale (ou une clé `rk_test`/`sk_test`
et l'accès réseau à api.stripe.com pour la session).

### Gestes de Matt (production, rien n'a été modifié par l'agent)

1. Ajouter les numéros de **TPS et de TVQ** dans Réglages > Facturation > Factures > Tax ID (factures et reçus).
2. Mettre un **pied de facture** (nom BesoinAvocat, courriel de soutien, « services non juridiques »), et décider du nom
   public/libellé de relevé (ALKAO.CA / TAKATAK.CA aujourd'hui).
3. Archiver le produit **Accès avocat (hebdomadaire)** en production.
4. Écarts 2 (TVQ hors Québec) et 4 (module 30 $ sans facture) : décisions toujours en attente.
5. Mettre le catalogue de **test** à jour (ancienne grille) si le portail doit un jour tourner avec une clé de test.


## Reprise du 10 décembre (10 h 32 HNE) — trois preuves de test toujours bloquées

Notes relues (journal GitHub jusqu'à main ce19c59, journal Drive du 10 décembre) : rien de nouveau côté finances; la
production est maintenant sur PostgreSQL et `/api/health` annonce toujours FIRST10 10 %.

Nouvel essai à 15:3x UTC : la session Stripe (ALKAO.CA, bac à sable) est toujours ouverte dans le Chrome de Matt, mais la
fenêtre mesure **279 × 259 px**. La commande de redimensionnement répond « réussi », sans aucun effet. Dans cette
fenêtre, le Shell Stripe charge sa bannière mais ne crée **aucun champ de saisie**, donc aucune commande ne peut être
lancée. Le formulaire « Créer un abonnement » du tableau de bord ne remplace pas le Shell : il accepte un coupon mais pas
un code promotionnel, et la restriction « premier achat seulement » ne serait alors pas testée.

**Geste pour débloquer** (Matt, 10 secondes) : agrandir ou restaurer la fenêtre Chrome du groupe d'onglets Claude, au
moins 600 × 700 px. Autre voie : une clé `rk_test`/`sk_test` et l'accès réseau à `api.stripe.com` pour la session.

### Commandes prêtes (Shell Stripe, mode test seulement, dans l'ordre)

Preuve 2 — deuxième usage de FIRST10 par le même client (attendu : erreur « premier achat seulement »; le client A a
payé NHVVVAW2-0002) :

    stripe subscriptions create -d customer=cus_VmThEDSSPcClWj -d "items[0][price]=price_1UkuhxQohqq0wAv0gtdzLpL7" -d "discounts[0][promotion_code]=promo_1UkujHQohqq0wAv0LZExQxRz"

Preuve 3 — essai avocat annulé avant la fin, sans frais (horloge clock_1UkuetQohqq0wAv0dZySYBrQ, maintenant au
9 janvier 2027) :

    stripe customers create -d test_clock=clock_1UkuetQohqq0wAv0dZySYBrQ -d payment_method=pm_card_visa -d "invoice_settings[default_payment_method]=pm_card_visa" -d "name=Avocat B test finances" -d email=avocat-b@example.test
    stripe subscriptions create -d customer=<cus_B> -d "items[0][price]=price_1UkuiGQohqq0wAv0avTgXd1b" -d trial_period_days=14 -d "default_tax_rates[0]=txr_1UkugDQohqq0wAv0n2KZ0Knv" -d "default_tax_rates[1]=txr_1UkuhVQohqq0wAv0NmzJTs6F"
    stripe test_helpers test_clocks advance clock_1UkuetQohqq0wAv0dZySYBrQ -d frozen_time=1799439200    # +5 jours
    stripe subscriptions cancel <sub_B>
    stripe test_helpers test_clocks advance clock_1UkuetQohqq0wAv0dZySYBrQ -d frozen_time=1802031200    # +35 jours
    stripe invoices list -d customer=<cus_B>                                                             # attendu : une seule facture, 0,00 $

Preuve 4 — remboursement d'une facture de test : **seulement si Matt le demande**. Ce serait un remboursement de test de
NHVVVAW2-0002, sans argent réel. Le chemin réel est le tableau de bord Stripe, puisque le portail n'a pas de bouton de
remboursement.

Production : rien modifié (Tax ID, pied de facture, archivage du produit hebdomadaire et politique TVQ restent des
décisions de Matt). Rien fusionné. Aucun achat, aucun paiement réel.
