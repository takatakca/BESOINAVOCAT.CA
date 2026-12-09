# Bascule PostgreSQL du portail — exécution du 8 décembre 2026 (en cours, NON terminée)

Complète [le runbook du 7 décembre](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md). Ordre de Matt du 8 décembre (16:15 HNE) : instantané, essai à blanc, copie vérifiée, bascule, dans le terminal Coolify du portail; aucun autre déploiement pendant la copie; fichiers SQLite gardés 7 jours. Signé Claude (Claude Code, fil « Bascule PostgreSQL », pour Taktak). Aucun secret ici, aucune donnée de client.

## État vérifié en direct (21:20–21:30 UTC, terminal Coolify, lecture seule)

| Point | Constat |
|---|---|
| Portail | `besoinavocat-portail`, conteneur en marche, Node 24, `tools/migrate-sqlite-to-postgres.mjs` et `pg` présents dans l'image |
| Moteur actuel | SQLite; `DATABASE_URL` **absente** du conteneur et de la liste des variables Coolify |
| Cible | `besoinavocat-postgres` (même environnement Coolify), en marche, PostgreSQL 17.12, base `besoinavocat_production`, **0 table** dans `public` (vide, condition de la répétition remplie). Les répétitions avaient été faites sur PostgreSQL 16 |
| Disque `/data` | 96 Go, 88 Go utilisés, 8,6 Go libres (92 %) — suffisant pour l'instantané (55 Mo), à surveiller |
| File Coolify | un déploiement du portail était en file à 21:21 UTC (poussée de documentation sur `main`), derrière d'autres applications |

## Trois précisions au runbook (trouvées en direct)

1. **Les vrais fichiers ne sont pas ceux du runbook.** Les chemins utilisés par le serveur viennent des variables du conteneur :
   - dossiers : `DATABASE_PATH` = `/data/corpus-2026-10-28-v2/platform.sqlite` (55 Mo + journal WAL de 26 Mo);
   - sessions : `BESOINAVOCAT_SESSION_DB_PATH` = `/data/sessions-portail.sqlite`;
   - demandes : `BESOINAVOCAT_INTAKE_DB_PATH` = `/data/intake.sqlite`.
   `/data/platform.sqlite` (176 Ko, 29 octobre) et `/data/sessions.sqlite` (30 octobre) sont d'anciens fichiers : **ne pas migrer depuis eux**.
2. **Ne jamais copier les fichiers avec `cp`.** Les trois bases sont en mode WAL avec un journal non vide (26 Mo pour les dossiers) : une copie du seul fichier `.sqlite` perdrait les écritures récentes. L'instantané se fait avec l'API de sauvegarde de SQLite (`backup()` de `node:sqlite`), source ouverte en lecture seule.
3. **`DATABASE_URL` ne doit être posée dans Coolify qu'au moment de la bascule.** Le dépôt se déploie tout seul à chaque poussée sur `main` : une variable posée d'avance ferait démarrer le portail sur une base vide au prochain déploiement, avant la copie. Pour l'essai à blanc et la copie, l'URL est lue dans un fichier privé du volume (voir « Geste de Matt »).

## Fait

- **Instantané d'essai** (21:26 UTC) dans `/data/migration-2026-12-08/essai-2126/` (dossier 0700, fichiers 0600), par `backup()` : `integrity_check` = `ok` pour les trois bases; 12 621 lignes au total (sessions : 4 tables, 5 lignes; demandes : 7 tables, 1 ligne; le reste dans les dossiers); aucun nom de table en double entre les trois bases. Les fichiers d'origine n'ont pas été touchés (ouverts en lecture seule). Cet instantané sert à valider la méthode : **un instantané neuf sera pris juste avant la copie réelle**.

## Bloqué — un geste de Matt (ou de qui détient Coolify)

L'agent n'a pas le droit de manipuler un mot de passe : il ne copie pas l'URL de connexion PostgreSQL (elle contient le mot de passe) et ne la saisit dans aucun champ. Tout le reste se fait sans la voir.

**Geste 1 (avant la copie)** — dans Coolify :
1. `besoinavocat-postgres` → General → copier « Postgres URL (internal) ».
2. `besoinavocat-portail` → Terminal, taper : `umask 077; cat > /data/migration-2026-12-08/pg-url` puis Entrée, coller l'URL, Entrée, puis Ctrl+D.

L'agent enchaîne alors : instantané neuf → essai à blanc → copie `--execute` → vérification (lignes et sha256 par table) → seconde passe identique, avec `--database-url "$(cat /data/migration-2026-12-08/pg-url)"` (l'outil n'affiche pas l'URL).

**Geste 2 (bascule)** — dans Coolify : `besoinavocat-portail` → Environment Variables → ajouter `DATABASE_URL` = la même URL (Runtime), enregistrer **sans redéployer**. L'agent vérifie alors qu'aucune écriture n'a eu lieu depuis l'instantané (sinon il recopie), redémarre le portail, contrôle `/api/health` (`databaseEngine: "postgres"`), la connexion et la lecture d'un dossier, puis supprime le fichier `pg-url` avec l'accord de Matt.

## Reste

1. Gestes 1 et 2 ci-dessus, puis étapes 2 à 6 du runbook par l'agent.
2. Repli : retirer `DATABASE_URL`, redémarrer. Fichiers SQLite intacts 7 jours après la bascule vérifiée (aucune suppression sans accord de Matt).
3. Ensuite, dans l'ordre de Matt : publication du résumé du dossier réel (le texte de la session « dossiers et pièces » n'a pas été trouvé dans les notes GitHub ni Drive : à fournir), puis certification passe 2 complète. Rien n'est envoyé à un avocat avant le vert.
4. Mission « Espace avocat » (ordre de 12:57 HNE) : suspendue par l'ordre de 16:15; les fils « Parcours et conformité » (PR 251), Phase 2 (PR 252) et certification (PR 253) en ont livré une grande partie le même jour.

---

# Suite du 9 décembre 2026 (07:00–07:15 UTC) — COPIE REFUSÉE PAR LA VÉRIFICATION, BASCULE NON FAITE

**Verdict : la bascule est arrêtée. Le portail tourne toujours sur SQLite, intact (`/api/health` à 07:15 UTC : `status: ok`, `databaseEngine: "sqlite"`). `DATABASE_URL` n'a pas été posée.**

## Ce qui a été exécuté (terminal Coolify du portail, conteneur du déploiement `40fd530`)

| Étape | Résultat |
|---|---|
| Fichier `/data/migration-2026-12-08/pg-url` (déposé par Matt) | présent, 148 octets, 0600; jamais affiché; connexion PostgreSQL réussie, base `besoinavocat_production` vide (0 table) avant la copie |
| Instantané neuf (07:08 UTC) | `/data/migration-2026-12-08/final-09-0708/` par `backup()`; `integrity_check` ok ×3 |
| Essai à blanc | code 0 — 81 tables, 12 621 lignes (rapport : `essai-a-blanc.txt` dans le même dossier) |
| Copie `--execute` (07:08:58 → 07:09:18 UTC) | **code 1** — « Vérification échouée pour dossiers.documents : 1371/1371 lignes, sha256 différent » (rapport : `copie-1.txt`) |

## Cause établie (lecture seule, comptages seulement)

- Les 1 371 lignes de `documents` sont **toutes présentes et identiques** dans PostgreSQL (comparaison ligne par ligne sans tenir compte de l'ordre : 1 371 / 1 371).
- Seul **l'ordre** diffère : relues par `ORDER BY ctid`, 450 lignes ne sont pas à leur position d'insertion (première divergence à la position 293; la table occupe 82 pages).
- Explication : dans PostgreSQL, `ctid` est l'adresse physique de la ligne, **pas** son rang d'insertion. Quand une ligne ne tient pas dans la page courante, PostgreSQL peut en placer de plus petites, insérées après, dans des pages antérieures où il reste de la place. Les répétitions (petites tables de test tenant sur une page) ne pouvaient pas le montrer.

## Pourquoi ce n'est pas qu'un défaut de l'outil

`platform/lib/db.mjs` (ligne 132) traduit partout `rowid` en `ctid`, en supposant que l'ordre d'insertion est conservé. Cette hypothèse est fausse dès qu'une table dépasse une page avec des lignes de taille variable, et elle le deviendrait aussi après toute mise à jour d'une ligne. Requêtes concernées en production :

- `audit-seal.mjs` : `audit_events ... ORDER BY rowid` — **chaîne du journal scellé**. Un ordre différent ferait échouer la vérification du sceau (journal affiché comme altéré alors qu'il ne l'est pas).
- `store.mjs:127` (`documents ... ORDER BY rowid`), `telephony.mjs:691`, `notifications.mjs:231`, `audit-seal.mjs:54` : ordre de départage.
- `csp-reports.mjs:86`, `login-devices.mjs:46` : `DELETE ... WHERE rowid IN (...)`.

Contourner la vérification (somme insensible à l'ordre) ferait passer la copie mais laisserait ce défaut en production : **ne pas le faire**.

## Correctif proposé (code, à faire et tester avant toute nouvelle tentative)

1. Dans l'adaptateur PostgreSQL : donner à chaque table une colonne d'ordre explicite (identité croissante, par exemple `_rowid BIGINT GENERATED BY DEFAULT AS IDENTITY`), traduire `rowid` vers cette colonne au lieu de `ctid`, et la retirer des lignes renvoyées par `SELECT *`.
2. Dans l'outil de migration : charger dans l'ordre `rowid` en renseignant cette colonne, relire par cette colonne, recaler la séquence.
3. Test de non-régression contre un vrai PostgreSQL avec une table de plusieurs centaines de pages et des lignes de taille variable (le cas réel : 1 371 documents avec texte extrait), plus un test de la chaîne du sceau après copie.
4. Relancer ensuite : instantané neuf → essai à blanc → copie → vérification → seconde passe → bascule.

Non fait dans cette session : pas de Node 24.19+ ni de PostgreSQL local ici (réseau des installations fermé), donc aucun moyen de tester honnêtement un changement de la couche base de données.

## État laissé

- **Production : inchangée**, SQLite, aucun fichier d'origine touché, aucun redémarrage, aucune variable modifiée.
- **PostgreSQL `besoinavocat_production` : copie partielle** — 70 tables créées, chargement arrêté à `documents`; rien des bases sessions et demandes. **NE PAS poser `DATABASE_URL` dans cet état** : le portail démarrerait sur une base incomplète. L'outil recrée ses tables à chaque passe : rien à nettoyer à la main avant la prochaine tentative.
- Sur le volume : `/data/migration-2026-12-08/` (essai-2126, final-09-0708 avec les deux rapports, `pg-url`). `pg-url` contient le mot de passe : à supprimer après la bascule réussie, ou dès maintenant si la reprise tarde (geste ou accord de Matt). `/data` : 82 % (19 Go libres).
- Un déploiement du portail était en file dans Coolify pendant l'opération (poussée de documentation d'un autre fil); il n'a pas interféré avec la copie.

## Reste

1. Correctif de l'ordre (`rowid` → colonne explicite) par une session disposant de Node 24.19+ et de PostgreSQL, PR, CI verte, déploiement.
2. Nouvelle tentative de copie, puis `DATABASE_URL` (geste de Matt : l'agent ne saisit pas de mot de passe), redémarrage, `/api/health` = `postgres`, parcours de connexion et lecture d'un dossier, SQLite gardé 7 jours.
3. Résumé du dossier réel et certification passe 2 : après la bascule, selon l'ordre de Matt.
