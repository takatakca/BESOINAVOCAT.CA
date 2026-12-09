// Lot 93 : chaque avis porte un lien et les en-têtes List-Unsubscribe (RFC 8058); un clic suspend les avis de cette
// adresse seulement. Les courriels de sécurité n'en portent pas. GET ne suspend rien (les antivirus ouvrent les liens).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const users = { lawyer: { subject: 'lawyer-1', tenantId: 'tenant-a', product: 'besoinavocat', active: true }, client: { subject: 'client-1', tenantId: 'tenant-a', product: 'besoinavocat', active: true } };
const ENV = { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_SMTP_HOST: 'mail.example.test', BESOINAVOCAT_SMTP_USER: 'avis@example.test', BESOINAVOCAT_SMTP_PASSWORD: 'synthetic-test-password', BESOINAVOCAT_SMTP_PORT: '465', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@example.test>', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>' };

test('lot 93: notices carry a one-click stop; POST pauses, GET only asks; security emails carry none', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-stop-'));
  const sent = [];
  let time = Date.parse('2026-12-01T15:00:00Z');
  const notificationSmtpSend = async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), clock: () => time, env: ENV, notificationSmtpSend, authenticate: async tk => users[tk] ?? null });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const req = async (route, { token = 'lawyer', method = 'GET', body } = {}) => {
    const r = await fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const text = await r.text(); return { status: r.status, json: text.startsWith('{') ? JSON.parse(text) : null };
  };
  const settle = async n => { for (let i = 0; i < 50 && sent.length < n; i++) await new Promise(r => setTimeout(r, 10)); };
  const caseId = (await req('/api/cases', { token: 'client', method: 'POST', body: { title: 'Dossier fictif' } })).json.case.id;
  await app.store.provisionMembership({ tenantId: 'tenant-a', caseId, subject: 'lawyer-1', role: 'lawyer' });
  await req('/api/notifications/email', { token: 'client', method: 'POST', body: { email: 'marie@example.test', consent: true } });
  const code = /code de confirmation : ([0-9]{6})/u.exec(sent[0].text)[1];
  assert.equal(sent[0].headers, undefined, 'the confirmation code email has no unsubscribe header');
  assert.doesNotMatch(sent[0].text, /\/api\/notifications\/stop/u);
  await req('/api/notifications/verify', { token: 'client', method: 'POST', body: { code } });
  time += 11 * 60 * 1000;
  await req(`/api/cases/${caseId}/requests`, { method: 'POST', body: { title: 'Bail signé' } });
  await settle(2);
  const notice = sent[1];
  const stop = /Pour suspendre ces avis en un clic : (https:\/\/portail\.example\.test\/api\/notifications\/stop\?t=[A-Za-z0-9_-]{32})/u.exec(notice.text)?.[1];
  assert.ok(stop, notice.text);
  assert.deepEqual(notice.headers, { 'List-Unsubscribe': `<${stop}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
  const local = stop.replace('https://portail.example.test', base);

  const asked = await fetch(local);
  assert.equal(asked.status, 200);
  assert.match(await asked.text(), /<form method="post" action="\/api\/notifications\/stop\?t=/u);
  assert.equal((await req('/api/notifications', { token: 'client' })).json.contact.paused, false, 'GET pauses nothing');
  const wrong = await fetch(`${base}/api/notifications/stop?t=${'A'.repeat(32)}`, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' });
  assert.equal(wrong.status, 200, 'same answer for an unknown token');
  assert.equal((await req('/api/notifications', { token: 'client' })).json.contact.paused, false);
  const clicked = await fetch(local, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'List-Unsubscribe=One-Click' });
  assert.equal(clicked.status, 200);
  assert.match(await clicked.text(), /Avis suspendus/u);
  assert.equal((await req('/api/notifications', { token: 'client' })).json.contact.paused, true);
  assert.equal((await fetch(`${base}/api/notifications/stop`, { method: 'DELETE' })).status, 405);

  // A new address gets a new token: the old link no longer pauses anything.
  await req('/api/notifications/pause', { token: 'client', method: 'POST', body: { paused: false } });
  time += 61 * 60 * 1000;
  await req('/api/notifications/email', { token: 'client', method: 'POST', body: { email: 'marie2@example.test', consent: true } });
  const code2 = /code de confirmation : ([0-9]{6})/u.exec(sent.filter(m => m.to === 'marie2@example.test').at(-1).text)[1];
  await req('/api/notifications/verify', { token: 'client', method: 'POST', body: { code: code2 } });
  await fetch(local, { method: 'POST', body: 'List-Unsubscribe=One-Click' });
  assert.equal((await req('/api/notifications', { token: 'client' })).json.contact.paused, false, 'the old address link is dead');
});
