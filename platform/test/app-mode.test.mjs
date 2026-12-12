// Version Amazon de l'app native : les pages d'aide et légales ouvertes avec ?app=amazon ne mènent à aucun paiement par carte.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const read = path => readFile(new URL(path, import.meta.url), 'utf8');
// /securite garde sa page sans aucun script (test du lot 60) : en mode Amazon, son lien n'est simplement plus cliquable.
const PAGES = ['aide.html', 'aide-zoom.html', 'conditions.html', 'confidentialite.html', 'privacy.html', 'privacidad.html', 'suppression-compte.html'];

function fakeLink(href) {
  const attrs = new Map([['href', href]]);
  return { getAttribute: name => attrs.get(name) ?? null, setAttribute: (name, value) => attrs.set(name, value), removeAttribute: name => attrs.delete(name), href: () => attrs.get('href') ?? null };
}

async function run(search, hrefs, lang = 'fr-CA') {
  const links = hrefs.map(fakeLink);
  const prepended = [];
  const document = {
    documentElement: { dataset: {}, lang },
    querySelectorAll: selector => (selector === 'a[href]' ? links.filter(link => link.getAttribute('href') !== null) : []),
    querySelector: selector => (selector === 'main' ? { prepend: node => prepended.push(node) } : null),
    createElement: () => { const node = { attrs: {}, setAttribute(name, value) { node.attrs[name] = value; } }; return node; },
  };
  const location = new URL(`https://portail.besoinavocat.ca/conditions${search}`);
  vm.runInNewContext(await read('../public/app-mode.js'), { document, location, URL, URLSearchParams });
  return { links: links.map(link => link.href()), prepended, dataset: document.documentElement.dataset };
}

const HREFS = ['/', '/forfaits', '/?signup=1', '/avocat', '/securite', '/aide', '/confidentialite', '/privacy', '/privacidad', '/aide/zoom', '#section-2', 'mailto:support@takatak.ca', 'tel:+15148252825', 'https://www.barreau.qc.ca/'];

test('app-mode: without ?app=amazon, nothing changes on the page', async () => {
  const result = await run('', HREFS);
  assert.deepEqual(result.links, HREFS);
  assert.equal(result.prepended.length, 0);
  assert.equal(result.dataset.app, undefined);
});

test('app-mode: with ?app=amazon, no link leads to the portal, the plans or signup, and help pages keep the mode', async () => {
  const result = await run('?app=amazon', HREFS);
  assert.deepEqual(result.links, [null, null, null, null, null, '/aide?app=amazon', '/confidentialite?app=amazon', '/privacy?app=amazon', '/privacidad?app=amazon', '/aide/zoom?app=amazon', '#section-2', 'mailto:support@takatak.ca', 'tel:+15148252825', 'https://www.barreau.qc.ca/']);
  assert.equal(result.dataset.app, 'amazon');
  assert.equal(result.prepended.length, 1);
  assert.match(result.prepended[0].textContent, /achat intégré d’Amazon/);
  assert.equal(result.prepended[0].attrs.role, 'note');
});

test('app-mode: the purchase notice follows the language of the privacy page and keeps the Amazon navigation', async () => {
  for (const [page, language, purchase, management] of [
    ['confidentialite', 'fr', /achat intégré d’Amazon/, /renouvellement et l’annulation/],
    ['privacy', 'en', /Amazon in-app purchasing/, /renewals and cancellations/],
    ['privacidad', 'es', /compras integradas de Amazon/, /renovaciones y cancelaciones/],
  ]) {
    const html = await read(`../public/${page}.html`);
    const lang = html.match(/<html lang="([^"]+)"/u)[1];
    const { prepended, links } = await run('?app=amazon', ['/forfaits', '/privacy', '/privacidad'], lang);
    assert.equal(prepended.length, 1);
    assert.equal(prepended[0].lang, language);
    assert.match(prepended[0].textContent, purchase);
    assert.match(prepended[0].textContent, management);
    assert.deepEqual(links, [null, '/privacy?app=amazon', '/privacidad?app=amazon']);
  }
  const fallback = await run('?app=amazon', [], 'de');
  assert.equal(fallback.prepended[0].lang, 'fr');
  assert.match(fallback.prepended[0].textContent, /achat intégré d’Amazon/);
});

test('app-mode: the script is served and every help or legal page the app opens loads it', async () => {
  const server = await read('../server.mjs');
  assert.match(server, /\['\/app-mode\.js', \['app-mode\.js', 'text\/javascript; charset=utf-8'\]\]/);
  for (const page of PAGES) {
    const html = await read(`../public/${page}`);
    assert.equal((html.match(/<script src="\/app-mode\.js" defer><\/script>/g) ?? []).length, 1, page);
  }
  const generator = await read('../../scripts/legal-pages.py');
  assert.match(generator, /<script src="\/app-mode\.js" defer><\/script>/, 'legal pages keep the script when regenerated');
});
