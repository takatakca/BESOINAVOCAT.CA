// Lot 90 : dans la file de soutien, l'équipe voit le même avertissement de lien (lot 59, lot 87) sur les messages des
// personnes qui écrivent; l'aide dit quels fichiers sont refusés (lot 86).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('lot 90: support agents get the link warning on requester messages; help names refused files', async () => {
  const app = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
  const live = await readFile(new URL('../public/live.js', import.meta.url), 'utf8');
  const aide = await readFile(new URL('../public/aide.html', import.meta.url), 'utf8');
  assert.match(app, /window\.BALive\?\.init\(\{ api, esc, icon, notify, navigate, cautionNote,/u);
  assert.match(live, /\$\{team && !m\.fromTeam && !m\.mine \? \(bridge\.cautionNote\?\.\(m\.body\) \|\| ''\) : ''\}/u, 'only for the team, only on the requester’s messages');
  assert.match(live, /documents Office à macros/u);
  assert.match(aide, /documents Office à macros sont refusés/u);
});
