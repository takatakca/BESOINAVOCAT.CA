#!/usr/bin/env node
// Migration SQLite -> PostgreSQL du portail BesoinAvocat (rejouable, idempotente).
// Copie les trois bases SQLite (dossiers, sessions, demandes) vers PostgreSQL, table par table,
// dans l'ordre `rowid` de la source. Chaque ligne reçoit son rang dans la colonne d'ordre explicite
// de l'adaptateur (`ba_rowid`), vers laquelle `rowid` est traduit : la chaîne du journal scellé et les
// `ORDER BY rowid` en dépendent, et `ctid` (adresse physique) ne garantit pas l'ordre d'insertion.
// Les caractères NUL (U+0000) des valeurs texte sont retirés à la copie, car PostgreSQL les refuse
// (décision de Matt du 9 décembre 2026) ; leur nombre est rapporté par table et par colonne, et la
// somme de contrôle de la source est calculée après ce retrait. Chaque table est recréée depuis son DDL
// source (traduit par l'adaptateur), vidée puis rechargée ; les index et les déclencheurs
// append-only sont recréés après le chargement. Chaque table est vérifiée par son nombre de lignes
// et par une somme sha256 canonique des lignes, source contre cible.
// Usage : node tools/migrate-sqlite-to-postgres.mjs --dossiers <platform.sqlite> --sessions <sessions.sqlite>
//   --intakes <intake.sqlite> --database-url <postgres://...> [--execute]
// Sans --execute : dry run, lit les sources et dit ce qui serait copié. Ne touche jamais aux fichiers
// SQLite sources (ouverts en lecture seule) et ne supprime rien côté PostgreSQL sauf les tables qu'il
// recrée lui-même. Les blobs restent sur disque (BLOB_DIR) et ne migrent pas.
import { createHash } from 'node:crypto';
import { lstatSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { createDatabase, ORDER_COLUMN, stripNul } from '../lib/db.mjs';

export const USAGE = 'node tools/migrate-sqlite-to-postgres.mjs --dossiers <platform.sqlite> --sessions <sessions.sqlite> --intakes <intake.sqlite> --database-url <postgres://...> [--execute]';

const BASES = [
  { flag: '--dossiers', key: 'dossiers' },
  { flag: '--sessions', key: 'sessions' },
  { flag: '--intakes', key: 'intakes' },
];

export function parseArgs(args) {
  const options = { execute: false };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--help') return { help: true };
    if (arg === '--execute') { if (options.execute) throw new Error('Duplicate flag --execute'); options.execute = true; continue; }
    const key = { '--dossiers': 'dossiers', '--sessions': 'sessions', '--intakes': 'intakes', '--database-url': 'databaseUrl' }[arg];
    if (!key) throw new Error(`Unknown argument ${arg}`);
    if (options[key] !== undefined) throw new Error(`Duplicate flag ${arg}`);
    const value = args[++i];
    if (!value || value.startsWith('--')) throw new Error(`${arg} needs a value`);
    options[key] = value;
  }
  for (const { flag, key } of BASES) if (!options[key]) throw new Error(`${flag} is required`);
  if (!options.databaseUrl) throw new Error('--database-url is required');
  return options;
}

// Forme canonique d'une ligne pour la somme de contrôle : clés triées, blobs en hexadécimal.
function canonical(row) {
  const out = {};
  for (const key of Object.keys(row).sort()) {
    const value = row[key];
    out[key] = value instanceof Uint8Array ? Buffer.from(value).toString('hex')
      : Buffer.isBuffer(value) ? value.toString('hex') : value;
  }
  return JSON.stringify(out);
}

function checksum(rows) {
  const hash = createHash('sha256');
  for (const row of rows) hash.update(canonical(row)).update('\n');
  return hash.digest('hex');
}

// Colonnes `INTEGER PRIMARY KEY AUTOINCREMENT` du DDL source (séquences d'identité à recaler après copie).
function autoincrementColumns(sql) {
  const columns = [];
  for (const match of sql.matchAll(/([A-Za-z_][A-Za-z0-9_]*)\s+INTEGER\s+PRIMARY\s+KEY\s+AUTOINCREMENT\b/gi)) columns.push(match[1]);
  return columns;
}

function readSource(file) {
  const stat = lstatSync(file);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(`${file} must be a regular file`);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const tables = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY rowid").all();
    const indexes = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='index' AND sql IS NOT NULL ORDER BY rowid").all();
    const triggers = db.prepare("SELECT name, sql FROM sqlite_master WHERE type='trigger' ORDER BY rowid").all();
    return { tables, indexes, triggers };
  } finally { db.close(); }
}

async function copyBase(label, file, target, execute) {
  const { tables, indexes, triggers } = readSource(file);
  const result = { base: label, file, mode: execute ? 'execute' : 'dry-run', tables: [] };
  // Lecture complète d'abord : la source ne change pas pendant la copie.
  const loaded = [];
  const source = new DatabaseSync(file, { readOnly: true });
  try {
    for (const table of tables) {
      const columns = source.prepare(`SELECT name FROM pragma_table_info('${table.name.replaceAll("'", "''")}')`).all().map(r => r.name);
      const rows = source.prepare(`SELECT * FROM "${table.name.replaceAll('"', '""')}" ORDER BY rowid`).all();
      // Retrait des caractères NUL des valeurs texte, compté par colonne (lignes touchées, caractères retirés).
      const nulRemoved = {};
      for (const row of rows) {
        for (const column of columns) {
          const value = row[column];
          const cleaned = stripNul(value);
          if (cleaned === value) continue;
          const entry = (nulRemoved[column] ??= { rows: 0, characters: 0 });
          entry.rows++; entry.characters += value.length - cleaned.length;
          row[column] = cleaned;
        }
      }
      loaded.push({ table, columns, rows, nulRemoved, sha256: checksum(rows) });
    }
  } finally { source.close(); }
  if (execute) {
    // Recréation depuis le DDL source (traduit par l'adaptateur) : rejouable à l'identique.
    // Les CREATE TABLE sont rejoués en plusieurs passes : une clé étrangère peut pointer vers
    // une table créée plus tard dans l'ordre sqlite_master.
    for (const { table } of loaded) await target.exec(`DROP TABLE IF EXISTS "${table.name.replaceAll('"', '""')}" CASCADE`);
    let remaining = loaded.map(l => l.table);
    for (let pass = 0; remaining.length && pass <= remaining.length; pass++) {
      const failed = [];
      for (const table of remaining) {
        try { await target.exec(table.sql); } catch { failed.push(table); }
      }
      if (!failed.length) { remaining = []; break; }
      remaining = failed;
    }
    if (remaining.length) throw new Error(`CREATE TABLE impossible pour ${remaining.map(t => t.name).join(', ')} (clé étrangère vers une table absente ?)`);
  }
  for (const { table, columns, rows, nulRemoved, sha256 } of loaded) {
    const entry = { table: table.name, rows: rows.length, sha256, nulRemoved, targetRows: null, targetSha256: null, ok: false };
    result.tables.push(entry);
    if (!execute) continue;
    if (rows.length) {
      // Identifiants NON cités : PostgreSQL replie les noms non cités en minuscules, comme
      // le fait déjà le DDL traduit par l'adaptateur ; citer "tenantId" chercherait une
      // colonne à casse mixte qui n'existe pas.
      // La colonne d'ordre reçoit le rang de la ligne dans l'ordre `rowid` de la source (1, 2, 3...).
      const insert = target.prepare(`INSERT INTO ${table.name} (${columns.join(',')},${ORDER_COLUMN}) VALUES (${columns.map((_, i) => `$${i + 1}`).join(',')},$${columns.length + 1})`);
      let rank = 0;
      for (const row of rows) await insert.run(...columns.map(c => row[c]), ++rank);
    }
    // La séquence de la colonne d'ordre repart après le dernier rang copié.
    await target.exec(`SELECT setval(pg_get_serial_sequence('${table.name}', '${ORDER_COLUMN}'), GREATEST(${rows.length}, 1), ${rows.length > 0})`);
    // Recaler les séquences d'identité (AUTOINCREMENT) sur le maximum copié.
    for (const column of autoincrementColumns(table.sql)) {
      await target.exec(`SELECT setval(pg_get_serial_sequence('${table.name}', '${column}'), COALESCE((SELECT MAX(${column}) FROM ${table.name}), 1), (SELECT COUNT(*) FROM ${table.name}) > 0)`);
    }
    // Relecture dans l'ordre de la colonne d'ordre : la somme prouve le contenu ET l'ordre.
    const back = await target.prepare(`SELECT * FROM ${table.name} ORDER BY ${ORDER_COLUMN}`).all();
    entry.targetRows = back.length;
    entry.targetSha256 = checksum(back.map(row => {
      // Les lignes PostgreSQL reviennent avec les clés remappées vers la casse d'origine par l'adaptateur.
      const out = {};
      for (const column of columns) out[column] = row[column];
      return out;
    }));
    entry.ok = entry.targetRows === entry.rows && entry.targetSha256 === entry.sha256;
    if (!entry.ok) throw new Error(`Vérification échouée pour ${label}.${table.name} : ${entry.targetRows}/${entry.rows} lignes, sha256 ${entry.targetSha256} contre ${entry.sha256}`);
  }
  if (execute) {
    // Index puis déclencheurs, après le chargement (plus rapide, et les gardes append-only ne
    // bloquent pas les INSERT).
    for (const index of indexes) await target.exec(index.sql);
    for (const trigger of triggers) await target.exec(trigger.sql);
  }
  return result;
}

export async function migrate({ dossiers, sessions, intakes, databaseUrl, execute = false }) {
  const target = createDatabase({ databaseUrl });
  try {
    await target.ready;
    const bases = [];
    for (const [label, file] of [['dossiers', dossiers], ['sessions', sessions], ['intakes', intakes]]) {
      bases.push(await copyBase(label, file, target, execute));
    }
    const tables = bases.flatMap(b => b.tables);
    return { mode: execute ? 'execute' : 'dry-run', bases,
      totalRows: tables.reduce((sum, t) => sum + t.rows, 0),
      nulCharactersRemoved: tables.reduce((sum, t) => sum + Object.values(t.nulRemoved).reduce((n, c) => n + c.characters, 0), 0),
      ok: tables.every(t => t.ok || !execute) };
  } finally { await target.close(); }
}

export function summary(result) {
  const lines = [`Mode: ${result.mode}`, `Tables: ${result.bases.flatMap(b => b.tables).length}`, `Lignes: ${result.totalRows}`,
    `Caractères NUL retirés: ${result.nulCharactersRemoved}`];
  for (const base of result.bases) {
    lines.push(`Base ${base.base} (${base.file}) :`);
    for (const table of base.tables) {
      lines.push(`  ${table.table}: ${table.rows} ligne(s)` + (table.targetRows === null ? '' : ` -> ${table.targetRows} ligne(s), sha256 ${table.targetSha256 === table.sha256 ? 'OK' : 'DIFFÉRENT'}`));
      for (const [column, removed] of Object.entries(table.nulRemoved)) lines.push(`    NUL retirés dans ${table.table}.${column}: ${removed.characters} caractère(s) sur ${removed.rows} ligne(s)`);
    }
  }
  return lines.join('\n');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let options;
  try { options = parseArgs(process.argv.slice(2)); }
  catch (error) { console.error(`${error.message}\n${USAGE}`); process.exit(2); }
  if (options.help) { console.log(USAGE); process.exit(0); }
  try {
    const result = await migrate(options);
    console.log(summary(result));
    process.exit(result.ok ? 0 : 1);
  } catch (error) { console.error(error.message); process.exit(1); }
}
