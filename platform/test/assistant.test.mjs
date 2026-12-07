import test from 'node:test';
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { createAssistant, assistantConfiguration, ASSISTANT_SYSTEM, QUESTIONS_PER_DAY } from '../lib/assistant.mjs';

const KEY = 'sk-ant-api03-' + 'x'.repeat(40);
const user = { subject: 'u-1', tenantId: 't' };
const reply = (body, status = 200) => ({ ok: status >= 200 && status < 300, status, text: async () => JSON.stringify(body) });

test('lot 106: the assistant stays off without a well-formed key, and the model can be chosen', () => {
  assert.equal(assistantConfiguration({}).apiKey, null);
  assert.equal(assistantConfiguration({ BESOINAVOCAT_AI_API_KEY: 'not-a-key' }).apiKey, null);
  assert.equal(assistantConfiguration({ BESOINAVOCAT_AI_API_KEY: KEY }).model, 'claude-opus-5-5');
  assert.equal(assistantConfiguration({ BESOINAVOCAT_AI_API_KEY: KEY, BESOINAVOCAT_AI_MODEL: 'claude-haiku-5-5' }).model, 'claude-haiku-5-5');
  assert.equal(assistantConfiguration({ BESOINAVOCAT_AI_MODEL: 'gpt-x' }).model, 'claude-opus-5-5');
});

test('lot 106: only the question is sent, with the no-legal-advice rules, and nothing of it is kept', async () => {
  const db = new DatabaseSync(':memory:');
  const calls = [];
  const assistant = createAssistant({ db, config: assistantConfiguration({ BESOINAVOCAT_AI_API_KEY: KEY }), fetch: async (url, options) => { calls.push({ url, options }); return reply({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Ouvrez le dossier, puis « Ajouter une pièce ».' }] }); } });
  assert.equal(await assistant.configured(), true);
  const result = await assistant.ask(user, { question: '  Comment ajouter une pièce ?  ' });
  assert.equal(result.answer, 'Ouvrez le dossier, puis « Ajouter une pièce ».');
  assert.equal(result.remaining, QUESTIONS_PER_DAY - 1);
  assert.equal(calls[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(calls[0].options.headers['x-api-key'], KEY);
  assert.equal(calls[0].options.headers['anthropic-version'], '2023-06-01');
  const sent = JSON.parse(calls[0].options.body);
  assert.deepEqual(sent.messages, [{ role: 'user', content: 'Comment ajouter une pièce ?' }]);
  assert.equal(sent.system, ASSISTANT_SYSTEM);
  assert.match(ASSISTANT_SYSTEM, /aucun conseil juridique/u);
  assert.match(ASSISTANT_SYSTEM, /Ne demande jamais de mot de passe/u);
  const stored = JSON.stringify(await db.prepare('SELECT * FROM assistant_usage').all());
  assert.doesNotMatch(stored, /pièce|Ouvrez/u, 'neither the question nor the answer is stored');
});

test('lot 106: refusals, provider errors, bad input and the daily limit answer plainly', async () => {
  const db = new DatabaseSync(':memory:');
  let next = reply({ stop_reason: 'refusal', content: [] });
  const assistant = createAssistant({ db, config: assistantConfiguration({ BESOINAVOCAT_AI_API_KEY: KEY }), fetch: async () => next });
  assert.match((await assistant.ask(user, { question: 'Vais-je gagner ?' })).answer, /écrivez à votre avocat/u);
  next = reply({ error: {} }, 529);
  await assert.rejects(assistant.ask(user, { question: 'Bonjour' }), error => error.status === 503 && error.code === 'ASSISTANT_UNAVAILABLE');
  await assert.rejects(assistant.ask(user, { question: '' }), error => error.status === 400);
  await assert.rejects(assistant.ask(user, { question: 'x', caseId: 'c' }), error => error.status === 400);
  await assert.rejects(assistant.ask(user, { question: 'x'.repeat(801) }), error => error.status === 400);
  next = reply({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Oui.' }] });
  while ((await assistant.ask(user, { question: 'Encore' }).catch(error => error)).status !== 429) { /* until the limit */ }
  const used = (await db.prepare('SELECT COUNT(*) AS n FROM assistant_usage WHERE subject=?').get('u-1')).n;
  assert.equal(used, QUESTIONS_PER_DAY);
  const off = createAssistant({ db: new DatabaseSync(':memory:'), config: assistantConfiguration({}) });
  await assert.rejects(off.ask(user, { question: 'Bonjour' }), error => error.status === 503 && error.code === 'ASSISTANT_OFF');
});
