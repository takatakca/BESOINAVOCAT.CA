import assert from 'node:assert/strict';
import { createHash, randomBytes } from 'node:crypto';
import { mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { isSealed, loadBlobKey } from '../lib/blob-crypto.mjs';
import { createStore } from '../lib/store.mjs';
import { documentInput } from '../lib/validation.mjs';
import { parseArgs, sealDocuments, summary } from '../tools/seal-documents.mjs';

const owner = { tenantId: 'tenant-a', subject: 'owner-a', product: 'besoinavocat', active: true };
const sha = value => createHash('sha256').update(value).digest('hex');

async function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ba-seal-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const keyFile = join(dir, 'documents.key');
  writeFileSync(keyFile, randomBytes(32), { mode: 0o600 });
  const paths = { dbPath: join(dir, 'db.sqlite'), blobDir: join(dir, 'blobs') };
  const plain = createStore(paths);
  const caseId = (await plain.createCase(owner, { title: 'Dossier fictif', reference: 'SYN-2' })).id;
  const docs = [];
  for (const text of ['Première pièce fictive.', 'Deuxième pièce fictive.']) docs.push(await plain.addDocument(owner, caseId, documentInput({
    name: 'note.txt', mimeType: 'text/plain', contentBase64: Buffer.from(text).toString('base64'), sourceType: 'original', reviewStatus: 'a_verifier' })));
  await plain.close?.();
  const blobFile = hash => join(paths.blobDir, sha('tenant-a'), hash);
  return { dir, keyFile, paths, caseId, docs, blobFile };
}

test('dry run changes nothing and says what would be encrypted', async t => {
  const { keyFile, paths, docs, blobFile } = await setup(t);
  const before = docs.map(doc => readFileSync(blobFile(doc.sha256)));
  const result = await sealDocuments({ ...paths, keyFile });
  assert.equal(result.mode, 'dry-run');
  assert.equal(result.toSeal, 2);
  assert.equal(result.sealed, 0);
  docs.forEach((doc, i) => assert.deepEqual(readFileSync(blobFile(doc.sha256)), before[i]));
  assert.match(summary(result), /Would encrypt: 2/u);
});

test('execute seals every plain document, downloads still work, and a second run is a no-op', async t => {
  const { keyFile, paths, caseId, docs, blobFile } = await setup(t);
  const result = await sealDocuments({ ...paths, keyFile, execute: true });
  assert.equal(result.sealed, 2);
  assert.deepEqual(result.problems, []);
  for (const doc of docs) assert.ok(isSealed(readFileSync(blobFile(doc.sha256))));
  assert.equal(readdirSync(join(paths.blobDir, sha('tenant-a'))).length, 2);
  const store = createStore({ ...paths, blobKey: loadBlobKey(keyFile) });
  t.after(async () => { await store.close?.(); });
  assert.equal((await store.download(owner, caseId, docs[0].id)).content.toString(), 'Première pièce fictive.');
  const again = await sealDocuments({ ...paths, keyFile, execute: true });
  assert.equal(again.alreadySealed, 2);
  assert.equal(again.sealed, 0);
});

test('a damaged plain file or a file sealed with another key is reported, never rewritten', async t => {
  const { dir, keyFile, paths, docs, blobFile } = await setup(t);
  writeFileSync(blobFile(docs[0].sha256), 'altéré');
  const otherKey = join(dir, 'other.key');
  writeFileSync(otherKey, randomBytes(32), { mode: 0o600 });
  await sealDocuments({ ...paths, keyFile: otherKey, execute: true });
  const result = await sealDocuments({ ...paths, keyFile, execute: true });
  assert.equal(result.sealed, 0);
  assert.deepEqual(result.problems.map(item => item.reason).sort(), ['plain file does not match its recorded hash', 'sealed with another key or damaged']);
  assert.equal(readFileSync(blobFile(docs[0].sha256)).toString(), 'altéré');
  assert.doesNotMatch(summary(result), /fictive|note\.txt|tenant-a/u);
});

test('arguments are strict and the key is mandatory', () => {
  assert.throws(() => parseArgs(['--database', 'a']), /--blobs is required/u);
  assert.throws(() => parseArgs(['--database', 'a', '--blobs', 'b', '--blob-key', 'c', '--execute', '--execute']), /Duplicate/u);
  assert.throws(() => parseArgs(['--nope']), /Unknown/u);
  assert.equal(parseArgs(['--database', 'a', '--blobs', 'b', '--blob-key', 'c']).execute, false);
});

// PostgreSQL réel (BA_PG_TEST_URL), le moteur de production depuis la bascule du 10 décembre 2026.
// Avant le 11 décembre, l'outil s'arrêtait en mode --database-url sur une TypeError : sans le schéma
// chargé, PostgreSQL rend la colonne `tenantid` et non `tenantId`. Aucun fichier n'était touché.
const PG_URL = process.env.BA_PG_TEST_URL || null;

test('sans BA_PG_TEST_URL, le chiffrement des pièces sur PostgreSQL n\'est pas vérifié ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

if (PG_URL) {
  test('PostgreSQL : essai à blanc, chiffrement, puis le portail relit les pièces; un second passage ne change rien', async t => {
    const { default: pg } = await import('pg');
    const name = `ba_pg_seal_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    t.after(async () => { await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); await admin.end(); });
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    const databaseUrl = url.href;
    const dir = mkdtempSync(join(tmpdir(), 'ba-seal-pg-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const keyFile = join(dir, 'documents.key'), blobDir = join(dir, 'blobs');
    writeFileSync(keyFile, randomBytes(32), { mode: 0o600 });
    const blobFile = hash => join(blobDir, sha('tenant-a'), hash);
    const texts = ['Première pièce fictive.', 'Deuxième pièce fictive.'];
    const docs = [];
    let caseId;
    const plain = createStore({ dbPath: ':memory:', blobDir, databaseUrl });
    try {
      caseId = (await plain.createCase(owner, { title: 'Dossier fictif', reference: 'SYN-PG' })).id;
      for (const text of texts) docs.push(await plain.addDocument(owner, caseId, documentInput({
        name: 'note.txt', mimeType: 'text/plain', contentBase64: Buffer.from(text).toString('base64'), sourceType: 'original', reviewStatus: 'a_verifier' })));
    } finally { await plain.close?.(); }
    const before = docs.map(doc => readFileSync(blobFile(doc.sha256)));
    const dry = await sealDocuments({ databaseUrl, blobDir, keyFile });
    assert.deepEqual([dry.mode, dry.files, dry.toSeal, dry.sealed, dry.missing, dry.problems], ['dry-run', 2, 2, 0, 0, []]);
    docs.forEach((doc, i) => assert.deepEqual(readFileSync(blobFile(doc.sha256)), before[i]));
    const done = await sealDocuments({ databaseUrl, blobDir, keyFile, execute: true });
    assert.deepEqual([done.sealed, done.problems], [2, []]);
    for (const doc of docs) assert.ok(isSealed(readFileSync(blobFile(doc.sha256))));
    const store = createStore({ dbPath: ':memory:', blobDir, databaseUrl, blobKey: loadBlobKey(keyFile) });
    try { assert.equal((await store.download(owner, caseId, docs[0].id)).content.toString(), texts[0]); }
    finally { await store.close?.(); }
    const again = await sealDocuments({ databaseUrl, blobDir, keyFile, execute: true });
    assert.deepEqual([again.alreadySealed, again.sealed], [2, 0]);
  });
}
