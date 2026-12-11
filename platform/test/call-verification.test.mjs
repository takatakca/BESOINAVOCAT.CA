// Lot 51 : code de vérification des appels (contre l'usurpation de numéro et d'identité) et encodeur QR maison.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { codeFor, PERIOD_SECONDS } from '../lib/call-verification.mjs';
import { qrMatrix, qrSvgPath } from '../lib/qr.mjs';

const USERS = {
  client: { subject: 'client-fictif', tenantId: 't1', product: 'besoinavocat', active: true },
  avocate: { subject: 'avocate-fictive', tenantId: 't1', product: 'besoinavocat', active: true },
  intrus: { subject: 'intrus', tenantId: 't1', product: 'besoinavocat', active: true },
};

test('lot 51: the code is a 6-digit HMAC of the 5-minute window (RFC 4226 truncation), stable within a window', () => {
  // RFC 4226 annexe D avec HMAC-SHA1 donne 755224 ; ici SHA-256 : on vérifie la forme et la stabilité.
  const secret = Buffer.alloc(32, 7);
  assert.match(codeFor(secret, 1), /^\d{6}$/u);
  assert.equal(codeFor(secret, 42), codeFor(secret, 42));
  assert.notEqual(codeFor(secret, 42), codeFor(Buffer.alloc(32, 8), 42));
  assert.equal(PERIOD_SECONDS, 300);
});

test('lot 51: the QR encoder builds valid symbols (finder patterns, timing, versions 1 to 9) and an SVG path', () => {
  const small = qrMatrix('A');
  assert.equal(small.length, 21, 'version 1');
  const finder = [[1, 1, 1, 1, 1, 1, 1], [1, 0, 0, 0, 0, 0, 1], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 0, 1], [1, 0, 1, 1, 1, 0, 1], [1, 0, 0, 0, 0, 0, 1], [1, 1, 1, 1, 1, 1, 1]];
  for (const [r0, c0] of [[0, 0], [0, 14], [14, 0]]) finder.forEach((row, r) => row.forEach((v, c) => assert.equal(small[r0 + r][c0 + c] ? 1 : 0, v)));
  for (let i = 8; i < 13; i += 1) assert.equal(small[6][i], i % 2 === 0, 'timing pattern');
  assert.equal(small[13][8], true, 'dark module');
  assert.equal(qrMatrix('https://portail.besoinavocat.ca/#verifier=00000000-0000-4000-8000-000000000000.123456').length, 41, 'a verification link fits version 6');
  assert.equal(qrMatrix('x'.repeat(170)).length, 53, 'version 9');
  assert.throws(() => qrMatrix('x'.repeat(400)), /trop long/u);
  const svg = qrSvgPath('A');
  assert.equal(svg.size, 29);
  assert.match(svg.d, /^(M\d+ \d+h1v1h-1z)+$/u);
});

test('lot 51: every member of the dossier sees the same code; a heard code is checked, logged and rate-limited; strangers see nothing', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-verify-'));
  let now = Date.parse('2026-11-30T20:00:10Z');
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: { APP_ORIGIN: 'https://portail.example.test' }, clock: () => now });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const t = new Date(now).toISOString();
    await app.store.db.prepare("INSERT INTO lawyer_accounts (subject, tenantId, email, name, barNumber, firm, active, createdAt, updatedAt, source) VALUES (?,?,?,?,?,?,1,?,?,'signup')").run('avocate-fictive', 't1', 'avocate@exemple.test', 'Me Jeanne Fictive', '000000', 'Cabinet fictif', t, t);
    const created = await req('/api/cases', 'client', 'POST', { title: 'Bail fictif', domain: 'civil', summary: 'Réparations non faites.' });
    const id = created.json.case.id;
    await req(`/api/cases/${id}/ready`, 'client', 'POST', {});
    assert.equal((await req('/api/lawyer/accept', 'avocate', 'POST', { caseId: id })).status, 200);

    const mine = await req(`/api/cases/${id}/verification`, 'client');
    const hers = await req(`/api/cases/${id}/verification`, 'avocate');
    assert.equal(mine.status, 200);
    assert.match(mine.json.code, /^\d{6}$/u);
    assert.equal(mine.json.code, hers.json.code, 'same code on both screens');
    assert.equal(mine.json.secondsLeft, 290);
    assert.equal(mine.json.url, `https://portail.example.test/#verifier=${id}.${mine.json.code}`, 'the code travels in the fragment only');
    assert.match(mine.json.qr.d, /^M/u);
    assert.ok(!JSON.stringify(mine.json).includes('secret'), 'the key never leaves the server');
    assert.equal((await req(`/api/cases/${id}/verification`, 'intrus')).status, 404, 'a stranger gets nothing');

    const ok = await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: `${mine.json.code.slice(0, 3)} ${mine.json.code.slice(3)}` });
    assert.equal(ok.json.valid, true, 'spaces are ignored');
    now += PERIOD_SECONDS * 1000;
    assert.equal((await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: mine.json.code })).json.valid, true, 'the previous window is still accepted');
    assert.notEqual((await req(`/api/cases/${id}/verification`, 'client')).json.code, mine.json.code, 'the code changes every 5 minutes');
    now += PERIOD_SECONDS * 1000;
    const late = await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: mine.json.code });
    assert.equal(late.json.valid, false, 'an old code no longer works');
    assert.equal(late.json.triesLeft, 4);
    assert.equal((await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: '12ab56' })).status, 400);
    const wrong = String((Number((await req(`/api/cases/${id}/verification`, 'client')).json.code) + 1) % 1_000_000).padStart(6, '0');
    for (let i = 0; i < 4; i += 1) assert.equal((await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: wrong })).json.valid, false);
    const blocked = await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: (await req(`/api/cases/${id}/verification`, 'client')).json.code });
    assert.equal(blocked.status, 429, 'five misses in 15 minutes block even a right code');
    assert.equal((await req(`/api/cases/${id}/verification/check`, 'avocate', 'POST', { code: wrong })).status, 200, 'the limit is per person');
    const actions = (await app.store.db.prepare("SELECT action FROM audit_events WHERE caseId=? AND action LIKE 'call.verification.%'").all(id)).map(r => r.action);
    assert.ok(actions.includes('call.verification.valid') && actions.includes('call.verification.invalid') && actions.includes('call.verification.blocked'), 'every check is in the case journal');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 53: « Sécurité de mon compte » lists my own security events and alerts me when ANOTHER member of my dossier typed a wrong call code', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-security-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env: {} });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  try {
    const base = `http://127.0.0.1:${(await app.address()).port}`;
    const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
    const t = new Date().toISOString();
    await app.store.db.prepare("INSERT INTO lawyer_accounts (subject, tenantId, email, name, barNumber, firm, active, createdAt, updatedAt, source) VALUES (?,?,?,?,?,?,1,?,?,'signup')").run('avocate-fictive', 't1', 'avocate@exemple.test', 'Me Jeanne Fictive', '000000', 'Cabinet fictif', t, t);
    const created = await req('/api/cases', 'client', 'POST', { title: 'Bail fictif', domain: 'civil', summary: 'Réparations.' });
    const id = created.json.case.id;
    await req(`/api/cases/${id}/ready`, 'client', 'POST', {});
    await req('/api/lawyer/accept', 'avocate', 'POST', { caseId: id });
    const code = (await req(`/api/cases/${id}/verification`, 'client')).json.code;
    const wrong = String((Number(code) + 1) % 1_000_000).padStart(6, '0');
    await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code: wrong });
    await req(`/api/cases/${id}/verification/check`, 'client', 'POST', { code });

    const lawyer = await req('/api/security/activity', 'avocate');
    assert.equal(lawyer.status, 200);
    assert.equal(lawyer.json.alerts.length, 1, 'the lawyer is told someone got a wrong code in her dossier');
    assert.deepEqual({ ...lawyer.json.alerts[0], at: undefined }, { at: undefined, caseId: id, caseTitle: 'Bail fictif', blocked: false, who: 'Personne cliente' });
    const client = await req('/api/security/activity', 'client');
    assert.equal(client.json.alerts.length, 0, 'my own checks are not alerts for me');
    assert.deepEqual(client.json.mine.map(m => m.label), ['Code d’appel vérifié : valide', 'Code d’appel vérifié : invalide']);
    assert.equal(client.json.mine[0].caseTitle, 'Bail fictif');
    const stranger = (await req('/api/security/activity', 'intrus')).json;
    assert.deepEqual([stranger.mine, stranger.alerts], [[], []], 'nothing from other people’s dossiers');
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 54: the 5th wrong code alerts the other members once per window, and the failure memory is pruned', async () => {
  const { DatabaseSync } = await import('node:sqlite');
  const { createCallVerification } = await import('../lib/call-verification.mjs');
  const { NOTICE_KINDS, caseAudience } = await import('../lib/notifications.mjs');
  const db = new DatabaseSync(':memory:');
  let now = Date.UTC(2026, 10, 30, 22, 0, 0);
  const audits = [], alerts = [];
  const user = { tenantId: 't1', subject: 'appelant' };
  const cv = createCallVerification({ db, clock: () => now, access: (u, id) => ({ id, role: 'client' }),
    audit: (u, caseId, action) => audits.push(action), onBlocked: (u, caseId) => alerts.push(`${u.subject}/${caseId}`) });
  const wrong = async () => { for (const c of ['000000', '111111', '222222', '333333', '444444']) { try { const r = await cv.check(user, 'dossier-1', { code: c }); if (r.valid) continue; } catch { /* bloqué */ } } };
  await wrong();
  assert.deepEqual(alerts, ['appelant/dossier-1'], 'alert fired on the 5th miss, not later');
  assert.equal(audits.filter(a => a === 'call.verification.blocked').length, 1);
  await assert.rejects(async () => await cv.check(user, 'dossier-1', { code: '555555' }), /Trop d’essais/u);
  assert.equal(alerts.length, 1, 'no second alert inside the same 15-minute window');
  now += 16 * 60 * 1000;
  (await cv.check(user, 'dossier-2', { code: '999999' })).valid || null;
  assert.equal(cv.trackedCount(), 1, 'stale failures of dossier-1 were pruned');
  await wrong();
  assert.equal(alerts.length, 2, 'a new window can alert again');
  assert.equal(NOTICE_KINDS.verification_blocked.audience, 'others');
  await db.exec(`CREATE TABLE members (tenantId TEXT, caseId TEXT, subject TEXT, role TEXT)`);
  await db.prepare('INSERT INTO members VALUES (?,?,?,?)').run('t1', 'dossier-1', 'appelant', 'client');
  await db.prepare('INSERT INTO members VALUES (?,?,?,?)').run('t1', 'dossier-1', 'avocate', 'lawyer');
  assert.deepEqual(await caseAudience(db, user, 'dossier-1', 'verification_blocked'), ['avocate'], 'the person who typed the codes is never the one alerted');
});
