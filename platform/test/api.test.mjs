import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createHash } from 'node:crypto';
import { mkdtemp, rm, readdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createApp } from '../server.mjs';
import { createIntrospection } from '../lib/identity.mjs';
import {MAX_DOCUMENT_JSON_BYTES} from '../lib/validation.mjs';

const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const users = {
  alice: { subject: 'alice', tenantId: 'tenant-a', product: 'besoinavocat', active: true },
  colleague: { subject: 'colleague', tenantId: 'tenant-a', product: 'besoinavocat', active: true },
  lawyer: { subject: 'lawyer', tenantId: 'tenant-a', product: 'besoinavocat', active: true },
  owner: { subject: 'owner', tenantId: 'tenant-a', product: 'besoinavocat', active: true },
  stranger: { subject: 'stranger', tenantId: 'tenant-a', product: 'besoinavocat', active: true },
  otherTenant: { subject: 'alice', tenantId: 'tenant-b', product: 'besoinavocat', active: true },
};

test('structured search HTTP supports bounded global results, valid citations and current authorized scope only', async t => {
  const f = await fixture(t);
  const first = await f.createCase('alice', 'First synthetic case');
  const second = await f.createCase('alice', 'Second synthetic case');
  const privateCase = await f.createCase('colleague', 'Private synthetic case');
  const alien = await f.createCase('otherTenant', 'Another tenant');
  const sources = [];
  for (const [item, token] of [[first, 'alice'], [second, 'alice'], [privateCase, 'colleague'], [alien, 'otherTenant']]) {
    const uploaded = await f.upload(item.id, '%PDF-1.4 Synthetic FournisseurDemo bytes', { name: 'Facture FournisseurDemo.pdf', extractedText: 'Facture FournisseurDemo', mimeType: 'application/pdf' }, token);
    assert.equal(uploaded.status, 201);
    sources.push(uploaded.json.document);
  }
  f.app.store.db.prepare('INSERT INTO document_pages VALUES (?,?,?,?,?,?,?,?)').run('tenant-a', first.id, sources[0].id, 1, 9, 'Facture de FournisseurDemo à contrôler.', 'ocr_a_controler', '{}');
  const query = `/api/search?q=${encodeURIComponent('Montre-moi les factures de FournisseurDemo')}&limit=1`;
  assert.equal((await f.request(query, { token: null })).status, 401);
  assert.equal((await f.request(query, { method: 'POST', body: {} })).status, 405);
  const result = await f.request(query);
  assert.equal(result.status, 200, result.text);
  assert.equal(result.json.ai, false); assert.deepEqual(result.json.terms, ['facture', 'fournisseurdemo']);
  assert.deepEqual(result.json.scope.caseIds.sort(), [first.id, second.id].sort());
  assert.equal(result.json.results.length, 1); assert.equal(result.json.hasMore, true); assert.equal(result.json.nextOffset, 1);
  const next = await f.request(`${query}&offset=1`);
  assert.equal(next.json.results.length, 1); assert.equal(next.json.hasMore, false); assert.equal(next.json.nextOffset, null);
  const hits = [...result.json.results, ...next.json.results];
  assert.deepEqual(new Set(hits.map(hit => hit.caseId)), new Set([first.id, second.id]));
  const cited = hits.find(hit => hit.citation);
  assert.equal(cited.citation.page, 9); assert.equal(cited.citation.extractionVerified, false);
  const page = await f.request(cited.citation.pagesUrl);
  assert.equal(page.status, 200); assert.equal(page.json.pages[0].text, 'Facture de FournisseurDemo à contrôler.');
  assert.equal((await f.request(cited.downloadUrl)).status, 200);
  assert.equal((await f.request(`${query}&caseId=${privateCase.id}`)).status, 404);
  assert.equal((await f.request(`${query}&caseId=${alien.id}`)).status, 404);
  assert.equal((await f.request(`${query}&caseId=${second.id}`)).json.results.length, 1);
  f.app.store.db.prepare('DELETE FROM members WHERE tenantId=? AND caseId=? AND subject=?').run('tenant-a', first.id, 'alice');
  assert.equal((await f.request(cited.citation.pagesUrl)).status, 404);
  assert.equal((await f.request(cited.downloadUrl)).status, 404);
  assert.deepEqual((await f.request(query)).json.scope.caseIds, [second.id]);
  assert.equal((await f.request('/api/capabilities')).json.structuredSearch, true);
});

test('structured search rejects unknown, duplicated, oversized or malformed query parameters', async t => {
  const f = await fixture(t);
  for (const suffix of ['', '?q=', '?q=montre+moi+les', '?q=%CC%81', `?q=${'a'.repeat(201)}`, '?q=fournisseurdemo&q=other',
    '?q=fournisseurdemo&tenantId=other', '?q=fournisseurdemo&mode=', '?q=fournisseurdemo&mode=semantic', '?q=fournisseurdemo&limit=51', '?q=fournisseurdemo&limit=0',
    '?q=fournisseurdemo&offset=-1', '?q=fournisseurdemo&offset=1e3', '?q=fournisseurdemo&offset=100001', '?q=fournisseurdemo&caseId=', '?q=fournisseurdemo&caseId=bad']) {
    assert.equal((await f.request(`/api/search${suffix}`)).status, 400, suffix);
  }
});

test('optional addons require a session and expose no purchase, connection or case entitlement', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/addons', { token: null })).status, 401);
  const catalog = await f.request('/api/addons');
  assert.equal(catalog.status, 200);
  assert.equal(catalog.json.checkoutEnabled, false);
  assert.deepEqual(catalog.json.items.map(item => item.id), ['internal_chat', 'zoom', 'phone']);
  for (const item of catalog.json.items) {
    assert.equal(item.price.amountCents, null);
    assert.equal(item.canPurchase, false);
    assert.equal(item.canConnect, false);
    assert.equal(item.caseAccessGranted, false);
  }
  assert.deepEqual((await f.request('/api/capabilities')).json.addons, catalog.json);
  assert.equal((await f.request('/api/addons', { method: 'POST', body: { id: 'zoom', amountCents: 1 } })).status, 404);
  assert.equal((await f.request('/api/cases')).json.cases.length, 0);
});

test('communication HTTP workflow isolates tenants, controls roles and never bills manual usage', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  await f.member(item.id, 'lawyer', 'lawyer');
  await f.member(item.id, 'owner', 'owner');
  const base = `/api/cases/${item.id}`;
  const payload = { kind: 'video', title: 'Synthetic consultation', scheduledAt: '2026-11-01T14:00:00Z', joinUrl: 'https://zoom.us/j/12345678901' };
  const options = { method: 'POST', body: payload, headers: { 'Idempotency-Key': 'synthetic-meeting-0001' } };
  assert.equal((await f.request(`${base}/communications`, options)).status, 403);
  assert.equal((await f.request(`${base}/communications`, { ...options, token: 'lawyer', headers: {} })).status, 400);
  const scheduled = await f.request(`${base}/communications`, { ...options, token: 'lawyer' });
  assert.equal(scheduled.status, 201, scheduled.text);
  const id = scheduled.json.session.id;
  assert.equal((await f.request(`${base}/communications`, { ...options, token: 'lawyer' })).json.session.id, id);
  assert.equal((await f.request(`${base}/communications`, { ...options, token: 'lawyer', body: { ...payload, title: 'Different' } })).status, 409);
  for (const token of ['stranger', 'otherTenant', null]) {
    for (const suffix of ['/communications', '/usage']) {
      assert.equal((await f.request(base + suffix, { token })).status, token ? 404 : 401);
    }
    assert.equal((await f.request(`${base}/communications/${id}/start`, { method: 'POST', body: {}, token })).status, token ? 404 : 401);
  }
  const timerPath = `${base}/communications/${id}`;
  assert.equal((await f.request(`${timerPath}/start`, { method: 'POST', body: { subject: 'lawyer' } })).status, 400);
  const started = await f.request(`${timerPath}/start`, { method: 'POST', body: {} });
  assert.equal(started.status, 200);
  assert.equal(started.json.timer.status, 'running');
  assert.equal((await f.request(`${timerPath}/start`, { method: 'POST', body: {} })).json.timer.id, started.json.timer.id);
  assert.equal((await f.request(`${timerPath}/cancel`, { method: 'POST', token: 'lawyer', body: {} })).status, 409);
  const ended = await f.request(`${timerPath}/end`, { method: 'POST', body: {} });
  assert.equal(ended.status, 200);
  assert.equal(ended.json.timer.status, 'ended');
  assert.equal(ended.json.timer.providerVerified, false);
  await f.request(`${timerPath}/end`, { method: 'POST', body: {} });
  const usage = (await f.request(`${base}/usage`)).json;
  assert.equal(usage.entries.length, 1);
  assert.equal(usage.billingEnabled, false);
  assert.equal(usage.entries[0].estimateCents, null);
  assert.equal(usage.entries[0].billed, false);
  await f.member(item.id, 'alice', 'owner');
  const approval = `${base}/usage/${usage.entries[0].id}/approve`;
  assert.equal((await f.request(approval, { method: 'POST', body: {} })).status, 403);
  const approved = await f.request(approval, { method: 'POST', token: 'lawyer', body: {} });
  assert.equal(approved.status, 200);
  assert.equal(approved.json.usage.status, 'approved_internal_only');
  const detail = (await f.request(base)).json;
  assert.equal(detail.communications.sessions.length, 1);
  assert.equal(detail.usage.entries[0].billed, false);
  assert.equal((await f.request('/api/capabilities')).json.communications.providers.phone, 'not_connected');
});

async function fixture(t, options = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), 'besoinavocat-api-test-'));
  const blobDir = path.join(directory, 'blobs');
  const app = createApp({ dbPath: path.join(directory, 'database.sqlite'), blobDir,
    authenticate: options.authenticate ?? (async token => users[token] ?? null) });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  t.after(async () => {
    await new Promise(async (resolve, reject) => await app.close(error => error ? reject(error) : resolve()));
    assert.equal(path.dirname(directory), path.resolve(tmpdir()));
    assert.ok(path.basename(directory).startsWith('besoinavocat-api-test-'));
    await rm(directory, { recursive: true, force: true });
  });
  async function request(route, { token = 'alice', method = 'GET', body, headers = {}, raw } = {}) {
    const outgoing = { ...headers };
    if (token !== null) outgoing.Authorization = `Bearer ${token}`;
    if (body !== undefined) outgoing['Content-Type'] = 'application/json';
    const response = await fetch(base + route, { method, headers: outgoing,
      body: raw === undefined ? (body === undefined ? undefined : JSON.stringify(body)) : raw });
    const bytes = Buffer.from(await response.arrayBuffer());
    const text = bytes.toString('utf8');
    return { status: response.status, headers: response.headers, bytes, text,
      json: /^application\/json/.test(response.headers.get('content-type') || '') ? JSON.parse(text) : null };
  }
  async function createCase(token = 'alice', title = 'Synthetic case') {
    const result = await request('/api/cases', { token, method: 'POST', body: { title, reference: 'SYNTHETIC' } });
    assert.equal(result.status, 201, result.text);
    return result.json.case;
  }
  async function member(caseId, token, role = 'client') {
    await app.store.provisionMembership({ tenantId: users[token].tenantId, caseId, subject: users[token].subject, role });
  }
  async function upload(caseId, content = 'Synthetic source bytes', extra = {}, token = 'alice') {
    return request(`/api/cases/${caseId}/documents`, { method: 'POST', token,
      body: { name: 'piece.txt', mimeType: 'text/plain', contentBase64: Buffer.from(content).toString('base64'),
        sourceType: 'original', reviewStatus: 'a_verifier', sourceReference: 'Synthetic test fixture', ...extra } });
  }
  return { app, directory, blobDir, base, request, createCase, member, upload };
}

test('protected endpoints require bearer identity; cookies, query tokens and claimed headers grant nothing', async t => {
  const f = await fixture(t);
  assert.equal((await f.request('/api/health', { token: null })).status, 200);
  for (const [route, headers] of [['/api/me', {}], ['/api/cases', { Cookie: 'session=alice', 'X-Role': 'owner', 'X-Tenant-Id': 'tenant-a' }], ['/api/cases?token=alice', {}]]) {
    assert.equal((await f.request(route, { token: null, headers })).status, 401);
  }
  assert.equal((await f.request('/api/me', { token: 'unrecognized' })).status, 401);
  const me = await f.request('/api/me');
  assert.equal(me.status, 200);
  assert.deepEqual(me.json.user, users.alice);
});

test('unconfigured identity returns 503 with bearer, and 401 without; never creates a local fallback identity', async t => {
  const f = await fixture(t, { authenticate: createIntrospection(null) });
  assert.equal((await f.request('/api/cases', { token: null })).status, 401);
  const result = await f.request('/api/cases');
  assert.equal(result.status, 503);
  assert.equal(result.json.error.code, 'IDENTITY_UNAVAILABLE');
  assert.equal((await f.app.store.db.prepare('SELECT COUNT(*) AS n FROM cases').get()).n, 0);
});

test('an identity with injected owner role is invalid even when returned by an authenticator', async t => {
  const f = await fixture(t, { authenticate: async () => ({ ...users.alice, role: 'owner' }) });
  assert.equal((await f.request('/api/cases')).status, 401);
});

test('duplicate Authorization headers fail closed', async t => {
  const f = await fixture(t);
  const status = await new Promise((resolve, reject) => {
    const req = http.request(f.base + '/api/me', { headers: { Authorization: ['Bearer alice', 'Bearer owner'] } }, res => {
      res.resume(); res.on('end', () => resolve(res.statusCode));
    });
    req.on('error', reject); req.end();
  });
  assert.equal(status, 401);
});

test('a new case grants client role only, and public membership/role escalation is unavailable', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  assert.equal(item.role, 'client');
  assert.equal((await f.request(`/api/cases/${item.id}/audit`)).status, 403);
  assert.equal((await f.request('/api/cases', { method: 'POST', body: { title: 'Forbidden', role: 'owner', tenantId: 'tenant-b' } })).status, 400);
  const grant = await f.request(`/api/cases/${item.id}/members`, { method: 'POST', body: { subject: 'alice', role: 'owner' } });
  assert.equal(grant.status, 404);
  assert.equal((await f.request(`/api/cases/${item.id}`)).json.case.role, 'client');
});

test('lot 17b: the client directory lists the clients of the cases one follows as lawyer or owner, nothing else', async t => {
  const f = await fixture(t);
  const first = await f.createCase('alice', 'Bail commercial'), second = await f.createCase('colleague', 'Succession');
  const foreign = await f.createCase('stranger', 'Dossier étranger');
  await f.member(first.id, 'lawyer', 'lawyer'); await f.member(second.id, 'lawyer', 'lawyer'); await f.member(first.id, 'owner', 'owner');
  f.app.store.db.prepare('INSERT INTO client_accounts (subject,tenantId,email,name,active,createdAt,updatedAt) VALUES (?,?,?,?,1,?,?)').run('alice', 'tenant-a', 'alice@example.test', 'Alice Tremblay', '2026-11-01T00:00:00.000Z', '2026-11-01T00:00:00.000Z');
  assert.equal((await f.request(`/api/cases/${first.id}/profile`, { method: 'POST', body: { domain: 'civil', summary: 'Un bail' } })).status, 200);
  await f.upload(first.id);
  assert.equal((await f.request('/api/clients?x=1', { token: 'lawyer' })).status, 400);
  assert.equal((await f.request('/api/clients', { token: 'lawyer', method: 'POST', body: {} })).status, 405);
  const list = (await f.request('/api/clients', { token: 'lawyer' })).json.clients;
  assert.deepEqual(list.map(p => p.subject), ['alice', 'colleague'], 'the most recently active client first; the stranger’s case is not followed');
  assert.equal(list[0].name, 'Alice Tremblay'); assert.equal(list[0].email, 'alice@example.test');
  assert.equal(list[1].name, null, 'no account row: nothing invented');
  assert.deepEqual(list[0].cases.map(c => [c.title, c.domain, c.domainLabel, c.status, Boolean(c.lastActivity)]), [['Bail commercial', 'civil', 'Civil et contrats', 'preparation', true]]);
  assert.deepEqual((await f.request('/api/clients', { token: 'owner' })).json.clients.map(p => p.subject), ['alice']);
  assert.deepEqual((await f.request('/api/clients')).json.clients, [], 'a client is not a lawyer: empty directory');
  assert.deepEqual((await f.request('/api/clients', { token: 'stranger' })).json.clients, [], 'own cases as client do not list oneself');
  assert.ok(foreign.id);
});

test('tenant isolation applies to lists, detail, download, search, writes and audit even for the same subject', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  const doc = (await f.upload(item.id, 'TENANT-A-ONLY', { extractedText: 'TENANT-A-ONLY' })).json.document;
  assert.deepEqual((await f.request('/api/cases', { token: 'otherTenant' })).json.cases, []);
  for (const route of [`/api/cases/${item.id}`, doc.downloadUrl, `/api/cases/${item.id}/search?q=TENANT`, `/api/cases/${item.id}/audit`]) {
    const result = await f.request(route, { token: 'otherTenant' });
    assert.equal(result.status, 404);
    assert.doesNotMatch(result.text, /TENANT-A-ONLY/);
  }
  assert.equal((await f.upload(item.id, 'attack', {}, 'otherTenant')).status, 404);
  assert.equal((await f.request(`/api/cases/${item.id}/messages`, { token: 'otherTenant', method: 'POST', body: { body: 'attack' } })).status, 404);
  assert.equal((await f.request(`/api/cases/${item.id}`)).json.documents.length, 1);
});

test('same-tenant membership is required; membership on another case does not confer access', async t => {
  const f = await fixture(t);
  const first = await f.createCase();
  const other = await f.createCase('stranger');
  const doc = (await f.upload(first.id)).json.document;
  assert.equal((await f.request(`/api/cases/${first.id}`, { token: 'stranger' })).status, 404);
  assert.equal((await f.request(doc.downloadUrl, { token: 'stranger' })).status, 404);
  await f.member(first.id, 'colleague');
  assert.equal((await f.request(`/api/cases/${first.id}`, { token: 'colleague' })).status, 200);
  assert.equal((await f.request(`/api/cases/${other.id}`, { token: 'colleague' })).status, 404);
  assert.equal((await f.request(`/api/cases/${other.id}/documents/${doc.id}/download`, { token: 'stranger' })).status, 404);
});

test('uploads preserve original bytes and SHA; metadata versions are immutable and branching from old version conflicts', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  const first = await f.upload(item.id, 'First original');
  assert.equal(first.status, 201, first.text);
  const a = first.json.document;
  assert.equal(a.sha256, hash('First original'));
  assert.equal(a.versionNumber, 1);
  const second = await f.upload(item.id, 'Second supplied version', { versionOf: a.id });
  assert.equal(second.status, 201, second.text);
  const b = second.json.document;
  assert.equal(b.versionNumber, 2);
  assert.equal(b.versionOf, a.id);
  assert.equal(b.rootDocumentId, a.rootDocumentId);
  assert.equal((await f.upload(item.id, 'Conflicting branch', { versionOf: a.id })).status, 409);
  for (const [doc, content] of [[a, 'First original'], [b, 'Second supplied version']]) {
    const download = await f.request(doc.downloadUrl);
    assert.equal(download.status, 200);
    assert.equal(download.text, content);
    assert.equal(download.headers.get('x-content-sha256'), hash(content));
    assert.equal(download.headers.get('content-type'), 'application/octet-stream');
    assert.match(download.headers.get('content-disposition'), /^attachment;/);
    assert.equal(download.headers.get('x-content-type-options'), 'nosniff');
  }
  assert.equal((await f.request(`/api/cases/${item.id}/documents/${a.id}`, { method: 'PATCH', body: { name: 'changed' } })).status, 404);
  assert.equal((await f.request(`/api/cases/${item.id}/documents/${a.id}`, { method: 'DELETE' })).status, 404);
  await assert.rejects(f.app.store.db.prepare('UPDATE documents SET name=? WHERE id=?').run('changed', a.id), /immutable/);
  await assert.rejects(f.app.store.db.prepare('DELETE FROM documents WHERE id=?').run(a.id), /immutable/);
  assert.equal((await f.request(a.downloadUrl)).text, 'First original');
});

test('identical bytes have one stored blob per tenant; occurrences retain provenance and do not imply a new version', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  const a = (await f.upload(item.id, 'Same bytes', { sourceReference: 'First collection' })).json.document;
  const b = (await f.upload(item.id, 'Same bytes', { sourceReference: 'Second collection' })).json.document;
  assert.equal(a.sha256, b.sha256);
  assert.notEqual(a.id, b.id);
  assert.equal(a.versionNumber, 1);
  assert.equal(b.versionNumber, 1);
  assert.notEqual(a.rootDocumentId, b.rootDocumentId);
  assert.equal(a.duplicateOf, null);
  assert.equal(b.duplicateOf, a.id);
  assert.deepEqual(b.sameHashDocumentIds, [a.id]);
  assert.equal(b.deduplicationScope, 'same_bytes_in_this_case_only');
  const details = (await f.request(`/api/cases/${item.id}`)).json;
  assert.equal(details.documents.length, 2);
  assert.deepEqual(new Set(details.documents.map(d => d.sourceReference)), new Set(['First collection', 'Second collection']));
  const tenantBlobDir = path.join(f.blobDir, hash('tenant-a'));
  assert.deepEqual(await readdir(tenantBlobDir), [a.sha256]);
  const otherCase = await f.createCase();
  const unrelated = (await f.upload(otherCase.id, 'Same bytes')).json.document;
  assert.equal(unrelated.duplicateOf, null);
  assert.deepEqual(unrelated.sameHashDocumentIds, []);
  const otherTenantCase = await f.createCase('otherTenant');
  const isolated = (await f.upload(otherTenantCase.id, 'Same bytes', {}, 'otherTenant')).json.document;
  assert.equal(isolated.duplicateOf, null);
  assert.deepEqual(isolated.sameHashDocumentIds, []);
  assert.deepEqual(await readdir(path.join(f.blobDir, hash('tenant-b'))), [a.sha256]);
});

test('a version cannot reference another case or tenant document', async t => {
  const f = await fixture(t);
  const a = await f.createCase();
  const b = await f.createCase();
  const doc = (await f.upload(a.id)).json.document;
  assert.equal((await f.upload(b.id, 'Another', { versionOf: doc.id })).status, 404);
  const c = await f.createCase('otherTenant');
  assert.equal((await f.upload(c.id, 'Another', { versionOf: doc.id }, 'otherTenant')).status, 404);
  assert.equal((await f.request(`/api/cases/${b.id}`)).json.documents.length, 0);
});

test('tampered stored bytes are not returned as verified originals', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  const doc = (await f.upload(item.id, 'immutable')).json.document;
  const file = path.join(f.blobDir, hash('tenant-a'), doc.sha256);
  assert.equal((await readFile(file)).toString(), 'immutable');
  await writeFile(file, 'tampered');
  const result = await f.request(doc.downloadUrl);
  assert.equal(result.status, 409);
  assert.equal(result.json.error.code, 'INTEGRITY_ERROR');
  assert.doesNotMatch(result.text, /tampered/);
});

test('untrusted XSS strings remain JSON text; downloads cannot execute declared content', async t => {
  const f = await fixture(t);
  const payload = '<script>globalThis.compromised=true</script><img src=x onerror=alert(1)>';
  const item = await f.createCase('alice', payload);
  const message = await f.request(`/api/cases/${item.id}/messages`, { method: 'POST', body: { body: payload } });
  assert.equal(message.status, 201);
  assert.equal(message.json.message.body, payload);
  const uploaded = await f.upload(item.id, payload, { extractedText: payload, sourceType: 'ocr', reviewStatus: 'controle_visuel' });
  assert.equal(uploaded.status, 201);
  assert.equal(uploaded.json.document.extractionVerified, false);
  assert.equal(uploaded.json.document.reviewIsCertification, false);
  const result = await f.request(`/api/cases/${item.id}/search?q=compromised`);
  assert.equal(result.status, 200);
  assert.match(result.headers.get('content-type'), /^application\/json/);
  assert.match(result.headers.get('content-security-policy'), /default-src 'none'/);
  assert.equal(result.headers.get('cache-control'), 'no-store');
  assert.equal(result.json.results[0].excerpt, payload);
  const download = await f.request(uploaded.json.document.downloadUrl);
  assert.equal(download.headers.get('content-type'), 'application/octet-stream');
  assert.match(download.headers.get('content-disposition'), /^attachment;/);
  assert.equal(globalThis.compromised, undefined);
});

test('search escapes SQL LIKE wildcard characters and remains confined to the current case', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  await f.upload(item.id, 'one', { extractedText: '100%_literal' });
  await f.upload(item.id, 'two', { name: 'other.txt', extractedText: 'ordinary' });
  const result = await f.request(`/api/cases/${item.id}/search?q=${encodeURIComponent('%_')}`);
  assert.equal(result.status, 200);
  assert.equal(result.json.results.length, 1);
  assert.equal((await f.request(`/api/cases/${item.id}/search?q=${encodeURIComponent("' OR 1=1 --")}`)).json.results.length, 0);
});

test('path traversal, filename injection and private storage paths are not exposed', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  for (const name of ['../escape.txt', '..\\escape.txt', 'C:\\escape.txt', 'name:stream', 'bad\r\nheader.txt']) {
    assert.equal((await f.upload(item.id, 'test', { name })).status, 400);
  }
  for (const route of ['/%2e%2e/server.mjs', '/.data/platform.sqlite', '/lib/store.mjs', '/blobs/', '/api/cases/%2e%2e/download', '/api/cases/%2fetc%2fpasswd']) {
    const result = await f.request(route);
    assert.ok([400, 404].includes(result.status), route + ' ' + result.status);
    assert.doesNotMatch(result.text, /CREATE TABLE|SQLite format|TAKATAK_SERVICE_TOKEN/);
  }
  assert.equal((await f.request(`/api/cases/${item.id}`)).json.documents.length, 0);
});

test('uploads reject malformed JSON/base64, disallowed MIME, extra authority fields and oversized files', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  const route = `/api/cases/${item.id}/documents`;
  for (const encoded of ['', '***', 'AB==', 'YQ', 'YQ==\n']) assert.equal((await f.upload(item.id, 'x', { contentBase64: encoded })).status, 400);
  assert.equal((await f.upload(item.id, 'x', { mimeType: 'text/html' })).status, 400);
  assert.equal((await f.upload(item.id, 'x', { sha256: '0'.repeat(64) })).status, 400);
  assert.equal((await f.upload(item.id, 'x', { tenantId: 'tenant-b' })).status, 400);
  assert.equal((await f.request(route, { method: 'POST', raw: '{"broken":', headers: { 'Content-Type': 'application/json' } })).status, 400);
  assert.equal((await f.request(route, { method: 'POST', raw: '{}', headers: { 'Content-Type': 'text/plain' } })).status, 415);
  assert.equal((await f.request(route, { method: 'POST', raw: '{}', headers: { 'Content-Type': 'application/json', 'Content-Encoding': 'gzip' } })).status, 415);
  // Reject a declared oversized body before allocating or uploading it.
  const oversized = await new Promise((resolve, reject) => {
    const req=http.request(f.base+route,{method:'POST',headers:{Authorization:'Bearer alice','Content-Type':'application/json','Content-Length':String(MAX_DOCUMENT_JSON_BYTES+1)}},res=>{res.resume();res.on('end',()=>resolve(res.statusCode));});
    req.on('error',reject);req.end();
  });
  assert.equal(oversized,413);
  assert.equal((await f.request(`/api/cases/${item.id}`)).json.documents.length, 0);
});

test('imported page citations require identity and case membership; pagination and cache rules apply',async t=>{
  const f=await fixture(t),item=await f.createCase();
  const bytes=Buffer.from('synthetic source only'),absolutePath=path.join(f.directory,'source.txt');await writeFile(absolutePath,bytes);
  const plan={corpusSha256:hash('synthetic-corpus'),documents:[{sourceId:'DOC-TEST',sha256:hash(bytes),bytes:bytes.length,name:'source.txt',absolutePath,mimeType:'text/plain',sourceType:'ocr',category:'Synthetic category',metadata:{path:'source.txt',source_nature_code:'extraction_ou_transcription',ocr_pages_to_verify:[7],missing_text_pages_unresolved:[8]},pages:[{page:7,text:'Réparation de test <script>untrusted</script>',method:'ocr_a_controler',visual_review_note:'Synthetic visual check'}]}]};
  f.app.store.importCorpus(users.alice,item.id,plan);
  const doc=(await f.request(`/api/cases/${item.id}`)).json.documents[0];
  const route=`/api/cases/${item.id}/documents/${doc.id}/pages`;
  for(const [token,status] of [[null,401],['stranger',404],['otherTenant',404]]){
    const result=await f.request(route,{token});assert.equal(result.status,status);assert.match(result.headers.get('cache-control'),/no-store/);assert.doesNotMatch(result.text,/Réparation|source\.txt/);
  }
  for(const query of ['?offset=-1','?limit=11','?offset=1.5','?offset=0&offset=1','?path=source.txt'])assert.equal((await f.request(route+query)).status,400);
  const result=await f.request(route+'?offset=0&limit=1');assert.equal(result.status,200);assert.equal(result.json.pages[0].page,7);assert.equal(result.json.pages[0].extractionVerified,false);assert.match(result.headers.get('cache-control'),/no-store/);assert.match(result.headers.get('content-type'),/^application\/json/);
  const search=await f.request(`/api/cases/${item.id}/search?q=reparation`);assert.equal(search.json.results[0].citation.page,7);assert.equal(search.json.results[0].citation.ocrToVerify,true);
  assert.equal((await f.request(route+'?offset=1&limit=1')).json.pages.length,0);
});

test('time durations are bounded integers and only an independent owner/lawyer may approve', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  await f.member(item.id, 'colleague'); await f.member(item.id, 'lawyer', 'lawyer'); await f.member(item.id, 'owner', 'owner');
  const route = `/api/cases/${item.id}/time`;
  for (const minutes of [0, -1, 1441, 1.5, '60', null]) {
    assert.equal((await f.request(route, { method: 'POST', body: { description: 'Synthetic work', minutes } })).status, 400);
  }
  assert.equal((await f.request(route, { method: 'POST', body: { description: 'Synthetic work', minutes: 60, status: 'approved' } })).status, 400);
  const submitted = await f.request(route, { method: 'POST', body: { description: 'Synthetic work', minutes: 1440 } });
  assert.equal(submitted.status, 201);
  const entry = submitted.json.timeEntry;
  assert.equal(entry.status, 'submitted');
  const approve = `${route}/${entry.id}/approve`;
  assert.equal((await f.request(approve, { method: 'POST', body: {} })).status, 403);
  assert.equal((await f.request(approve, { token: 'colleague', method: 'POST', body: {} })).status, 403);
  assert.equal((await f.request(approve, { token: 'otherTenant', method: 'POST', body: {} })).status, 404);
  const approved = await f.request(approve, { token: 'lawyer', method: 'POST', body: {} });
  assert.equal(approved.status, 200, approved.text);
  assert.equal(approved.json.timeEntry.status, 'approved');
  assert.equal(approved.json.timeEntry.approvedBy, 'lawyer');
  assert.equal((await f.request(approve, { token: 'owner', method: 'POST', body: {} })).status, 409);
  const self = (await f.request(route, { token: 'owner', method: 'POST', body: { description: 'Owner work', minutes: 1 } })).json.timeEntry;
  assert.equal((await f.request(`${route}/${self.id}/approve`, { token: 'owner', method: 'POST', body: {} })).status, 403);
  assert.equal((await f.request(`${route}/${self.id}/approve`, { token: 'lawyer', method: 'POST', body: { approvedBy: 'owner' } })).status, 400);
});

test('audit access is role-restricted, append-only, and does not copy message or extracted contents', async t => {
  const f = await fixture(t);
  const item = await f.createCase();
  await f.member(item.id, 'owner', 'owner');
  await f.upload(item.id, 'source', { extractedText: 'SENSITIVE_SYNTHETIC_OCR' });
  await f.request(`/api/cases/${item.id}/messages`, { method: 'POST', body: { body: 'SENSITIVE_SYNTHETIC_MESSAGE' } });
  assert.equal((await f.request(`/api/cases/${item.id}/audit`)).status, 403);
  const audit = await f.request(`/api/cases/${item.id}/audit`, { token: 'owner' });
  assert.equal(audit.status, 200);
  assert.ok(audit.json.events.some(event => event.action === 'document.version_added'));
  assert.doesNotMatch(audit.text, /SENSITIVE_SYNTHETIC/);
  const event = audit.json.events[0];
  await assert.rejects(f.app.store.db.prepare('UPDATE audit_events SET action=? WHERE id=?').run('forged', event.id), /append_only/);
  await assert.rejects(f.app.store.db.prepare('DELETE FROM audit_events WHERE id=?').run(event.id), /append_only/);
});

test('lot 19: the case timeline gathers what the modules already record, newest first, with each member’s own rights', async t => {
  const f = await fixture(t);
  const created = await f.createCase('alice', 'Dossier chronologie');
  await f.member(created.id, 'lawyer', 'lawyer');
  const base = `/api/cases/${created.id}`;
  assert.equal((await f.upload(created.id, 'premiere piece')).status, 201);
  assert.equal((await f.request(`${base}/messages`, { method: 'POST', body: { body: 'Bonjour, voici ma première pièce.' } })).status, 201);
  assert.equal((await f.request(`${base}/time`, { token: 'lawyer', method: 'POST', body: { description: 'Lecture du dossier', minutes: 45 } })).status, 201);
  assert.equal((await f.request(`${base}/deadlines`, { token: 'lawyer', method: 'POST', body: { title: 'Note interne', kind: 'autre', dueDate: '2027-01-20' } })).status, 201);
  assert.equal((await f.request(`${base}/deadlines`, { token: 'lawyer', method: 'POST', body: { title: 'Audience', kind: 'audience', dueDate: '2027-02-03', dueTime: '09:30', visibleToClient: true } })).status, 201);
  assert.equal((await f.request(`${base}/requests`, { token: 'lawyer', method: 'POST', body: { title: 'Relevé bancaire' } })).status, 201);

  const lawyer = await f.request(`${base}/timeline`, { token: 'lawyer' });
  assert.equal(lawyer.status, 200, lawyer.text);
  const types = lawyer.json.events.map(e => e.type);
  assert.deepEqual([...new Set(types)].sort(), ['demande', 'dossier', 'echeance', 'message', 'piece', 'temps']);
  assert.equal(lawyer.json.total, 7);
  assert.deepEqual(lawyer.json.counts, { dossier: 1, piece: 1, message: 1, temps: 1, echeance: 2, demande: 1 });
  const ats = lawyer.json.events.map(e => e.at);
  assert.deepEqual(ats, [...ats].sort().reverse(), 'newest first');
  assert.equal(lawyer.json.events[0].title, 'Audience : Audience');
  assert.equal(lawyer.json.events[0].at, '2027-02-03T09:30:00');
  const piece = lawyer.json.events.find(e => e.type === 'piece');
  assert.equal(piece.title, 'Pièce versée : piece.txt'); assert.equal(piece.by, 'alice'); assert.equal(piece.tone, 'warning'); assert.deepEqual(piece.ref, { kind: 'document', id: piece.ref.id });
  assert.equal(lawyer.json.events.find(e => e.type === 'temps').title, '45 min · Lecture du dossier');
  assert.equal(lawyer.json.events.find(e => e.type === 'message').title, 'Bonjour, voici ma première pièce.');
  assert.equal(lawyer.json.role, 'lawyer');

  const client = await f.request(`${base}/timeline`);
  assert.equal(client.status, 200);
  assert.equal(client.json.role, 'client');
  assert.deepEqual(client.json.events.filter(e => e.type === 'echeance').map(e => e.title), ['Audience : Audience'], 'a client sees only the deadlines shared with them');
  assert.equal(client.json.total, 6);
  assert.equal(client.json.events.some(e => e.type === 'signature'), false);
  await f.member(created.id, 'owner', 'owner');
  const owner = await f.request(`${base}/timeline`, { token: 'owner' });
  assert.equal(owner.json.role, 'owner');
  assert.deepEqual(owner.json.events.filter(e => e.type === 'echeance').map(e => e.title), ['Audience : Audience', 'Autre : Note interne'], 'the owner is a manager and sees both');

  // Lot 34 : les appels de la chronologie nomment les personnes du dossier à partir de leurs comptes.
  const stamp = new Date().toISOString();
  f.app.store.db.prepare("INSERT INTO lawyer_accounts (subject, tenantId, email, name, barNumber, firm, active, createdAt, updatedAt, source) VALUES (?,?,?,?,?,?,1,?,?,'signup')").run('lawyer', 'tenant-a', 'avocat@exemple.test', 'Me Paul Essai', '000000', 'Cabinet Essai', stamp, stamp);
  f.app.store.db.prepare("INSERT INTO telephony_calls (id,tenantId,caseId,kind,callerSubject,calleeSubject,via,status,createdAt,durationSeconds) VALUES (?,?,?,'case_call',?,?,'app','completed',?,?)").run('call-34', 'tenant-a', created.id, 'lawyer', 'alice', '2027-03-01T10:00:00.000Z', 125);
  const named = await f.request(`${base}/timeline`, { token: 'lawyer' });
  const call = named.json.events.find(e => e.type === 'appel');
  assert.equal(call.title, 'Appel MIMT : Me Paul Essai → alice', 'account name for the lawyer, identifier kept when no account');
  assert.equal(call.by, 'lawyer');
  assert.equal(named.json.people.lawyer.name, 'Me Paul Essai');

  assert.equal((await f.request(`${base}/timeline`, { token: 'stranger' })).status, 404);
  assert.equal((await f.request(`${base}/timeline`, { token: 'otherTenant' })).status, 404);
  assert.equal((await f.request(`${base}/timeline`, { method: 'POST', body: {} })).status, 405);
  assert.equal((await f.request(`${base}/timeline?x=1`)).status, 400);
});

test('lot 21: /api/cases counts the pieces and messages others added since this person last opened the dossier', async t => {
  const f = await fixture(t);
  const created = await f.createCase('alice', 'Dossier nouveautés');
  await f.member(created.id, 'lawyer', 'lawyer');
  const base = `/api/cases/${created.id}`;
  const wait = () => new Promise(resolve => setTimeout(resolve, 3));
  const unreadOf = async (token) => (await f.request('/api/cases', { token })).json.cases.find(c => c.id === created.id).unread;

  assert.equal((await f.request(base)).status, 200, 'alice opens the dossier');
  await wait();
  assert.equal((await f.upload(created.id, 'piece de l avocat', {}, 'lawyer')).status, 201);
  assert.equal((await f.request(`${base}/messages`, { token: 'lawyer', method: 'POST', body: { body: 'Bonjour, j’ai versé une pièce.' } })).status, 201);
  assert.equal((await f.request(`${base}/messages`, { token: 'lawyer', method: 'POST', body: { body: 'Et un second mot.' } })).status, 201);
  assert.equal((await f.request(`${base}/messages`, { method: 'POST', body: { body: 'Merci (de moi-même).' } })).status, 201);

  assert.deepEqual(await unreadOf('alice'), { documents: 1, messages: 2, total: 3 }, 'what the lawyer added counts; alice’s own message does not');
  const lawyer = await unreadOf('lawyer');
  assert.equal(lawyer.documents, 0, 'the lawyer’s own piece is not news for the lawyer');
  assert.equal(lawyer.messages, 1, 'alice’s reply is news for the lawyer who never opened the dossier');

  assert.equal((await f.request(base)).status, 200, 'alice opens the dossier again');
  assert.deepEqual(await unreadOf('alice'), { documents: 0, messages: 0, total: 0 }, 'opening the dossier resets the count without any extra write');
  await wait();
  assert.equal((await f.request(`${base}/messages`, { token: 'lawyer', method: 'POST', body: { body: 'Une suite.' } })).status, 201);
  assert.deepEqual(await unreadOf('alice'), { documents: 0, messages: 1, total: 1 });
});

test('lot 25: the dossier detail names its people (role, and the account name when one exists) so the app never shows a bare identifier', async t => {
  const f = await fixture(t);
  const created = await f.createCase('alice', 'Dossier personnes');
  await f.member(created.id, 'lawyer', 'lawyer');
  const now = new Date().toISOString();
  f.app.store.db.prepare('INSERT INTO client_accounts (subject, tenantId, email, name, active, createdAt, updatedAt) VALUES (?,?,?,?,1,?,?)').run('alice', 'tenant-a', 'alice@example.test', 'Alice Fictive', now, now);
  const detail = (await f.request(`/api/cases/${created.id}`)).json;
  assert.equal(JSON.stringify(detail.people.alice), JSON.stringify({ role: 'client', name: 'Alice Fictive' }));
  assert.equal(JSON.stringify(detail.people.lawyer), JSON.stringify({ role: 'lawyer', name: null }), 'no lawyer account: role only');
  assert.equal(Object.keys(detail.people).length, 2);
  const asLawyer = (await f.request(`/api/cases/${created.id}`, { token: 'lawyer' })).json;
  assert.equal(asLawyer.people.alice.name, 'Alice Fictive', 'the lawyer sees the client name too');
});

test('lot 30: /api/cases names the client of each dossier for the lawyer (account name when one exists), never for the client herself', async t => {
  const f = await fixture(t);
  const created = await f.createCase('alice', 'Dossier client nommé');
  await f.member(created.id, 'lawyer', 'lawyer');
  const now = new Date().toISOString();
  f.app.store.db.prepare('INSERT INTO client_accounts (subject, tenantId, email, name, active, createdAt, updatedAt) VALUES (?,?,?,?,1,?,?)').run('alice', 'tenant-a', 'alice@example.test', 'Alice Fictive', now, now);
  const asLawyer = (await f.request('/api/cases', { token: 'lawyer' })).json.cases.find(c => c.id === created.id);
  assert.equal(JSON.stringify(asLawyer.client), JSON.stringify({ subject: 'alice', name: 'Alice Fictive' }));
  const asClient = (await f.request('/api/cases')).json.cases.find(c => c.id === created.id);
  assert.equal(asClient.client, null);
});
