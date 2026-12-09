// Scénarios de l'adaptateur (traduction SQLite -> PostgreSQL, casse des clés, transactions)
// sur les deux moteurs. SQLite toujours ; PostgreSQL seulement quand BA_PG_TEST_URL est posée.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase, ORDER_COLUMN, stripNul, translateQuery, translateScript } from '../lib/db.mjs';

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

// --- Ordre d'insertion et caractère NUL (constats de la bascule du 9 décembre 2026) ---

// Générateur déterministe : mêmes tailles de lignes à chaque passe.
function sizes(count, seed = 20261209) {
  let state = seed;
  return Array.from({ length: count }, () => { state = (state * 1103515245 + 12345) % 2147483648; return 10 + (state % 1800); });
}

test('traduction : rowid vise la colonne d\'ordre explicite, jamais ctid', () => {
  const { sql } = translateQuery('SELECT id FROM audit_events WHERE tenantId=? ORDER BY rowid');
  assert.match(sql, new RegExp(`ORDER BY ${ORDER_COLUMN}$`, 'u'));
  assert.doesNotMatch(sql, /ctid/u);
  const ddl = translateScript('CREATE TABLE IF NOT EXISTS t_a (id TEXT PRIMARY KEY, v TEXT NOT NULL) STRICT; CREATE INDEX IF NOT EXISTS t_a_v ON t_a(v);');
  assert.equal(ddl.length, 3);
  assert.match(ddl[0], /^CREATE TABLE IF NOT EXISTS t_a/u);
  assert.equal(ddl[1], `ALTER TABLE t_a ADD COLUMN IF NOT EXISTS ${ORDER_COLUMN} BIGINT GENERATED BY DEFAULT AS IDENTITY`);
  assert.match(ddl[2], /^CREATE INDEX/u);
  // INTEGER (64 bits dans SQLite) devient BIGINT, y compris la clé AUTOINCREMENT.
  const wide = translateScript('CREATE TABLE t_b (seq INTEGER PRIMARY KEY AUTOINCREMENT, at INTEGER NOT NULL, n integer) STRICT;')[0];
  assert.doesNotMatch(wide, /\bINTEGER\b/iu);
  assert.match(wide, /seq BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY, at BIGINT NOT NULL, n BIGINT/u);
  // PRAGMA table_info de repli ne montre pas la colonne d'ordre.
  assert.match(translateQuery('PRAGMA table_info(t_a)').sql, new RegExp(`column_name <> '${ORDER_COLUMN}'`, 'u'));
});

test('stripNul : retire U+0000 du texte et laisse le reste tel quel', () => {
  assert.equal(stripNul('a\u0000b\u0000'), 'ab');
  assert.equal(stripNul('été — sans NUL'), 'été — sans NUL');
  assert.equal(stripNul(''), '');
  assert.equal(stripNul(null), null);
  assert.equal(stripNul(42), 42);
  const bytes = Buffer.from([0, 1, 0]);
  assert.equal(stripNul(bytes), bytes);
});

for (const { name, make } of engines()) {
  test(`adaptateur (${name}) : ORDER BY rowid rend l'ordre d'insertion sur une table de plusieurs pages`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_order');
    await db.exec('CREATE TABLE IF NOT EXISTS t_order (id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, body TEXT NOT NULL) STRICT;');
    // 700 lignes de 10 à 1 809 caractères : plusieurs dizaines de pages PostgreSQL, et des lignes
    // courtes insérées après des longues (le cas où `ctid` cesse de suivre l'insertion).
    const lengths = sizes(700);
    const insert = db.prepare('INSERT INTO t_order VALUES (?,?,?)');
    const expected = [];
    for (const [index, length] of lengths.entries()) {
      // Identifiants volontairement non triés : l'ordre ne peut pas venir de la clé primaire.
      const id = `d${(index * 7919) % 10007}-${index}`;
      expected.push(id);
      await insert.run(id, 'tenant-a', 'x'.repeat(length));
    }
    const ordered = await db.prepare('SELECT id FROM t_order WHERE tenantId=? ORDER BY rowid').all('tenant-a');
    assert.deepEqual(ordered.map(r => r.id), expected);
    // Départage par rowid après une autre clé (cas telephony_events, notification_log).
    const tied = await db.prepare('SELECT id FROM t_order ORDER BY tenantId, rowid DESC LIMIT 3').all();
    assert.deepEqual(tied.map(r => r.id), expected.slice(-3).reverse());
    // `SELECT *` ne montre jamais la colonne d'ordre ; les clés gardent leur casse d'origine.
    const star = await db.prepare('SELECT * FROM t_order ORDER BY rowid LIMIT 1').get();
    assert.deepEqual(Object.keys(star).sort(), ['body', 'id', 'tenantId']);
    // `rowid` demandé explicitement revient sous ce nom, croissant.
    const explicit = await db.prepare('SELECT rowid, id FROM t_order ORDER BY rowid LIMIT 2').all();
    assert.equal(typeof explicit[0].rowid, 'number');
    assert.ok(explicit[0].rowid < explicit[1].rowid);
    assert.equal(explicit[0].id, expected[0]);
    // Purge par ancienneté (cas csp_reports, login_devices) : les deux plus anciennes partent.
    await db.prepare('DELETE FROM t_order WHERE rowid IN (SELECT rowid FROM t_order ORDER BY rowid ASC LIMIT ?)').run(2);
    const after = await db.prepare('SELECT id FROM t_order ORDER BY rowid LIMIT 1').get();
    assert.equal(after.id, expected[2]);
    // Une ligne ajoutée après des suppressions reste la dernière.
    await insert.run('last', 'tenant-a', 'y');
    const last = await db.prepare('SELECT id FROM t_order ORDER BY rowid DESC LIMIT 1').get();
    assert.equal(last.id, 'last');
    await db.exec('DROP TABLE IF EXISTS t_order');
    await db.close();
  });

  test(`adaptateur (${name}) : une table créée avant le correctif reçoit la colonne d'ordre sans perdre ses lignes`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_legacy');
    if (name === 'postgres') {
      // Table créée hors adaptateur, donc sans colonne d'ordre, comme avant le correctif.
      await db.pool.query('CREATE TABLE t_legacy (id TEXT PRIMARY KEY, v TEXT NOT NULL)');
      await db.pool.query("INSERT INTO t_legacy VALUES ('a','1'),('b','2')");
    }
    await db.exec('CREATE TABLE IF NOT EXISTS t_legacy (id TEXT PRIMARY KEY, v TEXT NOT NULL) STRICT;');
    if (name !== 'postgres') {
      await db.prepare('INSERT INTO t_legacy VALUES (?,?)').run('a', '1');
      await db.prepare('INSERT INTO t_legacy VALUES (?,?)').run('b', '2');
    }
    // Rejouer le DDL (redémarrage du portail) ne change rien.
    await db.exec('CREATE TABLE IF NOT EXISTS t_legacy (id TEXT PRIMARY KEY, v TEXT NOT NULL) STRICT;');
    await db.prepare('INSERT INTO t_legacy VALUES (?,?)').run('c', '3');
    const rows = await db.prepare('SELECT * FROM t_legacy ORDER BY rowid').all();
    assert.equal(rows.length, 3);
    assert.equal(rows.at(-1).id, 'c');
    assert.deepEqual(Object.keys(rows[0]).sort(), ['id', 'v']);
    await db.exec('DROP TABLE IF EXISTS t_legacy');
    await db.close();
  });

  test(`adaptateur (${name}) : un entier de 64 bits (horodatage en millisecondes) s'écrit, se relit et s'additionne en nombre`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_big');
    await db.exec('CREATE TABLE IF NOT EXISTS t_big (id TEXT PRIMARY KEY, expiresAt INTEGER NOT NULL, bytes INTEGER NOT NULL DEFAULT 0, flag INTEGER NOT NULL CHECK(flag IN (0,1))) STRICT;');
    // 1796025283128 : valeur réelle qui a arrêté la copie (au-delà de 2^31).
    await db.prepare('INSERT INTO t_big VALUES (?,?,?,?)').run('a', 1796025283128, 5000000000, 1);
    await db.prepare('INSERT INTO t_big VALUES (?,?,?,?)').run('b', 1796025283129, 7, 0);
    const row = await db.prepare('SELECT expiresAt, bytes, flag FROM t_big WHERE id=?').get('a');
    assert.deepEqual({ ...row }, { expiresAt: 1796025283128, bytes: 5000000000, flag: 1 });
    const totals = await db.prepare('SELECT SUM(bytes) AS total, MAX(expiresAt) AS latest, COUNT(*) AS n FROM t_big').get();
    assert.deepEqual({ ...totals }, { total: 5000000007, latest: 1796025283129, n: 2 });
    assert.equal((await db.prepare('SELECT id FROM t_big WHERE expiresAt > ? ORDER BY expiresAt').all(1796025283128)).length, 1);
    await db.exec('DROP TABLE IF EXISTS t_big');
    await db.close();
  });

  test(`adaptateur (${name}) : un texte débarrassé de ses NUL s'écrit et se relit à l'identique`, async () => {
    const db = make();
    await db.exec('DROP TABLE IF EXISTS t_nul');
    await db.exec('CREATE TABLE IF NOT EXISTS t_nul (id TEXT PRIMARY KEY, body TEXT NOT NULL) STRICT;');
    const raw = 'Page 1\u0000 : texte extrait\u0000\u0000 d\'une pièce';
    await db.prepare('INSERT INTO t_nul VALUES (?,?)').run('p1', stripNul(raw));
    assert.equal((await db.prepare('SELECT body FROM t_nul WHERE id=?').get('p1')).body, 'Page 1 : texte extrait d\'une pièce');
    // PostgreSQL refuse le texte brut : c'est ce refus qui a arrêté la copie du 9 décembre.
    if (name === 'postgres') await assert.rejects(db.prepare('INSERT INTO t_nul VALUES (?,?)').run('p2', raw), /0x00|invalid byte sequence/u);
    await db.exec('DROP TABLE IF EXISTS t_nul');
    await db.close();
  });
}
