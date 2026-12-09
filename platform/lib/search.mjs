import { HttpError, identifier, invalid, text } from './validation.mjs';
import { toDatabase } from './db.mjs';

const STOPWORDS = new Set(('montre montrez moi nous affiche afficher affichez trouve trouver recherche rechercher cherche chercher donne donnez voir je veux voudrais svp stp s il te plait les le la des du de d un une aux au a et avec pour dans sur mon ma mes ce cet cette ces tous toutes quel quelle quels quelles est sont elle on me please show find the of for my').split(' '));
const SINGULAR = new Map(Object.entries({ factures: 'facture', reparations: 'reparation', courriels: 'courriel', messages: 'message', dossiers: 'dossier',
  documents: 'document', contrats: 'contrat', paiements: 'paiement', equipements: 'equipement', photos: 'photo', pieces: 'piece', dommages: 'dommage', baux: 'bail' }));

export function normalizeSearch(value) {
  return value.normalize('NFKD').replace(/\p{M}/gu, '').replace(/[œŒ]/gu, 'oe').replace(/[æÆ]/gu, 'ae')
    .toLocaleLowerCase('fr').replace(/[’‘]/gu, "'").replace(/\s+/gu, ' ');
}

export function structuredSearchInput(query, options = {}) {
  const normalized = text(query, 'Recherche', 200).trim();
  if (!options || typeof options !== 'object' || Array.isArray(options) || Object.keys(options).some(key => !['caseId', 'offset', 'limit', 'mode'].includes(key))) throw invalid('Option de recherche invalide.');
  const { caseId = null, offset = 0, limit = 25, mode = 'terms' } = options;
  if (caseId !== null) identifier(caseId);
  if (!Number.isSafeInteger(offset) || offset < 0 || offset > 100000 || !Number.isInteger(limit) || limit < 1 || limit > 50 || !['terms', 'literal'].includes(mode)) throw invalid('Pagination ou mode de recherche invalide.');
  const folded = normalizeSearch(normalized).trim();
  const tokens = folded.match(/[\p{L}\p{N}]+/gu) || [];
  const terms = mode === 'literal' ? [folded] : [...new Set(tokens.filter(token => !STOPWORDS.has(token)).map(token => SINGULAR.get(token) || token))];
  if (!tokens.length || !terms.length || terms.length > 12) throw invalid('Indiquez de 1 à 12 mots utiles à rechercher, par exemple « factures FournisseurDemo ».');
  return { query: normalized, caseId, offset, limit, mode, terms };
}

// Convert a normalized match offset back to the original UTF-16 position.
// This keeps excerpts correct after combining marks, ligatures and whitespace.
function originalOffset(value, target) {
  let original = 0, folded = 0, previousSpace = false;
  for (const point of value) {
    const transformed = normalizeSearch(point);
    for (const char of transformed) {
      if (char === ' ' && previousSpace) continue;
      if (folded >= target) return original;
      folded += char.length;
      previousSpace = char === ' ';
    }
    original += point.length;
  }
  return value.length;
}
function excerpt(value, folded, terms) {
  const positions = terms.map(term => folded.indexOf(term)).filter(index => index >= 0);
  const at = positions.length ? originalOffset(value, Math.min(...positions)) : 0;
  const start = Math.max(0, at - 100), end = Math.min(value.length, at + 320);
  return `${start ? '…' : ''}${value.slice(start, end)}${end < value.length ? '…' : ''}`;
}

// Folded (accent- and case-insensitive) copies of page and document text, computed once.
// Pages and documents are immutable (see the triggers in store.mjs and corpus.mjs), so a cached
// row never goes stale. Bump FOLD_VERSION whenever normalizeSearch changes. The cache is filled
// lazily at search time rather than by triggers, so other tools that open the database without the
// ba_fold function can still insert pages.
const FOLD_VERSION = 1;

export function createStructuredSearch({ db, access, audit, publicDocument }) {
  db = toDatabase(db);
  const sql = statement => db.prepare(statement);
  if (db.engine === 'postgres') {
    // PostgreSQL : ba_fold est un sur-ensemble du pli JS (unaccent replie aussi ø, ß, ł),
    // donc le préfiltre SQL ne peut pas rater un résultat que le re-contrôle JS retiendrait.
    db.exec(`CREATE EXTENSION IF NOT EXISTS unaccent;
      CREATE OR REPLACE FUNCTION instr(text, text) RETURNS integer LANGUAGE sql IMMUTABLE AS $$ SELECT strpos($1, $2) $$;
      CREATE OR REPLACE FUNCTION ba_fold(text) RETURNS text LANGUAGE sql IMMUTABLE AS $$ SELECT lower(unaccent($1)) $$;`);
  } else {
    db.function('ba_fold', { deterministic: true }, value => (typeof value === 'string' ? normalizeSearch(value) : ''));
  }
  db.exec(`
    CREATE TABLE IF NOT EXISTS search_folded_pages (tenantId TEXT NOT NULL, caseId TEXT NOT NULL, documentId TEXT NOT NULL,
      ordinal INTEGER NOT NULL, version INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(tenantId,caseId,documentId,ordinal)) STRICT;
    CREATE TABLE IF NOT EXISTS search_folded_documents (tenantId TEXT NOT NULL, caseId TEXT NOT NULL, documentId TEXT NOT NULL,
      version INTEGER NOT NULL, body TEXT NOT NULL, PRIMARY KEY(tenantId,caseId,documentId)) STRICT;`);
  // Purge de version paresseuse (une fois, au premier usage) : la fabrique reste synchrone.
  let purgePromise = null;
  const ensurePurged = () => (purgePromise ??= (async () => {
    await db.ready;
    await sql('DELETE FROM search_folded_pages WHERE version<>?').run(FOLD_VERSION);
    await sql('DELETE FROM search_folded_documents WHERE version<>?').run(FOLD_VERSION);
  })());
  const fillPages = sql(`INSERT OR IGNORE INTO search_folded_pages SELECT p.tenantId,p.caseId,p.documentId,p.ordinal,${FOLD_VERSION},ba_fold(p.text)
    FROM document_pages p WHERE p.tenantId=? AND NOT EXISTS (SELECT 1 FROM search_folded_pages f
      WHERE f.tenantId=p.tenantId AND f.caseId=p.caseId AND f.documentId=p.documentId AND f.ordinal=p.ordinal)`);
  const fillDocuments = sql(`INSERT OR IGNORE INTO search_folded_documents SELECT d.tenantId,d.caseId,d.id,${FOLD_VERSION},ba_fold(d.extractedText)
    FROM documents d WHERE d.tenantId=? AND NOT EXISTS (SELECT 1 FROM search_folded_documents f
      WHERE f.tenantId=d.tenantId AND f.caseId=d.caseId AND f.documentId=d.id)`);
  // Rows are never deleted, so equal counts mean the cache is complete for this tenant.
  const counts = sql(`SELECT (SELECT COUNT(*) FROM document_pages WHERE tenantId=?1) AS pages,
    (SELECT COUNT(*) FROM search_folded_pages WHERE tenantId=?1) AS foldedPages,
    (SELECT COUNT(*) FROM documents WHERE tenantId=?1) AS documents,
    (SELECT COUNT(*) FROM search_folded_documents WHERE tenantId=?1) AS foldedDocuments`);
  async function refreshFolded(tenantId) {
    await ensurePurged();
    const count = await counts.get(tenantId);
    if (count.pages !== count.foldedPages) await fillPages.run(tenantId);
    if (count.documents !== count.foldedDocuments) await fillDocuments.run(tenantId);
  }
  // SQL prefilter equivalent to the JavaScript match below: every term must appear in the body or the
  // metadata, and page hits also need one term in the page itself. JavaScript re-checks each row.
  const termClause = `(instr(f.body,?)>0 OR instr(ba_fold(d.name),?)>0 OR instr(ba_fold(d.sourceReference),?)>0 OR instr(ba_fold(COALESCE(i.category,'')),?)>0)`;
  async function searchStructured(user, query, options = {}) {
    const input = structuredSearchInput(query, options);
    if (input.caseId) await access(user, input.caseId);
    const scope = await sql(`SELECT c.id,c.title FROM cases c JOIN members m ON m.tenantId=c.tenantId AND m.caseId=c.id
      WHERE c.tenantId=? AND m.subject=? AND (? IS NULL OR c.id=?) ORDER BY c.id`).all(user.tenantId, user.subject, input.caseId, input.caseId);
    const params = [user.tenantId, user.subject, input.caseId, input.caseId];
    const scoped = `JOIN cases c ON c.id=d.caseId AND c.tenantId=d.tenantId
      JOIN members m ON m.caseId=d.caseId AND m.tenantId=d.tenantId
      LEFT JOIN document_imports i ON i.documentId=d.id AND i.tenantId=d.tenantId AND i.caseId=d.caseId
      WHERE d.tenantId=? AND m.subject=? AND (? IS NULL OR d.caseId=?)`;
    await refreshFolded(user.tenantId);
    const allTerms = input.terms.map(() => termClause).join(' AND ');
    const anyBody = input.terms.map(() => 'instr(f.body,?)>0').join(' OR ');
    const termParams = input.terms.flatMap(term => [term, term, term, term]);
    // Classement (certification passe 1, 2026-12-08) : avant, les résultats étaient triés
    // par dossier / pièce / page, sans aucune pertinence — le document cherché par son nom
    // (« 25 engagements », « Dossier financier et négociation A-Z ») se retrouvait enterré
    // sous les correspondances de texte (position 26/27). Rang : 0 titre identique à la
    // requête pliée, 1 titre qui commence par la requête, 2 titre qui contient tous les
    // termes, 3 titre qui contient au moins un terme, 4 texte seul. À rang égal, la
    // première occurrence du premier terme dans le titre, puis l'ordre stable
    // (dossier, pièce, page) pour une pagination déterministe.
    const foldedQuery = normalizeSearch(input.query);
    const nameHasAll = input.terms.map(() => 'instr(ba_fold(d.name),?)>0').join(' AND ');
    const nameHasAny = input.terms.map(() => 'instr(ba_fold(d.name),?)>0').join(' OR ');
    const rankExpr = `CASE WHEN ba_fold(d.name)=? THEN 0 WHEN instr(ba_fold(d.name),?)=1 THEN 1 WHEN ${nameHasAll} THEN 2 WHEN ${nameHasAny} THEN 3 ELSE 4 END`;
    const rankParams = [foldedQuery, foldedQuery, ...input.terms, ...input.terms, input.terms[0]];
    const pageRows = sql(`SELECT p.*,f.body AS foldedBody,d.name,d.sourceReference,d.mimeType,d.sha256,c.title AS caseTitle,i.category,i.sourceDocumentId
      FROM document_pages p JOIN documents d ON d.id=p.documentId AND d.tenantId=p.tenantId AND d.caseId=p.caseId
      JOIN search_folded_pages f ON f.tenantId=p.tenantId AND f.caseId=p.caseId AND f.documentId=p.documentId AND f.ordinal=p.ordinal
      ${scoped} AND (${anyBody}) AND ${allTerms} ORDER BY ${rankExpr},instr(ba_fold(d.name),?),c.id,d.id,p.ordinal`);
    const documentRows = sql(`SELECT d.*,f.body AS foldedBody,c.title AS caseTitle,i.category,i.sourceDocumentId FROM documents d
      JOIN search_folded_documents f ON f.tenantId=d.tenantId AND f.caseId=d.caseId AND f.documentId=d.id
      ${scoped} AND ${allTerms} ORDER BY ${rankExpr},instr(ba_fold(d.name),?),c.id,d.id`);
    const results = [], publicDocs = new Map();
    let skipped = 0, hasMore = false;
    const matches = fields => input.mode === 'literal' ? fields.some(field => field.value.includes(input.terms[0]))
      : input.terms.every(term => fields.some(field => field.value.includes(term)));
    const matchSources = fields => fields.filter(field => input.terms.some(term => field.value.includes(term))).map(field => field.source);
    const metadataFields = row => [{ source: 'name', value: normalizeSearch(row.name) }, { source: 'reference', value: normalizeSearch(row.sourceReference) },
      { source: 'category', value: normalizeSearch(row.category || '') }];
    const publicResult = async row => {
      const id = row.documentId || row.id;
      if (!publicDocs.has(id)) {
        const document = await sql('SELECT * FROM documents WHERE tenantId=? AND caseId=? AND id=?').get(user.tenantId, row.caseId, id);
        if (!document) throw new HttpError(404, 'NOT_FOUND', 'Pièce introuvable.');
        publicDocs.set(id, await publicDocument(document));
      }
      return { ...publicDocs.get(id), documentId: id, caseId: row.caseId, caseTitle: row.caseTitle };
    };
    const append = async produce => {
      if (skipped < input.offset) { skipped++; return true; }
      if (results.length === input.limit) { hasMore = true; return false; }
      results.push(await produce()); return true;
    };
    // Fusion des deux flux (pages, puis documents) par le même rang que le tri SQL :
    // sans elle, une correspondance de nom (document) arrivait toujours après toutes
    // les correspondances de texte (pages), même mieux classée. Chaque flux ne retient
    // que offset + limit + 1 candidats — le +1 sert de témoin pour hasMore.
    const rankOf = name => { const folded = normalizeSearch(name); if (folded === foldedQuery) return 0; if (folded.startsWith(foldedQuery)) return 1; if (input.terms.every(term => folded.includes(term))) return 2; if (input.terms.some(term => folded.includes(term))) return 3; return 4; };
    const titlePosOf = name => { const pos = normalizeSearch(name).indexOf(input.terms[0]); return pos < 0 ? 0 : pos + 1; };
    const wanted = input.offset + input.limit + 1;
    const candidates = [];
    for await (const row of (await pageRows.iterate(...params, ...input.terms, ...termParams, ...rankParams))) {
      const folded = row.foldedBody, fields = [...metadataFields(row), { source: 'page_text', value: folded }];
      // A metadata-only hit must not fabricate a page citation.
      if (!input.terms.some(term => folded.includes(term)) || !matches(fields)) continue;
      candidates.push({ rank: rankOf(row.name), titlePos: titlePosOf(row.name), caseId: row.caseId, docId: row.documentId, ordinal: row.ordinal, kind: 0, row });
      if (candidates.length >= wanted) break;
    }
    const pageCandidates = candidates.length;
    for await (const row of (await documentRows.iterate(...params, ...termParams, ...rankParams))) {
      const folded = row.foldedBody;
      const fields = [...metadataFields(row), { source: 'extracted_text', value: folded }];
      if (!matches(fields)) continue;
      candidates.push({ rank: rankOf(row.name), titlePos: titlePosOf(row.name), caseId: row.caseId, docId: row.id, ordinal: 0, kind: 1, row });
      if (candidates.length - pageCandidates >= wanted) break;
    }
    candidates.sort((a, b) => a.rank - b.rank || a.titlePos - b.titlePos || (a.caseId < b.caseId ? -1 : a.caseId > b.caseId ? 1 : 0) || (a.docId < b.docId ? -1 : a.docId > b.docId ? 1 : 0) || a.kind - b.kind || a.ordinal - b.ordinal);
    const emitted = new Set();
    for (const candidate of candidates) {
      if (candidate.kind === 1 && emitted.has(candidate.docId)) continue;
      const row = candidate.row;
      emitted.add(candidate.docId);
      if (candidate.kind === 0) {
        const folded = row.foldedBody, fields = [...metadataFields(row), { source: 'page_text', value: folded }];
        if (!await append(async () => ({ ...await publicResult(row), excerpt: excerpt(row.text, folded, input.terms), matchSources: matchSources(fields),
          citation: { documentId: row.documentId, sourceDocumentId: row.sourceDocumentId || null, sha256: row.sha256,
            ordinal: row.ordinal, page: row.pageNumber, unitKind: row.mimeType === 'application/pdf' ? 'pdf_page' : 'logical_unit',
            method: row.method, ocrToVerify: /ocr/iu.test(row.method), extractionVerified: false,
            pagesUrl: `/api/cases/${row.caseId}/documents/${row.documentId}/pages?offset=${row.ordinal - 1}&limit=1` } }))) break;
      } else {
        const folded = row.foldedBody;
        const fields = [...metadataFields(row), { source: 'extracted_text', value: folded }];
        if (!await append(async () => ({ ...await publicResult(row), citation: null, matchSources: matchSources(fields),
          excerpt: input.terms.some(term => folded.includes(term)) ? excerpt(row.extractedText, folded, input.terms)
            : 'Correspondance dans le nom, la catégorie ou la référence. Consulter la pièce originale.' }))) break;
      }
    }
    await audit(user, input.caseId, 'documents.structured_search', null, { mode: input.mode, resultCount: results.length, offset: input.offset, limit: input.limit, hasMore });
    return { query: input.query, mode: input.mode, terms: input.terms, results, offset: input.offset, limit: input.limit,
      hasMore, nextOffset: hasMore ? input.offset + input.limit : null, scope: { caseIds: scope.map(item => item.id) },
      ai: false, searchedSource: 'indexed_text_and_metadata' };
  }
  return { searchStructured };
}
