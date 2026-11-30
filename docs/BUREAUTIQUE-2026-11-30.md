# Bureautique dans le portail (2026-11-30)

Demande du propriétaire : travailler les documents directement sur le web, sans rien installer,
gratuit et libre. PDF (lire, annoter, signer, remplir), Excel (ouvrir, modifier, calculer), et le reste.

## Ce qui existe maintenant

| Type | Ouvrir | Modifier | Enregistrer au dossier |
|---|---|---|---|
| PDF | Lecteur intégré (pages, zoom, recherche), marche sur téléphone | Surligner, texte, dessin à main levée ou signature, remplir les formulaires | « <nom> — annoté.pdf », nouvelle pièce; l'original reste intact |
| Excel `.xlsx`, `.csv` | Grille avec onglets | 45 formules (SUM, AVERAGE, IF, VLOOKUP, SUMIF, ROUND, TODAY…; SOMME, MOYENNE, SI, ARRONDI, AUJOURDHUI acceptés), gras, lignes et colonnes, annuler | Nouvelle version de la même pièce, en `.xlsx` |
| Classeur vierge | Barre d'outils « Classeur vierge » | idem | Nouvelle pièce `.xlsx` |
| Word `.docx` | Déjà en place (éditeur existant) | idem | idem |

- Ancien format `.xls` : un message demande de l'enregistrer en `.xlsx` d'abord.
- Une fonction Excel non prise en charge garde la valeur calculée par Excel; sinon `#NOM?`.
- Les formules en français sont écrites en anglais dans le fichier, comme Excel le fait.

## Technique

- `platform/public/office.js` : outils PDF et classeur (`window.BAOffice`). Aucune dépendance pour le classeur.
- PDF.js 6.5.438 de Mozilla (Apache 2.0) dans `platform/public/vendor/` (voir `LISEZ-MOI.md`), chargé à la demande.
- Les annotations sont de vraies annotations PDF : Adobe Reader, Aperçu et les autres lecteurs les voient.
- Rien n'est envoyé à un autre site. Aucun service payant. Supabase non touché.
- Tests : `platform/test/office.test.mjs`. Vérifié aussi avec openpyxl, LibreOffice et pypdf.
