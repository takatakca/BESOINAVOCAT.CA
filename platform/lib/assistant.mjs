import { HttpError, invalid } from './validation.mjs';
import { toDatabase } from './db.mjs';

// Assistant du guide (lot 106) : répond aux questions sur l'usage du portail, en français ou en anglais, par l'API
// Messages de Claude (https://api.anthropic.com/v1/messages). Ce qui part chez le fournisseur : la question tapée,
// rien d'autre (aucune pièce, aucun message, aucun nom de dossier). Rien n'est gardé de la question ni de la réponse :
// seul le moment de chaque question est noté, pour la limite par jour. L'assistant ne donne aucun conseil juridique
// et renvoie vers l'avocat. Éteint tant que BESOINAVOCAT_AI_API_KEY n'est pas posé dans Coolify.
// Appel HTTP direct (fetch) : le portail n'a aucune dépendance npm, et chaque fournisseur est injectable pour les tests.
const API = 'https://api.anthropic.com/v1/messages';
const TIMEOUT_MS = 45000;
const MAX_RESPONSE = 256 * 1024;
const MAX_QUESTION = 800;
export const QUESTIONS_PER_DAY = 40;
const DEFAULT_MODEL = 'claude-opus-5-5';

export const ASSISTANT_SYSTEM = [
  'Tu es le guide du portail BesoinAvocat (portail.besoinavocat.ca), une plateforme québécoise où une personne prépare son dossier pour qu’un avocat du domaine concerné puisse l’accepter.',
  'Tu expliques comment utiliser le portail : créer un dossier, ajouter des pièces avec leur provenance, écrire à l’avocat, prendre rendez-vous, appels vidéo intégrés, appels téléphoniques par MIMT avec code de vérification, signatures, échéances, forfaits et essai de 14 jours, sécurité du compte, soutien (menu Aide, « Écrire au soutien »).',
  'Règles absolues : tu ne donnes aucun conseil juridique, aucune opinion sur les chances d’un dossier, aucun délai ou montant de jugement; pour toute question de droit, tu dis que seule l’avocate ou l’avocat du dossier peut répondre, et comment lui écrire dans le portail.',
  'Tu n’inventes ni avocat, ni prix, ni délai de réponse, ni fonction. Si tu ne sais pas, dis-le et propose « Écrire au soutien ». Ne demande jamais de mot de passe, de code ou de numéro de carte.',
  'Réponds dans la langue de la question, en 120 mots au plus, en phrases simples, sans titres.',
].join('\n');

export function assistantConfiguration(env = process.env) {
  const key = typeof env.BESOINAVOCAT_AI_API_KEY === 'string' && /^sk-ant-[A-Za-z0-9_-]{20,400}$/u.test(env.BESOINAVOCAT_AI_API_KEY) ? env.BESOINAVOCAT_AI_API_KEY : null;
  const model = typeof env.BESOINAVOCAT_AI_MODEL === 'string' && /^claude-[a-z0-9-]{3,60}$/u.test(env.BESOINAVOCAT_AI_MODEL) ? env.BESOINAVOCAT_AI_MODEL : DEFAULT_MODEL;
  return Object.freeze({ apiKey: key, model });
}

export function createAssistant({ db, config = assistantConfiguration({}), fetch = globalThis.fetch, clock = Date.now }) {
  db = toDatabase(db);
  if (!db) throw new Error('Assistant requires db');
  db.exec(`
    CREATE TABLE IF NOT EXISTS assistant_usage (subject TEXT NOT NULL, at TEXT NOT NULL) STRICT;
    CREATE INDEX IF NOT EXISTS assistant_usage_subject ON assistant_usage(subject, at);
  `);
  const configured = () => Boolean(config.apiKey);
  const since = () => new Date(clock() - 86400000).toISOString();
  const used = async user => (await db.prepare('SELECT COUNT(*) AS n FROM assistant_usage WHERE subject=? AND at>=?').get(user.subject, since())).n;

  async function ask(user, body) {
    if (!configured()) throw new HttpError(503, 'ASSISTANT_OFF', 'L’assistant du guide n’est pas ouvert sur ce serveur.');
    const keys = body && typeof body === 'object' && !Array.isArray(body) ? Object.keys(body) : null;
    if (!keys || keys.some(key => key !== 'question')) throw invalid('Seule la question est acceptée.');
    const question = typeof body.question === 'string' ? body.question.replace(/[\u0000-\u0008\u000b-\u001f\u007f]/gu, ' ').trim() : '';
    if (!question) throw invalid('Écrivez votre question.');
    if (question.length > MAX_QUESTION) throw invalid(`La question dépasse ${MAX_QUESTION} caractères.`);
    if ((await used(user)) >= QUESTIONS_PER_DAY) throw new HttpError(429, 'ASSISTANT_LIMIT', `Vous avez posé ${QUESTIONS_PER_DAY} questions en 24 heures. Réessayez demain, ou écrivez au soutien.`);
    await db.prepare('INSERT INTO assistant_usage (subject, at) VALUES (?, ?)').run(user.subject, new Date(clock()).toISOString());
    await db.prepare('DELETE FROM assistant_usage WHERE at < ?').run(new Date(clock() - 7 * 86400000).toISOString());
    let response;
    try {
      response = await fetch(API, {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': config.apiKey, 'anthropic-version': '2023-06-01', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
        body: JSON.stringify({ model: config.model, max_tokens: 2000, system: ASSISTANT_SYSTEM, output_config: { effort: 'low' }, fallbacks: 'default', messages: [{ role: 'user', content: question }] }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch { throw new HttpError(503, 'ASSISTANT_UNAVAILABLE', 'Le guide ne répond pas pour l’instant. Réessayez dans un moment.'); }
    const raw = await response.text().catch(() => '');
    if (raw.length > MAX_RESPONSE) throw new HttpError(502, 'ASSISTANT_UNAVAILABLE', 'Le guide ne répond pas pour l’instant. Réessayez dans un moment.');
    if (response.status === 429 || response.status >= 500) throw new HttpError(503, 'ASSISTANT_UNAVAILABLE', 'Le guide est très sollicité. Réessayez dans un moment.');
    if (!response.ok) { console.warn(`assistant: HTTP ${response.status}`); throw new HttpError(502, 'ASSISTANT_UNAVAILABLE', 'Le guide ne répond pas pour l’instant. Réessayez dans un moment.'); }
    let data; try { data = JSON.parse(raw); } catch { throw new HttpError(502, 'ASSISTANT_UNAVAILABLE', 'Le guide ne répond pas pour l’instant. Réessayez dans un moment.'); }
    if (data?.stop_reason === 'refusal') return { answer: 'Je ne peux pas répondre à cette question. Pour une question de droit, écrivez à votre avocat dans le dossier; pour le portail, utilisez « Écrire au soutien ».', remaining: QUESTIONS_PER_DAY - await used(user) };
    const answer = (Array.isArray(data?.content) ? data.content : []).filter(block => block?.type === 'text' && typeof block.text === 'string').map(block => block.text).join('\n').trim().slice(0, 4000);
    if (!answer) throw new HttpError(502, 'ASSISTANT_UNAVAILABLE', 'Le guide ne répond pas pour l’instant. Réessayez dans un moment.');
    return { answer, remaining: Math.max(0, QUESTIONS_PER_DAY - await used(user)) };
  }
  return { configured, ask };
}
