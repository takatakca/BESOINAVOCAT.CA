#!/usr/bin/env node
// Operator CLI, READ-ONLY: checks that every document recorded in the portal database has its file,
// with the recorded size and SHA-256. Works on the SQLite file or on PostgreSQL (the production engine
// since the cutover of 2026-12-10). No file name, case content or tenant identifier in the inventory.
//
//   1. Check the live document store:      node tools/verify-documents.mjs
//      (inside the portal container the defaults come from DATABASE_URL / DATABASE_PATH and BLOB_DIR)
//   2. Check a COPY of the document folder (a backup, a restored volume) against the database:
//                                          node tools/verify-documents.mjs --blobs /path/to/the/copy
//      A copy that passes holds every document the database knows, intact.
//   3. For a coordinated snapshot, keep the --inventory JSON privately outside the volume.
//      Against the restored database, use --restore-inventory <reference.json> --blobs <copy>.
//      Both inventories require a nonempty store. Freeze writes during capture and verification.
//
// The database dump (Coolify, pg_dump) does not contain the document files: they live in BLOB_DIR.
import { createHash } from 'node:crypto';
import { lstatSync, readdirSync, readFileSync, realpathSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../lib/db.mjs';
import { SEAL_OVERHEAD, isSealed, loadBlobKey, openBlob } from '../lib/blob-crypto.mjs';

const digest = value => createHash('sha256').update(value).digest('hex');
const HASH = /^[0-9a-f]{64}$/u;
const MAX_PROBLEMS = 50;

export const USAGE = 'node tools/verify-documents.mjs [--database <platform.sqlite> | --database-url <postgres://...>] [--blobs <blob dir>] [--blob-key <document key file>] [--json]\n'
  + 'Optional: --inventory (private JSON) or --restore-inventory <reference.json> --blobs <restored directory>.\n'
  + 'Defaults from the environment: DATABASE_URL, else DATABASE_PATH; BLOB_DIR; BESOINAVOCAT_BLOB_KEY_FILE. Read-only.';

export function parseArgs(args, env = process.env) {
  const flags = { '--database': 'dbPath', '--database-url': 'databaseUrl', '--blobs': 'blobDir', '--blob-key': 'keyFile', '--restore-inventory': 'restoreInventory' };
  const options = { json: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') return { help: true };
    if (arg === '--inventory') { if (options.inventory) throw new Error('Duplicate flag --inventory'); options.inventory = true; continue; }
    if (arg === '--json') { if (options.json) throw new Error('Duplicate flag --json'); options.json = true; continue; }
    const key = flags[arg];
    if (!key) throw new Error('Unknown argument');
    if (options[key] !== undefined) throw new Error(`Duplicate flag ${arg}`);
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value`);
    options[key] = value;
  }
  if (options.dbPath && options.databaseUrl) throw new Error('--database and --database-url are mutually exclusive');
  if (options.restoreInventory && !options.blobDir) throw new Error('--restore-inventory needs an explicit --blobs directory');
  if (options.restoreInventory && options.inventory) throw new Error('--inventory and --restore-inventory are mutually exclusive');
  // Inside the portal container the tool is run without arguments, so no secret appears on a command line.
  if (!options.dbPath && !options.databaseUrl) {
    if (env.DATABASE_URL) options.databaseUrl = env.DATABASE_URL;
    else if (env.DATABASE_PATH) options.dbPath = env.DATABASE_PATH;
    else throw new Error('--database or --database-url is required (or DATABASE_URL / DATABASE_PATH in the environment)');
  }
  options.blobDir ??= env.BLOB_DIR;
  if (!options.blobDir) throw new Error('--blobs is required (or BLOB_DIR in the environment)');
  if (options.keyFile === undefined && env.BESOINAVOCAT_BLOB_KEY_FILE) options.keyFile = env.BESOINAVOCAT_BLOB_KEY_FILE;
  return options;
}

// 'missing', 'unsafe' (symlink or wrong type) or 'ok'.
function entry(path, isDir, strict = false) {
  try {
    const stat = lstatSync(path);
    if (strict && !isDir && stat.nlink !== 1) return 'unsafe';
    return stat.isSymbolicLink() || (isDir ? !stat.isDirectory() : !stat.isFile()) ? 'unsafe' : 'ok';
  } catch (error) { if (error.code === 'ENOENT') return 'missing'; throw error; }
}

// The alias keeps the column name `tenantId` on PostgreSQL, which otherwise answers `tenantid` to a tool
// that has not loaded the schema.
async function readRows({ dbPath, databaseUrl }, strict) {
  const query = strict ? 'SELECT id, caseId AS caseId, tenantId AS tenantId, sha256, bytes FROM documents'
    : 'SELECT tenantId AS tenantId, sha256, bytes FROM documents';
  if (databaseUrl) {
    const db = createDatabase({ databaseUrl });
    try {
      // A read-only transaction: PostgreSQL itself refuses any write from this tool.
      return await db.transaction(async () => {
        await db.run('SET TRANSACTION READ ONLY');
        return db.all(query);
      });
    } finally { await db.close(); }
  }
  const stat = lstatSync(dbPath);
  if (stat.isSymbolicLink() || !stat.isFile()) throw new Error('--database must be a regular file');
  const db = createDatabase({ sqliteDb: new DatabaseSync(dbPath, { readOnly: true }) });
  try { return await db.all(query); }
  finally { await db.close(); }
}

const TOTALS = ['documents', 'files', 'bytes', 'unreferenced'];

function readInventory(file) {
  let report;
  try { report = JSON.parse(readFileSync(file, 'utf8')); }
  catch { throw new Error('Cannot read the private inventory JSON'); }
  if (report?.ok !== true || report.inventoryVersion !== 1 ||
      !TOTALS.every(field => Number.isSafeInteger(report[field]) && report[field] >= 0) ||
      !report.files || report.documents < report.files || report.bytes < report.files ||
      typeof report.sourceSha256 !== 'string' || !HASH.test(report.sourceSha256) ||
      typeof report.inventorySha256 !== 'string' || !HASH.test(report.inventorySha256)) {
    throw new Error('Expected a successful, nonempty inventory');
  }
  return report;
}

// Only the standard diagnostic lists per-file hash prefixes. Inventory modes expose aggregate data.
export async function verifyDocuments({ dbPath, databaseUrl, blobDir, keyFile = null, inventory = false, restoreInventory = null }) {
  if (inventory && restoreInventory) throw new Error('Choose one inventory mode');
  const reference = restoreInventory ? readInventory(restoreInventory) : null;
  const strict = inventory || reference !== null;
  const key = keyFile ? loadBlobKey(keyFile) : null;
  if (keyFile && !key) throw new Error('--blob-key could not be loaded');
  const root = realpathSync(resolve(blobDir));
  const stat = lstatSync(root, { bigint: true });
  if (!stat.isDirectory()) throw new Error('--blobs must be a directory');
  if (strict && root !== resolve(blobDir)) throw new Error('Inventory paths must not use symbolic links');
  const sourceSha256 = digest(`${stat.dev}:${stat.ino}`);
  if (reference?.sourceSha256 === sourceSha256) throw new Error('Restore must use a separate directory');
  const rows = await readRows({ dbPath, databaseUrl }, strict);
  const manifest = [];
  const result = { engine: databaseUrl ? 'postgres' : 'sqlite', documents: rows.length, files: 0, verified: 0, plain: 0, encrypted: 0,
    missing: 0, sizeMismatch: 0, hashMismatch: 0, unsafe: 0, encryptedNotOpened: 0, invalidRows: 0, bytes: 0, filesOnDisk: 0, unreferenced: 0, ok: false, problems: [] };
  const problem = (hash, reason) => { if (!strict && result.problems.length < MAX_PROBLEMS) result.problems.push({ file: String(hash).slice(0, 12), reason }); };

  // One file per (tenant, content): several document rows may point at the same file.
  const wanted = new Map();
  for (const row of rows) {
    const sha256 = String(row.sha256), bytes = Number(row.bytes);
    if (typeof row.tenantId !== 'string' || !row.tenantId || !HASH.test(sha256) || !Number.isSafeInteger(bytes) || bytes < 0 ||
        (strict && (!row.id || !row.caseId || !bytes))) {
      result.invalidRows++; problem(sha256, 'invalid row (tenant, hash or size)'); continue;
    }
    const id = `${digest(row.tenantId)}/${sha256}`;
    if (strict) manifest.push(JSON.stringify(['row', row.caseId, row.id, id, bytes]));
    if (wanted.has(id) && wanted.get(id) !== bytes) { result.invalidRows++; problem(sha256, 'two rows record different sizes for the same file'); continue; }
    wanted.set(id, bytes);
  }
  result.files = wanted.size;

  for (const [id, bytes] of wanted) {
    const [tenantHash, sha256] = id.split('/');
    const tenantDir = join(root, tenantHash), path = join(tenantDir, sha256);
    const dirState = entry(tenantDir, true);
    if (dirState === 'missing') { result.missing++; problem(sha256, 'missing'); continue; }
    if (dirState === 'unsafe') { result.unsafe++; problem(sha256, 'tenant directory is not a plain directory'); continue; }
    const state = entry(path, false, strict);
    if (state === 'missing') { result.missing++; problem(sha256, 'missing'); continue; }
    if (state === 'unsafe') { result.unsafe++; problem(sha256, 'not a regular file'); continue; }
    const stored = readFileSync(path);
    if (strict) manifest.push(JSON.stringify(['file', id, digest(stored)]));
    if (isSealed(stored) && stored.length === bytes + SEAL_OVERHEAD) {
      if (!key) { result.encryptedNotOpened++; problem(sha256, 'encrypted: give --blob-key to check its content'); continue; }
      let opened = null;
      try { opened = openBlob(key, stored, tenantHash, sha256); } catch { /* another key, or damaged */ }
      if (!opened || opened.length !== bytes || digest(opened) !== sha256) { result.hashMismatch++; problem(sha256, 'encrypted with another key, or damaged'); continue; }
      result.verified++; result.encrypted++; result.bytes += bytes;
      continue;
    }
    if (stored.length !== bytes) { result.sizeMismatch++; problem(sha256, `size ${stored.length} instead of ${bytes}`); continue; }
    if (digest(stored) !== sha256) { result.hashMismatch++; problem(sha256, 'content does not match its recorded SHA-256'); continue; }
    result.verified++; result.plain++; result.bytes += bytes;
  }

  // Reconcile unreferenced files too: two different leftovers can have identical sizes.
  function unreferenced(name) {
    result.unreferenced++;
    if (!strict) return;
    const path = join(root, name);
    if (entry(path, false, true) !== 'ok') { result.unsafe++; return; }
    manifest.push(JSON.stringify(['extra', name, digest(readFileSync(path))]));
  }
  for (const dir of readdirSync(root, { withFileTypes: true })) {
    if (!dir.isDirectory()) { result.filesOnDisk++; unreferenced(dir.name); continue; }
    for (const file of readdirSync(join(root, dir.name), { withFileTypes: true })) {
      result.filesOnDisk++;
      const id = `${dir.name}/${file.name}`;
      if (!wanted.has(id)) unreferenced(id);
    }
  }

  result.ok = result.verified === result.files && result.invalidRows === 0;
  if (strict) {
    // Sort the encoded records: SQL row order and directory traversal order are not stable.
    const inventorySha256 = digest(JSON.stringify(manifest.sort()));
    result.ok = result.ok && result.files > 0 && Number.isSafeInteger(result.bytes) && result.unsafe === 0;
    if (inventory && result.ok) Object.assign(result, { inventoryVersion: 1, sourceSha256, inventorySha256 });
    if (reference) {
      result.inventoryMatched = result.ok && TOTALS.every(field => result[field] === reference[field])
        && inventorySha256 === reference.inventorySha256;
      result.ok = result.inventoryMatched;
    }
  }
  return result;
}

export function summary(result) {
  const lines = [
    `Database engine: ${result.engine}`,
    `Document rows: ${result.documents}`,
    `Distinct stored files expected: ${result.files}`,
    `Verified (size and SHA-256): ${result.verified} (plain ${result.plain}, encrypted ${result.encrypted})`,
    `Missing: ${result.missing}`,
    `Size mismatch: ${result.sizeMismatch}`,
    `Content mismatch: ${result.hashMismatch}`,
    `Unsafe entries: ${result.unsafe}`,
    `Encrypted, not opened (no --blob-key): ${result.encryptedNotOpened}`,
    `Invalid rows: ${result.invalidRows}`,
    `Bytes verified: ${result.bytes}`,
    `Files in the folder: ${result.filesOnDisk} (not referenced by any document: ${result.unreferenced})`,
  ];
  if (result.inventoryMatched !== undefined) lines.push(`Restored inventory matches: ${result.inventoryMatched ? 'yes' : 'no'}`);
  for (const item of result.problems) lines.push(`PROBLEM ${item.file}…: ${item.reason}`);
  if (result.problems.length === MAX_PROBLEMS) lines.push(`(only the first ${MAX_PROBLEMS} problems are listed)`);
  lines.push(result.ok ? 'RESULT: OK — every recorded document has its file, intact.' : 'RESULT: NOT OK — see the counts above.');
  return lines.join('\n');
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const options = parseArgs(process.argv.slice(2));
    if (options.help) { console.log(USAGE); process.exit(0); }
    const result = await verifyDocuments(options);
    console.log(options.json || options.inventory ? JSON.stringify(result) : summary(result));
    process.exit(result.ok ? 0 : 1);
  } catch (error) {
    // Never echo a database address with its credentials.
    const privateMode = process.argv.includes('--inventory') || process.argv.includes('--restore-inventory');
    const message = privateMode && error.code ? 'Inventory unavailable. Check the database, volume and permissions.' : String(error.message);
    console.error(`${message.replace(/postgres(?:ql)?:\/\/[^\s@]+@/giu, 'postgres://***@')}\n${USAGE}`);
    process.exit(2);
  }
}
