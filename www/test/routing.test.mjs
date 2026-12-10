import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { domainsOf } from '../routing.mjs';
const read = path => readFileSync(new URL('../site/' + path, import.meta.url), 'utf8');
const portal = createRequire(import.meta.url)('../../platform/public/demande.js');
const routes = domainsOf(read('index.html'));

test('D-056: all sixteen nested headings use the exact identifiers understood by the portal', () => {
  const paths = { 'famille-et-jeunesse': 'family', affaires: 'business', 'criminel-et-penal': 'criminal',
    immobilier: 'real-estate', 'immigration-et-citoyennete': 'immigration', administratif: 'administrative',
    'responsabilite-civile': 'liability', travail: 'employment', 'civil-general': 'civil', 'fiscalite-et-taxes': 'tax',
    logement: 'housing', succession: 'estates', 'droits-et-libertes': 'rights',
    'faillite-et-insolvabilite': 'insolvency', municipal: 'municipal', autres: 'other' };
  assert.equal(Object.keys(paths).length, 16);
  for (const [slug, id] of Object.entries(paths)) {
    const selected = routes.get('/' + slug + '/');
    assert.equal(selected, id, slug);
    assert.equal(portal.preselection('?domaine=' + selected).domain, id);
  }
});

test('each article exists, including legal aid, and no city or unrelated link is preselected', () => {
  const manifest = new Set(JSON.parse(read('manifest.json')).pages.filter(p => p.status === 200).map(p => p.path));
  assert.ok(routes.size >= 292);
  for (const [path, id] of routes) {
    assert.ok(manifest.has(path), path);
    assert.ok(Object.hasOwn(portal.DOMAINS, id));
  }
  assert.equal(routes.get('/garde-partagee-au-quebec/'), 'family');
  assert.equal(routes.get('/avocat-aide-juridique-2/'), 'other');
  for (const p of ['/', '/montreal/', '/laval/', '/avocat-aide-juridique/', '/faq/']) assert.equal(routes.has(p), false, p);
  assert.equal(domainsOf('<a href="/logement/">test</a>').size, 0);
});
