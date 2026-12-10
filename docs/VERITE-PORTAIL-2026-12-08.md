# TABLEAU DE VÉRITÉ DU PORTAIL — vérification indépendante (mission du 8 décembre 2026)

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
