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

**Mise à jour du 5 décembre 2026 (12 h 45 UTC) :** Matt a dit (05:58 UTC) « supprime seulement les fichiers WordPress,
rien d'autre ». Revérifié en direct avant : MX `0 mail.besoinavocat.ca`, courriel chez MochaHost, apex et www en 301
vers le portail. Le geste se fera dans le Gestionnaire de fichiers cPanel, vers la corbeille (le moins destructif), sur
le seul dossier `ARCHIVE-wordpress-besoinavocat-2026-12-01`. On garde la base `bolonca_wp817` (ce n'est pas un fichier),
la page de redirection de `/home/bolonca/besoinavocat.ca`, le courriel, le domaine supplémentaire, la zone DNS et le
compte. **Geste de Matt :** se reconnecter à MochaHost (clients.mochahost.com) : la session a expiré et Claude ne tape
pas de mot de passe.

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
- **État au 2 décembre 2026 (fil « Connecter et activer toutes les intégrations ») :**
  - Premium et Membre : tous les champs sont remplis (titre, description, icônes, SKU, prix, essai de 14 jours).
    La console calcule « Ready for Submission » et le bouton Submit IAP est actif. Le mot « Incomplete » affiché sur
    le terme Monthly et dans la liste est seulement l'état enregistré « pas encore soumis » : il change au Submit.
  - Nouvelle version de l'app créée en brouillon (Release Tracks, « Add Upcoming Version », release
    `amzn1.devportal.apprelease.9f428eec803c450f9da025661b4a4751`). Notes de version et instructions aux testeurs
    remplies en anglais seulement (règle Amazon du 21 novembre), enregistrées automatiquement par la console.
    Le fichier de l'ancienne version (BesoinAvocat.aab, code 1, refusé) y est encore : Matt le remplace par le nouvel
    APK signé (bouton « Replace », sélecteur de fichier = geste de Matt).
  - Correctif de l'app : la version Amazon n'affiche plus « Ouvrir le portail Web » dans Mon compte (le portail
    vend les forfaits par carte, ce qu'Amazon refuse). Test ajouté. **Prendre le kit `besoinavocat-store-kit` de la
    CI qui suit ce correctif, pas celui du run 46766049087.**
  - Risque restant, signalé le 2 décembre : les pages Conditions et Aide (liens obligatoires) mènent encore au site, où
    l'on peut payer par carte. Les conditions ne parlent pas encore des achats faits par Amazon : texte juridique, à
    faire relire par Matt ou un avocat.
  - **Corrigé le 4 décembre (PR 238)** : la version Amazon ouvre Aide, Conditions, Confidentialité et Suppression du
    compte avec `?app=amazon`. Le portail (`platform/public/app-mode.js`) y retire alors tout lien vers le portail, les
    forfaits et l'inscription, et affiche en tête : les forfaits de l'app Amazon s'achètent uniquement par l'achat
    intégré d'Amazon; renouvellement et annulation dans le compte Amazon. Le texte des conditions n'est pas modifié
    (la phrase sur Amazon dans les conditions elles-mêmes reste à faire relire). Sans `?app=amazon`, rien ne change.
  - **Ordre pour la resoumission** : 1. Matt fusionne la PR 238; 2. le fil redéploie le portail (sinon le mode Amazon
    n'est pas encore en ligne) et le vérifie en direct; 3. Matt prend le kit `besoinavocat-store-kit` de la CI qui
    suit le dernier commit de la PR 238 (ou de main après la fusion), signe avec SIGNER.bat, clique « Replace » dans le
    brouillon et dit « soumets ».
  - **Fait le 5 décembre 2026 :** PR 238 fusionnée par Matt (06:37 UTC). Le premier déploiement a échoué (disque plein
    sur vps1, l'hôte Coolify) ; après le nettoyage du disque, déploiement de main `1c7cdb1` réussi à 12:31 UTC. Vérifié
    en direct : `/app-mode.js` 200, `/conditions?app=amazon` en mode Amazon sans lien vers les forfaits ni le portail,
    `/conditions` normale inchangée. **Kit à prendre :** `besoinavocat-store-kit` du run
    [47489891318](https://github.com/takatakca/BESOINAVOCAT.CA/actions/runs/47489891318) (après la fusion de la PR 238).
    La fiche `AMAZON-IAP-SETUP.md` (PR 239) cite aussi un terme Premium semestriel : la décision de Matt du 1er décembre
    reste Premium **mensuel seulement** sur Amazon, rien d'autre n'est créé sans son avis.
  - **Reste à Matt :** télécharger ce kit, lancer SIGNER.bat, cliquer « Replace » dans le brouillon et dire « soumets ».

## 4. Numéro MIMT public du portail (2 décembre 2026)

- Le port du (855) 328-6228 vers Twilio se termine le 2 décembre entre 11 h 30 et 13 h 00 (heure de l'Est),
  soit 16 h 30 à 18 h 00 UTC.
- Après le port, le fil « Connecter et activer toutes les intégrations » pose `BESOINAVOCAT_MIMT_PUBLIC_NUMBER=+18553286228`
  dans Coolify (portail, production), redéploie (workflow « BesoinAvocat Coolify deploy », cible portal) et vérifie la
  santé. Un rappel est programmé vers 18 h 05 UTC. Aucun geste de Matt, sauf l'appel de test réel.
- **État au 3 décembre 2026, 08 h 00 UTC (fait)** : port terminé dans Twilio le 2 décembre à 12 h 59 (relayé par
  Taktak). La variable n'existait pas encore : `BESOINAVOCAT_MIMT_PUBLIC_NUMBER=+18553286228` est créée dans Coolify
  (portail, production) ; workflow de déploiement lancé sur main `0c6df35` (run 47062157409, succès) ; déploiement Coolify
  réussi en 1 min 45 ; `/api/health` répond 200 « ok ». Le portail affiche ce numéro comme « 855 328-6228 ».
- **Reste à Matt** : l'appel de test réel au (855) 3-AVOCAT, et un coup d'œil connecté au panneau « Équipe · appel de
  groupe », qui doit montrer « Numéro public 855 328-6228 » (cette route est réservée aux comptes connectés, Claude ne
  peut pas la lire sans session).
- **5 décembre 2026 :** variable revérifiée (une seule fois en production, `+18553286228`), active dans les deux
  déploiements du jour (06:03 UTC sur `0c6df35`, 12:31 UTC sur `1c7cdb1`, santé « ok »). Reste l'appel de test de Matt.

## 5. Finalisation du 7 décembre 2026 (consignes pour tous les sites)

Fait, fusionné (PR 247, `ead4e1c`) et vérifié en ligne le 7 décembre à 08:27 UTC : Loi 25 avec **Pierre Lévesque** nommé
dans la politique de confidentialité et au pied de l'accueil; boutons FR, EN et **ES** toujours visibles en haut de
l'accueil; fenêtre d'inscription (une fois par visite, 15 secondes après l'arrivée) qui montre l'offre réelle de
`/forfaits` (14 jours gratuits, puis le forfait choisi facturé pour l'année); bulle d'aide discrète en bas à droite des
pages d'aide, légales, de l'annuaire et de la demande guidée (`/securite` et `/forfaits` restent sans script, comme leurs
tests l'exigent); envoi des avis par SMTP. Gestes qui restent :

- **Courriel SMTP (Matt ou Colombo, 10 minutes).** Créer la boîte `avis@besoinavocat.ca` dans le cPanel de MochaHost (ne
  pas toucher aux MX), puis dans Coolify (portail, production) poser `BESOINAVOCAT_SMTP_HOST=mail.besoinavocat.ca`,
  `BESOINAVOCAT_SMTP_USER=avis@besoinavocat.ca`, `BESOINAVOCAT_SMTP_PASSWORD` (collé d'écran à écran, jamais dans un
  message) et, au besoin, `BESOINAVOCAT_SMTP_PORT` (465 par défaut). Redéployer. `/api/health` doit alors dire
  `"emailTransport":"smtp"`. Tant que ce n'est pas fait, les avis continuent de partir par Resend, comme avant.
- **Rabais nouveau client.** Les notes TAKATAK donnent `FIRST10` (10 %, première commande) pour takatak.ca, où il est
  appliqué par la base de TAKATAK, pas par Stripe. Pour le montrer sur BesoinAvocat, il faut : l'accord de Matt; un code
  promotionnel `FIRST10` (10 %, durée « une fois », nouveaux clients) créé dans le Stripe ALKAO.CA; puis dans Coolify
  `BESOINAVOCAT_WELCOME_OFFER_PERCENT=10` et `BESOINAVOCAT_WELCOME_OFFER_CODE=FIRST10`, et un redéploiement. Le paiement
  accepte déjà les codes promotionnels. Sans ces deux variables, aucun rabais n'est affiché (aucun montant inventé).
- **Base de données.** Le portail garde sa base SQLite sur le volume Coolify (aucune MongoDB nulle part). Passer à
  PostgreSQL sur Coolify est un chantier à part (schéma, migration des données, sauvegardes) qui demande l'accord de Matt.
- **Espagnol.** L'accueil est en espagnol; le tableau de bord et les textes légaux restent en français. Une traduction
  espagnole des conditions et de la politique doit être relue par un avocat avant d'être publiée.
- **À relire.** La carte « Découverte 0 $ pour commencer » de l'accueil diffère de `/forfaits`, où Découverte est
  l'accès qui reste après un forfait annulé. La fenêtre d'inscription suit `/forfaits`.
