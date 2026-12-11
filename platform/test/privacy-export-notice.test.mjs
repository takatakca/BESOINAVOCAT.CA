// Lot 99 : la personne est avisée (courriel confirmé + appareils) quand une copie de ses renseignements est téléchargée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { createNotifications, NOTICE_KINDS } from '../lib/notifications.mjs';

test('lot 99: a data copy download sends a direct security notice to the person only', async () => {
  assert.equal(NOTICE_KINDS.privacy_exported.audience, 'direct');
  assert.match(NOTICE_KINDS.privacy_exported.body, /Déconnecter mes autres appareils/u);
  const db = new DatabaseSync(':memory:');
  const sent = [];
  const notifications = createNotifications({ db, audit: () => {}, clock: () => Date.UTC(2026, 11, 1, 4),
    config: { configured: true, provider: 'smtp', smtp: { host: 'mail.example.test', port: 465, secure: true, user: 'avis@example.test', password: 'synthetic-test-password' }, from: 'BesoinAvocat <avis@example.test>', origin: 'https://portail.example.test', missing: [] },
    smtpSend: async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; } });
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','moi','moi@example.test','verified',0,'x','x')").run();
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','autre','autre@example.test','verified',0,'x','x')").run();
  const me = { tenantId: 't1', subject: 'moi' };
  assert.deepEqual(await notifications.direct(me, [me.subject], 'privacy_exported', { includeActor: true }), { sent: 1 });
  assert.deepEqual(sent.map(m => m.to), ['moi@example.test']);
  assert.equal(sent[0].subject, 'BesoinAvocat · Une copie de vos renseignements a été téléchargée');
});

test('lot 99: the notice is sent only after the export is built and audited, never for a refused one', async () => {
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(server, /EXPORT_LIMIT[\s\S]{0,400}await personalExport\.build\(user\);\n\s+await store\.audit\(user, null, 'privacy\.exported', null, \{\}\);\n\s+notifySelf\(user, 'privacy_exported'\);/u);
});
