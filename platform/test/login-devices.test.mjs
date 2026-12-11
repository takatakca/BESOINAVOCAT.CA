// Lot 57 : avis « Nouvelle connexion à votre compte » et liste des appareils dans « Sécurité de mon compte ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { createApp } from '../server.mjs';
import { createLoginDevices, deviceLabel } from '../lib/login-devices.mjs';

const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

test('lot 57: browser and system labels, never the IP', () => {
  assert.equal(deviceLabel(IPHONE), 'Safari sur iPhone');
  assert.equal(deviceLabel(WINDOWS), 'Chrome sur Windows');
  assert.equal(deviceLabel('Mozilla/5.0 (X11; Linux x86_64; rv:133.0) Gecko/20100101 Firefox/133.0'), 'Firefox sur Linux');
  assert.equal(deviceLabel(''), 'Navigateur sur appareil inconnu');
});

test('lot 57: the first device is noted silently; a never-seen device alerts the person once; the list is capped at 20', async () => {
  const db = new DatabaseSync(':memory:');
  const audits = [], alerts = [];
  let now = Date.UTC(2026, 10, 30, 22);
  const devices = createLoginDevices({ db, clock: () => now, audit: (u, c, action, t, d) => audits.push([action, d.label]), onNewDevice: (u, label) => alerts.push(label) });
  const me = { tenantId: 't1', subject: 'personne' };
  assert.equal((await devices.seen(me, WINDOWS)).first, true);
  assert.deepEqual(alerts, []);
  assert.equal((await devices.seen(me, WINDOWS)).known, true);
  assert.equal((await devices.seen(me, IPHONE)).known, false);
  assert.deepEqual(alerts, ['Safari sur iPhone']);
  assert.deepEqual(audits, [['security.new_device', 'Safari sur iPhone']]);
  await devices.seen(me, IPHONE);
  assert.equal(alerts.length, 1, 'a known device never alerts again');
  assert.equal((await devices.seen({ tenantId: 't1', subject: 'autre' }, IPHONE)).first, true, 'devices are per person');
  for (let i = 0; i < 25; i += 1) { now += 1000; await devices.seen(me, `Agent-${i}`); }
  assert.equal((await devices.list(me)).length, 20);
});

test('lot 57: opening the portal from a new browser shows up in « Sécurité de mon compte »', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-devices-'));
  const users = { a: { subject: 'personne-fictive', tenantId: 't1', product: 'besoinavocat', active: true } };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => users[t] ?? null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const me = ua => fetch(`${base}/api/me`, { headers: { Authorization: 'Bearer a', 'User-Agent': ua } });
    assert.equal((await me(WINDOWS)).status, 200);
    assert.equal((await me(IPHONE)).status, 200);
    const activity = await (await fetch(`${base}/api/security/activity`, { headers: { Authorization: 'Bearer a' } })).json();
    assert.deepEqual(activity.devices.map(d => d.label).sort(), ['Chrome sur Windows', 'Safari sur iPhone']);
    const entry = activity.mine.find(m => m.action === 'security.new_device');
    assert.equal(entry.label, 'Connexion depuis un nouvel appareil');
    assert.equal(entry.detail, 'Safari sur iPhone');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
