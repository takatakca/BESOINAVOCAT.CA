# Parcours client, parcours avocat et conformité — 8 décembre 2026

*Fil « Parcours et conformité » (Claude Code, session 01YAyd8r9esx7QuHuxVykmbN), ordre de Matt du 8 décembre 2026. Décision : [D-059](DECISIONS.md). PR : [#251](https://github.com/takatakca/BESOINAVOCAT.CA/pull/251).*

## Comment c'est testé

- **En direct** (portail.besoinavocat.ca, Chromium, bureau 1440 px et téléphone 390 × 844) : toutes les pages publiques, la santé, les témoins, les requêtes vers des tiers, la langue, la bulle d'aide, la connexion Google jusqu'à l'écran de Google. Je ne tape ni mot de passe ni code reçu par courriel sur le site en production (règle de sécurité de Claude) : la partie connectée en production reste à faire par une personne (voir « Reste »).
- **Banc local** (même code que la production, `https://localhost`, fournisseur d'identité simulé, aucune donnée réelle) : parcours client et avocat complets, dans le vrai navigateur, sans erreur de page ni réponse 4xx/5xx inattendue.

## Parcours client — constats et corrections

| Étape | Constat | Suite |
| --- | --- | --- |
| Arrivée, fenêtre d'inscription | S'ouvre après 15 s, montre « Rabais nouveau client : 10 % … code FIRST10 » (en direct). Revenait pour un client déjà inscrit dont la session avait expiré. | Corrigé : plus jamais après une première connexion (préférence locale, D-059). |
| Langue | L'accueil restait en français même pour un navigateur anglais ou espagnol; le formulaire de connexion et d'inscription restait en français en EN/ES (« The sign-in form is in French »). | Corrigé : langue du navigateur par défaut, choix gardé, formulaire traduit EN/ES. |
| Inscription (nom, courriel, consentement, code) | Fonctionne (banc local). Le formulaire ne disait pas à quoi servent les renseignements et ne menait pas à la politique. | Corrigé : une ligne de finalité + liens Politique et Conditions. |
| Connexion Google | En direct : le bouton mène à l'écran de connexion de Google (« Accéder à TAKATAK »). | Rien à corriger dans le code. À noter : Google affiche TAKATAK, pas BesoinAvocat (écran de consentement OAuth du projet Google, geste de Matt s'il veut changer le nom). |
| Connexion par code courriel | En direct : `emailCodeConfigured` vrai, `emailTransport` « smtp ». Réception d'un vrai code non vérifiée par moi. | Reste : un essai réel par Matt. |
| Premier dossier, pièce, domaine | Banc local : dossier d’essai fictif, Affaires et entreprises, résumé, une pièce PDF : créé du premier coup. | Rien à corriger. |
| « Vers votre avocat » | Banc local : « Mon dossier est prêt pour un avocat » → « Votre dossier est offert aux avocats » avec ce qu'ils voient; après acceptation, « Dossier accepté par Me … » et un message dans le dossier. | Rien à corriger. |
| Rendez-vous, appels, vidéo, échanges | Banc local : échanges dans les deux sens; « Appels et vidéo » et « Rendez-vous » s'ouvrent (planification réservée à l'avocat ou au responsable, par conception). | Rien à corriger. |
| Paiement (forfait, carte) | Le code FIRST10 n'était rappelé nulle part au moment de payer. | Corrigé : rappel dans le choix du forfait, avant Stripe (Stripe accepte déjà les codes). |

## Parcours avocat — constats

| Étape | Constat |
| --- | --- |
| `/avocat`, inscription | Formulaire clair (nom, Barreau et cabinet facultatifs, courriel, consentement qui dit le prix et la carte). Code reçu, espace ouvert (banc local). |
| Dossier offert | « Dossiers prêts à accepter » montre le titre, le domaine, le résumé, le nombre de pièces et la date; **aucun nom de pièce** dans la page avant l'acceptation; le serveur ne renvoie ni les pièces ni l'identité de la personne (`lib/case-matching.mjs`, `readyCases`). |
| Accepter | Un clic; le dossier passe dans « Mes dossiers », « Ouvrir le dossier » mène au dossier avec ses pièces. |
| Ajouts | Bulle d'aide et sélecteur FR/EN/ES ajoutés à `/avocat`. |
| Dossier réel offert le 8 décembre (production) | Le dossier n'existe qu'en production; le voir côté avocat exige une session d'avocat en production (code courriel). Non vérifié par moi — voir « Reste ». |

## Conformité (Loi 25)

- **Politique** : français (fait foi), anglais `/privacy`, espagnol `/privacidad`; Pierre Lévesque nommé dans les trois; liens `hreflang`. §6 complété (Stripe, Google, Amazon, SMTP chez MochaHost), §9 deux préférences locales, §11 droits depuis le portail.
- **Témoins** : en direct, aucune requête vers un tiers et aucun témoin ni stockage avant toute action, sur les 12 pages publiques (bureau et téléphone). Le portail n'a que des témoins strictement nécessaires; aucun outil de suivi. Google ne se charge qu'au clic sur « Continuer avec Google ».
- **Droits** : copie des renseignements (JSON) et demande préparée d'accès, de rectification ou de suppression dans Réglages; page `/suppression-compte`.
- **Formulaires** : consentement obligatoire à l'inscription client et avocat; finalité et liens ajoutés côté client.
- **Langue** : FR/EN/ES visible sur toutes les pages publiques. Traduit : accueil, connexion et inscription, fenêtre d'offre, politique. Restent en français : aide, conditions, page de suppression, espace avocat, tableau de bord (EN/ES mènent à l'accueil traduit).
- **Bulle d'aide** : un bouton rond en bas à droite sur téléphone; contrôlée à chaque position de défilement, elle ne recouvre aucun bouton, lien ou champ (13 pages publiques, 7 vues du tableau de bord, 0 recouvrement).

## Accès avocat : les deux modes (décision de Matt)

1. **Offre ouverte aux avocats du domaine** : livrée et vérifiée (banc local) — rien enlevé.
2. **Invitation d'un avocat précis (phase 2, mode invité sans compte)** : le mécanisme actuel `case_invitations` (`lib/lawyer-accounts.mjs`) donne un code `AV-XXXX-XXXX` (empreinte SHA-256 seulement, 14 jours, un usage, révocable, journalisé) mais l'avocat doit avoir un compte avocat, et le tableau de bord du client n'a pas d'écran pour l'inviter. L'écran est construit par une autre session. Points de conformité à garder pour cet écran :
   - le client voit, avant d'envoyer, ce que l'avocat invité verra (tout le dossier) et pour combien de temps;
   - le lien d'invitation est lié à l'adresse invitée, à usage unique, expire, est révocable par le client, et l'avocat confirme son adresse par un code (pas de mot de passe);
   - l'accès invité est limité à ce seul dossier, chaque consultation est journalisée, et l'avocat voit un rappel de confidentialité et le lien vers la politique;
   - la politique (§5 et §6) parle déjà de « l'avocat … que vous avez invité »; si le mode invité ajoute un courriel envoyé à un tiers, ajouter une phrase à §6.

## Reste (gestes d'une personne)

- **Dossier réel offert le 8 décembre, côté avocat, en production** : se connecter à `/avocat` avec un compte avocat du locataire du portail (domaine « Affaires et entreprises » coché, ou aucun domaine coché) et vérifier que la carte montre le titre, le domaine, le résumé et le nombre de pièces, sans pièce.
- **Code courriel réel** : un essai d'inscription avec une vraie boîte pour confirmer l'arrivée du code par SMTP.
- **FIRST10 dans Stripe** : confirmer que le code promotionnel existe dans le compte Stripe de production et qu'il est limité à la première transaction.
- **Relecture juridique** des versions anglaise et espagnole de la politique (traductions; la version française fait foi).

## Reprise du 9 décembre 2026

Décisions de Matt reçues : **mode invité tel quel** (l'avocat prévisualise sans compte et crée son espace avocat pour ouvrir les pièces); **bascule PostgreSQL** lancée par la session construction, hors de ce fil.

**Revérifié en production publique, sans session (06:30–06:45 UTC)** :
- `/privacy` et `/privacidad` en ligne (200); les pages servies étaient identiques octet pour octet aux fichiers de `main` avant cette relecture.
- Sélecteur FR/EN/ES présent sur les 15 pages publiques, au bureau (1440 px) et au téléphone (390 px); aucune requête vers un tiers, aucun témoin et aucun stockage avant une action.
- Fenêtre FIRST10 pour un visiteur non inscrit : s'ouvre vers 16 s (jamais avant 10 s), en français (fr-CA), anglais (en-US) et espagnol (es-MX) selon le navigateur, annonce « 10 % » et le code FIRST10; « Créer mon dossier » ouvre le formulaire d'inscription; une fois fermée, elle ne revient pas pendant la même visite; rien n'est stocké à la fermeture.
- Détail relevé, hors de ce fil : `/favicon.ico` répond 404 (le navigateur le demande sur les pages sans icône déclarée, comme `/aide`).

**Relecture des versions anglaise et espagnole de la politique** (fidélité au français qui fait foi, orthographe) — 20 corrections en anglais, 20 en espagnol :
- les deux mises à jour datées (7 et 8 décembre) et leur objet, comme en français, au lieu d'une seule date;
- « la personne responsable » des membres du dossier (§6) traduite par « responsable du dossier », pour ne pas la confondre avec la personne responsable de la protection des renseignements personnels (§2);
- termes de la Loi 25 : *privacy impact assessment* / *evaluación de impacto relativa a la privacidad* pour l'évaluation des facteurs relatifs à la vie privée; titre officiel français de la loi québécoise gardé en espagnol, avec sa traduction;
- la collecte de « l'enregistrement d'un appel » (§3) rendue comme une donnée recueillie, comme en français; « permis » = permis de conduire; « demandes indésirables » = pourriel (spam); « réponses aux questions du parcours »;
- orthographe canadienne en anglais (*analyze*, *practising*, *licence*); tournures espagnoles corrigées (*coinciden*, *véase*, *se le avisa*, *salvo la conservación exigida*).
- Contrôles : vérification orthographique automatique (dictionnaires Hunspell en_CA et es) sans faute restante, hors noms propres, termes français et mots techniques valides; même structure que le français section par section (puces, passages en gras, chiffres), garantie par un nouveau test.

**Reste aux sessions qui ont l'accès authentifié** (je ne tape ni mot de passe ni code reçu par courriel en production) : voir, avec une session d'avocat en production, le dossier réel offert le 8 décembre (Affaires et entreprises : titre, résumé, nombre de pièces, aucune pièce avant acceptation); un essai d'inscription réelle de bout en bout (code reçu par SMTP).
