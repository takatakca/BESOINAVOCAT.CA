// Invitation directe + mode invité, sans compte. Ordre Matt 2026-12-10 23:49 EST : le premier clic
// rentre DIRECTEMENT dans le dossier invité, pièces comprises, en lecture seule; l'inscription est
// proposée après la consultation, jamais exigée. Jamais l'identité du client, jamais un autre dossier.
// La consultation et l'acceptation invité ne brûlent jamais le code : seul le join authentifié le fait.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import fs from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';

const ORIGIN = 'https://portal.example.test';
const TENANT = 'synthetic-tenant';
const OWNER = '11111111-1111-4111-8111-111111111111';
const NEW_LAWYER = '33333333-3333-4333-8333-333333333333';
const csrf = { Origin: ORIGIN, 'X-Requested-With': 'XMLHttpRequest' };
const bearerUsers = {
  client: { subject: 'client-1', tenantId: TENANT, product: 'besoinavocat', active: true },
};
const providerJson = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });

async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-guest-'));
  const grantsFile = path.join(directory, 'grants.json');
  await writeFile(grantsFile, JSON.stringify({ version: 1, grants: { [OWNER]: { tenantId: TENANT, product: 'besoinavocat', active: true } } }), { mode: 0o600 });
  let time = Date.parse('2026-11-13T12:00:00Z');
  const accounts = { 'avocate@example.test': NEW_LAWYER };
  const identityFetch = async (url, options) => {
    if (url.endsWith('/otp')) return providerJson({});
    if (url.endsWith('/verify')) {
      const body = JSON.parse(options.body);
      const subject = accounts[body.email];
      if (body.token !== '00123456' || !subject) return providerJson({ error: 'private wrong code' }, 403);
      return providerJson({ access_token: `SYNTHETIC_ACCESS_${subject}`, token_type: 'bearer', expires_in: 3600, user: { id: subject } });
    }
    if (url.endsWith('/user')) {
      const subject = (options.headers.Authorization || '').replace('Bearer SYNTHETIC_ACCESS_', '');
      const email = Object.entries(accounts).find(([, id]) => id === subject)?.[0];
      return email ? providerJson({ id: subject, email, email_confirmed_at: '2026-01-01T00:00:00Z' }) : providerJson({ error: 'no' }, 401);
    }
    throw new Error(`Unexpected provider call ${url}`);
  };
  const env = { TAKATAK_SUPABASE_URL: 'https://auth.example.test', TAKATAK_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_SYNTHETIC_NOT_A_REAL_KEY', BESOINAVOCAT_GRANTS_FILE: grantsFile,
    APP_ORIGIN: ORIGIN, BESOINAVOCAT_EMAIL_OTP_ENABLED: 'true', BESOINAVOCAT_LAWYER_TENANT: TENANT };
  const app = createApp({ dbPath: path.join(directory, 'db.sqlite'), blobDir: path.join(directory, 'blobs'), env, identityFetch,
    paymentsFetch: async () => { throw new Error('Stripe must not be called'); },
    authenticate: async token => bearerUsers[token] ?? null, clock: () => time });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(directory, { recursive: true, force: true }); });
  async function request(route, { method = 'GET', body, cookie, token, headers = {} } = {}) {
    const h = { ...headers };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (cookie) { h.Cookie = cookie; if (method !== 'GET') Object.assign(h, csrf); }
    if (token) h.Authorization = `Bearer ${token}`;
    const response = await fetch(base + route, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    const text = await response.text();
    let json = null; try { json = JSON.parse(text); } catch { json = null; }
    return { status: response.status, json, text, headers: response.headers };
  }
  const cookieOf = response => response.headers.get('set-cookie').split(';')[0];
  async function signup(email = 'avocate@example.test') {
    assert.equal((await request('/api/auth/lawyer/signup', { method: 'POST', headers: csrf, body: { email, name: 'Me Synthétique', consent: true } })).status, 200);
    const verified = await request('/api/auth/lawyer/verify', { method: 'POST', headers: csrf, body: { email, code: '00123456' } });
    assert.equal(verified.status, 200, verified.text);
    return cookieOf(verified);
  }
  async function makeCase(title = 'Dossier du client') {
    const created = await request('/api/cases', { method: 'POST', token: 'client', body: { title, reference: 'CL-1' } });
    assert.equal(created.status, 201, created.text);
    const caseId = created.json.case.id;
    assert.equal((await request(`/api/cases/${caseId}/profile`, { method: 'POST', token: 'client', body: { domain: 'business', summary: 'Un bail commercial contesté.' } })).status, 200);
    const uploaded = await request(`/api/cases/${caseId}/documents`, { method: 'POST', token: 'client',
      body: { name: 'bail.pdf', mimeType: 'application/pdf', contentBase64: Buffer.from('%PDF-1.4 Synthetic').toString('base64'), sourceType: 'original', reviewStatus: 'a_verifier', sourceReference: 'Synthetic test fixture' } });
    assert.equal(uploaded.status, 201, uploaded.text);
    return { caseId, documentId: uploaded.json.document.id };
  }
  async function makeInvitation(caseId) {
    const invitation = await request(`/api/cases/${caseId}/invitations`, { method: 'POST', token: 'client', body: {} });
    assert.equal(invitation.status, 201, invitation.text);
    assert.match(invitation.json.code, /^AV-[A-Z2-9]{4}-[A-Z2-9]{4}$/u);
    return invitation.json.code;
  }
  const audit = async caseId => (await app.store.db.prepare("SELECT action FROM audit_events WHERE caseId=? AND action LIKE 'invitation.%' ORDER BY rowid").all(caseId)).map(r => r.action);
  const guest = async code => request(`/api/guest/invitations?code=${encodeURIComponent(code)}`);
  return { app, base, request, signup, makeCase, makeInvitation, audit, guest, advance: ms => { time += ms; } };
}

test('the client creates a code; the guest enters the case directly with its pieces, read-only, and the code stays open', async t => {
  const f = await fixture(t);
  const { caseId, documentId } = await f.makeCase();
  const code = await f.makeInvitation(caseId);
  const listed = await f.request(`/api/cases/${caseId}/invitations`, { token: 'client' });
  assert.equal(listed.json.invitations[0].status, 'open');
  assert.ok(!listed.text.includes(code), 'the code is shown once and never stored in clear');

  // No session, no cookie, no account: the public guest route alone opens the preview.
  const preview = await f.guest(code);
  assert.equal(preview.status, 200, preview.text);
  assert.equal(preview.headers.get('set-cookie'), null, 'the guest preview creates no session');
  assert.match(preview.headers.get('x-robots-tag') || '', /noindex/u);
  assert.equal(preview.json.case.title, 'Dossier du client');
  assert.equal(preview.json.case.domain, 'business');
  assert.equal(preview.json.case.domainLabel, 'Affaires et entreprises');
  assert.equal(preview.json.case.summary, 'Un bail commercial contesté.');
  assert.equal(preview.json.case.documents, 1);
  assert.equal(preview.json.guestAccess, 'read-only');
  assert.equal(preview.json.documents.length, 1, 'the guest enters directly and sees the pieces, no account');
  assert.equal(preview.json.documents[0].id, documentId);
  assert.equal(preview.json.documents[0].name, 'bail.pdf');
  assert.equal(preview.json.invitation.status, 'open');
  assert.equal(preview.json.invitation.createdBy, undefined, 'no client identity in the guest payload');
  assert.equal(preview.json.invitation.usedBy, undefined);
  assert.doesNotMatch(preview.text, /sha256|client-1|example\.test/iu, 'no client identity leaks');
  assert.ok((await f.audit(caseId)).includes('invitation.viewed'), 'every consultation is logged');

  // The guest downloads the piece of this case only, without any account.
  const download = await f.request(`/api/guest/invitations/documents/${documentId}/download?code=${encodeURIComponent(code)}`);
  assert.equal(download.status, 200, download.text);
  assert.match(download.text, /%PDF-1\.4 Synthetic/u);
  assert.equal(download.headers.get('set-cookie'), null);
  // Isolation: a piece of another case is unreachable with this code.
  const other = await f.makeCase('Autre dossier');
  const foreign = await f.request(`/api/guest/invitations/documents/${other.documentId}/download?code=${encodeURIComponent(code)}`);
  assert.equal(foreign.status, 404);
  assert.equal(foreign.json.error.code, 'INVITATION_INVALID');
  // Read-only: no guest route writes to the case.
  assert.equal((await f.request(`/api/guest/invitations/documents/${documentId}/download?code=${encodeURIComponent(code)}`, { method: 'POST', body: {} })).status, 401, 'no guest write route exists');
  assert.equal((await f.request(`/api/cases/${caseId}/documents`, { method: 'POST', body: { name: 'x.pdf' } })).status, 401);

  // Consultation never burns the code: the same link reopens the case.
  assert.equal((await f.request(`/api/cases/${caseId}/invitations`, { token: 'client' })).json.invitations[0].status, 'open');
  assert.equal((await f.guest(code)).status, 200, 'the same link reopens the case without signup');
});

test('unknown, expired, revoked and used codes all refuse the guest link with the same generic 404', async t => {
  const f = await fixture(t);
  const unknown = await f.guest('AV-AAAA-AAAA');
  assert.equal(unknown.status, 404);
  assert.equal(unknown.json.error.code, 'INVITATION_INVALID');

  const { caseId: expiredId } = await f.makeCase('Dossier expiré');
  const expiredCode = await f.makeInvitation(expiredId);
  f.advance(15 * 86_400_000);
  const expired = await f.guest(expiredCode);
  assert.equal(expired.status, 404);
  assert.equal(expired.json.error.code, 'INVITATION_INVALID');

  const { caseId: revokedId } = await f.makeCase('Dossier révoqué');
  const revokedCode = await f.makeInvitation(revokedId);
  const id = (await f.request(`/api/cases/${revokedId}/invitations`, { token: 'client' })).json.invitations[0].id;
  assert.equal((await f.request(`/api/cases/${revokedId}/invitations/${id}/revoke`, { method: 'POST', token: 'client', body: {} })).status, 200);
  const revoked = await f.guest(revokedCode);
  assert.equal(revoked.status, 404);
  assert.equal(revoked.json.error.code, 'INVITATION_INVALID');

  const { caseId: usedId } = await f.makeCase('Dossier rejoint');
  const usedCode = await f.makeInvitation(usedId);
  const cookie = await f.signup();
  assert.equal((await f.request('/api/lawyer/join', { method: 'POST', cookie, body: { code: usedCode } })).status, 200);
  const used = await f.guest(usedCode);
  assert.equal(used.status, 404);
  assert.equal(used.json.error.code, 'INVITATION_INVALID');
});

test('guest acceptance is a logged intent only: the same code still joins afterwards, then the link closes', async t => {
  const f = await fixture(t);
  const { caseId } = await f.makeCase();
  const code = await f.makeInvitation(caseId);
  assert.equal((await f.guest(code)).status, 200);
  const accepted = await f.request('/api/guest/invitations/accept', { method: 'POST', body: { code } });
  assert.equal(accepted.status, 200, accepted.text);
  assert.equal(accepted.json.accepted, true);
  assert.equal(accepted.json.code, code, 'the code is handed back for the lawyer-space join');
  assert.equal(accepted.json.case.title, 'Dossier du client');
  assert.ok((await f.audit(caseId)).includes('invitation.guest_accepted'), 'every acceptance is logged');
  assert.equal(accepted.headers.get('set-cookie'), null, 'guest acceptance creates no account');

  // The code is still open: only the authenticated join burns it.
  assert.equal((await f.request(`/api/cases/${caseId}/invitations`, { token: 'client' })).json.invitations[0].status, 'open');
  const cookie = await f.signup();
  assert.equal((await f.request('/api/lawyer/join', { method: 'POST', cookie, body: { code } })).status, 200);
  assert.equal((await f.guest(code)).status, 404, 'burned on join, the link closes');
  assert.deepEqual(await f.audit(caseId), ['invitation.created', 'invitation.viewed', 'invitation.guest_accepted', 'invitation.accepted']);
});

test('the guest rate limit stops repeated bad codes', async t => {
  const f = await fixture(t);
  const letters = 'BCDFGHJKLMNPQRSTUVWXYZ23456789';
  for (let i = 0; i < 10; i++) {
    const bad = `AV-${letters[i]}${letters[i + 1]}${letters[i + 2]}${letters[i + 3]}-${letters[i + 4]}${letters[i + 5]}${letters[i + 6]}${letters[i + 7]}`;
    assert.equal((await f.guest(bad)).status, 404, `attempt ${i + 1} is a plain refusal`);
  }
  const eleventh = await f.guest('AV-ZZZZ-ZZZZ');
  assert.equal(eleventh.status, 429);
  assert.equal(eleventh.json.error.code, 'GUEST_RATE_LIMIT');
});

test('the public invitation page and script are served; the client invite UI exists', async t => {
  const f = await fixture(t);
  const page = await f.request('/invitation');
  assert.equal(page.status, 200, page.text);
  assert.match(page.text, /invitation\.js/u);
  assert.match(page.text, /noindex/u);
  const script = await f.request('/invitation.js');
  assert.equal(script.status, 200);
  assert.match(script.text, /api\/guest\/invitations/u);
  assert.match(script.text, /accès direct, sans compte/u, 'the guest page enters the case directly');
  assert.match(script.text, /Créez votre compte pour continuer à consulter ce dossier/u, 'account creation is proposed after consultation');
  assert.doesNotMatch(script.text, /après la création de son espace avocat|pour voir les pièces, créez/u, 'no signup barrier before the pieces');

  const appSource = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(appSource, /Inviter un avocat précis/u, 'the case view offers a direct invitation');
  assert.match(appSource, /data-action="case-invite"/u);
  assert.match(appSource, /mailto:/u, 'the client sends the email from their own mailbox');
  assert.match(appSource, /Copier le lien invité/u);
  const avocatSource = fs.readFileSync(new URL('../public/avocat.js', import.meta.url), 'utf8');
  assert.match(avocatSource, /Copier le lien invité/u, 'the lawyer-space dialog copies the guest link');
  assert.match(appSource, /il entre directement dans ce dossier, sans créer de compte/u, 'the client dialog describes direct entry');
  assert.match(avocatSource, /il entre directement dans ce dossier, sans créer de compte/u, 'the lawyer-space dialog describes direct entry');
  assert.doesNotMatch(appSource, /puis crée son espace avocat pour voir les pièces|ne sert qu’une fois/u, 'no stale one-time wording in the client dialog or email');
  assert.doesNotMatch(avocatSource, /ne sert qu’une fois|aperçu invité/u, 'no stale one-time wording in the lawyer space');
  assert.match(avocatSource, /lawyer-join-pending/u, 'a code holder can enter the code before opening the lawyer space');
});

test('the client sees whether the invitation link was opened and how many pieces were downloaded without an account', async t => {
  const f = await fixture(t);
  const { caseId, documentId } = await f.makeCase();
  const code = await f.makeInvitation(caseId);
  const list = async () => (await f.request(`/api/cases/${caseId}/invitations`, { token: 'client' }));

  const before = await list();
  assert.equal(before.status, 200, before.text);
  assert.deepEqual(before.json.invitations[0].guestAccess, { views: 0, firstViewedAt: null, lastViewedAt: null, caseGuestDownloads: { count: 0, lastAt: null } });

  assert.equal((await f.guest(code)).status, 200);
  assert.equal((await f.guest(code)).status, 200);
  assert.equal((await f.request(`/api/guest/invitations/documents/${documentId}/download?code=${encodeURIComponent(code)}`)).status, 200);

  const after = await list();
  const access = after.json.invitations[0].guestAccess;
  assert.equal(access.views, 2, 'each guest opening is counted');
  assert.ok(access.firstViewedAt && access.lastViewedAt, 'first and last opening are dated');
  assert.equal(access.caseGuestDownloads.count, 1, 'the guest download is counted');
  assert.ok(access.caseGuestDownloads.lastAt);
  assert.ok(!after.text.includes(code), 'the code is never returned again');
  assert.doesNotMatch(after.text, /127\.0\.0\.1|user-agent/iu, 'no address or client details about the guest');

  // Another case's invitation never shows this case's openings.
  const other = await f.makeCase('Autre dossier');
  await f.makeInvitation(other.caseId);
  const otherList = await f.request(`/api/cases/${other.caseId}/invitations`, { token: 'client' });
  assert.equal(otherList.json.invitations[0].guestAccess.views, 0);
  assert.equal(otherList.json.invitations[0].guestAccess.caseGuestDownloads.count, 0);

  // Revoking still closes the link; the history stays visible to the client.
  const id = after.json.invitations[0].id;
  assert.equal((await f.request(`/api/cases/${caseId}/invitations/${id}/revoke`, { method: 'POST', token: 'client', body: {} })).status, 200);
  assert.equal((await f.guest(code)).status, 404);
  assert.equal((await list()).json.invitations[0].guestAccess.views, 2);
});

test('the client invite dialog explains the link is a read key and shows its openings', async t => {
  const appSource = fs.readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(appSource, /toute personne qui possède ce lien peut lire les pièces/u);
  assert.match(appSource, /Jamais ouvert par le lien/u);
  assert.match(appSource, /Pièces téléchargées sans compte/u);
});
