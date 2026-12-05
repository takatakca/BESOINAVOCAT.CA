# GitHub TAKATAK — poussées et lectures sans corruption
- CLI : /opt/hatch/bin/github — call-read-tool pour lire, call-tool pour écrire. get_file_contents lit main par défaut : toujours passer ref pour une branche.
- Organisation takatakca = 89 dépôts. Noms exacts : takatakca/on2goca (PAS « on2go » = 404) et takatakca/BESOINAVOCAT.CA (casse exacte).
- PUSH : contenu BRUT (utf-8) dans content, JAMAIS base64 — le connecteur stocke tel quel et le base64 corrompt le fichier (incident 2026-11-28, CI rouge). Après CHAQUE push : relire par get_file_contents (branche exacte via ref) et vérifier les premiers caractères avant d'annoncer quoi que ce soit.
- git ls-remote échoue sur les dépôts privés sans credential helper : utiliser le connecteur list_commits (perPage 1) pour les têtes privées.
- Une PR ne se fusionne que CI verte ; revérifier l'état mergeable juste avant la fusion.
- SECRETS : aucune clé privée (.pem), aucun jeton, aucune clé API dans un commit, un message ou un rapport. Chargement par variable d'environnement seulement.
