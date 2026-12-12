import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';
import { createIntake } from '../lib/intake.mjs';
import { parseArgs, purgeIntakes, summary, USAGE } from '../tools/purge-intakes.mjs';

const WP = 'https://www.example.test';
const REVIEWER = { subject: 'synthetic-reviewer', tenantId: 'synthetic-tenant', product: 'besoinavocat', active: true };
const DAY = 86_400_000;
const T0 = Date.UTC(2026, 10, 1);
const contact = () => ({ name: 'Personne Synthétique', email: `synthetic-${randomUUID().slice(0, 8)}@example.test`, role: 'client', language: 'fr',
  domain: 'family', region: 'montreal', consent: true, consentVersion: '2026-10-26.1', website: '' });

function setup(t) {
  const dir = mkdtempSync(join(tmpdir(), 'ba-purge-'));
  const file = join(dir, 'intake.sqlite');
  let clock = T0;
  const intake = createIntake({ config: { origins: [WP], dbPath: file, requestEnabled: false, reviewers: [REVIEWER.subject] }, now: () => clock });
  t.after(async () => { await intake.clear(); rmSync(dir, { recursive: true, force: true }); });
  assert.equal(intake.configured, true);
  const submit = async () => (await intake.receive(contact(), randomUUID(), WP)).reference;
  const status = async (reference, value, at) => { clock = at; await intake.reviewStatus(REVIEWER, reference, { status: value }); };
  const count = async (sql) => { const db = new DatabaseSync(file, { readOnly: true }); try { return (await db.prepare(sql).get()).n; } finally { await db.close(); } };
  return { dir, file, intake, submit, status, count, set clock(value) { clock = value; } };
}

test('arguments: database and a whole number of days are required', () => {
  assert.deepEqual(parseArgs(['--database', '/x/intake.sqlite', '--older-than-days', '90']), { dbPath: '/x/intake.sqlite', days: 90, execute: false });
  assert.equal(parseArgs(['--database', '/x', '--older-than-days', '1', '--execute']).execute, true);
  assert.deepEqual(parseArgs(['--help']), { help: true });
  for (const args of [[], ['--database', '/x'], ['--database', '/x', '--older-than-days', '0'], ['--database', '/x', '--older-than-days', '3651'],
    ['--database', '/x', '--older-than-days', 'abc'], ['--database', '/x', '--older-than-days', '90', '--execute', '--execute'], ['--database', '/x', '--database', '/y', '--older-than-days', '9'],
    ['--database', '--older-than-days', '9'], ['--database', '/x', '--older-than-days', '9', '--force']]) assert.throws(() => parseArgs(args), args.join(' '));
  assert.match(USAGE, /--older-than-days/);
});

test('PostgreSQL : choix explicite par environnement, aucun secret dans les erreurs', async () => {
  const env = { DATABASE_URL: 'postgresql://example.invalid/portal' };
  const args = ['--postgres', '--older-than-days', '30'];
  assert.deepEqual(parseArgs(args, env), { databaseUrl: env.DATABASE_URL, days: 30, execute: false });
  assert.throws(() => parseArgs(args, {}), /DATABASE_URL/u);
  assert.throws(() => parseArgs(args.slice(1), env), /required/u);
  for (const extra of [['--postgres'], ['--database-url', env.DATABASE_URL], ['--database', '/unused']]) {
    assert.throws(() => parseArgs([...args, ...extra], env));
  }
  assert.throws(() => parseArgs([env.DATABASE_URL], env), { message: 'Unknown argument' });
  await assert.rejects(purgeIntakes({ databaseUrl: env.DATABASE_URL, days: 0 }), /period/u);
  await assert.rejects(purgeIntakes({ databaseUrl: env.DATABASE_URL, dbPath: '/unused', days: 30 }), /one database/u);
});

test('only closed or spam requests older than the period go, with their notes and assignments; the dry run changes nothing', async t => {
  const f = setup(t);
  const [old, spam, recent, open, reopened] = [await f.submit(), await f.submit(), await f.submit(), await f.submit(), await f.submit()];
  await f.status(old, 'closed', T0 + DAY); await f.intake.reviewNote(REVIEWER, old, { body: 'Note fictive à effacer.' });
  await f.intake.reviewAssign(REVIEWER, old, { assignee: REVIEWER.subject });
  await f.status(spam, 'spam', T0 + 2 * DAY);
  await f.status(recent, 'closed', T0 + 80 * DAY);
  await f.status(open, 'contacted', T0 + DAY);
  await f.status(reopened, 'closed', T0 + DAY); await f.status(reopened, 'in_review', T0 + 3 * DAY);
  const now = T0 + 100 * DAY;
  const dry = await purgeIntakes({ dbPath: f.file, days: 90, now });
  assert.deepEqual({ ...dry, oldestStatusAt: undefined }, { mode: 'dry-run', olderThanDays: 90, requests: 5, candidates: 2, byStatus: { closed: 1, spam: 1 }, purged: 0, notes: 0, assignments: 0, oldestStatusAt: undefined });
  assert.equal(dry.oldestStatusAt, new Date(T0 + DAY).toISOString());
  assert.equal(await f.count('SELECT COUNT(*) AS n FROM ba_intakes'), 5);
  assert.match(summary(dry), /Nothing changed/);
  const done = await purgeIntakes({ dbPath: f.file, days: 90, execute: true, now });
  assert.equal(done.purged, 2); assert.equal(done.notes, 3, 'the note plus the status traces of both requests'); assert.equal(done.assignments, 1);
  assert.match(summary(done), /Purged: 2 requests, 3 notes, 1 assignment rows/);
  assert.equal(await f.count('SELECT COUNT(*) AS n FROM ba_intakes'), 3);
  assert.equal(await f.count(`SELECT COUNT(*) AS n FROM ba_intake_notes WHERE reference IN ('${old}','${spam}')`), 0);
  assert.equal(await f.count(`SELECT COUNT(*) AS n FROM ba_intake_access WHERE action LIKE 'purge:%' AND subject='tool:purge-intakes'`), 2);
  assert.equal(await f.count(`SELECT COUNT(*) AS n FROM ba_intake_access WHERE action='purge:spam:90d' AND reference='${spam}'`), 1);
  // The portal still works on what is left, and the append-only guards are back.
  assert.deepEqual((await f.intake.reviewList(REVIEWER, {})).requests.map(row => row.reference).sort(), [open, recent, reopened].sort());
  assert.equal((await f.intake.reviewRead(REVIEWER, reopened)).request.status, 'in_review');
  await f.intake.reviewAssign(REVIEWER, open, { assignee: REVIEWER.subject }); // a surviving row, so the row-level guard has something to fire on
  const db = new DatabaseSync(f.file);
  try {
    assert.equal((await db.prepare("SELECT COUNT(*) AS n FROM sqlite_master WHERE type='trigger'").get()).n, 6);
    assert.throws(() => db.prepare('DELETE FROM ba_intake_notes').run());
    assert.throws(() => db.prepare('DELETE FROM ba_intake_assignments').run());
  } finally { await db.close(); }
  assert.equal((await purgeIntakes({ dbPath: f.file, days: 90, execute: true, now })).purged, 0, 'a second run finds nothing');
  // Later, the recently closed request ages past the period.
  assert.equal((await purgeIntakes({ dbPath: f.file, days: 90, execute: true, now: T0 + 171 * DAY })).purged, 1);
  assert.equal(await f.count('SELECT COUNT(*) AS n FROM ba_intakes'), 2);
});

test('a request whose status changed between the selection and the purge is kept', async t => {
  const f = setup(t);
  const reference = await f.submit();
  await f.status(reference, 'closed', T0 + DAY);
  // Simulate the reopening by rewriting the review row before the purge re-checks it inside its transaction.
  const db = new DatabaseSync(f.file);
  await db.prepare("UPDATE ba_intake_reviews SET status='in_review', updatedAt=? WHERE reference=?").run(new Date(T0 + 95 * DAY).toISOString(), reference);
  await db.close();
  assert.equal((await purgeIntakes({ dbPath: f.file, days: 90, execute: true, now: T0 + 100 * DAY })).purged, 0);
  assert.equal(await f.count('SELECT COUNT(*) AS n FROM ba_intakes'), 1);
});

test('a database of another application, a foreign table or a missing file is refused', async t => {
  const f = setup(t);
  const other = join(f.dir, 'other.sqlite');
  const db = new DatabaseSync(other);
  await db.exec('PRAGMA application_id=1; CREATE TABLE ba_intakes(reference TEXT PRIMARY KEY); CREATE TABLE ba_intake_reviews(reference TEXT PRIMARY KEY)');
  await db.close();
  await assert.rejects(purgeIntakes({ dbPath: other, days: 30 }), /Not an intake database/);
  const extra = new DatabaseSync(f.file);
  extra.exec('CREATE TABLE stranger(id TEXT)');
  extra.close();
  await assert.rejects(purgeIntakes({ dbPath: f.file, days: 30 }), /Unsupported intake schema/);
  await assert.rejects(purgeIntakes({ dbPath: join(f.dir, 'absent.sqlite'), days: 30 }));
  writeFileSync(join(f.dir, 'text.sqlite'), 'pas une base');
  await assert.rejects(purgeIntakes({ dbPath: join(f.dir, 'text.sqlite'), days: 30 }));
});

// PostgreSQL réel (BA_PG_TEST_URL), le moteur de production depuis la bascule du 10 décembre 2026.
// Deux constats du 11 décembre, mesurés sur PostgreSQL :
// 1. l'outil lisait `updatedat` au lieu de `updatedAt` : la date la plus ancienne sortait vide (corrigé);
// 2. avec --execute, l'outil se bloquait sans fin et laissait les déclencheurs « ajout seul » retirés.
//    La purge est donc FERMÉE sur PostgreSQL en attendant sa réécriture; l'essai à blanc fonctionne.
const PG_URL = process.env.BA_PG_TEST_URL || null;

test('sans BA_PG_TEST_URL, la purge des demandes sur PostgreSQL n\'est pas vérifiée ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

test('la purge sur PostgreSQL est refusée avant toute connexion; l\'essai à blanc n\'est pas concerné', async () => {
  await assert.rejects(purgeIntakes({ databaseUrl: 'postgres://synthetic:SYNTHETIC@127.0.0.1:1/portal', days: 90, execute: true }), /not available on PostgreSQL yet/u);
});

if (PG_URL) {
  test('PostgreSQL : l\'essai à blanc rend la même sélection que sur SQLite, avec la date du plus ancien statut; --execute est refusé sans rien changer', async t => {
    const { default: pg } = await import('pg');
    const name = `ba_pg_purge_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    const databaseUrl = url.href;
    const client = new pg.Client({ connectionString: databaseUrl });
    await client.connect();
    t.after(async () => { await client.end(); await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); await admin.end(); });
    const count = async sql => Number((await client.query(sql)).rows[0].n);
    let clock = T0;
    const intake = createIntake({ config: { origins: [WP], dbPath: null, databaseUrl, requestEnabled: false, reviewers: [REVIEWER.subject] }, now: () => clock });
    let old, spam, recent, open, reopened;
    // Le magasin du portail est fermé avant l'outil, et avant la suppression de la base jetable.
    try {
      assert.equal(intake.configured, true);
      const submit = async () => (await intake.receive(contact(), randomUUID(), WP)).reference;
      const status = async (reference, value, at) => { clock = at; await intake.reviewStatus(REVIEWER, reference, { status: value }); };
      [old, spam, recent, open, reopened] = [await submit(), await submit(), await submit(), await submit(), await submit()];
      await status(old, 'closed', T0 + DAY); await intake.reviewNote(REVIEWER, old, { body: 'Note fictive.' });
      await status(spam, 'spam', T0 + 2 * DAY);
      await status(recent, 'closed', T0 + 80 * DAY);
      await status(open, 'contacted', T0 + DAY);
      await status(reopened, 'closed', T0 + DAY); await status(reopened, 'in_review', T0 + 3 * DAY);
    } finally { await intake.clear(); }
    const now = T0 + 100 * DAY;
    const dry = await purgeIntakes({ databaseUrl, days: 90, now });
    assert.deepEqual(dry, { mode: 'dry-run', olderThanDays: 90, requests: 5, candidates: 2, byStatus: { closed: 1, spam: 1 },
      oldestStatusAt: new Date(T0 + DAY).toISOString(), purged: 0, notes: 0, assignments: 0 });
    assert.match(summary(dry), /Oldest status date among them: /u);
    assert.doesNotMatch(summary(dry), /--execute/u);
    const run = (...args) => spawnSync(process.execPath, [fileURLToPath(new URL('../tools/purge-intakes.mjs', import.meta.url)),
      '--postgres', '--older-than-days', '90', ...args], { encoding: 'utf8', env: { DATABASE_URL: databaseUrl } });
    const simulated = run();
    assert.equal(simulated.status, 0, simulated.stderr);
    assert.match(simulated.stdout, /Requests in the database: 5/u);
    assert.doesNotMatch(simulated.stdout, /--execute/u);
    const refused = run('--execute');
    assert.equal(refused.status, 1);
    assert.match(refused.stderr, /dry-run only/u);
    for (const result of [simulated, refused]) {
      for (const value of [databaseUrl, old, spam]) assert.equal((result.stdout + result.stderr).includes(value), false);
    }
    const notesBefore = await count('SELECT COUNT(*) AS n FROM ba_intake_notes');
    await assert.rejects(purgeIntakes({ databaseUrl, days: 90, execute: true, now }), /not available on PostgreSQL yet/u);
    assert.equal(await count('SELECT COUNT(*) AS n FROM ba_intakes'), 5);
    assert.equal(await count('SELECT COUNT(*) AS n FROM ba_intake_notes'), notesBefore);
    // Les notes restent en ajout seul : le déclencheur est toujours là.
    await assert.rejects(client.query(`DELETE FROM ba_intake_notes WHERE reference='${old}'`));
    assert.equal(await count('SELECT COUNT(*) AS n FROM ba_intake_notes'), notesBefore);
  });
}
