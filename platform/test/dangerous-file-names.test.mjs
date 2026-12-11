// Lot 86 : un fichier dont le nom se termine par une extension qui s'exécute (.exe, .bat, .js, .html, .docm…) ou qui
// cache son extension par un caractère d'inversion du sens d'écriture est refusé, par les deux routes d'envoi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createApp } from '../server.mjs';
import { checkFileName } from '../lib/validation.mjs';

const users = { alice: { tenantId: 'tenant-a', subject: 'alice', product: 'besoinavocat', active: true } };

test('lot 86: checkFileName refuses executable, web and macro extensions and hidden bidi tricks', () => {
  for (const name of ['facture.exe', 'Facture.PDF.bat', 'note.js', 'page.html', 'logo.svg', 'contrat.docm', 'budget.xlsm', 'raccourci.lnk', 'script.ps1', 'outil.sh', 'app.apk', 'disque.iso', 'x.hta', 'lien.url', 'facture.exe  ']) {
    assert.throws(() => checkFileName(name), e => e.status === 400, name);
  }
  assert.throws(() => checkFileName('facture‮fdp.exe'), /caractères invisibles/u);
  assert.throws(() => checkFileName('rapport⁦.pdf'), /caractères invisibles/u);
  for (const name of ['pièce.pdf', 'Photo du bail.JPG', 'contrat.docx', 'budget.xlsx', 'présentation.pptx', 'note.txt', 'données.csv', 'courriel.eml', 'enregistrement.webm', 'sans extension', 'v1.2 final.pdf']) {
    assert.equal(checkFileName(name), name);
  }
});

test('lot 86: both upload routes refuse a dangerous name, even when the content is plain text', async t => {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-names-'));
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async token => users[token] ?? null });
  await app.listen(0, '127.0.0.1'); await once(app, 'listening');
  t.after(async () => { await new Promise(async r => await app.close(r)); await rm(dir, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  const call = (route, init = {}) => fetch(base + route, { ...init, headers: { Authorization: 'Bearer alice', ...(init.headers ?? {}) } }).then(async r => ({ status: r.status, json: await r.json().catch(() => null) }));
  const created = await call('/api/cases', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Dossier fictif' }) });
  const caseId = created.json.case.id;
  const meta = name => ({ name, mimeType: 'text/plain', sourceType: 'original', reviewStatus: 'a_verifier' });
  const json = name => call(`/api/cases/${caseId}/documents`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...meta(name), contentBase64: Buffer.from('echo bonjour').toString('base64') }) });
  const stream = name => call(`/api/cases/${caseId}/documents/stream`, { method: 'PUT', headers: { 'Content-Type': 'application/octet-stream', 'X-BesoinAvocat-Document': encodeURIComponent(JSON.stringify(meta(name))) }, body: 'echo bonjour' });

  const refusedJson = await json('facture.pdf.bat');
  assert.equal(refusedJson.status, 400);
  assert.match(refusedJson.json.error?.message ?? refusedJson.json.message ?? JSON.stringify(refusedJson.json), /\.bat/u);
  assert.equal((await stream('page.html')).status, 400);
  assert.equal((await stream('note‮txt.exe')).status, 400);
  assert.equal((await json('note.txt')).status, 201);
  assert.equal((await stream('note 2.txt')).status, 201);
});
