// Fiche de demande (30 novembre 2026) : les réponses de la demande guidée suivent la personne jusqu'à son premier
// dossier, sans être redemandées. Fournisseur d'identité simulé; aucun compte, courriel ni paiement réel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { sanitizeFiche, suggestedTitle, describeFiche, briefOf } from '../lib/case-intake.mjs';

const ORIGIN = 'https://portal.example.test';
const TENANT = 'synthetic-tenant';
const OWNER = '11111111-1111-4111-8111-111111111111';
const CLIENT = '22222222-2222-4222-8222-222222222222';
const LAWYER = '33333333-3333-4333-8333-333333333333';
const csrf = { Origin: ORIGIN, 'X-Requested-With': 'XMLHttpRequest' };
const providerJson = (value, status = 200) => new Response(JSON.stringify(value), { status, headers: { 'Content-Type': 'application/json' } });
const NOW = Date.parse('2026-11-30T12:00:00Z');

async function fixture(t) {
  const directory = await mkdtemp(path.join(tmpdir(), 'ba-fiche-'));
  const grantsFile = path.join(directory, 'grants.json');
  await writeFile(grantsFile, JSON.stringify({ version: 1, grants: { [OWNER]: { tenantId: TENANT, product: 'besoinavocat', active: true } } }), { mode: 0o600 });
  const accounts = { 'owner@example.test': OWNER, 'cliente@example.test': CLIENT, 'famille@example.test': LAWYER };
  const identityFetch = async (url, options) => {
    if (url.endsWith('/otp')) return providerJson({});
    if (url.endsWith('/verify')) {
      const body = JSON.parse(options.body), subject = accounts[body.email];
      if (body.token !== '00123456' || !subject) return providerJson({ error: 'no' }, 403);
      return providerJson({ access_token: `SYNTHETIC_ACCESS_${subject}`, token_type: 'bearer', expires_in: 3600, user: { id: subject } });
    }
    if (url.endsWith('/user')) {
      const subject = (options.headers.Authorization || '').replace('Bearer SYNTHETIC_ACCESS_', '');
      const email = Object.entries(accounts).find(([, id]) => id === subject)?.[0];
      return email ? providerJson({ id: subject, email, email_confirmed_at: '2026-01-01T00:00:00Z' }) : providerJson({ error: 'no' }, 401);
    }
    throw new Error(`Unexpected provider call ${url}`);
  };
  const env = { TAKATAK_SUPABASE_URL: 'https://auth.example.test', TAKATAK_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_SYNTHETIC_NOT_A_REAL_KEY', BESOINAVOCAT_GRANTS_FILE: grantsFile, BESOINAVOCAT_LAWYER_ACCESS: 'paid',
    APP_ORIGIN: ORIGIN, BESOINAVOCAT_EMAIL_OTP_ENABLED: 'true', BESOINAVOCAT_LAWYER_TENANT: TENANT };
  const app = createApp({ dbPath: path.join(directory, 'db.sqlite'), blobDir: path.join(directory, 'blobs'), env, identityFetch, paymentsFetch: async () => { throw new Error('Stripe must not be called'); },
    authenticate: async () => null, clock: () => NOW });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(directory, { recursive: true, force: true }); });
  async function request(route, { method = 'GET', body, cookie, headers = {} } = {}) {
    const h = { ...headers };
    if (body !== undefined) h['Content-Type'] = 'application/json';
    if (cookie) { h.Cookie = cookie; if (method !== 'GET') Object.assign(h, csrf); }
    const response = await fetch(base + route, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), redirect: 'manual' });
    const text = await response.text();
    let json = null; try { json = JSON.parse(text); } catch { json = null; }
    return { status: response.status, json, text };
  }
  const cookieOf = response => response.headers?.get?.('set-cookie')?.split(';')[0];
  async function signup(kind, email, extra) {
    await request(`/api/auth/${kind}/signup`, { method: 'POST', headers: csrf, body: { email, consent: true, ...extra } });
    const response = await fetch(`${base}/api/auth/${kind}/verify`, { method: 'POST', headers: { ...csrf, 'Content-Type': 'application/json' }, body: JSON.stringify({ email, code: '00123456' }) });
    assert.equal(response.status, 200);
    return cookieOf(response);
  }
  return { request, signup };
}

const DEMANDE = {
  domain: 'family', summary: '  Séparation depuis mars,\n deux enfants. Entente de garde à revoir.  ', language: 'fr',
  answers: { topic: 'separation', relationship: 'common_law', arrangement: 'yes', agreementGoal: 'change', bogus: 'x' },
  stage: 'considering', objective: 'settle', urgency: 'month', deadline: '2027-01-15',
  otherParties: { status: 'named', names: 'Alex Tremblay' }, legalAid: { interest: 'check', household: 'single_children', income: 'under_30000' },
  availability: { slots: ['2026-12-02:morning', '2026-12-01:evening', '2026-12-01:morning', 'nope'] }, contactTimes: ['evening', 'morning', 'never'],
  acceptRemote: true, region: 'monteregie', contactPreference: 'phone', phone: '514 555-0199', unknownKey: 'ignored',
};

test('the request is kept answer by answer; unknown values are dropped, never fatal', () => {
  const fiche = sanitizeFiche(DEMANDE, NOW);
  assert.equal(fiche.domain, 'family');
  assert.equal(fiche.summary, 'Séparation depuis mars,\n deux enfants. Entente de garde à revoir.');
  assert.deepEqual(fiche.answers, { topic: 'separation', relationship: 'common_law', arrangement: 'yes', agreementGoal: 'change' });
  assert.deepEqual(fiche.availability, { slots: ['2026-12-01:morning', '2026-12-01:evening', '2026-12-02:morning'] }, 'by day, then morning to evening');
  assert.deepEqual(fiche.contactTimes, ['morning', 'evening']);
  assert.equal(fiche.deadline, '2027-01-15');
  assert.equal(fiche.phone, '514 555-0199');
  assert.equal('unknownKey' in fiche, false);
  assert.equal(suggestedTitle(fiche), 'Famille et jeunesse — Séparation ou divorce');
  assert.equal(suggestedTitle({ domain: null }), 'Ma demande');
  const titles = describeFiche(fiche).map(s => s.title);
  assert.deepEqual(titles, ['Questions du domaine', 'Situation', 'Urgence et échéance', 'Autres parties', 'Aide juridique', 'Disponibilités pour un premier échange', 'Coordonnées et préférences']);
  // What a lawyer reads before accepting never names anyone nor gives a phone or income.
  const brief = JSON.stringify(briefOf(fiche));
  for (const secret of ['Alex', '514', 'under_30000', 'Moins de 30 000']) assert.equal(brief.includes(secret), false, secret);
  assert.match(brief, /Séparation ou divorce/u);
  // Criminal matters ask no other party; business asks no legal aid: such answers are not kept.
  assert.equal(sanitizeFiche({ ...DEMANDE, domain: 'criminal', answers: {} }, NOW).otherParties, undefined);
  assert.equal(sanitizeFiche({ ...DEMANDE, domain: 'business', answers: {} }, NOW).legalAid, undefined);
  assert.equal(sanitizeFiche({ domain: 'nope', deadline: '2026-02-30', phone: 'abc' }, NOW).domain, null);
  assert.throws(() => sanitizeFiche([], NOW), /Demande invalide/u);
});

test('after the email code, the request waits on the account and becomes the first case with its fiche and its deadline', async t => {
  const f = await fixture(t);
  const client = await f.signup('client', 'cliente@example.test', { name: 'Camille Client' });
  assert.equal((await f.request('/api/client/demande', { cookie: client })).json.pending, null);
  assert.equal((await f.request('/api/client/demande', { method: 'POST', cookie: client, body: {} })).status, 400, 'empty request');
  assert.equal((await f.request('/api/client/demande', { method: 'POST', body: DEMANDE })).status, 401, 'session required');
  const saved = await f.request('/api/client/demande', { method: 'POST', cookie: client, body: DEMANDE });
  assert.equal(saved.status, 200, saved.text);
  assert.equal(saved.json.pending.suggestedTitle, 'Famille et jeunesse — Séparation ou divorce');
  assert.equal((await f.request('/api/client/demande', { cookie: client })).json.pending.fiche.urgency, 'month', 'survives a reload (Stripe, Google)');

  const made = await f.request('/api/client/demande/dossier', { method: 'POST', cookie: client, body: { title: 'Garde des enfants' } });
  assert.equal(made.status, 201, made.text);
  const caseId = made.json.case.id;
  assert.equal(made.json.case.profile.domain, 'family');
  assert.equal(made.json.case.profile.summary, 'Séparation depuis mars,\n deux enfants. Entente de garde à revoir.');
  assert.equal(made.json.deadline.dueDate, '2027-01-15');
  assert.equal(made.json.deadline.visibleToClient, true);
  assert.equal(made.json.fiche.source, 'demande');
  assert.equal((await f.request('/api/client/demande', { cookie: client })).json.pending, null, 'consumed once');
  assert.equal((await f.request('/api/client/demande/dossier', { method: 'POST', cookie: client, body: { title: 'Encore' } })).status, 404);

  const detail = (await f.request(`/api/cases/${caseId}`, { cookie: client })).json;
  assert.equal(detail.fiche.fiche.answers.topic, 'separation');
  assert.ok(detail.fiche.sections.some(s => s.rows.some(r => r.value === 'Alex Tremblay')));
  const phone = (await f.request('/api/telephony', { cookie: client })).json.phone;
  assert.ok(phone, 'the request phone becomes the profile phone');
  const agenda = (await f.request(`/api/cases/${caseId}/deadlines`, { cookie: client })).json.deadlines;
  assert.equal(agenda.length, 1);

  // Before acceptance, the lawyer sees only the D-036/D-047 allowlisted case projection.
  const lawyer = await f.signup('lawyer', 'famille@example.test', { name: 'Famille', domains: ['family'] });
  assert.equal((await f.request(`/api/cases/${caseId}/ready`, { method: 'POST', cookie: client, body: {} })).status, 200);
  const listed = (await f.request('/api/lawyer/ready-cases', { cookie: lawyer })).json.cases[0];
  assert.equal('brief' in listed, false, 'intake questionnaire is hidden before acceptance');
  assert.equal('reference' in listed, false, 'internal case reference is hidden before acceptance');
  assert.equal(JSON.stringify(listed).includes('Alex'), false, 'client identity is not leaked in the ready-case projection');

  // Changing the category drops the old domain's answers; the new domain's questions are answered from the dashboard.
  assert.equal((await f.request(`/api/cases/${caseId}/reopen`, { method: 'POST', cookie: client, body: {} })).status, 200);
  assert.equal((await f.request(`/api/cases/${caseId}/profile`, { method: 'POST', cookie: client, body: { domain: 'housing' } })).status, 200);
  assert.equal((await f.request(`/api/cases/${caseId}/fiche`, { cookie: client })).json.fiche.answers, undefined);
  const answered = await f.request(`/api/cases/${caseId}/fiche`, { method: 'POST', cookie: client, body: { answers: { topic: 'repairs', housingRole: 'tenant', repairNotice: 'no', writtenNotice: 'yes' } } });
  assert.equal(answered.status, 200, answered.text);
  assert.deepEqual(answered.json.fiche.answers, { topic: 'repairs', housingRole: 'tenant', repairNotice: 'no' });
  assert.equal(answered.json.fiche.urgency, 'month', 'the rest of the fiche is kept');
});

test('a case created from the dashboard gets its domain questions; a person without a client account has no pending request', async t => {
  const f = await fixture(t);
  const client = await f.signup('client', 'cliente@example.test', { name: 'Camille Client' });
  const bare = (await f.request('/api/cases', { method: 'POST', cookie: client, body: { title: 'Sans domaine' } })).json.case;
  assert.equal((await f.request(`/api/cases/${bare.id}/fiche`, { cookie: client })).json.fiche, null);
  assert.equal((await f.request(`/api/cases/${bare.id}/fiche`, { method: 'POST', cookie: client, body: { answers: {} } })).json.error.code, 'DOMAIN_REQUIRED');
  await f.request(`/api/cases/${bare.id}/profile`, { method: 'POST', cookie: client, body: { domain: 'tax' } });
  const answered = await f.request(`/api/cases/${bare.id}/fiche`, { method: 'POST', cookie: client, body: { answers: { topic: 'assessment', context: 'personal' } } });
  assert.equal(answered.status, 200, answered.text);
  assert.equal(answered.json.source, 'tableau');
  assert.equal((await f.request(`/api/cases/${bare.id}/fiche`, { method: 'POST', cookie: client, body: { other: 1 } })).status, 400);
});
