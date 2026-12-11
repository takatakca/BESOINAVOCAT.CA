import test from 'node:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve, basename } from 'node:path';
import { Worker } from 'node:worker_threads';
import { createStore } from '../lib/store.mjs';
import { createCommunications, communicationInput, zoomJoinUrl } from '../lib/communications.mjs';

const users = Object.fromEntries(['client', 'lawyer', 'owner', 'stranger'].map(subject => [subject, { subject, tenantId: 'tenant-a' }]));
const body = { title: 'Synthetic consultation', kind: 'video', scheduledAt: '2026-11-01T18:00:00Z', joinUrl: 'https://us02web.zoom.us/j/12345678901?pwd=synthetic' };
const fails = (fn, status) => assert.throws(fn, error => error.status === status);
const failsAsync = (fn, status) => assert.rejects(async () => { await fn(); }, error => error.status === status);
async function fixture(t, rates = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ba-communications-'));
  const dbPath = join(dir, 'db.sqlite'); const blobDir = join(dir, 'blobs');
  const store = createStore({ dbPath, blobDir });
  const caseId = (await store.createCase(users.client, { title: 'Synthetic', reference: 'SYNTHETIC' })).id;
  for (const role of ['owner', 'lawyer']) await store.provisionMembership({ ...users[role], caseId, role });
  const audit = async (user, caseId, action, id = null, details = {}) => await store.db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)').run(randomUUID(), user.tenantId, user.subject, caseId, action, id, new Date().toISOString(), JSON.stringify(details));
  let time = Date.parse('2026-11-01T18:00:00Z');
  const api = createCommunications({ db: store.db, access: store.access, audit, clock: () => time, rates });
  t.after(async () => { await store.close(); assert.equal(dirname(dir), resolve(tmpdir())); assert.ok(basename(dir).startsWith('ba-communications-')); rmSync(dir, { recursive: true, force: true }); });
  const schedule = (value = body, key = randomUUID()) => api.schedule(users.lawyer, caseId, value, key);
  return { api, store, caseId, schedule, advance: ms => { time += ms; }, getTime: () => time, dbPath, blobDir };
}

test('only participant Zoom HTTPS links; malformed inputs and provider claims rejected', () => {
  assert.equal(zoomJoinUrl('https://zoom.us/j/123456789'), 'https://zoom.us/j/123456789');
  assert.equal(zoomJoinUrl(''), null);
  for (const url of ['http://zoom.us/j/123456789', 'https://zoom.us.evil.test/j/123456789', 'https://evil.test/zoom.us/j/123456789',
    'https://zoom.us@evil.test/j/123456789', 'https://user@zoom.us/j/123456789', 'https://zoom.us:8443/j/123456789',
    'https://zoom.us./j/123456789', 'https://zoom.us/j/123456789#x', 'https://zoom.us/s/123456789?zak=host',
    'https://zoom.us/j/123456789?redirect=https://evil.test', 'https://zoom.us/j/123456789?pwd=a&pwd=b', 'https://zoom.us\\@evil.test/j/123456789']) fails(() => zoomJoinUrl(url), 400);
  fails(() => communicationInput({ ...body, providerVerified: true }), 400);
  fails(() => communicationInput({ ...body, rateCentsPerMinute: 1 }), 400);
  fails(() => communicationInput({ ...body, kind: 'phone' }), 400);
  fails(() => communicationInput({ ...body, scheduledAt: '2026-02-30T12:00:00Z' }), 400);
});

test('case permissions, tenant isolation and scheduling idempotence', async t => {
  const f = await fixture(t); const key = randomUUID();
  await failsAsync(() => f.api.schedule(users.client, f.caseId, body, key), 403);
  const session = await f.schedule(body, key);
  assert.equal((await f.schedule(body, key)).id, session.id);
  await failsAsync(async () => await f.schedule({ ...body, title: 'Changed' }, key), 409);
  assert.equal((await f.api.list(users.client, f.caseId)).sessions.length, 1);
  const second = (await f.store.createCase(users.client, { title: 'Other', reference: '' })).id;
  await failsAsync(() => f.api.start(users.client, second, session.id), 404);
  for (const outsider of [users.stranger, { ...users.client, tenantId: 'tenant-b' }]) {
    await failsAsync(() => f.api.list(outsider, f.caseId), 404);
    await failsAsync(() => f.api.start(outsider, f.caseId, session.id), 404);
    await failsAsync(() => f.api.listUsage(outsider, f.caseId), 404);
  }
  assert.equal((await f.store.db.prepare("SELECT count(*) n FROM audit_events WHERE action='communication.scheduled'").get()).n, 1);
  const details = await f.store.db.prepare("SELECT details FROM audit_events WHERE action LIKE 'communication.%'").all();
  assert.equal(JSON.stringify(details).includes('pwd'), false);
});

test('manual timers are personal, server-timed, persistent and never automatically billed', async t => {
  const f = await fixture(t); const session = await f.schedule();
  const first = await f.api.start(users.client, f.caseId, session.id);
  assert.equal((await f.api.start(users.client, f.caseId, session.id)).id, first.id);
  await failsAsync(() => f.api.end(users.lawyer, f.caseId, session.id), 409);
  await f.advance(61234);
  const ended = await f.api.end(users.client, f.caseId, session.id);
  assert.equal(ended.seconds, 61);
  assert.equal(ended.providerVerified, false);
  await f.advance(60000);
  assert.deepEqual(await f.api.end(users.client, f.caseId, session.id), ended);
  assert.deepEqual(await f.api.start(users.client, f.caseId, session.id), ended);
  const usage = (await f.api.listUsage(users.lawyer, f.caseId)).entries;
  assert.equal(usage.length, 1);
  assert.equal(usage[0].estimateCents, null);
  assert.equal(usage[0].billed, false);
  assert.equal(usage[0].durationSource, 'manual_server_timer');
  await failsAsync(() => f.store.db.prepare('UPDATE communication_usage SET seconds=1').run(), undefined);
  await failsAsync(() => f.api.cancel(users.lawyer, f.caseId, session.id), 409);
});

test('at most one active timer per identity; each participant has a separate timer', async t => {
  const f = await fixture(t); const one = await f.schedule(); const two = await f.schedule();
  await f.api.start(users.client, f.caseId, one.id);
  await failsAsync(() => f.api.start(users.client, f.caseId, two.id), 409);
  await f.api.start(users.lawyer, f.caseId, one.id);
  const c = (await f.api.list(users.client, f.caseId)).sessions.find(s => s.id === one.id).ownTimer;
  const l = (await f.api.list(users.lawyer, f.caseId)).sessions.find(s => s.id === one.id).ownTimer;
  assert.notEqual(c.id, l.id);
  assert.equal((await f.api.list(users.owner, f.caseId)).sessions.find(s => s.id === one.id).ownTimer, null);
});

test('the caller can still find and stop an active timer beyond 200 later appointments', async t => {
  const f = await fixture(t);
  const old = await f.schedule({ ...body, scheduledAt: '2026-10-01T10:00:00Z' });
  await f.api.start(users.client, f.caseId, old.id);
  for (let index = 0; index < 200; index++) await f.schedule({ ...body, title: `Later synthetic appointment ${index}` });
  const list = await f.api.list(users.client, f.caseId);
  assert.equal(list.sessions.length, 200);
  assert.equal(list.hasMore, true);
  assert.equal(list.sessions[0].id, old.id);
  assert.equal(list.sessions[0].ownTimer.status, 'running');
  // Another member neither sees that timer nor has their ordering changed by it.
  const other = await f.api.list(users.owner, f.caseId);
  assert.equal(other.sessions.some(session => session.id === old.id), false);
  assert.ok(other.sessions.every(session => session.ownTimer === null));
  await f.advance(61000);
  assert.equal((await f.api.end(users.client, f.caseId, list.sessions[0].id)).seconds, 61);
  const stopped = await f.api.list(users.client, f.caseId);
  assert.equal(stopped.sessions.some(session => session.id === old.id), false);
  assert.equal((await f.api.start(users.client, f.caseId, stopped.sessions[0].id)).status, 'running');
});

test('configured rates produce explicit estimates; approval requires another manager', async t => {
  const f = await fixture(t, { videoCentsPerMinute: 101 }); const s = await f.schedule();
  await f.api.start(users.lawyer, f.caseId, s.id); await f.advance(61000); await f.api.end(users.lawyer, f.caseId, s.id);
  const usage = (await f.api.listUsage(users.client, f.caseId)).entries[0];
  assert.equal(usage.estimateCents, 103);
  assert.equal(usage.rateCentsPerMinute, 101);
  await failsAsync(() => f.api.approveUsage(users.lawyer, f.caseId, usage.id), 403);
  await failsAsync(() => f.api.approveUsage(users.client, f.caseId, usage.id), 403);
  const approved = await f.api.approveUsage(users.owner, f.caseId, usage.id);
  assert.equal(approved.status, 'approved_internal_only');
  assert.equal(approved.billed, false);
  assert.deepEqual(await f.api.approveUsage(users.owner, f.caseId, usage.id), approved);
  assert.equal((await f.store.db.prepare('SELECT count(*) n FROM communication_usage_approvals').get()).n, 1);
});

test('clock reversal refuses closing; forgotten timers keep full evidence with review flag', async t => {
  const f = await fixture(t, { phoneCentsPerMinute: 50 }); const s = await f.schedule({ ...body, kind: 'phone', joinUrl: null });
  assert.equal(s.providerState, 'not_connected');
  await f.api.start(users.client, f.caseId, s.id); await f.advance(-1000);
  await failsAsync(() => f.api.end(users.client, f.caseId, s.id), 409);
  await f.advance(86402000); await f.api.end(users.client, f.caseId, s.id);
  const usage = (await f.api.listUsage(users.client, f.caseId)).entries[0];
  assert.equal(usage.seconds, 86401); assert.equal(usage.needsReview, true); assert.equal(usage.estimateCents, null);
  await failsAsync(() => f.api.approveUsage(users.owner, f.caseId, usage.id), 409);
});

test('cancellation is idempotent and prohibits starting a cancelled appointment', async t => {
  const f = await fixture(t); const s = await f.schedule();
  await failsAsync(() => f.api.cancel(users.client, f.caseId, s.id), 403);
  const cancelled = await f.api.cancel(users.owner, f.caseId, s.id);
  assert.equal(cancelled.status, 'cancelled');
  assert.deepEqual(await f.api.cancel(users.owner, f.caseId, s.id), cancelled);
  await failsAsync(() => f.api.start(users.client, f.caseId, s.id), 409);
});

test('concurrent SQLite connections close once and append a single usage event', async t => {
  const f = await fixture(t); const s = await f.schedule(); await f.api.start(users.client, f.caseId, s.id); await f.advance(60000);
  const workerCode = `const {parentPort,workerData:d}=require('node:worker_threads');
    (async()=>{const {createStore}=await import(d.storeModule);const {createCommunications}=await import(d.module);
      const store=createStore({dbPath:d.dbPath,blobDir:d.blobDir});
      const audit=async (u,c,a,id=null,details={})=>await store.db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)').run(require('node:crypto').randomUUID(),u.tenantId,u.subject,c,a,id,new Date().toISOString(),JSON.stringify(details));
      const api=createCommunications({db:store.db,access:store.access,audit,clock:()=>d.time});
      parentPort.postMessage(await api.end(d.user,d.caseId,d.sessionId));await store.close();
    })().catch(e=>{parentPort.postMessage({error:e.message});process.exitCode=1;});`;
  const run = () => new Promise(async (resolve, reject) => {
    const worker = new Worker(workerCode, { eval: true, workerData: {
      storeModule: new URL('../lib/store.mjs', import.meta.url).href, module: new URL('../lib/communications.mjs', import.meta.url).href,
      dbPath: f.dbPath, blobDir: f.blobDir, user: users.client, caseId: f.caseId, sessionId: s.id, time: await f.getTime(),
    } });
    let result;
    worker.on('message', message => { result = message; }); worker.on('error', reject);
    worker.on('exit', code => code ? reject(new Error(result?.error || `worker exit ${code}`)) : resolve(result));
  });
  const [one, two] = await Promise.all([run(), run()]);
  assert.deepEqual(one, two); assert.equal(one.seconds, 60);
  assert.equal((await f.api.listUsage(users.client, f.caseId)).entries.length, 1);
  assert.equal((await f.store.db.prepare("SELECT count(*) n FROM audit_events WHERE action='communication.timer_ended'").get()).n, 1);
});

test('appointments and usages page beyond 200 without gaps or repeats', async t => {
  const f = await fixture(t);
  for (let index = 0; index < 205; index++) await f.schedule({ ...body, title: `Synthetic appointment ${index}`, scheduledAt: new Date(Date.parse('2026-01-01T10:00:00Z') + index * 3600000).toISOString() });
  const first = await f.api.list(users.client, f.caseId);
  assert.equal(first.sessions.length, 200);
  assert.equal(first.nextOffset, 200);
  const second = await f.api.list(users.client, f.caseId, { offset: first.nextOffset });
  assert.equal(second.sessions.length, 5);
  assert.equal(second.hasMore, false);
  assert.equal(second.nextOffset, null);
  const ids = [...first.sessions, ...second.sessions].map(s => s.id);
  assert.equal(new Set(ids).size, 205, 'every appointment exactly once');
  const small = await f.api.list(users.client, f.caseId, { offset: 10, limit: 3 });
  assert.deepEqual(small.sessions.map(s => s.id), ids.slice(10, 13));
  for (const bad of [{ offset: -1 }, { limit: 0 }, { limit: 201 }, { offset: 1.5 }]) await failsAsync(() => f.api.list(users.client, f.caseId, bad), 400);
  await failsAsync(() => f.api.listUsage(users.client, f.caseId, { limit: 500 }), 400);
  const usage = await f.api.listUsage(users.client, f.caseId, { offset: 0, limit: 5 });
  assert.equal(usage.offset, 0);
  assert.equal(usage.nextOffset, null);
  await failsAsync(() => f.api.list(users.stranger, f.caseId, { offset: 200 }), 404);
});
