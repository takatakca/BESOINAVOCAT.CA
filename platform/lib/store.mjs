import { createHash, randomUUID } from 'node:crypto';
import { mkdirSync, realpathSync, lstatSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { HttpError, checkFileContent, checkFileName, externalIdentifier, identifier, invalid } from './validation.mjs';
import { createCorpusSupport } from './corpus.mjs';
import { createStructuredSearch } from './search.mjs';
import { createDatabase, stripNul } from './db.mjs';
import { SEAL_OVERHEAD as SEAL_OVERHEAD_BYTES, isSealed, openBlob, sealBlob } from './blob-crypto.mjs';

const now = () => new Date().toISOString();
const digest = value => createHash('sha256').update(value).digest('hex');
const missing = () => new HttpError(404, 'NOT_FOUND', 'Élément introuvable ou non accessible.');
const ROLES = ['owner', 'lawyer', 'client'];

// Couche magasin asynchrone (lib/db.mjs) : PostgreSQL quand DATABASE_URL est posée, SQLite sinon.
// SQL LIKE is a literal, escaped substring search; no relevance, OCR or embeddings.
export function createStore({ dbPath, blobDir, blobKey = null, databaseUrl = null }) {
  if (typeof dbPath !== 'string' || typeof blobDir !== 'string' || !blobDir) throw new Error('dbPath and blobDir are required');
  if (!databaseUrl && dbPath !== ':memory:') mkdirSync(dirname(resolve(dbPath)), { recursive: true, mode: 0o700 });
  mkdirSync(resolve(blobDir), { recursive: true, mode: 0o700 });
  const blobRoot = realpathSync(resolve(blobDir));
  const db = createDatabase({ databaseUrl, dbPath });
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS cases (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, title TEXT NOT NULL, reference TEXT NOT NULL,
      createdAt TEXT NOT NULL, createdBy TEXT NOT NULL, UNIQUE(tenantId,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS members (
      tenantId TEXT NOT NULL, caseId TEXT NOT NULL, subject TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('owner','lawyer','client')),
      PRIMARY KEY(tenantId,caseId,subject), FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS documents (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT NOT NULL,
      rootDocumentId TEXT NOT NULL, versionOf TEXT, versionNumber INTEGER NOT NULL CHECK(versionNumber>0),
      name TEXT NOT NULL, mimeType TEXT NOT NULL, sha256 TEXT NOT NULL, bytes INTEGER NOT NULL CHECK(bytes>0),
      sourceType TEXT NOT NULL CHECK(sourceType IN ('original','declaration','analyse','ocr')),
      sourceReference TEXT NOT NULL, extractedText TEXT NOT NULL,
      reviewStatus TEXT NOT NULL CHECK(reviewStatus IN ('a_verifier','controle_visuel')),
      createdAt TEXT NOT NULL, createdBy TEXT NOT NULL,
      UNIQUE(tenantId,caseId,id), UNIQUE(tenantId,caseId,rootDocumentId,versionNumber),
      FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id),
      FOREIGN KEY(tenantId,caseId,versionOf) REFERENCES documents(tenantId,caseId,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS messages (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT NOT NULL,
      authorSubject TEXT NOT NULL, body TEXT NOT NULL, createdAt TEXT NOT NULL,
      FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS time_entries (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT NOT NULL,
      authorSubject TEXT NOT NULL, description TEXT NOT NULL, minutes INTEGER NOT NULL CHECK(minutes BETWEEN 1 AND 1440),
      status TEXT NOT NULL CHECK(status IN ('submitted','approved')), createdAt TEXT NOT NULL,
      approvedAt TEXT, approvedBy TEXT,
      CHECK((status='submitted' AND approvedAt IS NULL AND approvedBy IS NULL) OR
            (status='approved' AND approvedAt IS NOT NULL AND approvedBy IS NOT NULL)),
      FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS audit_events (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, subject TEXT NOT NULL, caseId TEXT,
      action TEXT NOT NULL, targetId TEXT, createdAt TEXT NOT NULL, details TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS documents_case ON documents(tenantId,caseId,createdAt);
    CREATE INDEX IF NOT EXISTS documents_same_content ON documents(tenantId,caseId,sha256);
    CREATE INDEX IF NOT EXISTS messages_case ON messages(tenantId,caseId,createdAt);
    CREATE INDEX IF NOT EXISTS time_case ON time_entries(tenantId,caseId,createdAt);
    -- Lot 102 : la copie de mes renseignements (lot 95) lit ce qu'une personne a écrit, tous dossiers confondus.
    CREATE INDEX IF NOT EXISTS messages_author ON messages(tenantId,authorSubject,createdAt);
    CREATE INDEX IF NOT EXISTS time_author ON time_entries(tenantId,authorSubject,createdAt);
    -- Lot 77 : le journal grossit à chaque ouverture de dossier. Sans index, la liste des dossiers (non-lus) et
    -- « Sécurité de mon compte » relisaient tout le journal à chaque appel (1,5 s pour 200 000 lignes).
    CREATE INDEX IF NOT EXISTS audit_case_action ON audit_events(tenantId,caseId,action,subject,createdAt);
    CREATE INDEX IF NOT EXISTS audit_case_time ON audit_events(tenantId,caseId,createdAt);
    -- Lot 79 : « Sécurité de mon compte » lit quelques actions rares parmi des milliers de « case.read » : index par action.
    DROP INDEX IF EXISTS audit_subject_time;
    CREATE INDEX IF NOT EXISTS audit_subject_action ON audit_events(tenantId,subject,action,createdAt);
    CREATE INDEX IF NOT EXISTS audit_action_time ON audit_events(tenantId,action,createdAt);
    CREATE INDEX IF NOT EXISTS members_subject ON members(tenantId,subject);
    CREATE TRIGGER IF NOT EXISTS immutable_document_update BEFORE UPDATE ON documents BEGIN SELECT RAISE(ABORT,'document_versions_are_immutable'); END;
    CREATE TRIGGER IF NOT EXISTS immutable_document_delete BEFORE DELETE ON documents BEGIN SELECT RAISE(ABORT,'document_versions_are_immutable'); END;
    CREATE TRIGGER IF NOT EXISTS immutable_audit_update BEFORE UPDATE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_is_append_only'); END;
    CREATE TRIGGER IF NOT EXISTS immutable_audit_delete BEFORE DELETE ON audit_events BEGIN SELECT RAISE(ABORT,'audit_is_append_only'); END;
  `);
  const sql = statement => db.prepare(statement);
  const transaction = fn => db.transaction(fn);
  async function audit(user, caseId, action, targetId = null, details = {}) {
    await sql('INSERT INTO audit_events VALUES (?,?,?,?,?,?,?,?)').run(randomUUID(), user.tenantId, user.subject, caseId, action, targetId, now(), JSON.stringify(details));
  }
  const accountTables = async () => (await sql("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('client_accounts','lawyer_accounts')").all()).map(r => r.name);
  async function people(tenantId, caseId) {
    const have = await accountTables();
    const nameOf = have.length ? `COALESCE(${have.includes('lawyer_accounts') ? 'l.name,' : ''}${have.includes('client_accounts') ? 'c.name,' : ''}NULL) AS name` : 'NULL AS name';
    const joins = `${have.includes('client_accounts') ? ' LEFT JOIN client_accounts c ON c.subject=m.subject AND c.tenantId=m.tenantId' : ''}${have.includes('lawyer_accounts') ? ' LEFT JOIN lawyer_accounts l ON l.subject=m.subject AND l.tenantId=m.tenantId' : ''}`;
    // Lot 58 : un avocat dont le numéro du Barreau a été vérifié par l'équipe porte barVerified (rien d'autre n'est montré).
    // Lot 76 : l'avocat du dossier dont le numéro n'est pas encore vérifié porte barVerified: false (la personne cliente le voit).
    const verified = have.includes('lawyer_accounts') && (await sql('PRAGMA table_info(lawyer_accounts)').all()).some(c => c.name === 'barVerifiedAt') ? ', (l.barVerifiedAt IS NOT NULL) AS barVerified, (l.subject IS NOT NULL AND l.active=1) AS hasLawyerAccount' : '';
    const rows = await sql(`SELECT m.subject, m.role, ${nameOf}${verified} FROM members m${joins} WHERE m.tenantId=? AND m.caseId=? ORDER BY m.role, m.subject`).all(tenantId, caseId);
    return Object.fromEntries(rows.map(r => [r.subject, { role: r.role, name: r.name || null, ...(['owner', 'lawyer'].includes(r.role) && r.barVerified ? { barVerified: true } : r.role === 'lawyer' && r.hasLawyerAccount ? { barVerified: false } : {}) }]));
  }
  // Lot 33 : noms d'un ensemble de personnes hors dossier (console Équipe), même source que people().
  async function names(tenantId, subjects) {
    const wanted = [...new Set((subjects || []).filter(Boolean))];
    const have = await accountTables();
    if (!wanted.length || !have.length) return {};
    const out = {};
    for (const table of have) {
      for (const row of await sql(`SELECT subject, name FROM ${table} WHERE tenantId=? AND subject IN (${wanted.map(() => '?').join(',')})`).all(tenantId, ...wanted)) if (row.name && !out[row.subject]) out[row.subject] = row.name;
    }
    return out;
  }
  async function access(user, caseId, allowed = ROLES) {
    identifier(caseId);
    const row = await sql(`SELECT c.*,m.role FROM cases c JOIN members m ON c.tenantId=m.tenantId AND c.id=m.caseId
      WHERE c.id=? AND c.tenantId=? AND m.subject=?`).get(caseId, user.tenantId, user.subject);
    if (!row) { await audit(user, caseId, 'access.denied'); throw missing(); }
    if (!allowed.includes(row.role)) { await audit(user, caseId, 'role.denied'); throw new HttpError(403, 'FORBIDDEN', 'Votre rôle ne permet pas cette action.'); }
    return row;
  }
  function publicCase(row) {
    return { id: row.id, title: row.title, reference: row.reference, createdAt: row.createdAt, createdBy: row.createdBy, role: row.role };
  }
  let corpus;
  async function publicDocument(row) {
    const { tenantId, extractedText, ...rest } = row;
    const sameContent = (await sql('SELECT id FROM documents WHERE tenantId=? AND caseId=? AND sha256=? ORDER BY rowid').all(row.tenantId, row.caseId, row.sha256)).map(item => item.id);
    return { ...rest, downloadUrl: `/api/cases/${row.caseId}/documents/${row.id}/download`,
      extractionMethod: extractedText ? 'user_supplied' : 'none', extractionVerified: false,
      reviewAssertedBy: row.createdBy, reviewIsCertification: false,
      duplicateOf: sameContent[0] === row.id ? null : (sameContent[0] || null),
      sameHashDocumentIds: sameContent.filter(id => id !== row.id),
      deduplicationScope: 'same_bytes_in_this_case_only', ...(await corpus.metadata(row)) };
  }
  const publicRow = row => { const { tenantId, ...value } = row; return value; };
  function filePath(tenantId, sha256, create = false) {
    if (!/^[0-9a-f]{64}$/u.test(sha256)) throw new Error('Invalid stored SHA');
    const tenantRoot = join(blobRoot, digest(tenantId));
    if (create) mkdirSync(tenantRoot, { recursive: true, mode: 0o700 });
    const stat = lstatSync(tenantRoot);
    if (stat.isSymbolicLink() || !stat.isDirectory() || realpathSync(tenantRoot) !== tenantRoot) throw new Error('Unsafe blob directory');
    const path = join(tenantRoot, sha256);
    try { if (lstatSync(path).isSymbolicLink() || !lstatSync(path).isFile()) throw new Error('Unsafe blob file'); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
    return path;
  }
  // Returns the plaintext of a stored document. Sealed files (see blob-crypto.mjs) need the key;
  // plaintext files written before encryption was enabled remain readable.
  function readBlob(tenantId, hash, size) {
    const stored = readFileSync(filePath(tenantId, hash));
    let content = stored;
    if (isSealed(stored) && stored.length === size + SEAL_OVERHEAD_BYTES) {
      if (!blobKey) throw new HttpError(503, 'DOCUMENT_KEY_UNAVAILABLE', 'Ce document est chiffré et la clé n’est pas configurée sur le serveur.');
      try { content = openBlob(blobKey, stored, digest(tenantId), hash); }
      catch { throw new HttpError(409, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du fichier a échoué.'); }
    }
    if (content.length !== size || digest(content) !== hash) throw new HttpError(409, 'INTEGRITY_ERROR', 'Le contrôle d’intégrité du fichier a échoué.');
    return content;
  }
  function putBlob(tenantId, data, hash) {
    const path = filePath(tenantId, hash, true);
    try { writeFileSync(path, blobKey ? sealBlob(blobKey, data, digest(tenantId), hash) : data, { flag: 'wx', mode: 0o600 }); }
    catch (error) { if (error.code !== 'EEXIST') throw error; }
    try { readBlob(tenantId, hash, data.length); }
    catch { throw new Error('Stored blob integrity failure'); }
  }
  corpus = createCorpusSupport({ db, access, audit, putBlob, publicDocument });
  const structuredSearch = createStructuredSearch({ db, access, audit, publicDocument });
  let closed = false;
  let uploadGuard = null;
  return {
    // Crochet posé par le serveur (lib/billing.mjs); appelé dans la transaction, avant l'écriture d'une pièce.
    setUploadGuard(fn) { uploadGuard = typeof fn === 'function' ? fn : null; },
    db, access, audit, documentPages: corpus.documentPages, importCorpus: corpus.importCorpus, searchStructured: structuredSearch.searchStructured,
    close() { if (!closed) { closed = true; return db.close(); } return undefined; },
    // Trusted deployment/test operation only. It is deliberately NOT an HTTP route.
    async provisionMembership({ tenantId, caseId, subject, role }) {
      if (!externalIdentifier(tenantId) || !externalIdentifier(subject) || !ROLES.includes(role)) throw invalid();
      identifier(caseId);
      if (!await sql('SELECT id FROM cases WHERE tenantId=? AND id=?').get(tenantId, caseId)) throw missing();
      return transaction(async () => {
        await sql(`INSERT INTO members VALUES (?,?,?,?) ON CONFLICT(tenantId,caseId,subject) DO UPDATE SET role=excluded.role`).run(tenantId, caseId, subject, role);
        await audit({ tenantId, subject: 'system:membership-provision' }, caseId, 'membership.provisioned', subject, { role });
      });
    },
    // Lot 21 : « nouveautés » par dossier = pièces et messages d'autres personnes arrivés depuis la dernière fois que
    // cette personne a ouvert le dossier (dernier événement `case.read` du journal). Rien n'est stocké en plus : le journal
    // existant suffit, et ouvrir le dossier remet le compte à zéro de lui-même.
    // Lot 25 : qui est qui dans le dossier. Les noms viennent des comptes (client_accounts, lawyer_accounts, même base),
    // le rôle de la table members; un membre sans compte garde son identifiant. Les tables de comptes sont créées par
    // leurs modules : sans elles (magasin seul, tests unitaires), la liste se limite aux rôles.
    people, names,
    async listCases(user) {
      const lastRead = `(SELECT MAX(a.createdAt) FROM audit_events a WHERE a.tenantId=c.tenantId AND a.caseId=c.id AND a.subject=m.subject AND a.action='case.read')`;
      const rows = await sql(`SELECT c.*,m.role,
          (SELECT COUNT(*) FROM documents d WHERE d.tenantId=c.tenantId AND d.caseId=c.id AND d.createdBy<>m.subject AND d.createdAt>COALESCE(${lastRead},'')) AS newDocuments,
          (SELECT COUNT(*) FROM messages g WHERE g.tenantId=c.tenantId AND g.caseId=c.id AND g.authorSubject<>m.subject AND g.createdAt>COALESCE(${lastRead},'')) AS newMessages
        FROM cases c JOIN members m ON c.tenantId=m.tenantId AND c.id=m.caseId
        WHERE c.tenantId=? AND m.subject=? ORDER BY c.createdAt,c.id`).all(user.tenantId, user.subject);
      const out = [];
      for (const row of rows) {
        // Lot 30 : pour l'avocat ou le responsable, la personne cliente du dossier (nom de compte si elle en a un).
        const who = ['owner', 'lawyer'].includes(row.role) ? Object.entries(await people(user.tenantId, row.id)).find(([, p]) => p.role === 'client') : null;
        out.push({ ...publicCase(row), unread: { documents: row.newDocuments, messages: row.newMessages, total: row.newDocuments + row.newMessages }, client: who ? { subject: who[0], name: who[1].name } : null });
      }
      return out;
    },
    // Annuaire des clients (lot 17b) : les personnes « client » des dossiers où l'on est avocat ou responsable, regroupées
    // par compte, avec leurs dossiers et la dernière activité (pièce ou message). Les comptes et profils viennent des
    // tables des autres modules (client_accounts, case_profiles), créées au démarrage par createApp.
    async listClients(user) {
      const rows = await sql(`SELECT m.subject, c.id AS caseId, c.title, c.reference, c.createdAt, a.name, a.email, p.domain, p.status,
          (SELECT MAX(x.createdAt) FROM (SELECT createdAt FROM documents d WHERE d.tenantId=c.tenantId AND d.caseId=c.id
            UNION ALL SELECT createdAt FROM messages g WHERE g.tenantId=c.tenantId AND g.caseId=c.id) x) AS lastActivity
        FROM members me JOIN cases c ON c.tenantId=me.tenantId AND c.id=me.caseId
        JOIN members m ON m.tenantId=c.tenantId AND m.caseId=c.id AND m.role='client'
        LEFT JOIN client_accounts a ON a.subject=m.subject AND a.tenantId=c.tenantId
        LEFT JOIN case_profiles p ON p.tenantId=c.tenantId AND p.caseId=c.id
        WHERE me.tenantId=? AND me.subject=? AND me.role IN ('owner','lawyer') ORDER BY c.createdAt,c.id`).all(user.tenantId, user.subject);
      const people = new Map();
      for (const row of rows) {
        const entry = people.get(row.subject) ?? { subject: row.subject, name: row.name || null, email: row.email || null, since: row.createdAt, lastActivity: null, cases: [] };
        entry.cases.push({ id: row.caseId, title: row.title, reference: row.reference, createdAt: row.createdAt, domain: row.domain || null, status: row.status || 'preparation', lastActivity: row.lastActivity || null });
        if (row.createdAt < entry.since) entry.since = row.createdAt;
        if (row.lastActivity && (!entry.lastActivity || row.lastActivity > entry.lastActivity)) entry.lastActivity = row.lastActivity;
        people.set(row.subject, entry);
      }
      return [...people.values()].sort((a, b) => (b.lastActivity || b.since).localeCompare(a.lastActivity || a.since));
    },
    async createCase(user, value) {
      return transaction(async () => {
        const id = randomUUID(), createdAt = now();
        await sql('INSERT INTO cases VALUES (?,?,?,?,?,?)').run(id, user.tenantId, value.title, value.reference, createdAt, user.subject);
        await sql('INSERT INTO members VALUES (?,?,?,?)').run(user.tenantId, id, user.subject, 'client');
        await audit(user, id, 'case.created', id);
        return { id, title: value.title, reference: value.reference, createdAt, createdBy: user.subject, role: 'client' };
      });
    },
    async details(user, caseId) {
      const item = await access(user, caseId);
      const args = [user.tenantId, caseId];
      const documents = await Promise.all((await sql('SELECT * FROM documents WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(row => publicDocument(row)));
      const messages = (await sql('SELECT * FROM messages WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(publicRow);
      const timeEntries = (await sql('SELECT * FROM time_entries WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(publicRow);
      await audit(user, caseId, 'case.read', caseId);
      return { case: publicCase(item), documents, messages, timeEntries, people: await people(user.tenantId, caseId) };
    },
    // Certification passe 1 (lenteurs Chronologie ~10–15 s) : la chronologie n'a besoin
    // que de quelques colonnes par pièce (nom, date, version, état, auteur). details()
    // décore chaque pièce (même empreinte, métadonnées d'import) avec une requête par
    // pièce, sérialisées par la file de l'adaptateur — 1 024 pièces = 1 024 requêtes
    // supplémentaires avant même d'afficher la chronologie. Ce chemin léger lit les
    // colonnes utiles en trois requêtes et laisse details() au centre de commandement.
    async timelineData(user, caseId) {
      const item = await access(user, caseId);
      const args = [user.tenantId, caseId];
      const documents = (await sql('SELECT id,name,createdAt,versionNumber,reviewStatus,createdBy FROM documents WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(publicRow);
      const messages = (await sql('SELECT * FROM messages WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(publicRow);
      const timeEntries = (await sql('SELECT * FROM time_entries WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(...args)).map(publicRow);
      await audit(user, caseId, 'case.read', caseId);
      return { case: publicCase(item), documents, messages, timeEntries, people: await people(user.tenantId, caseId), role: item.role };
    },
    async addDocument(user, caseId, value) {
      await access(user, caseId);
      checkFileName(value.name);
      checkFileContent(value.mimeType, value.bytes);
      return transaction(async () => {
        let previous = null;
        if (value.versionOf) {
          previous = await sql('SELECT * FROM documents WHERE id=? AND tenantId=? AND caseId=?').get(value.versionOf, user.tenantId, caseId);
          if (!previous) throw missing();
          const latest = await sql('SELECT MAX(versionNumber) AS n FROM documents WHERE tenantId=? AND caseId=? AND rootDocumentId=?').get(user.tenantId, caseId, previous.rootDocumentId);
          if (latest.n !== previous.versionNumber) throw new HttpError(409, 'VERSION_CONFLICT', 'Une version plus récente existe déjà.');
        }
        const id = randomUUID(), hash = digest(value.bytes), createdAt = now();
        // Forfait du compte qui paie le dossier (lib/billing.mjs) : vidéos, espace du compte. Lève une erreur 402.
        const guard = uploadGuard ? await uploadGuard(user, caseId, { bytes: value.bytes.length, hash, mimeType: value.mimeType }) : null;
        await corpus.checkQuota(user, caseId, value.bytes.length, hash, guard?.accountQuota === true);
        putBlob(user.tenantId, value.bytes, hash);
        await sql('INSERT INTO documents VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run(
          id, user.tenantId, caseId, previous?.rootDocumentId || id, value.versionOf,
          previous ? previous.versionNumber + 1 : 1, value.name, value.mimeType, hash, value.bytes.length,
          value.sourceType, value.sourceReference, stripNul(value.extractedText), value.reviewStatus, createdAt, user.subject,
        );
        await audit(user, caseId, 'document.version_added', id, { sha256: hash, versionOf: value.versionOf, reviewStatus: value.reviewStatus });
        return publicDocument(await sql('SELECT * FROM documents WHERE id=? AND tenantId=? AND caseId=?').get(id, user.tenantId, caseId));
      });
    },
    async download(user, caseId, documentId) {
      await access(user, caseId); identifier(documentId);
      const row = await sql('SELECT * FROM documents WHERE id=? AND tenantId=? AND caseId=?').get(documentId, user.tenantId, caseId);
      if (!row) throw missing();
      const content = readBlob(user.tenantId, row.sha256, row.bytes);
      await audit(user, caseId, 'document.downloaded', documentId, { sha256: row.sha256 });
      return { document: await publicDocument(row), content };
    },
    // Invitation sans inscription (décision de Matt, 10 décembre 2026) : l'invité ouvre directement le dossier, en
    // lecture seule. Appelé seulement par lib/lawyer-accounts.mjs APRÈS validation du code d'invitation; aucune
    // habilitation de membre n'est créée. Dernière version de chaque pièce, métadonnées minimales (jamais le texte extrait).
    async guestDocuments(tenantId, caseId) {
      return (await sql(`SELECT d.id, d.name, d.mimeType, d.bytes, d.createdAt, d.versionNumber, d.reviewStatus FROM documents d
        JOIN (SELECT rootDocumentId, MAX(versionNumber) AS n FROM documents WHERE tenantId=? AND caseId=? GROUP BY rootDocumentId) l
          ON d.rootDocumentId=l.rootDocumentId AND d.versionNumber=l.n
        WHERE d.tenantId=? AND d.caseId=? ORDER BY d.createdAt, d.id`).all(tenantId, caseId, tenantId, caseId))
        .map(row => ({ id: row.id, name: row.name, mimeType: row.mimeType, bytes: row.bytes, createdAt: row.createdAt, versionNumber: row.versionNumber, reviewStatus: row.reviewStatus }));
    },
    async guestDownload(tenantId, caseId, documentId) {
      identifier(documentId);
      const row = await sql('SELECT * FROM documents WHERE id=? AND tenantId=? AND caseId=?').get(documentId, tenantId, caseId);
      if (!row) throw missing();
      const content = readBlob(tenantId, row.sha256, row.bytes);
      await audit({ tenantId, subject: 'guest' }, caseId, 'invitation.guest_downloaded', documentId, { sha256: row.sha256 });
      return { document: { id: row.id, name: row.name, sha256: row.sha256, bytes: row.bytes }, content };
    },
    // Dernière version de chaque pièce, dans l'ordre de dépôt de la première version (paquet prêt à déposer, lib/court-package.mjs).
    async packageDocuments(user, caseId) {
      const item = await access(user, caseId);
      const rows = await sql(`SELECT d.* FROM documents d
        JOIN (SELECT rootDocumentId, MAX(versionNumber) AS n FROM documents WHERE tenantId=? AND caseId=? GROUP BY rootDocumentId) l
          ON d.rootDocumentId=l.rootDocumentId AND d.versionNumber=l.n
        JOIN documents r ON r.id=d.rootDocumentId AND r.tenantId=d.tenantId AND r.caseId=d.caseId
        WHERE d.tenantId=? AND d.caseId=? ORDER BY r.createdAt, r.id`).all(user.tenantId, caseId, user.tenantId, caseId);
      await audit(user, caseId, 'case.court_package', caseId, { documents: rows.length, sha256: rows.map(row => row.sha256) });
      return {
        case: publicCase(item),
        documents: rows.map(row => ({ id: row.id, name: row.name, versionNumber: row.versionNumber, createdAt: row.createdAt, bytes: row.bytes, sha256: row.sha256 })),
        read: id => { const row = rows.find(candidate => candidate.id === id); if (!row) throw missing(); return readBlob(user.tenantId, row.sha256, row.bytes); },
      };
    },
    search(user, caseId, query) { return corpus.searchPages(user, caseId, query); },
    // Messages of the case after a given server time (ISO), or the last ones: polled by the video room's chat (lot 16).
    async listMessages(user, caseId, { after = null, limit = 50 } = {}) {
      await access(user, caseId);
      const rows = after
        ? await sql('SELECT * FROM messages WHERE tenantId=? AND caseId=? AND createdAt>? ORDER BY createdAt,id LIMIT ?').all(user.tenantId, caseId, after, limit)
        : (await sql('SELECT * FROM messages WHERE tenantId=? AND caseId=? ORDER BY createdAt DESC,id DESC LIMIT ?').all(user.tenantId, caseId, limit)).reverse();
      return rows.map(publicRow);
    },
    async addMessage(user, caseId, body) {
      await access(user, caseId);
      return transaction(async () => {
        const id = randomUUID(), createdAt = now();
        await sql('INSERT INTO messages VALUES (?,?,?,?,?,?)').run(id, user.tenantId, caseId, user.subject, body, createdAt);
        await audit(user, caseId, 'message.created', id);
        return { id, caseId, body, authorSubject: user.subject, createdAt };
      });
    },
    async submitTime(user, caseId, { description, minutes }) {
      await access(user, caseId);
      return transaction(async () => {
        const id = randomUUID(), createdAt = now();
        await sql('INSERT INTO time_entries VALUES (?,?,?,?,?,?,?,?,?,?)').run(id, user.tenantId, caseId, user.subject, description, minutes, 'submitted', createdAt, null, null);
        await audit(user, caseId, 'time.submitted', id, { minutes });
        return publicRow(await sql('SELECT * FROM time_entries WHERE id=? AND tenantId=? AND caseId=?').get(id, user.tenantId, caseId));
      });
    },
    async approveTime(user, caseId, timeId) {
      await access(user, caseId, ['owner', 'lawyer']); identifier(timeId);
      return transaction(async () => {
        const row = await sql('SELECT * FROM time_entries WHERE id=? AND tenantId=? AND caseId=?').get(timeId, user.tenantId, caseId);
        if (!row) throw missing();
        if (row.authorSubject === user.subject) throw new HttpError(403, 'SELF_APPROVAL_FORBIDDEN', 'Une autre personne habilitée doit valider cette déclaration.');
        if (row.status !== 'submitted') throw new HttpError(409, 'ALREADY_APPROVED', 'Cette déclaration de temps est déjà validée.');
        await sql("UPDATE time_entries SET status='approved',approvedAt=?,approvedBy=? WHERE id=? AND tenantId=? AND caseId=? AND status='submitted'").run(now(), user.subject, timeId, user.tenantId, caseId);
        await audit(user, caseId, 'time.approved', timeId, { minutes: row.minutes, authorSubject: row.authorSubject });
        return publicRow(await sql('SELECT * FROM time_entries WHERE id=? AND tenantId=? AND caseId=?').get(timeId, user.tenantId, caseId));
      });
    },
    async listAudit(user, caseId) {
      await access(user, caseId, ['owner', 'lawyer']);
      await audit(user, caseId, 'audit.read', caseId);
      return (await sql('SELECT * FROM audit_events WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(user.tenantId, caseId)).map(row => ({ ...publicRow(row), details: JSON.parse(row.details) }));
    },
  };
}
