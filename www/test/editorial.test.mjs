import { readFileSync } from 'node:fs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { editorial } from '../editorial.mjs';

const source = page => readFileSync(new URL('../site' + page + 'index.html', import.meta.url), 'utf8');
const render = page => editorial(source(page), page);
const text = s => s.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
const pages = ['/', '/faq/', '/professionnels/', '/demande/', '/logement/', '/faillite-et-insolvabilite/', '/tableau-de-bord/', '/recrutement/'];

test('editorial changes are scoped, repeatable and leave forms, scripts, existing destinations and classes intact', () => {
  const frozen = /<script\b(?![^>]*application\/ld\+json)[^>]*>[\s\S]*?<\/script>|<(?:input|form|button|textarea|select)\b[^>]*>|\bclass="[^"]*"|\bhref="(?!#preparer-candidature")[^"]*"/gi;
  for (const path of pages) {
    const raw = source(path), result = editorial(raw, path);
    assert.ok(result !== raw, path);
    assert.ok(editorial(result, path) === result, 'stable second pass on ' + path);
    assert.ok(editorial(raw, path + 'index.html') === result, 'path alias ' + path);
    assert.deepEqual(result.match(frozen), raw.match(frozen), path);
    assert.equal((result.match(/<a\b/g) || []).length, (raw.match(/<a\b/g) || []).length, path);
  }
  const untouched = '<a title="Immobiler">Immobiler</a><script>let x="Immobiler";</script><footer>Immobiler</footer>';
  assert.equal(editorial(untouched, '/other/'), untouched);
  assert.equal(editorial(untouched, '/demande/'), untouched.replace('>Immobiler</a>', '>Immobilier</a>'));
});

for (const [page, count] of [['/faq/', 8], ['/recrutement/', 9]]) {
  test(page + ' structured FAQ contains exactly the visible public guidance', () => {
    const result = render(page);
    const json = result.match(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/i);
    const schema = JSON.parse(json[1]);
    const items = [...result.matchAll(/<details\b[^>]*>\s*<summary\b[^>]*>([\s\S]*?)<\/summary>([\s\S]*?)<\/details>/gi)];
    assert.equal(schema['@type'], 'FAQPage');
    assert.equal(items.length, count);
    assert.equal(schema.mainEntity.length, count);
    items.forEach(([, q, a], i) => {
      assert.equal(schema.mainEntity[i].name, text(q));
      assert.equal(schema.mainEntity[i].acceptedAnswer.text, text(a));
    });
    assert.ok(!/6 000|1 300|30 à 40|15 refus|10 refus|5 refus|OBTENIR DES OFFRES/.test(result));
  });
}

test('the guide has two usable local links and does not solicit a CV', () => {
  const result = render('/recrutement/');
  assert.equal((result.match(/href="#preparer-candidature"/g) || []).length, 2);
  assert.equal((result.match(/id="preparer-candidature"/g) || []).length, 1);
  assert.ok(result.includes('Cette page ne collecte aucun CV'));
});

test('the first visit sets realistic expectations and defers the mandate to the professional', () => {
  for (const path of ['/', '/professionnels/', '/tableau-de-bord/']) {
    const html = render(path);
    assert.ok(!/tarif à définir|100 \$ CA|300 \$ CA|new leads|connexion non activée|futur tableau de bord|à connecter|services IA à raccorder|en préparation/i.test(html), path);
    assert.ok(html.includes('mandat'), path);
  }
  assert.ok(render('/professionnels/').includes('vérification des conflits'));
  assert.ok(render('/faq/').includes('sans attendre une réponse du portail'));
});

test('the domain chooser keeps its 16 destinations and accurate labels', () => {
  const chooser = render('/demande/');
  assert.ok(!/jeuneesse|Immobiler/.test(chooser));
  assert.equal((chooser.match(/<a [^>]*href="https:\/\/besoinavocat\.ca\/[^"]+" rel="nofollow">/g) || []).length, 16);
  assert.ok(render('/logement/').includes('Besoin d’un avocat en droit du logement ?'));
  assert.ok(render('/faillite-et-insolvabilite/').includes('Besoin d’un avocat en faillite et insolvabilité ?'));
  assert.equal(editorial("<h2>Besoin d'un avocat en droits et liberté?</h2>", '/droits-et-libertes/'),
    '<h2>Besoin d’un avocat en droits et libertés ?</h2>');
});

test('about and housing pages make no unsupported volume, affiliation or speed claims', () => {
  const about = render('/a-propos/');
  assert.ok(about.includes('Les limites du service') && about.includes('Une demande ne garantit aucune prise en charge'));
  assert.ok(!/Juripop|100 000|fondée en 2019/.test(about));
  assert.ok(!render('/logement/').includes('gratuitement et rapidement!'));
  assert.ok(!render('/lawyer-tenancy-law/').includes('Besoinavocat.ca will connect'));
});
