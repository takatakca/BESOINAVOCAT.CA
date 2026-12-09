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
const ENV = { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_SMTP_HOST: 'mail.example.test', BESOINAVOCAT_SMTP_USER: 'avis@example.test', BESOINAVOCAT_SMTP_PASSWORD: 'synthetic-test-password', BESOINAVOCAT_SMTP_PORT: '465', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@example.test>', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>', BESOINAVOCAT_LAWYER_ACCESS_FREE: 'true' };

test('lot 70: a new member joining by invitation code notifies the other members, never the newcomer, and only once', async () => {
  assert.equal(NOTICE_KINDS.member_joined.audience, 'others');
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-joined-'));
  const sent = [];
  const notificationSmtpSend = async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: ENV, notificationSmtpSend });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    await req('/api/lawyer/activate', 'avocate', 'POST', { name: 'Me Avocate Fictive', barNumber: '123456-7', firm: 'Cabinet fictif' });
    const caseId = (await req('/api/cases', 'client', 'POST', { title: 'Dossier fictif' })).json.case.id;
    for (const [subject, email] of [['client-fictif', 'client@example.test'], ['avocate-fictive', 'avocate@example.test']])
      await app.store.db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('takatak',?,?,'verified',0,'x','x')").run(subject, email);
    const invite = await req(`/api/cases/${caseId}/invitations`, 'client', 'POST', {});
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: invite.json.code })).status, 200);
    for (let i = 0; i < 50 && !sent.length; i++) await new Promise(r => setTimeout(r, 10));
    await new Promise(r => setTimeout(r, 50));
    assert.deepEqual(sent.map(m => m.to), ['client@example.test'], 'the client is told; the lawyer who joined is not');
    assert.equal(sent[0].subject, 'BesoinAvocat · Une nouvelle personne a accès à votre dossier');
    assert.doesNotMatch(sent[0].text, /Dossier fictif|Avocate/u, 'no title or name in the email');
    assert.deepEqual(await caseAudience(app.store.db, USERS.avocate, caseId, 'member_joined'), ['client-fictif']);
    // Lot 71 : l'arrivée figure dans « Sécurité de mon compte » du client, pas chez la personne arrivée.
    const client = (await req('/api/security/activity', 'client')).json;
    assert.equal(client.arrivals.length, 1);
    assert.equal(client.arrivals[0].who, 'Me Avocate Fictive');
    assert.equal(client.arrivals[0].caseTitle, 'Dossier fictif');
    assert.equal(client.arrivals[0].barVerified, false, 'lot 72: the Barreau number is not verified yet');
    await app.store.db.prepare("UPDATE lawyer_accounts SET barVerifiedAt=?, barCheck='verified' WHERE subject='avocate-fictive'").run(new Date().toISOString());
    assert.equal((await req('/api/security/activity', 'client')).json.arrivals[0].barVerified, true);
    assert.deepEqual((await req('/api/security/activity', 'avocate')).json.arrivals, []);
    // Un membre déjà présent qui réutilise un code n'est pas une arrivée.
    const again = await req(`/api/cases/${caseId}/invitations`, 'client', 'POST', {});
    assert.equal((await req('/api/lawyer/join', 'avocate', 'POST', { code: again.json.code })).json.alreadyMember, true);
    assert.equal((await req('/api/security/activity', 'client')).json.arrivals.length, 1);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 71: the security panel lists arrivals between alerts and my activity', async () => {
  const { readFile } = await import('node:fs/promises');
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  const panel = live.slice(live.indexOf('async function paintSecurity'), live.indexOf('// ---------- Échéances du dossier'));
  assert.ok(panel.indexOf('Alertes de vos dossiers') < panel.indexOf('Arrivées dans vos dossiers'));
  assert.ok(panel.indexOf('Arrivées dans vos dossiers') < panel.indexOf('Votre activité</h3>'));
  assert.match(panel, /Signaler une arrivée inattendue/u);
  assert.match(panel, /numéro du Barreau pas encore vérifié/u);
});
