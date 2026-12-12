// Demande publique (/api/intake) et rapports de blocage du navigateur (/api/csp-report) sur PostgreSQL.
//
// Constat du 11 décembre 2026, mesuré sur un vrai serveur du portail branché sur PostgreSQL, avec le code
// alors en production : POST /api/intake répondait 503 « Le formulaire est temporairement indisponible »
// avant même de lire la demande, et POST /api/csp-report répondait 500. Cause : les compteurs écrits
// `ON CONFLICT … DO UPDATE SET count=count+1` sont refusés par PostgreSQL (42702, référence ambiguë).
// La santé du portail annonçait pourtant `intakeConfigured: true`. Aucun test n'exerçait ces chemins
// sur PostgreSQL. Ici : les deux moteurs pour les rapports de blocage, puis PostgreSQL réel
// (BA_PG_TEST_URL) pour la demande publique, au niveau du magasin et au niveau du serveur entier.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createCspReports } from '../lib/csp-reports.mjs';
import { createDatabase } from '../lib/db.mjs';
import { createIntake } from '../lib/intake.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;
const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));
const ORIGIN = 'https://portal.example.test';
const REVIEWER = { subject: 'synthetic-reviewer', tenantId: 'synthetic-tenant', product: 'besoinavocat', active: true };
const contact = (email = `synthetic-${randomUUID().slice(0, 8)}@example.test`) => ({ name: 'Personne Synthétique', email, role: 'client', language: 'fr',
  domain: 'family', region: 'montreal', consent: true, consentVersion: '2026-10-26.1', website: '' });
const legacyReport = page => ({ 'csp-report': { 'document-uri': `https://portal.example.test${page}`, 'blocked-uri': 'https://tiers.example.test/x.js', 'effective-directive': 'script-src-elem' } });

// Même scénario sur les deux moteurs : trois fois le même blocage = une ligne comptée 3; au-delà de
// 500 lignes, les plus anciennes partent.
async function cspScenario(db) {
  let clock = Date.parse('2026-12-11T12:00:00Z');
  const reports = createCspReports({ db, clock: () => clock });
  for (let i = 0; i < 3; i++) assert.equal(await reports.record(legacyReport('/demande')), 1);
  const same = await db.get("SELECT count FROM csp_reports WHERE page='/demande'");
  assert.equal(Number(same.count), 3);
  for (let i = 0; i < 505; i++) { clock += 61_000; assert.equal(await reports.record(legacyReport(`/page-${i}`)), 1); }
  assert.equal(Number((await db.get('SELECT COUNT(*) AS n FROM csp_reports')).n), 500);
  // Les plus anciennes sont parties (« /demande », puis les premières pages), les plus récentes restent.
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM csp_reports WHERE page IN ('/demande','/page-0','/page-4')")).n), 0);
  assert.equal(Number((await db.get("SELECT COUNT(*) AS n FROM csp_reports WHERE page IN ('/page-5','/page-504')")).n), 2);
}

test('rapports de blocage sur SQLite : même ligne comptée, purge au-delà de 500 lignes', async t => {
  const db = createDatabase({ sqliteDb: new DatabaseSync(':memory:') });
  t.after(() => db.close());
  await cspScenario(db);
});

test('sans BA_PG_TEST_URL, la demande publique sur PostgreSQL n\'est pas vérifiée ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

if (PG_URL) {
  // Une base jetable par test. Les magasins du portail sont fermés dans le test, avant sa suppression.
  async function database(t, label) {
    const { default: pg } = await import('pg');
    const name = `ba_pg_request_${label}_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    const client = new pg.Client({ connectionString: url.href });
    await client.connect();
    t.after(async () => { await client.end(); await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`); await admin.end(); });
    return { url: url.href, count: async sql => Number((await client.query(sql)).rows[0].n) };
  }

  test('PostgreSQL : rapports de blocage — même ligne comptée, purge au-delà de 500 lignes', async t => {
    const pgdb = await database(t, 'csp');
    const db = createDatabase({ databaseUrl: pgdb.url });
    try { await cspScenario(db); } finally { await db.close(); }
  });

  test('PostgreSQL : le magasin des demandes compte les tentatives, reçoit une demande et applique ses limites', async t => {
    const pgdb = await database(t, 'magasin');
    let clock = Date.UTC(2026, 11, 11, 12);
    const intake = createIntake({ config: { origins: [ORIGIN], dbPath: null, databaseUrl: pgdb.url, requestEnabled: false, reviewers: [REVIEWER.subject] }, now: () => clock });
    try {
      assert.equal(intake.configured, true);
      // Le compteur par poste : la première réservation crée la ligne, les suivantes l'incrémentent.
      for (let i = 0; i < 3; i++) await intake.reserve('198.51.100.7');
      assert.equal(await pgdb.count("SELECT count AS n FROM ba_intake_limits WHERE id='global'"), 3);
      const person = contact('meme.personne@example.test');
      const first = await intake.receive(person, randomUUID(), ORIGIN);
      assert.match(first.reference, /^BA-/u);
      assert.equal(first.status, 'received');
      // Trois demandes par adresse de courriel et par jour : la quatrième est refusée (429), pas « indisponible » (503).
      await intake.receive(person, randomUUID(), ORIGIN);
      await intake.receive(person, randomUUID(), ORIGIN);
      await assert.rejects(intake.receive(person, randomUUID(), ORIGIN), error => error.status === 429);
      assert.equal(await pgdb.count('SELECT COUNT(*) AS n FROM ba_intakes'), 3);
      // Les compteurs expirent : le lendemain, la même personne peut écrire de nouveau.
      clock += 86_400_001;
      await intake.receive(person, randomUUID(), ORIGIN);
      assert.equal(await pgdb.count('SELECT COUNT(*) AS n FROM ba_intakes'), 4);
    } finally { await intake.clear(); }
  });

  test('PostgreSQL : le serveur entier reçoit une demande publique (201) et un rapport de blocage (204)', async t => {
    const pgdb = await database(t, 'http');
    const dir = mkdtempSync(path.join(tmpdir(), 'ba-pg-request-'));
    t.after(() => rmSync(dir, { recursive: true, force: true }));
    const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
    const { port } = probe.address(); await new Promise(resolve => probe.close(resolve));
    const child = spawn(process.execPath, [SERVER], { cwd: dir, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, HOST: '127.0.0.1', PORT: String(port), BESOINAVOCAT_DRAIN_MS: '0', DATABASE_URL: pgdb.url,
        DATABASE_PATH: path.join(dir, 'platform.sqlite'), BLOB_DIR: path.join(dir, 'blobs'), APP_ORIGIN: ORIGIN,
        BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS: JSON.stringify([ORIGIN]) } });
    let out = '';
    child.stdout.on('data', chunk => { out += chunk; });
    child.stderr.on('data', chunk => { out += chunk; });
    try {
      const base = `http://127.0.0.1:${port}`;
      let health = null;
      for (const deadline = Date.now() + 30000; !health;) {
        if (child.exitCode !== null) throw new Error(`le serveur s'est arrêté (${child.exitCode}) :\n${out}`);
        try { const answer = await fetch(`${base}/api/health`); if (answer.status === 200) health = await answer.json(); } catch { /* pas encore à l'écoute */ }
        if (!health) { if (Date.now() > deadline) throw new Error(`pas de réponse de /api/health :\n${out}`); await new Promise(resolve => setTimeout(resolve, 200)); }
      }
      assert.equal(health.databaseEngine, 'postgres');
      assert.equal(health.intakeConfigured, true);
      const post = (body, key = randomUUID()) => fetch(`${base}/api/intake`, { method: 'POST', body: JSON.stringify(body),
        headers: { Origin: ORIGIN, 'X-Requested-With': 'XMLHttpRequest', 'Idempotency-Key': key, 'Content-Type': 'application/json' } });
      // Une demande vide est REFUSÉE pour son contenu (400) : elle a donc passé le compteur de tentatives.
      // Avant la correction, elle s'arrêtait au compteur avec un 503.
      const empty = await post({});
      assert.equal(empty.status, 400, await empty.text());
      const key = randomUUID(), person = contact();
      const created = await post(person, key);
      assert.equal(created.status, 201, await created.clone().text());
      const { reference } = await created.json();
      assert.match(reference, /^BA-/u);
      // La même demande renvoyée avec la même clé : même référence, pas de doublon.
      const repeated = await post(person, key);
      assert.equal(repeated.status, 201);
      assert.equal((await repeated.json()).reference, reference);
      assert.equal(await pgdb.count('SELECT COUNT(*) AS n FROM ba_intakes'), 1);
      assert.equal(await pgdb.count("SELECT count AS n FROM ba_intake_limits WHERE id='global'"), 3);
      // Rapports de blocage du navigateur : toujours 204, et la même ligne est comptée.
      const report = () => fetch(`${base}/api/csp-report`, { method: 'POST', headers: { 'Content-Type': 'application/csp-report' }, body: JSON.stringify(legacyReport('/demande')) });
      for (let i = 0; i < 3; i++) assert.equal((await report()).status, 204);
      assert.equal(await pgdb.count("SELECT count AS n FROM csp_reports WHERE page='/demande'"), 3);
      assert.equal(child.exitCode, null, out);
    } finally {
      if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); }
    }
  });
}
