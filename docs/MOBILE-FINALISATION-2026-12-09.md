# Finalisation BesoinAvocat mobile — état au 9 décembre 2026

## Conclusion exécutive

**NON TERMINÉ — aucune publication native iOS/Android ni recette LIVE sur appareil physique n'est prouvée par les éléments disponibles.** Le code natif Expo existe et ses compilations CI sont vertes. Les comptes de développeur, la signature Google Play, la signature Apple et les soumissions en boutique ne sont pas démontrés. L'app native n'offre pas encore l'ensemble du périmètre demandé : notamment, la recherche de pièces n'est pas une recherche publique d'avocats, et les flux natifs de réservation et de notifications restent à établir.

Google Drive est désactivé par l'administrateur (`DISABLED_BY_ADMIN`) : aucune tentative ni synchronisation Drive dans cette reprise. Les notes sont consignées dans GitHub seulement.

## 1. Code et compilations prouvés

- Dépôt : `takatakca/BESOINAVOCAT.CA`, branche de travail `chatgpt/mobile-finalisation-2026-12-09`.
- App native : React Native / Expo SDK 57, identifiant Android/iOS `ca.besoinavocat.portail`.
- Version du code Expo : `2.1.0`; Android `versionCode: 101`; iOS `buildNumber: "1"`.
- `mobile/src/lib/api.ts` implémente l'OTP courriel, la session sécurisée Keychain/Keystore, dossiers, pièces, recherche de documents, messages, échéances, demandes de pièces et acceptation de dossiers avocat.
- Le paiement natif iOS/Google Play n'encaisse pas : les forfaits sont affichés et le changement se fait sur le portail Web. Amazon dispose d'une variante IAP distincte.
- Run GitHub Actions **48036140550**, branche `claude/gifted-franklin-dm8mk4`, SHA `ddf2a720fb54bdbd23ee1dc7fe707057333c09a0` : jobs `check`, `ios`, `android`, `store-kit-windows` tous `completed/success`. Artefacts non expirés au contrôle :
  - `besoinavocat-ios-simulator` ID `16158129491`, SHA-256 `a98df74760a65e220deeec1144a3d7378df1ba209b83aac26d8205831bb28216`, expiration 2027-01-07 10:43 UTC.
  - `besoinavocat-android` ID `16156574102`, SHA-256 `250f189041c6dfa10e6a93e411d707dd19ab1fb490a31d87edc79c154943a20c`, expiration 2027-01-07 10:25 UTC.
  - `besoinavocat-store-kit` ID `16156628951`, SHA-256 `cbfa5ae6878f4076d36b489ef303fe1e98e5dba2fd3c5d5a87bfeeebf201a5e9`, expiration 2027-01-07 10:25 UTC.
- Run de `main` **47489891318**, SHA `2739091022d6a277aeffdf91bce359b211ae6198` : mêmes quatre jobs tous verts. Artefacts IDs `15920936055` (Android), `15920801063` (store-kit), `15920304935` (iOS simulator), expirations 2027-01-04 UTC.
- Ces artefacts prouvent la compilation CI, pas l'installation ni l'exécution sur un appareil physique, ni la signature de production, ni une publication en magasin.

## 2. Fonctionnalités et écarts à traiter

| Parcours demandé | Constat fondé sur le code inspecté | Statut de recette LIVE |
|---|---|---|
| Inscription / connexion | OTP courriel et conservation de session sécurisée implémentés | Non testé avec compte et boîte SMTP de test dans cette reprise |
| Recherche d'avocat | La recherche native documentée est une recherche dans les pièces des dossiers; aucune recherche native d'annuaire/profils d'avocats n'a été identifiée dans les routes/API mobiles inspectées | Manquant / à développer |
| Rendez-vous | Le dossier expose les rendez-vous/communications dans le descriptif; aucune réservation native de bout en bout avec disponibilité, confirmation et annulation n'a été démontrée par les routes inspectées | Non prouvé; à compléter |
| Paiement | Forfaits affichés; aucun encaissement iOS/Google Play; changement sur portail. Amazon IAP séparé | Conception documentée, transaction réelle non testée |
| Messagerie | Envoi/lecture des messages du dossier implémentés via API | Non testé sur comptes client/avocat réels de test |
| Notifications | Aucune dépendance `expo-notifications` ni intégration push native identifiée dans `mobile/package.json` et les fichiers inspectés | À développer / vérifier |
| Pièces et caméra | Sélection/téléversement via API et modules Expo présents | Non testé sur appareil physique dans cette reprise |

Avant de revendiquer la complétude, réaliser une matrice E2E distincte client/avocat : OTP réel de test, création dossier, ajout photo/PDF, préparation, recherche d'avocat, demande et réservation de rendez-vous, confirmation/annulation, paiement sandbox autorisé, messages bidirectionnels, notifications push reçues et ouverture du bon dossier. Aucun vrai dossier client ne doit servir de test.

## 3. Concurrent direct mobile — SHAWWIR

Concurrent retenu : **SHAWWIR**, application de marketplace juridique publiée sur Google Play et l'App Store; son éditeur est basé à Laval (adresse affichée dans la fiche Google Play). Il s'agit d'un concurrent direct plus pertinent qu'un simple annuaire Web.

Sources publiques consultées :
- Google Play, app client SHAWWIR : https://play.google.com/store/apps/details?id=com.shawir.shawirclinet — fiche consultée le 9 décembre; annonce 5K+ téléchargements, mise à jour récente (4 novembre 2026 dans la fiche anglaise), recherche/mise en relation avec des avocats et réservation; la fiche Google Play déclare « Data isn't encrypted » et indique collecte possible de renseignements personnels, photos et vidéos. Ce sont des déclarations du développeur, pas un audit indépendant.
- App Store, app client SHAWWIR : https://apps.apple.com/bt/app/shawwir/id6746383137 — iPhone/iPad, description de marketplace juridique et historique mentionnant filtres (genre, zones, notes et honoraires) ainsi qu'un assistant IA; la fiche indique qu'il n'y a pas assez d'avis pour afficher une note.
- App Store, SHAWWIR LAWYER : https://apps.apple.com/us/app/shawwir-lawyer/id6746719200 — app professionnelle : inscription et vérification avocat, réception des demandes de consultation et rendez-vous en cabinet, suivi des revenus et paiements; pas assez d'avis pour une note.
- Google Play, SHAWWIR Lawyer : https://play.google.com/store/apps/details?id=com.shawir.shawirlawyer — app professionnelle distincte, 1K+ téléchargements dans la fiche consultée.

**Avis et positionnement :** aucune note publique agrégée n'est affichée sur les fiches Apple consultées (pas assez d'avis); Google Play affiche les téléchargements mais le résultat consulté ne fournit pas de note chiffrée. Ne pas fabriquer de score. Les fiches mettent l'accent sur la découverte d'avocats, les filtres, la demande de consultation, la réservation et un parcours professionnel séparé.

**Comparaison produit / UX à partir des fiches des magasins (pas un test tactile indépendant de l'app SHAWWIR) :**
- SHAWWIR couvre le haut de l'entonnoir : rechercher et filtrer des avocats, demander une consultation, réserver; il sépare l'expérience client et l'outil professionnel.
- BesoinAvocat natif couvre davantage la préparation et le suivi du dossier : pièces, préparation structurée, échanges, échéances et acceptation d'un dossier.
- Écarts prioritaires BesoinAvocat : (1) annuaire natif et filtres par domaine/région/langue; (2) profils professionnels avec preuve de vérification du Barreau et données actualisées; (3) demande de consultation et créneaux avec confirmation/annulation; (4) notifications transactionnelles; (5) expérience professionnelle dédiée pour recevoir et traiter les demandes.
- Différenciation à conserver : préparation documentaire avant la rencontre, provenance des pièces, échanges rattachés au dossier et continuité du suivi après l'acceptation.
- Sécurité : la fiche Google Play de SHAWWIR déclare que les données ne sont pas chiffrées. BesoinAvocat doit maintenir une déclaration exacte et démontrer le chiffrement en transit et la protection au repos; ne jamais déduire une sécurité supérieure sans preuve.
- Ne copier ni les données, ni les avis, ni les textes, ni les marques du concurrent. Toute donnée d'avocat doit provenir d'une source autorisée et à jour; aucun avis ne doit être inventé.

## 4. Publication des magasins et appareils

- Google Play : aucune fiche publique ou version publiée correspondant à `ca.besoinavocat.portail` n'a été confirmée; l'AAB CI est non signé pour Play. Le propriétaire doit signer avec le keystore historique de la version PWABuilder et téléverser dans Play Console.
- Apple App Store : aucune fiche publique ni build TestFlight signé n'a été confirmé. Le projet iOS compile pour simulateur seulement. L'inscription Apple Developer est à la décision du propriétaire (coût documenté : 99 USD/an); aucun paiement ne doit être fait par l'agent.
- Les versions de production ne peuvent pas être signées sans les comptes, certificats et validations détenus par le propriétaire. Ne jamais transmettre le keystore, mot de passe ou PEM à GitHub/chat.
- Les fiches doivent respecter les règles de paiement des boutiques, confidentialité, déclaration des données et démonstration de fonctionnalités natives. La règle Apple 4.2 demeure un risque pour une app trop proche d'un site.

## 5. Autres notes mobiles retrouvées

Le relevé `docs/MOBILE-APPLICATIONS-2026-12-08.md` se trouve sur la branche `claude/mobile-bulle-aide-2026-12-08`, pas sur `main`. Il documente une émulation Chromium 390×844 et 360×640 avec authentification simulée, ainsi que le correctif de bulle d'aide de la PR #255. Cette PR concerne le portail Web mobile, pas une publication de l'application native. Le relevé mentionne une CI de PR à confirmer; ce rapport ne déclare pas cette PR fusionnée.

Incohérence documentaire corrigée dans ce lot : `mobile/README.md` indiquait encore v2.0.0 / code 100, alors que `mobile/app.json` et le kit de construction utilisent v2.1.0 / code 101.

## 6. Blocages exacts et gestes requis

1. **Appareils** : fournir un appareil Android et un iPhone (ou émulateurs/simulateurs accessibles) avec accès autorisé aux builds; comptes de test client et avocat séparés; boîte SMTP de test. Sans eux, aucune recette E2E réelle ne peut être affirmée.
2. **Google Play** : accès Play Console au propriétaire, compte organisation actif, keystore historique et mot de passe saisis uniquement par le propriétaire sur son PC; empreinte de signature; téléversement et soumission par le propriétaire.
3. **Apple** : décision explicite du propriétaire sur le compte Apple Developer et ses frais; D-U-N-S, accès App Store Connect, certificat/provisioning profile, Mac ou runner de signature autorisé; envoi TestFlight puis App Review.
4. **Recherche d'avocat** : décision produit sur le catalogue de référence, les champs de profil, les filtres, la vérification du Barreau, la politique d'avis et l'API autorisée. Aucun scraping ou avis fictif.
5. **Rendez-vous et notifications** : accès aux fournisseurs/calendriers de test autorisés et décision sur les canaux (push, courriel, SMS), consentements, clés APNs/FCM et environnement sandbox.
6. **Paiement** : fournir un environnement sandbox boutique et comptes de test; aucun achat réel n'est requis ni autorisé par cette mission.
7. **Support et accès** : accès de publication et de test limité, sans partage de mot de passe dans le chat. Google Drive demeure désactivé; les notes ne sont pas copiées dans Drive.

## 7. Actions de cette reprise

- Relu le statut de projet, les notes mobiles du 8 décembre sur leur branche, le README natif, la configuration Expo, le client API, le workflow et les artefacts GitHub Actions.
- Vérifié par le connecteur GitHub les statuts des quatre jobs et les IDs/digests/échéances des artefacts des runs 48036140550 et 47489891318.
- Vérifié la présence de PR #255 ouverte (bulle d'aide du portail, non fusionnée dans les résultats consultés).
- Créé cette note de finalisation et corrigé la version obsolète du README sur une branche dédiée. Aucun binaire modifié, aucun déploiement, aucune signature, aucun achat, aucune soumission de magasin, aucune donnée de production modifiée.
- Courriel de clôture non envoyé : la mission reste bloquée et non terminée.


## Recontrôle GitHub — 2026-12-09 16:58 EST (21:58 UTC)

### PR #264 et contrôles
- PR #264 reste **ouverte, brouillon, non fusionnée** : https://github.com/takatakca/BESOINAVOCAT.CA/pull/264 ; branche `chatgpt/mobile-finalisation-2026-12-09`.
- Commit de tête connu au contrôle : `d0f204afef6ba378b5ac01a97f29d17bad090f35`. `get_commit_combined_status` retourne une liste de statuts vide pour ce commit; `fetch_commit_workflow_runs` ne retourne aucun workflow `pull_request` ou `push` associé. Les listes de revues et de fils de revue sont vides. **Aucun contrôle de PR ne peut être déclaré vert : aucun statut n'est enregistré/retourné.**
- Le diff de PR est documentaire (rapport, statut, journal, README) et ne modifie pas `mobile/**`; le filtre de `.github/workflows/mobile.yml` déclenche sur `mobile/**` ou le workflow lui-même. L'absence de run natif sur #264 est cohérente avec ce filtre.

### Dernier workflow mobile.yml identifié
- Dernier run natif identifié dans les runs consultés : **48036140550**, workflow « Application native (iOS + Android) », branche `claude/gifted-franklin-dm8mk4`, commit `ddf2a720fb54bdbd23ee1dc7fe707057333c09a0`, terminé avec conclusion `success`.
- Jobs vérifiés par lecture de GitHub : `check`, `ios`, `android`, `store-kit-windows` tous `completed/success`.
- Artefacts toujours non expirés au contrôle : iOS simulateur ID `16158129491` (SHA-256 `a98df74760a65e220deeec1144a3d7378df1ba209b83aac26d8205831bb28216`); Android ID `16156574102` (SHA-256 `250f189041c6dfa10e6a93e411d707dd19ab1fb490a31d87edc79c154943a20c`); store-kit ID `16156628951` (SHA-256 `cbfa5ae6878f4076d36b489ef303fe1e98e5dba2fd3c5d5a87bfeeebf201a5e9`). Les trois expirent le 7 janvier 2027 vers 10:25–10:43 UTC.
- Ancien run natif de main `47489891318` : jobs `check`, `android`, `ios`, `store-kit-windows` tous succès; artefacts du 4 janvier 2027. Aucun run mobile.yml plus récent que 48036140550 n'a été identifié dans les commits mobiles récents consultés. Un run vert confirme la compilation/les contrôles CI, pas une installation physique, signature de production ou publication.

### Code mobile et Amazon IAP relus sur main
- `mobile/app.json` : `version=2.1.0`, iOS `bundleIdentifier=ca.besoinavocat.portail`, `buildNumber=1`; Android `package=ca.besoinavocat.portail`, `versionCode=101`. `mobile/package.json` : version `2.1.0`, Expo `~57.0.33`.
- `mobile/modules/amazon-iap/expo-module.config.json` ne déclare que la plateforme Android. `android/build.gradle` inclut Amazon Appstore SDK `3.0.9` et le source set `src/amazon` uniquement avec `-PbesoinavocatStore=amazon`; sinon le source set `src/play` est utilisé et n'inclut pas le SDK Amazon. Le bridge Play renvoie `store() == "play"` et refuse les opérations IAP Amazon.
- `.github/workflows/mobile.yml` construit un APK Amazon séparé avec `-PbesoinavocatStore=amazon`; le contrôle vérifie le receiver et la permission Amazon dans cet APK et l'absence de composants/clé Amazon dans le build Google Play. Le kit ajoute la clé publique Amazon seulement sur le PC du propriétaire au moment de signer; aucun PEM ni secret n'a été lu ou utilisé.
- `mobile/src/lib/amazonStore.ts` envoie le reçu au portail (`POST /api/billing/amazon`) et n'appelle `fulfill` qu'après vérification serveur; la restauration relit les reçus Amazon. Le serveur `platform/lib/billing-amazon.mjs` conserve les SKU historiques mais `AMAZON_OFFERED_SKUS` limite les offres actuelles à Membre mensuel/annuel et Premium mensuel.
- **Écart confirmé entre main et la décision du propriétaire :** `mobile/src/lib/amazon.ts` sur `main` demande encore cinq SKU, dont Premium annuel et semestriel; `mobile/test/logic.test.mjs` sur `main` vérifie encore l'ancien ensemble. La branche de PR #265 `codex/amazon-premium-monthly-only-2026-12-09` contient la correction mobile à trois SKU (Membre mensuel/annuel, Premium mensuel) et le test mis à jour. PR #265 est ouverte et non fusionnée; elle est la correction attendue avant un nouveau kit Amazon. Ne pas signer ni soumettre le kit 48036140550 ou 47489891318 pour Amazon tant que #265 n'est pas fusionnée et qu'un nouveau build natif vert n'a pas été produit.
- PR #263 (liens de confidentialité localisés en mode Amazon) est également ouverte/non fusionnée dans le résultat consulté; pas de changement de publication présumé.

### Conclusion et limites
- Aucun contrôle de PR #264 disponible; dernier build natif identifié vert (run 48036140550), mais le changement IAP mensuel-seulement n'est pas sur `main` et nécessite un nouveau run après fusion #265.
- Aucun test iOS/Android sur appareil réel, aucune signature de production, aucune fiche App Store/Google Play confirmée LIVE dans cette vérification. Amazon Appstore non resoumis/ni LIVE selon les notes projet relues.
- Aucun déploiement, merge, publication, achat, paiement, accès console, mot de passe, certificat ou secret utilisé. Courriel « TERMINÉ » non envoyé.
- Google Drive `DISABLED_BY_ADMIN` : aucune tentative; notes mises à jour dans GitHub seulement.
