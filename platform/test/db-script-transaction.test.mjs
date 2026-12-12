import test from 'node:test';
import assert from 'node:assert/strict';
import { createDatabase } from '../lib/db.mjs';

const url = process.env.BA_PG_TEST_URL;
const motors = ['sqlite', ...(url ? ['postgres'] : [])];
for (const engine of motors) {
  const connect = t => {
    const db = createDatabase(engine === 'postgres' ? { databaseUrl: url } : { dbPath: ':memory:' });
    t.after(() => db.close());
    return db;
  };

  test(`exec (${engine}) : une interruption rétablit les données et le déclencheur d’ajout seul`, async t => {
    const db = connect(t);
    await db.exec(`DROP TABLE IF EXISTS t_exec_guard;
      CREATE TABLE t_exec_guard (id TEXT PRIMARY KEY, note TEXT NOT NULL) STRICT;
      CREATE TRIGGER t_exec_protect BEFORE DELETE ON t_exec_guard BEGIN SELECT RAISE(ABORT,'exec_append_only'); END;
      INSERT INTO t_exec_guard VALUES ('a','test');`);
    await assert.rejects(db.transaction(async () => {
      await db.exec('DROP TRIGGER t_exec_protect' + (engine === 'postgres' ? ' ON t_exec_guard' : ''));
      await db.exec("DELETE FROM t_exec_guard WHERE id='a'");
      assert.equal((await db.get('SELECT COUNT(*) AS n FROM t_exec_guard')).n, 0);
      throw new Error('interruption simulée');
    }), /interruption simulée/u);
    assert.equal((await db.get('SELECT COUNT(*) AS n FROM t_exec_guard')).n, 1);
    await assert.rejects(db.run('DELETE FROM t_exec_guard'), /exec_append_only/u);
    await db.exec('DROP TABLE t_exec_guard');
    if (engine === 'postgres') await db.exec('DROP FUNCTION t_exec_protect_guard()');
  });

  test(`exec (${engine}) : une création annulée ne laisse aucune colonne, une création validée conserve sa casse`, async t => {
    const db = connect(t);
    await db.exec('DROP TABLE IF EXISTS t_exec_schema');
    const create = async () => {
      await db.exec(`CREATE TABLE t_exec_schema (id TEXT PRIMARY KEY, createdAt TEXT NOT NULL) STRICT;
        INSERT INTO t_exec_schema VALUES ('a','test');`);
      assert.equal((await db.get('SELECT * FROM t_exec_schema')).createdAt, 'test');
      assert.ok((await db.all('PRAGMA table_info(t_exec_schema)')).some(c => c.name === 'createdAt'));
    };
    await assert.rejects(db.transaction(async () => {
      await create();
      throw new Error('interruption simulée');
    }), /interruption simulée/u);
    assert.deepEqual(await db.all('PRAGMA table_info(t_exec_schema)'), []);
    await db.transaction(create);
    assert.equal((await db.get('SELECT * FROM t_exec_schema')).createdAt, 'test');
    await db.exec('DROP TABLE t_exec_schema');
  });
}

if (url) test('PostgreSQL : deux transactions concurrentes, sans emprunter de connexion supplémentaire', async t => {
  const db = createDatabase({ databaseUrl: url });
  t.after(() => db.close());
  // Une connexion par transaction. Un appel indirect au pool échouerait au lieu de bloquer la suite.
  db.pool.options.max = 2;
  db.pool.options.connectionTimeoutMillis = 3000;
  await db.exec('DROP TABLE IF EXISTS t_exec_concurrent; CREATE TABLE t_exec_concurrent (id TEXT PRIMARY KEY, tenantId TEXT NOT NULL) STRICT;');
  let ready = 0, release;
  const both = new Promise(resolve => { release = resolve; });
  const write = id => db.transaction(async () => {
    if (++ready === 2) release();
    await both;
    await db.exec(`INSERT INTO t_exec_concurrent VALUES ('${id}', 'test')`);
    assert.equal((await db.get('SELECT * FROM t_exec_concurrent WHERE id=?', id)).tenantId, 'test');
    if (id === 'b') throw new Error('seconde annulée');
  });
  const [one, two] = await Promise.allSettled([write('a'), write('b')]);
  assert.equal(one.status, 'fulfilled');
  assert.match(two.reason?.message, /seconde annulée/u);
  assert.deepEqual(await db.all('SELECT id FROM t_exec_concurrent'), [{ id: 'a' }]);
  await db.exec('DROP TABLE t_exec_concurrent');
});

if (url) test('PostgreSQL : une erreur SQL interceptée ne valide ni le schéma ni la transaction', async t => {
  const db = createDatabase({ databaseUrl: url });
  t.after(() => db.close());
  await db.exec('DROP TABLE IF EXISTS t_exec_aborted');
  await assert.rejects(db.transaction(async () => {
    await db.exec('CREATE TABLE t_exec_aborted (id TEXT PRIMARY KEY, createdAt TEXT) STRICT');
    await assert.rejects(db.exec('SELECT 1 / 0'), { code: '22012' });
  }), /rolled back/u);
  assert.deepEqual(await db.all('PRAGMA table_info(t_exec_aborted)'), []);
  assert.equal((await db.get('SELECT 1 AS n')).n, 1);
});

if (url) test('PostgreSQL : la connexion rendue au pool est inaccessible depuis un rappel tardif', async t => {
  const db = createDatabase({ databaseUrl: url });
  t.after(() => db.close());
  let release, delayed;
  const trigger = new Promise(resolve => { release = resolve; });
  await db.transaction(async () => {
    delayed = trigger.then(() => db.exec('SELECT 1'));
  });
  release();
  await assert.rejects(delayed, /transaction already closed/u);
});
