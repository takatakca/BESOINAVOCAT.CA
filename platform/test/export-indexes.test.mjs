// Lot 102 : la copie de mes renseignements lit les messages et le temps d'une personne par index, sans parcourir
// tous les dossiers du portail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createStore } from '../lib/store.mjs';

test('lot 102: author queries of the export use the author indexes', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-idx-'));
  const store = createStore({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs') });
  t.after(async () => { store.close?.(); await rm(dir, { recursive: true, force: true }); });
  const plan = async query => (await store.db.prepare(`EXPLAIN QUERY PLAN ${query}`).all('t', 's')).map(r => r.detail).join(' | ');
  assert.match(await plan('SELECT caseId, body, createdAt FROM messages WHERE tenantId=? AND authorSubject=? ORDER BY createdAt LIMIT 1000'), /USING INDEX messages_author/u);
  assert.match(await plan('SELECT caseId, description, minutes, status, createdAt FROM time_entries WHERE tenantId=? AND authorSubject=? ORDER BY createdAt LIMIT 1000'), /USING INDEX time_author/u);
  assert.doesNotMatch(await plan('SELECT caseId, body, createdAt FROM messages WHERE tenantId=? AND authorSubject=? ORDER BY createdAt LIMIT 1000'), /TEMP B-TREE/u);
});
