# Suppression des fichiers WordPress archivés — préparation (6 décembre 2026)

> **ANNULÉE le 6 décembre 2026 (correction de Matt, 15 h 08 HNE) : ne rien supprimer, ne rien changer — ni fichiers, ni DNS, ni hébergement, ni WordPress.** Cette fiche ne reste qu'à titre d'information; la décision finale (~15 h 16) est de garder le gabarit actuel qui renvoie le client vers le portail.

Rien n'a été supprimé. Cette fiche dit quoi supprimer, quoi ne jamais toucher, et comment vérifier avant et après.
Elle se fait **dans le cPanel MochaHost, avec une session ouverte par Matt** (mot de passe : jamais un agent). Aucun secret ici.

## Preuves en direct (6 décembre 2026, lecture publique)

| Contrôle | Résultat |
|---|---|
| `https://besoinavocat.ca/faq` | arrive sur `https://portail.besoinavocat.ca/aide` (200) |
| `https://www.besoinavocat.ca/professionnels` | arrive sur `https://portail.besoinavocat.ca/avocat` (200) |
| `https://portail.besoinavocat.ca/api/health` | `status: ok`, `loginConfigured: true`, `telephonyConfigured: true`, `publicLine: false`, `amazonBilling: true`, `amazonSandbox: false` |

Donc l'apex et `www` servent déjà le portail : le WordPress n'est plus visible, sa suppression ne change rien pour les visiteurs.
Non vérifié d'ici : le contenu du cPanel (arborescence, symlinks, courriel), donc la liste ci-dessous est la **cible attendue**, à confirmer à l'écran.

## À supprimer (corbeille cPanel seulement, jamais « supprimer définitivement » d'emblée)

- Le **dossier** `/home/bolonca/ARCHIVE-wordpress-besoinavocat-2026-12-01` et tout son contenu (WordPress déplacé le 2 décembre, hors du web). Il contient l'archive `besoinavocatca_backup.zip` (~293 Mo, 28 octobre 2026) : c'est la seule sauvegarde WordPress hors base. **Décision de Matt :** la garder en dehors du dossier (la déplacer avant) ou l'accepter perdue. Les contenus du site sont de toute façon conservés dans `www/` (voir [CONTENT_PRESERVATION](CONTENT_PRESERVATION.md)).

## À ne JAMAIS toucher

- La base **`bolonca_wp817`** (MySQL Databases) : on la garde, inutilisée.
- Le **courriel** : comptes, dossier `mail/`, boîte `info@besoinavocat.ca`, redirections.
- La **racine neuve** `/home/bolonca/besoinavocat.ca` (un seul `index.html` qui renvoie au portail; `mail.besoinavocat.ca` y mène).
- Le **domaine supplémentaire** besoinavocat.ca (Domains) et la **zone DNS** (Zone Editor) : le retirer effacerait aussi le DNS et le courriel. Le compte cPanel porte 40+ autres domaines (takatak.ca, mimt.ca, pppmtl.com…).
- Le produit MochaHost lui-même.

## Avant (à lire à l'écran, dans cet ordre)

1. File Manager → `/home/bolonca` : le dossier `ARCHIVE-wordpress-besoinavocat-2026-12-01` existe; `besoinavocat.ca` (racine neuve) existe et contient seulement `index.html`.
2. Domains → besoinavocat.ca : la racine du domaine est bien `/home/bolonca/besoinavocat.ca` (et non le dossier ARCHIVE).
3. Aucun autre domaine ni sous-domaine ne pointe dans le dossier ARCHIVE (Domains, Subdomains).
4. Décision sur `besoinavocatca_backup.zip` (voir plus haut).

## Pendant

File Manager → sélectionner **uniquement** le dossier ARCHIVE → Trash (corbeille). Pas de « Skip the trash ».

## Après (preuves, par lecture en direct)

- `https://besoinavocat.ca/faq` → `portail…/aide` et `https://www.besoinavocat.ca/professionnels` → `portail…/avocat`, toujours 200.
- `https://mail.besoinavocat.ca/` répond encore (racine neuve intacte); un courriel de test arrive à `info@besoinavocat.ca`.
- Zone DNS inchangée (apex `A 31.220.96.134`, MX `mail.besoinavocat.ca`).
- Consigner au journal, avec l'heure et la signature.

## Retour en arrière

Tant que la corbeille cPanel n'est pas vidée : Trash → Restore, puis rien d'autre. Après vidage : irréversible (la base `bolonca_wp817` reste, mais pas les fichiers).
