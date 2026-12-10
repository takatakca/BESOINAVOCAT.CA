# Rapport — état CI frais, conflits et ordre de fusion une PR à la fois (10 décembre 2026, ~12:40 UTC)

> **Rien n'est fusionné.** Chaque fusion = le oui de Matt, une PR à la fois, et redéploie (le workflow Coolify tourne même pour un commit docs seulement). Branche de #277 : non touchée. #278 : jamais sans Matt. Contenu client, DNS, hébergement : intacts, aucune PR ci-dessous n'y touche.
> Complète `docs/ORDRE-DE-FUSION-RECOMMANDE-2026-12-10.md` (risques par PR).

## 1. Lecture GitHub fraîche contre main `ce19c59`

| PR | Tête | Mergeable (GitHub) | CI GitHub sur la tête |
|---|---|---|---|
| #265 Amazon Premium mensuel seulement | 50f1d40 | **clean** | 12 succès : platform, validate, chromium, storefront, qa-sweep, check, android, ios, store-kit-windows |
| #263 liens confidentialité EN/ES (mode Amazon) | 74976d1 | **clean** | 5 succès (+ doublons push) |
| #262 `pg` chargé à la demande | a63b8ad | **clean** | 5 succès (le job `platform` a un PostgreSQL 17 réel) |
| #278 notes du 10 déc. | 18f8fd4 | clean | 5 succès — **jamais sans Matt** |
| #279 brouillon, correctif test #277 (base = branche de #277) | b8873b3 | clean | 5 succès |
| #277 courriel du code (D-060) | 11c14a6 | unstable | **platform ÉCHEC** (corrigé par #279; branche non touchée) |
| #255 bulle d'aide | 4019575 | **dirty** | **aucune CI** |
| #256 finances TPS/TVQ | 3cfe53e | **dirty** | **aucune CI** |
| #261 SMTP seulement | 1ad83ce | **dirty** | **aucune CI** |
| #268, #269, #264 audits docs; #270 brouillon | — | dirty | aucune (sauf #270 : 2 succès) |

**Cause probable de « aucune CI » :** ces branches sont en conflit avec main (état « dirty »), donc GitHub ne peut pas construire la fusion de test que les workflows `pull_request` utilisent. Le seul conflit est `docs/JOURNAL-AGENTS.md`. Une fois la branche mise à jour (main intégrée, journal : garder les deux côtés), la CI se lancera. C'est un geste de l'auteur de chaque PR (je ne pousse sur aucune branche d'autrui).

## 2. Preuve de remplacement : chaque PR fusionnée localement avec main, suite complète

Méthode : worktree à `ce19c59`, fusion de la PR, journal résolu en gardant les deux côtés, `npm ci`, puis `node --test test/*.test.mjs deploy/*.test.cjs` sous **Node 24.19.0** (version exigée). Réserve : les tests PostgreSQL sont sautés sans `BA_PG_TEST_URL`; pour #262 (qui touche `db.mjs`) la CI GitHub, qui fournit PostgreSQL 17, fait foi (verte).

| PR (fusionnée avec main) | Conflits | Tests |
|---|---|---|
| #255 | journal seulement | **684 / 684** |
| #256 | journal seulement | **688 / 688** |
| #261 | journal seulement | **684 / 684** |
| #262 | aucun | **684 / 684** |
| #263 | aucun | **683 / 683** |

Un seul échec rencontré dans tout ce travail : #277, déjà expliqué et corrigé en brouillon par #279 (le test attendait pas `codeEmailSender`).

## 3. Interactions entre PR (essais cumulés)

- #265, #263, #262 et #277 s'appliquent ensemble sans conflit de code; #263 et #262 ne touchent aucun fichier docs, donc restent propres quel que soit l'ordre.
- #261 ↔ #277 : conflit de code réel dans `platform/server.mjs` (deux lignes voisines, `createNotifications` / `createAuthEmail`). Le second à fusionner doit reprendre l'autre ligne et refaire la CI.
- Chaque fusion de PR qui ajoute au journal fait revenir le conflit « journal » sur les PR restantes qui l'ajoutent aussi : leurs auteurs doivent réintégrer main avant fusion.

## 4. Ordre recommandé, une PR à la fois (chaque ligne = un oui de Matt)

Après **chaque** fusion : attendre « BesoinAvocat Coolify deploy » = success, `/api/health` correct (`databaseEngine: "postgres"`, `status: ok`), test de disponibilité de production; seulement ensuite la suivante. Repli : `docs/BASCULE-POSTGRES-2026-12-08.md`.

1. **#265** — prérequis Amazon (catalogue : 3 termes). Après le déploiement, la CI de main produit le nouveau kit non signé.
2. **#263** — liens EN/ES en mode Amazon (4 lignes).
3. **#262** — `pg` paresseux; contrôle de `/api/health` juste après.
4. **#255** — après réintégration de main par l'auteur et CI verte (local : 684/684).
5. **#261** — après réintégration de main et CI verte (local : 684/684).
6. **#277** — après le correctif du test (cherry-pick de `b8873b3` ou fusion de #279 dans sa branche, décision de l'auteur/Matt), réintégration de main (conflit `server.mjs` avec #261) et CI verte. Inactive sans `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`.
7. **#256** — après relecture des montants par Matt (prix et taxes affichés); local : 688/688, CI GitHub à faire.
8. Docs : **#278** (jamais sans Matt), puis **#268**, **#269** après relecture et réintégration du journal.
9. **#270, #264** : brouillons, ne pas fusionner. Commit `ddf2a72` (ma branche) : inutile si #265 est fusionnée, ne pas le fusionner.

## 5. Ce que je n'ai pas fait

Aucune fusion, aucun push sur une branche d'autrui, aucune action sur Coolify, DNS, WordPress ou la console Amazon. Aucun secret dans ce rapport.

## 6. Mise à jour — PR brouillon de réconciliation (10 décembre, ~13:00 UTC)

Pour que la CI GitHub tourne sur les PR en conflit **sans toucher aux branches de leurs auteurs**, trois PR brouillon ont été ouvertes. Chacune reprend exactement la tête de la PR d'origine, intègre main `ce19c59` et ne résout que le journal (deux côtés gardés); aucun fichier de code édité à la main. Elles ne remplacent pas les PR d'origine et ne se fusionnent pas sans Matt.

| Brouillon | Réconcilie | Branche | CI GitHub (platform, validate, chromium, storefront, qa-sweep) |
|---|---|---|---|
| #280 | #255 bulle d'aide | `claude/reconcilie-255-2026-12-10` | 5 / 5 succès, mergeable « clean » |
| #281 | #256 finances TPS/TVQ | `claude/reconcilie-256-2026-12-10` | 5 / 5 succès, mergeable « clean » |
| #282 | #261 SMTP seulement | `claude/reconcilie-261-2026-12-10` | 5 / 5 succès, mergeable « clean » |

Conséquence : #255, #256 et #261 sont maintenant prouvées **vertes en CI GitHub une fois main intégré**. Chemin le plus court pour chaque auteur : intégrer main dans sa branche (même résolution du journal) ou, au choix de Matt, retenir le brouillon correspondant à la place. Dans l'ordre recommandé, rien d'autre ne change. Rappel : #261 et #277 restent en conflit de code dans `platform/server.mjs`; #281 (finances) n'a pas encore de relecture des montants par Matt.

## 7. Mise à jour — reprise du correctif #277 en brouillons (10 décembre, ~13:30 UTC)

Objectif : que #277 (courriel du code envoyé par BesoinAvocat depuis `avis@besoinavocat.ca`, D-060) soit prête à fusionner, **sans toucher à sa branche**. Rappel : tout est **inactif sans `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`** (route `/api/auth/email-hook` = 404, demande de code inchangée, `/api/health` → `codeEmailSender: "identity"`).

| Brouillon | Contenu | Base | CI GitHub | Local (Node 24.19.0) |
|---|---|---|---|---|
| #283 `claude/reprise-277-2026-12-10` | tête exacte de #277 (`11c14a6`) + commit `b8873b3` de #279 (test de santé) + main `ce19c59`; aucun conflit | main | 5 / 5 succès, « clean » | tests ciblés (passenger, auth-email, auth-http, session) 38/38 |
| #284 `claude/reprise-277-sur-261-2026-12-10` | #283 empilée sur la réconciliation #282 de #261; **seule résolution manuelle : `platform/server.mjs`** (garder la ligne `createNotifications` SMTP de #261 **et** le bloc `createAuthEmail` de #277) | `claude/reconcilie-261-2026-12-10` (#282) | 5 / 5 succès, « clean » | suite complète **691 / 691** |

Conséquence : le conflit de code #261 ↔ #277 est **résolu et prouvé** (CI + suite complète). Deux chemins possibles pour Matt, sans rien changer à l'ordre : (a) #261 puis #277 dans l'ordre normal, chaque auteur reprenant la résolution de #284; (b) retenir #282 puis #284 (la base de #284 passe à main une fois #282 fusionnée). Les branches de #261 et #277 n'ont pas bougé. Poser le secret du crochet et configurer l'identité TAKATAK restent des gestes de Matt, distincts des fusions.

Ordre de fusion inchangé : 265, 263, 262, puis 255 (ou #280), 261 (ou #282), 277 (ou #283/#284 selon le chemin), 256 (ou #281, montants relus), puis docs (#278 jamais sans Matt).

## 8. Vérification CI + QA de démarrage des brouillons #283/#284 (10 décembre, ~13:50 UTC)

- **CI GitHub relue** : #283 (`59461fb`) et #284 (`d19a7ac`) = platform, validate, chromium, storefront, qa-sweep tous en succès, mergeable « clean »; #279, #280, #281, #282 idem (têtes inchangées). 18 PR ouvertes; `main` = `ce19c59`.
- **QA de démarrage local de #284** (Node 24.19.0, SQLite jetable, aucun secret réel) :

| Cas | Résultat |
|---|---|
| Sans `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET` (défaut) | `/api/health` → `status: ok`, `codeEmailSender: "identity"`; `POST /api/auth/email-hook` → **404** |
| Avec un faux secret de test (valeur sans valeur réelle), sans SMTP | route active mais **401** sans signature et **401** avec signature invalide; `codeEmailSender` reste `"identity"` (l'envoi n'est « prêt » que si le SMTP des avis est configuré) |
| Journaux de démarrage | aucune valeur de secret écrite |

- **Pour activer #277 en production (gestes de Matt, après fusion)** : poser `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET` et configurer le crochet d'envoi de courriel côté identité TAKATAK. L'envoi devient « prêt » (`codeEmailSender: "product"`) seulement si le transport SMTP des avis est configuré avec l'adresse `avis@besoinavocat.ca` comme expéditeur; la production déclare déjà `emailTransport: "smtp"`, à confirmer que l'adresse d'expédition configurée est bien celle-là. Contrôle après activation : `/api/health` → `codeEmailSender: "product"`, puis une demande de code de test.
- Rien fusionné, aucune branche d'autrui touchée.

Signé : Claude (Claude Code, fil « Portal go-live steps »), 2026-12-10.
