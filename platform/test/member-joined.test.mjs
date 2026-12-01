// Lot 70 : quand quelqu'un rejoint un dossier avec un code d'invitation, les autres membres sont avisés.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { NOTICE_KINDS, caseAudience } from '../lib/notifications.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};
const ENV = { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic_key_123', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>', BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' };

test('lot 70: a new member joining by invitation code notifies the other members, never the newcomer, and only once', async () => {
  assert.equal(NOTICE_KINDS.member_joined.audience, 'others');
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-joined-'));
  const sent = [];
  const notificationFetch = async (url, options) => { sent.push(JSON.parse(options.body)); return new Response(JSON.stringify({ id: `e${sent.length}` }), { status: 200, headers: { 'content-type': 'application/json' } }); };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: ENV, notificationFetch });
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${app.address().port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    await req('/api/lawyer/activate', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
    const caseId = (await req('/api/cases', 'client', 'POST', { title: 'Dossier fictif' })).json.case.id;
    for (const [subject, email] of [['client-fictif', 'client@example.test'], ['avocate-fictive', 'avocate@example.test']])
      app.store.db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('takatak',?,?,'verified',0,'x','x')").run(subject, email);
    const invite = await req(`/api/cases/${caseId}/invitations`, 'client', 'POST', {});
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: invite.json.code })).status, 200);
    for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 10));
    await new Promise(r => setTimeout(r, 50));
    assert.deepEqual(sent.map(m => m.to[0]), ['client@example.test'], 'the client is told; the lawyer who joined is not');
    assert.equal(sent[0].subject, 'BesoinAvocat · Une nouvelle personne a accès à votre dossier');
    assert.doesNotMatch(sent[0].text, /Dossier fictif|Avocate/u, 'no title or name in the email');
    assert.deepEqual(caseAudience(app.store.db, USERS.avocate, caseId, 'member_joined'), ['client-fictif']);
  } finally { app.close(); await rm(dir, { recursive: true, force: true }); }
});
