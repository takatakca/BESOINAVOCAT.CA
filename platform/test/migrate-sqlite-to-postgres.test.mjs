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

// Source proche du cas réel du 9 décembre 2026 : pages de texte extrait de tailles très variables,
// insérées avec des identifiants non triés, dont certaines contiennent des caractères NUL.
const PAGES_DDL = `
  CREATE TABLE cases (id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, title TEXT NOT NULL) STRICT;
  CREATE TABLE document_pages (tenantId TEXT NOT NULL, caseId TEXT NOT NULL, documentId TEXT NOT NULL, ordinal INTEGER NOT NULL, text TEXT NOT NULL, PRIMARY KEY (tenantId, caseId, documentId, ordinal)) STRICT;
  CREATE TABLE audit_events (id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT, action TEXT NOT NULL, details TEXT NOT NULL) STRICT;
  CREATE TRIGGER IF NOT EXISTS immutable_audit_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_is_append_only'); END;
`;
const PAGE_COUNT = 600;
const NUL_EVERY = 25;      // une page sur 25 contient des NUL
const NUL_PER_PAGE = 3;
function pageRows() {
  let state = 20261209;
  const rows = [{ sql: 'INSERT INTO cases VALUES (?,?,?)', params: ['c1', 'tenant-a', 'Dossier synthétique'] }];
  for (let index = 0; index < PAGE_COUNT; index++) {
    state = (state * 1103515245 + 12345) % 2147483648;
    const length = 10 + (state % 1800);
    const documentId = `doc-${(index * 7919) % 10007}`;
    const text = index % NUL_EVERY === 0 ? `a\u0000b\u0000c\u0000${'x'.repeat(length)}` : 'x'.repeat(length);
    rows.push({ sql: 'INSERT INTO document_pages VALUES (?,?,?,?,?)', params: ['tenant-a', 'c1', documentId, index + 1, text] });
    rows.push({ sql: 'INSERT INTO audit_events VALUES (?,?,?,?,?)', params: [`e-${(index * 104729) % 1000003}-${index}`, 'tenant-a', 'c1', 'document.added', JSON.stringify({ n: index, pad: 'p'.repeat(length % 900) })] });
  }
  return rows;
}
async function pagesFixture(t) {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-migrate-pages-'));
  t.after(async () => { await rm(dir, { recursive: true, force: true }); });
  return {
    dossiers: buildSource(dir, 'platform.sqlite', PAGES_DDL, pageRows()),
    sessions: buildSource(dir, 'sessions.sqlite', SESSIONS_DDL, []),
    intakes: buildSource(dir, 'intake.sqlite', INTAKES_DDL, []),
  };
}
const NUL_PAGES = Math.ceil(PAGE_COUNT / NUL_EVERY);

test('dry run : les caractères NUL à retirer sont comptés par table et par colonne', async t => {
  const sources = await pagesFixture(t);
  const result = await migrate({ ...sources, databaseUrl: PG_URL || 'postgres://127.0.0.1:5432/ba_pg_test', execute: false });
  assert.equal(result.totalRows, 1 + PAGE_COUNT * 2);
  assert.equal(result.nulCharactersRemoved, NUL_PAGES * NUL_PER_PAGE);
  const pages = result.bases[0].tables.find(table => table.table === 'document_pages');
  assert.deepEqual(pages.nulRemoved, { text: { rows: NUL_PAGES, characters: NUL_PAGES * NUL_PER_PAGE } });
  assert.deepEqual(result.bases[0].tables.find(table => table.table === 'audit_events').nulRemoved, {});
  const text = summary(result);
  assert.match(text, new RegExp(`Caractères NUL retirés: ${NUL_PAGES * NUL_PER_PAGE}`, 'u'));
  assert.match(text, new RegExp(`NUL retirés dans document_pages\\.text: ${NUL_PAGES * NUL_PER_PAGE} caractère\\(s\\) sur ${NUL_PAGES} ligne\\(s\\)`, 'u'));
  // Le fichier source n'est jamais modifié : les NUL y sont toujours.
  const source = new DatabaseSync(sources.dossiers, { readOnly: true });
  try { assert.equal(source.prepare("SELECT COUNT(*) AS n FROM document_pages WHERE instr(text, char(0)) > 0").get().n, NUL_PAGES); }
  finally { source.close(); }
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

  test('copie réelle sur plusieurs pages : ordre d\'insertion gardé, NUL retirés, journal en ajout seul', async t => {
    const sources = await pagesFixture(t);
    const result = await migrate({ ...sources, databaseUrl: PG_URL, execute: true });
    assert.equal(result.ok, true);
    assert.equal(result.totalRows, 1 + PAGE_COUNT * 2);
    assert.equal(result.nulCharactersRemoved, NUL_PAGES * NUL_PER_PAGE);
    for (const base of result.bases) for (const table of base.tables) {
      assert.equal(table.targetRows, table.rows);
      assert.equal(table.targetSha256, table.sha256);
    }
    const source = new DatabaseSync(sources.dossiers, { readOnly: true });
    const db = createDatabase({ databaseUrl: PG_URL });
    try {
      // Même ordre que `ORDER BY rowid` dans SQLite, pour le journal (chaîne du sceau) et pour les pages.
      const sourceEvents = source.prepare('SELECT id FROM audit_events ORDER BY rowid').all().map(r => r.id);
      const targetEvents = (await db.prepare('SELECT id FROM audit_events WHERE tenantId=? AND caseId=? ORDER BY rowid').all('tenant-a', 'c1')).map(r => r.id);
      assert.deepEqual(targetEvents, sourceEvents);
      const sourcePages = source.prepare('SELECT ordinal FROM document_pages ORDER BY rowid').all().map(r => r.ordinal);
      const targetPages = (await db.prepare('SELECT ordinal FROM document_pages ORDER BY rowid').all()).map(r => r.ordinal);
      assert.deepEqual(targetPages, sourcePages);
      // Le texte copié est celui de la source moins les NUL, rien d'autre.
      const sourceText = source.prepare('SELECT text FROM document_pages WHERE ordinal=1').get().text;
      const targetText = (await db.prepare('SELECT text FROM document_pages WHERE ordinal=?').get(1)).text;
      assert.equal(sourceText.split('\u0000').length - 1, NUL_PER_PAGE);
      assert.equal(targetText, sourceText.replaceAll('\u0000', ''));
      // Un événement ajouté après la copie se place en dernier (la séquence d'ordre est recalée).
      await db.prepare('INSERT INTO audit_events VALUES (?,?,?,?,?)').run('e-apres-copie', 'tenant-a', 'c1', 'audit.sealed', '{}');
      const last = await db.prepare('SELECT id FROM audit_events ORDER BY rowid DESC LIMIT 1').get();
      assert.equal(last.id, 'e-apres-copie');
      assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM audit_events').get()).n, PAGE_COUNT + 1);
      // Le déclencheur d'ajout seul est actif.
      await assert.rejects(db.prepare("UPDATE audit_events SET action='x' WHERE id='e-apres-copie'").run());
    } finally { source.close(); await db.close(); }
    // Rejouable : une seconde passe redonne exactement les mêmes sommes.
    const second = await migrate({ ...sources, databaseUrl: PG_URL, execute: true });
    assert.equal(second.ok, true);
    for (const [index, base] of second.bases.entries()) for (const [position, table] of base.tables.entries()) {
      assert.equal(table.targetSha256, result.bases[index].tables[position].targetSha256);
    }
  });
}
