import { randomUUID } from 'node:crypto';
import { toDatabase } from './db.mjs';
import { HttpError, fields, identifier, invalid, text } from './validation.mjs';

// Échéances du dossier : the lawyer records dates that matter (audience, dépôt, prescription, rencontre, autre).
// The portal never computes a legal delay: every date is typed by the lawyer, who stays responsible for it. Each
// deadline says whether the client sees it. Steps are timestamped, kept append-only and written to the case audit.
const MANAGERS = ['owner', 'lawyer'];
export const KINDS = Object.freeze({ audience: 'Audience', depot: 'Dépôt', prescription: 'Prescription', rencontre: 'Rencontre', autre: 'Autre' });
const MAX_OPEN = 300;
const missing = () => new HttpError(404, 'NOT_FOUND', 'Échéance introuvable.');
const DATE = /^\d{4}-\d{2}-\d{2}$/u;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/u;

function validDate(value) {
  if (typeof value !== 'string' || !DATE.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}
export const ics = value => String(value).replace(/\\/gu, '\\\\').replace(/;/gu, '\\;').replace(/,/gu, '\\,').replace(/\r?\n/gu, '\\n');
// RFC 5545 lines are folded at 75 octets.
export function fold(line) {
  const bytes = Buffer.from(line, 'utf8');
  if (bytes.length <= 75) return line;
  const parts = [];
  let current = '';
  for (const ch of line) {
    if (Buffer.byteLength(current + ch, 'utf8') > (parts.length ? 74 : 75)) { parts.push(current); current = ''; }
    current += ch;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

export function createDeadlines({ db, access, audit, clock = Date.now }) {
  db = toDatabase(db);
  if (!db || typeof access !== 'function' || typeof audit !== 'function') throw new Error('Deadlines require db, access and audit');
  db.exec(`
    CREATE TABLE IF NOT EXISTS case_deadlines (
      id TEXT PRIMARY KEY, tenantId TEXT NOT NULL, caseId TEXT NOT NULL,
      title TEXT NOT NULL, kind TEXT NOT NULL CHECK(kind IN ('audience','depot','prescription','rencontre','autre')),
      dueDate TEXT NOT NULL, dueTime TEXT, note TEXT NOT NULL, visibleToClient INTEGER NOT NULL CHECK(visibleToClient IN (0,1)),
      status TEXT NOT NULL CHECK(status IN ('open','done','cancelled')),
      createdAt TEXT NOT NULL, createdBy TEXT NOT NULL, updatedAt TEXT NOT NULL, updatedBy TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS case_deadlines_due ON case_deadlines(tenantId,caseId,status,dueDate);
    CREATE TABLE IF NOT EXISTS case_deadline_events (
      seq INTEGER PRIMARY KEY AUTOINCREMENT, deadlineId TEXT NOT NULL, tenantId TEXT NOT NULL, caseId TEXT NOT NULL,
      action TEXT NOT NULL, subject TEXT NOT NULL, detail TEXT NOT NULL, at TEXT NOT NULL
    ) STRICT;
    CREATE INDEX IF NOT EXISTS case_deadline_events_deadline ON case_deadline_events(deadlineId,seq);
    CREATE TRIGGER IF NOT EXISTS case_deadline_events_no_update BEFORE UPDATE ON case_deadline_events BEGIN SELECT RAISE(ABORT, 'append-only'); END;
    CREATE TRIGGER IF NOT EXISTS case_deadline_events_no_delete BEFORE DELETE ON case_deadline_events BEGIN SELECT RAISE(ABORT, 'append-only'); END;
  `);
  const sql = query => db.prepare(query);
  const now = () => new Date(clock()).toISOString();
  const today = () => new Date(clock()).toLocaleDateString('en-CA', { timeZone: 'America/Toronto' });
  const tx = fn => db.transaction(fn);
  const event = async (user, row, action, detail = '') => await sql('INSERT INTO case_deadline_events (deadlineId,tenantId,caseId,action,subject,detail,at) VALUES (?,?,?,?,?,?,?)').run(row.id, row.tenantId, row.caseId, action, user.subject, detail, now());
  const daysUntil = date => Math.round((Date.parse(`${date}T00:00:00Z`) - Date.parse(`${today()}T00:00:00Z`)) / 86400000);
  const publicRow = row => ({ id: row.id, title: row.title, kind: row.kind, kindLabel: KINDS[row.kind], dueDate: row.dueDate, dueTime: row.dueTime, note: row.note,
    visibleToClient: Boolean(row.visibleToClient), status: row.status, daysLeft: daysUntil(row.dueDate), overdue: row.status === 'open' && daysUntil(row.dueDate) < 0,
    createdAt: row.createdAt, createdBy: row.createdBy, updatedAt: row.updatedAt });
  const visible = role => (MANAGERS.includes(role) ? '' : ' AND visibleToClient=1');
  function input(body, partial = false) {
    const value = fields(body, ['title', 'kind', 'dueDate', 'dueTime', 'note', 'visibleToClient'], partial ? [] : ['title', 'kind', 'dueDate']);
    const out = {};
    if (value.title !== undefined) { out.title = text(value.title, 'Titre', 200).trim(); if (!out.title) throw invalid('Titre de l’échéance requis.'); }
    if (value.kind !== undefined) { if (!Object.hasOwn(KINDS, value.kind)) throw invalid('Type d’échéance inconnu.'); out.kind = value.kind; }
    if (value.dueDate !== undefined) { if (!validDate(value.dueDate)) throw invalid('Date attendue au format AAAA-MM-JJ.'); out.dueDate = value.dueDate; }
    if (value.dueTime !== undefined) { if (value.dueTime !== null && value.dueTime !== '' && !TIME.test(value.dueTime)) throw invalid('Heure attendue au format HH:MM.'); out.dueTime = value.dueTime || null; }
    if (value.note !== undefined) out.note = text(value.note, 'Note', 2000, { optional: true, multiline: true }).trim();
    if (value.visibleToClient !== undefined) { if (typeof value.visibleToClient !== 'boolean') throw invalid('Visibilité invalide.'); out.visibleToClient = value.visibleToClient ? 1 : 0; }
    return out;
  }
  const find = async (user, caseId, id, role) => {
    identifier(id);
    const row = await sql(`SELECT * FROM case_deadlines WHERE id=? AND tenantId=? AND caseId=?${visible(role)}`).get(id, user.tenantId, caseId);
    if (!row) throw missing();
    return row;
  };

  return {
    kinds: KINDS,
    async list(user, caseId) {
      const { role } = await access(user, caseId);
      const rows = await sql(`SELECT * FROM case_deadlines WHERE tenantId=? AND caseId=?${visible(role)} ORDER BY CASE status WHEN 'open' THEN 0 ELSE 1 END, dueDate, COALESCE(dueTime,'')`).all(user.tenantId, caseId);
      return { deadlines: rows.map(publicRow), canEdit: MANAGERS.includes(role), kinds: KINDS };
    },
    // `fromRequest` : l'échéance connue d'une demande guidée, inscrite par le serveur dans le dossier de la personne
    // cliente qui vient de le créer (fiche de demande, 30 novembre 2026); toujours visible d'elle.
    async create(user, caseId, body, { fromRequest = false } = {}) {
      await access(user, caseId, fromRequest ? ['owner', 'lawyer', 'client'] : MANAGERS);
      if (fromRequest) body = { ...body, visibleToClient: true };
      const value = { kind: 'autre', note: '', dueTime: null, visibleToClient: 0, ...input(body) };
      return tx(async () => {
        if ((await sql("SELECT COUNT(*) AS n FROM case_deadlines WHERE tenantId=? AND caseId=? AND status='open'").get(user.tenantId, caseId)).n >= MAX_OPEN) throw new HttpError(409, 'TOO_MANY_DEADLINES', 'Ce dossier compte déjà 300 échéances ouvertes.');
        const at = now();
        const row = { id: randomUUID(), tenantId: user.tenantId, caseId, ...value, status: 'open', createdAt: at, createdBy: user.subject, updatedAt: at, updatedBy: user.subject };
        await sql('INSERT INTO case_deadlines (id,tenantId,caseId,title,kind,dueDate,dueTime,note,visibleToClient,status,createdAt,createdBy,updatedAt,updatedBy) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)')
          .run(row.id, row.tenantId, row.caseId, row.title, row.kind, row.dueDate, row.dueTime, row.note, row.visibleToClient, row.status, row.createdAt, row.createdBy, row.updatedAt, row.updatedBy);
        await event(user, row, 'created', `${row.dueDate}${row.dueTime ? ` ${row.dueTime}` : ''} · ${row.title}`);
        await audit(user, caseId, 'deadline.created', row.id, { kind: row.kind, dueDate: row.dueDate, visibleToClient: Boolean(row.visibleToClient) });
        return { deadline: publicRow(row) };
      });
    },
    async update(user, caseId, id, body) {
      await access(user, caseId, MANAGERS);
      const value = input(body, true);
      if (!Object.keys(value).length) throw invalid('Aucun changement.');
      return tx(async () => {
        const row = await find(user, caseId, id, 'lawyer');
        if (row.status !== 'open') throw new HttpError(409, 'DEADLINE_CLOSED', 'Rouvrez l’échéance avant de la modifier.');
        const next = { ...row, ...value, updatedAt: now(), updatedBy: user.subject };
        await sql('UPDATE case_deadlines SET title=?, kind=?, dueDate=?, dueTime=?, note=?, visibleToClient=?, updatedAt=?, updatedBy=? WHERE id=?')
          .run(next.title, next.kind, next.dueDate, next.dueTime, next.note, next.visibleToClient, next.updatedAt, next.updatedBy, row.id);
        const changes = Object.keys(value).map(k => `${k}: ${row[k] ?? '—'} → ${next[k] ?? '—'}`).join('; ');
        await event(user, row, 'updated', changes);
        await audit(user, caseId, 'deadline.updated', row.id, { fields: Object.keys(value) });
        return { deadline: publicRow(next) };
      });
    },
    async transition(user, caseId, id, action) {
      await access(user, caseId, MANAGERS);
      const target = { done: 'done', reopen: 'open', cancel: 'cancelled' }[action];
      if (!target) throw invalid('Action inconnue.');
      return tx(async () => {
        const row = await find(user, caseId, id, 'lawyer');
        const allowed = { done: ['open'], open: ['done', 'cancelled'], cancelled: ['open'] }[target];
        if (!allowed.includes(row.status)) throw new HttpError(409, 'INVALID_TRANSITION', 'Cette action ne s’applique pas à l’état actuel.');
        const at = now();
        await sql('UPDATE case_deadlines SET status=?, updatedAt=?, updatedBy=? WHERE id=?').run(target, at, user.subject, row.id);
        await event(user, row, action === 'reopen' ? 'reopened' : target);
        await audit(user, caseId, `deadline.${action === 'reopen' ? 'reopened' : target}`, row.id, {});
        return { deadline: publicRow({ ...row, status: target, updatedAt: at }) };
      });
    },
    async history(user, caseId, id) {
      const { role } = await access(user, caseId);
      const row = await find(user, caseId, id, role);
      return { events: (await sql('SELECT seq, action, subject, detail, at FROM case_deadline_events WHERE deadlineId=? AND tenantId=? ORDER BY seq').all(row.id, user.tenantId)) };
    },
    // Open deadlines in the next `days` days across every case of the user, with what each role may see.
    async upcoming(user, days = 7) {
      if (!Number.isSafeInteger(days) || days < 1 || days > 90) throw invalid('Période attendue entre 1 et 90 jours.');
      const until = new Date(Date.parse(`${today()}T00:00:00Z`) + days * 86400000).toISOString().slice(0, 10);
      const rows = await sql(`SELECT d.*, c.title AS caseTitle, c.reference AS caseReference FROM case_deadlines d
        JOIN members m ON m.tenantId=d.tenantId AND m.caseId=d.caseId AND m.subject=?
        JOIN cases c ON c.tenantId=d.tenantId AND c.id=d.caseId
        WHERE d.tenantId=? AND d.status='open' AND d.dueDate<=? AND (m.role IN ('owner','lawyer') OR d.visibleToClient=1)
        ORDER BY d.dueDate, COALESCE(d.dueTime,'') LIMIT 200`).all(user.subject, user.tenantId, until);
      return { days, deadlines: rows.map(row => ({ ...publicRow(row), caseId: row.caseId, caseTitle: row.caseTitle, caseReference: row.caseReference })) };
    },
    async calendar(user, caseId) {
      const { role, title } = await access(user, caseId);
      const rows = await sql(`SELECT * FROM case_deadlines WHERE tenantId=? AND caseId=? AND status='open'${visible(role)} ORDER BY dueDate`).all(user.tenantId, caseId);
      const stamp = now().replace(/[-:]/gu, '').replace(/\.\d{3}/u, '');
      const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//BesoinAvocat//Echeances//FR', 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${ics(`Échéances · ${title}`)}`];
      for (const row of rows) {
        const date = row.dueDate.replace(/-/gu, '');
        const next = new Date(Date.parse(`${row.dueDate}T00:00:00Z`) + 86400000).toISOString().slice(0, 10).replace(/-/gu, '');
        lines.push('BEGIN:VEVENT', `UID:${row.id}@besoinavocat.ca`, `DTSTAMP:${stamp}`,
          ...(row.dueTime ? [`DTSTART;TZID=America/Toronto:${date}T${row.dueTime.replace(':', '')}00`, 'DURATION:PT1H'] : [`DTSTART;VALUE=DATE:${date}`, `DTEND;VALUE=DATE:${next}`]),
          `SUMMARY:${ics(`${KINDS[row.kind]} : ${row.title}`)}`, ...(row.note ? [`DESCRIPTION:${ics(row.note)}`] : []), 'END:VEVENT');
      }
      lines.push('END:VCALENDAR');
      await audit(user, caseId, 'deadline.calendar_exported', caseId, { count: rows.length });
      return `${lines.map(fold).join('\r\n')}\r\n`;
    },
  };
}
