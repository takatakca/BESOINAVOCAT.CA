## Reprise du 12 décembre 2026 · BesoinAvocat

**Reprise à 12 h 49 HNE** · Sur PostgreSQL 17.12 jetable, le test du retour a conservé les demandes fictives. Le banc élargi a réussi 776 tests, six ignorés et zéro échec. Le clavier a été vérifié à 390 et 1 107 px. [Preuves et répétition](VERIFICATION-LIVE-2026-12-12-1249.md)

**Reprise à 11 h 39 HNE** · L’ordre #308, #315, #316, #313, #306, #314 a été simulé sans publication. Après un squash de #308, le delta seul de #316 s’applique proprement. [Ordre et preuves](ORDRE-FUSION-2026-12-12.md)

L’essai local de reprise a restauré une base PostgreSQL 17.12 et quatre fichiers chiffrés associés à six documents fictifs de deux organisations. Le contrôle de la PR nº 308 a détecté la pièce volontairement écartée, puis validé de nouveau les quatre fichiers. La sauvegarde du volume privé en production reste à établir avec Matt. Les décomptes de la base au 11 décembre et les empreintes des fichiers en service sont dans [le relevé de migration](BASCULE-POSTGRES-2026-12-08.md).

Sur la branche #313, Chromium a vérifié la sortie du dossier invité sans défilement et la note d’achat Amazon dans les trois langues à 390 et 1 107 px. Les contrôles de #309 et #310 ont réussi. [Priorités et décisions à prendre](TASK_QUEUE.md)

### Distribution mobile

La [compilation intégrée de la nº 265](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48652948963) correspond aux sources mobiles actuelles. Quatre tâches GitHub réussies et huit tests locaux réussis. Les trois archives ont été téléchargées le 12 décembre et leurs empreintes vérifiées. Les deux APK portent la version 2.1.0, code 101. Le manifeste Amazon contient le récepteur de facturation attendu. Le paquet iOS 2.1.0 build 1 est destiné au simulateur.

Le [kit non signé](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48652948963/artifacts/16461600016) de 112 037 738 octets est annoncé disponible jusqu’au 9 janvier 2027 à 21 h 49 UTC. SHA-256 du ZIP `b9ed55c6b2253017f6b141393991eeebed49f1280434220c0996ee72cdf03904`. L’APK Amazon et l’AAB Play correspondent aux fichiers de la compilation Android et les scripts concordent avec le dépôt. Aucun PEM Amazon inclus. L’identité du compte, la signature et la soumission relèvent de Matt. La date du 4 janvier citée dans les notes précédentes concerne une autre archive.

## Vitrine et portail · 2026-12-10 22:29 UTC · [PR nº 286](https://github.com/takatakca/BESOINAVOCAT.CA/pull/286)

Le journal de branche décrit les corrections et le contrôle local des 16 domaines. Vérifier la dernière CI de la PR et le parcours public. Les résultats de Chromium pour le site Render sont distincts de ceux de www/. Reprise à la dernière entrée du suivi #243. **LIVE non certifié.**

## Resoumission Amazon Appstore — 9 décembre 2026

**Pas terminée.** L'intégration IAP et le kit sont prêts; le run 47489891318 a ses jobs verts et l'artefact `besoinavocat-store-kit` est encore disponible. Les actions de console Amazon, de signature sur le PC de Matt, de resoumission et d'approbation restent à faire. Une contradiction documentaire subsiste sur Premium semestriel vs la décision « Premium mensuel seulement ». Aucun statut LIVE ne doit être annoncé. Voir [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).

# Relève — BESOINAVOCAT.CA

## Monétisation complète (D-041) — 18 novembre 2026 (branche `claude/project-thread-ygkgpu`)

Forfaits client Essentiel (gratuit) / Premium (15 $/mois, 150 $/an), essai Premium 14 jours sans carte, espace compté par compte (1 Go / 50 Go + tranches de 100 Go à 5 $/mois), vidéos réservées à Premium, modules d'intégration 30 $ chacun + abonnement Intégrations 9 $/mois, accès avocat gratuit. Routes `/api/pricing` (publique), `/api/billing`, `/api/billing/checkout`, `/api/billing/portal`; page `/forfaits`; panneau « Mon forfait » dans Réglages; notifications Stripe signées. Rien n'est limité tant que Stripe n'est pas raccordé. À faire : créer les cinq prix, les taux TPS/TVQ et le webhook dans Stripe ALKAO.CA, poser les variables dans Coolify et redéployer (liste dans [MONETISATION](MONETISATION.md) §4).

## Textes légaux en projet — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Sur réponse du propriétaire (20:57 UTC) : numéro public **(855) 3-AVOCAT**, appels facturés à la minute, textes légaux à rédiger par nous. Livrés dans [`docs/legal/`](legal/README.md) : politique de confidentialité, conditions de l'espace avocat, entente Loi 25 avec MIMT, relecture du consentement de la demande guidée avec reformulations (D-037). **Projets à faire valider par un avocat avant publication**; crochets à compléter par le propriétaire (identité légale, responsable PRP, durées de conservation D-030, tarifs). Reste ensuite : publication de la politique sur le WordPress (propriétaire/Mike), lien des conditions dans `/avocat`, signature de l'entente avant d'activer les appels, nouvelle version du consentement si les reformulations sont retenues.


## Parcours complet « préparer son dossier → un avocat l'accepte » — 14 novembre 2026 (branche `claude/project-thread-x6dyq7`)

Inscription libre d'une personne cliente par code courriel (« Créer mon tableau de bord »), domaine de droit + résumé + état *préparation / prêt / accepté* sur chaque dossier, liste « Dossiers prêts à accepter » et bouton « Accepter ce dossier » dans l'espace avocat, domaines de pratique dans le profil de l'avocat, message automatique à la personne à l'acceptation (D-036, [ESPACE-AVOCAT](ESPACE-AVOCAT.md)). 388/388 tests Node, 17/17 Python, 3/3 archive. Aucun paiement (consigne du 13 novembre). Reste au technicien : redéploiement manuel du portail depuis `main` (autodéploiement éteint), `BESOINAVOCAT_EMAIL_OTP_ENABLED=true` avec livraison réelle du courriel, « Enable email signups » chez le fournisseur TAKATAK; au propriétaire : rien de nouveau pour ce lot.


## Réception du portail — 2026-11-07 08:02 UTC

Signé **Codex**. Le propriétaire a demandé de fusionner, pousser et vérifier les dépôts **un par un**, en commençant par BESOINAVOCAT.

Le portail existant a été déployé au code `749d1b05e945df9c10c5fa1277802f51394c5aef` par Coolify `4u9anis5o0p81iw5mkmyr8pn`, terminé à 07:58:19 UTC, conteneur sain. Les 20 routes publiques ont leurs empreintes exactes sur `portail.besoinavocat.ca` et l’hôte HTTPS de diagnostic. Santé 200, API privées anonymes 401, chemins privés 404. L’écran de connexion courant et l’absence d’erreur console ont été vérifiés. Sauvegarde privée créée et vérifiée avant remplacement, volume et habilitations conservés.

La PR documentaire 6 est fusionnée après quatre contrôles verts et identification explicite de sa carte historique. La dernière ligne du journal de la branche backend est réintégrée sans modifier son auteur ni les changements plus récents de main. Aucun fichier applicatif n’est modifié par cette réception.

**Suivi du dernier SHA et de sa CI/déploiement après ces notes** : [issue 45](https://github.com/takatakca/BESOINAVOCAT.CA/issues/45). Le site d’orientation Render reste distinct. La vitrine WordPress, les DNS et le courrier restent inchangés. Livraison réelle du code courriel et session utilisateur à vérifier dans l’issue 5. Les services optionnels restent soumis à leur configuration et aux validations existantes; aucun paiement, appel, intégration ou formulaire supplémentaire n’a été activé. L’automatisation de déploiement reste à vérifier séparément des tâches ignorées en CI.

Les états plus anciens ci-dessous sont conservés comme historique et ne décrivent plus la version du portail après cette réception.


## État de remise du lot local — 30 octobre 2026, 11:34 UTC

**Le portail reste à rétablir par Mike ou l'agent serveur**, désigné par le propriétaire. Dernier contrôle public disponible : réponses 503 à 11:22:04 UTC, avec validation TLS normale. L'agent chargé des dossiers ne poursuit pas d'intervention sur le VPS; la [fiche de diagnostic](INCIDENT-COOLIFY-2026-10-30.md) et l'alerte de coordination lui ont été transmises. Aucun retour de disponibilité confirmé.

**Rattachement réparé avant l'incident :** même propriétaire et produit, trois dossiers accessibles au contrôle serveur, base inchangée (1 362 documents / 3 101 unités). La reconnexion et la recette authentifiée après correction restent ouvertes. **CNESST v2 :** paquet privé testé sur une copie, donnant **4 dossiers / 1 368 documents / 3 128 unités**; aucune importation serveur confirmée.

**Vitrine :** corrections locales des deux images, du lien contact et des formulaires historiques; contenu source préservé. Revue indépendante effectuée, défaut du contrôle de formulaires corrigé et **10/10 tests** réussis. Contrôle visuel de la page professionnelle sur ordinateur effectué, capture privée conservée. La vitrine n'est pas créée sur Coolify et aucun DNS n'est modifié. Publication GitHub, CI et réception distante doivent être consignées par le principal avant d'annoncer une livraison en ligne.

[Réception détaillée et suites](RECEPTION-RATTACHEMENT-2026-10-30.md). Priorité : rétablissement VPS, recette des trois dossiers, import CNESST contrôlé, puis vitrine et bascule DNS avec courrier préservé.

## Historique — alerte consignée à 11:24 UTC

**Le portail est actuellement indisponible.** Le contrôle HTTPS avec validation TLS normale du **30 octobre à 11:22:04 UTC** renvoie 503 pour la page, les ressources et les routes contrôlées; la santé renvoie du HTML au lieu du JSON attendu. Coolify présente aussi des erreurs 500 (limite mémoire de 256 Mio) et 504 sur ses vues. La cause de l'incident n'est pas établie; aucun déploiement concurrent ne doit être désigné comme cause sans preuve.

Le rattachement historique a été réparé **avant** cet incident et le contrôle serveur avait trouvé trois dossiers accessibles; cela ne prouve ni leur affichage après reconnexion ni l'état courant du service. L'accès à la console VPS a été demandé et une alerte de coordination a été envoyée au seul compte du propriétaire. **Priorité : rétablir l'hôte et vérifier le portail avant de reprendre l'import CNESST ou la bascule de vitrine.** Aucun changement DNS ni pièce juridique d'origine par cet incident de contrôle. [Réception et preuves](RECEPTION-RATTACHEMENT-2026-10-30.md) · [Fiche pour l'intervenant VPS](INCIDENT-COOLIFY-2026-10-30.md).

## Historique — point consigné à 11:15 UTC

**Rattachement serveur corrigé, recette utilisateur en attente.** La session active affichait zéro dossier, mais la base active contient bien **trois dossiers, 1 362 documents et 3 101 unités**. Après sauvegarde privée, le seul rattachement d'espace du propriétaire historique a été restauré à l'identique de l'original vérifié : contrôle serveur **3 dossiers accessibles**, fichier en mode 0600, compteurs inchangés. Aucune nouvelle identité ou appartenance créée. La reconnexion est demandée; l'affichage et l'ouverture des pièces après correction restent à confirmer.

**CNESST :** six PDF / 27 pages préparés localement avec provenance; import serveur encore à faire. **Courriel :** TWILO annonce la résolution via Resend à 10:43 UTC et une session active a été observée; les anciennes consignes Maileroo ci-dessous sont historiques, à ne pas réappliquer sans recontrôle. **Vitrine :** WordPress reste public; une ressource Coolify distincte pour `www/` est en préparation. Séparer le courrier de l'apex avant la bascule DNS. Aucune bascule de vitrine confirmée.

Priorité : vérifier la nouvelle session et ses pièces, importer puis contrôler CNESST, déployer et contrôler la copie `www/`, ensuite effectuer la bascule avec continuité du courrier. [Réception détaillée, preuves et limites](RECEPTION-RATTACHEMENT-2026-10-30.md). Le workspace déjà déployé au SHA `a3e20cc` reste inchangé par cette correction.

## Historique — point consigné à 09:52 UTC

**Les cinq correctifs du workspace sont déployés**, au `main` `a3e20ccbadd182fb819337c79e5b931060316af0`, après fusion de la [PR 10](https://github.com/takatakca/BESOINAVOCAT.CA/pull/10). Coolify `ocvuihsmpnffpbabg07r5ekh` affiche **Success** (48 s), application saine à 09:50:48 UTC. Le contrôle HTTPS du 30 octobre à 09:51:42.941 UTC, avec validation TLS normale, obtient 200 pour la page, la santé et les trois fichiers publics; leurs empreintes correspondent exactement à ce `main`. Les dossiers anonymes restent refusés en 401 et trois chemins privés en 404. Ces preuves de déploiement ne confirment pas la connexion réelle.

**Cause de non-réception confirmée à 09:40 UTC : blocage Maileroo du domaine de test.** Trois messages destinés au propriétaire sont marqués « Suppressed »; l'événement consulté indique un destinataire hors liste autorisée. Son ajout a été refusé car le nombre maximal de destinataires autorisés du domaine de test est atteint; aucune entrée existante n'a été supprimée. Le domaine propre `takatak.ca` est encore inactif, avec vérification DNS SPF/DKIM incomplète. Le quota d'envoi affiché n'est pas consommé : ce refus ne vient pas de ce quota. [Diagnostic et voie de résolution](DIAGNOSTIC-ENVOI-2026-10-30.md). Le blocage fournisseur reste non résolu; réception du code et consultation authentifiée des trois dossiers toujours non confirmées. Aucun DNS ni paramètre SMTP n’a été modifié; aucun nouvel OTP n’a été envoyé. L’ouverture du DNS par le propriétaire ou l’application de la fiche privée par Mike reste en attente.

**Fiabilité livrée :** caméra après fermeture/remplacement, éditeur pendant le chargement, sauvegarde de l’éditeur, réponse tardive d’envoi vidéo et décompression DOCX bornée. Code `7a920ee`, notes `c272e49`, puis fusion `a3e20cc`. Contrôles : **276/276 tests plateforme**, dont **10 de fiabilité inclus**, **12/12 tests du site**, revue indépendante sans bloqueur et QA sur données fictives (éditeur au tiers de l’écran, export DOCX réel). Les six contrôles de la PR sont réussis au SHA `c272e49`; après fusion, validation, Chromium, vitrine, plateforme et smoke de `main` réussissent. Les tâches de déploiement CI ont été ignorées; le déploiement Coolify a été lancé et contrôlé séparément.

Reprendre par la vérification du domaine Maileroo, le raccordement SMTP et la réception utilisateur. Les cinq correctifs sont déjà fusionnés et déployés; le contrôle en ligne est consigné. [Réception du 30 octobre](RECEPTION-2026-10-30.md). Continuer les notes avant, pendant et après dans GitHub et Drive; préserver les originaux et les 312 annexes.

[Feuille de route premium](VISION-PREMIUM-2026-10-29.md) conservée comme vision non activée, avec portions workspace déjà livrées par D-029.

## Historique documentaire — états antérieurs au contrôle du 30 octobre

Les étapes ci-dessous sont des états datés. Les anciens blocages MochaHost, DNS du portail et code non déployé ne décrivent plus le portail contrôlé le 30 octobre. Les exigences métier et les décisions de produit restent conservées.

**État historique consigné — 29 octobre 2026, connexion à corriger :** la [PR 3](https://github.com/takatakca/BESOINAVOCAT.CA/pull/3) est fusionnée au SHA `ad8e2f4a31ebdafee2bc56acd36e861652d4623c`, six contrôles réussis, avec la réception et le correctif de sauvegarde des cinq tables d’intégration. Le serveur reste au SHA `efef692`; l’accès utilisateur réel n’est pas validé. TAKATAK utilise son propre code courriel/SMS, alors que ce portail demande encore un mot de passe. Le correctif de code courriel Supabase sur `codex/connexion-code-courriel` a réussi 233/233 tests du portail, 12/12 tests du site et 60/60 contrôles ciblés de connexion, avec revue indépendante; il n’est pas encore déployé. Ce code est distinct du code TAKATAK. Le propriétaire est connecté à Supabase : SMTP personnalisé déjà activé (`smtp.maileroo.com:465`), secrets inchangés. Le modèle Magic Link a reçu un code `{{ .Token }}` FR/EN en conservant son lien; sauvegarde effectuée, relecture après rechargement confirmée. Activation désactivée par défaut (`BESOINAVOCAT_EMAIL_OTP_ENABLED`); après contrôle final du modèle et déploiement, la livraison réelle du code puis la connexion restent à tester. Aucun code envoyé, réinitialisation, nouveau compte ou droit ajouté. [Réception et étapes restantes](COOLIFY.md#état-de-lessai-distant--28-octobre-2026).

**Suite du 28 octobre — recherche et dictée :** [validation du second lot](VALIDATION-RECHERCHE-2026-10-28.md). 231 tests Node réussis, recherche globale autorisée et citations, dictée au clic, lecteur amélioré. Trois documents de travail ajoutés dans une nouvelle copie privée du corpus (1 362 occurrences / 1 185 empreintes / 3 101 unités), sauvegarde et restauration contrôlées. La [PR 2](https://github.com/takatakca/BESOINAVOCAT.CA/pull/2) est **fusionnée dans `main` le 28 octobre 2026**, au commit `348d626b76d4adcd874cc7485d2e744006b249c9`. **Corpus restauré et connexion configurée; accès utilisateur réel non validé.** Le microphone physique reste à essayer; IA générative non connectée.

**Réception — 29 octobre 2026 :** [portail HTTPS de test](https://fluzlqgkhifrgkmygknj4mjj.31.220.96.134.sslip.io) redéployé au SHA `efef6921201602ede0139af03bbfb92f43e6f90e`, déploiement terminé à 04:21:20 UTC. Archive et restauration vérifiées par empreintes; trois dossiers, 1 362 documents et 1 185 blobs restaurés, propriétaire `1000:1000`, répertoires `0700`, fichiers `0600`, base initiale préservée. Grants et clé prêts; `/api/health` répond avec `loginConfigured:true`, dossiers anonymes refusés en 401 et trois chemins privés en 404. **Le mot de passe historique a été refusé; TAKATAK utilise désormais un code courriel/SMS personnalisé. Ne pas répéter l’essai de cet ancien mot de passe. Le correctif de code courriel du portail est testé, mais pas encore déployé; la livraison du code et la connexion réelle restent à valider. Aucune consultation authentifiée des dossiers n’est confirmée.** Recherche, téléchargement et persistance en session réelle restent à contrôler. [État et suite](COOLIFY.md#état-de-lessai-distant--28-octobre-2026).

**Historique du premier lot du 28 octobre, désormais intégré :** [preuve et limites](VALIDATION-LOT-2026-10-28.md). 200 tests Node, 14 tests Python, questionnaire FR/EN, rendez-vous/usages, catalogue optionnel sans paiement, inventaire des contenus. L’application de test et le corpus sont désormais installés; la connexion réelle reste à valider. La présentation est réservée au propriétaire.

Contrôle daté du 28 octobre : le site d’orientation Render, dont le contenu `site/` est inchangé, a été republié au commit `348d626b76d4adcd874cc7485d2e744006b249c9`; les sept URL du smoke public passent. Ce contrôle ne valide pas le portail Node ni les dossiers privés.

## Reprise du 28 octobre — code intégré, configuration en cours

Lire [la liste destinée à Mike](DEV-A-FAIRE-2026-10-28.md) et les ajouts courants de [PROJECT_STATUS](PROJECT_STATUS.md). Mike termine le DNS; l'agent construit et teste le code dans GitHub, sans intervention WordPress. Vitrine `www/` avec contenu conservé, backend Node `platform/`, identité TAKATAK et corpus privé séparé du dépôt public.

L'identité existante du propriétaire a été confirmée en lecture seule dans TAKATAK. Les grants et trois appartenances au corpus préparé concordent; reçu dans le OneDrive privé. Cela n'est pas une connexion au portail de production ni une vérification de mot de passe. Le serveur est configuré et le corpus restauré; la recette authentifiée reste non validée. Le mot de passe historique a été refusé; TAKATAK utilise maintenant son propre code courriel/SMS. Le correctif du portail est testé et relu. Le SMTP personnalisé est activé, secrets inchangés; le modèle avec code a été enregistré et sa relecture est en cours. Le correctif doit ensuite être déployé avant le test réel de livraison du code, de connexion et de consultation des trois dossiers, recherches et téléchargements.

Les connecteurs sont optionnels pour chaque client; Zoom doit utiliser son autorisation OAuth, pas collecter son mot de passe dans BesoinAvocat. Le prix d'installation évoqué de 50 CAD est un exemple à confirmer. Chat interne, intégrations externes, frais d'usage et honoraires restent des rubriques distinctes.

Les sections ci-dessous sont historiques; leur consigne d'arrêt est levée. L'ancienne automatisation reste en pause : ce travail est celui du chat actif.

État de fin de session du 26 octobre 2026 : notes seulement, puis arrêt. **Lire en premier [REPRISE-SUIVANTE-2026-10-26.md](REPRISE-SUIVANTE-2026-10-26.md)**, puis [AGENTS.md](../AGENTS.md), [AGENT_HANDOFF](AGENT_HANDOFF.md), [PROJECT_STATUS](PROJECT_STATUS.md) et [TASK_QUEUE](TASK_QUEUE.md).

## Priorité du propriétaire

**Faire fonctionner le backend et son accès aux dossiers avant de poursuivre la vitrine.** WordPress reste sur besoinavocat.ca; le portail Node est distinct sur portail.besoinavocat.ca; Render conserve le site d'orientation indépendant.

## État réellement acquis

- Code CI `5a230e52c758a626f31be24abeef2cce5242b3c1` : quatre runs verts, 133 tests Node, 12 Python et trois suites PHP; liens dans [PROJECT_STATUS](PROJECT_STATUS.md).
- Les anciens pointeurs `codex/espace-client-avocat` à `ee27831` et `main` à `b56d027` sont conservés comme historique du contrôle précédent, pas comme état courant du nouveau code.
- **WordPress 0.2.1 installé avec succès via l'interface WP.** La 0.2.0 avait été contrôlée visuellement pour les prix 100/300 CAD et les articles 2186/4663/5082/5715. La 0.2.1 remet le CTA orange dans le flux normal; **contrôle visuel final du bloc prix à faire**. Funnel désactivé. Articles, informations, URL et sauvegardes conservés.
- Portail Node technique créé chez MochaHost sous Passenger/Node 24.22.1. Le contrôle HTTP courant confirme health 200 (`mode: pilot`, `identityConfigured: false`) et dossiers anonymes 401. **La v2 connexion/corpus n'est pas installée : archive refusée par l'antivirus MochaHost.**
- Corpus importé localement, sauvegarde vérifiée puis restaurée localement; copie privée distante avec empreinte concordante. **Aucune restauration ni activation du corpus dans le portail distant.** Originaux et paquet de 312 annexes inchangés.
- Configuration privée préparée, mais **aucun test réel de connexion utilisateur ou de consultation du corpus en production**. Ne pas annoncer que son mot de passe a été configuré.
- Render contrôlé par API : service `srv-db7srnmi0phs73ahkue0`, déploiement `dep-db8qsb6k1f9s73epefs0` live au SHA de `main`; publication de `site/`, autoDeploy actif. Le smoke public du 26 octobre réussit.

## Prochaine étape

Obtenir l'analyse du paquet v2 exact refusé par MochaHost, sans contourner l'antivirus. Après résolution documentée : installer la version validée, contrôler les protections, faire utiliser l'identité TAKATAK existante, restaurer le corpus en destination privée contrôlée puis vérifier les trois dossiers, pièces, citations et déconnexion. Raccorder ensuite la vitrine au portail réellement utilisable. Les détails et preuves sont dans [DEPLOYMENT](DEPLOYMENT.md) et [CPANEL_NODE](CPANEL_NODE.md).

Le module WordPress `funnel` est installé mais **désactivé**; la réception Node n'est pas activée. Le contrôle visuel final des prix 0.2.1 reste à reprendre. Aucun formulaire, paiement ou accès ne doit annoncer un succès qui n'a pas eu lieu. Pas de nouvelle permission ni autorité de mots de passe parallèle.

## Conditions de produit

Demandes clients **toujours gratuites**. Avocats : **100 CAD/semaine ou 300 CAD/mois**, **crédits IA en supplément**; honoraires juridiques distincts. Ces conditions remplacent « prix à définir », sans activer souscription, facturation, IA ou voix. Téléphone de contact : **514-825-2825**, sans assistant automatisé annoncé.

Préserver informations, articles, originaux, preuves contraires, URL et codes; corriger seulement les anciennes marques d'opérateur ou affiliations promotionnelles injustifiées. Les cabinets cités dans des articles ne deviennent pas des partenaires. Les doublons et versions ne s'additionnent pas; les OCR restent à contrôler sur les pièces.

Aucun Git, déploiement, compte, mot de passe ou état du dossier juridique n'a été modifié par cette mise à jour des documents.

## Clôture du lot contact et WordPress 0.2.1

Installation WordPress réussie et CI du code verte, y compris PHP; contrôle visuel final 0.2.1 ouvert. Node v1 reste à `identityConfigured: false`, v2 bloquée par l'antivirus, sans contournement. Aucun accès réel au corpus validé. Voir [INTAKE_QA.md](INTAKE_QA.md) et [WORDPRESS_QA.md](WORDPRESS_QA.md).

Le mode Amazon avait un défaut de navigation vers les politiques EN/ES; PR #263 ajoute `/privacy` et `/privacidad` à la liste blanche. CI en cours, non fusionnée/non déployée : après fusion, vérifier le déploiement Coolify et tester les trois liens avec `?app=amazon` avant resoumission. Voir [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).

PR #265 aligne l'app et le catalogue Amazon sur la décision de Matt « Premium mensuel seulement »; les SKU Premium semestriel/annuel restent acceptés seulement pour d'anciens reçus, pas proposés. Le kit 47489891318 n'est plus à signer/soumettre; un nouveau build Amazon est requis après fusion de #265. Voir [AMAZON-RESOUMISSION-2026-12-09](AMAZON-RESOUMISSION-2026-12-09.md).


## Suivi Amazon Appstore — 2026-12-09 22:07 UTC (17:07 Montréal)

Vérification GitHub en lecture seule des têtes PR (aucune fusion, aucun déploiement, aucune action Amazon) :

- [PR #263 — confidentialité EN/ES](https://github.com/takatakca/BESOINAVOCAT.CA/pull/263), tête `74976d1c295b7cf74b571714002821605786a6af`, toujours ouverte et non fusionnée. Tous les contrôles de la PR sont maintenant terminés avec succès : `qa-sweep` (run [48369379108](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48369379108)), `chromium` (48369379375), `platform` (48369379368), `validate` (48369379097) et `storefront` (48369379109). Résultat vérifié : 5/5 jobs applicables réussis.
- [PR #265 — Premium mensuel seulement](https://github.com/takatakca/BESOINAVOCAT.CA/pull/265), tête `c8962875ac3b70a54158a4b26a81a50a0dc19c80`, toujours ouverte et non fusionnée. `qa-sweep` (run [48370537454](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370537454)), `chromium` (48370535796), `validate` (48370536088) et `storefront` (48370535971) réussis. Deux échecs bloquants identifiés dans les journaux :
  1. Job `check`, run [48370536151](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370536151), échoue au test mobile « Amazon: only owner-approved terms are requested and displayed » : import de `platform/lib/db.mjs` via le test mobile, puis `ERR_MODULE_NOT_FOUND: Cannot find package 'pg'` dans l'environnement mobile.
  2. Job `platform`, run [48370537380](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370537380), échoue dans `platform/test/deploy-readiness.test.mjs:115` : l'assertion de catalogue attend encore `ca.besoinavocat.premium.semestriel`, alors que la décision du propriétaire et le code de PR #265 excluent désormais ce terme du catalogue offert.
  3. Les jobs `android`, `ios` et `store-kit-windows` du workflow natif [48370536151](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/48370536151) ont été `skipped`; ils n'ont pas produit de nouveau kit. Ne pas considérer le build natif comme réussi.

Suite : corriger ces deux incompatibilités de tests sur la branche PR #265, puis relancer/vérifier CI; attendre ensuite les builds natifs réellement exécutés. Le kit 47489891318 demeure obsolète et ne doit pas être signé ni soumis. Aucun PR n'a été fusionné; aucune resoumission Amazon, aucun paiement/achat, mot de passe, certificat ou PEM n'a été utilisé. Google Drive demeure `DISABLED_BY_ADMIN` et n'a pas été retenté. Mission toujours non terminée; courriel « TERMINÉ » non envoyé tant qu'Amazon n'a pas approuvé la resoumission.


### Suivi en cours — correction PR #265 (2026-12-10 01:28 UTC / 2026-12-09 20:28 Montréal)

- Décision de Matt (2026-12-09 17:37) appliquée : Premium Amazon mensuel seulement; essai avocat payant avec carte refusé. Aucun essai payant, achat, paiement ou saisie de carte.
- PR #265 reste ouverte et non fusionnée; branche `codex/amazon-premium-monthly-only-2026-12-09`, tête actuelle `b12082f5a35c58da694264411c1d396a9897206a`.
- Correctif mobile : le test unitaire ne charge plus `platform/lib/billing-amazon.mjs`/son import DB; il teste uniquement les trois SKU offerts, et les tests serveur vérifient séparément la reconnaissance historique. Ceci retire la dépendance `pg` de l'environnement mobile.
- Correctif deploy-readiness : l'assertion de catalogue attend les trois SKU offerts et vérifie que Premium semestriel/annuel ne sont pas proposés; la reconnaissance de reçus historiques reste testée côté serveur.
- CI de la tête `b12082f5` : `check` réussi (npm ci, TypeScript, tests unitaires, export Expo Android/iOS); `platform` réussi; `validate`, `chromium` et `storefront` réussis. `qa-sweep` encore en cours au moment de cette note.
- Workflow natif `48448088410` : jobs `android` et `ios` ont réellement démarré et sont encore en cours; `store-kit-windows` attend la fin d'Android. Aucun résultat final ni artefact natif n'est encore certifié.
- Aucune fusion, aucun déploiement, aucune action Amazon, aucun paiement/achat, aucun essai avocat par carte, aucun certificat/PEM/mot de passe réel ni signature de production. Le workflow CI prévoit des tests de signature avec clés temporaires de test seulement; aucun trousseau ni signature de production n'a été utilisé par cette mission.
- Google Drive demeure `DISABLED_BY_ADMIN`; aucun accès ni nouvel essai. Notes maintenues dans GitHub uniquement. Courriel TERMINÉ non envoyé : aucune approbation Amazon n'a été obtenue.


### Relance finale — vérification CI et sécurité de signature (2026-12-10 06:55 UTC)

- PR #263, tête `74976d1c295b7cf74b571714002821605786a6af`: contrôles applicables terminés avec succès, dont platform, validate, storefront, Chromium et QA sweep (run QA `48369379108`). PR ouverte/non fusionnée.
- PR #265, tête précédente `b12082f5a35c58da694264411c1d396a9897206a`: CI terminée verte, y compris Android, iOS et Windows; QA sweep sans constat. Artefacts Actions présents: Android `16355673375`, kit `16355638377`, iOS simulateur `16358365053`, captures QA `16355872365`. Ces artefacts sont des preuves de build, PAS des livrables signés autorisés.
- Audit des journaux : le run natif précédent a créé une clé jetable, un faux PEM de test et a exécuté SIGNER.ps1/jarsigner/apksigner dans le job Windows; Android Gradle a également exécuté des tâches de signature release. Ceci contrevient à la consigne stricte « ne rien signer ». Les artefacts du run `48448088410` sont donc mis en quarantaine logique et ne doivent pas être soumis ni distribués.
- Correctif CI sur la branche PR #265 : suppression des tests de signature jetable et remplacement du job Windows par une validation de présence/absence de fichiers sans exécuter le signataire; ajout d'une étape de retrait des directives signingConfig Gradle avant build. Commit(s) `390e800b9e5981c09eef44505ef16d6edc3211a7`, `5c0717a2dcf1586ec23d0d186e9cb7e2ffa05570`, `0fcc83328253ccb908c1b4015c0568ee07d767de`; correction automatisée de chemins d'artefacts au commit `50f1d40d26a4ccee01de99fe4d08b385853e8c54`.
- Au dernier contrôle, la tête PR #265 est `50f1d40d26a4ccee01de99fe4d08b385853e8c54`; PR ouverte/non fusionnée. Le nouveau run `48489865408` (mobile natif) est encore en cours; platform, Chromium, storefront et QA sweep sont également en cours. Aucun résultat de build non signé n'est certifié pour cette nouvelle version. Attendre tous les contrôles avant de qualifier le kit.
- Drive vérifié via le répertoire d'intégrations : Google Drive `DISABLED_BY_ADMIN`, installation indisponible; aucune note Drive ne peut être lue/écrite. Notes déposées dans GitHub seulement.
- Amazon : aucun accès authentifié à Developer Console dans cette session (le navigateur connecté a refusé l'accès). Selon la documentation officielle Amazon, la soumission exige un APK/AAB pour Fire OS, les champs App Setup complets, les IAP requis, puis « Submit for review »; les statuts Approved et Live on Appstore sont distincts. Aucune preuve de console, soumission, approbation ou publication live n'est disponible.
- Blocage propriétaire : les binaires de production Amazon doivent être signés et embarquer la clé publique Amazon obtenue depuis la console; la consigne actuelle interdit explicitement signature, mot de passe, certificat et PEM. Ne pas contourner. Matt doit autoriser explicitement une procédure de signature sur son PC, qu'il exécutera lui-même sans communiquer la clé privée ni mot de passe; puis il doit ouvrir la console Amazon et fournir les preuves de statut/validation. Le binaire iOS simulateur n'est pas un artefact Amazon.
- Aucun merge, aucun upload ni clic de soumission Amazon, aucun paiement/achat, aucun essai avocat payant/carte, aucune signature de production. Courriel « TERMINÉ — BesoinAvocat Amazon (resoumission App Store) » non envoyé.


### Vérification finale run natif #48489865408 et préparation Matt (2026-12-10 16:05 UTC / 11:05 Montréal)

- PR #265 HEAD `50f1d40d26a4ccee01de99fe4d08b385853e8c54`, toujours `open`, `merged=false`.
- Run natif `48489865408` : `completed/success`. Jobs check `148957980881`, Android `148958439862`, iOS simulateur `148958439866`, Windows store-kit `148964886589` : tous success. Contrôles de la même tête : 12 check-runs (11 success + Cursor Approval Agent neutral); QA sweep `48489865520`, platform `48489865380`, chromium `48489865318`, validate `48489865378`, storefront `48489865423`, platform `48489859914`, storefront `48489859928` : success.
- Inspection des artefacts téléchargés et de leurs ZIP : Android artefact `16375282037`, SHA ZIP `3918d1cace963238fd64692bf81ac56cff996a2384b3f19145c857a726f04034`; Amazon APK SHA `7a3975fce1cb4ecf8471bcdcf93efe792ce67261de941275676934cacdddc046`; APK natif SHA `ce2961eb37bd9d421501e4cc1a89d25c5d26f5e73456943f0e3336ca21d25216`; AAB SHA `d0187a51bc56aa6faa6ea4f664233cb660847158e85f8d5ff566188ecebe613a`. Aucun META-INF signature file, aucun APK Signature Scheme v2/v3 block, aucun PEM, keystore ou JKS.
- Kit `16374518606`, SHA ZIP `997a9b312aae33e84ed9f5f4df7278936712bbc3639a7c4cc87087ce0976f6a2`; contient les deux binaires non signés, notice, SIGNER.bat/.ps1 et apksigner.jar; aucun matériel de signature. Le job Windows indique exactement « Unsigned store kit contents verified. No signing command was run. » Les scripts de signature sont présents mais non exécutés.
- iOS `16376435307`, SHA ZIP `b2e1e4c21a9bd1f696d7a1207296773935eee327d59dd05a2ade0a8224eb58f0`; archive simulateur interne SHA `b3ee6c449e6e09dd61b7101bf8883216ff61c0b5a51081aaf21eb67336cbeb45`. Xcode utilise `CODE_SIGNING_ALLOWED=NO`; pas de signature au niveau de l'app, pas de profil de provisionnement, certificat ou PEM. Des frameworks précompilés embarquent leurs propres signatures tierces. Ce n'est pas un binaire App Store.
- Android a supprimé 2 directives `signingConfig` avant les builds release; les contrôles ont confirmé la variante Amazon `-PbesoinavocatStore=amazon` et le manifeste IAP. Le binaire Amazon ne contient cependant pas `AppstoreAuthenticationKey.pem`; ce PEM public spécifique à l'app est requis par le SDK/IAP selon la documentation Amazon. Les binaires non signés ne sont donc PAS prêts à soumettre. Aucun PEM, aucune signature et aucun upload n'ont été faits.
- Nouveau document de préparation créé : `docs/AMAZON-VERIFICATION-MATT-2026-12-10.md` (commit `dfb37abd1d4e03541a64d43fb1bac1a1e9eb78e0`). Il décrit l'identité du compte à confirmer, les captures redigées à fournir, le brouillon/app IDs historiques à confirmer, les sections de console et les blocages. L'identité individuelle et l'e-mail du titulaire ne sont pas présents dans les notes; ne pas les deviner. Les notes historiques indiquent Groupe TAKATAK / Quadro Holdings Ltée.
- Décision IAP confirmée dans `mobile/src/lib/amazon.ts` et `platform/test/deploy-readiness.test.mjs` : trois SKU offerts seulement : `ca.besoinavocat.membre.mensuel`, `ca.besoinavocat.membre.annuel`, `ca.besoinavocat.premium.mensuel`. Premium semestriel/annuel exclus des offres. La fiche historique `docs/AMAZON-IAP-SETUP.md` a reçu un avertissement explicite (commit `a7420f9cdb6f7d7ee63a5a3fb96aa798bad4e795`) indiquant que sa section Premium semestriel est supersédée.
- Google Drive revérifié dans le catalogue de connecteurs : `DISABLED_BY_ADMIN`, `NOT_AVAILABLE`, `installed=false`. Aucune lecture ni écriture Drive possible; aucune tentative répétée. Notes GitHub seulement.
- Amazon Developer Console non accessible dans cette session; aucune identité de compte, statut IAP, brouillon, statut de refus ou identité verification n'a été relu en direct. Préparation demandée à Matt : montrer (captures partiellement masquées) User Permissions / Administrator (owner), My Account, Company Profile, statut identity verification, App Setup, In-App Items des trois SKU, Release Tracks et message de rejet. Toute photo de pièce d'identité, mot de passe, OTP, donnée bancaire/fiscale ou secret doit rester directement dans Amazon et ne pas être transmise au chat/GitHub/Drive/courriel.
- Aucun merge, aucun changement de production, aucun upload, Submit IAP, Submit for review, resoumission, signature, achat ou communication externe. Aucun courriel envoyé; consigne actuelle exige le oui explicite de Matt avant tout envoi externe. Délices d'Aden reste définitivement arrêté et n'a pas été touché.
