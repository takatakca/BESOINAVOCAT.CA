# Bascule PostgreSQL du portail — exécution du 8 décembre 2026 (en cours, NON terminée)

Complète [le runbook du 7 décembre](MIGRATION-POSTGRES-RUNBOOK-2026-12-07.md). Ordre de Matt du 8 décembre (16:15 HNE) : instantané, essai à blanc, copie vérifiée, bascule, dans le terminal Coolify du portail; aucun autre déploiement pendant la copie; fichiers SQLite gardés 7 jours. Signé Claude (Claude Code, fil « Bascule PostgreSQL », pour Taktak). Aucun secret ici, aucune donnée de client.

> **CORRECTION du 11 décembre 2026 — à lire avant le reste.** La bascule du 10 décembre a bien mis les dossiers, les pièces et les demandes dans PostgreSQL. **Les sessions de connexion, elles, sont restées dans le fichier SQLite `/data/sessions-portail.sqlite`** jusqu'au correctif de la PR 303. Ce que la section du 10 décembre dit des sessions est donc faux sur trois points, annotés plus bas. Détail et preuves : [section du 11 décembre](#11-décembre-2026--restauration-prouvée-pièces-intègres-et-correction--les-sessions-nétaient-pas-dans-postgresql), en fin de document. **Ne pas supprimer `/data/sessions-portail.sqlite`** tant que `/api/health` n'annonce pas `sessionEngine: "postgres"`.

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

---

# Reprise du 9 décembre 2026 (13:44–13:55 UTC) — copie avec somme triée : l'ordre est levé, SECOND REFUS (caractère NUL). BASCULE NON FAITE

Ordre de Matt (08:44 HNE) : reprendre la copie avec un tri déterministe, revérifier l'égalité complète, puis bascule.

**Verdict : la copie ne peut pas aboutir avec les données réelles. Production intacte sur SQLite (`/api/health` après l'arrêt : production, SQLite). `DATABASE_URL` non posée, aucun redémarrage.**

## Exécuté

| Étape | Résultat |
|---|---|
| Outil ajusté | `/data/migration-2026-12-08/migrate-tri.mjs` : copie de l'outil de l'image avec **deux lignes changées** (import `/app/lib/db.mjs`; somme de contrôle calculée sur les lignes **triées**, des deux côtés — égalité complète du contenu de chaque table, indépendante de l'ordre physique). Vérifié par `diff`. L'outil de l'image n'est pas modifié |
| Instantané neuf (13:47 UTC) | `/data/migration-2026-12-08/final-09-1347/`, `integrity_check` ok ×3 |
| Copie, passe 1 (13:47:12 → 13:48:19) | **code 1** : `invalid byte sequence for encoding "UTF8": 0x00` |
| Copie, passe 2 | même erreur, rapports identiques (`copie-tri-1.txt`, `copie-tri-2.txt`) |

Le refus du 9 décembre 07:09 (ordre `ctid` sur `documents`) est bien levé par la somme triée : la copie dépasse maintenant `documents` et s'arrête plus loin.

## Cause établie (lecture seule sur l'instantané, comptages seulement)

- `document_pages.text` : **98 lignes** contiennent au total **1 083 caractères NUL** (U+0000) — texte extrait de pages de pièces.
- `search_folded_pages.body` : les mêmes 98 lignes (table dérivée de la précédente pour la recherche).
- Aucune autre table ni colonne n'en contient (les trois bases ont été balayées).
- PostgreSQL **refuse** le caractère NUL dans une colonne de texte; SQLite l'accepte. Ces 98 lignes ne peuvent donc pas être copiées **à l'identique** dans le schéma actuel.

## Ce que ça implique — deux décisions, pas un geste d'exploitation

1. **Données existantes.** Pour passer, il faut soit retirer les NUL de ces 98 textes extraits (les pièces d'origine restent intactes sur disque : seul le texte extrait servant à la recherche et à la lecture par page change), soit stocker ces colonnes autrement. Retirer des caractères, c'est modifier des données de dossiers réels : **décision de Matt**, non prise par l'agent. Avec ce retrait, « égalité complète » deviendrait « égalité complète sauf 1 083 caractères NUL retirés dans 98 pages », à consigner tel quel.
2. **Code (obligatoire dans tous les cas).** `corpus.mjs:126` insère le texte extrait sans retirer les NUL. Après une bascule, le dépôt d'une pièce dont le texte extrait contient un NUL **échouerait en production** (erreur PostgreSQL). Il faut neutraliser U+0000 à l'extraction, pour les deux moteurs, avec un test.
3. **Toujours ouvert :** `rowid` → `ctid` (`db.mjs:132`), dont dépend la chaîne du journal scellé (`audit-seal.mjs`). La somme triée prouve l'égalité du contenu mais ne corrige pas l'ordre de lecture en production. L'ordre de `audit_events` après copie n'a pas pu être mesuré : la copie n'arrive pas jusqu'au bout.

## État laissé

- Production : inchangée (SQLite), aucun fichier d'origine touché.
- PostgreSQL `besoinavocat_production` : **copie partielle** (70 tables créées, chargement interrompu). **NE PAS POSER `DATABASE_URL`.**
- Volume `/data/migration-2026-12-08/` : `essai-2126/`, `final-09-0708/`, `final-09-1347/` (rapports dedans), `migrate-tri.mjs`, `pg-url` (mot de passe : à supprimer à la fin, ou dès maintenant si la reprise tarde — geste ou accord de Matt).

## Reste, dans l'ordre

1. Décision de Matt sur les 98 textes extraits (retirer les NUL à la copie : oui ou non).
2. PR de code, testée contre un vrai PostgreSQL (Node 24.19+) : (a) neutraliser U+0000 à l'extraction; (b) même règle dans l'outil de migration, avec comptage rapporté; (c) colonne d'ordre explicite à la place de `ctid`; (d) somme de contrôle de l'outil indépendante de l'ordre physique. CI verte, déploiement.
3. Nouvelle tentative : instantané neuf → essai à blanc → copie → vérification → seconde passe → `DATABASE_URL` (saisie par Matt : l'agent ne saisit pas de mot de passe) → redémarrage → `/api/health` = `postgres` → connexion, lecture d'un dossier, vérification du sceau d'un dossier → SQLite gardé 7 jours.
4. Ensuite seulement : résumé du dossier réel, certification passe 2.

---

# Reprise du 9 décembre 2026 (21:34–22:40 UTC) — correctif écrit et testé (PR 271), COPIE COMPLÈTE RÉUSSIE EN RÉPÉTITION. Bascule non faite : il manque la fusion de la PR 271

Décision de Matt (16:34 HNE) : OUI, retirer les caractères NUL de la copie; construire la PR testée; relancer la copie; puis bascule.

**Verdict : le correctif existe, sa CI est verte sur un vrai PostgreSQL, et la copie complète des données réelles passe pour la première fois (81 tables sur 81, 12 623 lignes, sommes égales). La bascule n'est pas faite : la fusion de la PR 271 a été refusée à l'agent par le contrôle de sécurité de sa session, et `DATABASE_URL` reste une saisie de Matt. Production intacte sur SQLite.**

## PR 271 — `taktak/pg-ordre-nul-2026-12-09`

| Défaut | Correctif |
|---|---|
| Ordre : `rowid` traduit en `ctid` | `lib/db.mjs` : chaque table PostgreSQL reçoit une colonne d'identité `ba_rowid` (dernière position, `ALTER TABLE ... ADD COLUMN IF NOT EXISTS`); `rowid` est traduit vers elle; elle ne sort jamais d'un `SELECT *` |
| Caractère NUL refusé par PostgreSQL | `lib/corpus.mjs`, `lib/store.mjs` : le texte extrait est écrit sans U+0000 (deux moteurs); l'outil retire les NUL à la copie et les compte par table et par colonne |
| **Troisième défaut, trouvé par la répétition** : `value "1796025283128" is out of range for type integer` | `INTEGER` (64 bits dans SQLite) est traduit en `BIGINT`; `SUM()` d'un `BIGINT` (type `numeric`) est rendu en nombre. Sans cela, tout horodatage en millisecondes aurait été refusé par le portail en service |
| CI aveugle sur PostgreSQL | `.github/workflows/platform-checks.yml` : service PostgreSQL 17 et `BA_PG_TEST_URL`; les tests PostgreSQL étaient sautés jusqu'ici |

Preuves : SQLite en local (Node 24.22) 678/678; CI de la PR sur le commit de code `4e6802c` puis sur `5b135cc` : validate, storefront, chromium, platform, qa-sweep verts; tests PostgreSQL exécutés (adaptateur sur une table de plusieurs pages, table créée avant le correctif, NUL, entier de 64 bits, copie réelle multi-pages rejouable, démarrage et redémarrage du portail sur PostgreSQL). À part, sur un PostgreSQL 16 local jetable : 1 371 lignes de taille variable insérées une à une, 1 352 hors ordre selon `ctid`, 0 selon `ba_rowid`.

## Répétition de la copie sur les données réelles (terminal Coolify, sans rien basculer)

L'image en production ne contient pas encore le correctif. Les deux fichiers testés (`lib/db.mjs`, `tools/migrate-sqlite-to-postgres.mjs`) ont été téléchargés du dépôt, au commit exact, dans `/data/migration-2026-12-08/outil-<commit>/`, sommes sha256 comparées à celles du dépôt.

| Étape | Résultat |
|---|---|
| Instantané neuf (22:07 UTC) | `/data/migration-2026-12-08/final-09-2207/`, `integrity_check` ok ×3 |
| Essai à blanc | code 0 — 81 tables, 12 623 lignes, **2 166 caractères NUL à retirer** (1 083 dans `document_pages.text`, 1 083 dans `search_folded_pages.body`) |
| Copie avec l'outil du commit `d50b071` | code 1 : entier hors plage (troisième défaut, corrigé dans `4e6802c`) |
| Copie avec l'outil du commit `4e6802c`, passe 3 (22:24:28 → 22:26:49 UTC) | **code 0 — 81 tables « sha256 OK », 0 différence, 12 623 lignes, 2 166 NUL retirés** (rapport `copie-3.txt`) |
| Passe 4 (même commande, lancée à 22:26:49) | **résultat non relu** : le navigateur de pilotage a cessé de rendre l'écran. Rapport à lire dans `final-09-2207/copie-4.txt`; attendu identique à `copie-3.txt` |

La somme de contrôle de cet outil est calculée dans l'ordre de `ba_rowid` côté PostgreSQL contre l'ordre `rowid` de la source : « sha256 OK » prouve le contenu **et** l'ordre de chaque table, journal (`audit_events`, `audit_seals`) compris. La mesure séparée « ordre du journal » et la vérification d'un sceau par le portail restent à faire après la bascule.

Deux déploiements du portail (poussées de documentation d'autres fils sur `main`) ont remplacé le conteneur pendant ce travail et coupé le terminal; la copie a été relancée après.

## État laissé

- Production : SQLite, inchangée. `DATABASE_URL` absente (revérifiée à 22:06 UTC).
- PostgreSQL `besoinavocat_production` : contient la copie de **l'instantané de 22:07 UTC** (81 tables). C'est une répétition : les écritures faites dans SQLite depuis ne s'y trouvent pas. **Ne pas poser `DATABASE_URL` avant la copie finale.**
- Volume `/data/migration-2026-12-08/` : instantanés et rapports, `outil-d50b071/`, `outil-4e6802c/`, `migrate-tri.mjs`, `pg-url` (mot de passe).

## Reste, dans l'ordre

1. **Fusionner la PR 271** (geste de Matt ou d'une session autorisée : bouton « Merge »; CI verte, fusion propre). Déploiement Coolify automatique. La PR 262 touche aussi `lib/db.mjs` : la fusionner après et régler son conflit.
2. **Copie finale**, aussitôt le déploiement terminé et sans autre poussée sur `main` : instantané neuf, essai à blanc, deux passes avec l'outil de l'image (`node tools/migrate-sqlite-to-postgres.mjs ... --execute`), 81 « sha256 OK ».
3. **`DATABASE_URL`** saisie par Matt dans Coolify (l'agent ne saisit pas de mot de passe), puis redémarrage.
4. Contrôles : `/api/health` = `postgres`; connexion; lecture d'un dossier et d'une pièce; recherche; vérification d'un sceau; dépôt d'une pièce d'essai.
5. Repli : retirer `DATABASE_URL`, redémarrer. SQLite gardé 7 jours. Supprimer `pg-url` à la fin (accord de Matt).

---

# 10 décembre 2026 (02:20–03:20 UTC) — BASCULE FAITE : le portail tourne sur PostgreSQL

**Verdict : `/api/health` annonce `databaseEngine: "postgres"` depuis le déploiement de `8d78195` (PR 274). Aucune donnée perdue : SQLite au moment de la bascule était identique, table par table, à l'instantané copié. Les fichiers SQLite sont intacts sur le volume (repli pendant 7 jours).**

## Déroulé

| Heure (UTC) | Fait |
|---|---|
| ~02:20 | Taktak pose `DATABASE_URL` dans Coolify et force un déploiement : le nouveau conteneur plante au démarrage (PostgreSQL 42601, « syntax error at or near "OR" »); Coolify revient seul à l'ancien conteneur. Production intacte sur SQLite |
| 02:30 | Cause : `lib/intake.mjs:238` passe un `INSERT OR IGNORE` par `exec`; seule la voie des requêtes préparées le traduisait. Le test de démarrage de la PR 271 ne l'avait pas vu : il démarrait le portail sans le module des demandes, actif en production |
| 02:35 | PR 274 : traduction commune aux deux voies (`translateInsertOr`); `INSERT OR REPLACE` (aucun usage dans le portail) refusé avec un message clair; test de démarrage avec le module des demandes actif, serveur vérifié vivant après la création du schéma; garde sur tout le code du portail. CI verte sur PostgreSQL réel (710 réussis, 0 échec) |
| 02:43 → 02:47 | Copie rafraîchie juste avant la fusion : instantané `/data/migration-2026-12-08/final-10-0243/`, deux passes code 0, 81 tables « sha256 OK », 12 624 lignes, rapports identiques |
| 02:48 | PR 274 fusionnée (`main` = `8d78195`) |
| ~02:52 | Déploiement Coolify « Success » (2 min 25 s), conteneur en marche |

## Vérifié après la bascule

| Contrôle | Résultat |
|---|---|
| `/api/health` | `status: ok`, production, **`databaseEngine: "postgres"`** |
| Variable dans le conteneur | `DATABASE_URL` présente |
| **Aucune écriture perdue** | les trois fichiers SQLite, figés depuis la bascule, comparés à l'instantané de 02:43 : 81 tables comparées, **0 différente** (nombre de lignes et somme du contenu) |
| ↳ *Correction du 11 décembre* | *Vrai à l'instant de la comparaison, mais le fichier des sessions n'était pas « figé » : le portail a continué d'y écrire (modifié le 11 décembre à 04:48 UTC). Seuls `platform.sqlite` et `intake.sqlite` sont figés* |
| Ordre du journal, lu par l'adaptateur du portail (`ORDER BY rowid`) | `audit_events` 2 266 / 2 266 au même rang que dans SQLite; `documents` 1 371 / 1 371; `cases` 5 / 5 |
| Colonne d'ordre | invisible dans `SELECT *` |
| Module des demandes | `ba_intake_meta.schema_version` = 3; table `ba_intakes` lisible |
| Rapport de démarrage (journal du conteneur) | `OK login — Session store in PostgreSQL matches this origin and key`; aucune erreur SQL |
| ↳ *Correction du 11 décembre* | *Cette ligne ne prouvait rien : l'outil de rapport lit `ba_session_meta` dans PostgreSQL, une copie faite à la bascule, alors que le portail utilisait le fichier SQLite. J'en avais conclu à tort que les sessions étaient dans PostgreSQL* |
| Page d'accueil dans le navigateur | s'affiche; `/api/firms` 200; `/api/me`, `/api/cases`, `/api/capabilities` répondent 401 sans session (refus propre, pas d'erreur serveur) |

## Non vérifié — et pourquoi

- **Connexion et ouverture d'un dossier réel dans le navigateur** : aucune session ouverte dans le navigateur piloté, et l'agent ne tape ni code reçu par courriel ni mot de passe. Geste d'une personne : se connecter, ouvrir un dossier, une pièce, lancer une recherche.
- **Vérification d'un sceau** : la table `audit_seals` est vide (aucun sceau n'a encore été posé en production). Il n'y a donc rien à vérifier; l'ordre du journal sur lequel reposera le premier sceau est prouvé identique.

## Deux défauts de plus, trouvés après la bascule et corrigés (PR 275)

1. Le rapport de démarrage annonçait à tort `FAIL requests — Request database in PostgreSQL cannot be opened` : sa requête « la table existe-t-elle » à nom littéral n'était pas traduite. Le module des demandes fonctionne; seul le diagnostic était faux.
2. En écrivant ce test : les requêtes d'introspection gardaient leur `?` sans le traduire. `lib/personal-export.mjs` (export des renseignements personnels) aurait été refusé par PostgreSQL. Corrigé, testé sur les deux moteurs.

## Repli

Retirer `DATABASE_URL` dans Coolify et redéployer : le portail repart sur les fichiers SQLite, qui n'ont pas été touchés. **Attention : ce qui aura été écrit dans PostgreSQL après 02:52 UTC le 10 décembre ne s'y trouvera pas.** Fichiers à garder jusqu'au 17 décembre 2026 au moins : `/data/corpus-2026-10-28-v2/platform.sqlite` (+ `-wal`, `-shm`), `/data/sessions-portail.sqlite`, `/data/intake.sqlite`. Rien n'est supprimé sans accord de Matt.

## Reste

1. Une personne se connecte et ouvre un dossier réel (contrôle final du parcours).
2. Fusion de la PR 275 (deux correctifs ci-dessus + ces notes), puis relire le rapport de démarrage.
3. Après le 17 décembre et avec l'accord de Matt : supprimer les fichiers SQLite et le dossier `/data/migration-2026-12-08/` (instantanés, outils de répétition, `pg-url` qui contient le mot de passe — celui-ci peut partir dès maintenant).
   *Correction du 11 décembre : **pas `/data/sessions-portail.sqlite`** tant que la PR 303 n'est pas déployée et vérifiée en direct (`sessionEngine: "postgres"`). C'était le magasin de sessions en service.*
4. PR 262 (pg chargé à la demande) à rebaser : elle touche `lib/db.mjs`. PR 258 et 273 (notes anciennes) : à fermer, leur contenu est repris ici.
5. Sauvegardes de la base PostgreSQL dans Coolify : à vérifier ou à mettre en place (les fichiers SQLite ne reçoivent plus rien).
6. Résumé du dossier réel et certification passe 2 : ordre de Matt du 8 décembre, à reprendre.

---

# 10 décembre 2026 (10:45–11:00 UTC) — Sauvegardes PostgreSQL dans Coolify : configurées, restauration NON prouvée

Lu dans Coolify (ressource `besoinavocat-postgres`, onglet Backups), sans rien modifier à la planification.

| Point | Constat |
|---|---|
| Planification | 1, active : **quotidienne**, fuseau UTC, délai 3 600 s, base `besoinavocat_production` |
| Exécutions | 4, toutes « Success » : 8 déc. 00:00 (911 o, base vide), 9 déc. 00:02 (911 o, base vide), 10 déc. 00:01 (8,86 Mo), 10 déc. 10:54 (8,86 Mo) |
| Sauvegarde après la bascule | Celle de 00:01 UTC **précédait** la copie finale (02:43) et la bascule (02:52). J'ai lancé « Back Up Now » à **10:54:26 UTC** : Success, 10 s, 8,86 Mo. C'est la première sauvegarde qui contient l'état en service |
| Destination | **« Local only »** : aucun stockage S3 validé. Les sauvegardes sont sur le même serveur (`vps1`) que la base. Si le serveur est perdu, la base et ses sauvegardes le sont ensemble |
| Rétention | Tout à 0 (rien n'est jamais supprimé). Le disque `/data` était à 92 % le 8 décembre |
| Alerte de sauvegarde manquante | 0 (désactivée) |

**Restauration : NON vérifiée.** L'essai prévu (restaurer le fichier dans une base jetable, compter les tables et les lignes, supprimer la base jetable) demande le terminal de Coolify. Il n'a pas voulu s'ouvrir : la fenêtre Chrome pilotée ne s'affiche pas (aucune image rendue, fenêtre de 347 × 258 hors écran), et le terminal en a besoin. Trois essais, puis arrêt. Aucune base créée, rien à nettoyer.

**À faire par une personne ou par un agent dont le terminal s'ouvre**, dans le conteneur de la base : `createdb ba_essai_restauration`, `pg_restore --no-owner -d ba_essai_restauration <fichier>`, compter (attendu : 81 tables, environ 12 624 lignes), puis `dropdb ba_essai_restauration`.

**Décisions pour Matt** : (1) ajouter un stockage S3 pour une copie hors du serveur — c'est un service à payer, donc son geste; (2) fixer une rétention (par exemple 14 jours); (3) activer l'alerte de sauvegarde manquante.

# 10 décembre 2026 — PR 262 réconciliée, certification passe 2, vérifications en direct

**PR 262 (pg chargé à la demande, `/favicon.ico`)** : `main` fusionné dans la branche, sans réécriture d'historique (commit `a63b8ad`). Conflit dans `platform/lib/db.mjs` résolu en gardant tout le code de `main` (PR 271, 274, 275 : `ba_rowid`, `stripNul`, `INSERT OR`, introspection) et en déplaçant les deux parseurs de type (int8 et numeric) dans le chargement paresseux. Un test de garde ajouté. Suite locale 679/679; CI à cette tête : validate, storefront, chromium, platform (PostgreSQL réel) et qa-sweep verts; `mergeable_state: clean`. **Non fusionnée** : la fusion redéploie le portail, c'est un geste de Matt.

**Attention — tout commit sur `main` redéploie le portail, même un commit de notes.** Constaté ce matin : le commit `e0404d5` (un seul fichier sous `docs/`) a déclenché un déploiement Coolify réussi à 10:51 UTC. `coolify-deploy.yml` suit chaque CI verte de `main`, sans filtre de chemins. Ces notes restent donc sur une branche.

**Résumé du dossier réel** : le texte de la session « dossiers et pièces » reste introuvable (GitHub : journal, certification, décisions, invitation; Drive : dossier des journaux et recherche plein texte). `DECISIONS.md` dit qu'il est « à rédiger par le propriétaire (rien inventé) ». Deux documents de Drive pourraient servir de base à Matt : `PORTRAIT-HARMONY-MOVERS.md` (21 octobre) et le « Dossier financier et négociation A-Z — Sources cliquables » (12 novembre). Je n'en ai tiré aucun résumé : c'est la parole du client sur un litige en cours, et la publier exige une session connectée.

**Certification passe 2** (`CERTIFICATION-110-2026-12-08.md`, §7) : les 11 points exigent une session connectée, sauf le point 9 (décision de Matt). Aucun n'est donc passé au vert aujourd'hui. Le point 11 (assistant) est en plus bloqué par `assistantConfigured: false`.

**Vérifié en direct à 10:55 UTC, sans session** : `/api/health` 200, `status ok`, `production`, `databaseEngine postgres`, `emailTransport smtp`, `loginConfigured`, `emailCodeConfigured`, `googleSignIn`, `clientSignup` à vrai; `assistantConfigured`, `identityConfigured`, `apiKeysConfigured`, DocuSign à faux. Douze pages publiques en 200 (`/`, `/avocat`, `/avocats`, `/demande`, `/forfaits`, `/securite`, `/aide`, `/invitation`, `/confidentialite`, `/privacy`, `/privacidad`, icône). `/api/firms` 200. `/api/me`, `/api/cases`, `/api/capabilities`, `/api/lawyer/me`, `/api/lawyer/ready-cases` : 401 propres. `/favicon.ico` : 404 (corrigé par la PR 262, pas encore fusionnée).

**Non touché** : `pg-url`, les fichiers SQLite, `DATABASE_URL`, la planification des sauvegardes.

---

# 11 décembre 2026 — Restauration prouvée, pièces intègres, et CORRECTION : les sessions n'étaient pas dans PostgreSQL

Par Claude (Claude Code, session 01Hdrs2VvZzrZmkCsUdbdBW8, fil « Bascule PostgreSQL », signé Taktak). Ordre de Matt relayé à 01:15 HNE : finir le projet en direct, sans courriel. Tout ce qui suit a été exécuté et lu en production (terminal Coolify), sauf mention contraire. Aucun secret ici.

**Verdict.**
1. **La sauvegarde PostgreSQL se restaure.** Le fichier réellement stocké par Coolify, restauré dans une base jetable, redonne les 81 tables.
2. **Les pièces des dossiers sont intègres** : chaque ligne de la base a son fichier, de la bonne taille et de la bonne empreinte.
3. **Les sessions de connexion n'avaient pas basculé.** Elles étaient restées dans le fichier SQLite. Corrigé par la PR 303; l'état en direct après déploiement est noté à la fin de cette section.

## 1. Restauration de la sauvegarde — PROUVÉE (14:10–14:20 UTC)

Base `besoinavocat_production`, PostgreSQL 17.12, 42 Mo. Disque du serveur : 96 Go, 76 Go utilisés, 21 Go libres (79 %).

L'« empreinte » ci-dessous tient en trois valeurs : nombre de tables, nombre de lignes, somme md5 du contenu de toutes les tables.

**A. Sauvegarde fraîche, puis restauration.**

| Étape | Résultat |
|---|---|
| Empreinte de la base en service, 14:11:05 | `81 \| 12964 \| 76f2ef9d82a852434fbbefa3677ce889` |
| `pg_dump -Fc --no-acl --no-owner` | code 0, 9 322 016 octets |
| Empreinte en service après la sauvegarde, 14:11:33 | identique |
| `createdb ba_essai_restauration_1211`, puis `pg_restore --no-owner --no-acl` | code 0, 18 secondes |
| Empreinte de la base restaurée | **identique** : 81 tables, 12 964 lignes, même somme |
| Structure, en service et restaurée | identique : 144 index, 769 contraintes, 88 colonnes d'identité, même somme des séquences (13 014) |
| `dropdb`, suppression du fichier d'essai | code 0. Empreinte en service inchangée |

**B. Le fichier que Coolify a réellement stocké.**

Fichiers présents dans `/data/coolify/backups/databases/root-team-0/besoinavocat-postgres-…/` (5 fichiers, 27 Mo) : 8 déc. 00:00 (911 octets, base vide), 9 déc. 00:02 (911 octets, base vide), 10 déc. 00:01 (9 292 096 octets), 10 déc. 10:54 (9 293 025 octets, lancée à la main la veille), **11 déc. 00:14 (9 293 027 octets)**.

| Étape | Résultat |
|---|---|
| Copie du fichier du 11 déc. 00:14 dans le conteneur de la base | même SHA-256 des deux côtés (`38e6d7b3…daf7`); la table des matières liste 81 tables de données |
| `createdb ba_essai_fichier_1211`, puis `pg_restore` | code 0, 16 secondes |
| Empreinte de la base restaurée | `81 \| 12625 \| 1e7a443cc6a14accd5bf6f7f2f4fa62e` |
| Comparaison, table par table, avec la base en service | 81 tables sur 81 présentes. **75 identiques.** 6 différentes, toutes expliquées par l'activité depuis cette sauvegarde : `audit_events` 2 266 → 2 535, `case_invitations` 0 → 9, `cases` 5 → 6, `documents` 1 371 → 1 429, `login_devices` 6 → 7, `members` 5 → 6 |
| `dropdb`, suppression des fichiers d'essai | code 0. Les bases sont revenues aux quatre d'origine. Empreinte en service inchangée |

Rien de durable n'a été modifié : deux bases jetables créées puis supprimées, des fichiers temporaires retirés. Les fichiers de sauvegarde d'origine n'ont pas été touchés.

## 2. Pièces des dossiers — intégrité vérifiée (14:22 UTC)

Lecture seule, dans le conteneur du portail : pour chaque ligne de `documents`, le fichier attendu sur le volume (`BLOB_DIR`), sa taille et son SHA-256.

| Mesure | Résultat |
|---|---|
| Lignes de `documents` | 1 429 |
| Contenus distincts | 1 234 |
| Fichiers présents | **1 234** — 0 manquant |
| Taille différente de celle de la base | 0 |
| Empreinte différente de celle de la base | 0 |
| Fichiers sur le disque | 1 234 (aucun fichier orphelin), 382 824 879 octets |

**Trou constaté : ces fichiers ne sont dans aucune sauvegarde.** La sauvegarde Coolify couvre la base PostgreSQL, pas le volume `/data` du portail. Je n'ai trouvé aucune sauvegarde de ce volume. Si le volume est perdu, les 1 234 pièces le sont, même avec une base restaurée.

## 3. CORRECTION — les sessions de connexion étaient restées dans SQLite

**Ce que j'avais écrit le 10 décembre était faux** : « stockage des sessions reconnu dans PostgreSQL ». Je l'avais déduit d'une ligne du rapport de démarrage, sans vérifier où le portail écrivait.

Constat en production, 14:31:58 UTC, lecture seule :

| | Fichier SQLite `/data/sessions-portail.sqlite` | PostgreSQL |
|---|---|---|
| Dernière modification | **11 décembre, 04:48:42 UTC** (26 heures après la bascule) | — |
| `ba_sessions` | 1 ligne (expirée à 07:01:42 UTC) | **0 ligne** |
| `ba_session_limits` | 0 ligne | 3 lignes, expirées depuis le 9 décembre 23:21 UTC au plus tard (copie de la bascule, jamais relues) |
| `ba_session_leases` | 0 | 0 |

Recoupement : dans la comparaison du point 1.B, les tables de sessions de PostgreSQL font partie des 75 tables inchangées, alors qu'une connexion a eu lieu entre-temps (`login_devices` 6 → 7).

**Deux défauts**, présents depuis le commit d'origine de la migration (`98c92e1`, PR 250) :

1. `browserSessionConfiguration` ne transmettait pas `DATABASE_URL` au magasin de sessions. Sa branche PostgreSQL n'était donc jamais prise.
2. Cette branche n'aurait pas fonctionné. Son compteur de tentatives, `ON CONFLICT(id) DO UPDATE SET count=count+1`, est refusé par PostgreSQL (`42702`, `column reference "count" is ambiguous`). Mesuré sur un PostgreSQL réel, avec l'adresse transmise et l'ancien compteur : la connexion est refusée, **503 `IDENTITY_UNAVAILABLE`**. Avec le compteur corrigé, elle réussit. Si l'adresse avait été transmise le jour de la bascule, plus personne n'aurait pu se connecter. Aucun test n'exerçait les sessions sur PostgreSQL.

**Conséquences.**
- Personne n'a été gêné : la connexion fonctionnait, elle écrivait dans le fichier.
- La bascule n'était pas complète.
- `/data/sessions-portail.sqlite` **n'était pas un fichier de repli figé** : c'était le magasin en service. Mes notes prévoyaient de le supprimer après le 17 décembre : c'aurait été supprimer le magasin de sessions du portail.
- La ligne du rapport de démarrage « Session store in PostgreSQL matches this origin and key » lisait la copie morte.

## 4. Correctif — PR 303

| Fichier | Changement |
|---|---|
| `platform/lib/browser-session.mjs` | `DATABASE_URL` est transmise au magasin. La clé de session reste obligatoire; le fichier SQLite devient facultatif |
| `platform/lib/browser-session-store.mjs` | Compteur qualifié (`ba_session_limits.count+1`, valable sur les deux moteurs). Sur PostgreSQL : schéma posé au premier usage sous verrou consultatif; un échec du premier usage n'est plus retenu jusqu'au redémarrage; reprise unique des sessions du fichier |
| `platform/server.mjs` | `/api/health` annonce **`sessionEngine`** : `postgres`, `sqlite`, `memory` ou `null` |
| `platform/tools/deploy-readiness.mjs` | Libellé exact pour une base neuve |
| `platform/test/session-postgres.test.mjs` | Nouveau : 11 tests, dont 9 sur PostgreSQL réel |
| `.github/workflows/session-store-proof.yml` | Nouveau : preuve en direct, à lancer à la main (voir point 6) |

**Reprise des sessions du fichier.** Au premier usage sur PostgreSQL, les sessions encore présentes dans le fichier SQLite sont copiées **une seule fois** (marqueur `sqlite_adopted` dans `ba_session_meta`, posé dans la même transaction). Le fichier est ouvert en lecture seule et n'est pas modifié. Personne n'est déconnecté par la bascule. Une session fermée ensuite ne revient pas du fichier. Si la copie échoue, rien n'est repris, le marqueur vaut `failed`, et la connexion fonctionne.

**SQLite : comportement inchangé.**

**Vérifié avant la fusion.**

| Contrôle | Résultat |
|---|---|
| CI de la PR au commit `2c7922c`, vrai paquet `pg`, PostgreSQL 17 | `platform` verte : 738 tests, 736 réussis, 2 sautés, 0 échec. Les 9 tests PostgreSQL de sessions ont tourné et réussi |
| Suite complète sur un PostgreSQL 16 local | 736 tests, 734 réussis, 2 sautés, 0 échec |
| Suite complète sans PostgreSQL | 717 tests, 716 réussis, 1 sauté, 0 échec |
| Ancien compteur remis en place | 6 tests PostgreSQL échouent : le défaut nº 2 est détecté |
| Verrou consultatif retiré | le test des instances simultanées échoue 4 fois sur 4; avec le verrou, il passe 6 fois sur 6 |

Limite à connaître : le paquet `pg` n'est pas installable dans l'environnement de l'agent. Les essais locaux sont passés par un pilote minimal écrit pour l'occasion, non versionné. C'est la CI, avec le vrai `pg`, qui fait foi.

**Schéma des tables de sessions en production.** Je n'ai pas pu le relire dans la base avant la fusion (voir point 7). Il est déterminé par le code : l'outil de migration (`tools/migrate-sqlite-to-postgres.mjs`, lignes 115 à 121) a recréé ces tables en rejouant leur `CREATE TABLE` d'origine à travers le même traducteur que le portail. Mêmes colonnes, même ordre, mêmes clés primaires, colonne d'ordre en dernier. Au premier usage, le portail rejoue `CREATE TABLE IF NOT EXISTS`, sans effet sur des tables déjà là.

## 5. Fichiers SQLite et dossier de migration (constat 14:26 UTC, lecture seule)

| Fichier | Taille | Dernière modification |
|---|---|---|
| `/data/corpus-2026-10-28-v2/platform.sqlite` | 55 238 656 octets | 8 décembre 18:53 — figé |
| `…/platform.sqlite-wal` | 26 623 472 octets | 9 décembre 23:58 — figé |
| `…/platform.sqlite-shm` | 32 768 octets | 10 décembre 02:55 — figé |
| `/data/intake.sqlite` | 4 096 octets | 28 octobre 10:26 — figé |
| `/data/sessions-portail.sqlite` | 36 864 octets | **11 décembre 04:48 — en service jusqu'au correctif** |

`/data/migration-2026-12-08/` contient toujours : `essai-2126`, `final-09-0708`, `final-09-1347`, `final-09-2207`, `final-10-0206`, `final-10-0243`, `migrate-tri.mjs`, `outil-4e6802c`, `outil-d50b071` et `pg-url` (contient le mot de passe de la base; jamais affiché, non supprimé).

Après le correctif, des fichiers `sessions-portail.sqlite-shm` et `-wal` peuvent apparaître : c'est la lecture seule, unique, d'un fichier en mode WAL. Le fichier principal n'est pas modifié (vérifié par un essai local : date de modification inchangée, écriture refusée).

## 6. Comment prouver en direct que les sessions sont dans PostgreSQL

1. `/api/health` : `sessionEngine` vaut `postgres`.
2. Actions → « BesoinAvocat session store proof » → Run workflow. Sans secret, sans compte : il lit la santé, puis envoie à `/api/me` un témoin de session inconnu (valeur aléatoire, la session de personne). Réponse attendue : **401**, le magasin a été interrogé et répond « inconnu ». Un 503 voudrait dire que le magasin est indisponible. Ligne de succès : `SESSION_PROOF_OK`.
3. Dans PostgreSQL : `SELECT name, value FROM ba_session_meta` montre `sqlite_adopted`.
4. Après une vraie connexion : `SELECT COUNT(*) FROM ba_sessions` passe à 1 dans PostgreSQL, et la date du fichier SQLite ne bouge pas.

## 7. Limites de cette session

- **Le navigateur piloté a cessé de répondre vers 15:00 UTC.** Les contrôles 3 et 4 ci-dessus (dans les conteneurs) restent à faire par un agent dont le terminal Coolify s'ouvre. Les contrôles 1 et 2 ne dépendent pas du navigateur.
- **Je ne me connecte pas** (ni mot de passe, ni code reçu par courriel : geste de Matt). La preuve d'une vraie session écrite dans PostgreSQL viendra de sa prochaine connexion.
- Le journal de démarrage du conteneur actuel n'a pas été relu (même cause).

## 8. Décisions pour Matt

1. **Copie des sauvegardes hors du serveur.** Elles sont « Local only », sur le même serveur que la base. Un stockage S3 est un service à payer : son geste.
2. **Sauvegarde du volume des pièces** (`/data` du portail) : il n'y en a pas. C'est le trou le plus sérieux.
3. Rétention des sauvegardes (tout à 0 : rien n'est jamais supprimé) et alerte de sauvegarde manquante (désactivée).
4. Suppression de `pg-url` et, plus tard, des fichiers SQLite et des instantanés : rien n'est supprimé sans son accord.
5. Le dossier fictif de test et ses deux invitations (une ouverte jusqu'au 25 décembre, une révoquée) restent en production : suppression sur son accord. Voir `INVITATION-GUEST-2026-12-08.md`.

## 9. Autres points à jour

- **PR 262** (pg chargé à la demande, `/favicon.ico`) : fermée sans fusion par une autre session (« ne pas réintroduire un chemin d'hébergement MochaHost »). `main` garde `import pg from 'pg'`; `/favicon.ico` répond toujours 404.
- **PR 278 et 298** (mes notes des 10 et 11 décembre) : leur contenu est fusionné dans la PR 303, pour ne redéployer le portail qu'une fois.
- **Résumé du dossier réel et certification passe 2** : inchangé. Les deux demandent une session connectée et un texte que le propriétaire doit fournir.

## 10. État en direct après la fusion de la PR 303, et ce que la relecture a encore trouvé (11–12 décembre)

**Sessions — PROUVÉ EN DIRECT.**

| Heure (UTC) | Constat |
|---|---|
| 15:17:09 | PR 303 fusionnée (`a2913e3`); CI de `main` verte |
| 15:25:32 | Workflow « BesoinAvocat session store proof », run 48813344378, mode strict : `sessionEngine=postgres`, témoin de session inconnu = **401** (le magasin a été interrogé et répond « inconnu ») |
| 15:29 | Contrôle en lecture seule dans le conteneur : les 4 tables de sessions de PostgreSQL ont les colonnes et les clés attendues. `sqlite_adopted = 0`, car il n'y avait aucune session vivante à reprendre : personne n'a été déconnecté. Le journal d'écriture du fichier SQLite n'a plus bougé depuis 15:07:17, avant le déploiement |
| 22:36 | `/api/health` : `runtimeSha=749c865`, `sessionEngine=postgres`. D'autres fils l'ont reconfirmé sur quatre versions successives |

`/data/sessions-portail.sqlite` **ne sert plus**. Il suit désormais la même règle que les autres fichiers SQLite de repli : suppression seulement avec l'accord de Matt.

**Non relu : le journal de démarrage du conteneur.** La session Coolify du Chrome piloté a expiré à 22:38 UTC (page de connexion). Je ne tape aucun mot de passe. Matt doit se reconnecter à coolify.takatak.ca dans ce Chrome pour qu'un agent puisse rouvrir le terminal et les journaux.

**Nouveau défaut, ACTIF en production : le formulaire public de demande répond 503.** C'est la même cause que les sessions : `count=count+1` dans un `ON CONFLICT … DO UPDATE`, refusé par PostgreSQL (42702). Le magasin des demandes, lui, est bien branché sur PostgreSQL depuis le 10 décembre.

| Mesure | Résultat |
|---|---|
| Serveur local réel, code de `main`, PostgreSQL | `POST /api/intake` (demande vide) = **503** `INTAKE_UNAVAILABLE`; `POST /api/csp-report` = **500** |
| Production, 11 décembre 23:57:57 UTC (contrôle `live` de la PR 308, sonde = demande vide, rien créé) | `runtimeSha=0328389f…` (= `main`), `intakeConfigured=true`, `/demande` 200, **demande vide = 503 `INTAKE_UNAVAILABLE`** |

La santé ne voit pas la panne. Toute personne qui envoie le formulaire `/demande` reçoit « Le formulaire est temporairement indisponible ».

**PR 308 (non fusionnée : décision de Matt)** — <https://github.com/takatakca/BESOINAVOCAT.CA/pull/308>

| Changement | Détail |
|---|---|
| `lib/intake.mjs`, `lib/csp-reports.mjs` | `ba_intake_limits.count+1`, `csp_reports.count+1`. D'après la relecture du fil « Parcours et conformité », ce sont les deux seules mises à jour ambiguës parmi les 24 `ON CONFLICT … DO UPDATE` du code |
| `lib/db.mjs` | Écouteur d'erreur sur le pool PostgreSQL. Sans lui, une connexion au repos coupée par le serveur (redémarrage de PostgreSQL) **faisait tomber tout le processus du portail**. Trouvé par la CI de la PR |
| `tools/seal-documents.mjs` | Le chiffrement des pièces échouait en mode PostgreSQL (`TypeError`, colonne `tenantid`); corrigé |
| `tools/purge-intakes.mjs` | Casse de `updatedAt` corrigée. `--execute` est **fermé sur PostgreSQL** : mesuré, il se bloquait sans fin et laissait retirés les déclencheurs « ajout seul ». L'essai à blanc fonctionne |
| `tools/verify-documents.mjs` (nouveau) | Contrôle en lecture seule : chaque pièce de la base a son fichier, de la bonne taille et de la bonne empreinte. Vérifie aussi une **copie** du dossier des pièces, donc une sauvegarde du volume `/data` |
| `.github/workflows/public-request-proof.yml` (nouveau) | Preuve en direct, sans secret et sans rien créer. Attendu après fusion : `PUBLIC_REQUEST_PROOF_OK` (demande vide = 400) |

CI de la PR, tête `c3097eb`, vrai `pg` et PostgreSQL 17 : **6 contrôles sur 6 verts**; `platform` : 759 tests, 753 réussis, 6 sautés, 0 échec. Avec l'ancien code, les trois tests PostgreSQL de la demande publique échouent.

**Procédure de sauvegarde à réécrire (signalé, pas modifié).** `docs/DEPLOYMENT.md` (ligne 67) et `docs/COOLIFY.md` (lignes 121 à 167) décrivent `backup-corpus.py create --database /data/platform.sqlite …`. Depuis la bascule, cette commande archiverait le fichier SQLite figé le 10 décembre. Elle ne couvre plus la production. Ces documents ne sont pas dans mes zones.

**Après la fusion de la PR 308, par Matt :**
1. Actions → « BesoinAvocat public request proof » → Run workflow, avec `expected_sha` = le commit de fusion. Résultat attendu : `PUBLIC_REQUEST_PROOF_OK`.
2. Puis, une fois : `node tools/verify-documents.mjs` dans le conteneur du portail. Résultat attendu : `RESULT: OK`.
