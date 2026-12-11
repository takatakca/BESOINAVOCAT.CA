import { readFileSync } from 'node:fs';
import { strict as assert } from 'node:assert';
import test from 'node:test';
import { footerCopy } from '../footer-copy.mjs';

test('only the reviewed footer labels change, preserving the navigation and all group headings', () => {
  const input = readFileSync(new URL('../site/index.html', import.meta.url), 'utf8');
  const result = footerCopy(input);
  const footer = html => html.match(/<footer\b[\s\S]*?<\/footer>/i)[0];
  const links = html => [...footer(html).matchAll(/<a\b[^>]*>([\s\S]*?)<\/a>/gi)].map(m => m[1]);
  const previous = links(input), current = links(result);
  assert.equal(previous.length, 336);
  assert.equal(current.length, previous.length);
  assert.equal(current.filter((label, i) => label !== previous[i]).length, 144);
  assert.ok(footerCopy(result) === result);
  assert.ok(input.replace(footer(input), '') === result.replace(footer(result), ''));
  for (const selector of [/<[^>]+>/g, /<h[1-6]\b[^>]*>[\s\S]*?<\/h[1-6]>/gi]) {
    assert.deepEqual(footer(input).match(selector), footer(result).match(selector));
  }
  for (const expected of ['Préparer sa candidature', 'Décrire mon besoin', 'Annulation de mariage ou divorce ?',
    'Règlements d’urbanisme et droits des propriétaires', 'Autorisation de voyage en Europe (ETIAS)', 'Abitibi-Témiscamingue']) {
    assert.ok(current.includes(expected), expected);
  }
  assert.ok(!current.some(label => /mairage|ubranisme|ETIAS.*ETIAS|Harcelement|Avocat delit|Regroupement familiale/.test(label)));
});

test('articles, scripts, embedded examples, other footers and partial matches are untouched', () => {
  const link = '<a href="/mairage/">Harcelement psychologique</a>';
  const sample = '<footer data-elementor-type="footer">' + link + '</footer>';
  const keep = '<main>' + link + '</main><footer>' + link + '</footer><script>' + sample + '</script><!--' + sample + '-->';
  const inner = '<h2>' + link + '</h2><script>' + link + '</script><a>Harcelement psychologique au travail</a>';
  const start = keep + '<footer data-elementor-type="footer">' + inner;
  assert.equal(footerCopy(start + link + '</footer>'), start + '<a href="/mairage/">Harcèlement psychologique</a></footer>');
});

