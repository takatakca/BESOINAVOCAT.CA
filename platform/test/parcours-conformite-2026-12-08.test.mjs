// Mission « Parcours, conformité, finalisation 100 % » (ordre de Matt, 8 décembre 2026) : politique de confidentialité
// en français, anglais et espagnol avec Pierre Lévesque; sélecteur FR/EN/ES sur chaque page publique; bulle d'aide qui
// ne couvre jamais un bouton; deux préférences du navigateur seulement (D-059); rabais nouveau client rappelé au paiement;
// formulaires d'inscription qui disent à quoi servent les renseignements et mènent à la politique.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createApp } from '../server.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const read = file => readFile(path.join(HERE, file), 'utf8');

async function server(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-parcours-'));
  const app = createApp({ dbPath: path.join(directory, 'db.sqlite'), blobDir: path.join(directory, 'blobs'), authenticate: async () => null, env: {} });
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(resolve => app.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  return `http://127.0.0.1:${app.address().port}`;
}

test('the privacy policy is served in French, English and Spanish, names Pierre Lévesque and links the three versions', async t => {
  const base = await server(t);
  const versions = { '/confidentialite': ['fr-CA', 'Politique de confidentialité'], '/privacy': ['en-CA', 'Privacy policy'], '/privacidad': ['es', 'Política de privacidad'] };
  for (const [route, [lang, title]] of Object.entries(versions)) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    const html = await response.text();
    assert.match(html, new RegExp(`<html lang="${lang}">`, 'u'), route);
    assert.match(html, new RegExp(`<title>${title} \\| BesoinAvocat</title>`, 'u'), route);
    assert.match(html, /<strong>Pierre Lévesque<\/strong>/u, route);
    for (const [code, href] of [['fr', '/confidentialite'], ['en', '/privacy'], ['es', '/privacidad']]) {
      assert.match(html, new RegExp(`<link rel="alternate" hreflang="${code}" href="${href}">`, 'u'), `${route} alternate ${code}`);
      assert.match(html, new RegExp(`<a href="${href}" lang="${code}" hreflang="${code}"`, 'u'), `${route} selector ${code}`);
    }
    assert.match(html, /Stripe/u, `${route} names the payment provider`);
    assert.match(html, /Google/u, `${route} names Google sign-in`);
    assert.match(html, /support@takatak\.ca/u, route);
    assert.doesNotMatch(html, /mailto:[^"]*\.">/u, `${route}: no trailing period inside a mail link`);
  }
  const english = await (await fetch(base + '/privacy')).text();
  assert.match(english, /the <a href="\/confidentialite">French version<\/a> prevails/u);
  const spanish = await (await fetch(base + '/privacidad')).text();
  assert.match(spanish, /prevalece la <a href="\/confidentialite">versión en francés<\/a>/u);
});

test('the three policies explain who can open a direct invitation and when guest access ends', async () => {
  const sections = [
    ['confidentialite', /Toute personne qui détient le lien ou le code/u, /télécharger ses pièces sans créer de compte/u, /14 jours/u, /révoquer/u],
    ['privacy', /Anyone with the link or code/u, /download its documents without creating an account/u, /14 days/u, /revoke/u],
    ['privacidad', /Cualquier persona que tenga el enlace o el código/u, /descargar sus documentos sin crear una cuenta/u, /14 días/u, /revocarlo/u],
  ];
  for (const [page, ...checks] of sections) {
    const html = await read(`../public/${page}.html`);
    const access = html.split('<h2>5. ')[1].split('<h2>6. ')[0];
    for (const check of checks) assert.match(access, check, page);
  }
});

test('the French policy states the two browser preferences and the rights exercised from the portal', async () => {
  const markdown = await read('../../docs/legal/POLITIQUE-DE-CONFIDENTIALITE.md');
  assert.match(markdown, /deux \*\*préférences\*\*/u);
  assert.match(markdown, /aucun outil de suivi ne se charge/u);
  assert.match(markdown, /\*\*télécharger une copie\*\*/u);
  assert.match(markdown, /\[Privacy policy\]\(\/privacy\)/u);
});

test('the legal page generator reproduces the published pages exactly (no stale text can come back)', { skip: spawnSync('python3', ['--version']).status !== 0 && 'python3 absent' }, async t => {
  const out = await mkdtemp(path.join(tmpdir(), 'ba-legal-'));
  t.after(() => rm(out, { recursive: true, force: true }));
  const run = spawnSync('python3', [path.join(HERE, '../../scripts/legal-pages.py')], { env: { ...process.env, LEGAL_PAGES_OUT: out }, encoding: 'utf8' });
  assert.equal(run.status, 0, run.stderr);
  for (const page of ['confidentialite.html', 'privacy.html', 'privacidad.html', 'conditions.html', 'suppression-compte.html']) {
    assert.equal(await readFile(path.join(out, page), 'utf8'), await read(`../public/${page}`), page);
  }
});

test('every public page shows FR, EN and ES; pages without a translation lead to the translated portal home', async () => {
  const pages = ['aide.html', 'aide-zoom.html', 'forfaits.html', 'securite.html', 'conditions.html', 'suppression-compte.html', 'confidentialite.html', 'privacy.html', 'privacidad.html', 'avocat.html', 'avocats.html', 'invitation.html'];
  for (const page of pages) {
    const html = await read(`../public/${page}`);
    for (const code of ['fr', 'en', 'es']) assert.match(html, new RegExp(`lang="${code}" hreflang="${code}"[^>]*>${code.toUpperCase()}</a>`, 'u'), `${page} ${code}`);
    assert.equal((html.match(/aria-current="page">(FR|EN|ES)</gu) ?? []).length, 1, `${page}: the current language is marked`);
  }
  for (const page of ['aide.html', 'forfaits.html', 'securite.html', 'conditions.html', 'avocat.html']) {
    const html = await read(`../public/${page}`);
    assert.match(html, /href="\/\?lang=en"/u, page);
    assert.match(html, /href="\/\?lang=es"/u, page);
  }
  for (const page of ['securite.html', 'forfaits.html']) assert.doesNotMatch(await read(`../public/${page}`), /<script/u, `${page} stays script-free`);
  const demande = await read('../public/demande.html');
  assert.match(demande, /data-ba-language="fr"[\s\S]*data-ba-language="en"[\s\S]*href="\/\?lang=es" lang="es"/u, 'the guided request offers ES too');
  assert.equal((await read('../public/avocat.html')).match(/<script src="\/help-bubble\.js" defer><\/script>/gu)?.length, 1, 'the lawyer space has the help bubble');
  assert.equal((await read('../public/invitation.html')).match(/<script src="\/help-bubble\.js" defer><\/script>/gu)?.length, 1, 'the guest invitation page has the help bubble');
  assert.match(await read('../public/invitation.html'), /<a href="#guest-main" lang="fr"/u, 'FR keeps the invitation link (and its code) on the page');
});

test('prefs.js keeps only the language and the « already registered » flag, nothing else', async () => {
  const source = await read('../public/prefs.js');
  const store = new Map();
  const localStorage = { getItem: key => (store.has(key) ? store.get(key) : null), setItem: (key, value) => store.set(key, String(value)) };
  const window = { localStorage };
  vm.runInNewContext(source, { window, Object });
  const prefs = window.BesoinAvocatPrefs;
  assert.equal(prefs.set('besoinavocat-lang', 'en'), true);
  assert.equal(prefs.get('besoinavocat-lang'), 'en');
  assert.equal(prefs.set('besoinavocat-lang', 'de'), false);
  assert.equal(prefs.set('besoinavocat-inscrit', '1'), true);
  assert.equal(prefs.set('besoinavocat-inscrit', 'yes'), false);
  assert.equal(prefs.set('token', 'abc'), false, 'no other key');
  assert.equal(prefs.set('besoinavocat-email', 'a@b.c'), false, 'no personal data');
  assert.deepEqual([...store.keys()].sort(), ['besoinavocat-inscrit', 'besoinavocat-lang']);
  store.set('besoinavocat-lang', '<script>');
  assert.equal(prefs.get('besoinavocat-lang'), null, 'a tampered value is ignored');
  const broken = { get localStorage() { throw new Error('blocked'); } };
  vm.runInNewContext(source, { window: broken, Object });
  assert.equal(broken.BesoinAvocatPrefs.get('besoinavocat-lang'), null);
  assert.equal(broken.BesoinAvocatPrefs.set('besoinavocat-lang', 'fr'), false);
  const index = await read('../public/index.html');
  assert.ok(index.indexOf('<script src="/prefs.js" defer></script>') < index.indexOf('<script src="./app.js" defer></script>'), 'prefs.js loads before app.js');
  const app = await read('../public/app.js');
  assert.doesNotMatch(app, /localStorage|sessionStorage/u, 'app.js itself still has no browser storage');
  assert.match(app, /window\.BesoinAvocatPrefs\?\.get/u);
  assert.match(app, /navigator\?\.languages/u, 'the browser language is the default');
  assert.match(app, /prefGet\(PREF_MEMBER\) !== '1'/u, 'the sign-up offer never shows again after a first sign-in');
});

test('the sign-up form says what the information is for and links the policy; the discount is recalled where the client pays', async () => {
  const app = await read('../public/app.js');
  assert.match(app, /<p class="auth-purpose">\$\{L\('Votre nom et votre courriel servent seulement à créer votre compte et à vous envoyer votre code\.'/u);
  assert.match(app, /frontLang\(\) === 'en' \? '\/privacy' : frontLang\(\) === 'es' \? '\/privacidad' : '\/confidentialite'/u);
  assert.match(app, /BesoinAvocat ne voit jamais votre carte\.<\/p>\$\{welcomeReminderHtml\(\)\}/u, 'FIRST10 is recalled in the plan choice before Stripe');
  assert.match(app, /Chez Stripe, choisissez « Ajouter un code promotionnel » et saisissez <code>\$\{esc\(offer\.code\)\}<\/code>/u);
});

function bubbleDom({ overlap }) {
  const listeners = {}, frames = [];
  const make = tag => {
    const node = { tag, style: {}, attrs: {}, children: [], hidden: false, textContent: '', listeners: {},
      setAttribute(name, value) { node.attrs[name] = String(value); }, getAttribute: name => node.attrs[name] ?? null,
      append(...items) { node.children.push(...items); }, addEventListener(type, fn) { node.listeners[type] = fn; },
      contains(target) { return target === node || node.children.some(child => child.contains?.(target)); }, focus() {},
      getBoundingClientRect: () => ({ left: 330, right: 374, top: 780, bottom: 824, width: 44, height: 44 }) };
    return node;
  };
  const body = make('body');
  const pageButton = { getBoundingClientRect: () => (overlap.value ? { left: 20, right: 370, top: 790, bottom: 838, width: 350, height: 48 } : { left: 20, right: 370, top: 400, bottom: 448, width: 350, height: 48 }) };
  const document = { documentElement: { lang: 'fr-CA' }, body, getElementById: () => null, createElement: make, addEventListener(type, fn) { listeners[`doc:${type}`] = fn; },
    querySelectorAll: () => [pageButton, ...body.children.flatMap(w => w.children)] };
  const context = { document, location: new URL('https://portail.besoinavocat.ca/aide'), URLSearchParams,
    requestAnimationFrame: fn => { frames.push(fn); return frames.length; }, addEventListener: (type, fn) => { listeners[type] = fn; } };
  return { context, body, listeners, flush: () => { while (frames.length) frames.shift()(); } };
}

test('the public help bubble fades out while it would cover a button, and comes back once the page scrolls on', async () => {
  const script = await read('../public/help-bubble.js');
  const overlap = { value: true };
  const dom = bubbleDom({ overlap });
  vm.runInNewContext(script, dom.context);
  dom.flush();
  const wrap = dom.body.children[0];
  assert.equal(wrap.style.opacity, '0', 'hidden while a page button is under it');
  assert.equal(wrap.style.pointerEvents, 'none');
  overlap.value = false;
  dom.listeners.scroll();
  dom.flush();
  assert.equal(wrap.style.opacity, '1', 'visible again once nothing is under it');
  assert.equal(wrap.style.pointerEvents, 'auto');
  assert.doesNotMatch(script, /fetch\(|XMLHttpRequest|localStorage|sessionStorage|indexedDB|innerHTML/u);
});

test('the portal help dock is one small round button on phones and steps aside from buttons', async () => {
  const css = await read('../public/styles.css');
  assert.match(css, /\.help-dock\.is-tucked \{ opacity: 0; pointer-events: none; \}/u, 'only the opacity changes: the dock never moves, so the measure cannot oscillate');
  assert.match(css, /@media \(max-width: 640px\) \{\n  \.help-dock \.guide-avatar \{ display: none; \}\n  \.help-fab \{ width: 46px; height: 46px;/u);
  const app = await read('../public/app.js');
  assert.match(app, /function helpDockAvoid\(\)/u);
  assert.match(app, /dock\.classList\.toggle\('is-tucked', covered\)/u);
  assert.match(app, /window\.addEventListener\?\.\('scroll', scheduleDockAvoid, \{ passive: true \}\)/u);
});

test('the English and Spanish policies follow the French one section by section (same bullets, emphases and figures)', async () => {
  // Relecture du 9 décembre 2026 : une traduction ne doit ni perdre ni ajouter une puce, un passage en gras ou un chiffre
  // (délais, numéros, dates) par rapport à la version française, qui fait foi.
  const shape = text => text.split('\n## ').slice(1).map(section => ({
    title: section.split('\n')[0].slice(0, 3),
    bullets: (section.match(/\n {0,2}- /gu) ?? []).length,
    bold: (section.match(/\*\*/gu) ?? []).length / 2,
    figures: (section.match(/\d+/gu) ?? []).join(' '),
  }));
  const fr = shape(await read('../../docs/legal/POLITIQUE-DE-CONFIDENTIALITE.md'));
  for (const file of ['PRIVACY-POLICY.md', 'POLITICA-DE-PRIVACIDAD.md']) {
    const other = shape(await read(`../../docs/legal/${file}`));
    assert.equal(other.length, fr.length, `${file}: same number of sections`);
    fr.forEach((section, index) => {
      assert.equal(other[index].title, section.title, `${file} section ${section.title}`);
      assert.equal(other[index].bullets, section.bullets, `${file} section ${section.title}: bullets`);
      assert.equal(other[index].bold, section.bold, `${file} section ${section.title}: emphases`);
      assert.equal(other[index].figures, section.figures, `${file} section ${section.title}: figures`);
    });
  }
  const english = await read('../../docs/legal/PRIVACY-POLICY.md');
  assert.match(english, /Updated December 7, 2026: name of the person in charge \(section 2\)\. Updated December 8, 2026:/u, 'both updates are dated, as in French');
  assert.match(english, /privacy impact assessment/u);
  const spanish = await read('../../docs/legal/POLITICA-DE-PRIVACIDAD.md');
  assert.match(spanish, /Actualizada el 7 de diciembre de 2026: nombre de la persona responsable \(sección 2\)\. Actualizada el 8 de diciembre de 2026:/u);
  assert.match(spanish, /\*Loi sur la protection des renseignements personnels dans le secteur privé\* de Quebec/u, 'the official French title of the Québec act is kept');
});
