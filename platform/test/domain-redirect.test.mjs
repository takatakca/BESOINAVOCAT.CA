// Retrait du WordPress (décision du propriétaire, 1er décembre 2026) : besoinavocat.ca et www.besoinavocat.ca pointent
// sur le portail, qui les renvoie (301) vers portail.besoinavocat.ca, l'adresse où vivent la connexion Google, Stripe,
// les retours OAuth, l'app Android (assetlinks) et les notifications. Les anciens liens du WordPress arrivent au bon
// endroit; tout autre chemin arrive à l'accueil du portail.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { request } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp, domainRedirect } from '../server.mjs';

const PORTAL = 'https://portail.besoinavocat.ca';
const env = { APP_ORIGIN: PORTAL };

test('apex and www: the old WordPress links land on the right portal page', () => {
  const cases = [
    ['/', '/'],
    ['/?signup=1', '/?signup=1'],
    ['/demande', '/demande'],
    ['/demande/', '/demande/'],
    ['/demande?domaine=famille', '/demande?domaine=famille'],
    ['/tableau-de-bord/', '/?signup=1'],
    ['/tableau-de-bord', '/?signup=1'],
    ['/professionnels/', '/avocat'],
    ['/faq/', '/aide'],
    ['/avocat', '/avocat'],
    ['/forfaits', '/forfaits'],
    ['/confidentialite', '/confidentialite'],
    ['/api/health', '/api/health'],
    ['/.well-known/assetlinks.json', '/.well-known/assetlinks.json'],
    ['/wp-admin/', '/'],
    ['/wp-login.php?redirect_to=x', '/'],
    ['/2024/05/un-article/', '/'],
    ['/inconnu', '/'],
  ];
  for (const host of ['besoinavocat.ca', 'www.besoinavocat.ca', 'BesoinAvocat.ca:443', 'www.besoinavocat.ca.']) {
    for (const [url, target] of cases) {
      assert.deepEqual(domainRedirect({ host, url, method: 'GET' }, env), { status: 301, location: PORTAL + target }, `${host}${url}`);
    }
  }
});

test('apex: a form or API call keeps its method (308); HEAD is a plain 301', () => {
  assert.deepEqual(domainRedirect({ host: 'besoinavocat.ca', url: '/api/intake', method: 'POST' }, env), { status: 308, location: PORTAL + '/api/intake' });
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/', method: 'HEAD' }, env).status, 301);
});

test('portal host, local host, other hosts and a missing Host header are never redirected', () => {
  for (const host of ['portail.besoinavocat.ca', '127.0.0.1:3000', 'localhost', 'preview.besoinavocat.ca', 'mail.besoinavocat.ca', 'evil.besoinavocat.ca.example', '']) {
    assert.equal(domainRedirect({ host, url: '/demande' }, env), null, host || '(vide)');
  }
  assert.equal(domainRedirect({ url: '/' }, env), null);
  assert.equal(domainRedirect(undefined, env), null);
});

test('no open redirect: odd paths fall back to the portal home', () => {
  for (const url of ['//evil.example/x', '/\\evil.example', 'http://evil.example/', '/demande\\..', '/ space']) {
    assert.deepEqual(domainRedirect({ host: 'besoinavocat.ca', url }, env), { status: 301, location: PORTAL + '/' }, url);
  }
});

test('the target is APP_ORIGIN (https only); the host list can be changed or emptied', () => {
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/' }, {}).location, PORTAL + '/');
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/' }, { APP_ORIGIN: 'http://insecure.example' }).location, PORTAL + '/');
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/' }, { APP_ORIGIN: 'https://portail.example.ca/x' }).location, 'https://portail.example.ca/');
  // Si un jour l'adresse principale devient l'apex, l'apex ne se renvoie pas vers lui-même.
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/' }, { APP_ORIGIN: 'https://besoinavocat.ca' }), null);
  assert.equal(domainRedirect({ host: 'besoinavocat.ca', url: '/' }, { ...env, BESOINAVOCAT_REDIRECT_HOSTS: '' }), null);
  assert.equal(domainRedirect({ host: 'ancien.example.ca', url: '/' }, { ...env, BESOINAVOCAT_REDIRECT_HOSTS: 'ancien.example.ca, autre.example.ca' }).status, 301);
});

function get(port, host, url, method = 'GET') {
  return new Promise((resolve, reject) => {
    const req = request({ host: '127.0.0.1', port, path: url, method, headers: { host } }, res => {
      res.resume();
      res.on('end', () => resolve(res));
    });
    req.on('error', reject);
    req.end();
  });
}

test('server: apex requests get the redirect with security headers; the portal host is served normally', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-domain-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async () => null, env });
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { app.close(); await rm(dir, { recursive: true, force: true }); });
  const port = app.address().port;

  const moved = await get(port, 'besoinavocat.ca', '/tableau-de-bord/');
  assert.equal(moved.statusCode, 301);
  assert.equal(moved.headers.location, PORTAL + '/?signup=1');
  assert.equal(moved.headers['content-length'], '0');
  assert.match(moved.headers['strict-transport-security'], /max-age=/u);
  assert.equal((await get(port, 'www.besoinavocat.ca', '/demande')).headers.location, PORTAL + '/demande');
  assert.equal((await get(port, 'besoinavocat.ca', '/api/health')).headers.location, PORTAL + '/api/health');
  assert.equal((await get(port, 'besoinavocat.ca', '/api/intake', 'POST')).statusCode, 308);

  assert.equal((await get(port, 'portail.besoinavocat.ca', '/api/health')).statusCode, 200);
  assert.equal((await get(port, 'portail.besoinavocat.ca', '/demande')).statusCode, 200);
  assert.equal((await get(port, `127.0.0.1:${port}`, '/')).statusCode, 200);
});
