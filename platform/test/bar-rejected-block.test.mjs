// Lot 74 : un numéro du Barreau que l'équipe n'a pas pu confirmer bloque les nouveaux dossiers; un nouveau numéro relance la vérification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  agent: { subject: 'agent-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};

test('lot 74: a rejected Barreau number blocks joining and ready cases until a new number is given; current cases stay open', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-bar-block-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']), BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    assert.equal((await req('/api/lawyer/activate', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: '' })).status, 201);
    const first = (await req('/api/cases', 'client', 'POST', { title: 'Dossier actuel' })).json.case.id;
    const code1 = (await req(`/api/cases/${first}/invitations`, 'client', 'POST', {})).json.code;
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: code1 })).status, 200, 'pending: joining still works');

    assert.equal((await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'rejected' })).json.barStatus, 'rejected');
    const second = (await req('/api/cases', 'client', 'POST', { title: 'Nouveau dossier' })).json.case.id;
    const code2 = (await req(`/api/cases/${second}/invitations`, 'client', 'POST', {})).json.code;
    const refused = await req('/api/lawyer/join', 'avocate', 'POST', { code: code2 });
    assert.equal(refused.status, 403);
    assert.equal(refused.json.error.code ?? refused.json.code, 'BAR_REJECTED');
    assert.equal((await req('/api/lawyer/ready-cases', 'avocate')).status, 403);
    assert.equal((await req(`/api/cases/${first}`, 'avocate')).status, 200, 'the current case stays open');
    assert.equal((await req('/api/lawyer/me', 'avocate')).json.account.barStatus, 'rejected');

    const fixed = await req('/api/lawyer/profile', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '7654321', firm: '' });
    assert.equal(fixed.json.account.barStatus, 'pending', 'a corrected number is verified again');
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: code2 })).status, 200);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 74: the lawyer space shows the Barreau status and uses no inline style attribute (strict CSP)', async () => {
  const js = await readFile(new URL('../public/avocat.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /style="/u);
  assert.match(js, /Numéro du Barreau non confirmé/u);
  assert.match(js, /En attente de vérification par l’équipe BesoinAvocat/u);
});

test('lot 76: the client contact card says when the lawyer’s Barreau number is not verified yet', async () => {
  const js = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(js, /p\.barVerified === false/u);
  assert.match(js, /Numéro du Barreau pas encore vérifié par BesoinAvocat/u);
});
