# Amazon Appstore — preuve de préparation en lecture seule (10 décembre 2026)

Rien n'est soumis ni signé. Aucune valeur secrète n'est lue, copiée ni affichée. Dossier complet : `docs/AMAZON-DOSSIER-RESOUMISSION-PREPARE-2026-12-10.md`.

## Preuves
| Point | Preuve | État |
|---|---|---|
| Correctif IAP n° 235 | PR #235 « Paiement Amazon dans l'app native (+30 %) et renvoi de besoinavocat.ca vers le portail », fusionnée le 2026-12-01 (commit de fusion `fb02d6b3`), ancêtre de `main` actuel `ce19c590` (vérifié par `git merge-base --is-ancestor`). | Fait |
| Nom de variable `BESOINAVOCAT_AMAZON_SHARED_SECRET` dans Coolify | Le code ne lit que ce nom (`platform/lib/billing-amazon.mjs`, `AMAZON_SHARED_SECRET_NAME`); l'ancien nom `…_SHARED_KEY` est retiré. La production publie `amazonBilling: true` à `/api/health` (relu en direct le 2026-12-10, maxAge 0). Ce drapeau n'est vrai que si la variable existe **et** a un format valide (16 à 512 caractères imprimables). Donc la variable est présente et lisible par le portail, sans que sa valeur soit connue de personne ici. | Prouvé indirectement; aucun accès à l'API Coolify |
| Pas de bac à sable en production | `amazonSandbox: false` (même relevé). | Fait |
| Pas de paiement externe côté Amazon | `/conditions?app=amazon` : formulation Amazon seulement, aucun lien de paiement externe (relevé du 10 déc.). | Fait |
| Catalogue offert | Après #265 : 3 termes (Membre annuel 195,00 $, Membre mensuel 24,70 $, Premium mensuel 63,70 $ CAD; essai 14 jours; sous 399,99 $). `main` en offre encore 5 : #265 doit être fusionnée avant le kit à signer. | En attente du oui de Matt |
| Kit à signer | Le kit signé doit venir de la CI de `main` après #265. Ancien kit (run 47489891318) obsolète. Kit provisoire non signé de #265 : run 48489865408, expire 2027-01-09. | À produire après #265 |

## Checklist de resoumission (B.2–B.9), état
B.2–B.9 : voir le dossier. **Tout est à faire par Matt dans la console Amazon** : confirmer « Premium mensuel seulement » par écrit, copier le `.pem` à la main, exécuter `SIGNER.bat` avec le kit de `main`, soumettre avant le 2027-01-04. Captures d'écran de boutique : à refaire ou confirmer sur une vraie tablette Fire.

## À ne pas faire (ici)
Pas de soumission, pas de signature, pas de lecture de secret, pas d'achat ni d'essai par carte, aucune modification de Coolify.
