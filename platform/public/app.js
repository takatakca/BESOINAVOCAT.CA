'use strict';

(() => {
  const MAX_FILE_BYTES = 64 * 1024 * 1024;
  const SOURCE_LABELS = { original: 'Pièce source ou copie', declaration: 'Déclaration', analyse: 'Analyse', ocr: 'Extraction ou transcription' };
  // Order follows the cockpit navigation (swipe on mobile follows it too).
  const VIEW_LABELS = { home: 'Accueil', cases: 'Dossiers', timeline: 'Chronologie', documents: 'Pièces et sources', clients: 'Clients', integrations: 'Intégrations', settings: 'Réglages', search: 'Recherche', messages: 'Échanges', communications: 'Rendez-vous', usage: 'Usages', time: 'Suivi du temps', live: 'Appels et vidéo', journal: 'Journal et actes', equipe: 'Équipe' };
  const PATHS = {
    folder: '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v10H3z"/>',
    document: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v5h4M9 12h6M9 16h6"/>',
    message: '<path d="M4 4h16v12H9l-5 4z"/><path d="M8 8h8M8 12h5"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M7 14h3M14 14h3M7 17h3"/>',
    video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 6-3v10l-6-3"/>',
    layers: '<path d="m12 3 10 5-10 5L2 8zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
    logout: '<path d="M10 4H4v16h6M9 12h12m-4-4 4 4-4 4"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7v.1"/>',
    search: '<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    arrow: '<path d="M4 12h15m-6-6 6 6-6 6"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    lock: '<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/>',
    spark: '<path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5z"/>',
    phone: '<path d="m7 3-4 2c0 9 7 16 16 16l2-4-5-3-2 3a14 14 0 0 1-7-7l3-2z"/>',
    credit: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M7 15h3"/>',
    upload: '<path d="M12 16V3m-5 5 5-5 5 5M4 15v6h16v-6"/>',
    download: '<path d="M12 3v13m-5-5 5 5 5-5M4 17v4h16v-4"/>',
    close: '<path d="m6 6 12 12M6 18 18 6"/>',
    send: '<path d="m3 3 19 9-19 9 4-9zm4 9h15"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    link: '<path d="m9 15 6-6M8 16l-2 2a3 3 0 0 1-4-4l5-5a3 3 0 0 1 4 0m2 6a3 3 0 0 0 4 0l5-5a3 3 0 0 0-4-4l-2 2"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    table: '<rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><path d="M3.5 9.5h17M3.5 14.5h17M9.5 4.5v15"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
    third: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M14 4v16"/>',
    corner: '<rect x="3" y="4" width="18" height="16" rx="2"/><rect x="12" y="12" width="6" height="5" rx="1"/>',
    pen: '<path d="m4 20 4-1L19 8l-3-3L5 16z"/><path d="m14 7 3 3"/>',
    highlighter: '<path d="m9 14-4 5h6l2-2"/><path d="m8 12 8-8 4 4-8 8z"/>',
    eraser: '<path d="M9 20h11"/><path d="m5 15 9-9 5 5-8 8H9z"/>',
    line: '<path d="M5 19 19 5"/>',
    arrowTool: '<path d="M5 19 19 5M10 5h9v9"/>',
    rect: '<rect x="4" y="6" width="16" height="12" rx="1"/>',
    text: '<path d="M5 7V5h14v2M12 5v14M9 19h6"/>',
    marker: '<rect x="5" y="3" width="14" height="13" rx="2"/><path d="M12 16v5M11 7h1v5"/>',
    mask: '<rect x="4" y="4" width="16" height="16" rx="1"/><path d="M4 9.3h16M4 14.7h16M9.3 4v16M14.7 4v16"/>',
    crop: '<path d="M6 2v14a2 2 0 0 0 2 2h14M2 6h14a2 2 0 0 1 2 2v14"/>',
    rotate: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h11a5 5 0 0 1 0 10h-3"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9a5 5 0 0 0 0 10h3"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m21 16-5-5-9 9"/><path d="M8.5 9.5h.01"/>',
    edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 20h7"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    record: '<rect x="7" y="7" width="10" height="10" rx="5"/>',
    stop: '<rect x="6" y="6" width="12" height="12" rx="1"/>',
    play: '<path d="M8 5v14l11-7z"/>',
    slides: '<rect x="3" y="4" width="18" height="12" rx="1"/><path d="M12 16v4M8 20h8"/>',
    listBullet: '<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>',
    listNumber: '<path d="M10 6h10M10 12h10M10 18h10M4 5h1v4M4 15h2l-2 3h2"/>',
    home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10M10 20v-5h4v5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a6 6 0 0 1 3.5 6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/>',
    inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6z"/>',
    activity: '<path d="M3 12h4l3-8 4 16 3-8h4"/>',
    team: '<circle cx="7" cy="9" r="2.5"/><circle cx="17" cy="9" r="2.5"/><circle cx="12" cy="7" r="3"/><path d="M2.5 19a4.5 4.5 0 0 1 7-3.7M21.5 19a4.5 4.5 0 0 0-7-3.7M7 20a5 5 0 0 1 10 0"/>',
    academy: '<path d="m2 9 10-5 10 5-10 5z"/><path d="M6 11v5c3 2 9 2 12 0v-5M22 9v6"/>',
    compass: '<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  };
  // 8 décembre 2026 (ordre de Matt, mission « Parcours et conformité ») : la langue de l'accueil suit ?lang=, puis le choix
  // gardé dans ce navigateur, puis la langue du navigateur (français par défaut). Deux préférences locales seulement, sans
  // identifiant ni suivi : la langue choisie, et « déjà inscrit » pour ne plus montrer l'offre d'inscription (politique §9, D-059).
  const PREF_LANG = 'besoinavocat-lang', PREF_MEMBER = 'besoinavocat-inscrit';
  // Les deux préférences passent par prefs.js (D-059), seul script qui touche au stockage du navigateur, avec une liste fermée.
  function prefGet(key) { try { return window.BesoinAvocatPrefs?.get?.(key) ?? null; } catch { return null; } }
  function prefSet(key, value) { try { window.BesoinAvocatPrefs?.set?.(key, value); } catch { /* préférence non gardée */ } }
  function initialFrontLang() {
    const asked = new URLSearchParams(window.location.search).get('lang');
    if (['fr', 'en', 'es'].includes(asked)) return asked;
    const kept = prefGet(PREF_LANG);
    if (['fr', 'en', 'es'].includes(kept)) return kept;
    let wanted = [];
    try { wanted = Array.from(window.navigator?.languages || [window.navigator?.language || '']); } catch { wanted = []; }
    for (const tag of wanted) { const code = String(tag || '').toLowerCase().slice(0, 2); if (['fr', 'en', 'es'].includes(code)) return code; }
    return 'fr';
  }
  const state = {
    demo: new URLSearchParams(window.location.search).get('demo') === '1',
    // /?signup=1 (lien du site public et de la demande guidée) ouvre directement « Créer mon tableau de bord ».
    signupRequested: new URLSearchParams(window.location.search).get('signup') === '1',
    googleReturn: new URLSearchParams(window.location.search).get('google') || '',
    handoff: null, pendingRequest: null, caseDomainFilter: '',
    mode: 'loading', view: 'home', cases: [], selectedId: null, detail: null,
    capabilities: null, health: null, user: null, integrations: null, clients: null, clientsLoading: false, timeline: null, timelineCase: null, timelineLoading: false, timelineFilter: '', cockpitQuery: '', cockpitPanel: null, signupName: '', revealRef: null,
    loginStep: 'email', loginEmail: '', loginNotice: '', frontLang: initialFrontLang(),
    documentCategory: '', onlyUnresolved: false, pageRequest: 0, searchResults: null, searchQuery: '', requestVersion: 0, sessionVersion: 0, caseLoading: false, busy: false,
    searchScope: 'all', searchMode: 'terms', searchMeta: null, searchRequest: 0, searchPending: false,
    dictationLanguage: 'fr-CA', dictationAutoSearch: true, dictationStatus: 'idle', dictationMessage: '',
    docLayout: 'grid', uploads: [],
    // Summary of every accessible dossier (not only the selected one), loaded after the list: id → { summary, at }.
    overview: {}, overviewLoading: false, ready: null, readyAt: 0, readyLoading: false,
  };
  const main = document.getElementById('main-content');
  const dialog = document.getElementById('workspace-dialog');
  let toastTimer;
  let dictationController = null, dictationGeneration = 0;

  function esc(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
  }
  function icon(name) { return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${PATHS[name] || PATHS.document}</svg>`; }
  function fillIcons() { document.querySelectorAll('[data-icon]').forEach((node) => { node.innerHTML = icon(node.dataset.icon); }); }
  function fold(value) { return String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('fr'); }
  function date(value, withTime = false) {
    const parsed = new Date(value);
    if (!value || Number.isNaN(parsed.getTime())) return 'Date non précisée';
    return new Intl.DateTimeFormat('fr-CA', { day: 'numeric', month: 'short', year: 'numeric', ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}) }).format(parsed);
  }
  function bytes(value) {
    if (!Number.isFinite(value)) return 'Taille non précisée';
    return value < 1024 ? `${value} octets` : value < 1024 * 1024 ? `${(value / 1024).toFixed(1)} Ko` : `${(value / (1024 * 1024)).toFixed(1)} Mo`;
  }
  function duration(minutes) {
    const n = Number.isFinite(Number(minutes)) ? Number(minutes) : 0;
    return n < 60 ? `${n} min` : `${Math.floor(n / 60)} h${n % 60 ? ` ${String(n % 60).padStart(2, '0')}` : ''}`;
  }
  function sourceBadge(type) { return `<span class="badge neutral">${esc(SOURCE_LABELS[type] || 'Type à préciser')}</span>`; }
  function reviewBadge(status) {
    return status === 'controle_visuel' ? '<span class="badge teal">Contrôle visuel déclaré</span>' : '<span class="badge warning">À vérifier</span>';
  }
  function metric(label, value, foot, glyph) {
    return `<div class="metric"><div><span class="metric-label">${esc(label)}</span><strong class="metric-value">${esc(value)}</strong><span class="metric-foot">${esc(foot)}</span></div><span class="metric-icon">${icon(glyph)}</span></div>`;
  }
  function notify(message, error = false) {
    const node = document.getElementById('toast');
    node.textContent = message; node.classList.toggle('error', error); node.hidden = false;
    window.clearTimeout(toastTimer); toastTimer = window.setTimeout(() => { node.hidden = true; }, 6500);
  }
  function clearSession() {
    cancelSearchWork();
    state.sessionVersion += 1;
    state.requestVersion += 1;
    state.pageRequest += 1;
    state.caseLoading = false;
    state.mode = 'signedout'; state.user = null; state.cases = []; state.detail = null;
    state.selectedId = null; state.capabilities = null; state.assistant = null; state.integrations = null; state.clients = null; state.clientsLoading = false; state.timeline = null; state.timelineCase = null; state.timelineFilter = ''; state.searchResults = null; state.searchQuery = ''; state.searchMeta = null; state.overview = {}; state.overviewLoading = false;
    state.uploads = []; state.ready = null; state.readyAt = 0; state.readyLoading = false;
    if (dialog.open) dialog.close();
    window.BAWorkspace?.reset();
    window.BALive?.reset();
  }
  async function api(path, options = {}) {
    // Preview never falls through to a real API, including read-only requests.
    if (state.demo) throw new Error('L’aperçu utilise uniquement des données fictives locales.');
    const sessionVersion = state.sessionVersion;
    const method = options.method || 'GET';
    const headers = { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers, ...(!['GET', 'HEAD'].includes(method) ? { 'X-Requested-With': 'XMLHttpRequest' } : {}) };
    const { rateRetried, retried401, retried503, ...fetchOptions } = options;
    const response = await fetch(path, { cache: 'no-store', ...fetchOptions, credentials: 'same-origin', headers });
    if (sessionVersion !== state.sessionVersion) throw new Error('Cette réponse appartient à une session fermée.');
    if (response.status === 401) {
      const authAttempt = path.startsWith('/api/auth/');
      if (!authAttempt && path !== '/api/me' && !retried401 && ['GET', 'HEAD'].includes(method)) {
        // Certification passe 1 (session perdue sur pagination ~13:51 EST) : un 401
        // isolé sur une lecture peut venir d'une réponse périmée ou d'un incident
        // passager, pas d'une session morte. Une seule relance de la même lecture :
        // si elle aboutit, la session est gardée ; si elle répond encore 401, la
        // session est fermée comme avant. Les écritures ne sont jamais relancées
        // toutes seules, ni les tentatives de connexion (le code courriel compte
        // ses essais côté serveur). Le serveur, lui, invalide la session stockée
        // quand le fournisseur la refuse (comportement de sécurité testé,
        // test/browser-session.test.mjs) — ce cas reste une fermeture, pas une erreur.
        // La relance réutilise le même appel réseau : le dépôt n'autorise que api()
        // et /api/health comme appels fetch (test/cockpit.test.mjs).
        return api(path, { ...options, retried401: true });
      }
      if (!authAttempt) { clearSession(); render(); }
      const error = new Error(path === '/api/auth/email/verify' ? 'Code non valide ou expiré. Vérifiez le code reçu pour ce portail.' : authAttempt ? 'Connexion non valide. Vérifiez votre adresse courriel et votre code.' : 'La session a expiré. Reconnectez-vous.');
      error.status = 401;
      throw error;
    }
    // Lot 65 : plafond de requêtes du compte (lot 63). Une lecture refusée est relancée une seule fois après la pause
    // demandée par le serveur (au plus 5 s), sans rien afficher; une écriture n'est jamais relancée toute seule.
    if (response.status === 429 && ['GET', 'HEAD'].includes(method) && !options.rateRetried) {
      const seconds = Math.min(5, Math.max(1, Number(response.headers.get('Retry-After')) || 2));
      await new Promise(done => window.setTimeout(done, seconds * 1000));
      if (sessionVersion !== state.sessionVersion) throw new Error('Cette réponse appartient à une session fermée.');
      return api(path, { ...options, rateRetried: true });
    }
    // Certification passe 1 (dialogue « Inviter un avocat » et Réglages Sécurité,
    // 2026-12-08 ~14:05 EST : « La connexion est momentanément indisponible » alors
    // que l'utilisateur est connecté) : la vérification de session côté serveur peut
    // échouer une fois (incident passager du fournisseur, 503 IDENTITY_UNAVAILABLE).
    // Une lecture en 503 est relancée une seule fois, sans rien afficher ; si elle
    // échoue encore, l'erreur est affichée avec son message — jamais de déconnexion
    // pour une 503. Les écritures ne sont jamais relancées toutes seules.
    if (response.status === 503 && ['GET', 'HEAD'].includes(method) && !options.retried503) {
      return api(path, { ...options, retried503: true });
    }
    if (options.asBlob && response.ok) {
      const blob = await response.blob();
      if (sessionVersion !== state.sessionVersion) throw new Error('La session a été fermée.');
      return blob;
    }
    const payload = await response.json().catch(() => ({}));
    if (sessionVersion !== state.sessionVersion) throw new Error('Cette réponse appartient à une session fermée.');
    if (!response.ok) {
      const error = new Error((payload.error?.message || `La demande n’a pas abouti (${response.status}).`) + (response.status === 402 ? ' Voir « Mon forfait » dans les réglages.' : ''));
      error.status = response.status; error.code = payload.error?.code || null;
      if (typeof payload.error?.link === 'string' && /^https:\/\/(?:[a-z0-9-]+\.)?mimt\.ca\//u.test(payload.error.link)) error.link = payload.error.link;
      throw error;
    }
    return payload;
  }
  async function publicHealth() {
    try {
      const response = await fetch('/api/health', { credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(10000) });
      if (!response.ok) return null;
      return await response.json();
    } catch { return null; }
  }
  function currentCase() { return state.detail?.case || state.cases.find((item) => item.id === state.selectedId) || null; }
  function canApprove() { return canMutate() && ['owner', 'lawyer'].includes(currentCase()?.role); }
  // Lot 45 : avocat ou responsable, ici ou par son compte avocat. Les détails de configuration du serveur ne s'adressent qu'à eux.
  function isStaff() { return Boolean(state.capabilities?.lawyerSpace?.account) || ['owner', 'lawyer'].includes(currentCase()?.role); }
  // Lot 45 : une personne cliente sans dossier voit d'abord par où commencer, pas le tableau de bord de l'avocat.
  function firstSteps() { return state.mode === 'authenticated' && !state.demo && !state.cases.length && !isStaff(); }
  function firstStepsView() {
    const step = (n, title, text) => `<li class="first-step"><span class="first-step-n mono" aria-hidden="true">${n}</span><div><strong>${title}</strong><p>${text}</p></div></li>`;
    return `<div class="cockpit first-steps"><div class="intro cockpit-intro"><div><span class="eyebrow">BIENVENUE</span><h1>Préparons votre dossier.</h1><p>Votre dossier se prépare ici, à votre rythme. Quand il est prêt, un avocat du bon domaine le voit déjà en ordre et peut l’accepter.</p></div></div><section class="panel cockpit-panel first-steps-panel" aria-labelledby="first-steps-title"><div class="panel-heading"><div><h2 id="first-steps-title">Trois étapes</h2><p>Rien n’est transmis à un avocat avant que vous le décidiez.</p></div></div><div class="panel-body"><ol class="first-steps-list">${step(1, 'Créer votre dossier', 'Un titre, le domaine et quelques phrases sur votre situation.')}${step(2, 'Ajouter vos pièces', 'Photos, lettres, contrats, factures : chacune garde sa provenance.')}${step(3, 'Le déclarer prêt', 'Un avocat du domaine voit un dossier déjà préparé et peut l’accepter. Vous convenez ensuite ensemble du mandat.')}</ol><div class="tile-actions"><button type="button" class="button" data-action="new-case"${canMutate() ? '' : ' disabled'}>${icon('plus')}Créer mon dossier</button><button type="button" class="button subtle" data-action="guide-open">${icon('spark')}Besoin d’aide</button></div></div></section>${readOnlyNote()}</div>`;
  }
  function canMutate() { return state.mode === 'authenticated' && !state.demo && !state.caseLoading && Boolean(state.user?.active); }
  function duplicateIds(doc) { return [...new Set([doc.duplicateOf, ...(doc.sameHashDocumentIds || [])].filter(Boolean))]; }
  function duplicateNote(doc) {
    const ids = duplicateIds(doc);
    return ids.length ? `<small class="table-subtext duplicate-note">Même empreinte que ${ids.length} autre${ids.length > 1 ? 's' : ''} pièce${ids.length > 1 ? 's' : ''} — ne pas additionner.</small>` : '';
  }
  function duplicateDetails(doc) {
    const ids = duplicateIds(doc);
    if (!ids.length) return '';
    return `<div class="full-width"><dt>Pièces de même empreinte</dt><dd>${ids.map((id) => esc(state.detail?.documents.find((item) => item.id === id)?.name || id)).join('<br>')}<small class="table-subtext">Contenu binaire identique. Conserver les provenances sans additionner les doublons.</small></dd></div>`;
  }

  function demoData() {
    const first = { id: 'demo-preparation', title: 'Préparer une première rencontre', reference: 'EXEMPLE 01', createdAt: '2026-10-12T16:00:00Z', role: 'client' };
    const second = { id: 'demo-classement', title: 'Organiser les pièces d’un dossier', reference: 'EXEMPLE 02', createdAt: '2026-10-10T16:00:00Z', role: 'client', unread: { documents: 1, messages: 1, total: 2 } };
    state.cases = [first, second]; state.selectedId = first.id;
    const documents = [
      { id: 'demo-note', name: 'Note de préparation — exemple.txt', mimeType: 'text/plain', sourceType: 'declaration', sourceReference: 'Exemple pédagogique rédigé pour cet aperçu. Aucune personne ni affaire réelle.', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-10-12T16:15:00Z', extractedText: 'DOCUMENT FICTIF — aperçu de l’interface.\n\nCette note illustre la présentation d’une déclaration. Elle ne décrit aucun événement réel.\n\nPour un vrai dossier, préciser les faits personnellement observés, la date et les sources associées. Les questions et les incertitudes doivent rester visibles.' },
      { id: 'demo-chronologie', name: 'Chronologie — exemple.txt', mimeType: 'text/plain', sourceType: 'analyse', sourceReference: 'Exemple pédagogique. Aucune chronologie réelle.', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-10-12T17:00:00Z', extractedText: 'DOCUMENT FICTIF — aperçu de l’interface.\n\nUne chronologie de travail relie chaque événement à une pièce identifiable. Elle distingue ce qui est rapporté, ce qui a été constaté et ce qui reste à confirmer.\n\nAucun événement ni montant réel n’est contenu dans cet exemple.' },
      { id: 'demo-liste', name: 'Liste de pièces — exemple.txt', mimeType: 'text/plain', sourceType: 'analyse', sourceReference: 'Exemple pédagogique sans justificatif réel.', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-10-13T14:00:00Z', extractedText: 'DOCUMENT FICTIF — aperçu de l’interface.\n\nUne liste de pièces permet de relier un nom de fichier, sa provenance et son état de contrôle.\n\nExemples de rubriques : correspondance, facture, photographie, déclaration. Aucun de ces justificatifs n’est fourni ici.' },
    ];
    return {
      'demo-preparation': { case: first, documents, messages: [
        { id: 'demo-message-1', authorSubject: 'Personne cliente — fictive', createdAt: '2026-10-13T14:00:00Z', body: 'Exemple de message : j’ai regroupé mes notes de préparation. Je souhaite distinguer les documents disponibles des pièces encore à obtenir.' },
        { id: 'demo-message-2', authorSubject: 'Professionnel — fictif', createdAt: '2026-10-13T15:30:00Z', body: 'Exemple de réponse : la provenance et les points à vérifier peuvent être suivis dans l’onglet « Pièces et sources ». Cet échange est entièrement fictif.' },
      ], timeEntries: [{ id: 'demo-time-1', description: 'Exemple fictif : classement et lecture préparatoire', minutes: 30, authorSubject: 'Professionnel — fictif', status: 'submitted', createdAt: '2026-10-13T16:00:00Z' }],
      communications: { sessions: [
        { id: 'demo-rdv-1', kind: 'video', title: 'Préparer le premier échange — exemple fictif', scheduledAt: '2026-10-30T14:00:00Z', status: 'scheduled', joinUrl: null, ownTimer: null },
        { id: 'demo-rdv-2', kind: 'phone', title: 'Faire le point sur les pièces — exemple fictif', scheduledAt: '2026-10-13T14:00:00Z', status: 'scheduled', joinUrl: null, ownTimer: { status: 'ended', startedAt: '2026-10-13T14:00:00Z', endedAt: '2026-10-13T14:12:30Z', seconds: 750, rateCentsPerMinute: null } },
      ], hasMore: false, providers: { video: 'external_zoom_link_only', phone: 'not_connected' } },
      people: { 'Personne cliente — fictive': { role: 'client', name: 'Personne cliente — fictive' }, 'Professionnel — fictif': { role: 'lawyer', name: 'Professionnel — fictif' } },
      usage: { entries: [{ id: 'demo-usage-1', sessionId: 'demo-rdv-2', authorSubject: 'Personne cliente — fictive', kind: 'phone', seconds: 750, rateCentsPerMinute: null, estimateCents: null, needsReview: false, createdAt: '2026-10-13T14:12:30Z', status: 'submitted', providerVerified: false, billed: false }], hasMore: false, billingEnabled: false } },
      'demo-classement': { case: second, documents: [], messages: [], timeEntries: [], communications: { sessions: [], hasMore: false }, usage: { entries: [], hasMore: false, billingEnabled: false } },
    };
  }
  let examples = null;

  function header() {
    document.getElementById('current-section').textContent = VIEW_LABELS[state.view];
    const clientOnly = clientOnlyAccount();
    document.querySelectorAll('[data-view]').forEach((button) => {
      if (button.dataset.view === state.view) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current');
      if (button.closest?.('.primary-nav')) button.hidden = clientOnly && LAWYER_ONLY_VIEWS.includes(button.dataset.view);
    });
    document.getElementById('case-count').textContent = state.cases.length || '';
    document.getElementById('demo-banner').hidden = !state.demo;
    const notice = !state.demo && state.mode === 'authenticated' && state.announcement && state.announcement.id !== state.announcementHidden ? state.announcement : null;
    const banner = document.getElementById('announcement-banner');
    if (banner) {
      banner.hidden = !notice;
      banner.dataset.level = notice?.level || '';
      banner.innerHTML = notice ? `${icon(notice.level === 'alerte' ? 'lock' : 'info')}<p><strong>${notice.level === 'alerte' ? 'Alerte de BesoinAvocat' : 'Avis de BesoinAvocat'}</strong>${esc(notice.body)}</p><button type="button" class="text-button" data-action="announcement-hide" aria-label="Masquer cet avis">Masquer</button>` : '';
    }
    document.getElementById('environment-badge').innerHTML = `<span class="status-dot" aria-hidden="true"></span>${state.demo ? 'Aperçu fictif' : state.mode === 'authenticated' ? 'Session active' : 'Portail sécurisé'}`;
    document.getElementById('profile-name').textContent = state.demo ? 'Compte de démonstration' : state.mode === 'authenticated' ? 'Session vérifiée' : 'Espace personnel';
    document.getElementById('profile-state').textContent = state.demo ? 'Lecture seule · données fictives' : state.mode === 'authenticated' ? 'Droits par dossier' : state.health?.loginConfigured ? 'Connexion disponible' : 'Connexion non activée';
    document.getElementById('workspace-subtitle').textContent = state.demo ? 'Aperçu en lecture seule' : 'Préparer. Comprendre. Avancer.';
    document.getElementById('logout-button').hidden = state.mode !== 'authenticated';
    const role = state.demo ? 'Lecture seule · données fictives' : state.mode === 'authenticated' ? (currentCase() ? `${roleLabel(currentCase().role)} · dossier sélectionné` : 'Droits par dossier') : 'Non connecté';
    document.getElementById('user-chip-name').textContent = state.demo ? 'Compte de démonstration' : state.mode === 'authenticated' ? 'Session vérifiée' : 'Espace personnel';
    document.getElementById('user-chip-role').textContent = role;
    document.getElementById('status-lights').innerHTML = statusLights().map(light => `<span class="light" data-tone="${esc(light.tone)}" title="${esc(`${light.label} : ${light.state}`)}"><i aria-hidden="true"></i><span class="light-label">${esc(light.label)}</span><span class="light-state">${esc(light.state)}</span></span>`).join('');
    paintHelpDock();
    scheduleDockAvoid();
    const search = document.getElementById('cockpit-search');
    if (search) search.disabled = !['demo', 'authenticated'].includes(state.mode);
  }
  function intro(eyebrow, title, subtitle, actions = '') {
    return `<div class="intro"><div><span class="eyebrow">${esc(eyebrow)}</span><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>${actions ? `<div class="intro-actions">${actions}</div>` : ''}</div>`;
  }
  function readOnlyNote() {
    return state.demo ? `<div class="callout">${icon('eye')}<p><strong>Aperçu en lecture seule</strong>Les exemples permettent d’explorer l’organisation. Aucun ajout, envoi ou changement n’est possible dans cet aperçu.</p></div>` : '';
  }
  function connections() {
    // These flows deliberately have no actionable controls until complete integrations exist.
    const addons = state.capabilities?.addons?.items;
    if (Array.isArray(addons)) {
      const status = { available_pilot: 'Intégré au portail', connector_pilot: 'Dans Intégrations', external_link_only: 'Lien externe', planned: 'À connecter' };
      const symbol = { internal_chat: 'message', zoom: 'video', phone: 'phone' };
      return `<div class="connection-panel"><h3>Services complémentaires</h3>${addons.map(item => `<div class="integration-row"><span>${icon(symbol[item.id] || 'layers')}${esc(item.label)}</span><span class="badge">${esc(status[item.availability] || 'À vérifier')}</span></div><p class="addon-description">${esc(item.description)}</p>`).join('')}<p class="addon-description">Tarifs des options payantes à définir. Aucun achat ni connexion fournisseur depuis cette liste.</p></div>`;
    }
    return `<div class="connection-panel"><h3>Services complémentaires</h3><div class="integration-row"><span>${icon('credit')}Crédits et paiements</span><span class="badge">À connecter</span></div><div class="integration-row"><span>${icon('phone')}Appels et voix</span><span class="badge">À connecter</span></div></div>`;
  }
  function principles() {
    return `<div class="note-panel"><div class="note-icon">${icon('layers')}</div><h2>Des pièces.<br>Une provenance.</h2><p>Un dossier lisible permet de retrouver le document et de comprendre ce qu’il établit.</p><ol class="principles"><li><span>01</span><span><strong>Garder la source</strong><br>Original, déclaration, analyse ou OCR.</span></li><li><span>02</span><span><strong>Conserver les versions</strong><br>Un doublon n’est pas une nouvelle perte.</span></li><li><span>03</span><span><strong>Rendre les limites visibles</strong><br>Une extraction reste à contrôler.</span></li></ol></div>`;
  }
  // ---------- Lot 13 (30 novembre 2026) : page d'accueil complète, en français et en anglais ----------
  // Demande du propriétaire : tout ce que la plateforme offre doit être visible sur la page d'accueil, avec le logo,
  // le robot guide, les captures, le choix de langue et les mentions, parce que c'est cette page qui vend le projet.
  // Règle : on ne présente que ce qui existe dans le dépôt (inventaire du 30 novembre, docs/INVENTAIRE-OFFRE-2026-11-30.md).
  // « En ligne » = codé et déployé. « En activation » = codé, en attente d'une clé, d'une révision ou d'une entente.
  // « À venir » = pas construit. Aucun chiffre d'usage, aucun avis, aucun nom d'avocat : il n'y en a pas (D-013).
  // Les prix reprennent platform/lib/pricing.mjs (D-046); un test les compare au fichier.
  const FRONT_TEXT = {
    fr: {
      skip: 'Aller au contenu', langLabel: 'Langue', nav: [['#fonctionnalites', 'Fonctionnalités'], ['#fonctionnement', 'Comment ça marche'], ['#avocats', 'Avocats et cabinets'], ['#forfaits-accueil', 'Forfaits']],
      navLogin: 'Se connecter', navDemo: 'Démonstration',
      heroLabel: 'Préparation de dossiers juridiques · Québec',
      h1: 'Votre dossier,<br>prêt pour votre avocat.',
      lead: 'Rassemblez vos documents, vos échanges et vos rendez-vous dans un espace sécurisé. Un avocat du domaine concerné reçoit un dossier complet, l’accepte, puis convient du mandat directement avec vous.',
      cta: 'Créer mon dossier', demo: 'Voir la démonstration',
      facts: ['Gratuit pour commencer', 'Connexion par code courriel ou Google', 'Pièces privées jusqu’à l’acceptation', 'Aucune commission sur les honoraires'],
      screensLabel: 'Le portail, tel qu’il est', screensTitle: 'Un tableau de bord. Un dossier. Tout au même endroit.',
      screensText: 'Pièces, messages, rendez-vous, échéances, temps et intégrations : chaque dossier a son cockpit, sur ordinateur comme sur téléphone.',
      screenWide: 'Le cockpit d’un dossier sur ordinateur (données de démonstration).', screenNarrow: 'La même page sur téléphone.',
      trust: ['Paiement par Stripe : BesoinAvocat ne voit jamais votre carte', 'Journal des actes scellé (empreinte SHA-256)', 'Avis par courriel et notification sans le contenu du dossier', 'Soutien en français et en anglais'],
      guideLabel: 'Votre guide', guideTitle: 'Un guide qui vous accompagne, pas un conseiller.',
      guideText: 'Le robot guide BesoinAvocat vous suit du premier dépôt jusqu’au dossier prêt : visite guidée, étapes, rappels. Il explique le portail, jamais le droit. Le bouton « Besoin d’aide ? », en bas à droite, est là sur chaque page.',
      guideOpen: 'Ouvrir le guide', guideTour: 'Visite guidée après connexion',
      featuresLabel: 'Fonctionnalités', featuresTitle: 'Tout ce que la plateforme comprend.',
      featuresIntro: 'Des écrans réels du portail. L’étiquette indique l’état de chaque fonction.',
      groups: [
        { title: 'Pour la personne qui prépare son dossier', items: [
          ['folder', 'Dossier par domaine de droit', '16 domaines. En préparation, prêt, accepté.', 'live', 'dossiers'],
          ['upload', 'Pièces avec leur provenance', 'Contrats, photos, factures, vidéos : chaque pièce garde sa source.', 'live', 'pieces'],
          ['pen', 'Outils de travail intégrés', 'Word, PowerPoint, tableau d’annotation, message vidéo.', 'live', 'outils'],
          ['search', 'Recherche qui cite ses sources', 'La page et la source, avec dictée au micro.', 'live', 'recherche'],
          ['message', 'Messages, rendez-vous et échéances', 'Tout reste dans le dossier, avec export vers votre agenda.', 'live', 'echanges'],
          ['video', 'Salle vidéo du dossier', 'Un appel vidéo sécurisé, rien à installer.', 'live', ''],
          ['send', 'Avis par courriel et notifications', 'Sur vos appareils, jamais le contenu du dossier.', 'live', ''],
          ['download', 'Paquet pour le tribunal', 'ZIP, bordereau P-1, empreintes SHA-256.', 'live', ''],
        ] },
        { title: 'Pour l’avocat et le cabinet', items: [
          ['check', 'Dossiers prêts à accepter', 'Par domaine. Rien de visible avant l’acceptation.', 'live', 'avocat'],
          ['spark', 'Dossiers prioritaires', 'Premium et Membre en tête de liste.', 'live', ''],
          ['lock', 'Journal scellé et actes PDF', 'Horodaté, scellé SHA-256, exportable.', 'live', ''],
          ['clock', 'Suivi du temps et usages', 'Chronomètre par dossier. Les honoraires restent entre vous.', 'live', 'temps'],
          ['users', 'Annuaire public des cabinets', 'Nom du cabinet et ville, rien d’autre.', 'live', 'annuaire'],
          ['team', 'Groupe Équipe et appels', 'Le premier avocat qui accepte prend l’appel.', 'key', 'equipe'],
        ] },
      ],
      integrationsLabel: 'Intégrations', integrationsTitle: 'Les outils que les cabinets utilisent déjà.',
      integrationsIntro: 'Chaque avocat et chaque cabinet connecte ses propres comptes depuis le portail. Rien n’est partagé sans un écran qui explique d’abord ce qui circule.',
      integrations: [
        ['Stripe', 'Paiement des forfaits', 'live', 'S', 'violet'], ['Avis courriel', 'avis@besoinavocat.ca', 'live', '@', 'wine'],
        ['Google Agenda', 'Rendez-vous du dossier', 'key', 'G', 'blue'], ['Zoom', 'Rencontres vidéo', 'key', 'Z', 'sky'],
        ['Outlook · Microsoft 365', 'Agenda et courriel', 'key', 'O', 'indigo'], ['Clio Manage', 'Dossiers du cabinet', 'key', 'C', 'teal'],
        ['DocuSign', 'Signature électronique', 'key', 'D', 'gold'], ['QuickBooks Online', 'Comptabilité', 'key', 'Q', 'green'],
        ['CanLII', 'Décisions citées', 'key', 'L', 'navy'], ['Téléphonie MIMT', 'Appels au (855) 3-AVOCAT', 'key', 'M', 'wine'],
        ['Lexius', 'Dépôt au tribunal', 'live', 'X', 'navy'], ['Notarius', 'Signature officielle', 'soon', 'N', 'slate'],
      ],
      integrationsNote: 'Un module d’intégration coûte 30 $ une fois, plus un abonnement Intégrations. Les tarifs complets sont sur la page Forfaits.',
      appsLabel: 'Applications', appsTitle: 'Sur ordinateur et sur téléphone.',
      appsText: 'Le portail s’installe comme une application depuis le navigateur, avec mode hors ligne.',
      apps: [['Application web', 'Ordinateur, Android, iPhone', 'live', 'web', 'wine'], ['Google Play', 'Android · en examen', 'key', 'Play', 'green'], ['Amazon Appstore', 'Tablettes Fire · en examen', 'key', 'Fire', 'gold'], ['Microsoft Store', 'Windows · vérification', 'key', 'Win', 'blue'], ['Apps natives v2', 'Android et iPhone · à envoyer', 'soon', 'v2', 'slate']],
      stepsLabel: 'Comment ça marche', stepsTitle: 'Trois étapes. Aucun jargon.',
      steps: [['01', 'Ouvrez votre dossier', 'Votre nom, votre courriel, un code : votre espace de travail est prêt en une minute. Ou continuez avec Google.', 'inscription'], ['02', 'Déposez vos pièces', 'Contrats, lettres, photos, factures, vidéos. Le guide vous indique ce qu’il manque. Quand c’est complet, vous déclarez le dossier prêt.', 'pieces'], ['03', 'Un avocat l’accepte', 'Un avocat du domaine concerné examine le dossier et décide de l’accepter. Vous convenez du mandat ensemble; BesoinAvocat ne choisit pas l’avocat.', 'avocat']],
      plansLabel: 'Forfaits', plansTitle: 'Des prix clairs, affichés d’avance.',
      plansIntro: 'Prix en dollars canadiens, taxes en sus. Les forfaits payants commencent par 14 jours gratuits, puis sont facturés à l’année; le paiement au mois reste possible.',
      plans: [
        ['Découverte', '0 $', 'pour commencer', ['1 dossier, 1 Go', 'PDF, images et notes vocales', 'Messages et rendez-vous', 'Appel vidéo avec l’avocat']],
        ['Membre', '150 $ / an', 'ou 19 $ par mois', ['5 dossiers, 25 Go', 'Vidéos dans les pièces', 'Dossier proposé en priorité', 'Tout Découverte']],
        ['Premium', '390 $ / an', 'ou 49 $ par mois', ['Dossiers illimités, 100 Go', 'Soutien prioritaire', 'Tout Membre']],
      ],
      lawyerPlan: ['Avocats et cabinets', '14 jours gratuits avec carte, puis 3 600 $ par année ou 450 $ par mois.', 'Dossiers prêts à accepter, journal scellé, suivi du temps, intégrations. Aucune commission sur vos honoraires.'],
      plansLink: 'Voir tous les forfaits', lawyerLink: 'Espace avocat',
      firmsLabel: 'Avocats et cabinets', firmsTitle: 'Des dossiers déjà préparés.',
      firmsText: 'Vos clients déposent leurs pièces avant la première rencontre. Vous recevez un dossier organisé, avec ses sources, et vous décidez de l’accepter. Le reste, le mandat et les honoraires, se règle entre vous.',
      faqLabel: 'Questions fréquentes',
      faq: [
        ['BesoinAvocat est-il un cabinet d’avocats ?', 'Non. BesoinAvocat est un outil de préparation. Il ne donne aucun conseil juridique, ne crée aucune relation avocat-client et ne remplace pas un avis juridique. En cas de danger immédiat, composez le 911.'],
        ['Qui voit mon dossier ?', 'Vous seulement, jusqu’à ce que vous le déclariez prêt. Ensuite, les avocats du domaine concerné voient un résumé sans votre identité. L’avocat qui accepte voit alors le dossier complet.'],
        ['Un avocat acceptera-t-il mon dossier ?', 'Aucune garantie qu’un avocat accepte un dossier, ni dans quel délai. BesoinAvocat ne choisit pas l’avocat et ne reçoit rien sur les honoraires.'],
        ['Où sont mes données ?', 'Dans votre compte, protégé par un code à usage unique ou votre compte Google. Vous pouvez demander la suppression de votre compte à tout moment.'],
      ],
      footerLinks: [['/aide', 'Centre d’aide'], ['/forfaits', 'Forfaits'], ['/avocats', 'Annuaire des cabinets'], ['/avocat', 'Espace avocat'], ['/demande', 'Demande guidée'], ['/conditions', 'Conditions'], ['/confidentialite', 'Confidentialité'], ['/suppression-compte', 'Supprimer mon compte']],
      footerSite: 'Site public : besoinavocat.ca',
      legal: 'BesoinAvocat est un outil de préparation, pas un cabinet d’avocats ni un service de conseils juridiques. Aucune garantie qu’un avocat accepte un dossier ni dans quel délai. La démonstration ne contient que des données fictives.',
      states: { live: 'En ligne', key: 'En activation', soon: 'À venir' },
      formNote: '', cardTitleIn: 'Se connecter', cardTitleUp: 'Créer mon compte',
    },
    en: {
      skip: 'Skip to content', langLabel: 'Language', nav: [['#fonctionnalites', 'Features'], ['#fonctionnement', 'How it works'], ['#avocats', 'Lawyers and firms'], ['#forfaits-accueil', 'Plans']],
      navLogin: 'Sign in', navDemo: 'Demo',
      heroLabel: 'Legal case preparation · Quebec',
      h1: 'Your case file,<br>ready for your lawyer.',
      lead: 'Gather your documents, exchanges and appointments in one secure space. A lawyer in the relevant field receives a complete file, accepts it, then agrees on the mandate directly with you.',
      cta: 'Create my file', demo: 'See the demo',
      facts: ['Free to start', 'Sign in by email code or Google', 'Documents stay private until acceptance', 'No commission on legal fees'],
      screensLabel: 'The portal, as it is', screensTitle: 'One dashboard. One file. Everything in one place.',
      screensText: 'Documents, messages, appointments, deadlines, time and integrations: every file has its cockpit, on desktop and on the phone.',
      screenWide: 'A file’s cockpit on desktop (demo data).', screenNarrow: 'The same page on a phone.',
      trust: ['Payments by Stripe: BesoinAvocat never sees your card', 'Sealed record of acts (SHA-256 fingerprint)', 'Email and push notices without any file content', 'Support in French and English'],
      guideLabel: 'Your guide', guideTitle: 'A guide that walks with you, not an advisor.',
      guideText: 'The BesoinAvocat robot guide follows you from the first upload to a ready file: guided tour, steps, reminders. It explains the portal, never the law. The “Besoin d’aide ?” (Need help?) button, bottom right, is on every page.',
      guideOpen: 'Open the guide', guideTour: 'Guided tour after sign-in',
      featuresLabel: 'Features', featuresTitle: 'Everything the platform includes.',
      featuresIntro: 'Real screens of the portal. The label shows each feature’s status.',
      groups: [
        { title: 'For the person preparing a file', items: [
          ['folder', 'A file per area of law', '16 areas. In preparation, ready, accepted.', 'live', 'dossiers'],
          ['upload', 'Documents with their provenance', 'Contracts, photos, invoices, videos: each keeps its source.', 'live', 'pieces'],
          ['pen', 'Built-in work tools', 'Word, PowerPoint, annotation board, video message.', 'live', 'outils'],
          ['search', 'Search that cites its sources', 'The page and the source, with voice dictation.', 'live', 'recherche'],
          ['message', 'Messages, appointments and deadlines', 'Everything stays in the file, with calendar export.', 'live', 'echanges'],
          ['video', 'Video room of the file', 'A secure video call, nothing to install.', 'live', ''],
          ['send', 'Email and push notices', 'On your devices, never the file’s content.', 'live', ''],
          ['download', 'Court package', 'ZIP, exhibit list P-1, SHA-256 fingerprints.', 'live', ''],
        ] },
        { title: 'For the lawyer and the firm', items: [
          ['check', 'Files ready to accept', 'By field. Nothing visible before acceptance.', 'live', 'avocat'],
          ['spark', 'Priority files', 'Premium and Member at the top of the list.', 'live', ''],
          ['lock', 'Sealed record and PDF acts', 'Time-stamped, SHA-256 sealed, exportable.', 'live', ''],
          ['clock', 'Time tracking and usage', 'A timer per file. Fees stay between you.', 'live', 'temps'],
          ['users', 'Public directory of firms', 'Firm name and city, nothing else.', 'live', 'annuaire'],
          ['team', 'Team group and calls', 'The first lawyer to accept takes the call.', 'key', 'equipe'],
        ] },
      ],
      integrationsLabel: 'Integrations', integrationsTitle: 'The tools firms already use.',
      integrationsIntro: 'Each lawyer and firm connects their own accounts from the portal. Nothing is shared without a screen that first explains what flows.',
      integrations: [
        ['Stripe', 'Plan payments', 'live', 'S', 'violet'], ['Email notices', 'avis@besoinavocat.ca', 'live', '@', 'wine'],
        ['Google Calendar', 'File appointments', 'key', 'G', 'blue'], ['Zoom', 'Video meetings', 'key', 'Z', 'sky'],
        ['Outlook · Microsoft 365', 'Calendar and email', 'key', 'O', 'indigo'], ['Clio Manage', 'Firm matters', 'key', 'C', 'teal'],
        ['DocuSign', 'Electronic signature', 'key', 'D', 'gold'], ['QuickBooks Online', 'Accounting', 'key', 'Q', 'green'],
        ['CanLII', 'Cited decisions', 'key', 'L', 'navy'], ['MIMT telephony', 'Calls at (855) 3-AVOCAT', 'key', 'M', 'wine'],
        ['Lexius', 'Court filing', 'live', 'X', 'navy'], ['Notarius', 'Official signature', 'soon', 'N', 'slate'],
      ],
      integrationsNote: 'An integration module costs $30 once, plus an Integrations subscription. Full prices are on the Plans page.',
      appsLabel: 'Apps', appsTitle: 'On desktop and on the phone.',
      appsText: 'The portal installs as an app from the browser, with offline mode.',
      apps: [['Web app', 'Desktop, Android, iPhone', 'live', 'web', 'wine'], ['Google Play', 'Android · under review', 'key', 'Play', 'green'], ['Amazon Appstore', 'Fire tablets · under review', 'key', 'Fire', 'gold'], ['Microsoft Store', 'Windows · verification', 'key', 'Win', 'blue'], ['Native apps v2', 'Android and iPhone · to submit', 'soon', 'v2', 'slate']],
      stepsLabel: 'How it works', stepsTitle: 'Three steps. No jargon.',
      steps: [['01', 'Open your file', 'Your name, your email, a code: your workspace is ready in a minute. Or continue with Google.', 'inscription'], ['02', 'Upload your documents', 'Contracts, letters, photos, invoices, videos. The guide shows what is missing. When complete, you mark the file ready.', 'pieces'], ['03', 'A lawyer accepts it', 'A lawyer in the relevant field reviews the file and decides to accept it. You agree on the mandate together; BesoinAvocat does not pick the lawyer.', 'avocat']],
      plansLabel: 'Plans', plansTitle: 'Clear prices, shown up front.',
      plansIntro: 'Prices in Canadian dollars, taxes extra. Paid plans start with 14 free days, then are billed yearly; monthly payment remains possible.',
      plans: [
        ['Discovery', '$0', 'to start', ['1 file, 1 GB', 'PDF, images and voice notes', 'Messages and appointments', 'Video call with the lawyer']],
        ['Member', '$150 / year', 'or $19 per month', ['5 files, 25 GB', 'Videos among the documents', 'File offered with priority', 'Everything in Discovery']],
        ['Premium', '$390 / year', 'or $49 per month', ['Unlimited files, 100 GB', 'Priority support', 'Everything in Member']],
      ],
      lawyerPlan: ['Lawyers and firms', '14 free days with a card, then $3,600 per year or $450 per month.', 'Files ready to accept, sealed record, time tracking, integrations. No commission on your fees.'],
      plansLink: 'See all plans', lawyerLink: 'Lawyer space',
      firmsLabel: 'Lawyers and firms', firmsTitle: 'Files that arrive prepared.',
      firmsText: 'Your clients upload their documents before the first meeting. You receive an organised file, with its sources, and you decide whether to accept it. The rest, mandate and fees, is settled between you.',
      faqLabel: 'Frequently asked questions',
      faq: [
        ['Is BesoinAvocat a law firm?', 'No. BesoinAvocat is a preparation tool. It gives no legal advice, creates no lawyer-client relationship and does not replace a legal opinion. In immediate danger, call 911.'],
        ['Who sees my file?', 'Only you, until you mark it ready. Then lawyers in the relevant field see a summary without your identity. The lawyer who accepts then sees the full file.'],
        ['Will a lawyer accept my file?', 'There is no guarantee that a lawyer accepts a file, nor how fast. BesoinAvocat does not pick the lawyer and receives nothing on the fees.'],
        ['Where is my data?', 'In your account, protected by a one-time code or your Google account. You can request deletion of your account at any time.'],
      ],
      footerLinks: [['/aide', 'Help centre'], ['/forfaits', 'Plans'], ['/avocats', 'Directory of firms'], ['/avocat', 'Lawyer space'], ['/demande', 'Guided request'], ['/conditions', 'Terms'], ['/privacy', 'Privacy'], ['/suppression-compte', 'Delete my account']],
      footerSite: 'Public site: besoinavocat.ca',
      legal: 'BesoinAvocat is a preparation tool, not a law firm nor a legal advice service. There is no guarantee that a lawyer accepts a file, nor how fast. The demo contains only fictitious data.',
      states: { live: 'Live', key: 'Activating', soon: 'Coming' },
      formNote: '', cardTitleIn: 'Sign in', cardTitleUp: 'Create my account',
    },
    // 7 décembre 2026 : choix de langue FR/EN/ES toujours visible (consigne du propriétaire). Même contenu que l'anglais.
    es: {
      skip: 'Ir al contenido', langLabel: 'Idioma', nav: [['#fonctionnalites', 'Funciones'], ['#fonctionnement', 'Cómo funciona'], ['#avocats', 'Abogados y bufetes'], ['#forfaits-accueil', 'Planes']],
      navLogin: 'Iniciar sesión', navDemo: 'Demostración',
      heroLabel: 'Preparación de expedientes jurídicos · Quebec',
      h1: 'Su expediente,<br>listo para su abogado.',
      lead: 'Reúna sus documentos, sus intercambios y sus citas en un espacio seguro. Un abogado del área correspondiente recibe un expediente completo, lo acepta y luego acuerda el mandato directamente con usted.',
      cta: 'Crear mi expediente', demo: 'Ver la demostración',
      facts: ['Gratis para empezar', 'Acceso con código por correo o con Google', 'Documentos privados hasta la aceptación', 'Sin comisión sobre los honorarios'],
      screensLabel: 'El portal, tal como es', screensTitle: 'Un panel. Un expediente. Todo en un mismo lugar.',
      screensText: 'Documentos, mensajes, citas, plazos, tiempo e integraciones: cada expediente tiene su cabina, en computadora y en teléfono.',
      screenWide: 'La cabina de un expediente en computadora (datos de demostración).', screenNarrow: 'La misma página en un teléfono.',
      trust: ['Pagos con Stripe: BesoinAvocat nunca ve su tarjeta', 'Registro de actos sellado (huella SHA-256)', 'Avisos por correo y notificaciones sin el contenido del expediente', 'Atención en francés y en inglés'],
      guideLabel: 'Su guía', guideTitle: 'Una guía que lo acompaña, no un asesor.',
      guideText: 'El robot guía de BesoinAvocat lo acompaña desde el primer documento hasta el expediente listo: visita guiada, etapas, recordatorios. Explica el portal, nunca el derecho. El botón de ayuda, abajo a la derecha, está en cada página.',
      guideOpen: 'Abrir la guía', guideTour: 'Visita guiada después de iniciar sesión',
      featuresLabel: 'Funciones', featuresTitle: 'Todo lo que incluye la plataforma.',
      featuresIntro: 'Pantallas reales del portal. La etiqueta indica el estado de cada función.',
      groups: [
        { title: 'Para la persona que prepara su expediente', items: [
          ['folder', 'Un expediente por área del derecho', '16 áreas. En preparación, listo, aceptado.', 'live', 'dossiers'],
          ['upload', 'Documentos con su procedencia', 'Contratos, fotos, facturas, videos: cada documento conserva su fuente.', 'live', 'pieces'],
          ['pen', 'Herramientas de trabajo integradas', 'Word, PowerPoint, pizarra de anotaciones, mensaje en video.', 'live', 'outils'],
          ['search', 'Búsqueda que cita sus fuentes', 'La página y la fuente, con dictado por micrófono.', 'live', 'recherche'],
          ['message', 'Mensajes, citas y plazos', 'Todo queda en el expediente, con exportación a su calendario.', 'live', 'echanges'],
          ['video', 'Sala de video del expediente', 'Una videollamada segura, sin nada que instalar.', 'live', ''],
          ['send', 'Avisos por correo y notificaciones', 'En sus dispositivos, nunca el contenido del expediente.', 'live', ''],
          ['download', 'Paquete para el tribunal', 'ZIP, lista de pruebas P-1, huellas SHA-256.', 'live', ''],
        ] },
        { title: 'Para el abogado y el bufete', items: [
          ['check', 'Expedientes listos para aceptar', 'Por área. Nada visible antes de la aceptación.', 'live', 'avocat'],
          ['spark', 'Expedientes prioritarios', 'Premium y Miembro al principio de la lista.', 'live', ''],
          ['lock', 'Registro sellado y actas PDF', 'Con fecha y hora, sellado SHA-256, exportable.', 'live', ''],
          ['clock', 'Control del tiempo y uso', 'Un cronómetro por expediente. Los honorarios quedan entre ustedes.', 'live', 'temps'],
          ['users', 'Directorio público de bufetes', 'Nombre del bufete y ciudad, nada más.', 'live', 'annuaire'],
          ['team', 'Grupo Equipo y llamadas', 'El primer abogado que acepta toma la llamada.', 'key', 'equipe'],
        ] },
      ],
      integrationsLabel: 'Integraciones', integrationsTitle: 'Las herramientas que los bufetes ya usan.',
      integrationsIntro: 'Cada abogado y cada bufete conecta sus propias cuentas desde el portal. Nada se comparte sin una pantalla que explique primero lo que circula.',
      integrations: [
        ['Stripe', 'Pago de los planes', 'live', 'S', 'violet'], ['Avisos por correo', 'avis@besoinavocat.ca', 'live', '@', 'wine'],
        ['Google Calendar', 'Citas del expediente', 'key', 'G', 'blue'], ['Zoom', 'Reuniones por video', 'key', 'Z', 'sky'],
        ['Outlook · Microsoft 365', 'Calendario y correo', 'key', 'O', 'indigo'], ['Clio Manage', 'Asuntos del bufete', 'key', 'C', 'teal'],
        ['DocuSign', 'Firma electrónica', 'key', 'D', 'gold'], ['QuickBooks Online', 'Contabilidad', 'key', 'Q', 'green'],
        ['CanLII', 'Decisiones citadas', 'key', 'L', 'navy'], ['Telefonía MIMT', 'Llamadas al (855) 3-AVOCAT', 'key', 'M', 'wine'],
        ['Lexius', 'Presentación ante el tribunal', 'live', 'X', 'navy'], ['Notarius', 'Firma oficial', 'soon', 'N', 'slate'],
      ],
      integrationsNote: 'Un módulo de integración cuesta 30 $ una sola vez, más una suscripción Integraciones. Los precios completos están en la página de planes.',
      appsLabel: 'Aplicaciones', appsTitle: 'En computadora y en teléfono.',
      appsText: 'El portal se instala como una aplicación desde el navegador, con modo sin conexión.',
      apps: [['Aplicación web', 'Computadora, Android, iPhone', 'live', 'web', 'wine'], ['Google Play', 'Android · en revisión', 'key', 'Play', 'green'], ['Amazon Appstore', 'Tabletas Fire · en revisión', 'key', 'Fire', 'gold'], ['Microsoft Store', 'Windows · verificación', 'key', 'Win', 'blue'], ['Apps nativas v2', 'Android y iPhone · por enviar', 'soon', 'v2', 'slate']],
      stepsLabel: 'Cómo funciona', stepsTitle: 'Tres etapas. Sin jerga.',
      steps: [['01', 'Abra su expediente', 'Su nombre, su correo, un código: su espacio de trabajo está listo en un minuto. O continúe con Google.', 'inscription'], ['02', 'Agregue sus documentos', 'Contratos, cartas, fotos, facturas, videos. La guía le indica lo que falta. Cuando está completo, usted declara el expediente listo.', 'pieces'], ['03', 'Un abogado lo acepta', 'Un abogado del área correspondiente examina el expediente y decide aceptarlo. Ustedes acuerdan el mandato juntos; BesoinAvocat no elige al abogado.', 'avocat']],
      plansLabel: 'Planes', plansTitle: 'Precios claros, mostrados de antemano.',
      plansIntro: 'Precios en dólares canadienses, impuestos aparte. Los planes de pago empiezan con 14 días gratis y luego se facturan por año; el pago mensual sigue siendo posible.',
      plans: [
        ['Descubrimiento', '0 $', 'para empezar', ['1 expediente, 1 GB', 'PDF, imágenes y notas de voz', 'Mensajes y citas', 'Videollamada con el abogado']],
        ['Miembro', '150 $ / año', 'o 19 $ al mes', ['5 expedientes, 25 GB', 'Videos entre los documentos', 'Expediente propuesto con prioridad', 'Todo Descubrimiento']],
        ['Premium', '390 $ / año', 'o 49 $ al mes', ['Expedientes ilimitados, 100 GB', 'Soporte prioritario', 'Todo Miembro']],
      ],
      lawyerPlan: ['Abogados y bufetes', '14 días gratis con tarjeta, luego 3 600 $ por año o 450 $ por mes.', 'Expedientes listos para aceptar, registro sellado, control del tiempo, integraciones. Sin comisión sobre sus honorarios.'],
      plansLink: 'Ver todos los planes', lawyerLink: 'Espacio para abogados',
      firmsLabel: 'Abogados y bufetes', firmsTitle: 'Expedientes que llegan preparados.',
      firmsText: 'Sus clientes agregan sus documentos antes de la primera reunión. Usted recibe un expediente organizado, con sus fuentes, y decide si lo acepta. El resto, el mandato y los honorarios, se acuerda entre ustedes.',
      faqLabel: 'Preguntas frecuentes',
      faq: [
        ['¿BesoinAvocat es un bufete de abogados?', 'No. BesoinAvocat es una herramienta de preparación. No da ningún consejo jurídico, no crea ninguna relación abogado-cliente y no reemplaza una opinión jurídica. En caso de peligro inmediato, llame al 911.'],
        ['¿Quién ve mi expediente?', 'Solo usted, hasta que lo declare listo. Después, los abogados del área correspondiente ven un resumen sin su identidad. El abogado que lo acepta ve entonces el expediente completo.'],
        ['¿Un abogado aceptará mi expediente?', 'No hay garantía de que un abogado acepte un expediente, ni en qué plazo. BesoinAvocat no elige al abogado y no recibe nada de los honorarios.'],
        ['¿Dónde están mis datos?', 'En su cuenta, protegida por un código de un solo uso o por su cuenta de Google. Puede pedir la eliminación de su cuenta en cualquier momento.'],
      ],
      footerLinks: [['/aide', 'Centro de ayuda (en francés)'], ['/forfaits', 'Planes'], ['/avocats', 'Directorio de bufetes'], ['/avocat', 'Espacio para abogados'], ['/demande', 'Solicitud guiada'], ['/conditions', 'Condiciones'], ['/privacidad', 'Privacidad'], ['/suppression-compte', 'Eliminar mi cuenta']],
      footerSite: 'Sitio público: besoinavocat.ca',
      legal: 'BesoinAvocat es una herramienta de preparación, no un bufete de abogados ni un servicio de asesoría jurídica. No hay garantía de que un abogado acepte un expediente, ni en qué plazo. La demostración solo contiene datos ficticios.',
      states: { live: 'En línea', key: 'En activación', soon: 'Próximamente' },
      formNote: '', cardTitleIn: 'Iniciar sesión', cardTitleUp: 'Crear mi cuenta',
    },
  };
  function frontLang() { return ['en', 'es'].includes(state.frontLang) ? state.frontLang : 'fr'; }
  // 7 décembre 2026 : trois langues sur l'accueil (FR, EN, ES). L(fr, en, es) choisit le texte de la langue affichée.
  function L(fr, en, es) { const lang = frontLang(); return lang === 'en' ? en : lang === 'es' ? es : fr; }
  function ft() { return FRONT_TEXT[frontLang()]; }
  // Lot 108 : l'accueil ne montre que ce qui marche (demande du propriétaire, 1er décembre : rien « à venir » ni « en examen »).
  // Une intégration en activation apparaît d'elle-même, « En ligne », dès que le serveur annonce son accès développeur.
  const FRONT_PROVIDER = { 'Google Agenda': 'google', 'Google Calendar': 'google', DocuSign: 'docusign', Zoom: 'zoom', 'Outlook · Microsoft 365': 'microsoft365', 'Clio Manage': 'clio', 'QuickBooks Online': 'quickbooks' };
  // La ligne publique (855) 3-AVOCAT : ses deux cartes reviennent seulement quand /api/health annonce publicLine
  // (clé MIMT, numéro public valide, équipe, et groupe accepté par MIMT sur ce numéro). Les textos ne sont pas annoncés.
  const FRONT_PUBLIC_LINE = new Set(['Téléphonie MIMT', 'MIMT telephony']);
  function frontPublicLine() { return state.health?.publicLine === true; }
  function frontLive(items) { return items.map(item => item[2] === 'key' && (state.health?.connectors?.[FRONT_PROVIDER[item[0]]] === true || (FRONT_PUBLIC_LINE.has(item[0]) && frontPublicLine())) ? [item[0], item[1], 'live', ...item.slice(3)] : item).filter(item => item[2] === 'live'); }
  function frontState(tone, text) { return `<span class="front-state ${esc(tone)}">${esc(text || ft().states[tone] || '')}</span>`; }
  function signedOut() {
    const T = ft(), lang = frontLang();
    const login = state.health?.loginConfigured === true;
    // Lawyer sign-up (14-day trial; card asked at signup since D-046) is a separate space; the link appears only once the server announces it.
    const space = state.health?.lawyerSpace, trialDays = Number(space?.trialDays) || 0;
    const lawyerUrl = space?.url && /^(\.\/|\/)[A-Za-z0-9/_-]*$/u.test(space.url) ? space.url : '';
    const lawyer = lawyerUrl ? `<p class="login-lawyer">${L('Vous êtes avocat ?', 'Are you a lawyer?', '¿Es usted abogado?')} <a href="${esc(lawyerUrl)}">${L('Créer mon compte', 'Create my account', 'Crear mi cuenta')}${trialDays ? ` (${trialDays} ${L('jours gratuits', 'free days', 'días gratis')})` : ''}</a></p>` : '';
    const emailCode = login && state.health?.emailCodeConfigured === true;
    // Création du tableau de bord d'une personne (D-036) : annoncée par le serveur seulement quand le code courriel marche.
    // « Continuer avec Google » : annoncé par le serveur (googleSignIn); même consentement que l'inscription par code.
    const google = login && state.health?.googleSignIn === true;
    const signupOpen = (emailCode || google) && state.health?.clientSignup === true;
    const googleButton = (mode, label) => `<button class="button google" type="button" data-action="google-signin" data-mode="${mode}"${disabled}><span class="google-mark" aria-hidden="true">G</span>${state.busy ? L('Ouverture de Google…', 'Opening Google…', 'Abriendo Google…') : label}</button>`;
    const unavailable = state.health === null;
    const disabled = state.busy ? ' disabled' : '';
    const emailField = `<label for="login-email">${L('Votre adresse courriel', 'Your email address', 'Su correo electrónico')}</label><input id="login-email" name="email" type="email" autocomplete="username" maxlength="320" value="${esc(state.loginEmail)}" required${disabled}>`;
    const notice = state.loginNotice ? `<p class="auth-notice" role="status">${esc(state.loginNotice)}</p>` : '';
    const switchButton = (mode, label) => `<button class="button subtle" type="button" data-action="login-mode" data-mode="${mode}"${disabled}>${label}</button>`;
    const signupSteps = (current) => `<ol class="auth-steps" aria-label="${L('Étapes de l’inscription', 'Sign-up steps', 'Pasos de la inscripción')}">${[L('Vos coordonnées', 'Your details', 'Sus datos'), L('Le code reçu', 'The code', 'El código'), L('Votre dossier', 'Your file', 'Su expediente')].map((label, index) => `<li${index === current ? ' aria-current="step"' : ''}${index < current ? ' class="done"' : ''}><span>${index + 1}</span>${label}</li>`).join('')}</ol>`;
    let loginForm;
    if (signupOpen && state.loginStep === 'signup-code') {
      loginForm = `${signupSteps(1)}${notice}<p>${L('Adresse utilisée :', 'Address used:', 'Dirección utilizada:')} <strong>${esc(state.loginEmail)}</strong></p><form id="client-signup-verify-form" class="auth-form"><label for="signup-code">${L('Code reçu par courriel', 'Code received by email', 'Código recibido por correo')}</label><input id="signup-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" minlength="6" maxlength="10" aria-describedby="signup-code-help" required${disabled}><small id="signup-code-help">${L('Collez ou tapez le code tel quel, les espaces sont retirés. Il arrive en général en moins d’une minute.', 'Paste or type the code as is; spaces are removed. It usually arrives within a minute.', 'Pegue o escriba el código tal cual; los espacios se eliminan. Suele llegar en menos de un minuto.')}</small><button class="button" type="submit"${disabled}>${state.busy ? L('Vérification en cours…', 'Checking…', 'Verificando…') : L('Ouvrir mon tableau de bord', 'Open my dashboard', 'Abrir mi panel')} ${icon('arrow')}</button></form>${switchButton('signup', L('Pas reçu ? Renvoyer le code ou changer d’adresse', 'Not received? Resend the code or change the address', '¿No lo recibió? Reenviar el código o cambiar la dirección'))}`;
    } else if (signupOpen && state.loginStep === 'signup') {
      const carried = state.handoff ? `<p class="auth-carried">${icon('check')}<span>${L('Votre demande', 'Your request', 'Su solicitud')}${state.handoff.domain ? ` (${esc((caseDomains().find(d => d.id === state.handoff.domain)?.label || DOMAIN_NAMES[state.handoff.domain] || '').toLowerCase())})` : ''} ${L('est prête : elle deviendra votre premier dossier, sans rien ressaisir.', 'is ready: it will become your first file, nothing to retype.', 'está lista: será su primer expediente, sin volver a escribir nada.')}</span></p>` : '';
      loginForm = `${signupSteps(0)}${notice}${carried}<form id="client-signup-form" class="auth-form"><label for="signup-name">${L('Votre nom', 'Your name', 'Su nombre')}</label><input id="signup-name" name="name" type="text" autocomplete="name" maxlength="160" value="${esc(state.signupName)}" required${disabled}><label for="login-email">${L('Votre adresse courriel', 'Your email address', 'Su correo electrónico')}</label><input id="login-email" name="email" type="email" autocomplete="email" maxlength="320" value="${esc(state.loginEmail)}" required${disabled}><label class="auth-consent"><input type="checkbox" name="consent" required${disabled}><span>${L('J’ai compris : BesoinAvocat m’aide à préparer mon dossier, ce n’est pas un cabinet d’avocats. Aucun avocat ne le voit avant que je le déclare prêt.', 'I understand: BesoinAvocat helps me prepare my file; it is not a law firm. No lawyer sees it before I declare it ready.', 'Entiendo: BesoinAvocat me ayuda a preparar mi expediente; no es un bufete de abogados. Ningún abogado lo ve antes de que yo lo declare listo.')}</span></label><p class="auth-purpose">${L('Votre nom et votre courriel servent seulement à créer votre compte et à vous envoyer votre code.', 'Your name and email are used only to create your account and send you your code.', 'Su nombre y su correo solo sirven para crear su cuenta y enviarle su código.')} <a href="${frontLang() === 'en' ? '/privacy' : frontLang() === 'es' ? '/privacidad' : '/confidentialite'}">${L('Politique de confidentialité', 'Privacy policy', 'Política de privacidad')}</a> · <a href="/conditions">${L('Conditions', 'Terms (in French)', 'Condiciones (en francés)')}</a></p>${google ? `${googleButton('signup', L('Continuer avec Google', 'Continue with Google', 'Continuar con Google'))}${emailCode ? `<p class="auth-or"><span>${L('ou recevez un code par courriel', 'or get a code by email', 'o reciba un código por correo')}</span></p>` : ''}` : ''}${emailCode ? `<button class="button${google ? ' secondary' : ''}" type="submit"${disabled}>${state.busy ? L('Envoi du code…', 'Sending the code…', 'Enviando el código…') : L('Créer mon tableau de bord', 'Create my dashboard', 'Crear mi panel')} ${icon('arrow')}</button>` : ''}</form><small>${google ? L('Aucun mot de passe : Google confirme votre adresse, ou un code à usage unique vous est envoyé par courriel.', 'No password: Google confirms your address, or a one-time code is sent to you by email.', 'Sin contraseña: Google confirma su dirección, o se le envía un código de un solo uso por correo.') : L('Aucun mot de passe : un code à usage unique vous est envoyé par courriel.', 'No password: a one-time code is sent to you by email.', 'Sin contraseña: se le envía un código de un solo uso por correo.')}</small>${switchButton('email', L('J’ai déjà un compte', 'I already have an account', 'Ya tengo una cuenta'))}`;
    } else if (emailCode && state.loginStep === 'code') {
      loginForm = `${notice}<p>${L('Adresse utilisée :', 'Address used:', 'Dirección utilizada:')} <strong>${esc(state.loginEmail)}</strong></p><form id="email-code-verify-form" class="auth-form"><label for="login-code">${L('Code reçu par courriel pour ce portail', 'Code received by email for this portal', 'Código recibido por correo para este portal')}</label><input id="login-code" name="code" type="text" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6,10}" minlength="6" maxlength="10" aria-describedby="login-code-help" required${disabled}><small id="login-code-help">${L('Saisissez les 6 à 10 chiffres, y compris les zéros au début. Utilisez le code demandé sur cette page.', 'Enter the 6 to 10 digits, including leading zeros. Use the code requested on this page.', 'Escriba los 6 a 10 dígitos, incluidos los ceros iniciales. Use el código pedido en esta página.')}</small><button class="button" type="submit"${disabled}>${state.busy ? L('Vérification en cours…', 'Checking…', 'Verificando…') : L('Vérifier le code', 'Check the code', 'Verificar el código')} ${icon('arrow')}</button></form>${switchButton('email', L('Modifier l’adresse ou demander un autre code', 'Change the address or request another code', 'Cambiar la dirección o pedir otro código'))}`;
    } else if (!emailCode || state.loginStep === 'password') {
      loginForm = `${notice}<form id="login-form" class="auth-form">${emailField}<label for="login-password">${L('Mot de passe existant, si vous en avez un', 'Existing password, if you have one', 'Contraseña existente, si tiene una')}</label><input id="login-password" name="password" type="password" autocomplete="current-password" maxlength="2048" required${disabled}><button class="button" type="submit"${disabled}>${state.busy ? L('Connexion en cours…', 'Signing in…', 'Iniciando sesión…') : L('Se connecter avec le mot de passe', 'Sign in with the password', 'Iniciar sesión con la contraseña')} ${icon('arrow')}</button></form>${emailCode ? switchButton('email', L('Recevoir plutôt un code par courriel', 'Get a code by email instead', 'Recibir mejor un código por correo')) : `<p>${L('La connexion par code courriel est en préparation.', 'Sign-in by email code is being prepared.', 'El acceso por código de correo está en preparación.')}</p>`}`;
    } else {
      loginForm = `${notice}${google ? `${googleButton('login', L('Se connecter avec Google', 'Sign in with Google', 'Iniciar sesión con Google'))}<p class="auth-or"><span>${L('ou', 'or', 'o')}</span></p>` : ''}<form id="email-code-request-form" class="auth-form">${emailField}<button class="button" type="submit"${disabled}>${state.busy ? L('Demande en cours…', 'Requesting…', 'Solicitando…') : L('Envoyer un code par courriel', 'Send me a code by email', 'Enviarme un código por correo')} ${icon('arrow')}</button></form>${switchButton('password', L('Utiliser un mot de passe existant', 'Use an existing password', 'Usar una contraseña existente'))}${signupOpen ? switchButton('signup', L('Pas encore de compte ? Créer mon tableau de bord', 'No account yet? Create my dashboard', '¿Aún no tiene cuenta? Crear mi panel')) : ''}`;
    }
    const signingUp = signupOpen && ['signup', 'signup-code'].includes(state.loginStep);
    // Même parcours de connexion et d'inscription qu'avant (lot 12); la page autour change.
    const primary = signupOpen && !signingUp ? `<button class="button" type="button" data-action="login-mode" data-mode="signup"${disabled}>${T.cta} ${icon('arrow')}</button>` : '';
    const cardTitle = signingUp ? T.cardTitleUp : T.cardTitleIn;
    const cardText = signingUp ? L('Votre nom, votre courriel, un code. Votre dossier s’ouvre tout de suite.', 'Your name, your email, a code. Your file opens right away.', 'Su nombre, su correo, un código. Su expediente se abre enseguida.') : unavailable ? L('Le service du portail n’est pas joignable pour le moment. La démonstration reste accessible.', 'The portal service cannot be reached right now. The demo remains available.', 'El servicio del portal no está disponible por el momento. La demostración sigue accesible.') : login ? L('Un code vous est envoyé par courriel. Aucun mot de passe à retenir.', 'A code is sent to you by email. No password to remember.', 'Se le envía un código por correo. Ninguna contraseña que recordar.') : L('La connexion sera ouverte avec votre compte BesoinAvocat.', 'Sign-in will open with your BesoinAvocat account.', 'El acceso se abrirá con su cuenta BesoinAvocat.');
    const cardNote = signingUp ? L('Vos pièces ne sont visibles que de vous, puis de l’avocat qui accepte votre dossier.', 'Your documents are visible only to you, then to the lawyer who accepts your file.', 'Sus documentos solo los ve usted, y luego el abogado que acepte su expediente.') : login ? L('Compte existant seulement. Les droits d’accès sont accordés dossier par dossier.', 'Existing accounts only. Access is granted file by file.', 'Solo cuentas existentes. El acceso se concede expediente por expediente.') : L('Aucun mot de passe à transmettre tant que la connexion n’est pas activée.', 'No password to send while sign-in is not activated.', 'Ninguna contraseña que enviar mientras el acceso no esté activado.');
    const firmLink = lawyerUrl ? `<a class="button light" href="${esc(lawyerUrl)}">${L('Espace avocat', 'Lawyer space', 'Espacio para abogados')}${trialDays ? ` · ${trialDays} ${L('jours gratuits', 'free days', 'días gratis')}` : ''} ${icon('arrow')}</a>` : '';
    const langButton = (code, label) => `<button type="button" class="front-lang" data-action="front-lang" data-lang="${code}" aria-pressed="${lang === code ? 'true' : 'false'}" lang="${code}">${label}</button>`;
    const nav = `<header class="front-nav" aria-label="${esc(L('Navigation du portail', 'Portal navigation', 'Navegación del portal'))}"><a class="front-logo" href="/" aria-label="BesoinAvocat"><img src="/brand/besoinavocat-logo.png" width="190" height="34" alt="BesoinAvocat"></a><nav class="front-links" aria-label="${esc(L('Sections de la page', 'Sections', 'Secciones'))}">${T.nav.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}</nav><div class="front-nav-actions"><div class="front-langs" role="group" aria-label="${esc(T.langLabel)}">${langButton('fr', 'FR')}${langButton('en', 'EN')}${langButton('es', 'ES')}</div><button type="button" class="button subtle small" data-action="front-login">${esc(T.navLogin)}</button></div></header>`;
    const hero = `<section class="front-hero" id="accueil"><div class="front-copy"><span class="front-label">${esc(T.heroLabel)}</span><h1>${T.h1}</h1><p class="front-lead">${esc(T.lead)}</p><div class="front-actions">${primary}<a class="button ${signupOpen ? 'subtle' : 'light'}" href="?demo=1">${esc(T.demo)} ${icon('arrow')}</a></div><ul class="front-facts">${T.facts.filter((_, i) => i !== 0 || signupOpen).map(f => `<li>${esc(f)}</li>`).join('')}</ul></div><section class="panel login-card" aria-labelledby="login-title"><h2 id="login-title">${esc(cardTitle)}</h2><p>${cardText}</p>${T.formNote ? `<p class="front-form-note">${esc(T.formNote)}</p>` : ''}${login ? loginForm : `<button class="button" type="button" disabled>${L('Connexion à configurer', 'Sign-in to be configured', 'Acceso por configurar')} ${icon('lock')}</button>`}<small>${cardNote}</small><div class="login-foot">${lawyer}<p>${L('Un outil de préparation : les analyses et les décisions juridiques restent à valider avec votre avocat.', 'A preparation tool: legal analyses and decisions remain to be confirmed with your lawyer.', 'Una herramienta de preparación: los análisis y las decisiones jurídicas deben validarse con su abogado.')}</p></div></section></section>`;
    const screens = `<section class="front-screens" aria-labelledby="front-screens-title"><div class="front-section-head"><span class="front-label">${esc(T.screensLabel)}</span><h2 id="front-screens-title">${esc(T.screensTitle)}</h2><p>${esc(T.screensText)}</p></div><div class="front-devices"><figure class="front-laptop"><div class="front-browser"><span></span><span></span><span></span><i>portail.besoinavocat.ca</i></div><img src="/screenshots/wide-accueil.png" width="1440" height="900" alt="${esc(T.screenWide)}"><figcaption>${esc(T.screenWide)}</figcaption></figure><figure class="front-phone"><div class="front-phone-frame"><img src="/screenshots/narrow-accueil.png" width="1082" height="2402" alt="${esc(T.screenNarrow)}" loading="lazy"></div><figcaption>${esc(T.screenNarrow)}</figcaption></figure></div><ul class="front-trust" aria-label="${L('Engagements', 'Commitments', 'Compromisos')}">${T.trust.map(t => `<li>${icon('check')}<span>${esc(t)}</span></li>`).join('')}</ul></section>`;
    const guide = `<section class="front-guide" id="guide-accueil" aria-labelledby="front-guide-title"><div class="front-guide-robot">${guideRobot('large')}</div><div><span class="front-label">${esc(T.guideLabel)}</span><h2 id="front-guide-title">${esc(T.guideTitle)}</h2><p class="front-guide-quote">${esc(GUIDE_TEXT)}</p><p>${esc(T.guideText)}</p><div class="front-actions"><button type="button" class="button" data-action="guide-open">${esc(T.guideOpen)} ${icon('spark')}</button><span class="front-guide-note">${icon('compass')}${esc(T.guideTour)}</span></div><p class="front-fine">${esc(GUIDE_DISCLAIMER)}</p></div></section>`;
    const features = `<section class="front-features" id="fonctionnalites" aria-labelledby="front-features-title"><div class="front-section-head"><span class="front-label">${esc(T.featuresLabel)}</span><h2 id="front-features-title">${esc(T.featuresTitle)}</h2><p>${esc(T.featuresIntro)}</p></div>${T.groups.map(group => ({ ...group, items: group.items.map(item => (item[4] === 'equipe' && item[3] === 'key' && frontPublicLine() ? [item[0], item[1], item[2], 'live', ...item.slice(4)] : item)).filter(item => item[3] === 'live') })).map(group => `<h3 class="front-group-title">${esc(group.title)}</h3><ul class="front-grid${group.items.length % 4 && group.items.length % 3 === 0 ? ' three' : ''}">${group.items.map(([glyph, label, text, tone, image]) => `<li class="front-card">${image ? `<img class="front-card-shot" src="/screenshots/front/${image}.png" width="1440" height="900" alt="" loading="lazy">` : `<span class="front-card-art ${esc(tone)}">${icon(glyph)}</span>`}<div class="front-card-body"><div class="front-card-head"><strong>${esc(label)}</strong>${frontState(tone)}</div><p>${esc(text)}</p></div></li>`).join('')}</ul>`).join('')}</section>`;
    const integrations = `<section class="front-integrations" id="integrations-accueil" aria-labelledby="front-integrations-title"><div class="front-section-head"><span class="front-label">${esc(T.integrationsLabel)}</span><h2 id="front-integrations-title">${esc(T.integrationsTitle)}</h2><p>${esc(T.integrationsIntro)}</p></div><ul class="front-logos">${frontLive(T.integrations).map(([label, text, tone, mark, hue]) => `<li class="front-logo"><span class="front-mono ${esc(hue)}" aria-hidden="true">${esc(mark)}</span><div><div class="front-logo-head"><strong>${esc(label)}</strong>${frontState(tone)}</div><small>${esc(text)}</small></div></li>`).join('')}</ul><p class="front-fine">${esc(T.integrationsNote)}</p></section>`;
    const apps = `<section class="front-apps" id="applications" aria-labelledby="front-apps-title"><div><span class="front-label">${esc(T.appsLabel)}</span><h2 id="front-apps-title">${esc(T.appsTitle)}</h2><p>${esc(T.appsText)}</p><ul class="front-app-list">${frontLive(T.apps).map(([label, text, tone, mark, hue]) => `<li class="front-logo"><span class="front-mono ${esc(hue)}" aria-hidden="true">${esc(mark)}</span><div><div class="front-logo-head"><strong>${esc(label)}</strong>${frontState(tone)}</div><small>${esc(text)}</small></div></li>`).join('')}</ul></div><figure class="front-phone small"><div class="front-phone-frame"><img src="/screenshots/narrow-demande.png" width="1082" height="2402" alt="${L('La demande guidée sur téléphone', 'The guided request on a phone', 'La solicitud guiada en un teléfono')}"></div></figure></section>`;
    const steps = `<section class="front-steps" id="fonctionnement" aria-label="${esc(T.stepsLabel)}"><div class="front-section-head"><span class="front-label">${esc(T.stepsLabel)}</span><h2>${esc(T.stepsTitle)}</h2></div><ol class="front-step-grid">${T.steps.map(([n, title, text, image]) => `<li class="front-step"><div class="front-step-shot"><img class="front-card-shot" src="/screenshots/front/${image}.png" width="1440" height="900" alt="" loading="lazy"><span class="front-step-number">${n}</span></div><div class="front-card-body"><h3>${esc(title)}</h3><p>${esc(text)}</p></div></li>`).join('')}</ol></section>`;
    const plans = `<section class="front-plans" id="forfaits-accueil" aria-labelledby="front-plans-title"><div class="front-section-head"><span class="front-label">${esc(T.plansLabel)}</span><h2 id="front-plans-title">${esc(T.plansTitle)}</h2><p>${esc(T.plansIntro)}</p></div><ul class="front-plan-grid">${T.plans.map(([name, price, sub, items], index) => `<li class="front-plan${index === 1 ? ' featured' : ''}"><strong>${esc(name)}</strong><span class="front-price">${esc(price)}</span><small>${esc(sub)}</small><ul>${items.map(i => `<li>${icon('check')}${esc(i)}</li>`).join('')}</ul></li>`).join('')}<li class="front-plan lawyer"><strong>${esc(T.lawyerPlan[0])}</strong><span class="front-price small">${esc(T.lawyerPlan[1])}</span><p>${esc(T.lawyerPlan[2])}</p>${lawyerUrl ? `<a class="button light small" href="${esc(lawyerUrl)}">${esc(T.lawyerLink)} ${icon('arrow')}</a>` : ''}</li></ul><p class="front-fine"><a href="/forfaits">${esc(T.plansLink)} ${icon('arrow')}</a></p></section>`;
    const firms = `<section class="front-firms" id="avocats"><div><span class="front-firms-label">${esc(T.firmsLabel)}</span><h2>${esc(T.firmsTitle)}</h2><p>${esc(T.firmsText)}</p></div>${firmLink}</section>`;
    const faq = `<section class="front-faq" id="faq" aria-labelledby="front-faq-title"><h2 id="front-faq-title">${esc(T.faqLabel)}</h2><dl>${T.faq.map(([q, a]) => `<div><dt>${esc(q)}</dt><dd>${esc(a)}</dd></div>`).join('')}</dl></section>`;
    const footer = `<footer class="front-footer"><div class="front-footer-top"><img src="/brand/besoinavocat-logo.png" width="152" height="27" alt="BesoinAvocat" loading="lazy"><nav aria-label="${L('Liens du site', 'Site links', 'Enlaces del sitio')}">${T.footerLinks.map(([href, label]) => `<a href="${href}">${esc(label)}</a>`).join('')}</nav></div><p class="front-legal">${esc(T.legal)}</p><p class="front-legal front-privacy-officer"><a href="${frontLang() === 'en' ? '/privacy' : frontLang() === 'es' ? '/privacidad' : '/confidentialite'}">${esc(L('Loi 25 : la personne responsable de la protection des renseignements personnels est Pierre Lévesque.', 'Quebec Law 25: the person in charge of the protection of personal information is Pierre Lévesque.', 'Ley 25 de Quebec: la persona responsable de la protección de los datos personales es Pierre Lévesque.'))}</a></p><p class="front-footer-site">${esc(T.footerSite)}</p></footer>`;
    return `<div class="front" lang="${lang}">${nav}${hero}${screens}${guide}${features}${integrations}${apps}${steps}${plans}${firms}${faq}${footer}</div>`;
  }
  function noCase() {
    return `${intro('VOTRE ESPACE DE TRAVAIL', VIEW_LABELS[state.view], 'Chaque pièce et chaque échange sont rattachés à un dossier.')}<section class="panel empty-state">${icon('folder')}<h2>Commencez par un dossier.</h2>${state.cases.length ? `<p>Ouvrez un dossier existant ou créez-en un depuis la page Dossiers.</p><button class="button" data-action="go-cases">Voir mes dossiers ${icon('arrow')}</button>` : `<p>Vous n’avez pas encore de dossier. Créez-le en une minute : un titre, le domaine, quelques phrases.</p><button class="button" data-action="new-case"${canMutate() ? '' : ' disabled'}>${icon('plus')}Créer mon dossier</button>`}</section>`;
  }
  function context() {
    const item = currentCase();
    return `<div class="case-context"><div><small>DOSSIER SÉLECTIONNÉ${state.demo ? ' · FICTIF' : ''}</small><strong>${esc(item?.title)}</strong></div><label class="sr-only" for="case-select">Changer de dossier</label><select id="case-select" aria-label="Changer de dossier">${state.cases.map((entry) => `<option value="${esc(entry.id)}"${entry.id === state.selectedId ? ' selected' : ''}>${esc(entry.reference || entry.title)}</option>`).join('')}</select></div>`;
  }
  function quickSearch(scope = 'all') {
    return `<section class="panel quick-search"><div><h2>${scope === 'case' ? 'Chercher dans ce dossier' : 'Retrouver une pièce ou un passage'}</h2><p>${scope === 'case' ? 'Les filtres du registre ci-dessous ne limitent pas cette recherche.' : 'Dans les dossiers auxquels vous avez accès, avec un retour à chaque source.'}</p></div><form id="${scope === 'case' ? 'case-search-form' : 'dashboard-search-form'}" class="search-toolbar"><label class="searchbox">${icon('search')}<input type="search" name="query" maxlength="200" required autocomplete="off" placeholder="Un nom, un numéro de facture, une question…" aria-label="${scope === 'case' ? 'Rechercher dans ce dossier' : 'Rechercher dans tous mes dossiers'}"></label><button class="button" type="submit">Rechercher</button><button class="button secondary" type="button" data-action="open-search" data-scope="${scope}">Options et dictée</button></form></section>`;
  }
  function searchView() {
    const listening = ['starting','listening','stopping'].includes(state.dictationStatus);
    const supported = Boolean(window.BesoinAvocatDictation && (window.SpeechRecognition || window.webkitSpeechRecognition));
    const cases = state.cases.map(item => `<option value="${esc(item.id)}"${item.id === state.selectedId ? ' selected' : ''}>${esc(item.reference ? `${item.reference} — ${item.title}` : item.title)}</option>`).join('');
    return `${intro('RECHERCHE DANS VOS PIÈCES', 'Un passage. Une source vérifiable.', 'Recherche sourcée dans les textes disponibles. L’IA générative reste à connecter.')}<section class="panel"><div class="panel-body search-workspace"><form id="search-form"><label for="document-query" class="search-label">Votre recherche ou votre question</label><div class="search-toolbar"><label class="searchbox" for="document-query">${icon('search')}<input id="document-query" name="query" type="search" required maxlength="200" value="${esc(state.searchQuery)}" placeholder="Ex. retrouver les factures de réparation…" autocomplete="off"></label><button class="button" type="submit"${state.searchPending || listening || state.caseLoading ? ' disabled' : ''}>${state.searchPending ? 'Recherche…' : 'Rechercher'}</button></div><div class="search-options"><label>Périmètre<select id="search-scope" name="scope"${listening || state.caseLoading ? ' disabled' : ''}><option value="all"${state.searchScope === 'all' ? ' selected' : ''}>Tous mes dossiers autorisés</option><option value="case"${state.searchScope === 'case' ? ' selected' : ''}${state.selectedId ? '' : ' disabled'}>Ce dossier</option></select></label>${state.searchScope === 'case' ? `<label>Dossier<select id="search-case"${listening || state.caseLoading ? ' disabled' : ''}>${cases}</select></label>` : ''}<label>Correspondance<select id="search-mode" name="mode"${listening || state.caseLoading ? ' disabled' : ''}><option value="terms"${state.searchMode === 'terms' ? ' selected' : ''}>Tous les mots utiles</option><option value="literal"${state.searchMode === 'literal' ? ' selected' : ''}>Expression exacte</option></select></label></div><div class="dictation-panel"><div class="dictation-controls"><button class="button secondary" id="dictation-control" type="button" data-action="dictate"${supported && !state.caseLoading && !state.searchPending && state.dictationStatus !== 'stopping' ? '' : ' disabled'}>${listening ? 'Terminer la dictée' : 'Dicter la recherche'}</button>${listening ? '<button class="text-button" type="button" data-action="cancel-dictation">Annuler la dictée</button>' : ''}<label>Langue de dictée<select id="dictation-language"${listening || state.caseLoading ? ' disabled' : ''}><option value="fr-CA"${state.dictationLanguage === 'fr-CA' ? ' selected' : ''}>Français</option><option value="en-CA"${state.dictationLanguage === 'en-CA' ? ' selected' : ''}>English</option></select></label></div><label class="checkbox-filter"><input id="dictation-auto-search" type="checkbox"${state.dictationAutoSearch ? ' checked' : ''}${listening || state.caseLoading ? ' disabled' : ''}> Rechercher automatiquement à la fin de la dictée</label><p class="table-subtext">Le micro démarre seulement après votre clic. Le navigateur peut transmettre l’audio à son service de reconnaissance externe. Aucun fichier audio n’est enregistré par ce portail. ${supported ? 'Vous pouvez aussi saisir votre recherche au clavier.' : 'Dictée indisponible dans ce navigateur : utilisez le clavier.'}</p><p id="dictation-status" role="status">${esc(state.dictationMessage)}</p></div></form><div id="search-results" aria-live="polite">${searchResults()}</div></div></section>${readOnlyNote()}`;
  }
  function casesView() {
    const docs = state.detail?.documents || [];
    const entries = state.detail?.timeEntries || [];
    const pending = entries.filter((entry) => entry.status === 'submitted').reduce((sum, entry) => sum + entry.minutes, 0);
    // Classement par catégorie (domaine de droit) : un filtre par domaine présent, avec son nombre de dossiers.
    const groups = new Map();
    for (const item of state.cases) { const key = item.profile?.domain || ''; const entry = groups.get(key) || { label: item.profile?.domainLabel || 'Domaine à préciser', count: 0 }; entry.count += 1; groups.set(key, entry); }
    const filter = groups.has(state.caseDomainFilter) ? state.caseDomainFilter : null;
    const shown = filter === null ? state.cases : state.cases.filter(item => (item.profile?.domain || '') === filter);
    const chips = groups.size > 1 || (groups.size === 1 && !groups.has('')) ? `<div class="domain-chips" role="group" aria-label="Classer par domaine de droit"><button type="button" class="domain-chip" data-action="case-domain" data-domain="" aria-pressed="${filter === null}">Tous <span>${state.cases.length}</span></button>${[...groups].sort((a, b) => a[1].label.localeCompare(b[1].label, 'fr')).map(([key, entry]) => `<button type="button" class="domain-chip" data-action="case-domain" data-domain="${esc(key)}" aria-pressed="${filter === key}">${esc(entry.label)} <span>${entry.count}</span></button>`).join('')}</div>` : '';
    const pendingNote = state.pendingRequest ? `<div class="callout pending-request">${icon('folder')}<p><strong>Votre demande vous attend.</strong> Ses réponses sont prêtes à devenir un dossier.</p><button type="button" class="button small" data-action="pending-request">Créer le dossier</button></div>` : '';
    const cards = shown.map((item) => `<article class="case-card${item.id === state.selectedId ? ' selected' : ''}" data-case-filter="${esc(fold(`${item.title} ${item.reference} ${clientOf(item) || ''}`))}"><span class="case-symbol">${icon('folder')}</span><div class="case-card-content"><div class="case-ref">${esc(item.reference || 'Référence à préciser')}${state.demo ? ' · FICTIF' : ''}</div><button class="case-title" data-action="open-case" data-id="${esc(item.id)}">${esc(item.title)}</button><p>${state.demo ? 'Exemple de présentation, sans affaire réelle.' : `${clientOf(item) ? `${esc(clientOf(item))} · ` : ''}Créé le ${esc(date(item.createdAt))}`}</p><div class="case-card-foot"><span class="badge${item.id === state.selectedId ? ' teal' : ' neutral'}">${item.id === state.selectedId ? 'Dossier sélectionné' : 'Dossier de travail'}</span>${item.unread?.total ? `<span class="badge wine case-new" title="${esc(unreadLabel(item))}">${esc(unreadLabel(item))}</span>` : ''}${item.profile?.domainLabel ? `<span class="badge outline">${esc(item.profile.domainLabel)}</span>` : ''}${item.id === state.selectedId ? `<span>${docs.length} pièce${docs.length > 1 ? 's' : ''}</span>` : ''}<span>${state.demo ? 'Lecture seule' : `Accès ${esc(({ owner: 'responsable', lawyer: 'avocat', client: 'client' })[item.role] || 'autorisé')}`}</span></div></div><button class="icon-button case-arrow" data-action="open-case" data-id="${esc(item.id)}" aria-label="${esc(`Ouvrir ${item.title}`)}">${icon('arrow')}</button></article>`).join('');
    return `${intro('L’ESSENTIEL, AU MÊME ENDROIT', 'Vos dossiers, en ordre.', 'Un point de départ clair pour préparer la prochaine étape.', `<button class="button" data-action="new-case"${canMutate() ? '' : ' disabled'}>${icon('plus')}Nouveau dossier</button>`)}<div class="metrics">${metric('Dossiers accessibles', state.cases.length, state.demo ? 'Exemples fictifs' : 'Selon vos habilitations', 'folder')}${metric('Pièces du dossier sélectionné', docs.length, `${docs.filter((doc) => doc.reviewStatus !== 'controle_visuel').length} à vérifier`, 'document')}${metric('Temps soumis du dossier', duration(pending), 'Aucune facturation automatique', 'clock')}</div>${state.detail ? workbar() : ''}${quickSearch()}<div class="layout-two"><section class="panel"><div class="panel-heading"><div><h2>Votre bibliothèque de dossiers</h2><p>Ouvrez un dossier pour retrouver ses pièces et son suivi.</p></div><span class="badge outline">${state.cases.length} dossier${state.cases.length > 1 ? 's' : ''}</span></div><div class="panel-body"><label class="searchbox" for="case-filter">${icon('search')}<input id="case-filter" type="search" placeholder="Rechercher un titre ou une référence…" autocomplete="off" aria-label="Rechercher un dossier"></label>${pendingNote}${chips}<div class="case-list">${cards || '<div class="empty-state"><h2>Votre premier dossier commence ici.</h2><p>Créez un dossier pour y classer les pièces et leurs sources.</p></div>'}</div><p id="case-filter-empty" class="table-empty" hidden>Aucun dossier ne correspond à cette recherche.</p>${readOnlyNote()}</div></section><aside class="section-stack" aria-label="Repères de travail">${contactCard()}${principles()}${connections()}</aside></div>`;
  }
  // Workspace (D-029): files as tiles or a list, quick upload, the call card and video messages.
  const DOC_KINDS = { 'image/jpeg': 'image', 'image/png': 'image', 'image/webp': 'image', 'application/pdf': 'pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation': 'pptx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'sheet', 'application/vnd.ms-excel': 'sheet', 'text/csv': 'sheet' };
  function docKind(doc) {
    const type = doc?.mimeType || '';
    return DOC_KINDS[type] || (type.startsWith('video/') ? 'video' : type.startsWith('audio/') ? 'audio' : ['text/plain', 'text/csv', 'application/json', 'message/rfc822'].includes(type) ? 'text' : 'other');
  }
  const KIND_ICONS = { image: 'image', video: 'video', audio: 'mic', pdf: 'document', docx: 'edit', pptx: 'slides', sheet: 'table', text: 'document', other: 'document' };
  function extension(doc) { return (/\.([a-z0-9]{1,5})$/iu.exec(doc.name || '')?.[1] || docKind(doc)).toUpperCase(); }
  function workspaceReady() { return Boolean(window.BAWorkspace) && Boolean(state.detail); }
  function workbar() {
    const tools = workspaceReady() ? '' : ' disabled';
    const upload = canMutate() && state.selectedId ? '' : ' disabled';
    const item = (action, glyph, title, text, disabled) => `<button type="button" class="workbar-action" data-action="${action}"${disabled}><span class="workbar-icon">${icon(glyph)}</span><span><strong>${esc(title)}</strong><small>${esc(text)}</small></span></button>`;
    return `<div class="workbar" role="group" aria-label="Créer ou ajouter une pièce">${item('pick-files', 'upload', 'Téléverser', 'PDF, photos, vidéos, Word', upload)}${item('new-doc', 'edit', 'Document vierge', 'Rédiger, enregistrer en .docx', tools)}${item('new-sheet', 'table', 'Classeur vierge', 'Calculer, enregistrer en .xlsx', tools)}${item('new-drawing', 'pen', 'Tableau à dessin', 'Dessiner un plan, situer un lieu', tools)}${item('record-video', 'video', 'Message vidéo', '5 minutes au plus', tools)}</div>`;
  }
  function nextMeeting() {
    const now = Date.now();
    return communicationSessions().filter(item => item.status !== 'cancelled' && new Date(item.scheduledAt).getTime() > now - 2 * 3600 * 1000)
      .sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0] || null;
  }
  function joinUrlFor(item) { return item?.kind === 'video' ? safeZoomUrl(item.joinUrl) || safeZoomUrl(meetingLink(item)?.url) : null; }
  function isClientSide() { return !['owner', 'lawyer'].includes(currentCase()?.role); }
  // Lot 49 : l'avocat qui a accepté le dossier, nommé tel quel (« Me » ajouté une seule fois).
  function caseLawyerName() {
    const found = Object.values(state.detail?.people || {}).find(p => p?.role === 'lawyer' && p.name);
    if (!found) return null;
    const bare = String(found.name).trim().replace(/^(?:Me|Maître)\.?\s+/iu, '');
    return bare ? `Me ${bare}` : null;
  }
  // Lot 59 : anti-fraude dans les échanges, comme les grandes plateformes. Un message reçu qui parle de paiement hors
  // plateforme, de mot de passe ou de code, ou qui contient un lien externe, porte un avertissement. Rien n'est bloqué
  // ni envoyé ailleurs : le texte est seulement lu dans le navigateur.
  const CAUTION = [
    [/\b(?:interac|virement|bitcoin|crypto(?:monnaie)?s?|cartes?[- ]cadeaux?|gift ?cards?|western union|moneygram|e-?transfer|paiement (?:urgent|immédiat))\b/iu, 'Prudence : ce message parle d’un paiement par virement, cryptomonnaie ou carte-cadeau. BesoinAvocat ne vous demande jamais un tel paiement. Avant de payer qui que ce soit, confirmez avec votre avocat (demandez-lui le code d’appel du dossier) ou écrivez au service à la clientèle.'],
    [/\b(?:mot de passe|password|code (?:de vérification|reçu|à 6 chiffres)|NIP)\b/iu, 'On vous parle d’un mot de passe ou d’un code. Ne donnez jamais votre mot de passe ni un code reçu par courriel ou texto, même à votre avocat.'],
  ];
  // Lot 87 : chaque lien est lu par son adresse exacte. Seuls besoinavocat.ca et ses sous-domaines sont sûrs. Un lien
  // qui imite l'adresse (besoinavocat.ca.autre-site.com, besoinavocat.ca@autre-site.com, besoin-avocat.ca, xn--…)
  // reçoit un avertissement plus fort qui nomme le vrai site.
  const OWN_HOST = /^(?:[a-z0-9-]+\.)*besoinavocat\.ca$/u;
  function linkHosts(body) {
    // Un « nom@ » avant l'adresse (https://besoinavocat.ca@autre-site) est gardé : il sert seulement à tromper.
    return [...String(body || '').matchAll(/(?:https?:\/\/|www\.)([^\s/?#<>"'@]+@)?([^\s/?#:<>"'@]+)/giu)].map(m => ({ host: m[2].toLowerCase().replace(/\.+$/u, ''), disguised: Boolean(m[1]) }));
  }
  function lookalikeHost({ host, disguised }) {
    const flat = host.replace(/[^a-z0-9]/gu, '').replace(/0/gu, 'o').replace(/1/gu, 'l').replace(/3/gu, 'e');
    return disguised || host.includes('xn--') || /besoinavoca|avocatbesoin/u.test(flat);
  }
  function cautionNote(body) {
    const found = CAUTION.filter(([pattern]) => pattern.test(String(body || ''))).map(([, text]) => text);
    const outside = linkHosts(body).filter(link => link.disguised || !OWN_HOST.test(link.host));
    const fake = [...new Set(outside.filter(lookalikeHost).map(link => link.host))];
    if (fake.length) found.push(`Attention : ce lien imite l’adresse de BesoinAvocat, mais il mène au site ${fake.slice(0, 3).join(', ')}. Ne l’ouvrez pas, n’y entrez aucun code, et signalez ce message.`);
    else if (outside.length) found.push('Ce message contient un lien vers un autre site. Ouvrez-le seulement si vous attendiez ce lien.');
    return found.length ? `<p class="message-caution" role="note">${icon('info')}<span>${found.map(esc).join(' ')}</span></p>` : '';
  }
  // Lot 58 : l'équipe a vérifié le numéro de membre du Barreau de cet avocat (bottin public du Barreau du Québec).
  // Lot 76 : la personne cliente voit aussi quand le numéro de son avocat n'a pas encore été vérifié par l'équipe.
  function caseLawyerUnverified() {
    return !caseLawyerVerified() && Object.values(state.detail?.people || {}).some(p => p?.role === 'lawyer' && p.name && p.barVerified === false);
  }
  function caseLawyerVerified() {
    return Object.values(state.detail?.people || {}).some(p => p?.role === 'lawyer' && p.name && p.barVerified === true);
  }
  // Lot 10 : une personne cliente (aucun dossier où elle est avocate ou propriétaire) ne voit pas les entrées réservées au cabinet.
  const LAWYER_ONLY_VIEWS = ['clients', 'usage', 'time'];
  function clientOnlyAccount() { return ['demo', 'authenticated'].includes(state.mode) && state.cases.length > 0 && state.cases.every(item => !['owner', 'lawyer'].includes(item?.role)); }
  function contactCard() {
    if (!state.detail) return '';
    const client = isClientSide(), next = nextMeeting(), join = !state.demo && joinUrlFor(next);
    const media = (state.detail.documents || []).filter(doc => ['video', 'audio'].includes(docKind(doc))).sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 6);
    const callable = state.demo || canMutate() ? '' : ' disabled';
    const record = workspaceReady() ? '' : ' disabled';
    const list = media.length ? `<div class="media-list">${media.map(doc => `<button type="button" class="media-item" data-action="open-file" data-id="${esc(doc.id)}">${icon(docKind(doc) === 'audio' ? 'mic' : 'play')}<span>${esc(doc.name)}</span><small>${esc(date(doc.createdAt))}</small></button>`).join('')}</div>` : '<p class="media-empty">Aucun message vidéo dans ce dossier pour l’instant.</p>';
    // Coordonnées temporaires de l'avocat de remplacement, fournies par le propriétaire le 2026-11-11.
    // Nom réel à confirmer (« Avocat Remplacement » pour l'instant); le courriel est temporaire et doit
    // être remplacé par l'adresse réelle de l'avocat. Montrées au client et au responsable du dossier,
    // jamais à l'avocat ni dans l'aperçu. Décision du propriétaire, 2026-11-11 08:17 EST : afficher aussi côté responsable.
    const lawyerContact = !state.demo && currentCase()?.role !== 'lawyer' ? `<div class="contact-row"><span><strong>Téléphone de votre avocat</strong><small>Avocat Remplacement — numéro fourni par le propriétaire.</small></span><a class="button secondary small" href="tel:+15149490887">${icon('phone')}(514) 949-0887</a></div><div class="contact-row"><span><strong>Communiquer avec votre avocat</strong><small>Par chat, le message reste dans les échanges du dossier. Par courriel, à l’adresse temporaire ci-dessous.</small></span><span class="tile-actions"><button type="button" class="button secondary small" data-view="messages">${icon('message')}Par chat</button><a class="button secondary small" href="mailto:6280.ca@gmail.com">Par courriel</a></span></div><p class="table-subtext">Courriel temporaire de l’avocat : 6280.ca@gmail.com — adresse à confirmer ou à remplacer par l’adresse réelle de votre avocat.</p>` : '';
    return `<section class="contact-card" aria-labelledby="contact-title"><h3 id="contact-title">${client ? 'Votre avocat' : 'La personne cliente'}</h3>${client && !state.demo ? `<p class="contact-who">${caseLawyerName() ? `<strong>${esc(caseLawyerName())}</strong> a accepté votre dossier.${caseLawyerVerified() ? `<span class="bar-verified">${icon('check')}Membre du Barreau vérifié par BesoinAvocat</span>` : caseLawyerUnverified() ? `<span class="bar-pending">Numéro du Barreau pas encore vérifié par BesoinAvocat</span>` : ''}` : 'Aucun avocat n’a encore accepté votre dossier.'}</p>` : ''}<p>${next ? `Prochain rendez-vous : ${esc(date(next.scheduledAt, true))}` : 'Aucun rendez-vous planifié dans ce dossier.'}</p><div class="contact-call"><span><strong>${client ? 'Appeler mon avocat' : 'Joindre la personne cliente'}</strong><small>${join ? 'Rejoindre la réunion Zoom prévue' : 'Demande de rappel déposée au dossier'}</small></span><button type="button" class="button call" data-action="call-lawyer"${callable}>${icon('phone')}Appeler</button></div>${lawyerContact}<div class="contact-row"><span><strong>Messages vidéo</strong><small>Expliquez en images, 5 minutes au plus.</small></span><button type="button" class="button secondary small" data-action="record-video"${record}>${icon('video')}Enregistrer</button></div>${list}</section>`;
  }
  function uploadsHtml() {
    const label = { queued: 'En attente', sending: 'Envoi…', done: 'Ajoutée', failed: 'Échec' };
    return state.uploads.map(item => `<div class="upload-item ${item.status}"><span>${esc(item.name)}</span><small>${esc(item.status === 'failed' && item.message ? item.message : label[item.status])}</small><span class="bar"><i></i></span></div>`).join('');
  }
  function fileTile(doc) {
    const kind = docKind(doc), id = esc(doc.id), name = esc(doc.name);
    const actions = [`<button type="button" class="icon-button" data-action="preview" data-id="${id}" title="Provenance" aria-label="${esc(`Provenance de ${doc.name}`)}">${icon('info')}</button>`];
    if (kind === 'image' || kind === 'pdf') actions.push(`<button type="button" class="icon-button" data-action="annotate" data-id="${id}" title="Annoter" aria-label="${esc(`Annoter ${doc.name}`)}"${workspaceReady() ? '' : ' disabled'}>${icon('pen')}</button>`);
    if (kind === 'docx' || kind === 'text' || kind === 'sheet') actions.push(`<button type="button" class="icon-button" data-action="edit-doc" data-id="${id}" title="Modifier" aria-label="${esc(`Modifier ${doc.name}`)}"${workspaceReady() ? '' : ' disabled'}>${icon('edit')}</button>`);
    actions.push(`<button type="button" class="icon-button" data-action="download" data-id="${id}" title="Télécharger" aria-label="${esc(`Télécharger ${doc.name}`)}"${canMutate() ? '' : ' disabled'}>${icon('download')}</button>`);
    return `<article class="file-tile" data-ref="document:${id}"><button type="button" class="file-open" data-action="open-file" data-id="${id}"><span class="file-thumb" data-thumb="${id}">${icon(KIND_ICONS[kind])}<span class="file-type">${esc(extension(doc))}</span></span><span class="file-meta"><strong>${name}</strong><small>Version ${esc(doc.versionNumber || 1)} · ${state.demo ? 'Document fictif' : esc(bytes(doc.bytes))} · ${esc(date(doc.createdAt))}</small><span class="file-badges">${sourceBadge(doc.sourceType)}${reviewBadge(doc.reviewStatus)}</span></span></button><div class="file-actions">${actions.join('')}</div></article>`;
  }
  function documentsView() {
    const allDocuments = state.detail.documents || [];
    const categories = [...new Set(allDocuments.map(doc => doc.category).filter(Boolean))].sort((a,b) => a.localeCompare(b,'fr'));
    const documents = allDocuments.filter(doc => (!state.documentCategory || doc.category === state.documentCategory) && (!state.onlyUnresolved || (doc.missingTextPages?.length || doc.ocrPagesToVerify?.length || doc.lowTextPagesToVerify?.length)));
    const filters = `<div class="document-filters"><label for="document-category">Catégorie du registre<select id="document-category"><option value="">Toutes les catégories (${allDocuments.length})</option>${categories.map(category => `<option value="${esc(category)}"${category === state.documentCategory ? ' selected' : ''}>${esc(category)}</option>`).join('')}</select></label><label class="checkbox-filter"><input id="document-unresolved" type="checkbox"${state.onlyUnresolved ? ' checked' : ''}> Registre : texte manquant ou extraction à contrôler</label></div>`;
    const grid = state.docLayout !== 'list';
    const rows = documents.map((doc) => `<tr data-ref="document:${esc(doc.id)}"><td><div class="document-name">${icon(KIND_ICONS[docKind(doc)])}<div><button data-action="open-file" data-id="${esc(doc.id)}">${esc(doc.name)}</button><small>Version ${esc(doc.versionNumber || 1)} · ${state.demo ? 'Document fictif' : esc(bytes(doc.bytes))}${doc.pageCount ? ` · ${doc.pageCount} pages/unités` : ''}</small>${doc.category ? `<small>${esc(doc.category)}</small>` : ''}</div></div></td><td>${sourceBadge(doc.sourceType)}${duplicateNote(doc)}<small class="table-subtext">${esc(date(doc.createdAt))}</small></td><td>${reviewBadge(doc.reviewStatus)}${(doc.missingTextPages?.length || doc.ocrPagesToVerify?.length) ? `<small class="table-subtext">${doc.missingTextPages?.length || 0} sans texte · ${doc.ocrPagesToVerify?.length || 0} OCR à contrôler</small>` : ""}</td><td><button class="icon-button" data-action="preview" data-id="${esc(doc.id)}" aria-label="${esc(`Voir la provenance de ${doc.name}`)}">${icon('eye')}</button></td></tr>`).join('');
    const toggle = `<div class="view-toggle" role="group" aria-label="Affichage des pièces"><button type="button" data-action="doc-layout" data-layout="grid" aria-pressed="${grid}">${icon('grid')}Tuiles</button><button type="button" data-action="doc-layout" data-layout="list" aria-pressed="${!grid}">${icon('list')}Liste</button></div>`;
    const accept = '.pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.txt,.csv,.json,.eml,.doc,.docx,.xls,.xlsx,.pptx,.webm,.mp4,.m4a,.mp3';
    const dropzone = canMutate() ? `<div class="dropzone" id="dropzone">${icon('upload')}<span><strong>Déposez vos fichiers ici</strong> ou <button type="button" class="text-button" data-action="pick-files">choisissez-les</button> · ${esc(bytes(state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES))} au plus par fichier, 20 à la fois</span><input id="drop-input" class="dropzone-input" type="file" multiple accept="${accept}" tabindex="-1" aria-hidden="true" aria-label="Choisir des fichiers à ajouter"></div>` : '';
    const images = allDocuments.some(doc => docKind(doc) === 'image');
    const body = documents.length ? grid ? `<div class="file-grid">${documents.map(fileTile).join('')}</div>` : `<div class="table-wrap"><table><caption class="sr-only">Documents du dossier et états de contrôle</caption><thead><tr><th scope="col">Document</th><th scope="col">Provenance</th><th scope="col">Contrôle</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : (state.detail?.documents?.length ? '<p class="table-empty">Aucune pièce ne correspond à ces filtres.</p>' : '<p class="table-empty">Aucune pièce pour l’instant. Déposez un premier fichier ci-dessous : une photo, un PDF, une lettre reçue.</p>');
    return `${intro('DOCUMENTS ET TRAÇABILITÉ', 'Les pièces, avec leurs sources.', 'Ouvrez, annotez et complétez vos pièces. Chacune garde sa provenance.', `<button class="button secondary" data-action="new-presentation"${workspaceReady() && images ? '' : ' disabled'}>${icon('slides')}Présentation</button><button class="button" data-action="upload"${canMutate() ? '' : ' disabled'}>${icon('upload')}Ajouter avec provenance</button>`)}${context()}${workbar()}<div class="layout-two"><div class="section-stack main-stack"><section class="panel workspace-files" data-dropzone aria-labelledby="files-title"><div class="panel-heading"><div><h2 id="files-title">Pièces du dossier</h2><p>${documents.length} pièce${documents.length > 1 ? 's' : ''}${state.demo ? ' fictive' + (documents.length > 1 ? 's' : '') : ''} · cliquez pour ouvrir.</p></div>${toggle}</div>${filters}${dropzone}<div class="upload-queue" id="upload-queue" aria-live="polite">${uploadsHtml()}</div>${body}</section>${courtPackagePanel(allDocuments)}${quickSearch('case')}</div><aside class="section-stack" aria-label="Contact et repères">${contactCard()}${principles()}</aside></div>${readOnlyNote()}`;
  }
  // Paquet prêt à déposer : bordereau + pièces cotées P-1, P-2…, que l'avocat dépose lui-même dans Lexius (aucune API du Ministère).
  function courtPackagePanel(allDocuments) {
    const roots = new Set(allDocuments.map(doc => doc.rootDocumentId || doc.id)).size;
    const ready = canMutate() && !state.demo && roots > 0;
    const lawyer = currentCase()?.role === 'lawyer';
    return `<section class="panel court-package" aria-labelledby="court-package-title"><div class="panel-heading"><div><h2 id="court-package-title">Déposer au tribunal</h2><p>${lawyer ? 'Téléchargez les pièces prêtes pour Lexius : un bordereau et chaque pièce cotée P-1, P-2…, dans un seul fichier.' : 'Votre avocat pourra télécharger vos pièces prêtes pour le tribunal, avec leur bordereau.'}</p></div><span class="badge outline">${roots} pièce${roots > 1 ? 's' : ''}</span></div><div class="tile-actions"><button type="button" class="button small" data-action="court-package"${ready ? '' : ' disabled'}>${icon('download')}Paquet prêt à déposer</button>${lawyer ? `<a class="button secondary small" href="https://lexius.justice.gouv.qc.ca/" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">Ouvrir Lexius ${icon('arrow')}<span class="sr-only"> (nouvel onglet)</span></a>` : ''}</div><p class="table-subtext">La cote est une proposition à confirmer. Le dépôt se fait par l’avocat, avec son propre compte Lexius.</p></section>`;
  }
  async function courtPackage(trigger) {
    if (!canMutate() || state.demo || !state.selectedId) return;
    trigger.disabled = true;
    try {
      const blob = await api(`/api/cases/${encodeURIComponent(state.selectedId)}/court-package`, { asBlob: true });
      const c = currentCase();
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = `Paquet depot - ${(c?.reference || c?.title || 'dossier').replace(/[\\/:*?"<>|]+/gu, ' ')}.zip`; anchor.rel = 'noopener';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      notify('Le paquet prêt à déposer a été téléchargé.');
    } catch (error) { notify(error.message, true); }
    finally { trigger.disabled = false; }
  }
  function searchResults() {
    if (state.searchResults === null) return state.searchPending
      ? '<p class="table-subtext" role="status">Recherche en cours…</p>'
      : '<p class="table-subtext">Saisissez des mots ou une question : la recherche extrait des termes et retrouve les passages correspondants. Elle ne rédige pas de réponse juridique.</p>';
    const meta = state.searchMeta || {};
    const lead = `<p class="search-summary">${state.searchResults.length} résultat${state.searchResults.length > 1 ? 's' : ''} affiché${state.searchResults.length > 1 ? 's' : ''}${meta.hasMore ? ' · liste partielle, d’autres résultats sont disponibles' : ' · fin des résultats de cette recherche'}${state.demo ? ' · données fictives' : ''}.</p><p class="table-subtext">Recherche : « ${esc(meta.query || state.searchQuery)} »${meta.terms?.length ? ` · termes retenus : ${meta.terms.map(esc).join(', ')}` : ''}. Contrôlez les extraits sur leur source. Aucune réponse d’IA générative.</p>`;
    if (!state.searchResults.length) return lead + '<p class="table-empty">Aucun passage retrouvé. Essayez moins de mots ou une expression différente. Une pièce sans texte peut rester accessible par son nom dans le registre.</p>';
    return lead + `<div class="search-results">${state.searchResults.map((result, i) => `<article class="result"><div class="result-header"><button class="result-title" data-action="search-preview" data-result-index="${i}">[${i + 1}] ${esc(result.name)}</button>${sourceBadge(result.sourceType)}</div><p class="result-case">Dossier : ${esc(result.caseTitle || state.cases.find(item => item.id === result.caseId)?.title || 'Dossier sélectionné')}</p>${result.citation ? `<p class="citation-line">${esc(result.citation.sourceDocumentId || result.id)} · ${result.citation.unitKind === 'pdf_page' && result.citation.page ? `page PDF ${esc(result.citation.page)}` : `unité ${esc(result.citation.ordinal)}`}${result.citation.label ? ` · ${esc(result.citation.label)}` : ''}${result.citation.ocrToVerify ? ' · OCR à contrôler' : ''}</p>` : '<p class="citation-line">Correspondance documentaire · aucune page citée</p>'}<p>${esc(result.excerpt || 'Aucun extrait textuel fourni.')}</p><div class="result-foot">${reviewBadge(result.reviewStatus)}<span>${state.demo ? 'Aucune empreinte réelle' : result.sha256 ? `SHA-256 ${esc(result.sha256.slice(0, 14))}…` : 'Empreinte non fournie'}</span><button class="text-button" data-action="search-preview" data-result-index="${i}">Voir la source ${icon('arrow')}</button><button class="text-button" data-action="search-download" data-result-index="${i}"${state.demo || !canMutate() ? ' disabled' : ''}>Télécharger la pièce</button></div></article>`).join('')}</div>${meta.hasMore ? `<button class="button secondary search-more" type="button" data-action="search-more"${state.searchPending ? ' disabled' : ''}>${state.searchPending ? 'Chargement…' : 'Afficher les résultats suivants'}</button>` : ''}`;
  }
  function messagesView() {
    const messages = state.detail.messages || [];
    const body = messages.length ? messages.map((message) => `<article class="message${message.authorSubject === state.user?.subject ? ' message-own' : ''}" data-ref="message:${esc(message.id)}"><span class="avatar" aria-hidden="true">${esc(avatarOf(message.authorSubject))}</span><div class="message-body"><div class="message-meta"><strong>${esc(personName(message.authorSubject, { self: 'Vous' }))}</strong><time datetime="${esc(message.createdAt)}">${esc(date(message.createdAt, true))}</time></div><p class="message-text">${esc(message.body)}</p>${message.authorSubject !== state.user?.subject ? `${cautionNote(message.body)}<button type="button" class="message-report" data-live-action="report-message">Signaler ce message</button>` : ''}</div></article>`).join('') : '<p class="table-empty">Aucun échange enregistré dans ce dossier.</p>';
    return `${intro('GARDER LE FIL', 'Des échanges au bon endroit.', 'Les messages restent rattachés au dossier sélectionné. Aucun courriel externe n’est envoyé.')} ${context()}<div class="layout-two"><section class="panel"><div class="panel-heading"><div><h2>Conversation du dossier</h2><p>${state.demo ? 'Échanges de démonstration entièrement fictifs.' : 'Les personnes habilitées à ce dossier peuvent consulter ses échanges.'}</p></div><span class="badge outline">${messages.length} message${messages.length > 1 ? 's' : ''}</span></div><div class="message-list">${body}</div><form id="message-form" class="composer"><label for="message-body">Votre message</label><textarea id="message-body" name="body" maxlength="20000" required placeholder="Précisez votre question ou la pièce concernée…"${canMutate() ? '' : ' disabled'}></textarea><div class="composer-footer"><small>${state.demo ? 'Envoi désactivé dans l’aperçu.' : 'L’envoi ajoute un message à ce dossier. Ce canal n’est pas surveillé en continu.'}</small><button class="button" type="submit"${canMutate() ? '' : ' disabled'}>Envoyer ${icon('send')}</button></div><p class="form-error" role="alert" hidden></p></form></section><aside class="section-stack"><div class="note-panel"><div class="note-icon">${icon('message')}</div><h2>Un échange<br>facile à suivre.</h2><p>Indiquez le nom de la pièce, la date concernée et le point à clarifier. Une question précise sera plus facile à relier au dossier.</p></div>${connections()}</aside></div>`;
  }
  function timeView() {
    const entries = state.detail.timeEntries || [];
    const sum = (status) => entries.filter((entry) => entry.status === status).reduce((total, entry) => total + entry.minutes, 0);
    const rows = entries.map((entry) => `<tr data-ref="time:${esc(entry.id)}"><td><strong>${esc(entry.description)}</strong><small class="table-subtext">${esc(personName(entry.authorSubject, { self: 'Vous' }))} · ${esc(date(entry.createdAt))}</small>${entry.approvedAt ? `<small class="table-subtext">Validé le ${esc(date(entry.approvedAt, true))}</small>` : ''}</td><td><span class="time-number">${esc(duration(entry.minutes))}</span></td><td><span class="badge ${entry.status === 'approved' ? 'teal' : 'warning'}">${entry.status === 'approved' ? 'Validé' : 'Soumis'}</span></td><td>${entry.status === 'submitted' && canApprove() && entry.authorSubject !== state.user?.subject ? `<button class="button secondary small" data-action="approve-time" data-id="${esc(entry.id)}">Valider</button>` : ''}</td></tr>`).join('');
    return `${intro('DU TEMPS, SANS ZONE GRISE', 'Suivre le travail effectué.', 'Le temps est saisi manuellement, puis validé par un avocat ou responsable habilité.', `<button class="button" data-action="new-time"${canMutate() ? '' : ' disabled'}>${icon('plus')}Soumettre du temps</button>`)}${context()}<div class="metrics">${metric('Temps soumis', duration(sum('submitted')), 'En attente de validation', 'clock')}${metric('Temps validé', duration(sum('approved')), 'Validation enregistrée au dossier', 'check')}${metric('Débit de crédits', '—', 'Paiements et crédits à connecter', 'credit')}</div><div class="layout-two"><section class="panel"><div class="panel-heading"><div><h2>Journal du temps</h2><p>${state.demo ? 'Exemples fictifs de suivi du temps.' : 'La validation ne déclenche pas de facturation ni de paiement.'}</p></div></div>${entries.length ? `<div class="table-wrap"><table><caption class="sr-only">Temps soumis et validé</caption><thead><tr><th scope="col">Travail déclaré</th><th scope="col">Durée</th><th scope="col">État</th><th scope="col"><span class="sr-only">Validation</span></th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="table-empty">Aucune entrée de temps dans ce dossier.</p>'}<p class="time-note">La personne cliente peut consulter le suivi. La validation est réservée aux rôles autorisés du dossier et contrôlée par le serveur.</p></section><aside class="section-stack"><div class="note-panel"><div class="note-icon">${icon('clock')}</div><h2>Une validation<br>distincte.</h2><p>Décrire le travail, déclarer la durée et faire valider l’entrée sont des étapes séparées. Le portail ne calcule aucun honoraire automatiquement.</p></div>${connections()}</aside></div>${readOnlyNote()}`;
  }
  function elapsed(seconds) {
    if (!Number.isSafeInteger(seconds) || seconds < 0) return 'Durée non disponible';
    const hours = Math.floor(seconds / 3600), minutes = Math.floor(seconds % 3600 / 60), rest = seconds % 60;
    return `${hours ? `${hours} h ` : ''}${minutes} min ${String(rest).padStart(2, '0')} s`;
  }
  function money(cents) {
    return Number.isSafeInteger(cents) && cents >= 0 ? new Intl.NumberFormat('fr-CA', { style: 'currency', currency: 'CAD', currencyDisplay: 'code' }).format(cents / 100) : null;
  }
  function rateLabel(rate) { return money(rate) === null ? 'Tarif non configuré' : `${money(rate)} / min — estimation`; }
  function communicationSessions() { return state.detail?.communications?.sessions || []; }
  function communicationReady() { return Array.isArray(state.detail?.communications?.sessions); }
  function usageReady() { return Array.isArray(state.detail?.usage?.entries); }
  function kindLabel(kind) { return kind === 'video' ? 'Visioconférence' : kind === 'phone' ? 'Téléphone' : 'Type non précisé'; }
  function safeZoomUrl(value) {
    if (typeof value !== 'string' || value.length > 1024 || /[\\\s]/u.test(value)) return null;
    try {
      const url = new URL(value);
      if (url.protocol !== 'https:' || url.username || url.password || url.port || url.hash ||
        !(url.hostname === 'zoom.us' || /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+zoom\.us$/u.test(url.hostname)) ||
        !/^\/j\/[0-9]{9,11}$/u.test(url.pathname) || [...url.searchParams.keys()].some(key => key !== 'pwd') ||
        url.searchParams.getAll('pwd').length > 1 || (url.searchParams.has('pwd') && !/^[A-Za-z0-9._~-]{1,256}$/u.test(url.searchParams.get('pwd')))) return null;
      return url.href;
    } catch { return null; }
  }
  // Connectors belong to the person: each lawyer links their own Zoom, Outlook or Google account.
  const INTEGRATION_GROUPS = [['video', 'Visioconférence'], ['calendar', 'Agenda'], ['signature', 'Signature électronique'], ['practice', 'Gestion du cabinet'], ['telephony', 'Téléphonie et SMS'], ['research', 'Recherche juridique'], ['payments', 'Paiements de la plateforme'], ['accounting', 'Comptabilité']];
  const INTEGRATION_STATES = { connected: ['Connecté', 'teal'], reconnect_required: ['À reconnecter', 'warning'], available: ['Prêt à connecter', 'outline'], active_on_server: ['Actif sur le serveur', 'teal'], not_configured: ['Accès développeur à configurer', 'neutral'], planned: ['À venir', 'neutral'] };
  const INTEGRATION_ICONS = { video: 'video', calendar: 'calendar', signature: 'document', practice: 'folder', telephony: 'phone', research: 'search', payments: 'credit', accounting: 'layers' };
  const APPOINTMENT_ACTIONS = { zoom: 'Créer la réunion Zoom', microsoft365: 'Ajouter à Outlook', google: 'Ajouter à Google Agenda' };
  function integrationCard(item) {
    const [label, tone] = INTEGRATION_STATES[item.state] || ['À vérifier', 'neutral'];
    const ready = canMutate() && !state.busy ? '' : ' disabled';
    const id = esc(item.id);
    const buttons = item.connectionType === 'oauth' ? ({
      available: `<button class="button small" data-action="integration-connect" data-id="${id}"${ready}>${icon('link')}Connecter</button>`,
      reconnect_required: `<button class="button small" data-action="integration-connect" data-id="${id}"${ready}>${icon('link')}Reconnecter</button><button class="button subtle small" data-action="integration-disconnect" data-id="${id}"${ready}>Retirer</button>`,
      connected: `<button class="button secondary small" data-action="integration-disconnect" data-id="${id}"${ready}>Déconnecter</button>`,
    })[item.state] || '' : '';
    const account = item.connection?.account ? `<p class="integration-account">${icon('check')}<span>Compte relié : ${esc(item.connection.account)}<small>Depuis le ${esc(date(item.connection.connectedAt))}</small></span></p>` : '';
    return `<article class="integration-card"><div class="integration-head"><span class="case-symbol">${icon(INTEGRATION_ICONS[item.category] || 'layers')}</span><div><h3>${esc(item.label)}</h3><span class="badge ${tone}">${esc(label)}</span></div></div><p>${esc(item.routine)}</p>${account}${buttons ? `<div class="integration-actions">${buttons}</div>` : ''}</article>`;
  }
  function integrationsView() {
    const head = intro('VOS OUTILS, RELIÉS AU PORTAIL', 'Vos services de travail.', 'Chaque avocat relie ses propres comptes. BesoinAvocat ne reçoit jamais vos mots de passe.',
      state.demo ? '' : `<button class="button secondary" data-action="refresh-integrations"${canMutate() && !state.busy ? '' : ' disabled'}>Actualiser</button>`);
    if (state.demo) return `${head}<section class="panel empty-state">${icon('link')}<h2>Aucun compte réel dans l’aperçu.</h2><p>Dans votre espace, vous reliez Zoom, Outlook ou Google Agenda à vos rendez-vous, avec votre propre compte.</p></section>${readOnlyNote()}`;
    const data = state.integrations;
    if (!data?.providers) return `${head}<section class="panel empty-state">${icon('link')}<h2>Liste indisponible.</h2><p>Le serveur n’a pas renvoyé la liste des intégrations. Actualisez dans un instant.</p></section>`;
    const count = value => data.providers.filter(item => item.state === value).length;
    const engine = data.engine?.ready ? '' : `<div class="callout warning">${icon('info')}<p><strong>Connexions pas encore ouvertes sur ce serveur</strong>L’administrateur doit d’abord ajouter la clé de chiffrement des connecteurs et l’adresse publique du portail. Chaque service devient ensuite connectable dès que son accès développeur est configuré.</p></div>`;
    const groups = INTEGRATION_GROUPS.map(([category, title]) => {
      const items = data.providers.filter(item => item.category === category);
      return items.length ? `<section class="integration-group"><h2>${esc(title)}</h2><div class="integration-grid">${items.map(integrationCard).join('')}</div></section>` : '';
    }).join('');
    return `${head}<div class="metrics">${metric('Comptes connectés', count('connected'), 'Vos propres comptes', 'check')}${metric('Prêts à connecter', count('available'), 'Accès développeur configuré', 'link')}${metric('À configurer', count('not_configured'), 'Accès développeur à créer', 'layers')}</div>${engine}${groups}<div class="callout">${icon('lock')}<p><strong>Ce qui est transmis</strong>Pour un rendez-vous, seuls son titre, sa date et sa durée sont envoyés au service que vous choisissez. Les jetons d’accès restent chiffrés sur le serveur et ne sont jamais affichés. Une réunion Zoom est créée avec salle d’attente et sans enregistrement.</p></div>`;
  }
  function meetingLink(item) {
    return (state.detail?.integrationLinks || []).find(link => link.sessionId === item.id && link.kind === 'meeting' && link.url) || null;
  }
  function appointmentIntegrations(item) {
    // 30 nov. : le client ajoute aussi le rendez-vous à son propre agenda (Google, Outlook); la réunion Zoom reste à l'avocat.
    if (state.demo || item.status === 'cancelled' || !canMutate() || !Array.isArray(state.integrations?.providers)) return '';
    const mine = (state.detail?.integrationLinks || []).filter(link => link.sessionId === item.id && link.mine);
    const ready = canMutate() && !state.busy ? '' : ' disabled';
    const controls = state.integrations.providers.filter(provider => provider.state === 'connected' && Object.hasOwn(APPOINTMENT_ACTIONS, provider.id) && (provider.id !== 'zoom' || (item.kind === 'video' && canApprove()))).map(provider => {
      const link = mine.find(entry => entry.provider === provider.id), data = `data-id="${esc(item.id)}" data-provider="${esc(provider.id)}"`;
      if (!link) return `<button type="button" class="button secondary small" data-action="appointment-link" ${data}${ready}>${icon(provider.id === 'zoom' ? 'video' : 'calendar')}${esc(APPOINTMENT_ACTIONS[provider.id])}</button>`;
      const shown = link.kind === 'calendar_event' && link.url
        ? `<a class="button secondary small" href="${esc(link.url)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${icon('calendar')}Ouvrir dans ${esc(provider.label)}<span class="sr-only"> dans un nouvel onglet</span></a>`
        : `<span class="badge teal">${esc(link.kind === 'meeting' ? 'Réunion Zoom créée' : `Inscrit dans ${provider.label}`)}</span>`;
      return `${shown}<button type="button" class="button subtle small" data-action="appointment-unlink" ${data}${ready}>Retirer</button>`;
    });
    return controls.length ? `<div class="communication-integrations"><small>Vos intégrations</small><div class="communication-actions">${controls.join('')}</div></div>` : '';
  }
  function communicationLimits() {
    return `<div class="callout warning">${icon('info')}<p><strong>Un suivi manuel, sans facturation</strong>Ouvrir Zoom ne démarre pas le chronomètre. Vous le démarrez et l’arrêtez vous-même ; la durée provient de l’horloge du portail, sans vérification par Zoom ou un opérateur. La fermeture de cette page ne l’arrête pas.</p></div>`;
  }
  function communicationCard(item) {
    const timer = item.ownTimer;
    const running = timer?.status === 'running', ended = timer?.status === 'ended', cancelled = item.status === 'cancelled';
    const anotherRunning = communicationSessions().some(other => other.id !== item.id && other.ownTimer?.status === 'running');
    const ready = canMutate() && communicationReady() && !state.busy;
    const meeting = meetingLink(item);
    const joinUrl = safeZoomUrl(item.joinUrl) || safeZoomUrl(meeting?.url);
    const status = cancelled ? 'Annulé' : running ? 'Votre chronomètre est en cours' : ended ? 'Votre chronomètre est arrêté' : 'Planifié';
    const provider = item.kind === 'video' ? (meeting && !safeZoomUrl(item.joinUrl) ? 'Réunion Zoom créée depuis le portail · salle d’attente active' : 'Lien Zoom externe · aucune réunion créée par le portail') : mimtConnected() ? 'Service téléphonique raccordé · appels par MIMT Connect' : 'Service téléphonique non connecté · aucun appel lancé';
    const link = item.kind === 'video' && joinUrl && !cancelled && !state.demo && !state.caseLoading
      ? `<a class="button secondary small" href="${esc(joinUrl)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${icon('link')}Ouvrir Zoom <span class="sr-only">dans un nouvel onglet</span></a>`
      : item.kind === 'video' ? `<span class="table-subtext">${state.demo ? 'Aucun lien réel dans l’aperçu.' : item.joinUrl && !joinUrl ? 'Lien de participation non reconnu ; à faire corriger.' : cancelled ? 'Lien désactivé pour ce rendez-vous annulé.' : 'Lien de participation non renseigné.'}</span>` : '';
    const timerCopy = running ? `Démarré le ${date(timer.startedAt, true)}. Arrêtez-le à la fin de votre échange.` : ended ? `Durée enregistrée : ${elapsed(timer.seconds)} · arrêté le ${date(timer.endedAt, true)}.` : 'Aucun chronomètre personnel démarré.';
    return `<article class="communication-card" data-ref="session:${esc(item.id)}"><div class="communication-heading"><span class="case-symbol">${icon(item.kind === 'video' ? 'video' : 'phone')}</span><div><span class="case-ref">${esc(kindLabel(item.kind))}${state.demo ? ' · FICTIF' : ''}</span><h3>${esc(item.title)}</h3><time datetime="${esc(item.scheduledAt)}">${esc(date(item.scheduledAt, true))}</time></div><span class="badge ${running ? 'teal' : cancelled ? 'neutral' : 'outline'}">${esc(status)}</span></div><p class="communication-provider">${esc(provider)}</p><div class="communication-timer"><span>${icon('clock')}${esc(timerCopy)}</span>${timer ? `<small>${esc(rateLabel(timer.rateCentsPerMinute))} · aucun débit.</small>` : ''}</div><div class="communication-actions">${link}${running ? `<button type="button" class="button small" data-action="communication-end" data-id="${esc(item.id)}"${ready ? '' : ' disabled'}>Arrêter mon chronomètre</button>` : !timer && !cancelled ? `<button type="button" class="button secondary small" data-action="communication-start" data-id="${esc(item.id)}"${ready && !anotherRunning ? '' : ' disabled'}>${icon('clock')}Démarrer mon chronomètre</button>` : ''}${!cancelled && !timer && canApprove() ? `<button type="button" class="button subtle small" data-action="communication-cancel" data-id="${esc(item.id)}"${ready ? '' : ' disabled'}>Annuler le rendez-vous</button>` : ''}</div>${anotherRunning && !timer && !cancelled ? '<p class="table-subtext">Arrêtez votre autre chronomètre actif avant d’en démarrer un.</p>' : ''}${appointmentIntegrations(item)}</article>`;
  }
  function communicationsView() {
    const sessions = communicationSessions();
    const ready = communicationReady();
    const actions = `<button class="button secondary" data-action="refresh-communications"${canMutate() && !state.busy ? '' : ' disabled'}>Actualiser</button><button class="button" data-action="new-communication"${canApprove() && ready && !state.busy ? '' : ' disabled'}${canApprove() ? '' : ' title="La planification est réservée à l’avocat ou au responsable du dossier."'}>${icon('plus')}Planifier un rendez-vous</button>`;
    return `${intro('PRÉPARER LE PROCHAIN ÉCHANGE', 'Vos rendez-vous, avec un suivi clair.', 'Les rendez-vous et les durées restent rattachés au dossier sélectionné.', actions)}${context()}<div class="metrics">${metric('Rendez-vous affichés', sessions.length, 'Dates dans votre fuseau horaire', 'calendar')}${metric('Votre chronomètre en cours', sessions.filter(item => item.ownTimer?.status === 'running').length, 'Démarrage et arrêt manuels', 'clock')}${metric('Service téléphonique', mimtBadge(), mimtConnected() ? 'Appels par MIMT Connect' : 'Aucun appel lancé depuis le portail', 'phone')}</div><div class="layout-two"><section class="panel"><div class="panel-heading"><div><h2>Rendez-vous du dossier</h2><p>${state.demo ? 'Exemples fictifs, sans réunion ni appel réel.' : 'Un avocat ou responsable habilité planifie les rendez-vous.'}</p></div></div><div class="panel-body">${!ready ? '<p class="table-empty">La liste des rendez-vous n’est pas disponible dans cette version du serveur.</p>' : sessions.length ? `<div class="communication-list">${sessions.map(communicationCard).join('')}</div>` : '<p class="table-empty">Aucun rendez-vous enregistré dans ce dossier.</p>'}${state.detail?.communications?.hasMore ? `<div class="form-actions"><button class="button secondary" type="button" data-action="more-communications"${state.busy ? ' disabled' : ''}>Afficher les rendez-vous plus anciens</button></div>` : ''}${communicationLimits()}</div></section><aside class="section-stack"><div class="note-panel"><div class="note-icon">${icon('calendar')}</div><h2>Un rendez-vous.<br>Votre propre durée.</h2><p>Chaque membre suit son propre temps. Un rendez-vous déjà chronométré ne peut plus être annulé.</p><p>Les durées arrêtées se retrouvent dans Usages, pour une validation interne par une autre personne habilitée.</p><button class="text-button communication-jump" data-view="usage">Consulter les usages ${icon('arrow')}</button></div>${connections()}</aside></div>${readOnlyNote()}`;
  }
  function usageView() {
    const entries = state.detail?.usage?.entries || [];
    const sessions = communicationSessions();
    const rows = entries.map(entry => {
      const session = sessions.find(item => item.id === entry.sessionId);
      const approved = entry.status === 'approved_internal_only';
      const estimate = entry.needsReview ? 'Estimation suspendue — durée à contrôler' : money(entry.estimateCents) === null ? 'Estimation non disponible' : `${money(entry.estimateCents)} — estimation seulement`;
      const approval = !approved && !entry.needsReview && canApprove() && entry.authorSubject !== state.user?.subject
        ? `<button class="button secondary small" data-action="approve-usage" data-id="${esc(entry.id)}"${state.busy ? ' disabled' : ''}>Valider en interne</button>` : '';
      return `<tr data-ref="usage:${esc(entry.id)}"><td><strong>${esc(session?.title || `Rendez-vous ${entry.sessionId}`)}</strong><small class="table-subtext">${esc(kindLabel(entry.kind))} · ${esc(date(entry.createdAt, true))}</small><small class="table-subtext">Auteur : ${esc(personName(entry.authorSubject, { self: 'Vous' }))}</small><small class="table-subtext">Référence : ${esc(entry.id)}</small></td><td><span class="time-number usage-duration">${esc(elapsed(entry.seconds))}</span><small class="table-subtext">Chronomètre manuel · non vérifié par un fournisseur</small>${entry.needsReview ? '<span class="badge warning">Plus de 24 h — à contrôler</span>' : ''}</td><td><strong>${esc(estimate)}</strong><small class="table-subtext">${esc(rateLabel(entry.rateCentsPerMinute))}</small><small class="table-subtext">Non facturé · aucun débit de crédits</small></td><td><span class="badge ${approved ? 'teal' : 'warning'}">${approved ? 'Validé en interne' : 'Soumis'}</span>${approved ? `<small class="table-subtext">Le ${esc(date(entry.approvedAt, true))}<br>Par ${esc(entry.approvedBy || 'Personne habilitée')}</small>` : entry.authorSubject === state.user?.subject ? '<small class="table-subtext">Une autre personne habilitée doit valider.</small>' : ''}${approval}</td></tr>`;
    }).join('');
    return `${intro('DURÉES ET VALIDATION INTERNE', 'Comprendre chaque usage.', 'Des durées manuelles et des estimations distinctes d’une facture.', `<button class="button secondary" data-action="refresh-communications"${canMutate() && !state.busy ? '' : ' disabled'}>Actualiser</button>`)}${context()}<div class="metrics">${metric('Usages affichés', entries.length, 'Durées arrêtées dans ce dossier', 'clock')}${metric('À valider', entries.filter(item => item.status === 'submitted').length, 'Par une autre personne habilitée', 'check')}${metric('Facturation', 'Inactive', 'Aucun paiement ni débit de crédits', 'credit')}</div><section class="panel"><div class="panel-heading"><div><h2>Journal des usages</h2><p>${state.demo ? 'Exemple fictif de durée soumise.' : 'La validation interne ne déclenche aucune facturation.'}</p></div></div>${!usageReady() ? '<p class="table-empty">Le journal des usages n’est pas disponible dans cette version du serveur.</p>' : entries.length ? `<div class="table-wrap"><table class="usage-table"><caption class="sr-only">Durées des communications et estimations non facturées</caption><thead><tr><th scope="col">Rendez-vous et auteur</th><th scope="col">Durée</th><th scope="col">Estimation</th><th scope="col">Validation</th></tr></thead><tbody>${rows}</tbody></table></div>` : '<p class="table-empty">Aucun usage enregistré. L’arrêt de votre chronomètre crée une entrée ici.</p>'}${state.detail?.usage?.hasMore ? `<div class="form-actions"><button class="button secondary" type="button" data-action="more-usage"${state.busy ? ' disabled' : ''}>Afficher les usages plus anciens</button></div>` : ''}<p class="time-note">Ces durées ne sont pas automatiquement ajoutées au journal « Suivi du temps ». Évitez de compter deux fois une même intervention. Un tarif absent reste non configuré ; ce n’est pas un tarif nul.</p></section>${communicationLimits()}${readOnlyNote()}`;
  }
  // ---------- Centre de commandement (cockpit, 30 octobre 2026) ----------
  // Every number comes from data already loaded by the portal; anything the server does not expose says « bientôt »
  // or « inconnu ». The cockpit never calls a new endpoint and never sends anything to an AI service.
  // TAKATAK Academy: no address is documented in this repository yet. Keep empty until the owner confirms it.
  const ACADEMY_URL = '';
  // Tutorial progress only (never client or dossier data). The portal keeps nothing in browser storage (D-029,
  // guarded by the auth-http test), so this memory lasts for the open page; see docs/COCKPIT-2026-10-30.md.
  const tutorialMemory = { status: 'unseen', step: 0 };
  const ROLE_LABELS = { owner: 'Responsable', lawyer: 'Avocat', client: 'Client' };
  // Lot 25 : nom affiché d'une personne du dossier (comptes) plutôt que son identifiant technique; « vous » pour soi-même.
  function personName(subject, { self = 'vous' } = {}) {
    if (!subject) return 'auteur non précisé';
    if (subject === state.user?.subject) return self;
    const person = state.detail?.people?.[subject];
    if (person?.name) return person.name;
    if (person?.role) return ({ owner: 'Responsable du dossier', lawyer: 'Votre avocat', client: 'Personne cliente' })[person.role] || subject;
    return subject;
  }
  function avatarOf(subject) {
    if (subject === state.user?.subject) return 'VO';
    const name = state.detail?.people?.[subject]?.name;
    return name ? initials(name) : 'ÉC';
  }
  // Lot 26 : les personnes du dossier (données `people` du lot 25), en puces sous le titre du dossier. Soi-même en
  // premier, puis l'avocat, puis la personne cliente. Rien n'est affiché en aperçu ni sans données.
  function casePeople() {
    const people = state.detail?.people;
    if (!people || state.detail?.case?.id !== state.selectedId) return '';
    const order = { owner: 1, lawyer: 2, client: 3 };
    const rows = Object.entries(people).sort((a, b) => (a[0] === state.user?.subject ? -1 : b[0] === state.user?.subject ? 1 : (order[a[1].role] || 9) - (order[b[1].role] || 9)));
    if (!rows.length) return '';
    const label = role => ({ owner: 'responsable', lawyer: 'avocat', client: 'personne cliente' })[role] || role;
    return `<ul class="ws-people" aria-label="Personnes du dossier">${rows.map(([subject, person]) => `<li class="ws-person${subject === state.user?.subject ? ' is-self' : ''}"><span class="ws-person-mark" aria-hidden="true">${esc(avatarOf(subject))}</span><span><strong>${esc(subject === state.user?.subject ? 'Vous' : person.name || personName(subject))}</strong><small>${esc(label(person.role))}</small></span></li>`).join('')}</ul>`;
  }
  // Lot 30 : la personne cliente d'un dossier, pour l'avocat ou le responsable (nom de compte, sinon rien).
  function clientOf(item) { return item?.client?.name && ['owner', 'lawyer'].includes(item.role) ? item.client.name : null; }
  function roleLabel(role) { return ROLE_LABELS[role] || 'Accès autorisé'; }
  const DAY = 86400000;
  // Same catalog as platform/lib/integrations.mjs, shown in the preview without any account or state.
  const DEMO_PROVIDERS = [
    ['zoom', 'Zoom', 'video', 'oauth', 'implemented'], ['microsoft365', 'Outlook · Microsoft 365', 'calendar', 'oauth', 'implemented'], ['google', 'Google Agenda', 'calendar', 'oauth', 'implemented'],
    ['docusign', 'DocuSign', 'signature', 'oauth', 'implemented'], ['clio', 'Clio Manage (Canada)', 'practice', 'oauth', 'implemented'], ['canlii', 'CanLII', 'research', 'platform', 'platform'],
    ['twilio', 'Twilio · SMS', 'telephony', 'platform', 'platform'], ['stripe', 'Stripe', 'payments', 'platform', 'platform'], ['notarius', 'Notarius · ConsignO Cloud', 'signature', 'partnership', 'planned'], ['quickbooks', 'QuickBooks Online', 'accounting', 'oauth', 'connect_only'],
  ].map(([id, label, category, connectionType, status]) => ({ id, label, category, connectionType, status, state: 'demo', routine: 'Aperçu : aucun compte réel n’est relié.' }));
  // Lot 106 : seuls les services réellement offerts sur ce serveur sont listés (rien de « bientôt » ni « à configurer »).
  function usableIntegrations(data) { return data && Array.isArray(data.providers) ? { ...data, providers: data.providers.filter(provider => !['planned', 'not_configured'].includes(provider.state)) } : data; }
  function cockpitProviders() { return state.demo ? DEMO_PROVIDERS.filter(provider => !['planned', 'not_configured'].includes(provider.state)) : Array.isArray(state.integrations?.providers) ? state.integrations.providers : null; }

  // Status lights reflect only what the portal knows. Unknown is never shown as green.
  function statusLights() {
    const connection = state.demo ? { tone: 'unknown', state: 'aperçu hors ligne' }
      : state.mode === 'authenticated' ? { tone: 'ok', state: 'session vérifiée' }
      : state.mode === 'loading' ? { tone: 'unknown', state: 'inconnu' }
      : state.health === null ? { tone: 'bad', state: 'serveur injoignable' } : { tone: 'unknown', state: 'non connecté' };
    const email = state.health?.emailCodeConfigured === true ? { tone: 'warn', state: 'configuré · sans suivi de livraison' }
      : state.health?.emailCodeConfigured === false ? { tone: 'unknown', state: 'inactif' } : { tone: 'unknown', state: 'inconnu' };
    return [{ id: 'connexion', label: 'Connexion', ...connection }, { id: 'courriel', label: 'Courriel', ...email }, { id: 'sauvegarde', label: 'Sauvegarde', tone: 'unknown', state: 'non suivie ici' }];
  }
  function upcoming(days = 7) {
    const now = Date.now();
    return communicationSessions().filter(item => item.status !== 'cancelled' && new Date(item.scheduledAt).getTime() >= now && new Date(item.scheduledAt).getTime() <= now + days * DAY);
  }
  // ---------- Instruments: compact widget chips on a swipeable rail; each one opens its panel in the top drawer ----------
  function clockText(now = new Date()) {
    return { time: new Intl.DateTimeFormat('fr-CA', { hour: '2-digit', minute: '2-digit' }).format(now), day: new Intl.DateTimeFormat('fr-CA', { weekday: 'short', day: 'numeric', month: 'short' }).format(now) };
  }
  function nextAppointment() {
    const now = Date.now();
    return communicationSessions().filter(item => item.status !== 'cancelled' && new Date(item.scheduledAt).getTime() >= now).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))[0] || null;
  }
  // ---------- Linked home: one summary per dossier, so the person chooses a dossier and sees everything without hunting ----------
  const OVERVIEW_FRESH_MS = 60 * 1000, OVERVIEW_MAX = 24;
  function summarize(detail) {
    const docs = detail?.documents || [], sessions = detail?.communications?.sessions || [], now = Date.now();
    const live = sessions.filter(item => item.status !== 'cancelled' && new Date(item.scheduledAt).getTime() >= now).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt));
    const me = state.user?.subject;
    return {
      documents: docs.length, toVerify: docs.filter(doc => doc.reviewStatus !== 'controle_visuel').length,
      messages: (detail?.messages || []).length,
      submitted: (detail?.timeEntries || []).filter(entry => entry.status === 'submitted').reduce((sum, entry) => sum + (Number(entry.minutes) || 0), 0),
      toApprove: (detail?.timeEntries || []).filter(entry => entry.status === 'submitted' && entry.authorSubject !== me).length,
      next: live[0] || null, running: sessions.filter(item => item.ownTimer?.status === 'running').length,
      lastActivity: [...docs.map(doc => doc.createdAt), ...(detail?.messages || []).map(m => m.createdAt), ...sessions.map(item => item.createdAt)].filter(Boolean).sort().pop() || null,
    };
  }
  function caseSummary(id) {
    if (id === state.selectedId && state.detail) return summarize(state.detail);
    return state.overview[id]?.summary || null;
  }
  // Items that need attention in one dossier, from its summary (lawyers see time to validate; everyone sees pieces and meetings).
  // Lot 21 : « nouveautés » = pièces et échanges déposés par d'autres personnes depuis la dernière ouverture du dossier
  // (compte calculé par le serveur dans /api/cases; remis à zéro localement dès que le dossier est ouvert).
  function unreadLabel(item) {
    const u = item.unread; if (!u || !u.total) return '';
    const parts = [];
    if (u.documents) parts.push(`${u.documents} pièce${u.documents > 1 ? 's' : ''}`);
    if (u.messages) parts.push(`${u.messages} échange${u.messages > 1 ? 's' : ''}`);
    return `${u.total} nouveauté${u.total > 1 ? 's' : ''} : ${parts.join(', ')}`;
  }
  function clearUnread(id) { const row = state.cases.find(item => item.id === id); if (row?.unread?.total) row.unread = { documents: 0, messages: 0, total: 0 }; }
  function attention(item, summary) {
    if (!summary) return 0;
    const approver = ['owner', 'lawyer'].includes(item.role);
    return summary.toVerify + summary.running + (summary.next && new Date(summary.next.scheduledAt).getTime() <= Date.now() + 7 * DAY ? 1 : 0) + (approver ? summary.toApprove : 0);
  }
  // Loads the other dossiers once (then every minute at most), one request each, never in the preview. Silent on failure.
  // Lot 46 : les dossiers préparés par les personnes et prêts dans les domaines de l'avocat, sur son tableau de bord.
  // Même source que l'espace avocat (/api/lawyer/ready-cases) : titre, domaine, nombre de pièces; jamais les pièces.
  async function loadReadyCases(force = false) {
    if (state.demo || state.mode !== 'authenticated' || !state.capabilities?.lawyerSpace?.account || state.readyLoading) return;
    if (!force && state.readyAt > Date.now() - 60000) return;
    const sessionVersion = state.sessionVersion;
    state.readyLoading = true;
    try {
      const list = await api('/api/lawyer/ready-cases');
      if (sessionVersion !== state.sessionVersion) return;
      state.ready = { cases: Array.isArray(list?.cases) ? list.cases : [], total: Number(list?.cases?.length) || 0 };
    } catch (error) {
      if (sessionVersion !== state.sessionVersion) return;
      state.ready = { cases: [], total: 0, error: error.status === 402 ? 'trial' : 'error' };
    } finally {
      if (sessionVersion === state.sessionVersion) { state.readyLoading = false; state.readyAt = Date.now(); if (state.view === 'home' && state.mode === 'authenticated') render(); }
    }
  }
  // Lot 48 : l'instrument « Nouvelles demandes » devient « Dossiers prêts » pour l'avocat (hors réviseur des demandes).
  function readyChip() { return !state.demo && Boolean(state.capabilities?.lawyerSpace?.account) && !intakeReviewer(); }
  function readyCasesPanel() {
    if (state.demo || !state.capabilities?.lawyerSpace?.account || !state.ready) return '';
    const { body, more } = readyCasesBody(3), r = state.ready;
    return `<section class="panel cockpit-panel" id="ready-cases" aria-labelledby="ready-cases-title"><div class="panel-heading"><div><h2 id="ready-cases-title">Dossiers prêts à accepter</h2><p>Préparés par les personnes, dans vos domaines${esc(more)}.</p></div><span class="badge outline mono">${r.error ? '—' : r.total}</span></div><div class="panel-body">${body}<div class="tile-actions"><a class="button small" href="/avocat">${r.total && !r.error ? 'Voir et accepter' : 'Ouvrir l’espace avocat'} ${icon('arrow')}</a></div></div></section>`;
  }
  function readyCasesBody(limit) {
    const r = state.ready || { cases: [], total: 0 }, shown = r.cases.slice(0, limit);
    const brief = text => { const t = String(text || '').trim(); return t.length > 140 ? `${t.slice(0, 139)}…` : t; };
    const rows = shown.map(c => `<li class="queue-item"><span class="queue-icon">${icon('folder')}</span><span class="queue-text"><strong>${esc(c.title || 'Dossier sans titre')}</strong><small>${esc(c.domainLabel || 'Domaine à préciser')} · ${Number(c.documents) || 0} pièce${Number(c.documents) > 1 ? 's' : ''}</small>${c.summary ? `<small class="ready-brief">${esc(brief(c.summary))}</small>` : ''}</span><button type="button" class="button secondary small" data-action="ready-accept" data-id="${esc(c.id)}"${canMutate() ? '' : ' disabled'}>Accepter</button></li>`).join('');
    const body = r.error === 'trial' ? '<p class="table-empty">Votre période d’essai est terminée. Rouvrez votre accès dans l’espace avocat pour voir les dossiers prêts.</p>'
      : r.error ? '<p class="table-empty">Liste indisponible pour l’instant. Réessayez dans un moment.</p>'
      : rows ? `<ol class="queue-list">${rows}</ol>` : '<p class="table-empty">Aucun dossier prêt dans vos domaines pour l’instant. Les nouveaux arrivent ici dès qu’une personne déclare le sien prêt.</p>';
    const more = r.total > shown.length ? ` · ${r.total - shown.length} autre${r.total - shown.length > 1 ? 's' : ''}` : '';
    return { body, more };
  }
  // Lot 47 : accepter un dossier prêt sans quitter le tableau de bord, après un récapitulatif. Le serveur garde
  // toutes les règles (compte avocat, essai, domaine); la personne est avisée dans son dossier.
  function openAcceptReady(id) {
    const c = state.ready?.cases?.find(item => item.id === id);
    if (!c || !canMutate()) return;
    const n = Number(c.documents) || 0;
    showDialog('Accepter ce dossier', 'Vous devenez l’avocat du dossier. La personne en est avisée dans son dossier; les conditions du mandat se conviennent ensuite entre vous.', `<form id="ready-accept-form"><input type="hidden" name="caseId" value="${esc(c.id)}"><dl class="accept-recap"><dt>Dossier</dt><dd>${esc(c.title || 'Dossier sans titre')}</dd><dt>Domaine</dt><dd>${esc(c.domainLabel || 'Domaine à préciser')}</dd><dt>Résumé</dt><dd>${c.summary ? esc(c.summary) : '<em>Aucun résumé fourni.</em>'}</dd><dt>Pièces</dt><dd>${n} pièce${n > 1 ? 's' : ''}, visibles après l’acceptation</dd></dl>${formFooter('Accepter ce dossier')}</form>`);
  }
  async function submitAcceptReady(form) {
    if (!canMutate() || state.busy) return;
    state.busy = true;
    const button = form.querySelector('[type="submit"]'), errorNode = form.querySelector('.form-error');
    if (button) button.disabled = true; if (errorNode) errorNode.hidden = true;
    const sessionVersion = state.sessionVersion;
    try {
      const caseId = String(new FormData(form).get('caseId') || '');
      const accepted = await api('/api/lawyer/accept', { method: 'POST', body: JSON.stringify({ caseId }) });
      if (sessionVersion !== state.sessionVersion) return;
      state.cases = (await api('/api/cases')).cases || [];
      state.busy = false;
      if (dialog.open) dialog.close();
      notify(`Vous êtes maintenant l’avocat du dossier « ${accepted?.case?.title || 'accepté'} ». La personne en est avisée.`);
      void loadReadyCases(true);
      if (state.cases.some(item => item.id === caseId)) await loadCase(caseId, 'home', true);
      else render();
    } catch (error) {
      state.busy = false;
      if (button) button.disabled = false;
      if (errorNode?.isConnected) { errorNode.textContent = error.message; errorNode.hidden = false; } else notify(error.message, true);
      void loadReadyCases(true);
    }
  }
  async function loadOverview() {
    if (state.demo || state.mode !== 'authenticated' || state.overviewLoading) return;
    const now = Date.now(), sessionVersion = state.sessionVersion;
    const stale = state.cases.filter(item => item.id !== state.selectedId && !(state.overview[item.id]?.at > now - OVERVIEW_FRESH_MS)).slice(0, OVERVIEW_MAX);
    if (!stale.length) return;
    state.overviewLoading = true;
    try {
      for (const item of stale) {
        if (sessionVersion !== state.sessionVersion) return;
        try {
          const detail = await api(`/api/cases/${encodeURIComponent(item.id)}`);
          if (sessionVersion !== state.sessionVersion) return;
          if (detail) state.overview[item.id] = { summary: summarize(detail), at: Date.now() };
        } catch { /* one dossier unreachable: its row says « résumé indisponible » */ }
      }
    } finally {
      state.overviewLoading = false;
      if (sessionVersion === state.sessionVersion && state.view === 'home' && state.mode === 'authenticated') render();
    }
  }
  // The selected dossier is chosen here, in one tap, on the phone cockpit as on the desktop stage.
  function caseSwitcher() {
    if (!state.cases.length) return '';
    const pills = state.cases.map(item => {
      const on = item.id === state.selectedId, count = on ? 0 : attention(item, caseSummary(item.id));
      return `<button type="button" class="case-pill${on ? ' is-active' : ''}" data-action="cockpit-select-case" data-id="${esc(item.id)}"${on ? ' aria-current="true"' : ''} title="${esc(item.title)}"><span class="case-pill-ref mono">${esc(item.reference || 'Dossier')}</span><span class="case-pill-title">${esc(item.title)}</span>${count ? `<span class="case-pill-count mono" aria-label="${count} élément${count > 1 ? 's' : ''} en attente">${count}</span>` : ''}</button>`;
    }).join('');
    return `<nav class="case-switcher" id="case-switcher" aria-label="Choisir le dossier affiché"><span class="case-switcher-label">${icon('folder')}Dossier affiché${state.demo ? ' · fictif' : ''}</span><div class="case-pills" role="group">${pills}</div></nav>`;
  }
  // One line per dossier with its figures; the selected one is marked, the others load in the background.
  function casesOverview() {
    if (state.cases.length < 2 && !state.demo) return '';
    const rows = state.cases.map(item => {
      const on = item.id === state.selectedId, summary = caseSummary(item.id);
      const figures = !summary ? `<span class="overview-pending">${state.demo ? 'aperçu' : state.overview[item.id] ? 'résumé indisponible' : 'chargement…'}</span>`
        : [[summary.toVerify, 'à vérifier', 'documents'], [summary.messages, 'message', 'messages'], [summary.submitted ? duration(summary.submitted) : 0, 'temps soumis', 'time']]
          .filter(([value]) => value).map(([value, label, view]) => `<button type="button" class="overview-figure" data-action="open-case-view" data-id="${esc(item.id)}" data-section="${view}"><strong class="mono">${esc(String(value))}</strong> ${esc(typeof value === 'number' && value > 1 && label === 'message' ? 'messages' : label)}</button>`).join('')
          + (summary.next ? `<button type="button" class="overview-figure" data-action="open-case-view" data-id="${esc(item.id)}" data-section="communications" data-ref-kind="session" data-ref-id="${esc(summary.next.id)}">${icon(summary.next.kind === 'video' ? 'video' : 'phone')} ${esc(date(summary.next.scheduledAt, true))}</button>` : '')
          || '<span class="overview-pending">rien en attente</span>';
      return `<li class="overview-row${on ? ' is-active' : ''}"><button type="button" class="overview-case" data-action="cockpit-select-case" data-id="${esc(item.id)}"${on ? ' aria-current="true"' : ''}><span class="case-symbol">${icon('folder')}</span><span class="queue-text"><strong>${esc(item.title)}</strong><small>${esc(item.reference || 'Référence à préciser')} · ${esc(roleLabel(item.role))}${on ? ' · affiché' : ''}</small></span></button><div class="overview-figures">${item.unread?.total ? `<button type="button" class="overview-figure overview-new" data-action="open-case-view" data-id="${esc(item.id)}" data-section="${item.unread.documents ? 'documents' : 'messages'}" title="${esc(unreadLabel(item))}"><strong class="mono">${item.unread.total}</strong> ${item.unread.total > 1 ? 'nouveautés' : 'nouveauté'}</button>` : ''}${figures}</div></li>`;
    }).join('');
    return `<section class="panel cockpit-panel" id="cases-overview" aria-labelledby="cases-overview-title"><div class="panel-heading"><div><h2 id="cases-overview-title">Vue d’ensemble</h2><p>${state.demo ? 'Dossiers fictifs de l’aperçu.' : 'Tous vos dossiers, leurs chiffres, et un clic pour y aller.'}</p></div>${(total => total ? `<span class="badge wine" title="Pièces et échanges déposés par d’autres depuis votre dernière ouverture">${total} nouveauté${total > 1 ? 's' : ''}</span>` : '')(state.cases.reduce((sum, item) => sum + (item.unread?.total || 0), 0))}<span class="badge outline mono">${state.cases.length}</span></div><ul class="overview-list">${rows}</ul></section>`;
  }
  // Lines for the other dossiers, each one opening the right section of the right dossier.
  function linkedItems() {
    const items = [];
    for (const item of state.cases) {
      if (item.id === state.selectedId) continue;
      const summary = caseSummary(item.id);
      if (!summary) continue;
      const ref = item.reference || item.title;
      const go = (view, label, ref) => `<button type="button" class="button secondary small" data-action="open-case-view" data-id="${esc(item.id)}" data-section="${view}"${ref ? ` data-ref-kind="${esc(ref.kind)}" data-ref-id="${esc(ref.id)}"` : ''}>${label}</button>`;
      if (summary.running) items.push({ glyph: 'clock', title: `Chronomètre en cours · ${ref}`, sub: 'Pensez à l’arrêter à la fin de l’échange.', button: go('communications', 'Ouvrir') });
      if (summary.next && new Date(summary.next.scheduledAt).getTime() <= Date.now() + 7 * DAY) items.push({ glyph: summary.next.kind === 'video' ? 'video' : 'phone', title: `Rendez-vous : ${summary.next.title} · ${ref}`, sub: date(summary.next.scheduledAt, true), button: go('communications', 'Voir', { kind: 'session', id: summary.next.id }) });
      if (['owner', 'lawyer'].includes(item.role) && summary.toApprove) items.push({ glyph: 'check', title: `${summary.toApprove} temps à valider · ${ref}`, sub: 'Soumis par une autre personne', button: go('time', 'Valider') });
      if (summary.toVerify) items.push({ glyph: 'document', title: `${summary.toVerify} pièce${summary.toVerify > 1 ? 's' : ''} à vérifier · ${ref}`, sub: 'Provenance et lisibilité', button: go('documents', 'Vérifier') });
    }
    return items;
  }
  // Every value is computed from data already loaded; an instrument without a real value is left out (lot 106).
  function instruments() {
    const docs = state.detail?.documents || [];
    const lights = Object.fromEntries(statusLights().map(light => [light.id, light]));
    const submitted = (state.detail?.timeEntries || []).filter(entry => entry.status === 'submitted').reduce((sum, entry) => sum + entry.minutes, 0);
    const next = nextAppointment();
    // Lot 9 (18 novembre 2026) : huit instruments. L'heure, le dossier affiché, le nombre de dossiers et le voyant
    // courriel ont quitté la barre : ils sont déjà dans l'en-tête, le sélecteur de dossiers et le panneau « État ».
    return [
      { panel: 'pieces', glyph: 'document', label: 'Pièces à vérifier', value: state.detail ? String(docs.filter(doc => doc.reviewStatus !== 'controle_visuel').length) : '—' },
      { panel: 'temps', glyph: 'clock', label: 'Temps soumis', value: state.detail ? duration(submitted) : '—' },
      { panel: 'rendezvous', glyph: 'calendar', label: 'Prochain rendez-vous', value: !communicationReady() ? 'inconnu' : next ? date(next.scheduledAt, true) : 'aucun' },
      { panel: 'messages', glyph: 'message', label: 'Messages', value: state.detail ? String((state.detail.messages || []).length) : '—' },
      { panel: 'etat', tone: lights.connexion.tone, label: 'Connexion', value: lights.connexion.state },
      { panel: 'demandes', glyph: 'inbox', label: readyChip() ? 'Dossiers prêts' : 'Nouvelles demandes', value: intakeReviewer() ? window.BALive?.intakeCount?.() ?? '…' : readyChip() && state.ready && !state.ready.error ? String(state.ready.total) : null },
      { panel: 'echeances', glyph: 'calendar', label: 'Échéances · 7 jours', value: state.demo ? null : window.BALive?.deadlineWeek?.() ?? null },
      { action: 'mimt-board', glyph: 'phone', label: 'Téléphonie MIMT', value: mimtBadge() },
    ].filter(item => item.value !== null); // lot 106 : un instrument sans valeur réelle n'est pas affiché (plus de « bientôt »)
  }
  function chip(item) {
    const lead = item.tone ? `<i class="chip-dot" data-tone="${esc(item.tone)}" aria-hidden="true"></i>` : `<span class="chip-icon">${icon(item.glyph)}</span>`;
    const value = item.value === null ? '<span class="chip-soon">bientôt</span>' : `<span class="chip-value"${item.clock ? ' data-clock' : ''}>${esc(item.value)}</span>`;
    const control = item.action ? `data-action="${esc(item.action)}" aria-haspopup="dialog"` : `data-action="cockpit-drawer" data-panel="${esc(item.panel)}" aria-controls="cockpit-drawer" aria-expanded="${state.cockpitPanel === item.panel}"`;
    return `<button type="button" class="chip${item.value === null ? ' is-soon' : ''}${state.cockpitPanel && state.cockpitPanel === item.panel ? ' is-open' : ''}" ${control}>${lead}<span class="chip-label"${item.clock ? ' data-clock-day' : ''}>${esc(item.label)}</span>${value}</button>`;
  }
  const PANEL_TITLES = { dossiers: 'Dossiers accessibles', pieces: 'Pièces du dossier sélectionné', temps: 'Temps soumis au dossier', rendezvous: 'Rendez-vous du dossier', messages: 'Messages du dossier', etat: 'État des services', demandes: 'Nouvelles demandes', echeances: 'Échéances' };
  const PANEL_VIEWS = { dossiers: 'cases', pieces: 'documents', temps: 'time', rendezvous: 'communications', messages: 'messages' };
  function drawerRows(rows, empty) { return rows.length ? `<ul class="drawer-list">${rows.join('')}</ul>` : `<p class="drawer-empty">${esc(empty)}</p>`; }
  function drawerRow(glyph, title, sub, button = '') { return `<li><span class="queue-icon">${icon(glyph)}</span><span class="queue-text"><strong>${esc(title)}</strong><small>${esc(sub)}</small></span>${button}</li>`; }
  function drawerBody(panel) {
    const fictive = state.demo ? ' · fictif' : '';
    if (panel === 'dossiers') return drawerRows(state.cases.map(item => drawerRow('folder', item.title, `${item.reference || 'Référence à préciser'} · accès ${roleLabel(item.role).toLowerCase()}${fictive}`, item.id === state.selectedId ? '<span class="badge teal">Sélectionné</span>' : `<button type="button" class="button secondary small" data-action="cockpit-select-case" data-id="${esc(item.id)}">Choisir</button>`)), 'Aucun dossier accessible.');
    if (panel === 'pieces') return drawerRows((state.detail?.documents || []).map(doc => drawerRow(KIND_ICONS[docKind(doc)], doc.name, `${SOURCE_LABELS[doc.sourceType] || 'Type à préciser'} · ${doc.reviewStatus === 'controle_visuel' ? 'contrôle visuel déclaré' : 'à vérifier'} · ${date(doc.createdAt)}`, `<button type="button" class="button secondary small" data-action="preview" data-id="${esc(doc.id)}">Provenance</button>`)), state.detail ? 'Aucune pièce dans ce dossier.' : 'Aucun dossier sélectionné.');
    if (panel === 'temps') return drawerRows((state.detail?.timeEntries || []).map(entry => drawerRow('clock', entry.description, `${duration(entry.minutes)} · ${entry.status === 'approved' ? 'validé' : 'soumis'} · ${date(entry.createdAt)}`)), 'Aucune entrée de temps dans ce dossier.') + '<p class="drawer-note">Aucune facturation automatique.</p>';
    if (panel === 'rendezvous') return drawerRows([...communicationSessions()].sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)).map(item => drawerRow(item.kind === 'video' ? 'video' : 'phone', item.title, `${date(item.scheduledAt, true)} · ${item.status === 'cancelled' ? 'annulé' : kindLabel(item.kind).toLowerCase()}`)), communicationReady() ? 'Aucun rendez-vous dans ce dossier.' : 'Liste des rendez-vous indisponible.');
    if (panel === 'messages') return drawerRows([...(state.detail?.messages || [])].slice(-5).reverse().map(message => drawerRow('message', String(message.body || '').slice(0, 140), `${message.authorSubject === state.user?.subject ? 'Vous' : message.authorSubject || 'Auteur non précisé'} · ${date(message.createdAt, true)}`)), 'Aucun message dans ce dossier.');
    if (panel === 'etat') return drawerRows(statusLights().map(light => `<li><i class="chip-dot" data-tone="${esc(light.tone)}" aria-hidden="true"></i><span class="queue-text"><strong>${esc(light.label)} : ${esc(light.state)}</strong><small>${esc({ connexion: 'Vert seulement quand le serveur a vérifié la session.', courriel: 'La configuration ne prouve pas la livraison des courriels.', sauvegarde: 'Le portail ne suit pas l’état des sauvegardes ici.' }[light.id])}</small></span></li>`), '');
    if (panel === 'demandes' && intakeReviewer() && window.BALive) return '<div data-live="intake-counts" aria-live="polite"></div>';
    if (panel === 'demandes' && readyChip()) { if (!state.ready) { void loadReadyCases(); return '<p class="drawer-empty">Chargement des dossiers prêts…</p>'; } const { body } = readyCasesBody(8); return `${body}<div class="tile-actions"><a class="button small" href="/avocat">Ouvrir l’espace avocat ${icon('arrow')}</a></div>`; }
    if (panel === 'demandes') return '<p class="drawer-empty">Les nouvelles demandes sont réservées à l’équipe qui les examine, et les dossiers prêts à l’espace avocat.</p>';
    if (panel === 'echeances') return !state.demo && window.BALive ? '<div data-live="deadline-week" aria-live="polite"></div>' : `<p class="drawer-empty">Les échéances se lisent dans un dossier réel, après connexion. Rendez-vous à 7 jours dans ce dossier : ${communicationReady() ? upcoming().length : 'inconnu'}.</p>`;
    return '';
  }
  function cockpitDrawer() {
    const panel = state.cockpitPanel;
    if (!panel || !PANEL_TITLES[panel]) return '<section class="cockpit-drawer" id="cockpit-drawer" aria-label="Panneau des instruments" hidden></section>';
    const view = PANEL_VIEWS[panel];
    return `<section class="cockpit-drawer is-open" id="cockpit-drawer" role="region" aria-labelledby="cockpit-drawer-title"><div class="drawer-head"><h2 id="cockpit-drawer-title">${esc(panel === 'demandes' && readyChip() ? 'Dossiers prêts à accepter' : PANEL_TITLES[panel])}${state.demo ? ' · fictif' : ''}</h2>${view ? `<button type="button" class="button subtle small" data-view="${view}">Ouvrir la section ${icon('arrow')}</button>` : ''}<button type="button" class="icon-button" data-action="cockpit-drawer-close" aria-label="Fermer le panneau">${icon('close')}</button></div><div class="drawer-body">${drawerBody(panel)}</div></section>`;
  }
  function cockpitRail() {
    return `<div class="instrument-deck" id="instrument-deck"><div class="rail-wrap"><button type="button" class="rail-arrow" data-action="rail-prev" aria-label="Instruments précédents" aria-controls="cockpit-dials"><span class="rail-chevron" aria-hidden="true">‹</span></button><div class="widget-rail" id="cockpit-dials" role="group" aria-label="Instruments du tableau de bord : flèches gauche et droite pour passer de l’un à l’autre" data-no-swipe>${instruments().map(chip).join('')}</div><button type="button" class="rail-arrow" data-action="rail-next" aria-label="Instruments suivants" aria-controls="cockpit-dials"><span class="rail-chevron" aria-hidden="true">›</span></button></div>${cockpitDrawer()}</div>`;
  }
  function toggleDrawer(panel) {
    state.cockpitPanel = state.cockpitPanel === panel || !PANEL_TITLES[panel] ? null : panel;
    render();
    document.querySelector?.(`#cockpit-dials [data-panel="${panel}"]`)?.focus({ preventScroll: true });
  }
  function closeDrawer(returnFocus = true) {
    const panel = state.cockpitPanel;
    if (!panel) return;
    state.cockpitPanel = null; render();
    if (returnFocus) document.querySelector?.(`#cockpit-dials [data-panel="${panel}"]`)?.focus({ preventScroll: true });
  }
  function reducedMotion() { return typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches; }
  function scrollRail(direction) {
    const rail = document.getElementById('cockpit-dials');
    rail?.scrollBy?.({ left: direction * Math.max(160, (rail.clientWidth || 0) * 0.8), behavior: reducedMotion() ? 'auto' : 'smooth' });
  }
  // Arrow keys, Home and End move between chips; the rail follows the focus.
  function railKey(event) {
    const chips = [...(document.querySelectorAll('#cockpit-dials .chip') || [])];
    const at = chips.indexOf(event.target);
    if (at < 0 || !['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return false;
    event.preventDefault?.();
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? chips.length - 1 : Math.max(0, Math.min(chips.length - 1, at + (event.key === 'ArrowRight' ? 1 : -1)));
    chips[next].focus?.();
    chips[next].scrollIntoView?.({ inline: 'nearest', block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' });
    return true;
  }
  // The clock instrument updates its own text only; nothing else re-renders.
  window.setInterval?.(() => { const now = clockText(); document.querySelectorAll('[data-clock]').forEach(node => { node.textContent = now.time; }); document.querySelectorAll('[data-clock-day]').forEach(node => { node.textContent = now.day; }); }, 20000);
  // One line per item needing attention, each with a direct action, built from the loaded dossier only.
  function workItems() {
    const items = [];
    const me = state.user?.subject;
    if (!state.cases.length) items.push({ glyph: 'folder', title: 'Créer votre premier dossier', sub: 'Aucun dossier accessible pour l’instant.', button: `<button type="button" class="button small" data-action="new-case"${canMutate() ? '' : ' disabled'}>Créer</button>` });
    for (const provider of cockpitProviders() || []) if (provider.state === 'reconnect_required') items.push({ glyph: 'link', title: `Reconnecter ${provider.label}`, sub: 'Le fournisseur a refusé le renouvellement de l’accès.', button: `<button type="button" class="button small" data-action="cockpit-integration" data-id="${esc(provider.id)}">Reconnecter</button>` });
    for (const item of communicationSessions().filter(session => session.ownTimer?.status === 'running')) items.push({ glyph: 'clock', title: `Chronomètre en cours : ${item.title}`, sub: 'Pensez à l’arrêter à la fin de l’échange.', button: `<button type="button" class="button secondary small" data-view="communications" data-ref-kind="session" data-ref-id="${esc(item.id)}">Ouvrir</button>` });
    for (const item of upcoming().sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt))) items.push({ glyph: item.kind === 'video' ? 'video' : 'phone', title: `Rendez-vous : ${item.title}`, sub: date(item.scheduledAt, true), button: `<button type="button" class="button secondary small" data-view="communications" data-ref-kind="session" data-ref-id="${esc(item.id)}">Voir</button>` });
    if (canApprove()) {
      for (const entry of (state.detail?.timeEntries || []).filter(entry => entry.status === 'submitted' && entry.authorSubject !== me)) items.push({ glyph: 'check', title: `Temps à valider : ${entry.description}`, sub: `${duration(entry.minutes)} · par ${personName(entry.authorSubject)}`, button: `<button type="button" class="button secondary small" data-view="time" data-ref-kind="time" data-ref-id="${esc(entry.id)}">Valider</button>` });
      for (const entry of (state.detail?.usage?.entries || []).filter(entry => entry.status === 'submitted' && !entry.needsReview && entry.authorSubject !== me)) items.push({ glyph: 'check', title: 'Usage à valider en interne', sub: `${elapsed(entry.seconds)} · par ${personName(entry.authorSubject)}`, button: `<button type="button" class="button secondary small" data-view="usage" data-ref-kind="usage" data-ref-id="${esc(entry.id)}">Valider</button>` });
    }
    for (const doc of (state.detail?.documents || []).filter(doc => doc.reviewStatus !== 'controle_visuel')) items.push({ glyph: KIND_ICONS[docKind(doc)], title: `Pièce à vérifier : ${doc.name}`, sub: SOURCE_LABELS[doc.sourceType] || 'Provenance à préciser', button: `<button type="button" class="button secondary small" data-action="preview" data-id="${esc(doc.id)}">Vérifier</button>` });
    // Lot 23 : pièces fournies par le client à vérifier (dossier affiché) et échéances des 7 prochains jours (tous les
    // dossiers), lues par live.js une fois chargées; rien tant que le serveur n'a pas répondu.
    const extras = state.demo ? null : window.BALive?.workExtras?.();
    if (extras?.requests?.canRequest) for (const r of extras.requests.requests.filter(r => r.status === 'provided')) items.push({ glyph: 'document', title: `Pièce fournie à vérifier : ${r.title}`, sub: r.documentName ? `Pièce jointe : ${r.documentName}` : 'Réponse écrite du client', button: `<button type="button" class="button secondary small" data-view="documents" data-ref-kind="request" data-ref-id="${esc(r.id)}">Vérifier</button>` });
    for (const d of extras?.deadlines || []) items.push({ glyph: 'calendar', title: `Échéance : ${d.title}`, sub: `${d.dueDate}${d.dueTime ? ` à ${d.dueTime}` : ''} · ${d.caseTitle || ''}${d.overdue ? ' · dépassée' : d.daysLeft === 0 ? ' · aujourd’hui' : ''}`, button: `<button type="button" class="button ${d.overdue ? '' : 'secondary '}small" data-action="open-case-view" data-id="${esc(d.caseId)}" data-section="communications" data-ref-kind="deadline" data-ref-id="${esc(d.id)}">Voir</button>` });
    // Then the other dossiers, once their summary is loaded: the queue covers everything the person has access to.
    items.push(...linkedItems());
    return items;
  }
  function workQueue() {
    const items = workItems(), shown = items.slice(0, 8);
    const rows = shown.map(item => `<li class="queue-item"><span class="queue-icon">${icon(item.glyph)}</span><span class="queue-text"><strong>${esc(item.title)}</strong><small>${esc(item.sub)}</small></span>${item.button}</li>`).join('');
    const linked = state.cases.filter(item => item.id !== state.selectedId && caseSummary(item.id)).length;
    const where = state.detail ? `${currentCase()?.title || ''}${linked ? ` et ${linked} autre${linked > 1 ? 's' : ''} dossier${linked > 1 ? 's' : ''}` : ''}${state.demo ? ' · fictif' : ''}` : 'Aucun dossier sélectionné';
    return `<section class="panel cockpit-panel" id="work-queue" aria-labelledby="work-queue-title"><div class="panel-heading"><div><h2 id="work-queue-title">File de travail</h2><p>${esc(where)}</p></div><span class="badge outline mono">${items.length}</span></div>${rows ? `<ol class="queue-list">${rows}</ol>` : '<p class="table-empty">Rien en attente dans vos dossiers.</p>'}${items.length > shown.length ? `<p class="queue-more">${items.length - shown.length} autre${items.length - shown.length > 1 ? 's' : ''} élément${items.length - shown.length > 1 ? 's' : ''} : ouvrez le dossier pour tout voir.</p>` : ''}</section>`;
  }
  function activityEntries() {
    const entries = [];
    const add = (at, glyph, text, sub) => { if (at && !Number.isNaN(new Date(at).getTime())) entries.push({ at, glyph, text, sub }); };
    const who = personName;
    for (const doc of state.detail?.documents || []) add(doc.createdAt, 'document', `Pièce ajoutée : ${doc.name}`, `Version ${doc.versionNumber || 1}`);
    for (const message of state.detail?.messages || []) add(message.createdAt, 'message', 'Message au dossier', `Par ${who(message.authorSubject)}`);
    for (const entry of state.detail?.timeEntries || []) { add(entry.createdAt, 'clock', `Temps soumis : ${duration(entry.minutes)}`, `Par ${who(entry.authorSubject)}`); add(entry.approvedAt, 'check', `Temps validé : ${duration(entry.minutes)}`, 'Validation enregistrée'); }
    for (const entry of state.detail?.usage?.entries || []) add(entry.createdAt, 'clock', `Durée enregistrée : ${elapsed(entry.seconds)}`, 'Chronomètre manuel');
    for (const session of communicationSessions()) add(session.createdAt, 'calendar', `Rendez-vous planifié : ${session.title}`, `Prévu le ${date(session.scheduledAt, true)}`);
    if (!state.demo) for (const provider of cockpitProviders() || []) add(provider.connection?.connectedAt, 'link', `Compte relié : ${provider.label}`, 'Vos intégrations');
    return entries.sort((a, b) => new Date(b.at) - new Date(a.at)).slice(0, 8);
  }
  function activityFeed() {
    const entries = activityEntries();
    const body = entries.length ? `<ol class="activity-list">${entries.map(entry => `<li><span class="activity-dot">${icon(entry.glyph)}</span><span><strong>${esc(entry.text)}</strong><small><time datetime="${esc(entry.at)}">${esc(date(entry.at, true))}</time> · ${esc(entry.sub)}</small></span></li>`).join('')}</ol>` : '<p class="table-empty">Aucune activité enregistrée dans le dossier sélectionné.</p>';
    return `<section class="panel cockpit-panel" id="activity-feed" aria-labelledby="activity-title"><div class="panel-heading"><div><h2 id="activity-title">Activité récente</h2><p>${state.demo ? 'Événements fictifs de l’aperçu.' : 'Dossier sélectionné et vos intégrations.'}</p></div></div>${body}</section>`;
  }
  const PROVIDER_STATES = { ...Object.fromEntries(Object.entries(INTEGRATION_STATES).map(([key, [label, tone]]) => [key, { label, tone }])), demo: { label: 'Aperçu', tone: 'neutral' } };
  function providerState(provider) {
    if (provider.state === 'planned' || (provider.state === 'not_configured' && provider.status === 'planned')) return { label: 'Non offert', tone: 'neutral' };
    return PROVIDER_STATES[provider.state] || { label: 'À vérifier', tone: 'neutral' };
  }
  function cockpitIntegrations() {
    const providers = cockpitProviders();
    // Lot 9 : seuls les comptes reliés, à reconnecter ou prêts à connecter ont une tuile; le reste (accès
    // développeur à créer, « bientôt ») tient en une ligne. L'aperçu montre tout le catalogue.
    // 30 nov. : chaque intégration construite garde sa tuile, avec son état réel; les comptes prêts passent devant.
    const ready = provider => state.demo || ['connected', 'reconnect_required', 'active_on_server', 'available'].includes(provider.state);
    const linked = providers ? providers.filter(ready) : [];
    const others = [];
    const cards = (providers ? [...linked, ...providers.filter(provider => !ready(provider))] : []).map(provider => { const s = providerState(provider); return `<button type="button" class="integration-tile" data-action="cockpit-integration" data-id="${esc(provider.id)}" aria-haspopup="dialog"><span class="tile-icon">${icon(INTEGRATION_ICONS[provider.category] || 'layers')}</span><span class="tile-text"><strong>${esc(provider.label)}</strong><span class="badge ${esc(s.tone)}">${esc(s.label)}</span></span></button>`; }).join('');
    const mimt = `<button type="button" class="integration-tile mimt-integration" data-action="mimt-board" aria-haspopup="dialog"><span class="tile-icon">${icon('phone')}</span><span class="tile-text"><strong>Téléphonie MIMT</strong><span class="badge neutral">${esc(mimtBadge())}</span></span></button>`;
    return `<section class="panel cockpit-panel" id="cockpit-integrations" aria-labelledby="cockpit-integrations-title"><div class="panel-heading"><div><h2 id="cockpit-integrations-title">Intégrations</h2><p>${state.demo ? 'Catalogue de l’aperçu : aucune connexion possible ici.' : linked.length ? `${linked.length} compte${linked.length > 1 ? 's' : ''} relié${linked.length > 1 ? 's' : ''} ou prêt${linked.length > 1 ? 's' : ''} à relier.` : 'Aucun compte relié pour l’instant.'}</p></div><button type="button" class="button secondary small" data-view="integrations">${linked.length ? 'Tout voir' : 'Relier un service'}</button></div><div class="integration-tiles">${mimt}${cards}</div>${providers ? (others.length ? `<p class="integration-more">${others.length} service${others.length > 1 ? 's' : ''} à relier depuis la section Intégrations : ${esc(others.map(provider => provider.label).join(', '))}. Chaque connexion explique d’abord ce qui est partagé.</p>` : '') : '<p class="integration-more">Le serveur n’a pas renvoyé la liste des autres intégrations.</p>'}</section>`;
  }
  // Desktop workspace (31 October 2026, Juriste): on wide screens the home becomes a three-pane work surface in the
  // spirit of Teams: dossiers on the left, the selected dossier on the stage, the guide and calls on the right.
  // The phone keeps the cockpit (the future mobile app is for capturing and uploading); real work happens here.
  // Every figure comes from loaded data; nothing is invented, and what is not connected says « bientôt » or « à venir ».
  function desktop() { return typeof window.matchMedia === 'function' && window.matchMedia('(min-width: 1180px)').matches; }
  const wsMemory = { query: '' };
  function initials(text) {
    const skip = new Set(['dossier', 'fictif', 'fictive', 'me', 'mtre', 'maitre', 'le', 'la', 'les', 'de', 'des', 'du', 'd', 'l', 'un', 'une', 'et', 'en', 'au', 'aux', 'pour']);
    const all = String(text || '').replace(/[^\p{L}\p{N} ]/gu, ' ').split(/\s+/u).filter(Boolean);
    const kept = all.filter(word => !skip.has(fold(word)));
    const words = kept.length ? kept : all;
    return ((words[0]?.[0] || 'D') + (words[1]?.[0] || '')).toLocaleUpperCase('fr');
  }
  function wsCaseRows() {
    const q = fold(wsMemory.query).trim();
    const cases = state.cases.filter(item => !q || fold(`${item.title} ${item.reference}`).includes(q));
    if (!state.cases.length) return '<p class="ws-empty">Aucun dossier accessible pour l’instant.</p>';
    if (!cases.length) return '<p class="ws-empty">Aucun dossier ne correspond au filtre.</p>';
    return `<ul class="ws-cases">${cases.map((item, i) => {
      const on = item.id === state.selectedId;
      return `<li><button type="button" class="ws-case${on ? ' is-active' : ''}" data-action="ws-select" data-id="${esc(item.id)}"${on ? ' aria-current="true"' : ''} data-i="${i}"><span class="ws-case-mark" data-hue="${i % 5}" aria-hidden="true">${esc(initials(item.title))}</span><span class="ws-case-text"><strong>${esc(item.title)}</strong><small>${esc(item.reference || 'Référence à préciser')} · ${esc(clientOf(item) || roleLabel(item.role))}</small></span>${on ? '<span class="ws-live" aria-hidden="true"></span>' : `${item.unread?.total ? `<span class="ws-case-new mono" title="${esc(unreadLabel(item))}" aria-label="${esc(unreadLabel(item))}">${item.unread.total}</span>` : ''}${(count => count ? `<span class="ws-case-count mono" aria-label="${count} élément${count > 1 ? 's' : ''} en attente">${count}</span>` : '')(attention(item, caseSummary(item.id)))}`}</button></li>`;
    }).join('')}</ul>`;
  }
  function wsList() {
    return `<section class="ws-pane ws-list" aria-labelledby="ws-list-title"><div class="ws-pane-head"><h2 id="ws-list-title">Dossiers <span class="ws-count mono">${state.cases.length}</span></h2><button type="button" class="icon-button" data-action="new-case" aria-label="Nouveau dossier" title="Nouveau dossier"${canMutate() ? '' : ' disabled'}>${icon('plus')}</button></div><div class="ws-filter"><label class="sr-only" for="ws-filter">Filtrer les dossiers</label>${icon('search')}<input id="ws-filter" type="search" maxlength="80" autocomplete="off" placeholder="Filtrer les dossiers" value="${esc(wsMemory.query)}"></div><div id="ws-case-rows">${wsCaseRows()}</div><p class="ws-list-foot">${state.demo ? 'Aperçu : dossiers fictifs.' : 'Selon vos habilitations, dossier par dossier.'}</p></section>`;
  }
  function wsProgress() {
    if (!state.demo && !state.cases.length) return ''; // Lot 46 : sans dossier, rien à préparer ni à choisir
    const docs = state.detail?.documents || [];
    const checked = docs.filter(doc => doc.reviewStatus === 'controle_visuel').length;
    const pct = docs.length ? Math.round(checked * 100 / docs.length) : 0;
    const todo = docs.length - checked;
    const next = !state.detail ? 'Choisissez un dossier dans la liste.' : !docs.length ? 'Ajoutez une première pièce au dossier.' : todo ? `Vérifier ${todo} pièce${todo > 1 ? 's' : ''} : provenance et lisibilité.` : 'Toutes les pièces ont un contrôle visuel. Préparez vos questions pour l’avocat.';
    const ring = `<div class="ws-ring" data-p="${pct}" role="img" aria-label="${docs.length ? `${checked} pièce${checked > 1 ? 's' : ''} contrôlée${checked > 1 ? 's' : ''} sur ${docs.length}` : 'Aucune pièce'}"><span class="mono">${docs.length ? `${pct}<small>%</small>` : '—'}</span></div>`;
    return `<section class="ws-hero ws-glow" aria-labelledby="ws-hero-title">${ring}<div class="ws-hero-text"><span class="eyebrow">PRÉPARATION DU DOSSIER</span><h2 id="ws-hero-title">${esc(next)}</h2><p>Pièces avec un contrôle visuel, sur l’ensemble des pièces du dossier. Ce n’est pas une évaluation juridique.</p><div class="tile-actions"><button type="button" class="button small" ${canMutate() && state.selectedId ? 'data-action="upload"' : 'data-view="documents"'}>${icon('upload')}Ajouter une pièce</button><button type="button" class="button secondary small" data-view="documents">${icon('document')}Ouvrir les pièces</button></div></div></section>`;
  }
  function wsStage() {
    const item = currentCase();
    const tabs = [['home', 'Aperçu'], ['timeline', 'Chronologie'], ['documents', 'Pièces'], ['live', 'Appels et vidéo'], ['messages', 'Échanges'], ['communications', 'Rendez-vous'], ['time', 'Temps'], ['journal', 'Journal et actes'], ['search', 'Recherche']];
    const tabbar = `<nav class="ws-tabs" aria-label="Sections du dossier">${tabs.map(([view, label]) => view === 'home' ? `<span class="ws-tab is-active" aria-current="page">${esc(label)}</span>` : `<button type="button" class="ws-tab" data-view="${view}">${esc(label)}</button>`).join('')}</nav>`;
    const head = item ? `<div class="ws-stage-head"><span class="ws-case-mark large" aria-hidden="true">${esc(initials(item.title))}</span><div class="ws-stage-title"><span class="eyebrow">${state.demo ? 'DOSSIER FICTIF' : 'DOSSIER'}</span><h1>${esc(item.title)}</h1><p><span class="mono">${esc(item.reference || 'Référence à préciser')}</span> · ${esc(roleLabel(item.role))}</p>${casePeople()}</div></div>` : `<div class="ws-stage-head"><div class="ws-stage-title"><span class="eyebrow">ESPACE DE TRAVAIL</span><h1>Bonjour.</h1><p>${state.cases.length ? 'Choisissez un dossier à gauche pour l’ouvrir ici.' : 'Créez votre premier dossier pour commencer.'}</p></div></div>`;
    const banner = tutorialMemory.status === 'unseen' ? `<div class="tour-banner" role="region" aria-label="Visite guidée"><span class="tile-icon">${icon('compass')}</span><p><strong>Nouveau : l’espace de travail</strong>Une visite de deux minutes présente chaque zone. Vous pouvez la passer.</p><div class="tile-actions"><button type="button" class="button small" data-action="tutorial-start">Commencer</button><button type="button" class="button subtle small" data-action="tutorial-dismiss">Plus tard</button></div></div>` : '';
    // Client side: one clear next step, four large actions and the pieces the lawyer is waiting for. Nothing else.
    if (item && state.detail && !state.demo && isClientSide()) return `<section class="ws-pane ws-stage" aria-label="Dossier sélectionné">${head}${tabbar}${caseReadiness()}${caseFiche()}<section class="client-home" data-live="client-home" aria-label="Votre dossier"></section><section class="panel cockpit-panel live-panel" data-live="case-requests" aria-label="Pièces demandées"></section><section class="panel cockpit-panel live-panel" data-live="case-deadlines" aria-label="Échéances du dossier"></section><section class="panel cockpit-panel live-panel" data-live="call-verify" aria-label="Vérifier qui vous appelle"></section>${readOnlyNote()}</section>`;
    const requestsPanel = item && state.detail && !state.demo ? '<section class="panel cockpit-panel live-panel" data-live="case-requests" aria-label="Pièces demandées"></section><section class="panel cockpit-panel live-panel" data-live="case-deadlines" aria-label="Échéances du dossier"></section><section class="panel cockpit-panel live-panel" data-live="case-signatures" aria-label="Signature électronique" hidden></section><section class="panel cockpit-panel live-panel" data-live="case-clio" aria-label="Clio Manage" hidden></section>' : '';
    // Lot 9 : la liste de gauche choisit déjà le dossier (plus de pastilles ici); la prochaine étape vient d'abord,
    // les instruments ensuite, puis la file de travail; la vue d'ensemble et les intégrations ferment la page.
    return `<section class="ws-pane ws-stage" aria-label="Dossier sélectionné">${head}${tabbar}${banner}${wsProgress()}${caseReadiness()}${caseFiche()}${cockpitRail()}${requestsPanel}${state.detail && !state.demo ? '<section class="panel cockpit-panel live-panel" data-live="call-verify" aria-label="Vérifier qui vous appelle"></section>' : ''}${readyCasesPanel()}<div class="cockpit-grid">${workQueue()}${activityFeed()}</div>${casesOverview()}${cockpitIntegrations()}${readOnlyNote()}</section>`;
  }
  function wsContext() {
    const next = upcoming(30).sort((a, b) => new Date(a.scheduledAt) - new Date(b.scheduledAt)).slice(0, 3);
    const meetings = next.length ? `<ul class="ws-meetings">${next.map(item => `<li><span class="ws-meeting-icon">${icon(item.kind === 'video' ? 'video' : 'phone')}</span><span><strong>${esc(item.title)}</strong><small><time datetime="${esc(item.scheduledAt)}">${esc(date(item.scheduledAt, true))}</time></small></span></li>`).join('')}</ul>` : '<p class="ws-empty">Aucun rendez-vous planifié dans les 30 prochains jours.</p>';
    return `<aside class="ws-pane ws-context" aria-label="Guide, appels et rendez-vous"><section class="ws-card ws-guide ws-glow" aria-labelledby="ws-guide-title"><div class="ws-guide-top">${guideRobot('small')}<div><span class="eyebrow">GUIDE</span><h2 id="ws-guide-title">Le guide BesoinAvocat</h2></div></div><p class="ws-guide-quote">${esc(GUIDE_TEXT)}</p><button type="button" class="ws-ask" data-action="guide-open">${icon('spark')}<span>Demander au guide</span>${assistantReady() ? '<span class="badge teal">IA</span>' : ''}</button><p class="ws-fine">${esc(GUIDE_DISCLAIMER)}</p></section><section class="ws-card" aria-labelledby="ws-call-title"><h2 id="ws-call-title" class="ws-card-title">Joindre un avocat</h2><button type="button" class="ws-call" ${state.detail ? 'data-view="live"' : 'data-action="mimt-board" aria-haspopup="dialog"'}><span class="ws-call-icon">${icon('phone')}</span><span><strong>Appeler · Téléphonie MIMT</strong><small>Appels par MIMT et vidéo du dossier</small></span><span class="badge neutral">${esc(callBadge())}</span></button><button type="button" class="ws-call team" data-view="equipe"><span class="ws-call-icon">${icon('team')}</span><span><strong>Équipe · appel de groupe</strong><small>Le premier avocat qui accepte répond</small></span><span class="badge neutral">${esc(callBadge())}</span></button><p class="ws-fine">${!mimtConnected() ? 'Aucun appel n’est lancé tant que la clé MIMT Connect n’est pas configurée sur le serveur.' : frontPublicLine() ? 'Heures et durées attestées par MIMT, versées au journal du dossier.' : 'Appels entre membres par MIMT. La ligne publique (855) 3-AVOCAT n’est pas encore configurée : le public ne peut pas encore appeler.'}</p></section><section class="ws-card" aria-labelledby="ws-meet-title"><div class="ws-card-row"><h2 id="ws-meet-title" class="ws-card-title">À venir</h2><button type="button" class="text-button" data-view="communications">Tout voir ${icon('arrow')}</button></div>${meetings}</section></aside>`;
  }
  // The CSP forbids style attributes; custom properties are set through the CSSOM after rendering instead.
  function paintWorkspace(root) {
    root?.querySelectorAll?.('.ws-case[data-i]').forEach(node => node.style.setProperty('--i', node.dataset.i));
    root?.querySelectorAll?.('.ws-ring[data-p]').forEach(node => node.style.setProperty('--p', node.dataset.p));
  }
  function workspaceView() {
    return `<div class="ws" id="ws">${wsList()}${wsStage()}${wsContext()}</div>`;
  }
  function cockpitView() {
    const banner = tutorialMemory.status === 'unseen' ? `<div class="tour-banner" role="region" aria-label="Visite guidée"><span class="tile-icon">${icon('compass')}</span><p><strong>Nouveau : le tableau de bord</strong>Une visite de deux minutes présente chaque zone. Vous pouvez la passer.</p><div class="tile-actions"><button type="button" class="button small" data-action="tutorial-start">Commencer</button><button type="button" class="button subtle small" data-action="tutorial-dismiss">Plus tard</button></div></div>` : '';
    const greeting = state.demo ? 'Aperçu en lecture seule, avec des données fictives.' : 'Vos dossiers, vos pièces et ce qui demande votre attention.';
    if (state.detail && !state.demo && isClientSide()) {
      const item = currentCase();
      return `<div class="cockpit client-cockpit"><div class="intro cockpit-intro"><div><span class="eyebrow">VOTRE DOSSIER</span><h1>${esc(item?.title || 'Votre dossier')}</h1><p>Tout ce que votre avocat attend de vous, au même endroit.</p></div></div>${caseReadiness()}${caseFiche()}<section class="client-home" data-live="client-home" aria-label="Votre dossier"></section><section class="panel cockpit-panel live-panel" data-live="case-requests" aria-label="Pièces demandées"></section><section class="panel cockpit-panel live-panel" data-live="case-deadlines" aria-label="Échéances du dossier"></section><section class="panel cockpit-panel live-panel" data-live="call-verify" aria-label="Vérifier qui vous appelle"></section>${readOnlyNote()}</div>`;
    }
    const requestsPanel = state.detail && !state.demo ? '<section class="panel cockpit-panel live-panel" data-live="case-requests" aria-label="Pièces demandées"></section><section class="panel cockpit-panel live-panel" data-live="case-deadlines" aria-label="Échéances du dossier"></section><section class="panel cockpit-panel live-panel" data-live="case-signatures" aria-label="Signature électronique" hidden></section><section class="panel cockpit-panel live-panel" data-live="case-clio" aria-label="Clio Manage" hidden></section>' : '';
    // Lot 9 : accueil, choix du dossier, instruments, puis ce qui demande une action; les tuiles de texte ont disparu
    // (appels, rappel et Équipe restent dans le menu d'aide et les sections Appels et vidéo / Équipe).
    return `<div class="cockpit"><div class="intro cockpit-intro"><div><span class="eyebrow">TABLEAU DE BORD</span><h1>Bonjour.</h1><p>${esc(greeting)}</p></div><div class="intro-actions">${tutorialMemory.status === 'unseen' ? '' : `<button class="button subtle small" data-action="tutorial-start">${icon('compass')}Revoir la visite</button>`}<button class="button small" data-action="new-case"${canMutate() ? '' : ' disabled'}>${icon('plus')}Nouveau dossier</button></div></div>${banner}${caseSwitcher()}${caseReadiness()}${caseFiche()}${cockpitRail()}${casesOverview()}${requestsPanel}${readyCasesPanel()}<div class="cockpit-grid">${workQueue()}${activityFeed()}</div>${cockpitIntegrations()}${quickSearch()}${readOnlyNote()}</div>`;
  }
  // Annuaire des clients (lot 17b) : les personnes clientes des dossiers où l'on est avocat ou responsable. Aucune fiche
  // n'est inventée : le nom et le courriel viennent du compte de la personne, le reste de ses dossiers.
  const DEMO_CLIENTS = [{ subject: 'demo-client', name: 'Personne cliente — fictive', email: 'exemple@besoinavocat.ca', since: '2026-10-10T16:00:00Z', lastActivity: '2026-10-13T16:00:00Z',
    cases: [{ id: 'demo-preparation', title: 'Préparer une première rencontre', reference: 'EXEMPLE 01', createdAt: '2026-10-12T16:00:00Z', domain: 'civil', domainLabel: 'Civil et contrats', status: 'preparation', lastActivity: '2026-10-13T16:00:00Z' },
      { id: 'demo-classement', title: 'Organiser les pièces d’un dossier', reference: 'EXEMPLE 02', createdAt: '2026-10-10T16:00:00Z', domain: null, domainLabel: null, status: 'preparation', lastActivity: null }] }];
  const CLIENT_STATUS = { preparation: ['En préparation', 'neutral'], pret: ['Prêt à accepter', 'warning'], accepte: ['Accepté', 'teal'] };
  function clientList() { return state.demo ? DEMO_CLIENTS : state.clients || []; }
  function clientInitials(person) { return (person.name || person.email || person.subject).split(/[\s@._-]+/u).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase() || 'CL'; }
  async function loadClients() {
    if (state.demo || state.mode !== 'authenticated' || state.clients !== null || state.clientsLoading) return;
    state.clientsLoading = true;
    try { state.clients = (await api('/api/clients')).clients || []; } catch { state.clients = []; } finally { state.clientsLoading = false; }
    if (state.view === 'clients') render();
  }
  function clientCard(person) {
    const cases = person.cases.map(item => { const [label, tone] = CLIENT_STATUS[item.status] || CLIENT_STATUS.preparation; return `<li class="queue-item"><span class="queue-icon">${icon('folder')}</span><span class="queue-text"><strong>${esc(item.title)}</strong><small>${esc(item.reference || 'Référence à préciser')}${item.domainLabel ? ` · ${esc(item.domainLabel)}` : ''} · ${item.lastActivity ? `dernière activité ${esc(date(item.lastActivity))}` : `ouvert le ${esc(date(item.createdAt))}`}</small></span><span class="tile-actions"><span class="badge ${tone}">${esc(label)}</span><button type="button" class="button secondary small" data-action="open-case" data-id="${esc(item.id)}">Ouvrir</button></span></li>`; }).join('');
    return `<article class="client-card" data-client-filter="${esc(fold(`${person.name || ''} ${person.email || ''} ${person.subject} ${person.cases.map(item => `${item.title} ${item.reference}`).join(' ')}`))}"><div class="client-head"><span class="avatar">${esc(clientInitials(person))}</span><div class="client-identity"><h3>${esc(person.name || 'Nom non renseigné')}</h3><p>${person.email ? `<a href="mailto:${esc(person.email)}">${esc(person.email)}</a>` : 'Courriel non renseigné'}${state.demo ? ' · fictif' : ''}</p></div><div class="client-figures"><span><strong class="mono">${person.cases.length}</strong> dossier${person.cases.length > 1 ? 's' : ''}</span><span>${person.lastActivity ? `Actif le ${esc(date(person.lastActivity))}` : `Depuis le ${esc(date(person.since))}`}</span></div></div><ul class="queue-list">${cases}</ul></article>`;
  }
  function clientsView() {
    const people = clientList();
    const total = people.reduce((sum, person) => sum + person.cases.length, 0), ready = people.reduce((sum, person) => sum + person.cases.filter(item => item.status === 'pret').length, 0);
    const lawyerSide = state.demo || state.cases.some(item => ['owner', 'lawyer'].includes(item.role));
    const body = state.clientsLoading ? '<p class="table-empty">Chargement de l’annuaire…</p>'
      : !lawyerSide ? `<div class="empty-state">${icon('users')}<h2>Réservé à l’avocat et au responsable.</h2><p>L’annuaire liste les personnes clientes des dossiers que vous suivez comme avocat ou responsable.</p></div>`
        : people.length ? `<label class="searchbox" for="client-filter">${icon('search')}<input id="client-filter" type="search" placeholder="Rechercher un nom, un courriel, un dossier…" autocomplete="off" aria-label="Rechercher un client"></label><div class="client-list">${people.map(clientCard).join('')}</div><p id="client-filter-empty" class="table-empty" hidden>Aucun client ne correspond à cette recherche.</p>`
          : `<div class="empty-state">${icon('users')}<h2>Aucune personne cliente pour l’instant.</h2><p>Dès qu’une personne vous rattache à son dossier, ou que vous acceptez un dossier prêt, elle apparaît ici avec ses dossiers.</p></div>`;
    return `${intro('PERSONNES ET DOSSIERS', 'Clients', 'Chaque personne cliente, avec ses dossiers, son domaine et sa dernière activité. Rien n’est inventé : les données viennent des comptes et des dossiers.')}<div class="metrics">${metric('Personnes clientes', people.length, state.demo ? 'Exemple fictif' : 'Des dossiers que vous suivez', 'users')}${metric('Dossiers suivis', total, 'Avec une personne cliente', 'folder')}${metric('Prêts à accepter', ready, 'Dossiers marqués prêts', 'check')}</div><section class="panel cockpit-panel"><div class="panel-heading"><div><h2>Annuaire</h2><p>${state.demo ? 'Aperçu : une personne fictive.' : 'Les personnes clientes de vos dossiers, les plus actives en premier.'}</p></div><span class="badge outline">${people.length} client${people.length > 1 ? 's' : ''}</span></div><div class="panel-body">${body}${readOnlyNote()}</div></section>`;
  }
  // Chronologie du dossier (lot 19) : un seul fil, lu par GET /api/cases/{id}/timeline (lib/case-timeline.mjs), qui
  // réunit ce que les modules enregistrent déjà. Rien n'est inventé; l'aperçu se construit depuis les données fictives locales.
  const TIMELINE_VIEW = { dossier: 'home', piece: 'documents', message: 'messages', temps: 'time', echeance: 'communications', demande: 'documents', rendezvous: 'communications', appel: 'live', video: 'live', signature: 'documents' };
  const TIMELINE_ICON = { dossier: 'folder', piece: 'document', message: 'message', temps: 'clock', echeance: 'calendar', demande: 'document', rendezvous: 'calendar', appel: 'phone', video: 'video', signature: 'check' };
  function demoTimeline() {
    const d = state.detail; if (!d) return null;
    const events = [{ type: 'dossier', typeLabel: 'Dossier', at: d.case.createdAt, title: 'Dossier ouvert', detail: d.case.reference, by: 'vous', tone: 'neutral' }];
    for (const doc of d.documents || []) events.push({ type: 'piece', typeLabel: 'Pièce', at: doc.createdAt, title: `Pièce versée : ${doc.name}`, detail: doc.reviewStatus === 'controle_visuel' ? 'Contrôle visuel fait' : 'À vérifier', by: 'vous', tone: doc.reviewStatus === 'controle_visuel' ? 'teal' : 'warning' });
    for (const m of d.messages || []) events.push({ type: 'message', typeLabel: 'Échange', at: m.createdAt, title: String(m.body || '').slice(0, 140), detail: null, by: m.authorSubject, tone: 'neutral' });
    events.sort((a, b) => (a.at < b.at ? 1 : -1));
    const counts = {}; for (const e of events) counts[e.type] = (counts[e.type] || 0) + 1;
    return { events, total: events.length, counts, role: 'client' };
  }
  async function loadTimeline() {
    const id = state.selectedId;
    if (!id || state.demo || state.mode !== 'authenticated' || state.timelineLoading || (state.timeline && state.timelineCase === id)) return;
    state.timelineLoading = true; state.timeline = null; state.timelineCase = id;
    try { state.timeline = await api(`/api/cases/${encodeURIComponent(id)}/timeline`); } catch (error) { state.timeline = { events: [], total: 0, counts: {}, error: error.message }; } finally { state.timelineLoading = false; }
    if (state.view === 'timeline' && state.selectedId === id) render();
  }
  function timelineView() {
    const data = state.demo ? demoTimeline() : (state.timelineCase === state.selectedId ? state.timeline : null);
    const filter = state.timelineFilter;
    const labels = { dossier: 'Dossier', piece: 'Pièces', message: 'Échanges', temps: 'Temps', echeance: 'Échéances', demande: 'Pièces demandées', rendezvous: 'Rendez-vous', appel: 'Appels', video: 'Salles vidéo', signature: 'Signatures' };
    const chips = data ? Object.keys(labels).filter(type => data.counts[type]).map(type => `<button type="button" class="domain-chip" data-action="timeline-filter" data-type="${type}" aria-pressed="${filter === type}">${esc(labels[type])}<span class="mono">${data.counts[type]}</span></button>`).join('') : '';
    const events = (data?.events || []).filter(e => !filter || e.type === filter);
    const groups = [];
    for (const e of events) { const day = date(e.at); const last = groups[groups.length - 1]; if (last && last.day === day) last.items.push(e); else groups.push({ day, items: [e] }); }
    const row = e => `<li class="timeline-item" data-tone="${esc(e.tone || 'neutral')}"><span class="timeline-dot" aria-hidden="true"><i></i></span><div class="timeline-card"><div class="timeline-head"><span class="timeline-type">${icon(TIMELINE_ICON[e.type] || 'folder')}${esc(e.typeLabel || e.type)}</span><time class="mono" datetime="${esc(e.at)}">${esc(date(e.at, true))}</time></div><p class="timeline-title">${esc(e.title)}</p>${e.detail || e.by ? `<p class="timeline-meta">${e.detail ? `<span class="badge ${esc(e.tone || 'neutral')}">${esc(e.detail)}</span>` : ''}${e.by ? `<span>par ${esc(personName(e.by))}</span>` : ''}</p>` : ''}${TIMELINE_VIEW[e.type] && TIMELINE_VIEW[e.type] !== 'home' ? `<button type="button" class="text-button timeline-link" data-action="timeline-open" data-view="${TIMELINE_VIEW[e.type]}"${e.ref?.kind && e.ref?.id ? ` data-ref-kind="${esc(e.ref.kind)}" data-ref-id="${esc(e.ref.id)}"` : ''}>Ouvrir ${esc(VIEW_LABELS[TIMELINE_VIEW[e.type]])}</button>` : ''}</div></li>`;
    const body = !state.selectedId ? '<p class="table-empty">Choisissez un dossier pour voir sa chronologie.</p>'
      : !data ? '<p class="table-empty" aria-busy="true">Lecture de la chronologie…</p>'
      : data.error ? `<div class="callout warning">${icon('info')}<p><strong>Chronologie indisponible</strong>${esc(data.error)}</p></div>`
      : !events.length ? `<p class="table-empty">${filter ? 'Rien de ce type dans ce dossier.' : 'Aucun événement pour l’instant.'}</p>`
      : `<ol class="timeline">${groups.map(g => `<li class="timeline-day"><h3>${esc(g.day)}</h3><ol>${g.items.map(row).join('')}</ol></li>`).join('')}</ol>`;
    if (!state.demo) void loadTimeline();
    return `${intro('FIL DU DOSSIER', 'Chronologie', 'Tout ce qui s’est passé dans le dossier, dans l’ordre : pièces, échanges, temps, échéances, rendez-vous, appels, salles vidéo et signatures. Chaque ligne vient d’une action réelle; rien n’est ajouté à la main.')}${context()}<section class="panel"><div class="panel-heading"><div><h2>Chronologie</h2><p>${data ? `${data.total} événement${data.total > 1 ? 's' : ''}${filter ? ` · filtre : ${esc(labels[filter])}` : ''}` : 'Du plus récent au plus ancien.'}</p></div>${!isClientSide() && canMutate() && data && !data.error ? `<button type="button" class="button secondary small" data-live-action="generate" data-kind="timeline">${icon('document')}PDF de la chronologie</button>` : ''}</div><div class="panel-body">${chips ? `<div class="domain-chips" role="group" aria-label="Filtrer par type">${chips}</div>` : ''}${body}</div></section>`;
  }
  function settingsView() {
    const tour = { unseen: 'pas encore vue', skipped: 'passée', done: 'terminée' }[tutorialMemory.status];
    return `${intro('VOTRE ESPACE', 'Réglages', 'Ce qui est réglable aujourd’hui, et ce qui ne l’est pas encore.')}<div class="settings-grid"><section class="panel cockpit-panel"><div class="panel-heading"><div><h2>Session</h2><p>${esc(state.demo ? 'Aperçu sans session.' : state.mode === 'authenticated' ? 'Session vérifiée par le serveur.' : 'Non connecté.')}</p></div></div><div class="panel-body"><p class="table-subtext">Les droits sont accordés dossier par dossier. Fermez la session avec le bouton de déconnexion du menu.</p>${state.mode === 'authenticated' && !state.demo ? '<p class="table-subtext">Identité vérifiée par l’autorité TAKATAK — connexion Google ou code reçu par courriel. Le portail n’affiche pas votre courriel dans ces réglages.</p>' : ''}</div></section><section class="panel cockpit-panel"><div class="panel-heading"><div><h2>Visite guidée</h2><p>État : ${esc(tour)}.</p></div><button type="button" class="button small" data-action="tutorial-start">Relancer</button></div><div class="panel-body"><p class="table-subtext">Seule la progression de la visite est mémorisée, et seulement tant que la page reste ouverte. Aucune donnée de client ou de dossier n’y est liée.</p></div></section><section class="panel cockpit-panel"><div class="panel-heading"><div><h2>Langue et thème</h2><p>Français, thème clair.</p></div></div><div class="panel-body"><p class="table-subtext">Le choix de la langue et du thème n’est pas encore proposé dans l’espace de travail. L’accueil propose déjà le français, l’anglais et l’espagnol. Les animations sont réduites si votre appareil le demande.</p></div></section><section class="panel cockpit-panel live-panel span-all" data-live="support" id="support" aria-label="Service à la clientèle"></section><section class="panel cockpit-panel live-panel span-all" data-live="lawyer-verify" aria-label="Vérification des avocats"></section><section class="panel cockpit-panel live-panel span-all" data-live="security" id="securite" aria-label="Sécurité de mon compte"></section><section class="panel cockpit-panel live-panel span-all" data-live="push" aria-label="Avis sur cet appareil"></section><section class="panel cockpit-panel live-panel span-all" data-live="notices" aria-label="Courriels d’avis"></section><section class="panel cockpit-panel live-panel span-all" data-live="phone" aria-label="Téléphone et MIMT"></section><section class="panel cockpit-panel live-panel span-all" data-live="calendar-feed" aria-label="Abonnement agenda"></section><section class="panel cockpit-panel live-panel span-all" data-live="billing" aria-label="Mon forfait"></section><section class="panel cockpit-panel live-panel span-all" data-live="membership" aria-label="Abonnement à la plateforme"></section></div>`;
  }
  // Calls, video, sealed journal and generated documents: placeholders filled by public/live.js (window.BALive).
  function liveView() {
    return `${intro('APPELS ET VIDÉO', VIEW_LABELS.live, 'Appels par MIMT et salle vidéo du dossier. Chaque étape est horodatée et versée au journal du dossier.')}<div class="live-columns"><section class="panel cockpit-panel live-panel" data-live="case-calls" aria-label="Appels du dossier"></section><section class="panel cockpit-panel live-panel" data-live="case-video" aria-label="Salle vidéo"></section></div>`;
  }
  function journalView() {
    return `${intro('PREUVE ET ACTES', VIEW_LABELS.journal, 'Le journal du dossier, chaîné et scellé, et les documents PDF établis à partir des données du dossier.')}<section class="panel cockpit-panel live-panel" data-live="case-documents" aria-label="Actes et documents"></section><section class="panel cockpit-panel live-panel" data-live="case-journal" aria-label="Journal horodaté"></section>`;
  }
  function equipeView() {
    return `${intro('ÉQUIPE', 'Équipe · appel de groupe', frontPublicLine() ? 'Le numéro public fait sonner en même temps les avocats disponibles ; le premier qui appuie sur 1 prend l’appel.' : 'La ligne publique n’est pas encore configurée : aucun appel du public n’arrive pour l’instant.')}<section class="panel cockpit-panel live-panel" data-live="team" aria-label="Console Équipe"></section>`;
  }

  // Local search: only names already loaded in this page (dossiers, pièces of the selected dossier). No request.
  function localResults(query) {
    const q = fold(query).trim();
    if (!q) return null;
    const cases = state.cases.filter(item => fold(`${item.title} ${item.reference}`).includes(q)).slice(0, 6);
    const docs = (state.detail?.documents || []).filter(doc => fold(doc.name).includes(q)).slice(0, 6);
    const clients = clientList().filter(person => fold(`${person.name || ''} ${person.email || ''} ${person.subject}`).includes(q)).slice(0, 6);
    return { cases, docs, clients };
  }
  function paintLocalSearch() {
    const box = document.getElementById('cockpit-search-results'), input = document.getElementById('cockpit-search');
    if (!box) return;
    const found = localResults(state.cockpitQuery);
    if (!found) { box.hidden = true; box.innerHTML = ''; input?.setAttribute('aria-expanded', 'false'); return; }
    const row = (action, id, glyph, title, sub) => `<li><button type="button" class="search-hit" data-action="${action}" data-id="${esc(id)}">${icon(glyph)}<span><strong>${esc(title)}</strong><small>${esc(sub)}</small></span></button></li>`;
    const group = (title, rows, empty) => `<div class="search-group"><p class="search-group-title">${esc(title)}</p>${rows.length ? `<ul>${rows.join('')}</ul>` : `<p class="search-empty">${esc(empty)}</p>`}</div>`;
    const total = found.cases.length + found.docs.length;
    box.innerHTML = `<p class="sr-only" role="status">${total} résultat${total > 1 ? 's' : ''} ${total > 1 ? 'locaux' : 'local'}</p>${group('Dossiers', found.cases.map(item => row('open-case', item.id, 'folder', item.title, item.reference || 'Dossier')), 'Aucun dossier correspondant.')}${group('Pièces · dossier sélectionné', found.docs.map(doc => row('preview', doc.id, KIND_ICONS[docKind(doc)], doc.name, SOURCE_LABELS[doc.sourceType] || 'Pièce')), state.detail ? 'Aucune pièce correspondante.' : 'Aucun dossier sélectionné.')}${group('Clients', found.clients.map(person => row('open-clients', person.subject, 'users', person.name || person.email || person.subject, `${person.cases.length} dossier${person.cases.length > 1 ? 's' : ''}`)), state.clients || state.demo ? 'Aucun client correspondant.' : 'Annuaire des clients : ouvrez la page Clients.')}<button type="button" class="search-fulltext" data-action="cockpit-fulltext">${icon('search')}Chercher « ${esc(state.cockpitQuery.trim())} » dans le texte des pièces</button><p class="search-note">Recherche locale dans les données déjà chargées. Aucune IA n’est utilisée.</p>`;
    box.hidden = false; input?.setAttribute('aria-expanded', 'true');
  }
  function closeLocalSearch(clear = false) {
    if (clear) { state.cockpitQuery = ''; const input = document.getElementById('cockpit-search'); if (input) input.value = ''; }
    const box = document.getElementById('cockpit-search-results');
    if (box) { box.hidden = true; box.innerHTML = ''; }
    document.getElementById('cockpit-search')?.setAttribute('aria-expanded', 'false');
  }

  // Integration pop-up: explains what is shared, then asks for confirmation before the existing OAuth flow.
  const cockpitModal = document.getElementById('cockpit-modal');
  let modalReturn = null;
  function sharingCopy(provider) {
    if (['zoom', 'microsoft365', 'google'].includes(provider.id)) return {
      shared: ['Le titre, la date et la durée du rendez-vous que vous choisissez (60 minutes par défaut).', ...(provider.id === 'zoom' ? ['Une réunion est créée avec salle d’attente, sans enregistrement par défaut.'] : ['Le lien Zoom du rendez-vous, s’il existe.'])],
      never: ['Aucun nom de client, aucune pièce et aucun message du dossier.', 'Votre mot de passe : vous consentez sur le site du fournisseur (OAuth 2.0).'],
    };
    if (provider.id === 'clio') return {
      shared: ['Le nom et, si vous le saisissez, le courriel du client, avec la référence et le titre du dossier, quand vous créez le dossier dans Clio.', 'La date, la durée et la description des heures approuvées, quand vous les envoyez.'],
      never: ['Aucune pièce, aucun message et aucune note du dossier.', 'Votre mot de passe : vous consentez sur le site du fournisseur (OAuth 2.0).'],
    };
    if (provider.id === 'docusign') return {
      shared: ['Seulement la pièce que vous choisissez d’envoyer, avec le nom et le courriel du signataire que vous saisissez.', 'La version signée et son certificat reviennent au dossier quand vous la récupérez.'],
      never: ['Aucune autre pièce, aucun message et aucune note du dossier.', 'Votre mot de passe : vous consentez sur le site du fournisseur (OAuth 2.0).'],
    };
    if (provider.connectionType === 'oauth' && provider.status === 'connect_only') return { shared: ['Seulement l’identification de votre compte chez le fournisseur.'], never: ['Aucune donnée de dossier n’est transmise dans cette version.', 'Votre mot de passe : vous consentez sur le site du fournisseur (OAuth 2.0).'] };
    if (provider.connectionType === 'platform') return { shared: ['Service configuré par la plateforme, sans connexion personnelle.'], never: ['Rien n’est envoyé depuis cette fenêtre.'] };
    return { shared: ['Rien pour l’instant : cette intégration n’est pas encore réalisée.'], never: ['Aucune connexion ni envoi.'] };
  }
  function integrationModalHtml(provider) {
    const s = providerState(provider), copy = sharingCopy(provider), id = esc(provider.id);
    const connectable = provider.connectionType === 'oauth' && ['available', 'reconnect_required'].includes(provider.state);
    const ready = canMutate() && !state.busy;
    let actions = '<button type="button" class="button secondary" data-action="cockpit-modal-close">Fermer</button>';
    let note = '';
    if (connectable) {
      actions = `<button type="button" class="button secondary" data-action="cockpit-modal-close">Annuler</button><button type="button" class="button" id="cockpit-confirm" data-action="integration-connect" data-id="${id}" disabled>${icon('link')}Confirmer et continuer vers ${esc(provider.label)}</button>`;
      note = `<label class="checkbox-filter consent"><input type="checkbox" id="cockpit-consent"${ready ? '' : ' disabled'}> J’ai lu ce qui est partagé et je confirme la connexion.</label>`;
    } else if (provider.state === 'connected') {
      actions = `<button type="button" class="button secondary" data-action="cockpit-modal-close">Fermer</button><button type="button" class="button secondary" data-action="integration-disconnect" data-id="${id}"${ready ? '' : ' disabled'}>Déconnecter</button>`;
      note = provider.connection?.account ? `<p class="integration-account">${icon('check')}<span>Compte relié : ${esc(provider.connection.account)}</span></p>` : '';
    } else if (provider.state === 'demo') note = '<p class="callout">Aperçu : aucune connexion réelle n’est possible ici.</p>';
    else if (provider.state === 'not_configured') note = `<p class="callout">Ce service n’est pas offert sur ce serveur.</p>`;
    else if (s.label === 'Non offert') note = '<p class="callout">Ce service n’est pas offert sur ce serveur.</p>';
    return `<div class="dialog-header"><div class="modal-title"><span class="tile-icon">${icon(INTEGRATION_ICONS[provider.category] || 'layers')}</span><div><h2 id="cockpit-modal-title">${esc(provider.label)}</h2><span class="badge ${esc(s.tone)}">${esc(s.label)}</span></div></div><button class="icon-button" type="button" data-action="cockpit-modal-close" aria-label="Fermer la fenêtre">${icon('close')}</button></div><div class="dialog-body"><p id="cockpit-modal-desc">${esc(provider.routine || '')}</p><div class="share-grid"><section><h3>Ce qui est partagé</h3><ul>${copy.shared.map(line => `<li>${esc(line)}</li>`).join('')}</ul></section><section><h3>Ce qui ne l’est jamais</h3><ul>${copy.never.map(line => `<li>${esc(line)}</li>`).join('')}</ul></section></div><p class="table-subtext">Les jetons d’accès restent chiffrés sur le serveur et ne sont jamais affichés. Vous pouvez déconnecter le service à tout moment.</p>${note}<div class="form-actions">${actions}</div></div>`;
  }
  function openIntegrationModal(id, trigger = null) {
    const provider = (cockpitProviders() || []).find(item => item.id === id);
    if (!provider || !cockpitModal) return;
    modalReturn = trigger;
    document.getElementById('cockpit-modal-content').innerHTML = integrationModalHtml(provider);
    if (!cockpitModal.open) cockpitModal.showModal();
    (document.getElementById('cockpit-consent') || cockpitModal.querySelector('[data-action="cockpit-modal-close"]'))?.focus();
  }
  function closeCockpitModal() { if (cockpitModal?.open) cockpitModal.close(); }
  // Carte à l'inscription (D-046, 27 novembre 2026) : un compte client sans forfait ni essai en cours choisit son forfait
  // et donne sa carte chez Stripe, qui offre les 14 jours puis facture l'année (ou le mois, 50 % plus cher). Le serveur
  // bloque aussi l'ouverture de dossiers et le dépôt de pièces (CARD_REQUIRED); les dossiers existants restent lisibles.
  async function maybeCardGate() {
    if (state.demo || !state.capabilities?.clientAccount || !state.capabilities?.billing?.enforced) return false;
    const o = await api('/api/billing').catch(() => null);
    if (!o?.cardRequired || !cockpitModal) return false;
    const plans = o.pricing?.client?.plans || [], days = o.trialDays || 14;
    const card = (id, interval) => {
      const plan = plans.find(p => p.id === id); if (!plan) return '';
      const ok = o.available?.[interval === 'year' ? `${id}Year` : id];
      const main = interval === 'year';
      return `<button type="button" class="button${main ? '' : ' secondary'}" data-action="card-gate-checkout" data-item="${id}" data-interval="${interval}"${ok ? '' : ' disabled'}>${esc(plan.label)} · ${esc(money(plan.prices[interval]))} ${main ? 'par année' : 'par mois'}</button>`;
    };
    document.getElementById('cockpit-modal-content').innerHTML = `<div class="dialog-header"><div class="modal-title"><span class="tile-icon">${icon('check')}</span><div><h2 id="cockpit-modal-title">Activez vos ${esc(String(days))} jours gratuits</h2></div></div></div><div class="dialog-body"><p id="cockpit-modal-desc">Choisissez votre forfait, puis entrez votre carte chez Stripe. Rien n’est facturé pendant ${esc(String(days))} jours; ensuite, le forfait choisi est facturé automatiquement, sauf si vous l’annulez avant. Au mois, le prix est 50 % plus élevé qu’à l’année. Taxes en sus. BesoinAvocat ne voit jamais votre carte.</p>${welcomeReminderHtml()}<div class="form-actions">${card('member', 'year')}${card('premium', 'year')}</div><div class="form-actions">${card('member', 'month')}${card('premium', 'month')}</div>${o.mode === 'test' ? '<p class="table-subtext">Mode test de Stripe : aucun vrai paiement.</p>' : ''}<div class="form-actions"><button type="button" class="button subtle" data-action="cockpit-modal-close">Plus tard : voir mes dossiers seulement</button></div></div>`;
    if (!cockpitModal.open) cockpitModal.showModal();
    cockpitModal.querySelector('[data-action="card-gate-checkout"]:not([disabled])')?.focus();
    return true;
  }
  async function cardGateCheckout(button) {
    if (state.busy) return;
    state.busy = true; button.disabled = true;
    try {
      const { url } = await api('/api/billing/checkout', { method: 'POST', body: JSON.stringify({ item: button.dataset.item, interval: button.dataset.interval }) });
      const target = new URL(url);
      if (target.protocol !== 'https:' || target.hostname !== 'checkout.stripe.com') throw new Error('Adresse de paiement invalide.');
      window.location.assign(target.href);
    } catch (error) { notify(error.message, true); button.disabled = false; } finally { state.busy = false; }
  }
  cockpitModal?.addEventListener('close', () => { const back = modalReturn; modalReturn = null; if (back?.isConnected) back.focus(); });

  // ---------- Téléphonie MIMT (direction du propriétaire, 30 octobre 2026) ----------
  // Phone and video for lawyers come only from MIMT. BesoinAvocat shows buttons and layout; MIMT Connect (partner API,
  // https://api.mimt.ca/v1/partner/…, off by default with PARTNERS=off) is not active yet, so no step calls anything.
  // Links are the public MIMT pages listed in the mimtcaapp sources (apps/web/lib/site.ts, apps/webphone routes).
  // Honest status from the server's /api/capabilities: connected only when the MIMT Connect key and webhook secret are set.
  // The intake team (BESOINAVOCAT_INTAKE_REVIEWERS) reads the public requests; nobody else sees a figure.
  function intakeReviewer() { return !state.demo && state.capabilities?.intakeReview === true; }
  function mimtConnected() { return !state.demo && state.capabilities?.telephony?.configured === true; }
  function mimtStatus() { return state.demo ? 'Aperçu — aucun appel n’est lancé' : mimtConnected() ? 'Raccordé — MIMT Connect actif' : 'À raccorder — clé MIMT Connect absente du serveur'; }
  function mimtBadge() { return state.demo ? 'aperçu' : mimtConnected() ? 'actif' : 'à raccorder'; }
  // La ligne publique (855) 3-AVOCAT : les boutons d'appel ne disent « actif » que si MIMT est raccordé ET la ligne
  // publique configurée — sinon ils disent ce qui manque, au lieu de surestimer la disponibilité.
  function callBadge() { return state.demo ? 'aperçu' : mimtConnected() && frontPublicLine() ? 'actif' : mimtConnected() ? 'ligne publique à venir' : 'à raccorder'; }
  const MIMT_STEPS = [
    { title: 'Créer ou ouvrir son compte MIMT', text: 'L’avocat ouvre son compte directement chez MIMT, avec un code texto envoyé à son cellulaire ou son compte TAKATAK. BesoinAvocat ne crée aucun compte à sa place.',
      links: [['Ouvrir MIMT (app.mimt.ca)', 'https://app.mimt.ca/connexion'], ['MIMT Affaires', 'https://mimt.ca/affaires/']], shared: ['Rien n’est transmis à BesoinAvocat à cette étape.'], api: 'Sur MIMT : connexion à l’app Web.' },
    { title: 'Choisir son numéro', text: 'Le numéro se choisit dans le sélecteur de MIMT. Dans Réglages, l’avocat choisit ensuite lequel de ses numéros MIMT devient sa ligne BesoinAvocat.',
      links: [['Choisir un numéro', 'https://app.mimt.ca/numero']], shared: ['Les numéros actifs du compte relié, pour choisir la ligne; la ligne choisie sert d’afficheur aux appels lancés depuis le portail.'], api: 'MIMT Connect : GET /v1/partner/members/:id/numbers, PUT /v1/partner/members/:id/number.' },
    { title: 'Choisir le forfait et payer sur MIMT', text: 'Le forfait et le paiement se font chez MIMT. BesoinAvocat ne voit jamais la carte de paiement et ne paie jamais à la place de l’avocat.',
      links: [['Forfaits', 'https://mimt.ca/forfaits/'], ['MIMT Affaires', 'https://mimt.ca/affaires/']], shared: ['L’état du forfait seulement : forfait, actif ou non, fin de période, peut appeler. Jamais la carte, les montants ni les factures.'], api: 'MIMT Connect : GET /v1/partner/members/:id/subscription.' },
    { title: 'Transférer son numéro existant (portage)', text: 'Facultatif. La demande de transfert et la lettre d’autorisation se remplissent chez MIMT.',
      links: [['Demander un transfert', 'https://app.mimt.ca/services/transfert']], shared: ['L’état du transfert seulement (numéro, étape, date prévue). Jamais le numéro de compte ni le NIP chez l’ancien fournisseur.'], api: 'MIMT Connect : GET /v1/partner/members/:id/port-ins.' },
    { title: 'Relier le compte MIMT au profil BesoinAvocat', text: 'Dans Réglages, « Relier mon compte MIMT » affiche un code à usage unique de 15 minutes. L’avocat l’approuve lui-même dans MIMT, avec une confirmation; il peut retirer le lien en tout temps.',
      links: [], shared: ['Un identifiant opaque (jamais l’identité TAKATAK), le nom affiché choisi par l’avocat, son cellulaire s’il le donne, la langue.', 'Aucune pièce, aucun message et aucun nom de client.'], api: 'MIMT Connect : PUT /v1/partner/members/:id, POST …/link-requests, webhook member.linked.' },
    { title: 'Appels et vidéo dans le portail', text: '« Appeler » dans un dossier fait sonner l’app MIMT de l’avocat, puis MIMT compose le client avec la ligne de l’avocat. Le groupe Équipe sonne les avocats disponibles. La vidéo du dossier se fait dans le portail, de navigateur à navigateur.',
      links: [['App Web MIMT', 'https://mimt.ca/app-web/']], shared: ['Identifiants et métadonnées d’appel : numéros, heures, durée, crédits.', 'Jamais d’audio ni de transcription dans les webhooks. Un enregistrement, s’il est activé avec l’avis de consentement, ne s’écoute que par un lien signé de 15 minutes.'], api: 'MIMT Connect : POST /v1/partner/members/:id/calls, PUT /v1/partner/hunt-groups/:key; webhooks call.ringing, call.answered, call.completed, recording.ready; GET /v1/partner/calls, GET /v1/partner/recordings/:id.' },
  ];
  const mimtMemory = { step: 0 };
  function mimtLink([label, href]) { return `<a class="button secondary small" href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(label)}<span class="sr-only"> (mimt, nouvel onglet)</span> ${icon('arrow')}</a>`; }
  function mimtBoardHtml(index) {
    const step = MIMT_STEPS[index], last = index === MIMT_STEPS.length - 1;
    const rail = MIMT_STEPS.map((item, i) => `<li><button type="button" class="wizard-step${i === index ? ' is-current' : ''}" data-action="mimt-step" data-step="${i}"${i === index ? ' aria-current="step"' : ''}><span class="wizard-num mono">${i + 1}</span><span>${esc(item.title)}</span></button></li>`).join('');
    return `<div class="dialog-header"><div class="modal-title"><span class="tile-icon">${icon('phone')}</span><div><h2 id="cockpit-modal-title">Intégration MIMT</h2><span class="badge neutral">${esc(mimtStatus())}</span></div></div><button class="icon-button" type="button" data-action="cockpit-modal-close" aria-label="Fermer la fenêtre">${icon('close')}</button></div><div class="dialog-body wizard"><p id="cockpit-modal-desc" class="sr-only">Étapes que l’avocat suivra pour relier sa téléphonie MIMT à BesoinAvocat.</p><ol class="wizard-rail" aria-label="Étapes">${rail}</ol><section class="wizard-panel" aria-live="polite"><p class="wizard-count mono">Étape ${index + 1} / ${MIMT_STEPS.length}</p><h3>${esc(step.title)}</h3><p>${esc(step.text)}</p>${step.links.length ? `<div class="tile-actions wizard-links">${step.links.map(mimtLink).join('')}</div>` : ''}<div class="share-grid single"><section><h3>Ce qui est partagé avec BesoinAvocat</h3><ul>${step.shared.map(line => `<li>${esc(line)}</li>`).join('')}</ul></section></div><p class="wizard-api"><span class="mono">${esc(step.api)}</span></p><p class="wizard-status"><span class="light" data-tone="${mimtConnected() ? 'ok' : 'unknown'}"><i aria-hidden="true"></i><span class="light-label">Statut</span><span class="light-state-inline">${esc(mimtStatus())}</span></span></p></section><div class="form-actions wizard-actions"><button type="button" class="button secondary" data-action="cockpit-modal-close">Fermer</button>${index ? '<button type="button" class="button secondary" data-action="mimt-prev">Précédent</button>' : ''}${last ? '<button type="button" class="button" data-view="settings">Ouvrir mes réglages MIMT</button>' : '<button type="button" class="button" data-action="mimt-next">Suivant</button>'}</div></div>`;
  }
  function openMimtBoard(index = mimtMemory.step, trigger = null) {
    if (!cockpitModal) return;
    mimtMemory.step = Math.max(0, Math.min(MIMT_STEPS.length - 1, Number(index) || 0));
    if (trigger) modalReturn = trigger;
    document.getElementById('cockpit-modal-content').innerHTML = mimtBoardHtml(mimtMemory.step);
    if (!cockpitModal.open) cockpitModal.showModal();
    (cockpitModal.querySelector('[data-action="mimt-next"]') || cockpitModal.querySelector('[aria-current="step"]'))?.focus();
  }
  const GROUP_FLOW = [
    ['Une demande arrive', 'Un client appelle le numéro public de BesoinAvocat ou dépose une demande.'],
    ['MIMT fait sonner le groupe', 'Tous les avocats partenaires disponibles sonnent en même temps (groupe de chasse MIMT, stratégie simultanée).'],
    ['Le premier qui accepte prend l’appel', 'L’avocat appuie sur 1 pour accepter; MIMT indique qui a répondu.'],
    ['Durée et suivi', 'La durée et les crédits de l’appel reviennent au dossier, par identifiant d’avocat.'],
    ['Paiements par Stripe (à concevoir)', 'Le client paie par Stripe, l’avocat est payé, BesoinAvocat retient une commission; l’avocat paie son abonnement de membre. Montants et commission à définir : rien de ceci n’est actif.'],
  ];
  function mimtGroupHtml() {
    return `<div class="dialog-header"><div class="modal-title"><span class="tile-icon">${icon('team')}</span><div><h2 id="cockpit-modal-title">Équipe · Appel de groupe</h2><span class="badge neutral">${esc(callBadge())}</span></div></div><button class="icon-button" type="button" data-action="cockpit-modal-close" aria-label="Fermer la fenêtre">${icon('close')}</button></div><div class="dialog-body"><p id="cockpit-modal-desc">${mimtConnected() ? `Les étapes 1 à 4 fonctionnent par MIMT Connect. Les paiements (étape 5) ne sont pas encore construits.${frontPublicLine() ? '' : ' La ligne publique n’est pas configurée : aucun appel entrant du public pour l’instant.'}` : 'Les étapes 1 à 4 fonctionnent dès que la clé MIMT Connect est configurée sur le serveur. Les paiements (étape 5) ne sont pas encore construits.'}</p><ol class="group-flow">${GROUP_FLOW.map(([title, text], i) => `<li><span class="wizard-num mono">${i + 1}</span><span><strong>${esc(title)}</strong><small>${esc(text)}</small></span></li>`).join('')}</ol><p class="wizard-api"><span class="mono">MIMT Connect : PUT /v1/partner/hunt-groups/:key (strategy « simultaneous »), webhooks call.answered (member_external_id) et call.completed. Paiements : Stripe, côté BesoinAvocat, à concevoir.</span></p><div class="callout warning">${icon('info')}<p><strong>Avant toute mise en service</strong>Seuls les avocats ajoutés au groupe par l’administration sonnent; aucune disponibilité n’est déduite. La commission et le partage d’honoraires demandent une revue déontologique et juridique; une entente de traitement (Loi 25) avec MIMT est requise.</p></div><div class="form-actions"><button type="button" class="button secondary" data-action="cockpit-modal-close">Fermer</button><button type="button" class="button secondary" data-action="mimt-board">Voir l’intégration MIMT</button><button type="button" class="button" data-view="equipe">Console Équipe</button></div></div>`;
  }
  function openMimtGroup(trigger = null) {
    if (!cockpitModal) return;
    if (trigger) modalReturn = trigger;
    document.getElementById('cockpit-modal-content').innerHTML = mimtGroupHtml();
    if (!cockpitModal.open) cockpitModal.showModal();
    cockpitModal.querySelector('[data-action="cockpit-modal-close"]')?.focus();
  }

  // ---------- « Besoin d'aide ? » button and the BesoinAvocat guide ----------
  // The guide only points to existing features. No AI service is called and nothing leaves the page.
  const GUIDE_TEXT = '« Je suis là pour vous aider et vous guider. Pas vous conseiller, mais bien vous guider à préparer votre dossier pour votre avocat. »';
  // Lot 106 : l'assistant du guide répond aux questions sur le portail (POST /api/assistant). Seule la question part;
  // rien du dossier. Sans clé sur le serveur, le guide garde ses raccourcis et n'affiche aucune promesse.
  function assistantReady() { return !state.demo && state.capabilities?.ai === true; }
  function assistantHtml() {
    if (!assistantReady()) return '<p class="guide-badge"><span class="badge neutral">Aucun conseil juridique</span></p>';
    const a = state.assistant || {};
    const answer = a.answer ? `<div class="assistant-answer" role="status"><strong>Réponse du guide</strong><p>${esc(a.answer)}</p><small>Réponse automatique, sans conseil juridique. Pour votre dossier, écrivez à votre avocat.</small></div>` : '';
    const error = a.error ? `<p class="assistant-error" role="alert">${esc(a.error)}</p>` : '';
    return `<form id="assistant-form" class="assistant-form"><label for="assistant-question">Poser une question sur le portail</label><textarea id="assistant-question" name="question" rows="3" maxlength="800" required placeholder="Ex. : comment ajouter une pièce à mon dossier ?">${esc(a.question || '')}</textarea><button type="submit" class="button small"${a.busy ? ' disabled' : ''}>${a.busy ? 'Le guide réfléchit…' : 'Demander au guide'}</button><small>Seule votre question est envoyée, sans aucune donnée de votre dossier.</small></form>${error}${answer}`;
  }
  async function submitAssistant(form) {
    const question = String(new FormData(form).get('question') || '').trim();
    if (!question || state.assistant?.busy) return;
    const sessionVersion = state.sessionVersion;
    state.assistant = { question, busy: true }; render();
    try {
      const data = await api('/api/assistant', { method: 'POST', body: JSON.stringify({ question }) });
      if (sessionVersion !== state.sessionVersion) return;
      state.assistant = { question: '', answer: String(data.answer || '') };
    } catch (error) {
      if (sessionVersion !== state.sessionVersion) return;
      state.assistant = { question, error: error.message || 'Le guide ne répond pas pour l’instant.' };
    }
    render();
    document.getElementById?.('assistant-question')?.focus?.();
  }
  const GUIDE_DISCLAIMER = 'BesoinAvocat n’est pas un cabinet d’avocats et ne donne aucun conseil juridique. Les décisions se prennent avec votre avocat.';
  // Session memory only (no browser storage). Lot 13 : autoShown marque l'ouverture d'accueil, une seule fois, sur ordinateur, avant connexion.
  const guideMemory = { autoShown: false, open: false };
  const dockActive = () => ['demo', 'authenticated', 'signedout'].includes(state.mode);
  const helpMemory = { used: false, menuOpen: false };
  // Original illustration: a friendly robot wearing a judge's robe and a white collar with bands.
  function guideRobot(size = 'large') {
    return `<svg class="guide-robot ${size}" viewBox="0 0 120 120" role="img" aria-label="Illustration : robot guide en toge"><title>Robot guide en toge</title>
<line x1="60" y1="8" x2="60" y2="18" stroke="#792936" stroke-width="3" stroke-linecap="round"/><circle cx="60" cy="7" r="4" fill="#a14a58"/>
<rect x="34" y="18" width="52" height="40" rx="14" fill="#f8f1ea" stroke="#253c5e" stroke-width="2.5"/>
<rect x="41" y="27" width="38" height="20" rx="9" fill="#192436"/><circle cx="52" cy="37" r="4" fill="#e3c9ce"/><circle cx="68" cy="37" r="4" fill="#e3c9ce"/>
<path d="M54 50 q6 4 12 0" fill="none" stroke="#253c5e" stroke-width="2.5" stroke-linecap="round"/>
<rect x="29" y="33" width="5" height="12" rx="2.5" fill="#792936"/><rect x="86" y="33" width="5" height="12" rx="2.5" fill="#792936"/>
<path d="M30 112 L38 66 Q60 58 82 66 L90 112 Z" fill="#1b2f4d"/>
<path d="M44 64 Q60 76 76 64 L72 70 Q60 80 48 70 Z" fill="#ffffff" stroke="#d3cdbd" stroke-width="1"/>
<rect x="55.5" y="72" width="4" height="14" rx="1.5" fill="#ffffff" stroke="#d3cdbd" stroke-width="1"/><rect x="60.5" y="72" width="4" height="14" rx="1.5" fill="#ffffff" stroke="#d3cdbd" stroke-width="1"/>
<path d="M38 72 Q26 86 30 100" fill="none" stroke="#1b2f4d" stroke-width="9" stroke-linecap="round"/><path d="M82 72 Q96 82 92 94" fill="none" stroke="#1b2f4d" stroke-width="9" stroke-linecap="round"/>
<circle cx="31" cy="101" r="5" fill="#f8f1ea" stroke="#253c5e" stroke-width="2"/><circle cx="92" cy="95" r="5" fill="#f8f1ea" stroke="#253c5e" stroke-width="2"/>
<line x1="60" y1="88" x2="60" y2="110" stroke="#33415e" stroke-width="1.5"/></svg>`;
  }
  function guideHtml() {
    if (state.mode === 'signedout') return frontGuideHtml();
    const upload = canMutate() && state.selectedId ? 'data-action="upload"' : 'data-view="documents"';
    const action = (attrs, glyph, label, sub) => `<li><button type="button" class="guide-action" ${attrs}><span class="queue-icon">${icon(glyph)}</span><span><strong>${esc(label)}</strong><small>${esc(sub)}</small></span></button></li>`;
    return `<div class="guide-head"><span class="eyebrow">GUIDE BESOINAVOCAT</span><button type="button" class="icon-button" data-action="guide-close" aria-label="Réduire le guide">${icon('close')}</button></div><div class="guide-hero">${guideRobot()}<div><h2 id="guide-title" class="sr-only">Guide BesoinAvocat</h2><p class="guide-quote">${esc(GUIDE_TEXT)}</p></div></div>${assistantHtml()}<ul class="guide-actions">${action('data-action="tutorial-start"', 'compass', 'Préparer mon dossier', 'Visite guidée, étape par étape')}${action(upload, 'upload', 'Ajouter une pièce', state.demo ? 'Aperçu : ajout désactivé' : 'Un document, une photo, avec sa provenance')}${action('data-view="messages"', 'message', 'Écrire mes questions pour l’avocat', 'Dans les échanges du dossier')}${action('data-view="communications"', 'calendar', 'Voir les rendez-vous', 'Du dossier sélectionné')}</ul><p class="guide-disclaimer">${icon('info')}<span>${esc(GUIDE_DISCLAIMER)}</span></p>`;
  }
  // Lot 13 : avant connexion, le guide accueille la personne et mène aux bons endroits de la page. Aucun appel réseau.
  function frontGuideHtml() {
    const T = ft();
    const signupOpen = state.health?.loginConfigured === true && (state.health?.emailCodeConfigured === true || state.health?.googleSignIn === true) && state.health?.clientSignup === true;
    const space = state.health?.lawyerSpace?.url, lawyerUrl = space && /^(\.\/|\/)[A-Za-z0-9/_-]*$/u.test(space) ? space : '';
    const link = (href, glyph, label, sub) => `<li><a class="guide-action" href="${esc(href)}"><span class="queue-icon">${icon(glyph)}</span><span><strong>${esc(label)}</strong><small>${esc(sub)}</small></span></a></li>`;
    const button = (attrs, glyph, label, sub) => `<li><button type="button" class="guide-action" ${attrs}><span class="queue-icon">${icon(glyph)}</span><span><strong>${esc(label)}</strong><small>${esc(sub)}</small></span></button></li>`;
    return `<div class="guide-head"><span class="eyebrow">${L('GUIDE BESOINAVOCAT', 'BESOINAVOCAT GUIDE', 'GUÍA BESOINAVOCAT')}</span><button type="button" class="icon-button" data-action="guide-close" aria-label="${L('Réduire le guide', 'Close the guide', 'Cerrar la guía')}">${icon('close')}</button></div><div class="guide-hero">${guideRobot()}<div><h2 id="guide-title" class="sr-only">${L('Guide BesoinAvocat', 'BesoinAvocat guide', 'Guía BesoinAvocat')}</h2><p class="guide-quote">${esc(GUIDE_TEXT)}</p></div></div><p class="guide-welcome">${L('Bienvenue. J’explique le portail, jamais le droit. Par où voulez-vous commencer ?', 'Welcome. I explain the portal, never the law. Where would you like to start?', 'Bienvenido. Explico el portal, nunca el derecho. ¿Por dónde quiere empezar?')}</p><ul class="guide-actions">${signupOpen ? button('data-action="login-mode" data-mode="signup"', 'folder', T.cta, L('Nom, courriel, un code : une minute', 'Name, email, a code: one minute', 'Nombre, correo, un código: un minuto')) : ''}${link('?demo=1', 'eye', T.demo, L('Le cockpit avec des données fictives', 'The cockpit with fictitious data', 'La cabina con datos ficticios'))}${link('#fonctionnement', 'compass', L('Comment ça marche', 'How it works', 'Cómo funciona'), L('Trois étapes, aucun jargon', 'Three steps, no jargon', 'Tres etapas, sin jerga'))}${link('#fonctionnalites', 'grid', L('Tout ce qui est compris', 'Everything included', 'Todo lo incluido'), L('Fonctions, intégrations, applications, forfaits', 'Features, integrations, apps, plans', 'Funciones, integraciones, aplicaciones, planes'))}${lawyerUrl ? link(lawyerUrl, 'team', L('Je suis avocat', 'I am a lawyer', 'Soy abogado'), L('Dossiers prêts à accepter, 14 jours gratuits', 'Files ready to accept, 14 free days', 'Expedientes listos para aceptar, 14 días gratis')) : ''}</ul><p class="guide-disclaimer">${icon('info')}<span>${esc(GUIDE_DISCLAIMER)}</span></p>`;
  }
  function frontHelpMenuHtml() {
    const item = (attrs, glyph, label) => `<button type="button" class="help-item" ${attrs}><span class="queue-icon">${icon(glyph)}</span><span>${esc(label)}</span></button>`;
    const link = (href, glyph, label) => `<a class="help-item" href="${esc(href)}"><span class="queue-icon">${icon(glyph)}</span><span>${esc(label)}</span></a>`;
    return `<p class="help-title">${L('Besoin d’aide ?', 'Need help?', '¿Necesita ayuda?')}</p>${item('data-action="guide-open"', 'spark', L('Guide BesoinAvocat', 'BesoinAvocat guide', 'Guía BesoinAvocat'))}${link('?demo=1', 'eye', L('Voir la démonstration', 'See the demo', 'Ver la demostración'))}${link('/aide', 'info', L('Centre d’aide', 'Help centre', 'Centro de ayuda (en francés)'))}${item('data-action="front-login"', 'lock', L('Se connecter', 'Sign in', 'Iniciar sesión'))}<p class="help-note">${L('Soutien en français et en anglais. Aucun conseil juridique.', 'Support in French and English. No legal advice.', 'Atención en francés y en inglés. Ningún consejo jurídico.')}</p>`;
  }
  // 7 décembre 2026 : fenêtre d'inscription de l'accueil (consigne du propriétaire : « pop-up d'inscription avec le rabais
  // nouveau client des notes, jamais inventer un montant »). Les notes ne donnent aucun montant de rabais : la fenêtre
  // montre l'offre réelle de /forfaits (14 jours gratuits, puis le forfait choisi facturé pour l'année) et n'affiche un rabais que si le
  // serveur en annonce un (/api/health welcomeOffer, posé par le propriétaire avec son code promotionnel Stripe).
  // Une seule fois par visite, 15 secondes après l'arrivée; jamais dans l'aperçu, dans l'app Amazon ni pendant l'inscription.
  // Aucun stockage navigateur (D-029).
  const welcomeMemory = { scheduled: false, shown: false, open: false };
  function welcomeEligible() {
    return state.mode === 'signedout' && !state.demo && !state.busy && state.health?.loginConfigured === true && state.health?.clientSignup === true
      && !state.signupRequested && !state.handoff && !['signup', 'signup-code', 'code'].includes(state.loginStep)
      && new URLSearchParams(window.location.search).get('app') !== 'amazon' && !document.querySelector('dialog[open]') && prefGet(PREF_MEMBER) !== '1';
  }
  function welcomeHtml() {
    const T = ft(), offer = state.health?.welcomeOffer;
    const deal = offer && Number.isInteger(offer.percent) && offer.percent >= 1 && offer.percent <= 90 && /^[A-Z0-9][A-Z0-9-]{2,23}$/u.test(offer.code || '')
      ? `<p class="welcome-deal"><strong>${esc(L(`Rabais nouveau client : ${offer.percent} %`, `New client discount: ${offer.percent}%`, `Descuento para nuevos clientes: ${offer.percent} %`))}</strong> ${esc(L('sur votre premier paiement, avec le code', 'on your first payment, with the code', 'en su primer pago, con el código'))} <code>${esc(offer.code)}</code></p>` : '';
    return `<button type="button" class="icon-button welcome-close" data-action="welcome-close" aria-label="${esc(L('Fermer', 'Close', 'Cerrar'))}">${icon('close')}</button><span class="front-label">${esc(L('Nouveau client', 'New client', 'Nuevo cliente'))}</span><h2 id="welcome-title">${esc(L('Créez votre dossier : 14 jours gratuits', 'Create your file: 14 free days', 'Cree su expediente: 14 días gratis'))}</h2><p id="welcome-text">${esc(L('Essayez le portail gratuitement pendant 14 jours. Sans annulation pendant l’essai, le forfait choisi est ensuite facturé pour l’année.', 'Try the portal free for 14 days. If you do not cancel during the trial, the plan you chose is then billed for the year.', 'Pruebe el portal gratis durante 14 días. Si no cancela durante la prueba, el plan elegido se factura luego por un año.'))} <a href="/forfaits">${esc(L('Voir les forfaits', 'See the plans', 'Ver los planes'))}</a></p>${deal}<div class="welcome-actions"><button type="button" class="button" data-action="welcome-signup">${esc(T.cta)} ${icon('arrow')}</button><button type="button" class="button subtle" data-action="welcome-close">${esc(L('Plus tard', 'Later', 'Más tarde'))}</button></div><p class="front-fine">${esc(L('Votre nom, votre courriel, un code : votre dossier s’ouvre en une minute.', 'Your name, your email, a code: your file opens in a minute.', 'Su nombre, su correo, un código: su expediente se abre en un minuto.'))}</p>`;
  }
  // 8 décembre 2026 : le rabais nouveau client (FIRST10) est rappelé là où la personne paie (choix du forfait, avant
  // Stripe), pas seulement dans la fenêtre d'accueil vue quinze secondes après l'arrivée. Stripe accepte déjà le code.
  function welcomeReminderHtml() {
    const offer = state.health?.welcomeOffer;
    if (!offer || !Number.isInteger(offer.percent) || offer.percent < 1 || offer.percent > 90 || !/^[A-Z0-9][A-Z0-9-]{2,23}$/u.test(offer.code || '')) return '';
    return `<p class="welcome-deal" data-welcome-reminder><strong>Rabais nouveau client : ${esc(offer.percent)} %</strong> sur votre premier paiement. Chez Stripe, choisissez « Ajouter un code promotionnel » et saisissez <code>${esc(offer.code)}</code>.</p>`;
  }
  function paintWelcome() { const node = document.getElementById('welcome-content'); if (node) node.innerHTML = welcomeHtml(); }
  function openWelcome() {
    const dialog = document.getElementById('welcome-dialog');
    if (!dialog || welcomeMemory.shown || typeof dialog.showModal !== 'function' || !welcomeEligible()) return;
    welcomeMemory.shown = true; welcomeMemory.open = true;
    closeHelpMenu(false); hideGuide(false); paintWelcome(); dialog.showModal();
    dialog.querySelector?.('[data-action="welcome-signup"]')?.focus?.();
  }
  function closeWelcome() { const dialog = document.getElementById('welcome-dialog'); welcomeMemory.open = false; if (dialog?.open) dialog.close(); }
  function scheduleWelcome() { if (welcomeMemory.scheduled) return; welcomeMemory.scheduled = true; window.setTimeout(openWelcome, 15000); }
  document.getElementById('welcome-dialog')?.addEventListener?.('close', () => { welcomeMemory.open = false; });
  document.getElementById('welcome-dialog')?.addEventListener?.('click', event => { if (event.target?.id === 'welcome-dialog') closeWelcome(); });
  const guideNode = document.getElementById('cockpit-guide');
  function showGuide(focus = true) {
    if (!guideNode || !dockActive()) return;
    closeHelpMenu(false);
    guideNode.innerHTML = guideHtml(); guideNode.hidden = false; guideMemory.open = true;
    const avatar = document.getElementById('guide-avatar'); if (avatar) { avatar.hidden = true; avatar.setAttribute('aria-expanded', 'true'); }
    if (focus) guideNode.querySelector?.('.guide-action')?.focus();
  }
  // Closing minimises the guide to its small robot button.
  function hideGuide(focusAvatar = true) {
    if (!guideNode || !guideMemory.open) return;
    guideNode.hidden = true; guideMemory.open = false;
    const avatar = document.getElementById('guide-avatar');
    if (avatar) { avatar.hidden = !dockActive(); avatar.setAttribute('aria-expanded', 'false'); if (focusAvatar) avatar.focus(); }
  }
  function helpMenuHtml() {
    if (state.mode === 'signedout') return frontHelpMenuHtml();
    const callback = state.detail && (state.demo || canMutate()) ? '' : ' disabled';
    const item = (attrs, glyph, label, badge = '') => `<button type="button" class="help-item" ${attrs}><span class="queue-icon">${icon(glyph)}</span><span>${esc(label)}</span>${badge ? `<span class="badge neutral">${esc(badge)}</span>` : ''}</button>`;
    return `<p class="help-title">Besoin d’aide ?</p>${item(state.detail ? 'data-view="live"' : 'data-action="mimt-board" aria-haspopup="dialog"', 'phone', 'Appeler · Téléphonie MIMT', callBadge())}${item(`data-action="call-lawyer"${callback}`, 'message', 'Demander un rappel')}${item('data-view="equipe"', 'team', 'Équipe · appel de groupe', callBadge())}${item('data-action="support-open"', 'message', 'Écrire au service à la clientèle')}<a class="help-item" href="/securite"><span class="queue-icon">${icon('info')}</span><span>Votre sécurité : se protéger de la fraude</span></a>${item('data-action="tutorial-start"', 'compass', 'Visite guidée')}${item('data-action="guide-open"', 'spark', 'Guide BesoinAvocat')}<p class="help-note">${!mimtConnected() ? 'Aucun appel n’est lancé tant que MIMT n’est pas raccordé.' : frontPublicLine() ? 'Les appels passent par MIMT.' : 'Les appels entre membres passent par MIMT. La ligne publique n’est pas encore configurée.'}</p>`;
  }
  function openHelpMenu() {
    const menu = document.getElementById('help-menu'), fab = document.getElementById('help-fab');
    if (!menu) return;
    hideGuide(false);
    menu.innerHTML = helpMenuHtml(); menu.hidden = false; helpMemory.menuOpen = true;
    helpMemory.used = true; fab?.classList.add('is-quiet'); fab?.setAttribute('aria-expanded', 'true');
    menu.querySelector?.('.help-item:not([disabled])')?.focus();
  }
  function closeHelpMenu(focusFab = true) {
    const menu = document.getElementById('help-menu'), fab = document.getElementById('help-fab');
    if (!menu || !helpMemory.menuOpen) return;
    helpMemory.menuOpen = false; menu.hidden = true; fab?.setAttribute('aria-expanded', 'false');
    if (focusFab) fab?.focus();
  }
  function paintHelpDock() {
    const active = dockActive();
    const label = document.getElementById('help-fab')?.querySelector?.('.fab-label'); if (label) label.textContent = state.mode === 'signedout' ? L('Besoin d’aide ?', 'Need help?', '¿Ayuda?') : 'Besoin d’aide ?';
    const dock = document.getElementById('help-dock'); if (dock) dock.hidden = !active;
    const avatar = document.getElementById('guide-avatar');
    if (avatar && !avatar.dataset.ready) { avatar.innerHTML = guideRobot('small'); avatar.dataset.ready = '1'; }
    if (avatar) avatar.hidden = !active || guideMemory.open;
    if (!active) { hideGuide(false); closeHelpMenu(false); }
  }
  // 8 décembre 2026 (ordre de Matt : « bulle d'aide discrète en bas à droite qui ne couvre aucun bouton ») : quand la bulle
  // recouvrirait un bouton, un lien ou un champ (au défilement, sur téléphone surtout), elle s'efface le temps de passer.
  // Menu ou guide ouvert : elle reste. Aucune mesure ni aucun stockage, seulement la géométrie de la page.
  const DOCK_TARGETS = 'a[href], button, input:not([type="hidden"]), select, textarea, [role="button"], summary';
  let dockFrame = 0;
  function helpDockAvoid() {
    dockFrame = 0;
    const dock = document.getElementById?.('help-dock'), fab = document.getElementById?.('help-fab');
    if (!dock || dock.hidden || typeof fab?.getBoundingClientRect !== 'function' || typeof dock.contains !== 'function') return;
    let covered = false;
    if (!helpMemory.menuOpen && !guideMemory.open) {
      // Marge de 6 px; seule l'opacité change, la bulle ne bouge pas (sinon la mesure oscillerait).
      const b = fab.getBoundingClientRect(), r = { left: b.left - 6, right: b.right + 6, top: b.top - 6, bottom: b.bottom + 6 };
      for (const el of document.querySelectorAll(DOCK_TARGETS)) {
        if (dock.contains(el) || el.closest?.('dialog:not([open])')) continue;
        const q = el.getBoundingClientRect?.(); if (!q || !q.width || !q.height) continue;
        if (q.left < r.right && q.right > r.left && q.top < r.bottom && q.bottom > r.top) { covered = true; break; }
      }
    }
    dock.classList.toggle('is-tucked', covered);
  }
  function scheduleDockAvoid() { if (!dockFrame && typeof window.requestAnimationFrame === 'function') dockFrame = window.requestAnimationFrame(helpDockAvoid); }
  window.addEventListener?.('scroll', scheduleDockAvoid, { passive: true });
  window.addEventListener?.('resize', scheduleDockAvoid);

  // Guided tour: pop-up steps over the cockpit zones; skippable with the button or Escape.
  const tourDialog = document.getElementById('cockpit-tour');
  const TOUR_STEPS = [
    { target: '#cockpit-search-form', title: 'Une seule recherche', text: 'Retrouvez un dossier ou une pièce déjà chargés, sans quitter la page. Pour chercher dans le texte des pièces, suivez le lien en bas des résultats.' },
    { target: '#status-lights', title: 'Les voyants d’état', text: 'Connexion et courriel ; la sauvegarde n’est pas suivie ici. Un voyant gris signifie « inconnu » : le portail n’affiche jamais un vert qu’il ne peut pas vérifier.' },
    { target: '#cockpit-dials', title: 'Les instruments', text: 'Pièces, temps, rendez-vous, messages, état des services et échéances. Chaque instrument ouvre son panneau sous la barre; glissez ou utilisez les flèches pour passer de l’un à l’autre. Ce qui n’est pas relié affiche « bientôt ».' },
    { target: '#work-queue', title: 'La file de travail', text: 'Ce qui demande votre attention dans le dossier sélectionné, une ligne par élément, avec l’action directe.' },
    { target: '#activity-feed', title: 'L’activité récente', text: 'Les pièces, messages, temps et rendez-vous les plus récents du dossier.' },
    { target: '#cockpit-integrations', title: 'Les intégrations', text: 'Téléphonie MIMT, Zoom, Outlook, Google Agenda et les autres services. Chaque connexion explique d’abord ce qui est partagé.' },
    { target: '#workspace-nav', mobileTarget: '.tabbar', title: 'La navigation', text: 'Accueil, Dossiers, Pièces, Intégrations et Réglages. Sur téléphone, la barre du bas.' },
  ];
  let tourTarget = null;
  function clearTourTarget() { tourTarget?.classList.remove('tour-target'); tourTarget = null; }
  function narrow() { return typeof window.matchMedia === 'function' && window.matchMedia('(max-width: 860px)').matches; }
  function tourHtml(index) {
    const step = TOUR_STEPS[index], last = index === TOUR_STEPS.length - 1;
    const dots = TOUR_STEPS.map((_, i) => `<i${i === index ? ' class="on"' : ''}></i>`).join('');
    return `<div class="tour-ring" aria-hidden="true"></div><div class="tour-card"><div class="tour-head"><span class="tour-count mono">${index + 1} / ${TOUR_STEPS.length}</span><span class="tour-dots" aria-hidden="true">${dots}</span><button type="button" class="icon-button" data-action="tour-skip" aria-label="Passer le tutoriel">${icon('close')}</button></div><h2 id="cockpit-tour-title">${esc(step.title)}</h2><p id="cockpit-tour-text">${esc(step.text)}</p><div class="tour-foot"><div class="tile-actions"><button type="button" class="button subtle small" data-action="tour-skip">Passer</button>${index ? '<button type="button" class="button secondary small" data-action="tour-prev">Précédent</button>' : ''}<button type="button" class="button small" data-action="tour-next">${last ? 'Terminer' : 'Suivant'}</button></div></div><p class="tour-privacy">Seule votre progression dans la visite est retenue, jamais une donnée de dossier.</p></div>`;
  }
  function showTourStep(index) {
    if (!tourDialog) return;
    const step = TOUR_STEPS[index];
    tutorialMemory.step = index;
    clearTourTarget();
    const target = document.querySelector?.(narrow() && step.mobileTarget ? step.mobileTarget : step.target);
    if (target && target.getClientRects?.().length) {
      tourTarget = target; target.classList.add('tour-target');
      target.scrollIntoView?.({ block: 'center', behavior: 'auto' });
    }
    document.getElementById('cockpit-tour-content').innerHTML = tourHtml(index);
    if (!tourDialog.open) tourDialog.showModal();
    placeTourRing();
    // The navigation rail widens when highlighted: place the ring again once it has opened.
    window.setTimeout(() => { if (tourDialog.open) placeTourRing(); }, 260);
    tourDialog.querySelector?.('[data-action="tour-next"]')?.focus();
  }
  // The ring sits in the dialog's top layer, over the highlighted zone; its wide shadow dims the rest of the page.
  function placeTourRing() {
    const ring = tourDialog?.querySelector?.('.tour-ring');
    const rect = tourTarget?.getBoundingClientRect?.();
    tourDialog?.classList.toggle('no-target', !rect);
    if (!ring) return;
    ring.hidden = !rect;
    if (!rect) return;
    const pad = 6, top = Math.max(4, rect.top - pad), left = Math.max(4, rect.left - pad);
    const width = Math.min(window.innerWidth - 4, rect.right + pad) - left, height = Math.min(window.innerHeight - 4, rect.bottom + pad) - top;
    Object.assign(ring.style, { top: `${top}px`, left: `${left}px`, width: `${Math.max(0, width)}px`, height: `${Math.max(0, height)}px` });
    tourDialog.classList.toggle('at-top', rect.top + rect.height / 2 > window.innerHeight / 2);
  }
  window.addEventListener?.('resize', () => { if (tourDialog?.open) placeTourRing(); });
  // Crossing the desktop breakpoint swaps the home between the workspace and the cockpit, without a reload.
  const wideQuery = typeof window.matchMedia === 'function' ? window.matchMedia('(min-width: 1180px)') : null;
  wideQuery?.addEventListener?.('change', () => { if (state.view === 'home') render(); });
  // A soft light follows the pointer on the workspace cards (pure decoration; skipped when motion is reduced).
  main.addEventListener?.('pointermove', (event) => {
    const card = event.target?.closest?.('.ws-glow, .ws-card, .ws-case');
    if (!card || reducedMotion()) return;
    const box = card.getBoundingClientRect();
    card.style.setProperty('--mx', `${Math.round(event.clientX - box.left)}px`); card.style.setProperty('--my', `${Math.round(event.clientY - box.top)}px`);
  });
  function startTour() {
    if (!['demo', 'authenticated'].includes(state.mode)) return;
    closeCockpitModal(); closeLocalSearch();
    if (state.view !== 'home') navigate('home');
    document.body?.classList.remove('drawer-open');
    showTourStep(0);
  }
  function endTour(status) {
    tutorialMemory.status = status;
    clearTourTarget();
    if (tourDialog?.open) tourDialog.close();
    if (state.view === 'home' || state.view === 'settings') render();
  }
  // Focus stays inside an open cockpit dialog: Tab and Shift+Tab cycle between its controls.
  function trapFocus(node) {
    node?.addEventListener('keydown', (event) => {
      if (event.key !== 'Tab') return;
      const items = [...node.querySelectorAll('button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled])')].filter(item => item.getClientRects().length);
      if (!items.length) return;
      const first = items[0], last = items[items.length - 1];
      if (event.shiftKey && (document.activeElement === first || !node.contains(document.activeElement))) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && (document.activeElement === last || !node.contains(document.activeElement))) { event.preventDefault(); first.focus(); }
    });
  }
  trapFocus(cockpitModal); trapFocus(tourDialog);
  // Escape closes the tour: remembered as skipped.
  tourDialog?.addEventListener('cancel', event => { event.preventDefault(); endTour('skipped'); });

  function render(focus = false) {
    header();
    const shell = document.body?.classList;
    if (typeof shell?.toggle === 'function') shell.toggle('ws-desktop', state.view === 'home' && ['demo', 'authenticated'].includes(state.mode) && desktop() && !firstSteps());
    if (typeof shell?.toggle === 'function') shell.toggle('signed-out', !['demo', 'authenticated', 'loading'].includes(state.mode));
    if (state.mode === 'loading') return;
    const shown = `${state.mode}:${state.view}:${state.selectedId || ''}`;
    main.classList.toggle('enter', main.dataset.shown !== shown);
    main.dataset.shown = shown;
    if (state.mode === 'signedout') {
      main.innerHTML = signedOut();
      // Lot 13 : sur ordinateur, le guide se présente une fois, deux secondes après l'arrivée; jamais sur téléphone (D-045).
      if (!guideMemory.autoShown && desktop()) { guideMemory.autoShown = true; window.setTimeout(() => { if (state.mode === 'signedout' && !guideMemory.open && !helpMemory.menuOpen) showGuide(false); }, 2000); }
      scheduleWelcome();
    }
    else if (state.view === 'home' && firstSteps()) main.innerHTML = firstStepsView();
    else if (state.view === 'home' && desktop()) { const railScroll = document.getElementById('cockpit-dials')?.scrollLeft, listScroll = document.querySelector?.('.ws-list')?.scrollTop; main.innerHTML = workspaceView(); paintWorkspace(main); const rail = document.getElementById('cockpit-dials'); if (rail && Number.isFinite(railScroll)) rail.scrollLeft = railScroll; const list = document.querySelector?.('.ws-list'); if (list && Number.isFinite(listScroll)) list.scrollTop = listScroll; }
    else if (state.view === 'home') { const railScroll = document.getElementById('cockpit-dials')?.scrollLeft; main.innerHTML = cockpitView(); const rail = document.getElementById('cockpit-dials'); if (rail && Number.isFinite(railScroll)) rail.scrollLeft = railScroll; }
    else if (state.view === 'cases') main.innerHTML = casesView();
    else if (state.view === 'search') main.innerHTML = searchView() + (state.demo ? '' : '<section class="panel cockpit-panel live-panel" data-live="canlii" aria-label="Vérifier une décision citée" hidden></section>');
    else if (state.view === 'integrations') main.innerHTML = integrationsView();
    else if (state.view === 'clients') { main.innerHTML = clientsView(); void loadClients(); }
    else if (state.view === 'settings') main.innerHTML = settingsView();
    else if (state.view === 'equipe') main.innerHTML = equipeView();
    else if (!state.detail) main.innerHTML = noCase();
    else main.innerHTML = ({ documents: () => documentsView() + (state.demo ? '' : '<section class="panel cockpit-panel live-panel" data-live="case-requests" aria-label="Pièces demandées"></section>' + (isClientSide() ? '' : '<section class="panel cockpit-panel live-panel" data-live="case-signatures" aria-label="Signature électronique" hidden></section>')), messages: messagesView, timeline: timelineView, time: timeView, communications: () => communicationsView() + (state.demo ? '' : '<section class="panel cockpit-panel live-panel" data-live="case-deadlines" aria-label="Échéances du dossier"></section>'), usage: usageView, live: liveView, journal: journalView })[state.view]();
    window.BAWorkspace?.afterRender(main);
    window.BALive?.afterRender(main);
    if (focus) main.focus({ preventScroll: true });
    if (state.revealRef) revealPending();
    // Lot 11 : the guide no longer opens by itself (it covered the phone screen); the robot button opens it on demand.
  }
  // Lot 41 : après « Ouvrir » depuis la chronologie, on fait défiler jusqu'à l'élément visé et on le souligne trois secondes.
  // Les panneaux vivants (pièces demandées, échéances) arrivent après le rendu : on réessaie un moment, puis on abandonne sans bruit.
  // La référence reste active trois secondes : un nouveau rendu pendant ce temps (panneau vivant qui arrive) la ré-applique sans
  // refaire défiler si la ligne est déjà à l'écran.
  function revealPending(attempt = 0) {
    const ref = state.revealRef;
    if (!ref) return;
    const target = document.querySelector(`[data-ref="${ref.kind}:${ref.id}"]`) || document.getElementById(`${ref.kind}-${ref.id}`);
    if (!target) { if (attempt < 12) setTimeout(() => revealPending(attempt + 1), 250); else state.revealRef = null; return; }
    if (target.classList.contains('is-revealed')) return;
    target.classList.add('is-revealed');
    const box = target.getBoundingClientRect();
    if (box.top < 0 || box.bottom > window.innerHeight) target.scrollIntoView?.({ block: 'center', behavior: reducedMotion() ? 'auto' : 'smooth' });
    if (!target.hasAttribute('tabindex')) target.setAttribute('tabindex', '-1');
    target.focus?.({ preventScroll: true });
    if (!ref.timer) ref.timer = setTimeout(() => { if (state.revealRef === ref) state.revealRef = null; document.querySelectorAll('.is-revealed').forEach(el => el.classList.remove('is-revealed')); }, 3200);
  }
  // Lot 51 : résultat d'un code QR scanné. Un code d'un dossier qui n'est pas le vôtre n'est jamais confirmé.
  async function checkScannedCode(caseId, code) {
    if (!state.cases.some(item => item.id === caseId)) {
      render();
      showDialog('Code non reconnu', 'Ce code ne correspond à aucun de vos dossiers.', `<div class="callout warning">${icon('info')}<p><strong>Ne donnez aucun renseignement</strong>La personne devant vous ne peut pas prouver qu’elle travaille sur votre dossier. En cas de doute, écrivez à votre avocat dans Échanges.</p></div>`);
      return;
    }
    await loadCase(caseId, 'home');
    try {
      const result = await api(`/api/cases/${encodeURIComponent(caseId)}/verification/check`, { method: 'POST', body: JSON.stringify({ code }) });
      const title = currentCase()?.title || 'votre dossier';
      showDialog(result.valid ? 'Code vérifié' : 'Code invalide', result.valid ? `C’est bien le code du dossier « ${title} ».` : 'Ce code n’est pas, ou n’est plus, celui de ce dossier.', result.valid
        ? `<div class="callout success">${icon('check')}<p><strong>Vérification réussie</strong>La vérification est inscrite au journal du dossier.</p></div>`
        : `<div class="callout warning">${icon('info')}<p><strong>Ne donnez aucun renseignement</strong>Un code périmé peut venir d’une ancienne capture d’écran. Demandez à la personne de vous montrer le code actuel, ou écrivez à votre avocat dans Échanges.</p></div>`);
    } catch (error) { notify(error.message, true); }
  }
  function showDialog(title, subtitle, body) {
    document.getElementById('dialog-content').innerHTML = `<div class="dialog-header"><div><h2 id="dialog-title">${esc(title)}</h2><p>${esc(subtitle)}</p></div><button class="icon-button" type="button" data-action="close-dialog" aria-label="Fermer la fenêtre">${icon('close')}</button></div><div class="dialog-body">${body}</div>`;
    if (!dialog.open) dialog.showModal();
  }
  function formFooter(submitLabel) {
    return `<p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button secondary" type="button" data-action="close-dialog">Annuler</button><button class="button" type="submit">${esc(submitLabel)}</button></div>`;
  }
  // Ce que la demande guidée (/demande) laisse au tableau de bord (élargi le 30 novembre 2026) : toutes ses réponses dans le
  // fragment (#demande=, JSON), que le navigateur ne transmet jamais au serveur; l'ancien lien (#resume=) reste compris. Lu une
  // fois au démarrage puis effacé de l'adresse. Le nom et le courriel préremplissent l'inscription; le reste est déposé dans le
  // compte dès la preuve du courriel (syncPendingRequest), puis devient le premier dossier. Au départ vers Google, la demande
  // part avec la requête et le serveur la garde avec le parcours PKCE : aucun stockage dans le navigateur.
  // Noms des domaines avant la connexion (la liste complète arrive avec la session).
  const DOMAIN_NAMES = { family: 'Famille et jeunesse', business: 'Affaires et entreprises', criminal: 'Criminel et pénal', 'real-estate': 'Immobilier', immigration: 'Immigration et citoyenneté', administrative: 'Administratif', liability: 'Responsabilité civile et dommages', employment: 'Travail et emploi', civil: 'Civil et contrats', tax: 'Fiscalité', housing: 'Logement et bail', estates: 'Successions et testaments', rights: 'Droits et libertés', insolvency: 'Faillite et dettes', municipal: 'Municipal', other: '' };
  function handoffObject(value) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
    const domain = typeof value.domain === 'string' && /^[a-z-]{1,40}$/u.test(value.domain) ? value.domain : null;
    const summary = typeof value.summary === 'string' ? value.summary.trim().slice(0, 1500) : '';
    const name = typeof value.name === 'string' ? value.name.trim().slice(0, 160) : '';
    const email = typeof value.email === 'string' ? value.email.trim().slice(0, 320) : '';
    const { name: _n, email: _e, ...fiche } = value;
    return domain || summary || name || email ? { domain, summary, name, email, fiche: { ...fiche, domain, summary } } : null;
  }
  function readHandoffFromLocation() {
    let found = null;
    try {
      const domain = new URLSearchParams(window.location.search).get('domaine') || '';
      const full = /^#demande=(.*)$/u.exec(window.location.hash || '');
      const legacy = /^#resume=(.*)$/u.exec(window.location.hash || '');
      if (full) { try { found = handoffObject(JSON.parse(decodeURIComponent(full[1]))) || found; } catch { /* lien abîmé : ignoré */ } }
      else if (legacy || domain) {
        let summary = '';
        if (legacy) { try { summary = decodeURIComponent(legacy[1]); } catch { summary = ''; } }
        found = handoffObject({ domain: /^[a-z-]{1,40}$/u.test(domain) ? domain : null, summary }) || found;
      }
      if (full || legacy) window.history?.replaceState?.(null, '', window.location.pathname + window.location.search);
    } catch { /* adresse laissée telle quelle */ }
    return found;
  }
  // Après la preuve du courriel : la demande en mémoire est déposée dans le compte, puis relue (elle survit à Stripe).
  async function syncPendingRequest() {
    state.pendingRequest = null;
    if (state.demo || !state.capabilities?.clientAccount) return null;
    if (state.handoff) {
      try { await api('/api/client/demande', { method: 'POST', body: JSON.stringify(state.handoff.fiche) }); state.handoff = null; } catch { /* reste proposé dans le formulaire */ }
    }
    try { state.pendingRequest = (await api('/api/client/demande')).pending || null; } catch { state.pendingRequest = null; }
    return state.pendingRequest;
  }
  function readHandoff() {
    const pending = state.pendingRequest;
    if (pending?.fiche) return { domain: pending.fiche.domain && caseDomains().some(d => d.id === pending.fiche.domain) ? pending.fiche.domain : null, summary: pending.fiche.summary || '', title: pending.suggestedTitle || '', sections: pending.sections || [], pending: true };
    const value = state.handoff;
    if (!value) return null;
    const domain = value.domain && caseDomains().some(d => d.id === value.domain) ? value.domain : null;
    return domain || value.summary ? { domain, summary: value.summary } : null;
  }
  function clearHandoff() { state.handoff = null; state.pendingRequest = null; }
  // Domaines de droit du catalogue (D-036), annoncés par /api/capabilities; le champ n'apparaît pas sans eux.
  function caseDomains() { return Array.isArray(state.capabilities?.caseMatching?.domains) ? state.capabilities.caseMatching.domains : []; }
  function domainField(selected = null, { prefix = 'case' } = {}) {
    const domains = caseDomains();
    if (!domains.length) return '';
    return `<div class="field"><label for="${prefix}-domain">Domaine de droit</label><select id="${prefix}-domain" name="domain"><option value=""${selected ? '' : ' selected'}>Je ne sais pas encore</option>${domains.map(d => `<option value="${esc(d.id)}"${d.id === selected ? ' selected' : ''}>${esc(d.label)}</option>`).join('')}</select><small>Le domaine dit à quels avocats votre dossier sera proposé quand il sera prêt.</small></div>`;
  }
  function summaryField(value = '', { prefix = 'case' } = {}) {
    return `<div class="field"><label for="${prefix}-summary">Votre situation, en quelques phrases <span class="table-subtext">facultatif</span></label><textarea id="${prefix}-summary" name="summary" maxlength="1500" placeholder="Ce qui s’est passé, ce que vous cherchez à obtenir, les dates importantes…">${esc(value)}</textarea><small>Ce résumé est la première chose que l’avocat lit. Pas de numéro d’assurance sociale ni de mot de passe.</small></div>`;
  }
  // Dépôt de pièces dès la création du dossier (demande du propriétaire, 18 novembre 2026) : facultatif, plusieurs fichiers,
  // envoyés un à un après la création, avec les mêmes limites et les mêmes gardes (forfait D-041) que l'espace de travail.
  function filesField() {
    const accept = '.pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.txt,.csv,.json,.eml,.doc,.docx,.xls,.xlsx,.pptx,.webm,.mp4,.m4a,.mp3';
    return `<div class="field"><label for="case-files">Vos premières pièces <span class="table-subtext">facultatif, plusieurs fichiers</span></label><input id="case-files" class="file-input" name="files" type="file" multiple accept="${accept}"><small>Photos, PDF, documents, vidéo ou audio · ${esc(bytes(state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES))} au plus par fichier, 20 à la fois. Vous pourrez en ajouter en tout temps.</small></div>`;
  }
  function openNewCase({ welcome = false } = {}) {
    if (!canMutate()) return;
    const handoff = readHandoff();
    const subtitle = handoff?.pending ? 'Toutes les réponses de votre demande sont reprises : vérifiez le titre, et le dossier est créé avec sa fiche.'
      : handoff ? 'Le domaine et le résumé de votre demande sont repris : vérifiez-les, donnez un titre, et le dossier est créé.'
      : welcome ? '14 jours gratuits pour commencer. Un titre, le domaine, vos premières pièces : votre dossier est prêt à être préparé.'
        : 'Un titre clair, le domaine et quelques phrases suffisent pour commencer.';
    showDialog(welcome ? 'Votre premier dossier' : 'Nouveau dossier', subtitle, `<form id="case-form"><div class="field"><label for="case-title">Titre du dossier</label><input id="case-title" name="title" required maxlength="200" autocomplete="off" placeholder="Nommer le dossier" value="${esc(handoff?.title || '')}"></div>${handoff?.pending ? `<input type="hidden" name="fromRequest" value="1">${ficheRecap(handoff.sections)}` : ''}${domainField(handoff?.domain || null)}${summaryField(handoff?.summary || '')}${filesField()}<div class="field"><label for="case-reference">Référence <span class="table-subtext">facultatif</span></label><input id="case-reference" name="reference" maxlength="100" autocomplete="off" placeholder="Votre référence de classement"><small>Évitez les renseignements personnels inutiles dans le titre et la référence.</small></div>${formFooter(welcome ? 'Créer mon dossier' : 'Créer le dossier')}</form>`);
  }
  function openCaseProfile() {
    if (!canMutate() || !state.detail) return;
    const profile = state.detail.case?.profile || {};
    showDialog('Domaine et résumé du dossier', 'Ce que l’avocat lit avant d’accepter votre dossier.', `<form id="case-profile-form">${domainField(profile.domain, { prefix: 'profile' }) || '<p class="callout">Les domaines de droit ne sont pas disponibles pour l’instant.</p>'}${summaryField(profile.summary || '', { prefix: 'profile' })}${formFooter('Enregistrer')}</form>`);
  }
  // Phase 2 : invitation directe d'un avocat précis par la personne cliente.
  // Le portail n'envoie rien : le client copie le code ou le lien invité et envoie lui-même le courriel depuis sa messagerie.
  function guestLink(code) { return `${location.origin}/invitation?code=${encodeURIComponent(code)}`; }
  function inviteMailto(caseTitle, code) {
    const subject = `Invitation à voir mon dossier BesoinAvocat — ${caseTitle}`;
    const body = `Bonjour,\n\nJe vous invite à voir mon dossier « ${caseTitle} » sur BesoinAvocat, sans créer de compte :\n${guestLink(code)}\n\nLe lien vous fait entrer directement dans le dossier, sans inscription : vous pouvez consulter et télécharger les pièces en lecture seule. Il vaut 14 jours et rouvre le dossier sans compte pendant toute sa validité. La création d’un compte vous sera proposée après la consultation, jamais avant.\n\nMerci,`;
    return `mailto:?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }
  async function openCaseInvite() {
    if (!canMutate() || !state.detail?.case) return;
    const caseId = state.selectedId, title = currentCase()?.title || 'ce dossier';
    showDialog('Inviter un avocat précis', 'Un code à remettre à un avocat en particulier — le portail n’envoie aucun courriel.', '<p>Chargement…</p>');
    try {
      const list = await api(`/api/cases/${encodeURIComponent(caseId)}/invitations`);
      renderCaseInvite(caseId, title, list.invitations || [], null);
    } catch (error) { showDialog('Inviter un avocat précis', 'Un code à remettre à un avocat en particulier — le portail n’envoie aucun courriel.', `<p class="form-error" role="alert">${esc(error.message)}</p><div class="form-actions"><button type="button" class="button secondary" data-action="close-dialog">Fermer</button><button type="button" class="button" data-action="case-invite-retry">Réessayer</button></div>`); }
  }
  function renderCaseInvite(caseId, title, invitations, code) {
    const items = invitations.length ? `<ul class="invite-list">${invitations.map(i => {
      const label = { open: 'Valide', used: 'Utilisée', revoked: 'Révoquée', expired: 'Expirée' }[i.status] || i.status;
      return `<li data-status="${esc(i.status)}"><span><span class="invite-status" data-status="${esc(i.status)}">${esc(label)}</span> <small>créée le ${esc(date(i.createdAt, true))}${i.status === 'open' ? `, valide jusqu’au ${esc(date(i.expiresAt))}` : i.usedAt ? `, acceptée le ${esc(date(i.usedAt, true))}` : ''}</small><br><small class="invite-access">${i.guestAccess && i.guestAccess.views ? `Ouvert ${esc(i.guestAccess.views)} fois par le lien, dernière ouverture le ${esc(date(i.guestAccess.lastViewedAt, true))}.` : 'Jamais ouvert par le lien.'}</small></span>${i.status === 'open' ? `<button type="button" class="button secondary small" data-action="case-invite-revoke" data-case="${esc(caseId)}" data-id="${esc(i.id)}" data-title="${esc(title)}">Révoquer</button>` : ''}</li>`;
    }).join('')}</ul>` : '<p>Aucun code n’a encore été créé pour ce dossier.</p>';
    showDialog('Inviter un avocat précis', 'Un code à remettre à un avocat en particulier — le portail n’envoie aucun courriel.',
      `<p>Dossier « ${esc(title)} ». Remettez ce lien à votre avocat : il entre directement dans ce dossier, sans créer de compte, et peut consulter et télécharger les pièces en lecture seule. Le lien vaut 14 jours et rouvre le dossier sans inscription pendant toute sa validité. La création d’un compte lui est proposée après la consultation, jamais avant.</p><p class="lawyer-help"><strong>Confidentialité :</strong> toute personne qui possède ce lien peut lire les pièces jusqu’à son expiration ou sa révocation. Ne le transmettez qu’à votre avocat et révoquez-le dès qu’il n’est plus nécessaire. ${invitations[0] && invitations[0].guestAccess && invitations[0].guestAccess.caseGuestDownloads && invitations[0].guestAccess.caseGuestDownloads.count ? `Pièces téléchargées sans compte : ${esc(invitations[0].guestAccess.caseGuestDownloads.count)}.` : 'Aucune pièce téléchargée sans compte.'}</p>` +
      (code ? `<div class="invite-code">${esc(code)}</div><div class="form-actions is-start"><button type="button" class="button secondary small" data-action="case-invite-copy" data-code="${esc(code)}">Copier le code</button><button type="button" class="button secondary small" data-action="case-invite-copy-link" data-link="${esc(guestLink(code))}">Copier le lien invité</button><a class="button secondary small" href="${esc(inviteMailto(title, code))}">Écrire le courriel</a></div><p>Ce code ne sera plus affiché : notez-le ou copiez-le maintenant. Le courriel s’ouvre dans votre messagerie : c’est vous qui l’envoyez.</p>` : '') +
      items +
      `<div class="form-actions"><button class="button secondary" type="button" data-action="close-dialog">Fermer</button><button class="button" type="button" data-action="case-invite-create" data-case="${esc(caseId)}" data-title="${esc(title)}">Créer un nouveau code</button></div>`);
  }
  async function refreshCaseInvite(caseId, title, code) {
    try { const list = await api(`/api/cases/${encodeURIComponent(caseId)}/invitations`); renderCaseInvite(caseId, title, list.invitations || [], code || null); }
    catch (error) { notify(error.message, true); }
  }
  // Le gestionnaire de clics est synchrone : les gestes d'invitation passent par cet auxiliaire asynchrone.
  async function handleCaseInviteAction(action, button) {
    try {
      if (action === 'case-invite-retry') { void openCaseInvite(); return; }
      if (action === 'case-invite-create') {
        const created = await api(`/api/cases/${encodeURIComponent(button.dataset.case)}/invitations`, { method: 'POST', body: '{}' });
        await refreshCaseInvite(button.dataset.case, button.dataset.title, created.code);
      } else if (action === 'case-invite-revoke') {
        await api(`/api/cases/${encodeURIComponent(button.dataset.case)}/invitations/${encodeURIComponent(button.dataset.id)}/revoke`, { method: 'POST', body: '{}' });
        await refreshCaseInvite(button.dataset.case, button.dataset.title, null);
        notify('Invitation révoquée.');
      } else if (action === 'case-invite-copy' || action === 'case-invite-copy-link') {
        try { await navigator.clipboard.writeText(action === 'case-invite-copy' ? button.dataset.code : button.dataset.link); notify(action === 'case-invite-copy' ? 'Code copié.' : 'Lien invité copié.'); }
        catch { notify('Copie impossible : notez le code affiché.', true); }
      }
    } catch (error) { notify(error.message, true); }
  }
  // Fiche de demande (30 novembre 2026) : les réponses reprises, en sections; repliées dans la fenêtre de création.
  function ficheRows(sections) {
    return (sections || []).map(section => `<div class="fiche-section"><h3>${esc(section.title)}</h3><dl>${section.rows.map(row => `<div><dt>${esc(row.label)}</dt><dd>${esc(row.value)}</dd></div>`).join('')}</dl></div>`).join('');
  }
  function ficheRecap(sections) {
    if (!sections?.length) return '';
    const count = sections.reduce((sum, section) => sum + section.rows.length, 0);
    return `<details class="fiche-recap"><summary>${icon('check')}<span>${count} réponse${count > 1 ? 's' : ''} de votre demande reprise${count > 1 ? 's' : ''} dans la fiche du dossier</span></summary><div class="fiche-grid">${ficheRows(sections)}</div></details>`;
  }
  function caseFiche() {
    if (state.demo || !state.detail?.case) return '';
    const data = state.detail.fiche || {};
    const profile = state.detail.case.profile || {};
    const questions = Array.isArray(data.questions) ? data.questions : [];
    const client = isClientSide();
    const answered = Boolean(data.fiche?.answers && Object.keys(data.fiche.answers).length);
    const action = profile.domain && questions.length && canMutate() ? `<button type="button" class="button ${answered ? 'secondary ' : ''}small" data-action="case-fiche-answer">${answered ? 'Revoir les questions du domaine' : 'Répondre aux questions du domaine'}</button>` : '';
    if (!data.sections?.length && !action) return '';
    const lead = data.source === 'demande' ? (client ? 'Reprise de votre demande : vous n’avez rien eu à saisir de nouveau.' : 'Reprise de la demande guidée de la personne cliente.')
      : client ? `Les questions propres au domaine « ${esc(profile.domainLabel || '')} » aident l’avocat à comprendre votre dossier en un coup d’œil.` : 'Réponses de la personne cliente aux questions du domaine.';
    return `<section class="panel fiche-card" aria-labelledby="fiche-title"><div class="ready-head"><div><span class="eyebrow">FICHE DU DOSSIER</span><h2 id="fiche-title">${data.sections?.length ? 'Ce que vous avez déjà répondu' : 'Questions de votre domaine'}</h2></div>${profile.domainLabel ? `<span class="badge outline">${esc(profile.domainLabel)}</span>` : ''}</div><p>${lead}</p>${data.sections?.length ? `<div class="fiche-grid">${ficheRows(data.sections)}</div>` : ''}${action ? `<div class="ready-actions">${action}</div>` : ''}</section>`;
  }
  function openFicheAnswers() {
    if (!canMutate() || !state.detail) return;
    const questions = state.detail.fiche?.questions || [];
    const answers = state.detail.fiche?.fiche?.answers || {};
    if (!questions.length) return;
    const body = questions.map(q => `<div class="field"${q.when ? ` data-when-field="${esc(q.when.field)}" data-when-values="${esc(q.when.values.join(' '))}"` : ''}><label for="fiche-${esc(q.id)}">${esc(q.label)}</label><select id="fiche-${esc(q.id)}" name="${esc(q.id)}"><option value="">Choisir</option>${q.options.map(o => `<option value="${esc(o.id)}"${answers[q.id] === o.id ? ' selected' : ''}>${esc(o.label)}</option>`).join('')}</select></div>`).join('');
    showDialog('Questions du domaine', 'Choisissez « Je ne sais pas » au besoin. Aucune conclusion juridique n’est tirée de vos réponses.', `<form id="fiche-form">${body}${formFooter('Enregistrer')}</form>`);
    ficheConditions();
  }
  // Une question qui dépend d'une autre ne s'affiche que si la réponse attendue est choisie.
  function ficheConditions() {
    const form = document.getElementById('fiche-form'); if (!form) return;
    form.querySelectorAll('[data-when-field]').forEach(node => {
      const parent = form.elements[node.dataset.whenField];
      const show = Boolean(parent) && !parent.closest('.field')?.hidden && node.dataset.whenValues.split(' ').includes(parent.value);
      node.hidden = !show;
    });
  }
  async function submitFiche(form) {
    if (state.busy || !state.selectedId) return;
    const caseId = state.selectedId, errorNode = form.querySelector('.form-error'), button = form.querySelector('[type="submit"]');
    state.busy = true; button.disabled = true; if (errorNode) errorNode.hidden = true;
    try {
      const answers = {};
      form.querySelectorAll('select').forEach(select => { if (select.value && !select.closest('.field')?.hidden) answers[select.name] = select.value; });
      await api(`/api/cases/${encodeURIComponent(caseId)}/fiche`, { method: 'POST', body: JSON.stringify({ answers }) });
      await refreshDetail(caseId);
      if (dialog.open) dialog.close(); render(); notify('Réponses enregistrées dans la fiche du dossier.');
    } catch (error) {
      if (errorNode?.isConnected) { errorNode.textContent = error.message; errorNode.hidden = false; } else notify(error.message, true);
    } finally { state.busy = false; button.disabled = false; }
  }
  // Du dossier en préparation au dossier accepté (D-036) : l'état se lit dans le dossier, avec le geste suivant.
  function caseReadiness() {
    if (state.demo || !state.detail?.case) return '';
    const profile = state.detail.case.profile || { status: 'preparation', domain: null, summary: '' };
    const client = isClientSide();
    const domain = profile.domainLabel ? `<span class="badge outline">${esc(profile.domainLabel)}</span>` : '<span class="badge warning">Domaine à préciser</span>';
    const mutate = canMutate() ? '' : ' disabled';
    const edit = client ? `<button type="button" class="button secondary small" data-action="case-profile"${mutate}>${profile.domain ? 'Modifier le domaine ou le résumé' : 'Préciser le domaine'}</button>` : '';
    // Phase 2 : inviter un avocat précis, en plus de l'offre ouverte aux avocats du domaine.
    const invite = client ? `<button type="button" class="button secondary small" data-action="case-invite"${mutate}>${icon('mail')}Inviter un avocat précis</button>` : '';
    const summary = profile.summary ? `<p class="ready-summary">${esc(profile.summary)}</p>` : (client ? '<p class="ready-summary muted">Aucun résumé pour l’instant : quelques phrases aident l’avocat à comprendre votre situation.</p>' : '');
    let tone = 'prep', title, text, actions;
    if (profile.status === 'accepte') {
      tone = 'ok'; title = caseLawyerName() ? `Dossier accepté par ${caseLawyerName()}` : 'Dossier accepté par un avocat';
      text = `Accepté le ${esc(date(profile.acceptedAt, true))}. ${client ? 'Les conditions du mandat se conviennent maintenant entre vous, dans les messages du dossier.' : 'Convenez des conditions du mandat avec la personne cliente dans les messages du dossier.'}`;
      actions = `<button type="button" class="button small" data-view="messages">${icon('message')}Ouvrir les messages</button>`;
    } else if (profile.status === 'pret') {
      tone = 'wait'; title = client ? 'Votre dossier est offert aux avocats' : 'Dossier offert aux avocats';
      text = `Prêt depuis le ${esc(date(profile.readyAt, true))}. Les avocats du domaine voient le titre, le résumé et le nombre de pièces, jamais les pièces. Aucune garantie d’acceptation ni de délai.`;
      actions = client ? `<button type="button" class="button secondary small" data-action="case-reopen"${mutate}>Reprendre la préparation</button>${edit}${invite}` : '';
    } else {
      title = client ? 'Préparez votre dossier, puis offrez-le à un avocat' : 'Dossier en préparation';
      text = client ? 'Rassemblez vos pièces et décrivez votre situation. Quand c’est prêt, déclarez-le : un avocat du domaine pourra l’accepter. Vous pouvez aussi inviter un avocat précis dès maintenant, sans attendre l’offre ouverte.' : 'La personne cliente rassemble ses pièces; le dossier n’est pas encore offert aux avocats.';
      actions = client ? `<button type="button" class="button small" data-action="case-ready"${mutate || (profile.domain ? '' : ' disabled')} title="${profile.domain ? '' : 'Précisez d’abord le domaine de droit'}">${icon('check')}Mon dossier est prêt pour un avocat</button>${edit}${invite}` : '';
    }
    return `<section class="panel ready-card" data-tone="${tone}" aria-labelledby="ready-title"><div class="ready-head"><div><span class="eyebrow">VERS VOTRE AVOCAT</span><h2 id="ready-title">${esc(title)}</h2></div>${domain}</div><p>${text}</p>${summary}${actions ? `<div class="ready-actions">${actions}</div>` : ''}</section>`;
  }
  async function setCaseReadiness(step, button) {
    if (!canMutate() || !state.selectedId || state.busy) return;
    state.busy = true; if (button) button.disabled = true;
    const caseId = state.selectedId;
    try {
      const result = await api(`/api/cases/${encodeURIComponent(caseId)}/${step}`, { method: 'POST', body: '{}' });
      await refreshDetail(caseId);
      state.cases = (await api('/api/cases')).cases || state.cases;
      notify(result.profile?.status === 'pret' ? 'Votre dossier est maintenant offert aux avocats de ce domaine.' : 'Le dossier est de retour en préparation; les avocats ne le voient plus.');
    } catch (error) {
      notify(error.message, true);
    } finally { state.busy = false; render(true); }
  }
  function openUpload() {
    if (!canMutate() || !state.selectedId) return;
    const options = (state.detail.documents || []).map((doc) => `<option value="${esc(doc.id)}">${esc(doc.name)} — v${esc(doc.versionNumber || 1)}</option>`).join('');
    showDialog('Ajouter une pièce', 'Le fichier est conservé avec son empreinte et sa provenance.', `<form id="upload-form"><div class="field"><label for="document-file">Fichier original</label><input id="document-file" class="file-input" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,.tif,.tiff,.txt,.csv,.json,.eml,.doc,.docx,.xls,.xlsx,.pptx,.webm,.mp4,.m4a,.mp3" required><small>Un fichier à la fois · ${esc(bytes(state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES))} maximum. PDF, images, texte, courriel, documents bureautiques, vidéo et audio.</small></div><div class="form-grid"><div class="field"><label for="source-type">Nature de la source</label><select id="source-type" name="sourceType"><option value="original">Original</option><option value="declaration">Déclaration</option><option value="analyse">Analyse</option><option value="ocr">Extraction OCR</option></select></div><div class="field"><label for="version-of">Lien à une version antérieure</label><select id="version-of" name="versionOf"><option value="">Nouvelle pièce</option>${options}</select></div></div><div class="field"><label for="source-reference">Provenance et référence</label><textarea id="source-reference" name="sourceReference" rows="2" maxlength="2048" placeholder="Origine, auteur, date, référence du courriel ou de la pièce…"></textarea><small>Décrivez ce qui est connu ; signalez ce qui reste à établir.</small></div><div class="field"><label for="extracted-text">Texte saisi ou extrait — facultatif</label><textarea id="extracted-text" name="extractedText" maxlength="200000" placeholder="Texte de travail destiné à la recherche, à comparer au fichier original…"></textarea><small>Aucun OCR automatique n’est lancé. Ce texte reste marqué « À vérifier », même si vous l’avez relu.</small></div><div class="callout warning">${icon('info')}<p>Le serveur calcule l’empreinte du fichier. Une empreinte identique permet de repérer un doublon ; elle ne prouve ni l’authenticité du document ni la véracité de son contenu.</p></div>${formFooter('Ajouter au dossier')}</form>`);
  }
  function openTime() {
    if (!canMutate()) return;
    showDialog('Soumettre du temps', 'Une entrée déclarée, à valider séparément.', `<form id="time-form"><div class="field"><label for="time-description">Travail effectué</label><textarea id="time-description" name="description" required maxlength="2000" placeholder="Décrivez précisément l’intervention…"></textarea></div><div class="field"><label for="time-minutes">Durée en minutes</label><input id="time-minutes" name="minutes" type="number" min="1" max="1440" step="1" required inputmode="numeric"><small>De 1 à 1 440 minutes. Aucun montant n’est calculé ni débité.</small></div>${formFooter('Soumettre pour validation')}</form>`);
  }
  function communicationScope() {
    return { caseId: state.selectedId, requestVersion: state.requestVersion, sessionVersion: state.sessionVersion };
  }
  function sameCommunicationScope(scope) {
    return scope.caseId === state.selectedId && scope.requestVersion === state.requestVersion && scope.sessionVersion === state.sessionVersion && canMutate();
  }
  function bindCommunicationForm(form) {
    const scope = communicationScope();
    form.dataset.caseId = scope.caseId;
    form.dataset.requestVersion = String(scope.requestVersion);
    form.dataset.sessionVersion = String(scope.sessionVersion);
  }
  function communicationFormScope(form) {
    return { caseId: form.dataset.caseId, requestVersion: Number(form.dataset.requestVersion), sessionVersion: Number(form.dataset.sessionVersion) };
  }
  function finishCommunicationAction(trigger) {
    const wasBusy = state.busy;
    state.busy = false; trigger.disabled = false;
    // A different dossier may have finished loading while this action was pending.
    if (wasBusy && state.mode === 'authenticated' && !state.caseLoading && ['communications', 'usage'].includes(state.view)) render();
  }
  function openCommunication() {
    if (!canApprove() || !communicationReady() || state.busy) return;
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'fuseau de votre appareil';
    showDialog('Planifier un rendez-vous', 'Un repère au dossier, sans invitation ni appel automatique.', `<form id="communication-form"><div class="field"><label for="communication-title">Objet du rendez-vous</label><input id="communication-title" name="title" required maxlength="160" autocomplete="off" placeholder="Préparation, point sur les pièces…"></div><div class="form-grid"><div class="field"><label for="communication-kind">Type</label><select id="communication-kind" name="kind"><option value="video">Visioconférence — lien Zoom externe</option><option value="phone">Téléphone — ${mimtConnected() ? 'service raccordé (MIMT)' : 'service non connecté'}</option></select></div><div class="field"><label for="communication-date">Date et heure</label><input id="communication-date" name="scheduledAt" type="datetime-local" required><small>Fuseau de votre appareil : ${esc(zone)}. La date sera enregistrée en UTC.</small></div></div><div class="field" id="communication-link-field"><label for="communication-link">Lien de participation Zoom — facultatif</label><input id="communication-link" name="joinUrl" type="url" maxlength="1024" autocomplete="off" placeholder="https://zoom.us/j/12345678901"><small>Uniquement un lien de participation Zoom /j/numéro, avec code de participation éventuel. Ne saisissez pas de lien hôte.</small></div><div class="callout warning">${icon('info')}<p>Ce rendez-vous sera visible dans ce dossier. Aucune réunion Zoom n’est créée, aucune invitation n’est envoyée et aucun appel téléphonique n’est lancé. Le chronomètre ne démarre pas à la planification.</p></div>${formFooter('Enregistrer le rendez-vous')}</form>`);
    bindCommunicationForm(document.getElementById('communication-form'));
  }
  function openCommunicationCancel(id) {
    if (!canApprove() || state.busy) return;
    const item = communicationSessions().find(session => session.id === id);
    if (!item || item.status === 'cancelled' || item.ownTimer) return;
    showDialog('Annuler le rendez-vous', item.title, `<form id="communication-cancel-form" data-id="${esc(id)}"><p>Le rendez-vous restera dans le dossier avec le statut « Annulé ». Un rendez-vous déjà chronométré par un membre ne peut pas être annulé.</p><p>Aucun message externe n’est envoyé aux participants.</p>${formFooter('Confirmer l’annulation')}</form>`);
    bindCommunicationForm(document.getElementById('communication-cancel-form'));
  }
  async function submitCommunication(form) {
    const scope = communicationFormScope(form);
    if (!sameCommunicationScope(scope) || !canApprove() || !communicationReady() || state.busy) return;
    const button = form.querySelector('[type="submit"]'), errorNode = form.querySelector('.form-error');
    state.busy = true; button.disabled = true; errorNode.hidden = true;
    try {
      const base = `/api/cases/${encodeURIComponent(scope.caseId)}/communications`;
      let resultMessage;
      if (form.id === 'communication-cancel-form') {
        const item = communicationSessions().find(session => session.id === form.dataset.id);
        if (!item || item.ownTimer || item.status === 'cancelled') throw new Error('Ce rendez-vous ne peut plus être annulé depuis cette vue.');
        await api(`${base}/${encodeURIComponent(item.id)}/cancel`, { method: 'POST', body: '{}' });
        resultMessage = 'Le rendez-vous est annulé. Aucun message externe n’a été envoyé.';
      } else {
        const data = new FormData(form), kind = String(data.get('kind'));
        const localDate = String(data.get('scheduledAt') || ''), parsed = new Date(localDate);
        if (!localDate || Number.isNaN(parsed.getTime())) throw new Error('Précisez une date et une heure valides.');
        const title = String(data.get('title') || '').trim();
        if (!title) throw new Error('Précisez l’objet du rendez-vous.');
        const rawLink = kind === 'video' ? String(data.get('joinUrl') || '').trim() : '';
        const joinUrl = rawLink ? safeZoomUrl(rawLink) : null;
        if (rawLink && !joinUrl) throw new Error('Utilisez un lien de participation HTTPS Zoom au format /j/numéro.');
        const body = JSON.stringify({ kind, title, scheduledAt: parsed.toISOString(), joinUrl });
        // Keep the same key across retries of the same form and payload only.
        if (form.dataset.payload !== body || !form.dataset.idempotencyKey) {
          form.dataset.idempotencyKey = crypto.randomUUID(); form.dataset.payload = body;
        }
        await api(base, { method: 'POST', headers: { 'Idempotency-Key': form.dataset.idempotencyKey }, body });
        resultMessage = 'Le rendez-vous a été enregistré. Aucun appel ni chronomètre n’a été démarré.';
      }
      if (!sameCommunicationScope(scope)) return;
      if (!await refreshDetail(scope.caseId) || !sameCommunicationScope(scope)) return;
      if (form.isConnected && dialog.open) dialog.close();
      state.busy = false;
      render(); notify(resultMessage);
    } catch (error) {
      if (sameCommunicationScope(scope)) {
        if (errorNode.isConnected) { errorNode.textContent = error.message; errorNode.hidden = false; }
        else notify(error.message, true);
      }
    } finally { finishCommunicationAction(button); }
  }
  async function mutateCommunication(action, id, trigger) {
    if (!canMutate() || state.busy) return;
    const scope = communicationScope();
    let path, message;
    if (action === 'approve') {
      const entry = state.detail?.usage?.entries?.find(item => item.id === id);
      if (!canApprove() || !entry || entry.status !== 'submitted' || entry.needsReview || entry.authorSubject === state.user?.subject) return;
      path = `usage/${encodeURIComponent(id)}/approve`;
      message = 'L’usage a été validé en interne. Aucune facture ni aucun débit de crédits n’a été créé.';
    } else {
      const item = communicationSessions().find(session => session.id === id);
      if (!item || !['start', 'end'].includes(action) || item.status === 'cancelled') return;
      if (action === 'start' && (item.ownTimer || communicationSessions().some(session => session.ownTimer?.status === 'running'))) return;
      if (action === 'end' && item.ownTimer?.status !== 'running') return;
      path = `communications/${encodeURIComponent(id)}/${action}`;
      message = action === 'start' ? 'Votre chronomètre est démarré. Arrêtez-le à la fin de votre échange ; fermer la page ne l’arrête pas.' : 'Votre chronomètre est arrêté. La durée est enregistrée dans Usages, sans facturation.';
    }
    state.busy = true; trigger.disabled = true;
    try {
      await api(`/api/cases/${encodeURIComponent(scope.caseId)}/${path}`, { method: 'POST', body: '{}' });
      if (!sameCommunicationScope(scope)) return;
      if (!await refreshDetail(scope.caseId) || !sameCommunicationScope(scope)) return;
      state.busy = false;
      render(); notify(message);
    } catch (error) { if (sameCommunicationScope(scope)) notify(error.message, true); }
    finally { finishCommunicationAction(trigger); }
  }
  async function refreshIntegrations(trigger, quiet = false) {
    if (!canMutate() || state.busy) return;
    const sessionVersion = state.sessionVersion; state.busy = true; if (trigger) trigger.disabled = true;
    try {
      const data = await api('/api/integrations');
      if (sessionVersion !== state.sessionVersion) return;
      state.integrations = usableIntegrations(data); state.busy = false; render();
      if (!quiet) notify('La liste des intégrations a été actualisée.');
    } catch (error) { if (sessionVersion === state.sessionVersion) notify(error.message, true); }
    finally { state.busy = false; if (trigger?.isConnected) trigger.disabled = false; }
  }
  // The provider's consent page is a top-level navigation; it returns to /integrations/callback.
  async function connectIntegration(id, trigger) {
    if (!canMutate() || state.busy) return;
    state.busy = true; trigger.disabled = true;
    try {
      const result = await api(`/api/integrations/${encodeURIComponent(id)}/connect`, { method: 'POST', body: '{}' });
      const target = new URL(result.authorizationUrl);
      if (target.protocol !== 'https:') throw new Error('Adresse d’autorisation refusée.');
      window.location.assign(target.href);
    } catch (error) { notify(error.message, true); state.busy = false; if (trigger.isConnected) trigger.disabled = false; }
  }
  async function disconnectIntegration(id, trigger) {
    if (!canMutate() || state.busy) return;
    const sessionVersion = state.sessionVersion; state.busy = true; trigger.disabled = true;
    try {
      const result = await api(`/api/integrations/${encodeURIComponent(id)}/disconnect`, { method: 'POST', body: '{}' });
      if (sessionVersion !== state.sessionVersion) return;
      state.integrations = usableIntegrations(await api('/api/integrations'));
      state.busy = false; render();
      notify(result.revocation === 'revoked' ? 'Service déconnecté, et autorisation retirée chez le fournisseur.' : 'Service déconnecté. Retirez aussi l’autorisation dans les réglages de votre compte chez le fournisseur.');
    } catch (error) { if (sessionVersion === state.sessionVersion) notify(error.message, true); }
    finally { state.busy = false; if (trigger.isConnected) trigger.disabled = false; }
  }
  async function linkAppointment(id, provider, trigger, remove = false) {
    if (!canApprove() || state.busy) return;
    const item = communicationSessions().find(session => session.id === id);
    if (!item || item.status === 'cancelled' || !Object.hasOwn(APPOINTMENT_ACTIONS, provider)) return;
    const scope = communicationScope(); state.busy = true; trigger.disabled = true;
    try {
      await api(`/api/cases/${encodeURIComponent(scope.caseId)}/communications/${encodeURIComponent(id)}/integrations/${encodeURIComponent(provider)}${remove ? '/remove' : ''}`, { method: 'POST', body: '{}' });
      if (!sameCommunicationScope(scope)) return;
      if (!await refreshDetail(scope.caseId) || !sameCommunicationScope(scope)) return;
      state.busy = false; render();
      notify(remove ? 'L’élément a été retiré chez le fournisseur.' : provider === 'zoom' ? 'La réunion Zoom est créée. Le lien de participation est visible par les membres du dossier.' : 'Le rendez-vous est inscrit dans votre agenda.');
    } catch (error) { if (sameCommunicationScope(scope)) notify(error.message, true); }
    finally { finishCommunicationAction(trigger); }
  }
  // Next page of appointments or usages, appended to what is shown; a refresh goes back to the first page.
  async function moreCommunications(kind, trigger) {
    const current = state.detail?.[kind];
    if (state.demo || state.busy || !current?.hasMore) return;
    const scope = communicationScope(); state.busy = true; trigger.disabled = true;
    const listKey = kind === 'communications' ? 'sessions' : 'entries';
    const offset = Number.isSafeInteger(current.nextOffset) ? current.nextOffset : current[listKey].length;
    try {
      const next = await api(`/api/cases/${encodeURIComponent(scope.caseId)}/${kind === 'communications' ? 'communications' : 'usage'}?offset=${offset}`);
      if (!sameCommunicationScope(scope)) return;
      const seen = new Set(current[listKey].map(item => item.id));
      state.detail[kind] = { ...next, [listKey]: [...current[listKey], ...next[listKey].filter(item => !seen.has(item.id))] };
      state.busy = false; render();
    } catch (error) { if (sameCommunicationScope(scope)) notify(error.message, true); }
    finally { finishCommunicationAction(trigger); }
  }
  async function refreshCommunications(trigger) {
    if (!canMutate() || state.busy) return;
    const scope = communicationScope(); state.busy = true; trigger.disabled = true;
    try { if (await refreshDetail(scope.caseId) && sameCommunicationScope(scope)) { state.busy = false; render(); notify('Le suivi du dossier a été actualisé.'); } }
    catch (error) { if (sameCommunicationScope(scope)) notify(error.message, true); }
    finally { finishCommunicationAction(trigger); }
  }
  function preview(id, ordinal = 1) {
    const doc = state.detail?.documents.find((item) => item.id === id) || state.searchResults?.find((item) => item.id === id);
    if (!doc) return;
    const searchHit = state.searchResults?.find((item) => item.id === id && (item.citation?.ordinal || 1) === ordinal);
    const text = doc.extractedText || searchHit?.excerpt || '';
    showDialog('Pièce et provenance', doc.name, `<dl class="metadata-grid"><div><dt>Nature</dt><dd>${sourceBadge(doc.sourceType)}</dd></div><div><dt>État</dt><dd>${reviewBadge(doc.reviewStatus)}</dd></div><div><dt>Ajoutée le</dt><dd>${esc(date(doc.createdAt))}</dd></div><div><dt>Version et taille</dt><dd>Version ${esc(doc.versionNumber || 1)} · ${state.demo ? 'Exemple fictif' : esc(bytes(doc.bytes))}</dd></div><div class="full-width"><dt>Provenance déclarée</dt><dd>${esc(doc.sourceReference || 'Non précisée dans les données disponibles.')}</dd></div><div class="full-width"><dt>Empreinte SHA-256</dt><dd class="hash-value">${esc(state.demo ? 'Aucune empreinte réelle — document fictif.' : doc.sha256 || 'Non fournie.')}</dd></div>${duplicateDetails(doc)}${doc.versionOf ? `<div class="full-width"><dt>Version précédente</dt><dd>${esc(doc.versionOf)}</dd></div>` : ''}</dl><div class="callout warning">${icon('info')}<p>La nature et le contrôle sont des informations déclarées. Une lecture visuelle ou un texte saisi ne constitue pas une authentification de la pièce.</p></div><h3 class="transcription-title">${doc.extractedText ? 'Texte saisi ou extrait — à contrôler' : text ? 'Extrait retrouvé par la recherche — à contrôler' : 'Texte de recherche'}</h3><div class="transcription">${esc(text || 'Aucun texte fourni dans cette vue. Recherchez un passage ou téléchargez le fichier versé pour le consulter.')}</div><div class="form-actions"><button class="button secondary" type="button" data-action="close-dialog">Fermer</button>${window.BAWorkspace && state.detail?.documents.some(item => item.id === doc.id) ? `<button class="button secondary" type="button" data-action="open-file" data-id="${esc(doc.id)}">${icon('eye')}Ouvrir la pièce</button>` : ''}<button class="button" type="button" data-action="download" data-id="${esc(doc.id)}"${canMutate() ? '' : ' disabled'}>${icon('download')}${state.demo ? 'Exemple sans original réel' : 'Télécharger le fichier versé'}</button></div>`);
    if (!state.demo && doc.pageCount) {
      const panel = document.createElement('section'); panel.id = 'document-page-reader'; panel.className = 'document-page-reader';
      const actions = dialog.querySelector('.form-actions'); actions.before(panel);
      dialog.dataset.pageDocument = id;
      void loadPage(id, Math.max(0, ordinal - 1));
    } else { delete dialog.dataset.pageDocument; }
  }
  async function loadPage(id, offset) {
    const available = state.detail?.documents.find(doc => doc.id === id);
    if (!available || !Number.isSafeInteger(offset) || offset < 0 || offset >= available.pageCount) return;
    const caseId=state.selectedId, session=state.sessionVersion, request=++state.pageRequest;
    const panel=document.getElementById('document-page-reader'); if(!panel || state.demo)return;
    panel.textContent='Chargement de la page…';
    try {
      const result=await api(`/api/cases/${encodeURIComponent(caseId)}/documents/${encodeURIComponent(id)}/pages?offset=${offset}&limit=1`);
      if(caseId!==state.selectedId || session!==state.sessionVersion || request!==state.pageRequest || !dialog.open || dialog.dataset.pageDocument!==id)return;
      const page=result.pages[0], doc=result.document;
      const sourceUnit = page?.page !== null && page?.page !== undefined
        ? `${doc.mimeType === 'application/pdf' ? 'page source' : 'unité logique'} ${esc(page.page)}`
        : 'unité sans numéro de page';
      panel.innerHTML=`<h3>Lecture référencée</h3><p class="citation-line">${esc(doc.sourceDocumentId || doc.id)} · ${sourceUnit} · extrait ${offset+1} / ${esc(doc.pageCount)} · ${esc(page?.label || '')}</p><p class="table-subtext">${esc(page?.method || 'Méthode non précisée')} · texte à comparer au fichier versé.</p><div class="transcription">${esc(page?.text || 'Aucun texte disponible pour cette page/unité. Consulter le fichier versé.')}</div>${page?.visual_review_note ? `<p class="callout">${esc(page.visual_review_note)}</p>` : ''}<details><summary>Provenance de cette page / unité</summary><pre class="page-provenance">${esc(JSON.stringify(page ? Object.fromEntries(Object.entries(page).filter(([key])=>key!=='text')) : {},null,2))}</pre></details><p class="table-subtext">Pages / unités sans texte restant à obtenir : ${esc((doc.missingTextPages || []).join(', ') || 'aucune signalée dans cet index')}. OCR à contrôler : ${esc((doc.ocrPagesToVerify || []).join(', ') || 'aucun signalé dans cet index')}.</p><div class="page-controls"><button class="button secondary small" data-action="page" data-id="${esc(id)}" data-offset="${offset-1}"${offset===0?' disabled':''}>Précédente</button><span>${offset+1} / ${esc(doc.pageCount)}</span><button class="button secondary small" data-action="page" data-id="${esc(id)}" data-offset="${offset+1}"${offset+1>=doc.pageCount?' disabled':''}>Suivante</button></div><form id="page-jump-form" class="page-jump" data-document="${esc(id)}" data-case="${esc(caseId)}"><label for="page-jump">Aller à l’extrait / unité (ordre de lecture)</label><div><input id="page-jump" name="ordinal" type="number" inputmode="numeric" min="1" max="${esc(doc.pageCount)}" value="${offset+1}" required><button class="button secondary small" type="submit">Aller</button></div><small>Le numéro de page PDF ou d’unité logique est indiqué séparément dans la référence.</small></form>`;
    } catch(error) {if(caseId===state.selectedId && session===state.sessionVersion && request===state.pageRequest && dialog.open)panel.textContent=error.message;}
  }
  async function jumpPage(form) {
    const id = form.dataset.document, ordinal = Number(new FormData(form).get('ordinal'));
    const doc = state.detail?.documents.find(item => item.id === id);
    if (!dialog.open || dialog.dataset.pageDocument !== id || form.dataset.case !== state.selectedId || !doc || !Number.isSafeInteger(ordinal) || ordinal < 1 || ordinal > doc.pageCount) return;
    await loadPage(id, ordinal - 1);
  }
  async function loadCase(id, newView = state.view, focus = false, preserveSearch = false) {
    cancelSearchWork();
    const version = ++state.requestVersion;
    const sessionVersion = state.sessionVersion;
    state.caseLoading = true;
    if (dialog.open) dialog.close();
    if (id !== state.selectedId) window.BAWorkspace?.closeDock();
    render();
    try {
      const detail = state.demo ? examples[id] : await api(`/api/cases/${encodeURIComponent(id)}`);
      if (version !== state.requestVersion || sessionVersion !== state.sessionVersion || !detail) return false;
      state.selectedId = id; state.detail = detail; state.view = newView; state.documentCategory = ''; state.onlyUnresolved = false; if (state.timelineCase !== id) { state.timeline = null; state.timelineFilter = ''; }
      clearUnread(id);
      if (!preserveSearch) { state.searchResults = null; state.searchQuery = ''; state.searchMeta = null; }
      if (!state.demo) state.overview[id] = { summary: summarize(detail), at: Date.now() };
      if (newView === 'home') void loadOverview();
      return true;
    } catch (error) { if (sessionVersion === state.sessionVersion) notify(error.message, true); }
    finally {
      if (version === state.requestVersion && sessionVersion === state.sessionVersion) { state.caseLoading = false; render(focus); }
    }
  }
  async function refreshDetail(caseId = state.selectedId) {
    if (!caseId) return false;
    cancelSearchWork();
    const requestVersion = state.requestVersion;
    const sessionVersion = state.sessionVersion;
    const detail = await api(`/api/cases/${encodeURIComponent(caseId)}`);
    if (caseId !== state.selectedId || requestVersion !== state.requestVersion || sessionVersion !== state.sessionVersion) return false;
    state.detail = detail;
    return true;
  }
  async function download(id, trigger) {
    if (!canMutate()) return;
    const doc = state.detail?.documents.find((item) => item.id === id);
    if (!doc) return;
    trigger.disabled = true;
    try {
      const blob = await api(`/api/cases/${encodeURIComponent(state.selectedId)}/documents/${encodeURIComponent(id)}/download`, { asBlob: true });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a'); anchor.href = url; anchor.download = doc.name; anchor.rel = 'noopener';
      document.body.appendChild(anchor); anchor.click(); anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
      notify('Le téléchargement de la pièce a été lancé.');
    } catch (error) { notify(error.message, true); }
    finally { trigger.disabled = false; }
  }
  function cancelDictation() {
    dictationGeneration += 1;
    const previous = dictationController; dictationController = null;
    previous?.abort(); state.dictationStatus = 'idle'; state.dictationMessage = '';
  }
  function cancelSearchWork() {
    cancelDictation(); state.searchRequest += 1; state.searchPending = false;
  }
  function navigate(view) {
    if (!Object.hasOwn(VIEW_LABELS, view)) return;
    cancelSearchWork(); state.requestVersion += 1; state.caseLoading = false;
    if (dialog.open) dialog.close(); state.pageRequest += 1;
    closeLocalSearch(); closeCockpitModal(); closeHelpMenu(false); hideGuide(false); state.cockpitPanel = null;
    state.view = view; render(true);
    if (view === 'home') void loadReadyCases();
  }
  function openSearch(scope = 'all') {
    cancelSearchWork(); state.requestVersion += 1; state.caseLoading = false;
    state.searchScope = scope === 'case' && state.selectedId ? 'case' : 'all';
    state.searchResults = null; state.searchMeta = null; state.view = 'search'; render(true);
    document.getElementById('document-query')?.focus();
  }
  function beginDictation() {
    if (state.view !== 'search' || !['demo','authenticated'].includes(state.mode) || state.searchPending || state.caseLoading) return;
    if (['starting','listening'].includes(state.dictationStatus)) { dictationController?.stop(); return; }
    cancelDictation();
    if (!window.BesoinAvocatDictation) { state.dictationMessage = 'Dictée indisponible. Saisissez votre recherche au clavier.'; render(); return; }
    const generation = ++dictationGeneration, session = state.sessionVersion, selected = state.selectedId, scope = state.searchScope;
    const active = () => generation === dictationGeneration && session === state.sessionVersion && selected === state.selectedId && scope === state.searchScope && state.view === 'search' && ['demo','authenticated'].includes(state.mode);
    dictationController = window.BesoinAvocatDictation.create({ lang: state.dictationLanguage, shouldAccept: active,
      onState(status) {
        if (!active()) return;
        state.dictationStatus = status;
        state.dictationMessage = ({ starting: 'Ouverture du micro…', listening: 'Écoute en cours. Terminez ou annulez la dictée.', stopping: 'Fin de la dictée…', idle: '' })[status] || '';
        render(); document.getElementById(status === 'idle' ? 'document-query' : 'dictation-control')?.focus();
      },
      onResult(text) {
        if (!active() || typeof text !== 'string') return;
        if (text.length > 200) { state.dictationMessage = 'La dictée dépasse 200 caractères. Faites une recherche plus courte ou utilisez le clavier.'; state.dictationStatus = 'idle'; render(); return; }
        state.searchQuery = text; state.searchResults = null; state.searchMeta = null;
        state.dictationMessage = 'Texte dicté ajouté. Vous pouvez le corriger.'; render();
        if (state.dictationAutoSearch && state.searchQuery.trim()) void runSearch(state.searchQuery);
        else document.getElementById('document-query')?.focus();
      },
      onError(message) { if (active()) { state.dictationMessage = String(message || 'La dictée n’a pas abouti. Utilisez le clavier.'); state.dictationStatus = 'idle'; render(); } },
    });
    dictationController.start();
  }
  function demoSearch(query, offset, limit) {
    const words = fold(query).split(/\s+/).filter(Boolean);
    const terms = state.searchMode === 'literal' ? [fold(query)] : words;
    const hits = [];
    for (const [caseId, item] of Object.entries(examples || {})) {
      if (state.searchScope === 'case' && caseId !== state.selectedId) continue;
      for (const doc of item.documents) {
        const haystack = fold(`${doc.name} ${doc.sourceReference} ${doc.extractedText}`);
        if (terms.every(word => haystack.includes(word))) hits.push({ ...doc, documentId: doc.id, caseId, caseTitle: item.case.title, excerpt: doc.extractedText, citation: null });
      }
    }
    return { query, mode: state.searchMode, terms, results: hits.slice(offset,offset+limit), offset, limit, hasMore: hits.length > offset + limit, nextOffset: hits.length > offset + limit ? offset + limit : null, ai: false };
  }
  async function runSearch(rawQuery, more = false) {
    const query = String(rawQuery || '').trim();
    if (!query || query.length > 200 || state.view !== 'search' || state.caseLoading || !['demo','authenticated'].includes(state.mode)) return;
    if (more && (state.searchPending || !state.searchMeta?.hasMore)) return;
    const offset = more ? state.searchMeta.nextOffset : 0;
    if (!Number.isSafeInteger(offset) || offset < 0) return;
    cancelDictation(); const request = ++state.searchRequest, session = state.sessionVersion, selected = state.selectedId, scope = state.searchScope, mode = state.searchMode;
    if (scope === 'case' && !selected) { notify('Choisissez d’abord un dossier.', true); return; }
    state.searchQuery = query; state.searchPending = true;
    if (!more) { state.searchResults = null; state.searchMeta = null; }
    render(); document.getElementById('document-query')?.focus();
    const active = () => request === state.searchRequest && session === state.sessionVersion && selected === state.selectedId && scope === state.searchScope && mode === state.searchMode && state.view === 'search';
    try {
      const params = new URLSearchParams({ q: query, mode, offset: String(offset), limit: '25' });
      if (scope === 'case') params.set('caseId', selected);
      const result = state.demo ? demoSearch(query, offset, 25) : await api(`/api/search?${params}`);
      if (!active()) return;
      if (!Array.isArray(result.results)) throw new Error('Réponse de recherche invalide. Réessayez.');
      state.searchResults = more ? [...state.searchResults, ...result.results] : result.results;
      state.searchMeta = result;
    } catch (error) { if (active()) notify(error.message, true); }
    finally { if (active()) {
      const focusId = document.activeElement?.id || 'document-query';
      state.searchPending = false; render(); document.getElementById(focusId)?.focus();
    } }
  }
  async function submitSearch(form) {
    const query = String(new FormData(form).get('query') || '').trim();
    if (form.id !== 'search-form') openSearch(form.id === 'case-search-form' ? 'case' : 'all');
    await runSearch(query);
  }
  async function openSearchSource(index, downloadRequested = false, trigger = { disabled: false }) {
    const hit = state.searchResults?.[index];
    if (!Number.isSafeInteger(index) || index < 0 || !hit || state.caseLoading || (downloadRequested && state.demo)) return;
    const targetCase = hit.caseId || state.selectedId, documentId = hit.documentId || hit.id;
    if (!state.cases.some(item => item.id === targetCase)) { notify('Ce dossier n’est plus accessible. Actualisez votre session.', true); return; }
    cancelDictation();
    if (targetCase !== state.selectedId) {
      const pending = loadCase(targetCase, 'search', false, true), request = state.searchRequest;
      if (!await pending || request !== state.searchRequest) return;
    }
    if (state.view !== 'search' || targetCase !== state.selectedId || !state.detail?.documents.some(doc => doc.id === documentId)) return;
    if (downloadRequested) await download(documentId, trigger);
    else preview(documentId, hit.citation?.ordinal || 1);
  }
  function mimeFor(file) {
    const ext = file.name.split('.').pop().toLowerCase();
    const known = { pdf: 'application/pdf', jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', tif: 'image/tiff', tiff: 'image/tiff', txt: 'text/plain', csv: 'text/csv', json: 'application/json', eml: 'message/rfc822', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', webm: file.type.startsWith('audio/') ? 'audio/webm' : 'video/webm', mp4: 'video/mp4', m4a: 'audio/mp4', mp3: 'audio/mpeg' };
    return known[ext] || file.type || 'application/octet-stream';
  }
  async function fileBase64(file) {
    if (typeof FileReader === 'function') {
      // The browser's own encoder: faster and lighter than building a binary string for large videos.
      return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => { const value = String(reader.result); resolve(value.slice(value.indexOf(',') + 1)); };
        reader.onerror = () => reject(reader.error || new Error('Lecture du fichier impossible.'));
        reader.readAsDataURL(file);
      });
    }
    const array = new Uint8Array(await file.arrayBuffer());
    let binary = '';
    for (let i = 0; i < array.length; i += 16384) binary += String.fromCharCode(...array.subarray(i, i + 16384));
    return btoa(binary);
  }
  async function submitMutation(form) {
    if (!canMutate() || state.busy) return;
    state.busy = true;
    const button = form.querySelector('[type="submit"]');
    const errorNode = form.querySelector('.form-error');
    button.disabled = true; if (errorNode) errorNode.hidden = true;
    try {
      const data = new FormData(form);
      const caseId = state.selectedId;
      const casePath = `/api/cases/${encodeURIComponent(caseId)}`;
      let message = '';
      if (form.id === 'case-form') {
        const payload = { title: String(data.get('title')).trim(), reference: String(data.get('reference') || '').trim() };
        if (data.get('domain')) payload.domain = String(data.get('domain'));
        if (String(data.get('summary') || '').trim()) payload.summary = String(data.get('summary')).trim();
        const files = data.getAll('files').filter(f => f instanceof File && f.size);
        const max = state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES;
        if (files.length > 20) throw new Error('20 fichiers au plus à la fois.');
        const tooBig = files.find(f => f.size > max);
        if (tooBig) throw new Error(`« ${cleanName(tooBig.name)} » dépasse ${bytes(max)}. Retirez-le ou envoyez-le plus tard, compressé.`);
        const fromRequest = data.get('fromRequest') === '1';
        if (fromRequest) payload.domain = data.get('domain') ? String(data.get('domain')) : null;
        if (fromRequest && !payload.reference) delete payload.reference;
        if (fromRequest) payload.summary = String(data.get('summary') || '').trim();
        let result;
        try { result = await api(fromRequest ? '/api/client/demande/dossier' : '/api/cases', { method: 'POST', body: JSON.stringify(payload) }); }
        catch (error) {
          // Carte de l'essai pas encore activée (D-046) : la demande reste dans le compte et reviendra après Stripe.
          if (error.code === 'CARD_REQUIRED') { if (dialog.open) dialog.close(); state.busy = false; button.disabled = false; void maybeCardGate(); return; }
          throw error;
        }
        state.cases = (await api('/api/cases')).cases || [];
        clearHandoff();
        state.selectedId = result.case.id;
        // Les pièces choisies partent une à une; un refus du forfait (402) arrête la série sans annuler le dossier.
        let sent = 0, refused = ''; const label = button.textContent;
        for (const file of files) {
          if (button.isConnected) button.textContent = `Envoi de la pièce ${sent + 1} sur ${files.length}…`;
          try {
            await queueUpload(() => postDocument(result.case.id, file, { name: cleanName(file.name), mimeType: mimeFor(file), sourceType: 'original', reviewStatus: 'a_verifier', extractedText: '', sourceReference: `Déposé à la création du dossier le ${date(new Date().toISOString(), true)} : provenance à préciser.` }));
            sent += 1;
          } catch (error) { refused = error.message; if (error.status === 402) break; }
        }
        if (button.isConnected) button.textContent = label;
        await refreshDetail(); state.view = 'documents';
        message = sent ? `Le dossier a été créé avec ${sent} pièce${sent > 1 ? 's' : ''}.${refused ? ` ${refused}` : ' Vous pourrez en ajouter, puis le déclarer prêt pour un avocat.'}` : refused ? `Le dossier a été créé, mais la pièce n’a pas été acceptée : ${refused}` : 'Le dossier a été créé. Ajoutez vos pièces, puis déclarez-le prêt pour un avocat.';
      } else if (form.id === 'case-profile-form') {
        const payload = { summary: String(data.get('summary') || '').trim() };
        if (data.has('domain')) payload.domain = data.get('domain') ? String(data.get('domain')) : null;
        await api(`${casePath}/profile`, { method: 'POST', body: JSON.stringify(payload) });
        await refreshDetail(caseId); state.cases = (await api('/api/cases')).cases || state.cases; message = 'Domaine et résumé enregistrés.';
      } else if (form.id === 'upload-form') {
        const file = data.get('file');
        if (!(file instanceof File) || !file.size) throw new Error('Sélectionnez un fichier non vide.');
        if (file.size > (state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES)) throw new Error('Ce fichier dépasse la limite de taille du serveur.');
        if (file.name.length > 240 || /[\\/\u0000-\u001f]/.test(file.name)) throw new Error('Le nom du fichier doit être court et sans caractère de contrôle.');
        const meta = { name: file.name, mimeType: mimeFor(file), sourceType: data.get('sourceType'), sourceReference: String(data.get('sourceReference')).trim(), extractedText: String(data.get('extractedText')), reviewStatus: 'a_verifier' };
        if (data.get('versionOf')) meta.versionOf = data.get('versionOf');
        await queueUpload(() => postDocument(caseId, file, meta));
        await refreshDetail(caseId); message = 'La pièce et sa provenance ont été ajoutées. Son contenu reste à vérifier.';
      } else if (form.id === 'message-form') {
        const body = String(data.get('body')).trim();
        if (!body) throw new Error('Rédigez un message avant de l’envoyer.');
        await api(`${casePath}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
        await refreshDetail(caseId); message = 'Le message a été ajouté au dossier.';
      } else if (form.id === 'time-form') {
        await api(`${casePath}/time`, { method: 'POST', body: JSON.stringify({ description: String(data.get('description')).trim(), minutes: Number(data.get('minutes')) }) });
        await refreshDetail(caseId); message = 'Le temps a été soumis pour validation. Aucun montant n’a été débité.';
      } else return;
      if (dialog.open) dialog.close(); render(); notify(message);
    } catch (error) {
      if (errorNode?.isConnected) { errorNode.textContent = error.message; errorNode.hidden = false; }
      else notify(error.message, true);
    } finally { state.busy = false; button.disabled = false; }
  }
  async function approveTime(id, trigger) {
    if (!canApprove()) return;
    const entry = state.detail?.timeEntries.find((item) => item.id === id);
    if (!entry || entry.authorSubject === state.user?.subject) return;
    const caseId = state.selectedId;
    trigger.disabled = true;
    try {
      await api(`/api/cases/${encodeURIComponent(caseId)}/time/${encodeURIComponent(id)}/approve`, { method: 'POST', body: '{}' });
      await refreshDetail(caseId); render(); notify('L’entrée de temps a été validée. Aucun paiement n’a été déclenché.');
    } catch (error) { notify(error.message, true); trigger.disabled = false; }
  }
  // The server takes one upload at a time: every file of the workspace goes through this queue.
  let uploadChain = Promise.resolve();
  function queueUpload(task) { const run = uploadChain.then(task, task); uploadChain = run.catch(() => {}); return run; }
  function wait(ms) { return new Promise(resolve => window.setTimeout(resolve, ms)); }
  // Uploads go as raw bytes (PUT …/documents/stream, description in one header: no base64, a third lighter).
  // A description too long for the header (long typed text) and a server without the route use the JSON route.
  const DOCUMENT_HEADER_LIMIT = 8192;
  let streamUploads = true;
  async function postDocument(caseId, file, meta) {
    const base = `/api/cases/${encodeURIComponent(caseId)}/documents`;
    const header = encodeURIComponent(JSON.stringify(meta));
    const send = async () => {
      if (streamUploads && header.length <= DOCUMENT_HEADER_LIMIT) {
        try { return await api(`${base}/stream`, { method: 'PUT', body: file, headers: { 'Content-Type': 'application/octet-stream', 'X-BesoinAvocat-Document': header } }); }
        catch (error) { if (![404, 405].includes(error.status)) throw error; streamUploads = false; }
      }
      return api(base, { method: 'POST', body: JSON.stringify({ ...meta, contentBase64: await fileBase64(file) }) });
    };
    for (let attempt = 0; ; attempt += 1) {
      try { return await send(); }
      catch (error) { if (error.status !== 429 || attempt >= 5) throw error; await wait(800 * (attempt + 1)); }
    }
  }
  function cleanName(name) {
    const value = String(name || '').normalize('NFC').replace(/[\\/:<>"|?*\u0000-\u001f\u007f]+/gu, ' ').replace(/\s+/gu, ' ').replace(/\s+\./gu, '.').replace(/^[\s.]+|[\s.]+$/gu, '');
    return (value || 'Pièce sans nom').slice(-240);
  }
  function paintUploads() { const node = document.getElementById('upload-queue'); if (node) node.innerHTML = uploadsHtml(); }
  function pickFiles() {
    if (!canMutate() || !state.selectedId) return;
    if (state.view !== 'documents') navigate('documents');
    document.getElementById('drop-input')?.click();
  }
  // Quick upload: originals marked « à vérifier », with an honest provenance note to complete later.
  function enqueueFiles(list) {
    if (!canMutate() || !state.selectedId || !list?.length) return;
    const caseId = state.selectedId, session = state.sessionVersion, max = state.capabilities?.maxDocumentBytes || MAX_FILE_BYTES;
    const files = [...list];
    if (files.length > 20) notify('20 fichiers au plus à la fois : les suivants n’ont pas été ajoutés.', true);
    const items = files.slice(0, 20).map(file => ({ file, name: cleanName(file.name), status: 'queued', message: '' }));
    state.uploads = [...state.uploads.filter(item => item.status === 'sending' || item.status === 'queued'), ...items];
    for (const item of items) {
      if (!item.file.size) { item.status = 'failed'; item.message = 'Fichier vide'; continue; }
      if (item.file.size > max) { item.status = 'failed'; item.message = 'Fichier trop volumineux'; continue; }
      void queueUpload(async () => {
        if (session !== state.sessionVersion) return;
        item.status = 'sending'; paintUploads();
        try {
          await postDocument(caseId, item.file, { name: item.name, mimeType: mimeFor(item.file), sourceType: 'original', reviewStatus: 'a_verifier', extractedText: '',
            sourceReference: `Ajout rapide depuis l’espace de travail le ${date(new Date().toISOString(), true)} : provenance à préciser.` });
          item.status = 'done';
        } catch (error) { item.status = 'failed'; item.message = error.message; }
        if (session === state.sessionVersion) paintUploads();
      });
    }
    paintUploads();
    void queueUpload(async () => {
      if (session !== state.sessionVersion) return;
      const done = items.filter(item => item.status === 'done').length, failed = items.length - done;
      if (done && caseId === state.selectedId) { await refreshDetail(caseId).catch(() => false); render(); }
      notify(done ? `${done} pièce${done > 1 ? 's' : ''} ajoutée${done > 1 ? 's' : ''} au dossier${failed ? `, ${failed} refusée${failed > 1 ? 's' : ''}` : ''}. Précisez la provenance si elle est connue.` : 'Aucune pièce n’a été ajoutée.', !done);
    });
  }
  // Files made in the workspace (video, document, drawing, presentation) are saved to the case they were opened from.
  async function saveFromWorkspace(blob, meta) {
    const caseId = meta.caseId;
    if (!canMutate() || !caseId || caseId !== state.selectedId) throw new Error('Enregistrement impossible : ouvrez l’outil depuis le dossier concerné.');
    const session = state.sessionVersion;
    return queueUpload(async () => {
      if (session !== state.sessionVersion) throw new Error('La session a été fermée.');
      const description = { name: cleanName(meta.name), mimeType: meta.mimeType, sourceType: meta.sourceType, reviewStatus: 'a_verifier',
        sourceReference: String(meta.sourceReference || '').slice(0, 2048), extractedText: String(meta.extractedText || '').slice(0, 200000) };
      if (meta.versionOf) description.versionOf = meta.versionOf;
      const result = await postDocument(caseId, blob, description);
      if (caseId === state.selectedId && session === state.sessionVersion) { await refreshDetail(caseId).catch(() => false); render(); }
      return result.document;
    });
  }
  function workspaceTool(name, id) {
    const tools = window.BAWorkspace;
    if (!tools || !state.detail) { notify('Cet outil n’est pas disponible dans ce navigateur.', true); return; }
    const doc = id ? state.detail.documents.find(item => item.id === id) : null;
    if (id && !doc) return;
    tools[name](doc);
  }
  function openCall() {
    if (!state.detail) return;
    const client = isClientSide(), next = nextMeeting(), join = !state.demo && joinUrlFor(next);
    const send = state.demo || !canMutate() ? ' disabled' : '';
    const meeting = join ? `<section class="call-option"><h3>Rejoindre la réunion prévue</h3><p>${esc(next.title)} · ${esc(date(next.scheduledAt, true))}</p><div><a class="button call" href="${esc(join)}" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">${icon('video')}Rejoindre sur Zoom<span class="sr-only"> dans un nouvel onglet</span></a></div></section>` : '';
    showDialog(client ? 'Appeler mon avocat' : 'Joindre la personne cliente', join ? 'Rejoignez la réunion prévue ou demandez un rappel.' : 'Votre demande de rappel arrive dans les échanges du dossier.', `<div class="call-options">${meeting}<section class="call-option"><h3>Demander un rappel</h3><p>${client ? 'Votre avocat' : 'La personne cliente'} voit la demande dans les échanges de ce dossier et vous rappelle au moment indiqué.</p><form id="call-form"><div class="form-grid"><div class="field"><label for="call-when">Moment souhaité</label><select id="call-when" name="when"><option>Dès que possible</option><option>Aujourd’hui, avant midi</option><option>Aujourd’hui, après-midi</option><option>En soirée</option><option>Demain</option></select></div><div class="field"><label for="call-phone">Numéro où vous joindre, facultatif</label><input id="call-phone" name="phone" type="tel" inputmode="tel" autocomplete="tel" maxlength="40"></div></div><div class="field"><label for="call-topic">Sujet en quelques mots, facultatif</label><input id="call-topic" name="topic" maxlength="200" autocomplete="off" placeholder="Ex. la mise en demeure reçue hier"></div><p class="form-error" role="alert" hidden></p><div class="form-actions"><button class="button secondary" type="button" data-action="close-dialog">Annuler</button><button class="button call" type="submit"${send}>${icon('phone')}Demander un rappel</button></div></form></section><div class="callout">${icon('info')}<p><strong>Téléphonie à connecter</strong>${state.demo ? 'Aperçu : aucune demande n’est envoyée.' : 'Le portail ne compose aucun numéro lui-même : la demande est un message du dossier.'}</p></div></div>`);
  }
  async function submitCall(form) {
    if (!canMutate() || state.busy || !state.selectedId) return;
    const caseId = state.selectedId, data = new FormData(form);
    const button = form.querySelector('[type="submit"]'), errorNode = form.querySelector('.form-error');
    const when = String(data.get('when') || 'Dès que possible'), phone = String(data.get('phone') || '').trim(), topic = String(data.get('topic') || '').trim();
    if (phone && !/^\+?[0-9 ().-]{7,24}(?:\s*(?:poste|ext\.?|x)\s*[0-9]{1,6})?$/iu.test(phone)) { errorNode.textContent = 'Vérifiez le numéro de téléphone, ou laissez ce champ vide.'; errorNode.hidden = false; return; }
    state.busy = true; button.disabled = true; errorNode.hidden = true;
    try {
      const body = `Demande d’appel — moment souhaité : ${when}${phone ? ` · numéro : ${phone}` : ''}${topic ? ` · sujet : ${topic}` : ''}`;
      await api(`/api/cases/${encodeURIComponent(caseId)}/messages`, { method: 'POST', body: JSON.stringify({ body }) });
      if (caseId === state.selectedId) await refreshDetail(caseId);
      if (dialog.open) dialog.close();
      state.busy = false; render();
      notify('Votre demande de rappel est déposée dans les échanges du dossier.');
    } catch (error) { if (errorNode.isConnected) { errorNode.textContent = error.message; errorNode.hidden = false; } else notify(error.message, true); }
    finally { state.busy = false; button.disabled = false; }
  }
  const workspaceBridge = {
    icon, esc, notify, bytes, sourceLabel: type => SOURCE_LABELS[type] || 'Type à préciser',
    navigate: view => navigate(view), views: () => Object.keys(VIEW_LABELS), currentView: () => state.view,
    isDemo: () => state.demo, canSave: () => canMutate() && Boolean(state.selectedId), caseId: () => state.selectedId,
    docs: () => state.detail?.documents || [], caseTitle: () => currentCase()?.title || '',
    fetchBlob: doc => api(`/api/cases/${encodeURIComponent(state.selectedId)}/documents/${encodeURIComponent(doc.id)}/download`, { asBlob: true }),
    save: saveFromWorkspace, provenance: id => preview(id), download: (id, trigger) => download(id, trigger),
  };
  function help() {
    showDialog('Un espace pour préparer', 'Le document, sa source et ses limites restent accessibles.', `<p>Les dossiers regroupent les pièces, les échanges et le suivi du temps. Les droits sont contrôlés par le serveur pour chaque dossier.</p><div class="callout">${icon('info')}<p><strong>Une source reste à apprécier</strong>Un original, une déclaration, une analyse et une extraction OCR sont des natures distinctes. Un texte extrait reste à contrôler sur la pièce. Les doublons ne s’additionnent pas.</p></div><p>L’aperçu ne contient que des exemples fictifs et n’envoie aucune information au serveur. La connexion, l’assistant IA, les crédits et les appels ne sont pas présentés comme actifs lorsqu’ils ne sont pas configurés.</p><div class="form-actions"><button class="button" data-action="close-dialog">Compris</button></div>`);
  }
  document.addEventListener('keydown', (event) => {
    if (event.target?.closest?.('#cockpit-dials') && railKey(event)) return;
    if ((event.ctrlKey || event.metaKey) && !event.altKey && String(event.key).toLowerCase() === 'k') { const search = document.getElementById('cockpit-search'); if (search && !search.disabled) { event.preventDefault?.(); search.focus(); search.select?.(); } return; }
    if (event.altKey && ['ArrowUp', 'ArrowDown'].includes(event.key) && state.view === 'home' && state.cases.length > 1 && !document.querySelector?.('dialog[open]')) {
      const at = state.cases.findIndex(item => item.id === state.selectedId);
      const next = state.cases[(at + (event.key === 'ArrowDown' ? 1 : -1) + state.cases.length) % state.cases.length];
      if (next) { event.preventDefault?.(); void loadCase(next.id, 'home'); }
      return;
    }
    if (event.key === 'Escape' && !document.querySelector?.('dialog[open]')) {
      if (helpMemory.menuOpen) { event.preventDefault?.(); closeHelpMenu(); return; }
      if (guideMemory.open && event.target?.closest?.('#cockpit-guide')) { event.preventDefault?.(); hideGuide(true); return; }
      if (state.cockpitPanel && event.target?.closest?.('#instrument-deck')) { event.preventDefault?.(); closeDrawer(); return; }
    }
    // Local search results: arrows move between results, Escape closes them and returns to the field.
    const inSearch = event.target?.closest?.('#cockpit-search-form');
    if (inSearch && ['ArrowDown', 'ArrowUp', 'Escape'].includes(event.key)) {
      const hits = [...document.querySelectorAll('#cockpit-search-results button')];
      if (event.key === 'Escape') { if (!document.getElementById('cockpit-search-results')?.hidden) { event.preventDefault(); closeLocalSearch(); document.getElementById('cockpit-search')?.focus(); } return; }
      if (!hits.length) return;
      event.preventDefault();
      const at = hits.indexOf(document.activeElement);
      const next = event.key === 'ArrowDown' ? Math.min(at + 1, hits.length - 1) : at <= 0 ? -1 : at - 1;
      (next < 0 ? document.getElementById('cockpit-search') : hits[next])?.focus();
      return;
    }
    if (event.key === 'Escape' && state.dictationStatus !== 'idle') {
      event.preventDefault(); cancelDictation(); render();
      document.getElementById('document-query')?.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!event.target?.closest?.('#cockpit-search-form')) closeLocalSearch();
    if (!event.target?.closest?.('#help-menu, #help-fab')) closeHelpMenu(false);
    const button = event.target.closest('button');
    if (!button || button.disabled) return;
    if (button.closest?.('#help-menu')) closeHelpMenu(false);
    if (button.closest?.('#cockpit-guide') && button.dataset.action !== 'guide-close') hideGuide(false);
    if (button.dataset.view) {
      // Lot 41 : « Ouvrir » depuis la chronologie mène à la ligne même (pièce, échange, temps, rendez-vous, pièce demandée,
      // échéance), pas seulement à l'onglet : la référence de l'événement est gardée jusqu'au rendu (revealPending).
      // Lot 42 : tout bouton de navigation peut porter cette référence (file de travail, prochaine étape du client).
      const { refKind, refId } = button.dataset;
      state.revealRef = refKind && refId ? { kind: refKind, id: refId } : null;
      if (state.revealRef?.kind === 'document') { state.documentCategory = ''; state.onlyUnresolved = false; }
      navigate(button.dataset.view); return;
    }
    if (button.id === 'help-fab') { if (helpMemory.menuOpen) closeHelpMenu(); else openHelpMenu(); return; }
    if (button.id === 'guide-avatar') { showGuide(true); return; }
    const action = button.dataset.action;
    const inModal = Boolean(button.closest?.('#cockpit-modal'));
    // Every connection goes through the pop-up first; only its confirm button starts the existing OAuth flow.
    if (action === 'integration-connect' && !inModal) { openIntegrationModal(button.dataset.id, button); return; }
    if (action === 'integration-disconnect' && inModal) closeCockpitModal();
    if (button.classList.contains('search-hit')) closeLocalSearch(true);
    if (action === 'cockpit-integration') openIntegrationModal(button.dataset.id, button);
    if (action === 'cockpit-modal-close') closeCockpitModal();
    if (action === 'card-gate-checkout') void cardGateCheckout(button);
    if (action === 'cockpit-drawer') toggleDrawer(button.dataset.panel);
    if (action === 'cockpit-drawer-close') closeDrawer();
    if (action === 'cockpit-select-case' && state.cases.some(item => item.id === button.dataset.id)) { if (button.dataset.id !== state.selectedId) void loadCase(button.dataset.id, 'home'); else closeDrawer(false); }
    if (action === 'open-case-view' && state.cases.some(item => item.id === button.dataset.id) && VIEW_LABELS[button.dataset.section]) { state.revealRef = button.dataset.refKind && button.dataset.refId ? { kind: button.dataset.refKind, id: button.dataset.refId } : null; void loadCase(button.dataset.id, button.dataset.section, true); }
    if (action === 'rail-prev') scrollRail(-1);
    if (action === 'rail-next') scrollRail(1);
    if (action === 'guide-open') showGuide(true);
    if (action === 'guide-close') hideGuide(true);
    if (action === 'mimt-board') openMimtBoard(inModal ? 0 : mimtMemory.step, inModal ? null : button);
    if (action === 'mimt-group') openMimtGroup(button);
    if (action === 'ws-select' && button.dataset.id && button.dataset.id !== state.selectedId) void loadCase(button.dataset.id, 'home');
    if (action === 'mimt-step') openMimtBoard(Number(button.dataset.step));
    if (action === 'mimt-next') openMimtBoard(mimtMemory.step + 1);
    if (action === 'mimt-prev') openMimtBoard(mimtMemory.step - 1);
    if (action === 'tutorial-start') startTour();
    if (action === 'tutorial-dismiss') { tutorialMemory.status = 'skipped'; render(); }
    if (action === 'tour-next') { if (tutorialMemory.step + 1 < TOUR_STEPS.length) showTourStep(tutorialMemory.step + 1); else endTour('done'); }
    if (action === 'tour-prev' && tutorialMemory.step > 0) showTourStep(tutorialMemory.step - 1);
    if (action === 'tour-skip') endTour('skipped');
    if (action === 'cockpit-fulltext') {
      const query = state.cockpitQuery.trim(); closeLocalSearch(true);
      if (query) { openSearch('all'); state.searchQuery = query; void runSearch(query); }
    }
    if (action === 'google-signin' && !state.busy && !state.demo) void startGoogle(button);
    if (action === 'login-mode' && !state.busy && !state.demo) {
      state.loginStep = button.dataset.mode === 'password' ? 'password' : button.dataset.mode === 'signup' && state.health?.clientSignup === true ? 'signup' : 'email';
      state.loginNotice = ''; render();
      // Lot 13 : sur la page d'accueil, le formulaire est amené à l'écran (sur téléphone il est sous le texte).
      if (state.mode === 'signedout') document.getElementById('login-title')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
    }
    if (action === 'front-lang' && ['fr', 'en', 'es'].includes(button.dataset.lang) && state.mode === 'signedout') { state.frontLang = button.dataset.lang; prefSet(PREF_LANG, button.dataset.lang); try { const params = new URLSearchParams(window.location.search); if (button.dataset.lang === 'fr') params.delete('lang'); else params.set('lang', button.dataset.lang); const rest = params.toString(); window.history?.replaceState?.(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash); } catch { /* adresse laissée telle quelle */ } render(); if (guideMemory.open) showGuide(false); if (welcomeMemory.open) paintWelcome(); }
    if (action === 'welcome-close') closeWelcome();
    if (action === 'welcome-signup') { closeWelcome(); if (!state.busy && !state.demo && state.health?.clientSignup === true) { state.loginStep = 'signup'; state.loginNotice = ''; render(); document.getElementById('login-title')?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); document.getElementById('signup-name')?.focus?.({ preventScroll: true }); } }
    if (action === 'front-login') { closeHelpMenu(false); hideGuide(false); const title = document.getElementById('login-title'); title?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }); document.getElementById('login-email')?.focus?.({ preventScroll: true }); }
    if (action === 'go-cases') navigate('cases');
    if (action === 'open-search') openSearch(button.dataset.scope);
    if (action === 'dictate') beginDictation();
    if (action === 'cancel-dictation') { cancelDictation(); render(); }
    if (action === 'search-more') void runSearch(state.searchMeta?.query || state.searchQuery, true);
    if (action === 'search-preview') void openSearchSource(Number(button.dataset.resultIndex));
    if (action === 'search-download') void openSearchSource(Number(button.dataset.resultIndex), true, button);
    if (action === 'open-case') void loadCase(button.dataset.id, 'documents', true);
    if (action === 'open-clients') { closeLocalSearch(); navigate('clients'); }
    if (action === 'timeline-filter') { state.timelineFilter = state.timelineFilter === button.dataset.type ? '' : button.dataset.type; render(); }
    if (action === 'new-case') openNewCase();
    else if (action === 'support-open') { if (state.demo || state.mode !== 'authenticated') navigate('settings'); else { navigate('settings'); window.BALive?.supportCompose?.(); setTimeout(() => document.getElementById('support')?.scrollIntoView?.({ block: 'start' }), 60); } }
    else if (action === 'case-profile') openCaseProfile();
    else if (action === 'case-invite') openCaseInvite();
    else if (['case-invite-create', 'case-invite-revoke', 'case-invite-copy', 'case-invite-copy-link', 'case-invite-retry'].includes(action)) void handleCaseInviteAction(action, button);
    else if (action === 'case-fiche-answer') openFicheAnswers();
    else if (action === 'pending-request') openNewCase({ welcome: !state.cases.length });
    else if (action === 'ready-accept') openAcceptReady(button.dataset.id);
    else if (action === 'case-domain') { state.caseDomainFilter = button.dataset.domain || ''; render(); }
    else if (action === 'case-ready' || action === 'case-reopen') void setCaseReadiness(action === 'case-ready' ? 'ready' : 'reopen', button);
    if (action === 'upload') openUpload();
    if (action === 'new-time') openTime();
    if (action === 'new-communication') openCommunication();
    if (action === 'communication-cancel') openCommunicationCancel(button.dataset.id);
    if (action === 'communication-start') void mutateCommunication('start', button.dataset.id, button);
    if (action === 'communication-end') void mutateCommunication('end', button.dataset.id, button);
    if (action === 'approve-usage') void mutateCommunication('approve', button.dataset.id, button);
    if (action === 'refresh-communications') void refreshCommunications(button);
    if (action === 'more-communications') void moreCommunications('communications', button);
    if (action === 'more-usage') void moreCommunications('usage', button);
    if (action === 'refresh-integrations') void refreshIntegrations(button);
    if (action === 'integration-connect') void connectIntegration(button.dataset.id, button);
    if (action === 'integration-disconnect') void disconnectIntegration(button.dataset.id, button);
    if (action === 'appointment-link') void linkAppointment(button.dataset.id, button.dataset.provider, button);
    if (action === 'appointment-unlink') void linkAppointment(button.dataset.id, button.dataset.provider, button, true);
    if (action === 'preview') preview(button.dataset.id, Number(button.dataset.page || 1));
    if (action === 'page') void loadPage(button.dataset.id, Number(button.dataset.offset));
    if (action === 'close-dialog') dialog.close();
    if (action === 'download') void download(button.dataset.id, button);
    if (action === 'court-package') void courtPackage(button);
    if (action === 'approve-time') void approveTime(button.dataset.id, button);
    if (action === 'open-file') workspaceTool('openFile', button.dataset.id);
    if (action === 'annotate') workspaceTool('openStudio', button.dataset.id);
    if (action === 'edit-doc') workspaceTool('openEditor', button.dataset.id);
    if (action === 'new-doc') workspaceTool('openEditor');
    if (action === 'new-sheet') workspaceTool('openSheet');
    if (action === 'new-drawing') workspaceTool('openStudio');
    if (action === 'record-video') workspaceTool('recordVideo');
    if (action === 'new-presentation') workspaceTool('openPresentation');
    if (action === 'announcement-hide') { state.announcementHidden = state.announcement?.id || null; header(); return; }
    if (action === 'call-lawyer') openCall();
    if (action === 'pick-files') pickFiles();
    if (action === 'doc-layout') {
      state.docLayout = button.dataset.layout === 'list' ? 'list' : 'grid';
      render();
    }
    if (button.id === 'help-button') help();
    if (button.id === 'logout-button') void logout(button);
  });
  document.addEventListener('submit', (event) => {
    const form = event.target;
    if (!(form instanceof HTMLFormElement)) return;
    event.preventDefault();
    if (form.id === 'login-form') void login(form);
    else if (form.id === 'email-code-request-form') void requestEmailCode(form);
    else if (form.id === 'email-code-verify-form') void verifyEmailCode(form);
    else if (form.id === 'client-signup-form') void requestClientSignup(form);
    else if (form.id === 'client-signup-verify-form') void verifyClientSignup(form);
    else if (['search-form', 'dashboard-search-form', 'case-search-form'].includes(form.id)) void submitSearch(form);
    else if (form.id === 'page-jump-form') void jumpPage(form);
    else if (['communication-form', 'communication-cancel-form'].includes(form.id)) void submitCommunication(form);
    else if (form.id === 'fiche-form') void submitFiche(form);
    else if (form.id === 'ready-accept-form') void submitAcceptReady(form);
    else if (['case-form', 'upload-form', 'message-form', 'time-form', 'case-profile-form'].includes(form.id)) void submitMutation(form);
    else if (form.id === 'call-form') void submitCall(form);
    else if (form.id === 'assistant-form') void submitAssistant(form);
    else if (form.id === 'cockpit-search-form') document.querySelector?.('#cockpit-search-results .search-hit, #cockpit-search-results .search-fulltext')?.focus();
  });
  document.addEventListener('change', (event) => {
    if (event.target.closest?.('#fiche-form')) { ficheConditions(); return; }
    if (event.target.id === 'search-scope' || event.target.id === 'search-mode') {
      cancelSearchWork();
      if (event.target.id === 'search-scope') state.searchScope = event.target.value === 'case' ? 'case' : 'all';
      else state.searchMode = event.target.value === 'literal' ? 'literal' : 'terms';
      state.searchResults = null; state.searchMeta = null; render();
    }
    if (event.target.id === 'search-case') {
      cancelSearchWork(); state.searchResults = null; state.searchMeta = null;
      if (state.cases.some(item => item.id === event.target.value)) void loadCase(event.target.value, 'search', false, true);
    }
    if (event.target.id === 'dictation-language') { cancelSearchWork(); state.dictationLanguage = event.target.value === 'en-CA' ? 'en-CA' : 'fr-CA'; render(); }
    if (event.target.id === 'dictation-auto-search') state.dictationAutoSearch = event.target.checked;
    if (event.target.id === 'case-select') void loadCase(event.target.value);
    if (event.target.id === 'drop-input') { enqueueFiles(event.target.files); event.target.value = ''; }
    if (event.target.id === 'document-category') { state.documentCategory=event.target.value; render(); }
    if (event.target.id === 'document-unresolved') { state.onlyUnresolved=event.target.checked; render(); }
    if (event.target.id === 'cockpit-consent') { const confirm = document.getElementById('cockpit-confirm'); if (confirm) confirm.disabled = !event.target.checked || !canMutate(); }
    if (event.target.id === 'communication-kind') {
      const phone = event.target.value === 'phone';
      const link = document.getElementById('communication-link');
      document.getElementById('communication-link-field').hidden = phone;
      link.disabled = phone;
    }
  });
  document.addEventListener('input', (event) => {
    if (event.target.id === 'signup-code' || event.target.id === 'login-code') { const cleaned = String(event.target.value || '').replace(/[\s-]+/gu, ''); if (cleaned !== event.target.value) event.target.value = cleaned; return; }
    if (event.target.id === 'ws-filter') { wsMemory.query = String(event.target.value || '').slice(0, 80); const rows = document.getElementById('ws-case-rows'); if (rows) { rows.innerHTML = wsCaseRows(); paintWorkspace(rows); } return; }
    if (event.target.id === 'cockpit-search') { state.cockpitQuery = String(event.target.value || '').slice(0, 120); paintLocalSearch(); return; }
    if (event.target.id === 'document-query') {
      const listening = state.dictationStatus !== 'idle';
      state.searchQuery = event.target.value; cancelSearchWork(); state.searchResults = null; state.searchMeta = null;
      if (listening) {
        const selection = [event.target.selectionStart, event.target.selectionEnd, event.target.selectionDirection];
        render(); const input = document.getElementById('document-query'); input?.focus();
        if (Number.isInteger(selection[0]) && Number.isInteger(selection[1])) input?.setSelectionRange?.(...selection);
      } else {
        const results = document.getElementById('search-results'); if (results) results.innerHTML = searchResults();
        const submit = document.querySelector('#search-form button[type="submit"]');
        if (submit) { submit.disabled = state.caseLoading; submit.textContent = 'Rechercher'; }
        const microphone = document.getElementById('dictation-control');
        if (microphone) microphone.disabled = state.caseLoading || !window.BesoinAvocatDictation || !(window.SpeechRecognition || window.webkitSpeechRecognition);
        const status = document.getElementById('dictation-status'); if (status) status.textContent = state.dictationMessage;
      }
      return;
    }
    if (event.target.id === 'client-filter') {
      const query = fold(event.target.value);
      let count = 0;
      document.querySelectorAll('[data-client-filter]').forEach((card) => { card.hidden = !card.dataset.clientFilter.includes(query); if (!card.hidden) count += 1; });
      const emptyNote = document.getElementById('client-filter-empty'); if (emptyNote) emptyNote.hidden = count !== 0;
      return;
    }
    if (event.target.id !== 'case-filter') return;
    const query = fold(event.target.value);
    let count = 0;
    document.querySelectorAll('[data-case-filter]').forEach((card) => { card.hidden = !card.dataset.caseFilter.includes(query); if (!card.hidden) count += 1; });
    document.getElementById('case-filter-empty').hidden = count !== 0 || state.cases.length === 0;
  });
  // Files dropped on the pieces panel join the upload queue; elsewhere the browser does not open them.
  document.addEventListener('dragover', (event) => {
    if (![...(event.dataTransfer?.types || [])].includes('Files')) return;
    event.preventDefault();
    const zone = event.target.closest?.('[data-dropzone]');
    document.getElementById('dropzone')?.classList.toggle('active', Boolean(zone) && canMutate());
    if (event.dataTransfer) event.dataTransfer.dropEffect = zone && canMutate() ? 'copy' : 'none';
  });
  document.addEventListener('dragleave', (event) => { if (!event.relatedTarget) document.getElementById('dropzone')?.classList.remove('active'); });
  document.addEventListener('drop', (event) => {
    if (![...(event.dataTransfer?.types || [])].includes('Files')) return;
    event.preventDefault();
    document.getElementById('dropzone')?.classList.remove('active');
    if (event.target.closest?.('[data-dropzone]')) enqueueFiles(event.dataTransfer.files);
  });
  cockpitModal?.addEventListener('click', (event) => { if (event.target === cockpitModal) { const rect = cockpitModal.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) closeCockpitModal(); } });
  dialog.addEventListener('click', (event) => { if (event.target === dialog) { const rect = dialog.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close(); } });

  async function loadSession() {
    const me = await api('/api/me');
    if (!me.user?.active) throw new Error('Cette identité ne dispose pas d’un accès actif.');
    state.user = me.user;
    state.capabilities = await api('/api/capabilities');
    { const badge = document.getElementById?.('ia-badge'); if (badge) badge.hidden = !assistantReady(); }
    // An older server without connectors still opens the workspace.
    state.integrations = usableIntegrations(await api('/api/integrations').catch(error => { if (error.status === 401) throw error; return null; }));
    state.cases = (await api('/api/cases')).cases || [];
    // Lot 80 : avis de service publié par l'équipe (panne, entretien, fraude qui circule). Jamais bloquant.
    state.announcement = await api('/api/announcement').then(result => result.announcement || null).catch(error => { if (error.status === 401) throw error; return null; });
    state.mode = 'authenticated';
    if (!state.demo) prefSet(PREF_MEMBER, '1');
    if (state.cases.length) { state.selectedId = state.cases[0].id; await refreshDetail(); void loadOverview(); }
    void loadReadyCases(true);
  }
  async function requestEmailCode(form) {
    if (state.demo || state.health?.emailCodeConfigured !== true || state.busy) return;
    const email = form.elements.email.value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || email.length > 320) { notify('Vérifiez votre adresse courriel.', true); return; }
    state.busy = true; clearSession();
    const generation = state.sessionVersion;
    state.loginEmail = email; state.loginNotice = '';
    const button = form.querySelector('button[type="submit"]'); if (button) button.disabled = true;
    try {
      const result = await api('/api/auth/email/request', { method: 'POST', body: JSON.stringify({ email }) });
      if (generation !== state.sessionVersion) return;
      state.loginStep = 'code';
      state.loginNotice = frontLang() === 'fr' ? (result.message || 'Si ce compte existe, un code pourra être envoyé. Consultez votre courriel et vos indésirables.') : L('', 'If this account exists, a code can be sent. Check your inbox and your spam folder.', 'Si esta cuenta existe, se podrá enviar un código. Revise su correo y la carpeta de correo no deseado.');
    } catch (error) {
      if (generation === state.sessionVersion) { state.loginNotice = error.message; notify(error.message, true); }
    } finally {
      state.busy = false;
      if (generation === state.sessionVersion) { render(); if (state.loginStep === 'code') document.getElementById('login-code')?.focus(); }
    }
  }
  async function verifyEmailCode(form) {
    if (state.demo || state.health?.emailCodeConfigured !== true || state.busy || state.loginStep !== 'code') return;
    let code = form.elements.code.value;
    form.elements.code.value = '';
    if (!/^[0-9]{6,10}$/u.test(code)) { code = ''; notify('Saisissez le code de 6 à 10 chiffres reçu par courriel.', true); return; }
    const email = state.loginEmail;
    state.busy = true; clearSession();
    const generation = state.sessionVersion;
    const button = form.querySelector('button[type="submit"]'); if (button) button.disabled = true;
    let proposeFirstCase = false;
    try {
      const pending = api('/api/auth/email/verify', { method: 'POST', body: JSON.stringify({ email, code }) });
      code = ''; await pending;
      if (generation !== state.sessionVersion) return;
      await loadSession();
      if (generation !== state.sessionVersion) return;
      state.loginEmail = ''; state.loginNotice = ''; state.loginStep = 'email';
      // Une demande guidée laissée en attente (domaine, résumé) devient le premier dossier d'un compte encore vide.
      await syncPendingRequest();
      proposeFirstCase = Boolean(readHandoff()) && !(await maybeCardGate());
      notify(proposeFirstCase ? 'Vous êtes connecté. Votre demande devient votre premier dossier.' : 'Vous êtes connecté à votre espace.');
    } catch (error) {
      if (generation === state.sessionVersion) { clearSession(); state.loginNotice = error.message; notify(error.message, true); render(); }
    } finally {
      code = ''; state.busy = false;
      render(true);
      if (proposeFirstCase && generation === state.sessionVersion) openNewCase();
    }
  }
  // Création du tableau de bord (D-036) : nom + courriel + consentement, puis le code; la session s'ouvre et le premier
  // dossier est proposé tout de suite.
  async function requestClientSignup(form) {
    if (state.demo || state.health?.clientSignup !== true || state.busy) return;
    const email = form.elements.email.value.trim(), name = form.elements.name.value.trim();
    if (!name) { notify('Indiquez votre nom.', true); return; }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(email) || email.length > 320) { notify('Vérifiez votre adresse courriel.', true); return; }
    if (!form.elements.consent?.checked) { notify('Cochez la case de consentement pour continuer.', true); return; }
    state.busy = true; clearSession();
    const generation = state.sessionVersion;
    state.loginEmail = email; state.signupName = name; state.loginNotice = ''; state.loginStep = 'signup';
    const button = form.querySelector('button[type="submit"]'); if (button) button.disabled = true;
    try {
      const result = await api('/api/auth/client/signup', { method: 'POST', body: JSON.stringify({ email, name, consent: true }) });
      if (generation !== state.sessionVersion) return;
      state.loginStep = 'signup-code';
      state.loginNotice = frontLang() === 'fr' ? (result.message || 'Un code vous a été envoyé par courriel. Consultez votre courriel et vos indésirables.') : L('', 'A code has been sent to you by email. Check your inbox and your spam folder.', 'Se le ha enviado un código por correo. Revise su correo y la carpeta de correo no deseado.');
    } catch (error) {
      if (generation === state.sessionVersion) { state.loginNotice = error.message; notify(error.message, true); }
    } finally {
      if (generation === state.sessionVersion) { state.busy = false; render(); if (state.loginStep === 'signup-code') document.getElementById('signup-code')?.focus(); }
    }
  }
  async function verifyClientSignup(form) {
    if (state.demo || state.health?.clientSignup !== true || state.busy || state.loginStep !== 'signup-code') return;
    let code = form.elements.code.value;
    form.elements.code.value = '';
    if (!/^[0-9]{6,10}$/u.test(code)) { code = ''; notify('Saisissez le code de 6 à 10 chiffres reçu par courriel.', true); return; }
    const email = state.loginEmail;
    state.busy = true; clearSession();
    const generation = state.sessionVersion;
    const button = form.querySelector('button[type="submit"]'); if (button) button.disabled = true;
    try {
      const pending = api('/api/auth/client/verify', { method: 'POST', body: JSON.stringify({ email, code }) });
      code = ''; await pending;
      if (generation !== state.sessionVersion) return;
      await loadSession();
      if (generation !== state.sessionVersion) return;
      // La demande guidée apportée par le lien est déposée dans le compte : elle survit au passage chez Stripe.
      await syncPendingRequest();
      if (generation !== state.sessionVersion) return;
      state.loginEmail = ''; state.signupName = ''; state.loginNotice = ''; state.loginStep = 'email';
      notify(state.cases.length ? 'Vous êtes connecté à votre tableau de bord.' : 'Votre tableau de bord est créé. Activez vos 14 jours gratuits, puis ouvrez votre premier dossier.');
      state.busy = false; render(true);
      if (await maybeCardGate()) return;
      if (!state.cases.length) openNewCase({ welcome: true });
      else if (state.pendingRequest) openNewCase();
      return;
    } catch (error) {
      if (generation === state.sessionVersion) { clearSession(); state.loginEmail = email; state.loginStep = 'signup-code'; state.loginNotice = error.status === 401 ? L('Code non valide ou expiré. Demandez un nouveau code si besoin.', 'Invalid or expired code. Request a new code if needed.', 'Código no válido o vencido. Pida un código nuevo si es necesario.') : error.message; notify(state.loginNotice, true); }
    } finally {
      code = ''; state.busy = false;
      render(true);
    }
  }
  // Départ vers Google : le serveur garde le vérificateur PKCE et renvoie seulement l'adresse de Google.
  async function startGoogle(button) {
    if (state.demo || state.health?.googleSignIn !== true || state.busy) return;
    const signup = button.dataset.mode === 'signup';
    const form = button.closest('form');
    const body = { mode: signup ? 'signup' : 'login' };
    if (signup) {
      if (!form?.elements.consent?.checked) { notify('Cochez la case de consentement pour continuer.', true); form?.elements.consent?.focus(); return; }
      body.consent = true;
      const name = form.elements.name?.value.trim() || '';
      if (name) { body.name = name; state.signupName = name; }
    }
    if (state.handoff) body.demande = state.handoff.fiche;
    state.busy = true; render();
    try {
      const result = await api('/api/auth/google/start', { method: 'POST', body: JSON.stringify(body) });
      const target = new URL(result.location);
      if (target.protocol !== 'https:') throw new Error('Adresse de connexion Google invalide.');
      window.location.assign(target.href);
    } catch (error) {
      state.busy = false; state.loginNotice = error.message; notify(error.message, true); render();
    }
  }
  function googleReturnNotice(code) {
    return { nouveau: 'Aucun tableau de bord n’est encore lié à ce compte Google. Cochez la case puis « Continuer avec Google » pour le créer.',
      annule: 'Connexion avec Google annulée. Vous pouvez réessayer ou recevoir un code par courriel.',
      erreur: 'La connexion avec Google n’a pas abouti. Réessayez ou recevez un code par courriel.',
      attendre: 'Trop de tentatives. Réessayez dans quelques minutes.',
      indisponible: 'La connexion avec Google n’est pas encore activée.' }[code] || '';
  }
  async function login(form) {
    if (state.demo || state.health?.loginConfigured !== true || state.busy) return;
    state.busy = true;
    const button = form.querySelector('button[type="submit"]');
    if (button) button.disabled = true;
    const email = form.elements.email.value.trim();
    let password = form.elements.password.value;
    form.elements.password.value = '';
    clearSession();
    try {
      const pending = api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
      password = '';
      await pending;
      await loadSession();
      notify('Vous êtes connecté à votre espace.');
    } catch (error) {
      clearSession(); notify(error.message, true);
    } finally {
      password = ''; state.busy = false; render(true);
    }
  }
  async function logout(button) {
    if (state.demo || state.busy) return;
    cancelSearchWork();
    state.busy = true; button.disabled = true;
    // Invalidate in-flight reads before closing the server session.
    state.sessionVersion += 1; state.requestVersion += 1; state.pageRequest += 1; state.caseLoading = true;
    try {
      await api('/api/auth/logout', { method: 'POST', body: '{}' });
      clearSession(); render(true); notify('La session a été fermée.');
    } catch (error) {
      state.caseLoading = false;
      notify(`La fermeture de session n’a pas pu être confirmée. ${error.message}`, true);
    } finally { state.busy = false; button.disabled = false; }
  }
  async function start() {
    fillIcons();
    window.BAWorkspace?.init(workspaceBridge);
    window.BALive?.init({ api, esc, icon, notify, navigate, cautionNote, isDemo: () => state.demo, canMutate, caseId: () => state.selectedId, role: () => currentCase()?.role || null, staff: () => isStaff(), documents: () => state.detail?.documents || [], people: () => state.detail?.people || null, profile: () => state.detail?.case?.profile || null, nextMeeting: () => nextMeeting(), intakeReviewer: () => intakeReviewer(), capabilities: () => state.capabilities || null,
      refresh: () => render(), reloadCase: async () => { if (state.selectedId) { await refreshDetail(state.selectedId).catch(() => false); render(); } } });
    if (state.demo) { examples = demoData(); state.detail = examples[state.selectedId]; state.mode = 'demo'; render(); return; }
    state.handoff = readHandoffFromLocation();
    if (state.handoff?.name) state.signupName = state.handoff.name;
    if (state.handoff?.email) state.loginEmail = state.handoff.email;
    state.health = await publicHealth();
    if (state.signupRequested && state.health?.clientSignup === true) state.loginStep = 'signup';
    if (state.googleReturn) {
      state.loginNotice = googleReturnNotice(state.googleReturn);
      try { const params = new URLSearchParams(window.location.search); params.delete('google'); const rest = params.toString(); window.history?.replaceState?.(null, '', window.location.pathname + (rest ? `?${rest}` : '') + window.location.hash); } catch { /* adresse laissée telle quelle */ }
    }
    try {
      await loadSession();
      if (state.mode === 'authenticated') await syncPendingRequest();
      if (state.googleReturn === 'connecte' && state.mode === 'authenticated') {
        state.googleReturn = '';
        notify(state.cases.length ? 'Vous êtes connecté à votre tableau de bord.' : 'Votre tableau de bord est créé. Activez vos 14 jours gratuits, puis ouvrez votre premier dossier.');
        render();
        if (await maybeCardGate()) return;
        if (!state.cases.length) { openNewCase(); return; }
      }
      // Lot 51 : code QR de vérification (#verifier=<dossier>.<code>). Le fragment est effacé de l'adresse aussitôt lu.
      const scanned = /^#verifier=([A-Za-z0-9_.:-]{1,80})\.(\d{6})$/u.exec(window.location.hash || '');
      if (scanned && state.mode === 'authenticated') {
        try { window.history?.replaceState?.(null, '', window.location.pathname + window.location.search); } catch { /* adresse laissée telle quelle */ }
        await checkScannedCode(scanned[1], scanned[2]);
        return;
      }
      // Deep links: /#case/<id>[/<section>] opens one dossier directly (used by the lawyer space); /#integrations is the connector return page.
      const deep = /^#case\/([A-Za-z0-9_.:-]{1,80})(?:\/([a-z]+))?$/u.exec(window.location.hash || '');
      if (deep && state.cases.some(item => item.id === deep[1])) {
        const section = VIEW_LABELS[deep[2]] ? deep[2] : 'home';
        if (deep[1] !== state.selectedId) { await loadCase(deep[1], section); return; }
        state.view = section;
      } else if (window.location.hash === '#integrations') state.view = 'integrations';
      // Lot 55 : un avis du service à la clientèle ouvre Réglages, à la section « Service à la clientèle ».
      else if (window.location.hash === '#support' || window.location.hash === '#securite') state.view = 'settings';
      render();
      if (window.location.hash === '#support' || window.location.hash === '#securite') { const target = window.location.hash.slice(1); setTimeout(() => document.getElementById(target)?.scrollIntoView({ block: 'start' }), 400); }
      // Au retour de Stripe (#settings), la confirmation arrive par webhook : on n'affiche pas la fenêtre tout de suite.
      const gated = window.location.hash !== '#settings' ? await maybeCardGate() : false;
      // Une demande guidée attend dans le compte (après Stripe, Google ou un rechargement) : elle devient le dossier.
      if (!gated && state.pendingRequest && canMutate()) openNewCase({ welcome: !state.cases.length });
    }
    catch (error) {
      clearSession(); render();
      if (error.status !== 401) notify(error.message, true);
    }
  }
  void start();
})();
