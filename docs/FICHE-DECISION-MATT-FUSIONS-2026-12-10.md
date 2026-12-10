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

---
## Mise à jour — 10 décembre 2026, 16 h 30 UTC (CI relue sur GitHub)
`main` = `ce19c590`, 18 PR ouvertes, aucune tête n'a bougé.

| PR | Tête | Base | État GitHub | Vérifications |
|---|---|---|---|---|
| #283 (brouillon) | `59461fb` | `main` | `mergeable: true`, `clean` | platform, qa-sweep, chromium, validate, storefront : **5/5 réussies** |
| #284 (brouillon) | `d19a7ac` | `claude/reconcilie-261-2026-12-10` (= #282) | `mergeable: true`, `clean` | mêmes 5 : **5/5 réussies** |

Les deux touchent 16 fichiers, tous sous `platform/` ou `docs/` (aucun sous `www/`, `wordpress/`, `site/`) : **aucun contenu client**.

### Choix à l'étape 6 (sans effet tant que Matt ne répond pas)
- **#283** : courriel du code (`avis@besoinavocat.ca`), **sans** l'ajout de #261/#282. À fusionner sur `main` telle quelle.
- **#284** : la même chose empilée sur #282. **Ne s'applique qu'après** la fusion de #282; GitHub la rebase alors sur `main` (ou on la rouvre sur `main`). Choisir **#283 ou #284**, jamais les deux.
- Dans les deux cas : inactif sans le secret `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`; rien ne change à l'écran tant que Matt et l'identité TAKATAK ne l'activent pas.

### Risques par étape (court)
1. **#265** : change le catalogue Amazon (5 → 3 termes). Risque faible; conditionne le kit à signer.
2. **#263** : 4 lignes de liens EN/ES. Risque très faible.
3. **#262** : retarde le chargement de `pg`. Risque faible, mais touche le démarrage : relire `/api/health` (postgres) après le redéploiement; retour = revert.
4. **#280** (bulle d'aide) : interface seulement. Risque faible.
5. **#282** (SMTP seulement) : retire le repli Resend; la production envoie déjà par SMTP. Risque faible; vérifier `emailTransport: "smtp"` après.
6. **#283/#284** : code inactif par défaut. Risque faible; le vrai risque est à l'activation (secret mal posé = 401, donc code non envoyé; rien n'est exposé).
7. **#281** : change des montants et taxes **affichés**. Risque moyen (affichage au client) : montants à relire par Matt avant son oui.
8. **#278, #268, #269** : docs seulement, mais chaque fusion redéploie. **#278 : jamais sans Matt.**

### Ce qui attend le oui de Matt (rien n'est fait)
Chaque fusion (une PR à la fois, dans l'ordre ci-dessus), le choix #283/#284, le prix de #281, l'activation de #277, Amazon (« Premium mensuel seulement », console, `.pem`, `SIGNER.bat`), le numéro (855) et l'archive WordPress.
