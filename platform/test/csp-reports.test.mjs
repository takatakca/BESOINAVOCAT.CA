// Lot 91 : les navigateurs signalent leurs blocages (CSP) à /api/csp-report; l'équipe de soutien en voit le résumé,
// sans adresse IP, session ni paramètre d'adresse.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { parseReports } from '../lib/csp-reports.mjs';

test('lot 91: both browser report formats are reduced to directive, blocked origin and page path', () => {
  assert.deepEqual(parseReports({ 'csp-report': { 'document-uri': 'https://portail.besoinavocat.ca/avocat?code=SECRET#x', 'blocked-uri': 'https://evil.test/x.js?token=1', 'violated-directive': 'script-src-elem', 'effective-directive': 'script-src-elem' } }),
    [{ directive: 'script-src-elem', blocked: 'https://evil.test', page: '/avocat' }]);
  assert.deepEqual(parseReports([{ type: 'csp-violation', body: { documentURL: 'https://portail.besoinavocat.ca/', blockedURL: 'inline', effectiveDirective: 'style-src-attr' } }, { type: 'deprecation', body: {} }]),
    [{ directive: 'style-src-attr', blocked: 'inline', page: '/' }]);
  assert.deepEqual(parseReports({ 'csp-report': { 'document-uri': 'https://p.test/', 'blocked-uri': 'chrome-extension://abc/x.js', 'effective-directive': 'script-src' } }), [{ directive: 'script-src', blocked: 'chrome-extension', page: '/' }]);
  assert.deepEqual(parseReports({ nothing: 1 }), []);
  assert.deepEqual(parseReports('x'), []);
});

test('lot 91: the CSP names the report endpoint; reports are counted; only support agents see the summary', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-csp-'));
  const users = { agent: { subject: 'agent', tenantId: 't', product: 'besoinavocat', active: true }, client: { subject: 'client', tenantId: 't', product: 'besoinavocat', active: true } };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async tk => users[tk] ?? null, env: { BESOINAVOCAT_SUPPORT_AGENTS: JSON.stringify(['agent']) } });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const page = await fetch(base + '/');
  assert.match(page.headers.get('content-security-policy'), /; report-uri \/api\/csp-report; report-to csp$/u);
  assert.equal(page.headers.get('reporting-endpoints'), 'csp="/api/csp-report"');
  const report = body => fetch(base + '/api/csp-report', { method: 'POST', headers: { 'Content-Type': 'application/csp-report' }, body });
  const legacy = JSON.stringify({ 'csp-report': { 'document-uri': 'https://portail.besoinavocat.ca/avocat?x=1', 'blocked-uri': 'https://evil.test/a.js', 'effective-directive': 'script-src-elem' } });
  for (let i = 0; i < 3; i++) assert.equal((await report(legacy)).status, 204);
  assert.equal((await report('pas du json')).status, 204, 'garbage is ignored quietly');
  assert.equal((await report('x'.repeat(20000))).status, 204, 'oversized is ignored');
  assert.equal((await fetch(base + '/api/csp-report')).status, 405);
  const agentView = await fetch(base + '/api/support', { headers: { Authorization: 'Bearer agent' } }).then(r => r.json());
  assert.equal(agentView.browserBlocks.total, 3);
  assert.deepEqual(agentView.browserBlocks.top.map(r => [r.page, r.directive, r.blocked, r.count]), [['/avocat', 'script-src-elem', 'https://evil.test', 3]]);
  const clientView = await fetch(base + '/api/support', { headers: { Authorization: 'Bearer client' } }).then(r => r.json());
  assert.equal(clientView.browserBlocks, undefined);
  const row = await app.store.db.prepare('SELECT * FROM csp_reports').get();
  assert.deepEqual(Object.keys(row).sort(), ['blocked', 'count', 'directive', 'firstSeen', 'lastSeen', 'page'], 'nothing personal is stored');
});
