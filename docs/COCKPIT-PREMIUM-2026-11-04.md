# Portail premium — appels MIMT, vidéo, journal scellé, actes (4 novembre 2026)

Auteur : Claude (Claude Code, projet BESOINAVOCAT COMPLETE, fil « Revamp portal dashboard to premium level »), branche `claude/project-thread-jc2sy5`.












## Lot 104 (2026-12-01) : changements de nom visibles dans « Sécurité de mon compte »

- `server.mjs` : un vrai changement de nom d'avocat (lot 103) est inscrit dans chaque dossier (`lawyer.renamed`, ancien et nouveau nom, que les membres voyaient déjà).
- `lib/security-activity.mjs` : `renames` (30 jours), pour les autres membres seulement; ni l'avocat ni une personne hors du dossier ne les voit.
- `public/live.js` : section « Changements de nom dans vos dossiers » sous les arrivées : « Me Nouveau Nom · s’appelait Me Ancien Nom · dossier · date », avec le conseil de ne rien payer hors du portail et de signaler.
- Test : `test/lawyer-renamed-activity.test.mjs`.

## Lot 103 (2026-12-01) : avis aux clients quand l'avocat change de nom

- `lib/notifications.mjs` : avis `lawyer_renamed` (« Le nom de l’avocat de votre dossier a changé »), aux autres membres de chacun des dossiers de l'avocat, jamais à l'avocat. Le courriel ne nomme ni le dossier ni l'avocat; il dit que la vérification du Barreau sera refaite et de ne rien payer ni transmettre hors du portail si le changement surprend.
- `server.mjs` (`/api/lawyer/profile`) : envoyé seulement pour un vrai changement de nom (`sameName`, exporté de `lib/lawyer-accounts.mjs`); une correction de casse, d'accents ou d'espaces n'avise personne.
- Test : `test/lawyer-renamed-notice.test.mjs`.

## Lot 102 (2026-12-01) : index pour la copie de mes renseignements

- `lib/store.mjs` : index `messages_author` et `time_author` (tenantId, authorSubject, createdAt). La copie de mes renseignements lit ce qu'une personne a écrit dans tous ses dossiers par index, sans parcourir les messages de tout le portail ni trier en mémoire. Créés au démarrage, sans migration.
- Balayage QA complet (identifiants, téléphone, accessibilité, clavier, contraste, pages) : aucun constat.
- Test : `test/export-indexes.test.mjs` (plan de requête SQLite).

## Lot 101 (2026-12-01) : changer de nom relance la vérification du Barreau

- `lib/lawyer-accounts.mjs` : l'équipe vérifie un nom et un numéro ensemble au bottin du Barreau. Jusqu'ici, seul un nouveau numéro retirait « Membre du Barreau vérifié »; désormais un nouveau nom aussi (sinon : vérifié sous son nom, puis renommé en un autre avocat). Une correction de majuscules, d'accents ou d'espaces ne la retire pas. Même règle à la réactivation d'un espace. Le journal note `verificationReset`.
- `public/avocat.js` : « Changer votre nom ou ce numéro relance la vérification. » sous le statut vérifié.
- Test : `test/bar-name-change.test.mjs`.

## Lot 100 (2026-12-01) : temps d'attente dans la file de soutien

- `lib/support.mjs` : pour l'équipe seulement, chaque demande de la file porte `waitingSince`, le premier message de la personne après la dernière réponse de l'équipe (une note interne n'est pas une réponse). `counts.oldestWaitingSince` donne la plus ancienne attente. La personne ne voit jamais ces valeurs; aucun délai ne lui est promis.
- `public/live.js` : pastille « À répondre · depuis 3 h » (rouge après 24 h) et, en haut de la file, « la plus ancienne attend depuis … ».
- Tests : `test/support-waiting-time.test.mjs`, `test/support.test.mjs` mis à jour.

## Lot 99 (2026-12-01) : avis quand une copie de mes renseignements est téléchargée

- `lib/notifications.mjs` : nouvel avis direct `privacy_exported`, « Une copie de vos renseignements a été téléchargée », envoyé à la personne elle-même seulement (courriel confirmé), avec les gestes à faire si ce n'était pas elle (déconnecter les autres appareils, vérifier l'accès, écrire au soutien, catégorie « Sécurité »).
- `server.mjs` : envoyé après la création et l'inscription de la copie dans le journal; jamais pour une copie refusée (plafond du lot 98). Ne bloque jamais le téléchargement.
- Test : `test/privacy-export-notice.test.mjs`.

## Lot 98 (2026-12-01) : copie de mes renseignements, au plus 5 par jour

- `lib/personal-export.mjs` : `EXPORTS_PER_DAY = 5` et `recentCount(user)`, lu dans le journal d'activité (`privacy.exported` des dernières 24 h), donc exact même après un redémarrage.
- `GET /api/me/export` : la sixième copie en 24 h reçoit 429 `EXPORT_LIMIT` avec `Retry-After: 3600`. Une session volée ne peut pas aspirer un compte en boucle, et la requête lourde ne peut pas ralentir le portail. Les autres personnes ne sont pas touchées.
- `public/live.js` : le bouton « Télécharger mes renseignements » passe par l'API (fichier créé dans le navigateur), pour qu'un refus s'affiche en clair au lieu d'un fichier d'erreur; pas de nouvel essai automatique.
- Tests : `test/export-daily-limit.test.mjs`, `test/personal-export.test.mjs` mis à jour.

## Lot 97 (2026-12-01) : relais de déploiement sans erreurs visibles

- Mesure du lot 95 pendant le relais Coolify : quelques 503 (« draining »), puis un 502 et un 504. Le proxy Traefik envoie encore des requêtes à l'ancien conteneur jusqu'à sa sortie; un 503 de santé ne faisait qu'ajouter des erreurs visibles.
- `server.mjs` : pendant le relais, `/api/health` répond toujours 200 avec `draining: true` (et `Connection: close`), pour que le proxy ne voie pas d'erreur et ferme proprement les connexions.
- `app.keepAliveTimeout = 95_000` : le serveur garde les connexions ouvertes plus longtemps que Traefik (90 s), ce qui évite les 502 causés par une connexion fermée côté serveur au moment où le proxy l'utilise.
- Proposé (non appliqué, réglage Coolify à faire seulement avec l'accord de Matt) : un intergiciel de nouvel essai Traefik, voir `docs/COOLIFY.md`, « Relais sans erreur ».
- Test : `test/graceful-drain.test.mjs`.

## Lot 96 (2026-12-01) : notes internes de l'équipe de soutien

- `lib/support.mjs` : colonne `internal` ajoutée à `support_messages` (ALTER au démarrage, valeur 0 par défaut). L'équipe coche « Note interne » sous sa réponse : la note reste dans la demande pour l'équipe, la personne ne la voit jamais, n'est pas avisée, l'état de la demande ne change pas et elle reste « À répondre ». Une personne qui demande ne peut pas écrire de note interne (404).
- La copie de mes renseignements (lot 95) n'inclut pas les notes internes. Audit : `support.ticket.noted`.
- `public/live.js` : case à cocher dans le formulaire de l'équipe; note affichée sur fond ambre, « Note interne de l'équipe (la personne ne la voit pas) ».
- Test : `test/support-internal-notes.test.mjs`.

## Lot 95 (2026-12-01) : télécharger mes renseignements (Loi 25, portabilité)

- `lib/personal-export.mjs` + `GET /api/me/export` : la personne télécharge un fichier JSON de ce que le portail garde à son sujet : compte (client ou avocat), dossiers où elle est membre, ses propres messages et entrées de temps, avis (courriel, envois, appareils), appareils connectés, téléphone, forfait, services reliés, signatures envoyées, demandes d'aide avec leurs échanges, et son activité (1000 dernières lignes).
- Chaque colonne est nommée : aucun jeton, empreinte de code, clé de navigateur, identifiant d'appareil ou identifiant Stripe n'en sort. Rien de ce qu'une autre personne a écrit dans un dossier n'est copié (les pièces se téléchargent dossier par dossier).
- Le téléchargement est noté dans « Votre activité » (« Copie de vos renseignements téléchargée »), pour repérer un accès qui ne serait pas le sien.
- Réglages, « Sécurité de mon compte », « Vos renseignements » : bouton « Télécharger mes renseignements ».
- Test : `test/personal-export.test.mjs`.

## Lot 94 (2026-12-01) : mise en ligne sans coupure

- Constat du fil de déploiement (lot 92) : juste après « Finished » dans Coolify, une requête a reçu un 502 pendant le changement de conteneur.
- `server.mjs`, `app.drain(ms)` : à SIGTERM (arrêt par Coolify ou Docker), l'ancien conteneur continue de répondre 5 s (`BESOINAVOCAT_DRAIN_MS`, facultatif) pendant que le nouveau prend le relais. Pendant ce temps, `/api/health` répond 503 `{"status":"draining"}` et chaque réponse porte `Connection: close`, pour qu'aucune connexion ne reste accrochée à l'ancien conteneur. Ensuite le serveur se ferme et le processus sort. SIGINT (Ctrl+C) ferme tout de suite.
- Vérifié en vrai : après SIGTERM, /api/health répond « draining » puis le processus sort en 7 s environ, sous le délai de 10 s de Docker.
- Test : `test/graceful-drain.test.mjs`.

## Lot 93 (2026-12-01) : suspendre les courriels d'avis en un clic

- `lib/notifications.mjs` : chaque courriel d'avis porte les en-têtes `List-Unsubscribe` et `List-Unsubscribe-Post: List-Unsubscribe=One-Click` (RFC 8058, exigés par Gmail et Yahoo pour une bonne livraison), et une ligne « Pour suspendre ces avis en un clic : … ». Le jeton (table `notification_tokens`, aléatoire, un par compte) ne sert qu'à suspendre et change quand l'adresse change.
- Les courriels de sécurité (code de confirmation, avertissement de changement d'adresse) n'ont pas de lien de désabonnement : ils doivent toujours arriver.
- `server.mjs`, `/api/notifications/stop` sans session : GET montre seulement un bouton (les antivirus de courriel ouvrent les liens tout seuls), POST suspend. Même réponse pour un jeton inconnu. Les avis se reprennent dans Réglages.
- Table ajoutée à la liste de sauvegarde. Test : `test/notification-one-click-stop.test.mjs`.

## Lot 92 (2026-12-01) : aide et sécurité dans l'espace avocat

- `public/avocat.js`, `helpCard()` : carte « Aide et sécurité » dans la colonne de droite de /avocat : « Écrire au service à la clientèle » (ouvre `./#support`), Centre d'aide, Votre sécurité. Avant ce lot, l'avocat n'avait aucun lien vers le soutien depuis son espace.
- `public/avocat.html` : pied de page avec Aide, Votre sécurité, Confidentialité, Conditions.
- Contrôle `qa-sweep pages` : aucun constat. Capture : /mnt/project-files/dashboard/lot92/espace-avocat-aide.png.
- Test : `test/lawyer-help.test.mjs`.

## Lot 91 (2026-12-01) : les navigateurs signalent leurs blocages

- La politique de sécurité du contenu (CSP) nomme maintenant `report-uri /api/csp-report` et `report-to csp` (en-tête `Reporting-Endpoints`). Quand un navigateur bloque un script, un style ou une connexion interdite, il l'envoie au portail.
- `lib/csp-reports.mjs` : les deux formats de rapport sont réduits à la règle, à l'origine bloquée et au chemin de la page, avec un compteur. Rien de personnel n'est gardé (pas d'IP, pas de session, pas de paramètres d'adresse). 120 rapports par minute au plus, 500 lignes au plus. Réponse toujours 204. Table `csp_reports` ajoutée à la liste de sauvegarde.
- File de soutien (équipe seulement) : « Blocages du navigateur, 7 derniers jours » avec les 10 cas les plus fréquents. Un cas isolé vient souvent d'une extension; plusieurs sur une même page après une mise à jour signalent une page cassée ou une attaque.
- Test : `test/csp-reports.test.mjs`.

## Lot 90 (2026-12-01) : l'équipe de soutien aussi est protégée des liens piégés

- `public/live.js` : dans la file de soutien, chaque message d'une personne qui écrit porte, pour l'équipe, le même avertissement de lien que les messages de dossier (lots 59 et 87). Une adresse qui imite BesoinAvocat est signalée en nommant le vrai site. `cautionNote` passe de app.js à live.js par le pont `BALive.init`.
- L'aide (/aide et réponses rapides du soutien) dit maintenant quels fichiers sont refusés (lot 86).
- Test : `test/support-link-caution.test.mjs`.

## Lot 89 (2026-12-01) : personne ne peut se faire passer pour BesoinAvocat

- `lib/validation.mjs`, `displayName()` : un nom de personne (inscription client, Google, Réglages, profil avocat) ne peut pas reprendre la marque (BesoinAvocat, Besoin-Avocat, B.e.s.o.i.n, besoinav0cat, TAKATAK) ni un titre d'équipe (Service à la clientèle, Support, Équipe, Sécurité, Admin, Modération…). Les caractères d'inversion du sens d'écriture sont refusés. Un cabinet peut s'appeler « Services juridiques … » mais pas reprendre la marque.
- Une inscription Google sans nom reprend le début du courriel; si ce début imite l'équipe (« support@… »), le nom devient « Client ».
- Les noms déjà enregistrés ne changent pas.
- Test : `test/impersonation-names.test.mjs`.

## Lot 88 (2026-12-01) : fichiers du portail revalidés au lieu d'être retéléchargés

- `server.mjs` : le lot 28 ne revalidait (ETag + `no-cache`, réponse 304 sans corps) que app.js, live.js, styles.css et quelques autres. Avant ce lot, avocat.js, avocat.css, avocats.js, forfaits.css, aide.css, les polices, le logo et les icônes étaient servis en `no-store` et retéléchargés à chaque visite. Ils sont maintenant revalidés aussi. La page de demande publique (demande.*, demandes.*) et toutes les pages HTML gardent `no-store`.
- Le contenu et l'empreinte de chaque fichier sont gardés en mémoire tant que sa taille et sa date ne changent pas : plus de lecture du disque ni de calcul d'empreinte à chaque requête. La compression (lot 56) réutilise cette empreinte.
- Tests : `test/asset-revalidation.test.mjs`; `test/demande.test.mjs` attend `no-cache` pour polices, logo et aide.css.

## Lot 87 (2026-12-01) : liens qui imitent BesoinAvocat

- `public/app.js`, `cautionNote` : chaque lien d'un message reçu est lu par son adresse exacte (`linkHosts`). Seuls besoinavocat.ca et ses sous-domaines passent sans avertissement. Avant ce lot, « besoinavocat.ca.autre-site.com » passait pour sûr.
- Un lien qui imite l'adresse (besoinavocat.ca.autre-site, besoinavocat.ca@autre-site, besoin-avocat, besoinav0cat, adresse en xn--) reçoit un avertissement plus fort qui nomme le vrai site et conseille de signaler le message. Un lien ordinaire vers un autre site garde l'avertissement doux du lot 59.
- Test : `test/lookalike-links.test.mjs`.

## Lot 86 (2026-12-01) : noms de fichiers piégés refusés

- `lib/validation.mjs` : `checkFileName(name)` refuse un nom qui se termine par une extension qui s'exécute d'un double-clic (.exe, .bat, .cmd, .scr, .js, .vbs, .ps1, .sh, .apk, .dmg, .iso, .lnk, .url…), une page web (.html, .svg, .mht…) ou un document Office à macros (.docm, .xlsm, .pptm…), même quand le contenu est du simple texte. Il refuse aussi les caractères invisibles qui inversent le sens d'écriture (« facture‮fdp.exe » affiché comme un PDF).
- Appelé dans `documentMetadata` (les deux routes d'envoi) et dans `store.addDocument` (toutes les pièces, y compris celles produites par le portail).
- Le message dit quoi envoyer à la place (PDF, image, Word, Excel).
- Test : `test/dangerous-file-names.test.mjs`.

## Lot 85 (2026-12-01) : parcours au clavier de toutes les pages

- `tools/qa-sweep.mjs`, mode « pages » : sur chaque page (/avocat, /avocats, /securite, /aide, /aide/zoom, /forfaits, /confidentialite, /conditions, /suppression-compte), en avocat et en client, ordinateur et téléphone, la touche Tab est pressée jusqu'à 60 fois. Chaque élément qui reçoit le focus doit être visible, dans l'écran, et montrer un anneau de focus. Sinon : constat « clavier : invisible … » ou « clavier : sans anneau … », et la CI échoue.
- Résultat local : aucun constat.
- Test : `test/qa-keyboard-pages.test.mjs`.

## Lot 84 (2026-12-01) : en-têtes de sécurité HSTS, COOP, CORP

- Toutes les réponses du portail portent maintenant Strict-Transport-Security (1 an, sans sous-domaines ni preload), Cross-Origin-Opener-Policy: same-origin (aucune page n'utilise window.opener; OAuth, Stripe et Google passent par redirection), Cross-Origin-Resource-Policy: same-origin et Origin-Agent-Cluster, en plus de CSP, X-Frame-Options, nosniff, Referrer-Policy et Permissions-Policy.
- Balayage QA (identifiers, a11y, pages) sans constat avec ces en-têtes.
- Fichiers : server.mjs, test/security-headers.test.mjs.

## Lot 83 (2026-12-01) : accessibilité de toutes les pages

- Balayage de toutes les vues du portail et des pages autonomes (client, avocat, bureau et téléphone) : noms des boutons, étiquettes des champs, identifiants en double, images sans alt, contraste WCAG AA. Corrigé : la marque (« avocat », sur-titre doré) était pâle sur le fond marine des en-têtes de /avocat, /avocats et /demandes (2,3:1 et 2,8:1); le sur-titre de /forfaits (2,9:1); le champ de fichiers caché porte un nom.
- tools/qa-sweep.mjs : nouveau mode « pages » (inclus par défaut, donc en CI à chaque PR) qui vérifie a11y, contraste sur toute la page, défilement horizontal et erreurs de console sur /avocat, /avocats, /securite, /aide, /aide/zoom, /forfaits, /confidentialite, /conditions, /suppression-compte. Les vérifications a11y et contraste sont partagées (A11Y_CHECK, CONTRAST_CHECK).
- Fichiers : public/avocat.css, public/avocats.css, public/demandes.css, public/forfaits.css, public/app.js, tools/qa-sweep.mjs, test/accessibility-contrast.test.mjs.

## Lot 82 (2026-12-01) : demande « Mes renseignements » depuis le portail

- Nouvelle catégorie du service à la clientèle : « Mes renseignements personnels » (copie, correction, suppression du compte ou de certaines données). Dans « Sécurité de mon compte », section « Vos renseignements » : un bouton ouvre la demande déjà remplie (catégorie, sujet, texte à garder ou effacer). La demande part du compte déjà vérifié; la réponse arrive dans le service à la clientèle. Lien vers /suppression-compte (ce qui est supprimé et gardé), texte légal inchangé.
- Fichiers : lib/support.mjs, public/live.js, test/privacy-request.test.mjs. Captures : /mnt/project-files/dashboard/lot82/.

## Lot 81 (2026-12-01) : avis de service aussi dans l'espace avocat

- L'avis publié par l'équipe (lot 80) s'affiche en encadré en haut de /avocat, masquable pour la session.
- Fichiers : public/avocat.js, public/avocat.css, test/support-announcement.test.mjs. Capture : /mnt/project-files/dashboard/lot81/.

## Lot 80 (2026-12-01) : avis de service de l'équipe (bandeau en haut du portail)

- L'équipe de soutien publie un avis (Information ou Alerte, 280 caractères, 2 h à 3 jours) depuis Réglages, « Service à la clientèle », « Avis de service ». Toutes les personnes connectées du locataire le voient en bandeau en haut du portail; chacune peut le masquer pour la session. Un seul avis à la fois; il expire seul ou l'équipe le retire. L'agent n'est jamais nommé.
- API : GET /api/announcement (toute personne connectée), POST /api/support/announcement et /api/support/announcement/clear (équipe seulement, 404 sinon). Table support_announcements (ajoutée à la sauvegarde). Audit support.announcement.published / cleared.
- Fichiers : lib/support.mjs, server.mjs, public/index.html, public/app.js, public/live.js, public/styles.css, tools/backup-corpus.py, test/support-announcement.test.mjs. Captures : /mnt/project-files/dashboard/lot80/.

## Lot 79 (2026-12-01) : « Sécurité de mon compte » rapide sur un gros journal

- Mesure de toutes les routes principales avec 300 000 lignes de journal et 20 000 messages : seule /api/security/activity restait lente (334 ms). SQLite relisait chaque dossier au complet pour trouver quelques actions rares. Deux index par action (audit_subject_action, audit_action_time) imposés par INDEXED BY quand ils existent : 2 ms. L'index audit_subject_time du lot 77 est remplacé.
- Fichiers : lib/store.mjs, lib/security-activity.mjs, test/audit-indexes.test.mjs.

## Lot 78 (2026-12-01) : tables d'événements indexées par leur parent

- Revue de tous les index de la base (67 tables). Quatre journaux en ajout seul étaient lus par leur parent sans index : historique d'une échéance, d'une demande de pièce, d'une enveloppe de signature, fil d'une demande d'aide. Index ajoutés : (deadlineId,seq), (requestId,seq), (envelopeRowId,seq), (ticketId,seq).
- Fichiers : lib/deadlines.mjs, lib/document-requests.mjs, lib/signatures.mjs, lib/support.mjs, test/audit-indexes.test.mjs.

## Lot 77 (2026-12-01) : journal d'audit indexé (performance)

- Le journal d'audit grandit à chaque ouverture de dossier et n'avait aucun index. La liste des dossiers (compteurs de non-lus) relisait tout le journal deux fois par dossier : 1,5 s par appel pour 40 dossiers et 200 000 lignes. Avec les index audit_case_action, audit_case_time, audit_subject_time et members_subject : 0,4 ms.
- Les index sont créés au démarrage (une fois, quelques secondes au plus sur une grosse base). Le journal reste en ajout seul.
- Fichiers : lib/store.mjs, test/audit-indexes.test.mjs.

## Lot 76 (2026-12-01) : la personne cliente voit quand le numéro du Barreau de son avocat n'est pas encore vérifié

- Dans « Votre avocat », à côté de « Membre du Barreau vérifié par BesoinAvocat » (lot 58), un avocat du dossier dont le numéro n'est pas encore vérifié porte « Numéro du Barreau pas encore vérifié par BesoinAvocat ». Rien n'est dit de plus (ni « introuvable », ni le numéro).
- API : people[].barVerified vaut false pour un avocat du dossier avec un espace avocat actif et non vérifié; absent sinon.
- Fichiers : lib/store.mjs, public/app.js, public/styles.css, test/bar-verification.test.mjs, test/bar-rejected-block.test.mjs. Capture : /mnt/project-files/dashboard/lot76/.

## Lot 75 (2026-12-01) : l'avocat est avisé du résultat de la vérification du Barreau; en-tête téléphone

- Quand l'équipe marque un numéro « Vérifié » ou « Introuvable », l'avocat reçoit un avis direct (courriel confirmé + appareils inscrits, lien vers /avocat). Le numéro n'est jamais écrit dans le courriel. « Annuler » n'envoie rien.
- Sur téléphone (≤ 560 px), l'en-tête de l'espace avocat passe sur deux lignes au lieu de couper « Fermer la session ».
- Fichiers : lib/notifications.mjs, server.mjs (notifyPerson), public/avocat.css, test/bar-check-notice.test.mjs. Capture : /mnt/project-files/dashboard/lot75/.

## Lot 74 (2026-12-01) : un numéro du Barreau non confirmé bloque les nouveaux dossiers

- Quand l'équipe marque un numéro « Introuvable » (lot 58), l'avocat ne peut plus rejoindre un dossier par code, accepter un dossier prêt ni voir la liste des dossiers prêts (403 BAR_REJECTED). Ses dossiers actuels restent ouverts. Un numéro corrigé dans « Mon profil » repasse « en attente » et débloque.
- L'espace avocat affiche l'état de la vérification sous le numéro (vérifié, en attente, non confirmé, absent) et un encadré si le numéro n'est pas confirmé.
- CSP stricte : les 4 attributs style restants de public/avocat.js sont retirés (barre d'essai réglée par le CSSOM, classes .is-spaced et .is-start).
- Fichiers : server.mjs, public/avocat.js, public/avocat.css, test/bar-rejected-block.test.mjs. Captures : /mnt/project-files/dashboard/lot74/.

## Lot 73 (2026-12-01) : avis « Un service externe a été relié à votre compte »

- Quand une connexion OAuth (Zoom, Google Agenda, DocuSign, Clio, QuickBooks…) réussit, la personne reçoit un avis direct (courriel confirmé + appareils inscrits) : si ce n'était pas elle, déconnecter le service, « Déconnecter mes autres appareils », écrire au service à la clientèle. Rien n'est envoyé si la connexion échoue ou est refusée. Fichiers : lib/notifications.mjs, server.mjs, test/integration-connected-notice.test.mjs.

## Lot 72 (2026-12-01) : l'arrivée d'un avocat dit si son numéro du Barreau est vérifié

- Dans « Arrivées dans vos dossiers », un avocat arrivé porte « Membre du Barreau vérifié par BesoinAvocat » ou « numéro du Barreau pas encore vérifié », d'après la vérification faite par l'équipe (lot 58). Rien pour une personne cliente.

## Lot 71 (2026-12-01) : « Arrivées dans vos dossiers »

- « Sécurité de mon compte » montre, entre les alertes et votre activité, qui a rejoint vos dossiers par code d'invitation depuis 30 jours (nom, dossier, heure), tiré du journal. Un membre déjà présent qui réutilise un code n'est pas compté. La personne arrivée ne se voit pas elle-même dans cette liste.
- Un bouton « Signaler une arrivée inattendue » ouvre une demande Sécurité au service à la clientèle.

## Lot 70 (2026-12-01) : avis « Une nouvelle personne a accès à votre dossier »

- Quand quelqu'un rejoint un dossier avec un code d'invitation, les autres membres reçoivent aussitôt un avis (courriel confirmé et appareils inscrits) : « Une nouvelle personne a accès à votre dossier ». La personne qui arrive ne le reçoit pas; un membre déjà présent qui réutilise un code ne déclenche rien.
- L'avis ne contient ni titre de dossier ni nom; il invite à écrire au service à la clientèle (catégorie « Sécurité ») si l'arrivée n'était pas attendue.

## Lot 69 (2026-12-01) : l'ancienne adresse est prévenue quand l'adresse des avis change

- Quand l'adresse courriel confirmée qui reçoit les avis est remplacée, l'ancienne reçoit « L'adresse de vos avis a changé », avec la nouvelle adresse masquée (p•••@domaine). Quand elle est retirée, elle reçoit un dernier avis. Comme une banque : un pirate qui détourne les avis ne le fait pas en silence.
- Une adresse jamais confirmée, ou la même adresse réinscrite, ne déclenche rien. L'envoi ne bloque jamais le changement. Journal des avis : genre email_changed.

## Lot 68 (2026-12-01) : « Votre demande est-elle réglée ? »

- Quand une demande d'aide est résolue, la personne qui l'a faite voit trois réponses : « Oui, c'est réglé », « En partie », « Non, pas réglé », avec un commentaire facultatif (500 caractères). Elle peut changer d'avis; la dernière réponse compte.
- « Non, pas réglé » rouvre la demande et ajoute son commentaire au fil : l'équipe la revoit dans ses « À répondre ».
- L'équipe voit l'avis dans le fil et, au-dessus de sa file, le compte des avis des 30 derniers jours. Table support_ratings (sauvegardée), audit support.ticket.rated.

## Lot 67 (2026-12-01) : avis quand le numéro de téléphone du compte change

- Comme une banque : quand une personne enregistre, change ou retire le numéro où son avocat peut la joindre, elle reçoit aussitôt un avis « Le numéro de téléphone de votre compte a changé » (courriel confirmé et appareils inscrits). Le numéro lui-même n'est jamais écrit dans l'avis. Si ce n'était pas elle, l'avis la guide vers « Déconnecter mes autres appareils » et le service à la clientèle.
- La copie automatique du numéro depuis le formulaire de demande n'envoie pas d'avis.
- L'avis « Nouvelle connexion » ne parle plus de mot de passe (le portail se connecte par code ou Google) : il renvoie lui aussi à « Déconnecter mes autres appareils ».

## Lot 66 (2026-12-01) : « Signaler ce message »

- Sous chaque message reçu dans les Échanges d'un dossier (jamais sous les siens), un lien discret « Signaler ce message ». Il ouvre une demande au service à la clientèle déjà classée « Sécurité » (donc en tête de file), avec le sujet « Message suspect » et le message recopié (auteur, heure, texte, au plus 1 500 caractères).
- La personne relit, complète « Pourquoi il me semble suspect » et envoie elle-même : rien ne part sans son clic. Sans cette copie, l'équipe ne verrait que le numéro du dossier.

## Lot 65 (2026-12-01) : « Déconnecter mes autres appareils »

- Dans Réglages, « Sécurité de mon compte », sous la liste des appareils : un bouton « Déconnecter mes autres appareils ». Le premier clic demande « Confirmer », le second ferme toutes les autres sessions ouvertes dans un navigateur. L'appareil qui fait la demande reste connecté; les autres devront entrer un nouveau code. La ligne « Autres appareils déconnectés » s'ajoute au journal de sécurité.
- Le serveur garde, par personne, l'heure de coupure et l'empreinte (hachée) de la session à garder, dans la table session_cutoffs (sauvegardée). Toute session ouverte avant cette heure est refusée, puis effacée. Le bouton n'apparaît que pour une session de navigateur (pas pour un accès par jeton).
- Le portail relance une seule fois, sans rien afficher, une lecture refusée par le plafond du lot 63, après la pause demandée (au plus 5 s). Une écriture n'est jamais relancée toute seule.

## Lot 64 (2026-12-01) : réponses rapides avant d'écrire au service à la clientèle

- Au-dessus du formulaire « Nouvelle demande d'aide », 5 réponses se déplient : code de connexion, ajout de pièces, appel suspect (avec le code d'appel et un lien vers /securite), rendez-vous et visioconférence, intégrations.
- Les textes reprennent ceux de /aide et de /securite, rien n'est inventé. La demande part comme avant si la réponse ne suffit pas.

## Lot 63 (2026-12-01) : budget de requêtes par compte

- Chaque compte connecté a droit, par minute, à 900 lectures et 300 écritures par défaut. On peut ajuster ces chiffres avec BESOINAVOCAT_RATE_READS et BESOINAVOCAT_RATE_WRITES, ce qui demande un redéploiement.
- Au-delà, l'API répond 429 « Trop de requêtes en peu de temps » avec Retry-After, et la minute suivante repart à zéro. Cela freine un robot ou un compte volé qui aspirerait ou inonderait les dossiers, sans gêner un usage normal, y compris un appel vidéo.
- Les connexions, les webhooks et les pages publiques gardent leurs propres limites, qui existaient déjà.

## Lot 62 (2026-12-01) : fichiers piégés refusés à l'envoi

- Un programme exécutable ou un script (Windows, Linux, Mac, « #! ») est toujours refusé, quel que soit son nom ou son type annoncé.
- Un fichier annoncé comme PDF, image, document Office, audio ou vidéo doit en avoir le contenu, vérifié sur ses premiers octets. Par exemple, une page web déguisée en image est refusée. Un fichier mal nommé de la même famille reste accepté (une photo PNG nommée .jpg, un .docx nommé .doc). Les fichiers texte (txt, csv, json, courriel) ne sont pas sondés.
- Le contrôle se fait à un seul endroit (store.addDocument), donc il couvre toutes les voies d'envoi : JSON, envoi en continu, documents générés, signatures.

## Lot 61 (2026-12-01) : des noms, jamais des identifiants

- File de soutien : chaque demande montre à l'équipe le nom, la mention « Client » ou « Avocat » et le courriel du compte de la personne qui écrit, pour qu'elle puisse l'aider. La personne elle-même ne reçoit jamais ce bloc. Si la recherche du nom échoue, la file s'affiche quand même.
- Clavardage de la salle vidéo : l'auteur d'un message est affiché par son nom ou par son rôle (Avocat du dossier, Personne cliente), plus jamais par l'identifiant brut du compte.

## Lot 60 (2026-12-01) : page publique « Votre sécurité » (/securite)

- C'est un centre de confiance, comme ceux des grandes plateformes. La page dit ce que BesoinAvocat ne demande jamais : un mot de passe, un code, un paiement par téléphone, par virement, en cryptomonnaie ou en cartes-cadeaux, ou l'accès à un ordinateur.
- Elle décrit les protections en place : le code d'appel à 6 chiffres et le code QR, les 5 essais suivis d'une alerte, la vérification au Barreau, l'avis de nouvelle connexion, l'encadré « Prudence », le cloisonnement des dossiers et le journal qui ne se modifie pas. Elle explique aussi comment signaler un problème (catégorie « Sécurité », traitée en urgence).
- On y arrive depuis le menu d'aide (« Votre sécurité : se protéger de la fraude »), depuis Sécurité de mon compte et depuis /aide. La page n'a ni style ni script en ligne et ne porte pas la marque TAKATAK.

## Lot 59 (2026-12-01) : avertissement anti-fraude dans les échanges

- Un message reçu (jamais les siens) déclenche un encadré « Prudence » quand il parle de paiement par virement, Interac, cryptomonnaie ou carte-cadeau, d'un mot de passe ou d'un code, ou quand il contient un lien vers un site autre que besoinavocat.ca. L'encadré dit de confirmer avec le code d'appel du dossier ou d'écrire au service à la clientèle.
- Le texte est lu seulement dans le navigateur. Rien n'est bloqué ni envoyé ailleurs.

## Lot 58 (2026-12-01) : « Membre du Barreau vérifié »

- L'équipe de soutien (BESOINAVOCAT_SUPPORT_AGENTS et réviseurs) voit dans Réglages le panneau « Vérification des avocats » : nom, numéro de membre, cabinet et état (À vérifier, Vérifié, Introuvable au Barreau, Aucun numéro). Elle compare l'avocat au bottin public du Barreau du Québec (https://www.barreau.qc.ca/fr/trouver-un-avocat/), puis coche. Chaque décision est écrite au journal, et personne ne vérifie son propre numéro.
- Sur la fiche « Votre avocat », le client voit « Membre du Barreau vérifié par BesoinAvocat », seulement après cette vérification.
- Si l'avocat change son numéro, la vérification repart à zéro. L'acceptation des dossiers n'est pas bloquée, puisque cette règle-là appartient au propriétaire.

## Lot 57 (2026-11-30) : avis « Nouvelle connexion à votre compte »

- À chaque ouverture du portail, le navigateur est reconnu par une empreinte hachée de son identifiant. L'adresse IP n'est jamais gardée.
- Le premier appareil d'un compte est noté sans avis. Ensuite, tout appareil jamais vu déclenche un avis à la personne elle-même (courriel confirmé et appareils inscrits) : « Si ce n'était pas vous, changez votre mot de passe ou votre accès Google et écrivez au service à la clientèle (Sécurité) ».
- Réglages, « Sécurité de mon compte » (#securite) : nouvelle ligne « Connexion depuis un nouvel appareil » (navigateur et système), plus la liste des appareils avec leur première et leur dernière utilisation. Au plus 20 appareils gardés.

## Lot 56 (2026-11-30) : portail plus rapide

- Les fichiers texte du portail (JS, CSS, HTML, JSON, SVG de plus de 1 Ko) sont envoyés compressés en brotli, ou en gzip pour un vieux navigateur. Les 5 plus gros fichiers passent de 834 Ko à 193 Ko, donc environ 4 fois moins à télécharger sur un téléphone.
- Le contenu décompressé est identique octet pour octet. L'empreinte ETag et la réponse 304 restent en place. Le résultat compressé est gardé en mémoire selon l'empreinte du contenu, donc jamais périmé après un déploiement.

## Lot 55 (2026-11-30) : le service à la clientèle prévient les gens

- Quand l'équipe répond à une demande d'aide, la personne reçoit l'avis « Le service à la clientèle vous a répondu » (courriel confirmé + appareils inscrits). L'avis ouvre Réglages, section Service à la clientèle (#support).
- Une demande « Sécurité ou appel suspect » avise tout de suite toute l'équipe de soutien (BESOINAVOCAT_SUPPORT_AGENTS et réviseurs des demandes).
- Avis « direct » : jamais envoyés aux membres d'un dossier, jamais à l'auteur, dédoublonnés 10 minutes, plafond quotidien commun.

## Lot 54 (2026-11-30) : alerte immédiate quand quelqu'un se fait passer pour un membre

- Au 5e code de vérification d'appel faux dans un dossier, la vérification se bloque (déjà au lot 51) et, nouveau, les autres membres du dossier reçoivent tout de suite l'avis « Alerte : code d'appel refusé dans votre dossier » par courriel confirmé et sur leurs appareils inscrits. Jamais la personne qui a tapé les codes. Une seule alerte par 15 minutes par personne et dossier.
- La mémoire des essais ratés est purgée chaque minute (pas de croissance sans fin du serveur).
- Le panneau « Vérifier qui vous appelle » l'explique en une phrase.

## Pourquoi le portail paraissait « dégradé »

- Le cockpit premium de Juriste (PR 13, 30–31 octobre) n'a jamais été fusionné ni déployé. Rien n'est perdu : son travail est déjà dans `main` (vérifié le 4 novembre) et cette branche le reprend.
- `portail.besoinavocat.ca` tourne encore sur le code du 29–30 octobre. Aucune fusion depuis n'est déployée tant que Coolify n'est pas relancé (voir `docs/COOLIFY.md`).
- Les cartes « Téléphonie MIMT » et « Équipe » étaient des maquettes « à venir », parce que MIMT Connect n'existait pas encore. Il est maintenant livré dans `takatakca/mimtcaapp` (PR 83, sur `main`, désactivé par défaut `PARTNERS=off`).

## Ce qui est livré, et réel

Toute la téléphonie passe par **MIMT seulement**, comme le dit la note Juriste sur Drive (« Téléphonie et vidéo = MIMT seulement »). Twilio a été retiré.

| Fonction | Comment elle marche | Fichiers |
|---|---|---|
| Profil MIMT de l'avocat | Réglages → « Activer la téléphonie MIMT » crée le membre chez MIMT (`PUT /v1/partner/members/:id`, identifiant opaque `ba-…`). | `lib/telephony.mjs`, `public/live.js` |
| Liaison du compte MIMT | « Relier mon compte MIMT » affiche un code à usage unique de 15 min (`POST …/link-requests`). L'avocat l'approuve dans MIMT; le webhook `member.linked` confirme. Le code n'est ni stocké ni journalisé. | idem |
| Ligne, forfait, transfert, disponibilité | Choix de la ligne parmi les numéros du compte MIMT (`PUT …/number`, refus `number_not_owned`), lecture du forfait et des transferts, disponibilité Disponible / Occupé / Hors ligne. | idem |
| Appel depuis un dossier | « Appeler » (avocat ou responsable du dossier seulement) : MIMT fait sonner l'app de l'avocat, puis compose le client avec la ligne de l'avocat (`POST …/calls`). Le numéro du client n'est jamais montré à l'avocat. | idem, onglet « Appels et vidéo » |
| Horodatage des appels | Heures de sonnerie, réponse, fin, durée et crédits viennent des webhooks signés de MIMT (HMAC-SHA256, tolérance 5 min, dédoublonnage par `id`). L'avocat peut verser la durée au temps du dossier en un clic. | idem |
| Enregistrements | Seulement si activé chez MIMT avec l'avis de consentement. Écoute par lien signé de 15 min relu à chaque fois, même origine que l'API vérifiée. | idem |
| Groupe Équipe | Le numéro public fait sonner les avocats disponibles en même temps; le premier qui appuie sur 1 prend l'appel. Synchronisation du groupe (`PUT /v1/partner/hunt-groups/:key`), console des appels, rappel des appels manqués, crédits. | idem, menu « Équipe » |
| Salle vidéo du dossier | WebRTC de navigateur à navigateur, signalisation relayée par le portail aux seuls membres du dossier, relais TURN (coturn, identifiants temporaires HMAC). Entrées et sorties horodatées au journal. | `lib/video-room.mjs` |
| Journal scellé | Chaîne SHA-256 sur les événements du dossier, sceaux en ajout seul; « Vérifier » détecte une ligne modifiée en base. | `lib/audit-seal.mjs`, onglet « Journal et actes » |
| Actes générés | PDF réels (fiche du dossier, relevé des appels, journal, temps, gabarit de l'avocat) enregistrés comme pièces du dossier, factuels, réservés aux avocats. Aucun texte juridique inventé. | `lib/document-generator.mjs`, `lib/pdf.mjs` |
| Couleurs | Cockpit repeint aux couleurs de la vitrine : fond crème, surfaces papier, encre marine, accent bordeaux. Le vert reste réservé aux appels et aux voyants. | `public/styles.css` |

Sans clé MIMT, chaque écran le dit (« à raccorder ») et n'offre aucune action : rien n'est simulé.

## Ce que Matt doit raccorder

### Chez MIMT (propriétaire de MIMT)

1. Activer MIMT Connect : `PARTNERS=on`.
2. Prendre le forfait Affaires Pro et le numéro public de BesoinAvocat.
3. Créer le partenaire `besoinavocat` et approvisionner ses crédits.
4. Créer la clé API (`mimt_pk_…`) et le webhook vers `https://portail.besoinavocat.ca/api/mimt/webhook` (secret `whsec_…`), avec tous les événements `call.*`, `recording.ready` et `member.*`.
5. Signer l'entente de traitement des données (Loi 25) entre BesoinAvocat et MIMT **avant** la mise en service.

### Dans Coolify (application portail) — Matt colle lui-même les secrets

| Variable | Valeur |
|---|---|
| `BESOINAVOCAT_MIMT_API_KEY` | la clé `mimt_pk_…` (secret) |
| `BESOINAVOCAT_MIMT_WEBHOOK_SECRET` | le secret `whsec_…` (secret) |
| `BESOINAVOCAT_MIMT_PUBLIC_NUMBER` | le numéro public, ex. `+1 450 …` |
| `BESOINAVOCAT_MIMT_HUNT_GROUP` | facultatif, défaut `trouver-un-avocat` |
| `BESOINAVOCAT_TEAM_MEMBERS` | JSON `["tenant/sujet", …]` des avocats du groupe Équipe |
| `BESOINAVOCAT_TURN_URLS` | ex. `turn:turn.besoinavocat.ca:3478?transport=udp,turns:turn.besoinavocat.ca:5349` |
| `BESOINAVOCAT_TURN_SECRET` | le `static-auth-secret` du serveur coturn (secret) |
| `BESOINAVOCAT_STUN_URLS` | facultatif, défaut `stun:stun.cloudflare.com:3478` |
| `BESOINAVOCAT_MIMT_API_BASE` | facultatif, défaut `https://api.mimt.ca` |

Sans TURN, la vidéo marche sur la plupart des réseaux, mais pas derrière certains pare-feu d'entreprise. Un petit service coturn peut tourner sur le même VPS (ports 3478 UDP/TCP et 5349).

Puis : fusionner la PR et relancer le déploiement du portail dans Coolify.

## Pas encore fait (dit honnêtement dans l'interface)

- Paiements Équipe par Stripe (client paie, avocat payé, commission) : à concevoir, montants à définir. Marqué « à concevoir ».
- Vidéo hébergée par MIMT (jeton LiveKit, « lot C » de MIMT) : pas encore dans MIMT Connect. La vidéo reste dans le portail.
- Texte de l'avis d'enregistrement : à faire relire juridiquement avant d'activer l'enregistrement chez MIMT.

## Contrôles

- 291/291 tests portail (Node 24), dont 10 sur la téléphonie MIMT, la vidéo, le journal et les PDF, avec un faux MIMT Connect fidèle au contrat `docs/MIMT-CONNECT.md` de mimtcaapp.
- Recette Chromium 1440 px en aperçu : aucune erreur console, CSP stricte respectée.
- Aucun secret, DNS, déploiement ni donnée réelle touché. `mimtcaapp` lu seulement.

## Lot 2 — vue client simplifiée et pièces demandées (4 novembre 2026)

- **Pièces demandées** (`lib/document-requests.mjs`, routes `/api/cases/:id/requests…`) : l'avocat demande une pièce (titre, précisions, échéance); le client répond en joignant une pièce déjà au dossier ou par écrit; l'avocat accepte, redemande ou annule. Chaque étape est horodatée par le serveur, gardée dans un historique en ajout seul (déclencheurs SQLite) et versée au journal scellé du dossier. Aucun courriel ni texto n'est envoyé.
- **Vue client** : un vrai compte client (pas l'aperçu) voit à l'accueil une seule « prochaine étape » (pièce attendue, sinon prochain rendez-vous, sinon « rien à faire »), quatre grandes actions (envoyer une pièce, écrire à mon avocat, appel ou vidéo, mes rendez-vous) et la liste des pièces demandées. Plus de cadrans ni de file de travail pour le client. Les avocats gardent le cockpit, avec le panneau des pièces demandées en plus.
- Tests : 301/301.

## Lot 3 — abonnement des avocats par Stripe (4 novembre 2026)

Choix du propriétaire : **« Lawyer subscription only »**. Les avocats paient leur accès à la plateforme par Stripe Checkout; les clients paient leur avocat directement. Aucun paiement de client, aucune avance d'honoraires, aucune commission ne passe par BesoinAvocat (D-025).

- `lib/membership.mjs`, routes `GET /api/membership`, `POST /api/membership/checkout`, `POST /api/membership/portal`; panneau « Abonnement à la plateforme » dans Réglages (avocats seulement).
- Les montants sont lus chez Stripe à partir des identifiants de prix; aucun montant n'est écrit dans le code.
- L'état (actif, en retard, terminé) vient seulement des notifications signées de Stripe, dédoublonnées; historique en ajout seul.
- Rien n'est encore relié à l'accès (l'Équipe ne dépend pas de l'abonnement) : à décider par le propriétaire.

**À raccorder** (détail dans `docs/INTEGRATIONS.md`, section Stripe) : créer le produit et les prix dans Stripe, poser `BESOINAVOCAT_STRIPE_SECRET_KEY`, `BESOINAVOCAT_STRIPE_PRICE_WEEKLY` et/ou `_MONTHLY`, `BESOINAVOCAT_STRIPE_WEBHOOK_SECRET` dans Coolify, cocher les quatre événements du webhook, activer le portail client et Stripe Tax.

Tests : 313/313.

## Lot 4 — échéances du dossier (4 novembre 2026)

- `lib/deadlines.mjs`, routes `GET/POST /api/cases/:id/deadlines`, `POST …/deadlines/:id` (modifier), `POST …/deadlines/:id/(done|reopen|cancel)`, `GET …/deadlines/:id/history`, `GET …/deadlines.ics`, et `GET /api/deadlines/upcoming?days=7` (tous les dossiers de la personne).
- L'avocat saisit chaque date (audience, dépôt, prescription, rencontre, autre), avec heure et note facultatives, et choisit si le client la voit. **Le portail ne calcule aucun délai légal** : l'avocat reste responsable de chaque date.
- Le client ne voit que les échéances partagées, jamais une échéance interne, même par son identifiant ou dans le calendrier exporté.
- Historique en ajout seul (déclencheurs SQLite), chaque étape versée au journal du dossier (`deadline.*`), export de calendrier journalisé.
- Écrans : panneau « Échéances du dossier » dans l'espace avocat, la vue client et Rendez-vous; bouton « Ajouter à mon calendrier » (.ics, fuseau America/Toronto). Le cadran « Échéances · 7 jours » du cockpit affiche maintenant le vrai nombre et son tiroir liste les échéances de la semaine, dossier par dossier (« bientôt » seulement dans l'aperçu).
- Tables `case_deadlines` et `case_deadline_events` ajoutées à la liste de sauvegarde (`tools/backup-corpus.py`), selon la règle du fil backend.
- Aucun rappel par courriel ni texto n'est envoyé.

Tests : 317/317 Node, 17/17 Python de sauvegarde.

## Lot 5 — cadran « Nouvelles demandes » (4 novembre 2026)

- Pour l'équipe de réception seulement (`BESOINAVOCAT_INTAKE_REVIEWERS`) : le cadran affiche le nombre de demandes reçues non traitées; son tiroir donne les décomptes par statut et ouvre `/demandes`. Seuls les décomptes sont lus, jamais une coordonnée.
- Les avocats et l'aperçu gardent « bientôt » : les demandes publiques ne sont transmises à aucun avocat (le consentement ne le couvre pas).

Tests : 318/318.

## Lot 6 — téléversement en flux (4 novembre 2026)

- Les pièces partent telles quelles par `PUT /api/cases/:id/documents/stream` (route de la PR 25 du fil backend), avec leur description dans un en-tête. Plus d'encodage base64 dans le navigateur : environ un tiers de données en moins, et moins de mémoire pour les grosses vidéos.
- Repli sur la route JSON si la description dépasse 8 Ko (long texte saisi) ou si le serveur n'a pas la route.
- Tous les envois passent par la même file : un à la fois, nouvel essai si le serveur est occupé.

Tests : 340/340.

## Lot 7 — accueil relié : choisir le dossier sans cliquer partout (13 novembre 2026)

Demande du propriétaire : « ça me dit ce dossier, mais ça me donne pas le choix de quel dossier ; ça devrait relier tout ».

- **Sélecteur de dossier** en tête de l'accueil (téléphone et bureau) : une pastille par dossier accessible, la pastille du dossier affiché est marquée, les autres portent le nombre d'éléments en attente (pièces à vérifier, chronomètre en cours, rendez-vous dans les 7 jours, temps à valider pour les avocats). Un tap change de dossier.
- **Vue d'ensemble** (dès 2 dossiers) : une ligne par dossier avec ses chiffres réels — pièces à vérifier, messages, temps soumis, prochain rendez-vous. Chaque chiffre est un bouton qui ouvre directement la bonne section du bon dossier (`data-action="open-case-view"`, `data-section`). Tant qu'un dossier n'est pas chargé, la ligne dit « chargement… » ; s'il est injoignable, « résumé indisponible ». Rien n'est inventé.
- **File de travail reliée** : les éléments des autres dossiers (chronomètre, rendez-vous proche, temps à valider, pièces à vérifier) s'ajoutent à ceux du dossier affiché, chacun avec son bouton vers la bonne section. Le titre dit « Dossier X et N autres dossiers ».
- **Chargement en arrière-plan** : après l'ouverture (`start`) et à chaque retour à l'accueil, un `GET /api/cases/:id` par autre dossier (24 au plus), résumé gardé 60 s dans `state.overview`, jamais dans l'aperçu fictif, jamais pendant le rendu. Une erreur sur un dossier n'affecte pas les autres.
- Bureau : la liste de dossiers du poste de travail montre aussi le compteur d'attente à côté des dossiers non affichés.

Tests : 375/375 (3 nouveaux dans `platform/test/cockpit.test.mjs`). Aucun style en ligne, aucun `localStorage`.

**Mise en ligne** : l'autodéploiement est désactivé ; après la fusion dans `main`, un redéploiement manuel du portail dans Coolify est nécessaire pour voir ce lot sur portail.besoinavocat.ca.

## Lot 8 — liens profonds et passerelle vers l'espace avocat (13 novembre 2026)

Demandes du fil « Ouvrir l'inscription avocat avec essai gratuit » (PR 56) :

- **Lien profond** `portail/#case/<id>` ou `#case/<id>/<section>` : à l'ouverture, le portail affiche directement ce dossier et cette section (sections = celles de la barre : `documents`, `messages`, `time`, `communications`, `live`, `journal`, …). Un dossier que le compte ne voit pas, ou une section inconnue, retombe sur le comportement habituel (premier dossier, accueil). Aucune requête n'est faite pour un identifiant inconnu.
- **Écran de connexion** : « Vous êtes avocat ? Créer mon compte (14 jours gratuits, sans carte) » vers l'espace avocat, affiché seulement quand `/api/health` annonce `lawyerSpace: { url, trialDays }` (chemin local uniquement). Tant que le serveur ne l'annonce pas, aucun lien vers une page absente.
- **Abonnement** (`live.js`) : statut `trial_expired` libellé « Essai terminé » (ton d'alerte), forfait `trial` libellé « d'essai », jours d'essai restants affichés quand `membership.trial` est présent, invitation à choisir un forfait quand l'essai est terminé.

Tests : 377/377 (+2 dans `cockpit.test.mjs`).

## Lot 9 — accueil épuré et touche premium (18 novembre 2026)

Demande du propriétaire : simplifier le visuel sans changer le design, puis « un peu plus de premium, de VIP, de diplomatie ; un peu trop sombre ». Décision D-038.

- **Instruments** : 8 au lieu de 12 (`instruments()`). Retirés : heure, dossier affiché, nombre de dossiers, voyant courriel (déjà dans l'en-tête, le sélecteur, le panneau « État »). Le drawer `etat` montre toujours les trois voyants.
- **Poste de travail (≥ 1180 px)** : `wsStage()` sans `caseSwitcher()` (la liste de gauche choisit); ordre : en-tête, onglets, bannière de visite, héros (prochaine étape), carte « Vers votre avocat », instruments, panneaux vivants, file de travail + activité, vue d'ensemble, intégrations. `wsProgress()` sans la liste de chiffres ni le troisième bouton.
- **Cockpit (téléphone)** : `cockpitView()` : accueil (« TABLEAU DE BORD »), bannière, sélecteur, carte « Vers votre avocat », instruments, vue d'ensemble, panneaux vivants, file + activité, intégrations, recherche. `soonTiles()` supprimé (ses actions sont dans le menu d'aide). « Revoir la visite » dans l'en-tête après la première visite.
- **Intégrations** (`cockpitIntegrations()`) : tuiles pour MIMT (badge honnête `mimtBadge()`) et les fournisseurs `connected`, `reconnect_required`, `active_on_server`, `available`; les autres en une ligne `.integration-more`. Aperçu : tout le catalogue.
- **CSS** : bloc « Lot 9 — touche premium » en fin de `styles.css` (jetons `--gold*`, toile plus claire, serif sur les titres d'accueil, filets d'or). Règles `.soon-tile*` et `.ws-stats` retirées.
- Tests : `cockpit.test.mjs` adapté (8 instruments, aucune tuile de texte, tuile seulement pour un fournisseur prêt à connecter) ; 388/388.


## Lot 10 — vérification de bout en bout (19 novembre 2026)

Parcours vérifié par captures (1440×900 et 390×844) : écran de connexion, inscription `/?signup=1`, accueil, Dossiers, Pièces, Clients, Intégrations, Équipe, Réglages, Recherche, Appels, Journal, Échanges, Rendez-vous, Usages, Temps, tiroirs du téléphone, `avocat.html`, `demande.html`, `forfaits.html`, `aide.html`, `offline.html`, pages légales. Aucune erreur de script, aucune ressource manquante, aucun débordement horizontal. 414 tests.

Corrigé (D-042) :
- Téléphone : le guide (`#cockpit-guide`, z-index 35) passait au-dessus du menu ouvert (`.sidebar`, z-index 30) et bloquait les clics; il suivait aussi la personne de page en page. Désormais `.sidebar` z-index 45 sous 860 px, `.help-dock` masqué quand le tiroir est ouvert, `navigate()` referme le guide (`hideGuide(false)`), hauteur maximale 60 vh.
- Avant connexion : classe `signed-out` sur `body` (`render()`), qui masque `.tabbar`, `.help-dock`, `.secondary-nav` et le libellé « Outils du dossier ».
- `« Découvrir l'aperçu »` : `.welcome-card .button.subtle` était stylé pour une carte sombre (texte blanc); couleur encre et bordure sur la carte claire.
- Menu client : `clientOnlyAccount()` (mode aperçu ou connecté, tous les dossiers sans rôle avocat/propriétaire) masque `clients`, `usage`, `time` dans `.primary-nav`; l'étape « La navigation » de la visite ne cite plus « Clients ».

Non modifié, à décider : tarif avocat affiché dans `demande.html` (zone réservée), vide des sections « L'aperçu n'appelle aucun service » dans Réglages/Appels/Journal en mode aperçu (choix antérieur : rien d'inventé).

## Lot 53 — sécurité de mon compte et alertes d'usurpation (2026-11-30)

- Réglages → « Sécurité de mon compte » (`GET /api/security/activity`, lecture seule du journal d'audit, 30 jours) : alertes de vos dossiers d'abord (un code d'appel faux ou bloqué saisi par une AUTRE personne du dossier, signe d'une tentative d'usurpation), puis votre activité (codes vérifiés, appareils, courriels d'avis, téléphone, intégrations, accès refusés, demandes d'aide).
- Le panneau « Vérifier qui vous appelle » avertit que le numéro affiché peut être falsifié et offre « Signaler un appel suspect », qui ouvre une demande d'aide « Sécurité » déjà remplie (tête de file).
- Numéros masqués : déjà en place dans les appels MIMT (`maskPhone`, lib/telephony.mjs) ; les appels restent éteints tant que la clé MIMT n'est pas dans Coolify.
- Code : lib/security-activity.mjs (nouveau), paintSecurity dans live.js. Tests : call-verification.test.mjs (lot 53), live.test.mjs (lot 53).

## Lot 52 — service à la clientèle dans le portail (2026-11-30)

- Demande du propriétaire : un vrai système de soutien, comme les grandes plateformes.
- Toute personne connectée ouvre une demande d'aide (Réglages → « Service à la clientèle », ou « Besoin d'aide ? » → « Écrire au service à la clientèle »). Sujets : sécurité ou appel suspect, connexion, dossier, forfait, technique, autre. Une demande « sécurité » est urgente et passe en tête de file. Le dossier ouvert peut y être joint (seulement s'il est à vous).
- L'équipe de soutien (réviseurs des demandes + `BESOINAVOCAT_SUPPORT_AGENTS`, même format que `BESOINAVOCAT_INTAKE_REVIEWERS`) voit la « File de soutien » : compteurs, urgentes d'abord, prise en charge, réponse, résolution. La personne voit la réponse, répond, ferme ou rouvre ; un nouveau message rouvre une demande résolue.
- Messages en ajout seul (déclencheurs SQL), chaque étape au journal (`support.ticket.*`). Limites : 5 demandes ouvertes par personne, 10 par jour, 200 messages par demande. Aucun délai de réponse n'est promis. L'identifiant de l'agent n'est jamais montré au client.
- Routes : `GET|POST /api/support`, `GET /api/support/:id`, `POST /api/support/:id/messages`, `POST /api/support/:id/status`.
- À faire par l'équipe : inscrire les personnes de soutien dans `BESOINAVOCAT_SUPPORT_AGENTS` (Coolify) ; les réviseurs des demandes y ont déjà accès.
- Tests : support.test.mjs (nouveau), live.test.mjs (lot 52).

## Lot 51 — vérifier qui appelle : code anti-usurpation et code QR par dossier (2026-11-30)

- Demande du propriétaire (20:20 UTC) : protection sérieuse contre l'usurpation de numéro et d'identité, comme Uber, DoorDash ou Airbnb.
- Chaque dossier a sa clé secrète (table `case_call_keys`, jamais envoyée au navigateur). L'avocat et la personne cliente voient le même code à 6 chiffres, recalculé toutes les 5 minutes (HMAC-SHA256, troncature RFC 4226). La fenêtre précédente reste acceptée.
- Panneau « Vérifier qui vous appelle » (accueil client et scène avocat) : le code, son délai, un code QR sur demande et le formulaire « Code entendu au téléphone ». Chaque vérification est écrite au journal du dossier (`call.verification.valid|invalid|blocked`). 5 essais ratés en 15 minutes par personne et par dossier bloquent les essais (429).
- Code QR : encodeur maison sans dépendance (`lib/qr.mjs`, mode octet, niveau M, versions 1 à 9), rendu en SVG compatible CSP. Il mène à `/#verifier=<dossier>.<code>` : le code voyage dans le fragment, effacé de l'adresse aussitôt lu ; un dossier qui n'est pas le vôtre n'est jamais confirmé. Vérifié : les codes QR des captures se décodent (OpenCV) à l'adresse exacte.
- Routes : `GET /api/cases/:id/verification`, `POST /api/cases/:id/verification/check {code}`.
- Retrait de « pilote » de l'interface : badge « Portail sécurisé », module « Intégré au portail », `/api/health` → `mode: 'production'`, ligne de démarrage « BESOINAVOCAT portail ».
- Tests : call-verification.test.mjs (nouveau), live.test.mjs (lot 51), auth-http et startup-report mis à jour.

## Lot 50 — la prochaine étape du client suit la préparation du dossier (2026-11-30)

- Avant qu'un avocat accepte le dossier, « Votre prochaine étape » ne dit plus « Votre avocat vous écrira ici ». Elle nomme ce qui manque (domaine, résumé, première pièce) avec le bon bouton, puis propose « Mon dossier est prêt pour un avocat » quand tout y est, puis « En attente d'un avocat du domaine » une fois offert.
- Les pièces demandées, les dates partagées et les rendez-vous passent toujours avant. Rien n'est promis (ni acceptation ni délai).
- Code : `prepStep()` dans platform/public/live.js, pont `profile` dans app.js. Test : live.test.mjs (lot 50).

## Lot 49 — la personne cliente voit quel avocat a accepté son dossier (2026-11-30)

- Le panneau d'état du dossier dit « Dossier accepté par Me X » quand l'avocat a un nom de compte ; sinon il garde « Dossier accepté par un avocat » (rien d'inventé).
- La carte « Votre avocat » de la personne cliente ajoute une ligne : « Me X a accepté votre dossier. » ou « Aucun avocat n'a encore accepté votre dossier. ». Les coordonnées temporaires fournies par le propriétaire le 2026-11-11 restent telles quelles (décision du propriétaire).
- « Me » n'est jamais doublé (`caseLawyerName()` dans platform/public/app.js). Test : cockpit.test.mjs (lot 49).

## Lot 48 — l'instrument « Dossiers prêts » pour l'avocat (2026-11-30)

- Pour un avocat qui a un compte avocat et qui n'est pas réviseur des demandes, l'instrument « Nouvelles demandes » du cockpit devient « Dossiers prêts ». Il affiche le nombre de dossiers prêts de ses domaines (`state.ready.total`).
- Son tiroir « Dossiers prêts à accepter » liste jusqu'à 8 dossiers, chacun avec son bouton « Accepter » (même récapitulatif que le lot 47), et un lien « Ouvrir l'espace avocat ».
- Le réviseur des demandes garde « Nouvelles demandes » ; sans compte avocat, l'instrument reste « bientôt ».
- Code : `readyChip()`, `readyCasesBody(limit)` dans platform/public/app.js. Tests : cockpit.test.mjs (lot 48), deadlines.test.mjs (expression de l'instrument).

## Lot 47 — accepter un dossier prêt depuis le tableau de bord (2026-11-30)

- Chaque dossier du panneau « Dossiers prêts à accepter » montre le début de son résumé et un bouton « Accepter ». Le bouton ouvre un récapitulatif (dossier, domaine, résumé, nombre de pièces visibles après l'acceptation) ; rien n'est accepté avant « Accepter ce dossier ». Puis `POST /api/lawyer/accept` (mêmes règles serveur que l'espace avocat), rechargement des dossiers, et ouverture du dossier accepté. Erreur (essai terminé, déjà accepté par un autre) : affichée dans la fenêtre, la liste se recharge.
- Message à la personne : un nom d'avocat déjà saisi avec « Me » ne donne plus « Me Me » (lib/case-matching.mjs).
- Vérifié dans Chromium de bout en bout (récapitulatif, acceptation, dossier ouvert, message reçu côté client). Captures : /mnt/project-files/dashboard/lot47/.

## Lot 46 — dossiers prêts à accepter sur le tableau de bord de l'avocat (2026-11-30)

- L'avocat (compte avocat actif) voit sur son accueil, téléphone et ordinateur, le panneau « Dossiers prêts à accepter » : jusqu'à trois dossiers préparés par les personnes dans ses domaines (titre, domaine, nombre de pièces), le total, et « Voir et accepter » vers l'espace avocat (/avocat), qui garde l'acceptation. Même source que l'espace avocat (`GET /api/lawyer/ready-cases`, jamais les pièces). Rechargé à l'ouverture de session et au retour sur l'accueil (au plus une fois par minute). Essai terminé (402) : le panneau le dit.
- Une personne cliente ne fait jamais cet appel.
- Sans aucun dossier : les pages de section proposent « Créer mon dossier » au lieu de renvoyer vers Dossiers, et l'anneau « Préparation du dossier » vide est masqué dans l'espace de travail.
- Captures : /mnt/project-files/dashboard/lot46/.

## Lot 45 — premier pas d'une personne cliente (2026-11-30)

Balayage au téléphone d'un client sans dossier et d'un client avec un dossier vide.

- **Client sans dossier :** l'accueil montrait le tableau de bord de l'avocat (file de travail, neuf intégrations « accès développeur à configurer »). Il montre maintenant « Préparons votre dossier » en trois étapes (créer le dossier, ajouter les pièces, le déclarer prêt pour un avocat du domaine) et le bouton « Créer mon dossier ». `firstSteps()` / `firstStepsView()` dans app.js ; un avocat (compte avocat ou rôle owner/lawyer, `isStaff()`) garde le tableau de bord ; l'aperçu `?demo=1` est inchangé.
- **Jargon serveur :** les noms de variables Coolify (MIMT, courriels d'avis, abonnement agenda) ne s'affichent plus qu'à l'avocat ou au responsable (`staff()` dans live.js, branché par `staff: () => isStaff()`). La personne cliente lit une phrase simple.
- **Pièces vides :** « Aucune pièce pour l'instant. Déposez un premier fichier ci-dessous » au lieu de « aucune pièce ne correspond à ces filtres » quand le dossier n'a encore rien.
- Captures : /mnt/project-files/dashboard/lot45/.

## Lot 44 — la ligne exacte, partout (30 novembre 2026)

- Fin de la série 41–44 : les lignes d'appel MIMT du dossier (`data-ref="call:…"`), les salles vidéo tenues (`video:…`) et les envois à signer (`id="signature-…"`, `live.js`) peuvent être mises en évidence depuis la chronologie; le prochain rendez-vous de la vue d'ensemble et de la file des autres dossiers (`app.js`, `go(view, label, ref)`) mène au rendez-vous même après le chargement du dossier. Chaque type d'événement de la chronologie a donc maintenant une cible : pièce, échange, temps, échéance, pièce demandée, rendez-vous, appel, salle vidéo, signature.
- Vérifié en navigateur réel pour l'appel (ligne soulignée, au focus, à l'écran); balayage QA complet sans constat; 486/486 tests (`cockpit.test.mjs` lot 44, test de la vue d'ensemble ajusté).

## Lot 43 — le balayage QA tourne à chaque PR (30 novembre 2026)

- `.github/workflows/portal-qa-sweep.yml` : à chaque PR et sur `main`, GitHub Actions installe Playwright 1.63 et Chromium, puis lance `node platform/tools/qa-sweep.mjs --out qa-sweep-artifacts` (Node 24.19, `PLAYWRIGHT_ROOT=/tmp/pw/`). Les cinq balayages des lots 31 à 40 (identifiants, téléphone, accessibilité, clavier, contraste) et les erreurs de console ou réponses 4xx/5xx deviennent donc des régressions bloquantes de fait; les captures des 15 écrans restent 7 jours en artefact. Jeton en lecture seule, aucun secret.
- Ce contrôle n'est pas dans la liste des contrôles requis de la branche (`validate`, `chromium`, `platform`, `storefront`) : il faut l'y ajouter à la main dans les réglages GitHub une fois son premier passage vert constaté. Test `live.test.mjs` lot 43.

## Lot 42 — la file de travail et la prochaine étape du client mènent aussi à la ligne même (30 novembre 2026)

- Même mécanisme que le lot 41, étendu : tout bouton de navigation peut porter la référence d'une ligne (`data-ref-kind`, `data-ref-id`). Dans la file de travail de l'avocat : « Valider » un temps ou un usage, « Voir » un rendez-vous, « Ouvrir » un chronomètre en cours, « Vérifier » une pièce fournie, « Voir » une échéance (y compris celle d'un autre dossier : la référence survit au chargement du dossier, `open-case-view`). Dans la prochaine étape du client (`live.js`) : « Voir les échéances » et « Voir le rendez-vous ». Les lignes d'usage portent désormais `data-ref="usage:…"`.
- Vérifié en navigateur réel : avocat (temps à valider, échéance), cliente (date à retenir) : la ligne est soulignée, au focus et à l'écran; aucune erreur de console. Balayage QA complet sans constat. Captures : `/mnt/project-files/dashboard/lot42/`. Test `cockpit.test.mjs` lot 42 (lot 23 ajusté). 484/484 tests.

## Lot 41 — « Ouvrir » depuis la chronologie mène à la ligne même (30 novembre 2026)

- Jusqu'ici, le bouton « Ouvrir … » d'un événement de la chronologie changeait seulement d'onglet; la personne devait ensuite retrouver la pièce, l'échange ou le rendez-vous elle-même. Le bouton porte maintenant la référence de l'événement (`data-ref-kind`, `data-ref-id`, déjà fournies par `lib/case-timeline.mjs`), et chaque ligne des vues cibles la porte aussi (`data-ref="document:…"`, `message:…`, `time:…`, `session:…`; les panneaux vivants exposent `id="request-…"` et `id="deadline-…"`). Après le rendu, `revealPending()` (`public/app.js`) fait défiler jusqu'à la ligne, lui donne le focus et la souligne trois secondes (`.is-revealed`, trait bordeaux qui s'efface; sans animation si la personne préfère moins de mouvement). Les panneaux vivants arrivant après le rendu, l'outil réessaie un moment, puis abandonne sans bruit; un nouveau rendu pendant les trois secondes ré-applique le trait sans refaire défiler. Ouvrir une pièce lève aussi les filtres de catégorie du registre, pour qu'elle soit visible.
- Détail qui comptait : le gestionnaire de clic traite d'abord tout bouton `data-view` (navigation générale) et s'arrête là; la référence est donc posée dans cette branche, avant la navigation.
- Vérifié en navigateur réel (avocat, 1440 px) : échange, temps, pièce demandée et échéance sont chacun soulignés, au focus et à l'écran après le clic; le trait disparaît après trois secondes; aucune erreur de console. Balayage QA complet : « Aucun constat (identifiers, phone, a11y, keyboard, contrast) ». Captures : `/mnt/project-files/dashboard/lot41/`. Test `cockpit.test.mjs` lot 41 (le test du lot 19 vérifie désormais la référence sur le bouton). 483/483 tests.

## Lot 40 — balayage du contraste des textes (30 novembre 2026)

- `platform/tools/qa-sweep.mjs` gagne un cinquième mode, `contrast` : chaque texte visible des 15 écrans (avocat, cliente, aperçu public, bureau 1440 px) est comparé à son fond réel (calculé en remontant jusqu'au premier ancêtre opaque, fonds translucides fondus) et signalé sous WCAG AA (4,5:1, ou 3:1 pour le grand texte). Les éléments désactivés ou masqués sont ignorés. `QA_CONTRAST_MIN=7` permet de voir ce qui s'approche du seuil AAA.
- Résultat : aucun texte sous AA. Le contraste le plus faible du portail est la pastille « Absent du groupe » de la console Équipe (5,05:1); viennent ensuite les surtitres bistre (5,36:1), les sous-textes gris-bleu des tableaux (5,66:1) et les badges ambrés (5,94:1). Rien à corriger, et le balayage empêchera une régression. Test `live.test.mjs` lot 40.

## Lot 39 — l'aperçu public passe les mêmes balayages (30 novembre 2026)

- `platform/tools/qa-sweep.mjs` parcourt maintenant trois personnes : l'avocat, la cliente et l'aperçu public (`/?demo=1`, sans connexion, ce que voit un prospect). Chaque mode signale aussi les erreurs de console, les erreurs de page et toute réponse 4xx/5xx rencontrée (une fois par personne), pas seulement le mode « identifiers ».
- Correctif de l'outil : sans `--out`, le premier mode passé en argument était ignoré (`node tools/qa-sweep.mjs phone a11y` ne lançait que `a11y`).
- Résultat sur l'aperçu public : téléphone, accessibilité et clavier propres; aucune erreur de console ni réponse 4xx/5xx pour les trois personnes. Test `live.test.mjs` lot 39.

## Lot 38 — balayage au clavier, et l'outil de balayage QA entre au dépôt (30 novembre 2026)

- Clavier (bureau 1440 px et téléphone 390 px, avocat et client, 7 écrans, 120 tabulations) : aucun focus sur un élément invisible, hors écran ou masqué; anneau de focus visible partout (les champs de recherche le portent sur leur cadre `.searchbox` / `.ws-filter`); Échap ferme le tiroir, les tiroirs du cockpit et les boîtes de dialogue. Le rail des puces défile en douceur (`scroll-behavior: smooth`), la puce visée arrive à l'écran en moins de 350 ms.
- `platform/tools/qa-sweep.mjs` : les quatre balayages des lots 31, 35, 36, 37 et 38 (identifiants, téléphone, accessibilité, clavier) réunis en un outil du dépôt, documenté dans `platform/README.md`. Sa fixture est plus complète (appel du dossier, membre du groupe Équipe), ce qui a révélé deux restes : l'historique des appels du dossier affichait encore « lawyer → alice » (`live.js`, maintenant par noms, identifiants au survol) et les cartes « Groupe dans MIMT » / « Crédits MIMT » de la console Équipe sautaient de h2 à h4 (maintenant h3). Test `live.test.mjs` lot 38.
- Sortie de l'outil après correction : « Aucun constat (identifiers, phone, a11y, keyboard) ».

## Lot 37 — balayage d'accessibilité des 15 écrans (30 novembre 2026)

- Session réelle, avocat et client (`real37.mjs`) : boutons et liens sans nom accessible, champs sans étiquette, images sans texte de remplacement, identifiants en double, sauts de niveau de titre. Résultat : aucun bouton, champ ou image fautif (le champ fichier caché du dépôt est volontairement `aria-hidden`, déclenché par le bouton « choisissez-les »); trois sauts h2 → h4 : les fiches « Pièces demandées » (accueil, pièces) et les cartes de forfait de l'abonnement (réglages).
- `live.js` : ces cartes passent en `<h3>` (demandes, forfaits, grille de prix); `styles.css` : `.live-card h3` reçoit le même style que `.live-card h4`. Test `live.test.mjs` lot 37.
- Reste conforme : un seul h1 par écran, étiquettes sur tous les champs visibles, aucun identifiant dupliqué.

## Lot 36 — balayage téléphone (390 px) : deux débordements corrigés (30 novembre 2026)

- Balayage des 15 écrans en session réelle au format téléphone (390 × 844, `real36.mjs`, mesure du défilement horizontal et des éléments plus larges que l'écran). Deux débordements réels : la page du dossier côté client s'élargissait de 21 px (les deux boutons « Par chat / Par courriel » de la fiche contact ne pouvaient pas rétrécir dans leur rangée), et les encadrés « à activer » des réglages dépassaient leur panneau de 14 à 44 px (noms de variables insécables). Les puces de la page d'accueil et le tableau du journal dépassent dans un conteneur qui défile : voulu.
- `styles.css` (bloc « Lot 36 ») : `.contact-row` passe à la ligne, ses boutons restent côte à côte; `.callout` et son texte peuvent couper les mots longs.
- Test : `cockpit.test.mjs` lot 36 (règles présentes). Capture : `/mnt/project-files/dashboard/lot36/client-contact-phone.png`.

## Lot 35 — balayage en session réelle : plus de 404 sur la console Équipe; santé Docker plus réactive (30 novembre 2026)

- Balayage des 15 écrans (avocat et client, `real31.mjs`) après les lots 25-34 : aucun identifiant brut restant (le seul « alice » vu était le courriel alice@exemple.test de l'annuaire), aucune erreur de console sauf un 404 sur `/api/telephony/team` à l'ouverture d'Équipe par une personne hors du groupe.
- `live.js` (`paintTeam`) : l'aperçu `/api/telephony` dit déjà `team: true/false`; on ne demande la console qu'aux membres du groupe, les autres voient le texte « Réservé » sans requête ni 404. Test `live.test.mjs` lot 35.
- `platform/Dockerfile` : HEALTHCHECK toutes les 10 s au lieu de 30 : Coolify affichait « Degraded » 30 à 45 s après chaque bascule (premier contrôle pas encore passé), alors que `/api/health` répondait 200 (constat du fil « Terminer ce qui reste »). Pas de nouvelle option Docker, donc aucun risque de build.

## Lot 34 — la chronologie nomme les personnes dans ses titres (30 novembre 2026)

- `lib/case-timeline.mjs` : les titres d'appel (« Appel MIMT : Me X → Jeanne Y ») et la liste des présences d'une salle vidéo utilisent les noms de `detail.people` (lot 25); sans compte, l'identifiant reste. `by` garde l'identifiant (le cockpit le nomme via `personName`). La réponse ajoute `people`.
- Côté PDF, la « Chronologie du dossier » (lot 20) reprend ces titres, donc elle est nommée elle aussi.
- Test : `api.test.mjs` lot 19 étendu (appel inséré, compte avocat → titre nommé; `people` présent).
- Capture : `/mnt/project-files/dashboard/lot34/avocat-chronologie-zoom.png`.

## Lot 33 — les avocats du groupe Équipe par leur nom (30 novembre 2026)

- Console Équipe (`/api/telephony/team`) : chaque membre du groupe porte maintenant `name` (lu dans `lawyer_accounts` ou `client_accounts`, jamais inventé; `null` sans compte), et la réponse ajoute `names` (identifiant → nom) pour les membres et les avocats qui ont répondu ou rappelé. Nouvelle fonction `store.names(tenantId, subjects)`, même source que `people()` du lot 25.
- `live.js` (`paintTeam`) : la liste « Avocats du groupe » et la colonne « Avocat » des appels récents affichent le nom; l'identifiant technique reste au survol (`title`).
- Test : `live.test.mjs` (groupe Équipe) vérifie le nom d'un avocat avec compte et l'absence de nom inventé sans compte.
- Capture : `/mnt/project-files/dashboard/lot33/avocat-equipe-zoom.png`.

## Lot 32 — l'auteur dans la file de travail; les personnes aussi dans l'aperçu (30 novembre 2026)

- `workItems()` : « Temps à valider : … » et « Usage à valider en interne » indiquent « · par Jeanne Tremblay » (`personName`).
- `demoData()` : `people` fictives (« Personne cliente — fictive », « Professionnel — fictif »); `casePeople()` ne s'efface plus en aperçu, donc les puces du lot 26 se voient aussi avant connexion, avec des libellés fictifs seulement.
- Tests : cockpit « lot 32 » (+ lot 26 ajusté). 476/476. Captures (aperçu) : `/mnt/project-files/dashboard/lot32/`.

## Lot 31 — les personnes nommées dans Appels et vidéo et dans le journal (30 novembre 2026)

Balayage en session réelle des 15 vues (deux rôles) : les identifiants techniques restaient dans « Appels et vidéo » (participants à appeler, présences des salles vidéo, salle ouverte) et dans le tableau du journal scellé. `live.js` : `nameOf(subject)` (nom du compte via `bridge.people()`, sinon libellé de rôle, sinon identifiant). Dans le journal, l'identifiant reste en infobulle (`title`) sur la cellule « Personne », car le journal est une preuve. La console Équipe (hors dossier) garde les identifiants MIMT pour l'instant.
- Le 404 de `GET /api/telephony/team` vu au balayage est attendu (réservé au groupe Équipe; l'écran le gère).
- Test : live « lot 31 ». 475/475. Captures : `/mnt/project-files/dashboard/lot31/`.

## Lot 30 — la personne cliente dans la liste des dossiers de l'avocat (30 novembre 2026)

`store.listCases()` renvoie `client: { subject, name }` (première personne « client » du dossier, nom de compte si elle en a un) pour l'avocat ou le responsable; `null` pour la personne cliente elle-même. `app.js` : `clientOf(item)`; la ligne sous le titre dans la liste de gauche affiche « RÉF · Jeanne Tremblay » (sinon le libellé d'accès comme avant); la carte de dossier affiche « Jeanne Tremblay · Créé le … »; le filtre local des dossiers cherche aussi le nom.
- Tests : api « lot 30 », cockpit « lot 30 ». 474/474. Capture : `/mnt/project-files/dashboard/lot30/avocat-liste-zoom.png`.

## Lot 29 — l'accueil du client nomme son avocat (30 novembre 2026)

`live.js` : `lawyerName()` lit `bridge.people()` (nouvel accès du pont, `state.detail.people`, lot 25) et prend le nom du premier avocat (sinon du responsable) du dossier. Sur l'accueil du client : « Me X attend une pièce », « Écrire à Me X », « Date communiquée par Me X est passée », « Dates communiquées par Me X », « Me X vous écrira ici ». Sans compte nommé : « Votre avocat » comme avant.
- Tests : live « lot 29 » (+ lot 24 ajusté). 472/472. Capture (session réelle) : `/mnt/project-files/dashboard/lot29/client-accueil-zoom.png`.

## Lot 28 — fichiers de l'application toujours à jour après un déploiement (30 novembre 2026)

Signalé par le fil « Terminer ce qui reste » : après un redéploiement, un visiteur qui revenait pouvait recevoir un moment le nouveau `app.js` avec l'ancien `styles.css`.
- `server.mjs` : les fichiers de l'application (`app.js`, `live.js`, `styles.css`, `pwa.js`, `sw.js`, `office.js`, `workspace.js`, `dictation.js`; liste `PORTAL_SHELL`) portent un `ETag` (SHA-256 du contenu) et `Cache-Control: no-cache` : le navigateur revalide à chaque visite et reçoit un `304` sans corps quand rien n'a changé. Le reste garde `no-store` (pages, `/demande*`, polices, icônes); `/vendor/` reste immuable.
- `sw.js` : les fichiers sont demandés avec `cache: 'no-cache'` (jamais la copie périmée du cache HTTP); cache shell renommé `besoinavocat-shell-v2` (l'ancien est purgé à l'activation).
- Tests : pwa « lot 28 » (ETag, 304, forme faible `W/`, no-cache, vendor immuable), office ajusté. 471/471.

## Lot 27 — les personnes nommées dans les PDF générés (30 novembre 2026)

`document-generator.mjs` : `who(subject)` (nom du compte via `details().people`, sinon l'identifiant) dans « Généré par », la table « Personnes » du résumé (colonne « Personne »), appels et présences vidéo, journal scellé, chronologie (colonne « Par » élargie), relevé de temps (« Oui, par … »), gabarit (`{{auteur}}`). Le texte indexé pour la recherche suit. Sans compte, rien ne change (identifiant conservé).
- Test : live « lot 27 ». 470/470.

## Lot 26 — les personnes du dossier sous son titre (30 novembre 2026)

Dans l'espace de travail, sous la référence du dossier, une rangée de puces « Personnes du dossier » : initiales (`avatarOf`), nom du compte (ou libellé de rôle) et rôle (avocat, personne cliente, responsable). Vous en premier, puis l'avocat, puis la personne cliente. Rien en aperçu ni sans données `people` (lot 25).
- `app.js` : `casePeople()` appelée dans `wsStage()` ; CSS bloc « Lot 26 » (`.ws-people`, `.ws-person`, `.ws-person-mark`).
- Tests : cockpit « lot 26 ». 469/469. Captures (session réelle) : `/mnt/project-files/dashboard/lot26/`.

## Lot 25 — noms des personnes à la place des identifiants (30 novembre 2026)

Dans Échanges, Temps, Usage, la Chronologie et le fil d'activité, l'auteur était affiché par son identifiant technique (`authorSubject`, par ex. un UUID). Désormais :
- `store.details()` renvoie `people` : pour chaque membre du dossier, `{ role, name }`, le nom venant de `client_accounts` ou `lawyer_accounts` quand un compte existe (jointure protégée : si une table n'existe pas encore, `name` vaut `null`). Aucun courriel exposé.
- `app.js` : `personName(subject, { self })` → « vous » / « Vous » pour soi-même, le nom du compte sinon, sinon un libellé de rôle (« Votre avocat », « Personne cliente », « Responsable du dossier »), et en dernier recours l'identifiant. `avatarOf(subject)` donne les initiales du nom dans les bulles d'échange (VO pour soi, ÉC sans nom). `initials()` ignore désormais « Me » / « Maître ».
- Tests : api « lot 25 » (`people` dans `GET /api/cases/{id}`), cockpit « lot 25 » et « lot 25b ». 468/468.
- Captures (session réelle, comptes fictifs) : `/mnt/project-files/dashboard/lot25b/`.

## Lot 24 — les dates partagées par l'avocat sur l'accueil du client (30 novembre 2026)

- **Quoi** : sur l'accueil du client (« Votre prochaine étape »), une échéance que l'avocat a cochée « visible par le client » et qui tombe dans les 7 prochains jours devient la prochaine étape, juste après une pièce demandée et avant le prochain rendez-vous (« Date à retenir : dans 3 j », ou « Une date communiquée par votre avocat est passée », liseré bordeaux). Sous les quatre actions, un bloc « Dates communiquées par votre avocat · 7 prochains jours » liste ces dates. Les dates internes de l'avocat ne sont jamais envoyées au client (filtre serveur de `/api/deadlines/upcoming`, inchangé).
- **24b** : dans les cartes « Échéances du dossier » de l'avocat, « dans 3 j · visible par le client » s'empilait sur quatre lignes (`.table-subtext` est en bloc); remis sur la ligne de la date.
- **Code** : `platform/public/live.js` (`paintClientHome` : `loadWeek()` déjà existant, filtre sur le dossier affiché), `platform/public/styles.css` (bloc « Lot 24 » : `.client-next[data-tone="late"]`, `.client-dates`, règle 24b).
- **Vérification réelle** : serveur de test démarré avec une authentification factice (`createApp({ authenticate })` comme dans `api.test.mjs`) et Chromium avec l'en-tête `Authorization` injecté : client, client sur téléphone et avocat capturés avec des données réelles (demande fournie, échéance partagée, échéance interne). Captures : `/mnt/project-files/dashboard/lot24/` (`client-accueil.png`, `client-dates.png`, `avocat-file-de-travail.png`, `avocat-echeances.png`). Script : scratchpad `real24.mjs` (à reprendre pour les prochains lots « session réelle »).
- **Tests** : `live.test.mjs` (lot 24, sur le code source). 465/465.

## Lot 23 — la « File de travail » voit les pièces fournies et les échéances de la semaine (30 novembre 2026)

- **Avant** : la file de travail de l'accueil (avocat, responsable) ne connaissait que les rendez-vous, le temps à valider et les pièces à vérifier. Une pièce fournie par le client en réponse à une demande, ou une audience dans trois jours, n'y figurait pas : il fallait descendre jusqu'aux panneaux « Pièces demandées » et « Échéances ».
- **Après** : deux nouvelles lignes, sans appel de plus que ceux que l'accueil faisait déjà : « Pièce fournie à vérifier : … » (demandes du dossier affiché au statut `provided`, bouton vers Pièces) et « Échéance : … » (échéances ouvertes des 7 prochains jours, tous les dossiers, avec le nom du dossier et « dépassée » ou « aujourd'hui »; bouton principal si dépassée, qui ouvre le dossier concerné sur Rendez-vous).
- **Code** : `platform/public/live.js` (`workExtras()`, `loadWork()` appelé par `afterRender` quand `#work-queue` est à l'écran, au plus une fois par dossier affiché puis un seul `bridge.refresh()`), `platform/public/app.js` (`workItems`). Rien n'est affiché tant que le serveur n'a pas répondu; rien en aperçu.
- **Tests** : `cockpit.test.mjs` (lot 23). Pas de capture : ces lignes n'existent qu'en session réelle avec des demandes et des échéances.

## Lot 22 — nouveautés dans la « Vue d'ensemble » de l'accueil (30 novembre 2026)

- **Quoi** : la « Vue d'ensemble » de l'accueil (tous les dossiers d'un coup d'œil) montre, pour chaque dossier, une pastille bordeaux « N nouveautés » en tête de ses chiffres, qui ouvre directement la section concernée (Pièces s'il y a une pièce nouvelle, sinon Échanges). L'en-tête du panneau totalise les nouveautés de tous les dossiers.
- **Code** : `platform/public/app.js` (`casesOverview`), `platform/public/styles.css` (`.overview-figure.overview-new`). Même source que le lot 21 (`item.unread`), aucun appel de plus.
- **Tests** : `cockpit.test.mjs` (lot 22). Captures : `/mnt/project-files/dashboard/lot22/`.

## Lot 21 — « nouveautés » par dossier (30 novembre 2026)

- **Quoi** : dans la liste des dossiers de l'espace de travail, une pastille bordeaux avec le nombre de pièces et d'échanges déposés **par d'autres personnes** depuis la dernière ouverture du dossier par cette personne (infobulle « 3 nouveautés : 2 pièces, 1 échange »). Sur les cartes de la vue Dossiers, la même information en étiquette. Ouvrir le dossier efface la pastille tout de suite (localement) et pour de bon (le serveur enregistre déjà `case.read`).
- **Rien de stocké en plus** : `store.listCases` calcule le compte depuis les tables `documents`, `messages` et `audit_events` existantes (dernier `case.read` de la personne sur ce dossier). Ce qu'on dépose soi-même ne compte jamais. Un dossier jamais ouvert compte tout ce que les autres y ont mis.
- **Code** : `platform/lib/store.mjs` (`listCases` → `unread: { documents, messages, total }`), `platform/public/app.js` (`unreadLabel`, `clearUnread`, `wsCaseRows`, `casesView`, `loadCase`), `platform/public/styles.css` (bloc « Lot 21 » : `.ws-case-new`, `.case-new`, et `.ws-cases > li { min-width: 0 }` qui corrige un titre long poussant la pastille hors de la colonne).
- **21b, même PR** : sur téléphone, la page d'accueil n'a pas la barre d'onglets du dossier, donc la Chronologie (lot 19) n'était pas atteignable (remarque du fil « Terminer ce qui reste », 12:19). Ajout d'une entrée « Chronologie » en tête des « Outils du dossier » du menu (`index.html`), visible sur ordinateur et téléphone.
- **Tests** : `api.test.mjs` (lot 21 : comptes par personne, remise à zéro à l'ouverture, ses propres dépôts exclus), `cockpit.test.mjs` (pastille sur la ligne, étiquette sur la carte, effacement local après `loadCase`). Captures : `/mnt/project-files/dashboard/lot21/`.

## Lot 20 — PDF « Chronologie du dossier » (30 novembre 2026)

- **Quoi** : dans Actes et documents, un nouveau type de PDF « Chronologie du dossier », et un bouton « PDF de la chronologie » en tête de l'onglet Chronologie (avocat et responsable). Le PDF reprend la chronologie du lot 19 (même source, mêmes droits que la personne qui génère), du plus récent au plus ancien, et est versé aux pièces avec l'état « À vérifier », texte conservé pour la recherche.
- **Code** : `platform/lib/document-generator.mjs` (`DOCUMENT_KINDS.timeline`, dépendance `timeline`), `platform/server.mjs` (câblage), `platform/public/app.js` (bouton `data-live-action="generate" data-kind="timeline"`, traité par live.js comme les autres actes).
- **Tests** : `live.test.mjs` (lot 20 + le type ajouté à la boucle des actes), `cockpit.test.mjs` (bouton présent pour l'avocat, absent en aperçu).

## Lot 19 — chronologie du dossier (30 novembre 2026)

- **Quoi** : un onglet « Chronologie » dans chaque dossier, pour le client comme pour l'avocat. Un seul fil, du plus récent au plus ancien, groupé par jour, qui réunit ce que les modules enregistrent déjà : ouverture du dossier, pièces (et versions), échanges, temps, échéances, pièces demandées, rendez-vous, appels MIMT, salles vidéo et envois à signer. Filtre par type (puces avec compte), lien « Ouvrir … » vers la section concernée.
- **Rien d'inventé** : `platform/lib/case-timeline.mjs` ne lit que les fonctions de liste des modules existants (`store.details`, `deadlines.list`, `documentRequests.list`, `communications.list`, `telephony.listCalls`, `video.history`, `signatures.list`), donc avec leurs droits : la personne cliente ne voit que les échéances partagées, jamais les envois à signer. Lecture seule : `GET /api/cases/{id}/timeline` (405 sinon, 400 avec paramètre URL, 404 hors dossier).
- **Écran** : `timelineView()` dans `app.js` (lecture une seule fois par dossier, `state.timeline`/`state.timelineCase`, filtre `state.timelineFilter`), aperçu construit localement depuis les données fictives. CSS bloc « Lot 19 » (`.timeline`, `.timeline-item`, pastilles colorées par ton).
- **Tests** : `api.test.mjs` (lot 19 : contenu, ordre, droits client/avocat/responsable, 404/405/400), `cockpit.test.mjs` (onglet, lecture unique, groupes par jour, filtre, liens, aperçu sans appel). Captures : `/mnt/project-files/dashboard/lot19/`.

## Lot 18 — aperçu enrichi des sections connectées (30 novembre 2026)

- **Avant** : en mode aperçu (`?demo=1`), les 13 sections qui dépendent d'un service (Appels du dossier, Salle vidéo, Journal horodaté, Actes et documents, Échéances, Console Équipe, Téléphone et MIMT, Courriels d'avis, Avis sur cet appareil, Abonnement agenda, Mon forfait, Abonnement à la plateforme, Pièces demandées) n'affichaient qu'une ligne « L'aperçu n'appelle aucun service ». La page Réglages de l'aperçu cachait même ces sections derrière une seule carte (lot 11).
- **Après** : chaque section explique en quelques lignes ce qu'elle fait une fois connecté, avec « Comment ça marche » en trois étapes et, quand c'est utile, un **exemple clairement marqué « Exemple fictif »** (tableau d'appels, lignes de journal chaînées, salle ouverte, signature envoyée, échéance). Le bandeau « Aperçu en lecture seule — aucun service n'est appelé » reste sur chaque section. Aucun prix, aucun nom d'avocat, aucun texte juridique (D-013) : les forfaits renvoient à la page Forfaits.
- **Code** : `platform/public/live.js` (`PREVIEWS` + `demo(section)`; les exemples sont des fonctions, car `esc`/`icon` ne sont disponibles qu'après `init`), `platform/public/app.js` (la page Réglages de l'aperçu rend de nouveau les six sections `data-live`), `platform/public/styles.css` (bloc « Lot 18 »). Tests : `platform/test/live.test.mjs` (lot 18), `platform/test/cockpit.test.mjs` (le test du lot 11 est remplacé).
- **Pourquoi** : l'aperçu sert de vitrine aux avocats et aux personnes qui hésitent à s'inscrire; des panneaux vides ne vendaient rien.

## Lot 17 — repasse complète du tableau de bord connecté (30 novembre 2026)

Consigne du propriétaire (07:45) : tout vérifier, finaliser, puis aller plus loin. Les 14 écrans de l'aperçu ont été capturés sur ordinateur et téléphone (`/mnt/project-files/dashboard/lot17/`).

- **17a — finitions.** Le robot du guide et le bouton « Besoin d'aide ? » étaient empilés et se touchaient : le dock d'aide est une ligne (robot 46 px à gauche du bouton, panneau et menu au-dessus). Sur téléphone, le pied de page passait d'un bloc à l'autre sans espace (« besoinavocat.caUn outil… ») : il est en colonne. L'en-tête d'un rendez-vous replie l'étiquette d'état (« Votre chronomètre est arrêté ») sous la date au lieu d'écraser le titre.
- **17b — annuaire des clients (D-052).** La page Clients disait « bientôt ». Elle liste maintenant les personnes clientes des dossiers où l'on est avocat ou responsable : nom et courriel du compte (rien d'inventé : « Nom non renseigné » sinon), nombre de dossiers, dernière activité (pièce ou message), et pour chaque dossier la référence, le domaine, l'état (en préparation, prêt à accepter, accepté) et un bouton Ouvrir. Trois chiffres en tête (personnes, dossiers suivis, prêts à accepter), un filtre local, et la recherche locale (Ctrl K) propose aussi les clients. Route `GET /api/clients` (session, sans paramètre) : seuls les dossiers suivis comme avocat ou responsable; une personne cliente obtient une liste vide. Aperçu : une personne fictive.
- Fichiers : `platform/lib/store.mjs` (`listClients`), `platform/lib/case-matching.mjs` (`domainLabel`), `platform/server.mjs`, `platform/public/app.js` (`clientsView`, `loadClients`, recherche locale), `platform/public/styles.css` (blocs « Lot 17 » et « Lot 17b »), tests `api.test.mjs` et `cockpit.test.mjs`.

## Lot 16 — clavardage dans la salle vidéo (30 novembre 2026)

Demande du propriétaire en test connecté : la salle vidéo (« En direct », Vous, Micro, Caméra, Quitter) n'avait pas de chat.

- **Pas de seconde messagerie.** Le clavardage de la salle est le fil « Échanges » du dossier : les derniers messages du dossier sont affichés à droite de la scène vidéo (sous la scène sur téléphone), et chaque message écrit pendant l'appel est un message du dossier (`POST /api/cases/{id}/messages`, inchangé), donc conservé après l'appel et visible dans l'onglet « Échanges ». Les avis « nouveau message » existants s'appliquent.
- **Lecture pendant l'appel.** Nouvelle route `GET /api/cases/{id}/messages?after=<heure serveur ISO>` (membres du dossier seulement) : `live.js` la relit toutes les trois secondes dans la boucle de la salle, et une fois à l'entrée (50 derniers messages). Aucune donnée dans le navigateur, aucun style en ligne.
- **Saisie.** Zone de texte de deux lignes, bouton d'envoi. Sur ordinateur (pointeur fin), Entrée envoie et Maj+Entrée fait une nouvelle ligne; sur téléphone, Entrée reste une nouvelle ligne et le bouton envoie.
- **Mise en page.** `.live-room` : scène + contrôles à gauche, panneau `.live-chat` (260 à 320 px, 320 à 480 px de haut, liste défilante) à droite; une colonne sous 900 px. Sortie de la salle : rechargement du dossier pour que l'onglet « Échanges » montre les messages écrits pendant l'appel.
- Fichiers : `platform/public/live.js`, `platform/public/styles.css` (bloc « Lot 16 »), `platform/lib/store.mjs` (`listMessages`), `platform/server.mjs`, `platform/test/live.test.mjs`.

## Lot 15 — finition de la page d'accueil (30 novembre 2026)

Passe critique après les lots 13 et 14, ordinateur (1440 px) et téléphone (390 px), sans question au propriétaire.

- **Trois étapes** : les trois étapes deviennent des cartes illustrées, comme les fonctions : un vrai écran par étape (`inscription.png`, nouvelle capture de la carte « Créer mon compte »; `pieces.png`; `avocat.png`) avec un badge numéroté bleu marine en haut à droite, puis le titre et une phrase.
- **Groupe avocat** : les six cartes « Pour l'avocat et le cabinet » passent sur trois colonnes (classe `three`, posée quand le groupe compte un multiple de trois cartes sans être un multiple de quatre), au lieu de quatre cartes puis deux orphelines.
- **Questions fréquentes** : chaque question est une carte à fond clair avec une pastille « ? », comme le reste du milieu de page.
- **Titres de section** : largeur portée à 760 px pour que « Les outils que les cabinets utilisent déjà. » tienne sur une ligne; les paragraphes restent à 62 caractères.
- Vérifié à 04:17 UTC sur portail.besoinavocat.ca : lot 13 en ligne, lot 14 pas encore (Redeploy Coolify à cliquer par le propriétaire).
- Hors de ce lot : les étiquettes Google Agenda, Zoom, Clio et Outlook (tableaux `integrations` de `FRONT_TEXT`) appartiennent au fil « Terminer ce qui reste de BesoinAvocat », qui a trouvé leurs clés dans Coolify et corrige lui-même.
- Tests : `platform/test/cockpit.test.mjs` vérifie les trois cartes d'étapes avec leur image, l'image `inscription.png` livrée et le groupe avocat sur trois colonnes. Captures : `/mnt/project-files/dashboard/lot15/`.

## Lot 14 — milieu de page plus visuel (30 novembre 2026)

Retour du propriétaire sur le lot 13 (« trop de texte, pas assez de visuel » dans les cartes du milieu). Complète D-050 :
- Les cartes de fonctions (`.front-card`) portent un **vrai écran du portail** en haut (captures de l'aperçu, données fictives, `platform/public/screenshots/front/{dossiers,pieces,outils,recherche,echanges,avocat,temps,annuaire,equipe}.png`, 1440×900, 48 à 150 Ko) ou, pour les cinq fonctions sans écran d'aperçu, une tuile illustrée `.front-card-art` (icône sur fond marine). Une seule ligne de texte par carte.
- Intégrations et applications : tuiles `.front-logo` avec monogramme coloré `.front-mono` (une lettre, pas de logo de marque : aucun logo tiers n'est dans le dépôt), nom, état, une courte ligne.
- Barre de la page resserrée sous 600 px (débordement horizontal corrigé). Tests : 441/441 (vérifications des images livrées, des tuiles et des monogrammes ajoutées au test « lot 13 »). Captures : `/mnt/project-files/dashboard/lot14/`.
- Pour refaire les écrans après un changement d'interface : lancer l'aperçu (`/?demo=1`) à 1280×800 en facteur 2, découper les zones, ajuster en « cover » 1440×900 (le script du fil est dans le journal; à refaire à la main au besoin).

## Lot 13 — page d'accueil complète, FR/EN (30 novembre 2026)

Décision D-050. Écran avant connexion seulement; parcours de connexion et d'inscription inchangés :
- `signedOut()` : `.front` → `.front-nav` (logo, ancres, `.front-langs` avec `data-action="front-lang"`, bouton `data-action="front-login"`), `.front-hero` (promesse D-049 + carte `.login-card`), `.front-screens` (captures `/screenshots/wide-accueil.png` et `narrow-accueil.png` dans des cadres CSS, `.front-trust`), `.front-guide` (robot `guideRobot('large')`, citation `GUIDE_TEXT`, bouton `data-action="guide-open"`), `.front-features` (deux groupes `.front-grid` de `.front-card` avec `.front-state live|key|soon`), `.front-integrations` (`.front-logos`), `.front-apps` (`.front-app-list` + capture `narrow-demande.png`), `.front-steps`, `.front-plans` (`.front-plan-grid`, prix de `lib/pricing.mjs`), `.front-firms`, `.front-faq`, `.front-footer`. Textes dans `FRONT_TEXT.fr` et `FRONT_TEXT.en`; `state.frontLang` (mémoire de page).
- Dock d'aide avant connexion : `dockActive()` inclut `signedout`; `guideHtml()` et `helpMenuHtml()` renvoient `frontGuideHtml()` / `frontHelpMenuHtml()` dans ce mode. `render()` arme une fois `showGuide(false)` après 2 s sur ordinateur (`desktop()`), jamais sur téléphone.
- CSS : `body.signed-out .topbar, body.signed-out .page-footer` masqués (la page a sa barre et son pied); la règle du lot 10 ne masque plus `.help-dock` avant connexion; bloc « Lot 13 » (grilles 4 → 2 → 1 colonnes à 1100, 600 px; liens d'ancre masqués sous 960 px).
- Tests : 441/441 (trois tests « lot 13 », test du lot 12 remplacé). Captures : `/mnt/project-files/dashboard/lot13/`.

## Lot 12 — page d'accueil du portail (30 novembre 2026)

Décision D-049. Écran avant connexion seulement :
- `signedOut()` : `.front` → `.front-hero` (promesse `h1` + `.front-lead` + `.front-actions` + `.front-facts`, carte `.login-card` avec `h2#login-title` « Se connecter » / « Créer mon compte »), `.front-steps` (01 Ouvrez votre dossier, 02 Déposez vos pièces, 03 Un avocat l'accepte), `.front-firms` (bande navy, bouton « Espace avocat · 14 jours gratuits » si `health.lawyerSpace`), `.front-legal`. L'ancien `.welcome-card`, les tuiles `.feature-grid`, le surtitre et les pastilles disparaissent; les formulaires (`login-form`, `email-code-request-form`, `client-signup-form`, étapes `auth-steps`, `login-lawyer`) sont les mêmes.
- CSS `body.signed-out` : barre latérale, bouton menu, recherche locale, pastille IA, voyants, puce utilisateur et bouton d'aide masqués; `.breadcrumb` ne montre que « BesoinAvocat »; contenu limité à 1180 px; pied de page sur une ligne. Titre en Inter (sans-serif), pas en serif.
- Captures avant/après (ordinateur 1440 et téléphone 390) : `/mnt/project-files/dashboard/lot12/`. Tests : 439/439 (nouveau test « lot 12 »).

## Lot 11 — deuxième vérification de bout en bout (26 novembre 2026)

Même parcours que le lot 10, plus `/avocats` et `/suppression-compte` : 27 écrans, deux largeurs, 430 tests. Corrigé (D-045) :
- `render()` n'appelle plus `showGuide(false)` à l'arrivée sur l'accueil téléphone; `guideMemory.autoShown` n'est plus posé. Le guide s'ouvre par `#guide-avatar` ou « Besoin d'aide ? → Guide BesoinAvocat ».
- `settingsView()` en mode aperçu : une carte « Réglages du compte » remplace les cinq sections `data-live` (notices, phone, calendar-feed, billing, membership); hors aperçu, rien ne change (les sections du fil monétisation sont intactes).
- Tests : le test du guide ouvre désormais le guide par le bouton robot; nouveau test « lot 11 » pour Réglages.
