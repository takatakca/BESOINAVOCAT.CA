# Redirection du domaine principal vers le portail — constat et geste restant (8 décembre 2026)

Ordre du propriétaire (8 décembre) : prochaine priorité = rediriger `besoinavocat.ca` vers le portail, **sans toucher au contenu du client**. Aucun secret dans ce fichier.

## Constat en direct (Firecrawl, sans cache, 8 décembre)
| Adresse | Résultat |
| --- | --- |
| `https://besoinavocat.ca/` | 200, **WordPress 7.1.5 + Elementor** (aucun renvoi) |
| `https://www.besoinavocat.ca/faq` | renvoie vers `https://besoinavocat.ca/faq/` (200, WordPress) |
| `https://portail.besoinavocat.ca/api/health` | 200, portail sain (publicLine false, amazonBilling true, emailTransport smtp) |

Les notes du 2 et du 5 décembre disaient « apex et www en 301 vers le portail » ([RETRAIT-WORDPRESS](RETRAIT-WORDPRESS-2026-12-01.md)). Ce n'est **plus vrai** : après la correction de Matt du 6 décembre (aucune modification, rien d'effacé), l'apex est revenu au WordPress du client. Le code de renvoi du portail (`domainRedirect`, `platform/server.mjs`, test `platform/test/domain-redirect.test.mjs`) est intact; il n'agit que si l'apex arrive au portail.

## Ce qui doit changer (geste d'infrastructure, pas de code ni de contenu)
Une seule chose : faire arriver `besoinavocat.ca` et `www` au conteneur du portail sur Coolify (vps1), qui répond déjà 301 vers `https://portail.besoinavocat.ca`.
1. DNS (zone chez MochaHost) : apex `A 209.42.24.127` → `A 31.220.96.134` (TTL 300), `www` en CNAME de l'apex. **Ne pas toucher** MX (`0 mail.besoinavocat.ca`), `mail`, `webmail`, TXT/SPF/DKIM, `portail`. Le courriel `info@` reste chez MochaHost.
2. Coolify : domaines de l'application = `portail`, apex, `www`; `BESOINAVOCAT_REDIRECT_HOSTS` = apex et www; un Redeploy si Traefik n'a pas encore son certificat.
3. **Le WordPress n'est ni supprimé ni modifié** : fichiers, base `bolonca_wp817`, archive, domaine supplémentaire cPanel et zone DNS restent en place; le retour arrière = remettre l'`A` à `209.42.24.127`.

## Contrôle après le geste
`https://besoinavocat.ca/`, `/demande`, `/tableau-de-bord`, `/professionnels`, `https://www.besoinavocat.ca/faq` → 301 puis 200 sur le portail (tableau d'équivalences dans RETRAIT-WORDPRESS), certificats valides, `/api/health` 200, MX inchangé, un courriel de test reçu à une adresse @besoinavocat.ca, `node www/tools/inventory-content.mjs --check` toujours `"ok": true` (empreinte `cfa0876d…`).

## Pourquoi je ne l'ai pas fait
Je n'ai ni accès DNS ni accès Coolify/cPanel depuis ce fil; la règle du 6 décembre interdisait tout changement DNS/hébergement sans ordre exprès. L'ordre du 8 décembre autorise la redirection : le geste revient au propriétaire ou à la personne qui détient la zone DNS et Coolify. Aucun déploiement ni changement n'a été fait par ce fil.
