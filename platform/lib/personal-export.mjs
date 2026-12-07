import { toDatabase } from './db.mjs';
// Lot 95 : copie de mes renseignements (Loi 25, droit à la portabilité). La personne télécharge, dans un format
// structuré et courant (JSON), ce que le portail garde à son sujet : compte, dossiers où elle est membre, ce qu'elle a
// écrit, avis, appareils, téléphone, forfait, services reliés, demandes d'aide et activité. Chaque colonne est nommée :
// aucun secret (jeton, empreinte de code, clé de navigateur, identifiant d'appareil) ne sort, et rien de ce qu'une
// autre personne a écrit dans un dossier n'y est copié (les pièces se téléchargent dossier par dossier).
const LIMIT = 1000;
// Lot 98 : au plus 5 copies par 24 h. Une session volée ne peut pas aspirer le compte en boucle, et la requête est lourde.
export const EXPORTS_PER_DAY = 5;

export function createPersonalExport({ db, clock = Date.now }) {
  db = toDatabase(db);
  const exists = new Map();
  const has = async table => {
    if (!exists.has(table)) exists.set(table, Boolean(await db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name=?").get(table)));
    return exists.get(table);
  };
  const all = async (table, query, ...args) => (await has(table) ? (await db.prepare(query).all(...args)).map(row => ({ ...row })) : []);
  const one = async (table, query, ...args) => (await has(table) ? ((await db.prepare(query).get(...args)) ?? null) : null);
  const plain = row => (row ? { ...row } : null);
  // Lot 96 : les notes internes de l'équipe ne sont pas des renseignements donnés à la personne.
  const hasInternal = async () => (await has('support_messages')) && (await db.prepare('PRAGMA table_info(support_messages)').all()).some(c => c.name === 'internal');

  async function build(user) {
    const t = user.tenantId, s = user.subject;
    const tickets = await all('support_tickets', 'SELECT id, reference, category, title, status, priority, createdAt, updatedAt FROM support_tickets WHERE tenantId=? AND subject=? ORDER BY createdAt', t, s);
    for (const ticket of tickets) {
      ticket.messages = (await all('support_messages', `SELECT fromTeam, body, at FROM support_messages WHERE ticketId=? AND tenantId=?${await hasInternal() ? ' AND internal=0' : ''} ORDER BY seq`, ticket.id, t))
        .map(m => ({ de: m.fromTeam ? 'Service à la clientèle' : 'Vous', body: m.body, at: m.at }));
      ticket.avis = plain(await one('support_ratings', 'SELECT rating, comment, at FROM support_ratings WHERE ticketId=? AND subject=?', ticket.id, s));
      delete ticket.id;
    }
    const lawyer = plain(await one('lawyer_accounts', 'SELECT email, name, barNumber, firm, domains, createdAt, updatedAt, barVerifiedAt, barCheck FROM lawyer_accounts WHERE tenantId=? AND subject=?', t, s));
    if (lawyer) { try { lawyer.domains = JSON.parse(lawyer.domains || '[]'); } catch { lawyer.domains = []; } }
    return {
      format: 'BesoinAvocat · copie de mes renseignements · v1',
      creeLe: new Date(clock()).toISOString(),
      note: 'Ce fichier contient ce que le portail garde à votre sujet. Les pièces et les échanges des dossiers se téléchargent dans chaque dossier. Pour une correction ou une suppression : Réglages, « Sécurité de mon compte », « Faire une demande sur mes renseignements ».',
      compte: {
        identifiant: s,
        client: plain(await one('client_accounts', 'SELECT email, name, active, createdAt, updatedAt FROM client_accounts WHERE tenantId=? AND subject=?', t, s)),
        avocat: lawyer,
      },
      dossiers: await all('members', 'SELECT m.caseId, m.role, c.title, c.reference, c.createdAt FROM members m JOIN cases c ON c.id=m.caseId AND c.tenantId=m.tenantId WHERE m.tenantId=? AND m.subject=? ORDER BY c.createdAt', t, s),
      ecrits: {
        messages: await all('messages', `SELECT caseId, body, createdAt FROM messages WHERE tenantId=? AND authorSubject=? ORDER BY createdAt LIMIT ${LIMIT}`, t, s),
        temps: await all('time_entries', `SELECT caseId, description, minutes, status, createdAt FROM time_entries WHERE tenantId=? AND authorSubject=? ORDER BY createdAt LIMIT ${LIMIT}`, t, s),
      },
      avis: {
        courriel: plain(await one('notification_contacts', 'SELECT email, status, paused, consentAt, verifiedAt, updatedAt FROM notification_contacts WHERE tenantId=? AND subject=?', t, s)),
        envois: await all('notification_log', `SELECT kind, status, caseId, createdAt FROM notification_log WHERE tenantId=? AND subject=? ORDER BY at DESC LIMIT ${LIMIT}`, t, s),
        appareils: await all('push_subscriptions', 'SELECT label, createdAt, lastSentAt FROM push_subscriptions WHERE tenantId=? AND subject=? ORDER BY createdAt', t, s),
      },
      appareilsConnectes: await all('login_devices', 'SELECT label, firstSeen, lastSeen FROM login_devices WHERE tenantId=? AND subject=? ORDER BY lastSeen DESC', t, s),
      telephone: {
        numero: plain(await one('telephony_phones', 'SELECT phone, consentAt, updatedAt FROM telephony_phones WHERE tenantId=? AND subject=?', t, s)),
        mimt: plain(await one('telephony_members', 'SELECT displayName, mobile, lineNumber, active, createdAt, updatedAt FROM telephony_members WHERE tenantId=? AND subject=?', t, s)),
      },
      forfait: {
        client: plain(await one('billing_accounts', 'SELECT trialStartedAt, trialEndsAt, createdAt, updatedAt FROM billing_accounts WHERE tenantId=? AND subject=?', t, s)),
        avocat: plain(await one('lawyer_memberships', 'SELECT status, plan, currentPeriodEnd, cancelAtPeriodEnd, trialStartedAt, trialEndsAt, updatedAt FROM lawyer_memberships WHERE tenantId=? AND subject=?', t, s)),
      },
      servicesRelies: await all('integration_connections', 'SELECT provider, status, accountLabel, connectedAt, updatedAt FROM integration_connections WHERE tenantId=? AND subject=? ORDER BY provider', t, s),
      signatures: await all('signature_envelopes', 'SELECT caseId, documentName, signerName, status, createdAt, updatedAt FROM signature_envelopes WHERE tenantId=? AND subject=? ORDER BY createdAt', t, s),
      demandesDAide: tickets,
      activite: await all('audit_events', `SELECT action, caseId, createdAt FROM audit_events WHERE tenantId=? AND subject=? ORDER BY createdAt DESC LIMIT ${LIMIT}`, t, s),
    };
  }
  // Nombre de copies déjà téléchargées dans les dernières 24 h (lu dans le journal, donc vrai après un redémarrage).
  async function recentCount(user) {
    const since = new Date(clock() - 86_400_000).toISOString();
    return (await one('audit_events', "SELECT COUNT(*) AS n FROM audit_events WHERE tenantId=? AND subject=? AND action='privacy.exported' AND createdAt>?", user.tenantId, user.subject, since))?.n ?? 0;
  }
  return { build, recentCount };
}
