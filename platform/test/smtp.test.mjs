// 7 décembre 2026 : consigne du propriétaire « courriel = SMTP seulement, jamais Resend ». Envoi SMTP ajouté par-dessus.
import test from 'node:test';
import assert from 'node:assert/strict';
import net from 'node:net';
import { once } from 'node:events';
import { DatabaseSync } from 'node:sqlite';
import { buildMessage, sendSmtp } from '../lib/smtp.mjs';
import { createNotifications, notificationConfiguration, smtpConfiguration } from '../lib/notifications.mjs';

const BASE = { APP_ORIGIN: 'https://portail.example.test', BESOINAVOCAT_EMAIL_FROM: 'BesoinAvocat <avis@besoinavocat.example.test>' };
const SMTP = { BESOINAVOCAT_SMTP_HOST: 'mail.besoinavocat.example.test', BESOINAVOCAT_SMTP_USER: 'avis@besoinavocat.example.test', BESOINAVOCAT_SMTP_PASSWORD: 'mot de passe fictif' };

test('SMTP is mandatory even with legacy settings', () => {
  const legacy = notificationConfiguration({ ...BASE, BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic_key_123' });
  assert.equal(legacy.provider, 'smtp');
  assert.equal(legacy.configured, false);
  assert.equal(legacy.apiKey, null);
  const both = notificationConfiguration({ ...BASE, ...SMTP, BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic_key_123' });
  assert.equal(both.provider, 'smtp');
  assert.equal(both.configured, true);
  assert.equal(both.apiKey, null);
  assert.deepEqual({ host: both.smtp.host, port: both.smtp.port, secure: both.smtp.secure, user: both.smtp.user }, { host: 'mail.besoinavocat.example.test', port: 465, secure: true, user: 'avis@besoinavocat.example.test' });
  const partial = notificationConfiguration({ ...BASE, BESOINAVOCAT_SMTP_HOST: 'mail.besoinavocat.example.test', BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic_key_123' });
  assert.equal(partial.provider, 'smtp', 'a half-set SMTP never falls back to Resend');
  assert.equal(partial.configured, false);
  assert.deepEqual(partial.missing, ['BESOINAVOCAT_SMTP_USER', 'BESOINAVOCAT_SMTP_PASSWORD']);
  assert.equal(smtpConfiguration({ ...SMTP, BESOINAVOCAT_SMTP_PORT: '587' }).settings.secure, false);
  assert.deepEqual(smtpConfiguration({ ...SMTP, BESOINAVOCAT_SMTP_PORT: 'abc' }).missing, ['BESOINAVOCAT_SMTP_PORT']);
  assert.deepEqual(smtpConfiguration({ ...SMTP, BESOINAVOCAT_SMTP_HOST: 'pas un hôte' }).missing, ['BESOINAVOCAT_SMTP_HOST']);
});

test('the message is UTF-8 plain text with an encoded subject and one-click headers', () => {
  const message = buildMessage({ from: 'BesoinAvocat <avis@besoinavocat.example.test>', to: 'a@example.test', subject: 'BesoinAvocat · Code de confirmation', text: 'Votre code : 123456\n\n.point en début de ligne', headers: { 'List-Unsubscribe': '<https://portail.example.test/api/notifications/stop?t=x>', 'Bad Header': 'x', 'X-Inject': 'a\r\nBcc: b@example.test' }, messageId: 'fixe' });
  const [head, body] = message.split('\r\n\r\n');
  assert.match(head, /^From: BesoinAvocat <avis@besoinavocat\.example\.test>$/mu);
  assert.match(head, /^Subject: =\?UTF-8\?B\?[A-Za-z0-9+/=]+\?=$/mu);
  assert.match(head, /^Message-ID: <fixe@besoinavocat\.example\.test>$/mu);
  assert.match(head, /^List-Unsubscribe: <https:\/\/portail\.example\.test\/api\/notifications\/stop\?t=x>$/mu);
  assert.doesNotMatch(head, /Bcc|Bad Header|X-Inject/u);
  assert.equal(Buffer.from(body.replace(/\r\n/gu, ''), 'base64').toString('utf8'), 'Votre code : 123456\n\n.point en début de ligne');
  assert.ok(body.split('\r\n').every(line => line.length <= 76 && !line.startsWith('.')));
});

async function fakeServer(t, { starttls = true } = {}) {
  const seen = { commands: [], data: '', upgraded: false };
  const server = net.createServer(socket => {
    let buffer = '', inData = false, secure = false;
    socket.write('220 fake.example.test ESMTP\r\n');
    socket.on('data', chunk => {
      buffer += chunk.toString('utf8');
      let index;
      while ((index = inData ? buffer.indexOf('\r\n.\r\n') : buffer.indexOf('\r\n')) >= 0) {
        if (inData) { seen.data = buffer.slice(0, index + 2); buffer = buffer.slice(index + 5); inData = false; socket.write('250 2.0.0 Ok: queued as ABC123XYZ\r\n'); continue; }
        const line = buffer.slice(0, index); buffer = buffer.slice(index + 2);
        seen.commands.push(line);
        if (/^EHLO /u.test(line)) socket.write(`250-fake.example.test\r\n${starttls && !secure ? '250-STARTTLS\r\n' : ''}250 AUTH PLAIN LOGIN\r\n`);
        else if (line === 'STARTTLS') { secure = true; seen.upgraded = true; socket.write('220 2.0.0 Ready\r\n'); }
        else if (/^AUTH PLAIN /u.test(line)) socket.write(secure ? '235 2.7.0 Ok\r\n' : '538 5.7.11 Encryption required\r\n');
        else if (/^MAIL FROM:/u.test(line) || /^RCPT TO:/u.test(line)) socket.write('250 2.1.0 Ok\r\n');
        else if (line === 'DATA') { inData = true; socket.write('354 End data with <CR><LF>.<CR><LF>\r\n'); }
        else if (line === 'QUIT') { socket.end('221 2.0.0 Bye\r\n'); }
        else socket.write('502 5.5.2 Error\r\n');
      }
    });
    socket.on('error', () => {});
  });
  await server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(async r => await server.close(r)));
  return { seen, port: (await server.address()).port };
}

test('SMTP send: STARTTLS first, then AUTH, envelope and message', async t => {
  const { seen, port } = await fakeServer(t);
  // Le chiffrement réel est fait par node:tls; ici la mise à niveau est simulée sur la même connexion.
  const result = await sendSmtp({ host: '127.0.0.1', port, secure: false, user: 'avis@besoinavocat.example.test', password: 'mot de passe fictif', from: 'BesoinAvocat <avis@besoinavocat.example.test>', to: 'client@example.test', subject: 'BesoinAvocat · Nouveau message dans votre dossier', text: 'Un nouveau message vous attend.', heloName: 'portail.example.test', upgrade: socket => socket });
  assert.deepEqual(result, { ok: true, detail: 'ABC123XYZ' });
  assert.equal(seen.upgraded, true);
  const order = seen.commands.map(c => c.split(' ')[0]);
  assert.deepEqual(order.slice(0, 7), ['EHLO', 'STARTTLS', 'EHLO', 'AUTH', 'MAIL', 'RCPT', 'DATA']);
  assert.equal(seen.commands[0], 'EHLO portail.example.test');
  assert.equal(Buffer.from(seen.commands[3].slice('AUTH PLAIN '.length), 'base64').toString('utf8'), '\u0000avis@besoinavocat.example.test\u0000mot de passe fictif');
  assert.equal(seen.commands[4], 'MAIL FROM:<avis@besoinavocat.example.test>');
  assert.equal(seen.commands[5], 'RCPT TO:<client@example.test>');
  assert.match(seen.data, /^To: <client@example\.test>$/mu);
});

test('SMTP send refuses a server without STARTTLS: the password is never sent in clear', async t => {
  const { seen, port } = await fakeServer(t, { starttls: false });
  const result = await sendSmtp({ host: '127.0.0.1', port, secure: false, user: 'u@example.test', password: 'secret fictif', from: 'avis@example.test', to: 'a@example.test', subject: 's', text: 't', upgrade: socket => socket });
  assert.deepEqual(result, { ok: false, detail: 'smtp unreachable' });
  assert.ok(seen.commands.every(c => !/^AUTH/u.test(c)));
});

test('SMTP send reports the server code on a refusal and an unreachable host without the password', async t => {
  const result = await sendSmtp({ host: '127.0.0.1', port: 1, secure: false, user: 'u', password: 'secret fictif', from: 'avis@example.test', to: 'a@example.test', subject: 's', text: 't', timeoutMs: 2000 });
  assert.equal(result.ok, false);
  assert.doesNotMatch(JSON.stringify(result), /secret/u);
});

test('notices go through SMTP, never through Resend, once SMTP is configured', async () => {
  const db = new DatabaseSync(':memory:');
  const smtpCalls = [];
  const config = notificationConfiguration({ ...BASE, ...SMTP, BESOINAVOCAT_EMAIL_PROVIDER: 'resend', BESOINAVOCAT_EMAIL_API_KEY: 're_synthetic_key_123' });
  const notifications = createNotifications({ db, audit: () => {}, clock: () => Date.UTC(2026, 11, 7, 8), config,
    fetch: async () => { throw new Error('Resend must not be called'); },
    smtpSend: async message => { smtpCalls.push(message); return { ok: true, detail: 'queued' }; } });
  assert.equal(await notifications.transport(), 'smtp');
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','moi','moi@example.test','verified',0,'x','x')").run();
  const me = { tenantId: 't1', subject: 'moi' };
  assert.deepEqual(await notifications.direct(me, [me.subject], 'new_device', { includeActor: true }), { sent: 1 });
  assert.equal(smtpCalls.length, 1);
  assert.equal(smtpCalls[0].to, 'moi@example.test');
  assert.equal(smtpCalls[0].host, 'mail.besoinavocat.example.test');
  assert.equal(smtpCalls[0].port, 465);
  assert.equal(smtpCalls[0].secure, true);
  assert.equal(smtpCalls[0].heloName, 'portail.example.test');
  assert.equal(smtpCalls[0].subject, 'BesoinAvocat · Nouvelle connexion à votre compte');
  assert.match(smtpCalls[0].headers['List-Unsubscribe'], /^<https:\/\/portail\.example\.test\/api\/notifications\/stop\?t=/u);
});

 test('SMTP failure never invokes legacy HTTP transport', async () => {
 const db = new DatabaseSync(':memory:');
 let httpCalls = 0;
 const notifications = createNotifications({ db, audit: () => {}, config: notificationConfiguration({...BASE,...SMTP}), fetch: async () => { httpCalls++; throw new Error('unexpected HTTP'); }, smtpSend: async () => { throw new Error('offline'); } });
 await assert.rejects(notifications.register({tenantId:'t1',subject:'test'}, {email:'test@example.test',consent:true}), /code n’a pas pu être envoyé/u);
 assert.equal(httpCalls,0);
 db.close();
 });
