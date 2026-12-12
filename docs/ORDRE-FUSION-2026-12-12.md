# BesoinAvocat · Ordre de fusion vérifié le 12 décembre 2026

À 11 h 39 HNE (16 h 39 UTC), le portail et main correspondaient à `0328389f5e9510177a5309818f25a8856fa80ca2`. Santé, page de demande et catalogue répondaient HTTP 200. Une seule requête POST vide depuis l’origine du portail a renvoyé **HTTP 503 `INTAKE_UNAVAILABLE`**. Aucun dossier ni demande valide. Le [contrôle informatif de #308](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48902875814/job/150398138412) peut être vert même avec ce 503.

## Séquence pour Matt

1. **[#308](https://github.com/takatakca/BESOINAVOCAT.CA/pull/308) seule en premier** vers `main`. Garder sa branche tant que #316 la cible. Une fusion sur main peut déclencher Coolify après CI. Attendre le SHA de fusion en production. Avec le [script strict 43ecb16](https://github.com/takatakca/BESOINAVOCAT.CA/commit/43ecb166f60ac549592e4279727b61c3cfd2609d), vérifier le SHA complet servi, HTTP 200 sur `/demande` et `/api/catalog`, puis HTTP 400 `INTAKE_INVALID_INPUT` en JSON pour `{}` depuis `https://portail.besoinavocat.ca`. Un 400 sans ce code, un 403 ou un 503 maintient le blocage. Le script existe sur une branche distincte et ne fait pas partie de #308.
2. **[#315](https://github.com/takatakca/BESOINAVOCAT.CA/pull/315)** vers main après relecture du brouillon et CI sur la nouvelle base. Le correctif PostgreSQL s’applique avec celui de #308. La purge PostgreSQL reste désactivée.
3. **[#316](https://github.com/takatakca/BESOINAVOCAT.CA/pull/316)** vers main après relecture du brouillon et CI. Vérifier que le diff décrit exactement les sept fichiers de récupération et d’empaquetage. Ne pas fusionner #316 dans la branche de #308. La restauration réelle reste une opération distincte et autorisée.
4. **[#313](https://github.com/takatakca/BESOINAVOCAT.CA/pull/313)** vers main. Elle reprend la correction de la bulle de #300. Éviter de fusionner aussi #300. #310 est une correction clavier distincte, hors de cette séquence.
5. **[#306](https://github.com/takatakca/BESOINAVOCAT.CA/pull/306) puis [#314](https://github.com/takatakca/BESOINAVOCAT.CA/pull/314)** après validation de Matt et revue de confidentialité. #306 réduit les champs avant acceptation. #314 décrit la projection réduite et les invitations. Confirmer le comportement de #306 sur la version servie avant de publier les textes.

Relire le diff et la CI sur la base effective à chaque étape. Les décisions de fusion et de déploiement restent réservées à Matt.

## Base de #316 selon la méthode d’intégration de #308

- **Historique conservé**. Si `c3097eb` est ancêtre de main après #308, recibler #316 vers main et faire passer la CI. La simulation après #315 a produit sept fichiers modifiés sans conflit.
- **Squash ou autre réécriture**. Un simple reciblage produit quatre conflits dans `purge-intakes`, `verify-documents` et leurs tests. Sur une nouvelle branche propre issue de main après #308 et #315, récupérer les deux commits puis préparer le delta ci-dessous et ouvrir une PR de relève. Conserver l’ancienne branche en l’état.

~~~sh
git diff --binary c3097ebc41c07fd577fad2086b47e5ecd9b86d56 d5580ee53229880feb1a57e1d5a7732d8be1aaac > /tmp/besoinavocat-316.patch
git apply --check --index /tmp/besoinavocat-316.patch
git apply --index /tmp/besoinavocat-316.patch
git diff --cached --check
git diff --cached --stat
~~~

Ce rejeu a été exécuté sur une base synthétique et a donné le même arbre que le chemin qui conserve l’historique.

## Contrôles locaux

Sur l’arbre combiné, Node 24.19.0 et PostgreSQL 17.12 isolé ont validé 122 tests ciblés, quatre ignorés, aucun échec. Six cas simulés de sonde stricte ont donné les résultats attendus. Le test de régression de #316 a d’abord échoué sur l’absence du vérificateur des pièces dans l’archive Passenger. Le Dockerfile omettait aussi cet outil. Après correction, les quatre tests d’archive passent et `verify-documents.mjs --help` fonctionne depuis l’archive extraite. Aucun build d’image du portail exécuté localement.

Aucune fusion, aucun déploiement, aucun courriel, aucun reset. Aucune modification de Stripe, SMTP, secrets, paiements ou DNS.

## État de la CI sur les têtes contrôlées

| PR | Tête | Base | CI | Conflit détecté |
| --- | --- | --- | --- | --- |
| [#308](https://github.com/takatakca/BESOINAVOCAT.CA/pull/308) | `c3097eb` | `main` | 6/6, dont une [sonde informative](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48902875814/job/150398138412) | Aucun |
| [#313](https://github.com/takatakca/BESOINAVOCAT.CA/pull/313) | `ea5e837` | `main` | 5/5 | Aucun |
| [#314](https://github.com/takatakca/BESOINAVOCAT.CA/pull/314), brouillon | `c7727b6` | `main` | 5/5 | Aucun |
| [#315](https://github.com/takatakca/BESOINAVOCAT.CA/pull/315), brouillon | `92ca1da` | `main` | 5/5 | Aucun |
| [#316](https://github.com/takatakca/BESOINAVOCAT.CA/pull/316), brouillon | `d5580ee` | Branche de #308 à `c3097eb` | 5/5 et 15 écrans sans constat | Aucun sur sa base actuelle |

`main` est restée à `0328389`. La suite complète locale sur l’arbre combiné a réussi 772 tests, six ignorés et aucun échec. Le contrôle Chromium local de l’affichage mobile et de l’accessibilité n’a relevé aucun constat. Les 12 tests du site sont également passés. Les tests locaux utilisaient des données fictives. [CI plateforme de #316](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48999161078/job/150711458828) · [QA des 15 écrans de #316](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48999161098/job/150711458819)
