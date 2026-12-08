import { randomUUID, randomInt } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, identifier, invalid, text } from './validation.mjs';

// Lot 52 : service à la clientèle dans le portail. Toute personne connectée (client ou avocat) ouvre une demande d'aide,
// suit sa réponse et y répond; l'équipe de soutien (réviseurs des demandes et BESOINAVOCAT_SUPPORT_AGENTS) voit la file
// du locataire, répond, change l'état. Les messages sont en ajout seul (déclencheurs SQL). Aucun délai de réponse n'est
// promis. Une demande « sécurité » (appel suspect, accès douteux) est marquée urgente et passe en tête de file.
export const CATEGORIES = Object.freeze({ securite: 'Sécurité ou appel suspect', acces: 'Connexion et accès', dossier: 'Mon dossier', paiement: 'Forfait et paiement', confidentialite: 'Mes renseignements personnels', technique: 'Problème technique', autre: 'Autre question' });
// Lot 82 : « Mes renseignements » : demande d'accès, de copie, de correction ou de suppression (Loi 25), faite depuis le compte déjà vérifié.
export const STATUSES = Object.freeze({ ouvert: 'Ouverte', en_cours: 'En cours', resolu: 'Résolue' });
// Lot 68 : après une demande résolue, la personne dit si c'est réglé (comme l'avis après une course).
export const RATINGS = Object.freeze({ regle: 'Oui, c’est réglé', partiel: 'En partie', non_regle: 'Non, pas réglé' });
const MAX_OPEN_PER_PERSON = 5;
const MAX_PER_DAY = 10;
const missing = () => new HttpError(404, 'NOT_FOUND', 'Demande d’aide introuvable.');

export function createSupport({ db, audit, isAgent = () => false, memberOf = () => false, clock = Date.now, onEvent = () => {}, who = () => null }) {
  db = toDatabase(db);
  if (!db || typeof audit !== 'function') throw new Error('Support requires db and audit');
  db.exec(`
    CREATE TABLE IF NOT EXISTS support_tickets (
      id TEXT PRIMARY KEY, reference TEXT NOT NULL UNIQUE, tenantId TEXT NOT NULL, subject TEXT NOT NULL, caseId TEXT,
      category TEXT NOT NULL, title TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('ouvert','en_cours','resolu')),
      priority TEXT NOT NULL CHECK(priority IN ('normale','urgente')), createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS support_tickets_queue ON support_tickets(tenantId,status,priority,updatedAt);
    CREATE INDEX IF NOT EXISTS support_tickets_person ON support_tickets(tenantId,subject,updatedAt);
    CREATE TABLE IF NOT EXISTS support_messages (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, ticketId TEXT NOT NULL, tenantId TEXT NOT NULL, authorSubject TEXT NOT NULL,
      fromTeam INTEGER NOT NULL CHECK(fromTeam IN (0,1)), body TEXT NOT NULL, at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS support_messages_ticket ON support_messages(ticketId,seq);
    CREATE TABLE IF NOT EXISTS support_announcements (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, level TEXT NOT NULL CHECK(level IN ('info','alerte')), body TEXT NOT NULL,
      createdBy TEXT NOT NULL, createdAt TEXT NOT NULL, endsAt TEXT NOT NULL, clearedAt TEXT
    ) STRICT;
    CREATE INDEX IF NOT EXISTS support_announcements_active ON support_announcements(tenantId,clearedAt,endsAt);
    CREATE TABLE IF NOT EXISTS support_ratings (
      ticketId TEXT PRIMARY KEY, tenantId TEXT NOT NULL, subject TEXT NOT NULL, rating TEXT NOT NULL CHECK(rating IN ('regle','partiel','non_regle')),
      comment TEXT, at TEXT NOT NULL
    ) STRICT;
    CREATE TRIGGER IF NOT EXISTS support_messages_no_update BEFORE UPDATE ON support_messages BEGIN SELECT RAISE(ABORT, 'append-only'); END;
    CREATE TRIGGER IF NOT EXISTS support_messages_no_delete BEFORE DELETE ON support_messages BEGIN SELECT RAISE(ABORT, 'append-only'); END;
  `);
  // Lot 96 : notes internes de l'équipe sur une demande, jamais montrées à la personne ni comptées comme une réponse.
  // Colonne ajoutée aux bases existantes au premier usage (la fabrique reste synchrone).
  let columnsPromise = null;
  const ensureColumns = () => (columnsPromise ??= (async () => {
    await db.ready;
    if (!(await db.prepare('PRAGMA table_info(support_messages)').all()).some(c => c.name === 'internal')) {
      await db.exec('ALTER TABLE support_messages ADD COLUMN internal INTEGER NOT NULL DEFAULT 0 CHECK(internal IN (0,1))');
    }
  })());
  const sql = query => db.prepare(query);
  const now = () => new Date(clock()).toISOString();
  const agent = async user => Boolean(await isAgent(user));
  // Lot 55 : avis (courriel + appareils) sans jamais bloquer ni faire échouer la demande.
  const emit = (kind, user, row) => { try { onEvent(kind, user, row); } catch { /* jamais bloquant */ } };
  const tx = fn => db.transaction(fn);
  const reference = async () => { for (;;) { const ref = `SUP-${String(randomInt(0, 1_000_000)).padStart(6, '0')}`; if (!await sql('SELECT 1 FROM support_tickets WHERE reference=?').get(ref)) return ref; } };
  // Lot 61 : l'équipe voit qui écrit (nom, client ou avocat, courriel du compte), jamais un identifiant brut.
  const requesterInfo = async row => { try { const info = await who(row.tenantId, row.subject); return info ? { name: info.name || null, kind: info.kind || null, email: info.email || null } : null; } catch { return null; } };
  const publicTicket = async (row, viewer) => {
    const last = await sql('SELECT fromTeam, at FROM support_messages WHERE ticketId=? AND internal=0 ORDER BY seq DESC LIMIT 1').get(row.id);
    const isTeam = await agent(viewer);
    return { id: row.id, reference: row.reference, caseId: row.caseId, category: row.category, categoryLabel: CATEGORIES[row.category], title: row.title,
      status: row.status, statusLabel: STATUSES[row.status], priority: row.priority, createdAt: row.createdAt, updatedAt: row.updatedAt,
      awaitingTeam: !last || last.fromTeam === 0, mine: row.subject === viewer.subject, rating: await ratingOf(row.id),
      ...(isTeam ? { requester: row.subject, requesterInfo: await requesterInfo(row), waitingSince: !last || last.fromTeam === 0 ? await waitingSince(row) : null } : {}) };
  };
  // Lot 100 : pour l'équipe seulement, depuis quand la personne attend une réponse (son premier message après la
  // dernière réponse de l'équipe; les notes internes ne comptent pas comme une réponse). Jamais montré à la personne.
  const waitingSince = async row => {
    const team = (await sql('SELECT MAX(seq) AS s FROM support_messages WHERE ticketId=? AND internal=0 AND fromTeam=1').get(row.id))?.s ?? -1;
    return (await sql('SELECT MIN(at) AS at FROM support_messages WHERE ticketId=? AND internal=0 AND fromTeam=0 AND seq>?').get(row.id, team))?.at ?? row.createdAt;
  };
  const ratingOf = async id => { const r = await sql('SELECT rating, comment, at FROM support_ratings WHERE ticketId=?').get(id); return r ? { rating: r.rating, label: RATINGS[r.rating], comment: r.comment, at: r.at } : null; };
  const find = async (user, id) => {
    identifier(id);
    const row = await sql('SELECT * FROM support_tickets WHERE id=? AND tenantId=?').get(id, user.tenantId);
    if (!row || (row.subject !== user.subject && !(await agent(user)))) throw missing();
    return row;
  };
  const body = value => { const out = text(value, 'Message', 4000, { multiline: true }).trim(); if (!out) throw invalid('Écrivez votre message.'); return out; };

  async function overview(user) {
    await ensureColumns();
    const isTeam = await agent(user);
    const mine = await Promise.all((await sql('SELECT * FROM support_tickets WHERE tenantId=? AND subject=? ORDER BY updatedAt DESC LIMIT 50').all(user.tenantId, user.subject)).map(r => publicTicket(r, user)));
    const result = { categories: CATEGORIES, statuses: STATUSES, agent: isTeam, tickets: mine };
    if (isTeam) {
      result.queue = await Promise.all((await sql(`SELECT * FROM support_tickets WHERE tenantId=? AND status!='resolu' ORDER BY priority='urgente' DESC, updatedAt ASC LIMIT 100`).all(user.tenantId)).map(r => publicTicket(r, user)));
      result.counts = { open: result.queue.length, urgent: result.queue.filter(t => t.priority === 'urgente').length, awaiting: result.queue.filter(t => t.awaitingTeam).length,
        oldestWaitingSince: result.queue.map(t => t.waitingSince).filter(Boolean).sort()[0] ?? null };
      const since = new Date(clock() - 30 * 86_400_000).toISOString();
      const tally = Object.fromEntries(Object.keys(RATINGS).map(k => [k, 0]));
      for (const r of await sql('SELECT rating, COUNT(*) AS n FROM support_ratings WHERE tenantId=? AND at>? GROUP BY rating').all(user.tenantId, since)) tally[r.rating] = r.n;
      result.satisfaction = tally;
      result.announcement = await announcement(user);
    }
    return result;
  }

  async function create(user, input) {
    await ensureColumns();
    const value = fields(input, ['category', 'title', 'body', 'caseId'], ['category', 'title', 'body']);
    if (!Object.hasOwn(CATEGORIES, value.category)) throw invalid('Catégorie inconnue.');
    const title = text(value.title, 'Sujet', 160).trim();
    if (!title) throw invalid('Indiquez le sujet de votre demande.');
    const message = body(value.body);
    let caseId = null;
    if (value.caseId !== undefined && value.caseId !== null && value.caseId !== '') {
      caseId = identifier(value.caseId);
      if (!await memberOf(user, caseId)) throw invalid('Ce dossier ne fait pas partie de vos dossiers.');
    }
    const open = (await sql(`SELECT COUNT(*) AS n FROM support_tickets WHERE tenantId=? AND subject=? AND status!='resolu'`).get(user.tenantId, user.subject)).n;
    if (open >= MAX_OPEN_PER_PERSON) throw new HttpError(429, 'SUPPORT_LIMIT', 'Vous avez déjà 5 demandes ouvertes. Ajoutez votre message à l’une d’elles.');
    const since = new Date(clock() - 86_400_000).toISOString();
    if ((await sql('SELECT COUNT(*) AS n FROM support_tickets WHERE tenantId=? AND subject=? AND createdAt>?').get(user.tenantId, user.subject, since)).n >= MAX_PER_DAY) throw new HttpError(429, 'SUPPORT_LIMIT', 'Trop de demandes aujourd’hui. Réessayez demain ou ajoutez un message à une demande existante.');
    const at = now(), id = randomUUID(), priority = value.category === 'securite' ? 'urgente' : 'normale';
    const row = await tx(async () => {
      const ref = await reference();
      await sql('INSERT INTO support_tickets (id,reference,tenantId,subject,caseId,category,title,status,priority,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?)').run(id, ref, user.tenantId, user.subject, caseId, value.category, title, 'ouvert', priority, at, at);
      await sql('INSERT INTO support_messages (ticketId,tenantId,authorSubject,fromTeam,body,at) VALUES (?,?,?,?,?,?)').run(id, user.tenantId, user.subject, 0, message, at);
      return await sql('SELECT * FROM support_tickets WHERE id=?').get(id);
    });
    await audit(user, caseId, 'support.ticket.created', id, { category: value.category, priority });
    if (priority === 'urgente') emit('support_urgent', user, row);
    return { ticket: await publicTicket(row, user) };
  }

  async function get(user, id) {
    await ensureColumns();
    const row = await find(user, id);
    const isTeam = await agent(user);
    const team = isTeam && row.subject !== user.subject;
    const messages = (await sql(`SELECT seq, authorSubject, fromTeam, internal, body, at FROM support_messages WHERE ticketId=?${team ? '' : ' AND internal=0'} ORDER BY seq`).all(row.id))
      .map(m => ({ id: m.seq, fromTeam: Boolean(m.fromTeam), mine: m.authorSubject === user.subject, body: m.body, at: m.at, ...(isTeam ? { author: m.authorSubject } : {}), ...(m.internal ? { internal: true } : {}) }));
    return { ticket: await publicTicket(row, user), messages };
  }

  async function reply(user, id, input) {
    await ensureColumns();
    const row = await find(user, id);
    const { body: raw, internal: note } = fields(input, ['body', 'internal'], ['body']);
    if (note !== undefined && typeof note !== 'boolean') throw invalid('Note interne invalide.');
    const message = body(raw), fromTeam = (await agent(user)) && row.subject !== user.subject;
    // Une note interne n'est possible que pour l'équipe, sur la demande d'une autre personne.
    if (note && !fromTeam) throw missing();
    const internal = Boolean(note);
    const count = (await sql('SELECT COUNT(*) AS n FROM support_messages WHERE ticketId=?').get(row.id)).n;
    if (count >= 200) throw new HttpError(429, 'SUPPORT_LIMIT', 'Cette demande a atteint 200 messages. Ouvrez une nouvelle demande.');
    const at = now();
    const status = internal ? row.status : fromTeam ? (row.status === 'ouvert' ? 'en_cours' : row.status) : (row.status === 'resolu' ? 'ouvert' : row.status);
    await tx(async () => {
      await sql('INSERT INTO support_messages (ticketId,tenantId,authorSubject,fromTeam,body,at,internal) VALUES (?,?,?,?,?,?,?)').run(row.id, row.tenantId, user.subject, fromTeam ? 1 : 0, message, at, internal ? 1 : 0);
      if (!internal) await sql('UPDATE support_tickets SET status=?, updatedAt=? WHERE id=?').run(status, at, row.id);
    });
    await audit(user, row.caseId, internal ? 'support.ticket.noted' : fromTeam ? 'support.ticket.answered' : 'support.ticket.message', row.id);
    if (fromTeam && !internal) emit('support_answered', user, row);
    return get(user, id);
  }

  async function setStatus(user, id, input) {
    await ensureColumns();
    const row = await find(user, id);
    const { status } = fields(input, ['status'], ['status']);
    if (!Object.hasOwn(STATUSES, status)) throw invalid('État inconnu.');
    // La personne peut fermer ou rouvrir sa propre demande; seule l'équipe la met « en cours ».
    if (!(await agent(user)) && status === 'en_cours') throw new HttpError(403, 'FORBIDDEN', 'Seule l’équipe de soutien prend une demande en charge.');
    await sql('UPDATE support_tickets SET status=?, updatedAt=? WHERE id=?').run(status, now(), row.id);
    await audit(user, row.caseId, 'support.ticket.status', row.id, { status });
    return get(user, id);
  }

  // Lot 68 : seule la personne qui a fait la demande note, et seulement une demande résolue. Elle peut changer d'avis.
  async function rate(user, id, input) {
    await ensureColumns();
    const row = await find(user, id);
    if (row.subject !== user.subject) throw new HttpError(403, 'FORBIDDEN', 'Seule la personne qui a fait la demande peut la noter.');
    if (row.status !== 'resolu') throw new HttpError(409, 'NOT_RESOLVED', 'La demande doit être résolue avant d’être notée.');
    const value = fields(input, ['rating', 'comment'], ['rating']);
    if (!Object.hasOwn(RATINGS, value.rating)) throw invalid('Réponse inconnue.');
    const comment = value.comment === undefined || value.comment === null ? null : text(value.comment, 'Commentaire', 500, { multiline: true }).trim() || null;
    const ratedAt = now();
    await sql('INSERT INTO support_ratings (ticketId,tenantId,subject,rating,comment,at) VALUES (?,?,?,?,?,?) ON CONFLICT(ticketId) DO UPDATE SET rating=excluded.rating, comment=excluded.comment, at=excluded.at')
      .run(row.id, row.tenantId, user.subject, value.rating, comment, ratedAt);
    await audit(user, row.caseId, 'support.ticket.rated', row.id, { rating: value.rating });
    // « Non, pas réglé » rouvre la demande : l'équipe la revoit en tête de ses à-répondre.
    if (value.rating === 'non_regle') await tx(async () => {
      const at = now();
      await sql("UPDATE support_tickets SET status='ouvert', updatedAt=? WHERE id=?").run(at, row.id);
      await sql('INSERT INTO support_messages (ticketId,tenantId,authorSubject,fromTeam,body,at) VALUES (?,?,?,?,?,?)').run(row.id, row.tenantId, user.subject, 0, `Pas réglé${comment ? ` : ${comment}` : '.'}`, at);
    });
    return get(user, id);
  }

  // Lot 80 : avis de service (panne, entretien, appel frauduleux qui circule) publié par l'équipe et affiché en haut du portail
  // pour tout le locataire. Un seul avis à la fois; il expire seul (1 à 72 heures) ou l'équipe le retire.
  const LEVELS = ['info', 'alerte'];
  const publicAnnouncement = row => (row ? { id: row.id, level: row.level, body: row.body, createdAt: row.createdAt, endsAt: row.endsAt } : null);
  async function announcement(user) {
    await ensureColumns();
    return publicAnnouncement(await sql('SELECT * FROM support_announcements WHERE tenantId=? AND clearedAt IS NULL AND endsAt>? ORDER BY createdAt DESC LIMIT 1').get(user.tenantId, now()));
  }
  async function announce(user, input) {
    await ensureColumns();
    if (!(await agent(user))) throw missing();
    const value = fields(input, ['body', 'level', 'hours'], ['body', 'level', 'hours']);
    if (!LEVELS.includes(value.level)) throw invalid('Niveau inconnu.');
    const message = text(value.body, 'Avis', 280).trim();
    if (!message) throw invalid('Écrivez l’avis.');
    if (!Number.isInteger(value.hours) || value.hours < 1 || value.hours > 72) throw invalid('Durée attendue entre 1 et 72 heures.');
    const at = now(), id = randomUUID(), endsAt = new Date(clock() + value.hours * 3_600_000).toISOString();
    await tx(async () => {
      await sql('UPDATE support_announcements SET clearedAt=? WHERE tenantId=? AND clearedAt IS NULL').run(at, user.tenantId);
      await sql('INSERT INTO support_announcements (id,tenantId,level,body,createdBy,createdAt,endsAt) VALUES (?,?,?,?,?,?,?)').run(id, user.tenantId, value.level, message, user.subject, at, endsAt);
    });
    await audit(user, null, 'support.announcement.published', id, { level: value.level, hours: value.hours });
    return { announcement: await announcement(user) };
  }
  async function clearAnnouncement(user) {
    await ensureColumns();
    if (!(await agent(user))) throw missing();
    const at = now();
    const changed = (await sql('UPDATE support_announcements SET clearedAt=? WHERE tenantId=? AND clearedAt IS NULL').run(at, user.tenantId)).changes;
    if (changed) await audit(user, null, 'support.announcement.cleared', null, {});
    return { announcement: null };
  }

  return { overview, create, get, reply, setStatus, rate, isAgent: agent, announcement, announce, clearAnnouncement };
}
