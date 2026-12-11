# Invitation d'avocat sans inscription — 11 décembre 2026

Décision de Matt (10 décembre 2026, 23:49 EST) : au premier clic sur le lien d'invitation, l'avocat entre DIRECTEMENT dans le dossier invité, en lecture seule, sans créer d'espace ni de compte. La création d'un compte n'est offerte qu'ensuite (« Créer votre compte pour continuer à consulter ces dossiers »), jamais comme barrière avant la première consultation. Matt a constaté que le parcours précédent exigeait la création d'un espace avocat avant de voir le dossier.

## Ce qui change
- `GET /api/guest/invitations/file?code=AV-XXXX-XXXX` : aperçu du dossier (titre, domaine, résumé, état) + liste des pièces (dernière version : nom, type, taille, date, version). Jamais l'identité du client, le hachage, le texte extrait ni les identifiants internes.
- `GET /api/guest/invitations/documents/{id}/download?code=…` : téléchargement d'une pièce de ce seul dossier, toujours en pièce jointe, `Cache-Control: no-store`.
- Aucune session, aucun cookie, aucun membre créé. Le code ne brûle pas (seul le `join` authentifié le fait, comme avant).
- `/invitation` ouvre le dossier et ses pièces dès le chargement; le bouton « Accepter ce dossier » reste une intention journalisée; l'offre de compte vient après.
- Journal : `invitation.guest_file_viewed` et `invitation.guest_downloaded` (sans le code ni l'adresse).

## Garde-fous conservés
Code à 8 caractères (empreinte seulement en base), 14 jours, révocation, réponse 404 identique pour code inconnu/expiré/révoqué/déjà utilisé, limite de 10 essais par quart d'heure par code et par adresse, `X-Robots-Tag: noindex`.

## Point de vigilance (décision de Matt, à confirmer par la revue vie privée)
Le lien d'invitation devient une clé de lecture des pièces du client : toute personne qui le possède peut les lire jusqu'à expiration (14 jours) ou révocation, tant qu'aucun avocat ne l'a utilisé pour rejoindre le dossier. Le client peut révoquer à tout moment. Revue juridique / responsable de la vie privée recommandée avant la mise en service, comme pour toute collecte de données sensibles (AGENTS.md).

## Vérification
`node --test platform/test/*.test.mjs platform/deploy/*.test.cjs` sous Node 24.19 : 698 tests, 697 réussis, 0 échec, 1 ignoré. Nouveaux tests dans `platform/test/guest-invitation.test.mjs`. Aucun déploiement, aucune variable, aucun secret.
