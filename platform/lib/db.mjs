// Base de données du portail : SQLite (développement local) ou PostgreSQL (production, Coolify).
//
// Une seule interface asynchrone pour les deux moteurs, de sorte que les modules (lib/*.mjs)
// n'écrivent leur SQL qu'une fois. Les requêtes restent écrites dans le dialecte SQLite
// (placeholders `?`, `INSERT OR IGNORE`, `rowid`, `sqlite_master`, `PRAGMA ...`) et sont
// traduites vers PostgreSQL par cet adaptateur. Les clés des lignes renvoyées par PostgreSQL
// sont remappées vers la casse d'origine (les colonnes camelCase sont repliées en minuscules
// par PostgreSQL : `tenantId` devient `tenantid` côté serveur).
//
// Compatibilité : les méthodes sont asynchrones, donc `await` devant chaque `.get/.all/.run`
// et chaque `await db.exec(...)`. Un `DatabaseSync` brut (tests, `:memory:`) reste utilisable tel
// quel : `await` sur ses résultats synchrones est sans effet, et `toDatabase()` l'enveloppe
// quand un module a besoin de l'adaptateur (transactions, `engine`).
import { DatabaseSync } from 'node:sqlite';
import { AsyncLocalStorage } from 'node:async_hooks';
import pg from 'pg';

const { Pool, types } = pg;

// Colonne d'ordre d'insertion ajoutée à chaque table PostgreSQL. SQLite a `rowid` ; PostgreSQL
// n'a que `ctid`, qui est une adresse physique et NON un rang d'insertion (constat du
// 9 décembre 2026 sur les données réelles : 450 lignes sur 1 371 relues hors de leur ordre
// d'insertion). `rowid` est donc traduit vers cette colonne d'identité, toujours croissante.
export const ORDER_COLUMN = 'ba_rowid';

// PostgreSQL refuse le caractère NUL (U+0000) dans une colonne de texte ; SQLite l'accepte.
// Le texte extrait des pièces est donc débarrassé de ce caractère avant écriture, sur les deux
// moteurs (décision de Matt du 9 décembre 2026). Toute autre valeur est rendue telle quelle.
export function stripNul(value) {
  return typeof value === 'string' && value.includes('\u0000') ? value.replaceAll('\u0000', '') : value;
}
// COUNT(*) et SUM() reviennent en int8 (chaîne) sans ce parseur ; les totaux du portail
// font de l'arithmétique dessus.
types.setTypeParser(20, value => Number.parseInt(value, 10));
// SUM() d'une colonne BIGINT revient en `numeric` (chaîne) : même besoin, mêmes totaux en nombre.
types.setTypeParser(1700, value => Number(value));

// Remplace les `?` hors chaînes littérales et identifiants guillemetés par $1, $2, ...
// Les paramètres numérotés SQLite (`?1`, `?2`) gardent leur numéro.
export function translatePlaceholders(sql) {
  let out = '', next = 0, inSingle = false, inDouble = false;
  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (inSingle) {
      out += ch;
      if (ch === "'") inSingle = sql[i + 1] === "'" ? (i++, false) : false;
      continue;
    }
    if (inDouble) {
      out += ch;
      if (ch === '"') inDouble = false;
      continue;
    }
    if (ch === "'") { inSingle = true; out += ch; continue; }
    if (ch === '"') { inDouble = true; out += ch; continue; }
    if (ch === '?') {
      const digits = sql.slice(i + 1).match(/^\d+/);
      if (digits) { out += `$${Number.parseInt(digits[0], 10)}`; i += digits[0].length; next = Math.max(next, Number.parseInt(digits[0], 10)); }
      else { next++; out += `$${next}`; }
      continue;
    }
    out += ch;
  }
  return out;
}

// Découpe un script SQL en instructions, en respectant les chaînes, les blocs $$ ... $$
// et les corps BEGIN ... END des déclencheurs (leurs `;` internes ne séparent pas).
function splitStatements(script) {
  const ranges = [];
  let depth = 0, start = -1;
  for (const m of script.matchAll(/\b(BEGIN|END)\b/gi)) {
    if (m[1].toUpperCase() === 'BEGIN') { if (depth === 0) start = m.index; depth++; }
    else if (depth > 0) { depth--; if (depth === 0) ranges.push([start, m.index + m[0].length]); }
  }
  const inTriggerBody = pos => ranges.some(([a, b]) => pos >= a && pos < b);
  const statements = [];
  let current = '', inSingle = false, inDouble = false, inDollar = false, inLineComment = false;
  for (let i = 0; i < script.length; i++) {
    const ch = script[i], next = script[i + 1];
    if (inLineComment) { current += ch; if (ch === '\n') inLineComment = false; continue; }
    if (inDollar) {
      current += ch;
      if (ch === '$' && next === '$') { current += next; i++; inDollar = false; }
      continue;
    }
    if (inSingle) {
      current += ch;
      if (ch === "'") { if (next === "'") { current += next; i++; } else inSingle = false; }
      continue;
    }
    if (inDouble) { current += ch; if (ch === '"') inDouble = false; continue; }
    if (ch === '-' && next === '-') { inLineComment = true; current += ch; continue; }
    if (ch === "'") { inSingle = true; current += ch; continue; }
    if (ch === '"') { inDouble = true; current += ch; continue; }
    if (ch === '$' && next === '$') { inDollar = true; current += '$$'; i++; continue; }
    if (ch === ';' && !inTriggerBody(i)) { statements.push(current); current = ''; continue; }
    current += ch;
  }
  if (current.trim()) statements.push(current);
  return statements.map(s => s.trim()).filter(Boolean);
}

const PG_INTROSPECTION = [
  // SELECT name FROM sqlite_master WHERE type='table' AND name IN (...)
  [/^SELECT\s+name\s+FROM\s+sqlite_master\s+WHERE\s+type\s*=\s*'table'\s+AND\s+name\s+IN\s*\(([^)]*)\)$/i,
    (_, list) => `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN (${list})`],
  // SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'
  [/^SELECT\s+name\s+FROM\s+sqlite_master\s+WHERE\s+type\s*=\s*'table'\s+AND\s+name\s+NOT\s+LIKE\s+'sqlite_%'$/i,
    () => `SELECT table_name AS name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE'`],
  // SELECT 1 FROM sqlite_master WHERE type='table' AND name=?
  [/^SELECT\s+1\s+FROM\s+sqlite_master\s+WHERE\s+type\s*=\s*'table'\s+AND\s+name\s*=\s*\?$/i,
    () => `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ?`],
  // SELECT 1 FROM sqlite_master WHERE type='table' AND name='...' (rapport de démarrage, outils)
  [/^SELECT\s+1\s+FROM\s+sqlite_master\s+WHERE\s+type\s*=\s*'table'\s+AND\s+name\s*=\s*'([A-Za-z_][A-Za-z0-9_]*)'$/i,
    (_, table) => `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = '${table.toLowerCase()}'`],
  // SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='...'
  [/^SELECT\s+name\s+FROM\s+sqlite_master\s+WHERE\s+type\s*=\s*'index'\s+AND\s+tbl_name\s*=\s*'([^']*)'$/i,
    (_, table) => `SELECT indexname AS name FROM pg_indexes WHERE schemaname = 'public' AND tablename = '${table}'`],
];

// Traduction d'une requête (prepare) vers PostgreSQL. Lève une erreur explicite pour les
// introspections SQLite non reconnues, plutôt que de renvoyer un résultat faux.
export function translateQuery(sql) {
  const text = sql.trim();
  if (/^PRAGMA\s+journal_mode/i.test(text)) return { sql: text, fake: { journal_mode: 'wal' } };
  if (/^PRAGMA\s+application_id/i.test(text)) return { sql: text, fake: { application_id: 0 } };
  const pragmaTable = text.match(/^PRAGMA\s+table_info\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)$/i);
  if (pragmaTable) {
    return { sql: `SELECT column_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND table_name = '${pragmaTable[1]}' AND column_name <> '${ORDER_COLUMN}'` };
  }
  if (/sqlite_master/i.test(text)) {
    for (const [pattern, build] of PG_INTROSPECTION) {
      const match = text.match(pattern);
      // Les `?` de la requête d'origine deviennent $1, $2... comme pour toute autre requête.
      if (match) return { sql: translatePlaceholders(build(...match)) };
    }
    throw new Error(`Requête sqlite_master non traduisible vers PostgreSQL : ${text}`);
  }
  let out = translateInsertOr(text);
  // rowid -> colonne d'ordre explicite (identité croissante, voir ORDER_COLUMN). Jamais `ctid` :
  // c'est une adresse physique, que PostgreSQL réutilise sans respecter l'ordre d'insertion.
  out = out.replace(/\browid\b/gi, ORDER_COLUMN);
  out = out.replace(/\bLIMIT\s+-1\b/gi, 'LIMIT ALL');
  // `INDEXED BY <nom>` est propre à SQLite (security-activity.mjs) : PostgreSQL laisse
  // le planificateur choisir l'index.
  out = out.replace(/\s+INDEXED\s+BY\s+[A-Za-z_][A-Za-z0-9_]*/gi, '');
  return { sql: translatePlaceholders(out) };
}

// `INSERT OR IGNORE INTO t ...` -> `INSERT INTO t ... ON CONFLICT DO NOTHING`.
// Appliquée aux requêtes préparées ET aux scripts passés à `exec` : le 10 décembre 2026, un
// `INSERT OR IGNORE` passé par `exec` (lib/intake.mjs) est arrivé tel quel à PostgreSQL et a fait
// planter le portail au démarrage (42601, « syntax error at or near "OR" »).
// `INSERT OR REPLACE` n'a pas de traduction sûre sans connaître la clé visée : aucune requête du
// portail ne l'utilise, et une qui l'introduirait est refusée ici avec un message clair plutôt
// que d'arriver telle quelle à PostgreSQL.
export function translateInsertOr(text) {
  if (/^\s*(?:INSERT\s+OR\s+REPLACE|REPLACE\s+INTO)\b/i.test(text)) {
    throw new Error('INSERT OR REPLACE n\'est pas traduit vers PostgreSQL : écrire INSERT ... ON CONFLICT (clé) DO UPDATE SET ..., valable sur les deux moteurs.');
  }
  if (!/^\s*INSERT\s+OR\s+IGNORE\s+/i.test(text)) return text;
  const out = text.replace(/^(\s*INSERT\s+)OR\s+IGNORE\s+/i, '$1').replace(/\s+$/u, '');
  const semi = out.endsWith(';');
  return `${semi ? out.slice(0, -1) : out} ON CONFLICT DO NOTHING${semi ? ';' : ''}`;
}

// Traduction d'un script SQLite (DDL, et les quelques écritures passées par `exec`) vers PostgreSQL.
export function translateScript(script) {
  const out = [];
  for (const raw of splitStatements(script)) {
    if (/^PRAGMA\b/i.test(raw)) continue;
    const statement = translateInsertOr(raw);
    const trigger = statement.match(/^CREATE\s+TRIGGER\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)\s+BEFORE\s+(UPDATE|DELETE)\s+ON\s+([A-Za-z_][A-Za-z0-9_]*)\s+BEGIN\s+SELECT\s+RAISE\(ABORT\s*,\s*'((?:[^']|'')*)'\)\s*;\s*END\s*;?$/i);
    if (trigger) {
      const [, name, event, table, message] = trigger;
      const escaped = message.replace(/'/g, "''");
      out.push(`CREATE OR REPLACE FUNCTION ${name}_guard() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION '${escaped}'; RETURN NULL; END; $$`);
      out.push(`DROP TRIGGER IF EXISTS ${name} ON ${table}`);
      out.push(`CREATE TRIGGER ${name} BEFORE ${event} ON ${table} FOR EACH ROW EXECUTE FUNCTION ${name}_guard()`);
      continue;
    }
    if (/^CREATE\s+TRIGGER\b/i.test(statement)) throw new Error(`Déclencheur SQLite non traduisible vers PostgreSQL : ${statement}`);
    let converted = statement
      .replace(/\bSTRICT\b/gi, '')
      .replace(/\bBLOB\b/gi, 'BYTEA')
      .replace(/\bINTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi, 'BIGINT GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY')
      // INTEGER de SQLite va jusqu'à 64 bits ; celui de PostgreSQL s'arrête à 2 147 483 647 et refuse
      // un horodatage en millisecondes (constat du 9 décembre 2026 sur les données réelles).
      .replace(/\bINTEGER\b/gi, 'BIGINT');
    out.push(converted);
    // Chaque table reçoit sa colonne d'ordre d'insertion, en dernière position pour que les
    // `INSERT INTO t VALUES (...)` positionnels gardent leur sens. `IF NOT EXISTS` : sans effet
    // sur une table qui l'a déjà, et rattrape une table créée avant ce correctif.
    const created = converted.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?("[^"]+"|[A-Za-z_][A-Za-z0-9_]*)/i);
    if (created) out.push(`ALTER TABLE ${created[1]} ADD COLUMN IF NOT EXISTS ${ORDER_COLUMN} BIGINT GENERATED BY DEFAULT AS IDENTITY`);
  }
  return out;
}

// Colonnes déclarées par les CREATE TABLE du script (cas d'origine conservée), pour
// remapper les clés repliées en minuscules par PostgreSQL.
export function parseCreateTables(script) {
  const tables = new Map();
  for (const statement of splitStatements(script)) {
    const head = statement.match(/^CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*\(/i);
    if (!head) continue;
    const body = statement.slice(head[0].length, statement.lastIndexOf(')'));
    const columns = [];
    let depth = 0, current = '';
    for (const ch of body) {
      if (ch === '(') depth++;
      if (ch === ')') depth--;
      if (ch === ',' && depth === 0) { columns.push(current); current = ''; continue; }
      current += ch;
    }
    if (current.trim()) columns.push(current);
    const names = [];
    for (const definition of columns) {
      const name = definition.trim().match(/^"([^"]+)"|^([A-Za-z_][A-Za-z0-9_]*)/);
      if (!name) continue;
      const column = name[1] ?? name[2];
      if (/^(PRIMARY|UNIQUE|FOREIGN|CHECK|CONSTRAINT)\b/i.test(column)) continue;
      names.push(column);
    }
    tables.set(head[1].toLowerCase(), names);
  }
  return tables;
}

// Alias `AS nom` de la requête, repliés -> casse d'origine.
function extractAliases(sql) {
  const map = new Map();
  for (const match of sql.matchAll(/\bAS\s+(?:"([^"]+)"|([A-Za-z_][A-Za-z0-9_$]*))/gi)) {
    const name = match[1] ?? match[2];
    map.set(name.toLowerCase(), name);
  }
  return map;
}

// Préparation paresseuse : `DatabaseSync.prepare` valide l'existence des tables tout de
// suite, mais les CREATE TABLE de la fabrique sont mis en file (db.exec) et n'ont pas encore
// tourné quand la fabrique prépare ses requêtes. La préparation est donc différée au premier
// usage, dans la file `enqueue` — après les DDL — puis mise en cache.
class SqliteStatement {
  constructor(adapter, sql) { this.adapter = adapter; this.sql = sql; this.statement = null; }
  prepare() { return (this.statement ??= this.adapter.sqliteDb.prepare(this.sql)); }
  get(...params) { return this.adapter.enqueue(() => this.prepare().get(...params)); }
  all(...params) { return this.adapter.enqueue(() => this.prepare().all(...params)); }
  run(...params) { return this.adapter.enqueue(() => this.prepare().run(...params)); }
  async *iterate(...params) { for (const row of this.prepare().iterate(...params)) yield row; }
}

class PgStatement {
  constructor(adapter, translated, aliases, exposeRowid = false) {
    this.adapter = adapter; this.translated = translated; this.aliases = aliases; this.exposeRowid = exposeRowid;
  }
  async get(...params) { const rows = await this.all(...params); return rows[0]; }
  async all(...params) { return this.adapter.queryRows(this.translated, params, this.aliases, this.exposeRowid); }
  async run(...params) { return this.adapter.queryRun(this.translated, params); }
  async *iterate(...params) { for (const row of await this.all(...params)) yield row; }
}

// Adaptateur commun. `prepare()` est synchrone (il ne fait que traduire) ; seuls
// `.get/.all/.run/.exec` sont asynchrones.
export class Database {
  constructor({ engine, sqliteDb = null, pool = null }) {
    this.engine = engine;
    this.sqliteDb = sqliteDb;
    this.pool = pool;
    this.columnsByTable = new Map();
    this.tableNamesByOid = new Map();
    this.ready = Promise.resolve();
    this.queue = Promise.resolve();
    this.inTransaction = false;
    this.als = new AsyncLocalStorage();
  }
  get isPostgres() { return this.engine === 'postgres'; }

  pgScope() {
    const tx = this.als.getStore();
    if (tx?.closed) throw new Error('transaction already closed');
    return tx ?? this;
  }

  tableColumns(table) {
    return this.pgScope().columnsByTable.get(table) ?? this.columnsByTable.get(table);
  }

  enqueue(fn) {
    if (this.engine !== 'sqlite') return Promise.resolve().then(fn);
    if (this.inTransaction) return Promise.resolve().then(fn);
    const run = this.queue.then(fn);
    this.queue = run.catch(() => {});
    return run;
  }

  prepare(sql) {
    if (this.engine === 'postgres') {
      const { sql: translated, fake } = translateQuery(sql);
      if (fake) {
        const statement = { get: async () => fake, all: async () => [fake], run: async () => ({ changes: 0 }), iterate: async function* () { yield fake; } };
        return statement;
      }
      const tableInfo = sql.trim().match(/^PRAGMA\s+table_info\(\s*([A-Za-z_][A-Za-z0-9_]*)\s*\)$/i);
      if (tableInfo) {
        // `PRAGMA table_info` doit rendre les noms de colonnes dans leur casse d'origine
        // (le code compare `c.name === 'barVerifiedAt'`) ; information_schema les replie
        // en minuscules, donc on sert le registre des CREATE TABLE déjà exécutés.
        const columns = this.tableColumns(tableInfo[1].toLowerCase());
        if (columns) {
          const rows = columns.map(name => ({ name }));
          const statement = { get: async () => rows[0], all: async () => rows, run: async () => ({ changes: 0 }), iterate: async function* () { yield* rows; } };
          return statement;
        }
      }
      // La colonne d'ordre ne sort jamais d'un `SELECT *` ; elle n'est rendue (sous le nom
      // `rowid`, comme sur SQLite) que si la requête demande `rowid` dans sa liste de colonnes.
      const exposeRowid = /^\s*SELECT\b(?:(?!\bFROM\b)[\s\S])*?\browid\b/i.test(sql);
      return new PgStatement(this, translated, extractAliases(sql), exposeRowid);
    }
    return new SqliteStatement(this, sql);
  }

  async exec(script) {
    if (this.engine === 'postgres') {
      const statements = translateScript(script);
      // Une transaction possède sa propre file. Passer par le pool ici validerait
      // le script hors transaction ou bloquerait sur ses propres verrous.
      const scope = this.pgScope();
      for (const [table, columns] of parseCreateTables(script)) scope.columnsByTable.set(table, columns);
      const run = scope.ready.then(async () => {
        for (const statement of statements) await (scope.client ?? this.pool).query(statement);
      });
      scope.ready = run.catch(() => {});
      return run;
    }
    // SQLite : exécution synchrone, comme DatabaseSync.exec — le DDL existe dès le
    // retour de l'appel, donc une requête préparée ensuite (fabrique ou test qui
    // ouvre la base brute) ne peut pas manquer sa table. La file `enqueue`
    // sérialise toujours les lectures/écritures ; un exec ne peut pas s'y
    // intercaler au milieu d'une opération (JS monothread, exécution atomique).
    this.sqliteDb.exec(script);
  }

  async queryRows(sql, params, aliases = new Map(), exposeRowid = false) {
    const scope = this.pgScope();
    await scope.ready;
    const result = await (scope.client ?? this.pool).query(sql, params);
    return Promise.all(result.rows.map(row => this.remapRow(row, result.fields, aliases, exposeRowid)));
  }
  async queryRun(sql, params) {
    const scope = this.pgScope();
    await scope.ready;
    const result = await (scope.client ?? this.pool).query(sql, params);
    return { changes: result.rowCount ?? 0, lastInsertRowid: undefined };
  }
  async tableNameByOid(oid) {
    const scope = this.pgScope();
    if (this.tableNamesByOid.has(oid)) return this.tableNamesByOid.get(oid);
    // Plusieurs lignes peuvent demander le même OID au même instant.
    if (!scope.tableNamesByOid.has(oid)) {
      const lookup = (scope.client ?? this.pool).query('SELECT relname FROM pg_class WHERE oid = $1', [oid])
        .then(result => {
          const name = result.rows[0]?.relname ?? null;
          scope.tableNamesByOid.set(oid, name);
          return name;
        })
        .catch(error => { scope.tableNamesByOid.delete(oid); throw error; });
      scope.tableNamesByOid.set(oid, lookup);
    }
    return scope.tableNamesByOid.get(oid);
  }
  async remapRow(row, fields, aliases, exposeRowid = false) {
    if (!fields) return row;
    const out = {};
    for (const [key, value] of Object.entries(row)) {
      if (key === ORDER_COLUMN && !aliases.has(key)) {
        if (exposeRowid) out.rowid = value;
        continue;
      }
      let mapped = key;
      if (aliases.has(key.toLowerCase())) mapped = aliases.get(key.toLowerCase());
      else {
        const field = fields.find(f => f.name === key && f.tableID);
        if (field) {
          const table = await this.tableNameByOid(field.tableID);
          const columns = table ? this.tableColumns(table.toLowerCase()) : null;
          const column = columns?.find(c => c.toLowerCase() === key.toLowerCase());
          if (column) mapped = column;
        }
      }
      out[mapped] = value;
    }
    return out;
  }

  async transaction(fn) {
    if (this.engine === 'postgres') {
      // Comme sur SQLite : une transaction imbriquée échoue (l'imbrication silencieuse sur un
      // autre client casserait l'atomicité sans le dire).
      if (this.als.getStore()) throw new Error('cannot start a transaction within a transaction');
      await this.ready;
      const client = await this.pool.connect();
      const tx = { client, ready: Promise.resolve(), columnsByTable: new Map(), tableNamesByOid: new Map(), closed: false };
      try {
        await client.query('BEGIN');
        const value = await this.als.run(tx, fn);
        await tx.ready;
        // Si le rappel a intercepté une erreur SQL, PostgreSQL peut répondre
        // ROLLBACK à COMMIT. Ne jamais publier le schéma dans ce cas.
        const result = await client.query('COMMIT');
        if (result.command === 'ROLLBACK') throw new Error('PostgreSQL rolled back the transaction');
        for (const [table, columns] of tx.columnsByTable) this.columnsByTable.set(table, columns);
        for (const [oid, name] of tx.tableNamesByOid) this.tableNamesByOid.set(oid, name);
        return value;
      } catch (error) {
        try { await client.query('ROLLBACK'); } catch {}
        throw error;
      } finally { tx.closed = true; client.release(); }
    }
    // Une transaction imbriquée (appelée depuis le callback d'une transaction ouverte) échoue comme avant.
    // Mais une transaction appelée de l'extérieur pendant qu'une autre tourne (ex. la transaction
    // fire-and-forget de la fabrique integrations, toujours ouverte quand connect() démarre) doit se mettre
    // en file derrière elle — jamais s'exécuter immédiatement : l'ancien passage par `enqueue` prenait le
    // raccourci `inTransaction` et émettait un second BEGIN IMMEDIATE (« cannot start a transaction within
    // a transaction », clio.test.mjs lot 2). Les opérations simples gardent le raccourci (elles doivent
    // tourner dans la transaction courante) ; les transactions passent toujours par la file.
    if (this.als.getStore()?.inTransaction) throw new Error('cannot start a transaction within a transaction');
    const run = this.queue.then(async () => {
      this.inTransaction = true;
      this.sqliteDb.exec('BEGIN IMMEDIATE');
      try { const value = await this.als.run({ inTransaction: true }, fn); this.sqliteDb.exec('COMMIT'); return value; }
      catch (error) { try { this.sqliteDb.exec('ROLLBACK'); } catch {} throw error; }
      finally { this.inTransaction = false; }
    });
    this.queue = run.catch(() => {});
    return run;
  }

  async get(sql, ...params) { return this.prepare(sql).get(...params); }
  async all(sql, ...params) { return this.prepare(sql).all(...params); }
  async run(sql, ...params) { return this.prepare(sql).run(...params); }

  // Fonctions SQL personnalisées (search.mjs : ba_fold). SQLite les enregistre sur la
  // connexion ; PostgreSQL les reçoit par DDL (voir search.mjs), donc sans effet ici.
  function(name, options, fn) {
    if (this.engine === 'sqlite') this.sqliteDb.function(name, options, fn);
  }
  async close() {
    if (this.engine === 'postgres') { await this.pool.end(); return; }
    // Drainer la file : une opération mise en file (audit, notification) ne doit
    // pas échouer « database is not open » parce que le test a fermé entre-temps.
    await this.queue.catch(() => {});
    this.sqliteDb.close();
  }
}

// Crée l'adaptateur : PostgreSQL quand DATABASE_URL est posée, SQLite sinon.
// `sqliteDb` permet d'envelopper un DatabaseSync existant (tests, `:memory:`).
export function createDatabase({ databaseUrl, dbPath, sqliteDb = null } = {}) {
  if (typeof databaseUrl === 'string' && databaseUrl) {
    const pool = new Pool({ connectionString: databaseUrl, max: 10 });
    // Une connexion au repos peut être fermée par le serveur (redémarrage de PostgreSQL, coupure réseau,
    // base jetable supprimée à la fin d'un test). Le pool la retire lui-même et en rouvre une à la
    // demande suivante. Sans écouteur, cet événement « error » ferait tomber tout le processus du
    // portail (comportement documenté de `pg`). On garde une trace courte, sans adresse ni requête.
    pool.on('error', error => { console.error(`PostgreSQL : connexion au repos fermée par le serveur (${error?.code ?? 'sans code'}); le pool en rouvrira une.`); });
    return new Database({ engine: 'postgres', pool });
  }
  const db = sqliteDb ?? new DatabaseSync(dbPath, { enableForeignKeyConstraints: true, enableDoubleQuotedStringLiterals: false, allowExtension: false, timeout: 5000 });
  return new Database({ engine: 'sqlite', sqliteDb: db });
}

// Enveloppe un DatabaseSync brut (ou passe l'adaptateur tel quel).
export function toDatabase(value) {
  if (!value) throw new Error('db requis');
  if (value instanceof Database) return value;
  if (typeof value.prepare === 'function' && typeof value.exec === 'function') return new Database({ engine: 'sqlite', sqliteDb: value });
  throw new Error('db invalide');
}
