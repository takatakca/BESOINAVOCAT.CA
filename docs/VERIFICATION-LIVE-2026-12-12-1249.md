# BesoinAvocat · Vérification et répétition de mise en service

## Production · 12 décembre 2026, 12 h 43 à 12 h 48 HNE

Le portail et `main` sont à `0328389f5e9510177a5309818f25a8856fa80ca2`. `/api/health`, `/demande` et `/api/catalog` répondent HTTP 200. Un POST vide depuis l’origine du portail renvoie **HTTP 503 `INTAKE_UNAVAILABLE`**. Aucun dossier réel ni formulaire complet soumis. Le script strict des sessions confirme PostgreSQL, HTTP 401 sans session et HTTP 401 avec une session inconnue.

**Deux conditions distinctes à vérifier.** Le catalogue LIVE version `2026-11-27.1` annonce `intake.enabled=true` et `intake.request.enabled=false`. Le formulaire court est donc affiché mais sa réception est bloquée par le 503. Le questionnaire détaillé reste fermé indépendamment du correctif du compteur. Les versions de consentement exposées sont `2026-10-26.1` (court) et `2026-11-04.1` (questionnaire). La présence du texte dans le catalogue ne signifie pas que le mode guidé est ouvert.

## Répétition locale avec la seule PR nº 308

Node 24.19.0, PostgreSQL 17.12 jetable, HTTPS local et certificats temporaires. Aucune donnée réelle. Même origine, même base et même volume local à chaque redémarrage. Sonde stricte de [43ecb16](https://github.com/takatakca/BESOINAVOCAT.CA/commit/43ecb166f60ac549592e4279727b61c3cfd2609d), avec le SHA intégral attendu à chaque étape.

| Version testée | Demande vide | Observation |
| --- | --- | --- |
| `0328389` | 503 `INTAKE_UNAVAILABLE` | Panne reproduite |
| `c3097eb` (#308) | 400 `INTAKE_INVALID_INPUT` | Client et professionnel obtiennent 201. Rejeu avec les mêmes références, sans doublon |
| Retour à `0328389` | 503 `INTAKE_UNAVAILABLE` | Les deux lignes sont conservées. La panne revient |
| Remise de `c3097eb` | 400 `INTAKE_INVALID_INPUT` | Les demandes existantes restent rejouables |

Avec #308 et le questionnaire désactivé comme en production, le vrai format généré par `demande.js` est refusé par HTTP 503. Les demandes courtes réussissent et le test vide renvoie 400. Dans une variante locale où le mode est ouvert, le même questionnaire reçoit 201. Le rejeu rend la même référence. Le décompte final reste de trois demandes fictives. La conservation sur cette base jetable ne prouve pas celle du volume de production.

## Branche combinée et CI

Sur les cinq têtes ouvertes inchangées, les résultats GitHub sont 6/6 pour #308 et 5/5 chacune pour #313, #314, #315 et #316. Toutes sont sans conflit sur leurs bases actuelles. #314, #315 et #316 restent en brouillon. Les 15 contrôles de #304, #309 et #310 ont également réussi sur leurs têtes. Le sixième contrôle de #308 est informatif et ne certifie pas le formulaire en service.

L’ordre de priorité [déjà consigné](ORDRE-FUSION-2026-12-12.md) reste valable. Pour la vérification élargie, le contenu de #308, 43ecb16, #315, #316, #313, #310, #304, #309, #306 et #314 a été combiné localement, sans publication ni conflit de fichiers. Arbre Git obtenu `54cdd9c47d6ff26c680ee092e38b211b24fe8688`. PostgreSQL 17.12, 776 tests réussis, six ignorés, zéro échec, plus quatre tests d’archive réussis. Chromium local confirme la visibilité de la bulle au clavier à 390 et 1 107 px, avec retrait quand le focus la quitte. Cette combinaison supplémentaire ne change pas l’ordre de livraison de #308 seule et ne publie aucun brouillon.

## Conditions de validation opérateur

1. **Matt** décide de livrer #308 seule puis confirme le SHA servi et la preuve du formulaire vide. Après validation de l’infrastructure, recette des demandes courtes avec des données d’essai autorisées. Un retour à `0328389` ne rétablit pas la réception des demandes.
2. **Matt et la personne responsable de la confidentialité** valident séparément le périmètre et le consentement du questionnaire avant tout changement de `BESOINAVOCAT_INTAKE_REQUEST_ENABLED` conformément à [D-006](DECISIONS.md#d-006--conformité-avant-marketplace). Pour certifier ce parcours, constater ensuite `intake.request.enabled=true` dans le catalogue public puis valider une demande de recette autorisée de bout en bout. Aucun changement de cette configuration dans cette passe.
3. **Matt ou opérateur autorisé** certifie la sauvegarde cohérente réelle de PostgreSQL et des pièces, la copie hors serveur, une restauration isolée et l’étanchéité de la récupération. [Procédure de reprise](COOLIFY.md)
4. **Après les décisions requises**, appliquer l’ordre de fusion documenté, confirmer le comportement authentifié et les textes, et rendre compte des autres dépendances opérateur. [File de travail](TASK_QUEUE.md)

**100 % LIVE non atteint.** Aucun envoi de courriel, achat, paiement, fusion, déploiement, modification de DNS ou secret ni réinitialisation. Seules les notes GitHub et Drive ont été mises à jour.
