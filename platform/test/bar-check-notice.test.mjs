// Lot 75 : l'avocat reçoit un avis quand l'équipe vérifie (ou ne peut pas confirmer) son numéro du Barreau.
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
};

test('lot 75: verified and rejected Barreau checks notify the lawyer by email; a reset sends nothing', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-bar-notice-'));
  const sent = [];
  const notificationFetch = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response(JSON.stringify({ id: `m${sent.length}` }), { status: 200, headers: { 'content-type': 'application/json' } }); };
  let time = Date.parse('2026-12-01T04:00:00Z');
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), clock: () => time, notificationFetch, authenticate: async t => USERS[t] ?? null,
    env: { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@example.test>', BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']), BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const settle = async n => { for (let i = 0; i < 50 && sent.length < n; i++) await new Promise(r => setTimeout(r, 10)); };
    await req('/api/lawyer/activate', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: '' });
    await req('/api/notifications/email', 'avocate', 'POST', { email: 'avocate@example.test', consent: true });
    await settle(1);
    const code = /code de confirmation : ([0-9]{6})/u.exec(sent[0].text)[1];
    assert.equal((await req('/api/notifications/verify', 'avocate', 'POST', { code })).json.contact.status, 'verified');

    await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'verified' });
    await settle(2);
    assert.equal(sent[1].to[0], 'avocate@example.test');
    assert.equal(sent[1].subject, 'BesoinAvocat · Votre numéro du Barreau est vérifié');
    assert.doesNotMatch(sent[1].text, /123456/u, 'the number itself is not written in the email');

    time += 11 * 60 * 1000;
    await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'reset' });
    await req('/api/support/lawyers/avocate-fictive/bar', 'agent', 'POST', { result: 'rejected' });
    await settle(3); await new Promise(r => setTimeout(r, 50));
    assert.equal(sent.length, 3, 'reset sends nothing');
    assert.equal(sent[2].subject, 'BesoinAvocat · Votre numéro du Barreau n’a pas pu être confirmé');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 75: the lawyer header wraps on phones instead of cutting the sign-out button', async () => {
  const css = await readFile(new URL('../public/avocat.css', import.meta.url), 'utf8');
  assert.match(css, /@media \(max-width: 560px\) \{\n  \.lawyer-top \{ flex-wrap: wrap;/u);
});
