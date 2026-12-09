// Sécurité de mon compte : quand la vérification échoue, le panneau propose de
// réessayer au lieu d'afficher seulement « Action impossible » (certification passe 1).
// Isolé : live.js chargé en machine virtuelle avec un pont factice, aucun serveur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const source = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');

function harness() {
  const calls = [];
  let failNext = true;
  const securityNode = {
    dataset: { live: 'security' }, innerHTML: '', isConnected: true,
    setAttribute() {}, removeAttribute() {}, querySelector: () => null, contains: () => false,
  };
  const listeners = {};
  const bridge = {
    isDemo: () => false,
    esc: value => String(value ?? '').replace(/[&<>"']/gu, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]),
    icon: () => '',
    api: async path => {
      calls.push(path);
      if (path === '/api/security/activity' && failNext) { failNext = false; throw new Error('La vérification de la session est momentanément indisponible. Réessayez dans un instant.'); }
      return { alerts: [], arrivals: [], mine: [], devices: [], canSignOutOthers: false };
    },
    caseId: () => null,
    canMutate: () => true,
    notify: () => {},
    people: () => ({}),
    staff: () => false,
    role: () => 'client',
    intakeReviewer: () => false,
  };
  const window = { matchMedia: () => ({ matches: false }), setTimeout, clearTimeout };
  const context = vm.createContext({
    window, document: {
      getElementById: () => null,
      querySelector: selector => (selector === '[data-live="security"]' ? securityNode : null),
      querySelectorAll: selector => (selector === '[data-live]' ? [securityNode] : []),
      addEventListener: (type, fn) => { listeners[type] = fn; },
      activeElement: null,
    },
    navigator: {}, URL, Intl, console, setTimeout, clearTimeout,
  });
  vm.runInContext(source, context);
  const live = context.window.BALive;
  live.init(bridge);
  return { live, securityNode, listeners, calls, tick: () => new Promise(done => setTimeout(done, 10)) };
}

test('a failed security check offers a retry, and the retry reloads the panel', async () => {
  const h = harness();
  h.live.afterRender({ querySelectorAll: selector => (selector === '[data-live]' ? [h.securityNode] : []) });
  await h.tick();
  assert.ok(h.securityNode.innerHTML.includes('Action impossible'), 'the failure is shown');
  assert.ok(h.securityNode.innerHTML.includes('La vérification de la session est momentanément indisponible'), 'honest message, not "connection"');
  assert.ok(h.securityNode.innerHTML.includes('data-live-action="security-retry"'), 'a retry is offered');
  assert.ok(h.securityNode.innerHTML.includes('Réessayer'));

  const button = { dataset: { liveAction: 'security-retry' }, disabled: false, isConnected: true };
  h.listeners.click({ target: { closest: () => button }, preventDefault() {} });
  await h.tick();
  assert.ok(h.securityNode.innerHTML.includes('Aucune alerte dans vos dossiers depuis 30 jours.'), 'the panel reloads after retry');
  assert.ok(!h.securityNode.innerHTML.includes('Réessayer'), 'no retry once loaded');
  assert.equal(h.calls.filter(path => path === '/api/security/activity').length, 2);
});
