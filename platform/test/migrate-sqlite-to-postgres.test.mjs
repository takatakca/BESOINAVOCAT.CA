// Outil de migration SQLite -> PostgreSQL : dry run, copie vérifiée, rejouable.
// La copie réelle exige PostgreSQL (BA_PG_TEST_URL) ; le dry run ne touche pas la cible.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { migrate, parseArgs, summary } from '../tools/migrate-sqlite-to-postgres.mjs';
import { createDatabase } from '../lib/db.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;

function buildSource(dir, name, ddl, rows) {
  const file = path.join(dir, name);
  const db = new DatabaseSync(file);
  db.exec(ddl);
  for (const { sql, params } of rows) db.prepare(sql).run(...params);
  db.close();
  return file;
}

const DOSSIERS_DDL = `
  CREATE TABLE cases (id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, title TEXT NOT NULL) STRICT;
  CREATE TABLE audit_events (seq INTEGER PRIMARY KEY AUTOINCREMENT, id TEXT NOT NULL, tenantId TEXT NOT NULL, caseId TEXT, action TEXT NOT NULL, payload BLOB) STRICT;
  CREATE TRIGGER IF NOT EXISTS audit_events_no_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_events_are_append_only'); END;
`;
const SESSIONS_DDL = `
  CREATE TABLE ba_session_meta (name TEXT PRIMARY KEY, value TEXT NOT NULL) STRICT;
  CREATE TABLE ba_sessions (id TEXT PRIMARY KEY, payload BLOB NOT NULL) STRICT;
`;
const INTAKES_DDL = `
  CREATE TABLE ba_intakes (reference TEXT PRIMARY KEY, status TEXT NOT NULL) STRICT;
  CREATE TABLE ba_intake_reviews (reference TEXT PRIMARY KEY, status TEXT NOT NULL, updatedAt TEXT NOT NULL) STRICT;
`;

async function fixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-migrate-'));
  t.after(async () => { await rm(dir, { recursive: true, force: true }); });
  const dossiers = buildSource(dir, 'platform.sqlite', DOSSIERS_DDL, [
    { sql: 'INSERT INTO cases VALUES (?,?,?)', params: ['c1', 'tenant-a', 'Dossier un'] },
    { sql: 'INSERT INTO cases VALUES (?,?,?)', params: ['c2', 'tenant-a', 'Dossier deux'] },
    { sql: 'INSERT INTO audit_events (id, tenantId, caseId, action, payload) VALUES (?,?,?,?,?)', params: ['e1', 'tenant-a', 'c1', 'case.created', Buffer.from([9, 8, 7])] },
    { sql: 'INSERT INTO audit_events (id, tenantId, caseId, action, payload) VALUES (?,?,?,?,?)', params: ['e2', 'tenant-a', 'c1', 'case.updated', null] },
  ]);
  const sessions = buildSource(dir, 'sessions.sqlite', SESSIONS_DDL, [
    { sql: 'INSERT INTO ba_session_meta VALUES (?,?)', params: ['binding', '["https://id.example.test","https://portail.example.test"]'] },
    { sql: 'INSERT INTO ba_sessions VALUES (?,?)', params: ['s1', Buffer.from([1, 2])] },
  ]);
  const intakes = buildSource(dir, 'intake.sqlite', INTAKES_DDL, [
    { sql: 'INSERT INTO ba_intakes VALUES (?,?)', params: ['R-1', 'received'] },
    { sql: 'INSERT INTO ba_intake_reviews VALUES (?,?,?)', params: ['R-1', 'received', '2026-12-01T00:00:00.000Z'] },
  ]);
  return { dossiers, sessions, intakes };
}

test('arguments : les trois bases et la cible sont requises', () => {
  assert.throws(() => parseArgs(['--dossiers', 'a', '--sessions', 'b', '--intakes', 'c']), /--database-url is required/u);
  assert.throws(() => parseArgs(['--dossiers', 'a']), /--sessions is required/u);
  assert.equal(parseArgs(['--dossiers', 'a', '--sessions', 'b', '--intakes', 'c', '--database-url', 'postgres://x']).execute, false);
});

test('dry run : compte les lignes et les sommes sans toucher à la cible', async t => {
  const { dossiers, sessions, intakes } = await fixture(t);
  const result = await migrate({ dossiers, sessions, intakes, databaseUrl: PG_URL || 'postgres://127.0.0.1:5432/ba_pg_test', execute: false });
  assert.equal(result.mode, 'dry-run');
  assert.equal(result.totalRows, 8);
  assert.equal(result.bases.length, 3);
  assert.match(summary(result), /Dossier un|audit_events/u);
  const cases = result.bases[0].tables.find(table => table.table === 'cases');
  assert.equal(cases.rows, 2);
  assert.equal(cases.targetRows, null);
});

if (PG_URL) {
  test('copie réelle : lignes, sommes, ordre rowid, séquences et déclencheurs', async t => {
    const { dossiers, sessions, intakes } = await fixture(t);
    const first = await migrate({ dossiers, sessions, intakes, databaseUrl: PG_URL, execute: true });
    assert.equal(first.ok, true);
    assert.equal(first.totalRows, 8);
    const db = createDatabase({ databaseUrl: PG_URL });
    try {
      // L'ordre rowid est préservé (chaîne du journal) : e1 avant e2.
      const events = await db.prepare('SELECT id FROM audit_events ORDER BY rowid').all();
      assert.deepEqual(events.map(r => r.id), ['e1', 'e2']);
      // Les blobs survivent (hexadécimal canonique identique).
      const payload = await db.prepare('SELECT payload FROM audit_events WHERE id=?').get('e1');
      assert.ok(Buffer.isBuffer(payload.payload) || payload.payload instanceof Uint8Array);
      assert.equal(Buffer.from(payload.payload).toString('hex'), '090807');
      // La séquence d'identité est recalée : la prochaine ligne prend seq = 3.
      await db.prepare('INSERT INTO audit_events (id, tenantId, caseId, action) VALUES (?,?,?,?)').run('e3', 'tenant-a', 'c1', 'case.noted');
      assert.equal((await db.prepare('SELECT seq FROM audit_events WHERE id=?').get('e3')).seq, 3);
      await db.prepare("DELETE FROM audit_events WHERE id='e3'").run();
      // Le déclencheur append-only est actif côté PostgreSQL.
      await assert.rejects(db.prepare("UPDATE audit_events SET action='x' WHERE id='e1'").run());
      // Les métadonnées de session et les demandes sont là.
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM ba_sessions').get()).n, 1);
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM ba_intakes').get()).n, 1);
    } finally { await db.close(); }
    // Rejouable : une seconde passe donne les mêmes comptes et sommes.
    const second = await migrate({ dossiers, sessions, intakes, databaseUrl: PG_URL, execute: true });
    assert.equal(second.ok, true);
    assert.equal(second.totalRows, 8);
    for (const base of second.bases) for (const table of base.tables) assert.equal(table.targetRows, table.rows);
  });
}
