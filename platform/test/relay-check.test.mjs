// Lot 110 : l'équipe de soutien teste le relais vidéo (TURN) d'un clic; personne d'autre n'obtient ces identifiants.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  agent: { subject: 'agent-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};

test('lot 110: only a support agent gets temporary TURN credentials for the relay check', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-relay-'));
  const env = { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']), BESOINAVOCAT_TURN_URLS: 'turn:203.0.113.5:3478?transport=udp,turn:203.0.113.5:3478?transport=tcp', BESOINAVOCAT_TURN_SECRET: 'x'.repeat(40) };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = token => fetch(`${base}/api/support/relay-check`, { headers: { Authorization: `Bearer ${token}` } }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    assert.equal((await req('client')).status, 404, 'a client never gets relay credentials');
    const ok = await req('agent');
    assert.equal(ok.status, 200);
    assert.equal(ok.json.relay, true);
    const turn = ok.json.iceServers.find(s => [].concat(s.urls).some(u => u.startsWith('turn:')));
    assert.ok(turn.username.endsWith(':relay-check') && turn.credential, 'temporary HMAC credentials');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 110: the support queue offers « Tester le relais vidéo », which forces a relay-only connection', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(live, /data-live-action="relay-check">\$\{icon\('video'\)\}Tester le relais vidéo<\/button>/u);
  assert.match(live, /iceTransportPolicy: 'relay'/u);
  assert.match(live, / typ relay /u);
});
