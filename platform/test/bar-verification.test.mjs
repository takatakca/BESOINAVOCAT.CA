// Lot 58 : l'équipe vérifie le numéro de membre du Barreau des avocats; les clients voient « Membre du Barreau vérifié ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  agent: { subject: 'agent-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};

test('lot 58: support verifies a lawyer’s Barreau number; the dossier shows barVerified; a new number resets it; nobody else can do it', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-bar-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']), BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const activated = await req('/api/lawyer/activate', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
    assert.equal(activated.status, 201);
    assert.equal(activated.json.account.barStatus, 'pending');
    const created = await req('/api/cases', 'client', 'POST', { title: 'Dossier fictif' });
    const caseId = created.json.case?.id ?? created.json.id;
    const invite = await req(`/api/cases/${caseId}/invitations`, 'client', 'POST', {});
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: invite.json.code })).status, 200);
    const before = await req(`/api/cases/${caseId}`, 'client');
    assert.equal(Object.values(before.json.people).find(p => p.name === 'Me Avocate Fictive').barVerified, false, 'lot 76: the client sees the number is not verified yet');

    assert.equal((await req('/api/support/lawyers', 'client')).status, 404, 'a client never sees the queue');
    assert.equal((await req('/api/support/lawyers', 'avocate')).status, 404);
    const queue = await req('/api/support/lawyers', 'agent');
    assert.equal(queue.status, 200);
    assert.deepEqual(queue.json.lawyers.map(l => [l.name, l.barNumber, l.barStatus]), [['Me Avocate Fictive', '123456-7', 'pending']]);
    assert.equal((await req('/api/support/lawyers/avocate-fictive/bar', 'avocate', 'POST', { result: 'verified' })).status, 404, 'a lawyer cannot verify herself');
    assert.equal((await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'peut-etre' })).status, 400);
    const ok = await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'verified' });
    assert.deepEqual(ok.json, { subject: 'avocate-fictive', barStatus: 'verified' });
    const after = await req(`/api/cases/${caseId}`, 'client');
    assert.equal(Object.values(after.json.people).find(p => p.name === 'Me Avocate Fictive').barVerified, true);
    assert.equal((await req('/api/lawyer/me', 'avocate')).json.account.barStatus, 'verified');

    const same = await req('/api/lawyer/profile', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Nouveau cabinet' });
    assert.equal(same.json.account.barStatus, 'verified', 'same number keeps the check');
    const changed = await req('/api/lawyer/profile', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '999999-9', firm: 'Nouveau cabinet' });
    assert.equal(changed.json.account.barStatus, 'pending', 'a new number must be verified again');
    const rejected = await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'rejected' });
    assert.equal(rejected.json.barStatus, 'rejected');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
