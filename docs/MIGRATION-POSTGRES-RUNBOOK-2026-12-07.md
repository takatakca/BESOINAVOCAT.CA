# Migration SQLite → PostgreSQL du portail — fiche de reprise (préparée, non exécutée)

**État au 7 décembre 2026 :** rien n'est exécuté. Cette fiche prépare les étapes qui suivent la PR 250 (issue 249). Elle ne modifie ni code, ni contenu client, ni DNS, ni hébergement. Aucun secret ici : l'URL de connexion ne vit que dans Coolify.

## Conditions avant de commencer (toutes obligatoires)
1. La PR 250 est corrigée par son auteur : `npm ci --omit=dev` dans `platform/Dockerfile`, étape `npm ci` (`working-directory: platform`) dans `platform-checks.yml` et `portal-qa-sweep.yml`, paquet MochaHost vérifié. Constat : commentaire de la PR 250 du 7 décembre 2026.
2. Toute la CI de la PR est verte, et l'ordre de fusion vient de Matt. Un agent ne fusionne pas.
3. Un redéploiement Coolify de `main` démarre : `/api/health` répond `status: ok` et annonce `databaseEngine`.

## Étapes (après fusion)
1. **DATABASE_URL.** Poser la variable dans l'environnement de `besoinavocat-portail` (Coolify, URL interne de `besoinavocat-postgres`, accès interne seulement). Valeur jamais copiée dans le dépôt, un journal ou un courriel.
2. **Instantané cohérent des sources.** Recommandation : copier `platform.sqlite`, `sessions.sqlite` et `intake.sqlite` (dossier `/data`) vers un dossier temporaire pendant une fenêtre sans écriture, et migrer depuis la copie. Les fichiers d'origine ne sont pas touchés.
3. **Essai à blanc.** `node tools/migrate-sqlite-to-postgres.mjs --dossiers … --sessions … --intakes … --database-url "$DATABASE_URL"` sans `--execute` : l'outil lit les sources et dit ce qui serait copié.
4. **Copie.** Même commande avec `--execute`. L'outil recrée ses tables, conserve l'ordre `rowid`, recale la séquence d'identité et rétablit les déclencheurs append-only.
5. **Vérification.** Pour chaque table : nombre de lignes et somme sha256 identiques, source contre cible. Relancer l'outil : la seconde passe doit être identique. Conserver le rapport (comptages et sommes seulement, aucune donnée de client).
6. **Bascule contrôlée.** Redémarrer le portail avec `DATABASE_URL`. Contrôler en direct : `/api/health` donne `databaseEngine: "postgres"`, puis parcours de connexion et lecture d'un dossier de test.
7. **Repli.** Les fichiers SQLite restent intacts 7 jours (décision de la PR 250). Retour arrière : retirer `DATABASE_URL`, redémarrer. Les blobs restent sur disque (`BLOB_DIR`) et ne migrent pas.

## Interdits
- Ne rien supprimer côté SQLite avant la fin des 7 jours et l'accord de Matt.
- Ne pas migrer depuis les fichiers en cours d'écriture sans instantané.
- Ne publier ni sommes liées à des données réelles, ni `.data/`, ni URL de connexion.

## À faire constater au propriétaire
Étapes 1, 2 et 6 touchent la production : geste du propriétaire ou d'un exploitant autorisé, jamais d'un agent sans accès ni ordre.
