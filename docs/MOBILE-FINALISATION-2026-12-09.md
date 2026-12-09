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

## 3. Concurrent direct — JuriGo

Concurrent retenu : **JuriGo**, service canadien de mise en relation avocat-client. Sa page publique décrit un parcours mobile-friendly en trois étapes : expliquer la situation, transmission à des avocats correspondant aux critères, puis prise de contact; elle annonce plus de 1 700 cabinets partenaires et affiche une note de 4,6/5 basée sur 1 371 avis Google (chiffres publiés par JuriGo, non audités indépendamment).

Source : https://jurigo.ca/en/

Comparaison de positionnement :
- JuriGo met en avant la découverte et la mise en relation avec un professionnel; c'est le différentiel le plus important à combler dans l'app native BesoinAvocat.
- BesoinAvocat se distingue par la préparation du dossier, l'organisation des pièces, les échanges client-avocat, les échéances et l'espace avocat.
- Écart de produit à combler : annuaire natif avec filtres par domaine, région/langue, profils détaillés, indicateurs de vérification du Barreau et demande de consultation; il faut alimenter ces données depuis une source autorisée et à jour.
- Écart de confiance : recueillir et afficher des avis authentiques, vérifiables et modérés, sans inventer de note ni de témoignage.
- Écart de conversion : rendez-vous natifs avec disponibilités, confirmation et rappels. Aucun flux natif complet n'est certifié ici.
- Les chiffres d'avis de JuriGo sont une déclaration de sa page; aucune note App Store/Google Play vérifiable pour l'app BesoinAvocat n'a été trouvée lors de cette reprise.

Il ne faut pas copier les données, avis, textes ou marques du concurrent. Construire les capacités propres de BesoinAvocat et faire valider les règles de référencement et de vérification des avocats.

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
