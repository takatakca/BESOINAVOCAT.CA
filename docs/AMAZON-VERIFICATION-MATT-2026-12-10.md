# Préparation de vérification Amazon avec Matt — 10 décembre 2026

## Statut et limites

**PRÉPARATION SEULEMENT — aucune action dans Amazon Developer Console.** Aucun upload, Submit IAP, Submit for review, remplacement de binaire, modification de fiche, signature ou changement de production n'a été fait. La PR #265 reste ouverte et non fusionnée.

Google Drive a été recontrôlé dans le répertoire des intégrations le 10 décembre : `DISABLED_BY_ADMIN`, `NOT_AVAILABLE`, `installed=false`. Le contenu Drive n'a donc pas pu être relu ni mis à jour. Ne pas réessayer tant que l'administrateur ne réactive pas l'accès. Les notes de ce travail sont déposées dans GitHub.

## Identité du compte à confirmer avec Matt

Les notes historiques du projet identifient l'éditeur comme **Groupe TAKATAK (Quadro Holdings Ltée)**. Elles ne contiennent pas le nom légal individuel du titulaire ni son adresse e-mail de compte Amazon; ces éléments ne doivent pas être devinés.

Dans Amazon Developer Console, Matt doit montrer, sans révéler de mot de passe ni OTP :

1. **My Settings → User Permissions** : la ligne du titulaire avec le rôle exact **Administrator (owner)** et l'adresse e-mail du propriétaire (peut être masquée partiellement dans la preuve). Amazon indique que les avis sur le statut de l'app sont envoyés à l'adresse du compte propriétaire; c'est donc l'adresse à confirmer.
2. **My Settings → My Account** : nom et e-mail du titulaire, rôle du compte, pays.
3. **My Settings → Company Profile** : nom légal complet de la personne titulaire, nom légal de l'entreprise, nom public/Customer-facing, pays et adresse d'entreprise. Vérifier que les champs correspondent aux pièces officielles. Le nom légal individuel du profil doit correspondre exactement à la pièce d'identité si Amazon demande une vérification.
4. **Identity verification** : état actuel (Verified / Required / Pending / Failed). Si Amazon demande une vérification, Matt téléverse lui-même directement dans la console les photos recto-verso de sa pièce d'identité officielle. **Ne jamais envoyer la pièce d'identité, les numéros, l'adresse personnelle, le mot de passe ou l'OTP dans le chat, GitHub, Drive ou par courriel.**
5. **Compte développeur** : confirmer que le profil est bien celui de Groupe TAKATAK / Quadro Holdings Ltée et non un compte personnel ou un profil d'une autre société.

Si l'identité du titulaire, la société ou le rôle ne correspondent pas, arrêter et faire corriger par Matt/Amazon Support avant toute opération de soumission.

## Application et brouillon à retrouver

Valeurs historiques du dossier, à confirmer visuellement dans la console (elles ne constituent pas une preuve d'état actuel) :

- App : BesoinAvocat
- App ID : `amzn1.devportal.mobileapp.66649157323e4f3880afa54aa2d082b2`
- Package attendu : `ca.besoinavocat.portail`
- Brouillon de release historique : `amzn1.devportal.apprelease.9f428eec803c450f9da025661b4a4751`
- Ancien refus : 1er décembre 2026, motif « Content Policy Validation » concernant l'absence d'Amazon IAP pour les biens/services numériques.
- Ancien état historique : App Setup déclaré complet; brouillon Release Tracks avec ancien binaire AAB code 1. La présence et l'état actuels doivent être revérifiés.

## Décision IAP faisant foi dans le code actuel

La décision de Matt du 1er décembre, rappelée dans les notes du 5 décembre, est **Premium mensuel seulement**. Le code actuel de PR #265 n'offre que ces trois SKU :

- `ca.besoinavocat.membre.mensuel`
- `ca.besoinavocat.membre.annuel`
- `ca.besoinavocat.premium.mensuel`

Les SKU Premium semestriel et annuel ne doivent pas être créés ni soumis. Les anciennes notes `docs/AMAZON-IAP-SETUP.md` décrivent encore un terme Premium semestriel : cette partie est obsolète et contredit la décision plus récente et le code actuel. Dans la console, Matt doit montrer l'état exact des trois SKU (présent, prix CAD, période, essai de 14 jours, statut soumis/Live ou non). Ne pas cliquer sur Submit IAP.

## Preuves visuelles à demander à Matt (captures redigées)

- [ ] Dashboard et liste My Apps : nom BesoinAvocat, App ID, compte/profil sélectionné.
- [ ] User Permissions : rôle Administrator (owner) et e-mail propriétaire partiellement masqué.
- [ ] Company Profile : type de compte Business, nom légal d'entreprise et nom public; masquer l'adresse personnelle si elle apparaît.
- [ ] Identity verification : statut, sans photo de pièce ni numéro.
- [ ] App Setup : état global vert et état de chaque section General Information, Store Listing Information, Pricing and Availability, Policies and Compliance.
- [ ] Store listing : langues/locale FR et EN séparées et cohérentes (aucun mélange FR/EN dans un champ), titre, descriptions, 3–5 caractéristiques, icônes, captures, URL de confidentialité, conditions, aide et suppression de compte.
- [ ] Pricing/Availability : gratuit au téléchargement, territoires ciblés, public 18+ et prix corrects; aucune modification à effectuer durant la vérification.
- [ ] Policies/Compliance : classification, données et confidentialité, export compliance, droits de propriété intellectuelle et déclarations requises.
- [ ] In-App Items : uniquement les trois SKU ci-dessus, avec leur statut exact et leurs prix CAD; confirmer qu'aucun terme Premium semestriel n'est soumis.
- [ ] Release Tracks : brouillon courant, version/code, package, taille, manifeste, devices Fire ciblés, notes de version et instructions de test en anglais cohérent; état du binaire existant et motif de refus précédent.
- [ ] Messages/notifications Amazon : tout retour depuis le refus du 1er décembre, en particulier statut de revue et demandes complémentaires.

Ne pas demander à Matt de transmettre ses justificatifs d'identité, ses informations bancaires/fiscales, ses identifiants, son mot de passe, ses OTP, sa clé partagée RVS, une clé privée ou un certificat.

## État vérifié du nouveau run natif PR #265

- PR #265 : ouverte, non fusionnée; HEAD `50f1d40d26a4ccee01de99fe4d08b385853e8c54`.
- Workflow natif `48489865408` : `completed / success`.
- Jobs : Android `148958439862` success; iOS simulateur `148958439866` success; Windows store-kit `148964886589` success; check `148957980881` success.
- Autres contrôles de la même tête : QA sweep `48489865520` success; platform `48489865380` success; Chromium `48489865318` success; validate `48489865378` success; storefront `48489865423` success; contrôles platform/storefront supplémentaires `48489859914` et `48489859928` success. 12 check-runs au total : 11 success et un contrôle d'approbation Cursor en état neutral.
- Android : la CI a supprimé 2 directives Gradle `signingConfig` avant `assembleRelease bundleRelease`; le job Amazon a construit la variante `-PbesoinavocatStore=amazon` et validé le manifeste IAP. Aucune commande `keytool`, `jarsigner`, `apksigner sign` n'a été exécutée dans ce run.
- Windows : log exact « Unsigned store kit contents verified. No signing command was run. »; le job n'a pas invoqué `SIGNER.ps1`.
- iOS : build simulateur avec `CODE_SIGNING_ALLOWED=NO`; ce fichier est un artefact simulateur, pas un paquet App Store.
- Vérification directe des ZIP téléchargés : APK Amazon et APK natif sans signature v1 (`META-INF/*.RSA/.DSA/.EC/.SF` absents) et sans bloc APK Signature Scheme v2/v3; AAB sans fichiers de signature. Aucun PEM, keystore, JKS, certificat ou profil de provisionnement dans les artefacts Android/kit/iOS. L'app iOS n'a pas de signature au niveau de l'app ni de profil intégré; certains frameworks tiers précompilés contiennent leurs propres répertoires `_CodeSignature`, alors que Xcode a explicitement désactivé la signature de l'app.
- Android artefact ID `16375282037`, SHA-256 ZIP `3918d1cace963238fd64692bf81ac56cff996a2384b3f19145c857a726f04034`.
  - `BesoinAvocat-amazon-test.apk` SHA-256 `7a3975fce1cb4ecf8471bcdcf93efe792ce67261de941275676934cacdddc046`.
  - `BesoinAvocat-native-test.apk` SHA-256 `ce2961eb37bd9d421501e4cc1a89d25c5d26f5e73456943f0e3336ca21d25216`.
  - `BesoinAvocat-native-unsigned-for-play.aab` SHA-256 `d0187a51bc56aa6faa6ea4f664233cb660847158e85f8d5ff566188ecebe613a`.
- Kit ID `16374518606`, SHA-256 ZIP `997a9b312aae33e84ed9f5f4df7278936712bbc3639a7c4cc87087ce0976f6a2`; contient APK/AAB non signés, instructions, scripts `SIGNER.bat/.ps1` et `apksigner.jar`. Les scripts sont présents mais n'ont pas été exécutés. Aucun fichier de clé ou PEM.
- iOS ID `16376435307`, SHA-256 ZIP `b2e1e4c21a9bd1f696d7a1207296773935eee327d59dd05a2ade0a8224eb58f0`; archive simulateur interne SHA-256 `b3ee6c449e6e09dd61b7101bf8883216ff61c0b5a51081aaf21eb67336cbeb45`.
- Les artefacts sont des preuves de compilation et de contenu non signé. **Ils ne sont pas prêts à être soumis** : l'APK Amazon n'embarque pas `AppstoreAuthenticationKey.pem` et n'est pas signé. La documentation Amazon indique que le PEM public propre à l'app doit être intégré à l'application utilisant Appstore SDK/IAP; le binaire final de production doit ensuite être préparé et signé. Ces étapes sont interdites par la consigne actuelle, donc aucune manipulation n'est faite.

## Pièces à réunir pour la vérification (sans les téléverser ni soumettre maintenant)

- **Identité du compte** : pièce d'identité gouvernementale recto-verso du propriétaire et, si Amazon la demande pour le profil Business, preuve d'immatriculation de Quadro Holdings Ltée. Matt conserve ces documents et les téléverse uniquement dans le parcours officiel Amazon si la console le demande. Ne pas me les envoyer.
- **Binaire Fire OS** : APK/AAB Amazon final, signé par le propriétaire après autorisation explicite. L'APK Amazon CI actuel est non signé et n'embarque pas le PEM public; il sert uniquement de preuve de build et ne doit pas être téléversé.
- **Clé publique Amazon** : `AppstoreAuthenticationKey.pem` propre à l'app, fournie par View public key dans la console et requise pour Appstore SDK/IAP. Elle est publique mais reste interdite à manipuler ou intégrer tant que Matt n'a pas explicitement autorisé cette étape. Ne jamais confondre avec une clé privée de signature ou la clé partagée RVS.
- **Fiche et médias** : icône PNG 114×114 et 512×512; au moins 3 et au plus 10 captures adaptées aux appareils Fire ciblés (l'historique de fiche parle de 4 captures 1280×800); titre, description courte/longue, 3–5 puces, langues/locale distinctes, support, confidentialité, conditions et suppression de compte; droits/licences pour tout média tiers si nécessaire.
- **Release** : package `ca.besoinavocat.portail`, version/code supérieurs à la release précédente, notes de version et instructions de test en anglais cohérent, sélection de tablettes Fire/Fire TV réellement supportées, choix DRM et disponibilité. Vérifier d'abord l'ancien brouillon et son manifeste avant de préparer un remplacement.
- **IAP** : fiche des trois SKU exacts, description et icône de chaque article, prix CAD, période et essai 14 jours; preuve du statut réel de chaque article. Pas de terme Premium semestriel ou annuel.
- **Conformité et test** : questionnaire de classification, privacy/data practices, export compliance, preuve de tests sur un appareil Fire physique, instructions de test IAP via App Tester et fichier de catalogue de test fourni par la console. Aucun achat réel n'est requis pour cette vérification.
- **Service de reçus** : preuve en lecture seule que le portail est configuré pour vérifier les reçus Amazon en production et que le mode RVS sandbox est désactivé. Montrer seulement les noms d'options/états, jamais la valeur de `BESOINAVOCAT_AMAZON_SHARED_SECRET` ou d'un secret.

## Décisions/prochaines étapes à faire valider par Matt

1. Matt confirme l'identité du titulaire et le compte/profil développeur exact via les preuves ci-dessus.
2. Matt confirme les trois SKU seulement et leur état dans la console; toute contradiction est arrêtée et renvoyée pour décision.
3. Matt examine la fiche, le refus du 1er décembre, le brouillon et le statut de la version; aucune action d'upload ni soumission n'est faite.
4. Si un binaire final exige la clé publique Amazon et une signature, Matt doit donner une autorisation séparée et explicite pour cette procédure. Tant que la consigne « aucun PEM, aucune signature » reste active, le kit non signé reste non soumissible.
5. Une autorisation distincte est aussi requise avant tout upload, Submit IAP, Submit for review, merge, déploiement, achat ou communication externe.

## Documentation Amazon officielle consultée

- Soumission et App Setup / Release Tracks : https://developer.amazon.com/docs/app-submission/submitting-apps-to-amazon-appstore
- Identité du compte et rôle propriétaire : https://developer.amazon.com/docs/app-submission/manage-account-and-permissions
- Vérification d'identité : https://developer.amazon.com/docs/app-submission/identity-verification
- Public key PEM requis pour Appstore SDK/IAP : https://developer.amazon.com/docs/app-submission/add-release-details
- Champs de fiche et images : https://developer.amazon.com/docs/app-submission/add-store-listing-information
- Checklist pré-soumission : https://developer.amazon.com/docs/app-submission/presubmission-checklist.html
