// 8 décembre 2026 : au format téléphone, la bulle d'aide s'efface tant qu'elle couvre un bouton d'action.
// 11 décembre 2026 : à toutes les largeurs — à 1107 px sur /invitation, la bulle couvrait « Quitter le dossier ».
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';

const read = file => readFile(new URL(file, import.meta.url), 'utf8');

function run({ narrow = true, overlap = true, expanded = 'false' } = {}) {
  const box = (top, bottom) => ({ left: 300, right: 360, top, bottom, width: 60 });
  const fab = { style: {}, getAttribute: () => expanded, getBoundingClientRect: () => box(700, 750), closest: () => ({}) };
  const action = { closest: () => null, getBoundingClientRect: () => (overlap ? box(710, 740) : box(100, 140)) };
  const document = { body: {}, activeElement: null, getElementById: id => (id === 'help-dock' ? {} : null), querySelectorAll: selector => (selector.startsWith('#help-dock') ? [fab] : [action]) };
  const window = { matchMedia: () => ({ matches: narrow }), MutationObserver: class { observe() {} }, setTimeout: fn => { fn(); return 0; }, addEventListener() {}, getComputedStyle: () => ({ visibility: 'visible' }) };
  return { fab, document, window };
}

test('the help bubble yields to an action it would cover, at any width', async () => {
  const script = await read('../public/help-bubble.js');
  const style = options => { const dom = run(options); vm.runInNewContext(script, { window: dom.window, document: dom.document, location: new URL('https://portail.besoinavocat.ca/'), URLSearchParams }); return dom.fab.style; };
  assert.deepEqual([style().opacity, style().pointerEvents], ['0', 'none']);
  assert.equal(style({ overlap: false }).opacity, '');
  assert.deepEqual([style({ narrow: false }).opacity, style({ narrow: false }).pointerEvents], ['0', 'none'], 'a wide window yields too (« Quitter le dossier », 1107 px)');
  assert.equal(style({ expanded: 'true' }).opacity, '', 'an open help menu is never taken away');
  assert.match(await read('../public/index.html'), /<script src="\/help-bubble\.js" defer><\/script>/u, 'the portal home loads it too');
});
