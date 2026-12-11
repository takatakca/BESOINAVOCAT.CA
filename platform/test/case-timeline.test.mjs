// Chronologie : chemin de données léger (certification passe 1, lenteurs ~10–15 s).
// La chronologie n'a besoin que des colonnes qu'elle affiche ; details() décorait
// chaque pièce (même empreinte, métadonnées d'import) avec une requête par pièce.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { createStore } from '../lib/store.mjs';
import { createCaseTimeline } from '../lib/case-timeline.mjs';

const alice = { tenantId: 'tenant-a', subject: 'alice' };
const insertDocument = (store, caseId, id, name, versionNumber = 1, createdAt = new Date().toISOString()) => store.db.prepare(
  'INSERT INTO documents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(id, 'tenant-a', caseId, id, null, versionNumber,
  name, 'application/pdf', createHash('sha256').update(id).digest('hex'), 100, 'original', `source ${id}`,
  `Texte extrait de ${name}.`, 'a_verifier', createdAt, 'alice');

test('timeline reads only the columns it shows and still lists every event, newest first', async t => {
  const directory = mkdtempSync(join(tmpdir(), 'ba-timeline-'));
  const store = createStore({ dbPath: join(directory, 'db.sqlite'), blobDir: join(directory, 'blobs') });
  t.after(async () => { await store.close(); rmSync(directory, { recursive: true, force: true }); });
  const c = await store.createCase(alice, { title: 'Synthetic', reference: 'SYN' });
  const base = Date.now();
  insertDocument(store, c.id, 'doc-a', 'Première pièce.pdf', 1, new Date(base + 1000).toISOString());
  insertDocument(store, c.id, 'doc-b', 'Deuxième pièce.pdf', 2, new Date(base + 2000).toISOString());

  const data = await store.timelineData(alice, c.id);
  assert.equal(data.role, 'client');
  assert.deepEqual(Object.keys(data.documents[0]).sort(), ['createdAt', 'createdBy', 'id', 'name', 'reviewStatus', 'versionNumber']);
  assert.equal(data.documents[0].downloadUrl, undefined, 'no decoration in the light path');
  assert.equal(data.documents[0].duplicateOf, undefined);

  const detail = await store.details(alice, c.id);
  assert.ok(detail.documents[0].downloadUrl, 'the workspace path still decorates');

  const timeline = createCaseTimeline({ store, deadlines: null, documentRequests: null, communications: null, telephony: null, video: null, signatures: null });
  const listed = await timeline.list(alice, c.id);
  assert.equal(listed.total, 3, 'case opening plus two documents');
  assert.equal(listed.role, 'client');
  assert.ok(listed.events[0].title.includes('Deuxième pièce.pdf'));
  assert.ok(listed.events[0].title.includes('Nouvelle version'));
  assert.ok(listed.events.some(event => event.type === 'dossier' && event.title === 'Dossier ouvert'));
  assert.equal(listed.counts.piece, 2);
});
