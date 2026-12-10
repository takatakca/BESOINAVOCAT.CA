# Courriel du code : un expéditeur par produit (D-060)

**Décision de Matt (9 décembre 2026, 18 h 27 HNE).** L'expéditeur des courriels de code est un expéditeur par produit. Pour BesoinAvocat, c'est `avis@besoinavocat.ca`, et non l'expéditeur TAKATAK partagé (`noreply@mimt.ca`). Chaque produit envoie par son propre serveur, avec son propre expéditeur.

Rédigé le 10 décembre 2026 par Claude (fil « Parcours et conformité »). Ce document décrit ce qui est livré dans ce dépôt, ce que le propriétaire de l'identité TAKATAK doit faire, et l'ordre d'activation sans coupure.

## 1. Ce qui se passe aujourd'hui (vérifié le 9 décembre)

- Le portail demande le code au fournisseur d'identité TAKATAK (Supabase), par `POST /auth/v1/otp` (`platform/lib/browser-session.mjs`). Ce projet Supabase est **partagé** par takatak.ca et les autres produits. Son journal le confirme, par exemple le 9 décembre à 22:42:30 UTC.
- C'est Supabase qui envoie le courriel, depuis « TAKATAK » <noreply@mimt.ca>. Selon le gabarit :
  - inscription : objet « Confirm your email address », en anglais seulement;
  - connexion : objet « Votre code de connexion TAKATAK / Your TAKATAK sign-in code ».
- Changer l'expéditeur de ce projet pour « BesoinAvocat » renommerait les courriels de **tous** les produits. La décision de Matt demande donc un envoi **par produit**, pas un réglage commun.

## 2. Architecture retenue

Le fournisseur d'identité TAKATAK reste la seule autorité. Il crée le code, le vérifie et ouvre la session : rien ne change pour la vérification, ni pour l'isolement par produit. Seul l'**envoi** change.

```
Portail BesoinAvocat ──POST /auth/v1/otp?redirect_to=https://portail.besoinavocat.ca/auth/callback──▶ Supabase (TAKATAK)
Supabase ──Send Email Hook (HTTPS, signé)──▶ Routeur d'identité TAKATAK (propriétaire : TAKATAK-V1)
Routeur ── produit = hôte de redirect_to ──▶ portail.besoinavocat.ca/api/auth/email-hook (signé, secret propre à BesoinAvocat)
Portail BesoinAvocat ──SMTP (mail.besoinavocat.ca)──▶ client, depuis « BesoinAvocat » <avis@besoinavocat.ca>
Autres produits ──▶ leur propre point d'envoi et leur propre expéditeur
```

## 3. Livré dans ce dépôt (côté BesoinAvocat)

Tout est **inactif** tant que `BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET` n'est pas posé dans Coolify. Sans ce secret :
- la route répond 404;
- la demande de code est identique à avant;
- `/api/health` affiche `codeEmailSender: "identity"`.

- **`platform/lib/auth-email.mjs`**, la route `POST /api/auth/email-hook` :
  - Elle vérifie la signature **Standard Webhooks** (en-têtes `webhook-id`, `webhook-timestamp`, `webhook-signature`; HMAC-SHA256 sur le corps brut; écart de 5 minutes au plus; plusieurs signatures `v1,…` permises pour faire tourner le secret).
  - Un même `webhook-id` n'envoie qu'un courriel, même si le fournisseur réessaie.
  - Actions prises en charge : `signup`, `magiclink`, `recovery`, `invite`, `email` et `reauthentication`. `email_change` est refusé : BesoinAvocat ne change jamais l'adresse d'un compte TAKATAK.
  - Courriel :
    - en texte brut, depuis `BesoinAvocat <adresse de BESOINAVOCAT_EMAIL_FROM>`, soit `avis@besoinavocat.ca`, par le SMTP du portail (`BESOINAVOCAT_SMTP_*`);
    - **objet en français d'abord**, par exemple « Votre code de connexion BesoinAvocat / Your BesoinAvocat sign-in code » ou « Confirmez votre adresse — code BesoinAvocat / Confirm your address — BesoinAvocat code »;
    - corps en français, puis en anglais et en espagnol, **sans lien** : le portail fonctionne par code.
  - Le code n'apparaît ni dans l'objet, ni dans un journal, ni dans une réponse.
  - Réponses au format attendu par Supabase :
    - `200 {}` en cas de succès;
    - `{ "error": { "http_code", "message" } }` sinon : 401 pour une signature invalide, 400 pour une demande non prise en charge, 502 quand le SMTP refuse, 503 quand le SMTP n'est pas configuré.
- **Repère de produit** (`platform/lib/browser-session.mjs`) : quand le secret est posé, la demande de code porte `redirect_to=<APP_ORIGIN>/auth/callback`. Le corps de la demande ne change pas.
- **Santé** : `/api/health` affiche `codeEmailSender` (`"product"` quand l'envoi par BesoinAvocat est prêt, sinon `"identity"`).
- **Tests** : `platform/test/auth-email.test.mjs`, 7 tests (signature, rejeu, message, refus SMTP, repère de produit, route et santé).

## 4. À faire par le propriétaire de l'identité TAKATAK (pas dans ce dépôt)

AGENTS.md interdit à cette mission de modifier TAKATAK-V1, et les réglages d'authentification de Supabase ne sont pas accessibles à l'agent. Le **routeur** est donc le travail du propriétaire de l'identité.

1. **Point d'envoi unique pour Supabase** : il reçoit le *Send Email Hook* et vérifie la signature de Supabase.
2. **Choix du produit** par l'hôte de `email_data.redirect_to`. `portail.besoinavocat.ca` désigne BesoinAvocat. Un hôte inconnu suit la voie actuelle (expéditeur TAKATAK).
3. **Pour BesoinAvocat** : transmettre **le même corps JSON** à `https://portail.besoinavocat.ca/api/auth/email-hook`, avec :
   - `webhook-id` : le même que celui de Supabase, pour que le rejeu ne produise qu'un courriel;
   - `webhook-timestamp` : l'heure actuelle, en secondes;
   - `webhook-signature` : `v1,<base64 de HMAC-SHA256("id.timestamp.corps")>`, calculé avec le **secret propre à BesoinAvocat**.
   Rendre à Supabase le statut et le corps reçus.
4. **Ne jamais transmettre `email_change`** à BesoinAvocat.
5. **URL autorisée** : `https://portail.besoinavocat.ca/auth/callback` doit être dans « Redirect URLs » du projet Supabase. Elle sert déjà à la connexion Google; sinon, Supabase remplace `redirect_to` par l'URL du site et le routeur ne reconnaît plus le produit.
6. **Pour chaque autre produit** : son propre point d'envoi et son propre expéditeur, selon la même décision.

## 5. Ordre d'activation, sans coupure

1. Le propriétaire de l'identité déploie le routeur. Au départ, il envoie tout comme aujourd'hui, pour tous les produits.
2. Générer le secret de BesoinAvocat, au format `v1,whsec_<base64 d'au moins 16 octets>`. Le poser dans Coolify (`BESOINAVOCAT_AUTH_EMAIL_HOOK_SECRET`) **et** dans le routeur. Ne le noter nulle part ailleurs.
3. Redéployer le portail. `/api/health` doit afficher `codeEmailSender: "product"`. Les demandes de code portent alors `redirect_to`.
4. Activer le *Send Email Hook* dans Supabase (Authentication → Hooks → Send Email → HTTPS, URL du routeur). **Seulement quand le routeur sert déjà tous les produits** : une fois le crochet actif, Supabase n'envoie plus rien lui-même.
5. Essai : demander un code sur le portail. Le courriel doit venir de « BesoinAvocat » <avis@besoinavocat.ca>, avec l'objet en français d'abord. Une personne tape le code.

**Repli immédiat** :
- désactiver le crochet dans Supabase : Supabase recommence à envoyer lui-même;
- retirer le secret de Coolify : la route redevient 404 et la demande de code redevient identique à avant.

## 6. Points à vérifier au moment de l'activation

- SPF et DKIM de `besoinavocat.ca` pour `mail.besoinavocat.ca` : les avis partent déjà par ce serveur, mais la délivrabilité du courriel de code n'a pas encore été mesurée.
- Délai : Supabase attend la réponse du crochet. Le SMTP du portail a un délai de 15 s.
