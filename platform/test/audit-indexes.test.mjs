// Lot 77 : le journal d'audit est indexé; la liste des dossiers et « Sécurité de mon compte » ne relisent plus tout le journal.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createStore } from '../lib/store.mjs';

test('lot 77: audit_events and members carry the indexes the hot queries use', async () => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-idx-'));
  const store = createStore({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'b') });
  try {
    const names = (await store.db.prepare("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name IN ('audit_events','members')").all()).map(r => r.name);
    for (const name of ['audit_case_action', 'audit_case_time', 'audit_subject_action', 'audit_action_time', 'members_subject']) assert.ok(names.includes(name), name);
    const plan = async sql => (await store.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()).map(r => r.detail).join(' | ');
    assert.match(await plan("SELECT MAX(createdAt) FROM audit_events WHERE tenantId='t' AND caseId='c' AND subject='s' AND action='case.read'"), /audit_case_action/u);
    assert.match(await plan("SELECT * FROM audit_events WHERE tenantId='t' AND caseId='c' ORDER BY createdAt"), /audit_case/u);
    assert.match(await plan("SELECT action FROM audit_events INDEXED BY audit_subject_action WHERE tenantId='t' AND subject='s' AND action IN ('a','b') AND createdAt>'2026'"), /audit_subject_action \(tenantId=\? AND subject=\? AND action=\?/u);
    assert.doesNotMatch(await plan("SELECT * FROM members WHERE tenantId='t' AND subject='s'"), /SCAN members/u);
    // Many audit rows: listing cases stays fast.
    const u = { tenantId: 't', subject: 'moi', product: 'besoinavocat', active: true };
    const ids = await Promise.all(Array.from({ length: 20 }, async (_, i) => (await store.createCase(u, { title: `Dossier ${i}`, reference: '' })).id));
    const ins = store.db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)');
    await store.db.exec('BEGIN'); for (let i = 0; i < 60000; i++) await ins.run(`e${i}`, 't', i % 5 ? `autre${i % 30}` : 'moi', ids[i % 20], 'case.read', null, new Date(Date.UTC(2026, 10, 1) + i * 1000).toISOString(), '{}'); await store.db.exec('COMMIT');
    const t = performance.now(); await store.listCases(u); const ms = performance.now() - t;
    assert.ok(ms < 200, `listCases took ${Math.round(ms)} ms`);
  } finally { await store.close?.(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 78: append-only event tables are indexed by their parent (deadline, request, envelope, support ticket)', async () => {
  const { createApp } = await import('../server.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-idx78-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'b'), authenticate: async () => null, env: {} });
  try {
    const plan = async sql => (await app.store.db.prepare(`EXPLAIN QUERY PLAN ${sql}`).all()).map(r => r.detail).join(' | ');
    assert.match(await plan("SELECT * FROM case_deadline_events WHERE deadlineId='d' AND tenantId='t' ORDER BY seq"), /case_deadline_events_deadline/u);
    assert.match(await plan("SELECT * FROM document_request_events WHERE requestId='r' AND tenantId='t' ORDER BY seq"), /document_request_events_request/u);
    assert.match(await plan("SELECT * FROM signature_envelope_events WHERE envelopeRowId='e' ORDER BY seq"), /signature_envelope_events_envelope/u);
    assert.match(await plan("SELECT * FROM support_messages WHERE ticketId='x' ORDER BY seq DESC LIMIT 1"), /support_messages_ticket/u);
  } finally { await app.close(); await rm(dir, { recursive: true, force: true }); }
});

test('lot 79: « Sécurité de mon compte » stays fast with a large audit journal', async () => {
  const { createSecurityActivity } = await import('../lib/security-activity.mjs');
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-idx79-'));
  const store = createStore({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'b') });
  try {
    const u = { tenantId: 't', subject: 'moi', product: 'besoinavocat', active: true };
    const ids = await Promise.all(Array.from({ length: 20 }, async (_, i) => (await store.createCase(u, { title: `Dossier ${i}`, reference: '' })).id));
    const ins = store.db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)');
    const base = Date.now() - 86_400_000;
    await store.db.exec('BEGIN'); for (let i = 0; i < 80000; i++) await ins.run(`e${i}`, 't', i % 4 ? `autre${i % 30}` : 'moi', ids[i % 20], i === 5 ? 'call.verification.invalid' : 'case.read', null, new Date(base + i * 100).toISOString(), '{}'); await store.db.exec('COMMIT');
    const activity = createSecurityActivity({ db: store.db });
    const t = performance.now(); const read = await activity.read(u); const ms = performance.now() - t;
    assert.equal(read.alerts.length, 1);
    assert.ok(ms < 60, `security activity took ${Math.round(ms)} ms`);
  } finally { await store.close?.(); await rm(dir, { recursive: true, force: true }); }
});
