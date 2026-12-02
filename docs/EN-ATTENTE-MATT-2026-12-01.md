# Gestes qui attendent Matt — 1er décembre 2026

Ordre permanent du propriétaire (1er décembre 2026, 22:00 UTC) : travailler sans arrêt sur BesoinAvocat; un item qui exige
un geste de Matt est garé ici, et le travail continue sur le reste. Aucun secret dans ce fichier.

## 1. Secrets GitHub du déploiement du portail (FAIT)

**Fait le 1er décembre.** `COOLIFY_BESOINAVOCAT_PORTAL_DEPLOY_WEBHOOK` (posé par Claude, adresse vérifiée sur la page
Webhooks de Coolify) et `COOLIFY_BESOINAVOCAT_API_TOKEN` (jeton Coolify « besoinavocat-portal-deploy », deploy + read,
créé et collé par Matt) sont dans l'environnement `production`. Le workflow a déployé la PR 235 (run 46766075428).
Coolify met parfois le déploiement en file (« Queued ») : « Force Start » sur la page du déploiement le lance.
L'historique ci-dessous est gardé pour mémoire.

État vérifié : le workflow « BesoinAvocat Coolify deploy » (`.github/workflows/coolify-deploy.yml`) a échoué à chaque
lancement manuel (30 novembre : runs 46341260505, 46377404094, 46493748499) parce que l'environnement GitHub
`production` n'a pas les deux secrets. Le 1er décembre, chaque CI verte de `main` donne « auto-deploy is off » (run
46709332812). Un agent ne peut ni lire ni écrire ces secrets (l'API GitHub les lui refuse, et coller un jeton dans un
champ reste un geste humain).

Geste de Matt (ou Colombo), environ 5 minutes :

1. Coolify (https://coolify.takatak.ca) → **Keys & Tokens** → **API tokens** → créer un jeton nommé
   `github-besoinavocat-deploy` avec la permission **deploy**. Copier le jeton (affiché une seule fois).
2. GitHub → dépôt `takatakca/BESOINAVOCAT.CA` → **Settings → Environments → production** → **Add environment secret** :
   - `COOLIFY_BESOINAVOCAT_API_TOKEN` = le jeton de l'étape 1;
   - `COOLIFY_BESOINAVOCAT_PORTAL_DEPLOY_WEBHOOK` = l'adresse « Deploy Webhook » de l'application
     `besoinavocat-portail` (Coolify → application → **Webhooks**). Elle a la forme
     `https://coolify.takatak.ca/api/v1/deploy?uuid=fluzlqgkhifrgkmygknj4mjj&force=false`; le workflow refuse toute
     autre instance.
3. Facultatif, pour le déploiement automatique après chaque `main` verte : **Settings → Secrets and variables →
   Actions → Variables** → `COOLIFY_BESOINAVOCAT_PORTAL_AUTODEPLOY_ENABLED` = `true`.
4. Vérification (un agent peut la faire ensuite) : **Actions → BesoinAvocat Coolify deploy → Run workflow**, cible
   `portal` → run vert, puis `https://portail.besoinavocat.ca/api/health` répond 200.

Tant que ce n'est pas fait, chaque fusion demande le bouton **Redeploy** de Coolify (onglet du Chrome de Matt).

## 2. Retrait du WordPress de besoinavocat.ca (décision du propriétaire, remplace l'ancien §2)

Plan complet et état : [RETRAIT-WORDPRESS-2026-12-01.md](RETRAIT-WORDPRESS-2026-12-01.md). **Fait le 2 décembre :**
besoinavocat.ca et www mènent au portail (vérifié en ligne, certificats valides), courriel inchangé, WordPress déplacé
hors du web (archive réversible). **Geste de Matt, au choix :** dire s'il faut effacer pour de bon l'archive et la base
`bolonca_wp817` (irréversible) ou les garder un temps. L'hébergement MochaHost reste (zone DNS, courriel, autres sites).

## 3. Paiement Amazon de l'app (PR 235)

- Fait : le portail lit la clé partagée Amazon sous `BESOINAVOCAT_AMAZON_SHARED_SECRET`, le seul nom posé en
  production par Matt (`_SHARED_KEY` retiré de Coolify, plus lu). Membre (195 $/an, 24,70 $/mois) et Premium (63,70 $/mois, choix de Matt) sont « Ready to
  Submit » dans la console Amazon, 14 jours gratuits.
- **Geste de Matt :** copier lui-même `AppstoreAuthenticationKey.pem` (dossier Téléchargements, le plus récent) vers
  `BESOINAVOCAT\AMAZON` avec l'Explorateur. La session du PC a refusé la copie (sécurité de Claude Code), et c'est
  voulu de ne pas la contourner. Règle de Matt (1er décembre 2026) : le contenu de ce fichier n'est jamais affiché,
  ni dans une session, ni dans un rapport, ni dans un commit. Il n'entre donc PAS dans le dépôt (`mobile/.gitignore`
  ignore `*.pem`, vérifié avec `git check-ignore`) : `SIGNER.bat` le trouve dans `BESOINAVOCAT\AMAZON` et l'ajoute
  à l'APK Amazon sur le PC, juste avant la signature (la CI vérifie ce chemin avec une fausse clé jetable).
- **Gestes de Matt après :** signer le nouvel APK sur le PC (SIGNER.bat), puis dire oui à l'envoi des abonnements
  (Submit IAP) et de l'app à Amazon.
