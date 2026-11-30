# Bibliothèques tierces servies par le portail

## PDF.js 6.5.438 (Mozilla)

- Dossier : `pdfjs-6.5.438/` (version « legacy » du paquet `pdfjs-dist`, publiée le 2026-11-01).
- Licence : Apache 2.0, texte dans `pdfjs-6.5.438/LICENSE.txt` (non servi au public).
- Utilisée par `public/office.js` : lecture, recherche, surlignage, texte, dessin ou signature,
  remplissage des formulaires et enregistrement d'une copie annotée.
- Chargée seulement à l'ouverture d'un PDF (import dynamique). Rien n'est envoyé à un autre site.
- Le serveur (`server.mjs`, `addVendor`) sert les fichiers de ce dossier dont l'extension est connue,
  avec un cache d'un an (`immutable`). Le numéro de version dans le nom du dossier change l'adresse
  à chaque mise à jour.

### Mettre à jour

1. `npm pack pdfjs-dist@<version>` puis extraire `legacy/build/pdf.min.mjs`, `legacy/build/pdf.worker.min.mjs`,
   `legacy/web/pdf_viewer.mjs`, `legacy/web/pdf_viewer.css`, `legacy/web/images/`, `standard_fonts/` et `LICENSE`.
2. Les placer dans `vendor/pdfjs-<version>/` et changer la constante `PDFJS` dans `public/office.js`.
3. `node --test test/office.test.mjs`, puis ouvrir un PDF dans le portail.
