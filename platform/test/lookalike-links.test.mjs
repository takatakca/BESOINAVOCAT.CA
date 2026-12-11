// Lot 87 : l'avertissement de lien lit l'adresse exacte; un lien qui imite besoinavocat.ca est signalé en nommant le vrai site.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const src = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const block = src.slice(src.indexOf('  const CAUTION = ['), src.indexOf('  // Lot 58 :'));
const note = new Function('esc', 'icon', `${block}; return cautionNote;`)(s => s, () => '');

test('lot 87: links to besoinavocat.ca and its subdomains carry no warning', () => {
  assert.equal(note('Voir https://portail.besoinavocat.ca/#case/x'), '');
  assert.equal(note('Voir https://besoinavocat.ca/securite et www.besoinavocat.ca'), '');
  assert.equal(note('https://PORTAIL.BesoinAvocat.ca./aide'), '');
});

test('lot 87: a lookalike address gets the strong warning naming the real site', () => {
  for (const [body, host] of [
    ['Payez ici https://besoinavocat.ca.paiement-rapide.test/login', 'besoinavocat.ca.paiement-rapide.test'],
    ['https://besoinavocat.ca@pirate.test/x', 'pirate.test'],
    ['Connectez-vous : https://besoin-avocat.test', 'besoin-avocat.test'],
    ['www.besoinav0cat.test/code', 'besoinav0cat.test'],
    ['http://portail-besoinavocat.ca/', 'portail-besoinavocat.ca'],
    ['https://xn--besinavocat-xyz.ca', 'xn--besinavocat-xyz.ca'],
  ]) {
    const out = note(body);
    assert.match(out, /imite l’adresse de BesoinAvocat/u, body);
    assert.ok(out.includes(host), `${body} → ${host}`);
    assert.doesNotMatch(out, /lien vers un autre site/u, 'one warning, not two');
  }
});

test('lot 87: an ordinary outside link keeps the gentle warning', () => {
  assert.match(note('Voir https://www.justice.gouv.qc.ca/'), /lien vers un autre site/u);
  assert.doesNotMatch(note('Voir https://www.justice.gouv.qc.ca/'), /imite/u);
  assert.equal(note('Bonjour, voici la pièce.'), '');
});
