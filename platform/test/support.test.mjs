// Lot 52 : service à la clientèle dans le portail (lib/support.mjs).
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const USERS = {
  client: { subject: 'client-fictif', tenantId: 't1', product: 'besoinavocat', active: true },
  autre: { subject: 'autre-fictif', tenantId: 't1', product: 'besoinavocat', active: true },
  agent: { subject: 'agent-fictif', tenantId: 't1', product: 'besoinavocat', active: true },
};

test('lot 52: a person opens a help request, the support team answers from its queue, the person replies, closes or reopens; nobody else sees it', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-support-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent-fictif']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const empty = await req('/api/support', 'client');
    assert.equal(empty.status, 200);
    assert.equal(empty.json.agent, false);
    assert.equal(empty.json.queue, undefined, 'a client never sees the queue');
    assert.deepEqual(empty.json.tickets, []);

    const mine = await req('/api/cases', 'client', 'POST', { title: 'Dossier fictif' });
    const theirs = await req('/api/cases', 'autre', 'POST', { title: 'Autre dossier' });
    assert.equal((await req('/api/support', 'client', 'POST', { category: 'dossier', title: 'Question', body: 'Bonjour', caseId: theirs.json.case.id })).status, 400, 'only one of your own dossiers can be attached');
    assert.equal((await req('/api/support', 'client', 'POST', { category: 'inconnue', title: 'x', body: 'y' })).status, 400);
    const created = await req('/api/support', 'client', 'POST', { category: 'securite', title: 'Appel suspect', body: 'Quelqu’un a appelé sans connaître le code.', caseId: mine.json.case.id });
    assert.equal(created.status, 201);
    const ticket = created.json.ticket;
    assert.match(ticket.reference, /^SUP-\d{6}$/u);
    assert.equal(ticket.priority, 'urgente', 'a security request jumps the queue');
    assert.equal(ticket.status, 'ouvert');
    assert.equal(ticket.awaitingTeam, true);
    const normal = await req('/api/support', 'client', 'POST', { category: 'technique', title: 'Écran figé', body: 'La page ne charge pas.' });

    const queue = await req('/api/support', 'agent');
    assert.equal(queue.json.agent, true);
    assert.deepEqual(queue.json.queue.map(t => t.id), [ticket.id, normal.json.ticket.id], 'urgent first');
    const { oldestWaitingSince, ...counts } = queue.json.counts; // lot 100
    assert.deepEqual(counts, { open: 2, urgent: 1, awaiting: 2 });
    assert.match(oldestWaitingSince, /^\d{4}-\d{2}-\d{2}T/u);
    assert.equal(queue.json.queue[0].requester, 'client-fictif');

    assert.equal((await req(`/api/support/${ticket.id}`, 'autre')).status, 404, 'another person sees nothing');
    assert.equal((await req(`/api/support/${ticket.id}/messages`, 'autre', 'POST', { body: 'intrus' })).status, 404);

    const answered = await req(`/api/support/${ticket.id}/messages`, 'agent', 'POST', { body: 'Ne donnez rien. Nous vérifions.' });
    assert.equal(answered.status, 201);
    assert.equal(answered.json.ticket.status, 'en_cours', 'the first answer takes the request in charge');
    assert.equal(answered.json.ticket.awaitingTeam, false);
    const seen = await req(`/api/support/${ticket.id}`, 'client');
    assert.deepEqual(seen.json.messages.map(m => [m.fromTeam, m.mine]), [[false, true], [true, false]]);
    assert.equal(seen.json.messages[1].author, undefined, 'the client never sees the agent’s identifier');

    assert.equal((await req(`/api/support/${ticket.id}/status`, 'client', 'POST', { status: 'en_cours' })).status, 403);
    assert.equal((await req(`/api/support/${ticket.id}/status`, 'client', 'POST', { status: 'resolu' })).json.ticket.status, 'resolu');
    assert.equal((await req(`/api/support/${ticket.id}/messages`, 'client', 'POST', { body: 'Ça recommence.' })).json.ticket.status, 'ouvert', 'writing again reopens it');

    for (let i = 0; i < 3; i += 1) assert.equal((await req('/api/support', 'client', 'POST', { category: 'autre', title: `Q${i}`, body: 'x' })).status, 201);
    assert.equal((await req('/api/support', 'client', 'POST', { category: 'autre', title: 'Trop', body: 'x' })).status, 429, 'five open requests at most');

    await assert.rejects(async () => await app.store.db.prepare('DELETE FROM support_messages').run(), /append-only/u);
    const actions = (await app.store.db.prepare("SELECT action FROM audit_events WHERE action LIKE 'support.%'").all()).map(r => r.action);
    for (const a of ['support.ticket.created', 'support.ticket.answered', 'support.ticket.status', 'support.ticket.message']) assert.ok(actions.includes(a), a);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 55: a team answer notifies the person; a « sécurité » request notifies the team; never the author, never by case membership', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { createSupport } = await import('../lib/support.mjs');
  const { NOTICE_KINDS, caseAudience } = await import('../lib/notifications.mjs');
  const db = new DatabaseSync(':memory:');
  const events = [];
  const support = createSupport({ db, audit: () => {}, isAgent: u => u.subject === 'agent', onEvent: (kind, actor, ticket) => events.push([kind, actor.subject, ticket.subject]) });
  const person = { tenantId: 't1', subject: 'personne', active: true }, agent = { tenantId: 't1', subject: 'agent', active: true };
  const normal = (await support.create(person, { category: 'technique', title: 'Écran', body: 'Bonjour' })).ticket;
  assert.deepEqual(events, [], 'a normal request does not page the team');
  await support.create(person, { category: 'securite', title: 'Appel suspect', body: 'On m’a appelé' });
  assert.deepEqual(events, [['support_urgent', 'personne', 'personne']]);
  await support.reply(person, normal.id, { body: 'Encore moi' });
  assert.equal(events.length, 1, 'the person writing again does not notify themself');
  await support.reply(agent, normal.id, { body: 'Réponse de l’équipe' });
  assert.deepEqual(events.at(-1), ['support_answered', 'agent', 'personne']);
  assert.equal(NOTICE_KINDS.support_answered.audience, 'direct');
  await db.exec('CREATE TABLE IF NOT EXISTS members (tenantId TEXT, caseId TEXT, subject TEXT, role TEXT)');
  await db.prepare('INSERT INTO members VALUES (?,?,?,?)').run('t1', 'c1', 'avocate', 'lawyer');
  assert.deepEqual(await caseAudience(db, person, 'c1', 'support_answered'), [], 'direct notices never fan out to a dossier');
  // Courriel : seulement aux personnes nommées dont l'adresse est confirmée, jamais à l'auteur.
  const { createNotifications } = await import('../lib/notifications.mjs');
  const sent = [];
  const notifications = createNotifications({ db, audit: () => {}, clock: () => Date.UTC(2026, 10, 30, 22),
    config: { configured: true, provider: 'smtp', smtp: { host: 'mail.example.test', port: 465, secure: true, user: 'avis@example.test', password: 'synthetic-test-password' }, from: 'BesoinAvocat <avis@example.test>', origin: 'https://portail.example.test', missing: [] },
    smtpSend: async message => { sent.push(message); return { ok: true, detail: 'synthetic accepted' }; } });
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','personne','p@example.test','verified',0,'x','x')").run();
  await db.prepare("INSERT INTO notification_contacts (tenantId,subject,email,status,paused,consentAt,updatedAt) VALUES ('t1','agent','a@example.test','verified',0,'x','x')").run();
  assert.deepEqual(await notifications.direct(agent, ['personne', 'agent'], 'support_answered'), { sent: 1 });
  assert.deepEqual(sent.map(m => m.to), ['p@example.test']);
  assert.match(sent[0].subject, /service à la clientèle vous a répondu/u);
  assert.deepEqual(await notifications.direct(agent, ['personne'], 'support_answered'), { sent: 0 }, 'deduplicated for 10 minutes');
  assert.deepEqual(await notifications.direct(agent, ['personne'], 'message_posted'), { sent: 0 }, 'only direct kinds go through direct()');
});

test('lot 61: the team sees who wrote (name, client or lawyer, account email); the person never sees that block', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { createSupport } = await import('../lib/support.mjs');
  const db = new DatabaseSync(':memory:');
  const support = createSupport({ db, audit: () => {}, isAgent: u => u.subject === 'agent', who: (tenantId, subject) => (subject === 'personne' ? { name: 'Personne Fictive', kind: 'Client', email: 'p@example.test' } : null) });
  const person = { tenantId: 't1', subject: 'personne' }, agent = { tenantId: 't1', subject: 'agent' };
  const made = (await support.create(person, { category: 'acces', title: 'Connexion', body: 'Je ne reçois pas le code' })).ticket;
  assert.equal(made.requesterInfo, undefined);
  assert.equal((await support.overview(person)).tickets[0].requesterInfo, undefined);
  assert.deepEqual((await support.overview(agent)).queue[0].requesterInfo, { name: 'Personne Fictive', kind: 'Client', email: 'p@example.test' });
  const broken = createSupport({ db, audit: () => {}, isAgent: () => true, who: () => { throw new Error('x'); } });
  assert.equal((await broken.overview(agent)).queue[0].requesterInfo, null, 'a lookup failure never breaks the queue');
});

test('lot 68: after a resolved request the person says if it is settled; « pas réglé » reopens it for the team', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { createSupport, RATINGS } = await import('../lib/support.mjs');
  const db = new DatabaseSync(':memory:');
  const audits = [];
  const support = createSupport({ db, audit: (u, c, action, t, d) => audits.push([action, d?.rating]), isAgent: u => u.subject === 'agent', clock: () => Date.UTC(2026, 11, 1, 2) });
  const person = { tenantId: 't1', subject: 'personne' }, agent = { tenantId: 't1', subject: 'agent' }, other = { tenantId: 't1', subject: 'autre' };
  assert.deepEqual(Object.keys(RATINGS), ['regle', 'partiel', 'non_regle']);
  const t = (await support.create(person, { category: 'technique', title: 'Écran', body: 'Bonjour' })).ticket;
  await assert.rejects(async () => await support.rate(person, t.id, { rating: 'regle' }), e => e.status === 409, 'only a resolved request is rated');
  await support.reply(agent, t.id, { body: 'C’est corrigé.' });
  await support.setStatus(agent, t.id, { status: 'resolu' });
  await assert.rejects(async () => await support.rate(agent, t.id, { rating: 'regle' }), e => e.status === 403, 'the team never rates for the person');
  await assert.rejects(async () => await support.rate(other, t.id, { rating: 'regle' }), e => e.status === 404);
  await assert.rejects(async () => await support.rate(person, t.id, { rating: 'super' }), e => e.status === 400);
  const rated = await support.rate(person, t.id, { rating: 'partiel', comment: '  Presque  ' });
  assert.deepEqual({ rating: rated.ticket.rating.rating, comment: rated.ticket.rating.comment, status: rated.ticket.status }, { rating: 'partiel', comment: 'Presque', status: 'resolu' });
  assert.deepEqual((await support.overview(agent)).satisfaction, { regle: 0, partiel: 1, non_regle: 0 });
  const again = await support.rate(person, t.id, { rating: 'non_regle', comment: 'Toujours bloqué' });
  assert.equal(again.ticket.status, 'ouvert');
  assert.equal(again.ticket.awaitingTeam, true, 'back in the team’s to-answer list');
  assert.equal(again.messages.at(-1).body, 'Pas réglé : Toujours bloqué');
  assert.deepEqual((await support.overview(agent)).satisfaction, { regle: 0, partiel: 0, non_regle: 1 }, 'one answer per request, the latest counts');
  assert.equal((await support.overview(person)).satisfaction, undefined, 'only the team sees the tally');
  assert.deepEqual(audits.filter(a => a[0] === 'support.ticket.rated').map(a => a[1]), ['partiel', 'non_regle']);
});

test('lot 68: the thread asks « Votre demande est-elle réglée ? » to the person only, and the route exists', async () => {
  const { readFile } = await import('node:fs/promises');
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  const server = await readFile(new URL('../server.mjs', import.meta.url), 'utf8');
  assert.match(live, /const ask = t\.mine && t\.status === 'resolu' \?/u);
  assert.match(live, /Votre demande est-elle réglée \?/u);
  assert.match(live, /data-live-action="support-rate"/u);
  assert.match(server, /supportRoute\[2\] === '\/rating' && method === 'POST'\) return json\(res, 200, await support\.rate\(/u);
});
