# TABLEAU DE VÉRITÉ DU PORTAIL — vérification indépendante (mission du 8 décembre 2026)

## Mise à jour du 11 décembre 2026 (reprise sur ordre de Matt, 01:10 EST — sans courriel)

**Prouvé en direct ce 11 décembre (06:12 UTC), lecture publique de `/api/health` :**

| Fonction | Verdict |
|---|---|
| **Bascule PostgreSQL FAITE en production** | **PROUVÉE** : `databaseEngine: "postgres"`, `status: ok`, `mode: production` — la production tourne sur PostgreSQL (geste `DATABASE_URL` de Matt accompli; issues #259/#260 fermées par la PR 271 fusionnée, qui avait corrigé l'ordre `ba_rowid` et les NUL) |
| Preuve LIVE du SHA (PR 294) | **PROUVÉE** : `runtimeSha: bbfea84…` = alors le dernier main fusionné — la production exécute exactement le code de main, vérifiable désormais à chaque lecture |
| SMTP seulement | **PROUVÉE** encore : `emailTransport: "smtp"` |
| FIRST10 10 % | **PROUVÉE** encore : `welcomeOffer {10, FIRST10}` |
| Expéditeur du code par produit (D-060) | **PROUVÉE côté serveur** : clé `codeEmailSender: "identity"` LIVE — le code de #277 est sur main, **inactif par défaut** (bascule « product » = décision/secret de Matt) |
| Toujours false (gestes humains) | `identityConfigured`, `apiKeysConfigured`, `assistantConfigured`, `publicLine`, `connectors.docusign` |

**Suites sur main `8b1ca02` (11 déc.)** : plateforme **688/690** SQLite et **699/702** PostgreSQL 16 réel — les 3 échecs sont les 2 tests environnementaux connus de mon banc (Node 22 tronque U+0000 dans `node:sqlite`; prouvé le 10 déc.) + leur doublon; **zéro échec réel**; la CI (Node 24.19 + service PG) est verte sur main.

**Défaut réel trouvé ce 11 décembre** : le workflow « portal finalization proof » échoue en rafale par **course de convergence** (EXPECTED_SHA figé pendant que les commits de notes s'empilent et redéploient) — production saine pendant les échecs. **Issue #301** avec reproduction et pistes. À savoir : **tout commit sur main redéploie le portail**, même une note (raison pour laquelle les fils laissent les PR de notes 278/298 ouvertes exprès — et pour laquelle cette session groupe ses notes en un seul push).

**PR jugées le 11 décembre (verdicts en commentaire sur chacune)** : **299** APPROUVÉE (CI 5/5, tests 5/5, textes alignés sur le flux #297 d'entrée directe); **281** techniquement PRÊTE (CI 5/5, 682/683, les 10 totaux TPS/TVQ exacts au cent — porteur vivant de #256, brouillon : décision Matt); **279** CADUQUE (déjà dans main); **283/284** delta réel confirmé (variante « envoi par BesoinAvocat », 85 commits derrière main — réconciliation nécessaire, décision Matt); **295** **ALERTE vie privée** : dossier judiciaire réel (note + manifeste) vers le dépôt PUBLIC, contraire à AGENTS.md — décision éclairée de Matt requise, version anonymisée recommandée; **298/278** notes laissées ouvertes exprès par leurs auteurs (chaque commit redéploie); **264/268/269/270** audits documentaires ouverts, cohérents avec mes constats là où ils se recoupent (NO-GO des gestes humains).

**Après-midi du 11 décembre (reprise sur ordres de Matt, 10:24 puis 11:08 EST)** : PROUVÉ LIVE à ~15:30 UTC — `runtimeSha a2913e3` = main exact du moment : la **PR 303 (sessions de connexion réellement dans PostgreSQL) tourne en production**; postgres/smtp/FIRST10/identity inchangés. PR **299 fusionnée** par takatakca. PR **300** approuvée le matin, **reconfirmée** sur son head courant (delta journal-seulement). PR **304** (le client voit si son lien d'invitation a servi — vues, dates, téléchargements invités, rien sur l'invité) : **APPROUVÉE** — CI 5/5, tests 7/7 sur SQLite ET PostgreSQL 16 réel. **Issue #301 corrigée sur main** (99582d9, fil Live verification : annulation des runs périmés + runtime descendant accepté) pendant que cette session ouvrait la PR 305 au même effet — **PR 305 fermée comme caduque par son auteur**; le correctif retenu est celui de main. Fusions = gestes de Matt (300 et 304 prêtes; 281/283/284/295 décisions).

**Fin d'après-midi du 11 décembre (relance de Matt, 12:45 EST)** : PROUVÉ LIVE ~17:45 UTC — `runtimeSha 1013585` = main exact courant (convergence parfaite), postgres/smtp inchangés. **Issue #301 fermée par son auteur après preuve en conditions réelles** : run de preuve périmé `cancelled` (neutre) + run courant `success` sur 1013585 — plus de rouges trompeurs. PR **279** fermée (caduque, comme recommandé). **PR 300 devenue `dirty`** : sa branche doit être resynchronisée par son auteur — mes pushes (jeton d'application) ne déclenchent pas la CI, donc la resynchronisation doit venir d'une session qui la déclenche. **Point d'exploitation relevé par le fil Live verification, non couvert** : la preuve de sauvegarde ne couvre que PostgreSQL — la sauvegarde/restauration du **volume de fichiers `/data`** du portail reste à prouver avant un « 100 % production » complet; s'y ajoutent la **décision apex** (aperçu public vs routage vers le portail) et la revue juridique/accessibilité manuelle — gestes propriétaire.

**Soir du 11 décembre (relance de Matt, 17:55 EST)** : PROUVÉ LIVE ~22:58 UTC — `runtimeSha 749c865` = main exact (convergence), postgres/smtp/FIRST10 inchangés. Le run de preuve rouge de 19:45 UTC n'était PAS le portail : job `live` VERT (`LIVE_PROOF_OK … anonymous=401`), seul `postgres-backups` a expiré sur un timeout de l'API Coolify — transitoire, **issue #307** (piste : relance), distinct du manque réel déjà consigné (preuve de sauvegarde du volume `/data` absente). **PR 306 (A03, suivi #272) APPROUVÉE** : CI 5/5, tests 8/8 sur SQLite ET PostgreSQL réel — la projection avant acceptation perd la référence interne et le brief (D-036/D-047 conservées); décision/clic de Matt (brouillon assumé). PR 300 toujours à resynchroniser par son auteur; PR 304 inchangée (prête, décision Matt).

**Fusions du 10–11 déc. constatées** (faites par d'autres, non rejouées) : #285 (A07 invitations atomiques, déployée, CI verte), #293 (notes D-060), #294 (runtimeSha), #297 (invitation avocat : entrée directe sans inscription, ordre Matt 23:49 EST). Le « reste humain » de la section B du 9 décembre demeure, moins la bascule PostgreSQL (faite) : recette avocat réelle, saisie du code par une personne, identité/API keys/assistant/MIMT/DocuSign/Amazon.

---


Fil « Vérification indépendante 100 % » (ordre de Matt du 8 décembre). Règle de preuve : **PROUVÉE en direct** = constatée par cette session sur `portail.besoinavocat.ca` ou reproduite sur banc réel, avec date; **ANNONCÉE** = livrée et testée par un fil de construction, mais non revérifiée en direct par cette session (la source datée est citée); **CASSÉE** = défaut réel constaté, avec issue. Aucune donnée réelle touchée, aucun compte créé, aucun courriel envoyé depuis le portail, aucune fusion faite par cette session (la sécurité de session refuse le bouton Merge : chaque fusion reste le geste de Matt).

## A. Prouvé en direct par cette session

| Fonction | Verdict | Preuve (UTC) |
|---|---|---|
| Santé du portail | **PROUVÉE** | `/api/health` 200, `status ok`, `mode production` — lu les 8–9 déc. (deux lectures) et 9 déc. ~22 h 30 |
| Moteur de base | **PROUVÉE : SQLite** (`databaseEngine: "sqlite"`) — la bascule PostgreSQL n'est PAS faite; `DATABASE_URL` absente | mêmes lectures |
| Courriel SMTP seulement (règle du propriétaire) | **PROUVÉE côté serveur** : `emailTransport: "smtp"` | health, 9 déc. |
| Offre nouveau client FIRST10 10 % (montant réel des notes, jamais inventé) | **PROUVÉE côté serveur** : `welcomeOffer {percent: 10, code: FIRST10}` | health, 9 déc.; fenêtre visiteur FR/EN/ES vue en direct par le fil conformité (9 déc. 06:49) |
| Loi 25 : politique nommant **Pierre Lévesque** (responsable PRP), mention de la Loi 25, liens `/privacy` et `/privacidad` | **PROUVÉE** | lecture publique de `/confidentialite`, nuit du 9 au 10 déc. |
| Sélecteur FR/EN/ES | **PROUVÉE** sur `/avocat`, `/invitation`, `/confidentialite` (pages lues); les 15 pages publiques : vu par le fil conformité (9 déc. 06:34) | 9–10 déc. |
| Page `/avocat` (espace avocat, essai 14 jours) | **PROUVÉE** : 200, titre « Espace avocat · BesoinAvocat », application JS | 9 déc. |
| Page `/invitation` (aperçu par code) | **PROUVÉE** : 200, titre « Invitation à un dossier · BesoinAvocat » | 9–10 déc. |
| Connecteurs annoncés par la santé | **PROUVÉE** (lecture) : zoom, microsoft365, google, clio, quickbooks = true; **docusign = false**; assistant non configuré (clé absente); `identityConfigured false`; `publicLine false` (ligne 855 pas en service); `amazonBilling true`, sandbox false | health, 9 déc. |
| Suite de tests du dépôt (main `623a17f`) | **PROUVÉE — comptes exacts** : plateforme **664/664** (SQLite) et **668/668** (PostgreSQL 16 réel, reproduit indépendamment sur banc local), racine **12/12**, vitrine **17/17**, Python **20/20** (17 corpus + 3 archive). Passenger 4/5 ici (garde Node 24.19 sur conteneur Node 22 — environnement, la CI 24.19 est verte) | 9 déc. |
| CI de main | **PROUVÉE** : verte sur `5406b17` puis `623a17f` (platform, qa-sweep, chromium, storefront, quality, smoke); déploiements Coolify succès | 8–9 déc. |

## B. Annoncé, non revérifié en direct par cette session

| Fonction | État | Source datée |
|---|---|---|
| Parcours client de bout en bout (inscription par code courriel) | Envoi du code **prouvé** par le fil conformité (2 courriels reçus, 9 déc. 13:46 et 22:08); **la saisie du code est un geste humain** (ordre de Matt, 9 déc. 22:39 : aucun agent ne tape le code) | AGENT_HANDOFF, PARCOURS-CONFORMITE |
| Parcours avocat de bout en bout (inscription, dossier réel offert visible, acceptation) | **BLOQUÉ pour les agents, par conception** : un avocat ne voit les dossiers offerts qu'avec essai ou abonnement actif; l'essai exige une carte chez Stripe; « ne pas inventer d'avocats » (AGENTS.md) interdit un compte fictif en production. Couvert par les tests (espace-avocat, invitation, phase 2) et par les vérifications de code des fils 251/252/253. **Reste une recette humaine** avec un vrai compte avocat | AGENT_HANDOFF (9 déc.) |
| FIRST10 limité à la première transaction dans le Stripe de production | À lire dans Stripe (connecteur à reconnecter) | AGENT_HANDOFF (9 déc.) |
| Ligne 855 / `publicLine: true` | Attend « Synchroniser le groupe » par un avocat d'équipe relié à MIMT, puis appel de test | GO-LIVE-PORTAIL, journal 6 déc. |
| Amazon IAP | Gestes de Matt (signature du kit, Replace, Submit); rejets et PR en cours consignés les 9–10 déc. | journal, EN-ATTENTE-MATT |
| Audits des fils (PR 264, 268, 269, 270) | Docs d'audit non jugés en profondeur par cette session | PR ouvertes |

## C. Défauts réels trouvés (chacun a son issue)

| Défaut | Issue | État |
|---|---|---|
| `rowid` traduit en `ctid` (PostgreSQL) : ordre non garanti après UPDATE — **reproduit sur PG 16** (une UPDATE déplace la ligne); chaîne du journal scellé et `documents` en dépendent; a bloqué la copie du 9 déc. (450/1 371 lignes déplacées) | **#259** | Correctif livré par la **PR 271** (`ba_rowid`), vérifié par cette session — fusion = Matt |
| Caractères NUL U+0000 (98 pages, 1 083 caractères) refusés par PostgreSQL; `corpus.mjs` n'en retirait pas à l'extraction | **#260** | Correctif dans la **PR 271** (`stripNul`, deux moteurs, décision de Matt du 9 déc.) |
| PR 265 (Amazon Premium mensuel seulement) : CI rouge — `deploy-readiness.test.mjs:115` attend encore le SKU `ca.besoinavocat.premium.semestriel` | commentaire sur la PR | À corriger avant fusion |
| `/favicon.ico` 404 (relevé du fil conformité, 9 déc.) | — | Corrigé par la **PR 262** (en attente de fusion) |

## D. Verdicts de PR de cette session (détail dans les commentaires de chaque PR)

- **Approuvées, à jour sur main, fusion = geste de Matt** : PR **258** (notes bascule, deux refus vérifiés), **256** (TPS/TVQ : les 10 totaux recalculés au cent, vérificateur Stripe refuse les clés live), **255** (bulle d'aide mobile), **271** (correctif PostgreSQL ba_rowid + NUL; la CI exerce désormais le chemin PG), **262** (pg paresseux + favicon), **263** (liens privacy en mode Amazon).
- **Pas prêtes** : PR **265** (CI rouge, voir C), PR **261** (665/665 localement mais aucun run CI; coordination avec la PR 271 demandée par son auteur).
- Ordre conseillé après fusion : chaque fusion remet les autres PR « à mettre à jour » (conflit de journal) — fusionner dans la foulée.

## E. Incident de cette session (transparence)

En mettant la PR 271 à jour, j'ai poussé une résolution incomplète (marqueurs de conflit dans 5 documents de statut, commit `765e5ff`), corrigée au commit suivant `5a111f6` (règle du surensemble, aucun contenu perdu). Les cinq fichiers ont été revérifiés sans marqueur.

## F. Règles permanentes respectées

Aucun contenu client touché ni effacé; aucune PR fusionnée sans tests verts (aucune fusion du tout : refusée à cette session); bascule PostgreSQL **non faite** — elle attend la fusion de la PR 271 puis le « vas-y » et le geste `DATABASE_URL` de Matt; MongoDB absent (vérifié : le portail est SQLite, chemin PostgreSQL en préparation).
