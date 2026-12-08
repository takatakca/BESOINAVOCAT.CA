// Lot 88 : scripts, styles, polices et icônes du portail sont revalidés (ETag, 304) au lieu d'être retéléchargés;
// la page de demande publique et les pages HTML restent no-store.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

test('lot 88: portal scripts, styles, fonts and icons answer 304 on a matching ETag; demande files and pages stay no-store', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-assets-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async () => null });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  for (const route of ['/app.js', '/avocat.js', '/avocat.css', '/avocats.js', '/forfaits.css', '/aide.css', '/styles.css', '/fonts/inter-latin.woff2', '/brand/besoinavocat-logo.png', '/icons/icon-192.png']) {
    const first = await fetch(base + route);
    assert.equal(first.status, 200, route);
    assert.equal(first.headers.get('cache-control'), 'no-cache', route);
    const etag = first.headers.get('etag');
    assert.match(etag, /^"[A-Za-z0-9_-]{27}"$/u, route);
    const body = Buffer.from(await first.arrayBuffer());
    const again = await fetch(base + route, { headers: { 'If-None-Match': etag } });
    assert.equal(again.status, 304, route);
    const third = await fetch(base + route);
    assert.equal(third.headers.get('etag'), etag, 'same file, same fingerprint');
    assert.deepEqual(Buffer.from(await third.arrayBuffer()), body);
  }
  for (const route of ['/demande.js', '/demande.css', '/demandes.js', '/demandes.css', '/', '/avocat', '/forfaits']) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, route);
    assert.equal(response.headers.get('cache-control'), 'no-store', route);
    assert.equal(response.headers.get('etag'), null, route);
  }
});
