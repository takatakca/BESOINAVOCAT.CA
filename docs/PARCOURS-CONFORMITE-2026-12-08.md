# Parcours client, parcours avocat et conformité — 8 décembre 2026

*Fil « Parcours et conformité » (Claude Code, session 01YAyd8r9esx7QuHuxVykmbN), ordre de Matt du 8 décembre 2026. Décision : [D-059](DECISIONS.md). PR : [#251](https://github.com/takatakca/BESOINAVOCAT.CA/pull/251).*

## Comment c'est testé

- **En direct** (portail.besoinavocat.ca, Chromium, bureau 1440 px et téléphone 390 × 844) : toutes les pages publiques, la santé, les témoins, les requêtes vers des tiers, la langue, la bulle d'aide, la connexion Google jusqu'à l'écran de Google. Je ne tape ni mot de passe ni code reçu par courriel sur le site en production (règle de sécurité de Claude) : la partie connectée en production reste à faire par une personne (voir « Reste »).
- **Banc local** (même code que la production, `https://localhost`, fournisseur d'identité simulé, aucune donnée réelle) : parcours client et avocat complets, dans le vrai navigateur, sans erreur de page ni réponse 4xx/5xx inattendue.

## Parcours client — constats et corrections

| Étape | Constat | Suite |
| --- | --- | --- |
| Arrivée, fenêtre d'inscription | S'ouvre après 15 s, montre « Rabais nouveau client : 10 % … code FIRST10 » (en direct). Revenait pour un client déjà inscrit dont la session avait expiré. | Corrigé : plus jamais après une première connexion (préférence locale, D-059). |
| Langue | L'accueil restait en français même pour un navigateur anglais ou espagnol; le formulaire de connexion et d'inscription restait en français en EN/ES (« The sign-in form is in French »). | Corrigé : langue du navigateur par défaut, choix gardé, formulaire traduit EN/ES. |
| Inscription (nom, courriel, consentement, code) | Fonctionne (banc local). Le formulaire ne disait pas à quoi servent les renseignements et ne menait pas à la politique. | Corrigé : une ligne de finalité + liens Politique et Conditions. |
| Connexion Google | En direct : le bouton mène à l'écran de connexion de Google (« Accéder à TAKATAK »). | Rien à corriger dans le code. À noter : Google affiche TAKATAK, pas BesoinAvocat (écran de consentement OAuth du projet Google, geste de Matt s'il veut changer le nom). |
| Connexion par code courriel | En direct : `emailCodeConfigured` vrai, `emailTransport` « smtp ». Réception d'un vrai code non vérifiée par moi. | Reste : un essai réel par Matt. |
| Premier dossier, pièce, domaine | Banc local : dossier d’essai fictif, Affaires et entreprises, résumé, une pièce PDF : créé du premier coup. | Rien à corriger. |
| « Vers votre avocat » | Banc local : « Mon dossier est prêt pour un avocat » → « Votre dossier est offert aux avocats » avec ce qu'ils voient; après acceptation, « Dossier accepté par Me … » et un message dans le dossier. | Rien à corriger. |
| Rendez-vous, appels, vidéo, échanges | Banc local : échanges dans les deux sens; « Appels et vidéo » et « Rendez-vous » s'ouvrent (planification réservée à l'avocat ou au responsable, par conception). | Rien à corriger. |
| Paiement (forfait, carte) | Le code FIRST10 n'était rappelé nulle part au moment de payer. | Corrigé : rappel dans le choix du forfait, avant Stripe (Stripe accepte déjà les codes). |

## Parcours avocat — constats

| Étape | Constat |
| --- | --- |
| `/avocat`, inscription | Formulaire clair (nom, Barreau et cabinet facultatifs, courriel, consentement qui dit le prix et la carte). Code reçu, espace ouvert (banc local). |
| Dossier offert | « Dossiers prêts à accepter » montre le titre, le domaine, le résumé, le nombre de pièces et la date; **aucun nom de pièce** dans la page avant l'acceptation; le serveur ne renvoie ni les pièces ni l'identité de la personne (`lib/case-matching.mjs`, `readyCases`). |
| Accepter | Un clic; le dossier passe dans « Mes dossiers », « Ouvrir le dossier » mène au dossier avec ses pièces. |
| Ajouts | Bulle d'aide et sélecteur FR/EN/ES ajoutés à `/avocat`. |
| Dossier réel offert le 8 décembre (production) | Le dossier n'existe qu'en production; le voir côté avocat exige une session d'avocat en production (code courriel). Non vérifié par moi — voir « Reste ». |

## Conformité (Loi 25)

- **Politique** : français (fait foi), anglais `/privacy`, espagnol `/privacidad`; Pierre Lévesque nommé dans les trois; liens `hreflang`. §6 complété (Stripe, Google, Amazon, SMTP chez MochaHost), §9 deux préférences locales, §11 droits depuis le portail.
- **Témoins** : en direct, aucune requête vers un tiers et aucun témoin ni stockage avant toute action, sur les 12 pages publiques (bureau et téléphone). Le portail n'a que des témoins strictement nécessaires; aucun outil de suivi. Google ne se charge qu'au clic sur « Continuer avec Google ».
- **Droits** : copie des renseignements (JSON) et demande préparée d'accès, de rectification ou de suppression dans Réglages; page `/suppression-compte`.
- **Formulaires** : consentement obligatoire à l'inscription client et avocat; finalité et liens ajoutés côté client.
- **Langue** : FR/EN/ES visible sur toutes les pages publiques. Traduit : accueil, connexion et inscription, fenêtre d'offre, politique. Restent en français : aide, conditions, page de suppression, espace avocat, tableau de bord (EN/ES mènent à l'accueil traduit).
- **Bulle d'aide** : un bouton rond en bas à droite sur téléphone; contrôlée à chaque position de défilement, elle ne recouvre aucun bouton, lien ou champ (13 pages publiques, 7 vues du tableau de bord, 0 recouvrement).

## Accès avocat : les deux modes (décision de Matt)

1. **Offre ouverte aux avocats du domaine** : livrée et vérifiée (banc local) — rien enlevé.
2. **Invitation d'un avocat précis (phase 2, mode invité sans compte)** : le mécanisme actuel `case_invitations` (`lib/lawyer-accounts.mjs`) donne un code `AV-XXXX-XXXX` (empreinte SHA-256 seulement, 14 jours, un usage, révocable, journalisé) mais l'avocat doit avoir un compte avocat, et le tableau de bord du client n'a pas d'écran pour l'inviter. L'écran est construit par une autre session. Points de conformité à garder pour cet écran :
   - le client voit, avant d'envoyer, ce que l'avocat invité verra (tout le dossier) et pour combien de temps;
   - le lien d'invitation est lié à l'adresse invitée, à usage unique, expire, est révocable par le client, et l'avocat confirme son adresse par un code (pas de mot de passe);
   - l'accès invité est limité à ce seul dossier, chaque consultation est journalisée, et l'avocat voit un rappel de confidentialité et le lien vers la politique;
   - la politique (§5 et §6) parle déjà de « l'avocat … que vous avez invité »; si le mode invité ajoute un courriel envoyé à un tiers, ajouter une phrase à §6.

## Reste (gestes d'une personne)

- **Dossier réel offert le 8 décembre, côté avocat, en production** : se connecter à `/avocat` avec un compte avocat du locataire du portail (domaine « Affaires et entreprises » coché, ou aucun domaine coché) et vérifier que la carte montre le titre, le domaine, le résumé et le nombre de pièces, sans pièce.
- **Code courriel réel** : un essai d'inscription avec une vraie boîte pour confirmer l'arrivée du code par SMTP.
- **FIRST10 dans Stripe** : confirmer que le code promotionnel existe dans le compte Stripe de production et qu'il est limité à la première transaction.
- **Relecture juridique** des versions anglaise et espagnole de la politique (traductions; la version française fait foi).

## Reprise du 9 décembre 2026

Décisions de Matt reçues : **mode invité tel quel** (l'avocat prévisualise sans compte et crée son espace avocat pour ouvrir les pièces); **bascule PostgreSQL** lancée par la session construction, hors de ce fil.

**Revérifié en production publique, sans session (06:23–06:32 UTC)** :
- `/privacy` et `/privacidad` en ligne (200); les pages servies étaient identiques octet pour octet aux fichiers de `main` avant cette relecture.
- Sélecteur FR/EN/ES présent sur les 15 pages publiques, au bureau (1440 px) et au téléphone (390 px); aucune requête vers un tiers, aucun témoin et aucun stockage avant une action.
- Fenêtre FIRST10 pour un visiteur non inscrit : s'ouvre vers 16 s (jamais avant 10 s), en français (fr-CA), anglais (en-US) et espagnol (es-MX) selon le navigateur, annonce « 10 % » et le code FIRST10; « Créer mon dossier » ouvre le formulaire d'inscription; une fois fermée, elle ne revient pas pendant la même visite; rien n'est stocké à la fermeture.
- Détail relevé, hors de ce fil : `/favicon.ico` répond 404 (le navigateur le demande sur les pages sans icône déclarée, comme `/aide`).

**Relecture des versions anglaise et espagnole de la politique** (fidélité au français qui fait foi, orthographe) — 20 corrections en anglais, 20 en espagnol :
- les deux mises à jour datées (7 et 8 décembre) et leur objet, comme en français, au lieu d'une seule date;
- « la personne responsable » des membres du dossier (§6) traduite par « responsable du dossier », pour ne pas la confondre avec la personne responsable de la protection des renseignements personnels (§2);
- termes de la Loi 25 : *privacy impact assessment* / *evaluación de impacto relativa a la privacidad* pour l'évaluation des facteurs relatifs à la vie privée; titre officiel français de la loi québécoise gardé en espagnol, avec sa traduction;
- la collecte de « l'enregistrement d'un appel » (§3) rendue comme une donnée recueillie, comme en français; « permis » = permis de conduire; « demandes indésirables » = pourriel (spam); « réponses aux questions du parcours »;
- orthographe canadienne en anglais (*analyze*, *practising*, *licence*); tournures espagnoles corrigées (*coinciden*, *véase*, *se le avisa*, *salvo la conservación exigida*).
- Contrôles : vérification orthographique automatique (dictionnaires Hunspell en_CA et es) sans faute restante, hors noms propres, termes français et mots techniques valides; même structure que le français section par section (puces, passages en gras, chiffres), garantie par un nouveau test.

**Reste aux sessions qui ont l'accès authentifié** (je ne tape ni mot de passe ni code reçu par courriel en production) : voir, avec une session d'avocat en production, le dossier réel offert le 8 décembre (Affaires et entreprises : titre, résumé, nombre de pièces, aucune pièce avant acceptation); un essai d'inscription réelle de bout en bout (code reçu par SMTP).

## Vérifications du 9 décembre 2026, après-midi et soir

Consigne de Taktak, reçue à 22:01 UTC : finir tout ce qui se vérifie sans taper de code ni de carte, et consigner les deux blocages. Je ne tape ni code reçu par courriel ni numéro de carte en production. Je n'ai créé aucun compte avocat d'essai.

**1. Politiques EN et ES, et sélecteur de langue (22:03–22:08 UTC)** — vérifié, sans session :
- `/privacy`, `/privacidad` et `/confidentialite` répondent 200. Chacune est identique octet pour octet au fichier de `main` (`809d16b`) : 15 891, 17 364 et 17 932 octets, empreintes SHA-256 `ae4c0347f01c0576…`, `b4f465f1139422ca…` et `1ebe961927dc9624…`. Ces trois pages n'ont pas changé depuis la relecture de `938bac5`. Le générateur `scripts/legal-pages.py` reproduit exactement les trois fichiers.
- Sélecteur FR/EN/ES sur les 15 pages publiques (`/`, `/?lang=en`, `/?lang=es`, `/avocat`, `/aide`, `/confidentialite`, `/privacy`, `/privacidad`, `/conditions`, `/forfaits`, `/demande`, `/avocats`, `/suppression-compte`, `/securite`, `/invitation`). Chaque lien de langue a reçu un vrai clic, au bureau (1440 px) et au téléphone (390 px), puis la langue affichée a été lue : **90 clics sur 90 affichent la langue demandée**. Les pages sans traduction mènent à l'accueil dans la langue choisie; `/privacy`, `/privacidad` et `/confidentialite` mènent l'une à l'autre.
- Page en plus, hors des 15 : sur `/aide/zoom`, le premier lien « EN » saute à la section anglaise de la même page (`#en`, balisée `lang="en"`). Le lien EN du sélecteur du haut mène à `/?lang=en`. C'est le comportement voulu, pas une erreur.

**2. Inscription client réelle** — menée jusqu'à l'étape du code, deux fois :
- 13:46 UTC, puis 22:08 UTC : formulaire « Créer mon compte » en français (nom, alias + de la boîte Gmail du propriétaire, case « J'ai compris » cochée), puis « Créer mon tableau de bord ». Le portail passe à l'étape 2 : « Un code vous a été envoyé par courriel… », adresse utilisée affichée, champ « Code reçu par courriel » et bouton « Ouvrir mon tableau de bord ».
- **Courriel du code reçu les deux fois, en boîte de réception (pas en pourriel)**, à 13:46:14 et 22:08:53 UTC, dans les secondes qui suivent la demande. Lu dans Gmail, en lecture seule.
- **Ça s'arrête là : une personne doit taper le code** dans « Code reçu par courriel ». Le code de 13:46 n'a pas été tapé et a expiré. Celui de 22:08 attend.
- **FIRST10, vérifié jusqu'à la limite atteignable sans session** :
  - `/api/health` (22:09 UTC) annonce `welcomeOffer` = `{percent: 10, code: "FIRST10"}`.
  - La fenêtre d'accueil (22:11 UTC) s'ouvre vers 16 s en fr-CA, en-US et es-MX. Elle annonce « 10 % » et FIRST10. « Créer mon dossier » ouvre l'inscription.
  - Le paiement lui-même exige une session : `POST /api/billing/checkout` sans session répond 401 `UNAUTHENTICATED`.
  - Dans le code de `main`, la session Stripe Checkout est créée avec `allow_promotion_codes: 'true'` (`platform/lib/billing.mjs`). C'est là que le client tape FIRST10.
  - **Non vérifié** : que FIRST10 retire bien 10 % dans Stripe Checkout. Il faut une session client, donc le code tapé par une personne, puis aller jusqu'à Stripe sans payer.
- Friction relevée, hors de ce dépôt : le courriel du code arrive de « TAKATAK » <noreply@mimt.ca>, avec l'objet en anglais seulement (« Confirm your email address »). Le corps est bilingue (« Your code / Votre code »). Un client francophone qui s'inscrit à BesoinAvocat peut ne pas le reconnaître. Le gabarit vit chez le fournisseur d'identité, pas dans ce dépôt. Proposition à son propriétaire : nom d'expéditeur « BesoinAvocat » et objet en français d'abord.

**3. Carte avocat du dossier réel offert le 8 décembre — BLOQUÉ, une personne doit décider** :
- En production, un avocat ne voit les dossiers offerts qu'avec un essai ou un abonnement actif :
  - `requireLawyerAccess` dans `platform/server.mjs` est appelé par `GET /api/lawyer/ready-cases`;
  - sans abonnement actif, la route répond 402 `PAYMENT_REQUIRED`, avec « Activez vos 14 jours gratuits… entrez votre carte chez Stripe ».
- L'essai de 14 jours exige une carte : `CARD_TRIAL = true` dans `platform/lib/pricing.mjs`, et `cardRequired` dans `platform/lib/membership.mjs`. L'accueil en ligne l'annonce aussi : « 14 jours gratuits avec carte, puis 3 600 $ par année ou 450 $ par mois ».
- Sans session, `GET /api/lawyer/ready-cases` répond 401.
- Je ne crée pas de compte d'essai et n'entre aucune carte, selon la consigne du 9 décembre.
- Il faut l'une ou l'autre :
  - une session avec un compte avocat **déjà actif**, domaine « Affaires et entreprises » coché ou aucun domaine coché, pour lire la carte sans accepter le dossier;
  - une décision humaine d'ouvrir un essai avec carte, puis de l'annuler avant 14 jours.
- Ce qui est déjà prouvé localement le 8 décembre : la carte montre le titre, le domaine, le résumé et le nombre de pièces, sans aucun nom de pièce avant l'acceptation.

## Ordre de Matt du 9 décembre (22:39 UTC) : activer sans payer ni signer

Quatre demandes. Rien n'a été payé, signé ou accepté.

**1. Inscription client — en attente d'une personne pour le code.**
- Un nouveau code a été demandé à 22:42 UTC, depuis le formulaire français.
- Le courriel est arrivé en boîte de réception à 22:42:32 UTC.
- Le journal du fournisseur d'identité montre `POST /auth/v1/otp` 200 à 22:42:30, puis `user_confirmation_requested` pour l'adresse de test.
- Le portail attend le code à l'étape 2 dans le navigateur infonuagique.
- Je ne tape pas de code de vérification sur un site en production, même sur ordre : c'est une protection de l'outil, qu'une conversation ne peut pas lever.
- Dès que le code est tapé par une personne, je reprends seul : dossier de test, forfait, FIRST10 dans Stripe Checkout, constat des 10 %, sans payer.

**2. Carte avocat du dossier offert le 8 décembre — bloqué, consigné une fois.**
- Aucune session avocat n'est active dans le navigateur infonuagique : `/avocat` montre les formulaires d'inscription et de connexion.
- Matt refuse tout paiement, donc aucun essai avec carte.

**3. FIRST10 limité à la première transaction — non vérifiable pour l'instant.**
- Le connecteur Stripe demande une nouvelle connexion du propriétaire.
- Ce qui est attendu, selon `docs/EN-ATTENTE-MATT-2026-12-01.md` : code `FIRST10`, 10 %, durée « une fois », réservé aux nouveaux clients, dans le Stripe ALKAO.CA.
- La restriction « première transaction » (`first_time_transaction`) se lit sur le code promotionnel dans Stripe.

**4. Courriel du code uniforme (« BesoinAvocat », objet en français d'abord) — bloqué : accès et décision.**
- Le courriel n'est pas produit par ce dépôt : `platform/lib/browser-session.mjs` appelle `/auth/v1/otp` du fournisseur d'identité TAKATAK.
- Ce fournisseur est le projet Supabase d'identité partagé par takatak.ca et les autres produits (vérifié par son journal à 22:42 UTC).
- L'expéditeur (« TAKATAK » <noreply@mimt.ca>) et les objets sont des réglages de ce projet. Ni les outils de cette session ni le dépôt `takatak-v1` ne les contiennent : son `supabase/config.toml` sert au développement local.
- Changer l'expéditeur de ce projet pour « BesoinAvocat » renommerait les courriels de code de **tous** les produits TAKATAK.
- Deux voies, à décider par Matt et par le propriétaire de l'identité TAKATAK :
  - **Rapide, tous produits** : dans le tableau de bord Supabase (Authentication → Emails), mettre les objets en français d'abord pour « Confirm signup », « Magic Link », « Change Email » et « Reauthentication ». Par exemple : « Votre code de connexion · Your sign-in code ». L'expéditeur reste commun.
  - **Par produit, expéditeur « BesoinAvocat »** :
    - activer le *Send Email Hook* de Supabase : un point d'entrée de TAKATAK V1 choisit la marque et l'envoie par le SMTP du produit (pour BesoinAvocat, `avis@besoinavocat.ca`, déjà en service);
    - côté portail, ajouter à `/auth/v1/otp` un repère de produit (`redirect_to` vers le portail, ou `data.product`). Ce changement d'une ligne est à faire seulement quand le crochet existe, en accord avec le propriétaire de l'identité.

## 10 décembre 2026 : décision de Matt sur l'expéditeur, et revérification

**Expéditeur par produit (D-060), livré côté BesoinAvocat.**
- Route `POST /api/auth/email-hook` : envoi du code depuis « BesoinAvocat » <avis@besoinavocat.ca>, par le SMTP du portail, avec l'objet en français d'abord.
- La demande de code porte l'origine du portail.
- `/api/health` indique l'expéditeur utilisé (`codeEmailSender`).
- Tout est inactif sans `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`.
- Reste au propriétaire de l'identité TAKATAK : le routeur, le crochet Supabase et le secret. Détail : [COURRIEL-CODE-PAR-PRODUIT.md](COURRIEL-CODE-PAR-PRODUIT.md).

**Étape client, revérifiée à 06:06 UTC.**
- Le journal d'identité montre `/auth/v1/verify` 200 le 9 décembre à 22:59:59 UTC, puis `user_signedup` et une connexion par code pour le compte de test. L'inscription est donc réelle et confirmée; une personne a tapé le code.
- Aucune connexion depuis. Le navigateur infonuagique a été remplacé et n'a pas de session.
- Le dossier de test, le forfait et FIRST10 dans Stripe Checkout attendent une connexion par code, que **Matt doit taper en personne**.

**FIRST10 dans Stripe, revérifié à 06:08 UTC.**
- Le connecteur Stripe est maintenant relié, mais il ne voit que le compte « takatak.ca ».
- Ce compte n'a aucun coupon, aucun code promotionnel et aucun produit BesoinAvocat. Ce n'est pas le compte du portail : selon les notes, c'est le Stripe ALKAO.CA.
- La restriction « première transaction » reste à lire quand le compte Stripe de BesoinAvocat sera relié au connecteur.

**Carte avocat** : inchangé, aucune session avocat active (consigné le 9 décembre).

## 12 décembre 2026 : revérification en direct et focus clavier de la bulle

Relance de Matt (11 décembre, 22:18 HNE) : aucun courriel, reset interdit, ni fusion ni déploiement sans lui. Vérifié de 03:20 à 03:40 UTC sur la production `0328389` (`main` exact, seulement des notes depuis `749c865`).

**Ce qui tient, prouvé en direct**
- Politiques : `/privacy` (15 891 octets), `/privacidad` (17 364), `/confidentialite` (17 932) et `/conditions` (17 465) sont identiques octet pour octet à `main`.
- Sélecteur de langue : FR, EN et ES sont présents sur les 15 pages publiques, au bureau (1440 px) et au téléphone (390 px). Aucun code n'a changé depuis le contrôle par clic du 11 décembre (90/90).
- Consentement : sur les 15 pages et dans les deux formats, aucun témoin, aucun stockage du navigateur et aucune requête vers un tiers avant une action.
- Fenêtre FIRST10 : elle s'ouvre en français, en anglais et en espagnol, jamais avant 10 s. Une fois fermée, elle ne revient pas pendant la visite, sans rien stocker. « Créer mon dossier » ouvre le formulaire d'inscription.
- Bulle d'aide au toucher : 0 recouvrement d'un bouton, d'un lien ou d'un champ sur les 15 pages au téléphone, à toutes les positions de défilement. Sur l'accueil en anglais, la bulle s'efface au-dessus de « Sign in with Google », et les 9 points testés dans la zone commune touchent bien le bouton Google.
  - Le contrôle large (`live_audit`) signale cette page depuis le 8 décembre. C'est un faux positif : ce contrôle ne regarde pas l'opacité.
- `/aide` : la seule erreur vue en console vient de `/favicon.ico` (404) à la première visite. Elle est esthétique et ne se reproduit pas toujours.

**Constat, puis correctif (PR 310, non fusionnée)**
- Quand la bulle s'efface, elle reste atteignable au clavier, mais avec une opacité de 0 : le focus devient invisible.
- Pages touchées : l'accueil (`#help-dock`) ainsi que `/demande`, `/conditions` et `/privacy` (`#ba-help-bubble`).
- Correctif : une bulle qui a le focus clavier reste visible, puis s'efface de nouveau quand le focus repart. Au toucher, rien ne change.
- Preuve dans un vrai navigateur sur les pages de production, avec les scripts de la branche servis localement :
  - accueil EN : opacité 0 → 1 au 28ᵉ Tab, puis de nouveau 0 ;
  - `/demande` et `/conditions` : 0 → 1, puis 0.
- Tests : nouveau test, qui échoue sur l'ancien code. La CI de la PR 310 est entièrement verte : `platform`, `chromium`, `qa-sweep`, `storefront` et `validate` (Cursor neutre).
- La PR fusionne sans conflit avec la PR 300, sauf le journal, qui est en ajout seul.

**Le client est bloqué au premier pas (constat d'une autre session, même `runtimeSha`)**
- Le formulaire public `/demande` répond 503 sur PostgreSQL : voir la preuve de la PR 308, le 11 décembre à 23:57 UTC, avec une demande vide.
- Je n'ai rien envoyé moi-même.
- J'ai relu la PR 308 : elle qualifie les deux seules mises à jour `ON CONFLICT … DO UPDATE` encore ambiguës (`ba_intake_limits`, `csp_reports`). Les 22 autres du code sont déjà qualifiées.
- Sa CI est verte (6 contrôles), et son contrôle `live` est le constat de la panne.

**Reste (Matt ou une personne)**
- Fusionner la PR 308 en premier : sans elle, aucune demande publique n'aboutit. Ensuite, les PR 310 et 300.
- Taper le code de connexion du compte client de test. Créer ensuite le dossier, choisir le forfait, puis voir Stripe Checkout retirer 10 % avec FIRST10, sans payer.
- Ouvrir une session avocat déjà active pour la carte du dossier offert le 8 décembre.
- Relier le Stripe de BesoinAvocat au connecteur pour lire la restriction « première transaction ».
- Activer D-060 : routeur d'identité, crochet Supabase, liste d'autorisation et secret.
- Fournir la preuve en direct de l'invitation #297 avec un vrai compte client.
- Faire relire juridiquement les politiques EN et ES.
