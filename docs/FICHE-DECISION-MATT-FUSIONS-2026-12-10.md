# Fiche de décision pour Matt — fusions une PR à la fois (10 décembre 2026)

> **Aucune fusion n'est faite.** Chaque ligne attend votre **oui** (ou non). Chaque fusion redéploie le portail (Coolify, après CI verte de `main`). Contenu client BesoinAvocat : aucune de ces PR n'y touche (vérifié par liste de fichiers). Détails et preuves : `docs/RAPPORT-ORDRE-FUSION-CI-2026-12-10.md`, risques : `docs/ORDRE-DE-FUSION-RECOMMANDE-2026-12-10.md`.
> État relu le 10 déc. : `main` = `ce19c59`, 18 PR ouvertes.

## Après chaque fusion (à faire avant la suivante)
1. Attendre « BesoinAvocat Coolify deploy » = success (GitHub → Actions).
2. Ouvrir `https://portail.besoinavocat.ca/api/health` : `status: ok`, `databaseEngine: "postgres"`.
3. Test de disponibilité de production vert. En cas de problème : retirer la PR (revert) ou, pour la base de données, voir `docs/BASCULE-POSTGRES-2026-12-08.md`.

## Les étapes, dans l'ordre proposé

| # | PR à fusionner | Ce que ça change pour vous | CI | Touche le journal ? | Votre réponse |
|---|---|---|---|---|---|
| 1 | **#265** Amazon : Premium mensuel seulement | Le catalogue Amazon passe à 3 termes (195,00 / 24,70 / 63,70 $). Rend le kit à signer cohérent. | 11/11 | non | ☐ oui ☐ non |
| 2 | **#263** liens de confidentialité EN/ES en mode Amazon | 4 lignes; les liens EN/ES de la page légale marchent dans l'app Amazon. | 7/7 | non | ☐ oui ☐ non |
| 3 | **#262** `pg` chargé à la demande | Aucun effet visible; utile si retour sur MochaHost. Touche le démarrage : contrôle de `/api/health` juste après. | 5/5 | non | ☐ oui ☐ non |
| 4 | **#280** (réconcilie #255) bulle d'aide | La bulle d'aide ne couvre plus aucun bouton sur téléphone. | 5/5 | oui* | ☐ oui ☐ non |
| 5 | **#282** (réconcilie #261) SMTP seulement | Retire le repli Resend; la production envoie déjà par SMTP. | 5/5 | oui* | ☐ oui ☐ non |
| 6 | **#283** (ou **#284** si #282 est fusionnée) courriel du code depuis avis@besoinavocat.ca | **Inactif** tant que le secret du crochet n'est pas posé; ensuite le code de connexion part de `avis@`. | 5/5 | oui* | ☐ oui ☐ non |
| 7 | **#281** (réconcilie #256) finances TPS/TVQ | Change les montants/taxes **affichés** : relire d'abord. | 5/5 | oui* | ☐ oui ☐ non — décision de prix : à vous |
| 8 | **#278** notes du 10 déc. | Docs seulement (redéploie quand même). **Jamais sans votre oui.** | 5/5 | oui* | ☐ oui ☐ non |
| 9 | #268, #269 (audits docs) | Docs seulement; à relire avant. | — | oui* | ☐ oui ☐ non |

Ne pas fusionner : #270 et #264 (brouillons d'audit), #279 (devenu inutile si #283/#284 est retenu), et le commit `ddf2a72` (ma branche; inutile avec #265). Les PR d'origine #255, #261, #256, #277 : voir « Choix » ci-dessous.

\* **Le journal est en ajout seul** : dès qu'une PR qui l'ajoute est fusionnée, la suivante qui l'ajoute redevient « en conflit » (même fin de fichier). Les étapes 1 à 3 ne touchent pas le journal et restent propres. À partir de l'étape 4, **dites-moi « suivant » et je rafraîchis le brouillon suivant sur le nouveau `main`** (même méthode, journal : garder les deux côtés, CI relancée), en brouillon, sans toucher aux branches des auteurs.

## Choix à confirmer (sans effet tant que vous ne répondez pas)
- Pour #255, #261, #256, #277 : fusionner la **PR d'origine** (après que son auteur a intégré `main`) **ou** le brouillon de réconciliation (#280, #282, #281, #283/#284). Le contenu est identique; seul le journal diffère.
- #277 (étape 6) n'agit qu'après : secret `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`, crochet côté identité TAKATAK, SMTP des avis expédiant depuis `avis@besoinavocat.ca`.

## Gestes qui ne sont pas des fusions (en attente, rien n'est fait)
- **Amazon** (après les étapes 1–2) : confirmer par écrit « Premium mensuel seulement »; console B.2–B.9; copier le `.pem` vous-même; `SIGNER.bat` avec le kit de la CI de `main` après #265 — avant le 4 janvier 2027 (dossier : `docs/AMAZON-DOSSIER-RESOUMISSION-PREPARE-2026-12-10.md`).
- **(855)** : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` après le port du numéro, puis un avocat lié à MIMT clique « Synchroniser le groupe », redéploiement si la valeur change.
- **Conversion identique du contenu client** : fournir l'archive de sauvegarde (ou l'accès cPanel/FTP). **Redirection du domaine principal** : DNS + Coolify.

Signé : Claude (Claude Code, fil « Portal go-live steps »), 2026-12-10. Aucun secret dans cette fiche.
