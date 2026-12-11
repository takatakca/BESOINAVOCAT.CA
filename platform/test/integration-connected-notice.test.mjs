// Lot 73 : avis à la personne quand un service externe est relié à son compte (prise de contrôle possible).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createNotifications, NOTICE_KINDS } from '../lib/notifications.mjs';

test('lot 73: connecting an outside service sends a direct security notice to the person only', async () => {
  assert.equal(NOTICE_KINDS.integration_connected.audience, 'direct');
  assert.match(NOTICE_KINDS.integration_connected.body, /Déconnecter mes autres appareils/u);
  const db = new DatabaseSync(':memory:');
  const sent = [];
  const notifications = createNotifications({ db, audit: () => {}, clock: () => Date.UTC(2026, 11, 1, 4),
    config: { configured: true, provider: 'smtp', smtp: { host: 'mail.example.test', port: 465, secure: true, user: 'avis@example.test', password: 'synthetic-test-password' }, from: 'BesoinAvocat <avis@example.test>', origin: 'https://portail.example.test', missing: [] },
    smtpSend: async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; } });
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','moi','moi@example.test','verified',0,'x','x')").run();
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','autre','autre@example.test','verified',0,'x','x')").run();
  const me = { tenantId: 't1', subject: 'moi' };
  assert.deepEqual(await notifications.direct(me, [me.subject], 'integration_connected', { includeActor: true }), { sent: 1 });
  assert.deepEqual(sent.map(m => m.to), ['moi@example.test']);
  assert.equal(sent[0].subject, 'BesoinAvocat · Un service externe a été relié à votre compte');
});

test('lot 73: only a successful connection notifies (the route awaits complete() first)', async () => {
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(server, /const result = await integrations\.complete\(user, await readJson\(req, 8192\)\); notifySelf\(user, 'integration_connected'\); return json\(res, 200, result\);/u);
});
