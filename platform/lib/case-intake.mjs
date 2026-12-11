import { CONTACT_PREFERENCES, DOMAINS, OBJECTIVES, REGIONS, STAGES, URGENCIES } from './catalog.mjs';
import { toDatabase } from './db.mjs';
import { QUESTIONNAIRE_SCHEMA, legalAidAsked, otherPartiesAsked, pruneQuestionnaireAnswers } from './questionnaire.mjs';
import { HttpError, invalid } from './validation.mjs';

// Fiche de demande (demande du propriétaire, 30 novembre 2026) : « toujours prendre tous les questionnements, le nom,
// toutes les questions qu'on a déjà prescrites… quand le client s'inscrit, toute cette information-là va directement
// dans son profil » et dans son dossier, classé par domaine de droit.
//
// La demande guidée (/demande) remet ses réponses au tableau de bord. Après la preuve du courriel (code ou Google), le
// navigateur les dépose ici comme « demande en attente » du compte; elles survivent ainsi au passage chez Stripe (carte
// de l'essai, D-046) et chez Google. À la création du premier dossier, la demande devient la fiche du dossier : domaine,
// résumé, réponses aux questions du domaine, urgence, échéance (inscrite à l'agenda du dossier), autres parties, aide
// juridique, disponibilités, préférences de contact. Aucune conclusion juridique n'est tirée des réponses.
//
// Tout est conservé dans la base du portail (pas dans Supabase). Les valeurs inconnues sont écartées sans erreur : la
// fiche vient de notre propre page, mais une version plus ancienne de la page ne doit jamais bloquer l'inscription.
export const FICHE_VERSION = '2026-11-30.1';
const MAX_SUMMARY = 1500, MAX_NAMES = 300, MAX_SLOTS = 10, MAX_BODY_KEYS = 24;
const flow = QUESTIONNAIRE_SCHEMA.flow;
const plain = value => value && typeof value === 'object' && !Array.isArray(value) && [Object.prototype, null].includes(Object.getPrototypeOf(value));
const idsOf = list => list.map(item => item.id);
const labelIn = (list, id, lang = 'fr') => list.find(item => item.id === id)?.label?.[lang] ?? null;
const pick = (list, value) => (typeof value === 'string' && idsOf(list).includes(value) ? value : null);
const DOMAIN_IDS = idsOf(DOMAINS);
const cleanText = (value, max, { multiline = false } = {}) => {
  if (typeof value !== 'string' || !value.isWellFormed()) return '';
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu : /[\u0000-\u001f\u007f]/gu;
  const out = value.replace(controls, ' ').normalize('NFC');
  return (multiline ? out.replace(/[ \t]+/gu, ' ') : out.replace(/\s+/gu, ' ')).trim().slice(0, max);
};
const validDay = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/u.test(value)) return false;
  const time = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value;
};

// Ce que le portail retient d'une demande, valeurs inconnues écartées. `time` : horloge du serveur.
export function sanitizeFiche(body, time = Date.now()) {
  if (!plain(body) || Object.keys(body).length > MAX_BODY_KEYS) throw invalid('Demande invalide.');
  const domain = typeof body.domain === 'string' && DOMAIN_IDS.includes(body.domain) ? body.domain : null;
  const fiche = { version: FICHE_VERSION, domain, summary: cleanText(body.summary, MAX_SUMMARY, { multiline: true }) };
  if (domain && Object.hasOwn(QUESTIONNAIRE_SCHEMA.domains, domain) && plain(body.answers)) {
    const answers = pruneQuestionnaireAnswers(domain, body.answers);
    if (Object.keys(answers).length) fiche.answers = answers;
  }
  for (const [key, list] of [['stage', STAGES], ['objective', OBJECTIVES], ['urgency', URGENCIES], ['region', REGIONS], ['contactPreference', CONTACT_PREFERENCES]]) {
    const value = pick(list, body[key]);
    if (value) fiche[key] = value;
  }
  if (validDay(body.deadline)) {
    const days = (Date.parse(`${body.deadline}T00:00:00Z`) - time) / 86_400_000;
    if (days > -400 && days < 1831) fiche.deadline = body.deadline;
  }
  if ((!domain || otherPartiesAsked(domain)) && plain(body.otherParties)) {
    const status = pick(flow.otherParties.statuses, body.otherParties.status);
    if (status === 'named') { const names = cleanText(body.otherParties.names, MAX_NAMES); fiche.otherParties = names ? { status, names } : { status: 'unknown' }; }
    else if (status) fiche.otherParties = { status };
  }
  if ((!domain || legalAidAsked(domain)) && plain(body.legalAid)) {
    const legalAid = {};
    for (const key of ['interest', 'household', 'income']) { const value = pick(flow.legalAid[key], body.legalAid[key]); if (value) legalAid[key] = value; }
    if (Object.keys(legalAid).length) fiche.legalAid = legalAid;
  }
  if (plain(body.availability)) {
    if (body.availability.asap === true) fiche.availability = { asap: true };
    else if (Array.isArray(body.availability.slots)) {
      const periods = idsOf(flow.availability.periods);
      const slots = [...new Set(body.availability.slots.filter(slot => typeof slot === 'string' && /^\d{4}-\d{2}-\d{2}:[a-z]+$/u.test(slot) && validDay(slot.slice(0, 10)) && periods.includes(slot.slice(11))))].sort((a, b) => a.slice(0, 10).localeCompare(b.slice(0, 10)) || periods.indexOf(a.slice(11)) - periods.indexOf(b.slice(11))).slice(0, MAX_SLOTS);
      if (slots.length) fiche.availability = { slots };
    }
  }
  if (Array.isArray(body.contactTimes)) {
    const times = idsOf(flow.contactTimes).filter(item => body.contactTimes.includes(item));
    if (times.length) fiche.contactTimes = times;
  }
  if (typeof body.acceptRemote === 'boolean') fiche.acceptRemote = body.acceptRemote;
  if (typeof body.phone === 'string') { const phone = cleanText(body.phone, 32); if (/^[+()0-9 .-]{7,32}$/u.test(phone)) fiche.phone = phone; }
  if (body.language === 'en' || body.language === 'fr') fiche.language = body.language;
  return fiche;
}
const empty = fiche => !fiche.domain && !fiche.summary && Object.keys(fiche).length <= 3;

const PERIOD_LABELS = Object.fromEntries(flow.availability.periods.map(item => [item.id, item.label.fr]));
const dayLabel = value => new Date(`${value}T12:00:00Z`).toLocaleDateString('fr-CA', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const longDate = value => new Date(`${value}T12:00:00Z`).toLocaleDateString('fr-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });
// Titre proposé pour le premier dossier : le domaine, précisé par le sujet choisi quand il existe.
export function suggestedTitle(fiche) {
  const domain = labelIn(DOMAINS, fiche?.domain);
  if (!domain) return 'Ma demande';
  const topic = fiche.answers?.topic && QUESTIONNAIRE_SCHEMA.domains[fiche.domain]?.questions.find(q => q.id === 'topic')?.options.find(o => o.id === fiche.answers.topic)?.label.fr;
  return topic && !/^autre/iu.test(topic) ? `${domain} — ${topic}` : domain;
}
function questionRows(fiche) {
  const questions = fiche.domain ? QUESTIONNAIRE_SCHEMA.domains[fiche.domain]?.questions || [] : [];
  return questions.filter(q => fiche.answers && Object.hasOwn(fiche.answers, q.id)).map(q => ({ label: q.label.fr, value: q.options.find(o => o.id === fiche.answers[q.id])?.label.fr ?? '' }));
}
function availabilityText(availability) {
  if (!availability) return null;
  if (availability.asap) return 'Le plus tôt possible';
  return availability.slots.map(slot => `${dayLabel(slot.slice(0, 10))} · ${PERIOD_LABELS[slot.slice(11)] ?? ''}`).join(', ');
}
// La fiche en sections lisibles, pour les membres du dossier (la personne cliente et son avocat).
export function describeFiche(fiche) {
  if (!fiche) return [];
  const sections = [];
  const add = (title, rows) => { const kept = rows.filter(row => row.value); if (kept.length) sections.push({ title, rows: kept }); };
  add('Questions du domaine', [{ label: 'Domaine de droit', value: labelIn(DOMAINS, fiche.domain) }, ...questionRows(fiche)]);
  add('Situation', [{ label: 'Où en est le dossier', value: labelIn(STAGES, fiche.stage) }, { label: 'Objectif', value: labelIn(OBJECTIVES, fiche.objective) }]);
  add('Urgence et échéance', [{ label: 'Délai souhaité', value: labelIn(URGENCIES, fiche.urgency) }, { label: 'Échéance connue', value: fiche.deadline ? longDate(fiche.deadline) : null }]);
  if (fiche.otherParties) add('Autres parties', [{ label: 'Autre partie', value: labelIn(flow.otherParties.statuses, fiche.otherParties.status) }, { label: 'Nom', value: fiche.otherParties.names || null }]);
  if (fiche.legalAid) add('Aide juridique', [{ label: 'Type d’avocat recherché', value: labelIn(flow.legalAid.interest, fiche.legalAid.interest) }, { label: 'Ménage', value: labelIn(flow.legalAid.household, fiche.legalAid.household) }, { label: 'Revenu du ménage', value: labelIn(flow.legalAid.income, fiche.legalAid.income) }]);
  add('Disponibilités pour un premier échange', [{ label: 'Plages', value: availabilityText(fiche.availability) }]);
  add('Coordonnées et préférences', [{ label: 'Téléphone', value: fiche.phone || null }, { label: 'Région', value: labelIn(REGIONS, fiche.region) },
    { label: 'Moyen de contact préféré', value: labelIn(CONTACT_PREFERENCES, fiche.contactPreference) },
    { label: 'Meilleurs moments', value: fiche.contactTimes?.map(id => labelIn(flow.contactTimes, id)).join(', ') || null },
    { label: 'Service à distance accepté', value: fiche.acceptRemote === undefined ? null : fiche.acceptRemote ? 'Oui' : 'Non' }]);
  return sections;
}
// Ce qu'un avocat lit avant d'accepter (D-036) : jamais de nom, de téléphone, d'autre partie ni de revenu.
export function briefOf(fiche) {
  if (!fiche) return [];
  return [...questionRows(fiche), { label: 'Où en est le dossier', value: labelIn(STAGES, fiche.stage) }, { label: 'Objectif', value: labelIn(OBJECTIVES, fiche.objective) },
    { label: 'Délai souhaité', value: labelIn(URGENCIES, fiche.urgency) }, { label: 'Échéance connue', value: fiche.deadline ? longDate(fiche.deadline) : null },
    { label: 'Région', value: labelIn(REGIONS, fiche.region) }, { label: 'Service à distance', value: fiche.acceptRemote ? 'Accepté' : null },
    { label: 'Aide juridique', value: fiche.legalAid?.interest === 'check' ? 'Souhaite vérifier l’admissibilité' : null }].filter(row => row.value);
}

// Questions propres à une catégorie (domaine), en français, pour la fenêtre « Questions du domaine ».
export function questionsFor(domain) {
  const questions = domain && Object.hasOwn(QUESTIONNAIRE_SCHEMA.domains, domain) ? QUESTIONNAIRE_SCHEMA.domains[domain].questions : [];
  return questions.map(q => ({ id: q.id, label: q.label.fr, ...(q.when ? { when: { field: q.when.field, values: [...q.when.values] } } : {}), options: q.options.map(o => ({ id: o.id, label: o.label.fr })) }));
}

export function createCaseIntake({ db, access, audit, clock = Date.now }) {
  db = toDatabase(db);
  db.exec(`
    CREATE TABLE IF NOT EXISTS client_pending_requests (
      tenantId TEXT NOT NULL, subject TEXT NOT NULL, fiche TEXT NOT NULL, createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
      PRIMARY KEY(tenantId,subject)
    ) STRICT;
    CREATE TABLE IF NOT EXISTS case_fiches (
      tenantId TEXT NOT NULL, caseId TEXT NOT NULL, fiche TEXT NOT NULL, source TEXT NOT NULL CHECK(source IN ('demande','tableau')),
      createdAt TEXT NOT NULL, updatedAt TEXT NOT NULL,
      PRIMARY KEY(tenantId,caseId), FOREIGN KEY(tenantId,caseId) REFERENCES cases(tenantId,id)
    ) STRICT;
  `);
  const sql = query => db.prepare(query);
  const now = () => new Date(clock()).toISOString();
  const parse = row => { try { return row ? JSON.parse(row.fiche) : null; } catch { return null; } };
  const PENDING_DAYS = 60;
  const pendingRow = async user => {
    const row = await sql('SELECT * FROM client_pending_requests WHERE tenantId=? AND subject=?').get(user.tenantId, user.subject);
    if (row && Date.parse(row.updatedAt) < clock() - PENDING_DAYS * 86_400_000) { await sql('DELETE FROM client_pending_requests WHERE tenantId=? AND subject=?').run(user.tenantId, user.subject); return null; }
    return row ?? null;
  };
  const publicPending = row => { const fiche = parse(row); return fiche ? { fiche, sections: describeFiche(fiche), suggestedTitle: suggestedTitle(fiche), savedAt: row.updatedAt } : null; };
  const ficheRow = async (tenantId, caseId) => (await sql('SELECT * FROM case_fiches WHERE tenantId=? AND caseId=?').get(tenantId, caseId)) ?? null;
  const write = async (user, caseId, fiche, source) => {
    const at = now();
    await sql(`INSERT INTO case_fiches (tenantId,caseId,fiche,source,createdAt,updatedAt) VALUES (?,?,?,?,?,?)
      ON CONFLICT(tenantId,caseId) DO UPDATE SET fiche=excluded.fiche,updatedAt=excluded.updatedAt`).run(user.tenantId, caseId, JSON.stringify(fiche), source, at, at);
  };
  const publicFiche = row => { const fiche = parse(row); return fiche ? { fiche, sections: describeFiche(fiche), source: row.source, updatedAt: row.updatedAt } : { fiche: null, sections: [], source: null, updatedAt: null }; };

  return {
    version: FICHE_VERSION,
    async pending(user) { return publicPending(await pendingRow(user)); },
    async savePending(user, body) {
      const fiche = sanitizeFiche(body, clock());
      if (empty(fiche)) throw invalid('La demande est vide.');
      const at = now();
      await sql(`INSERT INTO client_pending_requests (tenantId,subject,fiche,createdAt,updatedAt) VALUES (?,?,?,?,?)
        ON CONFLICT(tenantId,subject) DO UPDATE SET fiche=excluded.fiche,updatedAt=excluded.updatedAt`).run(user.tenantId, user.subject, JSON.stringify(fiche), at, at);
      await audit(user, null, 'client.request_saved', null, { domain: fiche.domain, answers: Object.keys(fiche.answers || {}).length, deadline: Boolean(fiche.deadline) });
      return publicPending(await pendingRow(user));
    },
    async discardPending(user) { await sql('DELETE FROM client_pending_requests WHERE tenantId=? AND subject=?').run(user.tenantId, user.subject); return { pending: null }; },
    // Appelé par le serveur une fois le dossier créé (même transaction logique) : la demande devient la fiche du dossier.
    async attachPending(user, caseId, overrides = {}) {
      const fiche = parse(await pendingRow(user));
      if (!fiche) throw new HttpError(404, 'NO_PENDING_REQUEST', 'Aucune demande en attente pour ce compte.');
      const merged = { ...fiche, ...(overrides.domain !== undefined ? { domain: overrides.domain } : {}), ...(overrides.summary !== undefined ? { summary: overrides.summary } : {}) };
      if (merged.domain !== fiche.domain) delete merged.answers;
      await write(user, caseId, merged, 'demande');
      await sql('DELETE FROM client_pending_requests WHERE tenantId=? AND subject=?').run(user.tenantId, user.subject);
      await audit(user, caseId, 'case.fiche_created', caseId, { source: 'demande', domain: merged.domain });
      return merged;
    },
    // `domain` : la catégorie actuelle du dossier; ses questions accompagnent la fiche pour y répondre du tableau de bord.
    async fiche(user, caseId, domain = null) { await access(user, caseId); return { ...publicFiche(await ficheRow(user.tenantId, caseId)), questions: questionsFor(domain) }; },
    // Questions du domaine répondues depuis le tableau de bord (dossier créé sans passer par la demande, ou réponses
    // à revoir). Seules les réponses aux questions du domaine du dossier changent; le reste de la fiche est gardé.
    async answer(user, caseId, domain, body) {
      await access(user, caseId, ['owner', 'client', 'lawyer']);
      if (!plain(body) || Object.keys(body).some(key => key !== 'answers') || !plain(body.answers)) throw invalid('Réponses invalides.');
      if (!domain || !Object.hasOwn(QUESTIONNAIRE_SCHEMA.domains, domain)) throw new HttpError(409, 'DOMAIN_REQUIRED', 'Précisez d’abord le domaine de droit du dossier.');
      const current = parse(await ficheRow(user.tenantId, caseId)) ?? { version: FICHE_VERSION, domain, summary: '' };
      const answers = pruneQuestionnaireAnswers(domain, body.answers);
      const next = { ...current, version: FICHE_VERSION, domain, answers };
      if (!Object.keys(answers).length) delete next.answers;
      await write(user, caseId, next, (await ficheRow(user.tenantId, caseId))?.source ?? 'tableau');
      await audit(user, caseId, 'case.fiche_answered', caseId, { domain, answers: Object.keys(answers).length });
      return { ...publicFiche(await ficheRow(user.tenantId, caseId)), questions: questionsFor(domain) };
    },
    // Résumé non identifiant pour la liste « Dossiers prêts à accepter ».
    async briefFor(tenantId, caseId) { return briefOf(parse(await ficheRow(tenantId, caseId))); },
    // Catégorie (domaine) d'un dossier changée : les réponses de l'ancien domaine ne s'appliquent plus.
    async domainChanged(tenantId, caseId, domain) {
      const fiche = parse(await ficheRow(tenantId, caseId));
      if (!fiche || fiche.domain === domain) return;
      const next = { ...fiche, domain }; delete next.answers;
      await sql('UPDATE case_fiches SET fiche=?,updatedAt=? WHERE tenantId=? AND caseId=?').run(JSON.stringify(next), now(), tenantId, caseId);
    },
  };
}
