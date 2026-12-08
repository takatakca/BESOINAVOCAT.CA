// Scénarios de l'adaptateur (traduction SQLite -> PostgreSQL, casse des clés, transactions)
// sur les deux moteurs. SQLite toujours ; PostgreSQL seulement quand BA_PG_TEST_URL est posée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../lib/db.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;

function engines() {
  const list = [{ name: 'sqlite', make: () => createDatabase({ dbPath: ':memory:' }) }];
  if (PG_URL) list.push({ name: 'postgres', make: () => createDatabase({ databaseUrl: PG_URL }) });
  return list;
}

for (const { name, make } of engines()) {
  test(`adaptateur (${name}) : traduction, casse des clés, compteurs et déclencheurs`, async () => {
    const db = make();
    for (const t of ['t_mixed', 't_guards']) await db.exec(`DROP TABLE IF EXISTS ${t}`);
    await db.exec(`
      CREATE TABLE IF NOT EXISTS t_mixed (
        id INTEGER PRIMARY KEY AUTOINCREMENT, tenantId TEXT NOT NULL, barVerified INTEGER NOT NULL DEFAULT 0,
        payload BLOB, createdAt TEXT NOT NULL
      ) STRICT;
      CREATE TABLE IF NOT EXISTS t_guards (id TEXT PRIMARY KEY, v TEXT NOT NULL) STRICT;
      CREATE TRIGGER IF NOT EXISTS t_guards_no_update BEFORE UPDATE ON t_guards BEGIN SELECT RAISE(ABORT,'t_guards_are_append_only'); END;
    `);
    await db.prepare('INSERT INTO t_mixed (tenantId, barVerified, payload, createdAt) VALUES (?,?,?,?)').run('tenant-a', 1, Buffer.from([1, 2, 3]), '2026-12-07T00:00:00.000Z');
    await db.prepare('INSERT INTO t_mixed (tenantId, barVerified, createdAt) VALUES (?,?,?)').run('tenant-a', 0, '2026-12-07T00:00:00.000Z');
    await db.prepare('INSERT INTO t_mixed (tenantId, barVerified, createdAt) VALUES (?,?,?)').run('tenant-b', 1, '2026-12-07T00:00:00.000Z');
    // `INSERT OR IGNORE` sur une clé existante ne fait rien ; la casse camelCase survit.
    await db.prepare('INSERT OR IGNORE INTO t_guards VALUES (?,?)').run('g1', 'x');
    await db.prepare('INSERT OR IGNORE INTO t_guards VALUES (?,?)').run('g1', 'y');
    const rows = await db.prepare('SELECT id, tenantId, barVerified, payload FROM t_mixed ORDER BY rowid').all();
    assert.equal(rows.length, 3);
    assert.equal(rows[0].tenantId, 'tenant-a');
    assert.equal(typeof rows[0].barVerified, 'number');
    assert.ok(Buffer.isBuffer(rows[0].payload) || rows[0].payload instanceof Uint8Array);
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM t_mixed WHERE tenantId=?').get('tenant-a')).n, 2);
    assert.equal(typeof (await db.prepare('SELECT COUNT(*) AS n FROM t_mixed').get()).n, 'number');
    assert.equal((await db.prepare('SELECT * FROM t_guards').all()).length, 1);
    // Le déclencheur bloque la mise à jour (append-only).
    await assert.rejects(db.prepare('UPDATE t_guards SET v=? WHERE id=?').run('z', 'g1'));
    // `rowid` ordonne comme l'insertion ; `LIMIT -1` ne casse rien.
    const limited = await db.prepare('SELECT id FROM t_mixed ORDER BY rowid LIMIT -1').all();
    assert.deepEqual(limited.map(r => r.id), [1, 2, 3]);
    // PRAGMA table_info rend les colonnes dans leur casse d'origine.
    const cols = await db.prepare('PRAGMA table_info(t_mixed)').all();
    assert.ok(cols.some(c => c.name === 'tenantId'));
    await db.close();
  });

  test(`adaptateur (${name}) : transaction valide, annule sur erreur, imbriquée rejetée`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_tx');
    await db.exec('CREATE TABLE IF NOT EXISTS t_tx (id TEXT PRIMARY KEY, v INTEGER NOT NULL) STRICT;');
    await db.transaction(async () => {
      await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('a', 1);
      await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('b', 2);
    });
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM t_tx').get()).n, 2);
    await assert.rejects(db.transaction(async () => {
      await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('c', 3);
      throw new Error('boom');
    }));
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM t_tx').get()).n, 2);
    // Une transaction appelée depuis le callback d'une transaction ouverte échoue (comme avant).
    await assert.rejects(db.transaction(async () => {
      await db.transaction(async () => { await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('d', 4); });
    }), /within a transaction/);
    // Deux transactions appelées de l'extérieur se sérialisent (pas de BEGIN imbriqué).
    await Promise.all([
      db.transaction(async () => { await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('e', 5); }),
      db.transaction(async () => { await db.prepare('INSERT INTO t_tx VALUES (?,?)').run('f', 6); }),
    ]);
    assert.equal((await db.prepare('SELECT COUNT(*) AS n FROM t_tx').get()).n, 4);
    await db.close();
  });

  test(`adaptateur (${name}) : placeholders numérotés et alias AS`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_alias');
    await db.exec('CREATE TABLE IF NOT EXISTS t_alias (tenantId TEXT NOT NULL, n INTEGER NOT NULL) STRICT;');
    await db.prepare('INSERT INTO t_alias VALUES (?2, ?1)').run(7, 'tenant-a');
    const row = await db.prepare('SELECT tenantId AS tenant, n AS total FROM t_alias').get();
    assert.equal(row.tenant, 'tenant-a');
    assert.equal(row.total, 7);
    await db.close();
  });
}
