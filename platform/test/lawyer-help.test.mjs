// Lot 92 : l'espace avocat mène au service à la clientèle, à l'aide et à la page de sécurité.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('lot 92: the lawyer space links to support, help and the security page', async () => {
  const js = await readFile(new URL('../public/avocat.js', import.meta.url), 'utf8');
  const html = await readFile(new URL('../public/avocat.html', import.meta.url), 'utf8');
  assert.match(js, /function helpCard\(\)/u);
  assert.match(js, /trialCard\(\) \+ helpCard\(\)/u);
  assert.match(js, /href="\.\/#support">Écrire au service à la clientèle/u);
  assert.match(js, /href="\/aide">Centre d’aide/u);
  assert.match(js, /href="\/securite">Votre sécurité/u);
  for (const href of ['/aide', '/securite', '/confidentialite', '/conditions']) assert.ok(html.includes(`<a href="${href}">`), href);
  assert.doesNotMatch(js + html, /style="/u, 'no inline style (strict CSP)');
});
