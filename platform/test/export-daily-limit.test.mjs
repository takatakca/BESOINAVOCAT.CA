// Lot 98 : au plus 5 copies de mes renseignements par 24 heures (anti-aspiration d'un compte par une session volée).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { EXPORTS_PER_DAY } from '../lib/personal-export.mjs';

const users = { a: { subject: 'client-a', tenantId: 'tenant-a', product: 'besoinavocat', active: true }, b: { subject: 'client-b', tenantId: 'tenant-a', product: 'besoinavocat', active: true } };

test('lot 98: the sixth export in 24 h is refused with 429 and Retry-After; other people are not affected', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-export-limit-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const get = token => fetch(base + '/api/me/export', { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(EXPORTS_PER_DAY, 5);
  for (let i = 0; i < EXPORTS_PER_DAY; i++) assert.equal((await get('a')).status, 200, `export ${i + 1}`);
  const refused = await get('a');
  assert.equal(refused.status, 429);
  assert.equal(refused.headers.get('retry-after'), '3600');
  const body = await refused.json();
  assert.equal(body.error?.code ?? body.code, 'EXPORT_LIMIT');
  assert.equal((await get('b')).status, 200, 'another person still can');
});

test('lot 98: the settings button downloads through the API so a refusal is shown in plain words', async () => {
  const { readFile } = await import('node:fs/promises');
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.doesNotMatch(live, /href="\/api\/me\/export"/u);
  assert.match(live, /data-live-action="privacy-export"/u);
  assert.match(live, /api\('\/api\/me\/export', \{ asBlob: true, rateRetried: true \}\)/u);
});
