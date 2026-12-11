import { toDatabase } from './db.mjs';
// Lot 53 : « Sécurité de mon compte ». Deux lectures du journal d'audit, sans rien écrire :
// 1. mon activité de sécurité (codes vérifiés, appareils, courriels d'avis, téléphone, intégrations, accès refusés);
// 2. les alertes de mes dossiers : un code de vérification d'appel faux ou bloqué saisi par une AUTRE personne du
//    dossier, signe qu'on a tenté d'appeler en se faisant passer pour moi ou pour un membre du dossier.
// Rien n'est inventé : chaque ligne est un événement réel du journal, avec son heure.
const MINE = Object.freeze({
  'call.verification.valid': 'Code d’appel vérifié : valide',
  'call.verification.invalid': 'Code d’appel vérifié : invalide',
  'call.verification.blocked': 'Vérification bloquée après 5 essais ratés',
  'access.denied': 'Accès refusé à un dossier',
  'role.denied': 'Action refusée par votre rôle',
  'push.device_added': 'Appareil ajouté aux avis',
  'push.device_removed': 'Appareil retiré des avis',
  'notifications.email_registered': 'Courriel d’avis enregistré',
  'notifications.email_verified': 'Courriel d’avis confirmé',
  'notifications.email_removed': 'Courriel d’avis retiré',
  'privacy.exported': 'Copie de vos renseignements téléchargée',
  'telephony.phone_saved': 'Numéro de téléphone enregistré',
  'telephony.phone_removed': 'Numéro de téléphone retiré',
  'integration.connected': 'Service externe connecté',
  'integration.disconnected': 'Service externe déconnecté',
  'calendar_feed.revoked': 'Lien d’agenda révoqué',
  'invitation.accepted': 'Invitation à un dossier acceptée',
  'support.ticket.created': 'Demande d’aide envoyée',
  'security.new_device': 'Connexion depuis un nouvel appareil',
  'security.sign_out_others': 'Autres appareils déconnectés',
});
const ALERTS = ['call.verification.invalid', 'call.verification.blocked'];
const DAY = 86_400_000;
const deviceOf = raw => { try { const label = JSON.parse(raw || '{}').label; return typeof label === 'string' ? label.slice(0, 60) : null; } catch { return null; } };

export function createSecurityActivity({ db, names = () => ({}), devices = () => [], clock = Date.now }) {
  db = toDatabase(db);
  if (!db) throw new Error('Security activity requires db');
  const sql = query => db.prepare(query);
  return {
    async read(user) {
      // Lot 79 : sans statistiques, SQLite choisissait de relire tous les événements de chaque dossier (330 ms pour 300 000 lignes).
      // L'index par action (lib/store.mjs) est imposé quand il existe : 0 ms. Une base sans ces index (tests unitaires) garde le plan par défaut.
      const indexes = new Set((await sql("SELECT name FROM sqlite_master WHERE type='index' AND tbl_name='audit_events'").all()).map(r => r.name));
      const by = name => (indexes.has(name) ? ` INDEXED BY ${name}` : '');
      const since = new Date(clock() - 30 * DAY).toISOString();
      const mine = (await sql(`SELECT a.action, a.createdAt, a.caseId, a.details, c.title FROM audit_events a${by('audit_subject_action')} LEFT JOIN cases c ON c.tenantId=a.tenantId AND c.id=a.caseId
        WHERE a.tenantId=? AND a.subject=? AND a.createdAt>? AND a.action IN (${Object.keys(MINE).map(() => '?').join(',')}) ORDER BY a.createdAt DESC LIMIT 40`)
        .all(user.tenantId, user.subject, since, ...Object.keys(MINE)))
        .map(r => ({ at: r.createdAt, action: r.action, label: MINE[r.action], caseTitle: r.title || null, detail: r.action === 'security.new_device' ? deviceOf(r.details) : null }));
      const rows = await sql(`SELECT a.action, a.createdAt, a.caseId, a.subject, c.title, o.role FROM audit_events a${by('audit_action_time')}
        JOIN members m ON m.tenantId=a.tenantId AND m.caseId=a.caseId AND m.subject=?
        JOIN cases c ON c.tenantId=a.tenantId AND c.id=a.caseId
        LEFT JOIN members o ON o.tenantId=a.tenantId AND o.caseId=a.caseId AND o.subject=a.subject
        WHERE a.tenantId=? AND a.subject!=? AND a.createdAt>? AND a.action IN (${ALERTS.map(() => '?').join(',')}) ORDER BY a.createdAt DESC LIMIT 40`)
        .all(user.subject, user.tenantId, user.subject, since, ...ALERTS);
      const named = await names(user.tenantId, rows.map(r => r.subject));
      const alerts = rows.map(r => ({ at: r.createdAt, caseId: r.caseId, caseTitle: r.title, blocked: r.action === 'call.verification.blocked',
        who: named[r.subject] || ({ owner: 'Responsable du dossier', lawyer: 'Avocat du dossier', client: 'Personne cliente' })[r.role] || 'Membre du dossier' }));
      // Lot 71 : qui a rejoint mes dossiers par code d'invitation (30 jours). Un membre déjà présent n'est pas une arrivée.
      const joined = (await sql(`SELECT a.createdAt, a.caseId, a.subject, a.details, c.title, o.role FROM audit_events a${by('audit_action_time')}
        JOIN members m ON m.tenantId=a.tenantId AND m.caseId=a.caseId AND m.subject=?
        JOIN cases c ON c.tenantId=a.tenantId AND c.id=a.caseId
        LEFT JOIN members o ON o.tenantId=a.tenantId AND o.caseId=a.caseId AND o.subject=a.subject
        WHERE a.tenantId=? AND a.subject!=? AND a.createdAt>? AND a.action='invitation.accepted' ORDER BY a.createdAt DESC LIMIT 40`)
        .all(user.subject, user.tenantId, user.subject, since))
        .filter(r => { try { return JSON.parse(r.details || '{}').alreadyMember !== true; } catch { return true; } });
      const joinedNames = await names(user.tenantId, joined.map(r => r.subject));
      // Lot 72 : pour un avocat, l'arrivée dit si son numéro du Barreau a été vérifié par l'équipe (lot 58).
      let hasBar = false;
      try { hasBar = (await sql('PRAGMA table_info(lawyer_accounts)').all()).some(c => c.name === 'barVerifiedAt'); } catch { hasBar = false; }
      const barOf = async subject => { if (!hasBar) return null; const row = await sql('SELECT barVerifiedAt FROM lawyer_accounts WHERE tenantId=? AND subject=? AND active=1').get(user.tenantId, subject); return row ? Boolean(row.barVerifiedAt) : null; };
      const arrivals = await Promise.all(joined.map(async r => ({ at: r.createdAt, caseId: r.caseId, caseTitle: r.title, barVerified: await barOf(r.subject),
        who: joinedNames[r.subject] || ({ owner: 'Responsable du dossier', lawyer: 'Avocat', client: 'Personne cliente' })[r.role] || 'Ancien membre du dossier' })));
      // Lot 104 : un avocat de mes dossiers a changé le nom affiché (ancien et nouveau nom, 30 jours).
      const renames = (await sql(`SELECT a.createdAt, a.caseId, a.details, c.title FROM audit_events a${by('audit_action_time')}
        JOIN members m ON m.tenantId=a.tenantId AND m.caseId=a.caseId AND m.subject=?
        JOIN cases c ON c.tenantId=a.tenantId AND c.id=a.caseId
        WHERE a.tenantId=? AND a.subject!=? AND a.createdAt>? AND a.action='lawyer.renamed' ORDER BY a.createdAt DESC LIMIT 40`)
        .all(user.subject, user.tenantId, user.subject, since))
        .map(r => { let d = {}; try { d = JSON.parse(r.details || '{}'); } catch { d = {}; } return { at: r.createdAt, caseId: r.caseId, caseTitle: r.title, from: typeof d.from === 'string' ? d.from : null, to: typeof d.to === 'string' ? d.to : null }; });
      return { since, mine, alerts, arrivals, renames, devices: await devices(user) };
    },
  };
}
