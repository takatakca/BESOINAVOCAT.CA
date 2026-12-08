# Conversion GitHub à l'identique — procédure à l'arrivée de la sauvegarde (préparée, non exécutée)

**Règle absolue (Matt, 6 et 7 décembre 2026) :** le contenu BesoinAvocat est l'information de départ du client, codée à la main. Rien effacé, rien changé : ni fichiers, ni DNS, ni hébergement. Le travail consiste à déposer une copie exacte dans GitHub. Cette fiche ne modifie rien ; elle prépare les gestes.

## Déjà dans GitHub (vérifié le 8 décembre 2026)
- `www/content/` : pages WordPress importées et surcharges, inventoriées par `node www/tools/inventory-content.mjs --check` (empreinte `cfa0876d28be6065f07cff759966dfb119325fea1934b26f561bc310a3b8253e`).
- `wordpress/besoinavocat-experience` : code du greffon.

## Manque (hors GitHub)
Thème, bibliothèque de médias complète, base `bolonca_wp817`. Source : `besoinavocatca_backup.zip` (~293 Mo, 28 octobre 2026) dans `/home/bolonca/ARCHIVE-wordpress-besoinavocat-2026-12-01`, ou une session cPanel/FTP. Geste du propriétaire.

## À l'arrivée du zip ou de l'accès
1. **Ne rien déplacer ni supprimer à la source.** Travailler sur une copie, dans un dossier neuf et vide. Ne lancer aucun script venant de l'archive.
2. **Empreinte et inventaire d'abord** : `sha256sum besoinavocatca_backup.zip`, puis liste des fichiers (`unzip -l`) ; consigner nombre de fichiers et sommes dans le journal. Comparer avant/après dépôt.
3. **Déposer tel quel**, sans reformater ni recompresser : thème et médias texte/petits fichiers dans un dossier dédié (par exemple `wordpress/original/`), chemins identiques à l'archive.
4. **Limites de GitHub** : fichier de plus de 100 Mo refusé ; le zip entier (~293 Mo) n'entre pas dans un commit ordinaire. Pour le zip lui-même : dossier Drive partagé ou archive hors dépôt, avec son sha256 consigné ici.
5. **Dépôt public : jamais** la base `bolonca_wp817` (données personnelles), `wp-config.php`, clés, sels ni sauvegardes de courriel. Garder la base sur Drive privé ; ne consigner dans le dépôt que son sha256 et son nombre de tables.
6. **Vérifier après dépôt** : relire les fichiers poussés (premiers octets), recalculer les sommes et comparer ; relancer `inventory-content.mjs --check` (l'empreinte du contenu existant doit rester identique) ; contrôler la CI.
7. **Ensuite seulement** : décision de Matt sur la suppression de WordPress (annulée le 6 décembre ; ne rien supprimer sans son ordre écrit).
