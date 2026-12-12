#!/usr/bin/env node
// Operator CLI: limited retention of the public requests (Loi 25). Deletes the requests that are closed or marked
// as spam and whose status has not changed for more than N days, with their notes and assignments. Dry run by
// default; nothing leaves the server, no name, address or summary is printed. The retention period is not chosen
// here: the operator passes it, after the owner has decided it.
// Only SQLite supports execution. PostgreSQL is limited to read-only counts (--postgres).
import { randomUUID } from 'node:crypto';
import { lstatSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { createDatabase } from '../lib/db.mjs';

const APP_ID = 0x4241494e;
const TABLES = ['ba_intake_meta','ba_intakes','ba_intake_limits','ba_intake_reviews','ba_intake_notes','ba_intake_access','ba_intake_assignments'];
const PURGEABLE = ['closed', 'spam'];
const MAX_DAYS = 3650;

export const USAGE = 'node tools/purge-intakes.mjs (--postgres | --database-url <postgres://...> | --database <intake.sqlite>) --older-than-days <1..3650> [--execute (SQLite only)]\n'
  + 'PostgreSQL is dry-run only. Use --postgres to read DATABASE_URL from the environment.';

export function parseArgs(args, env = process.env) {
  const options = { execute: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') return { help: true };
    if (arg === '--postgres') {
      if (options.databaseUrl !== undefined || !/^postgres(?:ql)?:\/\//iu.test(env.DATABASE_URL ?? '')) throw new Error('--postgres requires a single DATABASE_URL');
      options.databaseUrl = env.DATABASE_URL;
      continue;
    }
    if (arg === '--execute') { if (options.execute) throw new Error('Duplicate flag --execute'); options.execute = true; continue; }
    const key = { '--database': 'dbPath', '--database-url': 'databaseUrl', '--older-than-days': 'days' }[arg];
    if (!key) throw new Error('Unknown argument');
    if (options[key] !== undefined) throw new Error(`Duplicate flag ${arg}`);
    const value = args[++i];
    if (!value?.trim() || value.startsWith('--')) throw new Error(`${arg} needs a value`);
    options[key] = value;
  }
  if (!options.dbPath && !options.databaseUrl) throw new Error('--database or --database-url is required');
  if (options.dbPath && options.databaseUrl) throw new Error('--database and --database-url are mutually exclusive');
  if (!/^[1-9][0-9]{0,3}$/u.test(options.days ?? '') || Number(options.days) > MAX_DAYS) throw new Error(`--older-than-days must be a whole number of days from 1 to ${MAX_DAYS}`);
  return { ...(options.dbPath ? { dbPath: options.dbPath } : {}), ...(options.databaseUrl ? { databaseUrl: options.databaseUrl } : {}), days: Number(options.days), execute: options.execute };
}

// Opens the intake database only: a file of another application, or an unknown table, is refused.
// On PostgreSQL the intake tables share the portal database, so the check is "all intake tables present"
// instead of "only intake tables present"; the SQLite application id has no PostgreSQL equivalent.
async function openIntake({ dbPath, databaseUrl }, readOnly) {
  if (dbPath) {
    const stat = lstatSync(dbPath);
    if (!stat.isFile() || stat.isSymbolicLink()) throw new Error('--database must be a regular file');
  }
  const db = createDatabase({ databaseUrl: databaseUrl ?? null, dbPath });
  try {
    if (db.engine === 'postgres') {
      const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).map(row => row.name);
      if (!TABLES.every(name => tables.includes(name))) throw new Error('Not an intake database');
    } else {
      if ((await db.prepare('PRAGMA application_id').get()).application_id !== APP_ID) throw new Error('Not an intake database');
      const tables = (await db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()).map(row => row.name);
      if (tables.some(name => !TABLES.includes(name)) || !tables.includes('ba_intakes') || !tables.includes('ba_intake_reviews')) throw new Error('Unsupported intake schema');
      if (!readOnly) await db.exec('PRAGMA busy_timeout=5000; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;');
    }
    return db;
  } catch (error) { await db.close(); throw error; }
}

// Requests whose current status is closed or spam, unchanged since more than `days` days before `now`.
async function candidates(db, days, now) {
  const cutoff = new Date(now - days * 86_400_000).toISOString();
  // The alias keeps the name `updatedAt` on PostgreSQL, which otherwise answers `updatedat` to a tool that has
  // not loaded the schema (the date then read as undefined, here and in the re-check below).
  return db.prepare(`SELECT r.reference, r.status, r.updatedAt AS updatedAt FROM ba_intake_reviews r JOIN ba_intakes i ON i.reference=r.reference
    WHERE r.status IN ('closed','spam') AND r.updatedAt < ? ORDER BY r.updatedAt, r.reference`).all(cutoff);
}

// Returns counts only. The references are never printed: the access log keeps the trace of each purge.
export async function purgeIntakes({ dbPath, databaseUrl, days, execute = false, now = Date.now() }) {
  if (Boolean(dbPath) === Boolean(databaseUrl)) throw new Error('Choose one database');
  if (!Number.isSafeInteger(days) || days < 1 || days > MAX_DAYS) throw new Error('Invalid retention period');
  // PostgreSQL remains read-only until concurrent reopenings and audit protections
  // are handled. Reject execution before opening any connection.
  if (execute && databaseUrl) throw new Error('--execute is not available on PostgreSQL yet. The dry run works: run without --execute.');
  const db = await openIntake({ dbPath, databaseUrl }, !execute);
  try {
    async function measure() {
      const rows = await candidates(db, days, now);
      const requests = (await db.prepare('SELECT COUNT(*) AS n FROM ba_intakes').get()).n;
      const result = { mode: execute ? 'execute' : 'dry-run', olderThanDays: days, requests,
        candidates: rows.length, byStatus: Object.fromEntries(PURGEABLE.map(status => [status, rows.filter(row => row.status === status).length])),
        oldestStatusAt: rows[0]?.updatedAt ?? null, purged: 0, notes: 0, assignments: 0 };
      return { rows, result };
    }
    // Both totals describe the same snapshot, even while new requests arrive.
    if (db.engine === 'postgres') {
      return await db.transaction(async () => {
        await db.run('SET TRANSACTION ISOLATION LEVEL REPEATABLE READ, READ ONLY');
        return (await measure()).result;
      });
    }
    const { rows, result } = await measure();
    if (!execute || !rows.length) return result;
    const hasAssignments = Boolean(await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='ba_intake_assignments'").get());
    // Only SQLite reaches this path. Never lift access log protections.
    const triggers = await db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger' AND tbl_name IN ('ba_intake_notes','ba_intake_assignments')").all();
    await db.transaction(async () => {
      // The notes and assignments are append-only for the portal; the purge is the one operation allowed to remove
      // them, so their triggers are lifted inside this transaction and recreated before it commits.
      for (const trigger of triggers) {
        await db.exec(`DROP TRIGGER "${trigger.name.replaceAll('"', '""')}"`);
      }
      const time = new Date(now).toISOString();
      const deleteNotes = db.prepare('DELETE FROM ba_intake_notes WHERE reference=?');
      const deleteAssignments = hasAssignments ? db.prepare('DELETE FROM ba_intake_assignments WHERE reference=?') : null;
      const deleteReview = db.prepare('DELETE FROM ba_intake_reviews WHERE reference=?');
      const deleteRequest = db.prepare('DELETE FROM ba_intakes WHERE reference=?');
      const log = db.prepare('INSERT INTO ba_intake_access VALUES(?,?,?,?,?)');
      for (const row of rows) {
        // Re-check inside the transaction: a reviewer may have reopened the request meanwhile.
        const current = await db.prepare('SELECT status, updatedAt AS updatedAt FROM ba_intake_reviews WHERE reference=?').get(row.reference);
        if (!current || !PURGEABLE.includes(current.status) || current.updatedAt !== row.updatedAt) continue;
        result.notes += (await deleteNotes.run(row.reference)).changes;
        if (deleteAssignments) result.assignments += (await deleteAssignments.run(row.reference)).changes;
        await deleteReview.run(row.reference);
        if ((await deleteRequest.run(row.reference)).changes !== 1) throw new Error('A request could not be removed');
        await log.run(randomUUID(), row.reference, `purge:${current.status}:${days}d`, 'tool:purge-intakes', time);
        result.purged++;
      }
      for (const trigger of triggers) await db.exec(trigger.sql);
    });
    return result;
  } finally { await db.close(); }
}

export function summary(result) {
  const lines = [`Mode: ${result.mode}`, `Requests in the database: ${result.requests}`,
    `Closed or spam for more than ${result.olderThanDays} days: ${result.candidates} (closed ${result.byStatus.closed}, spam ${result.byStatus.spam})`];
  if (result.oldestStatusAt) lines.push(`Oldest status date among them: ${result.oldestStatusAt}`);
  lines.push(result.mode === 'execute' ? `Purged: ${result.purged} requests, ${result.notes} notes, ${result.assignments} assignment rows` : 'Dry run. Nothing changed.');
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(`${error.message}\n${USAGE}`); process.exit(2); }
  if (options.help) { console.log(USAGE); process.exit(0); }
  try { console.log(summary(await purgeIntakes(options))); }
  catch (error) { console.error(options.databaseUrl ? (options.execute ? 'PostgreSQL is dry-run only.' : 'PostgreSQL dry run failed. Check the connection and schema.') : error.message); process.exit(1); }
}
