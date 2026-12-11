// Lot 95 : la personne télécharge une copie de ses renseignements (JSON); aucun secret n'y est, rien de ce qu'une
// autre personne a écrit n'y est copié, et le téléchargement est noté dans « Votre activité ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const users = { client: { subject: 'client-1', tenantId: 'tenant-a', product: 'besoinavocat', active: true }, avocat: { subject: 'avocat-1', tenantId: 'tenant-a', product: 'besoinavocat', active: true } };

test('lot 95: my data export has my account, cases, my own messages and activity, and no secret', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-export-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null, env: { BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const call = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const caseId = (await (await call('/api/cases', 'client', { title: 'Dossier fictif', reference: 'FIC-1' })).json()).case.id;
  await call('/api/lawyer/activate', 'avocat', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
  const invite = await (await call(`/api/cases/${caseId}/invitations`, 'client', {})).json();
  await call('/api/lawyer/join', 'avocat', { code: invite.code });
  await call(`/api/cases/${caseId}/messages`, 'client', { body: 'Mon message à moi' });
  await call(`/api/cases/${caseId}/messages`, 'avocat', { body: 'Message de l’avocate' });
  await call('/api/support', 'client', { category: 'dossier', title: 'Une question', body: 'Ma question' });

  const response = await call('/api/me/export', 'client');
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /^application\/json/u);
  assert.equal(response.headers.get('content-disposition'), 'attachment; filename="mes-renseignements-besoinavocat.json"');
  assert.equal(response.headers.get('cache-control'), 'no-store');
  const raw = await response.text();
  const data = JSON.parse(raw);
  assert.equal(data.format, 'BesoinAvocat · copie de mes renseignements · v1');
  assert.equal(data.compte.identifiant, 'client-1');
  assert.deepEqual(data.dossiers.map(d => [d.title, d.reference, d.role]), [['Dossier fictif', 'FIC-1', 'client']]);
  assert.deepEqual(data.ecrits.messages.map(m => m.body), ['Mon message à moi'], 'only what I wrote');
  assert.doesNotMatch(raw, /Message de l’avocate/u);
  assert.deepEqual(data.demandesDAide.map(d => [d.title, d.messages[0].de, d.messages[0].body]), [['Une question', 'Vous', 'Ma question']]);
  assert.ok(data.activite.some(a => a.action === 'case.created' || a.action.startsWith('case.')), 'my activity');
  for (const secret of ['codeHash', 'tokenHash', '"token"', 'p256dh', 'endpoint', 'deviceHash', 'keepKey', 'customerId', 'subscriptionId', invite.code]) assert.ok(!raw.includes(secret), secret);

  const lawyer = await (await call('/api/me/export', 'avocat')).json();
  assert.equal(lawyer.compte.avocat.barNumber, '123456-7');
  assert.deepEqual(lawyer.dossiers.map(d => d.role), ['lawyer']);
  assert.deepEqual(lawyer.ecrits.messages.map(m => m.body), ['Message de l’avocate']);

  const activity = await (await call('/api/security/activity', 'client')).json();
  assert.ok(activity.mine.some(m => m.action === 'privacy.exported' && m.label === 'Copie de vos renseignements téléchargée'));
  assert.equal((await call('/api/me/export?x=1', 'client')).status, 400);
  assert.equal((await fetch(base + '/api/me/export')).status, 401);
});

test('lot 95: the security panel offers the download', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  // Lot 98 : bouton qui télécharge par l'API (refus affichés en clair).
  assert.match(live, /<button type="button" class="button small" data-live-action="privacy-export">\$\{icon\('download'\)\}Télécharger mes renseignements<\/button>/u);
});
