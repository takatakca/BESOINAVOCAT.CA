// Invitation directe par courriel, mode invité (phase 2, docs/INVITATION-GUEST-2026-12-08.md).
// Page publique : aucune session, aucun compte. Le code de l'adresse (?code=AV-XXXX-XXXX) est la seule clé,
// pour ce seul dossier, en lecture seule. L'aperçu ne brûle pas le code; l'acceptation ici est une intention
// journalisée — les pièces ne s'ouvrent qu'après la création de l'espace avocat et le join avec le même code.
// Le code n'est jamais écrit dans un journal : il ne voyage que dans cette page et dans l'appel qui le valide.
(function () {
  'use strict';
  var state = { code: '', preview: null, accepted: null, busy: false, error: false };
  var $ = function (id) { return document.getElementById(id); };

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function when(iso, withTime) {
    if (!iso) return '';
    try { return new Intl.DateTimeFormat('fr-CA', withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'long' }).format(new Date(iso)); } catch (e) { return iso; }
  }
  async function api(path, options) {
    options = options || {};
    var method = options.method || 'GET';
    var headers = { Accept: 'application/json' };
    if (options.body !== undefined) headers['Content-Type'] = 'application/json';
    var response = await fetch(path, { method: method, headers: headers, credentials: 'omit', cache: 'no-store',
      body: options.body === undefined ? undefined : JSON.stringify(options.body) });
    var data = null;
    try { data = await response.json(); } catch (e) { data = null; }
    if (!response.ok) {
      var error = new Error((data && data.error && data.error.message) || 'Erreur ' + response.status);
      error.status = response.status; error.code = data && data.error && data.error.code;
      throw error;
    }
    return data;
  }
  var toastTimer = null;
  function toast(text, isError) {
    var node = $('guest-toast');
    node.textContent = text; node.classList.toggle('error', Boolean(isError)); node.hidden = false;
    clearTimeout(toastTimer); toastTimer = setTimeout(function () { node.hidden = true; }, 6000);
  }
  function showState(text, isError) {
    var node = $('guest-state');
    node.textContent = text || '';
    node.classList.toggle('is-error', Boolean(isError));
  }
  function statusLine(c) {
    if (c.status === 'accepte') return 'Ce dossier a déjà été accepté par un avocat.';
    if (c.status === 'pret') return 'Dossier offert aux avocats' + (c.readyAt ? ' depuis le ' + when(c.readyAt) : '') + '.';
    return 'Dossier en préparation : la personne cliente vous l’a adressé directement.';
  }
  function previewHtml() {
    var c = state.preview.case, inv = state.preview.invitation;
    var accepted = state.accepted;
    var body = '<div class="lawyer-hero"><span class="lawyer-trial-pill">Invitation d’un client · sans compte</span><h1>' + esc(c.title || 'Dossier sans titre') + '</h1><p>' + esc(statusLine(c)) + ' Vous voyez le titre, le domaine, le résumé et le nombre de pièces. Les pièces s’ouvrent seulement pour l’avocat qui accepte le dossier, après la création de son espace avocat.</p></div>'
      + '<section class="panel"><div class="panel-heading"><div><h2>Ce que vous pouvez voir</h2><p>Lecture seule, pour ce dossier seulement. Aucune autre information du client n’est montrée.</p></div><span class="badge neutral">' + esc(c.domainLabel || 'Domaine à préciser') + '</span></div><div class="panel-body">'
      + '<dl class="metadata-grid"><div><dt>Domaine</dt><dd>' + esc(c.domainLabel || 'Domaine à préciser') + '</dd></div>'
      + '<div><dt>Pièces</dt><dd>' + esc(c.documents) + ' pièce' + (Number(c.documents) > 1 ? 's' : '') + ' — visibles après l’acceptation</dd></div>'
      + (c.reference ? '<div><dt>Référence</dt><dd>' + esc(c.reference) + '</dd></div>' : '')
      + '<div class="full-width"><dt>Résumé</dt><dd>' + (c.summary ? esc(c.summary) : '<em>Aucun résumé fourni.</em>') + '</dd></div>'
      + '<div><dt>Invitation</dt><dd>Valide jusqu’au ' + esc(when(inv.expiresAt)) + ' · un seul usage</dd></div></dl>'
      + (accepted
        ? '<div class="callout success"><p><strong>Intention enregistrée.</strong> La personne cliente en est avisée dans le journal du dossier. Pour voir les pièces, créez votre espace avocat, puis saisissez ce code dans « Rejoindre le dossier d’un client ».</p></div>'
          + '<div class="invite-code" id="guest-code">' + esc(accepted.code) + '</div><div class="form-actions is-start"><button type="button" class="button secondary small" data-action="copy" data-code="' + esc(accepted.code) + '">Copier le code</button><a class="button" href="/avocat?code=' + encodeURIComponent(accepted.code) + '">Créer mon espace avocat</a></div><p>Ce code ne sert qu’une fois : il s’éteint quand vous rejoignez le dossier.</p>'
        : '<div class="form-actions"><button type="button" class="button" data-action="accept"' + (state.busy || c.status === 'accepte' ? ' disabled' : '') + '>Accepter ce dossier</button><a class="button secondary" href="/avocat">Ouvrir l’espace avocat</a></div>'
          + '<p class="lawyer-help">En acceptant, vous dites à la personne cliente que vous prenez le dossier. Les pièces, les échanges et les échéances s’ouvrent dans votre espace avocat, une fois le dossier rejoint avec ce code. BesoinAvocat n’est pas un cabinet d’avocats; les conditions du mandat se conviennent entre vous et votre client.</p>')
      + '</div></section>';
    return body;
  }
  function invalidHtml() {
    return '<div class="lawyer-hero"><span class="lawyer-trial-pill">Lien d’invitation</span><h1>Ce lien n’est plus valide.</h1><p>Le code est inconnu, expiré, révoqué ou déjà utilisé — le motif n’est pas précisé, pour ne rien révéler. Demandez à la personne cliente un nouveau code, ou ouvrez votre espace avocat si vous en avez déjà un.</p></div>'
      + '<section class="panel"><div class="panel-body"><div class="form-actions"><a class="button" href="/avocat">Ouvrir l’espace avocat</a><a class="button secondary" href="./">Ouvrir le centre de commandement</a></div></div></section>';
  }
  function render() {
    $('guest-content').innerHTML = state.error ? invalidHtml() : state.preview ? previewHtml() : '';
    showState(state.error ? 'Invitation invalide.' : state.preview ? '' : 'Ouverture de votre invitation…', state.error);
  }
  async function load() {
    var code = '';
    try { code = new URLSearchParams(window.location.search).get('code') || ''; } catch (e) { code = ''; }
    if (!code) { state.error = true; render(); return; }
    state.code = code;
    try {
      state.preview = await api('/api/guest/invitations?code=' + encodeURIComponent(code));
      render();
    } catch (error) {
      if (error.status === 429) { showState('Trop d’essais. Réessayez dans quelques minutes.', true); $('guest-content').innerHTML = ''; return; }
      state.error = true; render();
    }
  }
  document.addEventListener('click', async function (event) {
    var button = event.target.closest('[data-action]');
    if (!button) return;
    var action = button.dataset.action;
    try {
      if (action === 'copy') {
        try { await navigator.clipboard.writeText(button.dataset.code); toast('Code copié.'); } catch (e) { toast('Copie impossible : notez le code affiché.', true); }
      } else if (action === 'accept') {
        if (state.busy || !state.preview || state.accepted) return;
        state.busy = true; render();
        try {
          state.accepted = await api('/api/guest/invitations/accept', { method: 'POST', body: { code: state.code } });
          state.busy = false; render();
          toast('Intention enregistrée. Créez votre espace avocat pour voir les pièces.');
        } catch (error) { state.busy = false; render(); throw error; }
      }
    } catch (error) { toast(error.message, true); }
  });
  void load();
})();
