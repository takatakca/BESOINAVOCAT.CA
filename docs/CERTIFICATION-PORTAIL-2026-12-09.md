# Certification du portail BesoinAvocat — audit de reprise (9 décembre 2026)

## Verdict

**NON CERTIFIÉ — NO-GO production.** L'accès public à la page d'accueil est confirmé, mais l'interface indique explicitement « Connexion non activée ». Les contrôles authentifiés, les droits sur les dossiers et la configuration de production ne peuvent donc pas être certifiés depuis cette session.

## Sources et méthode

- Notes normatives relues : AGENTS.md, README.md, PROJECT_STATUS.md, TASK_QUEUE.md, AGENT_HANDOFF.md, DEPLOYMENT.md, DECISIONS.md, RELEVE.md, JOURNAL-AGENTS.md, CERTIFICATION-110-2026-12-08.md et PARCOURS-CONFORMITE-2026-12-08.md.
- Portail public ouvert en lecture seule : https://portail.besoinavocat.ca/ — centre de commandement visible; texte « Connexion non activée ».
- https://portail.besoinavocat.ca/api/health : lecture via le navigateur web échouée (« URL is not accessible via this tool »). Aucun statut HTTP ou JSON courant n'est affirmé.
- Le connecteur du navigateur local a échoué à s'initialiser. Aucun navigateur local/PC n'a été piloté; aucun navigateur cloud n'a été substitué.
- Contrat inspecté en lecture seule : platform/lib/identity.mjs. L'introspection exige une URL HTTPS, un jeton de service et une réponse JSON stricte avec subject, tenantId, product=besoinavocat et active=true. L'inspection du code ne prouve pas la présence des variables en production.
- Les preuves antérieures (PR 253, commit 35c901e, 655/655 tests, déploiement Coolify w70ztvyexd46ppjc2tfhd9zo) sont historiques et ne prouvent pas le SHA ou l'état courant du runtime.
- Google Drive : DISABLED_BY_ADMIN; aucune tentative de contournement ni nouvelle tentative. GitHub est le registre documentaire de cette session.

## Matrice de certification

| Domaine / critère | État | Preuve disponible | Écart / action nécessaire |
|---|---|---|---|
| Disponibilité page publique HTTPS | PARTIEL | Page d'accueil chargée et centre de commandement visible. | Smoke HTTP complet depuis un environnement autorisé; vérifier chaque page et ressource. |
| Authentification TAKATAK | BLOQUÉ / ÉCHEC VISIBLE | Page publique affiche « Connexion non activée »; note d'alerte du 9 décembre consigne l'absence d'accès Coolify/coffre et de session de test. | Opérateur autorisé vérifie Coolify et coffre sur PC/Work; confirmer URL HTTPS et jeton de service sans les communiquer. |
| Introspection identité / isolation produit | NON VÉRIFIÉ | Contrat de code exige HTTPS, POST sans redirection, Bearer, réponse stricte product=besoinavocat et active=true. | Test réel avec session synthétique; vérifier tenant, produit, statut, jeton invalide, réponse malformée et refus 401/503. |
| Autorisations dossier / cloisonnement tenant | NON VÉRIFIÉ EN PRODUCTION | Implémentation et tests de code présents; pas de session connectée. | Deux comptes/tenants synthétiques; tester lecture, recherche, téléchargement, invitation et mutation croisés; refus et journalisation obligatoires. |
| Confidentialité documents / stockage | NON CERTIFIÉ | Notes historiques de sauvegarde et contrôles locaux; runtime et corpus actuel non consultés. | Confirmer destination privée, permissions, chiffrement, sauvegardes cohérentes, absence de fichiers privés publics et restauration. |
| Sécurité HTTP / secrets / cookies / CSP | NON VÉRIFIÉ | Pas de réponse d'en-têtes ni de configuration runtime actuelle. | Collecter en-têtes HTTPS, HSTS, CSP, cookies Secure/HttpOnly/SameSite, CORS, limites, rate limiting, routes et erreurs. |
| Parcours client et avocat | PARTIEL — BANCS LOCAUX HISTORIQUES | Parcours complets avec identité simulée consignés dans PARCOURS-CONFORMITE-2026-12-08.md. | Recette réelle avec comptes synthétiques, SMTP, offre/acceptation, pièces, échanges, logout et réauthentification. |
| Recherche, pagination, chronologie | CODE CORRIGÉ; PROD NON VÉRIFIÉE | PR 253; 655/655 tests rapportés; banc local 1 024 pièces : chronologie 295 ms → 7 ms. | Vérifier « 25 engagements » / « négociation », pagination et temps réel sur jeu de test en production. |
| Accessibilité | PARTIELLE / NON CERTIFIÉE | Contrôles visuels et de recouvrement mobile consignés; tests historiques Chromium. | Audit WCAG 2.2 AA indépendant, clavier, NVDA/VoiceOver, focus, contraste, zoom/reflow, formulaires et appareils physiques. |
| Performance | NON VÉRIFIÉE EN PRODUCTION | Mesure synthétique locale seulement; lenteurs historiques des panneaux et appels identité. | Mesurer LCP/INP/CLS et latences API sur PC réel et données synthétiques; répéter à froid/chaud. |
| Loi 25 / transparence / droits | PARTIEL | Politique FR/EN/ES et tests publics de consentement/témoins documentés. | Confirmer traitements actifs, sous-traitants, résidence/transferts, conservation, droits, registre d'incident et revue juridique/vie privée. |
| Langues FR/EN/ES | PARTIEL | Sélecteur public et politiques localisées consignés comme contrôlés en production le 9 décembre. | Compléter aide, conditions, suppression et espaces authentifiés; relecture juridique EN/ES. |
| Fonctionnalités tierces | BLOQUÉES / HORS VALIDATION | Assistant IA, DocuSign, identityConfigured et ligne 855 signalés non configurés dans les rapports antérieurs; runtime actuel inaccessible. | Tester chaque connecteur après configuration approuvée; aucun secret ou achat demandé. |
| Relecture indépendante / répétition | NON EFFECTUÉE POUR CETTE PASSE | Relecture des preuves historiques seulement. | Second opérateur indépendant rejoue les tests de production et joint captures/horodatages/IDs sans données personnelles. |

## Concurrent direct : Dossio

Concurrent choisi : **Dossio** (https://dossio.ca/), logiciel de gestion de cabinet québécois. Il cible directement les cabinets d'avocats au Québec et les workflows dossiers, documents, temps, échéances, facturation et portail client. C'est un concurrent adjacent sur le marché des logiciels de pratique; il n'a pas le même positionnement de mise en relation client-avocat.

Constats sur la page publique Dossio consultée le 9 décembre 2026 :
- Positionnement droit québécois, hébergement annoncé à Montréal et accès sur invitation.
- Fonctions annoncées : dossiers/contacts, agenda et délais du Code de procédure civile, temps, débours, facturation TPS/TVQ, migration accompagnée, espace client messages/pièces/factures, export autonome.
- Confiance annoncée : double authentification exigée par défaut, isolation de chaque cabinet dans la base et journal d'audit consultable.
- Prix affichés : praticien seul 59 $/mois, petit cabinet 149 $/mois, cabinet 269 $/mois et cabinet + 399 $/mois. La page comporte aussi un tableau comparatif avec des montants différents selon le mode de facturation; vérifier les conditions avant toute comparaison commerciale.
- Limites reconnues par Dossio : fidéicommis pilote/non offert à tous; Google Agenda en attente; pas d'application mobile native annoncée; signature électronique simple explicitement non certifiée.

| Axe | Dossio (affirmations publiques) | BesoinAvocat (preuves disponibles) | Écart à combler |
|---|---|---|---|
| Sécurité d'accès | MFA obligatoire par défaut. | Authentification TAKATAK non activée/visible comme telle sur l'accueil. | Bloquant : activer et prouver l'identité; décider et tester MFA ou équivalent fort. |
| Résidence des données | Montréal annoncé. | Résidence des bases, pièces, sauvegardes et journaux non prouvée. | Publier une fiche de résidence/fournisseurs après vérification contractuelle et technique. |
| Isolation tenant | Isolation cabinet annoncée en base. | Contrat identité tenant/product dans le code; isolation runtime non testée. | Tests négatifs multi-tenant et rapport indépendant. |
| Audit | Journal consultable annoncé. | Journal d'audit implémenté, mais consultation et exhaustivité production non prouvées. | Recette événements, accès, export, intégrité et rétention. |
| Portail client | Messages, pièces, factures. | Parcours client/avocat partiellement testé en local; session réelle non certifiée. | Valider accès client/avocat, droits, pièces, échanges et logout en production. |
| Gestion de pratique | Délais C.p.c., temps, débours, facturation locale. | Chronologie, pièces, recherche, temps, rendez-vous et intégrations prévues; facturation métier non certifiée. | Prioriser calendrier juridique et facturation si le positionnement l'exige; décision produit requise. |
| Transparence / sortie | Fournisseurs et export autonome mis en avant. | Politique et droits de copie documentés; export opérationnel réel non prouvé. | Vérifier export complet, effacement, portabilité et sous-traitants. |
| Signature | Signature simple OTP, explicitement non certifiée. | DocuSign signalé non configuré; aucune signature réelle testée. | Intégrer et tester selon le besoin, ou décrire les limites sans revendiquer une signature certifiée. |
| Disponibilité / onboarding | Accès sur invitation, essai 2 jours avec carte exigée. | Page publique BesoinAvocat présente « Connexion non activée ». | Résoudre Auth avant onboarding; aucun paiement ou achat dans cette mission. |

Sources concurrentes : Dossio, sections produit, sécurité, prix, comparaison et FAQ, https://dossio.ca/ (consultée le 9 décembre 2026). La page indique que le Barreau du Québec ne certifie aucun logiciel; aucune certification tierce de Dossio n'est déduite.

**Décision sur les écarts :** ne pas ajouter de revendication « certifié », « hébergé au Canada », « MFA », « isolation vérifiée » ou « signature certifiée » sans preuve contractuelle/technique. Les écarts nécessitant une architecture ou une décision juridique relèvent du propriétaire.

## Actions et blocages exacts

1. **Matt / opérateur production** : ouvrir Coolify et le coffre dans une session PC/Work autorisée; confirmer application, dernier déploiement, SHA image/runtime et statut Success/healthy. Ne pas transmettre de mot de passe, cookie, jeton ou clé.
2. **Opérateur Auth** : vérifier la présence des deux variables requises sans les révéler; si absentes, le propriétaire les configure lui-même et déclenche le déploiement autorisé.
3. **Opérateur test** : fournir un compte TAKATAK synthétique et un tenant/dossier de test; effectuer scénarios positifs/négatifs et conserver les captures avec données fictives.
4. **Responsable sécurité/vie privée** : confirmer résidence des données, sous-traitants, rétention, suppression, sauvegardes, journalisation et mesures Loi 25; fournir une approbation écrite.
5. **Relecteur indépendant** : répéter la matrice, vérifier les preuves et signer le verdict.
6. **Décision produit** : confirmer si MFA, hébergement vérifié au Canada et export autonome sont des critères de parité obligatoires; toute dépense ou nouveau fournisseur exige une approbation séparée.

## Règle de clôture

Aucun envoi à un avocat, aucune ouverture de données réelles, aucune annonce de certification et aucun courriel « TERMINÉ » tant que les critères critiques ne sont pas verts avec preuves de production et relecture indépendante. Aucun achat, paiement, mot de passe, secret ou donnée client n'a été utilisé dans cet audit.


## Recontrôle documentaire et état de livraison

- Relecture croisée du rapport et des six notes de statut effectuée avant ouverture de la PR documentaire.
- La racine du portail a été relue une seconde fois : centre de commandement visible et « Connexion non activée ». Les ouvertures web directes de /api/health, /invitation, /privacy, /privacidad, /log-in/ et /confidentialite ont toutes été refusées par l'outil (« URL is not accessible via this tool »); cela ne constitue pas une preuve de réponse HTTP 4xx/5xx du serveur.
- La PR documentaire #270 est ouverte en brouillon : https://github.com/takatakca/BESOINAVOCAT.CA/pull/270. HEAD de branche : a19409c30e39001db28be537e4f319519a556d8e. Au moment du contrôle, aucune exécution Actions et aucun statut de commit n'étaient retournés pour cet événement; la validation CI de cette PR n'est donc pas acquise.
- Aucune seconde personne indépendante n'a rejoué les essais; la relecture croisée de documents par cette session ne remplace pas cette exigence.


Mise à jour documentaire postérieure : les notes de recontrôle ont elles-mêmes ajouté des commits à la branche; le HEAD de PR a donc avancé après les résultats CI cités plus haut. Ces cinq workflows SUCCESS appartiennent au commit `f2228b1e6d9fb74b526ac2758386c3460912b697`, et non nécessairement au HEAD courant. Le dernier recontrôle de PR/Actions doit faire foi pour le HEAD courant; une absence de run sur un commit de documentation ne constitue pas un échec fonctionnel, mais aucune CI n'est revendiquée pour ce nouveau SHA.


## Reprise accès Coolify/coffre — 2026-12-10 15:25 UTC (10:25 Montréal)

- Relecture préalable des notes de certification GitHub effectuée sur la branche `codex/certification-portal-audit-2026-12-09`; Google Drive demeure `DISABLED_BY_ADMIN` selon l'état déjà vérifié. Aucune nouvelle tentative Drive.
- PR #270 recontrôlée : OPEN / DRAFT / NOT MERGED; HEAD `b861dc5efa9e723bb2729cb319ed44da7ee82d13`, 23 commits, 7 fichiers. Aucun workflow Actions retourné pour ce HEAD au moment du contrôle. Les cinq SUCCESS historiques restent attachés à l'ancien SHA `f2228b1e6d9fb74b526ac2758386c3460912b697`, pas au HEAD courant.
- Accès PC/Work : non vérifiable dans l'environnement de cette session. Les seuls outils Browser exposés sont la lecture d'onglets Chat (`list_tabs` / `get_tab_context`); l'outil de pilotage navigateur PC en mode Work (JavaScript) et le mécanisme de transfert vers Work ne sont pas exposés. Il serait inexact de conclure que Coolify ou le coffre sont absents de l'ordinateur de Matt : l'accès local n'a simplement pas pu être inspecté ici.
- Recherche d'intégrations : aucun connecteur Coolify ni coffre 1Password/Bitwarden disponible dans les outils exposés. TinyFish est proposé comme navigateur cloud, non comme accès au navigateur PC local; il n'a pas été installé ni utilisé, afin de ne pas substituer un autre environnement à la demande PC/Work.
- En conséquence : aucun accès Coolify/coffre confirmé, aucun SHA runtime, état de déploiement ou statut health nouvellement vérifié; aucun secret/identifiant/cookie lu ou demandé. Aucun test d'authentification lancé, même synthétique, car aucune session d'administration ni compte synthétique contrôlé n'est accessible dans cette session.
- Travail vérifiable : PR #270 et HEAD recontrôlés; limites d'accès explicitées. Prochaine étape bloquante : Matt/opérateur doit ouvrir Coolify et le coffre dans la session PC/Work autorisée et rendre disponible le pilotage Work. L'opérateur vérifie les variables sans les révéler; ensuite seulement, tests d'identité/tenant/dossier avec comptes et données fictifs, sans mutation de production.
- Sécurité : aucun merge, déploiement, changement production, achat, paiement, courriel externe, mot de passe, secret ou donnée client. Aucun travail sur Délices d'Aden.
- Verdict maintenu : **NON CERTIFIÉ — NO-GO**. Courriel « TERMINÉ » non envoyé : preuves critiques manquantes et aucun oui de Matt pour un envoi externe.
