# Retrait du WordPress de besoinavocat.ca — 1er décembre 2026

Décision du propriétaire (1er décembre 2026) : le WordPress hébergé chez MochaHost est retiré. `besoinavocat.ca` et
`www.besoinavocat.ca` servent le portail bâti depuis ce dépôt et déployé par Coolify. Elle remplace l'approche du
[plan de raccordement du 18 novembre](RACCORDEMENT-SITE-PUBLIC-2026-11-18.md). Aucun secret dans ce fichier.

## Comment l'apex « sert le portail »

Le portail répond sur les trois noms, mais renvoie `besoinavocat.ca` et `www.besoinavocat.ca` (301, ou 308 pour un
envoi de formulaire) vers `https://portail.besoinavocat.ca`. Pourquoi ne pas servir le portail sous deux adresses :

- la connexion Google (Supabase n'accepte que `https://portail.besoinavocat.ca/**`, et Supabase est hors limites);
- les retours Stripe, OAuth (Zoom, Google, Clio, DocuSign, QuickBooks) et les webhooks sont inscrits à cette adresse;
- l'app Android (Digital Asset Links), les notifications Web Push et la session du navigateur sont liées à une origine.

Les anciens liens du WordPress arrivent au bon endroit (`platform/server.mjs`, `domainRedirect`; tests
`platform/test/domain-redirect.test.mjs`) :

| Ancien lien | Arrive sur |
| --- | --- |
| `/`, `/?signup=1` | même chemin sur le portail |
| `/demande`, `/demande/` | `/demande` |
| `/tableau-de-bord`, `/tableau-de-bord/` | `/?signup=1` (création du tableau de bord) |
| `/professionnels`, `/professionnels/` | `/avocat` |
| `/faq`, `/faq/` | `/aide` |
| pages du portail (`/avocat`, `/forfaits`, `/aide`, …), `/api/…`, `/.well-known/…` | même chemin |
| tout autre chemin (articles, `/wp-admin`, …) | accueil du portail |

`BESOINAVOCAT_REDIRECT_HOSTS` change la liste des noms renvoyés (vide = aucun renvoi). La cible est `APP_ORIGIN`.

## Étapes

1. **Fait (1er décembre, en soirée).** Coolify, app `besoinavocat-portail` : étiquettes Traefik ajoutées à la main
   (gestion des étiquettes en mode manuel), routeurs `http-2-…` (renvoi https) et `https-2-…` (certificat Let's Encrypt)
   pour `Host(besoinavocat.ca) || Host(www.besoinavocat.ca)`, même service que `portail`. Vérifié après rechargement.
   Actif au prochain **Redeploy**.
2. **Code.** Renvoi `domainRedirect` (dans la PR 235). Puis déploiement du portail : depuis le 1er décembre, le
   workflow GitHub « BesoinAvocat Coolify deploy » (Run workflow, cible `portal`) le fait, les deux secrets de
   l'environnement `production` étant posés par Matt.
3. **DNS (zone chez MochaHost, serveurs `ns1-4.mysecurecloudhost.com`).** La zone se gère dans le cPanel du produit
   MochaHost « Application Hosting bolon.ca (Ultimate) » (serveur s3650, IP 209.42.24.127; client MochaHost → Hosting &
   Servers → Login to Control Panel → Zone Editor). Ce même compte cPanel porte le WordPress **et la boîte
   `info@besoinavocat.ca`**. État lu le 1er décembre : apex `A 209.42.24.127`; `www` en CNAME vers l'apex;
   `MX 0 besoinavocat.ca`; `webmail`, `autodiscover`, `autoconfig`, `cpanel`, `whm`, `webdisk`, `cpcalendars`,
   `cpcontacts` en A vers 209.42.24.127; enregistrements SRV CalDAV/CardDAV vers l'apex; `portail A 31.220.96.134`
   (TTL 300); `preview A 209.145.49.63`; `send`, `rsend`, `resend._domainkey` pour Resend; DKIM `default._domainkey`;
   SPF avec `ip4:209.42.24.127`; DMARC `p=none`; TXT Google, Zoom et `_acme-challenge` à l'apex.
   Le courriel entrant suit l'adresse de l'apex : **changer l'A de l'apex sans toucher au MX enverrait le courriel au
   portail, qui ne le reçoit pas.** Toucher au MX exige l'accord explicite du propriétaire (carte posée le 1er décembre).
   - **Fait (1er décembre, en soirée, sans effet visible) :** TTL de l'apex `7200 → 300`; `mail` et `ftp` passés de
     CNAME (vers l'apex) à `A 209.42.24.127`, la même adresse qu'avant.
   - **Fait (1er décembre, ~22:33 UTC, choix de Matt sur la carte à 22:31) :** MX `0 besoinavocat.ca` →
     `0 mail.besoinavocat.ca`. Le courriel reste livré localement chez MochaHost (`Email/list_mxs` : local). Google
     voit le nouveau MX à 22:45 UTC.
   - **Fait (2 décembre, 00:39 UTC), après l'ancien TTL du MX et le déploiement de la PR 235 :** apex
     `A 209.42.24.127` → `A 31.220.96.134` (TTL 300, série 2026120200; `www` suit). Courriel toujours local
     (`Email/list_mxs`). Facultatif : cibles SRV CalDAV/CardDAV vers
     `mail.besoinavocat.ca`. Les TXT, `webmail`, `autodiscover`, `send`, `resend._domainkey` et `portail` ne changent
     pas; le SPF garde `ip4:209.42.24.127`, donc les envois de MochaHost restent valides.
4. **Vérifié en ligne le 2 décembre, 00:46 UTC.** Il a fallu un second déploiement du portail (00:39) pour que
   Traefik demande le certificat Let's Encrypt une fois le DNS en place. Résultats : `https://besoinavocat.ca/` →
   `portail…/` (200), `/tableau-de-bord` → `portail…/?signup=1` (200), `https://www.besoinavocat.ca/professionnels` →
   `portail…/avocat` (200), `https://www.besoinavocat.ca/faq` → `portail…/aide` (200), `/api/health` → santé du
   portail (200), certificats valides. Contrôle prévu au départ : `https://besoinavocat.ca/`, `/demande`, `/?signup=1`, `/api/health` et
   `https://www.besoinavocat.ca/` répondent 301 vers `portail.besoinavocat.ca` avec un certificat valide; la cible
   répond 200; un courriel de test arrive à une adresse @besoinavocat.ca. Si Traefik n'a pas encore son certificat, un
   Redeploy du portail le redemande.
5. **Retirer le WordPress, seulement après l'étape 4.** Ce qu'on a lu le 1er décembre dans le cPanel :
   - Le compte cPanel `bolonca` (domaine principal bolon.ca) porte **plus de 40 domaines** (takatak.ca, mimt.ca,
     alkao.ca, pppmtl.com…). besoinavocat.ca y est un « domaine supplémentaire » (addon). **Ne jamais retirer le
     domaine supplémentaire** : cPanel effacerait aussi la zone DNS (donc le courriel). Ne pas fermer le compte ni
     l'hébergement MochaHost.
   - Le WordPress vit dans `/home/bolonca/besoinavocat.ca` (racine du domaine; `mail.besoinavocat.ca` y mène aussi)
     et dans la base `bolonca_wp817` (préfixe `wpxn_`, ~265 Mo). Une archive `besoinavocatca_backup.zip` (~293 Mo,
     28 octobre 2026) est déjà dans ce dossier.
   - **Fait (2 décembre, ~00:50 UTC), la méthode la moins destructive :** le dossier a été **déplacé** vers
     `/home/bolonca/ARCHIVE-wordpress-besoinavocat-2026-12-01` (hors du web) et une racine neuve
     `/home/bolonca/besoinavocat.ca` (0755) ne contient qu'un `index.html` qui renvoie vers
     `https://portail.besoinavocat.ca/` (vérifié par `https://mail.besoinavocat.ca/`). La base `bolonca_wp817` reste en
     place, inutilisée. Retour en arrière : supprimer la racine neuve et renommer l'archive en `besoinavocat.ca`.
   - Le certificat AutoSSL de MochaHost (mail, webmail, autodiscover…) expire le 2 décembre à 07:16 UTC : AutoSSL le
     renouvelle seul pour les noms qui pointent encore vers MochaHost (besoinavocat.ca et www ont maintenant leur
     certificat chez Traefik).
   - **Effacement définitif** (dossier archivé + base `bolonca_wp817`, ~560 Mo libérés) : seulement avec un oui exprès
     de Matt, après lui avoir dit que c'est irréversible. À noter : le produit « cPanel Reseller bolon.ca » du même
     client MochaHost est en « Pending Cancellation » (il n'héberge pas besoinavocat.ca, vérifié dans son WHM).

## Retour en arrière

Remettre l'apex à `A 209.42.24.127` dans la zone MochaHost : le WordPress revient (tant qu'il n'est pas supprimé).
Les étiquettes Coolify et le renvoi du portail sont sans effet tant que le DNS ne pointe pas sur le portail.
