// Invitation directe, mode invité — ordre Matt 2026-12-10 23:49 EST.
// Page publique : aucune session, aucun compte. Le premier clic sur le lien valide rentre DIRECTEMENT
// dans le dossier invité, pièces comprises, en lecture seule : l'inscription est proposée après la
// consultation (à la sortie et au retour), jamais exigée pour voir le dossier. Le code de l'adresse
// (?code=AV-XXXX-XXXX) est la seule clé, pour ce seul dossier; la consultation ne le brûle pas, le même
// lien rouvre le dossier pendant sa validité. Le code n'est jamais écrit dans un journal.
(function () {
  'use strict';
  var state = { code: '', preview: null, accepted: null, busy: false, error: false, left: false, filter: '' };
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
  function sizeLabel(bytes) {
    var n = Number(bytes) || 0;
    if (n < 1024) return n + ' o';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1).replace('.', ',') + ' Ko';
    return (n / (1024 * 1024)).toFixed(1).replace('.', ',') + ' Mo';
  }
  function documentsHtml() {
    var docs = (state.preview.documents || []).filter(function (d) {
      return !state.filter || String(d.name || '').toLowerCase().indexOf(state.filter) !== -1;
    });
    if (!docs.length) return '<p>' + (state.filter ? 'Aucune pièce ne correspond à la recherche.' : 'Ce dossier ne contient encore aucune pièce.') + '</p>';
    return '<ul class="guest-documents">' + docs.map(function (d) {
      var href = '/api/guest/invitations/documents/' + encodeURIComponent(d.id) + '/download?code=' + encodeURIComponent(state.code);
      return '<li><span class="guest-document-name">' + esc(d.name) + '</span>'
        + '<span class="guest-document-meta">' + esc(sizeLabel(d.bytes)) + (d.createdAt ? ' · ' + esc(when(d.createdAt)) : '') + '</span>'
        + '<a class="button secondary small" href="' + esc(href) + '">Télécharger</a></li>';
    }).join('') + '</ul>';
  }
  function accountProposalHtml() {
    return '<section class="panel"><div class="panel-body"><h2>Créez votre compte pour continuer à consulter ce dossier</h2>'
      + '<p>Vous pouvez consulter ce dossier dès maintenant, sans compte, avec ce lien. Si vous voulez le retrouver dans votre espace avocat, échanger avec la personne cliente et suivre les échéances, créez votre compte — c’est une proposition, jamais une obligation pour consulter.</p>'
      + '<div class="form-actions is-start"><a class="button" href="/avocat?code=' + encodeURIComponent(state.code) + '">Créer mon compte avocat</a></div></div></section>';
  }
  function leftHtml() {
    var c = state.preview.case;
    return '<div class="lawyer-hero"><span class="lawyer-trial-pill">Invitation d’un client · sans compte</span><h1>Vous avez quitté le dossier ' + esc(c.title || '') + '.</h1>'
      + '<p>Le même lien vous y ramène directement, sans inscription, pendant la validité de l’invitation.</p></div>'
      + accountProposalHtml()
      + '<section class="panel"><div class="panel-body"><div class="form-actions is-start"><button type="button" class="button secondary" data-action="reopen">Retourner au dossier</button></div></div></section>';
  }
  function previewHtml() {
    if (state.left) return leftHtml();
    var c = state.preview.case, inv = state.preview.invitation;
    var accepted = state.accepted;
    var total = (state.preview.documents || []).length;
    var body = '<div class="lawyer-hero"><span class="lawyer-trial-pill">Invitation d’un client · accès direct, sans compte</span><h1>' + esc(c.title || 'Dossier sans titre') + '</h1><p>' + esc(statusLine(c)) + ' Vous êtes entré directement dans ce dossier, en lecture seule, sans créer de compte.</p></div>'
      + '<section class="panel"><div class="panel-heading"><div><h2>Le dossier</h2><p>Lecture seule, pour ce dossier seulement. Aucune autre information du client n’est montrée.</p></div><span class="badge neutral">' + esc(c.domainLabel || 'Domaine à préciser') + '</span></div><div class="panel-body">'
      + '<dl class="metadata-grid"><div><dt>Domaine</dt><dd>' + esc(c.domainLabel || 'Domaine à préciser') + '</dd></div>'
      + '<div><dt>Pièces</dt><dd>' + esc(total) + ' pièce' + (total > 1 ? 's' : '') + ' — consultables ci-dessous</dd></div>'
      + (c.reference ? '<div><dt>Référence</dt><dd>' + esc(c.reference) + '</dd></div>' : '')
      + '<div class="full-width"><dt>Résumé</dt><dd>' + (c.summary ? esc(c.summary) : '<em>Aucun résumé fourni.</em>') + '</dd></div>'
      + '<div><dt>Invitation</dt><dd>Valide jusqu’au ' + esc(when(inv.expiresAt)) + ' · ce lien rouvre le dossier sans inscription</dd></div></dl>'
      + (accepted
        ? '<div class="callout success"><p><strong>Intention enregistrée.</strong> La personne cliente en est avisée dans le journal du dossier. Vous pouvez continuer à consulter les pièces ici même, sans compte.</p></div>'
        : '<div class="form-actions"><button type="button" class="button" data-action="accept"' + (state.busy || c.status === 'accepte' ? ' disabled' : '') + '>Accepter ce dossier</button><button type="button" class="button secondary" data-action="leave">Quitter le dossier</button></div>'
          + '<p class="lawyer-help">En acceptant, vous dites à la personne cliente que vous prenez le dossier. BesoinAvocat n’est pas un cabinet d’avocats; les conditions du mandat se conviennent entre vous et votre client.</p>')
      + '</div></section>'
      + '<section class="panel"><div class="panel-heading"><div><h2>Pièces du dossier</h2><p>' + esc(total) + ' pièce' + (total > 1 ? 's' : '') + ' en lecture seule. Cliquez pour télécharger.</p></div></div><div class="panel-body">'
      + '<label class="field"><span>Rechercher une pièce</span><input type="search" id="guest-filter" value="' + esc(state.filter) + '" placeholder="Nom de la pièce"></label>'
      + '<div id="guest-documents">' + documentsHtml() + '</div>'
      + '</div></section>'
      + accountProposalHtml();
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
      } else if (action === 'leave') {
        state.left = true; render();
      } else if (action === 'reopen') {
        state.left = false; render();
      } else if (action === 'accept') {
        if (state.busy || !state.preview || state.accepted) return;
        state.busy = true; render();
        try {
          state.accepted = await api('/api/guest/invitations/accept', { method: 'POST', body: { code: state.code } });
          state.busy = false; render();
          toast('Intention enregistrée. Vous pouvez continuer à consulter les pièces ici.');
        } catch (error) { state.busy = false; render(); throw error; }
      }
    } catch (error) { toast(error.message, true); }
  });
  document.addEventListener('input', function (event) {
    if (event.target && event.target.id === 'guest-filter') {
      state.filter = String(event.target.value || '').toLowerCase();
      var box = $('guest-documents');
      if (box) box.innerHTML = documentsHtml();
    }
  });
  void load();
})();
