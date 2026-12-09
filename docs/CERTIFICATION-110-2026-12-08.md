# CERTIFICATION 110 % — BESOINAVOCAT — PASSE 1 (2026-12-08)

Portail : https://portail.besoinavocat.ca — Compte testé : takatak.ca@gmail.com (Google).
Passe 1 navigateur : 2026-12-08 13:49–13:58 EST. Verdict passe 1 : **PAS VERT**.
Tour de Matt lui-même : 2026-12-08 ~14:05 EST (section « Tour de Matt » ci-dessous).
Corrections code (cette branche `certif-fixes-pass1`, base 294d267 = Phase 2 invité + main) :
locales seulement — ni fusion, ni déploiement, ni PR. Santé en passe 1 : `databaseEngine: sqlite`,
`identityConfigured:false`, `apiKeysConfigured:false`, `assistantConfigured:false`, `docusign:false`,
`publicLine:false`, `telephonyConfigured:true`, Zoom / Microsoft 365 / Google / Clio / QuickBooks connectés.

Règle : rien n'est affirmé depuis les notes — chaque ligne ci-dessous est vérifiée dans le code
de la base 294d267 (ou marquée « à retester en production » pour la passe 2).

## 1. Tableau de la passe 1

| Fonction | Testé | Résultat | Preuve | Item de correction |
|---|---|---|---|---|
| Connexion Google | oui | VERT | session ouverte, dossier suivi | — |
| Dossiers et pièces | oui | VERT | 3 dossiers ; Harmony 1 024 pièces ; pièce « 25 engagements du 5 octobre 2026 — suivi et réponses (V2) » ouverte en entier (5,8 Ko, V1) ; Chronologie 1 026 événements | — |
| Offre « Vers votre avocat » | oui | VERT | « Prêt depuis le 8 déc. 2026, 12 h 46 », inchangée | — |
| Dialogue invité /avocat | oui | VERT (passe 1) | dialogue seul, fermé sans code créé | voir « Tour de Matt » : échec en 503 à 14:05, corrigé ci-dessous |
| Lien invité /invitation | oui | 404 attendu (pré-Phase 2) | la page n'existait pas en production | Phase 2 (vérifié §2) |
| Communications / Échanges | oui | PARTIEL | 0 message, zone de rédaction présente | — |
| Guide / aide / recherche globale | oui | PARTIEL | pas de champ de chat libre, 4 boutons prédéfinis ; recherche : « Recherche locale… Aucune IA n'est utilisée. » | assistant IA (§5), classement (§3.1) |
| Assistant IA génératif | oui | **ROUGE — CRITIQUE nº 1** | `assistantConfigured:false` ; « L'IA générative reste à connecter. » | hors périmètre ici (§5) |
| « Mon forfait » en Réglages | oui | **ROUGE (pré-Phase 2)** | section absente en production | Phase 2 (vérifié §2) |
| Sécurité de mon compte | oui | **ROUGE** | « Action impossible — La connexion est momentanément indisponible » alors que l'utilisateur est connecté | corrigé §3.4 |
| Téléphonie / rendez-vous | oui | **ROUGE** | aide « Appeler · Téléphonie MIMT actif » vs service « À connecter » ; Rendez-vous renvoie vers une connexion Zoom déjà faite ; aucun 855 (`publicLine:false`) | corrigé §3.3 |
| « Inviter un avocat » (vue client) | oui | **ROUGE (pré-Phase 2)** | bouton absent de la vue client du dossier | Phase 2 (vérifié §2) |
| Session sur pagination | oui | **ROUGE** | ~13:51 EST, « Afficher les résultats suivants » → page publique « Se connecter » ; reconnexion Google restaure | corrigé §3.2 |
| Classement de recherche | oui | **ROUGE** | « 25 engagements » : 25 résultats, document exact absent de la 1re page ; « négociation » : document exact en position 26/27 | corrigé §3.1 |
| Lenteurs | oui | PARTIEL | Chronologie / Appels / Réglages ~10–15 s (« Lecture de la chronologie… », « Chargement… ») | amélioré §3.7 |
| Recherche : lien plein-texte du guide | oui | À VÉRIFIER | guide étape 1/7 promet un lien « en bas des résultats » vers la recherche dans le texte des pièces | vérifié existant §3.1 |
| Prix /forfaits | oui | VERT | cohérents avec la page d'accueil (Découverte 0 $, Membre 150 $/an ou 19 $/mois, Premium 390 $/an ou 49 $/mois, Avocat 3 600 $/an ou 450 $/mois, espace +5 $/mois par 50 Go, module intégrations 30 $ + 190 $/an ou 24 $/mois) | — |
| Fautes / textes | oui | MINEUR | « 7 résultats localaux » ; « Formation TAKATAK Academy · lien à confirmer » ; « Langue et thème — bientôt » | corrigés §3.5, §3.6 ; Academy = Phase 2 (§2) |
| Non testé (volontaire) | non | — | connexion par code courriel, inscription client/avocat, ouverture d'espace avocat : tests navigateur passe 2, sur compte de test | passe 2 |

## 2. D'abord vérifié : ce que la Phase 2 avait déjà corrigé (base 294d267)

La passe 1 a testé la production AVANT le déploiement Phase 2 : ces items ne pouvaient pas y apparaître.
Chacun est vérifié PRÉSENT dans le code de la base — la passe 2 les retestera en production.

- « Mon forfait » visible pour un compte non facturé : `platform/public/live.js` `paintBilling` —
  `if (!o.billed)` garde la section visible avec l'explication (les limites Découverte ne visent
  que les comptes clients). Le renvoi de /forfaits aboutit.
- Bouton « Inviter un avocat précis » dans la vue client du dossier : `platform/public/app.js`
  `openCaseInvite` / `renderCaseInvite` (code affiché une seule fois, Copier le code / Copier le
  lien invité / mailto pré-rempli, liste + révocation ; le portail n'envoie rien).
- Page /invitation : `platform/public/invitation.html` + `invitation.js`, routes serveur
  (`server.mjs` : `/invitation`, `/api/guest/invitations`).
- Placeholder Academy retiré : aucune occurrence de « lien à confirmer » dans `public/` ni `lib/`
  (seul un commentaire de code rappelle qu'aucune adresse n'est documentée).
- Badges d'appel « actif » seulement si MIMT raccordé ET ligne publique configurée :
  `callBadge()` (`app.js:1534`), utilisé par les boutons d'appel, la console Équipe et l'aide.
- Voyants rewordés : courriel « configuré · sans suivi de livraison », sauvegarde « non suivie
  ici » (`app.js:942-944`) — jamais de vert pour ce qui n'est pas vérifié.
- « Messages » → « Échanges » dans l'aide (`public/aide.html:29`).
- DocuSign dans l'aide : une seule phrase conditionnelle (`aide.html:42` — n'apparaît dans
  « Intégrations » que si ses identifiants sont configurés côté serveur) ; aucune tuile.
- Lien plein-texte du guide : le bouton « Chercher … dans le texte des pièces » existe en bas
  des résultats de recherche locale (`app.js` `paintLocalSearch`, `data-action="cockpit-fulltext"`)
  et son gestionnaire ouvre la recherche globale et lance la recherche (`openSearch('all')` +
  `runSearch`). Vérifié en code ; à retester en production.

## 3. Corrections de cette branche

### 3.1 [MOYEN] Recherche — classement (`platform/lib/search.mjs`)

- Cause : aucun classement — tri par dossier / pièce / page. De plus les correspondances de
  documents (nom) arrivaient toujours après toutes les correspondances de pages (texte).
- Correctif : rang SQL sur le titre plié (0 titre exact, 1 titre qui commence par la requête,
  2 titre qui contient tous les termes, 3 titre qui contient au moins un terme, 4 texte seul),
  puis position du premier terme dans le titre, puis ordre stable (dossier, pièce, page) pour
  une pagination déterministe ; les deux flux (pages, documents) sont fusionnés en JavaScript
  par le même rang (borné à `offset + limit + 1` par flux, le +1 servant de témoin pour
  `hasMore`), la citation de page gardant la priorité sur le même document.
- Preuve : banc synthétique 1 024 pièces — « négociation » : le document exact
  « Dossier financier et négociation A-Z — Harmony Movers — 2026-11-12 » passe **nº 1 sur 25**
  (absent de la 1re page / position 26 avant) ; « 25 engagements » : le document exact en tête ;
  pagination stable sur 2 pages, sans doublon.
- Test : `platform/test/search.test.mjs` — « title matches rank before text-only matches,
  exact title first » (8/8 dans ce fichier).
- Suivi (non implémenté ici, chantier plus gros) : recherche plein-texte avec citations de pages
  — aujourd'hui les résultats de texte n'ont pas de page citée quand la correspondance est dans
  le nom / la catégorie / la référence (« Correspondance documentaire · aucune page citée »).

### 3.2 [MOYEN] Session perdue sur pagination + indicateur de progression (`platform/public/app.js`)

- Enquête : `api()` fermait la session (`clearSession()` + retour à la page publique) sur
  N'IMPORTE QUEL 401 d'une route non-auth. Côté serveur, `resolve()`
  (`platform/lib/browser-session.mjs`) SUPPRIME la session stockée quand le fournisseur refuse
  (401/403) — comportement de sécurité intentionnel, épinglé par le test
  « provider denial after login invalidates the local session instead of trusting cached
  identity » (`test/browser-session.test.mjs`). On ne change pas ce comportement ici : un test
  qui casse à cause du changement imposerait de corriger le changement, pas le test.
- Correctif : une seule relance de la même lecture sur 401 (GET/HEAD uniquement, sauf `/api/me`
  et sauf `/api/auth/*` — le code courriel compte ses essais côté serveur, on ne relance jamais
  une tentative de connexion). Si la relance aboutit, la session est gardée ; si elle répond
  encore 401, la session est fermée comme avant. Une seule relance aussi sur 503 (voir §4).
  La relance réutilise le même appel réseau : le dépôt n'autorise que `api()` et `/api/health`
  comme appels `fetch` (assertion source `test/cockpit.test.mjs` — un premier correctif par
  revérification `fetch('/api/me')` l'a violée et a été remplacé par cette relance).
- Limite honnête : si le fournisseur refuse une fois pendant `resolve()`, la session est déjà
  supprimée côté serveur — ni la relance 401 ni une revérification ne la sauvent. Le cas
  résiduel (un refus fournisseur = session détruite) relève d'une décision de sécurité
  (grâce serveur : revérifier une fois avant de supprimer) à prendre par la session sécurité
  (ÉCRAN 8), avec mise à jour du test épinglé — pas d'un changement silencieux ici.
- Indicateur : quand la recherche est en attente sans résultats, la vue affiche désormais
  « Recherche en cours… » (`role="status"`) au lieu du texte d'aide statique ; le bouton
  « Afficher les résultats suivants » affichait déjà « Chargement… ».
- Tests : `platform/test/workspace-search.test.mjs` — 401 isolé (relance réussie, session
  gardée), 503 passager (relance réussie, jamais déconnecté), 401 confirmé (fermeture après
  une relance), état de progression, faute « locaux » (voir §3.5).

### 3.3 [HAUT] Contradictions téléphonie / rendez-vous (`platform/public/app.js`)

- Correctifs (tous dérivés de l'état réel `mimtConnected()` / `mimtBadge()`,
  `capabilities.telephony.configured`) :
  - Métrique Rendez-vous « Service téléphonique » : badge `à raccorder` / `actif` au lieu du
    « À connecter » codé en dur ; pied « Appels par MIMT Connect » quand raccordé.
  - Carte de rendez-vous téléphonique : « Service téléphonique raccordé · appels par MIMT
    Connect » quand raccordé, sinon « Service téléphonique non connecté · aucun appel lancé ».
  - Dialogue « Planifier un rendez-vous » : option « Téléphone — service raccordé (MIMT) »
    quand raccordé, sinon « service non connecté ».
  - Bouton « Planifier un rendez-vous » désactivé pour le client : il porte désormais
    `title="La planification est réservée à l’avocat ou au responsable du dossier."` — le
    comportement (réservé à l'avocat / responsable, `canApprove()`) est voulu, l'état
    l'explique sans renvoyer vers une connexion déjà faite. Le panneau précise déjà « Un
    avocat ou responsable habilité planifie les rendez-vous. »
  - Vue Équipe : l'intro ne dit plus « Le numéro public fait sonner… » au présent quand la
    ligne n'existe pas — elle dit « La ligne publique n’est pas encore configurée : aucun
    appel du public n’arrive pour l’instant. » (conditionnée par `frontPublicLine()`).
- Vérifié, non reproduit dans le code : la phrase exacte « Connecter Zoom (OAuth) dans
  Intégrations » n'existe nulle part dans `public/` ni `lib/` — la passe 1 paraphrasait. La
  confusion venait des textes codés en dur ci-dessus (corrigés) et du fait que la création
  d'une réunion Zoom depuis un rendez-vous est réservée à l'avocat (`appointmentIntegrations`,
  `canApprove()`), alors qu'Intégrations montre Zoom « Connecté » — c'est le comportement
  voulu (chaque avocat relie son propre compte), désormais sans texte contradictoire.
- Ligne publique 855 — état exact :
  - La carte (855) de l'accueil est masquée tant que `/api/health` n'annonce pas `publicLine`
    (`frontLive()`, `FRONT_PUBLIC_LINE`) ; les mentions fines dans l'espace de travail disent
    honnêtement « La ligne publique (855) 3-AVOCAT n’est pas encore configurée ».
  - **Seule exception restante : les pages légales affirment le numéro au présent** —
    `public/conditions.html:64` (« Les appels… passent par le partenaire MIMT à partir du
    numéro public de BesoinAvocat, (855) 3-AVOCAT. Ils sont facturés à la minute… ») et
    `public/confidentialite.html:52` (« …à partir du numéro public de BesoinAvocat,
    (855) 3-AVOCAT (855 328-6228). Ils sont facturés à la minute… »), alors que
    `publicLine:false`. Texte juridique : NON touché ici — décision de Matt (retirer la mention
    tant que la ligne n'est pas vérifiée, ou la faire vérifier).
  - Ce qu'il manque pour `publicLine:true` (`platform/lib/telephony.mjs` `publicLine()`) :
    clé MIMT prête (`config.ready`) + numéro public configuré + équipe configurée + groupe de
    chasse MIMT accepté sur ce numéro avec des membres (`group.did === publicNumber &&
    group.members > 0`). Le numéro 855-328-6228 existe côté MIMT (groupe) ; lequel des quatre
    manque en production relève de la configuration serveur (volet MIMT / intégrations), pas
    du code.
  - Le panneau latéral « Services complémentaires » (« Appels et voix — À connecter ») n'est
    pas une contradiction : c'est l'option « Téléphone intégré » du catalogue des modules
    (`lib/addon-catalog.mjs` — « Appels dans l’application à préparer »), distincte de
    l'intégration téléphonie MIMT.
- Tests : `platform/test/workspace-communications.test.mjs` — métrique selon l'état MIMT,
  carte téléphone, bouton Planifier (rôle client), option du dialogue (14/14 dans ce fichier).

### 3.4 [HAUT] Réglages — Sécurité de mon compte (`platform/public/live.js`, `platform/lib/browser-session.mjs`)

- Cause racine (même que le dialogue Inviter, voir §4) : `resolve()` lève 503
  `IDENTITY_UNAVAILABLE` (« La connexion est momentanément indisponible. ») quand la
  vérification de la session auprès du fournisseur échoue transitoirement. La section
  `paintSecurity` appelait `/api/security/activity` sans filet : l'erreur générique
  `paint()` affichait « Action impossible » sans aucun moyen de réessayer.
- Correctifs :
  - `paintSecurity` : sur échec, le panneau affiche l'erreur + « Votre session reste ouverte :
    la vérification n’a pas abouti, réessayez. » + bouton « Réessayer »
    (`data-live-action="security-retry"` → `repaint('security')`).
  - `resolve()` : le message 503 est rewordé en « La vérification de la session est
    momentanément indisponible. Réessayez dans un instant. » — statut 503 et code
    `IDENTITY_UNAVAILABLE` inchangés (tests `api.test.mjs`, `identity.test.mjs` intacts) ;
    le chemin de connexion garde « La connexion est momentanément indisponible. » (là,
    l'utilisateur n'est pas encore connecté).
  - `api()` : une lecture en 503 est relancée une seule fois (voir §4) — dans la plupart
    des cas passagers, le panneau ne verra même pas l'erreur.
- Voyants : déjà corrigés par la Phase 2 (§2) — courriel « configuré · sans suivi de
  livraison », sauvegarde « non suivie ici », jamais de vert non vérifié. Rien à refaire.
- Test : `platform/test/live-security.test.mjs` (nouveau, `live.js` en machine virtuelle,
  pont factice) — échec puis « Réessayer », rechargement du panneau au clic.

### 3.5 [BAS] Faute de frappe (`platform/public/app.js`)

- « 7 résultats localaux » → « locaux » (singulier « 1 résultat local ») dans la recherche
  locale du tableau de bord (`paintLocalSearch`). Vérifié : aucune autre occurrence de
  « localaux » dans le dépôt.
- Test : `workspace-search.test.mjs` — pluriel et singulier.

### 3.6 [BAS] « Langue et thème — bientôt » (`platform/public/app.js`)

- Reformulé honnêtement, sans date : « Le choix de la langue et du thème n’est pas encore
  proposé dans l’espace de travail. L’accueil propose déjà le français, l’anglais et
  l’espagnol. » Le sélecteur de langue existe sur l'accueil déconnecté (`?lang=`), l'espace
  de travail est en français — on ne construit pas l'i18n complète ici.

### 3.7 [MOYEN] Lenteurs (`platform/lib/store.mjs`, `platform/lib/case-timeline.mjs`)

- Cause mesurée : `store.details()` décore chaque pièce (`publicDocument` : une requête
  « même empreinte » + une recherche de métadonnées d'import PAR pièce, sérialisées par la
  file unique de l'adaptateur) — 1 024 pièces = 1 024 requêtes avant d'afficher quoi que
  ce soit ; `timeline.list()` appelait `details()` puis `access()` une seconde fois.
- Correctif : `store.timelineData(user, caseId)` — seules les colonnes que la chronologie
  affiche (nom, date, version, état, auteur) en trois requêtes ; `case-timeline.list()`
  l'utilise et prend le rôle dans la même lecture. `details()` reste le chemin du centre
  de commandement (décoration complète conservée).
- Preuve : banc synthétique 1 024 pièces — `timeline.list()` : **295 ms → 7 ms** en local ;
  `details()` inchangé (58 ms à chaud sur ce banc). La chronologie retourne les mêmes
  événements (1 025, plafonnés à 400 affichés).
- Cause résiduelle probable en production (10–15 s observés) : chaque panneau vivant fait
  sa propre vérification d'identité auprès du fournisseur (un aller-retour
  Supabase `/auth/v1/user` par requête) + premier remplissage du cache de recherche pliée.
  Une mise en cache de la vérification d'identité côté serveur demanderait une revue de
  sécurité — suivi, hors périmètre ici. Les états de chargement existent déjà
  (« Lecture de la chronologie… », « Chargement… », `aria-busy`).

## 4. Tour de Matt lui-même (~14:05 EST) — recoupement

### 4.1 Dialogue « Inviter un avocat » : échec « connexion momentanément indisponible »

- **Même cause racine que la section Sécurité** : `openCaseInvite()` charge
  `GET /api/cases/:id/invitations` ; l'appel passe par `resolve()` qui lève 503
  `IDENTITY_UNAVAILABLE` quand la vérification de session auprès du fournisseur échoue
  transitoirement. Le dialogue affichait alors le message brut, sans réessai.
- **Intermittent, pas lié à un appel précis** : la passe 1 (13:49–13:58) a ouvert le dialogue
  sans erreur ; Matt l'a vu échouer ~14:05. Un 503 isolé dépend du moment de la vérification,
  pas du dialogue lui-même (le code du dialogue n'a pas changé entre les deux).
- **Le déploiement Phase 2 ne change pas la donne** : fusion 14:00:52, déploiement en cours
  à 14:05 — `resolve()` et le message 503 sont identiques avant/après ; la coïncidence de
  timing n'est pas la cause (un redémarrage de conteneur ne produit pas de 503 fournisseur).
- **Correctifs dans cette branche** :
  - `api()` : une lecture en 503 est relancée une seule fois, sans rien afficher — le
    chargement du dialogue (et de chaque panneau) survit à un échec isolé.
  - Dialogue : en cas d'échec persistant, l'état d'erreur propose désormais « Réessayer »
    (`data-action="case-invite-retry"` → rouvre le dialogue) en plus de « Fermer ».
  - Message 503 rewordé (§3.4) : la prochaine occurrence dira « La vérification de la
    session est momentanément indisponible. Réessayez dans un instant. »
- Tests : `workspace-search.test.mjs` — dialogue Inviter (relance automatique 503, état
  d'erreur avec bouton, clic « Réessayer » qui recharge la liste).

### 4.2 Barre de menu qui rogne le tiers gauche des titres (« HARMONY MOVERS » lu « MOVERS »)

- Chantier visuel (branche `visuel-dashboard`, CSS / shell du tableau de bord) — **pas touché
  par cette branche** : aucun fichier CSS ni règle de mise en page n'est modifié ici, et la
  cause n'est dans aucune règle que cette branche touche. Signalé pour l'agent visuel et la
  passe 2 (à vérifier sur ordinateur et mobile après déploiement).

### 4.3 Suivis notés (hors périmètre, à ne pas corriger ici)

- **Compte connecté sans nom ni courriel** : `/api/me` ne renvoie que l'identité
  d'habilitation (locataire / rôle), pas le courriel ni le nom — voulu : le portail
  n'affiche pas le courriel dans les Réglages (Phase 2). Le serveur connaît le courriel au
  moment de la connexion (`verifiedUser`) mais ne le conserve pas dans l'identité de
  session. Afficher le nom / courriel du compte demande une décision produit + vie privée
  de Matt — suivi, pas de changement silencieux.
- **Code d'appel : plus de 6 minutes à apparaître** : le code anti-usurpation est un TOTP
  recalculé toutes les 5 minutes (`lib/call-verification.mjs`, `PERIOD_SECONDS = 300`) ; le
  panneau « Vérifier qui vous appelle » (`live.js` `paintCallVerify`) charge le code à
  l'affichage et ne le rafraîchit qu'à son expiration. En cas d'échec du premier chargement
  (503), le panneau reste en erreur **sans nouvelle tentative jusqu'au prochain rendu** —
  d'où l'impression que le code « n'apparaît pas ». La relance 503 automatique (§4.1)
  atténue le cas d'un échec isolé ; une relance planifiée du panneau en échec est un suivi
  (volet live).
- **Harmony sans résumé** : dépend du texte produit par la session « dossiers et pièces »
  (ChatGPT, mwb130890) à partir des 1 024 pièces — rien à inventer ici. En attente du texte.

## 5. Hors périmètre — état exact pour les autres volets

- **Assistant IA génératif (item CRITIQUE nº 1, ÉCRAN 13)** : le code et la route existent
  (`platform/lib/assistant.mjs` — `assistantConfiguration`, `configured()`, `ask` vers
  l'API Anthropic). Il manque **uniquement la clé** : `BESOINAVOCAT_AI_API_KEY` à poser
  dans Coolify (clé Anthropic `sk-ant-…`, 20–400 caractères) ; `BESOINAVOCAT_AI_MODEL`
  optionnel (`claude-…`, sinon modèle par défaut). Aucune clé inventée ici.
  `apiKeysConfigured:false` est autre chose : `BESOINAVOCAT_API_KEYS` non posé
  (`lib/api-keys.mjs`, clés développeur) — distinct de la clé assistant.
- **DocuSign** (`false`), **`identityConfigured`** (`false`) : tels quels, hors périmètre.
- **Recherche plein-texte avec citations de pages** : suivi (§3.1).
- **Mise en cache de la vérification d'identité côté serveur** : suivi sécurité (§3.2, §3.7).
- **Ligne 855 dans les pages légales** : décision Matt (§3.3).
- **Tests navigateur passe 2 sur compte de test** (code courriel, inscription client/avocat,
  ouverture d'espace avocat) : à faire en production après déploiement — jamais sur le
  compte réel de Matt.

## 6. Fichiers changés (cette branche)

| Fichier | Changement |
|---|---|
| `platform/lib/search.mjs` | classement par titre (SQL + fusion des flux) |
| `platform/public/app.js` | relances 401/503 dans `api()` ; indicateur « Recherche en cours… » ; faute « locaux » ; métrique / carte / dialogue téléphonie selon l'état MIMT ; titre du bouton Planifier ; intro Équipe conditionnelle ; « Langue et thème » reformulé ; bouton « Réessayer » du dialogue Inviter |
| `platform/public/live.js` | `paintSecurity` : état d'erreur + bouton « Réessayer » ; action `security-retry` |
| `platform/lib/browser-session.mjs` | message 503 de `resolve()` rewordé (statut et code inchangés) |
| `platform/lib/store.mjs` | `timelineData()` (chemin léger) |
| `platform/lib/case-timeline.mjs` | `list()` utilise `timelineData()` |
| `platform/test/search.test.mjs` | test de classement (+1) |
| `platform/test/case-timeline.test.mjs` | nouveau — chemin léger + liste |
| `platform/test/workspace-search.test.mjs` | faute, progression, relances 401/503, dialogue Inviter (+5) |
| `platform/test/workspace-communications.test.mjs` | métrique / carte / bouton / dialogue téléphonie (+4, `openCommunication` exposé au harnais) |
| `platform/test/live-security.test.mjs` | nouveau — retry Sécurité en machine virtuelle |
| `docs/CERTIFICATION-110-2026-12-08.md` | ce document |
| `docs/JOURNAL-AGENTS.md` | entrées DÉBUT / ÉTAPE / FIN |

Suite de tests : référence Phase 2 = 641/641. Résultat après ces corrections : **655/655 verte**
(`node --test platform/test/*.test.mjs`, Node v24.22.1, 2026-12-08 ~19:35 UTC — 641 + 14 nouveaux
tests : classement recherche, chemin léger chronologie, faute/progression/relances 401/503/dialogue
Inviter, téléphonie, retry Sécurité). Note d'environnement : la première passe complète a
échoué sur 2 tests (`audit-indexes`, « database or disk is full ») parce que `/tmp` (tmpfs
512 Mo) était plein à 97 % — cause environnementale, pas du code ; relancée avec `TMPDIR`
dans le workspace, la suite est 655/655.

## 7. À retester en production — passe 2 (ordinateur + mobile)

Après déploiement (Phase 2, puis visuel, puis ces corrections), sur le portail en production :

1. Recherche : « 25 engagements » et « négociation » dans Harmony — le document exact en tête ;
   pagination « Afficher les résultats suivants » sans déconnexion ; lien plein-texte en bas
   des résultats locaux.
2. Dialogue « Inviter un avocat précis » : ouverture, création d'un code sur un DOSSIER DE TEST
   (jamais Harmony en production), copie du code et du lien, révocation ; provoquer un échec
   passager si possible et vérifier le bouton « Réessayer ».
3. Réglages Sécurité : panneau chargé ; en cas d'échec passager, bouton « Réessayer » présent.
4. Rendez-vous : métrique téléphonique selon l'état MIMT ; carte téléphone ; option du dialogue ;
   bouton Planifier (client : désactivé + explication).
5. Équipe : intro selon la ligne publique ; barre de menu : titres entiers, sans rognage.
6. Réglages : « Mon forfait » visible (compte non facturé) ; « Langue et thème » sans « bientôt ».
7. Chronologie : temps de chargement sur Harmony (1 024 pièces) — comparer aux ~10–15 s de la passe 1.
8. Code d'appel : affichage du code anti-usurpation à l'ouverture du panneau.
9. Ligne 855 : trancher les pages légales (conditions / confidentialité) avant tout envoi à un avocat.
10. Tests sur compte de test : code courriel, inscription client/avocat, espace avocat.
11. Assistant IA : test obligatoire (ÉCRAN 13) — trouver les dossiers du compte et chercher
    DANS les pièces (Harmony) avant tout envoi.

**Aucun envoi à un avocat tant que la certification n'est pas 110 % verte en production.**

## Déploiement des corrections — 8 décembre 2026 (PR 253)

- PR 253 fusionnée dans main (commit `35c901e`, CI 6/6 verte), déploiement Coolify `w70ztvyexd46ppjc2tfhd9zo` terminé 20:49 UTC, app running:healthy.
- Vérifié en production sans rien muter : /api/health 200 (sqlite — bascule PostgreSQL NON touchée, étape séparée), /invitation 200, app.js en production 388 834 octets avec « case-invite-retry » ×3 et « Recherche en cours » ×1.
- Les vérifications qui exigent une session connectée restent à confirmer en passe 2 navigateur (PC, jamais le nuage) : « Mon forfait » visible, classement recherche sur Harmony réel, dialogue Inviter, panneau Sécurité.
