// Lot 101 : la vérification du Barreau porte sur un nom ET un numéro. Changer le nom la relance; corriger une
// majuscule, un accent ou une espace ne la retire pas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  agent: { subject: 'agent-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};

test('lot 101: renaming a verified lawyer resets the Barreau verification; a cosmetic fix keeps it', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-barname-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => USERS[tk] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']), BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const req = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
  const profile = name => req('/api/lawyer/profile', 'avocate', { name, barNumber: '123456-7', firm: 'Cabinet fictif' });
  await req('/api/lawyer/activate', 'avocate', { name: 'Me Hélène Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
  await req('/api/support/lawyers/avocate-fictive/bar', 'agent', { result: 'verified' });
  assert.equal((await profile('me  helene   FICTIVE')).account.barStatus, 'verified', 'case, accents and spaces only');
  assert.equal((await profile('Me Hélène Fictive')).account.barStatus, 'verified');
  assert.equal((await profile('Me Autre Avocat')).account.barStatus, 'pending', 'a new name must be checked again');
  const queue = await req('/api/support/lawyers', 'agent');
  assert.deepEqual(queue.lawyers.map(l => [l.name, l.barStatus]), [['Me Autre Avocat', 'pending']]);
});

test('lot 101: the profile tells a verified lawyer that a rename relaunches the check', async () => {
  const js = await readFile(new URL('../public/avocat.js', import.meta.url), 'utf8');
  assert.match(js, /Changer votre nom ou ce numéro relance la vérification\./u);
});
