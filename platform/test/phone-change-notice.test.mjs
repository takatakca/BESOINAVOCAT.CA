// Lot 67 : avis à la personne quand le numéro de téléphone de son compte change (comme une banque).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createNotifications, NOTICE_KINDS } from '../lib/notifications.mjs';

test('lot 67: a phone change or removal sends a direct security notice to the person only', async () => {
  assert.equal(NOTICE_KINDS.phone_changed.audience, 'direct');
  assert.match(NOTICE_KINDS.phone_changed.body, /Déconnecter mes autres appareils/u);
  assert.doesNotMatch(NOTICE_KINDS.new_device.body, /mot de passe/u, 'the portal signs in by code or Google, never a password');
  const db = new DatabaseSync(':memory:');
  const sent = [];
  const notifications = createNotifications({ db, audit: () => {}, clock: () => Date.UTC(2026, 11, 1, 2),
    config: { configured: true, provider: 'smtp', smtp: { host: 'mail.example.test', port: 465, secure: true, user: 'avis@example.test', password: 'synthetic-test-password' }, from: 'BesoinAvocat <avis@example.test>', origin: 'https://portail.example.test', missing: [] },
    smtpSend: async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; } });
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','moi','moi@example.test','verified',0,'x','x')").run();
  const me = { tenantId: 't1', subject: 'moi' };
  assert.deepEqual(await notifications.direct(me, [me.subject], 'phone_changed', { includeActor: true }), { sent: 1 });
  assert.deepEqual(sent.map(m => m.to), ['moi@example.test']);
  assert.match(sent[0].subject, /numéro de téléphone de votre compte a changé/u);
  assert.doesNotMatch(JSON.stringify(sent[0]), /\+?1?[ -]?\(?\d{3}\)?[ -]?\d{3}[ -]?\d{4}/u, 'the number itself is never written in the email');
});

test('lot 67: both phone routes notify; the automatic copy from the request form does not', async () => {
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(server, /telephony\.savePhone\(user, await readJson\(req, 256\)\); notifySelf\(user, 'phone_changed'\)/u);
  assert.match(server, /telephony\.removePhone\(user\); notifySelf\(user, 'phone_changed'\)/u);
  assert.doesNotMatch(server, /telephony\.savePhone\(user, \{ phone: fiche\.phone[^\n]*notifySelf/u);
});
