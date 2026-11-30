# DocuSign : « connexion invalide » — diagnostic en lecture seule (30 nov. 2026)

Pour l'autre assistant (Taktak), qui garde la mise en ligne DocuSign. Rien n'a été changé dans DocuSign ni dans Coolify.

## Ce que fait le portail
- Bouton « Connecter » DocuSign → `https://<hôte>/oauth/auth` avec `scope=signature`, PKCE, `redirect_uri=https://portail.besoinavocat.ca/integrations/callback`.
- `<hôte>` vient de `BESOINAVOCAT_DOCUSIGN_ENVIRONMENT` : vide ou `demo` → `account-d.docusign.com` ; `production` → `account.docusign.com`.
- Au retour, le portail échange le code (authentification Basic `CLIENT_ID:CLIENT_SECRET`). Si DocuSign répond 400/401, le portail affiche
  « Cette autorisation est invalide ou expirée. Recommencez la connexion depuis le portail. »

## Causes probables, de la plus à la moins probable
1. **Environnement mélangé** : la clé d'intégration (Integration Key) est encore une clé de démo (compte développeur account-d) alors que
   `BESOINAVOCAT_DOCUSIGN_ENVIRONMENT=production`, ou l'inverse. Une clé de démo n'existe pas en production tant que le « Go-Live » n'est pas approuvé.
2. **Secret** : `BESOINAVOCAT_DOCUSIGN_CLIENT_SECRET` ne correspond pas à la clé (secret régénéré, espace ou retour de ligne collé).
   Le portail refuse aussi une valeur de moins de 8 caractères ou avec des caractères non imprimables (le connecteur apparaît alors « non configuré »).
3. **URI de redirection** : `https://portail.besoinavocat.ca/integrations/callback` doit être inscrite exactement dans la clé (Apps and Keys → Redirect URIs).
   Si elle manque, l'erreur s'affiche plutôt chez DocuSign (« invalid redirect_uri ») avant le retour au portail.
4. **Compte** : l'utilisateur qui se connecte doit appartenir au même environnement (compte sandbox pour demo, compte payant pour production).

## Vérification proposée (à faire par Taktak)
- Dans Apps and Keys, noter si la clé est sur account-d (demo) ou account (production) ; aligner `BESOINAVOCAT_DOCUSIGN_ENVIRONMENT` en conséquence.
- Recoller le secret sans espace, redéployer à la main dans Coolify (le redéploiement automatique ne part pas à la fusion).
- `https://portail.besoinavocat.ca/api/health` → `connectors.docusign` doit valoir `true` ; puis refaire « Connecter ».
