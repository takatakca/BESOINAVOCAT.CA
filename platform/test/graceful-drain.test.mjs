// Lot 94 : à l'arrêt, le serveur continue de répondre pendant le délai de relais, /api/health dit draining: true (200, lot 97)
// et chaque réponse ferme sa connexion; ensuite il se ferme.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

test('lot 94: drain keeps answering for the delay, health says draining, then the server closes', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-drain-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async () => null });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  assert.equal((await fetch(base + '/api/health')).status, 200);
  const closed = app.drain(300);
  assert.equal(await app.isDraining(), true);
  const health = await fetch(base + '/api/health');
  assert.equal(health.status, 200, 'lot 97: no visible error while draining');
  const body = await health.json();
  assert.equal(body.status, 'ok');
  assert.equal(body.draining, true);
  assert.equal(health.headers.get('connection'), 'close');
  const page = await fetch(base + '/');
  assert.equal(page.status, 200, 'pages still served while draining');
  assert.equal(page.headers.get('connection'), 'close');
  await page.arrayBuffer();
  await closed;
  await assert.rejects(fetch(base + '/api/health'), 'closed after the delay');
  assert.equal(await app.drain(0), undefined, 'a second drain is harmless');
});

test('lot 94: SIGTERM drains for 5 s by default (BESOINAVOCAT_DRAIN_MS), SIGINT closes at once', async () => {
  const src = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(src, /app\.drain\(signal === 'SIGTERM' \? drainMs : 0\)\.then\(\(\) => process\.exit\(0\)\)/u);
  assert.match(src, /process\.env\.BESOINAVOCAT_DRAIN_MS\) : 5000;/u);
});

test('lot 97: idle connections outlive the proxy’s (Traefik keeps its own 90 s)', async () => {
  const src = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(src, /app\.keepAliveTimeout = 95_000;/u);
});
