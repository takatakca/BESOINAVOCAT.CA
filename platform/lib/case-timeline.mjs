// Chronologie du dossier (lot 19, 30 novembre 2026) : un seul fil, pour le client comme pour l'avocat, qui réunit
// ce que les autres modules enregistrent déjà : ouverture du dossier, pièces, échanges, temps, échéances, pièces
// demandées, rendez-vous, appels MIMT, salles vidéo et envois à signer. Rien n'est inventé ni ajouté : chaque
// ligne vient d'une table existante, lue par la fonction de liste du module qui la possède, donc avec ses droits
// (les échéances non partagées, les envois à signer et la console restent côté avocat). Lecture seule.

export const TIMELINE_TYPES = Object.freeze({
  dossier: 'Dossier', piece: 'Pièce', message: 'Échange', temps: 'Temps', echeance: 'Échéance', demande: 'Pièce demandée',
  rendezvous: 'Rendez-vous', appel: 'Appel', video: 'Salle vidéo', signature: 'Signature',
});

const MAX_EVENTS = 400;
const excerpt = (text, max = 140) => { const value = String(text || '').replace(/\s+/gu, ' ').trim(); return value.length > max ? `${value.slice(0, max - 1)}…` : value; };
const minutes = n => (n >= 60 ? `${Math.floor(n / 60)} h ${String(n % 60).padStart(2, '0')}` : `${n} min`);
const seconds = s => (Number.isFinite(s) && s !== null ? `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : null);
const CALL_STATUS = { queued: 'en file', initiated: 'lancé', ringing: 'sonnerie', answered: 'en ligne', completed: 'terminé', missed: 'sans réponse', failed: 'échoué' };
const REQUEST_STATUS = { requested: ['demandée', 'warning'], provided: ['fournie, à vérifier', 'neutral'], accepted: ['acceptée', 'teal'], withdrawn: ['retirée', 'neutral'] };
const DEADLINE_STATUS = { open: ['à venir', 'warning'], done: ['réglée', 'teal'], cancelled: ['annulée', 'neutral'] };

export function createCaseTimeline({ store, deadlines, documentRequests, communications, telephony, video, signatures }) {
  // Each source is optional so the timeline degrades gracefully when a module is absent (tests, future splits).
  const safely = async fn => { try { return await fn(); } catch (error) { if (error?.status === 403) return null; throw error; } };

  async function list(user, caseId) {
    // Chemin léger (certification passe 1, lenteurs Chronologie) : la chronologie n'a
    // besoin que des colonnes utiles — details() décorait chaque pièce (même empreinte,
    // métadonnées d'import) et access() rouvrait le dossier une seconde fois pour le rôle.
    const detail = await store.timelineData(user, caseId);
    const role = detail.role;
    const manager = ['owner', 'lawyer'].includes(role);
    // Lot 34 : les titres nomment les personnes du dossier (comptes, lot 25); l'identifiant reste dans `by`.
    const people = detail.people || {};
    const who = subject => (subject ? (people[subject]?.name || subject) : null);
    const events = [];
    const push = (type, at, title, extra = {}) => { if (at) events.push({ type, typeLabel: TIMELINE_TYPES[type], at, title, detail: null, by: null, tone: 'neutral', status: null, ref: null, ...extra }); };

    push('dossier', detail.case.createdAt, 'Dossier ouvert', { by: detail.case.createdBy, detail: detail.case.reference || null, ref: { kind: 'case', id: caseId } });
    for (const doc of detail.documents) push('piece', doc.createdAt, doc.versionNumber > 1 ? `Nouvelle version de « ${doc.name} » (v${doc.versionNumber})` : `Pièce versée : ${doc.name}`,
      { by: doc.createdBy, detail: doc.reviewStatus === 'controle_visuel' ? 'Contrôle visuel fait' : 'À vérifier', tone: doc.reviewStatus === 'controle_visuel' ? 'teal' : 'warning', status: doc.reviewStatus, ref: { kind: 'document', id: doc.id } });
    for (const m of detail.messages) push('message', m.createdAt, excerpt(m.body), { by: m.authorSubject, ref: { kind: 'message', id: m.id } });
    for (const t of detail.timeEntries) push('temps', t.createdAt, `${minutes(t.minutes)} · ${excerpt(t.description, 100)}`, { by: t.authorSubject, detail: t.status === 'approved' ? 'Temps approuvé' : 'Temps soumis', tone: t.status === 'approved' ? 'teal' : 'neutral', status: t.status, ref: { kind: 'time', id: t.id } });

    const dl = deadlines ? await safely(() => deadlines.list(user, caseId)) : null;
    for (const d of dl?.deadlines || []) { const [label, tone] = DEADLINE_STATUS[d.status] || [d.status, 'neutral']; push('echeance', `${d.dueDate}T${d.dueTime || '00:00'}:00`, `${d.kindLabel || d.kind} : ${d.title}`, { by: d.createdBy, detail: label, tone, status: d.status, ref: { kind: 'deadline', id: d.id } }); }

    const req = documentRequests ? await safely(() => documentRequests.list(user, caseId)) : null;
    for (const r of req?.requests || []) { const [label, tone] = REQUEST_STATUS[r.status] || [r.status, 'neutral']; push('demande', r.createdAt, `Pièce demandée : ${r.title}`, { by: r.createdBy, detail: `${label}${r.dueDate ? ` · pour le ${r.dueDate}` : ''}`, tone: r.overdue ? 'warning' : tone, status: r.status, ref: { kind: 'request', id: r.id } }); }

    const comm = communications ? await safely(() => communications.list(user, caseId, { offset: 0, limit: 200 })) : null;
    for (const s of comm?.sessions || []) push('rendezvous', s.scheduledAt, `${s.kind === 'video' ? 'Visioconférence' : 'Appel planifié'} : ${s.title}`, { by: s.createdBy, detail: s.status === 'cancelled' ? 'Annulé' : 'Planifié', tone: s.status === 'cancelled' ? 'neutral' : 'teal', status: s.status, ref: { kind: 'session', id: s.id } });

    const calls = telephony ? await safely(() => telephony.listCalls(user, caseId)) : null;
    for (const c of calls?.calls || []) push('appel', c.createdAt, `Appel MIMT : ${who(c.callerSubject) || 'externe'} → ${who(c.calleeSubject || c.answeredBy) || '—'}`, { by: c.callerSubject, detail: [CALL_STATUS[c.status] || c.status, seconds(c.durationSeconds)].filter(Boolean).join(' · '), tone: c.status === 'completed' ? 'teal' : ['missed', 'failed'].includes(c.status) ? 'warning' : 'neutral', status: c.status, ref: { kind: 'call', id: c.id } });

    const rooms = video ? await safely(() => video.history(user, caseId)) : null;
    for (const r of rooms || []) push('video', r.createdAt, r.endedAt ? 'Salle vidéo tenue' : 'Salle vidéo ouverte', { by: r.createdBy, detail: r.attendance?.length ? `${r.attendance.length} présent${r.attendance.length > 1 ? 's' : ''} : ${r.attendance.map(a => who(a.subject)).join(', ')}` : null, tone: r.endedAt ? 'neutral' : 'teal', status: r.endedAt ? 'ended' : 'open', ref: { kind: 'video', id: r.id } });

    const sig = manager && signatures ? await safely(() => signatures.list(user, caseId)) : null;
    for (const e of sig?.envelopes || []) push('signature', e.createdAt, `À signer : ${e.documentName}`, { by: null, detail: `${e.statusLabel || e.status} · ${e.signerName}`, tone: e.status === 'completed' ? 'teal' : e.open ? 'warning' : 'neutral', status: e.status, ref: { kind: 'signature', id: e.id } });

    events.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
    const counts = {};
    for (const e of events) counts[e.type] = (counts[e.type] || 0) + 1;
    return { events: events.slice(0, MAX_EVENTS), total: events.length, counts, types: TIMELINE_TYPES, role, people };
  }

  return Object.freeze({ list });
}
