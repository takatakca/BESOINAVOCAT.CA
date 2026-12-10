# Ordre de fusion recommandé — 12 PR ouvertes contre main ce19c59 (10 décembre 2026)

> **Recommandation seulement. Rien n'est fusionné par cette note. Chaque fusion appartient à Matt.**
> Contenu client BesoinAvocat (`www/content/`, WordPress, DNS, hébergement) : **aucune PR ci-dessous n'y touche** (vérifié par la liste des fichiers de chaque PR). Aucune fusion « à l'identique » n'est concernée ici.

## Règles qui valent pour toutes les PR

1. **Toute fusion dans `main` redéploie.** Le workflow « BesoinAvocat Coolify deploy » s'est exécuté avec succès sur ce19c59, un commit qui ne contient que des docs. Une PR « docs seulement » redéploie donc quand même le portail (sans changement de code). Aucune fusion sans le **oui de Matt**.
2. **#278 : NE PAS FUSIONNER sans Matt** (redéploie).
3. **Conflit systématique : `docs/JOURNAL-AGENTS.md`** (journal en ajout seul). Presque toutes les PR le modifient. Résolution : intégrer `main` dans la branche de la PR et garder **les deux côtés** (aucune ligne d'un autre agent n'est supprimée). Je ne pousse sur aucune branche qui n'est pas la mienne; l'auteur de chaque PR (ou Matt) fait cette intégration.
4. Après chaque fusion : attendre « BesoinAvocat Coolify deploy » = success, puis `/api/health` (databaseEngine `postgres`, status ok) et le test de disponibilité de production, **avant** la fusion suivante. Une fusion à la fois, pour pouvoir identifier la cause d'un recul.
5. Repli PostgreSQL → SQLite : voir `docs/BASCULE-POSTGRES-2026-12-08.md` (retirer `DATABASE_URL` et redémarrer; SQLite gardé 7 jours).

## État vérifié (GitHub, 10 décembre ~12:00 UTC)

« Neutral » = seul contrôle « Cursor Approval Agent » (routeur, sans valeur de test). « Aucun CI » = aucun workflow du dépôt n'a tourné sur la tête de la PR.

| PR | Contenu | Tête | CI | Mergeable | Fichiers hors docs |
|---|---|---|---|---|---|
| #278 | Notes du 10 déc. (PG, PR 262, …) | 18f8fd4 | 5 success | propre | aucun |
| #277 | Courriel du code par produit (avis@besoinavocat.ca, D-060) | 11c14a6 | **`platform` ÉCHEC** | propre vs main | server.mjs, auth-email*.mjs, browser-session.mjs + 3 tests |
| #270 | Audit de reprise NO-GO (brouillon) | b861dc5 | 2 success | conflit docs (journal + 5 docs d'état) | aucun |
| #269 | Audit DocuSign/QuickBooks | 77c1e4f | aucun CI | conflit docs (journal, TASK_QUEUE) | aucun |
| #268 | Audit ligne 855/MIMT | 6fb41e1 | aucun CI | conflit journal | aucun |
| #265 | Amazon : Premium mensuel seulement | 50f1d40 | 11 success | propre | billing-amazon.mjs, mobile/amazon.ts, mobile.yml, 3 tests |
| #264 | Audit mobile (brouillon) | 739eb3a | aucun CI | conflit journal + PROJECT_STATUS | mobile (docs) |
| #263 | Liens de confidentialité EN/ES en mode Amazon | 74976d1 | 7 success | propre | public/app-mode.js + test |
| #262 | Chargement paresseux de `pg` | a63b8ad | 5 success | propre | db.mjs, server.mjs + test |
| #261 | SMTP seulement (retire le repli Resend) | 1ad83ce | aucun CI | conflit journal; **conflit server.mjs avec #277** | notifications.mjs, server.mjs + 10 tests |
| #256 | Finances : TPS/TVQ avant la carte + vérificateur Stripe | 3cfe53e | aucun CI | conflit journal | pricing.mjs, app.js, avocat.js, forfaits.html + test/outil |
| #255 | Bulle d'aide : ne couvre plus les boutons (téléphone) | 4019575 | aucun CI | conflit journal (état « dirty ») | help-bubble.js, index.html + test |

Essai local (worktree, main + PR) : #265, #263, #262 et #277 s'appliquent sans conflit de code, seuls ou ensemble; #261 entre en conflit avec #277 dans `platform/server.mjs` (deux lignes voisines autour de `createNotifications`/`createAuthEmail`); les autres conflits sont le journal.

## Détail et risque par PR

- **#265 — Amazon, Premium mensuel seulement. Risque faible.** Décision écrite de Matt (Premium mensuel seulement, 5 déc.). Vérifié localement : le catalogue offert devient 3 termes (Membre annuel 195,00 $, Membre mensuel 24,70 $, Premium mensuel 63,70 $, essai 14 j, tous sous le plafond 399,99 $); les SKU semestriel/annuel Premium restent décodables pour d'éventuels reçus. Effet de bord : le test mobile n'importe plus `billing-amazon.mjs`, donc plus de dépendance à `pg`; `mobile.yml` ne signe plus rien en CI (kit **non signé** seulement). **Après fusion, le kit du run 47489891318 est périmé** : prendre le nouveau kit de la CI de `main` avant `SIGNER.bat`. À fusionner **avant** les gestes Amazon de la console.
- **#263 — liens de confidentialité EN/ES en mode Amazon. Risque faible.** 4 lignes dans `app-mode.js`; sans elle, les sélecteurs EN/ES de la page légale ne fonctionnent pas dans l'app Amazon. Utile pour la resoumission.
- **#262 — `pg` chargé à la demande. Risque moyen** (touche le démarrage et `db.mjs` alors que la production tourne sur PostgreSQL). CI verte, y compris les tests d'adaptateur. Utile surtout si le portail revient sur MochaHost (Passenger); pas urgente sur Coolify. À fusionner un jour calme, avec contrôle de `/api/health` (`databaseEngine: "postgres"`) juste après.
- **#277 — courriel du code par produit. Risque moyen (chemin de connexion), mais inactif sans `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`.** **CI en échec** : `platform/deploy/passenger.test.cjs` compare `/api/health` à une liste de clés qui ne contient pas la nouvelle clé `codeEmailSender` (écart `+ codeEmailSender: 'identity'`). Reproduit localement après fusion avec main (2 échecs : ce test + un test NUL de migration qui échoue aussi sur main sous Node 22 de ce conteneur, non lié). **Correctif à faire par l'auteur : ajouter `codeEmailSender: 'identity'` à l'attendu du test** puis relancer la CI. Ne pas fusionner en échec. Poser le secret et configurer le crochet côté identité TAKATAK = gestes séparés de Matt.
- **#261 — SMTP seulement. Risque moyen.** Retire le repli Resend. La production déclare déjà `emailTransport: "smtp"` (vérifié en direct), donc l'effet attendu est nul, mais **aucun CI n'a tourné sur la tête** : relancer la CI avant. Conflit de code avec #277 : fusionner **#261 d'abord**, puis #277 (qui devra reprendre la ligne `createNotifications` de #261), ou l'inverse en résolvant à la main; ne pas laisser un agent « résoudre » sans test.
- **#256 — finances/prix. Risque moyen à élevé (affichage de prix et taxes).** Touche `pricing.mjs` (source des prix web), `app.js`, `avocat.js`, `forfaits.html`. Aucun CI. Matt doit relire les montants affichés; contrôler que `amazonCatalog()` reste à 195,00 / 24,70 / 63,70 $ (le test `billing-amazon` le détecte).
- **#255 — bulle d'aide. Risque faible** (interface). Branche « dirty » (journal) et aucun CI : à rebaser par l'auteur.
- **#278, #268, #269 — docs. Risque nul pour le code, mais redéploient.** #278 NE PAS FUSIONNER sans Matt. #268 et #269 : conflit journal à résoudre; leur contenu (audits 855, DocuSign/QuickBooks) est à lire par Matt avant de devenir « vérité » du dépôt.
- **#270 et #264 — brouillons d'audit.** Ne pas fusionner tant qu'ils sont brouillons; #270 se conclut « NO-GO » et réécrit cinq documents d'état (conflits sur chacun) : à traiter par son auteur.
- **Hors PR : commit `ddf2a72` (ma branche `claude/gifted-franklin-dm8mk4`, étape `npm ci --prefix ../platform` dans `mobile.yml`).** Devient **inutile** si #265 est fusionnée (le test mobile n'importe plus `pg`). Recommandation : **ne pas le fusionner**.

## Ordre recommandé (un oui de Matt par ligne)

1. **#265**, puis **#263** : prérequis Amazon, CI verte, code limité. Attendre le déploiement et la CI de `main`; le nouveau kit non signé sort de cette CI.
2. **#262** : après un contrôle de `/api/health`.
3. **#255** (après rebase et CI), puis **#261** (après CI), puis **#277** (après correction du test `passenger.test.cjs` et rebase sur #261).
4. **#256** : après relecture des prix par Matt.
5. Docs : **#278**, puis **#268** et **#269** (après relecture), une à la fois, en résolvant le journal en gardant les deux côtés.
6. **#270** et **#264** : ne pas fusionner avant sortie du brouillon.

Signé : Claude (Claude Code, fil « Portal go-live steps »), 2026-12-10. Aucun secret dans cette note.
