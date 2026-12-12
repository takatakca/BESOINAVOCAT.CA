// Consignes du propriétaire du 7 décembre 2026 (tous les sites) : Loi 25 avec Pierre Lévesque, langues FR/EN/ES toujours
// visibles, fenêtre d'inscription sans montant inventé, bulle d'aide discrète en bas à droite. Données fictives seulement.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import { createApp } from '../server.mjs';
import { welcomeOfferConfiguration } from '../lib/welcome-offer.mjs';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');

test('the welcome discount exists only when the owner sets both a percent and a Stripe promotion code', () => {
  assert.equal(welcomeOfferConfiguration({}), null, 'no discount is ever invented');
  assert.equal(welcomeOfferConfiguration({ BESOINAVOCAT_WELCOME_OFFER_PERCENT: '15' }), null, 'a percent without a code is not an offer');
  assert.equal(welcomeOfferConfiguration({ BESOINAVOCAT_WELCOME_OFFER_CODE: 'BIENVENUE' }), null, 'a code without a percent is not an offer');
  assert.deepEqual({ ...welcomeOfferConfiguration({ BESOINAVOCAT_WELCOME_OFFER_PERCENT: ' 15 ', BESOINAVOCAT_WELCOME_OFFER_CODE: 'bienvenue-15' }) }, { percent: 15, code: 'BIENVENUE-15' });
  for (const percent of ['0', '91', '100', '-5', '12.5', 'quinze', '']) assert.equal(welcomeOfferConfiguration({ BESOINAVOCAT_WELCOME_OFFER_PERCENT: percent, BESOINAVOCAT_WELCOME_OFFER_CODE: 'BIENVENUE' }), null, percent);
  for (const code of ['AB', 'avec espace', '<b>X</b>', '-DEBUT', 'A'.repeat(25)]) assert.equal(welcomeOfferConfiguration({ BESOINAVOCAT_WELCOME_OFFER_PERCENT: '10', BESOINAVOCAT_WELCOME_OFFER_CODE: code }), null, code);
});

async function startApp(t, env) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-finalisation-'));
  const app = createApp({ dbPath: ':memory:', blobDir: path.join(directory, 'blobs'), env: { APP_ORIGIN: 'https://portal.example.test', ...env } });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(async () => { await new Promise(async resolve => await app.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  return `http://127.0.0.1:${(await app.address()).port}`;
}

test('/api/health announces the email transport and the welcome offer, never the SMTP password', async t => {
  const plain = await (await fetch(`${await startApp(t, {})}/api/health`)).json();
  assert.equal(plain.welcomeOffer, null);
  assert.equal(plain.emailTransport, null);
  const base = await startApp(t, {
    BESOINAVOCAT_WELCOME_OFFER_PERCENT: '20', BESOINAVOCAT_WELCOME_OFFER_CODE: 'NOUVEAU20',
    BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>', BESOINAVOCAT_SMTP_HOST: 'mail.besoinavocat.example.test',
    BESOINAVOCAT_SMTP_USER: 'avis@besoinavocat.example.test', BESOINAVOCAT_SMTP_PASSWORD: 'MOT-DE-PASSE-FICTIF-123',
  });
  const response = await fetch(`${base}/api/health`);
  const text = await response.text();
  const health = JSON.parse(text);
  assert.deepEqual(health.welcomeOffer, { percent: 20, code: 'NOUVEAU20' });
  assert.equal(health.emailTransport, 'smtp');
  assert.doesNotMatch(text, /MOT-DE-PASSE-FICTIF/u);
  const bubble = await fetch(`${base}/help-bubble.js`);
  assert.equal(bubble.status, 200);
  assert.match(bubble.headers.get('content-type'), /text\/javascript/u);
});

test('the help bubble is on the public help, legal, directory and request pages, and /securite and /forfaits stay script-free', async () => {
  for (const page of ['aide.html', 'aide-zoom.html', 'conditions.html', 'confidentialite.html', 'suppression-compte.html', 'avocats.html', 'demande.html']) {
    const html = await read(`../public/${page}`);
    assert.equal((html.match(/<script src="\/help-bubble\.js" defer><\/script>/gu) ?? []).length, 1, page);
  }
  for (const page of ['securite.html', 'forfaits.html']) assert.doesNotMatch(await read(`../public/${page}`), /<script/u, page);
  assert.match(await read('../../scripts/legal-pages.py'), /<script src="\/help-bubble\.js" defer><\/script>/u, 'legal pages keep the bubble when regenerated');
  const script = await read('../public/help-bubble.js');
  assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|innerHTML/u, 'no network, no browser storage, no HTML injection');
});

function fakeDom(search, lang = 'fr-CA') {
  const listeners = {};
  const make = tag => {
    const node = { tag, style: {}, attrs: {}, children: [], hidden: false, textContent: '', listeners: {},
      setAttribute(name, value) { node.attrs[name] = String(value); }, getAttribute: name => node.attrs[name] ?? null,
      append(...items) { node.children.push(...items); }, addEventListener(type, fn) { node.listeners[type] = fn; },
      contains(target) { return target === node || node.children.some(child => child.contains?.(target)); }, focus() {} };
    return node;
  };
  const body = make('body');
  const document = { documentElement: { lang }, body, getElementById: id => (body.children.find(node => node.id === id) ?? null), createElement: make,
    addEventListener(type, fn) { listeners[type] = fn; } };
  return { document, body, listeners, location: new URL(`https://portail.besoinavocat.ca/aide${search}`) };
}

test('the help bubble sits bottom right, opens a short panel and closes with Escape; the Amazon app gets help only', async () => {
  const script = await read('../public/help-bubble.js');
  const run = (search, lang) => { const dom = fakeDom(search, lang); vm.runInNewContext(script, { document: dom.document, location: dom.location, URLSearchParams }); return dom; };
  const web = run('');
  const wrap = web.body.children[0];
  assert.equal(wrap.id, 'ba-help-bubble');
  assert.deepEqual([wrap.style.position, wrap.style.right], ['fixed', '18px']);
  assert.match(wrap.style.bottom, /^calc\(18px/u);
  const [panel, button] = wrap.children;
  assert.equal(panel.hidden, true);
  assert.equal(button.attrs['aria-expanded'], 'false');
  assert.deepEqual(panel.children.filter(node => node.tag === 'a').map(node => node.href), ['/aide', '/securite', '/']);
  button.listeners.click();
  assert.equal(panel.hidden, false);
  assert.equal(button.attrs['aria-expanded'], 'true');
  web.listeners.keydown({ key: 'Escape' });
  assert.equal(panel.hidden, true);
  const amazon = run('?app=amazon');
  assert.deepEqual(amazon.body.children[0].children[0].children.filter(node => node.tag === 'a').map(node => node.href), ['/aide?app=amazon'], 'no link to the card-paid web portal inside the Amazon app');
  const english = run('', 'en');
  assert.equal(english.body.children[0].children[1].attrs['aria-label'], 'Need help?');
});

test('the home page offers FR, EN and ES at all times and names the Law 25 privacy officer in each language', async () => {
  const app = await read('../public/app.js');
  assert.match(app, /\$\{langButton\('fr', 'FR'\)\}\$\{langButton\('en', 'EN'\)\}\$\{langButton\('es', 'ES'\)\}/u);
  assert.match(app, /\n    es: \{/u, 'a full Spanish text block exists');
  assert.match(app, /\['fr', 'en', 'es'\]\.includes\(button\.dataset\.lang\)/u);
  for (const sentence of ['Loi 25 : la personne responsable de la protection des renseignements personnels est Pierre Lévesque.', 'Quebec Law 25: the person in charge of the protection of personal information is Pierre Lévesque.', 'Ley 25 de Quebec: la persona responsable de la protección de los datos personales es Pierre Lévesque.']) assert.ok(await app.includes(sentence), sentence);
  const policy = await read('../public/confidentialite.html');
  assert.match(policy, /<strong>Pierre Lévesque<\/strong>/u);
  const markdown = await read('../../docs/legal/POLITIQUE-DE-CONFIDENTIALITE.md');
  assert.match(markdown, /\*\*Pierre Lévesque\*\*/u);
  const styles = await read('../public/styles.css');
  assert.match(styles, /\.front-nav \{[^}]*position: sticky/u, 'the language buttons stay in view while scrolling');
});

test('the welcome pop-up shows the real trial offer and a discount only from the server, once, never in demo or the Amazon app', async () => {
  const app = await read('../public/app.js');
  const index = await read('../public/index.html');
  assert.match(index, /<dialog id="welcome-dialog" class="welcome-dialog" aria-labelledby="welcome-title" aria-describedby="welcome-text"><div id="welcome-content"><\/div><\/dialog>/u);
  const block = await app.slice(app.indexOf('const welcomeMemory'), app.indexOf("document.getElementById('welcome-dialog')?.addEventListener?.('click'"));
  assert.ok(block.length > 500);
  assert.match(block, /const T = ft\(\), offer = state\.health\?\.welcomeOffer;/u);
  assert.match(block, /14 jours gratuits/u);
  assert.match(block, /href="\/forfaits"/u);
  assert.doesNotMatch(block.replace(/\$\{offer\.percent\}/gu, ''), /\d+ ?%/u, 'no hard-coded discount percentage');
  assert.match(block, /!state\.demo/u);
  assert.match(block, /get\('app'\) !== 'amazon'/u);
  assert.match(block, /welcomeMemory\.shown/u);
  assert.match(block, /setTimeout\(openWelcome, 15000\)/u);
  assert.doesNotMatch(block, /localStorage|sessionStorage|indexedDB/u, 'D-029: no browser storage');
});

test('home scripts stay in the head and the welcome dialog announces the selected language', async () => {
  const html = await read('../public/index.html');
  assert.match(html, /<script src="\.\/app\.js" defer><\/script>\s*<script src="\/help-bubble\.js" defer><\/script>\s*<\/head>/u);
  const app = await read('../public/app.js');
  const open = app.slice(app.indexOf('function openWelcome()'), app.indexOf('function closeWelcome('));
  for (const lang of ['fr', 'en', 'es']) {
    const dialog = { showModal() { assert.equal(this.lang, lang); this.shown = true; } };
    vm.runInNewContext(open + '\nopenWelcome();', {
      document: { getElementById: () => dialog }, frontLang: () => lang,
      welcomeMemory: {}, welcomeEligible: () => true, closeHelpMenu() {}, hideGuide() {}, paintWelcome() {},
    });
    assert.equal(dialog.shown, true);
  }
});
