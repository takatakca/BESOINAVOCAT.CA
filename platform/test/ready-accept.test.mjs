// Lot 47 : accepter un dossier prêt depuis le tableau de bord. Côté serveur, rien ne change sauf le message à la
// personne : un nom d'avocat déjà saisi avec « Me » ne devient pas « Me Me ». Côté tableau de bord, le récapitulatif
// et l'appel sont vérifiés dans cockpit.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = { client: { subject: 'client-fictif', tenantId: 't1', product: 'besoinavocat', active: true }, avocate: { subject: 'avocate-fictive', tenantId: 't1', product: 'besoinavocat', active: true } };

test('lot 47: the acceptance message names the lawyer once, even when the name already starts with « Me »', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-ready-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const now = new Date().toISOString();
    await app.store.db.prepare("INSERT INTO lawyer_accounts (subject, tenantId, email, name, barNumber, firm, active, createdAt, updatedAt, source) VALUES (?,?,?,?,?,?,1,?,?,'signup')").run('avocate-fictive', 't1', 'avocate@exemple.test', 'Me Jeanne Fictive', '000000', 'Cabinet fictif', now, now);
    const created = await req('/api/cases', 'client', 'POST', { title: 'Bail fictif', domain: 'civil', summary: 'Réparations non faites.' });
    assert.equal(created.status, 201);
    assert.equal((await req(`/api/cases/${created.json.case.id}/ready`, 'client', 'POST', {})).json.profile.status, 'pret');
    const ready = await req('/api/lawyer/ready-cases', 'avocate');
    assert.equal(ready.status, 200);
    assert.equal(ready.json.cases.length, 1);
    const accepted = await req('/api/lawyer/accept', 'avocate', 'POST', { caseId: created.json.case.id });
    assert.equal(accepted.status, 200);
    const details = await req(`/api/cases/${created.json.case.id}`, 'client');
    assert.match(details.json.messages.at(-1).body, /^Me Jeanne Fictive a accepté votre dossier \(Civil et contrats\)\./u);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});
