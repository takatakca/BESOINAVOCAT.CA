// Lot 80 : avis de service publié par l'équipe, affiché à toutes les personnes connectées du locataire.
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
  autre: { subject: 'autre-locataire', tenantId: 'ailleurs', product: 'besoinavocat', active: true },
};

test('lot 80: only the support team publishes a service notice; everyone in the tenant reads it; it expires or is removed', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-announce-'));
  let time = Date.parse('2026-12-01T05:00:00Z');
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), clock: () => time, authenticate: async t => USERS[t] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    assert.deepEqual((await req('/api/announcement', 'client')).json, { announcement: null });
    assert.equal((await req('/api/support/announcement', 'client', 'POST', { body: 'Faux avis', level: 'alerte', hours: 2 })).status, 404, 'a client cannot publish');
    assert.equal((await req('/api/support/announcement', 'agent', 'POST', { body: 'x', level: 'urgent', hours: 2 })).status, 400);
    assert.equal((await req('/api/support/announcement', 'agent', 'POST', { body: 'x', level: 'info', hours: 100 })).status, 400);
    assert.equal((await req('/api/support/announcement', 'agent', 'POST', { body: 'y'.repeat(281), level: 'info', hours: 2 })).status, 400);
    const published = await req('/api/support/announcement', 'agent', 'POST', { body: 'Un faux « BesoinAvocat » appelle pour demander un paiement. Nous ne demandons jamais de paiement au téléphone.', level: 'alerte', hours: 2 });
    assert.equal(published.status, 200);
    const seen = (await req('/api/announcement', 'client')).json.announcement;
    assert.equal(seen.level, 'alerte');
    assert.match(seen.body, /jamais de paiement au téléphone/u);
    assert.equal('createdBy' in seen, false, 'the agent is not named');
    assert.equal((await req('/api/announcement', 'autre')).json.announcement, null, 'another tenant never sees it');
    assert.equal((await req('/api/support', 'agent')).json.announcement.id, seen.id);
    // A new notice replaces the old one; it expires on its own.
    await req('/api/support/announcement', 'agent', 'POST', { body: 'Entretien ce soir de 22 h à 23 h.', level: 'info', hours: 1 });
    assert.equal((await req('/api/announcement', 'client')).json.announcement.level, 'info');
    time += 61 * 60 * 1000;
    assert.equal((await req('/api/announcement', 'client')).json.announcement, null);
    // Removed by the team.
    await req('/api/support/announcement', 'agent', 'POST', { body: 'Appels rétablis.', level: 'info', hours: 24 });
    assert.equal((await req('/api/support/announcement/clear', 'client', 'POST', {})).status, 404);
    assert.deepEqual((await req('/api/support/announcement/clear', 'agent', 'POST', {})).json, { announcement: null });
    assert.equal((await req('/api/announcement', 'client')).json.announcement, null);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 80: the portal shows the notice in a banner the person can hide, and the team form exists', async () => {
  const html = await readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  assert.match(html, /id="announcement-banner" class="announcement-banner" role="status" hidden/u);
  assert.match(app, /api\('\/api\/announcement'\)/u);
  assert.match(app, /data-action="announcement-hide"/u);
  assert.match(live, /data-live-form="announcement"/u);
  assert.match(live, /N’y mettez jamais de renseignement sur un dossier ou une personne/u);
});

test('lot 81: the lawyer space shows the service notice too, hideable for the session', async () => {
  const js = await readFile(new URL('../public/avocat.js', import.meta.url), 'utf8');
  assert.match(js, /api\('\/api\/announcement'\)/u);
  assert.match(js, /announcementCallout\(\) \+ barCallout\(\)/u);
  assert.match(js, /action === 'announcement-hide'/u);
  assert.doesNotMatch(js, /style="/u);
});
