## Vitrine et portail · 2026-12-10 22:29 UTC · [PR nº 286](https://github.com/takatakca/BESOINAVOCAT.CA/pull/286)

Le [job 149562905642](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48659308980/job/149562905642) indique que la demande pour le portail est en file. Vérifier la fin dans Coolify puis les destinations de /demande, /faq, /professionnels et /tableau-de-bord. La cible storefront ne remplace pas le raccordement prévu au portail. Protéger les anciennes URL des articles avant la bascule. **LIVE non certifié.**

## Resoumission Amazon Appstore — 9 décembre 2026

L'état de l'API Amazon et du portail en direct n'a pas pu être revalidé dans cette session. Dernière preuve datée : `docs/GO-LIVE-PORTAIL-2026-12-05.md` relit le 6 décembre (`amazonBilling:true`, `amazonSandbox:false`); déploiement Coolify `35c901e` noté sain le 8 décembre. Contrôle live actuel requis avant la soumission. Détails et blocages : [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).

# DEPLOYMENT — BESOINAVOCAT.CA

## Parcours et conformité — 8 décembre 2026 (PR 251, branche `claude/parcours-conformite-2026-12-08`, D-059)

Ordre de Matt du 8 décembre : parcours réel client et avocat, Loi 25, FR/EN/ES, bulle d'aide. Fiche complète : [PARCOURS-CONFORMITE-2026-12-08](PARCOURS-CONFORMITE-2026-12-08.md).
- **Vérifié en direct** (portail, bureau et téléphone) : santé « ok », FIRST10 10 % annoncé, aucune requête vers un tiers ni témoin avant une action sur 12 pages publiques, « Se connecter avec Google » mène à l'écran de Google.
- **Vérifié sur banc local** (même code, identité simulée) : parcours client complet (inscription, code, premier dossier avec pièce, « Vers votre avocat », prêt) et avocat (inscription, code, dossier offert sans nom de pièce, acceptation, échanges), sans erreur.
- **Corrigé** : langue du navigateur par défaut et choix gardé (`prefs.js`, deux préférences seulement); connexion et inscription traduites EN/ES; finalité et liens de politique à l'inscription; offre d'inscription jamais remontrée après une connexion; FIRST10 rappelé avant Stripe; politique `/privacy` (EN) et `/privacidad` (ES), Pierre Lévesque nommé, §6 (Stripe, Google, Amazon, SMTP), §9 (préférences), §11 (droits depuis le portail); sélecteur FR/EN/ES sur toutes les pages publiques; bulle d'aide ronde au téléphone qui s'efface au lieu de couvrir un bouton (0 recouvrement mesuré), ajoutée à `/avocat`; textes publiés des conditions recopiés tels quels dans `docs/legal` (le générateur aurait remis l'ancien texte).
- **En production** (déploiement Coolify de `5504f0b`, 19:38 UTC; vérifié à 19:45 UTC) : `/privacy`, `/privacidad`, `/prefs.js`, `/invitation` en 200; FR/EN/ES sur les 15 pages publiques (bureau et téléphone); navigateur anglais → accueil et formulaire en anglais, espagnol → espagnol, français → français; fenêtre FIRST10 présente; aucune requête vers un tiers ni témoin avant action; bulle d'aide visible à la plupart des positions et **0 recouvrement** d'un bouton, lien ou champ au téléphone (8 pages, toutes les positions de défilement).
- **En production** (déploiement Coolify de `35c901e`, 20:49 UTC ; vérifié à 20:52 UTC) : corrections certification passe 1 (PR 253) — /api/health 200 (sqlite, bascule PostgreSQL non touchée), /invitation 200, app.js 388 834 octets avec « case-invite-retry » ×3 et « Recherche en cours » ×1 ; app running:healthy. Vérifications en session connectée à confirmer en passe 2 navigateur (PC).
- **Reste (personne)** : voir côté avocat, en production, le dossier réel offert le 8 décembre — **bloqué le 9 décembre** : un avocat ne voit les dossiers offerts qu'avec un essai ou un abonnement actif, et l'essai de 14 jours exige une carte chez Stripe (puis 3 600 $ par année, sauf annulation); à faire avec un compte avocat déjà actif, ou sur décision humaine (aucun compte d'essai créé); inscription client : envoi du code vérifié le 9 décembre (deux courriels reçus en boîte de réception, 13:46 et 22:08 UTC), **une personne doit taper le code** pour finir, puis vérifier dans Stripe Checkout que FIRST10 retire 10 %, sans payer; code FIRST10 présent et limité à la première transaction dans le Stripe de production; relecture juridique des versions EN et ES de la politique. Détail : [PARCOURS-CONFORMITE](PARCOURS-CONFORMITE-2026-12-08.md#vérifications-du-9-décembre-2026-après-midi-et-soir). État du 10 décembre (06:30 UTC) : inscription du client de test **confirmée** le 9 décembre à 22:59:59 UTC (code tapé par une personne); dossier de test, forfait et FIRST10 dans Stripe Checkout attendent une **connexion par code tapée par Matt en personne**; FIRST10 « première transaction » : le connecteur Stripe ne voit que le compte « takatak.ca » (aucun coupon, aucun produit BesoinAvocat), **le compte Stripe de BesoinAvocat doit être relié**; courriel du code : **décision D-060 prise** (un expéditeur par produit, `avis@besoinavocat.ca`), côté BesoinAvocat livré et inactif par défaut; reste au propriétaire de l'identité TAKATAK : routeur, crochet Supabase et secret ([COURRIEL-CODE-PAR-PRODUIT](COURRIEL-CODE-PAR-PRODUIT.md)).
- **Revérifié en direct le 12 décembre 2026** (03:20–03:40 UTC, production `0328389` = `main` exact) : politiques `/privacy`, `/privacidad`, `/confidentialite` et `/conditions` identiques octet pour octet au dépôt; FR/EN/ES présents sur les 15 pages publiques (bureau et téléphone); aucun témoin, aucun stockage et aucune requête vers un tiers avant une action (15 pages, deux formats); fenêtre FIRST10 en français, anglais et espagnol (pas avant 10 s, ne revient pas, rien n'est stocké); bulle d'aide : 0 recouvrement au toucher (15 pages, téléphone, toutes les positions de défilement). **Constat** : quand elle s'efface, la bulle restait atteignable au clavier mais invisible (opacité 0 sous le focus) → correctif PR 310 (CI verte, 5 contrôles), non fusionné. **Constat d'une autre session, sur le même `runtimeSha`** : le formulaire public `/demande` répond 503 sur PostgreSQL (preuve de la PR 308, 2026-12-11 23:57 UTC) → PR 308; relue : elle corrige les deux seules mises à jour ambiguës qui restaient (`ba_intake_limits`, `csp_reports`), toutes les autres `ON CONFLICT … DO UPDATE` du code sont qualifiées.
- **Reste au 12 décembre (Matt ou une personne)** : fusionner la PR 308 (tant qu'elle ne l'est pas, aucun client ne peut envoyer de demande publique), puis les PR 310 et 300 (bulle d'aide); taper le code de connexion du compte client de test, puis créer le dossier, choisir le forfait et vérifier que Stripe Checkout retire 10 % avec FIRST10, sans payer; une session avocat déjà active pour voir le dossier offert le 8 décembre; relier le Stripe de BesoinAvocat au connecteur pour vérifier que FIRST10 vaut pour la première transaction seulement; activer D-060 (routeur d'identité, crochet Supabase, liste d'autorisation, secret); preuve en direct de l'invitation #297 avec un vrai compte client; relecture juridique des politiques EN et ES.

## Migration PostgreSQL prête à fusionner — 8 décembre 2026 (PR 250, branche `migration-postgres`)

La PR 250 (SQLite → PostgreSQL, code de Taktak/Muse corrigé contre un vrai PostgreSQL 16 : 639/639 tests) est rendue fusionnable ce 8 décembre : `npm ci` ajouté aux workflows `platform-checks` et `portal-qa-sweep` (corrige `ERR_MODULE_NOT_FOUND: pg`), `platform/Dockerfile` installe maintenant les dépendances (`package-lock.json` copié, `npm ci --omit=dev`, outil de migration dans l'image), allowlist MochaHost complétée de `lib/db.mjs` et du lockfile. **Sans `DATABASE_URL`, rien ne change : le portail reste sur SQLite** — la fusion est sans risque pour la production. La bascule réelle suit [MIGRATION-POSTGRES-RUNBOOK-2026-12-07](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md) : poser `DATABASE_URL` dans Coolify (base `besoinavocat-postgres` déjà provisionnée), essai à blanc de `tools/migrate-sqlite-to-postgres.mjs`, copie vérifiée sha256, bascule, SQLite gardé 7 jours en repli. Paquet MochaHost : inventaire complet périmé (21 fichiers lib absents), à refaire dans un lot séparé si ce canal sert encore.

## Monétisation complète (D-041) — 18 novembre 2026 (branche `claude/project-thread-ygkgpu`)

Forfaits client Essentiel (gratuit) / Premium (15 $/mois, 150 $/an), essai Premium 14 jours sans carte, espace compté par compte (1 Go / 50 Go + tranches de 100 Go à 5 $/mois), vidéos réservées à Premium, modules d'intégration 30 $ chacun + abonnement Intégrations 9 $/mois, accès avocat gratuit. Routes `/api/pricing` (publique), `/api/billing`, `/api/billing/checkout`, `/api/billing/portal`; page `/forfaits`; panneau « Mon forfait » dans Réglages; notifications Stripe signées. Rien n'est limité tant que Stripe n'est pas raccordé. À faire : créer les cinq prix, les taux TPS/TVQ et le webhook dans Stripe ALKAO.CA, poser les variables dans Coolify et redéployer (liste dans [MONETISATION](MONETISATION.md) §4).

## Demande guidée → tableau de bord, client pilote Costa — 18 novembre 2026 (PR #67 fusionnée, `main` c6ec46a)

La demande guidée `/demande` mène maintenant à « Créer mon tableau de bord » (domaine et résumé repris dans le premier dossier, rien d'autre ne voyage, aucun stockage navigateur); `/?signup=1` ouvre directement l'inscription cliente. 391/391 tests Node. Le site WordPress besoinavocat.ca n'a **aucun lien vers le portail** : liste exacte des boutons à rebrancher dans [RACCORDEMENT-SITE-PUBLIC-2026-11-18](RACCORDEMENT-SITE-PUBLIC-2026-11-18.md) (propriétaire ou Mike, Elementor). Client pilote : **Costa / Chambly** (dossier sinistre R2NETTE, pièces sur le Drive, jamais dans ce dépôt); Quadro Holding = compte du propriétaire. Inscription Costa lancée dans le Chrome du propriétaire le 18 novembre 05:10 UTC (code courriel envoyé). Reste au technicien : **redéployer `main` manuellement** (autodéploiement éteint) pour que `/demande` → tableau de bord soit en ligne.

## Textes légaux en projet — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Sur réponse du propriétaire (20:57 UTC) : numéro public **(855) 3-AVOCAT**, appels facturés à la minute, textes légaux à rédiger par nous. Livrés dans [`docs/legal/`](legal/README.md) : politique de confidentialité, conditions de l'espace avocat, entente Loi 25 avec MIMT, relecture du consentement de la demande guidée avec reformulations (D-037). **Projets à faire valider par un avocat avant publication**; crochets à compléter par le propriétaire (identité légale, responsable PRP, durées de conservation D-030, tarifs). Reste ensuite : publication de la politique sur le WordPress (propriétaire/Mike), lien des conditions dans `/avocat`, signature de l'entente avant d'activer les appels, nouvelle version du consentement si les reformulations sont retenues.


## Parcours complet « préparer son dossier → un avocat l'accepte » — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Inscription libre d'une personne cliente par code courriel (« Créer mon tableau de bord »), domaine de droit + résumé + état *préparation / prêt / accepté* sur chaque dossier, liste « Dossiers prêts à accepter » et bouton « Accepter ce dossier » dans l'espace avocat, domaines de pratique dans le profil de l'avocat, message automatique à la personne à l'acceptation (D-036, [ESPACE-AVOCAT](ESPACE-AVOCAT.md)). 388/388 tests Node, 17/17 Python, 3/3 archive. Aucun paiement (consigne du 13 novembre). Reste au technicien : redéploiement manuel du portail depuis `main` (autodéploiement éteint), `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` avec livraison réelle du courriel, « Enable email signups » chez le fournisseur TAKATAK; au propriétaire : rien de nouveau pour ce lot.


## PR #52 — conflit de fusion résolu, en attente de la revue du 14 novembre 2026 20:00

La PR #52 (cockpit : carte « Votre avocat », téléphone (514) 949-0887 + « Par chat / Par courriel », coordonnées aussi côté responsable) ne pouvait plus fusionner : `main` (c603a550, PR #60) avait avancé. Conflit limité à `docs/JOURNAL-AGENTS.md` (ajout-ajout) : les 4 entrées SOCIO du 2026-11-11 sont conservées avant les 20 entrées `main` du 2026-11-13, verbatim (133 entrées). `platform/public/app.js` et `platform/test/cockpit.test.mjs` ont fusionné sans conflit. Contrôles : `node --check` OK, suite plateforme 384/384 (Node 24.22). Branche `socio/cockpit-avocat-2026-11-11` mise à jour par fusion de `main` (commit `a2e8131`). **La PR n'est pas fusionnée** : fusion décidée à la revue de ce soir 20:00 avec Matt. Reste ensuite : redéploiement manuel Coolify (`besoinavocat-portail`) et provisionnement du compte avocat 6280.ca@gmail.com (accès Supabase + Coolify à confirmer : propriétaire ou Matt). — SOCIO, Agent Lévesque, 2026-11-14.


## Réception du portail — 2026-11-07 08:02 UTC

Signé **Codex**. Le propriétaire a demandé de fusionner, pousser et vérifier les dépôts **un par un**, en commençant par BESOINAVOCAT.

Le portail existant a été déployé au code `749d1b05e945df9c10c5fa1277802f51394c5aef` par Coolify `4u9anis5o0p81iw5mkmyr8pn`, terminé à 07:58:19 UTC, conteneur sain. Les 20 routes publiques ont leurs empreintes exactes sur `portail.besoinavocat.ca` et l’hôte HTTPS de diagnostic. Santé 200, API privées anonymes 401, chemins privés 404. L’écran de connexion courant et l’absence d’erreur console ont été vérifiés. Sauvegarde privée créée et vérifiée avant remplacement, volume et habilitations conservés.

La PR documentaire 6 est fusionnée après quatre contrôles verts et identification explicite de sa carte historique. La dernière ligne du journal de la branche backend est réintégrée sans modifier son auteur ni les changements plus récents de main. Aucun fichier applicatif n’est modifié par cette réception.

**Suivi du dernier SHA et de sa CI/déploiement après ces notes** : [issue 45](https://github.com/takatakca/BESOINAVOCAT.CA/issues/45). Le site d’orientation Render reste distinct. La vitrine WordPress, les DNS et le courrier restent inchangés. Livraison réelle du code courriel et session utilisateur à vérifier dans l’issue 5. Les services optionnels restent soumis à leur configuration et aux validations existantes; aucun paiement, appel, intégration ou formulaire supplémentaire n’a été activé. L’automatisation de déploiement reste à vérifier séparément des tâches ignorées en CI.

Les états plus anciens ci-dessous sont conservés comme historique et ne décrivent plus la version du portail après cette réception.


## État vérifié — 4 novembre 2026, 18:35 UTC

Cette section remplace, pour le portail, les points du 30 octobre conservés plus bas (ils décrivent une panne résorbée). Source la plus à jour : [JOURNAL-AGENTS](JOURNAL-AGENTS.md); rangement des notes du jour : [REPRISE-NOTES-2026-11-04](REPRISE-NOTES-2026-11-04.md).

- **Portail :** VPS Coolify `31.220.96.134`, image construite par `platform/Dockerfile` (voir [COOLIFY](COOLIFY.md)). Le déploiement automatique par GitHub Actions (`coolify-deploy`, PR 16) attend les secrets `COOLIFY_BESOINAVOCAT_API_TOKEN`, `COOLIFY_BESOINAVOCAT_PORTAL_DEPLOY_WEBHOOK`, `COOLIFY_BESOINAVOCAT_WWW_DEPLOY_WEBHOOK` (environnement `production`) et les variables `*_AUTODEPLOY_ENABLED=true`; le workflow a un bouton « Run workflow » et nomme lui-même ce qui manque. Sans cela, relancer Coolify à la main après chaque fusion : le site en ligne sert encore le code du 29-30 octobre.
- **Avant d'annoncer un déploiement :** lire le rapport de préparation, imprimé dans les journaux du conteneur à chaque démarrage, ou `node tools/deploy-readiness.mjs` dans le conteneur (lecture seule, n'affiche ni valeur ni numéro) liste les réglages absents : connexion par code courriel, demandes (`BESOINAVOCAT_INTAKE_*`), appels MIMT, vidéo TURN, chiffrement des pièces, abonnement Stripe. Tableau complet des variables : [COCKPIT-PREMIUM-2026-11-04](COCKPIT-PREMIUM-2026-11-04.md) et [COOLIFY](COOLIFY.md).
- **Sauvegarde :** `python platform/tools/backup-corpus.py create --database /data/platform.sqlite --blobs /data/blobs --intake /data/intake.sqlite --output <archive-privée>.zip`, puis `verify`. Les clés et les grants ne sont jamais archivés; une archive avec pièces chiffrées exige la même clé à la restauration.
- **Vitrine et DNS :** `besoinavocat.ca` est toujours le WordPress chez MochaHost (`209.42.24.127`); copie de sauvegarde vers Drive demandée par le propriétaire avant toute bascule, qui reste à faire par le fil de contrôle à distance avec le courrier préservé (jamais toucher aux MX).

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

**Suite de livraison :** résoudre la vérification du domaine d’envoi et le raccordement SMTP; le lot de fiabilité est déjà déployé et ses empreintes sont contrôlées. Ne pas répéter la bascule DNS du portail. Après réception du code : vérifier la session réelle, les trois dossiers, recherche/source, téléchargement et déconnexion.

[Réception détaillée](RECEPTION-2026-10-30.md) · [Vision premium](VISION-PREMIUM-2026-10-29.md), dont les modules externes restent non activés et les outils workspace D-029 déjà livrés.

## Historique documentaire — procédures et états antérieurs au 30 octobre

Les procédures de redéploiement et de bascule ci-dessous décrivent les étapes antérieures. Le résultat vérifié ci-dessus prime pour le portail; conserver les procédures de retour arrière et les exigences propres à la vitrine.

**État historique consigné — 29 octobre 2026 (soir), espace de travail premium (D-029, BA-037) :** pièces en tuiles avec glisser-déposer, visionneuse plein écran / tiers / coin, bouton vert « Appeler mon avocat » (réunion Zoom prévue ou demande de rappel au dossier, sans téléphonie), messages vidéo, éditeur Word `.docx`, annotation d'image avec repères et légende, présentation `.pptx`, navigation mobile par glissement. Guide et preuves : [ESPACE-DE-TRAVAIL](ESPACE-DE-TRAVAIL.md). Tests 242/242 portail et 12/12 site; QA Chromium ordinateur et mobile sans erreur, axe A/AA sans violation. Livré par la [PR 7](https://github.com/takatakca/BESOINAVOCAT.CA/pull/7). **Pas encore en ligne :** après la fusion, le portail Coolify doit être redéployé (bouton Redeploy ou déploiement automatique, voir [DEPLOYMENT](DEPLOYMENT.md)); `portail.besoinavocat.ca` attend toujours la bascule DNS de Mike (DEV-A-FAIRE §3.4). IA, téléphonie et facturation à l'heure restent à connecter.

**État historique consigné — 29 octobre 2026, connexion à corriger :** la [PR 3](https://github.com/takatakca/BESOINAVOCAT.CA/pull/3) est fusionnée au SHA `ad8e2f4a31ebdafee2bc56acd36e861652d4623c`, six contrôles réussis, avec la réception et le correctif de sauvegarde des cinq tables d’intégration. Le serveur reste au SHA `efef692`; l’accès utilisateur réel n’est pas validé. TAKATAK utilise son propre code courriel/SMS, alors que ce portail demande encore un mot de passe. Le correctif de code courriel Supabase sur `codex/connexion-code-courriel` a réussi 233/233 tests du portail, 12/12 tests du site et 60/60 contrôles ciblés de connexion, avec revue indépendante; il n’est pas encore déployé. Ce code est distinct du code TAKATAK. Le propriétaire est connecté à Supabase : SMTP personnalisé déjà activé (`smtp.maileroo.com:465`), secrets inchangés. Le modèle Magic Link a reçu un code `{{ .Token }}` FR/EN en conservant son lien; sauvegarde effectuée, relecture après rechargement confirmée. Activation désactivée par défaut (`BESOINAVOCAT_EMAIL_OTP_ENABLED`); après contrôle final du modèle et déploiement, la livraison réelle du code puis la connexion restent à tester. Aucun code envoyé, réinitialisation, nouveau compte ou droit ajouté. [Réception et étapes restantes](COOLIFY.md#état-de-lessai-distant--28-octobre-2026).

## Redéployer le portail après l'espace de travail (PR 7, 29 octobre 2026)

Le déploiement automatique est inactif tant que les variables et secrets `production` ne sont pas posés (voir [COOLIFY](COOLIFY.md) et la carte de KLEAN, PR 6). Les agents n'ont ni accès à Coolify ni droit sur ces réglages. Après la fusion de la PR 7 dans `main` :

1. Dans Coolify, ouvrir le projet `BESOINAVOCAT` puis l'application du portail (`besoinavocat-portail`), et cliquer **Redeploy** (source `main`).
2. Contrôler sur l'adresse d'essai <https://fluzlqgkhifrgkmygknj4mjj.31.220.96.134.sslip.io> :
   - `/api/health` répond 200, avec `loginConfigured` et `emailCodeConfigured`;
   - `/workspace.js` répond 200 en `text/javascript`;
   - l'en-tête `Content-Security-Policy` de `/` contient `media-src 'self' blob:`, et `Permissions-Policy` contient `camera=(self)`.
3. Se connecter, ouvrir **Pièces et sources** : les tuiles, la carte « Appeler mon avocat » et la barre d'actions s'affichent. Essayer un message vidéo avec la vraie caméra.
4. `portail.besoinavocat.ca` ne montrera ce portail qu'après la bascule DNS de Mike ([DEV-A-FAIRE](DEV-A-FAIRE-2026-10-28.md) §3.4).

## Cible confirmée le 28 octobre 2026

GitHub → Coolify : `www/` sans WordPress et `platform/` Node. Suivre [la liste du développeur](DEV-A-FAIRE-2026-10-28.md), [STOREFRONT](STOREFRONT.md) et [COOLIFY](COOLIFY.md). La PR 1 est fusionnée; base `main` `e59a9e0`, nouvelles branches en préversion seulement. WordPress/MochaHost reste une sauvegarde et l'hébergement du courrier, à séparer du DNS web avant bascule.

Contrôle live du 28 octobre : DNS encore MochaHost; portail health 200 mais `/demande` 404; pas de preuve de connexion propriétaire ni de corpus actif. Aucun déploiement Coolify par ce lot. Les instructions MochaHost et Render suivantes sont historiques ou concernent le site d'orientation distinct.

**Premier fichier à lire : [REPRISE-SUIVANTE-2026-10-26.md](REPRISE-SUIVANTE-2026-10-26.md).** Fin de session : notes seulement, puis arrêt.

## Hébergements distincts — état vérifié le 26 octobre 2026

| Surface | État vérifié | Limite |
|---|---|---|
| `https://besoinavocat.ca` | WordPress HTTPS chez MochaHost; installation 0.2.1 réussie via l'interface WP, aperçu conservé | Contrôle visuel final du bloc prix 0.2.1 à faire; funnel désactivé |
| `https://portail.besoinavocat.ca` | Première version Node technique créée et joignable sous Passenger | V2 connexion/corpus refusée par l'antivirus, aucun accès utilisateur réel ou corpus actif validé |
| `https://besoinavocat.onrender.com` | Service statique Render live au SHA `b56d027c4172ddde5e362497731ac1ae80805fe0` | Orientation publique seulement; aucun backend du pilote |

**Priorité : accès réel du propriétaire au backend avant la vitrine.** Ne pas basculer WordPress vers Render ni placer les pièces dans la bibliothèque média, le dépôt public ou un document root.

## Blocage MochaHost à résoudre

Le paquet `besoinavocat-cpanel-2026-10-26-v2.zip` a été refusé avec `Sanesecurity.Foxhole.JS_Zip_11.UNOFFICIAL FOUND`. SHA-256 : `6593ad7db2028e63f22809a1d23f1334d1fb3c3f4283786730738c2e9923c71c`. Le fichier rejeté n'est pas installé. Les tests de code ne lèvent pas ce refus; conserver l'analyse de l'hébergeur sur le paquet exact avant toute installation. Ne pas désactiver la protection ni modifier l'archive ou sa voie d'installation pour esquiver le contrôle.

Le recontrôle HTTP courant confirme `/api/health` 200 avec `status: ok`, `mode: pilot`, `identityConfigured: false`, et `/api/cases` anonyme 401. Les anciens contrôles `/.env` et `/server.mjs` avaient obtenu 404. **Cela ne valide ni la connexion réelle ni la présence des dossiers.** La configuration privée a été préparée mais la v2 qui l'utilise n'est pas en service. Aucun mot de passe de l'utilisateur n'est déclaré configuré. La recherche courriel ciblée rapportée lors de la reprise n'a pas retrouvé de réponse concernant le paquet; une résolution du blocage n'est pas présumée.

## Corpus et stockage privé

L'import local des trois dossiers et une restauration complète de sa sauvegarde ont été vérifiés avec SQLite, tailles et empreintes. Une copie privée de la sauvegarde a été transférée chez MochaHost et comparée au SHA attendu. Elle reste une **sauvegarde distante non restaurée et non activée**. Les originaux et les 312 annexes ne sont pas modifiés; plusieurs occurrences d'une même pièce ne sont pas de nouveaux éléments à additionner.

Les détails des chemins privés et de Node 24.22.1/Passenger figurent dans [CPANEL_NODE](CPANEL_NODE.md). La comparaison préalable avec les document roots, les permissions et les reçus d'acquisition ne doivent pas être remplacés par la simple absence d'erreur HTTP. Les sauvegardes, manifests privés, bases, sessions, grants, clés, mots de passe et pièces réelles restent hors Git et des fichiers publics.

## Ordre de mise en service après résolution du refus

1. Confirmer le paquet validé et préserver le code précédent. Comparer le manifeste, les tailles et les SHA avant démarrage; ne pas régénérer silencieusement la clé des sessions.
2. Vérifier les fichiers et paramètres privés, le stockage persistant partagé et HTTPS. Les sessions chiffrées partagées ne dépendent pas d'un nombre de workers inventé ou non contrôlé.
3. Contrôler health, assets, refus anonymes et inaccessibilité du code serveur/des secrets. `loginConfigured` ne prouve pas une connexion fournisseur réussie.
4. Faire utiliser à l'utilisateur son identité TAKATAK existante et vérifier ses habilitations. Ne pas créer une autorité de mots de passe parallèle ni enregistrer de secret dans les rapports.
5. Restaurer avec l'outil contrôlé dans une **nouvelle destination privée**, comparer au manifeste, examiner l'état de la base technique et préserver ses données éventuelles avant bascule. Ne pas écraser une base active ni copier un fichier SQLite seul en présence de WAL.
6. Vérifier les dossiers, recherches/citations, téléchargements, déconnexion et refus d'accès indu. Aucun test simulé ne remplace ce parcours réel.
7. Raccorder seulement ensuite le lien WordPress au portail opérationnel. Le module de contact est inclus dans le plugin installé mais le funnel reste désactivé; aucune réception réelle n'est annoncée tant que le service Node et le circuit des demandes ne sont pas contrôlés.

## GitHub et contrôles correspondants

Le code `5a230e52c758a626f31be24abeef2cce5242b3c1` dispose des quatre runs verts : [Quality 40421216083](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421216083), [Platform PR 40421216013](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421216013), [Browser 40421215940](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421215940), [Platform push 40421210422](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40421210422). **133 tests Node, 12 Python et trois suites PHP réussis.** Aucun test CI ne lève le blocage antivirus ni ne valide la connexion réelle ou le bloc prix WordPress 0.2.1.

### Contrôle Git préalable — historique

Lors du contrôle préalable, la branche `codex/espace-client-avocat` au SHA `ee278313707bbec608c15df11e402decce66f7ee` avait trois commits d'avance sur `main` (`b56d027...`), sans retard; la [PR 1](https://github.com/takatakca/BESOINAVOCAT.CA/pull/1) était en brouillon et `site/` inchangé. Ces pointeurs historiques ne décrivent pas le nouveau code CI.

Les runs [Quality](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370703), [Browser](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370666) et [Platform](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40305370653) sont réussis pour `ee27831`. Le workflow Platform contrôle notamment les trois fichiers PHP du plugin, `check-render.php`, le pilote, le paquet et la sauvegarde/restauration. Les travaux ultérieurs requièrent leurs propres validations. Les anciens nombres de tests consignés lors des étapes précédentes ne doivent pas être utilisés comme mesure de la version actuelle.

Commandes de référence, à adapter aux fichiers réellement modifiés :

```sh
node --check site/app.js
node --check site/guide.mjs
node --test tests/*.test.mjs
node --test platform/test/*.test.mjs platform/deploy/passenger.test.cjs
python -B -m unittest discover -s platform/deploy -p test_build_bundle.py -v
python -B platform/test/test_backup_corpus.py
php -l wordpress/besoinavocat-experience/besoinavocat-experience.php
php -l wordpress/besoinavocat-experience/render-integrity.php
php -l wordpress/besoinavocat-experience/render-rules.php
php wordpress/besoinavocat-experience/checks/check-render.php
php wordpress/besoinavocat-experience/checks/check-funnel.php
php wordpress/besoinavocat-experience/checks/check-integration.php
```

PHP n'a pas été trouvé dans le PATH ni les emplacements usuels inspectés sur le poste local. Ne pas annoncer de lint PHP local sans runtime; les contrôles CI et les anciens contrôles serveur sont des preuves distinctes. Aucune nouvelle exécution de tests ou publication n'est effectuée par cette mise à jour documentaire.

## WordPress : conservation et retour arrière

**État actuel : installation 0.2.1 réussie via l'interface WordPress.** La 0.2.0 avait été contrôlée visuellement pour les tarifs 100/300 CAD et les corrections des articles 2186, 4663, 5082 et 5715. La 0.2.1 remet le CTA orange dans le flux normal pour corriger sa superposition aux prix. **Contrôle visuel final du bloc prix restant à faire; funnel désactivé.** Les preuves 0.1.2 ci-dessous sont historiques.

La sauvegarde de base privée et l'export WXR précèdent les corrections; l'export comportait 348 pages dont 347 publiées, avant la nouvelle page d'aperçu. Douze anciennes mentions d'opérateur ont été corrigées sur neuf pages avec contrôle des dates et URL. Le plugin 0.1.2 a ensuite été installé et contrôlé; sa page 5820 est un aperçu, pas le backend.

Le paquet WordPress 0.1.2 contrôlé a pour SHA `616175937eb3ba05be4aa427e64db0773b9568d0f4bb022981218327a5ea41d8`. Les trois lint PHP et `check-render` ont réussi lors de sa validation serveur; le contrôle visuel ordinateur n'est pas une certification mobile ou d'accessibilité complète. La désactivation d'un plugin ne rétablit pas une correction réalisée en base : conserver séparément sauvegarde, export et code précédent.

Les prochaines modifications doivent préserver articles, informations, URL, médias et codes, tout en corrigeant les anciennes marques d'opérateur et affiliations promotionnelles injustifiées. Demandes clients gratuites; offre professionnelle **100 CAD/semaine ou 300 CAD/mois**, **crédits IA en supplément**. Aucun paiement, abonnement, crédit ou service vocal n'est actif par cette seule présentation.

## Render : état réel et contrôles

Service `srv-db7srnmi0phs73ahkue0`, type `static_site`, dépôt `takatakca/BESOINAVOCAT.CA`, branche `main`, autoDeploy actif. Build : `test -s site/index.html && test -s site/styles.css`; répertoire publié : `site`. Le déploiement `dep-db8qsb6k1f9s73epefs0` est **live au SHA `b56d027c4172ddde5e362497731ac1ae80805fe0`**. Le [smoke du 26 octobre](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/40362705338) réussit.

Une modification de la branche pilote ne publie pas automatiquement ce site, WordPress ou le portail MochaHost. Après une livraison Render autorisée, vérifier Actions, SHA exact du déploiement et smoke public. Ne pas lancer un déploiement supplémentaire lorsque l'autoDeploy a déjà pris le commit.

GitHub Pages reste optionnel et désactivé sans configuration explicite. Ne pas créer de CNAME ou modifier le DNS WordPress pour ce site statique. Sa surveillance planifiée est un contrôle de disponibilité, pas un orchestrateur autonome de développement.

## Historique de validation conservé

Les preuves ci-dessous concernent une étape antérieure et ne remplacent pas les états exacts ci-dessus.

## Vérification historique du 15 octobre
- Commit code/automatisation : `8ea7be249fc83762d5e9f159bfe4b56b68e94bc9`.
- GitHub Actions Quality checks : `success` (run `38776153594`).
- Render : `live` au SHA identique (deploy `dep-db8glgflot8c738va7mg`).
- Smoke HTTPS : `success` (run `38776190441`), **7 requêtes HTTP 200**, première tentative.
- Toute écriture de documentation ultérieure déclenche un nouveau SHA, à vérifier à nouveau.


Les contrôles Chromium historiques portaient sur le site statique à 320, 375, 768 et 1440 px. Ils ne valident pas les nouveaux formulaires WordPress ou le portail authentifié. Le contrôle humain avec lecteur d'écran et appareils physiques reste distinct.

## Clôture du lot contact et WordPress 0.2.1

Installation WordPress 0.2.1 réussie, funnel désactivé, contrôle visuel final des prix ouvert. Node v1 reste à `identityConfigured: false`; v2 refusée par l'antivirus, sans contournement. Aucun accès réel au corpus validé. Cette clôture modifie seulement les notes, sans code, commit, push ou action externe.

Le mode Amazon avait un défaut de navigation vers les politiques EN/ES; PR #263 ajoute `/privacy` et `/privacidad` à la liste blanche. CI en cours, non fusionnée/non déployée : après fusion, vérifier le déploiement Coolify et tester les trois liens avec `?app=amazon` avant resoumission. Voir [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).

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
