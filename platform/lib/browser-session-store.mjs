import { createCipheriv, createDecipheriv, createHash, createSecretKey, randomBytes } from 'node:crypto';
import { closeSync, existsSync, lstatSync, openSync, readFileSync, realpathSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DatabaseSync } from 'node:sqlite';
import { HttpError } from './validation.mjs';
import { createDatabase } from './db.mjs';

const APP_ROOT = path.resolve(fileURLToPath(new URL('../', import.meta.url)));
const REPO_PARENT = path.dirname(APP_ROOT);
const PRIVATE_EXCLUSIONS = [APP_ROOT, ...(existsSync(path.join(REPO_PARENT, '.git')) ? [REPO_PARENT] : [])];
const MAX_SESSIONS = 1000;
const MAX_COUNTERS = 4096;
const LEASE_MS = 30_000;
const hash = value => createHash('sha256').update(value).digest('hex');
const unavailable = () => new HttpError(503, 'IDENTITY_UNAVAILABLE', 'Le stockage des sessions est indisponible.');
const limited = () => new HttpError(429, 'LOGIN_RATE_LIMIT', 'Trop de tentatives. Réessayez plus tard.');

// Les opérations SQLite de l'adaptateur sont asynchrones : deux instances (deux connexions sur le même
// fichier) peuvent entamer leur transaction au même moment, et le BEGIN IMMEDIATE synchrone du perdant
// bloque alors la boucle d'événements pendant busy_timeout, affamant la transaction gagnante
// (« database is locked »). Un mutex par base, dans le processus, sérialise les opérations du store
// — comme l'ancien code synchrone — sans toucher à l'adaptateur ni au verrouillage inter-processus.
const storeLocks = new Map();
async function withStoreLock(key, fn) {
  const previous = storeLocks.get(key) ?? Promise.resolve();
  let release;
  const current = new Promise(resolve => { release = resolve; });
  storeLocks.set(key, previous.then(() => current));
  await previous;
  try { return await fn(); } finally { release(); }
}

// Also used for the connector vault key (integrations.mjs): same location and permission rules.
export function privatePath(file, { mayCreate = false } = {}) {
  if (typeof file !== 'string' || !path.isAbsolute(file)) throw unavailable();
  const parent = realpathSync(path.dirname(file));
  const resolved = path.join(parent, path.basename(file));
  for (const root of PRIVATE_EXCLUSIONS) {
    const relative = path.relative(realpathSync(root), resolved);
    if (!relative || (!relative.startsWith('..' + path.sep) && relative !== '..' && !path.isAbsolute(relative))) throw unavailable();
  }
  if (resolved.split(path.sep).some(part => /^(?:public_html|htdocs|wwwroot)$/iu.test(part))) throw unavailable();
  const parentStat = statSync(parent);
  if (!parentStat.isDirectory() || (process.platform !== 'win32' && (parentStat.mode & 0o077) !== 0)) throw unavailable();
  if (mayCreate) {
    try { closeSync(openSync(resolved, 'wx', 0o600)); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
  }
  const stat = lstatSync(resolved);
  if (!stat.isFile() || stat.isSymbolicLink() || (process.platform !== 'win32' && (stat.mode & 0o077) !== 0)) throw unavailable();
  return resolved;
}

function memoryStore() {
  const sessions = new Map(), counters = new Map(), leases = new Map();
  let closed = false;
  function prune(time) {
    if (closed) throw unavailable();
    for (const [key, value] of sessions) if (value.expiresAt <= time) sessions.delete(key);
    for (const [key, value] of counters) if (value.expires <= time) counters.delete(key);
    for (const [key, value] of leases) if (value.expires <= time) leases.delete(key);
  }
  const leaseCount = kind => [...leases.values()].filter(value => value.kind === kind).length;
  function lease(kind, time) {
    const id = randomBytes(16).toString('hex'); leases.set(id, { kind, expires: time + LEASE_MS }); return id;
  }
  return {
    engine: 'memory',
    prune,
    reserveLogin(email, client, time) {
      prune(time);
      const keys = [[`email:${hash(email)}`, 5, 900_000], [`client:${hash(client)}`, 10, 900_000], ['global', 60, 60_000]];
      if (leaseCount('login') >= 4 || sessions.size + leaseCount('login') >= MAX_SESSIONS || counters.size + 3 > MAX_COUNTERS) throw limited();
      for (const [key, max] of keys) if ((counters.get(key)?.count ?? 0) >= max) throw limited();
      for (const [key, , ttl] of keys) { const entry = counters.get(key) ?? { count: 0, expires: time + ttl }; entry.count++; counters.set(key, entry); }
      return lease('login', time);
    },
    reserveResolve(time) { prune(time); if (leaseCount('resolve') >= 32) throw unavailable(); return lease('resolve', time); },
    release(id) { leases.delete(id); },
    set(id, value, time, reservation) {
      prune(time);
      if (leases.get(reservation)?.kind !== 'login') throw unavailable();
      sessions.set(id, value);
    },
    get(id, time) { if (closed) return null; prune(time); return sessions.get(id) ?? null; },
    isCurrent(id, value, time) { if (closed) return false; prune(time); return sessions.get(id) === value; },
    delete(id) { sessions.delete(id); },
    close() { sessions.clear(); counters.clear(); leases.clear(); closed = true; },
  };
}

// Schéma du magasin de sessions, écrit dans le dialecte SQLite et traduit par l'adaptateur.
const SCHEMA = `
  CREATE TABLE IF NOT EXISTS ba_session_meta (name TEXT PRIMARY KEY,value TEXT NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS ba_sessions (idHash TEXT PRIMARY KEY,payload BLOB NOT NULL,revision TEXT NOT NULL,expiresAt INTEGER NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS ba_session_limits (id TEXT PRIMARY KEY,count INTEGER NOT NULL,expiresAt INTEGER NOT NULL) STRICT;
  CREATE TABLE IF NOT EXISTS ba_session_leases (id TEXT PRIMARY KEY,kind TEXT NOT NULL,expiresAt INTEGER NOT NULL) STRICT;
`;
// Clé du verrou consultatif PostgreSQL qui met à la file la pose de ce schéma (valeur arbitraire, propre à ce magasin).
const PG_SCHEMA_LOCK = 4_771_126_011;

function sqliteStore(config) {
  let db, secret;
  let fingerprint, binding;
  let lockKey = config.databaseUrl ? `pg:${config.databaseUrl}` : null;
  try {
    const keyPath = privatePath(config.sessionKeyFile);
    if (statSync(keyPath).size !== 32) throw unavailable();
    const keyBytes = readFileSync(keyPath);
    if (keyBytes.length !== 32) { keyBytes.fill(0); throw unavailable(); }
    fingerprint = hash(keyBytes);
    secret = createSecretKey(keyBytes); keyBytes.fill(0);
    binding = JSON.stringify([config.supabaseUrl, config.appOrigin]);
    if (config.databaseUrl) {
      // PostgreSQL : les sessions vivent dans la base partagée du portail (mêmes tables). Rien de
      // synchrone n'est possible ici : le schéma et le contrôle de la clé se font au premier usage
      // (ensureInit). Une promesse de DDL laissée sans suite ferait tomber le processus au moindre
      // refus de la base.
      db = createDatabase({ databaseUrl: config.databaseUrl });
    } else {
      const dbPath = privatePath(config.sessionDbPath, { mayCreate: true });
      lockKey = `sqlite:${dbPath}`;
      if ((process.platform === 'win32' ? dbPath.toLowerCase() === keyPath.toLowerCase() : dbPath === keyPath)) throw unavailable();
      db = createDatabase({ sqliteDb: new DatabaseSync(dbPath) });
      db.exec('PRAGMA busy_timeout=2000; PRAGMA synchronous=FULL; PRAGMA secure_delete=ON;');
      db.exec(SCHEMA);
      // Contrôle synchrone à la construction (SQLite seulement) : une clé ou une liaison qui ne
      // correspond plus à l'empreinte déjà stockée doit échouer fermé tout de suite, sans attendre
      // le premier usage — sinon le portail annoncerait un stockage configuré qu'il ne peut pas ouvrir.
      // PostgreSQL garde le contrôle paresseux (ensureInit), sans lecture synchrone possible.
      const meta = db.sqliteDb.prepare('SELECT value FROM ba_session_meta WHERE name=?');
      const fingerprintRow = meta.get('key_fingerprint');
      if (fingerprintRow && fingerprintRow.value !== fingerprint) throw unavailable();
      const bindingRow = meta.get('binding');
      if (bindingRow && bindingRow.value !== binding) throw unavailable();
    }
  } catch (error) {
    try { db?.close(); } catch { /* no sensitive detail logged */ }
    secret = null;
    throw unavailable();
  }

  // Vérification paresseuse de l'identité de la base (empreinte de la clé + liaison) : une
  // seule fois, au premier usage, après le DDL. Sur PostgreSQL, un échec n'est pas retenu : la
  // base est un service distant, une coupure passagère ne doit pas fermer la connexion des
  // utilisateurs jusqu'au prochain redémarrage. Une clé ou une liaison qui ne correspond pas
  // échoue de la même façon à chaque essai (toujours fermé).
  let initPromise = null;
  const ensureInit = () => (initPromise ??= (async () => {
    if (config.databaseUrl) {
      // Deux instances qui démarrent ensemble sur une base neuve se marcheraient dessus :
      // « CREATE TABLE IF NOT EXISTS » n'est pas atomique entre connexions PostgreSQL (23505 sur
      // pg_type, ou 42710). Un verrou consultatif, tenu le temps du DDL, les met à la file. Sur une
      // base qui a déjà ses tables (production), ces instructions sont sans effet.
      await db.transaction(async () => {
        await db.get('SELECT pg_advisory_xact_lock(?)', PG_SCHEMA_LOCK);
        await db.exec(SCHEMA);
      });
    }
    await db.ready;
    if ((await db.get('PRAGMA journal_mode=WAL')).journal_mode !== 'wal') throw unavailable();
    await db.transaction(async () => {
      const expected = { key_fingerprint: fingerprint, binding, schema_version: '1' };
      for (const [name, value] of Object.entries(expected)) {
        await db.run('INSERT OR IGNORE INTO ba_session_meta(name,value) VALUES(?,?)', name, value);
        if ((await db.get('SELECT value FROM ba_session_meta WHERE name=?', name))?.value !== value) throw unavailable();
      }
    });
    if (config.databaseUrl && config.sessionDbPath) await adoptSqliteSessions();
  })().catch(error => { if (config.databaseUrl) initPromise = null; throw error; }));

  // Bascule PostgreSQL (correction du 11 décembre 2026). Jusque-là les sessions restaient dans le
  // fichier SQLite même quand la base PostgreSQL était configurée. Au premier usage sur PostgreSQL,
  // les sessions encore présentes dans ce fichier sont reprises, pour que personne ne soit
  // déconnecté par la bascule.
  // - UNE SEULE tentative, pour toujours (marqueur `sqlite_adopted`, posé dans la même transaction
  //   que la copie) : une seconde reprise ferait revivre une session fermée entre-temps. Si la
  //   copie échoue, le marqueur « failed » est posé et personne n'est repris (on se reconnecte).
  // - Le fichier est ouvert en lecture seule et reste intact. Absent, illisible, ou créé avec une
  //   autre clé ou pour une autre origine : rien n'est repris.
  // - Les lignes déjà expirées partent à la prochaine purge, comme les autres.
  // - Une reprise qui échoue ne ferme pas la connexion : elle est notée, et le magasin fonctionne.
  function readSqliteSessions() {
    try {
      const source = new DatabaseSync(privatePath(config.sessionDbPath), { readOnly: true });
      try {
        const meta = Object.fromEntries(source.prepare('SELECT name,value FROM ba_session_meta').all().map(row => [row.name, row.value]));
        if (meta.key_fingerprint !== fingerprint || meta.binding !== binding) return [];
        return source.prepare('SELECT idHash,payload,revision,expiresAt FROM ba_sessions').all();
      } finally { source.close(); }
    } catch { return []; }
  }
  async function adoptSqliteSessions() {
    try {
      await db.transaction(async () => {
        // Seul le premier arrivé pose le marqueur ; un marqueur déjà là = reprise déjà tentée.
        const claim = await db.run('INSERT OR IGNORE INTO ba_session_meta(name,value) VALUES(?,?)', 'sqlite_adopted', 'pending');
        if (claim.changes !== 1) return;
        const rows = readSqliteSessions();
        for (const row of rows) {
          await db.run('INSERT INTO ba_sessions(idHash,payload,revision,expiresAt) VALUES(?,?,?,?) ON CONFLICT(idHash) DO NOTHING',
            row.idHash, Buffer.from(row.payload), row.revision, Number(row.expiresAt));
        }
        await db.run('UPDATE ba_session_meta SET value=? WHERE name=?', String(rows.length), 'sqlite_adopted');
      });
    } catch {
      // La copie a échoué (transaction annulée : aucune session reprise, aucun marqueur). On note
      // la tentative. Si même cela échoue, la base est injoignable : l'erreur remonte, le premier
      // usage sera rejoué en entier (reprise comprise) avant toute opération de session.
      await db.run('INSERT OR IGNORE INTO ba_session_meta(name,value) VALUES(?,?)', 'sqlite_adopted', 'failed');
    }
  }

  const safe = action => async (...args) => withStoreLock(lockKey, async () => {
    try { if (!db) throw unavailable(); await ensureInit(); return await action(...args); }
    catch (error) { if (error instanceof HttpError) throw error; throw unavailable(); }
  });
  async function prune(time) {
    for (const table of ['ba_sessions', 'ba_session_limits', 'ba_session_leases']) await db.run(`DELETE FROM ${table} WHERE expiresAt<=?`, time);
  }
  const countLease = async kind => (await db.get('SELECT COUNT(*) AS n FROM ba_session_leases WHERE kind=?', kind)).n;
  async function lease(kind, time) {
    const id = randomBytes(16).toString('hex');
    await db.run('INSERT INTO ba_session_leases VALUES(?,?,?)', id, kind, time + LEASE_MS); return id;
  }
  const aad = (id, revision, expiry) => Buffer.from(JSON.stringify([binding, id, revision, expiry]));
  function seal(id, value, revision) {
    const iv = randomBytes(12), cipher = createCipheriv('aes-256-gcm', secret, iv);
    cipher.setAAD(aad(id, revision, value.expiresAt));
    const bytes = Buffer.from(JSON.stringify({ accessToken: value.accessToken, subject: value.subject, tenantId: value.tenantId, issuedAt: value.issuedAt }));
    try { const ciphertext = Buffer.concat([cipher.update(bytes), cipher.final()]); return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]); }
    finally { bytes.fill(0); }
  }
  function unseal(row) {
    const bytes = Buffer.from(row.payload);
    if (bytes.length < 29) throw unavailable();
    const decipher = createDecipheriv('aes-256-gcm', secret, bytes.subarray(0, 12));
    decipher.setAAD(aad(row.idHash, row.revision, row.expiresAt)); decipher.setAuthTag(bytes.subarray(12, 28));
    const plaintext = Buffer.concat([decipher.update(bytes.subarray(28)), decipher.final()]);
    try { return { ...JSON.parse(plaintext.toString('utf8')), expiresAt: row.expiresAt, revision: row.revision }; }
    finally { plaintext.fill(0); }
  }
  return {
    engine: config.databaseUrl ? 'postgres' : 'sqlite',
    prune: safe(prune),
    reserveLogin: safe(async (email, client, time) => db.transaction(async () => {
      await prune(time);
      const keys = [[`email:${hash(email)}`, 5, 900_000], [`client:${hash(client)}`, 10, 900_000], ['global', 60, 60_000]];
      if (await countLease('login') >= 4 || (await db.get('SELECT COUNT(*) AS n FROM ba_sessions')).n + await countLease('login') >= MAX_SESSIONS ||
          (await db.get('SELECT COUNT(*) AS n FROM ba_session_limits')).n + 3 > MAX_COUNTERS) throw limited();
      for (const [id, max] of keys) if (((await db.get('SELECT count FROM ba_session_limits WHERE id=?', id))?.count ?? 0) >= max) throw limited();
      // `count=count+1` seul est refusé par PostgreSQL (42702, « column reference "count" is ambiguous » :
      // ligne existante ou ligne proposée ?). Le nom de la table lève l'ambiguïté sur les deux moteurs.
      // Constat du 11 décembre 2026 : sans cela, toute connexion aurait répondu 503 sur PostgreSQL.
      for (const [id, , ttl] of keys) await db.run('INSERT INTO ba_session_limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET count=ba_session_limits.count+1', id, time + ttl);
      return lease('login', time);
    })),
    reserveResolve: safe(async time => db.transaction(async () => { await prune(time); if (await countLease('resolve') >= 32) throw unavailable(); return lease('resolve', time); })),
    release: safe(async id => { await db.run('DELETE FROM ba_session_leases WHERE id=?', id); }),
    set: safe(async (id, value, time, reservation) => db.transaction(async () => {
      await prune(time);
      if ((await db.get('SELECT kind FROM ba_session_leases WHERE id=?', reservation))?.kind !== 'login') throw unavailable();
      const revision = randomBytes(16).toString('hex');
      await db.run('INSERT INTO ba_sessions VALUES(?,?,?,?)', id, seal(id, value, revision), revision, value.expiresAt);
    })),
    get: safe(async (id, time) => { await prune(time); const row = await db.get('SELECT * FROM ba_sessions WHERE idHash=?', id); return row ? unseal(row) : null; }),
    isCurrent: safe(async (id, value, time) => Boolean(await db.get('SELECT idHash FROM ba_sessions WHERE idHash=? AND revision=? AND expiresAt>?', id, value.revision, time))),
    delete: safe(async id => { await db.run('DELETE FROM ba_sessions WHERE idHash=?', id); }),
    async close() {
      const current = db;
      if (!current) return;
      // Attendre les opérations en cours (un logout, par exemple) avant de fermer : sinon la
      // fermeture annulerait leur écriture et la session survivrait à la déconnexion.
      await withStoreLock(lockKey, async () => { if (db === current) { db = null; secret = null; } });
      await current.close();
    },
  };
}

export function createSessionStore(config) {
  return config.sessionDbPath || config.databaseUrl ? sqliteStore(config) : memoryStore();
}
