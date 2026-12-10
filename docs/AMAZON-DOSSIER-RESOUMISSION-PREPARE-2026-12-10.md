# Dossier de resoumission Amazon Appstore — préparé le 10 décembre 2026 (NON soumis)

> **Rien n'est soumis, rien n'est signé, aucun clic dans la console Amazon.** Cette note rassemble ce qui est vérifié et la checklist B.2–B.9 mise à jour. Tous les gestes de console et de signature appartiennent à Matt, sur son PC. Aucun mot de passe, aucune clé, aucun contenu `.pem` n'a été vu ni ne doit être transmis à un agent.
> Complète `docs/AMAZON-RESOUMISSION-2026-12-09.md`, `docs/AMAZON-IAP-SETUP.md` et `docs/GO-LIVE-PORTAIL-2026-12-05.md`. En cas d'écart, **cette note prime pour les termes Premium** (décision de Matt : Premium mensuel seulement).

## 1. Ce qui est prêt et vérifié (10 décembre, ~12:00 UTC)

| Élément | État | Preuve |
|---|---|---|
| Correctif IAP nº 235 (achat intégré Amazon, vérification de reçu côté serveur) | **fusionné dans main** | main ce19c59; `amazonBilling: true` en direct |
| Portail en production | PostgreSQL, bac à sable RVS **retiré** | `/api/health` : `databaseEngine: "postgres"`, `amazonBilling: true`, `amazonSandbox: false` |
| Clé partagée RVS | posée dans Coolify (`BESOINAVOCAT_AMAZON_SHARED_SECRET`) | note du 1er déc.; ne jamais la régénérer ni la copier |
| Page légale du mode Amazon | texte « achat intégré Amazon seulement », aucun lien de paiement externe; liens limités à confidentialité et suppression de compte (+ courriel) | lecture directe de `/conditions?app=amazon` (10 déc.) |
| Catalogue après PR #265 (vérifié en local) | **3 termes** : Membre annuel 195,00 $, Membre mensuel 24,70 $, Premium mensuel 63,70 $ CAD; essai 14 jours; tous sous le plafond de 399,99 $ | `amazonCatalog()` sur main + #265. **Sur main aujourd'hui : 5 termes** (inclut Premium semestriel et annuel) tant que #265 n'est pas fusionnée |
| Kit actuel (run 47489891318, commit 2739091) | artefacts `besoinavocat-store-kit` (15920801063) et `besoinavocat-android` (15920936055) **non expirés** (jusqu'au 2027-01-04 06:57 UTC) | API Actions |
| Fiche : textes FR/EN, icônes, bannières, 4 captures 1280×800 | présents dans `docs/APPS-MAGASINS.md` et `docs/store-assets/` | dépôt |

**À savoir avant de signer :** le kit du run 47489891318 contient l'ancienne liste de durées (avec semestriel). Il devient périmé dès que #265 est fusionnée : prendre alors le kit de la CI de `main` après cette fusion. Ce nouveau kit est **non signé** (la CI ne signe plus rien, voir #265).

## 2. Décisions de Matt requises (sans elles, ne rien créer dans la console)

1. **Confirmer par écrit « Premium mensuel seulement »** (déjà noté le 5 déc. et le 9 déc.). `AMAZON-IAP-SETUP.md` parle encore de Premium semestriel : obsolète.
2. **Oui de fusion pour #265 puis #263** (voir `docs/ORDRE-DE-FUSION-RECOMMANDE-2026-12-10.md`). Chaque fusion redéploie.
3. **Captures** : `docs/store-assets/README.md` précise qu'elles viennent de l'aperçu `/?demo=1`, pas de l'APK sur Fire. Décider : les garder ou les refaire sur une tablette Fire réelle.

## 3. Checklist B.2–B.9 (mise à jour; cases à cocher par Matt)

> B.1 = fusions et redéploiement (ci-dessus). Les numéros B.2–B.9 suivent `GO-LIVE-PORTAIL-2026-12-05.md`.

**Avant : #265 et #263 fusionnés, déploiement « success », `/api/health` correct, nouveau kit non signé disponible dans la CI de `main`.**

- ☐ **B.2 — Console → BesoinAvocat → In-App Items → Subscription.** Créer (ou corriger) **3 termes**, prix posés **par marché (Canada, CAD)**, SKU copiés tels quels (sensibles à la casse), essai gratuit 14 jours chacun :
  - Membre `ca.besoinavocat.membre` : `ca.besoinavocat.membre.mensuel` (Monthly, **24,70 $**) et `ca.besoinavocat.membre.annuel` (Annually, **195,00 $**).
  - Premium `ca.besoinavocat.premium` : `ca.besoinavocat.premium.mensuel` (Monthly, **63,70 $**) seulement. **Ne pas créer** de terme semestriel ni annuel pour Premium. Si l'un existe déjà en brouillon dans la console, ne pas le soumettre.
- ☐ **B.3 — Submit IAP** pour les deux abonnements. État attendu : « Live »/approuvé (pas « Incomplete »). La resoumission n'est acceptée que si les articles sont soumis.
- ☐ **B.4 — Essais App Tester** (sans argent réel) : poser **temporairement** `BESOINAVOCAT_AMAZON_RVS_SANDBOX=true` dans Coolify, installer Amazon App Tester, essayer achat/restauration (fiche §2), puis **retirer la variable et redéployer**. Preuve exigée : `/api/health` → `"amazonSandbox": false`. (Aujourd'hui : déjà `false`; ne pas laisser `true` après les essais.)
- ☐ **B.5 — Preuve de vérification serveur** : `/api/health` → `"amazonBilling": true` (déjà vrai le 10 déc.).
- ☐ **B.6 — Copier `AppstoreAuthenticationKey.pem` à la main** (Explorateur Windows) dans `BESOINAVOCAT\AMAZON`. Jamais par un agent, jamais dans le dépôt, contenu jamais affiché ni collé dans un message.
- ☐ **B.7 — Signature.** Télécharger le kit `besoinavocat-store-kit` de la CI de **`main` après la fusion de #265**, puis lancer `SIGNER.bat` sur le PC de Matt. L'APK Amazon doit être construit avec `-PbesoinavocatStore=amazon` (ne jamais soumettre un APK sans ce drapeau). Avant l'expiration des artefacts (4 janv. 2027) : relancer la CI mobile de `main` si besoin.
- ☐ **B.8 — Console → brouillon de la nouvelle version** (`amzn1.devportal.apprelease.9f428eec803c450f9da025661b4a4751`, à revérifier) → **Replace** par l'APK signé (l'ancien AAB, code 1, serait encore attaché). Vérifier paquet `ca.besoinavocat.portail`, code/version, notes de version, instructions aux testeurs (anglais cohérent), classement 18+, liens confidentialité/conditions, captures.
- ☐ **B.9 — Répondre à Amazon dans le fil du refus du 1er déc., puis « Submit for review ».** Texte suggéré (corrigé pour la décision Premium mensuel; l'ancien texte de `AMAZON-IAP-SETUP.md` §4 parlait de « Semi-Annual », à ne pas reprendre) :

  > The app now uses the Amazon In-App Purchasing API for all digital subscriptions (Premium Monthly, Member Monthly and Member Annual). The Amazon build contains no external payment links or alternative payment methods for digital content; subscriptions are verified server-side through the Receipt Verification Service.

  Conserver le numéro de resoumission et une capture de l'état « In review ».

**Après l'approbation :** suivre Approved → Live on Appstore; vérifier la fiche publique Amazon.ca; installer la version publiée et faire un parcours **sans achat** jusqu'à l'écran d'achat/restauration. Un achat réel d'essai (Premium mensuel, 63,70 $) active le forfait dans le portail; l'annulation passe par l'Appstore.

## 4. Points de vigilance

- Compte développeur : un courriel du 20 nov. demandait une vérification d'identité; Amazon a ensuite mis TAKATAK et MontrealHub LIVE (23 et 27 nov.). Aucune action connue en attente, à relire dans la console.
- Mélange FR/EN : le premier rejet (21 nov.) visait la fiche en-US. Relire **chaque champ localisé** avant de soumettre.
- Une CI qui signe est interdite pour cette mission : #265 retire la signature jetable; ne pas la rétablir.
- Aucun agent ne touche à Google Play, Microsoft Store ni App Store dans ce dossier.

## 5. Mise à jour 10 décembre, ~12:40 UTC — état du nouveau kit (aucune soumission)

- La CI de #265 (tête `50f1d40`, run natif `48489865408`) a produit un **nouveau kit non signé** : `besoinavocat-store-kit` (artefact `16374518606`, 112 038 569 octets), `besoinavocat-android` (`16375282037`) et `besoinavocat-ios-simulator` (`16376435307`); tous **non expirés, jusqu'au 2027-01-09**. Jobs `check`, `android`, `ios`, `store-kit-windows` : succès. Aucune signature n'a été exécutée en CI.
- Ces artefacts viennent de la branche de la PR #265. **Le kit à signer reste celui de la CI de `main` après la fusion de #265** (même code, mais c'est celui qui correspond au code déployé); le kit de la PR sert de preuve de build seulement. L'ancien kit (run 47489891318, expire le 2027-01-04) est périmé pour la soumission.
- Vérifié de nouveau : `main` = `ce19c59`; #265 « clean »; PR #263 « clean ».
- Rien soumis, rien signé, aucun clic de console.

Signé : Claude (Claude Code, fil « Portal go-live steps »), 2026-12-10. Aucun secret dans cette note.
