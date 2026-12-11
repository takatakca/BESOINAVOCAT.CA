// Lot 104 : « Sécurité de mon compte » montre aux autres membres qu'un avocat de leur dossier a changé de nom.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
  autre: { subject: 'autre-client', tenantId: 'takatak', product: 'besoinavocat', active: true },
};

test('lot 104: the other members see old and new names in their security panel; the lawyer and outsiders do not', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-renact-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => USERS[tk] ?? null, env: { BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const req = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
  await req('/api/lawyer/activate', 'avocate', { name: 'Me Hélène Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
  const caseId = (await req('/api/cases', 'client', { title: 'Dossier fictif' })).case.id;
  await req('/api/cases', 'autre', { title: 'Autre dossier' });
  const invite = await req(`/api/cases/${caseId}/invitations`, 'client', {});
  await req('/api/lawyer/join', 'avocate', { code: invite.code });
  await req('/api/lawyer/profile', 'avocate', { name: 'ME HELENE FICTIVE', barNumber: '123456-7', firm: 'Cabinet fictif' });
  assert.deepEqual((await req('/api/security/activity', 'client')).renames, [], 'a cosmetic fix is not listed');
  await req('/api/lawyer/profile', 'avocate', { name: 'Me Autre Nom', barNumber: '123456-7', firm: 'Cabinet fictif' });
  const client = await req('/api/security/activity', 'client');
  assert.deepEqual(client.renames.map(r => [r.from, r.to, r.caseTitle]), [['ME HELENE FICTIVE', 'Me Autre Nom', 'Dossier fictif']]);
  assert.deepEqual((await req('/api/security/activity', 'avocate')).renames, []);
  assert.deepEqual((await req('/api/security/activity', 'autre')).renames, []);
});

test('lot 104: the security panel has a name-change section under arrivals', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  const panel = live.slice(live.indexOf('async function paintSecurity'));
  assert.ok(panel.indexOf('Arrivées dans vos dossiers') < panel.indexOf('Changements de nom dans vos dossiers'));
  assert.ok(panel.indexOf('Changements de nom dans vos dossiers') < panel.indexOf('Votre activité</h3>'));
});
