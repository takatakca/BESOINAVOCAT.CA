// Lot 83 : vérification d'accessibilité (noms des boutons, étiquettes des champs, contraste AA) sur toutes les pages.
// Corrections figées ici : marque lisible sur les en-têtes marine, sur-titre des forfaits assez foncé, champ de fichiers nommé.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const read = name => readFile(new URL(`../public/${name}`, import.meta.url), 'utf8');

test('lot 83: navy headers keep the brand readable (WCAG AA) and the plans eyebrow uses the dark gold', async () => {
  for (const [file, top] of [['avocat.css', 'lawyer-top'], ['avocats.css', 'directory-top'], ['demandes.css', 'inbox-top']]) {
    const css = await read(file);
    assert.match(css, new RegExp(`\\.${top} \\.brand-light \\{ color: #c9d3e2; \\}`, 'u'), file);
    assert.match(css, new RegExp(`\\.${top} \\.brand small \\{ color: #d9b86c; \\}`, 'u'), file);
  }
  assert.match(await read('forfaits.css'), /\.eyebrow \{[^}]*color: var\(--gold-ink, #7d6329\); \}/u);
  assert.match(await read('app.js'), /id="drop-input"[^>]*aria-label="Choisir des fichiers à ajouter"/u);
});
