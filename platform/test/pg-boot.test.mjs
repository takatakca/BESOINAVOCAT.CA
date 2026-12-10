// Démarrage réel du portail sur PostgreSQL (seulement quand BA_PG_TEST_URL est posée) :
// le serveur crée son schéma, annonce `databaseEngine: "postgres"`, et chaque table porte la
// colonne d'ordre d'insertion vers laquelle `rowid` est traduit. Base jetable, créée puis supprimée ici.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ORDER_COLUMN } from '../lib/db.mjs';

const PG_URL = process.env.BA_PG_TEST_URL || null;
const SERVER = fileURLToPath(new URL('../server.mjs', import.meta.url));

async function freePort() {
  const probe = createServer(); probe.listen(0, '127.0.0.1'); await once(probe, 'listening');
  const { port } = probe.address(); await new Promise(resolve => probe.close(resolve)); return port;
}

test('sans BA_PG_TEST_URL, le démarrage sur PostgreSQL n\'est pas vérifié ici', { skip: Boolean(PG_URL) }, () => {
  assert.equal(PG_URL, null);
});

if (PG_URL) {
  test('le portail démarre sur une base PostgreSQL vide, redémarre dessus, et chaque table a sa colonne d\'ordre', async t => {
    const { default: pg } = await import('pg');
    const name = `ba_pg_boot_${process.pid}_${Date.now()}`;
    const admin = new pg.Client({ connectionString: PG_URL });
    await admin.connect();
    await admin.query(`CREATE DATABASE ${name}`);
    const url = new URL(PG_URL); url.pathname = `/${name}`;
    const root = await mkdtemp(path.join(tmpdir(), 'ba-pg-boot-'));
    const children = [];
    t.after(async () => {
      for (const child of children) if (child.exitCode === null) { child.kill('SIGTERM'); await once(child, 'exit'); }
      await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
      await admin.end();
      await rm(root, { recursive: true, force: true });
    });
    async function boot() {
      const port = await freePort();
      const child = spawn(process.execPath, [SERVER], { cwd: root, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'],
        // Comme en production : le module des demandes (intake) est actif. C'est lui qui a fait
        // planter le démarrage du 10 décembre 2026 (INSERT OR IGNORE passé par exec).
        env: { PATH: process.env.PATH, HOST: '127.0.0.1', PORT: String(port), DATABASE_URL: url.href, DATABASE_PATH: path.join(root, 'platform.sqlite'), BLOB_DIR: path.join(root, 'blobs'),
          BESOINAVOCAT_INTAKE_ALLOWED_ORIGINS: '["https://besoinavocat.ca"]' } });
      children.push(child);
      let out = '';
      child.stdout.on('data', chunk => { out += chunk; });
      child.stderr.on('data', chunk => { out += chunk; });
      const deadline = Date.now() + 30000;
      for (;;) {
        if (child.exitCode !== null) throw new Error(`le serveur s'est arrêté (${child.exitCode}) :\n${out}`);
        let health = null;
        try {
          const response = await fetch(`http://127.0.0.1:${port}/api/health`);
          if (response.status === 200) health = await response.json();
        } catch {}
        if (health) {
          // Le schéma est créé après l'ouverture du port : le serveur doit encore être en vie ensuite.
          await new Promise(resolve => setTimeout(resolve, 3000));
          if (child.exitCode !== null) throw new Error(`le serveur s'est arrêté après le démarrage (${child.exitCode}) :\n${out}`);
          assert.doesNotMatch(out, /syntax error|ERR_UNHANDLED_REJECTION|UnhandledPromiseRejection/iu, out);
          return { child, health };
        }
        if (Date.now() > deadline) throw new Error(`pas de réponse de /api/health :\n${out}`);
        await new Promise(resolve => setTimeout(resolve, 200));
      }
    }
    const first = await boot();
    assert.equal(first.health.status, 'ok');
    assert.equal(first.health.databaseEngine, 'postgres');
    assert.equal(first.health.intakeConfigured, true);
    const client = new pg.Client({ connectionString: url.href });
    await client.connect();
    try {
      // Le schéma est créé en file après l'ouverture du port : attendre qu'il ne grandisse plus.
      const list = async () => (await client.query("SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY 1")).rows.map(r => r.table_name);
      let tables = await list();
      for (let stable = 0, tries = 0; stable < 3 && tries < 100; tries++) {
        await new Promise(resolve => setTimeout(resolve, 300));
        const next = await list();
        stable = next.length === tables.length ? stable + 1 : 0;
        tables = next;
      }
      assert.ok(tables.length >= 10, `schéma créé (${tables.length} tables)`);
      assert.ok(tables.includes('audit_events') && tables.includes('documents') && tables.includes('document_pages'));
      const withOrder = new Set((await client.query('SELECT table_name FROM information_schema.columns WHERE table_schema=$1 AND column_name=$2', ['public', ORDER_COLUMN])).rows.map(r => r.table_name));
      assert.deepEqual(tables.filter(table => !withOrder.has(table)), [], 'toutes les tables ont la colonne d\'ordre');
      // Second démarrage sur la même base (redémarrage après bascule) : le schéma est rejoué sans erreur.
      first.child.kill('SIGTERM'); await once(first.child, 'exit');
      const second = await boot();
      assert.equal(second.health.databaseEngine, 'postgres');
      const again = await list();
      assert.deepEqual(tables.filter(table => !again.includes(table)), [], 'aucune table perdue au redémarrage');
      // La ligne écrite par INSERT OR IGNORE au démarrage existe, une seule fois, après deux démarrages.
      assert.ok(tables.includes('ba_intake_meta'));
      assert.deepEqual((await client.query("SELECT value FROM ba_intake_meta WHERE name='schema_version'")).rows, [{ value: '3' }]);
    } finally { await client.end(); }
  });
}
