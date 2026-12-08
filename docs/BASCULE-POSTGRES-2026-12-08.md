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
