// Lot 56 : les fichiers du portail sont envoyés compressés (brotli ou gzip), sans changer leur contenu.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { request } from 'node:http';
import { brotliDecompressSync, gunzipSync } from 'node:zlib';
import { createApp, compressAsset } from '../server.mjs';

const get = (port, route, headers = {}) => new Promise((resolve, reject) => {
  const req = request({ host: '127.0.0.1', port, path: route, headers }, res => { const parts = []; res.on('data', c => parts.push(c)); res.on('end', () => resolve({ status: res.statusCode, headers: res.headers, body: Buffer.concat(parts) })); });
  req.on('error', reject); req.end();
});

test('lot 56: app.js is served brotli or gzip when accepted, identical once decoded, plain otherwise; ETag 304 still works', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-gzip-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async () => null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const port = (await app.address()).port;
    const original = await readFile(new URL('../public/app.js', import.meta.url));
    const br = await get(port, '/app.js', { 'Accept-Encoding': 'gzip, deflate, br' });
    assert.equal(br.status, 200);
    assert.equal(br.headers['content-encoding'], 'br');
    assert.equal(br.headers.vary, 'Accept-Encoding');
    assert.ok(br.body.length < original.length / 3, `brotli ${br.body.length} vs ${original.length}`);
    assert.ok(brotliDecompressSync(br.body).equals(original));
    const gz = await get(port, '/styles.css', { 'Accept-Encoding': 'gzip' });
    assert.equal(gz.headers['content-encoding'], 'gzip');
    assert.ok(gunzipSync(gz.body).equals(await readFile(new URL('../public/styles.css', import.meta.url))));
    const plain = await get(port, '/app.js');
    assert.equal(plain.headers['content-encoding'], undefined);
    assert.ok(plain.body.equals(original));
    const again = await get(port, '/app.js', { 'Accept-Encoding': 'br', 'If-None-Match': br.headers.etag });
    assert.equal(again.status, 304);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 56: images and tiny files are never recompressed', () => {
  assert.equal(compressAsset(Buffer.alloc(5000), 'image/png', 'br'), null);
  assert.equal(compressAsset(Buffer.from('x'), 'text/css', 'br'), null);
  assert.equal(compressAsset(Buffer.alloc(5000, 97), 'text/css', 'identity').encoding, null);
});
