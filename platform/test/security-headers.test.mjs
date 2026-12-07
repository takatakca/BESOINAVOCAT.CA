// Lot 84 : en-têtes de sécurité sur toutes les réponses (pages, API, fichiers statiques).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

test('lot 84: every response carries HSTS, COOP, CORP and the earlier headers', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-headers-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async () => null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    for (const route of ['/', '/avocat', '/styles.css', '/app.js', '/api/health', '/api/me', '/nexiste-pas']) {
      const r = await fetch(base + route); await r.arrayBuffer();
      assert.equal(r.headers.get('strict-transport-security'), 'max-age=31536000', route);
      assert.equal(r.headers.get('cross-origin-opener-policy'), 'same-origin', route);
      assert.equal(r.headers.get('cross-origin-resource-policy'), 'same-origin', route);
      assert.equal(r.headers.get('x-frame-options'), 'DENY', route);
      assert.equal(r.headers.get('x-content-type-options'), 'nosniff', route);
      assert.match(r.headers.get('content-security-policy'), /default-src 'none'/u, route);
    }
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 84: no page relies on window.opener (COOP same-origin would cut it)', async () => {
  for (const file of ['app.js', 'live.js', 'avocat.js', 'integrations-callback.js', 'workspace.js', 'office.js']) {
    const js = await readFile(new URL(`../public/${file}`, import.meta.url), 'utf8');
    assert.doesNotMatch(js, /window\.opener|\bopener\./u, file);
  }
});
