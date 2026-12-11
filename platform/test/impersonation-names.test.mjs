// Lot 89 : un nom (personne ou avocat) ne peut pas imiter BesoinAvocat ou son équipe; un cabinet peut s'appeler
// « Services juridiques … » mais jamais reprendre la marque.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { displayName } from '../lib/validation.mjs';

test('lot 89: displayName refuses brand and staff impersonation, accepts real names', () => {
  for (const name of ['BesoinAvocat', 'Service à la clientèle', 'Équipe Besoin Avocat', 'Support BesoinAvocat', 'B.e.s.o.i.n-Avocat', 'Besoinav0cat inc.', 'Sécurité du compte', 'Admin', 'Modération', 'TAKATAK', 'Customer Service']) {
    assert.throws(() => displayName(name), e => e.status === 400 && /BesoinAvocat ou de son équipe/u.test(e.message), name);
  }
  assert.throws(() => displayName('Marie‮toh'), /caractères invisibles/u);
  for (const name of ['Marie Tremblay', 'Me Jean-François Côté', 'Ève Lacroix-Équivel', 'Adminah Diallo', 'Supportino Rossi', 'Me Avocate Fictive']) {
    assert.equal(displayName(name), name);
  }
  assert.equal(displayName('Services juridiques Tremblay', 'Cabinet', 160, { firm: true }), 'Services juridiques Tremblay');
  assert.throws(() => displayName('Cabinet BesoinAvocat', 'Cabinet', 160, { firm: true }), /BesoinAvocat/u);
  assert.equal(displayName(undefined, 'Cabinet', 160, { firm: true, optional: true }), '');
});

test('lot 89: the lawyer profile refuses an impersonating name or firm', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-names89-'));
  const users = { avocate: { subject: 'avocate', tenantId: 'takatak', product: 'besoinavocat', active: true } };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null, env: { BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const post = (route, body) => fetch(base + route, { method: 'POST', headers: { Authorization: 'Bearer avocate', 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' }, body: JSON.stringify(body) }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
  assert.equal((await post('/api/lawyer/activate', { name: 'Équipe BesoinAvocat', barNumber: '123456-7', firm: 'Cabinet fictif' })).status, 400);
  assert.equal((await post('/api/lawyer/activate', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'BesoinAvocat Légal' })).status, 400);
  assert.equal((await post('/api/lawyer/activate', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Services juridiques fictifs' })).status, 201);
  assert.equal((await post('/api/lawyer/profile', { name: 'Service à la clientèle', barNumber: '123456-7', firm: 'Services juridiques fictifs' })).status, 400);
  assert.equal((await post('/api/lawyer/profile', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Services juridiques fictifs' })).status, 200);
});
