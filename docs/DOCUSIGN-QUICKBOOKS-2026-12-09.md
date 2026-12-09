# DocuSign / QuickBooks BesoinAvocat — audit de finalisation
Date : 9 décembre 2026
Branche : `chatgpt/docusign-quickbooks-audit-2026-12-09`
Base auditée : `main` au commit `6011fce7ebfed2c62e8d5526875250ca263dd927`
État : **NON TERMINÉ — aucun flux DocuSign ou QuickBooks certifié LIVE dans cette session.**
Périmètre d’intervention : lecture GitHub et comparaison publique; aucun changement runtime, aucune configuration Coolify, aucun secret, aucune connexion fournisseur, aucune donnée client, aucun envoi, aucune signature, facture, charge ou écriture comptable réelle.

## 1. Sources du projet consultées
- `AGENTS.md` : ordre obligatoire des notes, journal append-only, tests avant publication, contrôle de déploiement, aucune déclaration de fin sans preuve; secrets interdits dans GitHub.
- `README.md`, `docs/PROJECT_STATUS.md`, `docs/TASK_QUEUE.md`, `docs/AGENT_HANDOFF.md`, `docs/DEPLOYMENT.md`, `docs/DECISIONS.md`, `docs/RELEVE.md`, `docs/JOURNAL-AGENTS.md`.
- `docs/INTEGRATIONS.md`, `docs/NOTE-DOCUSIGN-2026-11-30.md`, `docs/ETAT-INTEGRATIONS-2026-11-18.md`, `docs/REMISE-INTEGRATIONS-2026-11-07.md`, `docs/BILAN-100-2026-12-01.md`.
- Code : `platform/lib/integrations.mjs`, `platform/lib/signatures.mjs`, `platform/test/signatures.test.mjs`, `platform/.env.example`.
- GitHub : branches, PR ouvertes, commits `main`, Actions récentes. PR #256 « Finances du portail » est ouverte sur une branche distincte; elle ne constitue pas une preuve QuickBooks.

Google Drive : non consulté et non modifié, conformément à l’avis du propriétaire `DISABLED_BY_ADMIN`. GitHub est le seul registre utilisé.

## 2. État technique réellement établi

### DocuSign
**Code présent, fonctionnalité d’envoi présente, mais production et recette réelle non prouvées.**
- `platform/lib/integrations.mjs` déclare DocuSign avec l’action `signature`; l’environnement sélectionne `account-d.docusign.com` en `demo` et `account.docusign.com` en `production`.
- `platform/lib/signatures.mjs` contient le flux eSignature REST v2.1 : envoi d’une pièce sélectionnée comme enveloppe, consultation/actualisation, annulation, récupération du PDF combiné avec certificat de complétion, ajout comme nouvelle version du document du dossier.
- La réception DocuSign Connect valide une signature HMAC sur le corps brut; la documentation prévoit `BESOINAVOCAT_DOCUSIGN_CONNECT_HMAC_KEY` et `/api/webhooks/docusign`.
- Le flux documenté transmet seulement la pièce sélectionnée et les coordonnées du signataire; le statut final et l’empreinte de l’événement sont consignés au dossier.
- Le test `platform/test/signatures.test.mjs` emploie un faux serveur DocuSign local, une clé HMAC factice et un compte synthétique. Il valide le code, pas un compte réel ni une signature en production.
- La note du 30 novembre documente l’erreur antérieure « connexion invalide » et les causes probables : mélange demo/production, secret qui ne correspond pas à l’Integration Key, URI de rappel différente, utilisateur du mauvais environnement. Cette note ne prouve pas que la cause a été corrigée.
- La documentation du lot 109 (1er décembre) exige `BESOINAVOCAT_DOCUSIGN_ENVIRONMENT=production` et des identifiants de production avant toute activation côté client.

**Non vérifié en production dans cette session :** valeur d’environnement Coolify, Integration Key de production, secret associé, URI déclarée dans DocuSign, statut Go-Live du compte, clé HMAC Connect, abonnement de l’endpoint Connect, enveloppe envoyée, signature par destinataire, webhook reçu, PDF signé et certificat réellement versés au dossier.

### QuickBooks Online
**OAuth de connexion présent; création de clients, factures, paiements et écritures comptables absente du code livré consulté.**
- `platform/lib/integrations.mjs` déclare QuickBooks `connect_only`; son propre commentaire précise que l’envoi des clients et factures viendra dans un lot futur.
- L’OAuth demande uniquement `com.intuit.quickbooks.accounting`, récupère le `realmId`, vérifie l’entreprise avec `companyinfo` et expose un handle API (hôte et entreprise).
- L’environnement par défaut est `sandbox`; le code exige `BESOINAVOCAT_QUICKBOOKS_ENVIRONMENT=production` pour ne pas classer le connecteur comme bac à sable. Le lot 109 interdit d’exposer le bac à sable aux clients.
- Aucun module QuickBooks d’export client, création facture, capture/conciliation paiement, création d’écriture ou webhook comptable n’a été trouvé dans le périmètre de code lu. Le scope QuickBooks actuel ne constitue pas à lui seul une autorisation ni une implémentation de paiements.
- Aucun test de flux facture/paiement/comptabilité réel n’est documenté; les tests de connecteurs ne prouvent que l’authentification ou des comportements simulés.

**Non vérifié en production dans cette session :** clés Intuit de production, app Intuit approuvée/publiée et Redirect URI exacte, consentement OAuth d’un cabinet, entreprise/realmId, jetons conservés dans le stockage chiffré, API réelle, facture, paiement, taxes, compte de revenus, grand livre, rapprochement, remboursement ou export comptable.

## 3. Limite métier et juridique à préserver
Les conditions de l’espace avocat dans le dépôt disent que les honoraires et débours sont convenus et facturés directement entre l’avocat et son client; BesoinAvocat ne prélève aucune commission sur ces honoraires. Les taxes, la facturation et la comptabilité en fidéicommis relèvent de l’avocat. Il ne faut donc pas transformer le flux QuickBooks en collecte centralisée des honoraires BesoinAvocat sans décision écrite et revue juridique/comptable. Stripe du portail concerne les abonnements BesoinAvocat, pas automatiquement les factures juridiques.

Avant tout flux réel, il faut documenter le consentement explicite du cabinet pour chaque fournisseur et chaque dossier, la minimisation des champs envoyés, les rôles d’accès, la journalisation, la révocation OAuth, la gestion des erreurs/doublons et la séparation des tenants. Les périodes de conservation et la politique de suppression ne peuvent pas être déclarées conformes sur la seule base du code : D-030 et les champs juridiques à compléter/revoir restent applicables. Le PDF signé et le certificat doivent être conservés avec provenance et empreinte; le statut « à vérifier » du document doit être levé par une personne autorisée après contrôle du document, pas automatiquement.

## 4. Comparaison concurrentielle — Clio Manage (Canada)
Clio est un concurrent direct pertinent pour les cabinets canadiens : gestion de dossiers, documents, facturation, paiements, comptabilité fiduciaire et signature intégrée.
- La page canadienne de Clio affiche un prix de départ de **69 $ CA / utilisateur / mois** pour Starter et un essai de 7 jours sans carte. Les tarifs des plans supérieurs sont sur demande dans la page consultée.
- Clio inclut la facturation, les paiements en ligne, le suivi du temps et la gestion/comptabilité de fidéicommis. Son tableau comparatif indique e-signature mutualisée : 3 sur Starter, 15 sur Core, illimitée sur Signature et Elite; intégration QuickBooks/Xero non incluse sur Starter, incluse à partir de Core.
- La documentation Clio précise que la synchronisation QuickBooks peut couvrir contacts, factures approuvées, transactions en fidéicommis, transactions de paiement et dépenses.
- Clio indique que sa signature électronique est incluse dans l’abonnement via Dropbox Sign; les limites varient selon le forfait.
- BesoinAvocat documente un module d’intégration à 30 $ une fois et l’abonnement Intégrations à 24 $/mois ou 190 $/an; ce tarif ne constitue pas la preuve d’un service DocuSign/QBO déjà raccordé.

**Écarts prioritaires à combler (sans activer ni facturer quoi que ce soit dans cette mission) :**
1. QuickBooks : implémenter le cycle complet contact/client → facture approuvée → paiement reçu/annulé/remboursé → écritures/rapprochement, avec identifiants externes, idempotence, reprises, mapping taxes TPS/TVQ et comptes validés par un comptable.
2. DocuSign : compléter la recette Go-Live + Connect HMAC en production, et démontrer le cycle enveloppe → signataire → webhook signé → PDF + certificat → dossier.
3. Portail : écran de consentement par action, prévisualisation exacte des données exportées, historique de synchronisation, état de rapprochement, erreurs récupérables, révocation et suppression contrôlée.
4. Cabinet : séparation stricte des entreprises QuickBooks et des comptes DocuSign par tenant; aucune facture d’un cabinet visible par un autre.
5. Juridique : revue par avocat de la validité de chaque type de mandat/document et du parcours de consentement; validation par comptable des taxes, comptes, fidéicommis et écritures.

## 5. Blocages précis et gestes nécessaires
| Blocage | Ce qui manque | Qui doit le faire |
|---|---|---|
| Accès à Coolify absent dans cette session | Un opérateur autorisé ouvre l’application du portail et lit les variables d’état sans partager les valeurs secrètes; confirme SHA déployé et dernier déploiement | Matt / opérateur Coolify |
| DocuSign production | Confirmer Go-Live, Integration Key + secret de production dans le coffre/Coolify, URI exacte, Connect configuré sur l’URL de production et clé HMAC stockée côté serveur | Administrateur DocuSign + opérateur Coolify |
| QuickBooks production | App Intuit passée en production et autorisée, clés de production dans Coolify, Redirect URI exacte; aucun secret à envoyer dans Chat/GitHub/courriel | Administrateur Intuit + opérateur Coolify |
| Comptes de recette | Un cabinet et une entreprise QuickBooks synthétiques, un compte DocuSign de test/production explicitement autorisé et un signataire interne consentant; aucun dossier client réel | Propriétaire / cabinet pilote |
| Approbation métier | Modèle de mandat, identité du signataire, consentement, catégories de documents, mapping taxes/comptes et règles de fidéicommis | Avocat responsable + comptable |
| Conservation | Durées D-030, emplacement, accès, export et suppression des PDF signés/certificats/factures/journaux approuvés | Responsable PRP + avocat |
| Déploiement | Autorisation opérateur et fenêtre de déploiement; les workflows Coolify récents observés sur les commits courants sont en attente/annulés, pas preuve d’un déploiement du volet | Opérateur Coolify |

Aucun mot de passe, clé, jeton ou secret n’a été demandé. Ne pas coller les secrets dans GitHub, les notes ou les courriels.

## 6. Plan de recette LIVE requis
1. Contrôler `/api/health` et `/api/integrations` en production avec un compte autorisé; consigner le SHA effectivement servi et les booléens de configuration sans exposer les secrets.
2. DocuSign : connexion OAuth de production; choisir un dossier synthétique et un document de mandat factice approuvé; consentement du testeur; envoyer; signer; vérifier Connect HMAC, déduplication et horodatage; récupérer PDF + certificat; contrôler empreinte, provenance, accès client/avocat et journal; tester refus/annulation et révocation.
3. QuickBooks : connecter une entreprise de test explicitement autorisée; confirmer `realmId`; synchroniser un client synthétique; créer une facture brouillon, la faire approuver par l’avocat; finaliser seulement après accord; enregistrer un paiement de test autorisé, tester webhook/retry/doublon et rapprochement; vérifier taxes et grand livre avec le comptable.
4. Refaire les contrôles avec tenant A / tenant B et vérifier l’absence de fuite croisée; révoquer l’accès; contrôler le cycle de conservation/suppression.
5. Seulement après résultats réels et approbations, mettre à jour les preuves, déployer et recontrôler les URLs de production.

**Critère de sortie :** captures ou URL vérifiable, IDs d’enveloppe et d’entreprise (sans secret), statut fournisseur, horodatage, empreintes des PDF/certificats, IDs de factures/paiements/écritures, tests de tenant et confirmation de déploiement. Aucun de ces identifiants de production n’a été généré dans cette session.

## 7. Conclusion de cette session
- Code DocuSign : implémentation d’envoi/suivi/retour signé présente; tests locaux seulement.
- QuickBooks : OAuth de connexion seulement; factures, paiements et écritures comptables non implémentés dans le code courant consulté.
- Production : non certifiée; aucun accès Coolify ou aux comptes administrateurs fournisseurs dans cette session; l’endpoint public `/api/health` n’a pas pu être lu par l’outil web (retour « Internal Error »), donc aucune assertion LIVE.
- Comparaison Clio : effectuée à partir des pages officielles citées ci-dessous.
- Changements : documentation GitHub seulement, sur branche dédiée; aucun runtime ni fournisseur touché.
- Google Drive : laissé désactivé, aucun nouvel essai.
- Courriel TERMINÉ : **non envoyé**, mission non terminée.

## Sources concurrentielles officielles (consultées le 9 décembre 2026)
- Clio Canada, tarifs et fonctionnalités : https://www.clio.com/en-ca/pricing/
- Clio Help, synchronisation QuickBooks : https://help.clio.com/hc/en-us/articles/9290134235163-QuickBooks-Online-and-Clio
- Clio Help, signature électronique : https://help.clio.com/hc/en-us/articles/9207223181979-Get-Started-With-e-Signatures
- DocuSign Canada, tarifs eSignature : https://ecom.docusign.com/fr-CA/plans-and-pricing/esignature
- QuickBooks Canada, tarifs : https://quickbooks.intuit.com/ca/pricing/


## Addendum de re-vérification — 2026-12-09 21:47 UTC

### PR #269 et GitHub Actions
- PR #269 toujours **OPEN**, non fusionnée, head `b4e3d32122c8861438e1b3364159d94fc0405636`, branche `chatgpt/docusign-quickbooks-audit-2026-12-09`; 8 commits, 7 fichiers modifiés, +144/-0 au dernier contrôle. Aucun merge ni déploiement déclenché.
- Cinq checks du SHA de tête sont terminés avec succès : `platform` (run 48371376097), `qa-sweep` (48371376185), `storefront` (48371376009), `validate` (48371375914), `chromium` (48371375861).
- `Cursor Approval Agent` est `completed / neutral`, pas un succès : son lancement a échoué parce que le solde prépayé de l'intégration Cursor est épuisé. Aucun paiement n'a été effectué ni demandé.
- L'API de statut combiné de ce SHA répond encore `pending` avec une liste de statuts vide, malgré les cinq check-runs verts. Conclusion à annoncer précisément : 5/5 checks CI utiles verts; le contrôle Cursor est neutral; statut combiné pending. PR laissée ouverte.

### Relecture de code — DocuSign
- `platform/lib/signatures.mjs` (blob `e30d06110e5a4758ae0d4c8c82e5d8f9c5310c74`, 196 lignes) contient bien le flux d'enveloppe eSignature REST v2.1 : document choisi du dossier, destinataire, statut envoyé; actualisation; annulation; récupération `documents/combined?certificate=true`; dépôt du PDF comme nouvelle version avec état de révision `a_verifier`; historique append-only et audit.
- L'envoi utilise le compte DocuSign du signataire OAuth courant; l'accès est limité aux responsables/avocats du dossier et seul l'expéditeur peut agir sur son enveloppe. Le code ne statue pas sur la suffisance juridique de la signature.
- `platform/lib/integrations.mjs` vérifie Connect sur le **corps brut** : HMAC-SHA256, Base64, comparé en temps constant aux en-têtes `X-DocuSign-Signature-1` à `-5`; la clé provient de `BESOINAVOCAT_DOCUSIGN_CONNECT_HMAC_KEY`. L'événement validé est dédupliqué par SHA-256 du corps, puis transmis à `signatures.connectEvent`; les événements complétés peuvent déclencher une notification au dossier.
- Le code exige `BESOINAVOCAT_DOCUSIGN_ENVIRONMENT=production` pour ne pas rester éteint; par défaut il choisit `demo`. Le lot 109 garde le sandbox fermé aux clients, sauf interrupteur de développement/test.
- `platform/test/signatures.test.mjs` confirme ces comportements avec serveur DocuSign simulé local, compte et enveloppe synthétiques et clé HMAC de test. **Ce test n'est pas une preuve d'envoi/signature/Connect en production.**
- Documentation à harmoniser : la table historique de `docs/INTEGRATIONS.md` dit encore « DocuSign — connexion seulement » et « envoi au prochain lot », ce qui ne reflète plus `platform/lib/signatures.mjs`. Le rapport de l'audit reste la note de statut de ce volet.

### Relecture de code — QuickBooks Online
- Catalogue `platform/lib/integrations.mjs` : QuickBooks demeure explicitement `status: 'connect_only'`, `actions: []`; commentaire indiquant que l'envoi des clients et factures viendra dans un lot futur.
- OAuth Intuit demande uniquement `com.intuit.quickbooks.accounting`; l'entreprise `realmId` est exigée au callback, puis validée contre `CompanyInfo.Id` via `companyinfo`; nom d'entreprise conservé. Les jetons sont scellés dans le coffre d'intégrations et la révocation est définie.
- Hôte par défaut : bac à sable; production uniquement avec `BESOINAVOCAT_QUICKBOOKS_ENVIRONMENT=production`. La règle lot 109 désactive les environnements sandbox devant les clients.
- La poignée `integrations.quickbooks` ne donne que `ready`, `host`, `realm`, `connected` et un appel API générique; aucun flux métier QBO de création client/facture, paiement, écriture, rapprochement ou webhook QBO n'a été trouvé dans le code relu. Le scope accounting autorise l'API mais ne prouve pas l'implémentation des opérations.

### Conclusion inchangée
Aucun accès Coolify ou administrateur DocuSign/Intuit vérifié dans cette session; aucune valeur secrète consultée; aucune configuration changée; aucune signature, facture ou transaction réelle; aucune recette LIVE. La mission globale reste **NON TERMINÉE** et le courriel TERMINÉ n'est pas envoyé. Google Drive reste `DISABLED_BY_ADMIN`; GitHub seulement.


### Contrôle après mise à jour des notes — 9 décembre 2026, 21:48 UTC
Les sept notes du volet ont été relues après écriture et leur contenu est présent sur la branche. La mise à jour documentaire a avancé la tête de PR à `b109d0990ceae326c673a904954dcdaf25b98e73` (15 commits, 7 fichiers, +212/-0); PR toujours ouverte et non fusionnée. À cette tête la plus récente, GitHub retourne **0 check-runs** et le statut combiné `pending`. Les 5 succès énumérés plus haut sont attachés au SHA précédent `b4e3d32122c8861438e1b3364159d94fc0405636`, pas à ce nouveau SHA documentaire; ne pas les présenter comme une validation CI du SHA actuel. Le Cursor neutral reste un échec de lancement faute de solde prépayé. Aucun merge, paiement ou déploiement.
