// Lot 96 : l'équipe de soutien laisse des notes internes sur une demande; la personne ne les voit jamais (ni dans la
// demande, ni dans sa copie de renseignements), n'est pas avisée, et la demande reste « à répondre ».
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const users = { agent: { subject: 'agent', tenantId: 't', product: 'besoinavocat', active: true }, client: { subject: 'client', tenantId: 't', product: 'besoinavocat', active: true } };

test('lot 96: internal notes stay with the team', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-notes-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const call = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
  const created = await call('/api/support', 'client', { category: 'acces', title: 'Je ne reçois pas le code', body: 'Aucun code reçu.' });
  const id = created.json.ticket.id;
  const noted = await call(`/api/support/${id}/messages`, 'agent', { body: 'Vérifier les indésirables avec la personne.', internal: true });
  assert.equal(noted.status, 201);
  assert.equal(noted.json.messages.at(-1).internal, true);
  assert.equal(noted.json.ticket.status, 'ouvert', 'a note does not take the ticket');
  assert.equal(noted.json.ticket.awaitingTeam, true, 'still waiting for a real answer');
  const mine = await call(`/api/support/${id}`, 'client');
  assert.deepEqual(mine.json.messages.map(m => m.body), ['Aucun code reçu.']);
  assert.equal((await call(`/api/support/${id}/messages`, 'client', { body: 'x', internal: true })).status, 404, 'a requester cannot write internal notes');
  assert.equal((await call(`/api/support/${id}/messages`, 'agent', { body: 'x', internal: 'oui' })).status, 400);
  const answered = await call(`/api/support/${id}/messages`, 'agent', { body: 'Regardez dans vos courriels indésirables.' });
  assert.equal(answered.json.ticket.awaitingTeam, false);
  assert.deepEqual((await call(`/api/support/${id}`, 'client')).json.messages.map(m => m.body), ['Aucun code reçu.', 'Regardez dans vos courriels indésirables.']);
  const exported = await fetch(base + '/api/me/export', { headers: { Authorization: 'Bearer client' } }).then(r => r.text());
  assert.ok(!exported.includes('Vérifier les indésirables'), 'internal note never in the person’s copy');
  const activity = (await app.store.db.prepare("SELECT action FROM audit_events WHERE action LIKE 'support.ticket.%' ORDER BY createdAt, rowid").all()).map(r => r.action);
  assert.ok(await activity.includes('support.ticket.noted'));
});

test('lot 96: the team reply form offers the internal note box; notes are styled apart', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(live, /\$\{team && !t\.mine \? `<label class="check"><input type="checkbox" name="internal"> Note interne/u);
  assert.match(live, /data\.get\('internal'\) === 'on' \? \{ internal: true \} : \{\}/u);
  assert.match(live, /Note interne de l’équipe \(la personne ne la voit pas\)/u);
});
