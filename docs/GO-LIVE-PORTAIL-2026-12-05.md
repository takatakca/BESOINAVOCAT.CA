# Mise en service du portail — numéro public MIMT et achats Amazon (5 décembre 2026)

Constat du fil « Portal go-live steps », départ sur `main` `0c6df35`, puis `main` `1c7cdb1` (PR 238 et 239 fusionnées entre-temps). Aucun secret ici : seulement des noms de variables.
Les cases ☐ sont des gestes du propriétaire; rien ci-dessous n'est « fait » sans la preuve indiquée.

## A. Numéro public MIMT — (855) 328-6228

**Code vérifié (tests verts) :** `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` accepte `+18553286228`, `(855) 328-6228`, `1-855-328-6228`;
le numéro est envoyé à MIMT comme `did` du groupe `trouver-un-avocat` à chaque synchronisation (`lib/telephony.mjs`).

**Écarts corrigés par cette PR :**

| Écart | Correction |
|---|---|
| Une valeur invalide (par exemple `(855) 3-AVOCAT`) était ignorée sans rien dire. | `deploy-readiness` la signale en **FAIL**. |
| Rien ne disait si la ligne publique sonne vraiment. | `/api/health` annonce `publicLine: true` seulement quand : clé et secret MIMT, numéro valide, au moins un avocat d'équipe, **et** MIMT a accepté le groupe sur ce numéro (dernière synchronisation avec un avocat actif). Un changement de numéro referme l'indicateur jusqu'à la synchronisation suivante. |
| Les cartes d'accueil (« Téléphonie MIMT », « Groupe Équipe et appels ») ne revenaient jamais. | Elles reviennent d'elles-mêmes, « En ligne », quand `publicLine` est vrai (lot 108). Les textos ne sont plus annoncés. |
| Aucune lecture publique de l'état téléphonie. | `/api/health` : `telephonyConfigured`, `publicLine` (booléens, aucun numéro ni clé). |

**Gestes restants (dans cet ordre) :**

1. ☐ Coolify → portail → Environment (production) : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER=+18553286228` (posée le 3 décembre : vérifier qu'elle y est une seule fois), `BESOINAVOCAT_MIMT_API_KEY`, `BESOINAVOCAT_MIMT_WEBHOOK_SECRET`, `BESOINAVOCAT_TEAM_MEMBERS` (JSON `["tenantId/subject", …]`).
2. ☐ Chez MIMT : `PARTNERS=on`, le (855) 328-6228 importé dans le compte, webhook pointé vers `https://portail.besoinavocat.ca/api/mimt/webhook`.
3. ☐ Après la fusion de cette PR : Redeploy du portail (workflow « BesoinAvocat Coolify deploy », cible portal).
4. ☐ Connecté en équipe : Intégrations › Équipe · appel de groupe → **Synchroniser le groupe**. Au moins un avocat d'équipe doit avoir activé et relié son compte MIMT (Réglages, téléphone).
5. ☐ Preuve : `https://portail.besoinavocat.ca/api/health` répond `"publicLine": true`; le panneau Équipe affiche « Numéro public 855 328-6228 »; un appel réel au (855) 3-AVOCAT fait sonner l'équipe.

Tant que l'étape 4 n'est pas faite, `publicLine` reste faux et l'accueil ne promet rien.

## B. Amazon IAP — vérification de `docs/AMAZON-IAP-SETUP.md` (PR 239)

**Erratum du 9 décembre — décision du propriétaire : Premium mensuel seulement.** Le serveur conserve les 5 SKU dans `AMAZON_SKUS` pour reconnaître les reçus historiques, mais `AMAZON_OFFERED_SKUS`, `amazonCatalog()` et l'app n'exposent que 3 termes : Membre annuel (195,00 $), Membre mensuel (24,70 $) et Premium mensuel (63,70 $). Ne pas créer/soumettre Premium semestriel (253,50 $) ni annuel (507,00 $). La proposition semestrielle précédente est remplacée par la décision de Matt du 1er décembre, confirmée le 5 décembre dans `EN-ATTENTE-MATT-2026-12-01.md`. La clé partagée se lit sous `BESOINAVOCAT_AMAZON_SHARED_SECRET` seulement.

**Écarts corrigés par cette PR :**

| Écart | Correction |
|---|---|
| Aucun moyen de voir à distance si Amazon est ouvert, ni si le bac à sable (reçus de test) est resté ouvert. | `/api/health` : `amazonBilling`, `amazonSandbox` (booléens; `amazonSandbox` vrai seulement si la clé est posée **et** `BESOINAVOCAT_AMAZON_RVS_SANDBOX=true`). |
| `deploy-readiness` ne disait rien d'Amazon. | Ligne `amazon` : clé absente (WARN), clé inutilisable (FAIL), clé posée (OK, liste des SKU acceptés sous le plafond), bac à sable ouvert (WARN « à retirer avant la resoumission »). |

**État du dépôt :** les PR 238 (mode `?app=amazon`, retrait du lien « Ouvrir le portail Web ») et 239 (fiche IAP) sont fusionnées dans `main`. Le mode Amazon des pages d'aide n'est en ligne qu'après un redéploiement du portail.

**Gestes restants (propriétaire seulement) :**

1. ☐ Fusionner cette PR, puis Redeploy du portail (met en ligne `?app=amazon` de la PR 238); vérifier `https://portail.besoinavocat.ca/conditions?app=amazon`.
2. ☐ **Console Amazon → BesoinAvocat → In-App Items → Subscription** :
   - Premium (`ca.besoinavocat.premium`) : terme `…premium.mensuel` seulement (63,70 $ CAD, Monthly), essai gratuit 14 jours. Aucun terme semestriel ou annuel.
   - Membre (`ca.besoinavocat.membre`) : termes `…membre.mensuel` (24,70 $, Monthly) et `…membre.annuel` (195,00 $, Annually), essai 14 jours chacun.
   - Prix posé **par marché (Canada, CAD)**, SKU copiés à l'identique (sensibles à la casse).
3. ☐ **Submit IAP** pour chacun des deux abonnements (3 termes au total). État attendu : « Live » ou approuvé, plus « Incomplete ».
4. ☐ Essais App Tester (fiche §2) : `BESOINAVOCAT_AMAZON_RVS_SANDBOX=true` posée **temporairement** dans Coolify, achats testés, puis **retirée et redéployée**. Preuve : `/api/health` → `"amazonSandbox": false`.
5. ☐ Preuve que le portail vérifie : `/api/health` → `"amazonBilling": true`.
6. ☐ **Copier `AppstoreAuthenticationKey.pem`** à la main (Explorateur) dans `BESOINAVOCAT\AMAZON` sur le PC. Jamais par un agent, jamais dans le dépôt, contenu jamais affiché.
7. ☐ Prendre le kit `besoinavocat-store-kit` de la CI de `main` qui suit la fusion, lancer `SIGNER.bat` (l'APK Amazon est construit avec `-PbesoinavocatStore=amazon`; ne jamais soumettre un APK sans ce drapeau).
8. ☐ Console Amazon → brouillon de la nouvelle version → **Replace** par l'APK signé.
9. ☐ Répondre à Amazon dans le fil du refus (texte suggéré : fiche §4, point 6), puis **Submit for review**.

## C. Ce que cette session n'a pas pu vérifier

- L'état réel de la production : l'hôte `portail.besoinavocat.ca` est refusé par le proxy de la session. Les preuves en direct sont les lignes « Preuve » ci-dessus.
- Les variables Coolify (lecture impossible depuis cette session).
- Le test `platform/deploy/passenger.test.cjs` exige Node 24.19+ : non exécutable ici (Node 22), à lire dans la CI.

## D. État au 6 décembre 2026 (lecture publique en direct)

- `/api/health` : `telephonyConfigured: true`, `amazonBilling: true`, `amazonSandbox: false`, **`publicLine: false`**.
  - Amazon : le portail vérifie les reçus et le bac à sable est fermé. Bon état pour la resoumission.
  - Ligne publique : `publicLine` reste faux tant que le groupe n'a pas été accepté par MIMT sur le numéro avec un avocat actif. **Geste :** un avocat d'équipe (listé dans `BESOINAVOCAT_TEAM_MEMBERS`), relié à MIMT, ouvre Intégrations › Équipe · appel de groupe › « Synchroniser le groupe ». Puis relire `/api/health` : `publicLine: true`, et appel de test au (855) 328-6228. Un agent ne peut ni se connecter en équipe ni appeler.
- Kit Amazon : run 47489891318 (`2739091`), artefact `besoinavocat-store-kit` valide jusqu'au 4 janvier 2027; aucun changement de `mobile/` depuis : pas de reconstruction nécessaire.
- Suppression des fichiers WordPress : [SUPPRESSION-WORDPRESS-2026-12-06.md](SUPPRESSION-WORDPRESS-2026-12-06.md).

### Relecture du 6 décembre 2026 (après la fusion de la PR 244, `main` `ac5f41a`)

- Déploiement Coolify de `ac5f41a` : succès; « Production availability smoke test » et « Platform pilot checks » verts.
- `/api/health` relu en direct (lecture publique, sans cache) : identique à plus haut, **`publicLine: false`**, `amazonBilling: true`, `amazonSandbox: false`, `telephonyConfigured: true`.
- `https://besoinavocat.ca/faq` arrive toujours sur `portail…/aide` (200).
- Kit Amazon : artefacts `besoinavocat-store-kit` (112 Mo) et `besoinavocat-android` valides jusqu'au 4 janvier 2027; aucun commit sur `mobile/` depuis `2739091`. Rien à reconstruire : les étapes B.2 à B.9 sont toutes à Matt (console Amazon, `.pem`, `SIGNER.bat`).
- Ce qui reste, et que seul Matt peut faire : suppression WordPress (fiche ci-dessus, session cPanel ouverte par lui, décision sur le zip), gestes Amazon B.2–B.9, synchronisation du groupe MIMT (A.4).
