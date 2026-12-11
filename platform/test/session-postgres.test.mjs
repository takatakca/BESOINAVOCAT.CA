// Sessions de connexion sur PostgreSQL (correction du 11 décembre 2026).
//
// Constat en production le 11 décembre 2026 : depuis la bascule PostgreSQL, les dossiers étaient
// dans PostgreSQL mais les SESSIONS restaient dans le fichier SQLite. `browserSessionConfiguration`
// ne transmettait pas DATABASE_URL au magasin de sessions, dont la branche PostgreSQL n'avait donc
// jamais tourné — et elle n'aurait pas fonctionné (compteur `count=count+1` refusé par PostgreSQL).
//
// Ici : (1) sans base, la configuration et le moteur annoncé; (2) avec BA_PG_TEST_URL, le magasin
// réel sur PostgreSQL : connexion, autre instance, déconnexion, expiration, limites, reprise unique
// des sessions du fichier SQLite, et le serveur entier. Bases jetables, créées puis supprimées ici.
import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { fileURLToPath } from 'node:url';
import { existsSync } from 'node:fs';
import { chmod, mkdtemp, rm, readFile, writeFile } from 'node:fs/promises';
import { createHash, randomBytes } from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { createBrowserSessions, browserSessionConfiguration } from '../lib/browser-session.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;
const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));
const SUBJECT = '11111111-1111-4111-8111-111111111111';
const IDENTITY = { subject: SUBJECT, tenantId: 'synthetic-private-tenant', product: 'besoinavocat', active: true };
const TOKEN = 'SYNTHETIC_PRIVATE_ACCESS_TOKEN_NOT_FOR_NETWORK';
const USER = { id: SUBJECT, email_confirmed_at: '2026-01-01T00:00:00Z' };
const cookie = value => value.setCookie.split(';')[0];
const status = expected => error => error.status === expected;
const response = (value, code = 200) => new Response(JSON.stringify(value), { status: code, headers: { 'Content-Type': 'application/json' } });
const sha256 = async file => createHash('sha256').update(await readFile(file)).digest('hex');

async function fixture(t, { prefix = 'ba-pg-session-' } = {}) {
  const directory = await mkdtemp(path.join(tmpdir(), prefix));
  const config = { supabaseUrl: 'https://auth.example.test', appOrigin: 'https://portal.example.test', publishableKey: 'sb_publishable_SYNTHETIC_PUBLIC_ONLY',
    grantsFile: path.join(directory, 'grants.json'), sessionDbPath: path.join(directory, 'sessions.sqlite'), sessionKeyFile: path.join(directory, 'key.bin'), requirePersistent: true };
  await writeFile(config.sessionKeyFile, randomBytes(32), { mode: 0o600 });
  await writeFile(config.grantsFile, JSON.stringify({ version: 1, grants: { [SUBJECT]: { tenantId: IDENTITY.tenantId, product: 'besoinavocat', active: true } } }), { mode: 0o600 });
  let time = Date.parse('2026-12-11T12:00:00Z');
  const instances = [];
  let fetchImpl = async url => response(url.includes('/token?') ? { access_token: TOKEN, refresh_token: 'SYNTHETIC_DISCARDED_REFRESH', token_type: 'bearer', expires_in: 3600, user: { id: SUBJECT } } : USER);
  const create = (overrides = {}) => {
    const app = createBrowserSessions({ config: { ...config, ...overrides }, now: () => time, fetchImpl: async (url, options) => fetchImpl(url, options) });
    instances.push(app); return app;
  };
  // Fermer les instances AVANT de supprimer la base jetable (t.after s'exécute dans l'ordre d'inscription).
  t.after(async () => {
    for (const app of instances) await app.clear();
    assert.equal(path.dirname(directory), path.resolve(tmpdir())); assert.match(path.basename(directory), /^ba-pg-/);
    await rm(directory, { recursive: true, force: true });
  });
  return { directory, config, create, advance: ms => { time += ms; }, setFetch: handler => { fetchImpl = handler; },
    login: async (app, email = 'synthetic@example.test') => app.login(email, 'SYNTHETIC_PASSWORD', { clientKey: 'test-client' }) };
}

// ---------------------------------------------------------------------------------------------
// Sans base : la configuration et le moteur annoncé.
// ---------------------------------------------------------------------------------------------

test('la configuration transmet DATABASE_URL au magasin de sessions (défaut du 11 décembre 2026)', async t => {
  const f = await fixture(t);
  const env = { NODE_ENV: 'production', TAKATAK_SUPABASE_URL: f.config.supabaseUrl, TAKATAK_SUPABASE_PUBLISHABLE_KEY: f.config.publishableKey,
    BESOINAVOCAT_GRANTS_FILE: f.config.grantsFile, APP_ORIGIN: f.config.appOrigin, BESOINAVOCAT_SESSION_KEY_FILE: f.config.sessionKeyFile };
  const url = 'postgres://synthetic:SYNTHETIC@db.example.test:5432/portal';
  // Production réelle : fichier SQLite encore indiqué + base PostgreSQL. La base l'emporte, le fichier sert à la reprise.
  const both = browserSessionConfiguration({ ...env, BESOINAVOCAT_SESSION_DB_PATH: f.config.sessionDbPath, DATABASE_URL: url });
  assert.equal(both.databaseUrl, url);
  assert.equal(both.sessionDbPath, f.config.sessionDbPath);
  // Le fichier SQLite devient facultatif quand la base PostgreSQL est là.
  const databaseOnly = browserSessionConfiguration({ ...env, DATABASE_URL: url });
  assert.equal(databaseOnly.databaseUrl, url);
  assert.equal('sessionDbPath' in databaseOnly, false);
  // Sans base : aucun changement (fichier SQLite obligatoire en production).
  const fileOnly = browserSessionConfiguration({ ...env, BESOINAVOCAT_SESSION_DB_PATH: f.config.sessionDbPath });
  assert.equal('databaseUrl' in fileOnly, false);
  assert.equal(browserSessionConfiguration(env), null);
  // La clé de session reste obligatoire, base PostgreSQL ou non.
  const { BESOINAVOCAT_SESSION_KEY_FILE: _key, ...withoutKey } = env;
  assert.equal(browserSessionConfiguration({ ...withoutKey, DATABASE_URL: url }), null);
  assert.equal(browserSessionConfiguration({ ...withoutKey, DATABASE_URL: url, BESOINAVOCAT_SESSION_DB_PATH: f.config.sessionDbPath }), null);
  // Un chemin de fichier invalide reste refusé, même avec la base.
  assert.equal(browserSessionConfiguration({ ...env, DATABASE_URL: url, BESOINAVOCAT_SESSION_DB_PATH: 'relatif/sessions.sqlite' }), null);
});

test('le moteur réel des sessions est annoncé : sqlite avec un fichier, memory sans persistance, rien si non configuré', async t => {
  const f = await fixture(t);
  const file = f.create();
  assert.equal(file.configured, true);
  assert.equal(file.sessionEngine, 'sqlite');
  const { sessionDbPath: _db, sessionKeyFile: _key, requirePersistent: _require, ...volatile } = f.config;
  const memory = createBrowserSessions({ config: { ...volatile, databaseUrl: 'postgres://synthetic:SYNTHETIC@db.example.test:5432/portal' } });
  t.after(() => memory.clear());
  // Sans clé de session, une adresse de base seule ne rend pas les sessions persistantes.
  assert.equal(memory.sessionEngine, process.env.NODE_ENV === 'production' ? null : 'memory');
  const absent = createBrowserSessions({ config: null });
  assert.equal(absent.configured, false);
  assert.equal(absent.sessionEngine, null);
});

test('sans BA_PG_TEST_URL, les sessions sur PostgreSQL ne sont pas vérifiées ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

// ---------------------------------------------------------------------------------------------
// Avec PostgreSQL réel.
// ---------------------------------------------------------------------------------------------

if (PG_URL) {
  // Une base jetable par test : créée ici, supprimée à la fin du test (après la fermeture des instances).
  async function database(t, label) {
    const { default: pg } = await import('pg');
    const name = `ba_pg_session_${label}_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    const client = new pg.Client({ connectionString: url.href });
    await client.connect();
    t.after(async () => {
      await client.end();
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
    });
    const one = async (sql, params = []) => (await client.query(sql, params)).rows[0];
    return { url: url.href, one,
      count: async table => Number((await one(`SELECT COUNT(*) AS n FROM ${table}`)).n),
      meta: async name => (await one('SELECT value FROM ba_session_meta WHERE name=$1', [name]))?.value ?? null };
  }

  test('PostgreSQL : connexion, autre instance, redémarrage, déconnexion — et rien n\'est écrit dans le fichier SQLite', async t => {
    const f = await fixture(t);
    const db = await database(t, 'flux');
    const a = f.create({ databaseUrl: db.url }), b = f.create({ databaseUrl: db.url });
    assert.equal(a.configured, true);
    assert.equal(a.sessionEngine, 'postgres');
    const first = await f.login(a);
    assert.deepEqual(await b.resolve(cookie(first)), IDENTITY);
    assert.equal(await db.count('ba_sessions'), 1);
    // Le fichier SQLite indiqué n'existe pas : il n'est ni créé ni écrit, et la reprise est notée « 0 ».
    assert.equal(existsSync(f.config.sessionDbPath), false);
    assert.equal(await db.meta('sqlite_adopted'), '0');
    assert.equal(await db.meta('schema_version'), '1');
    // La session est chiffrée dans la base : ni jeton, ni sujet, ni locataire en clair.
    const row = await db.one('SELECT payload, revision, expiresat FROM ba_sessions');
    assert.ok(Buffer.isBuffer(row.payload) && row.payload.length > 28);
    for (const secret of [TOKEN, SUBJECT, IDENTITY.tenantId]) assert.equal(row.payload.includes(Buffer.from(secret)), false);
    // Deuxième connexion de la même personne : le compteur existant est incrémenté (chemin ON CONFLICT DO UPDATE).
    const second = await f.login(b);
    assert.equal(Number((await db.one("SELECT count FROM ba_session_limits WHERE id='global'")).count), 2);
    assert.equal(await db.count('ba_sessions'), 2);
    assert.equal(await db.count('ba_session_leases'), 0);
    // Déconnexion sur une instance : refusée partout, l'autre session reste valide.
    await b.logout(cookie(first));
    await assert.rejects(a.resolve(cookie(first)), status(401));
    assert.deepEqual(await a.resolve(cookie(second)), IDENTITY);
    // Redémarrage : une nouvelle instance retrouve la session dans PostgreSQL.
    await a.clear(); await b.clear();
    const c = f.create({ databaseUrl: db.url });
    assert.deepEqual(await c.resolve(cookie(second)), IDENTITY);
    await assert.rejects(c.resolve(cookie(first)), status(401));
    assert.equal(existsSync(f.config.sessionDbPath), false);
    // Sans chemin de fichier du tout : même fonctionnement.
    const { sessionDbPath: _db, ...withoutFile } = f.config;
    const d = createBrowserSessions({ config: { ...withoutFile, databaseUrl: db.url }, now: () => Date.parse('2026-12-11T12:00:00Z'),
      fetchImpl: async url => response(url.includes('/token?') ? { access_token: TOKEN, refresh_token: 'SYNTHETIC_DISCARDED_REFRESH', token_type: 'bearer', expires_in: 3600, user: { id: SUBJECT } } : USER) });
    t.after(() => d.clear());
    assert.equal(d.sessionEngine, 'postgres');
    assert.deepEqual(await d.resolve(cookie(second)), IDENTITY);
    await d.clear();
  });

  test('PostgreSQL : une session expirée est purgée et ne survit pas à un redémarrage', async t => {
    const f = await fixture(t);
    const db = await database(t, 'expire');
    const logged = await f.login(f.create({ databaseUrl: db.url }));
    assert.equal(await db.count('ba_sessions'), 1);
    f.advance(3600_001);
    await assert.rejects(f.create({ databaseUrl: db.url }).resolve(cookie(logged)), status(401));
    assert.equal(await db.count('ba_sessions'), 0);
  });

  test('PostgreSQL : les limites de tentatives sont partagées entre instances', async t => {
    const f = await fixture(t);
    const db = await database(t, 'limites');
    const a = f.create({ databaseUrl: db.url }), b = f.create({ databaseUrl: db.url });
    let calls = 0;
    f.setFetch(async () => { calls++; return response({}, 400); });
    for (let i = 0; i < 5; i++) await assert.rejects(f.login(i % 2 ? a : b), status(401));
    await assert.rejects(f.login(b), status(429));
    assert.equal(calls, 5);
    assert.equal(Number((await db.one("SELECT count FROM ba_session_limits WHERE id='global'")).count), 5);
    assert.equal(await db.count('ba_session_leases'), 0);
    // Les compteurs expirent : après la fenêtre, une tentative repasse.
    f.advance(16 * 60_000);
    await assert.rejects(f.login(a), status(401));
    assert.equal(calls, 6);
  });

  test('PostgreSQL : les sessions du fichier SQLite sont reprises UNE SEULE FOIS, et le fichier reste intact', async t => {
    const f = await fixture(t);
    const db = await database(t, 'reprise');
    // Avant la correction : sessions dans le fichier SQLite.
    const old = f.create();
    assert.equal(old.sessionEngine, 'sqlite');
    const kept = await f.login(old), closed = await f.login(old);
    await old.logout(cookie(closed));
    await old.clear();
    const before = await sha256(f.config.sessionDbPath);
    // Après la correction : même configuration, la base PostgreSQL en plus.
    const a = f.create({ databaseUrl: db.url });
    assert.equal(a.sessionEngine, 'postgres');
    assert.deepEqual(await a.resolve(cookie(kept)), IDENTITY);          // personne n'est déconnecté par la bascule
    await assert.rejects(a.resolve(cookie(closed)), status(401));       // une session fermée avant la bascule le reste
    assert.equal(await db.meta('sqlite_adopted'), '1');
    assert.equal(await db.count('ba_sessions'), 1);
    assert.equal(await sha256(f.config.sessionDbPath), before);
    // Une deuxième instance ne reprend rien de plus.
    const b = f.create({ databaseUrl: db.url });
    assert.deepEqual(await b.resolve(cookie(kept)), IDENTITY);
    assert.equal(await db.count('ba_sessions'), 1);
    // Déconnexion après la bascule, puis redémarrage : la session ne revient PAS du fichier.
    await b.logout(cookie(kept));
    await a.clear(); await b.clear();
    const c = f.create({ databaseUrl: db.url });
    await assert.rejects(c.resolve(cookie(kept)), status(401));
    assert.equal(await db.count('ba_sessions'), 0);
    assert.equal(await db.meta('sqlite_adopted'), '1');
    assert.equal(await sha256(f.config.sessionDbPath), before);
    // Et une nouvelle connexion va dans PostgreSQL, pas dans le fichier.
    const fresh = await f.login(c);
    assert.deepEqual(await c.resolve(cookie(fresh)), IDENTITY);
    assert.equal(await db.count('ba_sessions'), 1);
    assert.equal(await sha256(f.config.sessionDbPath), before);
  });

  test('PostgreSQL : un fichier SQLite créé avec une autre clé n\'est pas repris, et la connexion fonctionne', async t => {
    const f = await fixture(t);
    const db = await database(t, 'autrecle');
    const old = f.create();
    const foreign = await f.login(old);
    await old.clear();
    await writeFile(f.config.sessionKeyFile, randomBytes(32), { mode: 0o600 });   // autre clé : le fichier ne lui correspond plus
    const a = f.create({ databaseUrl: db.url });
    assert.equal(a.configured, true);
    await assert.rejects(a.resolve(cookie(foreign)), status(401));
    assert.equal(await db.meta('sqlite_adopted'), '0');
    assert.equal(await db.count('ba_sessions'), 0);
    const logged = await f.login(a);
    assert.deepEqual(await a.resolve(cookie(logged)), IDENTITY);
  });

  test('PostgreSQL : une base créée avec une autre clé reste fermée (503), sans rien reprendre', async t => {
    const f = await fixture(t);
    const db = await database(t, 'fermee');
    const a = f.create({ databaseUrl: db.url });
    const logged = await f.login(a);
    await a.clear();
    await writeFile(f.config.sessionKeyFile, randomBytes(32), { mode: 0o600 });
    const b = f.create({ databaseUrl: db.url });
    await assert.rejects(b.resolve(cookie(logged)), status(503));
    await assert.rejects(f.login(b), status(503));
    await assert.rejects(b.resolve(cookie(logged)), status(503));   // l'échec se répète, il ne s'ouvre jamais
    assert.equal(await db.count('ba_sessions'), 1);
  });

  test('PostgreSQL : une reprise qui échoue ne reprend RIEN, est notée « failed », et la connexion fonctionne', async t => {
    const f = await fixture(t);
    const db = await database(t, 'echec');
    // Un fichier de la bonne clé et de la bonne origine, dont la deuxième ligne est illisible pour PostgreSQL.
    const key = await readFile(f.config.sessionKeyFile);
    const raw = new DatabaseSync(f.config.sessionDbPath);
    try {
      raw.exec('CREATE TABLE ba_session_meta (name TEXT PRIMARY KEY,value TEXT NOT NULL); CREATE TABLE ba_sessions (idHash TEXT PRIMARY KEY,payload BLOB NOT NULL,revision TEXT NOT NULL,expiresAt INTEGER NOT NULL);');
      const meta = raw.prepare('INSERT INTO ba_session_meta VALUES(?,?)');
      meta.run('key_fingerprint', createHash('sha256').update(key).digest('hex'));
      meta.run('binding', JSON.stringify([f.config.supabaseUrl, f.config.appOrigin]));
      const session = raw.prepare('INSERT INTO ba_sessions VALUES(?,?,?,?)');
      session.run('a'.repeat(64), randomBytes(40), 'r1', Date.parse('2026-12-11T13:00:00Z'));
      session.run('b'.repeat(64), randomBytes(40), 'r2', 'pas-un-nombre');
    } finally { raw.close(); }
    await chmod(f.config.sessionDbPath, 0o600);
    const a = f.create({ databaseUrl: db.url });
    await assert.rejects(a.resolve(`__Host-ba_session=${randomBytes(32).toString('base64url')}`), status(401));
    assert.equal(await db.meta('sqlite_adopted'), 'failed');
    assert.equal(await db.count('ba_sessions'), 0);            // tout ou rien : la première ligne n'est pas restée
    const logged = await f.login(a);
    assert.deepEqual(await a.resolve(cookie(logged)), IDENTITY);
    // Au redémarrage, la reprise n'est pas retentée.
    await a.clear();
    const b = f.create({ databaseUrl: db.url });
    assert.deepEqual(await b.resolve(cookie(logged)), IDENTITY);
    assert.equal(await db.meta('sqlite_adopted'), 'failed');
    assert.equal(await db.count('ba_sessions'), 1);
  });

  test('PostgreSQL : des instances qui démarrent ENSEMBLE sur une base neuve posent le schéma et reprennent une seule fois', async t => {
    const f = await fixture(t);
    const db = await database(t, 'ensemble');
    const old = f.create();
    const kept = await f.login(old);
    await old.clear();
    // Une adresse légèrement différente par instance : même base, mais sans le verrou interne au
    // processus (il est par adresse) — c'est donc PostgreSQL qui doit les mettre à la file.
    const instances = Array.from({ length: 6 }, (_, i) => f.create({ databaseUrl: `${db.url}?application_name=instance${i}` }));
    const answers = await Promise.all(instances.map(app => app.resolve(cookie(kept))));
    for (const answer of answers) assert.deepEqual(answer, IDENTITY);
    assert.equal(await db.meta('sqlite_adopted'), '1');
    assert.equal(await db.count('ba_sessions'), 1);
    assert.equal(await db.count('ba_session_meta'), 4);
    assert.equal(await db.count('ba_session_leases'), 0);
  });

  test('PostgreSQL : le serveur entier annonce sessionEngine « postgres » et interroge la base, pas le fichier SQLite', async t => {
    const f = await fixture(t, { prefix: 'ba-pg-http-' });
    const db = await database(t, 'http');
    const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
    const { port } = probe.address(); await new Promise(resolve => probe.close(resolve));
    // Le vrai serveur, lancé comme en production (variables d'environnement), fermé AVANT la suppression de la base.
    const child = spawn(process.execPath, [SERVER], { cwd: f.directory, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
      env: { PATH: process.env.PATH, HOST: '127.0.0.1', PORT: String(port), BESOINAVOCAT_DRAIN_MS: '0',
        DATABASE_URL: db.url, DATABASE_PATH: path.join(f.directory, 'platform.sqlite'), BLOB_DIR: path.join(f.directory, 'blobs'),
        TAKATAK_SUPABASE_URL: f.config.supabaseUrl, TAKATAK_SUPABASE_PUBLISHABLE_KEY: f.config.publishableKey,
        BESOINAVOCAT_GRANTS_FILE: f.config.grantsFile, APP_ORIGIN: f.config.appOrigin,
        BESOINAVOCAT_SESSION_KEY_FILE: f.config.sessionKeyFile, BESOINAVOCAT_SESSION_DB_PATH: f.config.sessionDbPath } });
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
      assert.equal(health.loginConfigured, true);
      assert.equal(health.sessionEngine, 'postgres');
      // Un témoin inconnu : refusé (401). C'est le premier usage du magasin : il pose son schéma et
      // son marqueur dans PostgreSQL, et ne crée pas le fichier SQLite.
      const stranger = await fetch(`${base}/api/me`, { headers: { Cookie: `__Host-ba_session=${randomBytes(32).toString('base64url')}` } });
      assert.equal(stranger.status, 401);
      assert.equal(await db.meta('schema_version'), '1');
      assert.equal(await db.meta('sqlite_adopted'), '0');
      assert.equal(await db.count('ba_sessions'), 0);
      assert.equal(existsSync(f.config.sessionDbPath), false);
      assert.equal(child.exitCode, null, out);
      assert.doesNotMatch(out, /syntax error|ERR_UNHANDLED_REJECTION|UnhandledPromiseRejection/iu, out);
    } finally {
      if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); }
    }
  });
}
