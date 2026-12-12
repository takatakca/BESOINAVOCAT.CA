// tools/verify-documents.mjs : contrôle en lecture seule « chaque pièce de la base a son fichier,
// de la bonne taille et de la bonne empreinte ». Sur SQLite et, avec BA_PG_TEST_URL, sur PostgreSQL réel
// (le moteur de production depuis la bascule du 10 décembre 2026). Bases jetables, créées puis supprimées ici.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { cpSync, linkSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { createStore } from '../lib/store.mjs';
import { documentInput } from '../lib/validation.mjs';
import { sealDocuments } from '../tools/seal-documents.mjs';
import { parseArgs, summary, verifyDocuments, USAGE } from '../tools/verify-documents.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;
const TOOL = fileURLToPath(new URL('../tools/verify-documents.mjs', import.meta.url));
const A = { tenantId: 'tenant-a', subject: 'owner-a', product: 'besoinavocat', active: true };
const B = { tenantId: 'tenant-b', subject: 'owner-b', product: 'besoinavocat', active: true };
const TEXTS = ['Première pièce fictive.', 'Deuxième pièce fictive, un peu plus longue.', 'Troisième pièce fictive.'];
const sha = value => createHash('sha256').update(value).digest('hex');
const size = text => Buffer.byteLength(text);

// Cinq lignes de documents pour quatre fichiers : le même contenu deux fois chez le même locataire
// ne fait qu'un fichier; le même contenu chez un autre locataire a son propre fichier.
async function setup(t, { databaseUrl = null } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'ba-verify-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const paths = { dbPath: databaseUrl ? ':memory:' : join(dir, 'db.sqlite'), blobDir: join(dir, 'blobs') };
  const store = createStore({ ...paths, databaseUrl });
  const add = (user, caseId, text) => store.addDocument(user, caseId, documentInput({
    name: 'note.txt', mimeType: 'text/plain', contentBase64: Buffer.from(text).toString('base64'), sourceType: 'original', reviewStatus: 'a_verifier' }));
  try {
    const caseA = (await store.createCase(A, { title: 'Dossier fictif A', reference: 'SYN-A' })).id;
    const caseA2 = (await store.createCase(A, { title: 'Dossier fictif A2', reference: 'SYN-A2' })).id;
    const caseB = (await store.createCase(B, { title: 'Dossier fictif B', reference: 'SYN-B' })).id;
    await add(A, caseA, TEXTS[0]); await add(A, caseA, TEXTS[1]); await add(A, caseA2, TEXTS[0]);
    await add(B, caseB, TEXTS[0]); await add(B, caseB, TEXTS[2]);
  } finally { await store.close?.(); }
  const file = (user, text) => join(paths.blobDir, sha(user.tenantId), sha(text));
  const target = databaseUrl ? { databaseUrl, blobDir: paths.blobDir } : { dbPath: paths.dbPath, blobDir: paths.blobDir };
  return { dir, paths, file, target, totalBytes: size(TEXTS[0]) * 2 + size(TEXTS[1]) + size(TEXTS[2]) };
}

const intact = { documents: 5, files: 4, verified: 4, plain: 4, encrypted: 0, missing: 0, sizeMismatch: 0, hashMismatch: 0, unsafe: 0,
  encryptedNotOpened: 0, invalidRows: 0, filesOnDisk: 4, unreferenced: 0, ok: true, problems: [] };

test('un magasin intact est vérifié, sans rien écrire : seuls des décomptes sortent', async t => {
  const { paths, target, totalBytes } = await setup(t);
  const before = sha(readFileSync(paths.dbPath));
  const result = await verifyDocuments(target);
  assert.deepEqual(result, { engine: 'sqlite', ...intact, bytes: totalBytes });
  assert.equal(sha(readFileSync(paths.dbPath)), before);
  const text = summary(result);
  assert.match(text, /Document rows: 5/u);
  assert.match(text, /Verified \(size and SHA-256\): 4 \(plain 4, encrypted 0\)/u);
  assert.match(text, /RESULT: OK/u);
  // Ni nom de fichier, ni locataire, ni contenu dans la sortie.
  for (const secret of ['note.txt', 'tenant-a', 'tenant-b', 'fictive', 'SYN-A']) assert.equal(text.includes(secret), false);
});

test('chaque altération est détectée : fichier manquant, tronqué, modifié, et fichier en trop', async t => {
  const { file, target } = await setup(t);
  writeFileSync(file(A, TEXTS[1]), 'tronqué');                                              // autre taille
  writeFileSync(file(B, TEXTS[2]), Buffer.from(TEXTS[2]).fill(0x58));                       // même taille, autre contenu
  unlinkSync(file(B, TEXTS[0]));                                                            // manquant
  writeFileSync(join(target.blobDir, sha('tenant-a'), 'f'.repeat(64)), 'fichier que personne ne référence');
  const result = await verifyDocuments(target);
  assert.equal(result.ok, false);
  assert.deepEqual([result.verified, result.missing, result.sizeMismatch, result.hashMismatch, result.unreferenced, result.filesOnDisk], [1, 1, 1, 1, 1, 4]);
  assert.deepEqual(result.problems.map(item => item.file).sort(), [sha(TEXTS[0]), sha(TEXTS[1]), sha(TEXTS[2])].map(hash => hash.slice(0, 12)).sort());
  assert.match(summary(result), /RESULT: NOT OK/u);
  assert.match(summary(result), /PROBLEM [0-9a-f]{12}…: missing/u);
});

test('un lien symbolique à la place d\'un fichier ou d\'un dossier de locataire est refusé', { skip: process.platform === 'win32' }, async t => {
  const { dir, file, target } = await setup(t);
  const elsewhere = join(dir, 'ailleurs.txt');
  writeFileSync(elsewhere, TEXTS[1]);
  unlinkSync(file(A, TEXTS[1]));
  symlinkSync(elsewhere, file(A, TEXTS[1]));
  const result = await verifyDocuments(target);
  assert.equal(result.ok, false);
  assert.deepEqual([result.verified, result.unsafe], [3, 1]);
});

test('pièces chiffrées : vérifiées avec la clé, signalées sans la clé, refusées avec une autre clé', async t => {
  const { dir, target } = await setup(t);
  const keyFile = join(dir, 'documents.key'), otherKey = join(dir, 'autre.key');
  writeFileSync(keyFile, randomBytes(32), { mode: 0o600 });
  writeFileSync(otherKey, randomBytes(32), { mode: 0o600 });
  assert.equal((await sealDocuments({ ...target, keyFile, execute: true })).sealed, 4);
  const withKey = await verifyDocuments({ ...target, keyFile });
  assert.deepEqual([withKey.ok, withKey.verified, withKey.encrypted, withKey.plain], [true, 4, 4, 0]);
  const withoutKey = await verifyDocuments(target);
  assert.deepEqual([withoutKey.ok, withoutKey.verified, withoutKey.encryptedNotOpened], [false, 0, 4]);
  assert.match(summary(withoutKey), /Encrypted, not opened \(no --blob-key\): 4/u);
  const wrongKey = await verifyDocuments({ ...target, keyFile: otherKey });
  assert.deepEqual([wrongKey.ok, wrongKey.verified, wrongKey.hashMismatch], [false, 0, 4]);
});

test('une COPIE du dossier des pièces (une sauvegarde) se vérifie contre la base; une copie incomplète est détectée', async t => {
  const { dir, target } = await setup(t);
  const copy = join(dir, 'sauvegarde');
  cpSync(target.blobDir, copy, { recursive: true });
  assert.equal((await verifyDocuments({ ...target, blobDir: copy })).ok, true);
  const tenantDir = join(copy, readdirSync(copy)[0]);
  unlinkSync(join(tenantDir, readdirSync(tenantDir)[0]));
  const partial = await verifyDocuments({ ...target, blobDir: copy });
  assert.deepEqual([partial.ok, partial.missing, partial.verified], [false, 1, 3]);
  assert.equal((await verifyDocuments(target)).ok, true);   // le magasin d'origine n'a pas bougé
});

async function recovery(t, databaseUrl = null) {
  const { dir, target } = await setup(t, { databaseUrl });
  const extra = join(sha(A.tenantId), 'fichier-prive');
  writeFileSync(join(target.blobDir, extra), 'reste A');
  const inventory = await verifyDocuments({ ...target, inventory: true });
  assert.equal(inventory.ok, true);
  assert.match(inventory.inventorySha256, /^[a-f0-9]{64}$/);
  assert.equal(inventory.unreferenced, 1);
  assert.deepEqual(await verifyDocuments({ ...target, inventory: true }), inventory);
  const restoreInventory = join(dir, 'inventaire.json');
  writeFileSync(restoreInventory, JSON.stringify(inventory));
  const copy = { ...target, blobDir: join(dir, 'copie'), restoreInventory };
  cpSync(target.blobDir, copy.blobDir, { recursive: true });
  const restored = await verifyDocuments(copy);
  assert.equal(restored.ok, true);
  assert.equal(restored.inventoryMatched, true);
  assert.equal(restored.inventorySha256, undefined);
  assert.match(summary(restored), /Restored inventory matches: yes/);
  return { target, copy, inventory, extra };
}

test('reprise : chaque total et le contenu des fichiers orphelins doivent concorder avec la référence', async t => {
  const { copy, inventory, extra } = await recovery(t);
  for (const field of ['documents', 'files', 'bytes', 'unreferenced']) {
    writeFileSync(copy.restoreInventory, JSON.stringify({ ...inventory, [field]: inventory[field] + 1 }));
    assert.equal((await verifyDocuments(copy)).inventoryMatched, false, field);
  }
  writeFileSync(copy.restoreInventory, JSON.stringify(inventory));
  writeFileSync(join(copy.blobDir, extra), 'reste B');
  const changed = await verifyDocuments(copy);
  assert.equal(changed.ok, false);
  assert.equal(changed.unreferenced, 1);
  unlinkSync(join(copy.blobDir, extra));
  assert.equal((await verifyDocuments(copy)).inventoryMatched, false);
});

test('reprise : deux bases de mêmes volumes et mêmes fichiers restent distinguables', async t => {
  const { copy } = await recovery(t);
  const other = await setup(t);
  const standard = await verifyDocuments({ ...other.target, blobDir: copy.blobDir });
  assert.equal(standard.ok, true);
  assert.equal((await verifyDocuments({ ...copy, dbPath: other.target.dbPath })).ok, false);
});

test('reprise : une copie chiffrée doit être vérifiable et conserve sa forme de stockage', async t => {
  const { dir, target } = await setup(t);
  const keyFile = join(dir, 'documents.key'), restoreInventory = join(dir, 'inventaire.json');
  writeFileSync(keyFile, randomBytes(32), { mode: 0o600 });
  const plainCopy = join(dir, 'plain');
  cpSync(target.blobDir, plainCopy, { recursive: true });
  await sealDocuments({ ...target, keyFile, execute: true });
  const report = await verifyDocuments({ ...target, keyFile, inventory: true });
  assert.equal(report.encrypted, 4);
  writeFileSync(restoreInventory, JSON.stringify(report));
  const copy = { ...target, restoreInventory, blobDir: join(dir, 'encrypted') };
  cpSync(target.blobDir, copy.blobDir, { recursive: true });
  assert.equal((await verifyDocuments(copy)).ok, false);
  assert.equal((await verifyDocuments({ ...copy, keyFile })).ok, true);
  assert.equal((await verifyDocuments({ ...copy, keyFile, blobDir: plainCopy })).ok, false);
});

test('reprise : ni la source, ni un alias, ni un lien physique ne valent une copie', { skip: process.platform === 'win32' }, async t => {
  const { target, copy, extra } = await recovery(t);
  await assert.rejects(verifyDocuments({ ...target, restoreInventory: copy.restoreInventory }), /separate directory/);
  const alias = copy.blobDir + '-alias';
  symlinkSync(copy.blobDir, alias);
  await assert.rejects(verifyDocuments({ ...copy, blobDir: alias }), /symbolic links/);
  unlinkSync(join(copy.blobDir, extra));
  linkSync(join(target.blobDir, extra), join(copy.blobDir, extra));
  const hardlink = await verifyDocuments(copy);
  assert.deepEqual([hardlink.ok, hardlink.unsafe], [false, 1]);
});

test('reprise : les bases vides et les références absentes ou invalides sont refusées', async t => {
  const { dir, target } = await setup(t);
  const dbPath = join(dir, 'empty.sqlite');
  await createStore({ dbPath, blobDir: join(dir, 'vide') }).close();
  assert.equal((await verifyDocuments({ ...target, dbPath })).ok, true);
  const empty = await verifyDocuments({ ...target, dbPath, inventory: true });
  assert.equal(empty.ok, false);
  const restoreInventory = join(dir, 'faux.json');
  for (const data of ['', '{}', JSON.stringify(empty), JSON.stringify({ ...empty, ok: true })]) {
    writeFileSync(restoreInventory, data);
    await assert.rejects(verifyDocuments({ ...target, restoreInventory }), /inventory/);
  }
  const env = { DATABASE_PATH: target.dbPath, BLOB_DIR: target.blobDir };
  assert.throws(() => parseArgs(['--restore-inventory', restoreInventory], env), /explicit/);
  assert.throws(() => parseArgs(['--inventory', '--restore-inventory', restoreInventory, '--blobs', dir], env), /mutually exclusive/);
  assert.throws(() => parseArgs(['--inventory', '--inventory'], env), /Duplicate/);
});

test('reprise CLI : JSON privé, source retirée, octets altérés, chemin indisponible', async t => {
  const { dir, target } = await setup(t);
  const run = (...args) => spawnSync(process.execPath, [TOOL, '--database', target.dbPath, ...args],
    { encoding: 'utf8', env: { PATH: process.env.PATH, BLOB_DIR: target.blobDir } });
  const report = run('--inventory');
  assert.equal(report.status, 0, report.stderr);
  const reference = join(dir, 'inventaire.json'), copy = join(dir, 'copie');
  writeFileSync(reference, report.stdout);
  cpSync(target.blobDir, copy, { recursive: true });
  rmSync(target.blobDir, { recursive: true });
  const compare = path => run('--restore-inventory', reference, '--blobs', path, '--json');
  const good = compare(copy);
  assert.equal(good.status, 0, good.stderr);
  assert.equal(JSON.parse(good.stdout).inventoryMatched, true);
  writeFileSync(join(copy, sha(A.tenantId), sha(TEXTS[0])), 'tronqué');
  const bad = compare(copy);
  assert.equal(bad.status, 1);
  assert.equal(JSON.parse(bad.stdout).inventoryMatched, false);
  const absent = compare(join(dir, 'chemin-prive'));
  assert.equal(absent.status, 2);
  for (const value of [dir, 'chemin-prive', A.tenantId, sha(A.tenantId), sha(TEXTS[0]).slice(0, 12), TEXTS[0]]) {
    assert.equal([report, good, bad, absent].some(run => (run.stdout + run.stderr).includes(value)), false);
  }
});

test('arguments : valeurs par défaut prises dans l\'environnement, options strictes', () => {
  const url = 'postgres://synthetic:SYNTHETIC@db.example.test:5432/portal';
  assert.deepEqual(parseArgs([], { DATABASE_URL: url, DATABASE_PATH: '/x/db.sqlite', BLOB_DIR: '/x/blobs' }), { json: false, databaseUrl: url, blobDir: '/x/blobs' });
  assert.deepEqual(parseArgs([], { DATABASE_PATH: '/x/db.sqlite', BLOB_DIR: '/x/blobs', BESOINAVOCAT_BLOB_KEY_FILE: '/x/key' }), { json: false, dbPath: '/x/db.sqlite', blobDir: '/x/blobs', keyFile: '/x/key' });
  // Un chemin donné l'emporte sur l'environnement; --blobs peut viser une copie.
  assert.deepEqual(parseArgs(['--database', '/y/db.sqlite', '--blobs', '/y/copie', '--json'], { DATABASE_URL: url, BLOB_DIR: '/x/blobs' }), { json: true, dbPath: '/y/db.sqlite', blobDir: '/y/copie' });
  assert.deepEqual(parseArgs(['--help'], {}), { help: true });
  for (const [args, env] of [[[], {}], [[], { DATABASE_URL: url }], [['--database', '/x', '--database-url', url], { BLOB_DIR: '/b' }], [['--blobs'], { DATABASE_PATH: '/x' }],
    [['--force'], { DATABASE_PATH: '/x', BLOB_DIR: '/b' }], [['--json', '--json'], { DATABASE_PATH: '/x', BLOB_DIR: '/b' }], [['--blobs', '/a', '--blobs', '/b'], { DATABASE_PATH: '/x' }]]) {
    assert.throws(() => parseArgs(args, env), args.join(' ') || 'sans argument');
  }
  assert.match(USAGE, /Read-only/u);
});

test('ligne de commande : code 0 si tout est intact, 1 sinon, 2 pour une erreur — sans jamais afficher un mot de passe', async t => {
  const { file, target } = await setup(t);
  const run = (args, env = {}) => spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8', env: { PATH: process.env.PATH, ...env } });
  const ok = run([], { DATABASE_PATH: target.dbPath, BLOB_DIR: target.blobDir });
  assert.equal(ok.status, 0, ok.stderr);
  assert.match(ok.stdout, /RESULT: OK/u);
  const json = JSON.parse(run(['--database', target.dbPath, '--blobs', target.blobDir, '--json']).stdout);
  assert.deepEqual([json.ok, json.verified, json.engine], [true, 4, 'sqlite']);
  unlinkSync(file(A, TEXTS[0]));
  const bad = run(['--database', target.dbPath, '--blobs', target.blobDir]);
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /Missing: 1/u);
  const usage = run(['--database', join(target.blobDir, 'absent.sqlite'), '--blobs', target.blobDir]);
  assert.equal(usage.status, 2);
  // Une base injoignable : erreur (code 2), et l'adresse avec son mot de passe n'est pas recopiée.
  const refused = run(['--database-url', 'postgres://synthetic:MOT_DE_PASSE_SYNTHETIQUE@127.0.0.1:1/portal', '--blobs', target.blobDir]);
  assert.equal(refused.status, 2);
  assert.equal((refused.stdout + refused.stderr).includes('MOT_DE_PASSE_SYNTHETIQUE'), false);
});

test('sans BA_PG_TEST_URL, le contrôle des pièces sur PostgreSQL n\'est pas vérifié ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

if (PG_URL) {
  async function database(t, label) {
    const { default: pg } = await import('pg');
    const name = `ba_pg_verify_${label}_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    try { await admin.query(`CREATE DATABASE ${name}`); }
    catch (error) { await admin.end(); throw error; }
    t.after(async () => {
      try { await admin.query(`DROP DATABASE IF EXISTS ${name}`); }
      finally { await admin.end(); }
    });
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    return url.href;
  }

  test('PostgreSQL : un magasin intact est vérifié, puis chaque altération est détectée', async t => {
    const databaseUrl = await database(t, 'intact');
    const { file, target, totalBytes } = await setup(t, { databaseUrl });
    assert.deepEqual(await verifyDocuments(target), { engine: 'postgres', ...intact, bytes: totalBytes });
    unlinkSync(file(A, TEXTS[0]));
    writeFileSync(file(B, TEXTS[2]), Buffer.from(TEXTS[2]).fill(0x58));
    const result = await verifyDocuments(target);
    assert.deepEqual([result.ok, result.verified, result.missing, result.hashMismatch], [false, 2, 1, 1]);
  });

  test('PostgreSQL : le même inventaire privé contrôle une copie du volume', async t => {
    await recovery(t, await database(t, 'recovery'));
  });

  test('PostgreSQL : la ligne de commande prend DATABASE_URL dans l\'environnement, comme dans le conteneur du portail', async t => {
    const databaseUrl = await database(t, 'cli');
    const { target } = await setup(t, { databaseUrl });
    const done = spawnSync(process.execPath, [TOOL], { encoding: 'utf8', env: { PATH: process.env.PATH, DATABASE_URL: databaseUrl, BLOB_DIR: target.blobDir } });
    assert.equal(done.status, 0, done.stderr);
    assert.match(done.stdout, /Database engine: postgres/u);
    assert.match(done.stdout, /RESULT: OK/u);
  });
}
