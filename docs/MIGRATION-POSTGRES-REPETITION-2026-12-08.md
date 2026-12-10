# Migration PostgreSQL — répétition locale et gestes restants (8 décembre 2026)

Complète [le runbook du 7 décembre](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md). Ordre du propriétaire : OUI à 100 %. Aucun secret ici, aucune donnée réelle.
> **Mise à jour du 10 décembre :** la bascule a été faite par le fil de Taktak (PR 271 puis 275 fusionnées); `/api/health` annonce `databaseEngine: "postgres"` (relu en direct). Ce fichier reste comme trace de la répétition; la preuve de la bascule est dans [BASCULE-POSTGRES-2026-12-08](BASCULE-POSTGRES-2026-12-08.md).


## Ce qui a été répété (PostgreSQL 16 jetable, hors production, supprimé ensuite)
- `BA_PG_TEST_URL=… node --test platform/test/migrate-sqlite-to-postgres.test.mjs platform/test/db-adapter.test.mjs` : 9/9 réussis contre un vrai PostgreSQL.
- Le portail (`node platform/server.mjs` avec `DATABASE_URL`) démarre sur une base **vide** et répond `/api/health` avec `databaseEngine: "postgres"`.
- Tests portail complets (SQLite) : 635/635.

## Deux précisions à ajouter au runbook
1. **La base cible doit être neuve ou vide** avant l'essai à blanc. Démarrée sur une base contenant déjà des tables d'un autre schéma (restes d'un test), le portail s'arrête avec « there is no unique constraint matching given keys for referenced table "cases" ». `besoinavocat-postgres` vient d'être provisionnée : vérifier qu'elle est vide (`\dt`), sinon la vider **avant**, jamais après la copie.
2. L'outil exige les **trois** fichiers (`--dossiers`, `--sessions`, `--intakes`); un instantané partiel est refusé. Le serveur ne crée `sessions.sqlite` et `intake.sqlite` que lorsque ces services sont configurés : copier ceux qui existent sur le volume `/data`.

## État en production (relu sans cache le 8 décembre)
`/api/health` : `databaseEngine: "sqlite"`. La bascule **n'est pas faite** : `DATABASE_URL` se pose dans Coolify et les fichiers SQLite vivent sur le volume du serveur, deux endroits où ce fil n'a aucun accès. Gestes du propriétaire (ou de qui détient Coolify/vps1) : étapes 1 à 7 du runbook, dans l'ordre; preuve finale `databaseEngine: "postgres"`, SQLite gardé 7 jours, repli = retirer `DATABASE_URL` et redémarrer.
