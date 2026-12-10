# Mobile et applications — relevé du 8 décembre 2026

Mission de Matt (8 décembre) : BesoinAvocat dans une poche. Fait par Claude (Claude, fil « mission mobile et applications »). Aucun secret ici. Rien n'a été payé, soumis ni signé.

## a) Portail au format téléphone

**Méthode.** Copie locale du portail (`main` d92af3a) avec fournisseur d'identité simulé et comptes fictifs; Chromium en émulation tactile à 390×844 et 360×640. Parcours rejoués : inscription cliente par code, nouveau dossier, ajout de pièce, « Mon dossier est prêt », inscription `/avocat` par code, dossiers prêts, acceptation, retour de la cliente (« Dossier accepté par Me Essai »), puis les pages `/avocats`, `/aide`, `/aide/zoom`, `/demande`, `/conditions`, `/confidentialite`, `/suppression-compte`, `/aide?app=amazon`. Balayage défilant : pour chaque position de la page, tout bouton, lien ou champ chevauché par la bulle d'aide est consigné.
Le balayage QA existant (`phone`, `pages`) rend « Aucun constat » sur `main`.

**Parcours : aucun blocage.** Tout aboutit; aucune erreur de page; le seul 401 est `/api/me` ou `/api/lawyer/me` avant la connexion (attendu).

**Frictions relevées, avant correction**

| # | Page exacte | Friction |
|---|---|---|
| 1 | `/` (accueil, déconnecté), 390 et 360 | La bulle « Besoin d'aide ? » et son robot couvrent « Envoyer un code par courriel », le champ courriel, « Utiliser un mot de passe existant », « Pas encore de compte ? », « Créer mon compte (14 jours gratuits) », « Espace avocat », « Annuaire des cabinets », « Demande guidée », « Conditions », « Supprimer mon compte », la ligne Loi 25. |
| 2 | `/` après connexion, vues Dossier, Documents, Dossiers, Accueil client | Couvre « Répondre aux questions du domaine », « Envoyer une pièce », « Écrire à mon avocat », « Appel ou vidéo », « Mes rendez-vous », « Vérifier ce code », « Signaler un appel suspect », la pièce du dossier, le champ de recherche. |
| 3 | `/` cockpit avocat (ccartes) | Couvre « Ouvrir les messages », « Demander une pièce au client », les champs de l'échéance, « Ajouter une échéance », « Envoyer la demande », « Ouvrir l'espace avocat », « Relier un service », « Téléphonie MIMT ». |
| 4 | `/demande` | Couvre « Créer mon tableau de bord », les domaines (Immobilier, Travail, Fiscalité, Successions, Faillite, Autre…), « Continuer », le lien avocat. |
| 5 | `/aide/zoom`, `/conditions`, `/suppression-compte` | Couvre des liens (portail.besoinavocat.ca, Zoom App Marketplace, « Supprimer votre compte… », support@takatak.ca). |
| 6 | `/avocat` (espace avocat) | Aucune bulle : rien à couvrir. |
| 7 | `/aide`, `/avocats`, `/confidentialite`, `/aide?app=amazon` | Aucun chevauchement. |

**Correction livrée (PR de la branche `claude/mobile-bulle-aide-2026-12-08`).** `platform/public/help-bubble.js` : sur écran étroit (≤ 760 px), la bulle s'efface (opacité 0, aucun clic) tant qu'elle chevauche un bouton, un lien ou un champ, et revient dès que la place est libre. Elle ne disparaît jamais quand son menu ou le guide est ouvert, ou quand elle a le focus clavier. `platform/public/index.html` charge maintenant ce script, ce qui couvre la bulle du portail (`#help-dock`) sans toucher `app.js`. Le bureau est inchangé. Test : `platform/test/help-bubble-yield.test.mjs` (nouveau).
**Vérifié :** suite `platform/test` 636/636 en local; rejeu à 390×844 : zéro bouton couvert sur toutes les étapes balayées avant l'arrêt de la session (accueil, inscription, code, dossier, pièces, dossiers, prêt, espace avocat, cockpit avocat); à 360×640 : idem jusqu'à l'espace avocat; pages publiques : zéro bouton couvert aux deux tailles. **Non revérifié après correction :** la fin du parcours (acceptation côté cockpit, retour cliente) et la CI de la PR.
**Limite :** émulation Chromium, pas un téléphone réel.

## b) Applications iOS et Android, Amazon

**Dépôt.** Application Expo SDK 57 dans `mobile/` (version 2.1.0, code Android 101, identifiant `ca.besoinavocat.portail`). Dernière modification de `mobile/` : e200708 (4 décembre). Aucune PR ouverte; la branche mobile vit dans `main` (PR #104, #235, #238 fusionnées).
**CI « Application native » (`mobile.yml`).** Dernier run : 48036140550 sur `claude/gifted-franklin-dm8mk4` (ddf2a72), succès : check, android, store-kit-windows, ios (compilation simulateur). Run de `main` : 47489891318 (2739091), succès.
**Artefacts.** `besoinavocat-store-kit`, `besoinavocat-android` et `besoinavocat-ios-simulator` du run 47489891318 valides jusqu'au **4 janvier 2027**. Ceux du run 48036140550 (même code `mobile/`) valent jusqu'au **7 janvier 2027** : à préférer.

**Prêt**
- Code Amazon IAP, mode `?app=amazon` des pages d'aide et légales, vérification des reçus côté portail : en place.
- APK Amazon construit avec `-PbesoinavocatStore=amazon`; la CI vérifie que l'APK Amazon porte le récepteur Amazon et que la version Google Play n'en porte aucun.
- Kit de signature `SIGNER.bat` vérifié sous Linux et Windows avec une clé jetable.
- Santé de production (lecture publique du 8 décembre) : Amazon facturation ouvert, bac à sable fermé, ligne publique fermée.

**Étapes B.2 à B.9 : une ligne par geste de Matt** (rien n'est fait à sa place)
1. B.2 Console Amazon › In-App Items : créer Premium (`…premium.mensuel` 63,70 $, `…premium.semestriel` 253,50 $) et Membre (`…membre.mensuel` 24,70 $, `…membre.annuel` 195,00 $), essai 14 jours, prix par marché Canada. Pas de terme Premium annuel (plafond Amazon 399,99 $).
2. B.3 **Submit IAP** pour les deux abonnements.
3. B.4 Essais App Tester : poser temporairement `BESOINAVOCAT_AMAZON_RVS_SANDBOX=true` dans Coolify, tester, puis retirer et redéployer.
4. B.5 Relire `/api/health` : `amazonBilling: true`, `amazonSandbox: false`.
5. B.6 Copier `AppstoreAuthenticationKey.pem` à la main dans `BESOINAVOCAT\AMAZON` (jamais par un agent).
6. B.7 Télécharger le kit `besoinavocat-store-kit` (run avant le 4 ou 7 janvier 2027), double-clic sur `SIGNER.bat` avec `signing.keystore` et `signing-key-info.txt` du ZIP PWABuilder.
7. B.8 Console Amazon : **Replace** par `BesoinAvocat-v2-amazon.apk`.
8. B.9 Répondre à Amazon dans le fil du refus (texte : `docs/AMAZON-IAP-SETUP.md` §4, point 6), puis **Submit for review**.
- Google Play : téléverser `BesoinAvocat-v2-google-play.aab` (même clé que PWABuilder, compte organisation, 25 $ US). Geste de Matt.
- Apple : compte Developer (99 $ US par an, numéro D-U-N-S), Mac ou exécuteur macOS pour signer, TestFlight. Geste de Matt; règle 4.2 à surveiller (voir `docs/APPS-MAGASINS.md` §4).

**Manque ou incohérence relevés**
- `mobile/README.md` dit « version 2.0.0, code 100 » alors que `app.json` et `LISEZ-MOI.txt` disent 2.1.0 / 101 : texte à corriger (non modifié ici).
- Aucune soumission en cours côté Google Play ni Apple connue du dépôt.
- Je n'ai pas pu lire la console Amazon ni les variables Coolify : l'état des articles IAP est **non vérifié**.

## c) Icône et nom : relevé seulement, rien modifié

- **Nom :** « BesoinAvocat » dans `mobile/app.json` (nom, schéma `besoinavocat`), `manifest.webmanifest` (`BesoinAvocat — Portail`, court `BesoinAvocat`), `apple-mobile-web-app-title`, et la fiche des magasins. Les titres de pages portent « BesoinAvocat » partout. Conforme.
- **Logo, deux formes en usage :** (1) monogramme « b. » bordeaux (icône de l'app, PWA 192/512, favicon, en-têtes de `/avocat`, tuiles des magasins); (2) logotype « Besoinavocat.ca » (`platform/public/brand/besoinavocat-logo.png`, en-tête de l'accueil). Les deux coexistent; **décision à Matt** si une seule forme doit rester.
- **Icônes de magasin** (`docs/store-assets/`) : `apple-app-icon-1024`, `amazon-icon-114/512`, `huawei-icon-216`, `microsoft-store-logo-300` sont en RGB avec coins arrondis dessinés sur fond noir opaque. Pour Apple, l'icône doit être un carré plein sans transparence ni coins arrondis (iOS arrondit lui-même) : celle de l'app (`mobile/assets/icon.png`) est bien carrée, mais le fichier d'archive Apple est à refaire avant tout dépôt. Google Play et Samsung sont en RGBA transparent. **À autoriser par Matt, par item, avant tout changement.**
- Mention TAKATAK : aucune dans l'app (règle de séparation); un lien `support@takatak.ca` figure sur `/suppression-compte`, relevé tel quel.

## d) Règle permanente
Aucun contenu client codé à la main n'a été touché; aucun fichier de `site/`, `www/` ni `wordpress/` n'est modifié.

## Reste
- Reconnexion de Google Drive (connecteur refusé) : notes non copiées sur Drive.
- CI de la PR, revue, fusion (geste de Matt ou d'un autre fil).
- Gestes Amazon B.2 à B.9, Google Play, Apple, décision logo, icône Apple d'archive.

## Vérification du déploiement — 9 décembre 2026, 13 h 40 (heure de l'Est)

- **PR #255 :** ouverte, non fusionnée. CI du commit 1f46beb : platform, chromium, validate, qa-sweep, storefront = succès.
- **Production :** le correctif n'est PAS déployé. `/help-bubble.js` en ligne n'a pas la nouvelle logique et `/` ne charge pas ce script. Le déploiement Coolify part des fusions dans `main`; celui de `main` (6011fce) était en attente ou annulé à la lecture.
- **Rejeu sur le site en ligne (lecture seule, aucun compte créé), 390×844 :** la bulle couvre encore des boutons ou champs sur `/` (accueil), `/avocat` (champs et boutons d'inscription et de connexion), `/demande` (domaines), `/conditions` et `/suppression-compte` (liens). `/aide` : aucun. À 360×640 : le rejeu a été interrompu par le délai d'attente, non revérifié.
- **Décision pour Matt (ou le fil qui fusionne) :** fusionner la PR #255 déclenche un déploiement en production; je ne l'ai pas fait. Après le déploiement, relancer ce rejeu : résultat attendu, aucun bouton couvert.

## Contrôle du 9 décembre 2026, 16 h 50 (heure de l'Est) — ÉCRAN 7 Mobile

- **PR #255 :** ouverte, non fusionnée. Tête 56f1c8b : CI verte (platform, chromium, validate, qa-sweep, storefront); seul le routeur « Cursor Approval Agent » reste neutre. Une vérification indépendante la déclare approuvée et réserve la fusion à Matt.
- **Production :** `main` est à 809d16b (déployé, succès), sans la PR #255. `/help-bubble.js` en ligne n'a toujours pas la nouvelle logique et l'accueil ne la charge pas. Le correctif n'est donc PAS en production.
- **Sans déploiement :** rejeu de la tête de la PR en local à 360×640 : zéro bouton couvert sur 9 étapes (accueil, inscription, code, bienvenue, nouveau dossier, dossier, pièces, dossiers, accueil connecté). Fin du parcours (acceptation avocat, retour cliente) non atteinte dans le délai.
- **Barrière restante :** fusion de la PR #255 (geste de Matt), puis rejeu sur le site en ligne à 390×844 et 360×640.

## Contrôle du 9 décembre 2026, 20 h 30 (heure de l'Est) — « BesoinAvocat Mobile »

- **PR #255 :** toujours ouverte, non fusionnée (mise à jour 21:44 UTC). CI verte sur 56f1c8b (platform, chromium, validate, qa-sweep, storefront; routeur « Cursor Approval Agent » neutre). La tête de la PR est maintenant ebb02d8 (notes seulement, aucun contrôle CI déclenché hormis le routeur). La branche a 7 commits d'avance et 44 de retard sur `main`, qui est à 7201e3e : la fusion se fera sur une base qui a avancé.
- **Production :** le correctif n'est PAS en production. `/help-bubble.js` en ligne ne contient pas « ACTIONS » et l'accueil ne charge pas le script. Aucun rejeu en ligne n'a donc été fait : il ne prouverait rien avant la fusion et le déploiement.
- **Sans déploiement (tête de PR, banc local) :** rejeu à 360×640 sur 16 étapes (accueil, inscription, code, bienvenue, nouveau dossier, dossier, pièces, dossiers, accueil connecté, dossier prêt, /avocat, formulaire, code, espace avocat, dossiers prêts, accepter) : zéro bouton ou champ couvert. Rejeu à 390×844 sur les mêmes 16 étapes : zéro couvert. Non atteint dans le délai : acceptation validée, cockpit avocat, retour de la cliente, pages statiques; à refaire après déploiement.
- **Barrière restante :** fusion de la PR #255 par Matt (déclenche le déploiement), puis rejeu sur portail.besoinavocat.ca à 390×844 et 360×640. Ne pas déclarer le correctif en production avant cette preuve.

## Rejeu complet du 10 décembre 2026, 6 h (heure de l'Est) — « Mobile/BesoinAvocat »

- **Méthode :** tête de la PR #255 (15d3650) servie sur le banc local (courriel et identité simulés, aucune donnée réelle), parcours complet à 360×640 et à 390×844 en émulation tactile, défilement de la page entière par étape.
- **Résultat :** 25 étapes par format (accueil, inscription, code, bienvenue, nouveau dossier, dossier, pièces, dossiers, accueil connecté, dossier prêt, /avocat, formulaire, code, espace avocat, dossiers prêts, acceptation, cockpit avocat, retour de la cliente, /avocats, /aide, /aide/zoom, /demande, /conditions, /confidentialite, /suppression-compte, /aide?app=amazon) : **zéro bouton, lien ou champ couvert par la bulle**, aucun doigt bloqué, aucun défilement horizontal. L'acceptation se fait sans fenêtre de confirmation (bandeau « Vous êtes maintenant l'avocat du dossier… » puis, côté cliente, « Dossier accepté par Me Essai »). Les seules erreurs réseau sont deux 401 avant connexion (`/api/me`, `/api/lawyer/me`), attendues.
- **Aucun échec trouvé :** aucune correction à ajouter sur la branche.
- **Production :** inchangée. PR #255 ouverte, non fusionnée; CI verte sur 56f1c8b; `main` à ce jour ce19c59; `/help-bubble.js` en ligne sans « ACTIONS », accueil sans le script. Le correctif n'est PAS en production; rejeu en ligne non fait (il ne prouverait rien avant la fusion).
- **Barrière :** fusion par Matt, puis rejeu sur portail.besoinavocat.ca à 390×844 et 360×640.
- **Concurrent :** analyse de JuriGo.ca dans [CONCURRENT-JURIGO-2026-12-10.md](CONCURRENT-JURIGO-2026-12-10.md).

## Mise à jour de la branche, 10 décembre 2026, 12 h (heure de l'Est) — PR #255 prête pour Matt

- **Fusion de main dans la branche :** `main` (ce19c59, puis ce9b650) fusionné deux fois dans `claude/mobile-bulle-aide-2026-12-08`. Seul conflit : `docs/JOURNAL-AGENTS.md` (les agents y ajoutent en continu), résolu en gardant les deux côtés, sans rien retirer. Aucun fichier de la zone bulle d'aide n'a été touché par `main`. Différence finale avec `main` : `help-bubble.js`, une ligne de script dans `index.html`, `help-bubble-yield.test.mjs` et trois fichiers de notes.
- **CI sur 5f64693 :** platform, chromium, validate, qa-sweep, storefront = succès (routeur « Cursor Approval Agent » neutre). GitHub : PR mergeable, état « clean ». Sur 9a1e1aa (même code) : 5/5 aussi.
- **Tests locaux (bac à sable) :** 678 sur 679 réussis; un échec dans `migrate-sqlite-to-postgres.test.mjs` (« caractères NUL » comptés 0 au lieu de 72), fichier de la migration PostgreSQL d'un autre fil que je n'ai pas modifié. La CI `platform` du même code est verte; l'écart vient probablement de l'environnement local. À surveiller par le fil PostgreSQL, non corrigé ici.
- **Rejeu local à 360×640 et 390×844 (code identique à 5f64693) :** 26 étapes par format, y compris acceptation, cockpit avocat, retour de la cliente et pages statiques : zéro élément couvert, aucun échec.
- **Production :** correctif NON en ligne (`/help-bubble.js` sans « ACTIONS »). PR ouverte, non fusionnée, non déployée par moi.
- **Coordination (registre = journal des agents) :** entrées ajoutées; je n'ai touché ni `mobile/`, ni la PR #265 (signature, Amazon), ni PostgreSQL. Aucune valeur de console Amazon ni de variable Coolify inventée : non vérifiées, pas d'accès.
- **Barrière :** fusion par Matt (déclenche le déploiement), puis rejeu en ligne à 390×844 et 360×640. Si `main` avance avant la fusion, il suffit de refusionner le journal.
