# Inventaire de l'offre BesoinAvocat — 30 novembre 2026

Relevé fait par le fil « Revamp portal dashboard to premium level » (lot 13, D-050) à partir du dépôt entier et du dossier Google Drive du projet, pour que la page d'accueil du portail montre tout ce que la plateforme offre, avec l'état réel de chaque fonction. Les chemins partent de la racine du dépôt.

États : **EN LIGNE** = codé et déployé; **CLÉ** = codé, en attente d'une clé, d'une configuration, d'une révision ou d'une entente; **PRÉVU** = pas construit. Sur la page d'accueil, ces états deviennent « En ligne », « En activation » et « À venir ».

## 1. Côté personne cliente
- Inscription libre « Créer mon tableau de bord » (code par courriel ou Google; le compte vit chez TAKATAK, invisible pour la personne). EN LIGNE. Preuves : D-036; `platform/lib/client-accounts.mjs`.
- Préparer le dossier : 16 domaines, résumé, états *En préparation* → *Prêt* → *Accepté*. EN LIGNE. Preuves : D-036; `platform/lib/case-matching.mjs`.
- Pièces avec provenance : glisser-déposer (20 fichiers), mention « à vérifier », visionneuse, PDF, images, vidéo, `.docx`. EN LIGNE. Preuve : `docs/ESPACE-DE-TRAVAIL.md`.
- Outils de travail : document Word (vrai `.docx`, versions), tableau d'annotation (repères numérotés, floutage), présentation `.pptx`, message vidéo ou vocal de 5 min. EN LIGNE. Preuve : `docs/ESPACE-DE-TRAVAIL.md`.
- Recherche qui cite ses sources (page, méthode d'extraction), dictée du navigateur (45 s, 200 caractères, aucun audio stocké). EN LIGNE. Ce n'est pas de l'IA. Preuve : `docs/RECHERCHE-ET-DICTEE.md`.
- Paquet tribunal (ZIP, bordereau P-1…, SHA-256, LISEZ-MOI) et bouton « Ouvrir Lexius ». EN LIGNE. Lexius n'a pas d'API : l'avocat dépose lui-même. Preuves : `docs/ETAT-INTEGRATIONS-2026-11-18.md` §5; `platform/lib/court-package.mjs`.
- Échéances saisies par l'avocat, export `.ics`. EN LIGNE. Le portail ne calcule aucun délai légal. Preuve : `docs/COCKPIT-PREMIUM-2026-11-04.md`, lot 4.
- Pièces demandées, messages, rendez-vous, suivi du temps et « Usages » (chronomètre, sans facturation). EN LIGNE. Preuve : lot 2.
- Salle vidéo du dossier (WebRTC). EN LIGNE; relais TURN selon `BESOINAVOCAT_TURN_*`, état non confirmé. Preuve : `platform/lib/video-room.mjs`.
- Avis Web Push (5 appareils, sans contenu du dossier). EN LIGNE le 27 nov. Preuve : D-047.
- Avis par courriel (Resend) depuis avis@besoinavocat.ca. EN LIGNE le 27 nov. Preuve : journal 2026-11-27 17:10.
- Suppression du compte : page `/suppression-compte` (demande par courriel, 30 jours). EN LIGNE.
- PWA et mode hors ligne (manifeste, `sw.js`, `offline.html`). EN LIGNE. Preuve : `docs/APPS-MAGASINS.md` §2.
- Annuaire des clients : « bientôt ». PRÉVU.

## 2. Côté avocat et cabinet
- `/avocat` : essai de 14 jours, codes d'invitation, « Dossiers prêts à accepter » filtrés par domaine; avant l'acceptation, ni pièces, ni messages, ni identité. EN LIGNE. Preuves : `docs/ESPACE-AVOCAT.md`; D-036.
- Priorité : dossiers Premium puis Membre en tête, badge « Prioritaire ». EN LIGNE. Preuve : D-047.
- Prix avocat (D-046, 27 nov., règle la plus récente) : carte demandée à l'inscription, 14 jours gratuits, puis 3 600 $/an ou 450 $/mois. Preuves : `platform/lib/pricing.mjs` (`LAWYER_PLANS`); `forfaits.html`.
- Groupe Équipe (le numéro public fait sonner les avocats disponibles), appels et textos depuis un dossier, enregistrements : CLÉ. Clé et secret MIMT posés dans Coolify le 29 novembre; reste le numéro (855) 3-AVOCAT, en transfert chez Twilio (5 à 15 jours).
- `/avocats` (annuaire public : nom du cabinet et ville) : EN LIGNE; « Top placement » à venir. Preuve : `docs/ANNUAIRE-AVOCATS.md`.
- `/demandes` (boîte de réception) : CLÉ (`BESOINAVOCAT_INTAKE_REVIEWERS`).
- `/demande` (formulaire public FR/EN) : page servie; envoi détaillé derrière `BESOINAVOCAT_INTAKE_REQUEST_ENABLED`.

## 3. Forfaits des personnes clientes (grille A, D-043 modifiée par D-046)
Source : `platform/lib/pricing.mjs` et `forfaits.html`, CAD, taxes en sus.

| Offre | Prix | Contenu |
|---|---|---|
| Découverte | 0 $ | 1 dossier, 1 Go, PDF, images et notes vocales, messages et rendez-vous, appel vidéo avec l'avocat |
| Membre | 150 $/an ou 19 $/mois | 5 dossiers, 25 Go, vidéos dans les pièces, dossier proposé en priorité |
| Premium | 390 $/an ou 49 $/mois | Dossiers illimités, 100 Go, soutien prioritaire |
| Espace supplémentaire | 5 $/mois par 50 Go | Jusqu'à 20 tranches, Membre et Premium |
| Module d'intégration | 30 $ une fois | Zoom, Google Agenda, Outlook · Microsoft 365, DocuSign, Clio Manage, QuickBooks Online |
| Abonnement Intégrations | 190 $/an ou 24 $/mois | Garde les modules branchés |

- Essai : 14 jours, carte demandée, puis facturation à l'année par défaut; le mois coûte 50 % de plus.
- `docs/MONETISATION.md` §1 « Pourquoi » et §4 étape 1 citent encore 15 $, 39 $ et 19 $ : périmés, D-046 prime.
- Stripe : mode réel sur le compte ALKAO.CA; session `cs_live_` vérifiée le 27 nov.; aucun premier paiement réel encore vu.

## 4. Intégrations et téléphonie
- MIMT, (855) 3-AVOCAT (855 328-6228) : numéro décidé (D-037). Code livré; il manque `PARTNERS=on` chez MIMT, la clé API, le webhook et l'entente Loi 25. Le propriétaire dit le 30 nov. que son autre assistant a terminé les textos; non confirmé dans le dépôt, donc « En activation » sur l'accueil.
- Zoom, Google Agenda, Outlook, Clio : identifiants dans Coolify, clé de chiffrement créée automatiquement (D-048). « Prêts à connecter », mais aucun essai documenté avec un vrai compte; app Zoom en révision; Google en mode Test.
- DocuSign : environnement `demo`. QuickBooks : `sandbox`, connexion seulement. CanLII : code prêt, clé demandée le 29 novembre 2026 (formulaire CanLII envoyé), en attente de réponse. Notarius : PRÉVU.
- Abonnement agenda `.ics` : EN LIGNE (`BESOINAVOCAT_CALENDAR_FEED_ENABLED=true` depuis le 27 novembre). Resend : EN LIGNE. Twilio : SMS reçus seulement, retiré de la téléphonie. IA : `/api/capabilities` renvoie `ai:false`.

## 5. Applications
- PWA : EN LIGNE; PWABuilder « store ready ».
- Google Play (`ca.besoinavocat.portail`) : envoyée en examen (production, Canada) selon `docs/BILAN-2026-11-21.md`.
- Amazon (tablettes Fire, Fire TV) : fiche complète, en examen. Microsoft Store : vérification du compte. Samsung : « Security error ». Huawei : vérification envoyée. Apple : pas de compte.
- Apps natives Expo v2.0.0 (Android, iPhone) : construites (PR 104), pas encore envoyées en magasin.

## 6. Guide, visite et dictée
- Guide robot (`GUIDE_TEXT`) : « Je suis là pour vous aider et vous guider. Pas vous conseiller, mais bien vous guider à préparer votre dossier pour votre avocat. » EN LIGNE, bouton « Besoin d'aide ? ». Depuis D-045, pas d'ouverture automatique sur téléphone; depuis D-050, une présentation unique sur ordinateur avant connexion.
- Visite guidée (`TOUR_STEPS`) : EN LIGNE. « Assistant IA : réponses automatiques bientôt » : PRÉVU.

## 7. Langues
- `/demande` bilingue FR/EN; l'aide répond en français ou en anglais; fiches des magasins FR et EN; page d'accueil FR/EN depuis le lot 13 (le formulaire de connexion reste en français).

## 8. Mentions obligatoires et formulation approuvée
- « BesoinAvocat n'est pas un cabinet d'avocats et ne donne pas de conseils juridiques. » (`forfaits.html`)
- « Un outil de préparation, pas un cabinet d'avocats ni un service de conseils juridiques. Aucune commission sur vos honoraires. » (`avocat.html`)
- « …ne crée aucune relation avocat-client et ne remplace pas un avis juridique. En cas de danger immédiat, composez le 911. » et « Elle ne garantit ni la disponibilité ni l'attribution d'un avocat. » (`demande.html`)
- Honoraires : « ils ne passent jamais par BesoinAvocat » (D-025). Paiement : « Stripe; BesoinAvocat ne voit jamais votre carte ». D-013 : ni chiffres, ni avis, ni profils inventés.
- Positionnement : D-035/D-036 « Préparez votre dossier. Trouvez votre avocat. »; D-049 « Votre dossier, prêt pour votre avocat. »
- Loi 25 : pages `/confidentialite`, `/conditions`, `/suppression-compte` publiées; textes de `docs/legal/` à faire valider par un avocat (D-037). L'entente Loi 25 avec MIMT doit être signée avant les appels.
