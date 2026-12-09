// Lot 103 : quand l'avocat d'un dossier change le nom affiché, les autres membres du dossier sont avisés; une simple
// correction de casse ou d'accent n'avise personne.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { NOTICE_KINDS } from '../lib/notifications.mjs';

const USERS = {
  avocate: { subject: 'avocate-fictive', tenantId: 'takatak', product: 'besoinavocat', active: true },
  client: { subject: 'client-fictif', tenantId: 'takatak', product: 'besoinavocat', active: true },
};
const ENV = { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_SMTP_HOST: 'mail.example.test', BESOINAVOCAT_SMTP_USER: 'avis@example.test', BESOINAVOCAT_SMTP_PASSWORD: 'synthetic-test-password', BESOINAVOCAT_SMTP_PORT: '465', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@example.test>', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>', BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' };

test('lot 103: a real rename of the case lawyer notifies the other members, never the lawyer; a cosmetic fix does not', async t => {
  assert.equal(NOTICE_KINDS.lawyer_renamed.audience, 'others');
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-renamed-'));
  const sent = [];
  const notificationSmtpSend = async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => USERS[tk] ?? null, env: ENV, notificationSmtpSend });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await app.close(); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const req = (route, token, body) => fetch(base + route, { method: body ? 'POST' : 'GET', headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json());
  const settle = async () => { await new Promise(r => setTimeout(r, 80)); };
  await req('/api/lawyer/activate', 'avocate', { name: 'Me Hélène Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
  const caseId = (await req('/api/cases', 'client', { title: 'Dossier fictif' })).case.id;
  const invite = await req(`/api/cases/${caseId}/invitations`, 'client', {});
  await req('/api/lawyer/join', 'avocate', { code: invite.code });
  for (const [subject, email] of [['client-fictif', 'client@example.test'], ['avocate-fictive', 'avocate@example.test']])
    await app.store.db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('takatak',?,?,'verified',0,'x','x')").run(subject, email);
  await settle(); sent.length = 0;
  await req('/api/lawyer/profile', 'avocate', { name: 'me helene fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
  await settle();
  assert.equal(sent.length, 0, 'a cosmetic fix notifies nobody');
  await req('/api/lawyer/profile', 'avocate', { name: 'Me Autre Nom', barNumber: '123456-7', firm: 'Cabinet fictif' });
  for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 10));
  await settle();
  assert.deepEqual(sent.map(m => m.to), ['client@example.test']);
  assert.equal(sent[0].subject, 'BesoinAvocat · Le nom de l’avocat de votre dossier a changé');
  assert.doesNotMatch(sent[0].text, /Dossier fictif|Autre Nom|Hélène/u, 'no title or name in the email');
});
