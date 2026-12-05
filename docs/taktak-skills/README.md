# Skills TAKATAK — lot 1 (2026-12-01)

Référence partagée de tous les agents TAKATAK, transmise par Taktak (coordination) le 2 décembre 2026.
Les fichiers de ce dossier sont recopiés tels quels, en texte brut (jamais base64). À appliquer en plus des
règles du dépôt (`AGENTS.md`, `docs/JOURNAL-AGENTS.md`).

| Skill | Sujet | Dans ce dossier |
| --- | --- | --- |
| `coordination_taktak` | rôles, notes avant–pendant–après signées, registre lu avant toute vague, Drive à l'instant, une fenêtre par compte, envois un item à la fois | [coordination_taktak.md](coordination_taktak.md) |
| `github_taktak` | poussée en texte brut jamais base64, relecture après poussée | [github_taktak.md](github_taktak.md) |
| `verification_deploiement` | jamais « vérifié » sur lecture partielle, révision servie vs main | [verification_deploiement.md](verification_deploiement.md) |
| `donnees_canoniques_taktak` | téléphones, adresses, heures, taxes RT/TQ par marque, menus v3, prix domaines | texte complet pas encore reçu |
| `suivi_sessions_dev` | Google Login partout, organisations Takatak vs Personal, les cinq postes | texte complet pas encore reçu |
| `envoi_courriel_taktak` | envoi brut Gmail, preuve SENT | texte complet pas encore reçu |

## Comment ce dépôt les applique

- Notes signées avant, pendant et après : `docs/JOURNAL-AGENTS.md` (format daté, nom de l'agent et du fil), copie
  dans le dossier JOURNAL du Drive.
- Relecture après chaque poussée : le fichier est relu sur la branche exacte (`ref`) et ses premiers caractères
  sont comparés avant d'annoncer la poussée.
- Fusion seulement avec la CI verte et l'état « mergeable » revérifié juste avant.
- Aucun secret dans le dépôt : en particulier, `AppstoreAuthenticationKey.pem` reste sur le PC du propriétaire
  (`mobile/.gitignore` ignore `*.pem`) et `SIGNER.ps1` l'ajoute à l'APK Amazon au moment de signer.
- Vérification en direct : un état n'est « vérifié » qu'après lecture complète de la page, de la console ou de
  l'API qui sert la vraie valeur.
