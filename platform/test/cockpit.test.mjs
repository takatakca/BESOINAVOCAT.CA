// Centre de commandement (cockpit, 30 October 2026): dials from loaded data only, « bientôt » states, honest status
// lights, the integration pop-up and the guided tour, with an isolated DOM facade. Synthetic data only; no network.
// Visual rendering, Escape on native dialogs and focus trapping are covered by the Chromium QA (docs/COCKPIT-2026-10-30.md).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { randomUUID } from 'node:crypto';
import vm from 'node:vm';
import { CLIENT_PLANS, LAWYER_ACCESS, PLUGIN_ACTIVATION } from '../lib/pricing.mjs';

const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const index = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const styles = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const exported = ['state', 'start', 'render', 'navigate', 'statusLights', 'workItems', 'activityEntries', 'openIntegrationModal', 'startTour', 'endTour', 'showTourStep', 'tutorialMemory', 'localResults', 'TOUR_STEPS', 'ACADEMY_URL', 'MIMT_STEPS', 'mimtMemory', 'instruments', 'guideMemory', 'helpMemory', 'GUIDE_TEXT', 'GUIDE_DISCLAIMER', 'workspaceView', 'wsMemory', 'caseSwitcher', 'casesOverview', 'loadOverview', 'loadCase', 'personName'];
assert.equal(source.split('  void start();').length, 2, 'The harness must replace exactly one bootstrap call.');

function harness(demo = false, { hash = '', search = '' } = {}) {
  const nodes = new Map(), requests = [], assigned = [], listeners = {};
  const makeNode = id => ({
    id, innerHTML: '', textContent: '', hidden: false, disabled: false, dataset: {}, open: false, isConnected: true, focused: 0, value: '',
    listeners: {}, classes: new Set(),
    classList: { toggle() {}, add() {}, remove() {}, contains() { return false; } },
    setAttribute() {}, removeAttribute() {}, focus() { this.focused += 1; },
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); },
    close() { this.open = false; (this.listeners.close || []).forEach(fn => fn({})); }, showModal() { this.open = true; },
    querySelector() { return null; }, querySelectorAll() { return []; }, contains() { return false; },
  });
  const node = id => { if (!nodes.has(id)) nodes.set(id, makeNode(id)); return nodes.get(id); };
  // Zones the tour highlights: visible fake elements that record the highlight class.
  const zones = new Map();
  const zone = selector => {
    if (!zones.has(selector)) zones.set(selector, { selector, classes: new Set(), getClientRects: () => [1], scrollIntoView() {}, focus() { h.focused.push(selector); }, getBoundingClientRect: () => ({ top: 100, left: 100, right: 400, bottom: 200, width: 300, height: 100 }),
      classList: { add(c) { this.owner.classes.add(c); }, remove(c) { this.owner.classes.delete(c); } } });
    const z = zones.get(selector); z.classList.owner = z; return z;
  };
  const h = { node, nodes, requests, assigned, listeners, zones, handler: null, focused: [], lists: {}, replaced: [] };
  const context = vm.createContext({
    URL, URLSearchParams, Intl, Date, console, AbortSignal, crypto: { randomUUID },
    window: { location: { pathname: '/', search: demo ? '?demo=1' : search, hash, assign: url => assigned.push(url) }, history: { replaceState: (_state, _title, url) => h.replaced.push(url) }, setTimeout: () => 1, clearTimeout() {}, innerHeight: 900, innerWidth: 1440 },
    document: { getElementById: node, querySelectorAll: selector => h.lists[selector] || [], querySelector: selector => selector === 'dialog[open]' ? null : zone(selector), addEventListener(type, fn) { (listeners[type] ||= []).push(fn); }, body: { classList: { add() {}, remove() {} } }, activeElement: null },
    fetch: async (path, options) => {
      requests.push({ path, options });
      if (!h.handler) throw new Error('Unexpected HTTP request');
      return h.handler(path, options);
    },
  });
  vm.runInContext(source.replace('  void start();', `  globalThis.UI = { ${exported.join(',')} };`), context);
  h.ui = context.UI;
  h.context = context;
  h.main = () => node('main-content').innerHTML;
  // A click on a fake button: dataset drives the handler; inModal mimics a button inside the pop-up.
  h.click = (dataset, { inModal = false, id = '' } = {}) => {
    const button = { dataset, id, disabled: false, isConnected: true, focus() {}, classList: { contains: () => false },
      closest(selector) { return selector === 'button' ? this : selector === '#cockpit-modal' && inModal ? {} : null; } };
    for (const fn of listeners.click || []) fn({ target: button });
    return button;
  };
  return h;
}
const response = data => ({ status: 200, ok: true, json: async () => data });
const provider = (id, state, extra = {}) => ({ id, label: { zoom: 'Zoom', google: 'Google Agenda', notarius: 'Notarius', twilio: 'Twilio' }[id] || id,
  category: { zoom: 'video', google: 'calendar', notarius: 'signature', twilio: 'telephony' }[id] || 'practice', connectionType: id === 'notarius' ? 'partnership' : id === 'twilio' ? 'platform' : 'oauth',
  status: id === 'notarius' ? 'planned' : id === 'twilio' ? 'platform' : 'implemented', routine: `Routine ${id}`, state, connection: null, ...extra });
function signedIn(h, { role = 'lawyer', providers = [], health = { status: 'ok' } } = {}) {
  const cases = [{ id: 'case-a', title: 'Dossier fictif A', reference: 'FICTIF-A', role }, { id: 'case-b', title: 'Dossier fictif B', reference: 'FICTIF-B', role }];
  const soon = new Date(Date.now() + 2 * 86400000).toISOString(), later = new Date(Date.now() + 20 * 86400000).toISOString();
  const detail = {
    case: cases[0],
    documents: [
      { id: 'doc-1', name: 'bail-fictif.pdf', mimeType: 'application/pdf', sourceType: 'original', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-10-29T10:00:00Z' },
      { id: 'doc-2', name: 'courriel-fictif.eml', mimeType: 'message/rfc822', sourceType: 'original', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-10-29T11:00:00Z' },
      { id: 'doc-3', name: 'photo-fictive.jpg', mimeType: 'image/jpeg', sourceType: 'original', reviewStatus: 'controle_visuel', versionNumber: 1, createdAt: '2026-10-29T12:00:00Z' },
    ],
    messages: [{ id: 'm1', authorSubject: 'client-fictif', body: 'Message fictif', createdAt: '2026-10-30T09:00:00Z' }],
    timeEntries: [{ id: 't1', description: 'Lecture fictive', minutes: 45, authorSubject: 'client-fictif', status: 'submitted', createdAt: '2026-10-30T08:00:00Z' }],
    communications: { sessions: [{ id: 's1', kind: 'video', title: 'Rencontre fictive', scheduledAt: soon, status: 'scheduled', ownTimer: null }, { id: 's2', kind: 'phone', title: 'Plus tard fictif', scheduledAt: later, status: 'scheduled', ownTimer: null }], hasMore: false },
    usage: { entries: [], hasMore: false, billingEnabled: false }, integrationLinks: [],
  };
  Object.assign(h.ui.state, { mode: 'authenticated', demo: false, user: { active: true, subject: 'avocate-fictive' }, selectedId: 'case-a', cases, detail, view: 'home', health,
    integrations: { engine: { ready: true }, providers }, caseLoading: false, busy: false });
  return { cases, detail };
}
const chipOf = (html, label) => html.match(new RegExp(`<button type="button" class="chip[^"]*"[^>]*>(?:(?!</button>).)*${label}(?:(?!</button>).)*</button>`, 'su'))?.[0] || '';
const keydown = (h, event) => { for (const fn of h.listeners.keydown) fn(event); };

test('the cockpit home shows compact instruments from loaded data; an instrument without a real figure is left out (lot 106)', () => {
  const h = harness();
  signedIn(h);
  h.ui.render();
  const html = h.main();
  assert.match(html, /class="widget-rail" id="cockpit-dials" role="group"[^>]*data-no-swipe/u, 'horizontal swipes on the rail never change section');
  assert.match(chipOf(html, 'Pièces à vérifier'), /<span class="chip-value">2<\/span>/u, 'two of three documents are « à vérifier »');
  assert.match(chipOf(html, 'Temps soumis'), /<span class="chip-value">45 min<\/span>/u);
  assert.match(chipOf(html, 'Messages'), /<span class="chip-value">1<\/span>/u);
  assert.match(chipOf(html, 'Connexion'), /data-tone="ok"/u);
  assert.doesNotMatch(html, /Dossiers accessibles|data-clock|>Courriel</u, 'lot 9: no clock, dossier count or second light in the rail');
  assert.equal((html.match(/<button type="button" class="chip[^>]*>/gu) || []).length, 6, 'six instruments with real figures');
  for (const label of ['Nouvelles demandes', 'Échéances · 7 jours']) assert.doesNotMatch(html, new RegExp(`chip-label[^>]*>${label}<`, 'u'), `${label} is left out instead of saying « bientôt »`);
  assert.doesNotMatch(html, /bientôt/u, 'nothing says « bientôt »');
  assert.match(chipOf(html, 'Téléphonie MIMT'), /data-action="mimt-board"/u);
  for (const chip of html.match(/<button type="button" class="chip[^>]*>/gu)) assert.match(chip, /data-action="(cockpit-drawer|mimt-board)"/u, 'every instrument is a control');
  assert.match(html, /id="work-queue"/u); assert.match(html, /id="activity-feed"/u); assert.match(html, /id="cockpit-integrations"/u);
  assert.match(html, /dashboard-search-form/u, 'the full-text search stays reachable from the dashboard');
  assert.equal(h.requests.length, 0);
});

test('an instrument opens its content in the drawer under the bar, toggles, and closes with Escape', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  assert.match(h.main(), /id="cockpit-drawer"[^>]*hidden/u);
  h.click({ action: 'cockpit-drawer', panel: 'pieces' });
  let html = h.main();
  assert.equal(h.ui.state.view, 'home', 'no page change');
  assert.match(html, /class="cockpit-drawer is-open" id="cockpit-drawer"/u);
  assert.match(html, /Pièces du dossier sélectionné/u);
  for (const name of ['bail-fictif.pdf', 'courriel-fictif.eml', 'photo-fictive.jpg']) assert.match(html, new RegExp(name.replace('.', '\\.'), 'u'));
  assert.match(chipOf(html, 'Pièces à vérifier'), /aria-expanded="true"/u);
  assert.ok(h.focused.includes('#cockpit-dials [data-panel="pieces"]'), 'focus stays on the instrument');
  for (const [panel, expected] of [['temps', /Lecture fictive/u], ['rendezvous', /Rencontre fictive/u], ['messages', /Message fictif/u], ['dossiers', /cockpit-select-case" data-id="case-b"/u], ['etat', /Sauvegarde : non suivie ici/u], ['demandes', /réservées à l’équipe qui les examine/u]]) {
    h.click({ action: 'cockpit-drawer', panel });
    assert.match(h.main(), expected, panel);
  }
  h.click({ action: 'cockpit-drawer', panel: 'demandes' });
  assert.equal(h.ui.state.cockpitPanel, null, 'a second click closes it');
  h.click({ action: 'cockpit-drawer', panel: 'temps' });
  keydown(h, { key: 'Escape', target: { closest: selector => selector === '#instrument-deck' ? {} : null }, preventDefault() {} });
  assert.equal(h.ui.state.cockpitPanel, null);
  h.click({ action: 'cockpit-drawer', panel: 'temps' });
  h.ui.navigate('cases'); h.ui.navigate('home');
  assert.equal(h.ui.state.cockpitPanel, null, 'leaving the cockpit closes the drawer');
  assert.equal(h.requests.length, 0);
});

test('rail keyboard: arrows, Home and End move between instruments; arrow buttons scroll the rail', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  const focused = [];
  const chips = [0, 1, 2, 3].map(i => ({ i, focus() { focused.push(i); }, scrollIntoView() {} }));
  h.lists['#cockpit-dials .chip'] = chips;
  const press = (key, at) => { let prevented = false; keydown(h, { key, target: Object.assign(chips[at], { closest: selector => selector === '#cockpit-dials' ? {} : null }), preventDefault() { prevented = true; } }); return prevented; };
  assert.equal(press('ArrowRight', 0), true); assert.deepEqual([...focused], [1]);
  press('ArrowLeft', 1); press('End', 0); press('Home', 3); press('ArrowLeft', 0); press('ArrowRight', 3);
  assert.deepEqual([...focused], [1, 0, 3, 0, 0, 3]);
  const rail = h.node('cockpit-dials'); rail.clientWidth = 1000; const scrolls = []; rail.scrollBy = options => scrolls.push(options.left);
  h.click({ action: 'rail-next' }); h.click({ action: 'rail-prev' });
  assert.deepEqual([...scrolls], [800, -800]);
});

test('the work queue lists one line per item with a direct action, from the selected dossier only', () => {
  const h = harness();
  signedIn(h, { providers: [provider('google', 'reconnect_required')] });
  const items = h.ui.workItems();
  const titles = items.map(item => item.title);
  assert.ok(titles.includes('Reconnecter Google Agenda'));
  assert.ok(titles.includes('Rendez-vous : Rencontre fictive'));
  assert.ok(!titles.some(title => title.includes('Plus tard fictif')), 'appointments beyond 7 days are not in the queue');
  assert.ok(titles.includes('Temps à valider : Lecture fictive'));
  assert.deepEqual([...titles.filter(title => title.startsWith('Pièce à vérifier'))], ['Pièce à vérifier : bail-fictif.pdf', 'Pièce à vérifier : courriel-fictif.eml']);
  for (const item of items) assert.match(item.button, /<button [^>]*(data-action|data-view)=/u);
  // A client cannot validate time: no validation line.
  const client = harness(); signedIn(client, { role: 'client' });
  assert.ok(!client.ui.workItems().some(item => item.title.startsWith('Temps à valider')));
  // Without dossiers the queue proposes the first one to a lawyer, and the feed says it is empty (a new client sees the first steps, lot 45).
  const empty = harness(); signedIn(empty); Object.assign(empty.ui.state, { cases: [], detail: null, selectedId: null, capabilities: { lawyerSpace: { account: true } } }); empty.ui.render();
  assert.match(empty.main(), /Créer votre premier dossier/u);
  assert.match(empty.main(), /Aucune activité enregistrée dans le dossier sélectionné/u);
});

test('recent activity is built from existing records, newest first', () => {
  const h = harness();
  signedIn(h, { providers: [provider('zoom', 'connected', { connection: { account: 'a@example.test', connectedAt: '2026-10-30T10:00:00Z' } })] });
  const entries = h.ui.activityEntries();
  assert.equal(entries[0].text, 'Compte relié : Zoom');
  assert.ok(entries.some(entry => entry.text === 'Message au dossier' && entry.sub === 'Par client-fictif'));
  const times = [...entries.map(entry => new Date(entry.at).getTime())];
  assert.deepEqual(times, [...times].sort((a, b) => b - a));
});

test('status lights never show green for what the portal cannot verify', () => {
  const h = harness();
  signedIn(h, { health: { status: 'ok', emailCodeConfigured: true } });
  const lights = Object.fromEntries(h.ui.statusLights().map(light => [light.id, light]));
  assert.equal(lights.connexion.tone, 'ok');
  assert.equal(lights.courriel.tone, 'warn'); assert.match(lights.courriel.state, /sans suivi de livraison/u);
  assert.equal(lights.sauvegarde.tone, 'unknown'); assert.equal(lights.sauvegarde.state, 'non suivie ici');
  h.ui.state.health = {}; assert.equal(h.ui.statusLights()[1].state, 'inconnu');
  Object.assign(h.ui.state, { mode: 'signedout', health: null });
  assert.equal(h.ui.statusLights()[0].tone, 'bad');
  const demo = harness(true); demo.ui.state.demo = true; demo.ui.state.mode = 'demo';
  assert.ok(demo.ui.statusLights().every(light => light.tone !== 'ok'), 'the preview has no verified connection');
});

test('calling and partner-lawyer tiles say « à raccorder » until MIMT Connect is configured, without fake lawyers or calls', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  const html = h.main();
  assert.match(html, /Téléphonie MIMT<\/strong><span class="badge neutral">à raccorder<\/span>/u, 'the MIMT tile says « à raccorder »');
  assert.doesNotMatch(html, /class="soon-tile"/u, 'lot 9: no text tiles on the home');
  assert.doesNotMatch(html, /Appeler un avocat/u, 'the old placeholder tile is replaced by the MIMT card');
  assert.doesNotMatch(html, /href="tel:/u);
  assert.doesNotMatch(html, /Me [A-Z]|disponible maintenant|en ligne maintenant|★/u);
  // No Academy address is documented: no link is shown anywhere, and none is invented.
  assert.equal(h.ui.ACADEMY_URL, '');
  assert.doesNotMatch(html, /TAKATAK Academy/u, 'lot 9: the Academy placeholder left the home');
  assert.doesNotMatch(source, /lien à confirmer/u, 'the Academy placeholder left the guided tour too');
  assert.doesNotMatch(html, /academy[^"]*\.(?:ca|com)/iu);
  assert.doesNotMatch(index, /bientôt/u, 'lot 106: no « bientôt » badge');
  assert.match(index, /class="ia-badge" id="ia-badge"[^>]* hidden>/u, 'the AI badge stays hidden until the server offers the assistant');
  assert.doesNotMatch(source, /openai|anthropic|\/api\/ai\b|localStorage|sessionStorage/iu, 'no AI call and no browser storage in the portal script');
});

test('integration pop-up: explains what is shared, then asks for consent before the existing OAuth start', async () => {
  const h = harness();
  signedIn(h, { providers: [provider('zoom', 'available'), provider('notarius', 'planned'), provider('twilio', 'not_configured')] });
  h.ui.render();
  const modal = h.node('cockpit-modal'), content = h.node('cockpit-modal-content');
  // A « Connecter » click anywhere opens the pop-up first; nothing is requested yet.
  const trigger = h.click({ action: 'integration-connect', id: 'zoom' });
  assert.equal(modal.open, true);
  assert.equal(h.requests.length, 0);
  assert.match(content.innerHTML, /Ce qui est partagé/u);
  assert.match(content.innerHTML, /Aucun nom de client, aucune pièce et aucun message du dossier/u);
  assert.match(content.innerHTML, /id="cockpit-consent"/u);
  assert.match(content.innerHTML, /id="cockpit-confirm" data-action="integration-connect" data-id="zoom" disabled/u, 'confirmation waits for consent');
  // Closing returns focus to the card that opened it.
  h.click({ action: 'cockpit-modal-close' }, { inModal: true });
  assert.equal(modal.open, false);
  // The confirm button inside the pop-up starts the existing flow: POST /connect, then the provider's HTTPS page.
  h.ui.openIntegrationModal('zoom', trigger);
  h.handler = async () => response({ authorizationUrl: 'https://zoom.us/oauth/authorize?state=fictif' });
  h.click({ action: 'integration-connect', id: 'zoom' }, { inModal: true });
  await new Promise(resolve => setTimeout(resolve, 5));
  assert.deepEqual(JSON.parse(JSON.stringify(h.requests.map(request => [request.path, request.options.method]))), [['/api/integrations/zoom/connect', 'POST']]);
  assert.deepEqual(h.assigned, ['https://zoom.us/oauth/authorize?state=fictif']);
  // Planned and unconfigured services say they are not offered, never « bientôt », and offer no connection.
  h.ui.openIntegrationModal('notarius');
  assert.match(content.innerHTML, /Ce service n’est pas offert sur ce serveur/u);
  assert.doesNotMatch(content.innerHTML, /integration-connect/u);
  h.ui.openIntegrationModal('twilio');
  assert.match(content.innerHTML, /Ce service n’est pas offert sur ce serveur/u);
  assert.doesNotMatch(content.innerHTML, /integration-connect/u);
});

test('the preview lists the connector catalog without any account and cannot connect', async () => {
  const h = harness(true);
  await h.ui.start();
  assert.equal(h.ui.state.view, 'home');
  const html = h.main();
  assert.match(html, /data-action="cockpit-integration" data-id="zoom"/u);
  assert.match(html, /Aperçu en lecture seule/u);
  h.ui.openIntegrationModal('zoom');
  const content = h.node('cockpit-modal-content').innerHTML;
  assert.match(content, /Aperçu : aucune connexion réelle/u);
  assert.doesNotMatch(content, /integration-connect/u);
  assert.equal(h.requests.length, 0);
});

test('guided tour: steps, highlighted zone, skip remembered for the page and never tied to dossier data', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  assert.match(h.main(), /class="tour-banner"/u);
  h.click({ action: 'tutorial-start' });
  const tour = h.node('cockpit-tour'), content = h.node('cockpit-tour-content');
  assert.equal(tour.open, true);
  assert.match(content.innerHTML, /1 \/ 7/u);
  assert.match(content.innerHTML, /Une seule recherche/u);
  assert.ok(h.zones.get('#cockpit-search-form').classes.has('tour-target'));
  h.click({ action: 'tour-next' });
  assert.match(content.innerHTML, /2 \/ 7/u);
  assert.ok(!h.zones.get('#cockpit-search-form').classes.has('tour-target'), 'the previous highlight is removed');
  assert.ok(h.zones.get('#status-lights').classes.has('tour-target'));
  h.click({ action: 'tour-prev' });
  assert.match(content.innerHTML, /1 \/ 7/u);
  assert.match(content.innerHTML, /Seule votre progression dans la visite est retenue, jamais une donnée de dossier/u);
  h.click({ action: 'tour-skip' });
  assert.equal(tour.open, false);
  assert.equal(h.ui.tutorialMemory.status, 'skipped');
  assert.doesNotMatch(h.main(), /class="tour-banner"/u, 'a skipped tour does not come back on its own');
  h.ui.navigate('cases'); h.ui.navigate('home');
  assert.doesNotMatch(h.main(), /class="tour-banner"/u);
  assert.match(h.main(), /Revoir la visite/u);
  assert.deepEqual([...Object.keys(h.ui.tutorialMemory)].sort(), ['status', 'step'], 'only progress is remembered');
  h.ui.navigate('settings');
  assert.match(h.main(), /État : passée/u);
  // Escape (the dialog's cancel event) also skips.
  const again = harness(); signedIn(again); again.ui.render(); again.ui.startTour();
  for (const fn of again.node('cockpit-tour').listeners.cancel) fn({ preventDefault() {} });
  assert.equal(again.ui.tutorialMemory.status, 'skipped');
  // Finishing every step marks the tour as done.
  const done = harness(); signedIn(done); done.ui.render(); done.ui.startTour();
  for (let i = 0; i < done.ui.TOUR_STEPS.length; i += 1) done.click({ action: 'tour-next' });
  assert.equal(done.ui.tutorialMemory.status, 'done');
  assert.equal(done.node('cockpit-tour').open, false);
});

test('local search looks only at loaded names, sends nothing, and labels clients as « bientôt »', () => {
  const h = harness();
  signedIn(h);
  const found = h.ui.localResults('FICTIF');
  assert.deepEqual([...found.cases.map(item => item.id)], ['case-a', 'case-b']);
  assert.deepEqual([...h.ui.localResults('courriel').docs.map(doc => doc.id)], ['doc-2']);
  assert.equal(h.ui.localResults('   '), null);
  const input = h.node('cockpit-search'); input.value = 'bail';
  for (const fn of h.listeners.input) fn({ target: input });
  const box = h.node('cockpit-search-results');
  assert.equal(box.hidden, false);
  assert.match(box.innerHTML, /data-action="preview" data-id="doc-1"/u);
  assert.match(box.innerHTML, /Annuaire des clients : ouvrez la page Clients\./u);
  assert.match(box.innerHTML, /Recherche locale dans les données déjà chargées\. Aucune IA n’est utilisée/u);
  assert.equal(h.requests.length, 0);
});

test('the page shell has the cockpit navigation, accessible dialogs and no inline code', () => {
  for (const view of ['home', 'cases', 'documents', 'clients', 'integrations', 'settings']) assert.match(index, new RegExp(`class="primary-nav"[\\s\\S]*data-view="${view}"`, 'u'));
  assert.match(index, /<dialog id="cockpit-modal" class="cockpit-modal" aria-labelledby="cockpit-modal-title" aria-describedby="cockpit-modal-desc">/u);
  assert.match(index, /<dialog id="cockpit-tour" class="cockpit-tour" aria-labelledby="cockpit-tour-title"/u);
  assert.match(index, /<label class="sr-only" for="cockpit-search">Recherche locale/u);
  assert.match(index, /class="tabbar"[\s\S]*data-view="home"[\s\S]*data-view="documents"[\s\S]*id="tabbar-more"/u);
  assert.ok(!/<script>(?!<\/script>)|style="/u.test(index), 'no inline script or style attribute');
  assert.doesNotMatch(styles, /@import|url\(["']?https?:/u, 'no external stylesheet or font');
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\)/u);
});

test('MIMT telephony: card, six-step board with real MIMT links, honest status, and nothing sent', () => {
  const h = harness();
  signedIn(h, { providers: [provider('zoom', 'available')] });
  h.ui.render();
  const html = h.main();
  assert.match(html, /class="integration-tile mimt-integration" data-action="mimt-board"/u, 'MIMT is the first integration tile');
  assert.ok(html.indexOf('mimt-integration') < html.indexOf('data-id="zoom"'), 'a provider ready to connect has a tile after MIMT');
  const planned = harness(); signedIn(planned, { providers: [provider('zoom', 'not_configured')] }); planned.ui.render();
  assert.match(planned.main(), /data-action="cockpit-integration" data-id="zoom"[\s\S]*?Accès développeur à configurer/u, 'a provider without developer access keeps its tile, with its real state');
  const modal = h.node('cockpit-modal'), content = h.node('cockpit-modal-content');
  h.click({ action: 'mimt-board' });
  assert.equal(modal.open, true);
  assert.equal(h.ui.MIMT_STEPS.length, 6);
  const titles = [...h.ui.MIMT_STEPS.map(step => step.title)];
  assert.deepEqual(titles, ['Créer ou ouvrir son compte MIMT', 'Choisir son numéro', 'Choisir le forfait et payer sur MIMT', 'Transférer son numéro existant (portage)', 'Relier le compte MIMT au profil BesoinAvocat', 'Appels et vidéo dans le portail']);
  const seen = [];
  for (let i = 0; i < 6; i += 1) {
    const page = content.innerHTML;
    assert.match(page, new RegExp(`Étape ${i + 1} / 6`, 'u'));
    assert.match(page, /À raccorder — clé MIMT Connect absente du serveur/u);
    assert.match(page, /Ce qui est partagé avec BesoinAvocat/u);
    assert.match(page, /aria-current="step"/u);
    for (const [, href] of page.matchAll(/<a [^>]*href="([^"]+)"/gu)) seen.push(href);
    if (i < 5) h.click({ action: 'mimt-next' }, { inModal: true });
  }
  assert.ok(seen.length >= 6);
  for (const href of seen) assert.match(href, /^https:\/\/(?:app\.)?mimt\.ca\/[a-z0-9/-]*$/u, `only public MIMT pages: ${href}`);
  for (const path of ['https://app.mimt.ca/connexion', 'https://app.mimt.ca/numero', 'https://mimt.ca/forfaits/', 'https://app.mimt.ca/services/transfert', 'https://mimt.ca/affaires/', 'https://mimt.ca/app-web/']) assert.ok(seen.includes(path), path);
  // The last step states the MIMT Connect contract: metadata only, no audio or transcript.
  assert.match(content.innerHTML, /call\.ringing, call\.answered, call\.completed, recording\.ready/u);
  assert.match(content.innerHTML, /Jamais d’audio ni de transcription/u);
  assert.doesNotMatch(content.innerHTML, /data-action="mimt-next"/u, 'no « Suivant » on the last step');
  h.click({ action: 'mimt-step', step: '4' }, { inModal: true });
  assert.equal(h.ui.mimtMemory.step, 4);
  assert.match(content.innerHTML, /PUT \/v1\/partner\/members\/:id/u);
  h.click({ action: 'mimt-prev' }, { inModal: true });
  assert.equal(h.ui.mimtMemory.step, 3);
  h.click({ action: 'cockpit-modal-close' }, { inModal: true });
  assert.equal(modal.open, false);
  assert.equal(h.requests.length, 0, 'the board calls nothing');
});

test('group calling explains the coming flow without any lawyer, call or amount', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  h.click({ action: 'mimt-group' });
  const page = h.node('cockpit-modal-content').innerHTML;
  assert.match(page, /Équipe · Appel de groupe/u);
  assert.match(page, /à raccorder/u);
  assert.match(page, /sonnent en même temps/u);
  assert.match(page, /Le premier qui accepte prend l’appel/u);
  assert.match(page, /Stripe/u); assert.match(page, /commission/u);
  assert.match(page, /revue déontologique/u);
  assert.doesNotMatch(page, /\d+\s?\$|CAD|%|Me [A-Z]|href="tel:/u, 'no amount, rate, lawyer name or phone link');
  assert.equal(h.requests.length, 0);
});

test('« Besoin d’aide ? » button: menu with the MIMT board, call-back, group calling and tour; Escape closes', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  assert.equal(h.node('help-dock').hidden, false);
  h.click({}, { id: 'help-fab' });
  const menu = h.node('help-menu');
  assert.equal(menu.hidden, false); assert.equal(h.ui.helpMemory.menuOpen, true); assert.equal(h.ui.helpMemory.used, true);
  assert.match(menu.innerHTML, /data-view="live"[^>]*>.*Appeler · Téléphonie MIMT.*à raccorder/su);
  assert.match(menu.innerHTML, /data-action="call-lawyer">/u, 'the existing message-in-dossier call-back');
  assert.match(menu.innerHTML, /data-view="equipe"[^>]*>.*Équipe · appel de groupe.*à raccorder/su);
  assert.match(menu.innerHTML, /data-action="tutorial-start"/u);
  assert.doesNotMatch(menu.innerHTML, /href="tel:/u);
  keydown(h, { key: 'Escape', target: { closest: () => null }, preventDefault() {} });
  assert.equal(menu.hidden, true);
  // Choosing an action closes the menu and runs it.
  h.click({}, { id: 'help-fab' });
  h.click({ action: 'mimt-group' }, { inModal: false });
  assert.equal(h.ui.helpMemory.menuOpen, false);
  assert.equal(h.node('cockpit-modal').open, true);
  assert.equal(h.requests.length, 0);
  // Without a dossier the call-back is disabled.
  const empty = harness(); signedIn(empty); Object.assign(empty.ui.state, { detail: null, selectedId: null }); empty.ui.render();
  empty.click({}, { id: 'help-fab' });
  assert.match(empty.node('help-menu').innerHTML, /data-action="call-lawyer" disabled/u);
});

test('lawyer contact card: temporary phone and chat/email choices for the client and the owner', () => {
  const client = harness();
  signedIn(client, { role: 'client' });
  client.ui.navigate('cases'); client.ui.render();
  const html = client.main();
  assert.match(html, /Votre avocat/u);
  assert.match(html, /<a class="button secondary small" href="tel:\+15149490887">/u);
  assert.match(html, /\(514\) 949-0887/u);
  assert.match(html, /Avocat Remplacement/u, 'no invented lawyer name: the temporary label only');
  assert.match(html, /<button type="button" class="button secondary small" data-view="messages">/u);
  assert.match(html, /Par chat/u);
  assert.match(html, /<a class="button secondary small" href="mailto:6280\.ca@gmail\.com">Par courriel<\/a>/u);
  assert.match(html, /Courriel temporaire de l’avocat : 6280\.ca@gmail\.com/u);
  // The owner (responsable) sees the same lawyer contact, per the owner's 2026-11-11 decision.
  const owner = harness();
  signedIn(owner, { role: 'owner' });
  owner.ui.navigate('cases'); owner.ui.render();
  const ownerHtml = owner.main();
  assert.match(ownerHtml, /La personne cliente/u);
  assert.match(ownerHtml, /<a class="button secondary small" href="tel:\+15149490887">/u);
  assert.match(ownerHtml, /\(514\) 949-0887/u);
  assert.match(ownerHtml, /<a class="button secondary small" href="mailto:6280\.ca@gmail\.com">Par courriel<\/a>/u);
  assert.match(ownerHtml, /Courriel temporaire de l’avocat : 6280\.ca@gmail\.com/u);
  // « Par chat » opens the case messages (Échanges).
  client.click({ view: 'messages' });
  assert.equal(client.ui.state.view, 'messages');
  // The lawyer side sees the client card instead: no lawyer phone or email there.
  const lawyer = harness();
  signedIn(lawyer);
  lawyer.ui.navigate('cases'); lawyer.ui.render();
  const pro = lawyer.main();
  assert.match(pro, /La personne cliente/u);
  assert.doesNotMatch(pro, /949-0887|6280\.ca@gmail\.com/u);
  assert.equal(lawyer.requests.length, 0);
  // The preview shows no real contact data, even with a client role.
  const preview = harness(true);
  signedIn(preview, { role: 'client' });
  preview.ui.state.demo = true;
  preview.ui.navigate('cases'); preview.ui.render();
  assert.match(preview.main(), /Votre avocat/u);
  assert.doesNotMatch(preview.main(), /949-0887|6280\.ca@gmail\.com/u);
});

test('the pulse is slow and switched off by reduced motion and after first use', () => {
  const pulse = styles.match(/\.help-fab \{[^}]*animation: fab-pulse ([\d.]+)s/u);
  assert.ok(pulse, 'pulse animation declared');
  assert.ok(1 / Number(pulse[1]) < 3, 'well under 3 flashes per second');
  assert.ok(Number(pulse[1]) >= 2, 'slow glow');
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{ \.help-fab \{ animation: none !important; \}/u);
  assert.match(styles, /\.help-fab\.is-quiet \{ animation: none; \}/u);
});

test('BesoinAvocat guide: exact text, disclaimer, existing actions only, once per session, no network', async () => {
  const h = harness();
  signedIn(h); h.ui.render();
  const guide = h.node('cockpit-guide');
  assert.equal(h.ui.guideMemory.open, false, 'lot 11: never opens by itself'); assert.equal(guide.innerHTML || '', '', 'nothing rendered until asked');
  assert.equal(h.node('guide-avatar').hidden, false, 'the robot button is there instead');
  h.click({}, { id: 'guide-avatar' });
  assert.equal(guide.hidden, false, 'opens on demand');
  const html = guide.innerHTML;
  assert.ok(html.includes('« Je suis là pour vous aider et vous guider. Pas vous conseiller, mais bien vous guider à préparer votre dossier pour votre avocat. »'));
  assert.equal(h.ui.GUIDE_TEXT, '« Je suis là pour vous aider et vous guider. Pas vous conseiller, mais bien vous guider à préparer votre dossier pour votre avocat. »');
  assert.ok(html.includes(h.ui.GUIDE_DISCLAIMER));
  assert.match(h.ui.GUIDE_DISCLAIMER, /pas un cabinet d’avocats et ne donne aucun conseil juridique/u);
  assert.match(html, /<span class="badge neutral">Aucun conseil juridique<\/span>/u, 'without the assistant, no promise is shown');
  assert.doesNotMatch(html, /bientôt|assistant-form/u);
  assert.match(html, /<svg class="guide-robot large"[^>]*role="img"/u, 'original inline illustration');
  for (const control of ['data-action="tutorial-start"', 'data-action="upload"', 'data-view="messages"', 'data-view="communications"']) assert.ok(html.includes(control), control);
  assert.doesNotMatch(html, /<input|<textarea|<form/u, 'no free-text question box: nothing is sent to an AI');
  // Escape minimises it to the robot button; it does not reopen by itself.
  keydown(h, { key: 'Escape', target: { closest: selector => selector === '#cockpit-guide' ? {} : null }, preventDefault() {} });
  assert.equal(guide.hidden, true); assert.equal(h.node('guide-avatar').hidden, false);
  assert.ok(h.node('guide-avatar').focused >= 1, 'focus returns to the robot button');
  h.ui.navigate('cases'); h.ui.navigate('home');
  assert.equal(guide.hidden, true, 'once per session');
  h.click({}, { id: 'guide-avatar' });
  assert.equal(guide.hidden, false);
  h.click({ action: 'guide-close' });
  assert.equal(guide.hidden, true);
  // In the preview, adding a piece points to the Pièces page (no upload).
  const demo = harness(true); await demo.ui.start(); demo.click({}, { id: 'guide-avatar' });
  assert.match(demo.node('cockpit-guide').innerHTML, /data-view="documents"/u);
  assert.equal(h.requests.length, 0); assert.equal(demo.requests.length, 0);
  assert.deepEqual(source.match(/\bfetch\([^,)]*/gu), ['fetch(path', "fetch('/api/health'"], 'same-origin api() and health only: no other network call');
});

// Desktop workspace (31 October 2026): three panes on wide screens, built from loaded data only.
test('desktop workspace: dossiers list, selected dossier stage with tabs, guide and MIMT calls; nothing invented', () => {
  const h = harness();
  signedIn(h);
  const html = h.ui.workspaceView();
  assert.match(html, /<div class="ws" id="ws">/u);
  assert.equal((html.match(/class="ws-case[^"]*" data-action="ws-select"/gu) || []).length, 2, 'one row per accessible dossier');
  assert.match(html, /class="ws-case is-active" data-action="ws-select" data-id="case-a"[^>]*aria-current="true"/u);
  assert.doesNotMatch(html, /style="/u, 'the CSP forbids style attributes');
  assert.match(html, /class="ws-ring" data-p="33"/u, "one of three documents has a visual check");
  assert.match(html, /Vérifier 2 pièces/u);
  for (const view of ['documents', 'messages', 'communications', 'time', 'search']) assert.match(html, new RegExp(`class="ws-tab" data-view="${view}"`, 'u'));
  assert.match(html, /id="cockpit-dials"/u, 'the instruments stay on the stage');
  assert.match(html, /id="work-queue"/u); assert.match(html, /id="activity-feed"/u);
  assert.match(html, /data-action="mimt-board"[^>]*>.*?à raccorder/su, 'calls come from MIMT only and say « à raccorder » until configured');
  assert.match(html, /class="ws-call team" data-view="equipe"/u);
  assert.doesNotMatch(html, /IA bientôt|badge teal">IA</u, 'no AI badge while the server has no assistant');
  assert.ok(html.includes(h.ui.GUIDE_DISCLAIMER.replace(/’/gu, '&#39;').slice(0, 30)) || html.includes(h.ui.GUIDE_DISCLAIMER.slice(0, 30)));
  assert.match(html, /Rencontre fictive/u, 'upcoming meeting from the loaded dossier');
  assert.equal(h.requests.length, 0);
});

test('desktop workspace: the dossier filter is local and an empty list says so', () => {
  const h = harness();
  signedIn(h);
  h.ui.wsMemory.query = 'fictif b';
  let html = h.ui.workspaceView();
  assert.equal((html.match(/data-action="ws-select"/gu) || []).length, 1);
  h.ui.wsMemory.query = 'introuvable';
  html = h.ui.workspaceView();
  assert.match(html, /Aucun dossier ne correspond au filtre/u);
  h.ui.wsMemory.query = '';
  assert.equal(h.requests.length, 0);
});

test('without a wide screen (or matchMedia) the home stays the cockpit', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  assert.doesNotMatch(h.main(), /id="ws"/u);
  assert.match(h.main(), /class="cockpit"/u);
});

test('a real client account sees one next step, four large actions and the requested pieces; lawyers keep the cockpit', () => {
  const client = harness();
  signedIn(client, { role: 'client' });
  const html = client.ui.workspaceView();
  assert.match(html, /class="client-home" data-live="client-home"/u);
  assert.match(html, /data-live="case-requests"/u);
  assert.doesNotMatch(html, /id="cockpit-dials"|id="work-queue"|class="ws-ring"/u, 'no instruments, queue or progress ring for the client');
  assert.doesNotMatch(html, /style="/u);
  const lawyer = harness();
  signedIn(lawyer);
  const pro = lawyer.ui.workspaceView();
  assert.match(pro, /id="cockpit-dials"/u);
  assert.match(pro, /data-live="case-requests"/u, 'the lawyer sees the requests panel too');
  assert.doesNotMatch(pro, /data-live="client-home"/u);
  const demo = harness(true); demo.ui.state.demo = true;
  signedIn(demo, { role: 'client' }); demo.ui.state.demo = true;
  assert.doesNotMatch(demo.ui.workspaceView(), /data-live="client-home"/u, 'the preview keeps the full tour');
  assert.equal(client.requests.length + lawyer.requests.length, 0);
});

// Accueil relié (13 nov 2026) : le dossier se choisit en tête, la vue d’ensemble relie tous les dossiers, la file ouvre la bonne section.
function otherDetail(cases) {
  const soon = new Date(Date.now() + 86400000).toISOString();
  return { case: cases[1],
    documents: [{ id: 'doc-b1', name: 'piece-b.pdf', mimeType: 'application/pdf', sourceType: 'original', reviewStatus: 'a_verifier', versionNumber: 1, createdAt: '2026-11-01T10:00:00Z' }],
    messages: [{ id: 'mb1', authorSubject: 'client-fictif', body: 'B', createdAt: '2026-11-02T09:00:00Z' }, { id: 'mb2', authorSubject: 'client-fictif', body: 'B2', createdAt: '2026-11-02T10:00:00Z' }],
    timeEntries: [{ id: 'tb1', description: 'Appel', minutes: 30, authorSubject: 'client-fictif', status: 'submitted', createdAt: '2026-11-02T08:00:00Z' }],
    communications: { sessions: [{ id: 'sb1', kind: 'phone', title: 'Appel B', scheduledAt: soon, status: 'scheduled', ownTimer: { status: 'running' } }], hasMore: false },
    usage: { entries: [], hasMore: false, billingEnabled: false }, integrationLinks: [] };
}

test('the home opens with a dossier switcher: one pill per dossier, the shown one marked, no request', () => {
  const h = harness();
  signedIn(h); h.ui.render();
  const html = h.main();
  assert.match(html, /<nav class="case-switcher" id="case-switcher"/u);
  const pills = html.match(/<button type="button" class="case-pill[^>]*>/gu);
  assert.equal(pills.length, 2, 'one pill per accessible dossier');
  assert.match(pills[0], /is-active/u); assert.match(pills[0], /aria-current="true"/u); assert.match(pills[0], /data-id="case-a"/u);
  assert.doesNotMatch(pills[1], /is-active/u); assert.match(pills[1], /data-action="cockpit-select-case" data-id="case-b"/u);
  assert.match(html, /id="cases-overview"/u, 'two dossiers: the overview panel is there');
  assert.match(html, /chargement…/u, 'the other dossier is not loaded yet, and nothing is invented');
  assert.match(html, /class="overview-row is-active"/u);
  assert.doesNotMatch(html, /style="/u);
  assert.equal(h.requests.length, 0, 'rendering never fetches');
  const one = harness(); signedIn(one); one.ui.state.cases = one.ui.state.cases.slice(0, 1); one.ui.render();
  assert.doesNotMatch(one.main(), /id="cases-overview"/u, 'a single dossier needs no overview');
  assert.match(one.main(), /case-pill is-active/u, 'but still says which dossier is shown');
});

test('loadOverview fetches the other dossiers only, once per minute, and the overview, pills and queue link to them', async () => {
  const h = harness();
  const { cases } = signedIn(h);
  h.handler = async path => { assert.equal(path, '/api/cases/case-b', 'the shown dossier is never reloaded'); return response(otherDetail(cases)); };
  await h.ui.loadOverview();
  assert.equal(h.requests.length, 1);
  await h.ui.loadOverview();
  assert.equal(h.requests.length, 1, 'fresh summaries are reused');
  h.ui.render();
  const html = h.main();
  const pillB = html.match(/<button type="button" class="case-pill" data-action="cockpit-select-case" data-id="case-b".*?<\/button>/su)[0];
  assert.match(pillB, /class="case-pill-count mono"[^>]*>4</u, '1 piece + 1 running timer + 1 meeting within 7 days + 1 time to approve');
  const rowB = html.match(/<li class="overview-row">.*?<\/li>/su)[0];
  assert.match(rowB, /data-action="open-case-view" data-id="case-b" data-section="documents"><strong class="mono">1<\/strong> à vérifier/u);
  assert.match(rowB, /data-section="messages"><strong class="mono">2<\/strong> messages/u);
  assert.match(rowB, /data-section="time"><strong class="mono">30 min<\/strong> temps soumis/u);
  assert.match(rowB, /data-section="communications" data-ref-kind="session" data-ref-id="[^"]+">/u, 'the next meeting is a link too, to the exact row (lot 44)');
  assert.match(html, /File de travail<\/h2><p>Dossier fictif A et 1 autre dossier<\/p>/u);
  const titles = h.ui.workItems().map(item => item.title);
  assert.ok(titles.some(title => title.startsWith('Chronomètre en cours · FICTIF-B')), titles.join(' | '));
  assert.ok(titles.some(title => title.startsWith('1 pièce à vérifier · FICTIF-B')));
  assert.ok(titles.some(title => title.startsWith('1 temps à valider · FICTIF-B')), 'lawyers see time to validate in other dossiers');
  const client = harness(); signedIn(client, { role: 'client' }); client.ui.state.overview = { 'case-b': { summary: h.ui.state.overview['case-b'].summary, at: Date.now() } };
  assert.ok(!client.ui.workItems().some(item => item.title.includes('temps à valider')), 'clients never approve time');
  const demo = harness(true); demo.ui.state.demo = true; signedIn(demo); demo.ui.state.demo = true;
  await demo.ui.loadOverview();
  assert.equal(demo.requests.length, 0, 'the preview never calls the API');
});

test('a figure of another dossier opens that dossier directly in the right section; the shown pill only closes the drawer', async () => {
  const h = harness();
  const { cases } = signedIn(h);
  h.handler = async path => response(path.endsWith('case-b') ? otherDetail(cases) : null);
  h.ui.render();
  h.click({ action: 'open-case-view', id: 'case-b', section: 'documents' });
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.requests.length, 1); assert.equal(h.requests[0].path, '/api/cases/case-b');
  assert.equal(h.ui.state.selectedId, 'case-b'); assert.equal(h.ui.state.view, 'documents');
  assert.ok(h.ui.state.overview['case-b']?.summary, 'the loaded dossier feeds the overview');
  h.click({ action: 'open-case-view', id: 'case-a', section: 'nope' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.requests.length, 1, 'an unknown section is ignored');
  h.click({ action: 'cockpit-select-case', id: 'case-b' });
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(h.requests.length, 1, 'tapping the shown dossier reloads nothing');
});

// Deep links (13 nov 2026) : /#case/<id>/<section> opens one dossier directly, so the lawyer space can link to it.
test('a deep link #case/<id>/<section> opens that dossier and section at start; unknown ids or sections fall back', async () => {
  const cases = [{ id: 'case-a', title: 'A', reference: 'FICTIF-A', role: 'lawyer' }, { id: 'case-b', title: 'B', reference: 'FICTIF-B', role: 'lawyer' }];
  const detail = id => ({ case: cases.find(c => c.id === id), documents: [], messages: [], timeEntries: [], communications: { sessions: [], hasMore: false }, usage: { entries: [], hasMore: false, billingEnabled: false }, integrationLinks: [] });
  const boot = async hash => {
    const h = harness(false, { hash });
    h.handler = async path => {
      if (path === '/api/health') return response({ status: 'ok', loginConfigured: true, lawyerSpace: { url: './avocat', trialDays: 14 } });
      if (path === '/api/me') return response({ user: { active: true, subject: 'avocate-fictive' } });
      if (path === '/api/capabilities') return response({});
      if (path === '/api/integrations') return response({ engine: { ready: false }, providers: [] });
      if (path === '/api/cases') return response({ cases });
      const m = /^\/api\/cases\/(case-[ab])$/u.exec(path); if (m) return response(detail(m[1]));
      throw new Error(`unexpected ${path}`);
    };
    await h.ui.start();
    await new Promise(resolve => setImmediate(resolve));
    return h;
  };
  const deep = await boot('#case/case-b/documents');
  assert.equal(deep.ui.state.selectedId, 'case-b'); assert.equal(deep.ui.state.view, 'documents');
  const home = await boot('#case/case-a/time');
  assert.equal(home.ui.state.selectedId, 'case-a'); assert.equal(home.ui.state.view, 'time');
  const unknown = await boot('#case/case-z/documents');
  assert.equal(unknown.ui.state.selectedId, 'case-a'); assert.equal(unknown.ui.state.view, 'home', 'an unknown dossier changes nothing');
  const badSection = await boot('#case/case-b/nope');
  assert.equal(badSection.ui.state.selectedId, 'case-b'); assert.equal(badSection.ui.state.view, 'home', 'an unknown section opens the dossier home');
  assert.ok(!deep.requests.some(r => r.path.includes('case-z')), 'no request for an id the account cannot see');
});

test('the sign-in screen offers the lawyer sign-up only once the server announces the lawyer space', () => {
  const h = harness();
  h.ui.state.mode = 'signedout';
  h.ui.state.health = { status: 'ok', loginConfigured: true, lawyerSpace: { url: './avocat', trialDays: 14 } };
  h.ui.render();
  assert.match(h.main(), /<p class="login-lawyer">Vous êtes avocat \? <a href="\.\/avocat">Créer mon compte \(14 jours gratuits\)<\/a><\/p>/u);
  h.ui.state.health = { status: 'ok', loginConfigured: true };
  h.ui.render();
  assert.doesNotMatch(h.main(), /login-lawyer/u, 'no link to a page that does not exist yet');
  h.ui.state.health = { status: 'ok', loginConfigured: true, lawyerSpace: { url: 'https://ailleurs.example/x' } };
  h.ui.render();
  assert.doesNotMatch(h.main(), /login-lawyer/u, 'only a local path is linked');
  assert.equal(h.requests.length, 0);
});

// Passage depuis le site public et la demande guidée (18 nov 2026) : /?signup=1 ouvre « Créer mon tableau de bord »
// tout de suite, et le domaine + résumé laissés par /demande (stockage de session) pré-remplissent le premier dossier.
test('/?signup=1 opens the client signup form directly when the server allows it, and stays on the code form otherwise', async () => {
  const boot = async (clientSignup) => {
    const h = harness(false, { search: '?signup=1' });
    h.handler = async path => {
      if (path === '/api/health') return response({ status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup, lawyerSpace: { url: './avocat', trialDays: 14 } });
      if (path === '/api/me') return { status: 401, ok: false, json: async () => ({ code: 'UNAUTHENTICATED', message: 'Session requise.' }) };
      throw new Error(`unexpected ${path}`);
    };
    await h.ui.start();
    await new Promise(resolve => setImmediate(resolve));
    return h;
  };
  const open = await boot(true);
  assert.equal(open.ui.state.loginStep, 'signup');
  assert.match(open.main(), /id="client-signup-form"/u, 'the signup form is the first thing shown');
  assert.match(open.main(), /class="auth-steps"/u, 'the three signup steps are shown so the person knows what comes next');
  assert.match(open.main(), /aria-current="step"><span>1<\/span>Vos coordonnées/u, 'step 1 is the current step on the form');
  assert.equal((open.main().match(/<input /gu) || []).length, 3, 'signup asks only for a name, an email and one checkbox');
  open.ui.state.loginStep = 'signup-code'; open.ui.state.loginEmail = 'personne@example.test'; open.ui.render();
  assert.match(open.main(), /aria-current="step"><span>2<\/span>Le code reçu/u, 'the code screen is step 2');
  assert.match(open.main(), /class="done"><span>1<\/span>/u, 'step 1 is marked done on the code screen');
  assert.match(open.main(), /Pas reçu \? Renvoyer le code/u);
  const closed = await boot(false);
  assert.equal(closed.ui.state.loginStep, 'email');
  assert.doesNotMatch(closed.main(), /client-signup-form/u);
});

test('the first dossier is prefilled with the domain (?domaine=) and summary (#resume=) left by the guided request; the fragment is wiped from the address', async () => {
  const h = harness(false, { search: '?signup=1&domaine=civil', hash: `#resume=${encodeURIComponent('Résumé fictif laissé par la demande guidée.')}` });
  h.handler = async path => {
    if (path === '/api/health') return response({ status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup: true, lawyerSpace: { url: './avocat', trialDays: 14 } });
    if (path === '/api/me') return { status: 401, ok: false, json: async () => ({ code: 'UNAUTHENTICATED', message: 'Session requise.' }) };
    throw new Error(`unexpected ${path}`);
  };
  await h.ui.start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(h.replaced, ['/?signup=1&domaine=civil'], 'the summary never stays in the address bar');
  const kept = JSON.parse(JSON.stringify(h.ui.state.handoff));
  assert.deepEqual({ domain: kept.domain, summary: kept.summary }, { domain: 'civil', summary: 'Résumé fictif laissé par la demande guidée.' });
  assert.deepEqual(kept.fiche, { domain: 'civil', summary: 'Résumé fictif laissé par la demande guidée.' }, 'the old link still becomes a request to keep');
  // Once signed in with an empty account, « Nouveau dossier » comes prefilled.
  signedIn(h, { role: 'client' });
  Object.assign(h.ui.state, { cases: [], detail: null, selectedId: null, capabilities: { caseMatching: { domains: [{ id: 'civil', label: 'Civil et contrats' }, { id: 'family', label: 'Famille et jeunesse' }] } } });
  h.ui.render();
  h.click({ action: 'new-case' });
  const dialog = h.node('dialog-content').innerHTML;
  assert.match(dialog, /<option value="civil" selected>/u, 'the domain of the request is preselected');
  assert.match(dialog, /Résumé fictif laissé par la demande guidée\./u, 'the summary of the request is carried over');
  assert.match(dialog, /sont repris/u, 'the dialog says the request was carried over');
  // A domain outside the catalogue is dropped; an empty hand-off leaves the usual dialog.
  h.ui.state.handoff = { domain: 'inconnu', summary: '' };
  h.click({ action: 'new-case' });
  assert.doesNotMatch(h.node('dialog-content').innerHTML, /sont repris|value="[a-z-]+" selected>/u);
  // Without any hand-off in the address, nothing is read and nothing is rewritten.
  const plain = harness(false, { search: '?signup=1' });
  plain.handler = h.handler; await plain.ui.start(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(plain.ui.state.handoff, null); assert.deepEqual(plain.replaced, []);
});

// Fiche de demande (30 novembre 2026) : toutes les réponses arrivent par #demande=, le nom et le courriel préremplissent
// l'inscription, et rien ne reste dans l'adresse.
test('the full guided request (#demande=) prefills the signup with the name and email, keeps every answer and is wiped from the address', async () => {
  const demande = { domain: 'family', summary: 'Résumé fictif de la demande guidée complète.', name: 'Camille Fictive', email: 'camille@example.test', phone: '514 555-0100', answers: { topic: 'support' }, urgency: 'week', deadline: '2027-01-15', availability: { asap: true } };
  const h = harness(false, { search: '?signup=1&domaine=family', hash: `#demande=${encodeURIComponent(JSON.stringify(demande))}` });
  h.handler = async path => {
    if (path === '/api/health') return response({ status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup: true, lawyerSpace: { url: './avocat', trialDays: 14 } });
    if (path === '/api/me') return { status: 401, ok: false, json: async () => ({ code: 'UNAUTHENTICATED', message: 'Session requise.' }) };
    throw new Error(`unexpected ${path}`);
  };
  await h.ui.start();
  await new Promise(resolve => setImmediate(resolve));
  assert.deepEqual(h.replaced, ['/?signup=1&domaine=family'], 'nothing personal stays in the address bar');
  const kept = JSON.parse(JSON.stringify(h.ui.state.handoff));
  assert.equal(kept.name, 'Camille Fictive');
  assert.equal(kept.fiche.urgency, 'week');
  assert.equal(kept.fiche.answers.topic, 'support');
  assert.equal('email' in kept.fiche || 'name' in kept.fiche, false, 'name and email serve the signup, not the case fiche');
  assert.match(h.main(), /value="Camille Fictive"/u, 'the signup form is prefilled with the name');
  assert.match(h.main(), /value="camille@example\.test"/u, 'and with the email');
  // A broken fragment is ignored without breaking the page.
  const broken = harness(false, { search: '?signup=1', hash: '#demande=%E0%A4%A' });
  broken.handler = h.handler; await broken.ui.start(); await new Promise(resolve => setImmediate(resolve));
  assert.equal(broken.ui.state.handoff, null);
  assert.deepEqual(broken.replaced, ['/?signup=1']);
});

// « Continuer avec Google » (18 nov 2026) : bouton annoncé par le serveur, consentement exigé avant de partir,
// retour ?google=nouveau expliqué puis effacé de l'adresse.
test('the Google button appears only when the server announces it, needs the consent box and explains a refused return', async () => {
  const boot = async (googleSignIn, search = '?signup=1') => {
    const h = harness(false, { search });
    h.handler = async path => {
      if (path === '/api/health') return response({ status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup: true, googleSignIn, lawyerSpace: { url: './avocat', trialDays: 14 } });
      if (path === '/api/me') return { status: 401, ok: false, json: async () => ({ code: 'UNAUTHENTICATED', message: 'Session requise.' }) };
      throw new Error(`unexpected ${path}`);
    };
    await h.ui.start();
    await new Promise(resolve => setImmediate(resolve));
    return h;
  };
  const off = await boot(false);
  assert.doesNotMatch(off.main(), /data-action="google-signin"/u);
  const on = await boot(true);
  assert.match(on.main(), /data-action="google-signin" data-mode="signup"/u);
  assert.match(on.main(), /Continuer avec Google/u);
  assert.equal((on.main().match(/<input /gu) || []).length, 3, 'still only a name, an email and one checkbox');
  on.ui.state.loginStep = 'email'; on.ui.render();
  assert.match(on.main(), /data-action="google-signin" data-mode="login"/u, 'the sign-in screen offers Google too');
  const refused = await boot(true, '?signup=1&google=nouveau');
  assert.match(refused.main(), /Aucun tableau de bord n’est encore lié à ce compte Google/u);
  assert.deepEqual(refused.replaced, ['/?signup=1'], 'the google return code is wiped from the address');
});

// Lot 10 (19 November 2026): end-to-end check — nothing covers the phone menu, nothing follows the person from page to page,
// and a client-only account sees a shorter menu.
test('lot 10: the guide closes when the person changes section, and never covers the phone menu', () => {
  const h = harness();
  signedIn(h, { role: 'client' }); h.ui.render();
  const guide = h.node('cockpit-guide');
  h.click({}, { id: 'guide-avatar' });
  assert.equal(guide.hidden, false, 'opened from the robot button');
  h.ui.navigate('cases');
  assert.equal(guide.hidden, true, 'closed on navigation: it does not follow the person');
  assert.equal(h.node('guide-avatar').hidden, false, 'still reachable from the robot button');
  h.ui.navigate('home');
  assert.equal(guide.hidden, true, 'stays closed until asked again');
  assert.match(styles, /@media \(max-width: 860px\) \{\s*\.sidebar \{ z-index: 45; \}\s*body\.drawer-open \.help-dock \{ visibility: hidden; \}\s*\.guide-panel \{ max-height: 60vh; \}/u);
  assert.match(styles, /body\.signed-out \.tabbar \{ display: none !important; \}/u, 'lot 13: the help dock (robot guide and « Besoin d’aide ? ») stays on the front page');
  assert.match(styles, /body\.signed-out \.secondary-nav, body\.signed-out \.nav-label-tools \{ display: none; \}/u, 'case tools hidden before sign-in');
  assert.match(index, /class="nav-label nav-label-tools"/u);
  assert.match(styles, /\.welcome-card \.button\.subtle \{ color: var\(--ink\); border: 1px solid var\(--line-strong\)/u, '« Découvrir l’aperçu » readable on the light card');
});

test('lot 10: a client-only account does not see Clients, Usages and Suivi du temps in the menu; a lawyer does', () => {
  const nav = () => ['home', 'cases', 'clients', 'usage', 'time', 'settings'].map(view => ({ dataset: { view }, hidden: false, setAttribute() {}, removeAttribute() {}, closest: selector => selector === '.primary-nav' ? {} : null }));
  const client = harness(); client.lists['[data-view]'] = nav();
  signedIn(client, { role: 'client' }); client.ui.render();
  assert.deepEqual(client.lists['[data-view]'].filter(b => b.hidden).map(b => b.dataset.view), ['clients', 'usage', 'time']);
  assert.equal(client.ui.TOUR_STEPS.find(step => step.title === 'La navigation').text, 'Accueil, Dossiers, Pièces, Intégrations et Réglages. Sur téléphone, la barre du bas.');
  const lawyer = harness(); lawyer.lists['[data-view]'] = nav();
  signedIn(lawyer, { role: 'lawyer' }); lawyer.ui.render();
  assert.deepEqual(lawyer.lists['[data-view]'].filter(b => b.hidden), []);
  const signedOut = harness(); signedOut.lists['[data-view]'] = nav();
  signedOut.ui.state.mode = 'signed-out'; signedOut.ui.render();
  assert.deepEqual(signedOut.lists['[data-view]'].filter(b => b.hidden), [], 'nothing hidden before sign-in');
});

test('lot 18 (replaces lot 11): the preview Réglages shows the account-settings service panels, filled by the live module with fictional previews', () => {
  const demo = harness(true); Object.assign(demo.ui.state, { mode: 'demo', demo: true, view: 'settings' }); demo.ui.render();
  const html = demo.main();
  for (const live of ['push', 'notices', 'phone', 'calendar-feed', 'billing', 'membership']) assert.match(html, new RegExp(`data-live="${live}"`, 'u'));
  assert.doesNotMatch(html, /Réglages du compte/u);
  const h = harness(); signedIn(h); h.ui.state.view = 'settings'; h.ui.render();
  for (const live of ['notices', 'phone', 'calendar-feed', 'billing', 'membership']) assert.match(h.main(), new RegExp(`data-live="${live}"`, 'u'));
});

// Lot 13 (30 nov 2026) : page d'accueil complète. Le propriétaire veut y voir tout ce que la plateforme offre :
// logo, mentions, robot guide et pop-up, captures, choix de langue FR/EN, fonctions, intégrations, applications,
// forfaits, avocats. Rien d'inventé : pas de chiffres d'usage, pas d'avis, pas de nom d'avocat. Le parcours de
// connexion et d'inscription (lot 12 et avant) ne change pas.
const FRONT_HEALTH = { connectors: { zoom: true, microsoft365: true, clio: true, quickbooks: true }, status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup: true, googleSignIn: true, lawyerSpace: { url: './avocat', trialDays: 14 } };
test('lot 13: the signed-out front page shows the logo, the promise, the sign-in card, screenshots, the guide, every feature group, integrations, apps, plans, the firms band, a FAQ and a footer', () => {
  const h = harness();
  h.ui.state.mode = 'signedout'; h.ui.state.health = { ...FRONT_HEALTH };
  h.ui.render();
  const html = h.main();
  assert.match(html, /^<div class="front" lang="fr"><header class="front-nav"[^>]*><a class="front-logo" href="\/" aria-label="BesoinAvocat"><img src="\/brand\/besoinavocat-logo\.png" width="190" height="34" alt="BesoinAvocat"><\/a>/u, 'the real wordmark opens the page');
  assert.match(html, /<nav class="front-links"[^>]*><a href="#fonctionnalites">Fonctionnalités<\/a><a href="#fonctionnement">Comment ça marche<\/a><a href="#avocats">Avocats et cabinets<\/a><a href="#forfaits-accueil">Forfaits<\/a><\/nav>/u);
  assert.match(html, /data-action="front-lang" data-lang="fr" aria-pressed="true"[^>]*>FR<\/button><button[^>]*data-action="front-lang" data-lang="en" aria-pressed="false"[^>]*>EN<\/button>/u, 'FR/EN switch');
  assert.match(html, /data-action="front-login">Se connecter<\/button>/u);
  assert.match(html, /<section class="front-hero" id="accueil"><div class="front-copy"><span class="front-label">[^<]+<\/span><h1>Votre dossier,<br>prêt pour votre avocat\.<\/h1>/u, 'the D-049 promise stays');
  assert.match(html, /data-action="login-mode" data-mode="signup"[^>]*>Créer mon dossier /u, 'primary action opens the signup form');
  assert.match(html, /<a class="button subtle" href="\?demo=1">Voir la démonstration /u);
  assert.match(html, /<section class="panel login-card" aria-labelledby="login-title"><h2 id="login-title">Se connecter<\/h2>/u);
  assert.match(html, /id="email-code-request-form"/u, 'the email-code form is unchanged');
  assert.match(html, /data-action="google-signin" data-mode="login"/u, 'Google sign-in unchanged');
  assert.match(html, /<p class="login-lawyer">Vous êtes avocat \? <a href="\.\/avocat">Créer mon compte \(14 jours gratuits\)<\/a><\/p>/u, 'the lawyer link under the form stays');
  assert.match(html, /<img src="\/screenshots\/wide-accueil\.png" width="1440" height="900" alt="[^"]+">/u, 'a real screenshot of the cockpit');
  assert.match(html, /<img src="\/screenshots\/narrow-accueil\.png" width="1082" height="2402" alt="[^"]+" loading="lazy">/u, 'a real phone screenshot');
  assert.match(html, /<section class="front-guide" id="guide-accueil"[^>]*><div class="front-guide-robot"><svg class="guide-robot large"/u, 'the robot guide is on the page');
  assert.match(html, new RegExp(`<p class="front-guide-quote">${h.ui.GUIDE_TEXT.replace(/[.*+?^${}()|[\]\\]/gu, '\\$&')}</p>`, 'u'), 'the exact guide quote');
  assert.match(html, /data-action="guide-open">Ouvrir le guide /u);
  assert.match(html, /<section class="front-features" id="fonctionnalites"/u);
  assert.match(html, /<h3 class="front-group-title">Pour la personne qui prépare son dossier<\/h3><ul class="front-grid">(<li class="front-card">.*?<\/li>){8}<\/ul>/su, 'eight client features');
  assert.match(html, /<h3 class="front-group-title">Pour l’avocat et le cabinet<\/h3><ul class="front-grid">(<li class="front-card">.*?<\/li>){5}<\/ul>/su, 'five lawyer features: the Équipe card waits for the public number');
  for (const feature of ['Dossier par domaine de droit', 'Pièces avec leur provenance', 'Outils de travail intégrés', 'Recherche qui cite ses sources', 'Salle vidéo du dossier', 'Paquet pour le tribunal', 'Dossiers prêts à accepter', 'Journal scellé et actes PDF']) assert.match(html, new RegExp(`<strong>${feature}</strong>`, 'u'));
  // Lot 108 : rien « en activation », « à venir » ni « en examen » sur l'accueil; seul ce qui marche est montré.
  assert.doesNotMatch(html, /front-state (key|soon)|En activation|À venir|en examen|front-legend|Groupe Équipe et appels/u);
  assert.match(html, /<section class="front-integrations" id="integrations-accueil"/u);
  // 30 novembre : Google Agenda, Zoom, Outlook et Clio ont leur accès développeur sur le serveur; chaque avocat connecte son compte.
  // Zoom : connexion réelle vérifiée en production le 30 nov.; Google Agenda attend la vérification Google (écran « app non vérifiée »).
  for (const name of ['Outlook · Microsoft 365', 'Clio Manage', 'QuickBooks Online', 'Zoom']) assert.match(html, new RegExp(`<strong>${name}</strong><span class="front-state live">En ligne</span>`, 'u'), `${name} is live`);
  for (const name of ['Stripe', 'Zoom', 'Outlook · Microsoft 365', 'Clio Manage', 'QuickBooks Online', 'Lexius']) assert.match(html, new RegExp(`<strong>${name}</strong>`, 'u'), name);
  assert.match(html, /<strong>Stripe<\/strong><span class="front-state live">En ligne<\/span>/u);
  for (const name of ['Google Agenda', 'DocuSign', 'CanLII', 'Téléphonie MIMT', 'Notarius', 'Google Play', 'Amazon Appstore', 'Microsoft Store', 'Apps natives v2']) assert.doesNotMatch(html, new RegExp(`<strong>${name}</strong>`, 'u'), `${name} is hidden until it works`);
  // Lot 14 : real screens of the portal on the feature cards, monogram tiles for integrations and apps, one line of text each.
  for (const shot of ['dossiers', 'pieces', 'outils', 'recherche', 'echanges', 'avocat', 'temps', 'annuaire']) assert.match(html, new RegExp(`<li class="front-card"><img class="front-card-shot" src="/screenshots/front/${shot}\\.png" width="1440" height="900" alt="" loading="lazy">`, 'u'), shot);
  assert.equal((html.match(/<span class="front-card-art (live|key|soon)">/gu) || []).length, 5, 'five cards without a demo screen get an illustrated tile');
  assert.match(html, /<li class="front-logo"><span class="front-mono violet" aria-hidden="true">S<\/span><div><div class="front-logo-head"><strong>Stripe<\/strong>/u);
  for (const shot of ['dossiers', 'pieces', 'outils', 'recherche', 'echanges', 'avocat', 'temps', 'annuaire', 'equipe']) assert.ok(existsSync(new URL(`../public/screenshots/front/${shot}.png`, import.meta.url)), `${shot}.png is shipped`);
  assert.match(html, /<section class="front-apps" id="applications"/u);
  assert.match(html, /<section class="front-steps" id="fonctionnement" aria-label="Comment ça marche">.*<ol class="front-step-grid">(<li class="front-step"><div class="front-step-shot"><img class="front-card-shot" src="\/screenshots\/front\/(inscription|pieces|avocat)\.png"[^>]*><span class="front-step-number">0[123]<\/span><\/div><div class="front-card-body"><h3>[^<]+<\/h3><p>[^<]+<\/p><\/div><\/li>){3}<\/ol><\/section>/su, 'lot 15: the three steps are illustrated cards with a real screen each');
  assert.ok(existsSync(new URL('../public/screenshots/front/inscription.png', import.meta.url)), 'lot 15: the signup screen used by step 1 is shipped');
  assert.match(html, /<h3 class="front-group-title">Pour l’avocat et le cabinet<\/h3><ul class="front-grid">/u, 'lot 15: the six lawyer cards sit on three columns');
  assert.match(html, /<section class="front-plans" id="forfaits-accueil"/u);
  assert.match(html, /<section class="front-firms" id="avocats">.*<a class="button light" href="\.\/avocat">Espace avocat · 14 jours gratuits /su, 'the firms band links to the lawyer space the server announced');
  assert.match(html, /<section class="front-faq" id="faq"[^>]*><h2 id="front-faq-title">Questions fréquentes<\/h2><dl>(<div><dt>[^<]+<\/dt><dd>[^<]+<\/dd><\/div>){4}<\/dl><\/section>/u);
  assert.match(html, /composez le 911/u, 'the demande.html wording about immediate danger');
  assert.match(html, /<footer class="front-footer">.*<a href="\/aide">Centre d’aide<\/a><a href="\/forfaits">Forfaits<\/a><a href="\/avocats">Annuaire des cabinets<\/a><a href="\/avocat">Espace avocat<\/a><a href="\/demande">Demande guidée<\/a><a href="\/conditions">Conditions<\/a><a href="\/confidentialite">Confidentialité<\/a><a href="\/suppression-compte">Supprimer mon compte<\/a><\/nav>/su);
  assert.match(html, /<p class="front-legal">BesoinAvocat est un outil de préparation, pas un cabinet d’avocats ni un service de conseils juridiques\. Aucune garantie qu’un avocat accepte un dossier ni dans quel délai\./u);
  assert.doesNotMatch(html, /feature-grid|welcome-card|login-symbol|class="eyebrow"|class="intro"/u, 'the old welcome card and feature tiles are gone');
  assert.doesNotMatch(html, /\d+ avocats|\d+ cabinets|\d+ clients|\d+ dossiers (?:prêts|acceptés|traités)|★|étoiles|témoignage|Me [A-Z]/u, 'nothing invented: no counts, no stars, no testimonials, no lawyer names');
  assert.doesNotMatch(html, /TAKATAK|Takatak/u, 'the owner brand stays out of the client-facing page (brand separation)');
  assert.doesNotMatch(html, /style="/u, 'no inline styles (CSP)');
  assert.equal(h.requests.length, 0);
});

test('lot 13: the front page prices repeat platform/lib/pricing.mjs (D-046), and the plugin module price too', () => {
  const h = harness();
  h.ui.state.mode = 'signedout'; h.ui.state.health = { ...FRONT_HEALTH }; h.ui.render();
  const html = h.main();
  const dollars = cents => `${(cents / 100).toLocaleString('fr-CA', { maximumFractionDigits: 0 }).replace(/\u00a0|\u202f/gu, ' ')} \\$`;
  assert.match(html, /<li class="front-plan"><strong>Découverte<\/strong><span class="front-price">0 \$<\/span>/u);
  assert.match(html, new RegExp(`<li class="front-plan featured"><strong>${CLIENT_PLANS.member.label}</strong><span class="front-price">${dollars(CLIENT_PLANS.member.prices.year)} / an</span><small>ou ${dollars(CLIENT_PLANS.member.prices.month)} par mois</small>`, 'u'));
  assert.match(html, new RegExp(`<li class="front-plan"><strong>${CLIENT_PLANS.premium.label}</strong><span class="front-price">${dollars(CLIENT_PLANS.premium.prices.year)} / an</span><small>ou ${dollars(CLIENT_PLANS.premium.prices.month)} par mois</small>`, 'u'));
  const yearly = LAWYER_ACCESS.plans.find(p => p.interval === 'year'), monthly = LAWYER_ACCESS.plans.find(p => p.interval === 'month');
  assert.match(html, new RegExp(`<li class="front-plan lawyer"><strong>Avocats et cabinets</strong><span class="front-price small">${LAWYER_ACCESS.trialDays} jours gratuits avec carte, puis ${dollars(yearly.amount)} par année ou ${dollars(monthly.amount)} par mois\\.</span>`, 'u'));
  assert.match(html, new RegExp(`Un module d’intégration coûte ${dollars(PLUGIN_ACTIVATION.prices.once)} une fois`, 'u'));
  assert.match(html, /taxes en sus/u);
  assert.match(html, /<a href="\/forfaits">Voir tous les forfaits /u);
});

test('lot 13: the EN switch translates the page around the French form; the guide and the help button work before sign-in; the welcome pop-up is armed once on desktop only', () => {
  const h = harness();
  h.ui.state.mode = 'signedout'; h.ui.state.health = { ...FRONT_HEALTH };
  // Desktop (innerWidth 1440 in the harness, but matchMedia is absent): no pop-up is armed without matchMedia.
  h.ui.render();
  assert.equal(h.ui.guideMemory.autoShown, false, 'without a desktop viewport the guide never opens by itself');
  assert.equal(h.node('help-dock').hidden, false, 'the robot button and « Besoin d’aide ? » are shown before sign-in');
  assert.equal(h.node('guide-avatar').hidden, false);
  h.click({}, { id: 'guide-avatar' });
  const guide = h.node('cockpit-guide');
  assert.equal(guide.hidden, false); assert.equal(h.ui.guideMemory.open, true);
  assert.match(guide.innerHTML, /<p class="guide-quote">/u);
  assert.match(guide.innerHTML, /data-action="login-mode" data-mode="signup"[^>]*>.*Créer mon dossier/su, 'the guide leads to the signup form');
  assert.match(guide.innerHTML, /<a class="guide-action" href="\?demo=1">/u);
  assert.match(guide.innerHTML, /<a class="guide-action" href="\.\/avocat">/u);
  assert.doesNotMatch(guide.innerHTML, /Assistant IA|mimt|MIMT/u, 'no AI promise and no telephony before sign-in');
  h.click({ action: 'guide-close' });
  assert.equal(guide.hidden, true);
  h.click({}, { id: 'help-fab' });
  const menu = h.node('help-menu');
  assert.equal(menu.hidden, false);
  assert.match(menu.innerHTML, /data-action="guide-open"/u); assert.match(menu.innerHTML, /<a class="help-item" href="\/aide">/u); assert.match(menu.innerHTML, /data-action="front-login"/u);
  assert.doesNotMatch(menu.innerHTML, /Téléphonie MIMT|call-lawyer|data-view="equipe"/u, 'signed-in actions are not offered');
  h.click({ action: 'front-login' });
  assert.equal(menu.hidden, true);
  // EN
  h.click({ action: 'front-lang', lang: 'en' });
  assert.equal(h.ui.state.frontLang, 'en');
  const en = h.main();
  assert.match(en, /^<div class="front" lang="en">/u);
  assert.match(en, /<h1>Your case file,<br>ready for your lawyer\.<\/h1>/u);
  assert.match(en, /data-action="front-lang" data-lang="en" aria-pressed="true"/u);
  assert.match(en, /<h2 id="login-title">Sign in<\/h2>/u);
  assert.match(en, /id="email-code-request-form"/u, 'same form, same ids');
  // 8 décembre 2026 : le formulaire de connexion lui-même est traduit (parcours essentiel); plus d'avis « en français ».
  assert.match(en, /<label for="login-email">Your email address<\/label>/u);
  assert.match(en, />Send me a code by email /u);
  assert.doesNotMatch(en, /front-form-note|The sign-in form is in French/u);
  assert.match(en, /<span class="front-state live">Live<\/span>/u);
  assert.match(en, /<strong>Lawyers and firms<\/strong><span class="front-price small">14 free days with a card, then \$3,600 per year or \$450 per month\.<\/span>/u);
  assert.match(en, /<p class="front-legal">BesoinAvocat is a preparation tool, not a law firm nor a legal advice service\./u);
  h.click({ action: 'front-lang', lang: 'de' });
  assert.equal(h.ui.state.frontLang, 'en', 'unknown languages are ignored');
  h.click({ action: 'front-lang', lang: 'fr' });
  assert.match(h.main(), /^<div class="front" lang="fr">/u);
  // Server announces no signup and no lawyer space: the page adapts.
  h.ui.state.health = { status: 'ok', loginConfigured: true, emailCodeConfigured: true, clientSignup: false };
  h.ui.render();
  assert.doesNotMatch(h.main(), /data-mode="signup"|href="\.\/avocat"|Gratuit pour commencer/u, 'no signup button, no lawyer-space button, no « free » claim when the server does not announce them (the footer keeps its fixed /avocat link)');
  assert.match(h.main(), /<a class="button light" href="\?demo=1">Voir la démonstration /u, 'the demo link becomes the main action');
  h.ui.state.health = { ...FRONT_HEALTH }; h.ui.state.loginStep = 'signup'; h.ui.render();
  assert.match(h.main(), /<h2 id="login-title">Créer mon compte<\/h2>/u);
  assert.match(h.main(), /id="client-signup-form"/u);
  // Once signed in, the dashboard guide and menu come back.
  signedIn(h); h.ui.render();
  h.click({}, { id: 'help-fab' });
  assert.match(h.node('help-menu').innerHTML, /Appeler · Téléphonie MIMT/u);
  assert.match(styles, /body\.signed-out \.sidebar, body\.signed-out \.scrim \{ display: none !important; \}/u, 'no application menu before sign-in');
  assert.match(styles, /body\.signed-out \.menu-button, body\.signed-out \.cockpit-search, body\.signed-out \.ia-badge, body\.signed-out \.status-lights, body\.signed-out \.user-chip, body\.signed-out #help-button \{ display: none !important; \}/u);
  assert.match(styles, /body\.signed-out \.topbar, body\.signed-out \.page-footer \{ display: none !important; \}/u, 'the page brings its own navigation bar and footer');
  assert.match(styles, /\.front-copy h1 \{ font-family: Inter/u);
  assert.equal(h.requests.length, 0);
});

test('lot 19: the dossier has a Chronologie tab; the view reads /api/cases/{id}/timeline once, groups by day, filters by type and links to the right section', async () => {
  const h = harness(); signedIn(h);
  assert.match(h.ui.workspaceView(), /class="ws-tab" data-view="timeline"/u, 'the tab sits in the dossier');
  const timeline = { total: 3, counts: { dossier: 1, piece: 1, echeance: 1 }, role: 'lawyer', events: [
    { type: 'echeance', typeLabel: 'Échéance', at: '2027-02-03T09:30:00', title: 'Audience : Audience', detail: 'à venir', by: 'lawyer', tone: 'warning' },
    { type: 'piece', typeLabel: 'Pièce', at: '2026-10-29T10:00:00Z', title: 'Pièce versée : bail-fictif.pdf', detail: 'À vérifier', by: 'alice', tone: 'warning', ref: { kind: 'document', id: 'doc-bail' } },
    { type: 'dossier', typeLabel: 'Dossier', at: '2026-10-28T10:00:00Z', title: 'Dossier ouvert', detail: 'FICTIF-A', by: 'alice', tone: 'neutral' }] };
  h.handler = async path => { assert.equal(path, '/api/cases/case-a/timeline'); return response(timeline); };
  h.ui.navigate('timeline');
  assert.match(h.main(), /Lecture de la chronologie/u);
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  const html = h.main();
  assert.equal(h.requests.filter(r => r.path.endsWith('/timeline')).length, 1);
  assert.match(html, /3 événements/u);
  assert.match(html, /class="timeline-day"><h3>3 févr\. 2027<\/h3>/u);
  assert.match(html, /data-action="timeline-filter" data-type="echeance" aria-pressed="false">Échéances<span class="mono">1<\/span>/u);
  assert.match(html, /data-action="timeline-open" data-view="documents" data-ref-kind="document" data-ref-id="[^"]+">Ouvrir Pièces et sources</u, "lot 41: the link carries the event reference");
  assert.doesNotMatch(html, /data-action="timeline-open" data-view="home"/u, 'the dossier line has no link to itself');
  assert.match(html, /data-live-action="generate" data-kind="timeline"/u, 'lot 20: a lawyer can file the chronology as a PDF');
  assert.doesNotMatch(html, /style="/u);
  h.click({ action: 'timeline-filter', type: 'piece' });
  const filtered = h.main();
  assert.match(filtered, /filtre : Pièces/u); assert.match(filtered, /bail-fictif\.pdf/u); assert.doesNotMatch(filtered, /Dossier ouvert/u);
  h.click({ action: 'timeline-filter', type: 'piece' });
  assert.match(h.main(), /Dossier ouvert/u, 'clicking the chip again removes the filter');
  assert.equal(h.requests.filter(r => r.path.endsWith('/timeline')).length, 1, 'rendering again does not reload');
  h.click({ action: 'timeline-open', view: 'documents' });
  assert.equal(h.ui.state.view, 'documents');

  const demo = harness(true); await demo.ui.start();
  demo.handler = async () => { throw new Error('the preview calls no service'); };
  demo.ui.navigate('timeline');
  const preview = demo.main();
  assert.match(preview, /Dossier ouvert/u); assert.match(preview, /Pièce versée/u); assert.match(preview, /data-type="message"/u);
  assert.doesNotMatch(preview, /data-live-action="generate"/u, 'the preview files nothing');
});

test('lot 21: dossier rows and cards show the news count others added; opening the dossier clears it locally', async () => {
  const h = harness(); const { cases } = signedIn(h);
  cases[1].unread = { documents: 2, messages: 1, total: 3 };
  let html = h.ui.workspaceView();
  assert.match(html, /data-id="case-b"[^>]*>(?:(?!<\/button>).)*class="ws-case-new mono" title="3 nouveautés : 2 pièces, 1 échange" aria-label="3 nouveautés : 2 pièces, 1 échange">3<\/span>/su);
  assert.doesNotMatch(html, /data-id="case-a"[^>]*>(?:(?!<\/button>).)*ws-case-new/su, 'no badge without news');
  h.ui.state.view = 'cases'; h.ui.render();
  html = h.main();
  assert.match(html, /<span class="badge wine case-new" title="3 nouveautés : 2 pièces, 1 échange">3 nouveautés : 2 pièces, 1 échange<\/span>/u);
  assert.doesNotMatch(html, /style="/u);
  h.handler = async path => response({ ...h.ui.state.detail, case: cases[1] });
  await h.ui.loadCase('case-b', 'home');
  assert.equal(JSON.stringify(cases[1].unread), JSON.stringify({ documents: 0, messages: 0, total: 0 }), 'opened: nothing new any more (object made in the app realm, hence the JSON compare)');
  assert.doesNotMatch(h.ui.workspaceView(), /ws-case-new/u);
});

test('lot 21b: the Chronologie is reachable from the case tools menu (phones have no dossier tab bar)', () => {
  assert.match(index, /<nav class="primary-nav secondary-nav" aria-label="Outils du dossier">\s*<button type="button" data-view="timeline" title="Chronologie du dossier"><span class="nav-icon" data-icon="list"><\/span><span class="nav-text">Chronologie<\/span><\/button>/u);
});

test('lot 22: the home overview lists the news of each dossier first, with a jump to the right section', () => {
  const h = harness(); const { cases } = signedIn(h);
  cases[1].unread = { documents: 0, messages: 2, total: 2 };
  h.ui.state.overview = { 'case-b': { summary: { toVerify: 0, messages: 2, submitted: 0, next: null, running: 0, toApprove: 0 }, at: Date.now() } };
  h.ui.render();
  assert.match(h.main(), /<button type="button" class="overview-figure overview-new" data-action="open-case-view" data-id="case-b" data-section="messages" title="2 nouveautés : 2 échanges"><strong class="mono">2<\/strong> nouveautés<\/button>/u);
  assert.doesNotMatch(h.main(), /data-id="case-a" data-section="[a-z]+" title="[^"]*nouveaut/u);
  assert.match(h.main(), /<h2 id="cases-overview-title">Vue d’ensemble<\/h2>(?:(?!<ul).)*<span class="badge wine" title="[^"]+">2 nouveautés<\/span><span class="badge outline mono">2<\/span>/su, 'the heading totals the news of all dossiers');
});

test('lot 23: the work queue lists the pieces a client provided (to check) and the week’s deadlines, once live.js has them', () => {
  const h = harness(); signedIn(h);
  const extras = { requests: { canRequest: true, requests: [
    { id: 'r1', title: 'Relevé bancaire', status: 'provided', documentName: 'releve-fictif.pdf' },
    { id: 'r2', title: 'Bail', status: 'requested' }] },
    deadlines: [{ id: 'd1', title: 'Audience', dueDate: '2026-12-03', dueTime: '09:30', caseId: 'case-b', caseTitle: 'Dossier fictif B', daysLeft: 3, overdue: false },
      { id: 'd2', title: 'Dépôt de la défense', dueDate: '2026-11-28', dueTime: null, caseId: 'case-a', caseTitle: 'Dossier fictif A', daysLeft: -2, overdue: true }] };
  h.context.window.BALive = { afterRender() {}, workExtras: () => extras };
  h.ui.render();
  const rows = (h.main().match(/<ol class="queue-list">.*?<\/ol>/su) || [''])[0].replace(/<svg.*?<\/svg>/gu, '');
  assert.ok(rows.includes('<strong>Pièce fournie à vérifier : Relevé bancaire</strong><small>Pièce jointe : releve-fictif.pdf</small></span><button type="button" class="button secondary small" data-view="documents" data-ref-kind="request" data-ref-id="r1">Vérifier</button>'), rows);
  assert.ok(!rows.includes('Pièce fournie à vérifier : Bail'), 'a piece still requested is the client’s job, not the lawyer’s');
  assert.ok(rows.includes('<strong>Échéance : Audience</strong><small>2026-12-03 à 09:30 · Dossier fictif B</small></span><button type="button" class="button secondary small" data-action="open-case-view" data-id="case-b" data-section="communications" data-ref-kind="deadline" data-ref-id="d1">Voir</button>'), rows);
  assert.ok(rows.includes('<strong>Échéance : Dépôt de la défense</strong><small>2026-11-28 · Dossier fictif A · dépassée</small></span><button type="button" class="button small" data-action="open-case-view" data-id="case-a"'), 'an overdue deadline gets the primary button');
  h.context.window.BALive = { afterRender() {}, workExtras: () => ({ requests: null, deadlines: null }) };
  h.ui.render();
  assert.doesNotMatch(h.main(), /Échéance : Audience|Pièce fournie/u, 'nothing is shown before the server answered');
});

test('lot 25: messages, time, usage and the timeline name people from detail.people (account name, else role), never a bare identifier', async () => {
  const h = harness(); const { detail } = signedIn(h);
  detail.people = { 'client-fictif': { role: 'client', name: 'Jeanne Fictive' }, 'avocat-fictif': { role: 'lawyer', name: null } };
  h.ui.state.view = 'messages'; h.ui.render();
  let html = h.main();
  assert.ok(html.includes('Jeanne Fictive'), 'messages show the account name');
  assert.ok(!html.includes('client-fictif'), 'the identifier never shows');
  h.ui.state.view = 'time'; h.ui.render();
  html = h.main();
  assert.ok(html.includes('Jeanne Fictive'), 'time entries show the account name');
  assert.ok(!html.includes('client-fictif'));
  detail.messages.push({ id: 'm2', authorSubject: 'avocat-fictif', body: 'Mot de l’avocat', createdAt: '2026-10-30T10:00:00Z' });
  h.ui.state.view = 'messages'; h.ui.render();
  html = h.main();
  assert.ok(html.includes('Votre avocat'), 'no account name: the role is used');
  assert.ok(!html.includes('avocat-fictif'));
  assert.equal(h.ui.personName(h.ui.state.user.subject), 'vous');
  assert.equal(h.ui.personName('inconnu'), 'inconnu', 'unknown subject falls back to the identifier');
  assert.equal(h.ui.personName(null), 'auteur non précisé');
});

test('lot 25b: message avatars use the person’s initials when an account name exists (VO for oneself, ÉC otherwise)', () => {
  const h = harness(); const { detail } = signedIn(h);
  detail.people = { 'client-fictif': { role: 'client', name: 'Me Jeanne Tremblay' } };
  detail.messages.push({ id: 'm2', authorSubject: 'inconnu-fictif', body: 'Sans compte', createdAt: '2026-10-30T10:00:00Z' }, { id: 'm3', authorSubject: h.ui.state.user.subject, body: 'De moi', createdAt: '2026-10-30T11:00:00Z' });
  h.ui.state.view = 'messages'; h.ui.render();
  const html = h.main();
  assert.ok(html.includes('<span class="avatar" aria-hidden="true">JT</span>'), 'initials skip the honorific Me');
  assert.ok(html.includes('<span class="avatar" aria-hidden="true">ÉC</span>'), 'no account name: generic avatar');
  assert.ok(html.includes('<span class="avatar" aria-hidden="true">VO</span>'), 'own message');
});

test('lot 26: the dossier head lists its people (you first, then lawyer, then client) with initials and role; never real people in demo', () => {
  const h = harness(); const { detail } = signedIn(h);
  detail.people = { 'client-fictif': { role: 'client', name: 'Jeanne Tremblay' }, [h.ui.state.user.subject]: { role: 'lawyer', name: null }, 'avocat-2': { role: 'lawyer', name: 'Me Paul Essai' } };
  const html = h.ui.workspaceView();
  const list = html.match(/<ul class="ws-people"[^]*?<\/ul>/u)?.[0];
  assert.ok(list, 'the chips exist');
  const names = [...list.matchAll(/<strong>([^<]+)<\/strong><small>([^<]+)<\/small>/gu)].map(m => `${m[1]} (${m[2]})`);
  assert.equal(JSON.stringify(names), JSON.stringify(['Vous (avocat)', 'Me Paul Essai (avocat)', 'Jeanne Tremblay (personne cliente)']));
  assert.ok(list.includes('>PE</span>') && list.includes('>JT</span>') && list.includes('>VO</span>'));
  assert.ok(!html.includes('style="'));
});

test('lot 30: dossier rows and cards show the client’s name to the lawyer; the client sees her role as before', () => {
  const h = harness(); const { cases } = signedIn(h);
  cases[0].client = { subject: 'client-fictif', name: 'Jeanne Tremblay' };
  cases[1].client = { subject: 'client-2', name: null };
  let html = h.ui.workspaceView();
  assert.ok(html.includes('FICTIF-A · Jeanne Tremblay</small>'), 'row: client name instead of the access label');
  assert.ok(html.includes('FICTIF-B · Avocat</small>'), 'no account name: role as before');
  h.ui.state.view = 'cases'; h.ui.render();
  html = h.main();
  assert.ok(html.includes('<p>Jeanne Tremblay · Créé le '), 'card: client before the creation date');
  assert.ok(html.includes('data-case-filter="dossier fictif a fictif-a jeanne tremblay"'), 'the local filter finds the client');
  cases[0].role = 'client';
  assert.ok(!h.ui.workspaceView().includes('Jeanne Tremblay'), 'a client never sees this line');
});

test('lot 32: the work queue names who submitted the time or usage to validate; the preview shows fictive people chips', async () => {
  const h = harness(); const { detail } = signedIn(h);
  detail.people = { 'client-fictif': { role: 'client', name: 'Jeanne Tremblay' } };
  const items = h.ui.workItems();
  const time = items.find(i => i.title.startsWith('Temps à valider'));
  assert.equal(time.sub, '45 min · par Jeanne Tremblay');
  const demo = harness(true); demo.ui.state.demo = true;
  await demo.ui.start();
  const chips = demo.ui.workspaceView().match(/<ul class="ws-people"[^]*?<\/ul>/u)?.[0];
  assert.ok(chips, 'the preview shows the people chips too');
  assert.ok(chips.includes('Personne cliente — fictive') && chips.includes('Professionnel — fictif'), 'with fictive labels only');
});

test('lot 36: at phone width the contact card rows wrap and callouts never exceed their panel', () => {
  assert.match(styles, /\.contact-row \{ flex-wrap: wrap; \}/u);
  assert.match(styles, /\.contact-row > span\.tile-actions \{ display: flex; \}/u);
  assert.match(styles, /\.callout \{ min-width: 0; max-width: 100%; \}/u);
  assert.match(styles, /\.callout p, \.callout strong \{ min-width: 0; overflow-wrap: anywhere; \}/u);
});

test('lot 41: « Ouvrir » from the timeline carries the event reference and reveals the exact row in the target view', async () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const live = readFileSync(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(app, /data-action="timeline-open" data-view="\$\{TIMELINE_VIEW\[e\.type\]\}"\$\{e\.ref\?\.kind && e\.ref\?\.id \? ` data-ref-kind=/u);
  assert.match(app, /state\.revealRef = refKind && refId \? \{ kind: refKind, id: refId \} : null;/u, 'set before the generic data-view navigation, which returns early');
  assert.match(app, /if \(state\.revealRef\?\.kind === 'document'\) \{ state\.documentCategory = ''; state\.onlyUnresolved = false; \}/u, 'a filtered-out document is shown again');
  assert.match(app, /if \(state\.revealRef\) revealPending\(\);/u, 'render triggers the reveal');
  assert.match(app, /document\.querySelector\(`\[data-ref="\$\{ref\.kind\}:\$\{ref\.id\}"\]`\) \|\| document\.getElementById\(`\$\{ref\.kind\}-\$\{ref\.id\}`\)/u);
  assert.match(app, /if \(attempt < 12\) setTimeout\(\(\) => revealPending\(attempt \+ 1\), 250\)/u, 'waits for live panels');
  for (const ref of ['data-ref="document:${id}"', 'data-ref="document:${esc(doc.id)}"', 'data-ref="message:${esc(message.id)}"', 'data-ref="time:${esc(entry.id)}"', 'data-ref="session:${esc(item.id)}"']) assert.ok(await app.includes(ref), ref);
  assert.ok(live.includes('id="request-${esc(r.id)}"') && live.includes('class="live-card live-deadline" id="deadline-${esc(d.id)}"'), 'live panels expose request and deadline ids');
  assert.match(app, /if \(target\.classList\.contains\('is-revealed'\)\) return;/u, 'a re-render during the three seconds re-applies the mark without scrolling again');
  assert.match(styles, /\.is-revealed \{ outline: 2px solid var\(--wine\)/u);
  assert.match(styles, /@media \(prefers-reduced-motion: reduce\) \{ \.is-revealed \{ animation: none; \} \}/u);
});

test('lot 42: the work queue and the client next step carry the reference of the row they point to', async () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const live = readFileSync(new URL('../public/live.js', import.meta.url), 'utf8');
  for (const ref of ['data-view="communications" data-ref-kind="session" data-ref-id="${esc(item.id)}">Voir<', 'data-view="communications" data-ref-kind="session" data-ref-id="${esc(item.id)}">Ouvrir<', 'data-view="time" data-ref-kind="time" data-ref-id="${esc(entry.id)}">Valider<', 'data-view="usage" data-ref-kind="usage" data-ref-id="${esc(entry.id)}">Valider<', 'data-view="documents" data-ref-kind="request" data-ref-id="${esc(r.id)}">Vérifier<', 'data-section="communications" data-ref-kind="deadline" data-ref-id="${esc(d.id)}">Voir<', '<tr data-ref="usage:${esc(entry.id)}">']) assert.ok(await app.includes(ref), ref);
  assert.match(app, /if \(action === 'open-case-view'[^\n]*state\.revealRef = button\.dataset\.refKind && button\.dataset\.refId \? \{ kind: button\.dataset\.refKind, id: button\.dataset\.refId \} : null; void loadCase\(/u, 'a deadline of another dossier is revealed after that dossier loads');
  for (const ref of ['data-view="communications" data-ref-kind="deadline" data-ref-id="${esc(soon.id)}">Voir les échéances<', 'data-view="communications" data-ref-kind="session" data-ref-id="${esc(next.id)}">Voir le rendez-vous<']) assert.ok(live.includes(ref), ref);
});

test('lot 44: calls, video rooms, signatures and the overview next meeting can be revealed too', async () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const live = readFileSync(new URL('../public/live.js', import.meta.url), 'utf8');
  for (const ref of ['<tr data-ref="call:${esc(c.id)}">', '<li data-ref="video:${esc(r.id)}">', '<div class="live-card" id="signature-${esc(e.id)}">']) assert.ok(live.includes(ref), ref);
  for (const ref of ['data-section="communications" data-ref-kind="session" data-ref-id="${esc(summary.next.id)}">', "go('communications', 'Voir', { kind: 'session', id: summary.next.id })"]) assert.ok(await app.includes(ref), ref);
  assert.match(app, /const go = \(view, label, ref\) =>/u);
});

test('lot 45: a client with no dossier sees three first steps, not the lawyer cockpit; empty pieces say so plainly', async () => {
  const h = harness();
  signedIn(h, { role: 'client' });
  Object.assign(h.ui.state, { cases: [], detail: null, selectedId: null, capabilities: { lawyerSpace: { account: false } } });
  h.ui.render();
  let html = h.main();
  assert.match(html, /class="cockpit first-steps"/u);
  assert.match(html, /<h1>Préparons votre dossier\.<\/h1>/u);
  assert.equal((html.match(/class="first-step"/gu) || []).length, 3);
  assert.match(html, /data-action="new-case">[^]*Créer mon dossier/u);
  assert.doesNotMatch(html, /File de travail|cockpit-dials|Accès développeur/u, 'no lawyer cockpit for a new client');
  h.ui.state.capabilities = { lawyerSpace: { account: true } };
  h.ui.render();
  html = h.main();
  assert.doesNotMatch(html, /first-steps/u, 'a lawyer with no dossier keeps the cockpit');
  assert.match(html, /File de travail/u);
  const d = harness(true); d.ui.state.demo = true; signedIn(d); d.ui.state.demo = true; d.ui.state.cases = []; d.ui.render();
  assert.doesNotMatch(d.main(), /first-steps/u, 'the preview is unchanged');
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.ok(await app.includes('Aucune pièce pour l’instant. Déposez un premier fichier ci-dessous'));
  assert.ok(await app.includes("desktop() && !firstSteps());"), 'the desktop three-pane layout is off for the first steps');
  assert.match(styles, /\.first-step-n \{/u);
});

test('lot 46: a lawyer sees the dossiers ready to accept on the dashboard, from the lawyer space API', async () => {
  const h = harness();
  signedIn(h);
  h.ui.state.capabilities = { lawyerSpace: { account: true } };
  h.handler = async path => response(path === '/api/lawyer/ready-cases' ? { cases: [{ id: 'r1', title: 'Bail fictif prêt', domainLabel: 'Civil et contrats', documents: 2 }, { id: 'r2', title: 'Deux', documents: 1 }, { id: 'r3', title: 'Trois', documents: 0 }, { id: 'r4', title: 'Quatre', documents: 0 }], total: 4 } : null);
  h.ui.navigate('home');
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  assert.ok(h.requests.some(r => r.path === '/api/lawyer/ready-cases'));
  const html = h.main();
  assert.match(html, /<h2 id="ready-cases-title">Dossiers prêts à accepter<\/h2><p>Préparés par les personnes, dans vos domaines · 1 autre\.<\/p><\/div><span class="badge outline mono">4<\/span>/u);
  assert.match(html, /<strong>Bail fictif prêt<\/strong><small>Civil et contrats · 2 pièces<\/small>/u);
  assert.equal((html.match(/id="ready-cases"[^]*?<\/section>/u)[0].match(/class="queue-item"/gu) || []).length, 3, 'three at most');
  assert.match(html, /<a class="button small" href="\/avocat">Voir et accepter/u);
  const client = harness(); signedIn(client, { role: 'client' }); client.ui.state.capabilities = { lawyerSpace: { account: false } };
  client.ui.navigate('home'); await new Promise(resolve => setImmediate(resolve));
  assert.ok(!client.requests.some(r => r.path === '/api/lawyer/ready-cases'), 'a client never asks');
  assert.doesNotMatch(client.main(), /ready-cases/u);
  const trial = harness(); signedIn(trial); trial.ui.state.capabilities = { lawyerSpace: { account: true } };
  trial.handler = async () => ({ status: 402, ok: false, json: async () => ({ error: { code: 'TRIAL_ENDED', message: 'Essai terminé' } }) });
  trial.ui.navigate('home'); await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  assert.match(trial.main(), /Votre période d’essai est terminée/u);
});

test('lot 46: with no dossier at all, section pages offer to create one, and the workspace hides the empty progress ring', async () => {
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.ok(await app.includes('Vous n’avez pas encore de dossier. Créez-le en une minute'));
  assert.ok(await app.includes("if (!state.demo && !state.cases.length) return ''; // Lot 46"));
});

test('lot 47: a lawyer accepts a ready dossier from the dashboard after a recap, then lands in it', async () => {
  const h = harness();
  signedIn(h);
  h.ui.state.capabilities = { lawyerSpace: { account: true } };
  const ready = { cases: [{ id: 'r1', title: 'Bail fictif prêt', domainLabel: 'Civil et contrats', summary: 'Réparations non faites.', documents: 2 }] };
  const accepted = [];
  h.handler = async (path, options) => {
    if (path === '/api/lawyer/ready-cases') return response(accepted.length ? { cases: [] } : ready);
    if (path === '/api/lawyer/accept') { accepted.push(JSON.parse(options.body)); return response({ case: { id: 'r1', title: 'Bail fictif prêt', role: 'lawyer' } }); }
    if (path === '/api/cases') return response({ cases: [...h.ui.state.cases, { id: 'r1', title: 'Bail fictif prêt', role: 'lawyer' }] });
    return response(null);
  };
  h.ui.navigate('home');
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  assert.match(h.main(), /<small class="ready-brief">Réparations non faites\.<\/small><\/span><button type="button" class="button secondary small" data-action="ready-accept" data-id="r1">Accepter<\/button>/u);
  h.click({ action: 'ready-accept', id: 'r1' });
  const recap = h.node('dialog-content').innerHTML;
  assert.match(recap, /<h2 id="dialog-title">Accepter ce dossier<\/h2>/u);
  assert.match(recap, /<dt>Résumé<\/dt><dd>Réparations non faites\.<\/dd><dt>Pièces<\/dt><dd>2 pièces, visibles après l’acceptation<\/dd>/u);
  assert.match(recap, /<form id="ready-accept-form"><input type="hidden" name="caseId" value="r1">/u);
  assert.equal(accepted.length, 0, 'nothing is accepted before the confirmation');
  const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.ok(await app.includes("else if (form.id === 'ready-accept-form') void submitAcceptReady(form);"));
  assert.ok(await app.includes("await api('/api/lawyer/accept', { method: 'POST', body: JSON.stringify({ caseId }) });"));
  assert.ok(await app.includes("if (state.cases.some(item => item.id === caseId)) await loadCase(caseId, 'home', true);"));
  assert.match(styles, /\.accept-recap \{/u);
});

test('lot 48: for a lawyer, the « Nouvelles demandes » instrument counts the ready dossiers and opens them with « Accepter »', async () => {
  const h = harness();
  signedIn(h);
  h.ui.state.capabilities = { lawyerSpace: { account: true } };
  h.handler = async path => response(path === '/api/lawyer/ready-cases' ? { cases: [{ id: 'r1', title: 'Bail fictif prêt', domainLabel: 'Civil et contrats', documents: 1 }, { id: 'r2', title: 'Garde fictive', domainLabel: 'Famille et jeunesse', documents: 0 }] } : null);
  h.ui.navigate('home');
  await new Promise(resolve => setImmediate(resolve)); await new Promise(resolve => setImmediate(resolve));
  const chipHtml = chipOf(h.main(), 'Dossiers prêts');
  assert.match(chipHtml, /<span class="chip-value">2<\/span>/u);
  h.click({ action: 'cockpit-drawer', panel: 'demandes' });
  const html = h.main();
  assert.match(html, /<h2 id="cockpit-drawer-title">Dossiers prêts à accepter<\/h2>/u);
  assert.equal((html.match(/id="cockpit-drawer"[^]*?<\/section>/u)[0].match(/data-action="ready-accept"/gu) || []).length, 2);
  const other = harness(); signedIn(other); other.ui.state.capabilities = { lawyerSpace: { account: false } }; other.ui.render();
  assert.doesNotMatch(other.main(), /chip-label[^>]*>Nouvelles demandes</u, 'without a lawyer account or review role, the instrument is left out (lot 106)');
  const reviewer = harness(); signedIn(reviewer); reviewer.ui.state.capabilities = { lawyerSpace: { account: true }, intakeReview: true }; reviewer.ui.render();
  assert.match(reviewer.main(), /Nouvelles demandes/u, 'the intake reviewer keeps the intake counts');
});

test('lot 49: the client sees which lawyer accepted the dossier (contact card and readiness), and a plain line when none has', () => {
  const h = harness(); const { detail } = signedIn(h, { role: 'client' });
  h.ui.navigate('cases'); h.ui.render();
  assert.match(h.main(), /<p class="contact-who">Aucun avocat n’a encore accepté votre dossier\.<\/p>/u);
  detail.people = { ...(detail.people || {}), 'avocat-x': { role: 'lawyer', name: 'Me Paul Essai' } };
  detail.case.profile = { status: 'accepte', domain: 'civil', domainLabel: 'Civil', summary: 'Résumé', acceptedAt: '2026-11-30T19:00:00Z' };
  h.ui.render();
  const html = h.main();
  assert.match(html, /<strong>Me Paul Essai<\/strong> a accepté votre dossier\./u, '« Me » is never doubled');
  assert.doesNotMatch(html, /Me Me/u);
  h.ui.navigate('home'); h.ui.render();
  assert.match(h.main(), /Dossier accepté par Me Paul Essai/u);
  detail.people = { 'avocat-x': { role: 'lawyer', name: null } };
  h.ui.render();
  assert.match(h.main(), /Dossier accepté par un avocat/u, 'no account name: nothing is invented');
});

test('lot 106: when the server offers the assistant, the guide shows the question form and the IA badge', () => {
  const h = harness();
  signedIn(h); h.ui.state.capabilities = { ...(h.ui.state.capabilities || {}), ai: true }; h.ui.render();
  h.click({}, { id: 'guide-avatar' });
  const html = h.node('cockpit-guide').innerHTML;
  assert.match(html, /<form id="assistant-form" class="assistant-form">/u);
  assert.match(html, /name="question"[^>]*maxlength="800"/u);
  assert.match(html, /Seule votre question est envoyée, sans aucune donnée de votre dossier/u);
  h.ui.state.assistant = { answer: 'Ouvrez <b>le dossier</b>.' }; h.ui.render(); h.click({}, { id: 'guide-avatar' });
  const answered = h.node('cockpit-guide').innerHTML;
  assert.match(answered, /Ouvrez &lt;b&gt;le dossier&lt;\/b&gt;\./u, 'the answer is escaped');
  assert.match(answered, /sans conseil juridique/u);
  assert.equal(h.requests.filter(request => request.path === '/api/assistant').length, 0, 'nothing is sent before the person asks');
});

test('lot 108: an integration in activation appears on the front page, as live, once the server announces its developer access', () => {
  const h = harness();
  h.ui.state.mode = 'signedout'; h.ui.state.health = { ...FRONT_HEALTH, connectors: { google: true, docusign: false } };
  h.ui.render();
  const html = h.main();
  assert.match(html, /<strong>Google Agenda<\/strong><span class="front-state live">En ligne<\/span>/u);
  assert.doesNotMatch(html, /<strong>DocuSign<\/strong>/u, 'not configured, so not shown');
});

test('lot 109: a connector the server does not announce (sandbox, missing keys) is not on the front page', () => {
  const h = harness();
  h.ui.state.mode = 'signedout'; h.ui.state.health = { ...FRONT_HEALTH, connectors: { zoom: true } };
  h.ui.render();
  const html = h.main();
  assert.match(html, /<strong>Zoom<\/strong><span class="front-state live">En ligne<\/span>/u);
  for (const name of ['QuickBooks Online', 'Clio Manage', 'Outlook · Microsoft 365', 'DocuSign']) assert.doesNotMatch(html, new RegExp(`<strong>${name}</strong>`, 'u'), name);
});
