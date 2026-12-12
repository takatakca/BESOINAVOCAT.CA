## Portail en production et travaux en attente · 12 décembre 2026

**Reprise à 12 h 49 HNE** · À 12 h 43 HNE, le formulaire court reste à 503 sur 0328389. `/api/catalog` annonce `intake.enabled=true` et `intake.request.enabled=false`. Le mode guidé n’a pas été activé. [Preuves et répétition](VERIFICATION-LIVE-2026-12-12-1249.md)

**Reprise à 11 h 39 HNE** · `main` et le portail servent `0328389`. Page, catalogue et santé 200. Le formulaire reste à 503. #316 ajoute désormais le vérificateur des pièces à l’archive Passenger et à l’image du portail. [Ordre et preuves](ORDRE-FUSION-2026-12-12.md)

Le portail sert `0328389`. La base et les sessions sont sur PostgreSQL. Les deux lectures de `/api/me` sans session valide ont donné HTTP 401. Les avis utilisent SMTP. Le fournisseur d’identité reste l’expéditeur des codes. [Preuve du portail](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48928511175/job/150484756364)

**Le formulaire public reste en panne.** L’API renvoie 503 malgré le chargement de la page et `intakeConfigured=true`. Le correctif de la PR nº 308 fonctionne en environnement isolé. Les versions destinées à la revue restent sur leurs branches. [Constat en production](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48902875814/job/150398138412)

[Contrôle strict des sessions](https://github.com/takatakca/BESOINAVOCAT.CA/issues/307#issuecomment-7645224023) sur le SHA complet à 05 h 16 UTC. Les dossiers d’essai ont été restaurés avec succès localement. Les six lectures autorisées et six refus interorganisations concordent avec les droits attendus. L’essai sur données fictives ne valide pas le volume en service.

L’enregistrement MX désigne `mail.besoinavocat.ca`. SPF inclut son adresse IPv4. La clé DKIM pour le sélecteur `default` est publiée et DMARC est en observation. La recherche Gmail à partir du 9 décembre n’a fourni aucune preuve de réception depuis l’adresse dédiée. Aucun message n’a été envoyé. La décision D-060 requiert encore le raccordement au routeur d’identité et le secret de Matt. Stripe demande une reconnexion pour confirmer FIRST10 dans le compte concerné.

Le contrôle de 05 h 25 UTC a confirmé sept pages et quatre scripts du portail identiques à cette version. La configuration publique signale QuickBooks disponible et DocuSign inactif. Le menu des services ne prouve aucune opération réelle. Les réponses HTTPS anonymes de l’accueil, du formulaire et de la santé contiennent HSTS et CSP. [Relevé de la vérification](https://github.com/takatakca/BESOINAVOCAT.CA/pull/270#issuecomment-7645380775)

Les [353 pages comparées](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48935616258/job/150508107083) et la construction Docker de la vitrine ont passé les contrôles. Le rapport garde un avertissement sur huit ressources que le site source ne servait pas. Le domaine principal sert WordPress, www redirige et le script de consentement de la copie renvoie encore 404 sur le domaine principal.

## Vitrine et portail · 2026-12-10 22:29 UTC · [PR nº 286](https://github.com/takatakca/BESOINAVOCAT.CA/pull/286)

Le build de prévisualisation corrige les domaines, les anciens formulaires, les contenus invérifiables et le choix de témoins. Le site public montre encore l’ancien parcours. Le portail et la vitrine ont des cibles de déploiement distinctes. **LIVE non certifié.**

## Resoumission Amazon Appstore — 9 décembre 2026

**BLOQUÉ — pas resoumis, pas approuvé, pas LIVE vérifié.** Audit et preuves : [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md). Code IAP/mode Amazon fusionné (PR 235, 238, 239, 240); run 47489891318 vert et kit 15920801063 disponible jusqu'au 4 janvier 2027. Aucun fichier `mobile/` n'a changé depuis le commit du kit. L'audit a trouvé un défaut de navigation EN/ES dans les pages de confidentialité du mode Amazon; correctif ciblé dans [PR #263](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263), CI en cours, non fusionné/non déployé. Les captures disponibles viennent de l'aperçu fictif et doivent être comparées à l'APK sur Fire. Restent les contrôles de console, la décision contradictoire Premium mensuel/semestriel, les IAP, le PEM/signature par Matt, le remplacement APK, la réponse au rejet et « Submit for review », puis vérification publique après approbation. Console Amazon et production non relues en direct dans cette session; dernier état Amazon documenté le 6 décembre : `amazonBilling:true`, `amazonSandbox:false`. Google Drive `DISABLED_BY_ADMIN`; notes GitHub uniquement. Aucun achat, secret ou mot de passe.


## Parcours et conformité — 8 décembre 2026 (PR 251, branche `claude/parcours-conformite-2026-12-08`, D-059)

Ordre de Matt du 8 décembre : parcours réel client et avocat, Loi 25, FR/EN/ES, bulle d'aide. Fiche complète : [PARCOURS-CONFORMITE-2026-12-08](PARCOURS-CONFORMITE-2026-12-08.md).
- **Vérifié en direct** (portail, bureau et téléphone) : santé « ok », FIRST10 10 % annoncé, aucune requête vers un tiers ni témoin avant une action sur 12 pages publiques, « Se connecter avec Google » mène à l'écran de Google.
- **Vérifié sur banc local** (même code, identité simulée) : parcours client complet (inscription, code, premier dossier avec pièce, « Vers votre avocat », prêt) et avocat (inscription, code, dossier offert sans nom de pièce, acceptation, échanges), sans erreur.
- **Corrigé** : langue du navigateur par défaut et choix gardé (`prefs.js`, deux préférences seulement); connexion et inscription traduites EN/ES; finalité et liens de politique à l'inscription; offre d'inscription jamais remontrée après une connexion; FIRST10 rappelé avant Stripe; politique `/privacy` (EN) et `/privacidad` (ES), Pierre Lévesque nommé, §6 (Stripe, Google, Amazon, SMTP), §9 (préférences), §11 (droits depuis le portail); sélecteur FR/EN/ES sur toutes les pages publiques; bulle d'aide ronde au téléphone qui s'efface au lieu de couvrir un bouton (0 recouvrement mesuré), ajoutée à `/avocat`; textes publiés des conditions recopiés tels quels dans `docs/legal` (le générateur aurait remis l'ancien texte).
- **En production** (déploiement Coolify de `5504f0b`, 19:38 UTC; vérifié à 19:45 UTC) : `/privacy`, `/privacidad`, `/prefs.js`, `/invitation` en 200; FR/EN/ES sur les 15 pages publiques (bureau et téléphone); navigateur anglais → accueil et formulaire en anglais, espagnol → espagnol, français → français; fenêtre FIRST10 présente; aucune requête vers un tiers ni témoin avant action; bulle d'aide visible à la plupart des positions et **0 recouvrement** d'un bouton, lien ou champ au téléphone (8 pages, toutes les positions de défilement).
- **En production** (déploiement Coolify de `35c901e`, 20:49 UTC ; vérifié à 20:52 UTC) : corrections certification passe 1 (PR 253) — /api/health 200 (sqlite, bascule PostgreSQL non touchée), /invitation 200, app.js 388 834 octets avec « case-invite-retry » ×3 et « Recherche en cours » ×1 ; app running:healthy. Vérifications en session connectée à confirmer en passe 2 navigateur (PC).
- **Reste (personne)** : voir côté avocat, en production, le dossier réel offert le 8 décembre — **bloqué le 9 décembre** : un avocat ne voit les dossiers offerts qu'avec un essai ou un abonnement actif, et l'essai de 14 jours exige une carte chez Stripe (puis 3 600 $ par année, sauf annulation); à faire avec un compte avocat déjà actif, ou sur décision humaine (aucun compte d'essai créé); inscription client : envoi du code vérifié le 9 décembre (deux courriels reçus en boîte de réception, 13:46 et 22:08 UTC), **une personne doit taper le code** pour finir, puis vérifier dans Stripe Checkout que FIRST10 retire 10 %, sans payer; code FIRST10 présent et limité à la première transaction dans le Stripe de production; relecture juridique des versions EN et ES de la politique. Détail : [PARCOURS-CONFORMITE](PARCOURS-CONFORMITE-2026-12-08.md#vérifications-du-9-décembre-2026-après-midi-et-soir). État du 10 décembre (06:30 UTC) : inscription du client de test **confirmée** le 9 décembre à 22:59:59 UTC (code tapé par une personne); dossier de test, forfait et FIRST10 dans Stripe Checkout attendent une **connexion par code tapée par Matt en personne**; FIRST10 « première transaction » : le connecteur Stripe ne voit que le compte « takatak.ca » (aucun coupon, aucun produit BesoinAvocat), **le compte Stripe de BesoinAvocat doit être relié**; courriel du code : **décision D-060 prise** (un expéditeur par produit, `avis@besoinavocat.ca`), côté BesoinAvocat livré et inactif par défaut; reste au propriétaire de l'identité TAKATAK : routeur, crochet Supabase et secret ([COURRIEL-CODE-PAR-PRODUIT](COURRIEL-CODE-PAR-PRODUIT.md)).

## Migration PostgreSQL prête à fusionner — 8 décembre 2026 (PR 250, branche `migration-postgres`)

La PR 250 (SQLite → PostgreSQL, code de Taktak/Muse corrigé contre un vrai PostgreSQL 16 : 639/639 tests) est rendue fusionnable ce 8 décembre : `npm ci` ajouté aux workflows `platform-checks` et `portal-qa-sweep` (corrige `ERR_MODULE_NOT_FOUND: pg`), `platform/Dockerfile` installe maintenant les dépendances (`package-lock.json` copié, `npm ci --omit=dev`, outil de migration dans l'image), allowlist MochaHost complétée de `lib/db.mjs` et du lockfile. Le harnais Python `test_backup_corpus.py` est passé à l'API async (await sur les scripts `node -e`); 17/17 de nouveau, 3/3 archive. **Sans `DATABASE_URL`, rien ne change : le portail reste sur SQLite** — la fusion est sans risque pour la production. La bascule réelle suit [MIGRATION-POSTGRES-RUNBOOK-2026-12-07](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md) : poser `DATABASE_URL` dans Coolify (base `besoinavocat-postgres` déjà provisionnée), essai à blanc de `tools/migrate-sqlite-to-postgres.mjs`, copie vérifiée sha256, bascule, SQLite gardé 7 jours en repli. Paquet MochaHost : inventaire complet périmé (21 fichiers lib absents), à refaire dans un lot séparé si ce canal sert encore.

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

## Portail premium — 4 novembre 2026, 08:11 UTC (branche `claude/project-thread-jc2sy5`, non fusionnée)

**Appels par MIMT Connect seulement**, salle vidéo du dossier, journal scellé SHA-256 et actes PDF, écrans aux couleurs de la vitrine. Tout est réel mais **éteint tant que la clé MIMT Connect n'est pas posée dans Coolify** : les écrans disent « à raccorder » et ne simulent rien. Tests 291/291. Liste exacte de ce qu'il faut raccorder (variables Coolify, étapes côté MIMT, entente Loi 25) : [COCKPIT-PREMIUM-2026-11-04.md](COCKPIT-PREMIUM-2026-11-04.md). Le portail en ligne tourne encore sur le code du 29–30 octobre : il faut fusionner puis relancer le déploiement.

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

[Réception et preuves](RECEPTION-2026-10-30.md) · [Vision premium](VISION-PREMIUM-2026-10-29.md). Les outils du workspace D-029 sont déjà livrés; la feuille de route ne vaut pas activation des modules MIMT, FastFax, IA ou paiements. La vitrine et les originaux restent préservés.

## Historique documentaire — états antérieurs au contrôle du 30 octobre

Les affirmations de DNS non basculé, de code non déployé ou de déploiement encore à faire ci-dessous sont conservées comme historique daté; l'état vérifié ci-dessus les remplace pour le portail. Les décisions concernant la vitrine et les services payants restent inchangées.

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

**Périmètre coordonné du présent lot :** la demande écrite de ce chat autorise le backend et les questionnaires fonctionnels. Aucun rendu de la vitrine n’est redessiné ni déployé. Les notes concurrentes, la copie fidèle et les intégrations de `main` (`efef692`) sont conservées; aucun fichier de vitrine n’est modifié par cette réconciliation documentaire. Les changements de la branche de livraison ont été intégrés par la PR 2; la réception authentifiée reste ouverte après restauration.

**Historique du premier lot du 28 octobre, désormais intégré :** [preuve et limites](VALIDATION-LOT-2026-10-28.md). 200 tests Node, 14 tests Python, questionnaire FR/EN, rendez-vous/usages, catalogue optionnel sans paiement, inventaire des contenus. L’application de test et le corpus sont désormais installés; la connexion réelle reste à valider. La présentation est réservée au propriétaire.

## État historique — 29 octobre 2026

CI exacte de la base déployée `efef692` : [Platform](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40814610725), [Quality](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40814610756), [Storefront](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40814610803), [Browser QA](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40814610657) et [smoke](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40814629017) réussis. Le correctif de sauvegarde proposé ensuite a ses 12 tests Python locaux; sa propre CI reste à vérifier après publication de la PR.

Le propriétaire reprend le travail et confirme la sortie de WordPress. [Liste opérationnelle pour son développeur disponible](DEV-A-FAIRE-2026-10-28.md). Code du portail intégré par la PR 2 : `348d626b76d4adcd874cc7485d2e744006b249c9`, SHA du contrôle HTTPS historique à 19 points du 28 octobre. `origin/main` relu et déployé le 29 octobre : `efef6921201602ede0139af03bbfb92f43e6f90e`, avec la copie fidèle de la vitrine (D-026) et l’intégrateur de connecteurs (D-027), aucun fournisseur activé. Historique de la reprise : base `e59a9e084966a649d260ff917d756823ff4558c4` après fusion de la PR 1, puis développement sur `codex/workspaces-appels-2026-10-28`. La réconciliation des notes conserve tous les fichiers de `main` et n’est pas une nouvelle recette du serveur.

Contrôles publics du 28 octobre, antérieurs à la configuration en cours : apex/portail A `209.42.24.127`; MX sur apex; mail CNAME sur apex; TTL 7200. Portail health 200 avec `identityConfigured:false`, `/demande` 404; vitrine `/healthz` 404. **Corpus restauré et connexion configurée; accès utilisateur réel non validé.** Protéger le courrier avant la bascule, puis vérifier l’accès réel du propriétaire.

Contrôle daté du 28 octobre : le site d’orientation Render, dont le contenu `site/` est inchangé, a été republié au commit `348d626b76d4adcd874cc7485d2e744006b249c9`; les sept URL du smoke public passent. Ce contrôle ne valide pas le portail Node ni les dossiers privés.

Lot validé localement : questionnaire par domaine FR/EN, rendez-vous, chronomètre personnel serveur et registre des durées. Adaptateur Facturations limité à des lectures et une préparation locale de brouillons, fermé par défaut. Aucun appel réel, paiement ou souscription activé. Tarifs de stockage client, minutes et commissions non fixés.

Les sections antérieures suivantes sont conservées comme historique; leurs consignes « notes seulement » et maintien de WordPress sont remplacées par le mandat du 28 octobre.

**Premier fichier à lire : [REPRISE-SUIVANTE-2026-10-26.md](REPRISE-SUIVANTE-2026-10-26.md)**, dont la section du 27 octobre.

**Priorité : rendre l'accès personnel au backend réellement utilisable avant de poursuivre la vitrine.** État documentaire vérifié le 26 octobre 2026; aucun nouveau déploiement réalisé par cette mise à jour.

## État des trois surfaces

| Surface | Fait vérifié | Ce qui reste ouvert |
|---|---|---|
| `besoinavocat.ca` | WordPress HTTPS chez MochaHost; installation 0.2.1 réussie par l'interface WP, après contrôle visuel de la 0.2.0; aperçu `tableau-de-bord` conservé | **0.2.2 installée** le 27 oct. : bloc prix non recouvert, CTA 1839 sans saut ni piège clavier sur l'accueil, contrôle officiel 24/24. Parcours « Trouver mon avocat » en boucle sans formulaire ([inventaire](WORDPRESS_CTA_INVENTORY.md)); funnel désactivé |
| `www/` (future vitrine) | **Copie exacte du site WordPress** (D-026), prise le 28 oct. : 348 pages, page 404 et 1 870 fichiers, mêmes adresses. Seules les couleurs changent, en tons juridiques. Texte identique, mot pour mot : voir les preuves ci-dessous et [STOREFRONT](STOREFRONT.md#preuves) | Validation du propriétaire; application Coolify; bascule DNS par son développeur (BA-031); textes de BA-032 |
| `portail.besoinavocat.ca` | Première version technique Node/Passenger joignable; contrôle HTTP courant health 200 (`mode: pilot`, `identityConfigured: false`), dossiers anonymes 401 | Archive v2 avec connexion/corpus refusée par antivirus; pas de connexion utilisateur réelle ni de corpus distant actif validé |
| `besoinavocat.onrender.com` | Site d'orientation statique distinct, service Render actif sur `main` | Ne fournit pas le backend ni les dossiers; ne pas déplacer le domaine WordPress vers Render |

## Connecteurs du portail — 29 octobre 2026 (D-027)

- **Fait dans le code** :
  - chaque avocat relie ses propres comptes : Zoom, Outlook et Google Agenda avec actions sur les rendez-vous; DocuSign et Clio Canada en connexion seulement;
  - OAuth avec PKCE, état à usage unique, jetons chiffrés AES-256-GCM avec une clé séparée de la base;
  - notifications Zoom, Stripe, Twilio et DocuSign signées et dédupliquées;
  - écran **Intégrations** et boutons sur les rendez-vous. Détail : [INTEGRATIONS](INTEGRATIONS.md).
- **Preuves** :
  - `node --test platform/test/*.test.mjs` : 210 tests, dont 15 nouveaux. Quatre défauts injectés volontairement (jeton en clair, signature non vérifiée, lien d'hôte gardé, état non lié) sont chacun détectés;
  - Chromium, sous la CSP réelle du portail, avec des fournisseurs simulés : Connecter, puis consentement, puis retour « Service connecté », puis « Créer la réunion Zoom » sur un rendez-vous. À 1440 et 390 px : aucune erreur de script et aucun débordement;
  - image Docker du portail construite : `/integrations/callback` 200, notifications refusées tant qu'elles ne sont pas configurées (503), clé créée en `-rw-------` par l'utilisateur `node`.
- **Non fait** :
  - aucun compte développeur n'est ouvert et aucun connecteur n'est vérifié avec un vrai compte;
  - aucun paiement, SMS ni envoi pour signature n'est actif.

## Preuves de la copie exacte du 28 octobre (D-026)

Détail complet : [STOREFRONT](STOREFRONT.md#preuves).

Contrôles du 28 octobre 2026 sur la construction finale, sauf mention contraire. Outils : Chromium (Playwright 1.63), Tesseract 5.3.4 `fra+eng`, axe-core 4.10.2. La copie a été prise à 08:24 UTC : une modification faite ensuite dans WordPress n'y figure pas.

- **Mot pour mot, contre la copie de WordPress** (`check-site`, aussi exécuté dans l'image Docker et la CI) :
  - 348 pages sur 348 ont un texte visible identique;
  - aucun caractère HTML n'est abîmé et aucun orange ne reste dans les styles;
  - aucun fichier n'est chargé d'un tiers, hormis les deux images de jurigo.ca;
  - tous les liens internes aboutissent.
  CI « Storefront checks » verte.
- **Mot pour mot, contre le site en ligne** (`compare-live --ocr`, à 1440 px, chaque page défilée jusqu'au bout) :
  - le texte affiché est **identique sur les 348 pages**, sans erreur de script sur la copie. MochaHost a répondu un 503 passager pour `/contestation-contravention-avocat/`; recontrôlée ensuite, la page répond 200 et est identique;
  - **OCR** de la capture pleine page de la copie : en moyenne **97,1 %** des mots du site en ligne sont retrouvés (médiane 97,5 %); 343 pages sont à 90 % ou plus;
  - les cinq pages sous 90 % sont du texte sur photo ou des pages très courtes : `/demande/`, `/a-propos/`, `/consultations/`, `/log-in/` et `/recrutement/`. La capture de WordPress, lue de la même façon, obtient le même score : `/demande/` 71,4 % en ligne contre 70,1 %, `/a-propos/` 83,9 % contre 83,8 %, `/log-in/` 86,5 % des deux côtés;
  - seul écart notable : `/recrutement/`, 94,2 % contre 87,1 %. Il vient du découpage de la page par Tesseract. Le pied de page, lu seul, donne les mêmes mots des deux côtés (747 et 748), et aucun pixel n'y diffère de plus de 40 sur 255;
  - ce passage a été fait avant deux corrections : le charbon conservé et le caractère `&#039;` (voir plus bas). Le texte affiché n'en dépend pas. Dix pages ont été recontrôlées sur la construction finale : texte identique.
- **Mises en page** : dans Chromium, page défilée, on compare la position et la taille de chaque titre, image et bouton, à 2 px près.
  - À 1440 px : 348 pages sur 348 identiques (16 904 éléments), à la hauteur de page près.
  - À 390 px : 348 pages sur 348 identiques (15 245 éléments).
  - Un écart a été trouvé et corrigé : sur `/succession/`, la page était 59 px plus courte à 1440 px. La règle des couleurs lisait le caractère `&#039;` (les guillemets de « Nunito Sans » dans un style en ligne) comme la couleur `#039`, et le nom de la police était cassé. La règle est corrigée et `check-site` refuse désormais tout caractère abîmé. Après correction, la page est identique; le passage à 390 px a été fait avec la correction.
- **Couleurs rendues et CSP** : dans l'image Docker finale, 349 adresses à 1440 px et 14 pages aussi à 390 px :
  - aucune violation de la CSP;
  - aucun orange calculé sur un élément visible;
  - aucune erreur de script ni fichier en échec, hormis les images de jurigo.ca (en 404 sur WordPress aussi).
- **Contraste** (axe-core, règle `color-contrast`, WordPress contre copie, sur les 348 pages) :
  - WordPress compte 1 386 violations, la copie 9 : la copie en a moins sur chaque page, et plus sur aucune;
  - restent de petits libellés gris de `/` et de `/tableau-de-bord/`, de même clarté que sur WordPress;
  - le titre « Digne de confiance à travers le Québec. » de `/consultations/` est violet `#8400E4` sur fond presque noir sur WordPress (rapport 2,72; il en faut 4,5). Devenu marine, il était moins lisible (1,95). Il passe en marine pâle `#c3d1ea` (11,97), comme les cinq titres sur photo sombre.
- **Formulaires** :
  - MetForm de `/professionnels/` : 9 champs, même hauteur (426 px) et même bouton « OBTENIR DES NOUVEAUX CLIENTS » que sur WordPress. Un envoi valide mène à `portail.besoinavocat.ca/demande?role=professional`, sans aucune requête d'envoi;
  - la connexion de `/log-in/` mène au portail.
- **Bannière de témoins** : mêmes boutons que sur WordPress, même comportement (voir « Gardé tel quel »).
- **Logo** : mêmes lettres et même flèche; le charbon est inchangé et l'orange devient bordeaux.
- **Image Docker** (nginx 1.28, construite localement et en CI) :
  - `/healthz` répond;
  - les pages répondent 200;
  - réponses 301 : une adresse sans barre oblique finale, `/avocat-aide-juridique/`, et www vers le domaine principal;
  - réponses 404 : une page inconnue (page 404 de WordPress), `wp-login.php`, `wp-admin`, `xmlrpc.php`, `wp-json` et `.env`;
  - le PDF `download.php` répond 200 en `application/pdf`;
  - l'en-tête CSP est présent.
- **Tests du dépôt** :
  - `node --check site/app.js` et `site/guide.mjs`;
  - `node --test tests/*.test.mjs` : 12 sur 12;
  - `node --test platform/test/*.test.mjs` : 113 sur 113 sous Node 22 en local; la CI utilise Node 24.19.
- **Limites** :
  - ces contrôles ne sont pas une certification WCAG, ni un test avec lecteur d'écran;
  - le rendu n'a été vérifié que dans Chromium, pas dans Safari ou Firefox;
  - l'OCR est une aide : la preuve mot pour mot est la comparaison du texte affiché.

## Historique : preuves de la refonte du 27 octobre (D-022, refusée)

Le design de cette refonte n'est plus servi depuis le 28 octobre; son texte importé reste dans `www/content/`. Contrôles faits alors sur sa construction finale, localement, avant le push :

- `node www/tools/check-site.mjs` : 350 pages, **0 erreur** (titres, h1, descriptions, liens internes, images, texte importé présent).
- **Les 349 pages** rendues dans Chromium à 390 px :
  - HTTP 200, aucune erreur de console ni ressource en échec;
  - aucun débordement horizontal, et aucun non plus à 320 px sur les pages les plus chargées;
  - **0 violation axe-core 4.10 WCAG 2.1 A/AA** (les avertissements de bonnes pratiques signalés ont aussi été corrigés).
- Conteneur nginx réel, sous sa CSP stricte : aucune violation, les trois polices chargées, en-têtes et redirections vérifiés, accueil de 14 Ko compressé.
- Conteneur du portail : `healthy`, polices servies, catalogue `2026-10-27.2`. Une demande synthétique avec la région `ontario` reçoit 201 et une référence; renvoyée avec la même clé, elle redonne la même référence, avec une seule ligne en base.
- Tests : 12 Node du site, 132 Node portail et module WordPress, 3 suites PHP, tests Python du paquet et de la sauvegarde.
  - Le test du lanceur Passenger exige Node 24.19 et passe en CI, pas sur le Node 22 local.
  - Le contrôle des 27 liens externes est consigné dans [CONTENT_CORRECTIONS](CONTENT_CORRECTIONS.md).
- Comparaison au site WordPress en ligne : 36 587 phrases sur 36 835 sont identiques; l'écart correspond aux 141 corrections documentées.
- Ce n'est pas une certification WCAG ni un test avec lecteur d'écran physique.

## Backend : réalisé et restant

Le code de `platform/` inclut les sessions navigateur TAKATAK via son fournisseur confirmé, les grants explicites et droits par dossier, les sessions SQLite chiffrées partagées entre workers, les pièces/versions avec SHA-256 et provenance, la recherche littérale avec citations par page, les échanges, le temps soumis à validation indépendante et le journal d'audit. Ce code ne prouve pas son activation sur l'hébergement.

Le corpus a été importé localement dans trois dossiers distincts. La sauvegarde applicative a été vérifiée puis restaurée localement avec contrôle SQLite, tailles et empreintes. Une copie privée de cette sauvegarde a été reçue chez MochaHost avec empreinte concordante. **Copie distante de sauvegarde seulement : aucune restauration ni activation du corpus dans le portail distant.** Les occurrences communes ne s'additionnent pas comme de nouvelles pièces; les déclarations, analyses, OCR et vérifications ouvertes gardent leur statut. Les originaux et le paquet de 312 annexes ne sont pas modifiés.

MochaHost a refusé le paquet `besoinavocat-cpanel-2026-10-26-v2.zip` avec `Sanesecurity.Foxhole.JS_Zip_11.UNOFFICIAL FOUND`. Son SHA-256 est `6593ad7db2028e63f22809a1d23f1334d1fb3c3f4283786730738c2e9923c71c`. Le rejet n'est pas résolu par les tests du code. L'analyse du paquet exact par l'hébergeur reste attendue; aucune neutralisation de l'antivirus ou autre méthode d'installation pour esquiver le contrôle n'est autorisée. La recherche courriel ciblée rapportée lors de cette reprise n'a pas retrouvé de réponse concernant l'archive; elle ne prouve pas l'absence de toute réponse par une autre voie.

Les paramètres serveur et fichiers privés ont été préparés selon les reçus, mais la première version technique n'exploite pas encore le nouveau raccordement. **Aucune connexion réelle de l'utilisateur, consultation de ses dossiers en production ou configuration de son mot de passe n'est déclarée effectuée.** Les futurs essais doivent utiliser son identité TAKATAK existante et ses habilitations, sans nouvelle autorité d'identité ou permission implicite.

Le code du parcours/formulaire (`intake` / `funnel`) est préparé et testé; son module WordPress est inclus dans la 0.2.1 installée, mais **le funnel reste désactivé** et le service de réception Node n'est pas activé. Aucune collecte réelle, paiement ou réussite de formulaire n'en découle. Voir [TASK_QUEUE](TASK_QUEUE.md).

## Dernier contrôle CI du code

Code `5a230e52c758a626f31be24abeef2cce5242b3c1` : les quatre runs sont réussis, avec **133 tests Node, 12 tests Python et trois suites PHP**.

- [Quality — 40421216083](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421216083).
- [Platform PR — 40421216013](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421216013).
- [Browser — 40421215940](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421215940).
- [Platform push — 40421210422](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421210422).

Ces contrôles ne valident ni une connexion réelle au portail ni le rendu final du bloc prix 0.2.1. La mise à jour documentaire présente ne crée aucun commit ou déploiement.

## Contrôle GitHub et Render préalable — historique conservé

- `main` : `b56d027c4172ddde5e362497731ac1ae80805fe0`.
- Branche `codex/espace-client-avocat` : `ee278313707bbec608c15df11e402decce66f7ee`, identique entre copie locale et distante lors de la lecture; trois commits d'avance, aucun retard, 57 fichiers différents et aucun changement dans `site/`.
- [PR 1](https://github.com/takatakca/BESOINAVOCAT.CA/pull/1) ouverte en brouillon; aucune issue retournée par la recherche.
- Au SHA `ee27831`, [Quality checks](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370703), [Browser QA](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370666) et [Platform pilot checks](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370653) sont réussis. Ces résultats ne couvrent pas les modifications locales ultérieures.
- Render : service `srv-db7srnmi0phs73ahkue0`, déploiement `dep-db8qsb6k1f9s73epefs0` **live au SHA de main**, publication de `site/`, déploiement automatique depuis `main` actif.
- [Smoke public du 26 octobre](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40362705338) réussi. Il vérifie le site Render, pas la connexion ou le corpus MochaHost.

## Vitrine et contenu préservés

L'export WordPress préalable comportait 348 pages, dont 347 publiées; il précède la création de l'aperçu. La sauvegarde privée et l'export restent hors Git. Les corrections ciblées ont porté sur les anciennes marques d'opérateur et des promesses promotionnelles injustifiées, sans supprimer les articles, URL ou informations documentaires. Les noms de cabinets cités à titre éditorial ne deviennent pas des partenaires.

Historiquement, le plugin 0.1.2 et la page 5820 avaient été contrôlés sur ordinateur, avec trois lint PHP et `check-render.php` réussis. La 0.2.0 a ensuite été installée et contrôlée visuellement : tarifs 100/300 CAD et corrections des articles 2186, 4663, 5082 et 5715. **La 0.2.1 est maintenant installée avec succès par l'interface WP**; elle remet le CTA orange dans le flux normal pour corriger sa superposition aux prix. Le bloc prix a été contrôlé sur le site réel le 27 octobre : non recouvert de 320 à 1440 px. Le CTA 1839 provoque en revanche un saut en fin de page et un piège clavier; le correctif 0.2.2 est **installé** et réussit le contrôle officiel 24/24 ([WORDPRESS_QA](WORDPRESS_QA.md)). Le funnel reste désactivé. Les contrôles mobiles, clavier et FR/EN ne sont pas déduits des tests CI. Téléphone de contact : **514-825-2825**, sans service automatisé activé. Yan Romanowski est le seul partenaire déclaré par le propriétaire; cette déclaration n'est pas une vérification professionnelle indépendante.

## Conditions commerciales et limites

- Demandes clients toujours gratuites, sans condition d'engagement avec un avocat.
- Offre professionnelle : **100 CAD/semaine ou 300 CAD/mois**.
- **Crédits IA en supplément**; honoraires juridiques distincts.
- Paiements, abonnements, crédits IA, voix et services automatisés non activés. Aucune facturation ou souscription implicite.

Les anciens nombres de tests et mentions « aucune application créée » présents dans les états antérieurs décrivent des étapes précédant `ee27831`; ils ne doivent plus guider la reprise. La clôture du prochain lot exige une connexion réelle, des accès correctement isolés, des téléchargements et citations vérifiés, puis un contrôle de déconnexion, sans exposer de secrets ou de pièces dans les journaux.

## Clôture du lot contact et WordPress 0.2.1

Installation WordPress 0.2.1 réussie; funnel désactivé; contrôle visuel final des prix ouvert. Le Node v1 reste à `identityConfigured: false`; v2 refusée par l'antivirus, sans contournement. Aucun accès réel au corpus n'est validé. CI du code verte, y compris PHP; voir [INTAKE_QA.md](INTAKE_QA.md) et [WORDPRESS_QA.md](WORDPRESS_QA.md).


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
