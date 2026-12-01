# Gestes qui attendent Matt — 1er décembre 2026

Ordre permanent du propriétaire (1er décembre 2026, 22:00 UTC) : travailler sans arrêt sur BesoinAvocat; un item qui exige
un geste de Matt est garé ici, et le travail continue sur le reste. Aucun secret dans ce fichier.

## 1. Secrets GitHub du déploiement du portail (garé)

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

## 2. Rebranchement de besoinavocat.ca (garé en partie)

État vérifié le 1er décembre 2026 à 22:10 UTC : `https://besoinavocat.ca/` est encore le WordPress de MochaHost
(WordPress 7.1.5, Elementor 3.33.5). Ses boutons mènent toujours à `/demande`, `/demande/`, `/tableau-de-bord/` et
`/professionnels/`, pas au portail. Le guide est [RACCORDEMENT-SITE-PUBLIC-2026-11-18.md](RACCORDEMENT-SITE-PUBLIC-2026-11-18.md) §3.

Deux chemins :

- **A. Rediriger les liens du WordPress (recommandé, rapide, réversible).** Trois redirections 301 couvrent presque
  toutes les lignes du §3 sans toucher aux visuels :
  `/demande` et `/demande/` → `https://portail.besoinavocat.ca/demande`;
  `/tableau-de-bord/` → `https://portail.besoinavocat.ca/?signup=1`;
  `/professionnels/` → `https://portail.besoinavocat.ca/avocat`.
  Les boutons sans destination (« FIND MY LAWYER », « Parler à un avocat rapidement », « Contacte-nous ») se règlent
  ensuite dans Elementor. **Geste de Matt : se connecter à `https://besoinavocat.ca/wp-admin/` dans le Chrome du PC**
  (Claude ne tape pas de mot de passe). Claude pose ensuite les redirections et vérifie chaque lien en ligne.
- **B. Faire pointer l'apex sur la vitrine `www/` (preview.besoinavocat.ca, déjà raccordée au portail).** Exige
  d'abord de séparer le courrier de l'apex (MX), voir [REPRISE-MIKE-2026-10-30.md](REPRISE-MIKE-2026-10-30.md) §5 et
  [DEV-A-FAIRE-2026-10-28.md](DEV-A-FAIRE-2026-10-28.md). Les agents ne touchent jamais au MX : **geste de Mike ou de
  Colombo**, puis bascule de l'A de l'apex vers le serveur de la vitrine.

## 3. Paiement Amazon de l'app (PR 235)

- Fait : le portail lit la clé partagée Amazon sous `BESOINAVOCAT_AMAZON_SHARED_SECRET`, le seul nom posé en
  production par Matt (`_SHARED_KEY` retiré de Coolify, plus lu). Membre (195 $/an, 24,70 $/mois) et Premium (63,70 $/mois, choix de Matt) sont « Ready to
  Submit » dans la console Amazon, 14 jours gratuits.
- **Geste de Matt :** écrire dans le fil, mot pour mot, « oui, copie AppstoreAuthenticationKey.pem vers
  BESOINAVOCAT\AMAZON et montre son contenu ». La session du PC refuse de lire ce fichier de clé (pourtant public) sur
  une demande générale. Ensuite Claude l'ajoute dans `mobile/modules/amazon-iap/android/src/amazon/assets/` et rend la
  vérification de la CI stricte.
- **Gestes de Matt après :** signer le nouvel APK sur le PC (SIGNER.bat), puis dire oui à l'envoi des abonnements
  (Submit IAP) et de l'app à Amazon.
