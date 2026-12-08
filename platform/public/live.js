'use strict';

// Calls, video, sealed journal and generated documents of the portal (window.BALive). app.js renders placeholders
// (<section data-live="…">) and calls afterRender(); this module fills them from the API and owns their events.
// Phone calls go through MIMT Connect only (server side, lib/telephony.mjs); the video is browser-to-browser WebRTC
// with the portal relaying signaling to the members of the case. Nothing here is simulated: when the server says a
// service is not connected, the panel says so and offers no action.
(() => {
  let bridge = null;
  const cache = { overview: null, link: null, team: null };
  const timers = new Map();
  const STATUS = { queued: 'En file', initiated: 'Lancé', ringing: 'Sonnerie', answered: 'En ligne', completed: 'Terminé', missed: 'Sans réponse', failed: 'Échec' };
  const AVAILABILITY = { available: 'Disponible', busy: 'Occupé', offline: 'Hors ligne' };
  const SUBSCRIPTION = { active: 'Actif', trialing: 'Essai', trial_expired: 'Essai terminé', past_due: 'Paiement en retard', canceled: 'Terminé', none: 'Aucun' };
  const ROLE = { owner: 'Responsable', lawyer: 'Avocat', client: 'Client' };
  // Lot 31 : nom de la personne (compte, lot 25) à la place de l'identifiant, quand le dossier la connaît.
  function nameOf(subject, { self = 'Vous', selfSubject = null } = {}) {
    if (!subject) return '—';
    if (selfSubject && subject === selfSubject) return self;
    const person = bridge?.people?.()?.[subject];
    if (person?.name) return person.name;
    if (person?.role) return ({ owner: 'Responsable du dossier', lawyer: 'Avocat du dossier', client: 'Personne cliente' })[person.role] || subject;
    return subject;
  }
  const FINAL = new Set(['completed', 'missed', 'failed']);

  const esc = value => bridge.esc(value);
  const icon = name => bridge.icon(name);
  const api = (path, options) => bridge.api(path, options);
  const post = (path, body = {}) => api(path, { method: 'POST', body: JSON.stringify(body) });
  const caseBase = () => `/api/cases/${encodeURIComponent(bridge.caseId())}`;
  const when = value => (value ? new Intl.DateTimeFormat('fr-CA', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Toronto' }).format(new Date(value)) : '—');
  const duration = s => (Number.isFinite(s) && s !== null ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : '—');
  const pill = (tone, label) => `<span class="live-pill" data-tone="${tone}">${esc(label)}</span>`;
  const outLink = (href, label) => (href ? `<a class="button secondary small" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}<span class="sr-only"> (MIMT, nouvel onglet)</span> ${icon('arrow')}</a>` : '');
  const empty = text => `<p class="table-empty">${esc(text)}</p>`;
  const errorBox = error => `<div class="callout warning">${icon('info')}<p><strong>Action impossible</strong>${esc(error.message)}${error.link ? ` <a href="${esc(error.link)}" target="_blank" rel="noopener noreferrer">Ouvrir MIMT</a>` : ''}</p></div>`;

  const staff = () => Boolean(bridge?.staff?.());
  function notConnected(overview) {
    // Lot 45 : les noms de variables du serveur ne s'affichent qu'à l'avocat ou au responsable.
    if (!staff()) return `<div class="callout">${icon('info')}<p><strong>Joindre votre avocat</strong>Écrivez-lui dans Échanges ou proposez un appel vidéo depuis le dossier.</p></div>`;
    const missing = overview?.missing?.length ? ` Variables à renseigner dans Coolify : ${overview.missing.join(', ')}.` : '';
    return `<div class="callout">${icon('info')}<p><strong>Téléphonie MIMT à raccorder</strong>La clé MIMT Connect et le secret de webhook ne sont pas encore configurés sur le serveur. Aucun appel n’est lancé ni simulé.${esc(missing)}</p></div>`;
  }
  // Lot 18 : l'aperçu (?demo=1) montre ce que fait chaque section une fois connecté, avec des exemples clairement fictifs. Aucun service n'est appelé.
  const sampleRow = cells => `<tr>${cells.map(c => `<td>${c}</td>`).join('')}</tr>`;
  const PREVIEWS = {
    'Téléphone et MIMT': { lead: 'Vos appels passent par la téléphonie MIMT (mimt.ca). L’avocat de votre dossier vous appelle depuis le portail sans jamais voir votre numéro, et vous pouvez le retirer en tout temps.',
      steps: ['Vous enregistrez un numéro canadien ou américain et donnez votre consentement', 'L’avocat lance l’appel depuis le dossier; MIMT fait sonner les deux lignes', 'Heure, durée et état de l’appel sont notés au dossier et au journal'] },
    'Appels du dossier': { lead: 'Chaque appel entre l’avocat et la personne cliente part du dossier. L’avocat répond d’abord, puis MIMT compose l’autre personne avec sa ligne. Les heures et durées viennent des notifications signées de MIMT.',
      steps: ['L’avocat choisit « Mon app MIMT » ou « Mon cellulaire » puis Appeler', 'La personne cliente reçoit l’appel au numéro qu’elle a enregistré', 'L’historique s’ajoute au dossier : écoute de l’enregistrement, temps facturable, procès-verbal PDF'],
      sample: () => `<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>De → à</th><th>État</th><th>Durée</th></tr></thead><tbody>${sampleRow(['Exemple', 'Avocat → Personne cliente', pill('ok', 'Terminé'), '<span class="mono">12 min 04 s</span>'])}${sampleRow(['Exemple', 'Personne cliente → Avocat', pill('warn', 'Sans réponse'), '<span class="mono">—</span>'])}</tbody></table></div>` },
    'Salle vidéo': { lead: 'Une rencontre vidéo directement entre les navigateurs, jusqu’à 4 personnes du dossier, avec un clavardage qui reste dans les échanges du dossier. Rien n’est enregistré; arrivées et départs sont horodatés au journal.',
      steps: ['Un membre ouvre la salle depuis le dossier', 'Les autres membres la rejoignent d’un clic, sur ordinateur ou téléphone', 'Pendant l’appel : micro, caméra, clavardage; à la fin, la présence de chacun est consignée'],
      sample: () => `<p>${pill('live', 'Salle ouverte')} ${esc('Exemple : 2 présents · Avocat, Personne cliente')}</p>` },
    'Journal horodaté': { lead: 'Chaque action du dossier (pièce versée, message, appel, rendez-vous) est inscrite dans un journal chaîné par SHA-256 : on ne peut ni retirer ni modifier une ligne sans que la vérification le signale.',
      steps: ['Les événements s’ajoutent dans l’ordre, chacun lié au précédent par son empreinte', 'L’avocat peut vérifier la chaîne et la sceller à tout moment', 'Le sceau devient une preuve de l’état du dossier à une date donnée'],
      sample: () => `<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Horodatage (UTC)</th><th>Personne</th><th>Action</th><th>Chaîne</th></tr></thead><tbody>${sampleRow(['<span class="mono">1</span>', '<span class="mono">exemple</span>', 'Personne cliente', 'Pièce versée', '<span class="mono">a1b2…</span>'])}${sampleRow(['<span class="mono">2</span>', '<span class="mono">exemple</span>', 'Avocat', 'Message envoyé', '<span class="mono">c3d4…</span>'])}${sampleRow(['<span class="mono">3</span>', '<span class="mono">exemple</span>', 'Avocat', 'Journal scellé', '<span class="mono">e5f6…</span>'])}</tbody></table></div>` },
    'Sécurité de mon compte': { lead: 'Le journal de sécurité de la personne : codes vérifiés, appareils, courriels d’avis, services connectés. Si quelqu’un saisit un faux code d’appel dans un de ses dossiers, une alerte le lui dit.',
      steps: ['Chaque événement sensible est inscrit au journal du portail', 'La personne voit les 30 derniers jours', 'Un faux code saisi par l’autre membre du dossier déclenche une alerte et un signalement en un clic'] },
    'Service à la clientèle': { lead: 'Une question, un problème ou un appel suspect : la personne écrit à l’équipe de BesoinAvocat depuis son tableau de bord et suit la réponse au même endroit. Les demandes de sécurité passent en tête de file.',
      steps: ['La personne choisit le sujet et écrit son message, en joignant au besoin le dossier ouvert', 'L’équipe de soutien voit la file, prend la demande en charge et répond', 'La personne lit la réponse, répond ou marque la demande comme résolue; tout reste dans l’historique'] },
    'Vérifier qui vous appelle': { lead: 'Contre l’usurpation de numéro et d’identité : l’avocat et la personne cliente voient le même code à 6 chiffres, qui change toutes les 5 minutes. Qui appelle doit le connaître; sinon, on raccroche.',
      steps: ['L’avocat lit le code au début de l’appel', 'La personne le compare à son écran ou le tape dans « Vérifier ce code »', 'En personne, le code QR mène au portail, qui confirme le dossier; chaque vérification est inscrite au journal'],
      sample: () => `<p class="verify-code mono">${esc('000 000')}</p><p class="table-subtext">${esc('Exemple fictif : le vrai code apparaît une fois connecté.')}</p>` },
    'Échéances du dossier': { lead: 'Les dates importantes du dossier, saisies par l’avocat : audience, délai de dépôt, rendez-vous, rappel. La personne cliente voit celles que l’avocat lui communique; tout le monde les retrouve dans l’agenda et le rappel des 7 prochains jours.',
      steps: ['L’avocat ajoute une date avec son type et une note', 'Chaque personne du dossier la voit dans sa semaine et peut l’exporter (.ics)', 'Les échéances passées ou réglées sont marquées comme telles'],
      sample: () => `<p>${pill('wait', 'Dans 6 jours')} ${esc('Exemple : Dépôt des pièces · Délai')}</p>` },
    'Actes et documents': { lead: 'L’avocat établit des PDF à partir des données du dossier (liste des pièces, chronologie, procès-verbal d’appel, document selon son propre gabarit). Ils sont versés aux pièces avec l’état « À vérifier ». Aucun texte juridique n’est inventé.',
      steps: ['L’avocat choisit un type de document ou colle son gabarit', 'Le portail remplit les champs du dossier (titre, référence, date, pièces)', 'Le PDF apparaît dans les pièces, à vérifier puis à partager'] },
    'Console Équipe': { lead: 'Le numéro public de BesoinAvocat fait sonner en même temps les avocats disponibles du groupe Équipe; le premier qui appuie sur 1 prend l’appel. Les appels manqués peuvent être rappelés d’un clic.',
      steps: ['L’administration ajoute l’avocat au groupe MIMT « Équipe »', 'Chaque avocat règle sa disponibilité (ici ou dans l’app MIMT)', 'Appels entrants, rappels et enregistrements apparaissent dans la console'] },
    'Abonnement à la plateforme': { lead: 'Les avocats paient leur accès à la plateforme chez Stripe, après l’essai gratuit; BesoinAvocat ne voit jamais la carte. Aucun paiement de client, aucune avance d’honoraires et aucune commission ne passent par BesoinAvocat.',
      steps: ['Inscription et essai gratuit, sans limite de fonctions', 'Choix d’un forfait sur la <a href="/forfaits" target="_blank" rel="noopener">page Forfaits</a>', 'Gestion de l’abonnement (carte, factures, résiliation) chez Stripe'] },
    'Mon forfait': { lead: 'Le forfait de la personne cliente : espace de stockage, modules et options, payés chez Stripe. Les prix sont présentés sur la <a href="/forfaits" target="_blank" rel="noopener">page Forfaits</a>; BesoinAvocat ne voit jamais la carte.',
      steps: ['Un forfait de départ gratuit avec son espace de stockage', 'Changement de forfait ou ajout d’espace en quelques clics', 'Factures et carte gérées chez Stripe'] },
    'Signature électronique': { lead: 'L’avocat envoie un document du dossier à signer par DocuSign; chaque personne signe depuis son courriel ou son téléphone, et la version signée revient dans les pièces avec son certificat.',
      steps: ['L’avocat choisit la pièce et les signataires', 'Chacun reçoit le courriel de DocuSign et signe', 'La version signée et le certificat sont versés aux pièces'],
      sample: () => `<p>${pill('wait', 'Envoyé')} ${esc('Exemple : 1 signature sur 2 reçue')}</p>` },
    'Courriels d’avis': { lead: 'Un courriel bref quand quelque chose vous attend dans le portail : un message, une pièce demandée, un rendez-vous. Jamais de nom, de titre de dossier ni de contenu dans le courriel.',
      steps: ['Vous confirmez votre adresse avec un code à six chiffres', 'Les avis partent au moment utile, jamais en rafale', 'Suspension ou retrait de l’adresse en un clic'] },
    'Avis sur cet appareil': { lead: 'Une alerte sur votre téléphone ou votre ordinateur quand un avocat accepte votre dossier, vous écrit ou vous demande une pièce. Gratuit, sans nom ni contenu dans l’alerte.',
      steps: ['Vous activez les avis sur l’appareil de votre choix', 'Le navigateur demande une seule fois la permission', 'Chaque appareil peut être retiré séparément'] },
    'Abonnement agenda': { lead: 'Vos échéances et rendez-vous dans Outlook, Google Agenda ou Apple Calendrier, mis à jour automatiquement par un lien privé. Deux niveaux de détail : discret (type et référence) ou complet.',
      steps: ['Vous copiez le lien privé d’abonnement', 'Vous l’ajoutez à votre agenda comme calendrier par URL', 'Les nouvelles dates apparaissent sans rien refaire'] },
  };
  function demo(section) {
    const p = PREVIEWS[section];
    const steps = p?.steps ? `<h3 class="live-sub">Comment ça marche</h3><ol class="live-steps">${p.steps.map((label, i) => `<li><span class="mono">${i + 1}</span><b class="demo-step">${label}</b></li>`).join('')}</ol>` : '';
    const sample = p?.sample ? `<div class="demo-sample"><span class="badge outline">Exemple fictif</span>${p.sample()}</div>` : '';
    return `<div class="panel-heading"><div><h2>${esc(section)}</h2><p>Aperçu · données fictives</p></div><span class="badge neutral">Aperçu</span></div>
      <div class="panel-body demo-preview">${p ? `<p class="demo-lead">${p.lead}</p>` : ''}${steps}${sample}
      <div class="callout">${icon('info')}<p><strong>Aperçu en lecture seule</strong>Aucun service n’est appelé. Connectez-vous pour utiliser cette section.</p></div></div>`;
  }
  async function overview(force = false) {
    if (!cache.overview || force) cache.overview = await api('/api/telephony');
    return cache.overview;
  }

  // ---------- Réglages : numéro et profil MIMT ----------
  function phoneBlock(o) {
    const phone = o.phone;
    return `<section class="live-block" aria-labelledby="live-phone-title"><h3 id="live-phone-title">${icon('phone')}Mon numéro pour être rappelé</h3>
      ${phone ? `<p>Numéro enregistré : <strong class="mono">${esc(phone.phone)}</strong>, consentement donné le ${esc(when(phone.consentAt))}. Seul l’avocat d’un de vos dossiers peut vous appeler, par MIMT; il ne voit jamais le numéro.</p>
        <div class="tile-actions"><button type="button" class="button secondary small" data-live-action="phone-remove">Retirer mon numéro</button></div>`
      : `<form data-live-form="phone" class="live-form"><div class="field"><label for="live-phone">Numéro canadien ou américain</label><input id="live-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="40" required></div>
        <label class="check"><input type="checkbox" name="consent" required> J’accepte que l’avocat de mes dossiers m’appelle à ce numéro, par la téléphonie MIMT. Je peux retirer ce numéro en tout temps.</label>
        <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Enregistrer</button></div></form>`}
    </section>`;
  }
  function stepper(o) {
    const m = o.member;
    const steps = [
      ['Profil MIMT', Boolean(m?.registered && m.active)], ['Compte MIMT relié', Boolean(m?.linked)], ['Ligne choisie', Boolean(m?.lineE164)],
      ['Forfait actif', m?.subscription ? m.subscription.canCall : false], ['Disponibilité', Boolean(m?.availability)],
    ];
    return `<ol class="live-steps">${steps.map(([label, done], i) => `<li class="${done ? 'is-done' : ''}"><span class="mono">${done ? '✓' : i + 1}</span>${esc(label)}</li>`).join('')}</ol>`;
  }
  function memberBlock(o) {
    const m = o.member;
    if (!o.canBeMember) return '';
    if (!o.configured) return `<section class="live-block"><h3>${icon('phone')}Téléphonie MIMT de l’avocat</h3>${notConnected(o)}</section>`;
    const head = `<h3>${icon('phone')}Téléphonie MIMT de l’avocat ${m?.readyToCall ? pill('ok', 'Prêt à appeler') : pill('wait', 'À compléter')}</h3>${stepper(o)}`;
    if (!m || !m.active) {
      return `<section class="live-block">${head}<p>Vos appels passent par votre propre compte MIMT : vos clients voient votre ligne MIMT, jamais votre cellulaire. Votre nom n’est transmis qu’à MIMT.</p>
        <form data-live-form="member" class="live-form"><div class="form-grid"><div class="field"><label for="live-name">Nom affiché chez MIMT</label><input id="live-name" name="displayName" maxlength="80" required autocomplete="name" value="${esc(m?.displayName || '')}"></div>
        <div class="field"><label for="live-mobile">Cellulaire pour le groupe Équipe, facultatif</label><input id="live-mobile" name="mobile" type="tel" inputmode="tel" maxlength="40" autocomplete="tel"></div></div>
        <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Activer la téléphonie MIMT</button></div></form></section>`;
    }
    const parts = [head];
    if (!m.linked) {
      const link = cache.link;
      parts.push(`<div class="live-card"><h4>Relier votre compte MIMT</h4><p>Pas encore de compte MIMT? Créez-le, choisissez votre numéro et votre forfait sur MIMT, puis revenez ici.</p>
        <div class="tile-actions">${outLink('https://app.mimt.ca/connexion', 'Ouvrir MIMT')}${outLink(m.links?.chooseNumberUrl, 'Choisir un numéro MIMT')}</div>
        ${link ? `<div class="live-code" role="status"><span class="eyebrow">CODE À USAGE UNIQUE</span><strong class="mono">${esc(link.code)}</strong><small>Valide jusqu’à ${esc(when(link.expiresAt))}. Approuvez la liaison dans MIMT, puis actualisez.</small></div>
          <div class="tile-actions">${outLink(link.url, 'Approuver dans MIMT')}<button type="button" class="button small" data-live-action="member-refresh">J’ai approuvé, actualiser</button></div>`
        : `<div class="tile-actions"><button type="button" class="button small" data-live-action="member-link">Relier mon compte MIMT</button><button type="button" class="button subtle small" data-live-action="member-refresh">Actualiser</button></div>`}</div>`);
    } else {
      const options = (m.numbers || []).map(n => `<option value="${esc(n.e164)}"${n.e164 === m.lineE164 ? ' selected' : ''}>${esc(n.label)}</option>`).join('');
      parts.push(`<div class="live-grid">
        <div class="live-card"><h4>Ligne BesoinAvocat</h4>${m.lineE164 ? `<p class="live-big mono">${esc(m.lineNumber)}</p>` : '<p>Aucune ligne choisie.</p>'}
          ${options ? `<form data-live-form="line" class="live-inline"><label class="sr-only" for="live-line">Ligne</label><select id="live-line" name="e164">${options}</select><button class="button small" type="submit">${m.lineE164 ? 'Changer' : 'Choisir'}</button></form>` : `<p class="table-subtext">Aucun numéro actif dans votre compte MIMT.</p>`}
          <div class="tile-actions">${outLink(m.links?.chooseNumberUrl, 'Choisir un numéro MIMT')}</div></div>
        <div class="live-card"><h4>Forfait MIMT</h4>${m.subscription ? `<p>${pill(m.subscription.canCall ? 'ok' : 'warn', SUBSCRIPTION[m.subscription.status] || m.subscription.status)} ${esc(m.subscription.plan || '')}</p><p class="table-subtext">Fin de période : ${esc(when(m.subscription.currentPeriodEnd))}</p>` : '<p class="table-subtext">Actualisez pour lire l’état.</p>'}
          <div class="tile-actions">${outLink(m.links?.planUrl, 'Gérer mon forfait')}</div></div>
        <div class="live-card"><h4>Transfert de numéro</h4>${(m.portIns || []).length ? `<ul class="live-list">${m.portIns.map(p => `<li><span class="mono">${esc(p.e164 || '')}</span> ${esc(p.status || '')}${p.expectedDate ? ` · prévu le ${esc(p.expectedDate.slice(0, 10))}` : ''}</li>`).join('')}</ul>` : '<p class="table-subtext">Aucun transfert en cours.</p>'}
          <div class="tile-actions">${outLink(m.links?.portUrl, 'Transférer mon numéro')}</div></div>
      </div>`);
    }
    const effective = m.availability?.effectiveStatus;
    parts.push(`<div class="live-card"><h4>Disponibilité pour le groupe Équipe ${effective ? pill(effective === 'available' ? 'ok' : 'wait', AVAILABILITY[effective]) : ''}</h4>
      <div class="live-segment" role="group" aria-label="Disponibilité">${Object.entries(AVAILABILITY).map(([key, label]) => `<button type="button" class="button ${m.availability?.status === key ? '' : 'secondary '}small" data-live-action="availability" data-status="${key}" aria-pressed="${m.availability?.status === key}">${esc(label)}</button>`).join('')}</div>
      ${m.availability?.source === 'user' ? '<p class="table-subtext">Votre choix dans l’app MIMT l’emporte sur ce réglage.</p>' : ''}</div>`);
    parts.push(`<div class="tile-actions live-foot"><button type="button" class="button subtle small" data-live-action="member-refresh">${icon('rotate')}Actualiser depuis MIMT</button>${m.linked ? '<button type="button" class="button subtle small" data-live-action="member-unlink">Délier mon compte MIMT</button>' : ''}<button type="button" class="button subtle small" data-live-action="member-deactivate">Désactiver</button><span class="table-subtext">Dernière lecture : ${esc(when(m.syncedAt))}</span></div>`);
    return `<section class="live-block">${parts.join('')}</section>`;
  }
  async function paintPhone(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Téléphone et MIMT'); return; }
    const o = await overview(true);
    node.innerHTML = `<div class="panel-heading"><div><h2>Téléphone · MIMT</h2><p>Les appels du portail passent uniquement par MIMT (mimt.ca).</p></div>${o.team ? `<button type="button" class="button secondary small" data-view="equipe">${icon('team')}Console Équipe</button>` : ''}</div>
      <div class="panel-body">${phoneBlock(o)}${memberBlock(o)}</div>`;
  }

  // ---------- Dossier : appels ----------
  async function paintCalls(node) {
    if (bridge.isDemo() || !bridge.caseId()) { node.innerHTML = demo('Appels du dossier'); return; }
    const [parts, list] = await Promise.all([api(`${caseBase()}/participants`), api(`${caseBase()}/calls`)]);
    const o = await overview();
    const canCall = parts.canCall && parts.configured;
    const rows = parts.participants.filter(p => !p.self).map(p => `<li class="queue-item"><span class="queue-icon">${icon(p.role === 'client' ? 'users' : 'team')}</span><span class="queue-text"><strong>${esc(nameOf(p.subject))}</strong><small>${esc(ROLE[p.role] || p.role)} · ${p.reachable ? 'joignable par MIMT' : 'aucun numéro donné'}</small></span>
      ${canCall ? `<span class="live-inline"><label class="sr-only" for="via-${esc(p.subject)}">Faire sonner</label><select id="via-${esc(p.subject)}" data-via-for="${esc(p.subject)}"><option value="app">Mon app MIMT</option><option value="mobile">Mon cellulaire</option></select>
        <button type="button" class="button call small" data-live-action="call" data-subject="${esc(p.subject)}"${p.reachable && parts.selfReady ? '' : ' disabled'}>${icon('phone')}Appeler</button></span>` : ''}</li>`).join('');
    const intro = !parts.configured ? notConnected(o)
      : parts.canCall && !parts.selfReady ? `<div class="callout">${icon('info')}<p><strong>Votre ligne MIMT n’est pas prête</strong>Reliez votre compte MIMT et choisissez votre ligne dans Réglages. <button type="button" class="text-button" data-view="settings">Ouvrir les réglages</button></p></div>`
      : !parts.canCall ? `<div class="callout">${icon('info')}<p><strong>Comment être appelé</strong>${o.phone ? 'Votre avocat peut vous appeler par MIMT au numéro enregistré.' : 'Enregistrez votre numéro dans Réglages pour que votre avocat puisse vous appeler par MIMT.'} <button type="button" class="text-button" data-view="settings">Réglages</button></p></div>` : '';
    const calls = list.calls.map(c => `<tr data-ref="call:${esc(c.id)}"><td>${esc(when(c.createdAt))}</td><td title="${esc(`${c.callerSubject || 'externe'} → ${c.calleeSubject || c.answeredBy || '—'}`)}">${esc(c.callerSubject ? nameOf(c.callerSubject) : 'externe')} → ${esc(c.calleeSubject || c.answeredBy ? nameOf(c.calleeSubject || c.answeredBy) : '—')}</td><td>${pill(FINAL.has(c.status) ? (c.status === 'completed' ? 'ok' : 'warn') : 'live', STATUS[c.status] || c.status)}</td><td class="mono">${esc(duration(c.durationSeconds))}</td><td class="mono">${c.credits ?? '—'}</td>
      <td class="live-actions">${c.hasRecording && parts.canCall ? `<button type="button" class="button subtle small" data-live-action="listen" data-id="${esc(c.id)}">${icon('play')}Écouter</button>` : ''}${c.canAddTime ? `<button type="button" class="button subtle small" data-live-action="call-time" data-id="${esc(c.id)}">${icon('clock')}Au temps</button>` : ''}${parts.canCall && FINAL.has(c.status) ? `<button type="button" class="button subtle small" data-live-action="call-record" data-id="${esc(c.id)}">${icon('document')}Procès-verbal</button>` : ''}</td></tr>`).join('');
    node.innerHTML = `<div class="panel-heading"><div><h2>Appels du dossier</h2><p>Par MIMT : l’avocat répond d’abord, puis MIMT compose l’autre personne avec sa ligne. Heures et durées viennent des notifications signées de MIMT.</p></div></div>
      <div class="panel-body">${intro}${rows ? `<ul class="queue-list">${rows}</ul>` : empty('Aucune autre personne dans ce dossier.')}
      <h3 class="live-sub">Historique</h3>${calls ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>De → à</th><th>État</th><th>Durée</th><th>Crédits</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${calls}</tbody></table></div>` : empty('Aucun appel pour ce dossier.')}
      <div id="live-player" class="live-player" hidden></div></div>`;
    schedule('calls', list.calls.some(c => !FINAL.has(c.status)) ? 4000 : 0, node);
  }

  // ---------- Dossier : vidéo ----------
  const room = { id: null, caseId: null, self: null, after: 0, peers: new Map(), stream: null, ice: [], polling: false, ended: false, chat: [], chatAfter: null, ticks: 0 };
  async function paintVideo(node) {
    if (bridge.isDemo() || !bridge.caseId()) { node.innerHTML = demo('Salle vidéo'); return; }
    if (room.id && room.caseId === bridge.caseId()) { renderRoom(node); return; }
    const [status, history] = await Promise.all([api(`${caseBase()}/video`), api(`${caseBase()}/video/history`)]);
    const open = status.room;
    const past = history.rooms.filter(r => r.endedAt).slice(-5).reverse().map(r => `<li data-ref="video:${esc(r.id)}">${esc(when(r.createdAt))} → ${esc(when(r.endedAt))} · ${esc(r.attendance.map(a => `${nameOf(a.subject)} ${duration(a.totalSeconds)}`).join(', ') || '—')}</li>`).join('');
    node.innerHTML = `<div class="panel-heading"><div><h2>Salle vidéo du dossier</h2><p>Directement entre les navigateurs (jusqu’à 4 personnes). Arrivées et départs horodatés au journal.</p></div></div>
      <div class="panel-body">${open ? `<p>${pill('live', 'Salle ouverte')} depuis ${esc(when(open.createdAt))} · ${open.participants.length} présent${open.participants.length > 1 ? 's' : ''} ${esc(open.participants.map(p => nameOf(p.subject)).join(', '))}</p>` : '<p>Aucune salle ouverte.</p>'}
      <div class="tile-actions"><button type="button" class="button call small" data-live-action="video-join">${icon('video')}${open ? 'Rejoindre la salle' : 'Ouvrir et rejoindre'}</button></div>
      <p class="table-subtext">Le navigateur demande l’accès à la caméra et au micro. Rien n’est enregistré.</p>
      ${past ? `<h3 class="live-sub">Séances précédentes</h3><ul class="live-list">${past}</ul>` : ''}</div>`;
  }
  function renderRoom(node) {
    node.innerHTML = `<div class="panel-heading"><div><h2>Salle vidéo ${pill('live', 'En direct')}</h2><p>Vous êtes connecté. Les autres membres du dossier peuvent vous rejoindre.</p></div></div>
      <div class="panel-body"><div class="live-room"><div><div class="live-stage" id="live-stage"><figure class="live-tile is-self"><video id="live-self" autoplay playsinline muted></video><figcaption>Vous</figcaption></figure></div>
      <div class="tile-actions live-controls"><button type="button" class="button secondary small" data-live-action="video-mic" aria-pressed="true">${icon('mic')}Micro</button><button type="button" class="button secondary small" data-live-action="video-cam" aria-pressed="true">${icon('video')}Caméra</button>
      <button type="button" class="button small" data-live-action="video-leave">Quitter</button>${bridge.role() === 'client' ? '' : '<button type="button" class="button subtle small" data-live-action="video-end">Fermer la salle pour tous</button>'}</div></div>
      <section class="live-chat" aria-label="Clavardage de la salle"><h3 class="live-chat-title">${icon('message')}Clavardage</h3><div class="live-chat-list" id="live-chat-list" aria-live="polite"></div>
      <form data-live-form="video-chat" class="live-chat-form"><label for="live-chat-body" class="sr-only">Votre message</label><textarea id="live-chat-body" name="body" rows="2" maxlength="20000" required placeholder="Écrire aux membres du dossier…" autocomplete="off"></textarea><button class="button small" type="submit" aria-label="Envoyer">${icon('send')}</button></form>
      <p class="live-chat-note">Les messages restent dans les échanges du dossier.</p></section></div></div>`;
    const self = document.getElementById('live-self');
    if (self && room.stream) self.srcObject = room.stream;
    for (const [subject, peer] of room.peers) attachRemote(subject, peer.stream);
    renderChat();
  }
  // Lot 61 : un nom ou un rôle, jamais l'identifiant brut du compte.
  function chatAuthor(subject) {
    const person = (bridge.people?.() || {})[subject];
    if (person?.name) return person.name;
    return ({ owner: 'Responsable du dossier', lawyer: 'Avocat du dossier', client: 'Personne cliente' })[person?.role] || 'Membre du dossier';
  }
  // The chat of the room is the case's own « échanges »: every message is a case message, kept after the call.
  function renderChat() {
    const list = document.getElementById('live-chat-list');
    if (!list) return;
    list.innerHTML = room.chat.length ? room.chat.map(m => `<article class="message${m.authorSubject === room.self ? ' message-own' : ''}"><div class="message-body"><div class="message-meta"><strong>${esc(m.authorSubject === room.self ? 'Vous' : chatAuthor(m.authorSubject))}</strong><time datetime="${esc(m.createdAt)}">${esc(new Intl.DateTimeFormat('fr-CA', { timeStyle: 'short', timeZone: 'America/Toronto' }).format(new Date(m.createdAt)))}</time></div><p class="message-text">${esc(m.body)}</p></div></article>`).join('')
      : empty('Aucun message. Écrivez pendant l’appel : tout reste dans le dossier.');
    list.scrollTop = list.scrollHeight;
  }
  function addChat(messages) {
    const known = new Set(room.chat.map(m => m.id));
    const fresh = messages.filter(m => !known.has(m.id));
    if (!fresh.length) return;
    room.chat = [...room.chat, ...fresh].slice(-100);
    room.chatAfter = room.chat.at(-1).createdAt;
    renderChat();
  }
  async function loadChat() {
    if (!room.id) return;
    const { messages } = await api(`${caseBase()}/messages${room.chatAfter ? `?after=${encodeURIComponent(room.chatAfter)}` : ''}`);
    addChat(messages);
  }
  async function sendChat(form) {
    const field = form.querySelector('textarea'), body = String(field?.value || '').trim();
    if (!body || !room.id) return;
    const { message } = await post(`${caseBase()}/messages`, { body });
    if (field) field.value = '';
    addChat([message]);
  }
  function attachRemote(subject, stream) {
    const stage = document.getElementById('live-stage');
    if (!stage || !stream) return;
    let video = stage.querySelector(`video[data-peer="${CSS.escape(subject)}"]`);
    if (!video) {
      const figure = document.createElement('figure');
      figure.className = 'live-tile';
      video = document.createElement('video');
      video.autoplay = true; video.playsInline = true; video.dataset.peer = subject;
      const caption = document.createElement('figcaption'); caption.textContent = subject;
      figure.append(video, caption); stage.append(figure);
    }
    if (video.srcObject !== stream) video.srcObject = stream;
  }
  function dropRemote(subject) {
    const peer = room.peers.get(subject);
    if (peer) { try { peer.pc.close(); } catch { /* already closed */ } room.peers.delete(subject); }
    document.querySelector(`#live-stage video[data-peer="${CSS.escape(subject)}"]`)?.closest('figure')?.remove();
  }
  function peerFor(subject) {
    if (room.peers.has(subject)) return room.peers.get(subject);
    const pc = new RTCPeerConnection({ iceServers: room.ice });
    const peer = { pc, stream: null, pending: [] };
    room.peers.set(subject, peer);
    room.stream?.getTracks().forEach(track => pc.addTrack(track, room.stream));
    pc.onicecandidate = event => { if (event.candidate) void signal(subject, 'candidate', JSON.stringify(event.candidate)); };
    pc.ontrack = event => { peer.stream = event.streams[0]; attachRemote(subject, peer.stream); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState)) dropRemote(subject); };
    return peer;
  }
  async function signal(to, kind, payload) {
    if (!room.id) return;
    try { await post(`${caseBase()}/video/${room.id}/signal`, { to, kind, payload }); } catch { /* the peer left: dropped on the next poll */ }
  }
  async function videoJoin() {
    if (!navigator.mediaDevices?.getUserMedia || typeof RTCPeerConnection !== 'function') { bridge.notify('Ce navigateur ne permet pas la vidéo.', true); return; }
    let stream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true, video: { width: { ideal: 1280 }, height: { ideal: 720 } } }); }
    catch { bridge.notify('Accès à la caméra ou au micro refusé. Autorisez-le dans le navigateur pour rejoindre la salle.', true); return; }
    try {
      const opened = await post(`${caseBase()}/video`);
      const joined = await post(`${caseBase()}/video/${opened.room.id}/join`);
      Object.assign(room, { id: opened.room.id, caseId: bridge.caseId(), self: joined.self, after: joined.after, stream, ice: joined.iceServers || [], ended: false, chat: [], chatAfter: null, ticks: 0 });
      bridge.refresh();
      loadChat().catch(() => {});
      // The newcomer calls everyone already present; the others answer.
      for (const p of joined.room.participants.filter(p => !p.self)) {
        const peer = peerFor(p.subject);
        const offer = await peer.pc.createOffer();
        await peer.pc.setLocalDescription(offer);
        await signal(p.subject, 'offer', JSON.stringify(peer.pc.localDescription));
      }
      void pollLoop();
    } catch (error) { stream.getTracks().forEach(t => t.stop()); bridge.notify(error.message, true); }
  }
  async function handleSignal(s) {
    let data = null;
    try { data = s.payload ? JSON.parse(s.payload) : null; } catch { return; }
    if (s.kind === 'bye') { dropRemote(s.fromSubject); return; }
    const peer = peerFor(s.fromSubject);
    if (s.kind === 'offer') {
      await peer.pc.setRemoteDescription(data);
      for (const c of peer.pending.splice(0)) await peer.pc.addIceCandidate(c).catch(() => {});
      const answer = await peer.pc.createAnswer();
      await peer.pc.setLocalDescription(answer);
      await signal(s.fromSubject, 'answer', JSON.stringify(peer.pc.localDescription));
    } else if (s.kind === 'answer') {
      await peer.pc.setRemoteDescription(data);
      for (const c of peer.pending.splice(0)) await peer.pc.addIceCandidate(c).catch(() => {});
    } else if (s.kind === 'candidate') {
      if (peer.pc.remoteDescription) await peer.pc.addIceCandidate(data).catch(() => {});
      else peer.pending.push(data);
    }
  }
  async function pollLoop() {
    if (room.polling) return;
    room.polling = true;
    while (room.id) {
      try {
        const result = await post(`${caseBase()}/video/${room.id}/poll`, { after: room.after });
        if (result.ended) { bridge.notify('La salle vidéo a été fermée.'); videoCleanup(); break; }
        room.after = result.after;
        for (const s of result.signals) await handleSignal(s).catch(() => {});
        const present = new Set(result.participants.map(p => p.subject));
        for (const subject of [...room.peers.keys()]) if (!present.has(subject)) dropRemote(subject);
        if (room.ticks++ % 3 === 0) await loadChat();
      } catch { /* transient network error: try again */ }
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
    room.polling = false;
  }
  function videoCleanup() {
    for (const subject of [...room.peers.keys()]) dropRemote(subject);
    room.stream?.getTracks().forEach(t => t.stop());
    Object.assign(room, { id: null, caseId: null, stream: null, after: 0, chat: [], chatAfter: null, ticks: 0 });
    // The messages written during the call belong to the case: app.js reloads them for the « Échanges » tab.
    bridge.reloadCase().catch(() => bridge.refresh());
  }
  async function videoLeave(endForAll) {
    const id = room.id;
    if (!id) return;
    for (const subject of room.peers.keys()) await signal(subject, 'bye', '');
    try { await post(`${caseBase()}/video/${id}/${endForAll ? 'end' : 'leave'}`); } catch (error) { bridge.notify(error.message, true); }
    videoCleanup();
  }
  function toggleTrack(kind, button) {
    const tracks = kind === 'mic' ? room.stream?.getAudioTracks() : room.stream?.getVideoTracks();
    if (!tracks?.length) return;
    const on = !tracks[0].enabled;
    tracks.forEach(t => { t.enabled = on; });
    button.setAttribute('aria-pressed', String(on));
  }
  // Closing the tab without « Quitter » ends the presence by itself: the server drops a person unseen for 20 seconds.

  // ---------- Dossier : journal scellé et actes ----------
  async function paintJournal(node) {
    if (bridge.isDemo() || !bridge.caseId()) { node.innerHTML = demo('Journal horodaté'); return; }
    if (bridge.role() === 'client') { node.innerHTML = `<div class="panel-heading"><div><h2>Journal horodaté</h2><p>Réservé à l’avocat du dossier.</p></div></div>`; return; }
    const journal = await api(`${caseBase()}/journal`);
    const rows = journal.events.slice(0, 40).map(e => `<tr><td class="mono">${e.position}</td><td class="mono">${esc(e.createdAt.replace('T', ' ').slice(0, 19))}</td><td title="${esc(e.subject)}">${esc(nameOf(e.subject))}</td><td>${esc(e.action)}</td><td class="mono" title="${esc(e.chain)}">${esc(e.chain.slice(0, 12))}…</td></tr>`).join('');
    node.innerHTML = `<div class="panel-heading"><div><h2>Journal horodaté et scellé</h2><p>${journal.total} événement${journal.total > 1 ? 's' : ''}, chaînés par SHA-256 dans l’ordre d’insertion. Empreinte de tête : <span class="mono">${esc(journal.head.slice(0, 16))}…</span></p></div>
      <div class="tile-actions"><button type="button" class="button secondary small" data-live-action="journal-verify">${icon('check')}Vérifier</button><button type="button" class="button small" data-live-action="journal-seal">${icon('lock')}Sceller maintenant</button></div></div>
      <div class="panel-body"><div id="live-verdict"></div>${rows ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>#</th><th>Horodatage (UTC)</th><th>Personne</th><th>Action</th><th>Chaîne</th></tr></thead><tbody>${rows}</tbody></table></div>` : empty('Aucun événement.')}</div>`;
  }
  async function paintDocuments(node) {
    if (bridge.isDemo() || !bridge.caseId()) { node.innerHTML = demo('Actes et documents'); return; }
    const catalog = await api(`${caseBase()}/generate`);
    if (!catalog.canGenerate) { node.innerHTML = `<div class="panel-heading"><div><h2>Actes et documents</h2><p>Les documents générés par l’avocat apparaissent dans les pièces du dossier.</p></div></div>`; return; }
    const kinds = catalog.kinds.filter(k => !['template', 'call_record'].includes(k.id));
    node.innerHTML = `<div class="panel-heading"><div><h2>Actes et documents</h2><p>PDF établis à partir des données du dossier, versés aux pièces avec l’état « À vérifier ». Aucun texte juridique n’est inventé.</p></div></div>
      <div class="panel-body"><div class="live-grid">${kinds.map(k => `<button type="button" class="live-doc" data-live-action="generate" data-kind="${esc(k.id)}">${icon('document')}<strong>${esc(k.label)}</strong><small>${esc(k.description)}</small></button>`).join('')}</div>
      <details class="live-template"><summary>Document à partir de votre gabarit</summary><form data-live-form="template" class="live-form"><div class="field"><label for="live-tpl-title">Titre</label><input id="live-tpl-title" name="title" maxlength="160" required></div>
      <div class="field"><label for="live-tpl-body">Texte (votre rédaction)</label><textarea id="live-tpl-body" name="body" rows="8" maxlength="20000" required placeholder="Dossier {{dossier.titre}} ({{dossier.reference}}), le {{date}}.&#10;&#10;Pièces :&#10;{{pieces}}"></textarea><small>Champs remplis par le portail : {{dossier.titre}}, {{dossier.reference}}, {{date}}, {{auteur}}, {{pieces}}.</small></div>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Générer le PDF</button></div></form></details></div>`;
  }

  // ---------- Équipe ----------
  async function paintTeam(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Console Équipe'); return; }
    // Lot 35 : l'aperçu dit déjà si la personne fait partie du groupe; on ne demande la console (404 sinon) qu'à ses membres.
    const o = await overview();
    const reserved = () => { node.innerHTML = `<div class="panel-heading"><div><h2>Équipe · appel de groupe</h2><p>Réservé aux avocats du groupe Équipe.</p></div></div><div class="panel-body"><p>Une personne qui appelle le numéro public de BesoinAvocat fait sonner en même temps les avocats disponibles du groupe; le premier qui appuie sur 1 prend l’appel. Pour en faire partie, l’administration ajoute votre identifiant au groupe.</p></div>`; };
    if (!o.team) { reserved(); return; }
    let team;
    try { team = await api('/api/telephony/team'); }
    catch { reserved(); return; }
    // Lot 33 : noms des membres (fournis par la console, lus dans les comptes); l'identifiant reste au survol.
    const who = subject => (subject ? (team.names?.[subject] || subject) : '—');
    const members = team.members.map(m => `<li class="queue-item"><span class="queue-icon">${icon('team')}</span><span class="queue-text"><strong title="${esc(m.subject)}">${esc(who(m.subject))}${m.self ? ' (vous)' : ''}</strong><small>${m.registered ? `${m.linked ? 'compte MIMT relié' : 'compte MIMT non relié'}${m.mobile ? ` · cellulaire ${esc(m.mobile)}` : ''}` : 'téléphonie MIMT non activée'}</small></span>${m.availability ? pill(m.availability === 'available' ? 'ok' : 'wait', AVAILABILITY[m.availability] || m.availability) : pill('off', 'Absent du groupe')}</li>`).join('');
    const calls = team.calls.map(c => `<tr><td>${esc(when(c.createdAt))}</td><td>${c.kind === 'team_callback' ? 'Rappel' : 'Entrant'}</td><td class="mono">${esc(c.externalNumber || '—')}</td><td>${pill(c.status === 'completed' ? 'ok' : FINAL.has(c.status) ? 'warn' : 'live', STATUS[c.status] || c.status)}</td><td title="${esc(c.answeredBy || c.callerSubject || '')}">${esc(who(c.answeredBy || c.callerSubject))}</td><td class="mono">${esc(duration(c.durationSeconds))}</td>
      <td class="live-actions">${c.kind === 'team_inbound' && c.status !== 'completed' ? `<button type="button" class="button call small" data-live-action="team-callback" data-id="${esc(c.id)}">${icon('phone')}Rappeler</button>` : ''}${c.hasRecording ? `<button type="button" class="button subtle small" data-live-action="team-listen" data-id="${esc(c.id)}">${icon('play')}Écouter</button>` : ''}</td></tr>`).join('');
    node.innerHTML = `<div class="panel-heading"><div><h2>Équipe · appel de groupe</h2><p>Numéro public ${esc(team.publicNumber || 'à configurer')} · groupe MIMT « ${esc(team.huntGroup)} » · ${team.availableNow} disponible${team.availableNow > 1 ? 's' : ''} maintenant</p></div>
      <div class="tile-actions"><button type="button" class="button small" data-live-action="team-sync"${team.configured ? '' : ' disabled'}>${icon('rotate')}Synchroniser le groupe</button><button type="button" class="button secondary small" data-live-action="team-calls"${team.configured ? '' : ' disabled'}>Rattraper les appels</button><button type="button" class="button secondary small" data-live-action="team-credits"${team.configured ? '' : ' disabled'}>Crédits</button></div></div>
      <div class="panel-body">${team.configured ? '' : notConnected(o)}
      <div class="live-grid"><div class="live-card"><h3>Groupe dans MIMT</h3><p>${team.group ? `${team.group.members} avocat${team.group.members > 1 ? 's' : ''} · synchronisé le ${esc(when(team.group.syncedAt))}` : 'Pas encore synchronisé.'}</p></div>
      <div class="live-card"><h3>Crédits MIMT</h3><p class="live-big mono">${team.credits?.balance ?? '—'}</p><p class="table-subtext">${team.credits ? `${team.credits.creditPerMinute} crédit(s) par minute · lu le ${esc(when(team.credits.at))}` : 'Appuyez sur « Crédits » pour lire le solde.'}</p></div></div>
      <h3 class="live-sub">Avocats du groupe</h3><ul class="queue-list">${members}</ul>
      <h3 class="live-sub">Appels récents</h3>${calls ? `<div class="table-wrap"><table class="data-table"><thead><tr><th>Date</th><th>Type</th><th>Numéro</th><th>État</th><th>Avocat</th><th>Durée</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>${calls}</tbody></table></div>` : empty('Aucun appel reçu.')}
      <div id="live-player" class="live-player" hidden></div></div>`;
    schedule('team', team.calls.some(c => !FINAL.has(c.status)) ? 5000 : 30000, node);
  }


  // ---------- Pièces demandées et accueil client ----------
  const REQUEST_STATUS = { requested: ['wait', 'Demandée'], provided: ['warn', 'À vérifier par l’avocat'], accepted: ['ok', 'Acceptée'], cancelled: ['off', 'Annulée'] };
  const requests = { data: null };
  async function loadRequests(force = false) {
    if (bridge.isDemo()) return { requests: [], canRequest: false, open: 0, toReview: 0, demo: true };
    if (!requests.data || force || requests.data.caseId !== bridge.caseId()) requests.data = { caseId: bridge.caseId(), ...(await api(`${caseBase()}/requests`)) };
    return requests.data;
  }
  function requestCard(r, list) {
    const [tone, label] = REQUEST_STATUS[r.status];
    const due = r.dueDate ? `<span class="${r.overdue ? 'live-late' : 'table-subtext'}">Échéance : ${esc(r.dueDate)}${r.overdue ? ' (dépassée)' : ''}</span>` : '';
    const docs = (bridge.documents() || []).slice().sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
    const attached = r.documentId ? `<p>Pièce jointe : <button type="button" class="text-button" data-action="open-file" data-id="${esc(r.documentId)}">${esc(r.documentName || 'pièce du dossier')}</button></p>` : '';
    const answer = r.answer ? `<p class="live-quote">${esc(r.answer)}</p>` : '';
    let actions = '';
    if (!list.canRequest && ['requested', 'provided'].includes(r.status) && bridge.canMutate()) {
      const options = docs.map(d => `<option value="${esc(d.id)}"${d.id === r.documentId ? ' selected' : ''}>${esc(d.name)}</option>`).join('');
      actions = `<form data-live-form="request-provide" data-id="${esc(r.id)}" class="live-form"><div class="form-grid">
        <div class="field"><label for="rq-doc-${esc(r.id)}">Pièce du dossier</label><select id="rq-doc-${esc(r.id)}" name="documentId"><option value="">Aucune, je réponds par écrit</option>${options}</select></div>
        <div class="field"><label for="rq-ans-${esc(r.id)}">Message à votre avocat (facultatif)</label><input id="rq-ans-${esc(r.id)}" name="answer" maxlength="2000"></div></div>
        <p class="form-error" role="alert" hidden></p><div class="form-actions"><button type="button" class="button secondary small" data-action="upload">${icon('upload')}Téléverser d’abord</button><button class="button small" type="submit">${r.status === 'provided' ? 'Remplacer ma réponse' : 'Envoyer à mon avocat'}</button></div></form>`;
    } else if (list.canRequest && bridge.canMutate()) {
      if (r.status === 'provided') actions = `<div class="tile-actions"><button type="button" class="button small" data-live-action="request-accept" data-id="${esc(r.id)}">${icon('check')}Accepter</button><button type="button" class="button secondary small" data-live-action="request-reopen" data-id="${esc(r.id)}">Redemander</button></div>`;
      else if (r.status === 'requested') actions = `<div class="tile-actions"><button type="button" class="button subtle small" data-live-action="request-cancel" data-id="${esc(r.id)}">Annuler la demande</button></div>`;
      else if (r.status === 'cancelled') actions = `<div class="tile-actions"><button type="button" class="button subtle small" data-live-action="request-reopen" data-id="${esc(r.id)}">Rouvrir</button></div>`;
    }
    return `<article class="live-card live-request" id="request-${esc(r.id)}"><h3>${icon('document')}${esc(r.title)} ${pill(tone, label)}</h3>${r.note ? `<p>${esc(r.note)}</p>` : ''}${due}${attached}${answer}
      <small class="table-subtext">Demandée le ${esc(when(r.createdAt))} · mise à jour le ${esc(when(r.updatedAt))}</small>${actions}</article>`;
  }
  async function paintRequests(node) {
    if (!bridge.caseId()) { node.innerHTML = `<div class="panel-body">${empty('Choisissez un dossier.')}</div>`; return; }
    const list = await loadRequests();
    const head = `<div class="panel-heading"><div><h2>Pièces demandées</h2><p>${list.demo ? 'Aperçu' : list.canRequest ? `${list.open} en attente du client · ${list.toReview} à vérifier` : list.open ? `${list.open} pièce${list.open > 1 ? 's' : ''} attendue${list.open > 1 ? 's' : ''} par votre avocat` : 'Rien n’est attendu de vous pour l’instant'}</p></div></div>`;
    const form = list.canRequest && bridge.canMutate() ? `<details class="live-template"><summary>Demander une pièce au client</summary><form data-live-form="request-create" class="live-form"><div class="form-grid">
      <div class="field"><label for="rq-title">Pièce demandée</label><input id="rq-title" name="title" maxlength="200" required placeholder="Ex. : bail signé, avis de cotisation 2025"></div>
      <div class="field"><label for="rq-due">Échéance (facultatif)</label><input id="rq-due" name="dueDate" type="date"></div></div>
      <div class="field"><label for="rq-note">Précisions pour le client (facultatif)</label><textarea id="rq-note" name="note" rows="3" maxlength="2000"></textarea></div>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Envoyer la demande</button></div></form></details>` : '';
    const items = list.requests.filter(r => r.status !== 'cancelled' || list.canRequest);
    node.innerHTML = `${head}<div class="panel-body">${form}${items.length ? `<div class="live-stack">${items.map(r => requestCard(r, list)).join('')}</div>` : empty(list.demo ? 'Aperçu : les pièces demandées par l’avocat apparaîtront ici une fois connecté.' : 'Aucune pièce demandée dans ce dossier.')}</div>`;
  }
  // Lot 29 : le nom de l'avocat du dossier (compte, lot 25) à la place de « votre avocat » quand il est connu.
  function lawyerName() {
    const people = bridge.people?.() || {};
    const found = Object.values(people).find(p => p.role === 'lawyer' && p.name) || Object.values(people).find(p => p.role === 'owner' && p.name);
    return found ? found.name : null;
  }
  // Lot 50 : tant qu'aucun avocat n'a accepté le dossier, la prochaine étape suit la préparation (lot 47 : case-ready),
  // jamais « votre avocat vous écrira ». Ce qui manque est nommé; rien n'est promis (ni acceptation ni délai).
  function prepStep(profile, docs, lawyer) {
    if (!profile || profile.status === 'accepte' || lawyer) return null;
    const mutate = bridge.canMutate() ? '' : ' disabled';
    if (profile.status === 'pret') return { tone: 'wait', title: 'En attente d’un avocat du domaine', text: 'Votre dossier est offert aux avocats du domaine. Vous serez avisé ici dès qu’un avocat l’accepte. Vous pouvez encore ajouter des pièces.', action: '' };
    const missing = [!profile.domain && 'préciser le domaine', !String(profile.summary || '').trim() && 'écrire quelques phrases de résumé', !docs.length && 'ajouter une première pièce'].filter(Boolean);
    if (!missing.length) return { tone: 'wait', title: 'Votre dossier peut être offert', text: 'Le domaine, le résumé et au moins une pièce y sont. Déclarez-le prêt : un avocat du domaine pourra l’accepter.', action: `<button type="button" class="button small" data-action="case-ready"${mutate}>${icon('check')}Mon dossier est prêt pour un avocat</button>` };
    const action = !profile.domain || !String(profile.summary || '').trim()
      ? `<button type="button" class="button small" data-action="case-profile"${mutate}>${profile.domain ? 'Écrire le résumé' : 'Préciser le domaine'}</button>`
      : `<button type="button" class="button small" data-action="upload"${mutate}>${icon('upload')}Ajouter une pièce</button>`;
    return { tone: 'wait', title: 'Préparez votre dossier', text: `Il reste à ${missing.join(', ')}.`, action };
  }
  async function paintClientHome(node) {
    const lawyer = lawyerName();
    const who = lawyer || 'Votre avocat';
    const list = await loadRequests().catch(() => ({ requests: [], open: 0 }));
    const open = list.requests.filter(r => r.status === 'requested');
    const next = bridge.nextMeeting();
    const docs = bridge.documents() || [];
    // Lot 24 : les dates que l'avocat a partagées avec le client (7 prochains jours, ce dossier) comptent comme prochaine
    // étape après une pièce demandée. Le serveur ne renvoie au client que les échéances cochées « visible par le client ».
    const week = await loadWeek().catch(() => null);
    const dates = (week?.deadlines || []).filter(d => d.caseId === bridge.caseId());
    const soon = dates[0];
    const dateText = d => `${d.title} · ${d.dueDate}${d.dueTime ? ` à ${d.dueTime}` : ''}${d.kindLabel ? ` (${d.kindLabel.toLowerCase()})` : ''}`;
    const step = open.length
      ? { tone: 'wait', title: `${who} attend ${open.length === 1 ? 'une pièce' : `${open.length} pièces`}`, text: open[0].title + (open[0].dueDate ? `, d’ici le ${open[0].dueDate}` : ''), action: `<button type="button" class="button small" data-live-action="request-focus" data-id="${esc(open[0].id)}">${icon('upload')}Envoyer cette pièce</button>` }
      : soon ? { tone: soon.overdue ? 'late' : 'wait', title: soon.overdue ? `Une date communiquée par ${lawyer || 'votre avocat'} est passée` : `Date à retenir : ${daysText(soon)}`, text: dateText(soon), action: `<button type="button" class="button small" data-view="communications" data-ref-kind="deadline" data-ref-id="${esc(soon.id)}">Voir les échéances</button>` }
      : next ? { tone: 'ok', title: 'Prochain rendez-vous', text: when(next.scheduledAt) + (next.title ? ` · ${next.title}` : ''), action: `<button type="button" class="button small" data-view="communications" data-ref-kind="session" data-ref-id="${esc(next.id)}">Voir le rendez-vous</button>` }
      : prepStep(bridge.profile?.(), docs, lawyer) || { tone: 'ok', title: 'Rien à faire pour l’instant', text: `${who} vous écrira ici. Vous pouvez ajouter une pièce ou lui écrire en tout temps.`, action: '' };
    const tile = (attrs, glyph, title, sub) => `<button type="button" class="client-action" ${attrs}><span class="client-action-icon">${icon(glyph)}</span><strong>${esc(title)}</strong><small>${esc(sub)}</small></button>`;
    const mutate = bridge.canMutate() ? '' : ' disabled';
    node.innerHTML = `<div class="client-next" data-tone="${step.tone}"><span class="eyebrow">VOTRE PROCHAINE ÉTAPE</span><h2>${esc(step.title)}</h2><p>${esc(step.text)}</p>${step.action}</div>
      <div class="client-actions" role="group" aria-label="Actions principales">${tile(`data-action="upload"${mutate}`, 'upload', 'Envoyer une pièce', 'Photo, PDF ou document')}${tile('data-view="messages"', 'message', lawyer ? `Écrire à ${lawyer}` : 'Écrire à mon avocat', 'Réponse dans le dossier')}${tile('data-view="live"', 'phone', 'Appel ou vidéo', 'Par MIMT ou dans le portail')}${tile('data-view="communications"', 'calendar', 'Mes rendez-vous', next ? when(next.scheduledAt) : 'Aucun planifié')}</div>
      ${dates.length ? `<div class="client-dates"><h3>Dates communiquées par ${esc(lawyer || 'votre avocat')} · 7 prochains jours</h3><ul>${dates.map(d => `<li${d.overdue ? ' class="live-late"' : ''}>${esc(dateText(d))} · ${esc(daysText(d))}</li>`).join('')}</ul></div>` : ''}
      <p class="client-foot">${docs.length} pièce${docs.length > 1 ? 's' : ''} au dossier. BesoinAvocat n’est pas un cabinet d’avocats et ne donne aucun conseil juridique.</p>`;
  }


  // ---------- Vérifier qui appelle (lot 51, lib/call-verification.mjs) ----------
  // Le même code à 6 chiffres s'affiche chez l'avocat et chez la personne cliente; il change toutes les 5 minutes.
  // La clé reste sur le serveur. Un code entendu au téléphone se vérifie ici; chaque essai est écrit au journal.
  let verifyTimer = null, verifyResult = null, verifyQr = false;
  const spaced = code => `${code.slice(0, 3)} ${code.slice(3)}`;
  async function paintCallVerify(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Vérifier qui vous appelle'); return; }
    const v = await api(`${caseBase()}/verification`);
    const lawyerSide = ['owner', 'lawyer'].includes(v.role);
    const intro = lawyerSide
      ? 'Avant de parler du dossier au téléphone, lisez ce code à la personne : elle le voit aussi sur son écran. En personne, montrez-lui le code QR.'
      : 'Quelqu’un vous appelle en disant être votre avocat ou BesoinAvocat ? Demandez-lui ce code. S’il ne le connaît pas, raccrochez : ne donnez aucun renseignement.';
    const minutes = Math.ceil(v.secondsLeft / 60);
    const result = verifyResult ? `<div class="callout ${verifyResult.valid ? 'success' : 'warning'}" role="status">${icon(verifyResult.valid ? 'check' : 'info')}<p><strong>${verifyResult.valid ? 'Code valide' : 'Code invalide'}</strong>${verifyResult.valid ? 'C’est bien le code de ce dossier. La vérification est inscrite au journal du dossier.' : `Ce n’est pas le code de ce dossier. Ne donnez aucun renseignement et raccrochez.${verifyResult.triesLeft !== undefined ? ` Essais restants : ${verifyResult.triesLeft}.` : ''}`}</p></div>` : '';
    const qr = verifyQr ? `<figure class="verify-qr-box"><svg class="verify-qr" viewBox="0 0 ${v.qr.size} ${v.qr.size}" role="img" aria-label="Code QR de vérification de ce dossier"><path d="${esc(v.qr.d)}"/></svg><figcaption>Scannez avec l’appareil photo : le portail confirme que le code est celui du dossier.</figcaption></figure>` : '';
    node.innerHTML = `<div class="panel-heading"><div><h2>Vérifier qui vous appelle</h2><p>${esc(intro)}</p></div><span class="badge outline">Anti-usurpation</span></div>
      <div class="panel-body"><div class="verify-row"><div><p class="verify-code mono" aria-label="Code de vérification ${esc(v.code.split('').join(' '))}">${esc(spaced(v.code))}</p><p class="table-subtext">Change dans ${minutes} minute${minutes > 1 ? 's' : ''}. Valable pour ce dossier seulement.</p></div>
      <button type="button" class="button secondary small" data-live-action="verify-qr" aria-expanded="${verifyQr}">${verifyQr ? 'Masquer le code QR' : 'Montrer le code QR'}</button></div>${qr}
      <form data-live-form="verify-check" class="live-form"><div class="form-grid"><div class="field"><label for="verify-heard">Code entendu au téléphone</label><input id="verify-heard" name="code" inputmode="numeric" autocomplete="off" maxlength="7" pattern="[0-9 ]{6,7}" placeholder="000 000" required></div></div>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">${icon('check')}Vérifier ce code</button></div></form>${result}
      <p class="table-subtext">Le numéro affiché sur votre téléphone peut être falsifié : fiez-vous au code, jamais au numéro. BesoinAvocat ne vous demandera jamais votre mot de passe, un code reçu par texto ni un paiement par téléphone. Après 5 codes faux, la vérification se bloque et les autres membres du dossier sont avisés.</p>
      <div class="tile-actions"><button type="button" class="button ${verifyResult && !verifyResult.valid ? '' : 'secondary '}small" data-live-action="support-report">${icon('info')}Signaler un appel suspect</button></div></div>`;
    clearTimeout(verifyTimer);
    verifyTimer = setTimeout(() => { verifyResult = null; repaint('call-verify'); }, Math.min(v.secondsLeft, 300) * 1000 + 500);
  }

  // ---------- Service à la clientèle (lot 52, lib/support.mjs) ----------
  // Demandes d'aide suivies : la personne écrit, l'équipe répond depuis sa file; aucun délai de réponse n'est promis.
  const support = { open: null, compose: false, preset: null, title: '', draft: '', relay: '' };
  const SUPPORT_TONE = { ouvert: 'wait', en_cours: 'live', resolu: 'ok' };
  // Lot 100 : l'équipe voit depuis combien de temps la personne attend (plus de 24 h : pastille rouge). Interne seulement.
  const waitedHours = since => (since ? (Date.now() - Date.parse(since)) / 3_600_000 : 0);
  const waited = since => { const h = waitedHours(since); if (h < 1) return `depuis ${Math.max(1, Math.round(h * 60))} min`; if (h < 48) return `depuis ${Math.floor(h)} h`; return `depuis ${Math.floor(h / 24)} jours`; };
  const ticketRow = (t, team) => `<li class="support-item${support.open === t.id ? ' is-open' : ''}"><button type="button" class="support-head" data-live-action="support-thread" data-id="${esc(t.id)}" aria-expanded="${support.open === t.id}">
      <span class="support-title"><strong>${esc(t.title)}</strong><small><span class="mono">${esc(t.reference)}</span> · ${esc(t.categoryLabel)} · ${esc(when(t.updatedAt))}</small>${team ? `<small class="support-who">${esc(t.requesterInfo?.name || 'Compte sans nom')}${t.requesterInfo?.kind ? ` · ${esc(t.requesterInfo.kind)}` : ''}${t.requesterInfo?.email ? ` · ${esc(t.requesterInfo.email)}` : ''}</small>` : ''}</span>
      <span class="support-badges">${t.priority === 'urgente' ? pill('late', 'Urgente') : ''}${pill(SUPPORT_TONE[t.status] || 'off', t.statusLabel)}${team ? (t.awaitingTeam ? pill(waitedHours(t.waitingSince) >= 24 ? 'late' : 'wait', `À répondre${t.waitingSince ? ` · ${waited(t.waitingSince)}` : ''}`) : '') : (!t.awaitingTeam && t.status !== 'resolu' ? pill('ok', 'Réponse reçue') : '')}</span></button></li>`;
  async function supportThread(id, team) {
    const { ticket: t, messages } = await api(`/api/support/${encodeURIComponent(id)}`);
    const rows = messages.map(m => `<li class="support-msg${m.fromTeam ? ' from-team' : ''}${m.internal ? ' is-internal' : ''}"><p class="support-meta">${esc(m.internal ? 'Note interne de l’équipe (la personne ne la voit pas)' : m.fromTeam ? 'Service à la clientèle' : m.mine ? 'Vous' : (team && t.requesterInfo?.name) || 'Personne qui demande')} · ${esc(when(m.at))}</p><p>${esc(m.body)}</p>${team && !m.fromTeam && !m.mine ? (bridge.cautionNote?.(m.body) || '') : ''}</li>`).join('');
    const status = team && t.status !== 'en_cours' && t.status !== 'resolu' ? `<button type="button" class="button secondary small" data-live-action="support-status" data-id="${esc(t.id)}" data-status="en_cours">Prendre en charge</button>` : '';
    const close = t.status === 'resolu' ? `<button type="button" class="button secondary small" data-live-action="support-status" data-id="${esc(t.id)}" data-status="ouvert">Rouvrir</button>` : `<button type="button" class="button secondary small" data-live-action="support-status" data-id="${esc(t.id)}" data-status="resolu">Marquer comme résolue</button>`;
    // Lot 68 : « Votre demande est-elle réglée ? » après une demande résolue (la personne seulement); l'équipe voit la réponse.
    const RATE = { regle: 'Oui, c’est réglé', partiel: 'En partie', non_regle: 'Non, pas réglé' };
    const rating = t.rating ? `<p class="support-rating-done">${icon('check')}Votre avis : <strong>${esc(t.rating.label)}</strong>${t.rating.comment ? ` · « ${esc(t.rating.comment)} »` : ''}</p>` : '';
    const ask = t.mine && t.status === 'resolu' ? `<div class="support-rating"><p><strong>Votre demande est-elle réglée ?</strong> Votre réponse aide l’équipe à s’améliorer.</p>${rating}
      <div class="field"><label for="sp-rate-${esc(t.id)}">Un commentaire (facultatif)</label><input id="sp-rate-${esc(t.id)}" maxlength="500"${t.rating?.comment ? ` value="${esc(t.rating.comment)}"` : ''}></div>
      <div class="tile-actions">${Object.entries(RATE).map(([k, v]) => `<button type="button" class="button ${t.rating?.rating === k ? '' : 'secondary '}small" data-live-action="support-rate" data-id="${esc(t.id)}" data-rating="${k}" aria-pressed="${t.rating?.rating === k}">${esc(v)}</button>`).join('')}</div>
      <p class="table-subtext">« Non, pas réglé » rouvre la demande et la renvoie à l’équipe.</p></div>` : team && t.rating ? `<p class="support-rating-done">${icon('info')}Avis de la personne : <strong>${esc(t.rating.label)}</strong>${t.rating.comment ? ` · « ${esc(t.rating.comment)} »` : ''}</p>` : '';
    return `<div class="support-thread"><ol class="support-msgs">${rows}</ol>${ask}
      <form data-live-form="support-reply" data-id="${esc(t.id)}" class="live-form"><div class="field"><label for="sp-reply-${esc(t.id)}">${team && !t.mine ? 'Réponse de l’équipe' : 'Ajouter un message'}</label><textarea id="sp-reply-${esc(t.id)}" name="body" rows="3" maxlength="4000" required></textarea></div>${team && !t.mine ? `<label class="check"><input type="checkbox" name="internal"> Note interne : la personne ne la voit pas et n’est pas avisée</label>` : ''}
      <p class="form-error" role="alert" hidden></p><div class="form-actions">${status}${close}<button class="button small" type="submit">${icon('message')}Envoyer</button></div></form></div>`;
  }
  // Lot 91 : blocages signalés par les navigateurs (Content-Security-Policy), sans donnée personnelle. Un cas isolé
  // vient souvent d'une extension; plusieurs sur une même page après un déploiement peuvent signaler une page cassée.
  const browserBlocks = b => b?.total ? `<details class="support-blocks"><summary>Blocages du navigateur, ${b.days} derniers jours : ${b.total}</summary><ul class="security-list">${b.top.map(r => `<li><span><strong>${esc(r.page)}</strong><small><span class="mono">${esc(r.directive)}</span> · ${esc(r.blocked)} · ${r.count} fois · ${esc(when(r.lastSeen))}</small></span></li>`).join('')}</ul><p class="table-subtext">Un blocage isolé vient souvent d’une extension du navigateur. Plusieurs blocages sur la même page après une mise à jour peuvent signaler une page cassée ou une tentative d’attaque.</p></details>` : '';
  // Lot 64 : réponses rapides avant d'écrire (mêmes réponses que la page /aide, rien d'inventé). Souvent, la réponse
  // est là tout de suite; sinon la demande part comme avant.
  const SUPPORT_FAQ = `<div class="support-faq"><p class="support-faq-title">Réponses rapides</p>
    <details><summary>Je ne reçois pas le code de connexion</summary><p>Utilisez l’adresse courriel de votre inscription. Le code est valable quelques minutes : demandez-en un nouveau s’il a expiré et regardez dans vos courriels indésirables.</p></details>
    <details><summary>Ajouter des pièces à mon dossier</summary><p>Ouvrez votre dossier, puis l’onglet des pièces, puis « Ajouter avec provenance ». Les PDF, images et documents Office sont acceptés. Un fichier dont le contenu ne correspond pas à son type est refusé, tout comme les programmes (.exe, .bat…), les pages web et les documents Office à macros.</p></details>
    <details><summary>Quelqu’un m’appelle en disant être mon avocat</summary><p>Demandez-lui le code d’appel du dossier et comparez-le au panneau « Vérifier qui vous appelle ». S’il ne l’a pas, raccrochez et écrivez-nous avec la catégorie « Sécurité ou appel suspect ». <a href="/securite">Votre sécurité</a></p></details>
    <details><summary>Rendez-vous et visioconférence</summary><p>Votre avocat planifie les rendez-vous dans le dossier. Pour une visioconférence, le lien apparaît dans le rendez-vous.</p></details>
    <details><summary>Relier Zoom, Google Agenda, DocuSign ou Clio</summary><p>Chaque avocat relie son propre compte depuis la page « Intégrations » et peut le déconnecter à tout moment. <a href="/aide">Toute l’aide</a></p></details></div>`;
  // Lot 58 : vérification des avocats (équipe de soutien seulement). L'équipe compare le nom et le numéro de membre
  // au bottin public du Barreau du Québec, puis coche « Vérifié ». Les clients voient alors « Membre du Barreau vérifié ».
  const BAR_STATUS = { verified: ['ok', 'Vérifié'], pending: ['wait', 'À vérifier'], rejected: ['warn', 'Introuvable au Barreau'], missing: ['off', 'Aucun numéro'] };
  async function paintLawyerVerify(node) {
    if (bridge.isDemo()) { node.hidden = true; node.innerHTML = ''; return; }
    // Aucune requête vers la file pour une personne hors de l'équipe : /api/support dit déjà qui en fait partie.
    let o;
    try { if (!(await api('/api/support')).agent) throw new Error('hors équipe'); o = await api('/api/support/lawyers'); } catch { node.hidden = true; node.innerHTML = ''; return; }
    node.hidden = false;
    const todo = o.lawyers.filter(l => l.barStatus === 'pending').length;
    const rows = o.lawyers.length ? `<ul class="security-list">${o.lawyers.map(l => { const [tone, label] = BAR_STATUS[l.barStatus] || BAR_STATUS.missing; return `<li><span class="security-dot" data-tone="${tone === 'ok' ? 'ok' : tone === 'warn' ? 'late' : 'wait'}" aria-hidden="true"></span><span><strong>${esc(l.name)}</strong><small>${l.barNumber ? `Barreau n° <span class="mono">${esc(l.barNumber)}</span>` : 'Aucun numéro donné'}${l.firm ? ` · ${esc(l.firm)}` : ''} · ${pill(tone, label)}</small></span>
      <span class="tile-actions">${l.barNumber && l.barStatus !== 'verified' ? `<button type="button" class="button small" data-live-action="bar-check" data-id="${esc(l.subject)}" data-result="verified">${icon('check')}Vérifié</button>` : ''}${l.barStatus === 'pending' ? `<button type="button" class="button subtle small" data-live-action="bar-check" data-id="${esc(l.subject)}" data-result="rejected">Introuvable</button>` : ''}${['verified', 'rejected'].includes(l.barStatus) ? `<button type="button" class="button subtle small" data-live-action="bar-check" data-id="${esc(l.subject)}" data-result="reset">Annuler</button>` : ''}</span></li>`; }).join('')}</ul>` : empty('Aucun avocat inscrit pour l’instant.');
    node.innerHTML = `<div class="panel-heading"><div><h2>Vérification des avocats</h2><p>${todo ? `${todo} avocat${todo > 1 ? 's' : ''} à vérifier.` : 'Tous les numéros donnés sont traités.'} Comparez le nom et le numéro au <a href="https://www.barreau.qc.ca/fr/trouver-un-avocat/" target="_blank" rel="noopener noreferrer">bottin du Barreau du Québec</a>.</p></div><span class="badge outline">Équipe</span></div>
      <div class="panel-body">${rows}<p class="table-subtext">« Vérifié » affiche « Membre du Barreau vérifié par BesoinAvocat » à ses clients. Un changement de numéro remet la vérification à zéro. Chaque décision est écrite au journal.</p></div>`;
  }
  // Lot 110 : test du relais vidéo pour l'équipe. Une connexion forcée « relais seulement » doit obtenir au moins un
  // candidat « relay » du serveur TURN; sinon les appels vidéo entre réseaux stricts échoueront.
  async function relayCheck() {
    const o = await api('/api/support/relay-check');
    if (!o.relay) return { ok: false, text: 'Aucun relais vidéo configuré sur le serveur.' };
    if (typeof RTCPeerConnection !== 'function') return { ok: false, text: 'Ce navigateur ne permet pas le test.' };
    const pc = new RTCPeerConnection({ iceServers: o.iceServers, iceTransportPolicy: 'relay' });
    const found = new Set();
    try {
      pc.createDataChannel('test');
      const done = new Promise(resolve => {
        const timer = setTimeout(resolve, 10000);
        pc.onicecandidate = event => {
          if (!event.candidate) { clearTimeout(timer); resolve(); return; }
          if (/ typ relay /u.test(event.candidate.candidate)) found.add(/ udp /iu.test(event.candidate.candidate) ? 'UDP' : 'TCP');
        };
      });
      await pc.setLocalDescription(await pc.createOffer());
      await done;
    } finally { pc.close(); }
    return found.size ? { ok: true, text: `Relais vidéo opérationnel (${[...found].sort().join(' et ')}).` } : { ok: false, text: 'Le relais vidéo ne répond pas : vérifiez les ports 3478 et 49160-49200 du serveur.' };
  }
  async function paintSupport(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Service à la clientèle'); return; }
    const o = await api('/api/support');
    const caseId = bridge.caseId();
    const options = Object.entries(o.categories).map(([k, v]) => `<option value="${esc(k)}"${support.preset === k ? ' selected' : ''}>${esc(v)}</option>`).join('');
    const compose = support.compose ? `${SUPPORT_FAQ}<form data-live-form="support-create" class="live-form support-compose"><div class="form-grid">
        <div class="field"><label for="sp-cat">Sujet de la demande</label><select id="sp-cat" name="category">${options}</select></div>
        <div class="field"><label for="sp-title">En une phrase</label><input id="sp-title" name="title" maxlength="160" required${support.preset === 'securite' ? ` value="${esc(support.title || 'Appel suspect')}"` : support.title ? ` value="${esc(support.title)}"` : ''}></div></div>
        <div class="field"><label for="sp-body">Votre message</label><textarea id="sp-body" name="body" rows="4" maxlength="4000" required>${esc(support.draft)}</textarea></div>
        ${caseId ? '<label class="check"><input type="checkbox" name="withCase" checked> Joindre le dossier ouvert (l’équipe voit seulement son numéro)</label>' : ''}
        <p class="table-subtext">Appel suspect ou accès douteux ? Choisissez « Sécurité ou appel suspect » : votre demande passe en tête de file. N’écrivez jamais de mot de passe ni de numéro de carte.</p>
        <p class="form-error" role="alert" hidden></p><div class="form-actions"><button type="button" class="button secondary small" data-live-action="support-compose">Annuler</button><button class="button small" type="submit">${icon('message')}Envoyer ma demande</button></div></form>` : '';
    const list = async (tickets, team) => {
      if (!tickets.length) return '';
      const items = [];
      for (const t of tickets) items.push(ticketRow(t, team) + (support.open === t.id ? await supportThread(t.id, team) : ''));
      return `<ul class="support-list">${items.join('')}</ul>`;
    };
    const mine = await list(o.tickets, false);
    const head = `<div class="panel-heading"><div><h2>Service à la clientèle</h2><p>Une question, un problème, un appel suspect ? Écrivez-nous ici : la réponse arrive dans cette page et reste dans l’historique de votre demande.</p></div>${support.compose ? '' : `<button type="button" class="button small" data-live-action="support-compose">${icon('plus')}Nouvelle demande d’aide</button>`}</div>`;
    let queue = '';
    if (o.agent) {
      const c = o.counts;
      queue = `<div class="support-queue"><h3>File de soutien</h3><p class="table-subtext relay-check"><button type="button" class="button secondary small" data-live-action="relay-check">${icon('video')}Tester le relais vidéo</button> <span data-relay-result role="status">${esc(support.relay || '')}</span></p><p class="table-subtext">${c.open} demande${c.open > 1 ? 's' : ''} ouverte${c.open > 1 ? 's' : ''} · ${c.urgent} urgente${c.urgent > 1 ? 's' : ''} · ${c.awaiting} à répondre${c.oldestWaitingSince ? ` (la plus ancienne attend ${esc(waited(c.oldestWaitingSince))})` : ''}. Les urgentes passent en premier, puis les plus anciennes.</p>${o.satisfaction ? `<p class="table-subtext">Avis des 30 derniers jours : ${o.satisfaction.regle} réglée${o.satisfaction.regle > 1 ? 's' : ''} · ${o.satisfaction.partiel} en partie · ${o.satisfaction.non_regle} pas réglée${o.satisfaction.non_regle > 1 ? 's' : ''}.</p>` : ''}${(await list(o.queue.filter(t => !t.mine), true)) || empty('Aucune demande en attente.')}</div>${announcementForm(o.announcement)}${browserBlocks(o.browserBlocks)}`;
    }
    node.innerHTML = `${head}<div class="panel-body">${compose}${mine || (support.compose ? '' : empty('Aucune demande pour l’instant.'))}${queue}</div>`;
  }

  // Lot 80 : l'équipe publie un avis de service (bandeau en haut du portail pour tout le monde), 1 à 72 heures.
  function announcementForm(current) {
    const now = current ? `<div class="callout${current.level === 'alerte' ? ' warning' : ''}">${icon('info')}<p><strong>Avis affiché jusqu’au ${esc(when(current.endsAt))}</strong>${esc(current.body)}</p></div><div class="tile-actions"><button type="button" class="button secondary small" data-live-action="announcement-clear">Retirer l’avis</button></div>` : '<p class="table-subtext">Aucun avis affiché.</p>';
    return `<div class="support-announce"><h3>Avis de service</h3><p class="table-subtext">Un bandeau en haut du portail pour toutes les personnes connectées : panne, entretien, appel frauduleux qui circule. Un seul avis à la fois. N’y mettez jamais de renseignement sur un dossier ou une personne.</p>${now}
      <form data-live-form="announcement" class="live-form"><div class="field"><label for="live-announce-body">Texte de l’avis (280 caractères au plus)</label><textarea id="live-announce-body" name="body" rows="2" maxlength="280" required></textarea></div>
      <div class="form-grid"><div class="field"><label for="live-announce-level">Type</label><select id="live-announce-level" name="level"><option value="info">Information</option><option value="alerte">Alerte (sécurité, fraude)</option></select></div><div class="field"><label for="live-announce-hours">Durée</label><select id="live-announce-hours" name="hours"><option value="2">2 heures</option><option value="12">12 heures</option><option value="24" selected>24 heures</option><option value="72">3 jours</option></select></div></div>
      <div class="form-actions"><button class="button small" type="submit">${icon('send')}${current ? 'Remplacer l’avis' : 'Publier l’avis'}</button></div></form></div>`;
  }

  // ---------- Sécurité de mon compte (lot 53, lib/security-activity.mjs) ----------
  // Lot 65 : premier clic = armer (le bouton demande confirmation), second clic = déconnecter les autres appareils.
  let signOutArmed = false;
  async function paintSecurity(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Sécurité de mon compte'); return; }
    let o;
    try { o = await api('/api/security/activity'); } catch (error) {
      // Certification passe 1 : la section affichait « Action impossible » sans aucun
      // moyen de réessayer, alors que l'utilisateur était connecté. La session reste
      // ouverte : on propose de relancer la vérification.
      node.innerHTML = `<div class="panel-heading"><div><h2>Sécurité de mon compte</h2><p>Les 30 derniers jours, tirés du journal du portail.</p></div><span class="badge outline">Journal</span></div>
      <div class="panel-body">${errorBox(error)}<p class="table-subtext">Votre session reste ouverte : la vérification n’a pas abouti, réessayez.</p><div class="tile-actions"><button type="button" class="button small" data-live-action="security-retry">Réessayer</button></div></div>`;
      return;
    }
    const alerts = o.alerts.length ? `<div class="callout warning" role="status">${icon('info')}<p><strong>${o.alerts.length === 1 ? 'Un code d’appel faux a été saisi dans un de vos dossiers' : `${o.alerts.length} codes d’appel faux ont été saisis dans vos dossiers`}</strong>Quelqu’un a peut-être appelé en se faisant passer pour un membre du dossier. Parlez-en avec l’autre personne dans les Échanges, et signalez-le au service à la clientèle.</p></div>
      <ul class="security-list">${o.alerts.map(a => `<li><span class="security-dot" data-tone="late" aria-hidden="true"></span><span><strong>${esc(a.caseTitle)}</strong><small>${esc(a.who)} · ${esc(a.blocked ? 'vérification bloquée après 5 essais' : 'code invalide')} · ${esc(when(a.at))}</small></span></li>`).join('')}</ul>
      <div class="tile-actions"><button type="button" class="button small" data-live-action="support-report">${icon('info')}Signaler un appel suspect</button></div>` : `<p class="security-ok">${icon('check')}Aucune alerte dans vos dossiers depuis 30 jours.</p>`;
    // Lot 71 : arrivées récentes dans mes dossiers (code d'invitation). Une arrivée inattendue se signale tout de suite.
    const arrivals = (o.arrivals || []).length ? `<ul class="security-list">${o.arrivals.map(a => `<li><span class="security-dot" data-tone="wait" aria-hidden="true"></span><span><strong>${esc(a.who)}</strong><small>a rejoint ${esc(a.caseTitle)} · ${esc(when(a.at))}${a.barVerified === true ? ' · Membre du Barreau vérifié par BesoinAvocat' : a.barVerified === false ? ' · numéro du Barreau pas encore vérifié' : ''}</small></span></li>`).join('')}</ul>
      <p class="table-subtext">Vous ne reconnaissez pas une arrivée ? Ne lui transmettez rien et signalez-le tout de suite au service à la clientèle.</p><div class="tile-actions"><button type="button" class="button small subtle" data-live-action="support-report">${icon('info')}Signaler une arrivée inattendue</button></div>` : `<p class="security-ok">${icon('check')}Personne n’a rejoint vos dossiers depuis 30 jours.</p>`;
    // Lot 104 : l'avocat d'un dossier a changé le nom affiché; sa vérification du Barreau est refaite par l'équipe.
    const renames = (o.renames || []).length ? `<ul class="security-list">${o.renames.map(r => `<li><span class="security-dot" data-tone="wait" aria-hidden="true"></span><span><strong>${esc(r.to || 'Avocat du dossier')}</strong><small>${r.from ? `s’appelait ${esc(r.from)} · ` : ''}${esc(r.caseTitle)} · ${esc(when(r.at))}</small></span></li>`).join('')}</ul>
      <p class="table-subtext">L’équipe BesoinAvocat vérifie de nouveau son inscription au Barreau. Si ce changement vous surprend, ne payez rien hors du portail et signalez-le.</p>` : '';
    const mine = o.mine.length ? `<ul class="security-list">${o.mine.map(m => `<li><span class="security-dot" data-tone="${m.action.endsWith('invalid') || m.action.endsWith('blocked') || m.action.endsWith('denied') ? 'late' : 'ok'}" aria-hidden="true"></span><span><strong>${esc(m.label)}</strong><small>${m.detail ? `${esc(m.detail)} · ` : ''}${m.caseTitle ? `${esc(m.caseTitle)} · ` : ''}${esc(when(m.at))}</small></span></li>`).join('')}</ul>` : empty('Aucune activité de sécurité depuis 30 jours.');
    // Lot 57 : les appareils qui ont ouvert ce compte (navigateur et système seulement, jamais l'adresse IP).
    const devices = (o.devices || []).length ? `<ul class="security-list">${o.devices.map(d => `<li><span class="security-dot" data-tone="ok" aria-hidden="true"></span><span><strong>${esc(d.label)}</strong><small>Première fois ${esc(when(d.firstSeen))} · dernière fois ${esc(when(d.lastSeen))}</small></span></li>`).join('')}</ul>
      <p class="table-subtext">Un appareil que vous ne reconnaissez pas ? Déconnectez vos autres appareils, vérifiez votre accès Google ou votre courriel, puis signalez-le.</p><div class="tile-actions">${o.canSignOutOthers ? `<button type="button" class="button small" data-live-action="sign-out-others">${icon('lock')}${signOutArmed ? 'Confirmer : déconnecter les autres appareils' : 'Déconnecter mes autres appareils'}</button>` : ''}<button type="button" class="button small subtle" data-live-action="support-report">${icon('info')}Signaler une connexion douteuse</button></div>` : empty('Aucun appareil noté pour l’instant.');
    node.innerHTML = `<div class="panel-heading"><div><h2>Sécurité de mon compte</h2><p>Les 30 derniers jours, tirés du journal du portail. Rien n’est ajouté ni supprimé à la main.</p></div><span class="badge outline">Journal</span></div>
      <div class="panel-body"><h3 class="security-h">Alertes de vos dossiers</h3>${alerts}<h3 class="security-h">Arrivées dans vos dossiers</h3>${arrivals}${renames ? `<h3 class="security-h">Changements de nom dans vos dossiers</h3>${renames}` : ''}<h3 class="security-h">Votre activité</h3>${mine}<h3 class="security-h">Appareils qui ont ouvert votre compte</h3>${devices}<h3 class="security-h">Vos renseignements</h3><p class="table-subtext">Téléchargez tout de suite une copie de vos renseignements (fichier JSON), ou demandez leur correction ou la suppression de votre compte ou de certaines données. La demande part de votre compte déjà vérifié et sa réponse arrive dans le service à la clientèle.</p><div class="tile-actions"><button type="button" class="button small" data-live-action="privacy-export">${icon('download')}Télécharger mes renseignements</button><button type="button" class="button secondary small" data-live-action="support-privacy">${icon('document')}Faire une demande sur mes renseignements</button></div><p class="table-subtext"><a href="/securite">Comment BesoinAvocat vous protège de la fraude</a> · <a href="/suppression-compte">Ce qui est supprimé et ce qui est gardé</a></p></div>`;
  }

  // ---------- Échéances du dossier ----------
  // Every date is typed by the lawyer; the portal never computes a legal delay. Clients see only what is shared.
  const deadlines = { data: null, week: null };
  const DEADLINE_STATUS = { open: ['wait', 'À venir'], done: ['ok', 'Faite'], cancelled: ['off', 'Annulée'] };
  const daysText = d => (d.status !== 'open' ? '' : d.daysLeft < 0 ? `dépassée de ${-d.daysLeft} j` : d.daysLeft === 0 ? 'aujourd’hui' : d.daysLeft === 1 ? 'demain' : `dans ${d.daysLeft} j`);
  async function loadDeadlines(force = false) {
    if (bridge.isDemo()) return { deadlines: [], canEdit: false, kinds: {}, demo: true };
    if (!deadlines.data || force || deadlines.data.caseId !== bridge.caseId()) deadlines.data = { caseId: bridge.caseId(), ...(await api(`${caseBase()}/deadlines`)) };
    return deadlines.data;
  }
  async function loadWeek(force = false) {
    if (bridge.isDemo()) return null;
    if (!deadlines.week || force) deadlines.week = await api('/api/deadlines/upcoming?days=7');
    return deadlines.week;
  }
  function deadlineCard(d, list) {
    const [tone, label] = DEADLINE_STATUS[d.status];
    const time = d.dueTime ? ` à ${esc(d.dueTime)}` : '';
    const edit = list.canEdit && bridge.canMutate();
    const actions = !edit ? '' : d.status === 'open'
      ? `<div class="tile-actions"><button type="button" class="button small" data-live-action="deadline-done" data-id="${esc(d.id)}">${icon('check')}Marquer faite</button><button type="button" class="button subtle small" data-live-action="deadline-cancel" data-id="${esc(d.id)}">Annuler</button></div>`
      : `<div class="tile-actions"><button type="button" class="button subtle small" data-live-action="deadline-reopen" data-id="${esc(d.id)}">Rouvrir</button></div>`;
    return `<article class="live-card live-deadline" id="deadline-${esc(d.id)}" data-tone="${d.overdue ? 'late' : tone}"><div class="live-card-head"><strong>${esc(d.title)}</strong>${pill(d.overdue ? 'warn' : tone, d.overdue ? 'Dépassée' : label)}</div>
      <p><span class="mono">${esc(d.dueDate)}</span>${time} · ${esc(d.kindLabel)}${d.status === 'open' ? ` · <span class="${d.overdue ? 'live-late' : 'table-subtext'}">${esc(daysText(d))}</span>` : ''}${list.canEdit ? ` · <span class="table-subtext">${d.visibleToClient ? 'visible par le client' : 'interne'}</span>` : ''}</p>
      ${d.note ? `<p class="live-quote">${esc(d.note)}</p>` : ''}${actions}</article>`;
  }
  async function paintDeadlines(node) {
    if (!bridge.caseId()) { node.innerHTML = `<div class="panel-body">${empty('Choisissez un dossier.')}</div>`; return; }
    const list = await loadDeadlines();
    if (list.demo) { node.innerHTML = demo('Échéances du dossier'); return; }
    const open = list.deadlines.filter(d => d.status === 'open');
    const late = open.filter(d => d.overdue).length;
    const head = `<div class="panel-heading"><div><h2>Échéances du dossier</h2><p>${open.length ? `${open.length} à venir${late ? ` · ${late} dépassée${late > 1 ? 's' : ''}` : ''}` : 'Aucune échéance ouverte'}${list.canEdit ? '. Dates saisies par l’avocat, qui en reste responsable.' : '. Dates communiquées par votre avocat.'}</p></div>${open.length ? '<button type="button" class="button secondary small" data-live-action="deadline-ics">' + icon('calendar') + 'Ajouter à mon calendrier</button>' : ''}</div>`;
    const kinds = Object.entries(list.kinds || {});
    const form = list.canEdit && bridge.canMutate() ? `<details class="live-template"><summary>Ajouter une échéance</summary><form data-live-form="deadline-create" class="live-form"><div class="form-grid">
      <div class="field"><label for="dl-title">Intitulé</label><input id="dl-title" name="title" maxlength="200" required placeholder="Ex. : audience au fond, dépôt de la défense"></div>
      <div class="field"><label for="dl-kind">Type</label><select id="dl-kind" name="kind">${kinds.map(([k, v]) => `<option value="${esc(k)}">${esc(v)}</option>`).join('')}</select></div>
      <div class="field"><label for="dl-date">Date</label><input id="dl-date" name="dueDate" type="date" required></div>
      <div class="field"><label for="dl-time">Heure (facultatif)</label><input id="dl-time" name="dueTime" type="time"></div></div>
      <div class="field"><label for="dl-note">Note (facultatif)</label><textarea id="dl-note" name="note" rows="2" maxlength="2000"></textarea></div>
      <label class="check"><input type="checkbox" name="visibleToClient"> Le client voit cette échéance dans son dossier</label>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Enregistrer</button></div></form></details>` : '';
    const shown = list.canEdit ? list.deadlines : open;
    node.innerHTML = `${head}<div class="panel-body">${form}${shown.length ? `<div class="live-stack">${shown.map(d => deadlineCard(d, list)).join('')}</div>` : empty(list.canEdit ? 'Aucune échéance dans ce dossier.' : 'Votre avocat n’a communiqué aucune date pour l’instant.')}</div>`;
  }
  async function paintWeek(node) {
    if (bridge.isDemo()) { node.innerHTML = '<p class="drawer-empty">Aperçu : les échéances ouvertes de vos dossiers (7 jours) apparaîtront ici une fois connecté.</p>'; return; }
    const week = await loadWeek(true);
    syncWeekChip();
    node.innerHTML = week.deadlines.length ? `<ul class="drawer-list">${week.deadlines.map(d => `<li><span class="queue-icon">${icon('calendar')}</span><span class="queue-text"><strong>${esc(d.title)}</strong><small>${esc(d.dueDate)}${d.dueTime ? ` ${esc(d.dueTime)}` : ''} · ${esc(d.kindLabel)} · ${esc(d.caseReference || d.caseTitle)} · ${esc(daysText(d))}</small></span></li>`).join('')}</ul><p class="drawer-note">Échéances ouvertes dans vos dossiers, jusqu’à 7 jours, y compris celles dépassées. Dates saisies par les avocats.</p>`
      : '<p class="drawer-empty">Aucune échéance ouverte dans les 7 prochains jours.</p>';
  }
  // The « Échéances · 7 jours » dial of the cockpit: filled once the count is read from the server.
  function syncWeekChip() {
    const count = deadlines.week ? String(deadlines.week.deadlines.length) : null;
    for (const chip of document.querySelectorAll('[data-panel="echeances"].chip')) {
      if (count === null) continue;
      chip.classList.remove('is-soon');
      const soon = chip.querySelector('.chip-soon, .chip-value');
      if (soon) { soon.className = 'chip-value'; soon.textContent = count; }
    }
  }

  // « Nouvelles demandes » dial, for the BesoinAvocat intake team only (BESOINAVOCAT_INTAKE_REVIEWERS): requests
  // received on the public page and not yet handled. Nothing is shown to anyone else, and no contact detail is read.
  const intakes = { counts: null };
  async function loadIntakes(force = false) {
    if (bridge.isDemo() || !bridge.intakeReviewer()) return null;
    if (!intakes.counts || force) intakes.counts = (await api('/api/intakes?status=received&limit=1')).counts;
    return intakes.counts;
  }
  function syncIntakeChip() {
    if (!intakes.counts) return;
    for (const chip of document.querySelectorAll('[data-panel="demandes"].chip')) {
      chip.classList.remove('is-soon');
      const value = chip.querySelector('.chip-soon, .chip-value');
      if (value) { value.className = 'chip-value'; value.textContent = String(intakes.counts.received ?? 0); }
    }
  }
  async function paintIntakes(node) {
    const counts = await loadIntakes(true);
    syncIntakeChip();
    const label = { received: 'Reçues, à traiter', in_review: 'En traitement', contacted: 'Personne recontactée', closed: 'Fermées', spam: 'Indésirables' };
    node.innerHTML = `<ul class="drawer-list">${Object.entries(label).filter(([k]) => counts[k] !== undefined).map(([k, v]) => `<li><span class="queue-icon">${icon('inbox')}</span><span class="queue-text"><strong>${esc(v)} : ${esc(counts[k])}</strong></span></li>`).join('')}</ul>
      <p class="drawer-note">Demandes déposées sur la page publique, visibles seulement par l’équipe BesoinAvocat. Elles ne sont transmises à aucun avocat.</p><div class="tile-actions"><a class="button small" href="/demandes">Ouvrir la file des demandes ${icon('arrow')}</a></div>`;
  }

  // ---------- Abonnement de l'avocat (Stripe) ----------
  const MEMBERSHIP_STATUS = { active: ['ok', 'Actif'], trialing: ['ok', 'Essai'], trial_expired: ['warn', 'Essai terminé'], past_due: ['warn', 'Paiement en retard'], unpaid: ['warn', 'Impayé'], incomplete: ['wait', 'En attente de paiement'], incomplete_expired: ['off', 'Expiré'], canceled: ['off', 'Terminé'], paused: ['off', 'En pause'], none: ['off', 'Aucun'] };
  const INTERVAL = { week: 'semaine', month: 'mois', year: 'an', day: 'jour' };
  const money = (cents, currency) => new Intl.NumberFormat('fr-CA', { style: 'currency', currency }).format(cents / 100);
  async function paintMembership(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Abonnement à la plateforme'); return; }
    const o = await api('/api/membership');
    if (!o.eligible) { node.hidden = true; node.innerHTML = ''; return; }
    node.hidden = false;
    const head = `<div class="panel-heading"><div><h2>Abonnement à la plateforme</h2><p>Pour les avocats. Payé chez Stripe; BesoinAvocat ne voit jamais votre carte.</p></div></div>`;
    if (o.accessFree) { node.innerHTML = `${head}<div class="panel-body"><div class="callout">${icon('info')}<p><strong>Accès avocat gratuit pour le moment</strong>Aucun abonnement n’est demandé, même après l’essai. Vous serez avisé avant tout changement.</p></div></div>`; return; }
    const gridCards = (o.grid || []).map(p => `<div class="live-card"><h3>${esc(p.label)}</h3><p class="live-big mono">${esc(money(p.amount, 'CAD'))}</p><p class="table-subtext">par ${esc(INTERVAL[p.interval] || p.interval)}, taxes en sus · ${esc(p.tagline)}</p></div>`).join('');
    if (!o.configured) { node.innerHTML = `${head}<div class="panel-body"><div class="callout">${icon('info')}<p><strong>Aucun paiement demandé pour l’instant</strong>${o.trialDays} jours gratuits à l’inscription, puis l’un des deux forfaits ci-dessous. Rien n’est limité tant que le paiement n’est pas ouvert.</p></div><div class="live-grid">${gridCards}</div></div>`; return; }
    const m = o.membership, [tone, label] = MEMBERSHIP_STATUS[m.status] || ['off', m.status];
    const status = `<p>${pill(tone, label)}${m.plan ? ` Forfait ${{ yearly: 'annuel', weekly: 'hebdomadaire', monthly: 'mensuel', trial: 'd’essai' }[m.plan] || esc(m.plan)}` : ''}${m.trial && !m.trial.expired && Number.isFinite(m.trial.daysLeft) ? ` · ${m.trial.daysLeft} jour${m.trial.daysLeft > 1 ? 's' : ''} d’essai restant${m.trial.daysLeft > 1 ? 's' : ''}` : ''}${m.trial?.expired ? ' · essai terminé, choisissez un forfait pour continuer' : ''}${m.currentPeriodEnd ? ` · ${m.cancelAtPeriodEnd ? 'se termine' : 'renouvellement'} le ${esc(when(m.currentPeriodEnd))}` : ''}</p>`;
    const manage = m.canManage ? `<button type="button" class="button secondary small" data-live-action="membership-portal">Gérer mon abonnement chez Stripe</button>` : '';
    const plans = m.active ? '' : `<div class="live-grid">${o.plans.map(p => `<div class="live-card"><h3>${esc(p.label || (p.plan === 'yearly' ? 'À l’année' : p.plan === 'weekly' ? 'À la semaine' : 'Au mois'))}</h3><p class="live-big mono">${esc(money(p.amountCents, p.currency))}</p><p class="table-subtext">par ${p.intervalCount > 1 ? `${p.intervalCount} ` : ''}${esc(INTERVAL[p.interval] || p.interval)}, taxes en sus${p.interval === 'year' ? ' · facturé une fois par année, d’avance' : ' · facturé chaque mois, d’avance'}${m.cardRequired ? ' · 14 jours gratuits d’abord' : ''}</p><div class="tile-actions"><button type="button" class="button small" data-live-action="membership-checkout" data-plan="${esc(p.plan)}">S’abonner</button></div></div>`).join('') || empty('Les forfaits n’ont pas pu être lus chez Stripe.')}</div>`;
    node.innerHTML = `${head}<div class="panel-body">${o.mode === 'test' ? '<p class="table-subtext">Mode test de Stripe : aucun vrai paiement.</p>' : ''}${status}${plans}<div class="tile-actions">${manage}</div>
      <p class="table-subtext">L’abonnement couvre l’accès des avocats à la plateforme. Aucun paiement de client, aucune avance d’honoraires et aucune commission sur vos honoraires ne passent par BesoinAvocat.</p></div>`;
  }

  // ---------- Mon forfait : forfait client, espace, modules d'intégration (D-041, lib/billing.mjs) ----------
  const gb = bytes => `${new Intl.NumberFormat('fr-CA', { maximumFractionDigits: bytes < 10 * 1024 ** 3 ? 1 : 0 }).format(bytes / 1024 ** 3)} Go`;
  const cad = cents => new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD' }).format(cents / 100);
  async function paintBilling(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Mon forfait'); return; }
    const o = await api('/api/billing');
    const head = `<div class="panel-heading"><div><h2>Mon forfait</h2><p>Payé chez Stripe; BesoinAvocat ne voit jamais votre carte. Prix en dollars canadiens, taxes en sus. <a href="/forfaits" target="_blank" rel="noopener">Voir les forfaits</a></p></div></div>`;
    if (!o.billed) {
      // Compte non facturé (responsable, équipe) : aucun forfait client ne s'y applique, et les limites des
      // forfaits clients — dont Découverte, 1 dossier — ne le concernent pas. La section reste visible pour que
      // le renvoi de /forfaits (« Mon forfait » dans Réglages) aboutisse, au lieu de disparaître.
      node.hidden = false;
      node.innerHTML = `${head}<div class="panel-body"><p>Ce compte n’est pas un compte client facturé : aucun forfait client ne s’y applique. Les limites des forfaits clients — dont Découverte, 1 dossier — ne concernent que les comptes clients ; elles ne s’appliquent pas ici. Les forfaits se gèrent depuis un compte client, dans Réglages, « Mon forfait ».</p><div class="tile-actions"><a class="button secondary small" href="/forfaits" target="_blank" rel="noopener">Voir les forfaits</a></div></div>`;
      return;
    }
    node.hidden = false;
    const p = o.pricing, plans = p.client.plans, byId = id => plans.find(x => x.id === id), canPay = o.configured;
    const soon = canPay ? '' : `<div class="callout">${icon('info')}<p><strong>Aucun paiement demandé pour l’instant</strong>Rien n’est limité pour l’instant : profitez de toutes les fonctions.</p></div>`;
    const test = o.mode === 'test' ? '<p class="table-subtext">Mode test de Stripe : aucun vrai paiement.</p>' : '';
    let plan = '';
    if (o.kind === 'client') {
      const u = o.usage, sub = o.subscriptions.premium?.live ? o.subscriptions.premium : o.subscriptions.member;
      const trial = o.plan.source === 'trial' ? ` · essai gratuit, ${o.trial.daysLeft} jour${o.trial.daysLeft > 1 ? 's' : ''} restant${o.trial.daysLeft > 1 ? 's' : ''}` : '';
      const renew = sub?.live && sub.currentPeriodEnd ? ` · ${sub.cancelAtPeriodEnd ? 'se termine' : sub.status === 'trialing' ? 'essai gratuit, premier paiement' : 'renouvellement'} le ${esc(when(sub.currentPeriodEnd))}` : '';
      const keep = o.plan.source === 'trial' ? ' · vos jours d’essai sont conservés' : '';
      const offer = (id, interval, title, note) => {
        const x = byId(id), ok = canPay && o.available[interval === 'year' ? `${id}Year` : id];
        return `<div class="live-card"><h3>${esc(title)}</h3><p class="live-big mono">${esc(cad(x.prices[interval]))}</p><p class="table-subtext">${note}</p><div class="tile-actions"><button type="button" class="button small" data-live-action="billing-checkout" data-item="${id}" data-interval="${interval}"${ok ? '' : ' disabled'}>Choisir</button></div></div>`;
      };
      const member = byId('member'), premium = byId('premium');
      const offers = o.plan.source === 'subscription' ? '' : `<div class="live-grid">
        ${offer('member', 'year', 'Membre annuel', `par année · ${esc(String(member.maxCases))} dossiers, ${esc(gb(member.storageBytes))}, vidéos${keep}`)}
        ${offer('member', 'month', 'Membre mensuel', 'par mois · 50 % de plus qu’à l’année')}
        ${offer('premium', 'year', 'Premium annuel', `par année · dossiers illimités, ${esc(gb(premium.storageBytes))}, vidéos${keep}`)}
        ${offer('premium', 'month', 'Premium mensuel', 'par mois · 50 % de plus qu’à l’année')}</div>`;
      const gate = o.cardRequired ? `<div class="callout warning">${icon('info')}<p><strong>Activez vos ${esc(String(o.trialDays || 14))} jours gratuits</strong>Choisissez un forfait ci-dessous et entrez votre carte chez Stripe. Rien n’est facturé pendant l’essai; ensuite, le forfait choisi est facturé automatiquement, sauf si vous l’annulez avant. Vos dossiers restent consultables.</p></div>` : '';
      const f = o.features || {};
      const perks = f.priority ? `<div class="callout">${icon('spark')}<p><strong>Dossiers proposés en priorité</strong>Quand vous déclarez un dossier prêt, il passe en tête de la liste des avocats du domaine${f.priority > 1 ? ', devant les dossiers Membre' : ''}, avec la mention « Prioritaire ».${f.prioritySupport ? ' <strong>Soutien prioritaire</strong> : appelez le <a href="tel:+15148252825">514 825-2825</a> et dites « Premium » : votre demande passe en premier.' : ''}</p></div>` : '';
      const pack = p.client.storagePack;
      const storage = o.subscriptions.storage?.live ? `<p class="table-subtext">Espace supplémentaire : ${esc(String(o.subscriptions.storage.quantity))} × ${esc(gb(pack.bytes))}.</p>`
        : o.plan.source === 'subscription' ? `<p class="table-subtext">Besoin de plus d’espace ? ${esc(gb(pack.bytes))} pour ${esc(cad(pack.prices.month))} par mois, cumulable. <button type="button" class="button subtle small" data-live-action="billing-checkout" data-item="storage"${canPay && o.available.storage ? '' : ' disabled'}>Ajouter ${esc(gb(pack.bytes))}</button></p>`
        : `<p class="table-subtext">L’espace additionnel (${esc(gb(pack.bytes))} pour ${esc(cad(pack.prices.month))} par mois) s’ajoute aux forfaits Membre et Premium.</p>`;
      plan = `${gate}<p>${pill(o.plan.id === 'free' ? 'off' : 'ok', o.plan.label)}${trial}${renew}</p>
        <p class="table-subtext">Espace utilisé : ${esc(gb(u.bytes))} sur ${esc(gb(u.quotaBytes))} · ${esc(String(u.cases))} dossier${u.cases > 1 ? 's' : ''}${u.maxCases ? ` sur ${esc(String(u.maxCases))}` : ''}${o.features.video ? ' · vidéos comprises' : ' · vidéos avec Membre ou Premium'}</p>
        <meter class="billing-meter" min="0" max="100" low="70" high="90" optimum="10" value="${esc(String(u.percent))}" aria-label="Espace utilisé">${esc(String(u.percent))} %</meter>${perks}${offers}${storage}`;
    }
    const subI = o.subscriptions.integrations;
    const yearly = p.plugins.subscription.year ? ` ou ${esc(cad(p.plugins.subscription.year))} par année` : '';
    const modules = `<h3>Modules d’intégration</h3><p class="table-subtext">${esc(cad(p.plugins.activation.once))} par module, une seule fois, puis ${esc(cad(p.plugins.subscription.month))} par mois${yearly} pour l’abonnement Intégrations${subI?.live ? ' (actif)' : ''}. Vous reliez ensuite votre propre compte dans Intégrations.</p>
      <ul class="drawer-list">${o.plugins.map(m => `<li><span class="queue-text"><strong>${esc(m.label)}</strong> ${m.active ? pill('ok', 'Actif') : m.activated ? pill('warn', 'Abonnement à réactiver') : ''}</span>${m.activated ? '' : `<button type="button" class="button subtle small" data-live-action="billing-checkout" data-item="plugin" data-plugin="${esc(m.id)}"${canPay && o.available.plugin ? '' : ' disabled'}>Activer</button>`}</li>`).join('')}</ul>
      ${o.plugins.some(m => m.activated) && !subI?.live ? `<div class="tile-actions"><button type="button" class="button small" data-live-action="billing-checkout" data-item="integrations" data-interval="month"${canPay ? '' : ' disabled'}>Réactiver l’abonnement Intégrations (mensuel)</button>${o.available.integrationsYear ? `<button type="button" class="button secondary small" data-live-action="billing-checkout" data-item="integrations" data-interval="year"${canPay ? '' : ' disabled'}>Annuel</button>` : ''}</div>` : ''}`;
    const manage = o.canManage ? `<div class="tile-actions"><button type="button" class="button secondary small" data-live-action="billing-portal">Gérer mes paiements et factures</button></div>` : '';
    node.innerHTML = `${head}<div class="panel-body">${soon}${test}${plan}${modules}${manage}</div>`;
  }

  // ---------- Signature électronique (DocuSign, compte de l'avocat) ----------
  const SIGN_TONE = { sent: 'wait', delivered: 'wait', completed: 'ok', declined: 'warn', voided: 'off' };
  async function paintSignatures(node) {
    if (!bridge.caseId()) { node.hidden = true; return; }
    if (bridge.isDemo()) { node.innerHTML = demo('Signature électronique'); return; }
    let list;
    try { list = await api(`${caseBase()}/signatures`); }
    catch (error) { if (error.status === 403 || error.status === 404) { node.hidden = true; node.innerHTML = ''; return; } throw error; }
    node.hidden = false;
    const head = `<div class="panel-heading"><div><h2>Signature électronique</h2><p>Par DocuSign, avec votre propre compte. La version signée revient au dossier avec son certificat.</p></div></div>`;
    let form = '';
    if (!list.configured) form = `<div class="callout">${icon('info')}<p><strong>DocuSign à raccorder</strong>Variables à renseigner dans Coolify : BESOINAVOCAT_DOCUSIGN_CLIENT_ID, BESOINAVOCAT_DOCUSIGN_CLIENT_SECRET, BESOINAVOCAT_DOCUSIGN_ENVIRONMENT et, pour le suivi automatique, BESOINAVOCAT_DOCUSIGN_CONNECT_HMAC_KEY.</p></div>`;
    else if (!list.connected) form = `<div class="callout">${icon('info')}<p><strong>Connectez votre compte DocuSign</strong>Dans Intégrations, « DocuSign », puis revenez ici.</p></div>`;
    else if (bridge.canMutate()) form = list.documents.length ? `<details class="live-template"><summary>Envoyer une pièce pour signature</summary><form data-live-form="signature-send" class="live-form"><div class="form-grid">
      <div class="field"><label for="sg-doc">Pièce</label><select id="sg-doc" name="documentId" required>${list.documents.map(d => `<option value="${esc(d.id)}">${esc(d.name)}</option>`).join('')}</select></div>
      <div class="field"><label for="sg-name">Nom du signataire</label><input id="sg-name" name="signerName" maxlength="100" required autocomplete="off"></div>
      <div class="field"><label for="sg-email">Courriel du signataire</label><input id="sg-email" name="signerEmail" type="email" maxlength="254" required autocomplete="off"></div></div>
      <div class="field"><label for="sg-msg">Message dans le courriel (facultatif)</label><textarea id="sg-msg" name="message" rows="2" maxlength="1000"></textarea></div>
      <p class="table-subtext">Seule cette pièce est transmise à DocuSign, avec ce nom et ce courriel. Le signataire place lui-même sa signature dans le document. Vérifiez que ce mode de signature convient à l’acte.</p>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Envoyer par DocuSign</button></div></form></details>` : empty('Versez d’abord la pièce à faire signer.');
    const card = e => `<div class="live-card" id="signature-${esc(e.id)}"><h4>${esc(e.documentName)}</h4><p>${pill(SIGN_TONE[e.status] || 'off', e.statusLabel)} ${esc(e.signerName)} · <span class="mono">${esc(e.signerEmail)}</span></p>
      <p class="table-subtext">Envoyé le ${esc(when(e.createdAt))} · mis à jour le ${esc(when(e.updatedAt))}${e.signedDocumentId ? ' · version signée versée au dossier' : ''}</p>
      ${e.mine && list.connected && bridge.canMutate() ? `<div class="tile-actions">${e.open ? `<button type="button" class="button secondary small" data-live-action="signature-refresh" data-id="${esc(e.id)}">Actualiser</button><button type="button" class="button subtle small" data-live-action="signature-void" data-id="${esc(e.id)}">Annuler l’envoi</button>` : ''}${e.canRetrieve ? `<button type="button" class="button small" data-live-action="signature-retrieve" data-id="${esc(e.id)}">Verser la version signée au dossier</button>` : ''}</div>` : ''}</div>`;
    node.innerHTML = `${head}<div class="panel-body">${form}${list.envelopes.length ? `<div class="live-stack">${list.envelopes.map(card).join('')}</div>` : (list.connected ? empty('Aucun envoi pour signature dans ce dossier.') : '')}</div>`;
  }

  // ---------- Clio Manage (compte de l'avocat) ----------
  async function paintClio(node) {
    if (!bridge.caseId() || bridge.isDemo()) { node.hidden = true; return; }
    let o;
    try { o = await api(`${caseBase()}/clio`); }
    catch (error) { if (error.status === 403 || error.status === 404) { node.hidden = true; node.innerHTML = ''; return; } throw error; }
    if (!o.configured) { node.hidden = true; return; }
    node.hidden = false;
    const head = `<div class="panel-heading"><div><h2>Clio Manage</h2><p>Le client, le dossier et les heures approuvées, dans votre compte Clio.</p></div></div>`;
    let body;
    if (!o.connected) body = `<div class="callout">${icon('info')}<p><strong>Connectez votre compte Clio</strong>Dans Intégrations, « Clio Manage », puis revenez ici.</p></div>`;
    else if (!o.matter) body = bridge.canMutate() ? `<form data-live-form="clio-matter" class="live-form"><div class="form-grid">
      <div class="field"><label for="clio-first">Prénom du client</label><input id="clio-first" name="firstName" maxlength="100" required autocomplete="off"></div>
      <div class="field"><label for="clio-last">Nom du client</label><input id="clio-last" name="lastName" maxlength="100" required autocomplete="off"></div>
      <div class="field"><label for="clio-email">Courriel (facultatif)</label><input id="clio-email" name="email" type="email" maxlength="254" autocomplete="off"></div></div>
      <p class="table-subtext">Clio reçoit ce nom, ce courriel, la référence et le titre du dossier. Aucune pièce ni aucun message.</p>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Créer le client et le dossier dans Clio</button></div></form>` : empty('Aucun dossier Clio relié.');
    else body = `<p>${pill('ok', 'Relié')} Dossier Clio <strong class="mono">${esc(o.matter.displayNumber)}</strong>, créé le ${esc(when(o.matter.createdAt))}.</p>
      <div class="tile-actions"><a class="button secondary small" href="${esc(o.matter.url)}" target="_blank" rel="noopener noreferrer">Ouvrir dans Clio ${icon('arrow')}</a>${o.pendingTime && bridge.canMutate() ? `<button type="button" class="button small" data-live-action="clio-time">Envoyer ${o.pendingTime} entrée${o.pendingTime > 1 ? 's' : ''} de temps approuvée${o.pendingTime > 1 ? 's' : ''}</button>` : ''}</div>
      <p class="table-subtext">${o.pendingTime ? 'Chaque entrée approuvée est envoyée une seule fois.' : 'Toutes les heures approuvées sont dans Clio.'}</p>`;
    node.innerHTML = `${head}<div class="panel-body">${body}</div>`;
  }

  // ---------- Vérifier une décision citée (CanLII) ----------
  let canliiResult = null;
  async function paintCanlii(node) {
    if (bridge.isDemo() || !bridge.capabilities()?.canlii) { node.hidden = true; return; }
    node.hidden = false;
    const r = canliiResult;
    const result = !r ? '' : !r.found ? `<div class="callout warning">${icon('info')}<p><strong>Introuvable chez CanLII</strong>Aucune décision ${esc(r.reference.caseId)} dans la banque ${esc(r.reference.databaseId)}. Vérifiez la citation; CanLII ne contient pas toutes les décisions.</p></div>`
      : `<div class="live-card"><h4>${esc(r.decision.title || r.decision.citation)}</h4><p>${esc(r.decision.citation || '')}${r.decision.decisionDate ? ` · rendue le ${esc(r.decision.decisionDate)}` : ''}${r.decision.docketNumber ? ` · dossier ${esc(r.decision.docketNumber)}` : ''}</p>
        ${r.decision.keywords ? `<p class="table-subtext">${esc(r.decision.keywords)}</p>` : ''}
        ${r.citing ? `<p>${pill('ok', `${r.citing.count} décision${r.citing.count > 1 ? 's' : ''} la cite${r.citing.count > 1 ? 'nt' : ''}`)}</p>${r.citing.sample.length ? `<ul class="drawer-list">${r.citing.sample.map(c => `<li><span class="queue-text"><strong>${esc(c.citation || '')}</strong><small>${esc(c.title || '')}</small></span></li>`).join('')}</ul>` : ''}` : ''}
        ${r.decision.url ? `<div class="tile-actions"><a class="button secondary small" href="${esc(r.decision.url)}" target="_blank" rel="noopener noreferrer">Lire sur CanLII ${icon('arrow')}</a></div>` : ''}</div>`;
    node.innerHTML = `<div class="panel-heading"><div><h2>Vérifier une décision citée</h2><p>Métadonnées officielles de CanLII. Seule la citation saisie est transmise.</p></div></div><div class="panel-body">
      <form data-live-form="canlii" class="live-inline"><label class="sr-only" for="cl-cit">Citation ou adresse canlii.org</label><input id="cl-cit" name="citation" maxlength="300" required placeholder="Ex. : 2020 QCCS 1234"><button class="button small" type="submit">Vérifier</button><p class="form-error" role="alert" hidden></p></form>
      ${result}<p class="table-subtext">Le nombre de décisions qui citent un jugement ne dit pas s’il fait encore autorité : lisez-le.</p></div>`;
  }

  // ---------- Courriels d'avis (adresse confirmée par code) ----------
  async function paintNotices(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Courriels d’avis'); return; }
    const o = await api('/api/notifications');
    const head = `<div class="panel-heading"><div><h2>Courriels d’avis</h2><p>Un courriel bref quand quelque chose vous attend dans le portail. Jamais de nom, de titre de dossier ni de contenu.</p></div></div>`;
    if (!o.configured) { node.innerHTML = `${head}<div class="panel-body"><div class="callout">${icon('info')}<p><strong>Vos avis</strong>${staff() ? `Variables à renseigner dans Coolify : ${esc(o.missing.join(', '))}.` : 'Vous retrouvez tous vos avis dans votre tableau de bord.'}</p></div></div>`; return; }
    const c = o.contact;
    const register = `<form data-live-form="notice-email" class="live-form"><div class="field"><label for="nt-email">Adresse courriel pour les avis</label><input id="nt-email" name="email" type="email" maxlength="254" autocomplete="email" required></div>
      <label class="check"><input type="checkbox" name="consent" required> J’accepte de recevoir à cette adresse des avis de BesoinAvocat sur mes dossiers. Je peux les suspendre ou retirer l’adresse en tout temps.</label>
      <p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button small" type="submit">Recevoir un code de confirmation</button></div></form>`;
    let body;
    if (!c) body = register;
    else if (c.status === 'pending') body = `<p>${pill('wait', 'À confirmer')} Un code a été envoyé à <span class="mono">${esc(c.email)}</span>.</p>
      <form data-live-form="notice-verify" class="live-inline"><label class="sr-only" for="nt-code">Code à six chiffres</label><input id="nt-code" name="code" inputmode="numeric" pattern="[0-9]{6}" maxlength="6" autocomplete="one-time-code" required placeholder="000000"><button class="button small" type="submit">Confirmer</button><p class="form-error" role="alert" hidden></p></form>
      <details class="live-template"><summary>Changer d’adresse ou renvoyer un code</summary>${register}</details>`;
    else body = `<p>${pill(c.paused ? 'off' : 'ok', c.paused ? 'Suspendus' : 'Actifs')} Avis envoyés à <span class="mono">${esc(c.email)}</span>, confirmée le ${esc(when(c.verifiedAt))}.</p>
      <ul class="drawer-list">${Object.values(o.kinds).map(k => `<li><span class="queue-icon">${icon('inbox')}</span><span class="queue-text"><strong>${esc(k)}</strong></span></li>`).join('')}</ul>
      <div class="tile-actions"><button type="button" class="button secondary small" data-live-action="notice-pause" data-paused="${c.paused ? 'false' : 'true'}">${c.paused ? 'Reprendre les avis' : 'Suspendre les avis'}</button><button type="button" class="button subtle small" data-live-action="notice-remove">Retirer mon adresse</button></div>`;
    node.innerHTML = `${head}<div class="panel-body">${body}<p class="table-subtext">Au plus un avis par sorte et par dossier toutes les 10 minutes, et 20 par jour. Votre adresse sert seulement à ces avis.</p></div>`;
  }

  // ---------- Avis sur cet appareil (Web Push, D-047) ----------
  const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && window.isSecureContext;
  const deviceLabel = () => { const ua = navigator.userAgent || ''; return /iPhone|iPad/u.test(ua) ? 'iPhone ou iPad' : /Android/u.test(ua) ? 'Android' : /Windows/u.test(ua) ? 'Ordinateur Windows' : /Mac/u.test(ua) ? 'Mac' : 'Appareil'; };
  const keyBytes = value => { const raw = atob(value.replace(/-/gu, '+').replace(/_/gu, '/') + '==='.slice((value.length + 3) % 4)); return Uint8Array.from(raw, c => c.charCodeAt(0)); };
  async function currentSubscription() {
    if (!pushSupported()) return null;
    const registration = await navigator.serviceWorker.getRegistration('/');
    return registration ? registration.pushManager.getSubscription() : null;
  }
  async function paintPush(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Avis sur cet appareil'); return; }
    const o = await api('/api/notifications/push');
    const head = `<div class="panel-heading"><div><h2>Avis sur cet appareil</h2><p>Une alerte sur votre téléphone ou votre ordinateur quand un avocat accepte votre dossier, vous écrit ou vous demande une pièce. Gratuit. Jamais de nom, de titre de dossier ni de contenu.</p></div></div>`;
    if (!o.ready) { node.innerHTML = `${head}<div class="panel-body"><div class="callout">${icon('info')}<p><strong>Avis à activer sur le serveur</strong>L’adresse publique du portail (APP_ORIGIN) n’est pas configurée.</p></div></div>`; return; }
    const ios = /iPhone|iPad/u.test(navigator.userAgent || '');
    let body;
    if (!pushSupported()) body = `<div class="callout">${icon('info')}<p><strong>Cet appareil ne reçoit pas encore les avis</strong>${ios ? 'Sur iPhone et iPad : touchez « Partager », puis « Sur l’écran d’accueil », ouvrez BesoinAvocat depuis l’écran d’accueil et revenez ici.' : 'Ouvrez le portail dans Chrome, Edge, Firefox ou Safari à jour.'}</p></div>`;
    else if (Notification.permission === 'denied') body = `<div class="callout warning">${icon('info')}<p><strong>Avis bloqués par le navigateur</strong>Autorisez les notifications pour portail.besoinavocat.ca dans les réglages du navigateur (icône à gauche de l’adresse), puis rechargez la page.</p></div>`;
    else {
      const sub = await currentSubscription().catch(() => null);
      const on = Boolean(sub && Notification.permission === 'granted');
      body = `<p>${pill(on ? 'ok' : 'off', on ? 'Actifs sur cet appareil' : 'Pas activés sur cet appareil')}${o.devices.length ? ` · ${o.devices.length} appareil${o.devices.length > 1 ? 's' : ''} inscrit${o.devices.length > 1 ? 's' : ''}` : ''}</p>
        <div class="tile-actions">${on ? '<button type="button" class="button secondary small" data-live-action="push-test">Envoyer un essai</button><button type="button" class="button subtle small" data-live-action="push-off">Désactiver sur cet appareil</button>' : '<button type="button" class="button small" data-live-action="push-on">Activer les avis sur cet appareil</button>'}</div>
        ${o.devices.length ? `<ul class="drawer-list">${o.devices.map(d => `<li><span class="queue-icon">${icon('phone')}</span><span class="queue-text"><strong>${esc(d.label || 'Appareil')}</strong> <small>inscrit le ${esc(when(d.createdAt))}${d.lastSentAt ? ` · dernier avis le ${esc(when(d.lastSentAt))}` : ''}</small></span><button type="button" class="button subtle small" data-live-action="push-remove" data-id="${esc(d.id)}">Retirer</button></li>`).join('')}</ul>` : ''}`;
    }
    node.innerHTML = `${head}<div class="panel-body">${body}<p class="table-subtext">Jusqu’à ${esc(String(o.maxDevices))} appareils. Au plus un avis par sorte et par dossier toutes les 10 minutes. Retirez un appareil en tout temps.</p></div>`;
  }
  async function pushOn() {
    if (!pushSupported()) throw new Error('Cet appareil ne permet pas les avis.');
    const permission = await Notification.requestPermission();
    if (permission !== 'granted') { repaint('push'); throw new Error('Les notifications n’ont pas été autorisées.'); }
    const o = await api('/api/notifications/push');
    const registration = await navigator.serviceWorker.register('/sw.js', { scope: '/' }).then(() => navigator.serviceWorker.ready);
    let sub = await registration.pushManager.getSubscription();
    if (!sub) sub = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(o.publicKey) });
    const json = sub.toJSON();
    await post('/api/notifications/push/subscribe', { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }, label: deviceLabel() });
  }
  async function pushOff() {
    const sub = await currentSubscription().catch(() => null);
    if (sub) { await post('/api/notifications/push/unsubscribe', { endpoint: sub.endpoint }); await sub.unsubscribe().catch(() => false); }
  }

  // ---------- Abonnement agenda privé (lien iCal secret) ----------
  let feedLink = null;
  const FEED_DETAIL = { discreet: 'Discret : type et référence du dossier seulement', full: 'Complet : titres et notes inclus' };
  async function paintCalendarFeed(node) {
    if (bridge.isDemo()) { node.innerHTML = demo('Abonnement agenda'); return; }
    const o = await api('/api/calendar-feed');
    const head = `<div class="panel-heading"><div><h2>Abonnement agenda</h2><p>Vos échéances et rendez-vous dans Outlook, Google Agenda ou Apple Calendrier, mis à jour automatiquement.</p></div></div>`;
    if (!o.enabled) { node.innerHTML = `${head}<div class="panel-body"><div class="callout">${icon('info')}<p><strong>Échéances dans votre agenda</strong>${staff() ? `Abonnement agenda à activer : variables à renseigner dans Coolify : ${esc(o.missing.join(', '))}. ` : ''}Chaque dossier offre l’export .ics de ses échéances.</p></div></div>`; return; }
    const select = `<label class="field-inline">Détail <select id="feed-detail">${o.details.map(d => `<option value="${esc(d)}"${(o.feed?.detail || 'discreet') === d ? ' selected' : ''}>${esc(FEED_DETAIL[d] || d)}</option>`).join('')}</select></label>`;
    const fresh = feedLink ? `<div class="callout success">${icon('check')}<p><strong>Votre lien privé</strong>Copiez-le maintenant : il ne sera plus affiché. Collez-le dans votre agenda (« Ajouter un agenda par URL » ou « S’abonner »).</p></div>
      <p><input class="mono" id="feed-url" type="text" readonly value="${esc(feedLink.url)}" aria-label="Lien privé de l’agenda"></p>
      <div class="tile-actions"><button type="button" class="button small" data-live-action="feed-copy">Copier le lien</button><a class="button secondary small" href="${esc(feedLink.webcalUrl)}">Ouvrir dans mon agenda</a></div>` : '';
    const state = o.feed ? `<p>${pill('ok', 'Actif')} Créé le ${esc(when(o.feed.createdAt))} · ${esc(o.feed.detail === 'full' ? 'complet' : 'discret')}${o.feed.lastFetchedAt ? ` · dernière lecture par votre agenda le ${esc(when(o.feed.lastFetchedAt))}` : ' · pas encore lu par un agenda'}</p>` : `<p>${pill('off', 'Aucun lien')}</p>`;
    const actions = `<div class="tile-actions">${select}<button type="button" class="button small" data-live-action="feed-create">${o.feed ? 'Remplacer le lien' : 'Créer mon lien'}</button>${o.feed ? '<button type="button" class="button subtle small" data-live-action="feed-revoke">Désactiver</button>' : ''}</div>`;
    node.innerHTML = `${head}<div class="panel-body">${state}${fresh}${actions}
      <p class="table-subtext">Ce lien donne accès à votre agenda sans mot de passe : ne le partagez pas. Remplacez-le ou désactivez-le en tout temps; l’ancien cesse aussitôt. Les liens de visioconférence n’y figurent jamais. En mode discret, votre fournisseur d’agenda ne reçoit ni nom de client ni note.</p></div>`;
  }

  // ---------- Painting, refresh and events ----------
  const PAINTERS = { phone: paintPhone, 'case-calls': paintCalls, 'case-video': paintVideo, 'case-journal': paintJournal, 'case-documents': paintDocuments, team: paintTeam, 'case-requests': paintRequests, 'client-home': paintClientHome, 'call-verify': paintCallVerify, support: paintSupport, 'lawyer-verify': paintLawyerVerify, security: paintSecurity, membership: paintMembership, 'case-deadlines': paintDeadlines, 'deadline-week': paintWeek, 'intake-counts': paintIntakes, 'calendar-feed': paintCalendarFeed, 'case-signatures': paintSignatures, notices: paintNotices, push: paintPush, canlii: paintCanlii, 'case-clio': paintClio, billing: paintBilling };
  async function paint(node) {
    const painter = PAINTERS[node.dataset.live];
    if (!painter) return;
    node.setAttribute('aria-busy', 'true');
    try { await painter(node); }
    catch (error) { node.innerHTML = `<div class="panel-body">${errorBox(error)}</div>`; }
    finally { node.removeAttribute('aria-busy'); }
  }
  function schedule(key, ms, node) {
    clearTimeout(timers.get(key));
    if (!ms) return;
    timers.set(key, setTimeout(() => { if (node.isConnected && !node.contains(document.activeElement)) void paint(node); }, ms));
  }
  // Lot 23 : la « File de travail » de l'accueil (avocat et responsable) lit aussi les pièces fournies à vérifier et les
  // échéances de la semaine. Chargement au plus une fois par dossier affiché, puis un seul rafraîchissement de l'écran.
  const work = { tried: null };
  function workExtras() {
    return { deadlines: deadlines.week ? deadlines.week.deadlines : null, requests: requests.data && requests.data.caseId === bridge.caseId() ? requests.data : null };
  }
  function loadWork() {
    const key = bridge.caseId() || '';
    if (work.tried === key) return;
    work.tried = key;
    const jobs = [];
    if (!deadlines.week) jobs.push(loadWeek());
    if (key && !(requests.data && requests.data.caseId === key)) jobs.push(loadRequests());
    if (jobs.length) Promise.allSettled(jobs).then(() => { if (document.getElementById('work-queue')) bridge.refresh?.(); });
  }
  function afterRender(root) {
    if (!bridge.isDemo() && document.getElementById('work-queue')) loadWork();
    if (!bridge.isDemo() && document.querySelector('[data-panel="echeances"].chip')) {
      if (deadlines.week) syncWeekChip(); else loadWeek().then(syncWeekChip, () => {});
    }
    if (!bridge.isDemo() && bridge.intakeReviewer() && document.querySelector('[data-panel="demandes"].chip')) {
      if (intakes.counts) syncIntakeChip(); else loadIntakes().then(syncIntakeChip, () => {});
    }
    for (const node of root.querySelectorAll('[data-live]')) {
      if (!node.querySelector('.panel-body, .panel-heading')) node.innerHTML = `<div class="panel-body"><p class="table-subtext">Chargement…</p></div>`;
      void paint(node);
    }
  }
  const repaint = selector => { const node = document.querySelector(`[data-live="${selector}"]`); if (node) void paint(node); };
  async function play(path) {
    const player = document.getElementById('live-player');
    if (!player) return;
    const blob = await api(path, { asBlob: true });
    const url = URL.createObjectURL(blob);
    player.hidden = false;
    player.innerHTML = '<audio controls autoplay></audio><button type="button" class="button subtle small" data-live-action="player-close">Fermer</button>';
    const audio = player.querySelector('audio');
    audio.src = url;
    audio.addEventListener('emptied', () => URL.revokeObjectURL(url), { once: true });
  }
  async function act(action, button) {
    const id = button.dataset.id;
    if (action === 'phone-remove') { cache.overview = await post('/api/telephony/phone/remove'); repaint('phone'); }
    else if (action === 'member-link') { cache.link = await post('/api/telephony/member/link'); repaint('phone'); }
    else if (action === 'member-refresh') { cache.overview = await post('/api/telephony/member/refresh'); if (cache.overview.member?.linked) cache.link = null; repaint('phone'); }
    else if (action === 'security-retry') { repaint('security'); }
    else if (action === 'membership-checkout') { const { url } = await post('/api/membership/checkout', { plan: button.dataset.plan }); window.location.assign(url); }
    else if (action === 'membership-portal') { const { url } = await post('/api/membership/portal'); window.location.assign(url); }
    else if (action === 'billing-checkout') { const { url } = await post('/api/billing/checkout', { item: button.dataset.item, ...(button.dataset.interval ? { interval: button.dataset.interval } : {}), ...(button.dataset.plugin ? { plugin: button.dataset.plugin } : {}) }); window.location.assign(url); }
    else if (action === 'billing-portal') { const { url } = await post('/api/billing/portal'); window.location.assign(url); }
    else if (action === 'request-focus') { const card = document.getElementById(`request-${id}`); card?.scrollIntoView({ behavior: 'smooth', block: 'center' }); card?.querySelector('select, input, button')?.focus({ preventScroll: true }); }
    else if (['request-accept', 'request-reopen', 'request-cancel'].includes(action)) {
      await post(`${caseBase()}/requests/${encodeURIComponent(id)}/decide`, { decision: action.slice(8) });
      await loadRequests(true); repaint('case-requests'); repaint('client-home');
      bridge.notify({ accept: 'Pièce acceptée.', reopen: 'Demande rouverte.', cancel: 'Demande annulée.' }[action.slice(8)]);
    }
    else if (['deadline-done', 'deadline-reopen', 'deadline-cancel'].includes(action)) {
      const step = action.slice(9);
      await post(`${caseBase()}/deadlines/${encodeURIComponent(id)}/${step}`);
      await loadDeadlines(true); deadlines.week = null; repaint('case-deadlines'); loadWeek().then(syncWeekChip, () => {});
      bridge.notify({ done: 'Échéance marquée faite.', reopen: 'Échéance rouverte.', cancel: 'Échéance annulée.' }[step]);
    }
    else if (action === 'deadline-ics') {
      const blob = await api(`${caseBase()}/deadlines.ics`, { asBlob: true });
      const url = URL.createObjectURL(blob), link = document.createElement('a');
      link.href = url; link.download = 'echeances.ics'; document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    }
    else if (action === 'signature-refresh') { await post(`${caseBase()}/signatures/${encodeURIComponent(id)}/refresh`); repaint('case-signatures'); bridge.notify('Statut lu chez DocuSign.'); }
    else if (action === 'signature-void') { await post(`${caseBase()}/signatures/${encodeURIComponent(id)}/void`, { reason: 'Envoi annulé par l’avocat depuis BesoinAvocat.' }); repaint('case-signatures'); bridge.notify('Envoi annulé chez DocuSign.'); }
    else if (action === 'signature-retrieve') { await post(`${caseBase()}/signatures/${encodeURIComponent(id)}/retrieve`); repaint('case-signatures'); await bridge.reloadCase(); bridge.notify('La version signée et son certificat sont versés aux pièces.'); }
    else if (action === 'notice-pause') { await post('/api/notifications/pause', { paused: button.dataset.paused === 'true' }); repaint('notices'); bridge.notify(button.dataset.paused === 'true' ? 'Avis suspendus.' : 'Avis repris.'); }
    else if (action === 'push-on') { await pushOn(); repaint('push'); bridge.notify('Avis activés sur cet appareil.'); }
    else if (action === 'push-off') { await pushOff(); repaint('push'); bridge.notify('Avis désactivés sur cet appareil.'); }
    else if (action === 'push-remove') { await post('/api/notifications/push/unsubscribe', { id }); repaint('push'); bridge.notify('Appareil retiré.'); }
    else if (action === 'push-test') { const r = await post('/api/notifications/push/test'); bridge.notify(r.sent ? 'Essai envoyé : l’alerte arrive dans quelques secondes.' : 'L’essai n’a pas pu être livré. Désactivez puis réactivez les avis.'); repaint('push'); }
    else if (action === 'notice-remove') { await post('/api/notifications/remove'); repaint('notices'); bridge.notify('Adresse retirée. Aucun avis ne sera envoyé.'); }
    else if (action === 'clio-time') { const r = await post(`${caseBase()}/clio/time`); repaint('case-clio'); bridge.notify(`${r.sent} entrée${r.sent > 1 ? 's' : ''} de temps envoyée${r.sent > 1 ? 's' : ''} à Clio.`); }
    else if (action === 'feed-create') { feedLink = await post('/api/calendar-feed', { detail: document.getElementById('feed-detail')?.value || 'discreet' }); repaint('calendar-feed'); bridge.notify('Lien d’agenda créé. Copiez-le avant de quitter la page.'); }
    else if (action === 'sign-out-others') {
      if (!signOutArmed) { signOutArmed = true; repaint('security'); return; }
      signOutArmed = false;
      await post('/api/security/sign-out-others');
      repaint('security');
      bridge.notify('Vos autres appareils sont déconnectés. Ils devront entrer un nouveau code pour revenir.');
    }
    else if (action === 'feed-revoke') { await post('/api/calendar-feed/revoke'); feedLink = null; repaint('calendar-feed'); bridge.notify('Lien d’agenda désactivé.'); }
    else if (action === 'feed-copy') { const field = document.getElementById('feed-url'); if (field) { try { await navigator.clipboard.writeText(field.value); bridge.notify('Lien copié.'); } catch { field.select(); bridge.notify('Sélectionné : copiez avec Ctrl+C.'); } } }
    else if (action === 'member-unlink') { cache.overview = await post('/api/telephony/member/unlink'); repaint('phone'); }
    else if (action === 'member-deactivate') { cache.overview = await post('/api/telephony/member/deactivate'); repaint('phone'); }
    else if (action === 'availability') { cache.overview = await post('/api/telephony/member/availability', { status: button.dataset.status }); repaint('phone'); }
    else if (action === 'call') {
      const via = document.querySelector(`[data-via-for="${CSS.escape(button.dataset.subject)}"]`)?.value || 'app';
      await post(`${caseBase()}/calls`, { calleeSubject: button.dataset.subject, via });
      bridge.notify(via === 'mobile' ? 'MIMT fait sonner votre cellulaire : appuyez sur 1, puis MIMT compose la personne.' : 'MIMT fait sonner votre application : répondez, puis MIMT compose la personne.');
      repaint('case-calls');
    }
    else if (action === 'listen') await play(`${caseBase()}/calls/${encodeURIComponent(id)}/recording`);
    else if (action === 'team-listen') await play(`/api/telephony/team/calls/${encodeURIComponent(id)}/recording`);
    else if (action === 'player-close') { const p = document.getElementById('live-player'); if (p) { p.querySelector('audio')?.pause(); p.hidden = true; p.innerHTML = ''; } }
    else if (action === 'call-time') { await post(`${caseBase()}/calls/${encodeURIComponent(id)}/time`); bridge.notify('La durée attestée par MIMT est ajoutée au suivi du temps.'); await bridge.reloadCase(); repaint('case-calls'); }
    else if (action === 'call-record') { await post(`${caseBase()}/generate`, { kind: 'call_record', callId: id }); bridge.notify('Le procès-verbal d’appel est versé aux pièces du dossier.'); await bridge.reloadCase(); }
    else if (action === 'video-join') await videoJoin();
    else if (action === 'video-leave') await videoLeave(false);
    else if (action === 'video-end') await videoLeave(true);
    else if (action === 'video-mic') toggleTrack('mic', button);
    else if (action === 'video-cam') toggleTrack('cam', button);
    // Lot 66 : « Signaler ce message ». Le message reçu est recopié dans une demande « Sécurité » (prioritaire) que la
    // personne relit et envoie elle-même; rien ne part sans son clic. L'équipe ne voit sinon que le numéro du dossier.
    else if (action === 'report-message') {
      const article = button.closest('.message');
      const who = article?.querySelector('.message-meta strong')?.textContent?.trim() || 'une personne du dossier';
      const at = article?.querySelector('.message-meta time')?.textContent?.trim() || '';
      const quoted = (article?.querySelector('.message-text')?.textContent || '').trim().slice(0, 1500);
      support.compose = true; support.preset = 'securite'; support.title = 'Message suspect';
      support.draft = `Message reçu de ${who}${at ? ` le ${at}` : ''} dans ce dossier :\n« ${quoted} »\n\nPourquoi il me semble suspect : `;
      bridge.navigate('settings');
      setTimeout(() => { document.getElementById('support')?.scrollIntoView?.({ block: 'start' }); const f = document.getElementById('sp-body'); if (f) { f.focus(); f.setSelectionRange(f.value.length, f.value.length); } }, 400);
    }
    else if (action === 'support-report') { support.compose = true; support.preset = 'securite'; support.title = ''; support.draft = ''; bridge.navigate('settings'); setTimeout(() => { document.getElementById('support')?.scrollIntoView?.({ block: 'start' }); document.getElementById('sp-body')?.focus(); }, 400); }
    // Lot 98 : téléchargement par l'API, pour qu'un refus (plafond de 5 par jour) s'affiche en clair au lieu d'un fichier d'erreur.
    else if (action === 'privacy-export') {
      button.disabled = true;
      try {
        const blob = await api('/api/me/export', { asBlob: true, rateRetried: true });
        const url = URL.createObjectURL(blob);
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = 'mes-renseignements-besoinavocat.json'; anchor.rel = 'noopener';
        document.body.appendChild(anchor); anchor.click(); anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 60000);
        bridge.notify('La copie de vos renseignements a été téléchargée.');
      } finally { button.disabled = false; }
    }
    else if (action === 'support-privacy') { support.compose = true; support.preset = 'confidentialite'; support.title = 'Mes renseignements personnels'; support.draft = 'Je demande (gardez ce qui s’applique) : une copie de mes renseignements; la correction d’un renseignement (lequel ?); la suppression de certaines données (lesquelles ?); la suppression de mon compte.'; bridge.navigate('settings'); setTimeout(() => { document.getElementById('support')?.scrollIntoView?.({ block: 'start' }); document.getElementById('sp-body')?.focus(); }, 400); }
    else if (action === 'support-compose') { support.compose = !support.compose; support.preset = null; support.title = ''; support.draft = ''; repaint('support'); if (support.compose) setTimeout(() => document.getElementById('sp-cat')?.focus(), 0); }
    else if (action === 'support-thread') { support.open = support.open === id ? null : id; repaint('support'); }
    else if (action === 'relay-check') { button.disabled = true; const out = button.parentElement?.querySelector('[data-relay-result]'); if (out) out.textContent = 'Test en cours…'; const r = await relayCheck().catch(() => ({ ok: false, text: 'Le test n’a pas pu se faire.' })); support.relay = r.text; if (out) out.textContent = r.text; button.disabled = false; }
    else if (action === 'bar-check') { await post(`/api/support/lawyers/${encodeURIComponent(id)}/bar`, { result: button.dataset.result }); bridge.notify(button.dataset.result === 'verified' ? 'Avocat marqué comme vérifié.' : button.dataset.result === 'rejected' ? 'Avocat marqué comme introuvable au Barreau.' : 'Vérification annulée.'); repaint('lawyer-verify'); }
    else if (action === 'support-rate') {
      const comment = String(document.getElementById(`sp-rate-${id}`)?.value || '').trim();
      await post(`/api/support/${encodeURIComponent(id)}/rating`, { rating: button.dataset.rating, ...(comment ? { comment } : {}) });
      bridge.notify(button.dataset.rating === 'non_regle' ? 'Merci. La demande est rouverte : l’équipe la reprend.' : 'Merci pour votre avis.');
      repaint('support');
    }
    else if (action === 'announcement-clear') { await post('/api/support/announcement/clear', {}); bridge.notify('Avis retiré.'); repaint('support'); }
    else if (action === 'support-status') { await post(`/api/support/${encodeURIComponent(id)}/status`, { status: button.dataset.status }); bridge.notify(button.dataset.status === 'resolu' ? 'Demande marquée comme résolue.' : button.dataset.status === 'en_cours' ? 'Demande prise en charge.' : 'Demande rouverte.'); repaint('support'); }
    else if (action === 'verify-qr') { verifyQr = !verifyQr; repaint('call-verify'); }
    else if (action === 'journal-verify') {
      const v = await api(`${caseBase()}/journal/verify`);
      const box = document.getElementById('live-verdict');
      if (box) box.innerHTML = v.intact ? `<div class="callout success">${icon('check')}<p><strong>Journal intact</strong>${v.seals.length} sceau${v.seals.length > 1 ? 'x' : ''} vérifié${v.seals.length > 1 ? 's' : ''} sur ${v.total} événements.</p></div>`
        : `<div class="callout warning">${icon('info')}<p><strong>Écart détecté</strong>${v.seals.filter(s => !s.intact).length} sceau(x) ne correspondent plus au journal. Conservez ce constat.</p></div>`;
    }
    else if (action === 'journal-seal') { const s = await post(`${caseBase()}/journal/seal`); bridge.notify(`Journal scellé : ${s.seal.eventCount} événements, empreinte ${s.seal.headDigest.slice(0, 12)}…`); repaint('case-journal'); }
    else if (action === 'generate') { const made = await post(`${caseBase()}/generate`, { kind: button.dataset.kind }); bridge.notify(`« ${made.document.name} » est versé aux pièces, à vérifier.`); await bridge.reloadCase(); repaint('case-journal'); }
    else if (action === 'team-sync') { cache.team = await post('/api/telephony/team/sync'); repaint('team'); bridge.notify('Le groupe Équipe est à jour chez MIMT.'); }
    else if (action === 'team-calls') { await post('/api/telephony/team/calls/sync'); repaint('team'); }
    else if (action === 'team-credits') { await post('/api/telephony/team/credits'); repaint('team'); }
    else if (action === 'team-callback') { await post(`/api/telephony/team/calls/${encodeURIComponent(id)}/callback`); bridge.notify('MIMT fait sonner votre application, puis compose la personne.'); repaint('team'); }
  }
  async function submit(kind, form) {
    const data = new FormData(form), errorNode = form.querySelector('.form-error'), button = form.querySelector('[type="submit"]');
    if (errorNode) errorNode.hidden = true;
    if (button) button.disabled = true;
    try {
      if (kind === 'video-chat') { await sendChat(form); return; }
      if (kind === 'support-create') { const made = await post('/api/support', { category: String(data.get('category') || 'autre'), title: String(data.get('title') || '').trim(), body: String(data.get('body') || '').trim(), ...(data.get('withCase') === 'on' && bridge.caseId() ? { caseId: bridge.caseId() } : {}) }); support.compose = false; support.preset = null; support.title = ''; support.draft = ''; support.open = made.ticket.id; bridge.notify(`Demande ${made.ticket.reference} envoyée. La réponse arrivera ici.`); repaint('support'); return; }
      if (kind === 'announcement') { await post('/api/support/announcement', { body: String(data.get('body') || '').trim(), level: String(data.get('level') || 'info'), hours: Number(data.get('hours') || 24) }); bridge.notify('Avis publié. Il s’affiche au prochain chargement du portail.'); repaint('support'); return; }
      if (kind === 'support-reply') { await post(`/api/support/${encodeURIComponent(form.dataset.id)}/messages`, { body: String(data.get('body') || '').trim(), ...(data.get('internal') === 'on' ? { internal: true } : {}) }); repaint('support'); return; }
      if (kind === 'verify-check') { verifyResult = await post(`${caseBase()}/verification/check`, { code: String(data.get('code') || '').replace(/\s+/gu, '') }); repaint('call-verify'); return; }
      if (kind === 'phone') cache.overview = await post('/api/telephony/phone', { phone: String(data.get('phone') || ''), consent: data.get('consent') === 'on' });
      if (kind === 'member') cache.overview = await post('/api/telephony/member', { displayName: String(data.get('displayName') || '').trim(), ...(String(data.get('mobile') || '').trim() ? { mobile: String(data.get('mobile')).trim() } : {}) });
      if (kind === 'line') cache.overview = await post('/api/telephony/member/line', { e164: String(data.get('e164') || '') });
      if (kind === 'request-create') { await post(`${caseBase()}/requests`, { title: String(data.get('title') || '').trim(), note: String(data.get('note') || '').trim(), ...(data.get('dueDate') ? { dueDate: String(data.get('dueDate')) } : {}) }); form.reset(); bridge.notify('Demande envoyée au client, dans le dossier.'); await loadRequests(true); repaint('case-requests'); return; }
      if (kind === 'request-provide') { await post(`${caseBase()}/requests/${encodeURIComponent(form.dataset.id)}/provide`, { ...(data.get('documentId') ? { documentId: String(data.get('documentId')) } : {}), ...(String(data.get('answer') || '').trim() ? { answer: String(data.get('answer')).trim() } : {}) }); bridge.notify('Envoyé à votre avocat.'); await loadRequests(true); repaint('case-requests'); repaint('client-home'); return; }
      if (kind === 'clio-matter') { await post(`${caseBase()}/clio/matter`, { firstName: String(data.get('firstName') || '').trim(), lastName: String(data.get('lastName') || '').trim(), ...(String(data.get('email') || '').trim() ? { email: String(data.get('email')).trim() } : {}) }); bridge.notify('Client et dossier créés dans Clio.'); repaint('case-clio'); return; }
      if (kind === 'canlii') { canliiResult = await api(`/api/research/canlii?citation=${encodeURIComponent(String(data.get('citation') || '').trim())}`); repaint('canlii'); return; }
      if (kind === 'notice-email') { await post('/api/notifications/email', { email: String(data.get('email') || '').trim(), consent: data.get('consent') === 'on' }); bridge.notify('Code envoyé. Vérifiez votre boîte de réception.'); repaint('notices'); return; }
      if (kind === 'notice-verify') { await post('/api/notifications/verify', { code: String(data.get('code') || '').trim() }); bridge.notify('Adresse confirmée. Les avis sont actifs.'); repaint('notices'); return; }
      if (kind === 'signature-send') { await post(`${caseBase()}/signatures`, { documentId: String(data.get('documentId') || ''), signerName: String(data.get('signerName') || '').trim(), signerEmail: String(data.get('signerEmail') || '').trim(), ...(String(data.get('message') || '').trim() ? { message: String(data.get('message')).trim() } : {}) }); form.reset(); bridge.notify('Document envoyé par DocuSign au signataire.'); repaint('case-signatures'); return; }
      if (kind === 'deadline-create') { await post(`${caseBase()}/deadlines`, { title: String(data.get('title') || '').trim(), kind: String(data.get('kind') || 'autre'), dueDate: String(data.get('dueDate') || ''), ...(data.get('dueTime') ? { dueTime: String(data.get('dueTime')) } : {}), note: String(data.get('note') || '').trim(), visibleToClient: data.get('visibleToClient') === 'on' }); form.reset(); bridge.notify('Échéance enregistrée au dossier.'); await loadDeadlines(true); deadlines.week = null; repaint('case-deadlines'); loadWeek().then(syncWeekChip, () => {}); return; }
      if (kind === 'template') { const made = await post(`${caseBase()}/generate`, { kind: 'template', title: String(data.get('title') || ''), body: String(data.get('body') || '') }); bridge.notify(`« ${made.document.name} » est versé aux pièces, à vérifier.`); form.reset(); await bridge.reloadCase(); return; }
      repaint('phone');
    } catch (error) {
      if (errorNode) { errorNode.textContent = error.message; errorNode.hidden = false; } else bridge.notify(error.message, true);
    } finally { if (button?.isConnected) button.disabled = false; }
  }
  document.addEventListener('click', event => {
    const button = event.target.closest?.('[data-live-action]');
    if (!button || !bridge || button.disabled) return;
    event.preventDefault();
    if (!bridge.canMutate() && !['player-close', 'video-mic', 'video-cam', 'request-focus', 'deadline-ics'].includes(button.dataset.liveAction)) { bridge.notify('Connectez-vous pour utiliser cette action.', true); return; }
    button.disabled = true;
    act(button.dataset.liveAction, button).catch(error => { bridge.notify(error.message, true); }).finally(() => { if (button.isConnected) button.disabled = false; });
  });
  // Enter sends a chat message; Shift+Enter starts a new line (on a phone, Enter stays a new line, the button sends).
  document.addEventListener('keydown', event => {
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || !window.matchMedia('(pointer: fine)').matches) return;
    const field = event.target;
    if (!(field instanceof HTMLTextAreaElement) || field.id !== 'live-chat-body') return;
    event.preventDefault();
    field.form?.requestSubmit();
  });
  document.addEventListener('submit', event => {
    const form = event.target.closest?.('form[data-live-form]');
    if (!form || !bridge) return;
    event.preventDefault();
    void submit(form.dataset.liveForm, form);
  });

  window.BALive = Object.freeze({
    init(next) { bridge = next; },
    afterRender,
    reset() { feedLink = null; canliiResult = null; requests.data = null; deadlines.data = null; deadlines.week = null; work.tried = null; intakes.counts = null; cache.overview = null; cache.link = null; cache.team = null; for (const t of timers.values()) clearTimeout(t); timers.clear(); if (room.id) videoCleanup(); },
    status: () => cache.overview,
    intakeCount: () => (intakes.counts ? String(intakes.counts.received ?? 0) : null),
    deadlineWeek: () => (deadlines.week ? String(deadlines.week.deadlines.length) : null),
    workExtras,
    inRoom: () => Boolean(room.id),
    supportCompose() { support.compose = true; repaint('support'); },
  });
})();
