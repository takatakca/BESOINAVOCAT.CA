# Invitation directe par courriel + mode invité — phase 2 (2026-12-08)

Ordre de Matt, 2026-12-08 12:48 EST. Deux modes coexistent (« enlève rien ») :
1. **Offre ouverte** — un dossier déclaré prêt est proposé aux avocats de son domaine (déjà en place, inchangée).
2. **Invitation directe (cette PR)** — la personne cliente envoie elle-même, par courriel, une invitation à
   un avocat précis ; l'avocat ouvre le dossier en **mode invité**, sans compte, depuis le lien du courriel.
   L'accès invité n'existe que par ce courriel envoyé par le client.

## Ce qui est livré

- **Vue client du dossier** (`platform/public/app.js`, `caseReadiness` + `openCaseInvite`) : bouton
  « Inviter un avocat précis » en préparation et en dossier prêt. Le dialogue crée un code via
  `POST /api/cases/:id/invitations`, l'affiche **une seule fois**, propose « Copier le code »,
  « Copier le lien invité » et « Écrire le courriel » (lien `mailto:` pré-rempli, objet + corps avec le
  lien invité), et liste/révoque les codes existants. **Le portail n'envoie aucun courriel** : le client
  envoie lui-même depuis sa messagerie.
- **Lien invité public** (`/invitation?code=AV-XXXX-XXXX`, `platform/public/invitation.html/js`) :
  sans connexion ni création de compte, il valide le code et ouvre un aperçu en lecture seule —
  titre, domaine, résumé, **nombre de pièces** — jamais les pièces avant acceptation, jamais l'identité
  de la personne cliente. Bouton « Accepter ce dossier » : il journalise l'intention et renvoie vers
  `/avocat?code=…` (le code est pré-rempli dans le formulaire), où l'avocat crée son espace puis rejoint
  le dossier avec le join existant. L'acceptation invité seule ne donne **aucun accès aux pièces**.
- **Saisie du code avant activation** (`platform/public/avocat.js`) : le formulaire « Rejoindre le dossier
  d'un client » ne s'affichait que dans l'espace avocat activé — un avocat tenant un code ne savait pas
  où le saisir. L'écran d'activation propose désormais « Vous avez un code d'invitation ? » : il ouvre
  l'espace (nom du formulaire d'activation) puis rejoint le dossier en un seul geste. Le dialogue
  « Inviter un avocat » gagne « Copier le lien public » (le lien invité) et « Écrire le courriel ».
- **Routes publiques** (`platform/server.mjs`, avant la résolution d'authentification) :
  `GET /api/guest/invitations?code=…` et `POST /api/guest/invitations/accept` — aucune session,
  aucun cookie, aucun compte créé ; `X-Robots-Tag: noindex, nofollow` ; page `noindex` + `referrer no-referrer`.

## Modèle de sécurité (décision documentée)

- **L'aperçu invité ne brûle jamais le code, et l'acceptation invité non plus.** Seul le join authentifié
  (espace avocat) marque `usedAt`, comme avant. Brûler à la première entrée invité abandonnerait l'avocat
  avant l'acceptation ; brûler à l'acceptation invité casserait le join qui suit (il exige le code).
- Code à usage unique, 14 jours, révocation par la personne cliente, limite de **10 essais par 15 minutes**
  et par code **et** par appelant (429 `GUEST_RATE_LIMIT`), 404 générique `INVITATION_INVALID` identique
  pour code inconnu / expiré / révoqué / utilisé (aucune oracle).
- Aucune donnée client dans les journaux ni les URLs : l'audit note `invitation.viewed` et
  `invitation.guest_accepted` avec sujet `guest` et détails vides ; le code n'est conservé que par son
  empreinte SHA-256 et n'apparaît qu'une fois, à sa création.
- Compromis du `?code=` dans l'URL : le code est la seule clé porteuse du lien. La page est `noindex`,
  `Referrer-Policy: no-referrer`, sans lien externe portant le code ; le code reste révocable et expire
  en 14 jours. Le client ne doit transmettre le lien que par un canal qu'il juge sûr.

## Vérifications du tour en direct (12:51–12:55 EST) — corrections de lecture

- **« Copier le lien public » n'existait pas** à `main` 48cc411 : le code ne contenait que « Copier le code »
  et aucune route publique d'invitation. Le lien public est créé par cette PR (dialogues client et avocat).
- **Le formulaire de code n'existait pas avant activation** : confirmé dans `avocat.js` (`joinPanel` rendu
  seulement dans l'espace activé) — corrigé par la saisie de code dans l'écran d'activation.
- **Le texte d'`/avocat` renvoyait au « bouton Inviter un avocat de votre dossier »**, absent de la vue
  client : le bouton est ajouté par cette PR, le texte devient vrai (les deux, bouton + texte conservé).

## Frictions du tour, corrigées dans la même PR

- **(c) « Mon forfait » absent de Réglages** : `paintBilling` (`live.js`) masquait toute la section quand
  le compte n'était pas facturé (`!o.billed`). La section reste désormais visible avec l'état réel :
  compte non facturé (responsable, équipe), aucun forfait client applicable. **Écart 3 dossiers / Découverte
  1 dossier, expliqué** : la limite de dossiers ne s'applique qu'aux comptes clients quand la facturation
  est appliquée (`billing.mjs` `checkCaseCreate` : pas de limite si le compte n'est pas un compte client) ;
  le compte responsable n'est pas plafonné — ce n'est pas un bug, c'est désormais affiché.
- **(d) Identité** : le portail ne conservait ni n'affichait le courriel de la session (l'identité est un
  sujet opaque vérifié par l'autorité TAKATAK). Le panneau « Session » de Réglages le dit désormais :
  identité vérifiée par l'autorité TAKATAK (connexion Google ou code reçu par courriel), courriel non affiché ici.
- **(e) Aide** : DocuSign retiré de la liste des intégrations promises (aucune tuile tant que ses identifiants
  ne sont pas configurés côté serveur ; DocuSign n'est pas activé par cette PR).
- **(f) Appels** : les boutons « Appeler · Téléphonie MIMT », « Équipe · appel de groupe » et le menu d'aide
  disaient « actif » dès que MIMT Connect était raccordé, alors que la ligne publique n'est pas configurée.
  Ils disent désormais « actif » seulement si MIMT est raccordé **et** la ligne publique configurée, sinon
  « ligne publique à venir » (ou « à raccorder »). La tuile d'intégration « Téléphonie MIMT » garde son
  propre état (l'intégration elle-même est bien raccordée).
- **(g)** « Messages » → « Échanges » dans l'aide (nom de la barre latérale).
- **(h)** Placeholder « Formation TAKATAK Academy · lien à confirmer » retiré de la visite guidée :
  aucune adresse n'est documentée, aucune n'est inventée, rien n'est affiché.
- **(i) `/demande`** : la vérification de la réception en ligne n'avait pas de délai — l'état
  « Vérification de la réception en ligne… » pouvait rester indéfiniment si le catalogue ne répondait pas.
  Délai de 15 s, puis repli sur l'état fermé (comme après une erreur réseau).
- **(j) Voyants** : courriel « configuré · sans suivi de livraison », sauvegarde « non suivie ici ».
  La règle reste : jamais de vert pour ce que le portail ne peut pas vérifier (tests mis à jour).

## Non fait, à décider ou à faire par Matt

- **(a) Aperçu anonyme des dossiers prêts avant inscription** (un avocat voit les dossiers sans ouvrir son
  espace) : **option seulement, non implémentée** — décision de Matt requise (elle touche au modèle d'accès).
- **(b) Harmony sans résumé** (« Aucun résumé pour l'instant ») : rien n'est inventé — **action de Matt** :
  rédiger quelques phrases de résumé pour le dossier Harmony Movers (1 024 pièces).
- **Recette restante après déploiement** : avec un vrai compte avocat, vérifier Harmony dans « prêts à
  accepter » et les pièces masquées avant acceptation ; vérifier le lien invité de bout en bout
  (code reçu par courriel → aperçu → acceptation → création de l'espace → join → pièces visibles).
- **Bascule PostgreSQL exclue** de cette PR (en attente du « vas-y » spécifique de Matt) ; rien n'est
  fusionné (PR vers `main` seulement).

## Tests

- Nouveau `platform/test/guest-invitation.test.mjs` (5 tests) : création côté client et code affiché une
  seule fois ; aperçu invité (titre, domaine, résumé, nombre de pièces, aucune pièce, aucune identité
  client, aucun cookie) et code toujours ouvert après aperçu ; 404 générique pour code inconnu / expiré
  (horloge avancée de 15 jours) / révoqué / utilisé ; acceptation invité = intention journalisée, code
  toujours ouvert, join ensuite puis lien fermé ; limite de 10 essais (429 `GUEST_RATE_LIMIT`) ;
  pages `/invitation` et `/invitation.js` servies ; présence du bouton client, du `mailto:` et du
  formulaire de code avant activation (vérifications statiques).
- `platform/test/demande.test.mjs` : la vérification de la réception ne reste pas bloquée (délai).
- `platform/test/cockpit.test.mjs` : nouveaux libellés des voyants, placeholder Academy retiré.
- Suite complète du portail : voir le rapport de la PR (nombres exacts).

## Mise à jour 2026-12-10 23:49 EST — accès direct au dossier, inscription après seulement

Matt a testé lui-même un lien d'invitation et constaté que le flux forçait la création d'un espace
avocat avant de voir les pièces. Sa décision, mot pour mot : « quand il clique sur le lien-là, ça
devrait bypasser l'inscription, ça doit automatiquement le rentrer dans mon dossier parce qu'il y
aura pas des avocats qui vont vouloir s'inscrire pour le voir... ils vont vouloir voir qu'est-ce
qu'il y a à voir pis après ça, même qu'ils log out, s'ils vont vouloir retourner, c'est là qu'on
peut aller lui proposer créer votre compte pour continuer à consulter ces dossiers... pour la
première fois qu'il clique là ça rentre directement, il a accès au dossier direct. Une chance j'ai
vérifié parce que sinon l'avocat il aurait juste dit fuck that. »

Ce qui change (branche `invitation-sans-inscription-2026-12-10`) :
- Le premier clic sur un lien valide rentre **directement dans le dossier invité**, pièces listées
  et téléchargeables, en **lecture seule**, sans compte ni mot de passe
  (`GET /api/guest/invitations?code=…` renvoie le dossier + la liste des pièces;
  `GET /api/guest/invitations/documents/:id/download?code=…` sert la pièce, bornée à ce seul dossier).
- La consultation ne brûle pas le code : le même lien rouvre le dossier pendant sa validité
  (14 jours), jusqu'à révocation, expiration ou join authentifié. Les codes déjà créés bénéficient
  du nouveau flux sans être recréés.
- La création de compte est **proposée après** la consultation (bandeau dans le dossier et écran de
  sortie « Créez votre compte pour continuer à consulter ce dossier »), jamais exigée pour consulter.
  Si l'avocat crée son compte, le rattachement passe par le join existant avec le même code.
- Sécurité inchangée par ailleurs : 404 générique, limite d'essais, révocation = accès coupé,
  isolation stricte au dossier invité, aucune écriture invité, accès et téléchargements journalisés.
- Les deux modes du 2026-12-08 coexistent toujours : offre ouverte aux avocats du domaine et
  invitation directe à un avocat précis.

## Preuve LIVE du 11 décembre 2026 (06:00 UTC) — accès direct sans inscription : VÉRIFIÉ en production

Par Claude (session 01Hdrs2VvZzrZmkCsUdbdBW8, signé Taktak), sur ordre de Matt relayé à 00:31 HNE.

**1. Le portail sert bien le correctif (#297).**

| Contrôle | Résultat |
|---|---|
| Déploiement Coolify de `e00590d` | « Success », 35 min 15 s. Il a attendu derrière deux autres déploiements du même serveur (`vps1` construit un projet à la fois); terminé vers 05:56 UTC |
| `/api/health` à 05:58 UTC | `status ok`, `databaseEngine postgres`, **`runtimeSha` = `e00590d4440219b00055dfc82b905ec8da957e83`** (le commit de fusion de #297) |
| `/invitation.js` servi | 10 957 octets, SHA-256 `58e92fd10da63ba0…` : identique au fichier de `main`. À 05:32 UTC, avant le déploiement, c'était encore l'ancien fichier (8 123 octets, `e10b3b84…`) |
| `/avocat.css` servi | SHA-256 `d4455804db0c1d07…` : identique à `main` |
| Route de téléchargement invité | Avant : 401 (route inconnue). Après : répond par elle-même (400 sur un identifiant invalide, 404 sur un code inconnu) |

**2. Clic test avec un code neuf, créé pour ce test.** Aucun code de Matt ni de son ami n'a été lu ni utilisé.

Comme aucune session n'est ouverte dans le navigateur piloté, le code a été créé dans le conteneur du portail (terminal Coolify) par les fonctions du portail lui-même (`store.createCase`, `store.addDocument`, `accounts.createInvitation`), sur un **dossier fictif** : espace `qa-invitation-20261211`, dossier `e2dd0d8b-baca-43d0-ad35-b98ed80a4ef6` « DOSSIER DE TEST - invitation sans inscription (2026-12-11) », deux pièces texte de 53 octets (« Données fictives. Aucun client réel. »), invitation `395d62fb-eab4-4651-9d82-9a858f9599e6`, valide jusqu'au 25 décembre 2026. Le code lui-même n'est écrit dans aucune note.

| Attendu par Matt | Constat à 06:01 UTC |
|---|---|
| Le dossier s'ouvre directement, sans inscription | **Oui.** Le lien ouvre le dossier : « accès direct, sans compte », « Vous êtes entré directement dans ce dossier, en lecture seule, sans créer de compte ». Aucun champ courriel ni mot de passe. Aucun témoin, rien dans le stockage du navigateur |
| Pièces visibles | **Oui.** « 2 pièces en lecture seule » listées; les deux se téléchargent (200, contenu exact) |
| Aucun autre dossier accessible | **Oui.** Avec le code de test, la pièce d'un autre dossier répond 404, le même refus que pour un code inconnu. `/api/cases`, `/api/me`, `/api/lawyer/ready-cases` et le dossier de test par la route connectée : 401 |
| Déconnexion = proposition de créer un compte | **Oui.** « Quitter le dossier » affiche « Vous avez quitté le dossier… » puis « Créez votre compte pour continuer à consulter ce dossier », avec « Créer mon compte avocat » et « Retourner au dossier ». Les pièces ne sont plus affichées |
| Retour par le même lien | Le dossier se rouvre directement (D-061), avec la proposition de compte en bas de page, sans formulaire imposé |

**À savoir.**
- Le dossier fictif et son invitation restent en production (invitation ouverte jusqu'au 25 décembre) pour que Matt puisse refaire le clic. Rien n'est supprimé sans son accord; l'invitation peut être révoquée.
- Le bouton « Accepter ce dossier » n'a pas été cliqué : il écrit dans le dossier.
- La création de compte après la sortie n'a pas été menée (elle demande un code reçu par courriel).
- Vu en passant, largeur 1 107 px : la bulle d'aide « ? » recouvre le bord droit du bouton « Quitter le dossier » tant que la page n'est pas défilée.
- Chaque commit sur `main` redéploie le portail (35 minutes cette nuit). Cette note est donc sur une branche.

## Suite du 11 décembre 2026 (14:24–14:26 UTC) — révocation et journal : VÉRIFIÉS en production

Par Claude (session 01Hdrs2VvZzrZmkCsUdbdBW8, signé Taktak). Portail en service : `runtimeSha` `1e26991ac2d35f071ebc33020c4d82edb940ff98`, `databaseEngine postgres`. Même dossier fictif que ci-dessus. Aucun code de Matt ni de son ami; les codes de test ne sont dans aucune note.

Une **deuxième invitation de test** a été créée à 14:24:10 UTC sur le dossier fictif, par la fonction du portail (`accounts.createInvitation`), puis révoquée.

| Étape | Constat |
|---|---|
| Lien neuf, ouvert sans compte | Le dossier s'ouvre directement : titre, « accès direct, sans compte », 2 pièces, aucun formulaire d'inscription, proposition de compte présente. 0 témoin, 0 entrée dans le stockage du navigateur |
| Téléchargements | Les deux pièces : 200, contenu exact |
| Pièce d'un autre dossier, avec ce code | 404 `INVITATION_INVALID`, le même refus que pour un code inconnu |
| Appels faits par la page | Un seul : `GET /api/guest/invitations`, 200 |
| Aucune session créée | Avec les témoins du navigateur joints : `/api/me`, `/api/cases`, `/api/lawyer/me`, `/api/lawyer/ready-cases` et le dossier de test par la route connectée répondent tous 401 |
| **Révocation** à 14:25:24 UTC (`accounts.revokeInvitation`, statut `revoked`) | Le même lien affiche « Invitation invalide. Ce lien n'est plus valide… », 0 pièce. L'aperçu et le téléchargement répondent 404, sans distinguer « révoqué » d'« inconnu » |
| La première invitation (06:00 UTC) | Toujours ouverte : 200, 2 pièces, lecture seule |

**Journal du dossier de test, lu dans la base** : `case.created` 1, `document.version_added` 2, `invitation.created` 2, `invitation.revoked` 1, `invitation.viewed` (invité) 6, `document.downloaded` (invité) 4. Les consultations et les téléchargements par invitation sont donc journalisés. Une tentative refusée (pièce d'un autre dossier, lien révoqué) n'est pas journalisée comme un accès.

**Laissé en production** : le dossier fictif (espace `qa-invitation-20261211`), la première invitation (ouverte jusqu'au 25 décembre, pour que Matt refasse le clic) et la deuxième (révoquée). Suppression ou révocation sur son accord.

**Défaut signalé plus haut** (la bulle d'aide recouvre « Quitter le dossier ») : une autre session Claude a ouvert la PR 300 pour le corriger.
