# Analyse d'un concurrent direct — JuriGo.ca (10 décembre 2026)

Préparé par Claude (session 01Hdrs2VvZzrZmkCsUdbdBW8, signé Taktak), sur ordre du 10 décembre 2026.
Sources : pages publiques de JuriGo lues le 10 décembre 2026 ([accueil](https://www.jurigo.ca/),
[page avocats](https://jurigo.ca/professionnels), [à propos](https://jurigo.ca/a-propos/),
[référencement](https://jurigo.ca/referencement-avocats-leads)). Les chiffres de JuriGo sont **ses propres
annonces**, non vérifiées. Côté BesoinAvocat : `platform/lib/pricing.mjs` et `/api/health` en production.
Une première analyse (Legal Fiber, magasins d'applications) existe dans `AMAZON-RESOUMISSION-2026-12-09.md`.

## Pourquoi JuriGo

Même marché (Québec d'abord), même promesse au public (« trouver le bon avocat »), même acheteur payant
(l'avocat). C'est le concurrent qu'un avocat québécois citera en premier quand on lui proposera BesoinAvocat.

## Ce que JuriGo annonce

| Sujet | JuriGo |
|---|---|
| Ancienneté | Fondée au Québec en 2019, par des avocats, des programmeurs et des gens de marketing Web |
| Taille | « + de 1 700 avocats »; « plus de 1 200 cabinets partenaires actifs »; 220 000 personnes aidées |
| Volume | « plus de 6 000 références par mois »; ailleurs « + de 75 000 par an » et « plus de 30 000 par année » — trois chiffres différents sur le même site |
| Territoire | Québec, Ontario, Colombie-Britannique; l'Alberta citée sur l'accueil seulement |
| Parcours du public | Quelques questions (enjeu, lieu) → la demande part aux avocats au profil correspondant → la personne parle à un cabinet. « Sans obligation » |
| Modèle payant | L'avocat achète des **blocs de références**; il ne paie que celles qu'il accepte. Une référence refusée 15 fois (10 pour les petits dossiers, 5 pour l'aide juridique) est quand même débitée |
| Prix | **Non publiés.** « Forfaits » et essai « sans risque », à discuter avec un représentant |
| Exclusivité | Une fois la référence acceptée, aucun autre partenaire ne peut joindre ce client par JuriGo |
| Ce que l'avocat voit | Noms des parties (conflits d'intérêts) et description; bouton accepter ou refuser |
| Promesse de rendement | « 8 à 12 fois l'investissement »; 30 à 40 % des références deviendraient des dossiers — sans méthode |
| Caution | Se dit « référée tous les jours par le Barreau du Québec » et par des tribunaux |
| Autre produit | « Première ligne » : consultation d'information, réponse en moins de 24 h en semaine, sans mandat |
| Langues | Français et anglais. Espagnol : rien |
| Dossier, pièces, application | Un lien de connexion existe; aucune fonction de dossier, de dépôt de pièces ou d'application n'est décrite |
| Vie privée | Lien « Politique de confidentialité »; la Loi 25 n'est pas nommée sur les pages lues |

## BesoinAvocat en regard (état réel du 10 décembre 2026)

| Sujet | BesoinAvocat | Lecture |
|---|---|---|
| Ce que l'avocat reçoit | Un **dossier prêt** : pièces classées, chronologie, recherche, invitation directe | Avantage net : JuriGo vend un contact, nous livrons le dossier |
| Prix avocat | Public : 14 jours gratuits avec carte, puis 3 600 $ par an ou 450 $ par mois | Clair, mais **fixe et sans volume prouvé**; JuriGo vend à l'unité acceptée |
| Prix client | Gratuit (1 dossier), puis 19 $/mois ou 150 $/an, ou 49 $/mois ou 390 $/an | JuriGo est gratuit pour le public; notre payant doit se justifier par le dossier |
| Langues | Français, anglais, espagnol sur les 15 pages publiques | Avantage |
| Loi 25 | Politique en trois langues, responsable nommé | Avantage, à dire |
| Preuve sociale | Aucune référence publiée, aucun avis, aucun volume | **Faiblesse principale** |
| Réseau d'avocats | À bâtir; aucun envoi aux avocats avant la certification verte | JuriGo a sept ans d'avance |
| État du produit | Portail en production sur PostgreSQL; connexion et dossier réel non certifiés (passe 2) | À finir avant toute comparaison publique |

## Ce qu'on en tire

1. **Ne pas se battre sur le volume.** Se présenter comme l'outil qui remet à l'avocat un dossier complet, là où JuriGo remet un nom et une description.
2. **Le prix fixe est le point faible.** 450 $ par mois sans aucun dossier garanti se compare mal à « vous ne payez que ce que vous acceptez ». Décision de Matt à prendre : garder le fixe, ou ajouter une formule au dossier accepté pour les premiers cabinets. Rien n'est changé ici.
3. **L'essai avec carte freine** face à un essai annoncé « sans risque ». Même décision, même propriétaire.
4. **Publier ce que JuriGo ne publie pas** : le prix (déjà fait), la Loi 25, l'espagnol, et un exemple de dossier prêt avec des données fictives.
5. **Aucune caution du Barreau à revendiquer** tant qu'elle n'existe pas. Un avis de conformité au Code de déontologie (partage d'honoraires, publicité) est à demander avant de vendre une formule au dossier.
6. **Ne jamais citer de chiffres de rendement** comme le « 8 à 12 fois » : non démontrés chez eux, indémontrables chez nous aujourd'hui.

## Limites

Lecture des pages publiques seulement, un seul jour. Aucun compte créé, aucun contact avec JuriGo, aucun prix obtenu.
Le modèle « blocs de références » vient de leur page pour avocats; les prix réels sont inconnus.
