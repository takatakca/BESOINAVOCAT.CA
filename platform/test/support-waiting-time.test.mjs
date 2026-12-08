// Lot 100 : l'équipe voit depuis quand une personne attend une réponse; la personne ne le voit jamais.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const users = { agent: { subject: 'agent', tenantId: 't', product: 'besoinavocat', active: true }, client: { subject: 'client', tenantId: 't', product: 'besoinavocat', active: true } };

test('lot 100: waitingSince follows the first unanswered message, ignores internal notes, and stays team-only', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-wait-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const call = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
  const created = await call('/api/support', 'client', { category: 'acces', title: 'Code', body: 'Premier message.' });
  const id = created.ticket.id;
  assert.equal(created.ticket.waitingSince, undefined, 'never shown to the person');
  await call(`/api/support/${id}/messages`, 'client', { body: 'Deuxième message.' });
  await call(`/api/support/${id}/messages`, 'agent', { body: 'Note.', internal: true });
  const first = (await call(`/api/support/${id}`, 'agent')).messages[0].at;
  let queue = await call('/api/support', 'agent');
  assert.equal(queue.queue[0].waitingSince, first, 'a note is not an answer');
  assert.equal(queue.counts.oldestWaitingSince, first);
  await call(`/api/support/${id}/messages`, 'agent', { body: 'Réponse.' });
  queue = await call('/api/support', 'agent');
  assert.equal(queue.queue[0].waitingSince, null);
  assert.equal(queue.counts.oldestWaitingSince, null);
  await call(`/api/support/${id}/messages`, 'client', { body: 'Encore une question.' });
  const thread = await call(`/api/support/${id}`, 'agent');
  queue = await call('/api/support', 'agent');
  assert.equal(queue.queue[0].waitingSince, thread.messages.at(-1).at, 'restarts at the first message after the answer');
  const mine = await call('/api/support', 'client');
  assert.equal(mine.tickets[0].waitingSince, undefined);
  assert.equal(mine.counts, undefined);
});

test('lot 100: the queue shows how long each person has waited, red after 24 h', async () => {
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(live, /pill\(waitedHours\(t\.waitingSince\) >= 24 \? 'late' : 'wait'/u);
  assert.match(live, /la plus ancienne attend/u);
});
