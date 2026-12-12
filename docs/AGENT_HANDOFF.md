## Relève du 12 décembre 2026 · écran 6

**Reprise à 12 h 49 HNE** · La priorité reste #308 seule. Le catalogue de production annonce le formulaire court et ferme le mode guidé. Le test local a répété le retour à l’ancienne version et la remise de #308 sur le même PostgreSQL. [Preuves et répétition](VERIFICATION-LIVE-2026-12-12-1249.md)

**Reprise à 11 h 39 HNE** · Le formulaire renvoie toujours 503. Appliquer en priorité la séquence approuvée par Matt et le contrôle strict après #308. #316 a reçu un correctif d’empaquetage et doit être reciblée ou reprise selon la méthode de fusion de #308. [Ordre et preuves](ORDRE-FUSION-2026-12-12.md)

Repartir de la version réellement servie. Au contrôle de 05 h 02 UTC, elle correspond à `0328389`. La PR nº 308 est prioritaire pour permettre aux clients et aux avocats de soumettre une demande. Le statut vert de sa sonde sur PR est informatif. Consulter les résultats de [la vérification sur PostgreSQL](https://github.com/takatakca/BESOINAVOCAT.CA/pull/308#issuecomment-7644754450).

La PR nº 313 reprend la correction de la bulle de la nº 300 sans son conflit de journal. Le correctif clavier nº 310 s’applique aussi à cette version. La PR nº 314 est un projet pour relecture. Vérifier #306 avant publication. Matt garde la décision sur les fusions, déploiements et secrets. Chaque commit sur main peut redéployer le portail. Le suivi complet est disponible dans le [journal](JOURNAL-AGENTS.md).

Les PR nº 315 et nº 316 sont des brouillons. La première corrige l’annulation des scripts SQL sur PostgreSQL. La seconde cible la branche de la nº 308, ajoute l’inventaire de reprise et maintient la purge en lecture seule. Si la branche de base change, revérifier la différence et les tests avant décision. [État de la reprise](https://github.com/takatakca/BESOINAVOCAT.CA/issues/249#issuecomment-7645327395) · [Kit mobile](RELEVE.md)

## Vitrine et portail · 2026-12-10 22:29 UTC · [PR nº 286](https://github.com/takatakca/BESOINAVOCAT.CA/pull/286)

Relire [le suivi #243](https://github.com/takatakca/BESOINAVOCAT.CA/issues/243) et la tête de la PR. Distinguer www/ de la production WordPress et du portail. L’écran 3 coordonne la chaîne #265, #263, #262 et #277. Ne pas rejouer les fusions. Reprendre au premier contrôle non prouvé. **LIVE non certifié.**

## Reprise Amazon Appstore — 9 décembre 2026

Audit : [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md). État BLOQUÉ, aucune soumission. L'intégration IAP et le mode Amazon sont fusionnés; run 47489891318 et kit de signature valides. Aucune modification mobile après ce kit. L'audit a trouvé que `app-mode.js` neutralisait les liens de politique EN/ES; [PR #263](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263) ajoute les deux routes et tests, CI en cours. Les captures existantes viennent du mode démo et nécessitent comparaison à l'APK sur Fire. Reprendre après CI : fusionner/déployer #263, puis gestes de Matt dans console Amazon/PC (trancher Premium mensuel vs semestriel, soumettre les IAP, signature locale, remplacer l'APK, répondre au rejet, Submit for review). Ne pas toucher au PEM ni demander un mot de passe. Aucun accès Amazon Console, Coolify ou PC du propriétaire dans cette session.


## Corrections certification passe 1 — 8 décembre 2026 (PR 253, branche `certif-fixes-pass1`)

Corrections des items de la certification 110 % passe 1, fusionnées (commit `35c901e`) et déployées en production (Coolify `w70ztvyexd46ppjc2tfhd9zo`, terminé 20:49 UTC, app running:healthy). Fiche : [CERTIFICATION-110-2026-12-08](CERTIFICATION-110-2026-12-08.md).
- **Corrigé** : classement recherche (document exact en tête) + indicateur « Recherche en cours… » ; relance auto une fois sur 401 isolé / 503 transitoire (la session ne se perd plus en pagination) ; téléphonie dérivée de l'état MIMT réel ; Sécurité Réglages avec bouton « Réessayer » ; typo « localaux » ; « Langue et thème » reformulé ; chronologie 295 ms → 7 ms sur le banc 1 024 pièces.
- **Vérifié en production** (sans rien muter) : /api/health 200 (sqlite — bascule PostgreSQL NON touchée), /invitation 200, app.js 388 834 octets avec « case-invite-retry » ×3, « Inviter un avocat précis » ×4, « Recherche en cours » ×1.
- **Reste (personne)** : certification passe 2 en navigateur sur PC (jamais le nuage) — « Mon forfait » visible, classement recherche sur Harmony réel, dialogue Inviter, panneau Sécurité ; résumé Harmony (session dossiers et pièces) ; bascule PostgreSQL per runbook (aucun autre déploiement pendant sa copie).

## Parcours et conformité — 8 décembre 2026 (PR 251, branche `claude/parcours-conformite-2026-12-08`, D-059)

Ordre de Matt du 8 décembre : parcours réel client et avocat, Loi 25, FR/EN/ES, bulle d'aide. Fiche complète : [PARCOURS-CONFORMITE-2026-12-08](PARCOURS-CONFORMITE-2026-12-08.md).
- **Vérifié en direct** (portail, bureau et téléphone) : santé « ok », FIRST10 10 % annoncé, aucune requête vers un tiers ni témoin avant une action sur 12 pages publiques, « Se connecter avec Google » mène à l'écran de Google.
- **Vérifié sur banc local** (même code, identité simulée) : parcours client complet (inscription, code, premier dossier avec pièce, « Vers votre avocat », prêt) et avocat (inscription, code, dossier offert sans nom de pièce, acceptation, échanges), sans erreur.
- **Corrigé** : langue du navigateur par défaut et choix gardé (`prefs.js`, deux préférences seulement); connexion et inscription traduites EN/ES; finalité et liens de politique à l'inscription; offre d'inscription jamais remontrée après une connexion; FIRST10 rappelé avant Stripe; politique `/privacy` (EN) et `/privacidad` (ES), Pierre Lévesque nommé, §6 (Stripe, Google, Amazon, SMTP), §9 (préférences), §11 (droits depuis le portail); sélecteur FR/EN/ES sur toutes les pages publiques; bulle d'aide ronde au téléphone qui s'efface au lieu de couvrir un bouton (0 recouvrement mesuré), ajoutée à `/avocat`; textes publiés des conditions recopiés tels quels dans `docs/legal` (le générateur aurait remis l'ancien texte).
- **En production** (déploiement Coolify de `5504f0b`, 19:38 UTC; vérifié à 19:45 UTC) : `/privacy`, `/privacidad`, `/prefs.js`, `/invitation` en 200; FR/EN/ES sur les 15 pages publiques (bureau et téléphone); navigateur anglais → accueil et formulaire en anglais, espagnol → espagnol, français → français; fenêtre FIRST10 présente; aucune requête vers un tiers ni témoin avant action; bulle d'aide visible à la plupart des positions et **0 recouvrement** d'un bouton, lien ou champ au téléphone (8 pages, toutes les positions de défilement).
- **Reste (personne)** : voir côté avocat, en production, le dossier réel offert le 8 décembre — **bloqué le 9 décembre** : un avocat ne voit les dossiers offerts qu'avec un essai ou un abonnement actif, et l'essai de 14 jours exige une carte chez Stripe (puis 3 600 $ par année, sauf annulation); à faire avec un compte avocat déjà actif, ou sur décision humaine (aucun compte d'essai créé); inscription client : envoi du code vérifié le 9 décembre (deux courriels reçus en boîte de réception, 13:46 et 22:08 UTC), **une personne doit taper le code** pour finir, puis vérifier dans Stripe Checkout que FIRST10 retire 10 %, sans payer; code FIRST10 présent et limité à la première transaction dans le Stripe de production; relecture juridique des versions EN et ES de la politique. Détail : [PARCOURS-CONFORMITE](PARCOURS-CONFORMITE-2026-12-08.md#vérifications-du-9-décembre-2026-après-midi-et-soir). État du 10 décembre (06:30 UTC) : inscription du client de test **confirmée** le 9 décembre à 22:59:59 UTC (code tapé par une personne); dossier de test, forfait et FIRST10 dans Stripe Checkout attendent une **connexion par code tapée par Matt en personne**; FIRST10 « première transaction » : le connecteur Stripe ne voit que le compte « takatak.ca » (aucun coupon, aucun produit BesoinAvocat), **le compte Stripe de BesoinAvocat doit être relié**; courriel du code : **décision D-060 prise** (un expéditeur par produit, `avis@besoinavocat.ca`), côté BesoinAvocat livré et inactif par défaut; reste au propriétaire de l'identité TAKATAK : routeur, crochet Supabase et secret ([COURRIEL-CODE-PAR-PRODUIT](COURRIEL-CODE-PAR-PRODUIT.md)).

## Invitation directe + mode invité — 8 décembre 2026 (branche `phase2-guest-invitation`, PR vers `main`, sans fusion)

Phase 2 livrée (ordre du propriétaire 12:48 EST) : bouton « Inviter un avocat précis » dans la vue client du dossier, lien public `/invitation?code=…` (aperçu sans compte, jamais les pièces avant acceptation), acceptation invité journalisée sans brûler le code, saisie du code dans l'écran d'activation. Fiche complète : [INVITATION-GUEST-2026-12-08](INVITATION-GUEST-2026-12-08.md) ; décision D-058. Suite locale 641/641 verte (dont 5/5 nouveaux tests invité). Reste : **fusion de la PR au clic du propriétaire, redéploiement Coolify, recette en direct avec un vrai compte avocat** (Harmony dans « prêts à accepter », pièces masquées avant acceptation, lien invité de bout en bout). Bascule PostgreSQL non touchée (en attente du « vas-y » du propriétaire). À décider : aperçu anonyme des dossiers prêts avant inscription ; résumé Harmony à rédiger par le propriétaire.

## Migration PostgreSQL prête à fusionner — 8 décembre 2026 (PR 250, branche `migration-postgres`)

La PR 250 (SQLite → PostgreSQL, code de Taktak/Muse corrigé contre un vrai PostgreSQL 16 : 639/639 tests) est rendue fusionnable ce 8 décembre : `npm ci` ajouté aux workflows `platform-checks` et `portal-qa-sweep` (corrige `ERR_MODULE_NOT_FOUND: pg`), `platform/Dockerfile` installe maintenant les dépendances (`package-lock.json` copié, `npm ci --omit=dev`, outil de migration dans l'image), allowlist MochaHost complétée de `lib/db.mjs` et du lockfile. **Sans `DATABASE_URL`, rien ne change : le portail reste sur SQLite** — la fusion est sans risque pour la production. La bascule réelle suit [MIGRATION-POSTGRES-RUNBOOK-2026-12-07](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md) : poser `DATABASE_URL` dans Coolify (base `besoinavocat-postgres` déjà provisionnée), essai à blanc de `tools/migrate-sqlite-to-postgres.mjs`, copie vérifiée sha256, bascule, SQLite gardé 7 jours en repli. Paquet MochaHost : inventaire complet périmé (21 fichiers lib absents), à refaire dans un lot séparé si ce canal sert encore.

## Dépôt de pièces à la création du premier dossier — 19 novembre 2026 (branche `claude/project-thread-e2cjtb`)

Réponse à la question du propriétaire (18 novembre : « pourquoi l'inscription ne donne pas le choix de commencer à uploader un dossier ? ») : la fenêtre « Votre premier dossier », ouverte juste après le code courriel, accepte maintenant plusieurs fichiers (photos, PDF, documents, vidéo, audio), envoyés un à un après la création du dossier, avec les limites et les gardes du forfait (D-041). Les refus du forfait (402) renvoient vers « Mon forfait ». La monétisation elle-même est déjà en place depuis la PR 77 (D-041, [MONETISATION](MONETISATION.md)); [TARIFICATION-2026-11-19](TARIFICATION-2026-11-19.md) compare la grille en place avec une grille à trois paliers et chiffre coûts et revenus (1 000 → 10 000 clients); **le propriétaire doit confirmer la grille** (A trois paliers, B = grille en place, C = A plus chère). 417/417 tests Node. Reste au technicien : redéploiement manuel depuis `main` (autodéploiement éteint).


## Monétisation complète (D-041) — 18 novembre 2026 (branche `claude/project-thread-ygkgpu`)

Forfaits client (grille A, D-043 du 20 novembre 2026) Découverte (gratuit, 1 dossier, 1 Go) / Membre (15 $/mois, 150 $/an, 5 dossiers, 25 Go) / Premium (39 $/mois, 390 $/an, illimité, 100 Go), essai Premium 14 jours sans carte, espace compté par compte (tranches de 50 Go à 5 $/mois avec un forfait payé), vidéos réservées à Membre et Premium, modules d'intégration 30 $ chacun + abonnement Intégrations 19 $/mois ou 190 $/an, accès avocat 14 jours gratuits puis 100 $/semaine ou 300 $/mois avec engagement d'un an (D-044). Routes `/api/pricing` (publique), `/api/billing`, `/api/billing/checkout`, `/api/billing/portal`; page `/forfaits`; panneau « Mon forfait » dans Réglages; notifications Stripe signées. Rien n'est limité tant que Stripe n'est pas raccordé. À faire : créer les dix prix (huit clients, deux avocats), les taux TPS/TVQ et le webhook dans Stripe ALKAO.CA, poser les variables dans Coolify et redéployer (liste dans [MONETISATION](MONETISATION.md) §4).

## Demande guidée → tableau de bord, client pilote Costa — 18 novembre 2026 (PR #67 fusionnée, `main` c6ec46a)

La demande guidée `/demande` mène maintenant à « Créer mon tableau de bord » (domaine et résumé repris dans le premier dossier, rien d'autre ne voyage, aucun stockage navigateur); `/?signup=1` ouvre directement l'inscription cliente. 391/391 tests Node. Le site WordPress besoinavocat.ca n'a **aucun lien vers le portail** : liste exacte des boutons à rebrancher dans [RACCORDEMENT-SITE-PUBLIC-2026-11-18](RACCORDEMENT-SITE-PUBLIC-2026-11-18.md) (propriétaire ou Mike, Elementor). Client pilote : **Costa / Chambly** (dossier sinistre R2NETTE, pièces sur le Drive, jamais dans ce dépôt); Quadro Holding = compte du propriétaire. Inscription Costa lancée dans le Chrome du propriétaire le 18 novembre 05:10 UTC (code courriel envoyé). Reste au technicien : **redéployer `main` manuellement** (autodéploiement éteint) pour que `/demande` → tableau de bord soit en ligne.

## Textes légaux en projet — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Sur réponse du propriétaire (20:57 UTC) : numéro public **(855) 3-AVOCAT**, appels facturés à la minute, textes légaux à rédiger par nous. Livrés dans [`docs/legal/`](legal/README.md) : politique de confidentialité, conditions de l'espace avocat, entente Loi 25 avec MIMT, relecture du consentement de la demande guidée avec reformulations (D-037). **Projets à faire valider par un avocat avant publication**; crochets à compléter par le propriétaire (identité légale, responsable PRP, durées de conservation D-030, tarifs). Reste ensuite : publication de la politique sur le WordPress (propriétaire/Mike), lien des conditions dans `/avocat`, signature de l'entente avant d'activer les appels, nouvelle version du consentement si les reformulations sont retenues.


## Parcours complet « préparer son dossier → un avocat l'accepte » — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Inscription libre d'une personne cliente par code courriel (« Créer mon tableau de bord »), domaine de droit + résumé + état *préparation / prêt / accepté* sur chaque dossier, liste « Dossiers prêts à accepter » et bouton « Accepter ce dossier » dans l'espace avocat, domaines de pratique dans le profil de l'avocat, message automatique à la personne à l'acceptation (D-036, [ESPACE-AVOCAT](ESPACE-AVOCAT.md)). 388/388 tests Node, 17/17 Python, 3/3 archive. Aucun paiement (consigne du 13 novembre). Reste au technicien : redéploiement manuel du portail depuis `main` (autodéploiement éteint), `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` avec livraison réelle du courriel, « Enable email signups » chez le fournisseur TAKATAK; au propriétaire : rien de nouveau pour ce lot.


## PR #52 — conflit de fusion résolu, en attente de la revue du 14 novembre 2026 20:00

La PR #52 (cockpit : carte « Votre avocat », téléphone (514) 949-0887 + « Par chat / Par courriel », coordonnées aussi côté responsable) ne pouvait plus fusionner : `main` (c603a550, PR #60) avait avancé. Conflit limité à `docs/JOURNAL-AGENTS.md` (ajout-ajout) : les 4 entrées SOCIO du 2026-11-11 sont conservées avant les 20 entrées `main` du 2026-11-13, verbatim (133 entrées). `platform/public/app.js` et `platform/test/cockpit.test.mjs` ont fusionné sans conflit. Contrôles : `node --check` OK, suite plateforme 384/384 (Node 24.22). Branche `socio/cockpit-avocat-2026-11-11` mise à jour par fusion de `main` (commit `a2e8131`). **La PR n'est pas fusionnée** : fusion décidée à la revue de ce soir 20:00 avec Matt. Reste ensuite : redéploiement manuel Coolify (`besoinavocat-portail`) et provisionnement du compte avocat 6280.ca@gmail.com (accès Supabase + Coolify à confirmer : propriétaire ou Matt). — SOCIO, Agent Lévesque, 2026-11-14.



## Espace avocat — 13 novembre 2026 (branche `claude/project-thread-llrshb`)

Inscription des avocats avec essai gratuit de 14 jours à 0 $, sans carte ni Stripe, page `/avocat`, codes d'invitation pour rejoindre le dossier d'un client (D-034, [ESPACE-AVOCAT](ESPACE-AVOCAT.md)). 378/378 tests Node, 17/17 tests Python. Reste au technicien : redéploiement manuel depuis `main`, `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` et signups courriel actifs chez le fournisseur; au propriétaire : choix du compte Stripe pour le paiement après l'essai.

## Réception du portail — 2026-11-07 08:02 UTC

Signé **Codex**. Le propriétaire a demandé de fusionner, pousser et vérifier les dépôts **un par un**, en commençant par BESOINAVOCAT.

Le portail existant a été déployé au code `749d1b05e945df9c10c5fa1277802f51394c5aef` par Coolify `4u9anis5o0p81iw5mkmyr8pn`, terminé à 07:58:19 UTC, conteneur sain. Les 20 routes publiques ont leurs empreintes exactes sur `portail.besoinavocat.ca` et l’hôte HTTPS de diagnostic. Santé 200, API privées anonymes 401, chemins privés 404. L’écran de connexion courant et l’absence d’erreur console ont été vérifiés. Sauvegarde privée créée et vérifiée avant remplacement, volume et habilitations conservés.

La PR documentaire 6 est fusionnée après quatre contrôles verts et identification explicite de sa carte historique. La dernière ligne du journal de la branche backend est réintégrée sans modifier son auteur ni les changements plus récents de main. Aucun fichier applicatif n’est modifié par cette réception.

**Suivi du dernier SHA et de sa CI/déploiement après ces notes** : [issue 45](https://github.com/takatakca/BESOINAVOCAT.CA/issues/45). Le site d’orientation Render reste distinct. La vitrine WordPress, les DNS et le courrier restent inchangés. Livraison réelle du code courriel et session utilisateur à vérifier dans l’issue 5. Les services optionnels restent soumis à leur configuration et aux validations existantes; aucun paiement, appel, intégration ou formulaire supplémentaire n’a été activé. L’automatisation de déploiement reste à vérifier séparément des tâches ignorées en CI.

Les états plus anciens ci-dessous sont conservés comme historique et ne décrivent plus la version du portail après cette réception.


## État vérifié — 4 novembre 2026, 18:58 UTC

Cette section remplace, pour le portail, les points du 30 octobre conservés plus bas (ils décrivent une panne résorbée). Source la plus à jour : [JOURNAL-AGENTS](JOURNAL-AGENTS.md); rangement des notes du jour : [REPRISE-NOTES-2026-11-04](REPRISE-NOTES-2026-11-04.md).

- **Portail en ligne :** `portail.besoinavocat.ca` répond (l'incident 503 du 30 octobre est résorbé), mais il sert encore le code du 29-30 octobre tant que le déploiement Coolify n'est pas relancé. Le propriétaire ne peut toujours pas se connecter : le courriel du code est bloqué chez Maileroo (`takatak.ca` non vérifié).
- **`main` au 4 novembre :** PR 15 à 34 fusionnées (vitrine : témoins et SEO; demande guidée; déploiement Coolify; outil de préparation; chiffrement optionnel des pièces et outil de scellement; cache de recherche; sauvegarde complète avec la base des demandes; téléversement en flux; cockpit premium, appels par MIMT seulement, vidéo, journal scellé, actes PDF, pièces demandées au client, abonnement des avocats par Stripe Checkout, échéances du dossier; attribution des demandes reçues à une personne de l'équipe; outil de purge des demandes fermées ou indésirables, essai à blanc par défaut; journal des accès de chaque demande lisible dans la file; rapport de préparation au déploiement imprimé dans les journaux à chaque démarrage; tests de la page `/demandes` sans navigateur; documents de statut à jour; base des demandes comptée par statut dans le rapport de préparation). Aucune PR backend ouverte. Contrôles au dernier passage (19:24 UTC, sur `main`) : 363/363 tests Node, 17/17 tests Python, 3/3 tests de l'archive.
- **Tout est réel mais éteint sans configuration :** demandes guidées (`BESOINAVOCAT_INTAKE_REQUEST_ENABLED`, relecture juridique du consentement attendue), file `/demandes` (`BESOINAVOCAT_INTAKE_REVIEWERS`), appels MIMT, vidéo TURN, chiffrement des pièces, abonnement Stripe. Rien ne simule un service absent.
- **Ce qui reste au propriétaire et à Mike :** la liste consolidée en huit points de [REPRISE-NOTES-2026-11-04 §3](REPRISE-NOTES-2026-11-04.md) (relance Coolify, courriel de connexion, variables Coolify, côté MIMT, relecture juridique, recette des trois dossiers puis CNESST v2, vitrine et DNS, chiffre « 6 000 références »).
- **Règles de travail du 4 novembre :** deux fils Claude en parallèle (backend : `claude/project-thread-glrrpi`; tableau de bord : `claude/project-thread-jc2sy5`), fusion de leurs propres PR vertes sur instruction écrite du propriétaire (« MERGE ALL TO MAIN »), entrée dans le journal **et** copie dans le dossier Drive JOURNAL au début, à la PR et à la fusion de chaque lot. Toute nouvelle table SQLite doit être ajoutée à `OPTIONAL_TABLES` de `platform/tools/backup-corpus.py`, sinon le test du vrai serveur échoue.
- **Avant de toucher un fichier partagé :** lire les entrées du jour des autres fils dans le journal; `platform/server.mjs`, `platform/tools/backup-corpus.py` et ce journal sont les seuls points de contact fréquents. `platform/public/{app.js,index.html,styles.css,live.js}` et `test/cockpit.test.mjs` appartiennent au fil du tableau de bord; `platform/public/demandes.*`, `demande.*`, `lib/intake.mjs`, `lib/search.mjs`, `lib/blob-crypto.mjs`, les outils et la sauvegarde au fil backend.
- **Secrets :** jamais dans le chat, le dépôt, le journal, Drive ou la mémoire. Le propriétaire complète lui-même les codes 2FA quand on le lui demande dans le fil de contrôle à distance.

## État de remise du lot local — 30 octobre 2026, 11:34 UTC

**Le portail reste à rétablir par Mike ou l'agent serveur**, désigné par le propriétaire. Dernier contrôle public disponible : réponses 503 à 11:22:04 UTC, avec validation TLS normale. L'agent chargé des dossiers ne poursuit pas d'intervention sur le VPS; la [fiche de diagnostic](INCIDENT-COOLIFY-2026-10-30.md) et l'alerte de coordination lui ont été transmises. Aucun retour de disponibilité confirmé.

**Rattachement réparé avant l'incident :** même propriétaire et produit, trois dossiers accessibles au contrôle serveur, base inchangée (1 362 documents / 3 101 unités). La reconnexion et la recette authentifiée après correction restent ouvertes. **CNESST v2 :** paquet privé testé sur une copie, donnant **4 dossiers / 1 368 documents / 3 128 unités**; aucune importation serveur confirmée.

**Vitrine :** corrections locales des deux images, du lien contact et des formulaires historiques; contenu source préservé. Revue indépendante effectuée, défaut du contrôle de formulaires corrigé et **10/10 tests** réussis. Contrôle visuel de la page professionnelle sur ordinateur effectué, capture privée conservée. La vitrine n'est pas créée sur Coolify et aucun DNS n'est modifié. Publication GitHub, CI et réception distante doivent être consignées par le principal avant d'annoncer une livraison en ligne.

[Réception détaillée et suites](RECEPTION-RATTACHEMENT-2026-10-30.md). Priorité : rétablissement VPS, recette des trois dossiers, import CNESST contrôlé, puis vitrine et bascule DNS avec courrier préservé.

## Historique — alerte consignée à 11:24 UTC

**Le portail est actuellement indisponible.** Le contrôle HTTPS avec validation TLS normale du **30 octobre à 11:22:04 UTC** renvoie 503 pour la page, les ressources et les routes contrôlées; la santé renvoie du HTML au lieu du JSON attendu. Coolify présente aussi des erreurs 500 (limite mémoire de 256 Mio) et 504 sur ses vues. La cause de l'incident n'est pas établie; aucun déploiement concurrent ne doit être désigné comme cause sans preuve.

Le rattachement historique a été réparé **avant** cet incident et le contrôle serveur avait trouvé trois dossiers accessibles; cela ne prouve ni leur affichage après reconnexion ni l'état courant du service. L'accès à la console VPS a été demandé et une alerte de coordination a été envoyée au seul compte du propriétaire. **Priorité : rétablir l'hôte et vérifier le portail avant de reprendre l'import CNESST ou la bascule de vitrine.** Aucun changement DNS ni pièce juridique d'origine par cet incident de contrôle. [Réception et preuves](RECEPTION-RATTACHEMENT-2026-10-30.md) · [Fiche pour l'intervenant VPS](INCIDENT-COOLIFY-2026-10-30.md).

## Historique — point consigné à 11:15 UTC

**Rattachement serveur corrigé, recette utilisateur en attente.** La session active affichait zéro dossier, mais la base active contient bien **trois dossiers, 1 362 documents et 3 101 unités**. Après sauvegarde privée, le seul rattachement d'espace du propriétaire historique a été restauré à l'identique de l'original vérifié : contrôle serveur **3 dossiers accessibles**, fichier en mode 0600, compteurs inchangés. Aucune nouvelle identité ou appartenance créée. La reconnexion est demandée; l'affichage et l'ouverture des pièces après correction restent à confirmer.

**CNESST :** six PDF / 27 pages préparés localement avec provenance; import serveur encore à faire. **Courriel :** TWILO annonce la résolution via Resend à 10:43 UTC et une session active a été observée; les anciennes consignes Maileroo ci-dessous sont historiques, à ne pas réappliquer sans recontrôle. **Vitrine :** WordPress reste public; une ressource Coolify distincte pour `www/` est en préparation. Séparer le courrier de l'apex avant la bascule DNS. Aucune bascule de vitrine confirmée.

Priorité : vérifier la nouvelle session et ses pièces, importer puis contrôler CNESST, déployer et contrôler la copie `www/`, ensuite effectuer la bascule avec continuité du courrier. [Réception détaillée, preuves et limites](RECEPTION-RATTACHEMENT-2026-10-30.md). Le workspace déjà déployé au SHA `a3e20cc` reste inchangé par cette correction.

## Historique — point consigné à 09:52 UTC

**Les cinq correctifs du workspace sont déployés**, au `main` `a3e20ccbadd182fb819337c79e5b931060316af0`, après fusion de la [PR 10](https://github.com/takatakca/BESOINAVOCAT.CA/pull/10). Coolify `ocvuihsmpnffpbabg07r5ekh` affiche **Success** (48 s), application saine à 09:50:48 UTC. Le contrôle HTTPS du 30 octobre à 09:51:42.941 UTC, avec validation TLS normale, obtient 200 pour la page, la santé et les trois fichiers publics; leurs empreintes correspondent exactement à ce `main`. Les dossiers anonymes restent refusés en 401 et trois chemins privés en 404. Ces preuves de déploiement ne confirment pas la connexion réelle.

**Cause de non-réception confirmée à 09:40 UTC : blocage Maileroo du domaine de test.** Trois messages destinés au propriétaire sont marqués « Suppressed »; l'événement consulté indique un destinataire hors liste autorisée. Son ajout a été refusé car le nombre maximal de destinataires autorisés du domaine de test est atteint; aucune entrée existante n'a été supprimée. Le domaine propre `takatak.ca` est encore inactif, avec vérification DNS SPF/DKIM incomplète. Le quota d'envoi affiché n'est pas consommé : ce refus ne vient pas de ce quota. [Diagnostic et voie de résolution](DIAGNOSTIC-ENVOI-2026-10-30.md). Le blocage fournisseur reste non résolu; réception du code et consultation authentifiée des trois dossiers toujours non confirmées. Aucun DNS ni paramètre SMTP n’a été modifié; aucun nouvel OTP n’a été envoyé. L’ouverture du DNS par le propriétaire ou l’application de la fiche privée par Mike reste en attente.

**Fiabilité livrée :** caméra après fermeture/remplacement, éditeur pendant le chargement, sauvegarde de l’éditeur, réponse tardive d’envoi vidéo et décompression DOCX bornée. Code `7a920ee`, notes `c272e49`, puis fusion `a3e20cc`. Contrôles : **276/276 tests plateforme**, dont **10 de fiabilité inclus**, **12/12 tests du site**, revue indépendante sans bloqueur et QA sur données fictives (éditeur au tiers de l’écran, export DOCX réel). Les six contrôles de la PR sont réussis au SHA `c272e49`; après fusion, validation, Chromium, vitrine, plateforme et smoke de `main` réussissent. Les tâches de déploiement CI ont été ignorées; le déploiement Coolify a été lancé et contrôlé séparément.

Lire le [journal des agents](JOURNAL-AGENTS.md), puis la [réception du 30 octobre](RECEPTION-2026-10-30.md) avant de reprendre. Les notes des autres agents restent en ajout seul. Les correctifs sont fusionnés et déployés; leur publication ne doit pas être répétée à partir des états historiques. Vérifier le nouveau main avant toute suite et conserver les changements concurrents. La résolution du blocage Maileroo reste la priorité d'accès utilisateur.

[Vision premium conservée](VISION-PREMIUM-2026-10-29.md) : orientations non activées; portions workspace D-029 déjà livrées. La copie locale récupérée ne crée aucun service externe ni dépense. Préserver vitrine, droits, originaux et 312 annexes.

## Historique documentaire — états antérieurs au contrôle du 30 octobre

Les anciennes indications « code non déployé », « DNS à basculer » et « Redeploy à faire » ci-dessous sont historiques pour le portail. Utiliser l'état vérifié et la réception ci-dessus avant toute opération.

**État historique consigné — 29 octobre 2026 (soir), espace de travail premium (D-029, BA-037) :** pièces en tuiles avec glisser-déposer, visionneuse plein écran / tiers / coin, bouton vert « Appeler mon avocat » (réunion Zoom prévue ou demande de rappel au dossier, sans téléphonie), messages vidéo, éditeur Word `.docx`, annotation d'image avec repères et légende, présentation `.pptx`, navigation mobile par glissement. Guide et preuves : [ESPACE-DE-TRAVAIL](ESPACE-DE-TRAVAIL.md). Tests 242/242 portail et 12/12 site; QA Chromium ordinateur et mobile sans erreur, axe A/AA sans violation. Livré par la [PR 7](https://github.com/takatakca/BESOINAVOCAT.CA/pull/7). **Pas encore en ligne :** après la fusion, le portail Coolify doit être redéployé (bouton Redeploy ou déploiement automatique, voir [DEPLOYMENT](DEPLOYMENT.md)); `portail.besoinavocat.ca` attend toujours la bascule DNS de Mike (DEV-A-FAIRE §3.4). IA, téléphonie et facturation à l'heure restent à connecter.

**État historique consigné — 29 octobre 2026, connexion à corriger :** la [PR 3](https://github.com/takatakca/BESOINAVOCAT.CA/pull/3) est fusionnée au SHA `ad8e2f4a31ebdafee2bc56acd36e861652d4623c`, six contrôles réussis, avec la réception et le correctif de sauvegarde des cinq tables d’intégration. Le serveur reste au SHA `efef692`; l’accès utilisateur réel n’est pas validé. TAKATAK utilise son propre code courriel/SMS, alors que ce portail demande encore un mot de passe. Le correctif de code courriel Supabase sur `codex/connexion-code-courriel` a réussi 233/233 tests du portail, 12/12 tests du site et 60/60 contrôles ciblés de connexion, avec revue indépendante; il n’est pas encore déployé. Ce code est distinct du code TAKATAK. Le propriétaire est connecté à Supabase : SMTP personnalisé déjà activé (`smtp.maileroo.com:465`), secrets inchangés. Le modèle Magic Link a reçu un code `{{ .Token }}` FR/EN en conservant son lien; sauvegarde effectuée, relecture après rechargement confirmée. Activation désactivée par défaut (`BESOINAVOCAT_EMAIL_OTP_ENABLED`); après contrôle final du modèle et déploiement, la livraison réelle du code puis la connexion restent à tester. Aucun code envoyé, réinitialisation, nouveau compte ou droit ajouté. [Réception et étapes restantes](COOLIFY.md#état-de-lessai-distant--28-octobre-2026).

**Suite du 28 octobre — recherche et dictée :** [validation du second lot](VALIDATION-RECHERCHE-2026-10-28.md). 231 tests Node réussis, recherche globale autorisée et citations, dictée au clic, lecteur amélioré. Trois documents de travail ajoutés dans une nouvelle copie privée du corpus (1 362 occurrences / 1 185 empreintes / 3 101 unités), sauvegarde et restauration contrôlées. La [PR 2](https://github.com/takatakca/BESOINAVOCAT.CA/pull/2) est **fusionnée dans `main` le 28 octobre 2026**, au commit `348d626b76d4adcd874cc7485d2e744006b249c9`. **Corpus restauré et connexion configurée; accès utilisateur réel non validé.** Le microphone physique reste à essayer; IA générative non connectée.

**Réception — 29 octobre 2026 :** [portail HTTPS de test](https://fluzlqgkhifrgkmygknj4mjj.31.220.96.134.sslip.io) redéployé au SHA `efef6921201602ede0139af03bbfb92f43e6f90e`, déploiement terminé à 04:21:20 UTC. Archive et restauration vérifiées par empreintes; trois dossiers, 1 362 documents et 1 185 blobs restaurés, propriétaire `1000:1000`, répertoires `0700`, fichiers `0600`, base initiale préservée. Grants et clé prêts; `/api/health` répond avec `loginConfigured:true`, dossiers anonymes refusés en 401 et trois chemins privés en 404. **Le mot de passe historique a été refusé; TAKATAK utilise désormais un code courriel/SMS personnalisé. Ne pas répéter l’essai de cet ancien mot de passe. Le correctif de code courriel du portail est testé, mais pas encore déployé; la livraison du code et la connexion réelle restent à valider. Aucune consultation authentifiée des dossiers n’est confirmée.** Recherche, téléchargement et persistance en session réelle restent à contrôler. [État et suite](COOLIFY.md#état-de-lessai-distant--28-octobre-2026).

> **28 octobre 2026 — VITRINE : `www/` est maintenant la copie exacte du site WordPress; seules les couleurs changent (D-026). En attente de la validation du propriétaire.**
> - La refonte « plateforme IA » du 27 octobre (D-022) a été **refusée** par le propriétaire (D-023). Son design n'est plus servi; il reste dans l'historique Git (`0e457cd`, `c00ead5`). Le texte importé de `www/content/` est conservé, sans être lu par la construction ([CONTENT_PRESERVATION](CONTENT_PRESERVATION.md)).
> - Le 28 octobre, le propriétaire a choisi de reconstruire `www/` comme **copie exacte** de son site WordPress, fait à la main détail par détail : mêmes mises en page, sections, images et boutons, textes mot pour mot. **Seules les couleurs changent**, pour ne pas ressembler à un autre de ses sites : l'orange devient bordeaux, les bleus et les verts deviennent marine; le blanc, les crèmes et le charbon restent.
> - **Direction du propriétaire (28 octobre)** : c'est un site juridique, il doit garder un **ton juridique**. Les couleurs sont sobres et professionnelles, propres à un service juridique. Les textes sont formels et rigoureux. Proportion voulue : **99 % réel et juridique, 1 % d'IA**. L'IA est la touche discrète qui distingue la plateforme et en fait l'avenir des plateformes juridiques; elle n'est jamais le thème visuel ni le ton général. Pas d'esthétique futuriste ou robotique.
> - Preuves de la copie, page par page et mot pour mot : [STOREFRONT](STOREFRONT.md#preuves).
> - **Sans instruction écrite du propriétaire, aucun agent ne modifie** la page de demande du portail (`platform/public/demande.*`, encore dans le style refusé de `c00ead5`), WordPress ou le DNS. Dans `www/`, seule la copie fidèle est autorisée (BA-034). Une autre session travaille en parallèle : vérifier GitHub avant toute action et ne pas écraser son travail.
> - Le WordPress en ligne est intact : vérifié le 28 octobre, thème Astra, extension 0.2.2, DNS toujours chez MochaHost, rien n'a été basculé.

**Premier fichier à lire : [REPRISE-SUIVANTE-2026-10-26.md](REPRISE-SUIVANTE-2026-10-26.md).** Vitrine : copie exacte livrée le 28 octobre, en attente de la validation du propriétaire (BA-034, D-026).

**Périmètre coordonné du présent lot :** la demande écrite de ce chat autorise le backend et les questionnaires fonctionnels. Aucun rendu de la vitrine n’est redessiné ni déployé. Les notes concurrentes, la copie fidèle et les intégrations de `main` (`efef692`) sont conservées; aucun fichier de vitrine n’est modifié par cette réconciliation documentaire. Les changements de la branche de livraison ont été intégrés par la PR 2; la réception authentifiée reste ouverte après restauration.

**Historique du premier lot du 28 octobre, désormais intégré :** [preuve et limites](VALIDATION-LOT-2026-10-28.md). 200 tests Node, 14 tests Python, questionnaire FR/EN, rendez-vous/usages, catalogue optionnel sans paiement, inventaire des contenus. L’application de test et le corpus sont désormais installés; la connexion réelle reste à valider. La présentation est réservée au propriétaire.

## Reprise prioritaire — 28 octobre 2026

Le propriétaire a repris le travail : la consigne historique d'arrêt ci-dessous est levée. **Plus de WordPress dans la cible**; contenus importés dans `www/` et portail Node dans `platform/`. Le développeur humain est disponible pour Coolify/DNS : [sa liste](DEV-A-FAIRE-2026-10-28.md), avec contrôles live du 28 octobre et restauration détaillée [COOLIFY](COOLIFY.md).

La PR 2 est fusionnée dans `main` au SHA `348d626b76d4adcd874cc7485d2e744006b249c9`. La base `e59a9e084966a649d260ff917d756823ff4558c4` et la branche `codex/workspaces-appels-2026-10-28` décrivent la préparation historique; ne pas rouvrir la PR pour intégrer ce lot. Le 29 octobre, le serveur a été déployé à `efef6921201602ede0139af03bbfb92f43e6f90e`; sa copie fidèle D-026 et son intégrateur D-027 sont conservés. La réception est distinguée dans D-028. La PR 3 est fusionnée à `ad8e2f4a31ebdafee2bc56acd36e861652d4623c`, six contrôles réussis, avec les notes de réception et le correctif de sauvegarde des cinq tables d’intégration. Cela ne constitue pas son installation sur l’hôte ni une recette utilisateur. **Corpus restauré et connexion configurée; accès utilisateur réel non validé.**

Contrôle daté du 28 octobre : le site d’orientation Render, dont le contenu `site/` est inchangé, a été republié au commit `348d626b76d4adcd874cc7485d2e744006b249c9`; les sept URL du smoke public passent. Ce contrôle ne valide pas le portail Node ni les dossiers privés.

Le contrôle distant antérieur à la configuration, le 28 octobre, renvoyait health 200 mais `/demande` 404 et identité Bearer non configurée. Tester `loginConfigured`, puis la vraie connexion : ne jamais annoncer le compte prêt sur un aperçu fictif. Préserver la sauvegarde/corpus privés hors Git et la remise figée des 312 annexes.

Le tri courriel a été effectué séparément dans le OneDrive privé le 28 octobre : 22 messages classés, 9 promotions mises à la corbeille de façon réversible, deux exports avec distinction envoyé/brouillon. Un seul compte accessible; deuxième compte et ChatGPT non contrôlés dans ce lot. Manifestes privés dans `00_DOSSIER_MAITRE/99_Travail_et_collecte/Reprise_2026-10-28`, pas de nouvelle preuve de pertes affirmée.

**Historique de clôture du 26 octobre :** [REPRISE-SUIVANTE-2026-10-26.md](REPRISE-SUIVANTE-2026-10-26.md). La consigne « notes seulement, puis arrêt » de cette étape est remplacée par la reprise active du 28 octobre.

## Historique de reprise — 26 octobre 2026

**Faire fonctionner le backend et l'accès du propriétaire avant de poursuivre la vitrine.** Préserver le travail existant : WordPress sur besoinavocat.ca, portail Node distinct sur portail.besoinavocat.ca, orientation Render sur besoinavocat.onrender.com. Ne pas reconstruire l'application ou déplacer WordPress vers Render.

### État de référence vérifié

- Code de référence CI : `5a230e52c758a626f31be24abeef2cce5242b3c1`; Quality 40421216083, Platform PR 40421216013, Browser 40421215940 et Platform push 40421210422 verts. 133 tests Node, 12 Python et trois suites PHP réussis; liens dans [PROJECT_STATUS](PROJECT_STATUS.md).
- Historique Git préalable conservé : `main` était à `b56d027c4172ddde5e362497731ac1ae80805fe0` et `codex/espace-client-avocat` à `ee278313707bbec608c15df11e402decce66f7ee`, trois commits d'avance, sans retard, avec [PR 1](https://github.com/takatakca/BESOINAVOCAT.CA/pull/1) en brouillon. Ces anciens pointeurs ne décrivent pas le nouveau code CI; relire l'état courant à la reprise.
- Render réel : service `srv-db7srnmi0phs73ahkue0`, dernier déploiement `dep-db8qsb6k1f9s73epefs0` live au SHA de `main`, publication de `site/`, autoDeploy actif. Le smoke du 26 octobre réussit.
- WordPress : **0.2.1 installée avec succès via l'interface WP**. La 0.2.0 avait été contrôlée visuellement pour les tarifs 100/300 CAD et les articles 2186/4663/5082/5715. La 0.2.1 corrige la superposition du CTA orange aux prix par un CSS dans le flux normal; **contrôle visuel final du bloc prix à faire**. Funnel désactivé; aperçu et contenus/URL conservés. Le téléphone 514-825-2825 est un contact, pas une voix automatisée.
- **Portail Node créé** chez MochaHost, Node 24.22.1/Passenger/HTTPS. Le recontrôle HTTP courant obtient health 200 (`mode: pilot`, `identityConfigured: false`) et dossiers anonymes 401. Les anciens contrôles `/.env` et `/server.mjs` étaient 404. Cela ne prouve pas l'exploitation des dossiers réels.
- **V2 connexion/corpus non installée** : archive refusée avec `Sanesecurity.Foxhole.JS_Zip_11.UNOFFICIAL FOUND`. SHA exact `6593ad7db2028e63f22809a1d23f1334d1fb3c3f4283786730738c2e9923c71c`. Aucun contournement ou validation de l'hébergeur n'est constaté dans les preuves lues; la recherche courriel ciblée n'a pas retrouvé de réponse concernant l'archive.
- Corpus des trois dossiers importé localement; sauvegarde vérifiée et restaurée localement. Copie de sauvegarde privée distante reçue avec empreinte concordante, **sans restauration/activation distante**. Les originaux et 312 annexes restent inchangés.
- Configuration d'identité et stockage privé préparée selon les reçus; **aucun test réel de connexion utilisateur ni de consultation du corpus en production**. Ne pas dire que le mot de passe a été configuré. Réutiliser l'identité TAKATAK et les habilitations explicites, pas un compte WordPress parallèle.

### Sources à lire avant action

Lire d'abord `docs/REPRISE-SUIVANTE-2026-10-26.md`, puis `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`, `docs/DEPLOYMENT.md`, `docs/CPANEL_NODE.md`, `docs/BROWSER_AUTH.md`, `docs/PLATFORM_QA.md` et `docs/DECISIONS.md`. Dans l'espace de travail privé autorisé, le reçu `scripts/.build-livrables/node-portal-2026-10-26/ETAT-PORTAIL-2026-10-26.md` détaille le refus MochaHost, l'import local, la copie distante et les contrôles HTTPS. Il n'est pas un fichier du dépôt public; ne pas y copier ses sauvegardes, grants, clés ou pièces.

### Prochaine action exacte

0. **Connecteurs (29 oct., D-027)** : le code est fait et testé (BA-035). La suite attend le propriétaire et Mike :
   - la clé `/data/integrations.key`;
   - les comptes développeur de [INTEGRATIONS](INTEGRATIONS.md) et leurs variables Coolify;
   - la vérification avec un vrai compte, une étape à la fois.
   Ne pas annoncer un connecteur actif avant cette vérification. Prochain lot : BA-036.
0. **Vitrine (28 oct., D-026)** : `www/` est la copie exacte du site WordPress, et seules les couleurs changent. Preuves : [STOREFRONT](STOREFRONT.md#preuves). **La suite attend le propriétaire** :
   - valider le rendu et la palette (`www/palette.mjs`);
   - décider du style de la page de demande du portail, encore celui refusé de `c00ead5`.
   Ensuite, son développeur suit l'ordre de [STOREFRONT](STOREFRONT.md) :
   1. détacher le courriel, car le MX pointe sur le domaine;
   2. déployer le portail sur Coolify et basculer `portail`;
   3. déployer la vitrine et basculer l'enregistrement A du domaine;
   4. vérifier.
   Un agent ne modifie ni le DNS ni WordPress, et ne redessine rien. Après une modification faite par le propriétaire dans WordPress, reprendre la copie (`node www/tools/mirror-wordpress.mjs`, puis `node www/tools/mirror-runtime.mjs`), relire le diff, puis lancer `node www/build.mjs && node www/tools/check-site.mjs`.
1. Lire la note de reprise, dont la section du 27 octobre, et vérifier l'état courant du code sans remplacer les travaux d'autres agents. La 0.2.2 est installée et réussit `node scripts/wordpress-cta-qa.mjs` (24/24); relancer ce contrôle après toute nouvelle version du plugin. Funnel toujours désactivé. Les tests de code ne prouvent pas le circuit de réception réel.
2. Obtenir la résolution documentée du refus antivirus sur le paquet exact. Ne pas désactiver la protection, changer de format pour l'esquiver ou installer autrement un paquet refusé.
3. Après résolution, installer le code validé en conservant la version précédente. Relire manifeste/SHA et configuration privée, puis vérifier health, assets, HTTPS, refus anonymes et inaccessibilité des fichiers privés.
4. Faire connecter le propriétaire avec son compte TAKATAK existant. Ne pas conserver ni afficher son mot de passe, cookie ou jeton; ne pas déduire des permissions de son email. Vérifier les grants et l'accès réellement autorisé.
5. Restaurer la sauvegarde vérifiée dans une nouvelle destination privée et contrôler l'état de la base technique avant bascule. Vérifier tailles/SHA, SQLite, dossiers, citations et téléchargements; ne pas écraser une base active ou copier une base WAL seule.
6. Contrôler déconnexion, refus d'accès indu et limites de périmètre. Ensuite seulement, raccorder la vitrine au portail réellement utilisable et poursuivre les formulaires/FR-EN.

### Conditions et préservation

Demandes clients toujours gratuites. Tarifs professionnels décidés : **100 CAD/semaine ou 300 CAD/mois**, **crédits IA en supplément**; honoraires juridiques distincts. Aucun paiement, abonnement, crédit ou assistant vocal actif n'est établi. L'affichage ne doit pas simuler une souscription.

Préserver originaux, preuves contraires, articles, informations documentaires, URL et codes. Retirer seulement les anciennes marques d'opérateur ou affiliations promotionnelles injustifiées, sans effacer les noms utiles aux pièces ou articles. Les OCR et déclarations gardent leur provenance et leurs réserves; les doublons ne s'additionnent pas.

### Contrôles de livraison

Suivre AGENTS.md et les tests des fichiers réellement modifiés. La CI au SHA `5a230e52c758a626f31be24abeef2cce5242b3c1` est verte : 133 tests Node, 12 Python et trois suites PHP. Elle ne remplace pas le contrôle visuel final des prix 0.2.1, les essais du funnel désactivé ou l'accès distant réel. Les anciens comptes de 49 tests et le stade « import préparatoire seulement » sont historiques.

Aucun Git, déploiement, envoi, compte, mot de passe ou nouvelle permission n'a été modifié par cette reprise documentaire.

## Historique conservé — 16 octobre 2026

Les statuts et instructions de cette archive décrivent le site statique à cette date. La reprise courante ci-dessus prévaut; ne pas réexécuter une ancienne tâche déjà réalisée.

Les instructions et statuts ci-dessous décrivent l'ancienne livraison d'orientation. Pour le nouveau mandat, appliquer la reprise courante ci-dessus.

**Date historique : 16 octobre 2026** · Dépôt `takatakca/BESOINAVOCAT.CA` · Branche `main`.

## Dernière tâche terminée
- BA-007 (partie automatisée) : tests Chromium mobile, clavier, formulaire, erreurs, impression, captures et revue visuelle.
- Défauts identifiés et corrigés : symbole central masqué (`22e8970`) et titres d'engagements trop grands (`2cd5be9`).
- Dernier commit de code réellement validé : `2cd5be9990b8671c5189303c4315aff5c02671b8`. Le commit de documentation contenant ce rapport est ultérieur; le SHA HEAD exact se lit depuis GitHub.

## Vérifications réalisées
- GitHub : arbre de `main`, derniers commits, PR ouvertes (0), issues ouvertes (0), workflows et permissions vérifiés.
- Node Quality checks **success** : run `38852776970`.
- Browser QA Chromium **success** : run `38852776863` (320, 375, 768, 1440 px, clavier, formulaire, CSS print, sans JS errors).
- Production HTTPS smoke **success** : run `38852826709`.
- Render deploy **live** au SHA `2cd5be9` : `dep-db8qqms9v7es7397801g`.
- Captures finales de desktop et mobile inspectées; symbole § visible et titres compacts. Détails `docs/QA_REPORT.md`.
- Commandes couvertes par CI/QA : `node --check site/app.js`, `node --check site/guide.mjs`, `node --test tests/*.test.mjs`, `python scripts/browser_qa.py`, `node scripts/production-smoke.mjs`.

## Tâche actuellement en cours
- BA-007 reste ouverte uniquement pour une validation humaine NVDA/VoiceOver, appareils physiques, Safari/Firefox et audit d'accessibilité complet.
- BA-008 était bloquée le 16 octobre; elle est **obsolète depuis le 26 octobre**. Le WordPress HTTPS confirmé chez MochaHost doit rester en place.
- BA-009/BA-010 : décisions métier et conformité avant comptes, annuaire ou traitement de dossiers.

## Fichiers modifiés
- Créés : `scripts/browser_qa.py`, `requirements-qa.txt`, `.github/workflows/browser-qa.yml`, `docs/QA_REPORT.md`.
- Modifiés : `site/styles.css`, `.gitignore`, `AGENTS.md`, `README.md` et les cinq fichiers `docs/PROJECT_STATUS.md`, `TASK_QUEUE.md`, `AGENT_HANDOFF.md`, `DEPLOYMENT.md`, `DECISIONS.md`.

## Blocages et accès nécessaires
- GitHub push `main` et Render lecture/déploiement fonctionnent; hébergement Render `https://besoinavocat.onrender.com` avec autoDeploy.
- Constat historique du 16 octobre : accès DNS/registrar non confirmé. Il ne doit plus conduire à proposer un raccordement du domaine WordPress à Render.
- Définition et approbation du périmètre juridique et de la protection des données obligatoires avant profils professionnels, comptes TAKATAK ou mise en relation.
- Ne pas créer de faux professionnels, de collecte de données confidentielles, de backend payant ou de seconde identité.

## Prochaine action exacte
1. Lire `AGENTS.md`, ce fichier, `docs/TASK_QUEUE.md`, `docs/QA_REPORT.md`.
2. Lire SHA HEAD, CI, Browser QA, smoke et Render du dernier commit; distinguer commit de code et commit documentaire.
3. Réaliser la partie humaine BA-007 sur NVDA/VoiceOver et appareils réels, corriger les défauts prouvés.
4. Instruction historique annulée le 26 octobre : ne pas raccorder `besoinavocat.ca` à Render; suivre la reprise courante pour le portail distinct.
5. Conserver en attente BA-009/BA-010 avant de commencer annuaire, comptes ou dossiers juridiques.

## Clôture du lot contact et WordPress 0.2.1

WordPress 0.2.1 installé avec succès; contrôle visuel final du bloc prix ouvert et funnel désactivé. Backend v1 à `identityConfigured: false`; v2 bloquée par l'antivirus, sans contournement. Aucun accès réel au corpus validé. Voir [INTAKE_QA.md](INTAKE_QA.md) et [WORDPRESS_QA.md](WORDPRESS_QA.md).

## 5 décembre 2026 — mise en service du portail (fil « Portal go-live steps »)
Liste exacte des gestes restants du propriétaire (ligne MIMT publique, abonnements Amazon, Submit IAP, copie du .pem) : [GO-LIVE-PORTAIL-2026-12-05.md](GO-LIVE-PORTAIL-2026-12-05.md). `/api/health` annonce maintenant `telephonyConfigured`, `publicLine`, `amazonBilling`, `amazonSandbox`; `deploy-readiness` vérifie le numéro public et la clé Amazon. Les PR 238 et 239 sont fusionnées; le portail doit être redéployé pour le mode `?app=amazon`.

PR #265 aligne l'app et le catalogue Amazon sur la décision de Matt « Premium mensuel seulement »; les SKU Premium semestriel/annuel restent acceptés seulement pour d'anciens reçus, pas proposés. Le kit 47489891318 n'est plus à signer/soumettre; un nouveau build Amazon est requis après fusion de #265. Voir [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).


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
