import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, displayName, externalIdentifier, fields, identifier, invalid, text } from './validation.mjs';
import { validDomains, CASE_DOMAINS } from './case-matching.mjs';

// Espace avocat : inscription libre d'un avocat, essai gratuit, et rattachement aux dossiers de ses clients.
//
// Demande du propriétaire du 13 novembre 2026 : « l'avocat s'inscrit de l'autre côté, 14 jours gratuits, sans carte
// de crédit, sans paiement ; après 14 jours on lui demande un paiement ; il voit le dossier côté avocat ».
//
// Ce module ne crée pas une seconde autorité d'identité : l'avocat se connecte avec le même fournisseur TAKATAK
// (code courriel, voir browser-session.mjs). Ce qui est ajouté ici est l'habilitation BesoinAvocat de ce compte
// (table lawyer_accounts, lue à chaque connexion comme le fichier de grants) et son rattachement aux dossiers par
// un code d'invitation que le responsable ou le client d'un dossier lui remet. L'essai de 14 jours est tenu dans
// lawyer_memberships (membership.mjs) : aucune carte ni aucun appel Stripe tant qu'il court.
const SIGNUP_TTL_MS = 60 * 60_000;
const INVITATION_TTL_MS = 14 * 86_400_000;
const INVITATION_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // sans 0/O ni 1/I
const MAX_JOIN_ATTEMPTS = 10;
const JOIN_WINDOW_MS = 15 * 60_000;
// Mode invité (phase 2, docs/INVITATION-GUEST-2026-12-08.md) : mêmes bornes que le join, appliquées en plus
// par appelant (adresse réseau) pour freiner le devinage d'un code depuis une seule adresse.
const MAX_GUEST_ATTEMPTS = 10;
const GUEST_WINDOW_MS = 15 * 60_000;
const ROLES = ['owner', 'lawyer', 'client'];
const hash = value => createHash('sha256').update(value).digest('hex');
const normalizeEmail = value => text(value, 'Adresse courriel', 320).trim().toLowerCase();
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/u.test(value);

export function lawyerAccountsConfiguration(env = process.env) {
  // Les dossiers sont cloisonnés par organisation (tenant). Les avocats qui s'inscrivent eux-mêmes rejoignent
  // l'organisation du portail, celle des dossiers des clients (journal du 2026-11-07 08:20 UTC : `takatak`).
  const raw = env.BESOINAVOCAT_LAWYER_TENANT;
  const tenantId = externalIdentifier(raw) ? raw : 'takatak';
  const days = /^[0-9]{1,3}$/u.test(env.BESOINAVOCAT_TRIAL_DAYS ?? '') ? Number(env.BESOINAVOCAT_TRIAL_DAYS) : 14;
  return Object.freeze({ tenantId, trialDays: days >= 1 && days <= 365 ? days : 14 });
}

// Lot 101 : deux noms sont « les mêmes » s'ils ne diffèrent que par la casse, les accents, la ponctuation ou les espaces.
export const sameName = value => String(value || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/gu, ' ').trim();

export function createLawyerAccounts({ db, store, audit, config = lawyerAccountsConfiguration(), clock = Date.now }) {
  db = toDatabase(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS lawyer_signups (
      emailHash TEXT PRIMARY KEY, name TEXT NOT NULL, barNumber TEXT NOT NULL, firm TEXT NOT NULL,
      createdAt TEXT NOT NULL, expiresAt TEXT NOT NULL, domains TEXT NOT NULL DEFAULT '[]'
    ) STRICT;
    CREATE TABLE IF NOT EXISTS lawyer_accounts (
      subject TEXT PRIMARY KEY, tenantId TEXT NOT NULL, email TEXT NOT NULL, name TEXT NOT NULL,
      barNumber TEXT NOT NULL, firm TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1,
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('signup','activation')),
      domains TEXT NOT NULL DEFAULT '[]', barVerifiedAt TEXT, barVerifiedBy TEXT, barCheck TEXT
    ) STRICT;
    CREATE TABLE IF NOT EXISTS case_invitations (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT NOT NULL, codeHash TEXT NOT NULL UNIQUE,
      role TEXT NOT NULL CHECK(role IN ('lawyer')), createdBy TEXT NOT NULL, createdAt TEXT NOT NULL, expiresAt TEXT NOT NULL,
      usedBy TEXT, usedAt TEXT, revokedAt TEXT,
      FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id)
    ) STRICT;
    CREATE INDEX IF NOT EXISTS case_invitations_case ON case_invitations(tenantId,caseId,createdAt);
  `);
  // Domaines de pratique déclarés par l'avocat (D-036) : filtrent les dossiers prêts qu'il voit. Liste JSON d'identifiants
  // du catalogue (catalog.mjs); vide = tous les domaines.
  // Lot 58 : vérification du numéro de membre du Barreau par l'équipe BesoinAvocat (bottin public du Barreau du Québec).
  // Un changement de numéro remet la vérification à zéro.
  // Migration de colonnes paresseuse (une fois, au premier usage) : la fabrique reste synchrone.
  let columnsPromise = null;
  const ensureColumns = () => (columnsPromise ??= (async () => {
    await db.ready;
    const has = async (table, column) => (await db.prepare(`PRAGMA table_info(${table})`).all()).some(c => c.name === column);
    if (!await has('lawyer_accounts', 'domains')) await db.exec("ALTER TABLE lawyer_accounts ADD COLUMN domains TEXT NOT NULL DEFAULT '[]'");
    if (!await has('lawyer_signups', 'domains')) await db.exec("ALTER TABLE lawyer_signups ADD COLUMN domains TEXT NOT NULL DEFAULT '[]'");
    for (const column of ['barVerifiedAt', 'barVerifiedBy', 'barCheck']) {
      if (!await has('lawyer_accounts', column)) await db.exec(`ALTER TABLE lawyer_accounts ADD COLUMN ${column} TEXT`);
    }
  })());
  const sql = query => db.prepare(query);
  const now = () => new Date(clock()).toISOString();
  const transaction = fn => db.transaction(fn);
  const joinAttempts = new Map();
  const guestAttempts = new Map();
  const guestCallerAttempts = new Map();
  const guestBrief = async (tenantId, caseId) => {
    // Ce que l'invité lit en entrant directement dans le dossier : titre, domaine, résumé, nombre de pièces,
    // état — jamais l'identité de la personne cliente. Les pièces elles-mêmes sont listées par guestDocuments
    // (ordre Matt 2026-12-10 23:49 EST : aucun compte exigé pour consulter le dossier invité).
    const query = `SELECT c.title, c.reference, p.domain, p.summary, p.status, p.readyAt,
        (SELECT COUNT(*) FROM documents d WHERE d.tenantId=c.tenantId AND d.caseId=c.id) AS documents
      FROM cases c LEFT JOIN case_profiles p ON p.tenantId=c.tenantId AND p.caseId=c.id
      WHERE c.tenantId=? AND c.id=?`;
    let row = null;
    try { row = await sql(query).get(tenantId, caseId); }
    catch { row = await sql('SELECT title, reference FROM cases WHERE tenantId=? AND id=?').get(tenantId, caseId); }
    if (!row) return null;
    const domain = row.domain ?? null;
    return { title: row.title, reference: row.reference ?? null, domain, domainLabel: domain ? (CASE_DOMAINS.find(d => d.id === domain)?.label ?? null) : null,
      summary: row.summary ?? '', documents: Number(row.documents) || 0, status: row.status ?? 'preparation', readyAt: row.readyAt ?? null };
  };
  // Une entrée invité ne brûle JAMAIS le code : l'aperçu est une lecture, l'acceptation invité une intention
  // journalisée. Seul le join authentifié (espace avocat) marque usedAt, comme avant. Voir la fiche de la phase 2.
  const guestRefused = () => new HttpError(404, 'INVITATION_INVALID', 'Ce lien d’invitation est inconnu, expiré, révoqué ou déjà utilisé.');
  const guestTake = (caller, codeHash) => {
    const at = clock();
    const perCode = (guestAttempts.get(codeHash) ?? []).filter(t => at - t < GUEST_WINDOW_MS);
    const perCaller = (guestCallerAttempts.get(caller) ?? []).filter(t => at - t < GUEST_WINDOW_MS);
    if (perCode.length >= MAX_GUEST_ATTEMPTS || perCaller.length >= MAX_GUEST_ATTEMPTS) throw new HttpError(429, 'GUEST_RATE_LIMIT', 'Trop d’essais. Réessayez dans quelques minutes.');
    perCode.push(at); guestAttempts.set(codeHash, perCode);
    perCaller.push(at); guestCallerAttempts.set(caller, perCaller);
    if (guestAttempts.size > 4096) for (const [k, list] of guestAttempts) if (!list.some(t => at - t < GUEST_WINDOW_MS)) guestAttempts.delete(k);
    if (guestCallerAttempts.size > 4096) for (const [k, list] of guestCallerAttempts) if (!list.some(t => at - t < GUEST_WINDOW_MS)) guestCallerAttempts.delete(k);
    return () => { guestAttempts.delete(codeHash); guestCallerAttempts.delete(caller); };
  };
  const lookupGuest = async (code, caller) => {
    let normalized = '';
    try { normalized = normalizeCode(code); } catch { throw guestRefused(); }
    if (!/^[A-Z2-9]{8}$/u.test(normalized)) throw guestRefused();
    const codeHash = hash(normalized);
    const clearAttempts = guestTake(caller, codeHash);
    const row = await sql('SELECT * FROM case_invitations WHERE codeHash=?').get(codeHash);
    if (!row || row.usedAt || row.revokedAt || Date.parse(row.expiresAt) <= clock()) throw guestRefused();
    return { row, clearAttempts };
  };

  function profileInput(body, required = ['name']) {
    fields(body, ['name', 'barNumber', 'firm', 'domains'], required);
    return {
      name: displayName(body.name, 'Nom', 160),
      barNumber: text(body.barNumber, 'Numéro de membre du Barreau', 40, { optional: true }).trim(),
      firm: displayName(body.firm, 'Cabinet', 160, { firm: true, optional: true }),
      domains: validDomains(body.domains),
    };
  }
  const domainsOf = row => { try { const list = JSON.parse(row.domains || '[]'); return Array.isArray(list) ? list : []; } catch { return []; } };
  const barStatus = row => (row.barVerifiedAt ? 'verified' : row.barCheck === 'rejected' ? 'rejected' : row.barNumber ? 'pending' : 'missing');
  const publicAccount = row => (row ? { name: row.name, barNumber: row.barNumber, firm: row.firm, email: row.email, createdAt: row.createdAt, source: row.source, domains: domainsOf(row), barStatus: barStatus(row), barVerifiedAt: row.barVerifiedAt || null } : null);
  const accountOf = async user => (await sql('SELECT * FROM lawyer_accounts WHERE subject=? AND tenantId=? AND active=1').get(user.subject, user.tenantId)) ?? null;
  const publicInvitation = row => ({ id: row.id, caseId: row.caseId, role: row.role, createdBy: row.createdBy, createdAt: row.createdAt, expiresAt: row.expiresAt,
    status: row.revokedAt ? 'revoked' : row.usedAt ? 'used' : Date.parse(row.expiresAt) <= clock() ? 'expired' : 'open', usedAt: row.usedAt, usedBy: row.usedBy, revokedAt: row.revokedAt });
  const makeCode = () => {
    const bytes = randomBytes(8);
    const letters = [...bytes].map(b => INVITATION_ALPHABET[b % 32]).join('');
    return `AV-${letters.slice(0, 4)}-${letters.slice(4, 8)}`;
  };
  const normalizeCode = value => text(value, 'Code d’invitation', 20).toUpperCase().replace(/[\s-]/gu, '').replace(/^AV/u, '');

  return {
    config,
    has: async user => Boolean(await accountOf(user)),
    get: async user => publicAccount(await accountOf(user)),
    domainsOf: async user => { const row = await accountOf(user); return row ? domainsOf(row) : []; },
    // Lu à chaque connexion et à chaque requête, comme le fichier de grants : désactiver le compte coupe l'accès.
    async grantFor(subject) {
      await ensureColumns();
      if (!externalIdentifier(subject)) return null;
      const row = await sql('SELECT tenantId FROM lawyer_accounts WHERE subject=? AND active=1').get(subject);
      return row ? Object.freeze({ subject, tenantId: row.tenantId, product: 'besoinavocat', active: true }) : null;
    },
    // Étape 1 de l'inscription : le profil attend, sous l'empreinte du courriel, que le code envoyé par le fournisseur
    // soit saisi. Rien n'est créé chez TAKATAK par ce module; c'est browser-session.mjs qui demande le code.
    async beginSignup(body) {
      await ensureColumns();
      fields(body, ['email', 'name', 'barNumber', 'firm', 'consent', 'domains'], ['email', 'name', 'consent']);
      if (body.consent !== true) throw invalid('Le consentement aux conditions d’essai est requis.');
      const email = normalizeEmail(body.email);
      if (!validEmail(email)) throw invalid('Adresse courriel invalide.');
      const profile = profileInput({ name: body.name, barNumber: body.barNumber, firm: body.firm, domains: body.domains });
      const at = clock();
      await sql('DELETE FROM lawyer_signups WHERE expiresAt<=?').run(new Date(at).toISOString());
      await sql('INSERT INTO lawyer_signups (emailHash,name,barNumber,firm,domains,createdAt,expiresAt) VALUES (?,?,?,?,?,?,?) ON CONFLICT(emailHash) DO UPDATE SET name=excluded.name,barNumber=excluded.barNumber,firm=excluded.firm,domains=excluded.domains,createdAt=excluded.createdAt,expiresAt=excluded.expiresAt')
        .run(hash(email), profile.name, profile.barNumber, profile.firm, JSON.stringify(profile.domains), new Date(at).toISOString(), new Date(at + SIGNUP_TTL_MS).toISOString());
      return email;
    },
    // Étape 2 : appelée par la vérification du code, avec l'identifiant confirmé par le fournisseur, avant la lecture de
    // l'habilitation. Sans inscription en attente pour ce courriel, un compte TAKATAK existant ne devient pas avocat ici.
    async completeSignup(subject, email) {
      await ensureColumns();
      if (!externalIdentifier(subject)) throw invalid();
      const pending = await sql('SELECT * FROM lawyer_signups WHERE emailHash=? AND expiresAt>?').get(hash(email), now());
      const existing = await sql('SELECT * FROM lawyer_accounts WHERE subject=?').get(subject);
      if (!pending && existing?.active) return { subject, tenantId: existing.tenantId, created: false };
      if (!pending) throw new HttpError(403, 'NO_PENDING_SIGNUP', 'Aucune inscription en attente pour cette adresse. Recommencez l’inscription.');
      return transaction(async () => {
        const at = now();
        if (existing) {
          await sql('UPDATE lawyer_accounts SET active=1,email=?,name=?,barNumber=?,firm=?,domains=?,updatedAt=? WHERE subject=?').run(email, pending.name, pending.barNumber, pending.firm, pending.domains ?? '[]', at, subject);
        } else {
          await sql('INSERT INTO lawyer_accounts (subject,tenantId,email,name,barNumber,firm,domains,active,createdAt,updatedAt,source) VALUES (?,?,?,?,?,?,?,1,?,?,?)')
            .run(subject, config.tenantId, email, pending.name, pending.barNumber, pending.firm, pending.domains ?? '[]', at, at, 'signup');
        }
        await sql('DELETE FROM lawyer_signups WHERE emailHash=?').run(hash(email));
        const tenantId = existing?.tenantId ?? config.tenantId;
        await audit({ tenantId, subject }, null, 'lawyer.signed_up', subject, { source: 'signup' });
        return { subject, tenantId, created: !existing };
      });
    },
    // Une personne déjà habilitée (fichier de grants) ouvre son espace avocat depuis sa session.
    async activate(user, body) {
      await ensureColumns();
      const profile = profileInput(body);
      const email = body.email === undefined ? '' : normalizeEmail(body.email);
      if (await accountOf(user)) throw new HttpError(409, 'ALREADY_LAWYER', 'Votre espace avocat est déjà ouvert.');
      return transaction(async () => {
        const at = now();
        await sql('INSERT INTO lawyer_accounts (subject,tenantId,email,name,barNumber,firm,domains,active,createdAt,updatedAt,source) VALUES (?,?,?,?,?,?,?,1,?,?,?) ON CONFLICT(subject) DO UPDATE SET barVerifiedAt=CASE WHEN lawyer_accounts.barNumber=excluded.barNumber AND lawyer_accounts.name=excluded.name THEN lawyer_accounts.barVerifiedAt ELSE NULL END,barVerifiedBy=CASE WHEN lawyer_accounts.barNumber=excluded.barNumber AND lawyer_accounts.name=excluded.name THEN lawyer_accounts.barVerifiedBy ELSE NULL END,barCheck=CASE WHEN lawyer_accounts.barNumber=excluded.barNumber AND lawyer_accounts.name=excluded.name THEN lawyer_accounts.barCheck ELSE NULL END,active=1,tenantId=excluded.tenantId,name=excluded.name,barNumber=excluded.barNumber,firm=excluded.firm,domains=excluded.domains,updatedAt=excluded.updatedAt')
          .run(user.subject, user.tenantId, email, profile.name, profile.barNumber, profile.firm, JSON.stringify(profile.domains), at, at, 'activation');
        await audit(user, null, 'lawyer.space_activated', user.subject, {});
        return publicAccount(await accountOf(user));
      });
    },
    async update(user, body) {
      await ensureColumns();
      const profile = profileInput(body);
      if (!await accountOf(user)) throw new HttpError(404, 'NOT_A_LAWYER', 'Aucun espace avocat pour ce compte.');
      const before = await accountOf(user);
      await sql('UPDATE lawyer_accounts SET name=?,barNumber=?,firm=?,domains=?,updatedAt=? WHERE subject=? AND tenantId=?').run(profile.name, profile.barNumber, profile.firm, JSON.stringify(profile.domains), now(), user.subject, user.tenantId);
      // Lot 101 : l'équipe a vérifié un nom ET un numéro ensemble au bottin du Barreau. Changer l'un ou l'autre remet la
      // vérification à faire (sinon : vérifié sous son nom, puis renommé en un autre avocat). Une simple correction de
      // majuscules, d'accents ou d'espaces ne la retire pas.
      const reverify = before.barNumber !== profile.barNumber || sameName(before.name) !== sameName(profile.name);
      if (reverify) await sql('UPDATE lawyer_accounts SET barVerifiedAt=NULL,barVerifiedBy=NULL,barCheck=NULL WHERE subject=? AND tenantId=?').run(user.subject, user.tenantId);
      await audit(user, null, 'lawyer.profile_updated', user.subject, reverify && (before.barVerifiedAt || before.barCheck) ? { verificationReset: true } : {});
      return publicAccount(await accountOf(user));
    },
    // Code d'invitation : remis par une personne du dossier à son avocat. Seule l'empreinte est conservée; le code
    // s'affiche une fois. Valable 14 jours, un seul usage, révocable.
    async createInvitation(user, caseId) {
      await ensureColumns();
      await store.access(user, caseId, ROLES);
      const code = makeCode();
      const at = clock();
      const row = { id: randomUUID(), createdAt: new Date(at).toISOString(), expiresAt: new Date(at + INVITATION_TTL_MS).toISOString() };
      await transaction(async () => {
        await sql('INSERT INTO case_invitations (id,tenantId,caseId,codeHash,role,createdBy,createdAt,expiresAt) VALUES (?,?,?,?,?,?,?,?)')
          .run(row.id, user.tenantId, caseId, hash(normalizeCode(code)), 'lawyer', user.subject, row.createdAt, row.expiresAt);
        await audit(user, caseId, 'invitation.created', row.id, { role: 'lawyer' });
      });
      return { invitation: { id: row.id, caseId, role: 'lawyer', createdBy: user.subject, createdAt: row.createdAt, expiresAt: row.expiresAt, status: 'open', usedAt: null, usedBy: null, revokedAt: null }, code };
    },
    async listInvitations(user, caseId) {
      await ensureColumns();
      await store.access(user, caseId, ROLES);
      const rows = await sql('SELECT * FROM case_invitations WHERE tenantId=? AND caseId=? ORDER BY createdAt DESC,id').all(user.tenantId, caseId);
      // Revue vie privée du lien d'invitation (le lien est une clé de lecture des pièces) : le client voit si son lien a
      // été ouvert, combien de fois et quand, et combien de pièces ont été téléchargées sans compte. Lecture du journal
      // d'audit existant (invité = sujet « guest »); aucune adresse, aucun code, aucune donnée sur l'invité.
      const views = new Map();
      if (rows.length) {
        const found = await sql(`SELECT targetId, COUNT(*) AS n, MIN(createdAt) AS first, MAX(createdAt) AS last FROM audit_events
          WHERE tenantId=? AND caseId=? AND subject=? AND action=? AND targetId IN (${rows.map(() => '?').join(',')}) GROUP BY targetId`)
          .all(user.tenantId, caseId, 'guest', 'invitation.viewed', ...rows.map(row => row.id));
        for (const row of found) views.set(row.targetId, { views: Number(row.n) || 0, firstViewedAt: row.first ?? null, lastViewedAt: row.last ?? null });
      }
      const downloads = await sql('SELECT COUNT(*) AS n, MAX(createdAt) AS last FROM audit_events WHERE tenantId=? AND caseId=? AND subject=? AND action=?')
        .get(user.tenantId, caseId, 'guest', 'document.downloaded');
      const caseGuestDownloads = { count: Number(downloads?.n) || 0, lastAt: downloads?.last ?? null };
      return { invitations: rows.map(row => ({ ...publicInvitation(row), guestAccess: { views: 0, firstViewedAt: null, lastViewedAt: null, ...(views.get(row.id) ?? {}), caseGuestDownloads } })) };
    },
    async revokeInvitation(user, caseId, invitationId) {
      await ensureColumns();
      await store.access(user, caseId, ROLES); identifier(invitationId);
      const row = await sql('SELECT * FROM case_invitations WHERE id=? AND tenantId=? AND caseId=?').get(invitationId, user.tenantId, caseId);
      if (!row) throw new HttpError(404, 'NOT_FOUND', 'Invitation introuvable.');
      if (row.usedAt) throw new HttpError(409, 'ALREADY_USED', 'Cette invitation a déjà servi.');
      if (!row.revokedAt) await transaction(async () => {
        const result = await sql('UPDATE case_invitations SET revokedAt=? WHERE id=? AND tenantId=? AND caseId=? AND usedAt IS NULL AND revokedAt IS NULL').run(now(), row.id, user.tenantId, caseId);
        if (result.changes !== 1) {
          const current = await sql('SELECT usedAt,revokedAt FROM case_invitations WHERE id=? AND tenantId=? AND caseId=?').get(row.id, user.tenantId, caseId);
          if (current?.usedAt) throw new HttpError(409, 'ALREADY_USED', 'Cette invitation a déjà servi.');
          if (current?.revokedAt) return;
          throw new HttpError(404, 'NOT_FOUND', 'Invitation introuvable.');
        }
        await audit(user, caseId, 'invitation.revoked', row.id, {});
      });
      return { invitation: publicInvitation(await sql('SELECT * FROM case_invitations WHERE id=?').get(row.id)) };
    },
    // L'avocat saisit le code : il devient membre « lawyer » du dossier, dans la même organisation. Un membre déjà
    // présent (par exemple le responsable) garde son rôle. Dix essais par quart d'heure et par personne.
    async join(user, body) {
      await ensureColumns();
      fields(body, ['code'], ['code']);
      const key = `${user.tenantId}\u0000${user.subject}`;
      const at = clock();
      const attempts = (joinAttempts.get(key) ?? []).filter(t => at - t < JOIN_WINDOW_MS);
      if (attempts.length >= MAX_JOIN_ATTEMPTS) throw new HttpError(429, 'JOIN_RATE_LIMIT', 'Trop d’essais. Réessayez dans quelques minutes.');
      attempts.push(at); joinAttempts.set(key, attempts);
      if (joinAttempts.size > 4096) for (const [k, list] of joinAttempts) if (!list.some(t => at - t < JOIN_WINDOW_MS)) joinAttempts.delete(k);
      const normalized = normalizeCode(body.code);
      if (!/^[A-Z2-9]{8}$/u.test(normalized)) throw invalid('Le code a la forme AV-XXXX-XXXX.');
      const row = await sql('SELECT * FROM case_invitations WHERE codeHash=?').get(hash(normalized));
      const refused = () => new HttpError(404, 'INVITATION_INVALID', 'Ce code est inconnu, expiré, révoqué ou déjà utilisé.');
      if (!row || row.tenantId !== user.tenantId || row.usedAt || row.revokedAt || Date.parse(row.expiresAt) <= at) throw refused();
      return transaction(async () => {
        const claimedAt = now();
        const claim = await sql('UPDATE case_invitations SET usedBy=?,usedAt=? WHERE id=? AND tenantId=? AND caseId=? AND usedAt IS NULL AND revokedAt IS NULL AND expiresAt>?').run(user.subject, claimedAt, row.id, user.tenantId, row.caseId, claimedAt);
        if (claim.changes !== 1) throw refused();
        const existing = await sql('SELECT role FROM members WHERE tenantId=? AND caseId=? AND subject=?').get(user.tenantId, row.caseId, user.subject);
        if (!existing) await sql('INSERT INTO members VALUES (?,?,?,?)').run(user.tenantId, row.caseId, user.subject, row.role);
        await audit(user, row.caseId, 'invitation.accepted', row.id, { role: existing?.role ?? row.role, alreadyMember: Boolean(existing) });
        joinAttempts.delete(key);
        const item = await sql('SELECT c.*,m.role FROM cases c JOIN members m ON c.tenantId=m.tenantId AND c.id=m.caseId WHERE c.id=? AND c.tenantId=? AND m.subject=?').get(row.caseId, user.tenantId, user.subject);
        return { case: { id: item.id, title: item.title, reference: item.reference, createdAt: item.createdAt, createdBy: item.createdBy, role: item.role }, alreadyMember: Boolean(existing) };
      });
    },
    clear() { joinAttempts.clear(); guestAttempts.clear(); guestCallerAttempts.clear(); },
    // Mode invité (phase 2) : l'avocat ouvre le lien reçu par courriel, sans session ni compte. La consultation
    // est journalisée (`invitation.viewed`, sans le code ni l'adresse appelante); le code reste ouvert.
    // Ordre Matt 2026-12-10 23:49 EST : le premier clic sur le lien valide rentre DIRECTEMENT dans le
    // dossier invité, en lecture seule, sans inscription. Le code n'est pas brûlé par la consultation :
    // le même lien rouvre le dossier pendant toute sa validité (14 jours), jusqu'à révocation ou join
    // authentifié. La création de compte est proposée après, jamais exigée pour consulter.
    async validateGuest(code, { caller = 'unknown' } = {}) {
      await ensureColumns();
      const { row, clearAttempts } = await lookupGuest(code, caller);
      const brief = await guestBrief(row.tenantId, row.caseId);
      if (!brief) throw guestRefused();
      const documents = (await sql('SELECT id,name,mimeType,bytes,versionNumber,createdAt FROM documents WHERE tenantId=? AND caseId=? ORDER BY createdAt,id').all(row.tenantId, row.caseId))
        .map(d => ({ id: d.id, name: d.name, mimeType: d.mimeType, bytes: d.bytes, versionNumber: d.versionNumber, createdAt: d.createdAt }));
      await audit({ tenantId: row.tenantId, subject: 'guest' }, row.caseId, 'invitation.viewed', row.id, {});
      clearAttempts();
      return { invitation: { id: row.id, caseId: row.caseId, role: row.role, createdAt: row.createdAt, expiresAt: row.expiresAt, status: 'open' }, case: brief, documents, guestAccess: 'read-only' };
    },
    // Téléchargement d'une pièce par l'invité : le code borne l'accès à ce seul dossier; une pièce
    // d'un autre dossier est introuvable. Lecture seule, journalisée, code non brûlé.
    async guestDocument(code, documentId, { caller = 'unknown' } = {}) {
      await ensureColumns();
      const { row, clearAttempts } = await lookupGuest(code, caller);
      try {
        const result = await store.guestDownload(row.tenantId, row.caseId, documentId);
        clearAttempts();
        return result;
      } catch (error) {
        if (error && error.status === 404) throw guestRefused();
        throw error;
      }
    },
    // L'invité dit « j'accepte ce dossier » : intention journalisée (`invitation.guest_accepted`), code toujours
    // ouvert — la consultation directe ne dépend pas de cette acceptation; seul le join authentifié brûle le code.
    async acceptGuest(code, { caller = 'unknown' } = {}) {
      await ensureColumns();
      const { row, clearAttempts } = await lookupGuest(code, caller);
      const brief = await guestBrief(row.tenantId, row.caseId);
      if (!brief) throw guestRefused();
      if (brief.status === 'accepte') throw new HttpError(409, 'CASE_ACCEPTED', 'Ce dossier a déjà été accepté par un avocat.');
      await audit({ tenantId: row.tenantId, subject: 'guest' }, row.caseId, 'invitation.guest_accepted', row.id, {});
      clearAttempts();
      return { accepted: true, invitation: { id: row.id, caseId: row.caseId, role: row.role, createdAt: row.createdAt, expiresAt: row.expiresAt, status: 'open' }, case: brief, code: `AV-${normalizeCode(code).slice(0, 4)}-${normalizeCode(code).slice(4, 8)}` };
    },
    // Lot 58 : file de vérification des avocats (équipe de soutien seulement; le contrôle d'accès est fait par l'appelant).
    async barQueue(agent) {
      await ensureColumns();
      return (await sql('SELECT subject, name, barNumber, firm, createdAt, barVerifiedAt, barCheck FROM lawyer_accounts WHERE tenantId=? AND active=1 ORDER BY (barVerifiedAt IS NOT NULL), createdAt DESC LIMIT 200').all(agent.tenantId))
        .map(row => ({ subject: row.subject, name: row.name, barNumber: row.barNumber, firm: row.firm, createdAt: row.createdAt, barStatus: barStatus(row), barVerifiedAt: row.barVerifiedAt || null }));
    },
    async setBarCheck(agent, subject, body) {
      await ensureColumns();
      if (!externalIdentifier(subject)) throw invalid();
      const { result } = fields(body, ['result'], ['result']);
      if (!['verified', 'rejected', 'reset'].includes(result)) throw invalid('Résultat inconnu.');
      const row = await sql('SELECT * FROM lawyer_accounts WHERE subject=? AND tenantId=? AND active=1').get(subject, agent.tenantId);
      if (!row) throw new HttpError(404, 'NOT_FOUND', 'Avocat introuvable.');
      if (result === 'verified' && !row.barNumber) throw invalid('Aucun numéro du Barreau à vérifier.');
      if (subject === agent.subject) throw new HttpError(403, 'FORBIDDEN', 'Personne ne vérifie son propre numéro.');
      const at = now();
      if (result === 'verified') await sql("UPDATE lawyer_accounts SET barVerifiedAt=?,barVerifiedBy=?,barCheck='verified' WHERE subject=? AND tenantId=?").run(at, agent.subject, subject, agent.tenantId);
      else await sql('UPDATE lawyer_accounts SET barVerifiedAt=NULL,barVerifiedBy=?,barCheck=? WHERE subject=? AND tenantId=?').run(result === 'reset' ? null : agent.subject, result === 'reset' ? null : 'rejected', subject, agent.tenantId);
      await audit(agent, null, `lawyer.bar_${result}`, subject, { barNumber: row.barNumber });
      return { subject, barStatus: barStatus(await sql('SELECT * FROM lawyer_accounts WHERE subject=? AND tenantId=?').get(subject, agent.tenantId)) };
    },
  };
}
