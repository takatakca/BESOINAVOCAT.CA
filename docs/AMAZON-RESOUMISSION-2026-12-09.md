# Resoumission Amazon Appstore — état au 9 décembre 2026

## Décision de statut

**BLOQUÉ — non resoumis, non approuvé, non LIVE dans Amazon Appstore.** Les corrections de code et un kit Android Amazon sont prêts, mais les gestes de console et de signature du propriétaire ne sont pas exécutés ni vérifiables dans cette session. Ne pas envoyer de courriel « TERMINÉ ».

Google Drive n'est pas consultable ni modifiable dans cette session : le compte retourne `DISABLED_BY_ADMIN`. Conformément à l'instruction du propriétaire, cette reprise consigne ses notes dans GitHub seulement; aucune nouvelle tentative Drive.

## Historique des retours Amazon

1. **21 novembre 2026 — fiche anglaise mêlant anglais et français.** Le message de rejet exact consigné dans PR #131 était : « metadata lacks a description in a supported language for the provided locale ». La fiche en-US a été corrigée (anglais seulement, avec la mention que l'interface est en français), les instructions de test réécrites et la version renvoyée en examen (« Submitted ») le 30 novembre. La fiche courante dans la console n'a pas pu être relue ici : correction attestée par la note de dépôt, pas par une capture actuelle de console.
2. **1er décembre 2026 — « Content Policy Validation ».** Le courriel Amazon du 1er décembre dit : « Your app makes digital content available for purchase inside the app or charges end users to use the app or its content without using Amazon IAP API. » Amazon exige Amazon IAP et interdit de faciliter ou diriger vers un autre moyen de paiement, y compris hyperliens ou QR codes. La correction a été choisie par le propriétaire : paiement Amazon et majoration de 30 %. PR #235 a intégré IAP natif et vérification RVS côté serveur; PR #238 a supprimé le lien vers le portail Web dans l'application Amazon et ajouté le mode `?app=amazon` aux pages d'aide/conditions/confidentialité/suppression; PR #239 a documenté les SKU et la procédure. Ces PR sont fusionnées.
3. **Aucun retour postérieur vérifié.** La recherche Gmail ciblée des messages Amazon Appstore jusqu'au 9 décembre n'a trouvé aucun courriel Amazon après le refus du 1er décembre : aucun reçu de nouvelle soumission ni avis d'approbation/publication. Aucun numéro de resoumission, capture de console ou statut « In review/Approved/Live » n'est disponible.

## Preuves techniques vérifiables

- PR #235 : [paiement Amazon dans l'app native](https://github.com/takatakca/BESOINAVOCAT.CA/pull/235) — SDK Amazon, achat/restauration, contrôle RVS et abonnement enregistré côté serveur.
- PR #238 : [mode Amazon sans lien de paiement Web](https://github.com/takatakca/BESOINAVOCAT.CA/pull/238) — tests mobile et Playwright consignés dans la PR.
- PR #239 : [fiche SKU et checklist IAP](https://github.com/takatakca/BESOINAVOCAT.CA/pull/239).
- PR #240 : [health et readiness Amazon](https://github.com/takatakca/BESOINAVOCAT.CA/pull/240).
- PR #241 : [journal et état du kit](https://github.com/takatakca/BESOINAVOCAT.CA/pull/241).
- Run Android/kit : [GitHub Actions 47489891318](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/47489891318), commit `2739091022d6a277aeffdf91bce359b211ae6198`. Les jobs `check`, `android`, `ios`, `store-kit-windows` sont tous terminés avec conclusion `success`; la tâche Android confirme la construction de l'APK Amazon séparé et la validation du kit par clé jetable.
- Artefact `besoinavocat-store-kit` : ID `15920801063`, 112 049 673 octets, SHA-256 déclaré par GitHub `82fe668aa31388e81f015f61c0c1fd8ff664713555055c1cba800937f71ce023`, non expiré, expiration 4 janvier 2027 06:57 UTC.
- Artefact `besoinavocat-android` : ID `15920936055`, 157 292 124 octets, SHA-256 `6d2bad0bca9bfbc0108acd5ae33ff58e5e318ecd612c54f1b3682eb8d97bf23a`, non expiré, expiration 4 janvier 2027 06:57 UTC.
- Comparaison du commit du kit à `main) : `main` est en avance de 69 commits; **aucun fichier `mobile/` n'a changé** dans cette comparaison. Le kit reste donc aligné avec le code mobile actuel. Le backend `platform/lib/billing-amazon.mjs` et ses tests ont changé depuis le kit; ces changements sont côté serveur, pas un motif de reconstruire le binaire mobile.
- Dernier déploiement de production consigné : Coolify `35c901e`, terminé le 8 décembre à 20:49 UTC, app `running:healthy`; journal indique `/api/health` 200. Cela ne prouve pas à lui seul que l'API Amazon actuelle est correcte en direct.
- Dernière lecture publique consignée dans `docs/GO-LIVE-PORTAIL-2026-12-05.md` (6 décembre) : `amazonBilling: true`, `amazonSandbox: false`, `telephonyConfigured: true`. **Contrôle non refait le 9 décembre** : le portail public n'est pas accessible par l'outil web de cette session et la résolution DNS depuis l'environnement d'exécution échoue.

## Contradiction de décision à régler avant Submit IAP

Deux notes ne concordent pas :
- `docs/AMAZON-IAP-SETUP.md` et `docs/GO-LIVE-PORTAIL-2026-12-05.md` décrivent Premium mensuel **et semestriel**.
- `docs/EN-ATTENTE-MATT-2026-12-01.md`, mise à jour du 5 décembre, indique explicitement que la décision de Matt reste **Premium mensuel seulement** sur Amazon et que rien d'autre ne doit être créé sans son avis.

Par prudence, **ne pas créer/soumettre le terme Premium semestriel** tant que Matt n'a pas confirmé par écrit qu'il remplace sa décision « mensuel seulement ». Les termes Membre mensuel et annuel sont documentés. Les produits étaient indiqués « Ready to Submit » au 2 décembre, mais aucun reçu de soumission ni état actuel des produits n'est disponible.

## Actions qui exigent le propriétaire — aucune n'est déclarée faite

1. Ouvrir la console développeur Amazon et relire l'avis de rejet complet, la fiche localisée, les métadonnées, les captures, les liens de confidentialité/conditions, la version et les produits. Vérifier le statut actuel du brouillon de version `amzn1.devportal.apprelease.9f428eec803c450f9da025661b4a4751`.
2. Confirmer la décision Premium mensuel seulement vs ajout du semestriel. Ne pas créer de produit à partir de la note contradictoire.
3. Soumettre les articles IAP approuvés (Membre mensuel et annuel; Premium mensuel, sous réserve du contrôle de la console), puis vérifier leur statut « Live »/approuvé. Les essais App Tester sont sans argent réel; le mode RVS sandbox doit être retiré et le portail redéployé après essais.
4. Sur le PC du propriétaire, copier manuellement `AppstoreAuthenticationKey.pem` dans `BESOINAVOCAT\\AMAZON` et exécuter `SIGNER.bat` sur le kit du run 47489891318. Le contenu PEM ne doit jamais être affiché, téléversé dans GitHub, collé dans un chat ou partagé. Aucun mot de passe ne doit être communiqué à l'agent.
5. Dans le brouillon Amazon, remplacer l'ancien fichier par le nouvel APK signé (le dossier de décembre indique que l'ancien AAB, code 1, était encore attaché au brouillon); vérifier le code/version Amazon, le paquet `ca.besoinavocat.portail`, les notes de version et instructions aux testeurs en anglais cohérent.
6. Répondre au motif IAP dans le fil Amazon et cliquer « Submit for review » après validation des articles et de la version. Conserver les identifiants et captures de soumission.
7. Suivre les états jusqu'à approbation, publication et visibilité publique Amazon.ca. Après mise en ligne, vérifier la fiche publique, installer la version publiée et faire un parcours de test non payant jusqu'à l'écran d'achat/restauration. Un achat réel n'est pas requis pour la présente mission et ne doit pas être effectué sans accord explicite.

## Contrôle de production et accès manquants dans cette session

- Aucun onglet Amazon Developer Console ni App Tester n'est ouvert dans le navigateur connecté.
- Aucun outil/connexion Coolify n'est disponible; la lecture live de `https://portail.besoinavocat.ca/api/health` et `/conditions?app=amazon` échoue depuis les outils de cette session. L'essai HTTP dans l'environnement d'exécution échoue aussi à la résolution DNS.
- Aucun accès au PC du propriétaire pour le fichier PEM, la signature Windows, le remplacement APK ou les clics Submit.
- Aucun identifiant de nouvelle soumission, statut Amazon actuel, capture, approbation ou URL publique BesoinAvocat Amazon n'est vérifié.

## Analyse concurrentielle — Legal Fiber (Apple App Store Canada)

Concurrent choisi : [Legal Fiber — fiche App Store Canada](https://apps.apple.com/ca/app/legal-fiber/id1570669185), offre mobile de mise en relation et de gestion d'échanges client-avocat, suffisamment proche du positionnement fonctionnel de BesoinAvocat. Cette analyse porte sur l'App Store Apple; elle ne prouve pas la présence de Legal Fiber dans Amazon Appstore.

- **Fiche et positionnement :** « Legal Marketplace », anglais seulement, catégorie Business, gratuit, développeur LEGAL FIBER INC. La description promet soumission structurée de demandes juridiques, mise en correspondance, choix d'avocats, messagerie en temps réel, partage de documents et suivi du dossier.
- **Fonctionnalités mises en avant :** inscription, demande structurée, matching intelligent, choix du professionnel, communications sécurisées, partage de pièces, suivi d'avancement. L'historique de version mentionne aussi centre de ressources pour avocats, IA qui interprète les demandes et suggère des avocats, liste de clients et amélioration du parcours/filtrage.
- **Avis :** la fiche App Store Canada indique qu'il n'y a pas assez d'évaluations pour afficher une synthèse. La fiche américaine du même identifiant affiche 2 évaluations, moyenne 5,0/5 — échantillon trop petit pour conclure sur la satisfaction globale. L'App Store indique que les déclarations de confidentialité sont fournies par le développeur et ne sont pas vérifiées par Apple; la fiche américaine déclare « Data Not Collected ».
- **Écarts de présentation à combler pour BesoinAvocat, sans inventer de fonctions :**
  1. Fiche de magasin localisée et cohérente dans chaque langue réellement prise en charge; le précédent rejet Amazon pour mélange FR/EN impose une relecture de chaque champ localisé, pas seulement du texte principal.
  2. Captures réelles, lisibles et ordonnées autour du parcours client (décrire le besoin → choisir/contacter un avocat → dossier et pièces → échanges), puis parcours professionnel, seulement pour les fonctions effectivement activées dans la version Amazon.
  3. Mettre en avant la différenciation Québec et FR/EN/ES si ces langues sont présentes et testées dans la version soumise; ne pas promettre disponibilité immédiate, conseil juridique automatisé, vérification d'avocat ou sécurité non démontrée.
  4. Déclarer la collecte et l'utilisation des données conformément au comportement réel du binaire et aux traitements serveur; ne pas copier la déclaration « Data Not Collected » du concurrent.
  5. Les avis et notes ne se fabriquent pas : après publication, demander des avis authentiques sans incitation interdite.
- **Limite de la comparaison :** aucun accès aux captures, à la fiche Amazon en brouillon ni à l'APK installé dans cette session. La parité exacte des captures, champs, permissions et déclarations de confidentialité ne peut donc pas être certifiée.

## Conclusion

Le code IAP, le mode Amazon et le kit de signature sont prêts et documentés; le kit existe encore et ses jobs CI sont verts. **La resoumission n'est pas faite et l'application n'est pas prouvée LIVE.** Les blocages sont les gestes et décisions de Matt dans la console Amazon et sur son PC, plus l'accès à la console/production pour obtenir les preuves de contrôle final. Aucun achat, paiement, secret, PEM ou mot de passe n'a été utilisé.

## Correctif découvert pendant l'audit — liens de confidentialité localisés en mode Amazon

L'inspection du code de `main` a révélé que `platform/public/app-mode.js` retirait les `href` vers `/privacy` et `/privacidad` dans le mode `?app=amazon`, car la liste blanche n'avait pas été mise à jour après l'ajout de ces traductions (PR 251). Les sélecteurs EN/ES devenaient donc inactifs depuis la politique française. Correctif ciblé soumis dans [PR #263](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263) : les deux routes sont autorisées et le test `app-mode.test.mjs` couvre maintenant les liens localisés et le chargement du script sur les deux pages. Au moment de cette note, les contrôles GitHub Actions sont **queued** (pas encore réussis); PR non fusionnée, aucun déploiement effectué. Ne pas considérer ce correctif comme publié tant que CI, fusion et contrôle live ne sont pas terminés.

## Métadonnées et médias — vérification dépôt, pas console

- `docs/APPS-MAGASINS.md` contient un nom, sous-titre, descriptions courte/longue FR et EN, catégorie et avertissement « n'est pas un cabinet d'avocats ». La fiche Amazon antérieure consigne une fiche complète (App Setup vert), 18+, gratuit, confidentialité, classement de contenu, deux icônes et quatre captures 1280×800; les notes du 21 novembre indiquent que la fiche anglaise a été corrigée après le mélange FR/EN. Ces éléments sont des notes historiques, pas une lecture de la fiche actuelle.
- Les médias existent dans `docs/store-assets/` : icônes Amazon 114/512, bannière et arrière-plan Fire TV; quatre captures tablette Android 10 pouces (`docs/store-assets/screenshots/android-tablet-10-{1..4}-*.png`) sont répertoriées comme captures pour Google Play et Amazon dans les notes du dépôt.
- **Réserve à lever :** `docs/store-assets/README.md` précise que les captures sont générées à partir de l'aperçu fictif `/?demo=1`, non d'une capture de l'APK Amazon exécuté sur Fire. Avant resoumission, Matt doit les comparer au rendu réel sur tablette Fire et les remplacer par des captures réelles si l'interface, les menus ou les fonctions diffèrent. Aucune capture d'écran du rendu Fire réel n'est disponible dans cette session.

## Alignement avec la décision Premium mensuel seulement — PR #265

La note du propriétaire du 5 décembre confirme que **Premium est mensuel seulement** sur Amazon; la proposition semestrielle de `AMAZON-IAP-SETUP.md` était donc obsolète. L'audit a trouvé que le code client pouvait encore demander et afficher le SKU Premium semestriel si Amazon le rendait disponible. Correctif soumis dans [PR #265](https://github.com/takatakca/BESOINAVOCAT.CA/pull/265) : l'app et le catalogue serveur exposent seulement trois durées (Membre mensuel, Membre annuel, Premium mensuel). Les anciens SKU Premium semestriel/annuel restent reconnus côté serveur uniquement pour d'éventuels reçus déjà émis. Les notes IAP et GO-LIVE sont corrigées.

**Conséquence importante :** le kit du run 47489891318 est maintenant obsolète pour la soumission, car il contient l'ancienne liste de durées. Après fusion de #265, produire un nouveau build APK Amazon/store kit, puis Matt doit signer le nouveau kit sur son PC. Au moment de cette mise à jour, PR #265 est ouverte et ses contrôles sont en file; rien n'est fusionné ni déployé.

## Compte développeur Amazon

Un courriel Amazon du 20 novembre demandait une vérification d'identité du compte développeur avant tout nouvel envoi. Aucun courriel de confirmation de vérification n'a été retrouvé. Toutefois, Amazon a ensuite confirmé que TAKATAK était LIVE le 23 novembre et MontrealHub LIVE le 27 novembre, et a accepté la soumission de BesoinAvocat en examen le 30 novembre : l'avis du 20 novembre n'empêchait donc plus ces soumissions/publications. Le statut d'identité exact reste à confirmer dans la console, mais ce n'est pas le blocage principal démontré pour BesoinAvocat.

## État CI des correctifs au dernier contrôle

- [PR #263](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263) : contrôles `platform`, `validate`, `storefront` et `chromium` réussis; `qa-sweep` encore en cours. PR non fusionnée, déploiement non effectué.
- [PR #265](https://github.com/takatakca/BESOINAVOCAT.CA/pull/265) : tous les contrôles de la tête courante encore en file d'attente; PR non fusionnée. Le workflow natif iOS/Android est aussi en file et doit produire le nouveau kit.
- Aucun statut de fusion ni de déploiement n'est présumé; vérifier les checks sur les PR avant toute fusion.


## Suivi Amazon Appstore — 2026-12-09 22:07 UTC (17:07 Montréal)

Vérification GitHub en lecture seule des têtes PR (aucune fusion, aucun déploiement, aucune action Amazon) :

- [PR #263 — confidentialité EN/ES](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263), tête `74976d1c295b7cf74b571714002821605786a6af`, toujours ouverte et non fusionnée. Tous les contrôles de la PR sont maintenant terminés avec succès : `qa-sweep` (run [48369379108](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48369379108)), `chromium` (48369379375), `platform` (48369379368), `validate` (48369379097) et `storefront` (48369379109). Résultat vérifié : 5/5 jobs applicables réussis.
- [PR #265 — Premium mensuel seulement](https://github.com/takatakca/BESOINAVOCAT.CA/pull/265), tête `c8962875ac3b70a54158a4b26a81a50a0dc19c80`, toujours ouverte et non fusionnée. `qa-sweep` (run [48370537454](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370537454)), `chromium` (48370535796), `validate` (48370536088) et `storefront` (48370535971) réussis. Deux échecs bloquants identifiés dans les journaux :
  1. Job `check`, run [48370536151](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370536151), échoue au test mobile « Amazon: only owner-approved terms are requested and displayed » : import de `platform/lib/db.mjs` via le test mobile, puis `ERR_MODULE_NOT_FOUND: Cannot find package 'pg'` dans l'environnement mobile.
  2. Job `platform`, run [48370537380](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370537380), échoue dans `platform/test/deploy-readiness.test.mjs:115` : l'assertion de catalogue attend encore `ca.besoinavocat.premium.semestriel`, alors que la décision du propriétaire et le code de PR #265 excluent désormais ce terme du catalogue offert.
  3. Les jobs `android`, `ios` et `store-kit-windows` du workflow natif [48370536151](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370536151) ont été `skipped`; ils n'ont pas produit de nouveau kit. Ne pas considérer le build natif comme réussi.

Suite : corriger ces deux incompatibilités de tests sur la branche PR #265, puis relancer/vérifier CI; attendre ensuite les builds natifs réellement exécutés. Le kit 47489891318 demeure obsolète et ne doit pas être signé ni soumis. Aucun PR n'a été fusionné; aucune resoumission Amazon, aucun paiement/achat, mot de passe, certificat ou PEM n'a été utilisé. Google Drive demeure `DISABLED_BY_ADMIN` et n'a pas été retenté. Mission toujours non terminée; courriel « TERMINÉ » non envoyé tant qu'Amazon n'a pas approuvé la resoumission.


### Suivi en cours — correction PR #265 (2026-12-10 01:28 UTC / 2026-12-09 20:28 Montréal)

- Décision de Matt (2026-12-09 17:37) appliquée : Premium Amazon mensuel seulement; essai avocat payant avec carte refusé. Aucun essai payant, achat, paiement ou saisie de carte.
- PR #265 reste ouverte et non fusionnée; branche `codex/amazon-premium-monthly-only-2026-12-09`, tête actuelle `b12082f5a35c58da694264411c1d396a9897206a`.
- Correctif mobile : le test unitaire ne charge plus `platform/lib/billing-amazon.mjs`/son import DB; il teste uniquement les trois SKU offerts, et les tests serveur vérifient séparément la reconnaissance historique. Ceci retire la dépendance `pg` de l'environnement mobile.
- Correctif deploy-readiness : l'assertion de catalogue attend les trois SKU offerts et vérifie que Premium semestriel/annuel ne sont pas proposés; la reconnaissance de reçus historiques reste testée côté serveur.
- CI de la tête `b12082f5` : `check` réussi (npm ci, TypeScript, tests unitaires, export Expo Android/iOS); `platform` réussi; `validate`, `chromium` et `storefront` réussis. `qa-sweep` encore en cours au moment de cette note.
- Workflow natif `48448088410` : jobs `android` et `ios` ont réellement démarré et sont encore en cours; `store-kit-windows` attend la fin d'Android. Aucun résultat final ni artefact natif n'est encore certifié.
- Aucune fusion, aucun déploiement, aucune action Amazon, aucun paiement/achat, aucun essai avocat par carte, aucun certificat/PEM/mot de passe réel ni signature de production. Le workflow CI prévoit des tests de signature avec clés temporaires de test seulement; aucun trousseau ni signature de production n'a été utilisé par cette mission.
- Google Drive demeure `DISABLED_BY_ADMIN`; aucun accès ni nouvel essai. Notes maintenues dans GitHub uniquement. Courriel TERMINÉ non envoyé : aucune approbation Amazon n'a été obtenue.


### Relance finale — vérification CI et sécurité de signature (2026-12-10 06:55 UTC)

- PR #263, tête `74976d1c295b7cf74b571714002821605786a6af`: contrôles applicables terminés avec succès, dont platform, validate, storefront, Chromium et QA sweep (run QA `48369379108`). PR ouverte/non fusionnée.
- PR #265, tête précédente `b12082f5a35c58da694264411c1d396a9897206a`: CI terminée verte, y compris Android, iOS et Windows; QA sweep sans constat. Artefacts Actions présents: Android `16355673375`, kit `16355638377`, iOS simulateur `16358365053`, captures QA `16355872365`. Ces artefacts sont des preuves de build, PAS des livrables signés autorisés.
- Audit des journaux : le run natif précédent a créé une clé jetable, un faux PEM de test et a exécuté SIGNER.ps1/jarsigner/apksigner dans le job Windows; Android Gradle a également exécuté des tâches de signature release. Ceci contrevient à la consigne stricte « ne rien signer ». Les artefacts du run `48448088410` sont donc mis en quarantaine logique et ne doivent pas être soumis ni distribués.
- Correctif CI sur la branche PR #265 : suppression des tests de signature jetable et remplacement du job Windows par une validation de présence/absence de fichiers sans exécuter le signataire; ajout d'une étape de retrait des directives signingConfig Gradle avant build. Commit(s) `390e800b9e5981c09eef44505ef16d6edc3211a7`, `5c0717a2dcf1586ec23d0d186e9cb7e2ffa05570`, `0fcc83328253ccb908c1b4015c0568ee07d767de`; correction automatisée de chemins d'artefacts au commit `50f1d40d26a4ccee01de99fe4d08b385853e8c54`.
- Au dernier contrôle, la tête PR #265 est `50f1d40d26a4ccee01de99fe4d08b385853e8c54`; PR ouverte/non fusionnée. Le nouveau run `48489865408` (mobile natif) est encore en cours; platform, Chromium, storefront et QA sweep sont également en cours. Aucun résultat de build non signé n'est certifié pour cette nouvelle version. Attendre tous les contrôles avant de qualifier le kit.
- Drive vérifié via le répertoire d'intégrations : Google Drive `DISABLED_BY_ADMIN`, installation indisponible; aucune note Drive ne peut être lue/écrite. Notes déposées dans GitHub seulement.
- Amazon : aucun accès authentifié à Developer Console dans cette session (le navigateur connecté a refusé l'accès). Selon la documentation officielle Amazon, la soumission exige un APK/AAB pour Fire OS, les champs App Setup complets, les IAP requis, puis « Submit for review »; les statuts Approved et Live on Appstore sont distincts. Aucune preuve de console, soumission, approbation ou publication live n'est disponible.
- Blocage propriétaire : les binaires de production Amazon doivent être signés et embarquer la clé publique Amazon obtenue depuis la console; la consigne actuelle interdit explicitement signature, mot de passe, certificat et PEM. Ne pas contourner. Matt doit autoriser explicitement une procédure de signature sur son PC, qu'il exécutera lui-même sans communiquer la clé privée ni mot de passe; puis il doit ouvrir la console Amazon et fournir les preuves de statut/validation. Le binaire iOS simulateur n'est pas un artefact Amazon.
- Aucun merge, aucun upload ni clic de soumission Amazon, aucun paiement/achat, aucun essai avocat payant/carte, aucune signature de production. Courriel « TERMINÉ — BesoinAvocat Amazon (resoumission App Store) » non envoyé.


### Vérification finale run natif #48489865408 et préparation Matt (2026-12-10 16:05 UTC / 11:05 Montréal)

- PR #265 HEAD `50f1d40d26a4ccee01de99fe4d08b385853e8c54`, toujours `open`, `merged=false`.
- Run natif `48489865408` : `completed/success`. Jobs check `148957980881`, Android `148958439862`, iOS simulateur `148958439866`, Windows store-kit `148964886589` : tous success. Contrôles de la même tête : 12 check-runs (11 success + Cursor Approval Agent neutral); QA sweep `48489865520`, platform `48489865380`, chromium `48489865318`, validate `48489865378`, storefront `48489865423`, platform `48489859914`, storefront `48489859928` : success.
- Inspection des artefacts téléchargés et de leurs ZIP : Android artefact `16375282037`, SHA ZIP `3918d1cace963238fd64692bf81ac56cff996a2384b3f19145c857a726f04034`; Amazon APK SHA `7a3975fce1cb4ecf8471bcdcf93efe792ce67261de941275676934cacdddc046`; APK natif SHA `ce2961eb37bd9d421501e4cc1a89d25c5d26f5e73456943f0e3336ca21d25216`; AAB SHA `d0187a51bc56aa6faa6ea4f664233cb660847158e85f8d5ff566188ecebe613a`. Aucun META-INF signature file, aucun APK Signature Scheme v2/v3 block, aucun PEM, keystore ou JKS.
- Kit `16374518606`, SHA ZIP `997a9b312aae33e84ed9f5f4df7278936712bbc3639a7c4cc87087ce0976f6a2`; contient les deux binaires non signés, notice, SIGNER.bat/.ps1 et apksigner.jar; aucun matériel de signature. Le job Windows indique exactement « Unsigned store kit contents verified. No signing command was run. » Les scripts de signature sont présents mais non exécutés.
- iOS `16376435307`, SHA ZIP `b2e1e4c21a9bd1f696d7a1207296773935eee327d59dd05a2ade0a8224eb58f0`; archive simulateur interne SHA `b3ee6c449e6e09dd61b7101bf8883216ff61c0b5a51081aaf21eb67336cbeb45`. Xcode utilise `CODE_SIGNING_ALLOWED=NO`; pas de signature au niveau de l'app, pas de profil de provisionnement, certificat ou PEM. Des frameworks précompilés embarquent leurs propres signatures tierces. Ce n'est pas un binaire App Store.
- Android a supprimé 2 directives `signingConfig` avant les builds release; les contrôles ont confirmé la variante Amazon `-PbesoinavocatStore=amazon` et le manifeste IAP. Le binaire Amazon ne contient cependant pas `AppstoreAuthenticationKey.pem`; ce PEM public spécifique à l'app est requis par le SDK/IAP selon la documentation Amazon. Les binaires non signés ne sont donc PAS prêts à soumettre. Aucun PEM, aucune signature et aucun upload n'ont été faits.
- Nouveau document de préparation créé : `docs/AMAZON-VERIFICATION-MATT-2026-12-10.md` (commit `dfb37abd1d4e03541a64d43fb1bac1a1e9eb78e0`). Il décrit l'identité du compte à confirmer, les captures redigées à fournir, le brouillon/app IDs historiques à confirmer, les sections de console et les blocages. L'identité individuelle et l'e-mail du titulaire ne sont pas présents dans les notes; ne pas les deviner. Les notes historiques indiquent Groupe TAKATAK / Quadro Holdings Ltée.
- Décision IAP confirmée dans `mobile/src/lib/amazon.ts` et `platform/test/deploy-readiness.test.mjs` : trois SKU offerts seulement : `ca.besoinavocat.membre.mensuel`, `ca.besoinavocat.membre.annuel`, `ca.besoinavocat.premium.mensuel`. Premium semestriel/annuel exclus des offres. La fiche historique `docs/AMAZON-IAP-SETUP.md` a reçu un avertissement explicite (commit `a7420f9cdb6f7d7ee63a5a3fb96aa798bad4e795`) indiquant que sa section Premium semestriel est supersédée.
- Google Drive revérifié dans le catalogue de connecteurs : `DISABLED_BY_ADMIN`, `NOT_AVAILABLE`, `installed=false`. Aucune lecture ni écriture Drive possible; aucune tentative répétée. Notes GitHub seulement.
- Amazon Developer Console non accessible dans cette session; aucune identité de compte, statut IAP, brouillon, statut de refus ou identité verification n'a été relu en direct. Préparation demandée à Matt : montrer (captures partiellement masquées) User Permissions / Administrator (owner), My Account, Company Profile, statut identity verification, App Setup, In-App Items des trois SKU, Release Tracks et message de rejet. Toute photo de pièce d'identité, mot de passe, OTP, donnée bancaire/fiscale ou secret doit rester directement dans Amazon et ne pas être transmise au chat/GitHub/Drive/courriel.
- Aucun merge, aucun changement de production, aucun upload, Submit IAP, Submit for review, resoumission, signature, achat ou communication externe. Aucun courriel envoyé; consigne actuelle exige le oui explicite de Matt avant tout envoi externe. Délices d'Aden reste définitivement arrêté et n'a pas été touché.
