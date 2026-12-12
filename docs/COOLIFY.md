## Sauvegarder et restaurer le portail PostgreSQL — 12 décembre 2026

Le portail utilise PostgreSQL pour les dossiers, les demandes et les sessions. Les fichiers des pièces sont dans le répertoire configuré par `BLOB_DIR` sur le volume privé `/data`. Les deux éléments sont nécessaires à la reprise. Les anciennes commandes SQLite ci-dessous s'appliquent aux archives historiques.

Le 11 décembre, deux restaurations en base isolée ont réussi. La copie fraîche a reproduit 81 tables et 12 964 lignes avec la même empreinte. Le contrôle du volume en service a retrouvé les 1 234 fichiers distincts attendus avec leur taille et leur SHA-256. Les nombres de cette réception évoluent avec le portail. [Compte rendu et mesures du 11 décembre](BASCULE-POSTGRES-2026-12-08.md)

### Procédure de reprise à valider avec Matt

1. Faire approuver l'emplacement privé de la copie hors serveur, la rétention et les alertes. Prévoir une copie cohérente de PostgreSQL et du volume correspondant au même point de reprise. Relever les horodatages, la version du portail et les empreintes des archives. Protéger séparément les clés et les habilitations selon les procédures de l'opérateur.
2. Sur un hôte isolé des utilisateurs et des envois externes, vérifier les empreintes, restaurer la sauvegarde PostgreSQL dans une base vide dédiée et monter une copie du volume en lecture seule. Conserver les originaux. Comparer structure, séquences, décomptes et empreintes aux relevés du point de reprise.
3. Avec le code de la [PR nº 308](https://github.com/takatakca/BESOINAVOCAT.CA/pull/308), depuis `platform/`, utiliser l'environnement privé de la copie. `DATABASE_URL` doit cibler la base restaurée, `BLOB_DIR` le dossier restauré des pièces et, si les pièces sont chiffrées, `BESOINAVOCAT_BLOB_KEY_FILE` la clé correspondante. Exécuter `node tools/verify-documents.mjs`. Le résultat attendu est `RESULT: OK`. Comparer aussi le nombre de contenus distincts avec le manifeste de cette sauvegarde et examiner tout fichier orphelin.
4. Consigner les deux horodatages, le résultat de la restauration, les nombres de pièces et les écarts éventuels dans le suivi privé. Garder les noms, adresses de connexion, clés et contenus hors des journaux publics. La remise en service reste soumise à la décision de Matt.

### Comparer la restauration à un inventaire privé

La [PR nº 316](https://github.com/takatakca/BESOINAVOCAT.CA/pull/316) complète la nº 308. Les commandes ci-dessous utilisent le même code des deux côtés et partent du répertoire `platform/`. Elles ne sont pas disponibles dans la version en production `0328389`.

1. Sur le point de reprise figé, utiliser la base et les fichiers du même instant. Exécuter `node tools/verify-documents.mjs --inventory` en redirigeant la sortie dans un nouveau fichier privé hors du volume, avec droits limités. Ne pas écraser un inventaire précédent. Vérifier le code de sortie 0 et protéger la référence indépendamment de l’archive. Le JSON contient des décomptes et des empreintes globales. Ne pas le joindre aux tickets.
2. Après restauration, vérifier que la configuration privée désigne la base isolée. Utiliser la clé correspondante et le chemin canonique du répertoire restauré. Exécuter `node tools/verify-documents.mjs --restore-inventory "$INVENTAIRE" --blobs "$COPIE" --json`. Le code 0 et `inventoryMatched=true` attestent la concordance des pièces. Un écart rend le code 1. Une référence invalide, le répertoire d’origine ou une impossibilité de lecture rendent le code 2.
3. Pour la réception, exiger zéro pièce absente, zéro erreur et zéro orphelin. Deux inventaires peuvent concorder avec les mêmes orphelins. Examiner toute différence sans suppression automatique. Vérifier séparément les autres tables et les autres fichiers du volume, puis contrôler la lecture avec des identités autorisées et distinctes dans l’environnement isolé.
4. L’outil refuse une base vide et la même identité locale de répertoire. Le contrôle physique du stockage hors serveur et la validation d’une alerte de sauvegarde restent à la charge de l’opérateur.

Essai sur données fictives du 12 décembre et limites de la vérification dans [le ticket de migration](https://github.com/takatakca/BESOINAVOCAT.CA/issues/249#issuecomment-7645327395).

## Déploiement automatique du portail — 6 décembre 2026

Sur ordre de finalisation de Matt, le portail se déploie automatiquement après la réussite de « Platform pilot checks » sur un push main. La variable `COOLIFY_BESOINAVOCAT_PORTAL_AUTODEPLOY_ENABLED` absente vaut désormais `true`; `false` suspend toujours le déploiement. La vérification du SHA courant et les secrets existants restent requis. Un workflow vert dont le job `deploy` est `skipped` ne constitue pas un déploiement. Le résultat de Coolify puis la santé HTTPS doivent confirmer la publication.

# Déployer le portail Node sur Coolify

## Point de reprise — 30 octobre 2026, 09:52 UTC

**Les cinq correctifs du workspace sont déployés**, au `main` `a3e20ccbadd182fb819337c79e5b931060316af0`, après fusion de la [PR 10](https://github.com/takatakca/BESOINAVOCAT.CA/pull/10). Coolify `ocvuihsmpnffpbabg07r5ekh` affiche **Success** (48 s), application saine à 09:50:48 UTC. Le contrôle HTTPS du 30 octobre à 09:51:42.941 UTC, avec validation TLS normale, obtient 200 pour la page, la santé et les trois fichiers publics; leurs empreintes correspondent exactement à ce `main`. Les dossiers anonymes restent refusés en 401 et trois chemins privés en 404. Ces preuves de déploiement ne confirment pas la connexion réelle.

**Cause de non-réception confirmée à 09:40 UTC : blocage Maileroo du domaine de test.** Trois messages destinés au propriétaire sont marqués « Suppressed »; l'événement consulté indique un destinataire hors liste autorisée. Son ajout a été refusé car le nombre maximal de destinataires autorisés du domaine de test est atteint; aucune entrée existante n'a été supprimée. Le domaine propre `takatak.ca` est encore inactif, avec vérification DNS SPF/DKIM incomplète. Le quota d'envoi affiché n'est pas consommé : ce refus ne vient pas de ce quota. [Diagnostic et voie de résolution](DIAGNOSTIC-ENVOI-2026-10-30.md). Le blocage fournisseur reste non résolu; réception du code et consultation authentifiée des trois dossiers toujours non confirmées. Aucun DNS ni paramètre SMTP n’a été modifié; aucun nouvel OTP n’a été envoyé. L’ouverture du DNS par le propriétaire ou l’application de la fiche privée par Mike reste en attente.

**Fiabilité livrée :** caméra après fermeture/remplacement, éditeur pendant le chargement, sauvegarde de l’éditeur, réponse tardive d’envoi vidéo et décompression DOCX bornée. Code `7a920ee`, notes `c272e49`, puis fusion `a3e20cc`. Contrôles : **276/276 tests plateforme**, dont **10 de fiabilité inclus**, **12/12 tests du site**, revue indépendante sans bloqueur et QA sur données fictives (éditeur au tiers de l’écran, export DOCX réel). Les six contrôles de la PR sont réussis au SHA `c272e49`; après fusion, validation, Chromium, vitrine, plateforme et smoke de `main` réussissent. Les tâches de déploiement CI ont été ignorées; le déploiement Coolify a été lancé et contrôlé séparément.

[Preuves détaillées et recette restante](RECEPTION-2026-10-30.md). Le certificat et la bascule du portail ne sont plus les blocages constatés. Conserver le volume et la configuration existants; aucune nouvelle restauration n'est indiquée par ces contrôles. [Vision premium](VISION-PREMIUM-2026-10-29.md) : modules externes non activés, portions workspace D-029 déjà livrées.

## Historique et configuration conservée

Les configurations et états datés ci-dessous sont conservés pour la traçabilité. Le point courant est la réception du 30 octobre ci-dessus; ne pas répéter une restauration, une bascule ou un déploiement ancien à partir de ces traces.

Décision du 27 octobre 2026 : héberger le portail Node sur le serveur Coolify du propriétaire avec une image construite depuis GitHub. L’étape sans accès au serveur est historique : une instance HTTPS de test est désormais joignable. **Corpus restauré, connexion configurée, accès utilisateur réel non validé.** Le refus antérieur du paquet MochaHost reste conservé dans son historique; aucune protection de cet hébergeur n’a été désactivée.

La vitrine besoinavocat.ca, reconstruite sans WordPress, est prévue comme seconde application Coolify. Ses réglages et **l'ordre de bascule DNS sont décrits dans [STOREFRONT](STOREFRONT.md)**. Il faut d'abord détacher le courriel, car le MX pointe sur le domaine, puis déployer le portail et enfin la vitrine.

## État de l’essai distant — 28 octobre 2026

Cette section conserve son ancre de navigation et l'état historique du **29 octobre 2026**; le point courant est la réception du 30 octobre en tête du document. La PR 2 a livré `348d626`; le déploiement suivant était au SHA `efef6921201602ede0139af03bbfb92f43e6f90e`, intégrateur de connecteurs inclus. La [PR 3](https://github.com/takatakca/BESOINAVOCAT.CA/pull/3) a ensuite été fusionnée au SHA `ad8e2f4a31ebdafee2bc56acd36e861652d4623c`, six contrôles réussis. L’application suit `main`, répertoire `/platform`, Dockerfile `/Dockerfile`.

| Ressource | État constaté le 29 octobre |
|---|---|
| Projet | `BESOINAVOCAT` — `pwctapf4bxo821pbb9hvhaz8` |
| Environnement Coolify | `production` — `i16tncnyov97ttcvw5lxro96`; nom administratif, pas une recette utilisateur validée |
| Application | `besoinavocat-portail` — `fluzlqgkhifrgkmygknj4mjj` |
| Serveur | `vps1` — `31.220.96.134` |
| Déploiement | `7ypce4adkpnauc7jjqk6b197`, remplacement progressif réussi à 04:21:20 UTC, SHA `efef692` |
| URL d’essai | [Portail HTTPS de test](https://fluzlqgkhifrgkmygknj4mjj.31.220.96.134.sslip.io) |
| Santé | `/api/health` 200, `loginConfigured:true`; ce drapeau ne valide pas un mot de passe |
| Contrôles anonymes | `/api/cases` refusé en 401; trois chemins privés non exposés, 404 |
| Réception des demandes | Désactivée; la connexion configurée ne l’ouvre pas |
| Corpus | Restauration vérifiée dans `corpus-2026-10-28-v2` : trois dossiers, 1 362 documents, 1 185 blobs; base initiale conservée |
| Permissions | Propriétaire `1000:1000`; répertoires `0700`, fichiers privés `0600` |
| Configuration privée | Grants contrôlés par empreinte; clé de session de 32 octets créée une seule fois; variables de connexion et chemins du corpus appliqués par le redéploiement |
| Accès utilisateur | Mot de passe historique refusé; TAKATAK utilise un code courriel/SMS personnalisé. Correctif de connexion par code du portail testé et relu, pas encore déployé; aucune réinitialisation effectuée |
| Code courriel du portail | Supabase OTP distinct du code personnalisé TAKATAK; désactivé par défaut via `BESOINAVOCAT_EMAIL_OTP_ENABLED`. SMTP personnalisé activé, secrets inchangés; modèle avec `{{ .Token }}` FR/EN enregistré, relecture après rechargement confirmée. Livraison réelle du code à tester après déploiement |
| Recette restante | Consultation authentifiée, recherche, téléchargements et persistance en session réelle |

**Réception et restauration.** Les 35 segments ont été contrôlés, puis l’archive de 362 450 598 octets assemblée et vérifiée par empreinte à 04:16 UTC. La restauration dans une destination neuve, l’empreinte de la base et les permissions ont ensuite été contrôlées. Le gestionnaire de fichiers nécessitait des rafraîchissements; la cause des difficultés avec les gros téléversements n’est pas établie. Les reçus privés conservent les empreintes complètes et le détail opérateur.

**Connexion.** Le formulaire répond « Connexion non valide. Vérifiez vos accès TAKATAK. » avec le mot de passe historique. Le parcours actuel de TAKATAK utilise un code courriel/SMS personnalisé (`src/lib/auth/otp/service.ts` dans `takatak-v1`), tandis que le portail utilise encore le mot de passe Supabase. Ne pas demander de répéter l’ancien mot de passe. Le correctif de connexion par code courriel Supabase sur `codex/connexion-code-courriel` a réussi 233/233 tests du portail, 12/12 tests du site et 60/60 contrôles ciblés de connexion, avec revue indépendante. Il n’est pas encore déployé. Il conserve la même identité et les mêmes grants; son code n’est pas interchangeable avec celui du service personnalisé TAKATAK. Aucun accès authentifié, changement de mot de passe ou droit supplémentaire n’est annoncé. Conserver la clé de session et les grants déjà installés; ne pas les régénérer.

**Configuration de l’envoi du code.** Le propriétaire est connecté à Supabase. Le SMTP personnalisé est déjà activé avec `smtp.maileroo.com:465`; ses secrets sont inchangés. Le modèle Magic Link, auparavant rédigé comme une invitation personnalisée, conserve son lien et reçoit une présentation neutre FR/EN du code `{{ .Token }}`. La sauvegarde est effectuée; la relecture après rechargement est en cours. Le correctif reste désactivé par défaut et n’est pas encore déployé. Après contrôle final du modèle et déploiement, activer `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` pour tester la livraison réelle du code puis la connexion. Aucun code n’a été envoyé par l’agent, aucune nouvelle identité n’a été créée. Une suite de tests simulés ne prouve ni la livraison du courriel ni la connexion réelle.

**Procédure de réception du correctif par le propriétaire ou Mike :**

1. Terminer la relecture après rechargement du modèle Magic Link enregistré : code `{{ .Token }}` visible dans la version FR/EN et lien antérieur conservé. Le SMTP personnalisé est activé; sa configuration seule ne prouve pas la réception effective du courriel. Ne publier aucun secret.
2. Le correctif ayant passé ses tests et sa revue indépendante, déployer son SHA exact sur le même volume. Conserver les fichiers de grants, la clé de session et les chemins de corpus installés. Ne pas recréer le compte ni déduire de nouvelles permissions du courriel.
3. Activer `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` après ce contrôle final pour la réception réelle. Laisser désactivé si le modèle n’est pas confirmé; ne pas présenter la fonction comme opérationnelle sur la seule base de `loginConfigured:true`.
4. Le propriétaire demande un code depuis **BesoinAvocat**, puis saisit lui-même le code reçu dans le portail. Ne pas utiliser un code demandé depuis TAKATAK, ne pas inscrire le code dans GitHub et ne pas remplacer ce test par une session fabriquée.
5. Vérifier les trois catégories, une recherche avec référence de source, un téléchargement, la déconnexion et le refus anonyme. Consigner le SHA déployé, l’heure et les résultats, sans cookie, jeton ou code. Tant que ce parcours n’a pas réussi, garder « accès utilisateur non validé ».

**Compatibilité des sauvegardes.** `efef692` crée cinq tables `integration_*` au démarrage, même sans connecteur actif. L’ancien outil de sauvegarde refuse ces tables. Le correctif ajoute uniquement leurs noms à sa liste fermée, avec un test de sauvegarde, vérification et restauration du vrai schéma : échec reproduit avant correction, **12 tests Python réussis** après correction. Les tables inconnues restent refusées; les jetons restent chiffrés et la clé des connecteurs demeure hors de l’archive corpus. Ce correctif est fusionné par la PR 3 (`ad8e2f4`), six contrôles réussis; l’outil corrigé doit encore être installé/vérifié sur l’hôte avant une nouvelle sauvegarde. Conserver l’archive antérieure vérifiée.

La procédure privée `PROCEDURE-RESTAURATION-HOTE-COOLIFY-2026-10-28.md` et les reçus restent dans OneDrive. Python 3.12.3 et SQLite 3.45.1 sont disponibles sur l’hôte; l’outil utilisé pour restaurer l’archive antérieure était celui du commit `348d626`, contrôlé par empreinte. Ne pas confondre cet outil historique avec le correctif requis pour une sauvegarde après démarrage d’`efef692`. Aucun corpus, grant, clé ou secret dans GitHub.

Contrôle HTTPS distant du 28 octobre : **19/19 réussis**, dont sept assets identiques au code fusionné, cinq routes privées refusées en 401 et six chemins internes en 404. Le rapport `CONTROLE-COOLIFY-HTTPS-2026-10-28T17-33-00-004Z` est conservé dans les reçus privés. Ces contrôles ne testent pas une session utilisateur authentifiée.

Suite : terminer la relecture du modèle enregistré, déployer le correctif testé et relu, activer son parcours pour la réception et faire demander au propriétaire un code depuis ce portail. Confirmer la livraison du courriel et sa vérification, puis les trois dossiers, recherche/citations, téléchargements, déconnexion, refus d’accès et persistance. Aucun connecteur métier externe, paiement ou IA générative n’a été activé. Le domaine d’essai et le health ne prouvent aucune bascule DNS ni recette utilisateur complète.

## Ce qui a été vérifié localement (27 octobre)

Image construite avec `platform/Dockerfile` : Node 24.22.1, 331 Mo, aucune dépendance npm, utilisateur `node` non root, `/data` en 0700. Conteneur lancé avec un volume nommé sur `/data`, comme Coolify :

- statut Docker `healthy`;
- `/api/health` 200, `/demande` 200, `/api/catalog` ouvert;
- `POST /api/intake` synthétique 201 avec référence;
- après `docker restart`, la même clé d'idempotence renvoie **la même référence**, et la base contient une seule ligne;
- fichiers privés en 0600 dans `/data`.

Le service HTTPS de test et son health ont été contrôlés à distance le 28 octobre. La restauration a été vérifiée le 29 octobre; la connexion réelle, les contrôles en session et la persistance après redémarrage restent à vérifier. La compatibilité de sauvegarde après intégration des connecteurs est corrigée dans la PR 3 fusionnée; l’outil corrigé n’est pas encore annoncé installé sur l’hôte.

## Réglages de l'application dans Coolify

| Réglage | Valeur |
|---|---|
| Source | GitHub `takatakca/BESOINAVOCAT.CA`, via l'application GitHub de Coolify |
| Branche | `main` (PR 2 fusionnée à `348d626`); réserver les nouvelles branches aux préversions |
| Déploiement automatique | pour l'essai, celui de Coolify à chaque push; en production, le flux `coolify-deploy.yml` après CI verte sur `main`, comme dans takatak-v1 ([STOREFRONT](STOREFRONT.md#déploiement-automatique-comme-dans-takatak-v1)) |
| Build pack | Dockerfile |
| Base directory | `/platform` |
| Dockerfile | `/Dockerfile` |
| Port exposé | `8787` (ne pas le publier sur l'hôte : seul le proxy Coolify doit y accéder) |
| Domaine | d'abord un domaine d'essai (domaine `sslip.io` proposé par Coolify), puis `https://portail.besoinavocat.ca`. L'enregistrement `portail` est aujourd'hui un A vers MochaHost (`209.42.24.127`, la v1 bloquée); le passer à `31.220.96.134`. |
| Stockage persistant | un volume monté sur `/data`; ne jamais monter `/app` |

Variables d'environnement (les chemins privés sont déjà fixés dans l'image) :

| Variable | Valeur |
|---|---|
| `APP_ORIGIN` | `https://<domaine du portail>` |
| `DATABASE_URL` | Connexion PostgreSQL privée de l’environnement. La santé doit annoncer `databaseEngine=postgres` et `sessionEngine=postgres`. |
| `BLOB_DIR` | Répertoire privé des pièces sur le volume persistant. Relever le chemin configuré pour le point de reprise. |
| `BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS` | `["https://<domaine du portail>"]`. Ajouter l'origine WordPress seulement si un formulaire WordPress doit poster ici. |
| `BESOINAVOCAT_TRUST_PROXY` | `1` : le visiteur est lu dans le dernier `X-Forwarded-For`, ajouté par le proxy de Coolify. Sans cette valeur, tous les visiteurs partageraient la même limite anti-abus. À ne pas activer si le port est exposé directement. |
| `BESOINAVOCAT_INTAKE_REQUEST_ENABLED` | `false` tant que l'ouverture de la demande détaillée n'est pas décidée (D-006); `true` l'ouvre |
| `TAKATAK_SUPABASE_URL`, `TAKATAK_SUPABASE_PUBLISHABLE_KEY` | plus tard, pour la connexion du propriétaire : clé **publique** seulement, jamais `service_role` (voir [BROWSER_AUTH](BROWSER_AUTH.md)) |
| `BESOINAVOCAT_ZOOM_*`, `BESOINAVOCAT_MICROSOFT_*`, `BESOINAVOCAT_GOOGLE_*`, `BESOINAVOCAT_DOCUSIGN_*`, `BESOINAVOCAT_CLIO_*`, `BESOINAVOCAT_STRIPE_WEBHOOK_SECRET`, `BESOINAVOCAT_TWILIO_*`, `BESOINAVOCAT_CANLII_API_KEY` | connecteurs, chacun seulement après la création de son compte développeur : liste exacte et étapes dans [INTEGRATIONS](INTEGRATIONS.md). Adresse de retour à déclarer chez chaque fournisseur : `https://<domaine du portail>/integrations/callback`. |

## Installation initiale et historique SQLite

Les commandes sur `platform.sqlite` et `intake.sqlite` concernent l'ancien moteur. Pour la production actuelle, suivre la procédure PostgreSQL en tête de page. La PR nº 308 maintient la purge PostgreSQL en mode simulation.

1. Clé de session (32 octets aléatoires, jamais affichée) :
   `node -e "require('fs').writeFileSync('/data/session.key', require('crypto').randomBytes(32), { mode: 0o600, flag: 'wx' })"`.
   Ne jamais la recréer ni la copier ailleurs que dans une sauvegarde privée.
2. `grants.json` en 0600 avec l'UUID TAKATAK du propriétaire, au format de [BROWSER_AUTH](BROWSER_AUTH.md). Uniquement au moment d'activer la connexion.
3. Corpus : restauration de la sauvegarde vérifiée dans un nouveau sous-dossier privé, selon la procédure ci-dessous. La sauvegarde doit être restaurée, pas copiée à chaud depuis une base active.
4. Clé des connecteurs (Zoom, Outlook, Google…), même règle que la clé de session :
   `node -e "require('fs').writeFileSync('/data/integrations.key', require('crypto').randomBytes(32), { mode: 0o600, flag: 'wx' })"`.
   Une nouvelle clé oblige chaque avocat à reconnecter ses services. Voir [INTEGRATIONS](INTEGRATIONS.md).
5. Facultatif, chiffrement des pièces au repos (AES-256-GCM) :
   `node -e "require('fs').writeFileSync('/data/documents.key', require('crypto').randomBytes(32), { mode: 0o600, flag: 'wx' })"`,
   puis `BESOINAVOCAT_BLOB_KEY_FILE=/data/documents.key` et redéploiement. Les nouvelles pièces sont alors chiffrées; les pièces déjà présentes restent lisibles en clair.
   **Sauvegarder cette clé à part, dans un coffre privé, avant le premier dépôt.** Sans elle, les pièces chiffrées sont illisibles et aucune sauvegarde ne les récupère.
   Une clé absente, de mauvaise taille ou lisible par d'autres (autre que 0600) empêche le démarrage : le portail n'écrit jamais en clair par erreur.
   `backup-corpus.py` copie les pièces chiffrées telles quelles (manifeste version 2) et vérifie leur empreinte; la restauration exige la même clé.
   Pour l'import d'un corpus, passer `--blob-key /data/documents.key` à `execute-corpus-import.mjs`.
   Pour chiffrer les pièces déjà présentes, une fois la clé réglée et le portail redéployé : faire une sauvegarde, puis dans le conteneur
   `node tools/seal-documents.mjs --database /data/platform.sqlite --blobs /data/blobs --blob-key /data/documents.key` (essai à blanc, ne change rien).
   Si le décompte est juste, relancer avec `--execute`. Chaque fichier est chiffré dans un fichier temporaire, vérifié, puis remplacé d'un seul coup.
   Un fichier altéré ou chiffré avec une autre clé est signalé et laissé tel quel. Une deuxième exécution ne change rien.

6. Conservation limitée des demandes reçues, une fois la durée fixée par le propriétaire (voir [INTAKE_API](INTAKE_API.md#conservation-limitée)) : sauvegarde, puis
   `node tools/purge-intakes.mjs --database /data/intake.sqlite --older-than-days <N>` (essai à blanc, ne change rien). Si le décompte est juste, relancer avec `--execute`.
   Seules les demandes fermées ou indésirables depuis plus de N jours sont supprimées, avec leurs notes et attributions; une trace sans donnée personnelle reste dans le journal d'accès.

## Restaurer une archive historique SQLite dans un volume isolé

L'image Node ne contient ni Python ni `backup-corpus.py`. Le développeur exécute l'outil du dépôt sur un poste ou un hôte administré disposant de Python, avec accès privé à la sauvegarde et au volume. L'outil refuse une destination existante : **ne pas passer `/data` comme destination**, puisque ce volume existe déjà.

1. Relever et vérifier l'empreinte de l'archive privée; lancer `python platform/tools/backup-corpus.py verify --archive <archive-privee>` depuis le dépôt sur le poste opérateur.
2. Restaurer avec `python platform/tools/backup-corpus.py restore --archive <archive-privee> --destination <nouveau-dossier-prive-inexistant>`. La destination doit être hors du dépôt et des racines web. Le rapport doit confirmer les fichiers et empreintes.
3. Arrêter l'application pour la maintenance. Transférer le **dossier restauré et vérifié complet** par le canal privé administrateur vers un nouveau sous-dossier du volume, par exemple `/data/corpus-2026-10-28`. Ne jamais superposer une base existante ni ses fichiers WAL. Si la restauration a lieu sur l'hôte directement dans le volume, employer son véritable chemin hôte et le même sous-dossier inexistant.
4. Vérifier les empreintes après transfert; donner au compte `node` du conteneur les droits sur ce seul nouveau répertoire, avec dossiers 0700 et fichiers 0600. Confirmer son UID/GID sur l'image, sans supposer ceux de l'hôte.
5. Régler `DATABASE_PATH=/data/corpus-2026-10-28/platform.sqlite` et `BLOB_DIR=/data/corpus-2026-10-28/blobs`. Conserver les bases intake/sessions et leur clé à leurs chemins actuels distincts. Cette archive de corpus ne remplace pas une sauvegarde complète du volume.
6. Redémarrer, vérifier les trois dossiers avec l'identité réelle habilitée et télécharger des pièces pour contrôler les empreintes. Conserver les anciens chemins et leur sauvegarde pour le retour arrière; aucune suppression de base ni d'archive n'est requise.

## Contrôles après chaque déploiement

D'abord, lire le rapport de préparation. Le serveur l'imprime dans les journaux du conteneur (Coolify → Logs) à chaque démarrage, juste après la ligne « BESOINAVOCAT portail »; il s'obtient aussi à tout moment dans le terminal du conteneur : `node tools/deploy-readiness.mjs`. Ce rapport en lecture seule lit les mêmes variables et fichiers de `/data` que le serveur. Il n'affiche aucune valeur secrète et n'écrit rien. Il indique ligne par ligne :

- le nombre de dossiers, de documents et d'habilitations;
- les réglages de connexion manquants;
- une base de sessions créée pour une autre `APP_ORIGIN` ou une autre clé, cause d'une connexion en 503;
- l'état des demandes : origines acceptées, base des demandes (absente, à créer, étrangère, ou comptée par statut : en attente, en traitement, recontactées, fermées, indésirables, sans aucun contenu), formulaire détaillé, liste des réviseurs;
- les appels MIMT (clé, secret, numéro public, avocats de l'équipe), le relais vidéo TURN et les connecteurs.

Le code de sortie de l'outil vaut 1 s'il reste un point bloquant. Au démarrage, un point bloquant est seulement une ligne `FAIL` dans le journal : le serveur démarre quand même, pour que `/api/health` et le rapport restent consultables.

- `curl https://<domaine>/api/health` → 200. `intakeConfigured: true` seulement si les origines sont réglées.
- `loginConfigured: true` indique la configuration de connexion navigateur; vérifier ensuite la connexion réelle. `identityConfigured` concerne l'introspection Bearer et ne remplace pas ce contrôle.
- `/demande`, `/demande.js` et `/demande.css` → 200, avec l'en-tête `Content-Security-Policy`.
- `/api/cases` sans session → 401; `/.env` et `/server.mjs` → 404.
- Seulement après ouverture autorisée de la réception : une demande synthétique depuis la page reçoit une référence. Tant que les demandes sont désactivées, vérifier leur refus explicite.
- Vérifier séparément les demandes dans PostgreSQL et la présence, la taille et les empreintes des pièces du volume `/data`.

## Sauvegarde

Pour le portail en service, suivre la procédure PostgreSQL et volume en tête de page. Les commandes suivantes concernent uniquement le corpus historique SQLite.

Après installation complète, le volume `/data` contiendra les bases SQLite (mode WAL), les pièces, la clé de session et les grants. Sauvegarder avec une méthode cohérente pour SQLite, comme indiqué dans [CPANEL_NODE](CPANEL_NODE.md). Conserver ensemble la clé et la base des sessions.

Archive vérifiable des données clients, à lancer depuis le dépôt sur le poste opérateur ou dans le conteneur :
`python platform/tools/backup-corpus.py create --database /data/platform.sqlite --blobs /data/blobs --intake /data/intake.sqlite --output <archive-privee>.zip`.
`--intake` ajoute la base des demandes publiques (chemin de `BESOINAVOCAT_INTAKE_DB_PATH`) à la même archive, sous `intake.sqlite`, avec son empreinte et ses décomptes dans le manifeste (version 2). `verify` et `restore` la contrôlent comme le reste; la restauration la dépose à côté de `platform.sqlite`. Sans `--intake`, les demandes ne sont pas sauvegardées. Les clés (session, connecteurs, pièces) et les grants ne sont jamais dans l'archive : les copier à part, dans un coffre privé. Avant d'y placer des dossiers juridiques réels, noter où se trouve physiquement le serveur : un hébergement hors Québec demande une évaluation des facteurs relatifs à la vie privée (Loi 25).

## Relais sans erreur (approuvé par Matt le 1er décembre 2026)

Depuis le lot 97, le portail finit ses requêtes avant de s'arrêter (SIGTERM, `BESOINAVOCAT_DRAIN_MS`, 5 s par défaut), garde `/api/health` à 200 pendant ce temps et garde les connexions 95 s. Il peut rester un 502 ou un 504 isolé pendant le relais, car Traefik envoie encore une requête à l'ancien conteneur. Pour l'éviter, on peut ajouter dans Coolify (Configuration, « Container Labels ») un nouvel essai Traefik :

```
traefik.http.middlewares.portail-retry.retry.attempts=3
traefik.http.middlewares.portail-retry.retry.initialinterval=200ms
```

puis ajouter `portail-retry` à la liste `middlewares` du routeur https existant. Matt l'a approuvé le 1er décembre 2026 (15:41 et 15:43 UTC), en mode d'étiquettes **personnalisé** : Coolify ne permet pas d'ajouter ces lignes autrement. Conséquence : **Coolify ne régénère plus les étiquettes du portail**. Au changement de domaine ou de certificat (par exemple la bascule de besoinavocat.ca), il faut corriger les étiquettes à la main. Routeurs : `https-1-…` (portail.besoinavocat.ca) `middlewares=gzip-sse,portail-retry`; `https-0-…` (sslip.io) `middlewares=gzip-sse,0-fluzlqgkhifrgkmygknj4mjj-noindex,portail-retry`.

## Relais vidéo TURN (lot 105, approuvé par Matt le 1er décembre 2026)

Fichier prêt : `platform/deploy/coturn/docker-compose.yml` (coturn, réseau de l'hôte, secret partagé, refus de relayer vers les adresses privées ou locales).

1. Coolify, projet BESOINAVOCAT, serveur vps1 : nouvelle ressource « Docker Compose », coller le fichier.
2. Dans cette ressource, poser `TURN_SECRET` (au moins 32 caractères aléatoires, sans espace; jamais dans GitHub ni dans le clavardage).
3. Pare-feu du serveur : ouvrir 3478 en TCP et UDP, et 49160 à 49200 en UDP.
4. Dans le portail : `BESOINAVOCAT_TURN_SECRET` = la même valeur, et `BESOINAVOCAT_TURN_URLS=turn:31.220.96.134:3478?transport=udp,turn:31.220.96.134:3478?transport=tcp`, puis redéployer.
5. Vérifier : un appel vidéo entre deux réseaux différents indique « relais » dans la salle; sinon, regarder les journaux de coturn.

## Assistant du guide (lot 106)

Le guide du portail répond aux questions sur l'usage du portail (jamais de conseil juridique), par l'API de Claude. Seule la question tapée est envoyée; rien n'est gardé de la question ni de la réponse. 40 questions par personne par 24 heures.

- `BESOINAVOCAT_AI_API_KEY` : clé d'API créée par Matt dans console.anthropic.com (« API Keys »), collée par Matt dans Coolify (jamais dans le clavardage ni GitHub). Sans elle, le guide garde ses raccourcis et rien n'affiche « bientôt ».
- facultatif `BESOINAVOCAT_AI_MODEL` (défaut `claude-opus-5-5`; `claude-haiku-5-5` coûte beaucoup moins cher).
- Vérifier : `/api/health` indique `assistantConfigured: true`, puis poser une question dans le guide.
