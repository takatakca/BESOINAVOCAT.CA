// Lot 63 : budget de requêtes par compte et par minute (anti-abus, anti-robot).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp, createRequestBudget } from '../server.mjs';

test('lot 63: each account has its own budget per minute; the next minute starts fresh', () => {
  let now = 120_000;
  const budget = createRequestBudget({ clock: () => now, reads: 3, writes: 2 });
  const a = { tenantId: 't', subject: 'a' }, b = { tenantId: 't', subject: 'b' };
  const headers = {}; const res = { setHeader: (k, v) => { headers[k] = v; } };
  budget.take(a, 'write', res); budget.take(a, 'write', res);
  assert.throws(() => budget.take(a, 'write', res), e => e.status === 429 && e.code === 'RATE_LIMIT');
  assert.equal(headers['Retry-After'], '60');
  budget.take(b, 'write', res);
  budget.take(a, 'read', res);
  now += 60_000;
  budget.take(a, 'write', res);
});

test('lot 63: over the write budget the API answers 429 with Retry-After, reads keep working', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-rate-'));
  const users = { a: { subject: 'a-fictif', tenantId: 't1', product: 'besoinavocat', active: true } };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => users[t] ?? null, env: { BESOINAVOCAT_RATE_WRITES: '3' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const post = () => fetch(`${base}/api/cases`, { method: 'POST', headers: { Authorization: 'Bearer a', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify({ title: 'Dossier fictif' }) });
    for (let i = 0; i < 3; i += 1) assert.equal((await post()).status, 201);
    const limited = await post();
    assert.equal(limited.status, 429);
    assert.ok(Number(limited.headers.get('retry-after')) >= 1);
    assert.equal((await limited.json()).error?.code ?? 'RATE_LIMIT', 'RATE_LIMIT');
    assert.equal((await fetch(`${base}/api/cases`, { headers: { Authorization: 'Bearer a' } })).status, 200);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
