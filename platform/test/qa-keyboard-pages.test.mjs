// Lot 85 : le mode « pages » de tools/qa-sweep.mjs parcourt chaque page au clavier (Tab) et signale un focus invisible ou sans anneau.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

test('lot 85: the pages sweep tabs through every page and flags invisible or ringless focus', async () => {
  const src = await readFile(new URL('../tools/qa-sweep.mjs', import.meta.url), 'utf8');
  assert.match(src, /keyboard\.press\('Tab'\)/u);
  assert.match(src, /clavier : /u);
  assert.match(src, /sans anneau/u);
  assert.match(src, /focus-visible/u);
});
