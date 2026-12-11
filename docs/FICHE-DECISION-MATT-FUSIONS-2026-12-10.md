# Fiche de décision pour Matt — fusions une PR à la fois (10 décembre 2026)

> **Aucune fusion n'est faite.** Chaque ligne attend votre **oui** (ou non). Chaque fusion redéploie le portail (Coolify, après CI verte de `main`). Contenu client BesoinAvocat : aucune de ces PR n'y touche (vérifié par liste de fichiers). Détails et preuves : `docs/RAPPORT-ORDRE-FUSION-CI-2026-12-10.md`, risques : `docs/ORDRE-DE-FUSION-RECOMMANDE-2026-12-10.md`.
> État relu le 10 déc. : `main` = `ce19c59`, 18 PR ouvertes.

## Après chaque fusion (à faire avant la suivante)
1. Attendre « BesoinAvocat Coolify deploy » = success (GitHub → Actions).
2. Ouvrir `https://portail.besoinavocat.ca/api/health` : `status: ok`, `databaseEngine: "postgres"`.
3. Test de disponibilité de production vert. En cas de problème : retirer la PR (revert) ou, pour la base de données, voir `docs/BASCULE-POSTGRES-2026-12-08.md`.

## Les étapes, dans l'ordre proposé

| # | PR à fusionner | Ce que ça change pour vous | CI | Touche le journal ? | Votre réponse |
|---|---|---|---|---|---|
| 1 | **#265** Amazon : Premium mensuel seulement | Le catalogue Amazon passe à 3 termes (195,00 / 24,70 / 63,70 $). Rend le kit à signer cohérent. | 11/11 | non | ☐ oui ☐ non |
| 2 | **#263** liens de confidentialité EN/ES en mode Amazon | 4 lignes; les liens EN/ES de la page légale marchent dans l'app Amazon. | 7/7 | non | ☐ oui ☐ non |
| 3 | **#262** `pg` chargé à la demande | Aucun effet visible; utile si retour sur MochaHost. Touche le démarrage : contrôle de `/api/health` juste après. | 5/5 | non | ☐ oui ☐ non |
| 4 | **#280** (réconcilie #255) bulle d'aide | La bulle d'aide ne couvre plus aucun bouton sur téléphone. | 5/5 | oui* | ☐ oui ☐ non |
| 5 | **#282** (réconcilie #261) SMTP seulement | Retire le repli Resend; la production envoie déjà par SMTP. | 5/5 | oui* | ☐ oui ☐ non |
| 6 | **#283** (ou **#284** si #282 est fusionnée) courriel du code depuis avis@besoinavocat.ca | **Inactif** tant que le secret du crochet n'est pas posé; ensuite le code de connexion part de `avis@`. | 5/5 | oui* | ☐ oui ☐ non |
| 7 | **#281** (réconcilie #256) finances TPS/TVQ | Change les montants/taxes **affichés** : relire d'abord. | 5/5 | oui* | ☐ oui ☐ non — décision de prix : à vous |
| 8 | **#278** notes du 10 déc. | Docs seulement (redéploie quand même). **Jamais sans votre oui.** | 5/5 | oui* | ☐ oui ☐ non |
| 9 | #268, #269 (audits docs) | Docs seulement; à relire avant. | — | oui* | ☐ oui ☐ non |

Ne pas fusionner : #270 et #264 (brouillons d'audit), #279 (devenu inutile si #283/#284 est retenu), et le commit `ddf2a72` (ma branche; inutile avec #265). Les PR d'origine #255, #261, #256, #277 : voir « Choix » ci-dessous.

\* **Le journal est en ajout seul** : dès qu'une PR qui l'ajoute est fusionnée, la suivante qui l'ajoute redevient « en conflit » (même fin de fichier). Les étapes 1 à 3 ne touchent pas le journal et restent propres. À partir de l'étape 4, **dites-moi « suivant » et je rafraîchis le brouillon suivant sur le nouveau `main`** (même méthode, journal : garder les deux côtés, CI relancée), en brouillon, sans toucher aux branches des auteurs.

## Choix à confirmer (sans effet tant que vous ne répondez pas)
- Pour #255, #261, #256, #277 : fusionner la **PR d'origine** (après que son auteur a intégré `main`) **ou** le brouillon de réconciliation (#280, #282, #281, #283/#284). Le contenu est identique; seul le journal diffère.
- #277 (étape 6) n'agit qu'après : secret `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`, crochet côté identité TAKATAK, SMTP des avis expédiant depuis `avis@besoinavocat.ca`.

## Gestes qui ne sont pas des fusions (en attente, rien n'est fait)
- **Amazon** (après les étapes 1–2) : confirmer par écrit « Premium mensuel seulement »; console B.2–B.9; copier le `.pem` vous-même; `SIGNER.bat` avec le kit de la CI de `main` après #265 — avant le 4 janvier 2027 (dossier : `docs/AMAZON-DOSSIER-RESOUMISSION-PREPARE-2026-12-10.md`).
- **(855)** : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` après le port du numéro, puis un avocat lié à MIMT clique « Synchroniser le groupe », redéploiement si la valeur change.
- **Conversion identique du contenu client** : fournir l'archive de sauvegarde (ou l'accès cPanel/FTP). **Redirection du domaine principal** : DNS + Coolify.

Signé : Claude (Claude Code, fil « Portal go-live steps »), 2026-12-10. Aucun secret dans cette fiche.

---
## Mise à jour — 10 décembre 2026, 16 h 30 UTC (CI relue sur GitHub)
`main` = `ce19c590`, 18 PR ouvertes, aucune tête n'a bougé.

| PR | Tête | Base | État GitHub | Vérifications |
|---|---|---|---|---|
| #283 (brouillon) | `59461fb` | `main` | `mergeable: true`, `clean` | platform, qa-sweep, chromium, validate, storefront : **5/5 réussies** |
| #284 (brouillon) | `d19a7ac` | `claude/reconcilie-261-2026-12-10` (= #282) | `mergeable: true`, `clean` | mêmes 5 : **5/5 réussies** |

Les deux touchent 16 fichiers, tous sous `platform/` ou `docs/` (aucun sous `www/`, `wordpress/`, `site/`) : **aucun contenu client**.

### Choix à l'étape 6 (sans effet tant que Matt ne répond pas)
- **#283** : courriel du code (`avis@besoinavocat.ca`), **sans** l'ajout de #261/#282. À fusionner sur `main` telle quelle.
- **#284** : la même chose empilée sur #282. **Ne s'applique qu'après** la fusion de #282; GitHub la rebase alors sur `main` (ou on la rouvre sur `main`). Choisir **#283 ou #284**, jamais les deux.
- Dans les deux cas : inactif sans le secret `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`; rien ne change à l'écran tant que Matt et l'identité TAKATAK ne l'activent pas.

### Risques par étape (court)
1. **#265** : change le catalogue Amazon (5 → 3 termes). Risque faible; conditionne le kit à signer.
2. **#263** : 4 lignes de liens EN/ES. Risque très faible.
3. **#262** : retarde le chargement de `pg`. Risque faible, mais touche le démarrage : relire `/api/health` (postgres) après le redéploiement; retour = revert.
4. **#280** (bulle d'aide) : interface seulement. Risque faible.
5. **#282** (SMTP seulement) : retire le repli Resend; la production envoie déjà par SMTP. Risque faible; vérifier `emailTransport: "smtp"` après.
6. **#283/#284** : code inactif par défaut. Risque faible; le vrai risque est à l'activation (secret mal posé = 401, donc code non envoyé; rien n'est exposé).
7. **#281** : change des montants et taxes **affichés**. Risque moyen (affichage au client) : montants à relire par Matt avant son oui.
8. **#278, #268, #269** : docs seulement, mais chaque fusion redéploie. **#278 : jamais sans Matt.**

### Ce qui attend le oui de Matt (rien n'est fait)
Chaque fusion (une PR à la fois, dans l'ordre ci-dessus), le choix #283/#284, le prix de #281, l'activation de #277, Amazon (« Premium mensuel seulement », console, `.pem`, `SIGNER.bat`), le numéro (855) et l'archive WordPress.

---
## Mise à jour n° 2 — 10 décembre 2026, 17 h UTC (nouveautés relues sur GitHub)
`main` = `ce19c590` (inchangée), **19 PR ouvertes** (la n° 285 est nouvelle). **Cette section remplace l'étape 6 et ajoute l'étape 3 bis.** Rien n'est fusionné.

### Ce qui a bougé
| PR | Avant | Maintenant | Effet sur l'ordre / les risques |
|---|---|---|---|
| **#277** (courriel du code) | tête `11c14a6`, CI en échec (test Passenger) | tête **`d2cab30`**, mergeable. Ses auteurs ont intégré le correctif du test (`codeEmailSender: 'identity'`, commit `a5e21eb`) et fusionné `main`. Vérifications : platform, chromium, storefront, validate **réussies**; qa-sweep **en cours** à la lecture; « Cursor Approval Agent » **neutre** (pas un échec). | **#277 se fusionne maintenant elle-même, sans brouillon.** #279 et #283 deviennent **inutiles** (même contenu). Rien à fermer de ma part : Matt ou l'auteur décide. |
| **#285** (nouvelle, brouillon, branche `chatgpt/ecran8-a07-atomic-invitation-20261210`) | — | 2 fichiers (`platform/lib/lawyer-accounts.mjs` + son test), +28/−2. Rend atomiques l'**acceptation** et la **révocation** d'une invitation à un dossier : une invitation ne peut servir qu'à un seul avocat, même si deux la présentent en même temps. Pas de journal modifié. CI : validate/storefront/chromium réussies; platform et qa-sweep **en cours** à la lecture. | Étape optionnelle **3 bis** (voir ci-dessous). |
| **#270** (brouillon, audit « NON CERTIFIÉ — NO-GO ») | tête `b861dc5` | tête `6549216`, toujours en conflit (journal), docs seulement | Aucun effet sur l'ordre : **ne pas fusionner**. Cet audit dit n'avoir pas pu lire `/api/health` et décrit une connexion « non activée »; la lecture directe du 10 déc. montre `loginConfigured: true`, `emailCodeConfigured: true`. Ses constats sont donc un instantané du 9 déc., pas l'état courant. |

### Vérification que j'ai faite sur #285 (lecture seule, copie jetable)
`main` + #285, Node 24.19.0 : **679/679** tests de `platform/` réussis, dont le nouveau test « une invitation donne accès à un seul de deux avocats simultanés » (9/9 dans `lawyer-accounts`). Aucune copie n'est conservée; rien n'est poussé sur la branche de l'auteur. Les tests liés à PostgreSQL ne tournent pas ici : **la CI GitHub (PostgreSQL 17) fait foi** et doit finir en vert avant tout oui.

### Ordre mis à jour (une PR à la fois, chaque fusion exige le oui de Matt)
1. **#265** — Amazon : Premium mensuel seulement (inchangée).
2. **#263** — liens de confidentialité EN/ES (inchangée).
3. **#262** — chargement paresseux de `pg` (inchangée).
3 bis. *(optionnel)* **#285** — invitations atomiques : seulement quand l'auteur la sort du brouillon **et** que sa CI (platform, qa-sweep) est verte. Risque faible à moyen (changement de comportement : le second avocat reçoit « code inconnu ou déjà utilisé », ce qui est voulu); ne touche pas le journal, donc n'entre pas en conflit avec les autres.
4. **#277** — courriel du code depuis `avis@besoinavocat.ca`, **inactif sans secret** (remplace l'ancienne étape 6; #283/#279 ne servent plus). À fusionner **avant** la ligne #261, car #277 et #261 modifient tous deux `platform/server.mjs` (conflit réel, déjà résolu dans #284).
5. **#280** (bulle d'aide), **#282** (SMTP seulement), **#281** (finances TPS/TVQ) — ces trois brouillons ont été bâtis sur l'ancien `main` et touchent le journal : **après chaque fusion, dites « suivant » et je les rafraîchis sur le nouveau `main`** (journal : garder les deux côtés; pour #282, résoudre `server.mjs` en gardant les deux blocs, comme dans #284), CI relancée, en brouillon.
6. Docs : #278 (**jamais sans Matt**), #268, #269.

Si Matt préfère garder l'ancien ordre (#282 d'abord), **#284** reste prête pour la suite, mais elle est bâtie sur l'ancienne tête de #277 : à rafraîchir (demande « suivant »).

### Risques supplémentaires notés
- #277 : la vérification « qa-sweep » était encore en cours; attendre qu'elle finisse en vert avant le oui. Le neutre de « Cursor Approval Agent » n'est pas bloquant.
- #285 et #277 ne se touchent pas (fichiers différents).
- Toute fusion sur `main` redéploie le portail (Coolify) : contrôler `/api/health` (postgres) après chaque fusion.

---
## Mise à jour n° 3 — 10 décembre 2026, 17 h 30 UTC (CI exacte relue sur GitHub) — **ordre définitif proposé**
`main` = `ce19c590` (inchangée), 19 PR ouvertes. Rien n'est fusionné.

### État exact des quatre PR relues
| PR | Tête | État | Vérifications | Ce que ça change |
|---|---|---|---|---|
| **#277** | `d2cab30` | publiée (pas brouillon), mergeable, **`clean`** | qa-sweep, platform, chromium, storefront, validate : **5/5 réussies**; « Cursor Approval Agent » neutre (non bloquant) | **Prête.** qa-sweep est terminée en vert. Inactive sans secret. |
| **#285** | `9d95597` | **brouillon**, mergeable, `clean` | qa-sweep, platform, validate, storefront, chromium : **5/5 réussies** | CI maintenant verte (elle était en cours tout à l'heure) + mon essai local 679/679. Reste **brouillon** : c'est à l'auteur de la publier. |
| **#270** | `6549216` | brouillon, **en conflit (`dirty`)** | storefront et platform réussies sur sa tête seule; pas de CI de fusion | Audit NO-GO, docs seulement : **ne pas fusionner**. |
| **#256** | `8ba8f03` (avant : `3cfe53e`) | publiée, **en conflit (`dirty`)** (journal), pas de CI de fusion | seulement « Cursor » neutre | Un seul commit de plus : **docs et journal** (ALERTE finances : 3 preuves de test Stripe encore bloquées). Le code est **identique** à celui de #281 (mêmes 6 fichiers sous `platform/`, mêmes +/−). |

### Conséquence pour #281 (réconciliation de #256)
Le code de #281 reste exact. Il lui manque seulement le dernier commit de docs/journal de #256. À rafraîchir sur demande (« suivant ») après les fusions précédentes — c'est de toute façon nécessaire, car elle touche le journal. Les 3 preuves de test Stripe restent bloquées (fenêtre Chrome de Matt trop petite pour le Shell Stripe, ou clé de test) : **avant d'accepter #281, Matt relit les montants et tranche** TVQ hors Québec et module 30 $.

### Ordre exact (une PR à la fois, chaque fusion exige le oui de Matt pour cette PR précise)
1. **#265** — Amazon : Premium mensuel seulement.
2. **#263** — liens de confidentialité EN/ES en mode Amazon.
3. **#262** — chargement paresseux de `pg`.
4. **#277** — courriel du code depuis `avis@besoinavocat.ca` (inactif sans secret). **Avant** la ligne #261 : #277 et #261 modifient tous deux `platform/server.mjs`.
5. *(optionnel)* **#285** — invitations atomiques : seulement quand l'auteur l'a publiée (sortie du brouillon) et que Matt dit oui.
6. **#280** (bulle d'aide), **#282** (SMTP seulement, à rebâtir sur #277 : garder les deux blocs de `server.mjs`), **#281** (finances) — brouillons rafraîchis sur le `main` du moment, **une à la fois**; ma méthode : `main` + tête exacte de la PR d'origine, journal en gardant les deux côtés, CI relancée.
7. Docs : #278 (**jamais sans Matt**), #268, #269.

**Ne pas fusionner / devenues inutiles :** #279 et #283 (contenu désormais dans #277), #284 (bâtie sur l'ancienne tête de #277 : à rafraîchir seulement si Matt préfère l'ordre #282 avant #277), #270 et #264 (brouillons d'audit), le commit `ddf2a72` de ma branche. Rien n'est fermé de mon côté : Matt ou l'auteur décide.

### Après chaque fusion
Attendre le déploiement Coolify (succès), relire `/api/health` (`status: ok`, `databaseEngine: "postgres"`), puis dire « suivant » pour la PR suivante.

---
## Mise à jour n° 4 — 10 décembre 2026, 18 h UTC (lecture seule de #268 contre `main`)
`main` = `ce19c590` (inchangée), 19 PR ouvertes. Rien n'est fusionné. **L'ordre de la mise à jour n° 3 reste valable.**

| PR | Tête | État | Vérifications | Note |
|---|---|---|---|---|
| **#268** (audit ligne 855/MIMT) | **`0e00de1`** (avant : `6fb41e1`) | publiée, **en conflit (`dirty`)** (journal + 4 documents de statut) | seulement « Cursor » neutre; pas de CI de fusion | 7 commits de plus, **tous docs** : une note « recontrôle 15:46 UTC » dans `docs/LIGNE-855-MIMT-2026-12-09.md` (+11) et les documents de statut. 7 fichiers, +292, **aucun code, aucun contenu client**. L'auteur n'a pas pu lire `/api/health` ni Coolify/MIMT : aucun fait nouveau. |
| #277 | `d2cab30` | `clean` | 5/5 réussies (qa-sweep terminée) | inchangée, prête |
| #285 | `9d95597` | brouillon `clean` | 5/5 réussies | inchangée, reste à publier par l'auteur |
| #256 | `8ba8f03` | `dirty` | seulement « Cursor » neutre | inchangée depuis la mise à jour n° 3 |
| #270 | `6549216` | brouillon `dirty` | storefront/platform sur sa tête seule | inchangée, ne pas fusionner |

### Ce que ça change
- **#268** reste à l'étape « docs » (dernière), **après** les fusions de code. Elle est en conflit avec `main` (comme #278, #269) parce qu'elle modifie le journal et les documents de statut : **au moment de son tour, dites « suivant » et je la rafraîchis** en brouillon (`main` + sa tête exacte, journal en gardant les deux côtés), CI relancée. Je ne touche pas à sa branche.
- Les faits (855) de #268 sont **cohérents** avec ma preuve du 10 déc. : numéro visé `+18553286228`, `publicLine: false` (relu en direct par moi, lecture directe de `/api/health`), `publicLine: true` non prouvé tant qu'un avocat d'équipe n'a pas cliqué « Synchroniser le groupe » avec un groupe accepté par MIMT.
- La ligne #261 (#255, #261, #256 et leurs brouillons #280, #282, #281) : inchangée; **#277 passe avant** (même fichier `platform/server.mjs`), puis ces brouillons sont rafraîchis un par un.

### Rappel de l'ordre (une PR à la fois, oui de Matt pour chacune)
#265 → #263 → #262 → **#277** → *(#285 si publiée)* → #280 → #282 → #281 → docs #278, #268, #269. Pas de fusion de #279, #283, #270, #264. #284 seulement si Matt préfère #282 avant #277.

---
## Mise à jour n° 5 — 10 décembre 2026, 18 h 30 UTC : relecture, rien n'a changé — **feuille de réponses de Matt**
`main` = `ce19c590`, 19 PR ouvertes, toutes les têtes identiques à la mise à jour n° 4. Une seule PR à la fois; **aucune fusion sans le oui de Matt pour cette PR précise**.

| Ordre | PR | Tête | Fusionnable aujourd'hui ? | CI | Réponse de Matt |
|---|---|---|---|---|---|
| 1 | #265 Amazon : Premium mensuel seulement | `50f1d40` | oui (`clean`) | 11 réussies | ☐ oui ☐ non |
| 2 | #263 liens de confidentialité EN/ES | `74976d1` | oui (`clean`) | 7 réussies | ☐ oui ☐ non |
| 3 | #262 chargement paresseux de `pg` | `a63b8ad` | oui (`clean`) | 5 réussies | ☐ oui ☐ non |
| 4 | **#277** courriel du code (inactif sans secret) | `d2cab30` | **oui (`clean`)** | **5/5 réussies**, Cursor neutre | ☐ oui ☐ non |
| 5 | #285 invitations atomiques | `9d95597` | techniquement oui (`clean`), mais **brouillon** : l'auteur doit la publier | **5/5 réussies** | ☐ oui (après publication) ☐ non |
| 6 | #256 finances (via #281 rafraîchie) | `8ba8f03` | **non** (en conflit, journal) | pas de CI de fusion | ☐ oui, rafraîchir (« suivant ») ☐ non — montants à relire |
| 7 | #268 audit ligne 855 (docs) | `0e00de1` | **non** (en conflit) | pas de CI de fusion | ☐ oui, rafraîchir ☐ non |
| — | #270 audit NO-GO (docs, brouillon) | `6549216` | **non** (en conflit) | storefront/platform sur sa tête seule | ne pas fusionner |

Les lignes « non fusionnables » (#256, #268, #270) le sont à cause du journal et des documents de statut modifiés par d'autres fusions : ce n'est pas un défaut de code. Dès qu'un oui est donné aux lignes 1 à 4, je rafraîchis la suivante en brouillon sur le nouveau `main` (sans toucher aux branches d'autrui) et je relis sa CI avant de la présenter.

## Mise à jour n°6 — 2026-12-10 ~16:15 UTC (relecture seule contre le `main` vivant)

**Fait nouveau : `main` a bougé.** Il n'est plus à `ce19c590`. Des commits **documentaires** d'autres agents sont arrivés depuis 16:07 UTC : `c5818997` (blocage accès IA), `dfb37abd`, `a7420f9c` (Amazon IAP : anciens termes marqués remplacés), `3dd21f1e`/`b6ed1f1c`/`5431526` (artéfacts Amazon non signés vérifiés + liste pour Matt). Fichiers touchés : `docs/AMAZON-IAP-SETUP.md`, `docs/AMAZON-RESOUMISSION-2026-12-09.md`, `docs/AMAZON-VERIFICATION-MATT-2026-12-10.md`, `docs/JOURNAL-AGENTS.md`, `docs/PROJECT_STATUS.md`. **Aucun fichier de code ni de contenu client.** Le déploiement Coolify lié à `c5818997` s'est exécuté avec succès à 16:08:30 UTC (un déclenchement antérieur : « skipped »). Ce n'est pas moi qui l'ai provoqué; je le note parce que chaque fusion sur `main`, même documentaire, peut redéployer.

**Test de fusion fait localement (sans rien pousser, sans rien fusionner) contre `main` = `5431526` :**

| PR | Tête | Fusion propre vs `main` actuel | Fusion en chaîne 265→263→262→277 | CI de la tête | État GitHub affiché |
|---|---|---|---|---|---|
| #265 | `50f1d40d` | **oui** | **oui** | 11 succès + 1 neutre (Cursor) | clean, puis « en recalcul » après chaque mouvement de `main` |
| #263 | `74976d1c` | **oui** | **oui** | 7 succès + 1 neutre | clean / recalcul |
| #262 | `a63b8ad0` | **oui** | **oui** | 5 succès + 1 neutre | clean / recalcul |
| #277 | `d2cab302` | **oui** | **oui** | 5 succès + 1 neutre | clean / recalcul |
| #268 | `0e00de15` | **non** : conflits dans 6 documents de statut + journal | — | aucune CI (Cursor neutre seulement) | dirty |
| #255 | `9a1e1aa0` (l'auteur a fusionné `main` à 16:06 UTC, journal « deux côtés gardés ») | — | — | pas relue ici | dirty (recalcul en cours) |

Lecture : la mention « unknown » de GitHub est un recalcul transitoire provoqué par les commits répétés sur `main`; mon test local montre que les quatre PR de code se fusionnent proprement, seules ou à la suite. **Ce test n'est pas une garantie** : si `main` bouge encore (d'autres agents y poussent), il faut le refaire juste avant le clic.

**Feuille de réponses oui/non de Matt (inchangée sur le fond, une PR à la fois, dans cet ordre) :**

| # | PR | Tête | Réponse de Matt |
|---|---|---|---|
| 1 | #265 catalogue Amazon 3 termes | `50f1d40d` | ☐ oui ☐ non |
| 2 | #263 | `74976d1c` | ☐ oui ☐ non |
| 3 | #262 | `a63b8ad0` | ☐ oui ☐ non |
| 4 | #277 courriel du code (inactif sans secret) | `d2cab302` | ☐ oui ☐ non |
| 5 | #268 audit ligne 855 (docs) | `0e00de15` | ☐ oui, rafraîchir en brouillon séparé ☐ non |
| — | #278, #279, #283, #270, #264, `ddf2a72` | — | ne pas fusionner sans demande expresse de Matt (#278 jamais sans lui) |

**Recommandation inchangée :** avant chaque « oui », revérifier (1) la tête de la PR, (2) l'état de `main`, (3) que la CI de la tête est verte. Après chaque fusion : déploiement Coolify « success », `/api/health` = ok + `databaseEngine` postgres; retour arrière par `docs/BASCULE-POSTGRES-2026-12-08.md`.

**Intact :** contenu client, DNS, hébergement, WordPress (`besoinavocat.ca/faq` toujours servi par WordPress), branches des autres, rien fusionné, rien déployé, rien envoyé à Amazon, aucun secret, aucune variable posée.

## Mise à jour n°7 — 2026-12-10 ~16:20 UTC (relecture seule contre `main` = `ce9b6505`)

`main` = `ce9b6505` (docs Amazon, 16:09 UTC; commits uniquement documentaires d'autres agents). Les exécutions « Coolify deploy » sur ce commit : plusieurs annulées, deux en attente au moment de la lecture (déclenchées par les pushs d'autres agents, pas par moi).

| PR | Tête (inchangée) | Fusion vs `main` | CI de la tête | Décision de Matt |
|---|---|---|---|---|
| #265 | `50f1d40d` | propre (test local) | 11 succès + 1 neutre | ☐ oui ☐ non |
| #263 | `74976d1c` | propre | 7 succès + 1 neutre | ☐ oui ☐ non |
| #262 | `a63b8ad0` | propre | 5 succès + 1 neutre | ☐ oui ☐ non |
| #277 | `d2cab302` | propre | 5 succès + 1 neutre | ☐ oui ☐ non |
| #268 | `0e00de15` | **conflit** (6 docs de statut + journal) | aucune | ne pas fusionner; rafraîchir en brouillon séparé seulement sur demande |
| #255 | `9a1e1aa0` | **conflit** (`docs/JOURNAL-AGENTS.md`) | 5 succès + 1 neutre | ne pas fusionner; branche de l'auteur, intouchée |

Fusion en chaîne 265 → 263 → 262 → 277 sur `main` actuel : sans conflit. Les « unknown » de GitHub sont un recalcul transitoire. Ordre inchangé; revérifier tête, `main` et CI juste avant chaque « oui ». Rien fusionné, rien déployé, contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°8 — 2026-12-10 ~16:35 UTC (relecture seule, `main` = `ce9b6505`, inchangé)

- `main` toujours `ce9b6505` (0 commit d'avance); 19 PR ouvertes. #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : têtes inchangées, fusion propre vs `main` (test local, aucun conflit). Ordre inchangé : **#265 → #263 → #262 → #277**, un « oui » de Matt par PR.
- **#255 a changé** : nouvelle tête `5f64693` (son auteur). Fusion locale vs `main` : propre (plus de conflit de journal); CI de la tête : 4 succès + 1 neutre + 1 en cours au moment de la lecture; GitHub : mergeable, état « unstable » (CI en cours). Branche de l'auteur, **non touchée, non fusionnée**; à revoir quand sa CI sera terminée. #268 (`0e00de1`) reste en conflit; #256 (`8ba8f03`) et #270 restent à part. Ne pas fusionner sans le « oui » de Matt.
- **Production (lecture seule)** `portail.besoinavocat.ca/api/health` : status ok, mode production, postgres, amazonBilling true, amazonSandbox false, telephonyConfigured true, **publicLine false**, FIRST10 10 %, emailTransport smtp : identique aux relevés précédents. (`besoinavocat.ca/api/health` renvoie le 404 de WordPress : normal, l'API est sur le sous-domaine portail; WordPress/Elementor toujours en service, intact.)
- Priorités du propriétaire (inchangées) : 1) conversion GitHub identique, sans rien effacer ni modifier; 2) résoumission Amazon (dossier prêt; signature, `.pem` et soumission restent à Matt); 3) `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` après le portage (855) (à confirmer dans Coolify par Matt; `publicLine` reste false tant que la synchronisation du groupe n'est pas faite).

## Mise à jour n°9 — 2026-12-10 ~16:45 UTC (relecture seule, `main` = `ce9b6505`, inchangé)

- Aucun commit nouveau sur `main`. Tests de fusion locaux vs `main` : **aucun conflit** pour #265, #263, #262, #277, #285, #284, #283, #282 et #255.
- CI des têtes : #265 11 succès + 1 neutre; #263 7+1; #262 5+1; #277 5+1; brouillons #285 (`9d95597`), #284 (`d19a7ac`), #283 (`59461fb`), #282 (`b76a3b4`) : 5/5 succès, état clean. #255 : nouvelle tête `8f8bce4` (2e mouvement de son auteur aujourd'hui; CI 4 succès + 1 neutre + 1 en cours, « unstable » le temps que la CI finisse). **Non touchée.**
- **Rôle de chaque brouillon (rien ne change à l'ordre) :** #285 = brouillon de son auteur, à fusionner seulement après publication par lui et un « oui » de Matt; #282 = réconciliation de #261, à placer **après** #277; #284 = seulement si Matt veut #282 avant #277; #283 = redondant (ne pas fusionner). Ordre inchangé : **#265 → #263 → #262 → #277**, puis le reste, un « oui » de Matt par PR.
- Production `portail.besoinavocat.ca/api/health` : identique (ok, postgres, amazonBilling true, amazonSandbox false, publicLine false). Rien fusionné, rien déployé, contenu client/DNS/hébergement/WordPress intacts.
- Après #265 : Amazon (kit à signer par Matt, `.pem` copié par lui, soumission avant 2027-01-04); (855) : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` + synchronisation du groupe par un avocat de l'équipe.

## Mise à jour n°10 — 2026-12-10 ~16:55 UTC (relecture seule, aucun changement)

`main` = `ce9b6505` (inchangé; les exécutions Coolify récentes sur `main` sont « skipped » : aucun redéploiement). #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30`, #255 `8f8bce4` : têtes inchangées, aucun conflit contre `main` (test local), CI verte (#255 : 5 succès + 1 neutre, maintenant terminée). Production `portail.besoinavocat.ca/api/health` : identique (ok, postgres, amazonSandbox false, publicLine false). Ordre inchangé : #265 → #263 → #262 → #277, un « oui » de Matt par PR.

**Hors de mes gestes (consigne permanente : aucune variable posée, aucun déploiement, aucune soumission) :** poser `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` dans Coolify puis redéployer, signer/soumettre à Amazon. Ces trois actions restent à Matt; le dossier est prêt (`docs/PREUVE-PREPARATION-MIMT-855-ET-ARCHIVE-WORDPRESS-2026-12-10.md`, `docs/AMAZON-PREUVE-LECTURE-SEULE-2026-12-10.md`). Le redéploiement après la variable n'a de sens qu'une fois le numéro confirmé et le portage (855) terminé.

## Mise à jour n°11 — 2026-12-10 ~17:10 UTC (préparation Amazon, lecture seule)

- `main` = `ce9b6505` inchangé. #235 (`fb02d6b3`) est bien ancêtre de `main` (correctif IAP déjà fusionné).
- **Vérification locale de la tête de #265 (`50f1d40d`, Node 24.19.0, worktree jetable, rien poussé) :** `billing-amazon`, `billing`, `addon-catalog`, `deploy-readiness` : **33/33 succès**, 0 échec, 0 ignoré. Cela confirme, en plus de la CI GitHub (11 succès + 1 neutre), que le catalogue Amazon à 3 termes est cohérent avec les tests. #265 touche 9 fichiers (workflow mobile, 2 docs Amazon/dépôt, `mobile/src/lib/amazon.ts`, son test, `platform/lib/billing-amazon.mjs`, son test, `deploy-readiness.test.mjs`) : aucun contenu client.
- Clé Amazon : jamais lue ni affichée. Sa présence reste prouvée seulement par `amazonBilling: true` en production.
- **Prochain lot sûr sans Matt :** aucun nouveau brouillon utile. Les brouillons #280–#285 couvrent déjà les réconciliations; en ouvrir un autre ne ferait qu'ajouter des conflits de journal. Le lot suivant dépend d'un « oui » de Matt (#265 d'abord, car le kit Amazon à signer doit sortir de la CI de `main` après #265).
- Rien fusionné, rien déployé, rien envoyé à Amazon, aucun secret, contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°12 — 2026-12-10 ~17:35 UTC (preuve de la chaîne complète, lecture seule)

`main` = `ce9b6505` inchangé; têtes #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` inchangées.

**Essai de la chaîne entière dans une copie jetable** (rien poussé, rien fusionné sur GitHub; copie supprimée ensuite) : `main` + #265 + #263 + #262 + #277 fusionnés dans cet ordre, **sans aucun conflit**, puis, avec Node 24.19.0 :
- `node --check site/app.js` et `site/guide.mjs` : OK;
- `node --test tests/*.test.mjs` : **12/12**;
- `node --test platform/test/*.test.mjs` : **686/686**, 0 échec, 0 ignoré (les tests PostgreSQL sont exécutés ici avec le même module; la CI GitHub reste l'autorité).

Conséquence pour Matt : le résultat des quatre fusions successives a été éprouvé ensemble, pas seulement chaque PR séparément. Les « oui » restent à donner un par un (#265 → #263 → #262 → #277); revérifier tête/`main`/CI avant chaque clic. Rien déployé, aucun secret, contenu client/DNS/hébergement/WordPress intacts; clé Amazon jamais lue (présence prouvée seulement par `amazonBilling: true`).

## Mise à jour n°13 — 2026-12-10 17:27 UTC (revérification datée, lecture seule, aucun changement)

`main` = `ce9b6505` (déploiements Coolify récents « skipped »); 19 PR ouvertes, mêmes têtes. #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : aucun conflit contre `main`, CI verte (11+1, 7+1, 5+1, 5+1). Preuve de chaîne de la mise à jour n°12 (686/686) toujours valable puisque ni `main` ni les têtes n'ont bougé. Production `portail.besoinavocat.ca/api/health` : identique (ok, postgres, amazonSandbox false, publicLine false). Rien fusionné, rien déployé, rien payé; aucun secret; contenu client/DNS/hébergement/WordPress intacts. Décisions restantes : « oui » de Matt par PR dans l'ordre #265 → #263 → #262 → #277.

## Mise à jour n°14 — 2026-12-10 17:37 UTC (#285 nouvelle tête; chaîne reéprouvée, lecture seule)

`main` = `ce9b6505` inchangé. #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : inchangées, sans conflit, CI verte.

**#285 (brouillon de son auteur) : nouvelle tête `9af6b03a`** — « test(security): run invitation race against PostgreSQL CI service ». 2 fichiers (`platform/lib/lawyer-accounts.mjs`, `platform/test/lawyer-accounts.test.mjs`), +29/−2; mergeable, état « unstable » (4 succès + 1 CI en cours au moment de la lecture). Branche de l'auteur, **non touchée, non fusionnée**; toujours brouillon.

**Chaîne reéprouvée en copie jetable** (rien poussé) : `main` + #265 + #263 + #262 + #277 + #285 (`9af6b03a`) : aucun conflit; `platform/test` : **688 tests, 687 succès, 0 échec, 1 ignoré** (probablement le test PostgreSQL de #285 qui s'exécute dans le service CI et non en local). La CI GitHub est l'autorité. Ordre inchangé : #265 → #263 → #262 → #277, puis #285 seulement quand son auteur la publie et que Matt dit oui. Rien fusionné, rien déployé; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°15 — 2026-12-10 18:08 UTC (revérification datée + ordre prêt pour le « oui » de Matt)

`main` = `ce9b6505` inchangé (déploiements Coolify récents « skipped »); 19 PR ouvertes, mêmes têtes sauf #285 (`9af6b03`, brouillon, CI 5/5, clean). Production `/api/health` : identique (ok, postgres, amazonSandbox false, publicLine false). Aucun conflit pour les cinq PR ci-dessous.

### Ordre de fusion prêt — un « oui » de Matt par ligne, jamais en lot

| # | PR | Titre (résumé) | Tête | Fichiers | CI | Effet attendu | Réponse de Matt |
|---|---|---|---|---|---|---|---|
| 1 | #265 | Premium mensuel seulement dans Amazon Appstore | `50f1d40` | 9 | 11 succès + 1 neutre | catalogue Amazon à 3 termes; kit mobile à signer ensuite (CI de `main`) | ☐ oui ☐ non |
| 2 | #263 | Liens de politique de confidentialité localisés en mode app Amazon | `74976d1` | 2 | 7 + 1 | correctif mobile/app | ☐ oui ☐ non |
| 3 | #262 | Correctifs Cowork : chargement paresseux de pg + /favicon.ico en 200 | `a63b8ad` | 3 | 5 + 1 | démarrage MochaHost, favicon | ☐ oui ☐ non |
| 4 | #277 | Courriel du code : expéditeur par produit, avis@besoinavocat.ca (D-060) | `d2cab30` | 16 | 5 + 1 | **inactif** tant que `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET` n'est pas posé | ☐ oui ☐ non |
| — | #285 | ÉCRAN 8 A07 — invitation atomique (brouillon de son auteur) | `9af6b03` | 2 | 5/5 | seulement après publication par son auteur | attendre |

### Avant chaque « oui » (3 contrôles, 1 minute)
1. La tête de la PR est bien celle du tableau (sinon : relire).
2. `main` est toujours `ce9b6505` (sinon : refaire le test de fusion; un commit documentaire d'un autre agent ne bloque pas).
3. CI de la tête verte, état « clean ».

### Après chaque fusion (vérification du déploiement)
- Le workflow « BesoinAvocat Coolify deploy » de ce commit se termine en **success** (non « skipped »/« failed »).
- `https://portail.besoinavocat.ca/api/health` : `status` ok, `databaseEngine` postgres, `amazonSandbox` false, `amazonBilling` true. En cas d'écart : arrêter, ne pas fusionner la suivante; retour arrière selon `docs/BASCULE-POSTGRES-2026-12-08.md`.
- `besoinavocat.ca` (WordPress/Elementor) répond toujours 200 : cette chaîne ne le touche pas.
- Chaque fusion redéploie : ne faire qu'une PR à la fois et attendre le succès avant la suivante. La chaîne complète a été éprouvée en copie jetable (686/686 sans #285; 687/688 avec #285, 0 échec).

### Après la chaîne (hors PR)
- Amazon : signer le kit issu de la CI de `main` après #265 (`SIGNER.bat`, `.pem` copié par Matt), soumettre avant 2027-01-04.
- (855) : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` + redéploiement + synchronisation du groupe + appel d'essai, après le portage.

Rien fusionné, rien déployé, rien envoyé à Amazon, aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°16 — 2026-12-10 18:12 UTC ((855) / MIMT : preuve de comportement, lecture seule)

`main` = `ce9b6505` inchangé. Index TAKATAK `~/workspace/custom-skills/TAKATAK-SKILLS-INDEX.md` : **absent** de cet environnement; procédure du dépôt (AGENTS.md, journal, fiche) suivie à la place.

**Preuve locale sur `main` (copie jetable, Node 24.19.0, rien poussé) :** `platform/test/live.test.mjs` + `auth-http.test.mjs` : **51/51 succès**, dont « the Équipe hunt group is synced to MIMT… » (`live.test.mjs:278`) et « the public line is announced on proof only: valid number, a team, and the group accepted by MIMT on that number » (`live.test.mjs:762`). Le code lit `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` (`platform/lib/telephony.mjs:106-109`) et marque un numéro invalide (`publicNumberInvalid`) sans l'annoncer.

**Conséquence pour Matt :** poser la variable seule ne rendra **pas** la ligne publique : `publicLine` ne passe à true que si (1) le numéro est valide, (2) une équipe existe (`BESOINAVOCAT_TEAM_MEMBERS` ou avocats inscrits) et (3) MIMT a accepté le groupe pour ce numéro (bouton « Synchroniser le groupe »). Production `/api/health` aujourd'hui : `telephonyConfigured` true, `publicLine` false (inchangé). Ordre sûr après le portage : poser la variable → redéployer → un avocat de l'équipe clique « Synchroniser le groupe » → vérifier `publicLine` true → appel d'essai au (855) 3-AVOCAT.

Rien fusionné, rien déployé, rien posé, rien envoyé; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°17 — 2026-12-10 18:18 UTC (`main` a avancé d'un commit documentaire)

`main` = **`1cc63acd`** (était `ce9b6505`) : un seul commit d'avance, « docs: record documentary review status without sensitive evidence », qui ajoute `docs/BAR-SORA-DEMANDES-2026-12-10.md`. Aucun code, aucun contenu client. Les exécutions « Coolify deploy » de 18:14 et 18:15 UTC se sont terminées en **success** (déploiements déclenchés par les pushs d'autres agents, pas par moi) et `/api/health` reste ok / postgres / amazonSandbox false / publicLine false.

**Chaîne revérifiée contre `1cc63acd`** (copie jetable, rien poussé) : #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : aucun conflit un à un ni en chaîne; CI des têtes inchangée et verte (11+1, 7+1, 5+1, 5+1); #285 `9af6b03` : sans conflit, CI 5/5. 19 PR ouvertes, mêmes têtes. Le tableau d'ordre de la mise à jour n°15 reste valable; seule la mention « `main` = `ce9b6505` » devient « `1cc63acd` » (le contrôle 2 d'avant clic se fait contre ce nouveau `main`).

**Rappel : tout commit sur `main`, même documentaire, peut redéployer.** C'est normal, mais c'est une raison de plus de faire les fusions une à une et de relire `/api/health` après chacune.

**Amazon / (855)** : inchangés (kit à signer après #265; variable MIMT, redéploiement, « Synchroniser le groupe », `publicLine` true, appel d'essai — gestes de Matt). Rien fusionné, rien déployé par moi, aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°18 — 2026-12-10 18:25 UTC (préparation Amazon : kit et échéance, lecture seule)

`main` = `1cc63acd` inchangé; #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : têtes inchangées, état « clean ».

**Preuves sur la tête de #265 (copie jetable, rien poussé) :**
- `mobile/test/*.test.mjs` (Node 24.19.0) : **8/8 succès**.
- `.github/workflows/mobile.yml` : la CI construit des binaires **non signés** et un kit; elle « ne doit signer aucun paquet ni créer/utiliser de clés ou fichiers PEM » (en-tête du workflow); elle retire les `signingConfig` et supprime les signatures du AAB; l'APK de test n'a **pas** de clé Amazon « exprès » : la clé reste sur le PC du propriétaire et `SIGNER.bat` l'ajoute à l'APK Amazon localement (sortie `BesoinAvocat-v2-amazon.apk`). Cela confirme la répartition : **aucun agent ne signe ni ne touche à la clé**; la signature est un geste de Matt.
- **Échéance Amazon : 2027-01-04, soit 25 jours** à partir du 2026-12-10.

**Séquence côté Matt (inchangée) :** oui à #265 → déploiement Coolify success + `/api/health` ok → la CI de `main` produit le kit non signé → Matt copie lui-même le `.pem`, lance `SIGNER.bat` → soumission Amazon (console, étapes B.2–B.9 de `docs/AMAZON-PREUVE-LECTURE-SEULE-2026-12-10.md`). Rien signé, rien soumis, rien fusionné, rien déployé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°19 — 2026-12-10 18:35 UTC (revérification datée; Amazon et (855) en préparation seulement)

`main` = `1cc63acd` inchangé à 18:33 UTC. Têtes : #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` inchangées; aucun conflit avec `main` (test local `merge-tree`), état « clean », CI verte (neutre ×1 + succès 11 / 7 / 5 / 5). Les deux derniers déploiements Coolify de `main` : success (18:14 et 18:15 UTC, déclenchés par d'autres agents).

**Production (`portail.besoinavocat.ca/api/health`, lecture seule)** : status ok, postgres, `amazonBilling` true, `amazonSandbox` false, `telephonyConfigured` true, **`publicLine` false** → la ligne publique (855) n'est pas encore annoncée : le numéro n'est pas encore configuré (`BESOINAVOCAT_MIMT_PUBLIC_NUMBER`) ou le groupe n'est pas encore synchronisé. Attendu tant que le portage n'est pas terminé.

**Amazon** : inchangé (kit non signé via la CI après #265; Matt copie lui-même le `.pem`, lance `SIGNER.bat`, soumet; échéance 2027-01-04, 25 jours).
**(855)** : après le portage, Matt confirme/pose la variable dans Coolify, redéploie, un avocat de l'équipe clique « Synchroniser le groupe », on vérifie `publicLine` true, puis appel d'essai. Tous ces gestes sont à Matt.

Rien fusionné, déployé, signé, soumis ni payé par moi; aucune variable posée; aucun secret; contenu client, DNS, hébergement et WordPress intacts.

## Mise à jour n°20 — 2026-12-10 18:46 UTC (revérification datée, aucun changement)

`main` = `1cc63acd` inchangé à 18:45 UTC; #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` : têtes inchangées, sans conflit, « clean », CI verte; derniers déploiements Coolify de `main` : success (18:14, 18:15). Production : ok, postgres, `amazonBilling` true, `amazonSandbox` false, **`publicLine` false** ((855) pas encore annoncée). Amazon : échéance 2027-01-04, kit à signer par Matt après #265. Rien fusionné/déployé/signé/soumis/payé; aucune variable posée; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°21 — 2026-12-10 19:37 UTC (main avancé : 1 commit doc d'un autre agent)

`main` = `f674a7e` (avant : `1cc63acd`). Seul changement : `docs/BAR-SORA-DEMANDES-2026-12-10.md` (+4 lignes, agent TAKATAK MARKETING). Têtes #265 `50f1d40`, #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` inchangées; test local `merge-tree` contre le nouveau `main` : **aucun conflit** pour les quatre (l'état GitHub « unknown » est un recalcul transitoire); CI verte (neutre ×1 + succès 11/7/5/5). Deux déploiements Coolify de `main` « success » (19:11, 19:13 UTC), déclenchés par d'autres agents. Production : ok, postgres, `amazonBilling` true, `amazonSandbox` false, **`publicLine` false**. Amazon (signature Matt avant 2027-01-04) et (855) : inchangés, gestes de Matt. Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°22 — 2026-12-10 21:40 UTC (#265 fusionnée par Matt à 21:34:42 UTC)

**Fait par Matt (pas par un agent) : #265 fusionnée** (`merged_by` = compte propriétaire) → `main` = `e188170` (18 PR ouvertes).
**Contrôles post-fusion (lecture seule)** : Quality checks success; Production availability smoke test success; Storefront checks, Browser QA, Platform pilot checks success; **Coolify deploy 21:35:39 UTC success**; un second run Coolify (21:37) en cours au moment de la lecture; « Application native (iOS + Android) » et « Portal QA sweep » en cours (c'est le run qui produit le kit Amazon non signé : à ouvrir une fois « success »). `/api/health` : ok, postgres, `amazonBilling` true, `amazonSandbox` false, `publicLine` false (inchangé).
**Chaîne restante contre le nouveau `main`** : #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30`, #285 `9af6b03` (brouillon) — têtes inchangées, **aucun conflit**, état « clean », CI verte; fusion séquentielle d'essai (jetable) 263 → 262 → 277 → 285 : aucun conflit.
**Ordre pour Matt (un oui par PR)** : #263 → #262 → #277 (puis #285 quand son auteur la publie). Avant chaque clic : tête et CI inchangées; après chaque fusion : Coolify success + `/api/health` ok/postgres/amazonSandbox false.
**Amazon** : #265 est dans `main`; quand le run natif est « success », le kit non signé est dans ses artefacts; Matt copie lui-même le `.pem`, lance `SIGNER.bat`, resoumet avant **2027-01-04**. **(855)** : variable seulement après portage prouvé.
Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°23 — 2026-12-10 22:00 UTC (kit Amazon non signé disponible)

`main` = `e188170` inchangé; chaîne #263 `74976d1`, #262 `a63b8ad`, #277 `d2cab30` (+ #285 brouillon `9af6b03`) : sans conflit, « clean », CI verte; Coolify success (21:35, 21:37); `/api/health` ok/postgres, `amazonSandbox` false, `publicLine` false.
**Build natif (run « Application native (iOS + Android) » sur `e188170`)** : jobs `check` success, `android` success, `store-kit-windows` success; `ios` (simulateur, sans compte Apple, sans lien avec Amazon) encore en cours. **Artefacts publiés (non expirés)** : `besoinavocat-store-kit` (~112 Mo) et `besoinavocat-android` (~157 Mo) → le **kit Amazon non signé est prêt** à télécharger depuis l'onglet Actions (run 48652948963). Rien téléchargé ni signé par moi.
**Pour Matt** : télécharger `besoinavocat-store-kit`, copier lui-même le `.pem`, lancer `SIGNER.bat`, resoumettre (étapes B.2–B.9 de `docs/AMAZON-PREUVE-LECTURE-SEULE-2026-12-10.md`) avant **2027-01-04**. **(855)** : variable seulement après portage prouvé.
Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°24 — 2026-12-10 22:45 UTC (lecture seule, Claude)
- **#263 est fusionnée** (par takatakca, 22:06:51 UTC) → main `e617f5d`; puis commit de journal d'un autre agent → main `80a727d` (docs seulement). Chaînes restantes : **#262 `a63b8ad` → #277 `d2cab30`** (+ #285 `9af6b03` brouillon) : fusion d'essai sur main = **0 conflit**; CI verte.
- **Production** : un 503 (« Service Unavailable ») a été vu vers 22:38 UTC sur `portail.besoinavocat.ca/api/health` pendant le redéploiement qui a suivi #263; relu ensuite : **200**, `status ok`, postgres, `publicLine` false, `amazonSandbox` false, FIRST10 10 %. Coupure transitoire, rétablie d'elle-même (aucune action de ma part). Les exécutions Coolify suivantes sur main sont « skipped » (commits sans redéploiement).
- Nouveaux : #286 (brouillon de takatakca, vitrine #243) et #261 (tête `70c102e`) — non touchées.
- Ordre inchangé, un à la fois, oui de Matt PR par PR : **#262 → #277** (+ #285 après publication). Amazon : kit non signé prêt (run 48652948963), Matt signe et resoumet avant 2027-01-04. (855) : variable seulement après port prouvé.
Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°25 — 2026-12-10 23:08 UTC (lecture seule, Claude)
- **Main** = `55dab2e` (commits de journal docs seulement, ChatGPT GPT-6, depuis #263 `e617f5d`). Aucun fichier applicatif modifié.
- **Chaîne vs main** (fusion d'essai, 0 conflit chacune) : #262 `a63b8ad` CI neutre×1+succès×5; #277 `d2cab30` idem; #285 `9af6b03` succès×5; #286 `edd4235` (vitrine, publiée hors brouillon à 22:58) CI en cours (null×1, neutre×1, succès×6). Ordre inchangé : #262 → #277 (+#285, puis #286 selon Matt), oui PR par PR.
- **Échec Coolify signalé** (run `48665908530`, commit `80a727d`, 22:47 UTC) : job `status` succès, job `deploy` en échec à l'étape « Verify the deployed source is current main » avec le message « Main has moved since this run started: refusing stale production deploy ». Cause : garde anti-déploiement périmé — main a avancé (commits de journal) pendant l'exécution. **Pas une panne d'infrastructure ni d'application.** Les exécutions suivantes sur `55dab2e` : success 22:54 et 22:57, plusieurs cancelled/skipped par concurrence, d'autres en file. Rien relancé par moi.
- **Production** : `/api/health` 200, ok, postgres, `publicLine` false, `amazonSandbox` false. Le smoke d'un autre agent a vu des 503 passagers du portail à 22:52 UTC (alerte au journal); le 503 que j'ai vu à 22:38 coïncide avec les redéploiements. À surveiller : 503 répétés pendant chaque redéploiement (coupure courte, pas de bascule sans interruption).
- **Amazon** : kit non signé prêt (run 48652948963, contenu du kit inchangé par les commits docs). Matt : télécharger, copier le `.pem`, `SIGNER.bat`, resoumettre (B.2–B.9) avant 2027-01-04. Rien signé/soumis par moi.
Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°26 — 2026-12-10 23:22 UTC (lecture seule, Claude)
- **Cause du 503 du smoke (diagnostic, rien modifié)** : les 503 coïncident avec les redéploiements Coolify déclenchés par chaque commit sur main, y compris des commits de **journal docs seulement** : déploiements « success » à 22:40–22:45 (`80a727d`), puis 22:54–22:57, 22:57–23:01, 23:00–23:04, 23:04–23:05 (`55dab2e`), avec des exécutions annulées/en échec par la garde « Main has moved… » entre deux. Pendant chaque reconstruction le portail est brièvement indisponible (page Coolify « Service Unavailable ») ; le smoke (6 tentatives) en a vu pendant une fenêtre de redéploiement; le run du smoke `48665416459` s'est terminé **success** à 22:57. Relu à 23:18 : racine du portail 200 (aperçu, données fictives) et `/api/health` 200 ok postgres. Pas de panne persistante, pas de défaut applicatif.
- **Cause de fond** : les pushes de journal par plusieurs agents redéploient la production à répétition. Piste (décision de Matt, non appliquée) : exclure `docs/**` du déclenchement Coolify, ou regrouper les journaux; en attendant, éviter les pushes docs rapprochés sur main.
- Main = `55dab2e`. Chaîne #262 `a63b8ad`, #277 `d2cab30`, #285 `9af6b03`, #286 `edd4235` : 0 conflit; CI verte (#286 maintenant neutre×1+succès×7). Oui de Matt PR par PR, aucune fusion.
- Amazon (kit non signé, run 48652948963; signature/resoumission par Matt avant 2027-01-04) et (855) (`BESOINAVOCAT_MIMT_PUBLIC_NUMBER` après port prouvé) : inchangés, tout en attente de Matt.
Rien fusionné/déployé/signé/soumis/payé par moi; aucun secret; contenu client/DNS/hébergement/WordPress intacts.

## Mise à jour n°27 — 2026-12-11 04:10 UTC (Claude, ordre de Matt 22:00 : fusions vertes sans demande de oui)
- **Fusions depuis n°26** : #285, #287, #286, #289, #292, #290, #291 par d'autres agents/coordinateur; **#294** (SOURCE_COMMIT dans platform/Dockerfile) fusionnée par moi à 22:39 EST selon l'ordre de Matt : main = `9982fbf`.
- **Preuve LIVE du portail (9982fbf) : NON atteinte.** Coolify deploy succès (run 48707507697), smoke succès, « portal finalization proof » déclenché seul (run 48707523528) : job live « did not converge », « HTTP 200; sha=missing; db=postgres; smtp=smtp ». Sauvegarde PostgreSQL : OK au run 48703880506 (00:10:35 UTC, 9,3 Mo); échecs ailleurs = TimeoutError transitoire de l'API Coolify. Piste : « Include Source Commit in Build » (Coolify, application portail), puis une relance unique de la preuve.
- **Vitrine www : NON déployée au SHA de main.** Le one-shot de #291 (run 48702830817) échoue à « Request one-shot Coolify storefront deploy » : `Missing COOLIFY_BESOINAVOCAT_WWW_DEPLOY_WEBHOOK`, `WWW_DEPLOY_URL` vide; aucune demande envoyée. La révision servie n'est donc pas prouvée (une fusion n'est pas un déploiement). Vérification manuelle possible : `curl -s https://besoinavocat.ca/assets/consent-local.js | sha256sum` doit commencer par `00e4a3aae72edcb8` (octets de www/overrides/assets/consent-local.js sur main).
- **#293** (réconciliation de #277, tête `34681f6` après fusion de main) : sans conflit, documentation seulement, prête; #277 seule en conflit. Code courriel inactif sans BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET.
- Amazon : kit non signé (Matt, avant 2027-01-04). (855) : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` après port prouvé, puis redéploiement.
Aucun déploiement, signature, achat, secret ni reset de ma part; contenu client/DNS/hébergement/WordPress intacts.
