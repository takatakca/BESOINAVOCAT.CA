# Préparation (855)/MIMT et archive de sauvegarde WordPress — lecture seule (10 décembre 2026)

Rien n'est posé, rien n'est changé, rien n'est supprimé. Aucun secret ici. Document sur branche seulement (`claude/gifted-franklin-dm8mk4`).

## 1. Numéro public (855) / MIMT : ce qui existe déjà dans le code (main `ce19c590`)
| Élément | Où | État |
|---|---|---|
| Lecture de `BESOINAVOCAT_MIMT_PUBLIC_NUMBER`, normalisée (`+18553286228`, `(855) 328-6228`, `1 855 328 6228` acceptés; `(855) 3-AVOCAT` refusé) | `platform/lib/telephony.mjs` (`telephonyConfiguration`) | Fait, testé (`platform/test/live.test.mjs`, `deploy-readiness.test.mjs`) |
| Contrôle avant déploiement | `platform/tools/deploy-readiness.mjs` : variable absente = avertissement; invalide = échec; posée sans clé/secret MIMT = avertissement | Fait |
| Bouton « Synchroniser le groupe » (réservé à l'équipe) | `platform/public/live.js` → `syncHuntGroup` : `PUT /v1/partner/hunt-groups/trouver-un-avocat` (membres actifs, sonnerie simultanée, messagerie vocale en repli, `did` = numéro public) | Fait |
| Drapeau `publicLine` | `/api/health` : **vrai seulement sur preuve** — clé et secret MIMT posés, numéro valide, au moins un avocat d'équipe (`BESOINAVOCAT_TEAM_MEMBERS`) et dernière synchronisation acceptée par MIMT avec ce même numéro et au moins un membre actif. Jamais par la seule configuration. | Fait |

## 2. État vérifié aujourd'hui, et ce qui manque exactement
- Production, `/api/health` (lecture directe, 10 déc.) : `telephonyConfigured: true`, **`publicLine: false`**.
- Les documents du 3 et du 5 décembre (`docs/EN-ATTENTE-MATT-2026-12-01.md` §4) disent que le port Twilio du (855) 328-6228 est terminé (2 déc., 12 h 59) et que la variable `BESOINAVOCAT_MIMT_PUBLIC_NUMBER=+18553286228` a été créée dans Coolify. **Je ne peux pas relire Coolify d'ici** (pas d'accès, aucune valeur lue) : à confirmer à l'écran par Matt.
- Puisque `telephonyConfigured` est vrai (clé et secret MIMT présents) et que `publicLine` est faux, le ou les éléments restants sont parmi : (a) numéro public absent ou invalide; (b) `BESOINAVOCAT_TEAM_MEMBERS` vide; (c) **aucun clic réussi sur « Synchroniser le groupe »** par un avocat de l'équipe (ou MIMT a refusé le groupe/le numéro). Le panneau « Équipe · appel de groupe » (compte connecté) indique lequel; aucun agent ne peut le lire sans session.
- **Gestes qui restent, tous à Matt ou à un avocat lié :** confirmer la variable dans Coolify; un avocat de l'équipe clique « Synchroniser le groupe »; relire `/api/health` : `publicLine: true`; appel de test réel au (855) 3-AVOCAT. Si la valeur de la variable change : redéploiement (workflow Coolify) — donc un oui de Matt si cela passe par une fusion sur `main`.
- Reprise après port (`docs/MIMT-ACTIVATION-2026-11-07.md` §5) : numéro importé dans MIMT et routé vers le groupe `trouver-un-avocat`.

## 3. Archive de sauvegarde WordPress — checklist (rien n'est exécuté)
**Constat en direct (10 déc.)** : `https://besoinavocat.ca/faq` répond 200 avec **WordPress 7.2 + Elementor 3.33.5** (contenu du site d'origine servi en l'état). Le site client d'origine est donc **en service et intact** ; la fiche de suppression du 6 déc. est annulée (ne rien supprimer).

**Quoi sauvegarder (copie, jamais déplacement ni suppression)**
1. Fichiers du site : racine du domaine `/home/bolonca/besoinavocat.ca` (thème, `wp-content/uploads` complet, greffons, `wp-config.php` **sans le publier**).
2. Base MySQL `bolonca_wp817` (préfixe `wpxn_`, ~265 Mo) : export complet.
3. Archive existante `besoinavocatca_backup.zip` (~293 Mo, 28 oct.) : à conserver telle quelle et à copier hors hébergement. Le dossier `ARCHIVE-wordpress-besoinavocat-2026-12-01` (s'il existe encore) : ne pas le toucher.
4. Zone DNS et courriel (liste des enregistrements, boîtes) : exporter la zone en lecture seule pour référence.

**Où**
- Copie 1 : Drive partagé du projet, sous-dossier dédié (accès restreint; données sensibles de `wp-config.php` exclues).
- Copie 2 : hors MochaHost (disque du propriétaire).
- **Jamais dans le dépôt GitHub public** (AGENTS.md : pas de `.data/`, manifestes privés, secrets, dossiers réels). Dans le dépôt, seulement des inventaires et empreintes (`www/content`, empreinte `cfa0876d…`, `node www/tools/inventory-content.mjs --check`).

**Comment prouver la restauration (sans toucher au site vivant)**
1. Calculer et noter la somme SHA-256 de chaque fichier d'archive à la source et sur chaque copie : doivent être identiques.
2. Lister le contenu du zip (`unzip -l`) et comparer au nombre de fichiers et à la taille de `uploads` relevés au cPanel.
3. Restaurer **dans un environnement jetable** (conteneur local avec MySQL, nom de domaine factice) : importer la base, déposer les fichiers, ouvrir la page d'accueil et `/faq`.
4. Comparer le rendu avec le site vivant : titres, textes, nombre de pages, médias manquants = 0; l'inventaire du dépôt (`www/content`) doit donner la même empreinte.
5. Consigner la preuve (date, empreintes, captures) dans `docs/`, sans secret.
6. Décision suppression ou changement d'hébergement : **seulement sur ordre écrit de Matt**, après la preuve de restauration.

**À fournir par Matt (je ne peux pas le faire d'ici)** : accès cPanel/FTP ouvert par lui-même (mot de passe jamais confié à un agent) ou l'archive elle-même; confirmation de l'emplacement actuel de `besoinavocatca_backup.zip`.

## 4. Interdits respectés
Aucune variable posée, aucun gestes Coolify/cPanel, rien soumis à Amazon, aucun contenu client, fichier, DNS ou hébergement modifié, aucune fusion.
