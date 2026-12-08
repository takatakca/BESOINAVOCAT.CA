// Lot 82 : demande « Mes renseignements » (copie, correction, suppression) depuis le compte, par le service à la clientèle.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

test('lot 82: a person files a privacy request from the portal; it lands in the team queue under its own category', async () => {
  const USERS = { client: { subject: 'client-fictif', tenantId: 't', product: 'besoinavocat', active: true }, agent: { subject: 'agent-fictif', tenantId: 't', product: 'besoinavocat', active: true } };
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-privacy-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const o = await req('/api/support', 'client');
    assert.equal(o.json.categories.confidentialite, 'Mes renseignements personnels');
    const made = await req('/api/support', 'client', 'POST', { category: 'confidentialite', title: 'Mes renseignements personnels', body: 'Je demande une copie de mes renseignements.' });
    assert.equal(made.status, 201);
    const queue = (await req('/api/support', 'agent')).json.queue;
    assert.deepEqual(queue.map(t => [t.category, t.priority]), [['confidentialite', 'normale']]);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 82: « Sécurité de mon compte » offers the privacy request, prefilled, and links the deletion page', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(live, /data-live-action="support-privacy"/u);
  assert.match(live, /support\.preset = 'confidentialite'/u);
  assert.match(live, /href="\/suppression-compte"/u);
});
