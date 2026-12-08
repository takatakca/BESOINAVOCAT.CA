// Bureautique (office.js) : moteur de formules, lecture et écriture .xlsx, CSV, et service des fichiers PDF.js.
// Le rendu dans le navigateur (PDF.js, grille) est vérifié dans Chromium; ces tests couvrent la logique sans DOM.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import vm from 'node:vm';
import { createApp } from '../server.mjs';

const context = vm.createContext({ window: {}, TextDecoder, TextEncoder, Intl, Blob, DecompressionStream, console });
vm.runInContext(readFileSync(new URL('../public/office.js', import.meta.url), 'utf8'), context);
vm.runInContext(readFileSync(new URL('../public/workspace.js', import.meta.url), 'utf8'), context);
const { core } = context.window.BAOffice;
const { unzip, zipStore } = context.window.BAWorkspace.internals;

function sheetWith(rows) {
  const book = { sheets: [core.newSheet('Feuille 1')] };
  rows.forEach((row, r) => row.forEach((text, c) => { const cell = core.parseInput(text); if (cell) core.setCell(book.sheets[0], r, c, cell); }));
  return book;
}
const valueOf = (book, ref, s = 0) => { const { r, c } = core.parseA1(ref); return core.createCalc(book).value(s, r, c); };

test('formulas: arithmetic, precedence, functions, French aliases and errors', () => {
  const book = sheetWith([['1250', 'Loyer'], ['620,5', 'Épicerie'], ['180', 'Transport'], ['=SUM(A1:A3)'], ['=moyenne(a1;a3)'], ['=A4/0'], ['=-2^2'], ['=SI(A4>2000;"élevé";"bas")'], ['=VLOOKUP(180,A1:B3,2,FALSE)'], ['=ROUND(2.345,2)'], ['=COUNTIF(A1:A3,">500")'], ['=FOO(1)'], ['=A13'], ['=SUMIF(B1:B3,"É*",A1:A3)'], ['=DATE(2026,11,30)-DATE(2026,1,1)'], ['10%']]);
  assert.equal(valueOf(book, 'A4'), 2050.5);
  assert.equal(valueOf(book, 'A5'), 715);
  assert.equal(valueOf(book, 'A6').code, '#DIV/0!');
  assert.equal(valueOf(book, 'A7'), 4);
  assert.equal(valueOf(book, 'A8'), 'élevé');
  assert.equal(valueOf(book, 'A9'), 'Transport');
  assert.equal(valueOf(book, 'A10'), 2.35);
  assert.equal(valueOf(book, 'A11'), 2);
  assert.equal(valueOf(book, 'A12').code, '#NAME?');
  assert.equal(valueOf(book, 'A13').code, '#REF!', 'a cell that refers to itself is a cycle');
  assert.equal(valueOf(book, 'A14'), 620.5);
  assert.equal(valueOf(book, 'A15'), 333);
  assert.equal(valueOf(book, 'A16'), 0.1);
  assert.equal(core.normalizeFormula('somme(a1;b2:c3)+si(vrai;1;2)'), 'SUM(A1,B2:C3)+IF(TRUE,1,2)');
});

test('entries: numbers with comma, percent, Quebec dates, booleans, forced text; French display', () => {
  assert.deepEqual({ ...core.parseInput('3,5') }, { v: 3.5 });
  assert.deepEqual({ ...core.parseInput('12%') }, { v: 0.12, fmt: 'pct' });
  assert.deepEqual({ ...core.parseInput('30/11/2026') }, { v: core.serialFromYmd(2026, 11, 30), fmt: 'date' });
  assert.equal(core.parseInput('VRAI').v, true);
  assert.equal(core.parseInput("'007").v, '007');
  assert.equal(core.parseInput('  '), null);
  assert.equal(core.displayValue(core.serialFromYmd(2026, 11, 30), 'date'), '2026-11-30');
  assert.match(core.displayValue(2475.5), /^2\s475,5$/u);
});

test('rows and columns: insertion and removal move every reference, deleted ones become #REF!', () => {
  const book = sheetWith([['5'], ['=A1*2'], ['=SUM(A1:A2)']]);
  core.shiftSheet(book, 0, 'row', 0, 1);
  assert.equal(book.sheets[0].cells.get('2:0').f, 'A2*2');
  assert.equal(book.sheets[0].cells.get('3:0').f, 'SUM(A2:A3)');
  assert.equal(valueOf(book, 'A4'), 15);
  core.shiftSheet(book, 0, 'row', 1, -1);
  assert.equal(book.sheets[0].cells.get('1:0').f, '#REF!*2');
  assert.equal(core.shiftFormula('SUM(A1:$B$2)+C3', 2, 1), 'SUM(B3:$B$2)+D5');
});

test('.xlsx: written by the portal, read back with formulas, styles, dates, several sheets', async () => {
  const book = sheetWith([['Poste', 'Montant'], ['Loyer', '1250'], ['Épicerie & co', '620,5'], ['Total', '=SUM(B2:B3)'], ['Date', '2026-11-30'], ['Taux', '15%']]);
  book.sheets[0].cells.get('0:0').b = true;
  book.sheets.push(core.newSheet('Notes « été »'));
  core.setCell(book.sheets[1], 0, 0, { f: "'Feuille 1'!B4*2", v: null });
  const bytes = core.xlsxFromBook(book, zipStore, { title: 'Essai' });
  const entries = await unzip(bytes);
  assert.ok(entries.has('xl/workbook.xml') && entries.has('xl/worksheets/sheet2.xml') && entries.has('[Content_Types].xml'));
  const sheetXml = new TextDecoder().decode(entries.get('xl/worksheets/sheet1.xml'));
  assert.match(sheetXml, /<c r="B4"><f>SUM\(B2:B3\)<\/f><v>1870.5<\/v><\/c>/u, 'formula written with its computed value');
  assert.match(sheetXml, /Épicerie &amp; co/u);
  const back = await core.readXlsx(bytes, unzip);
  assert.deepEqual([...back.sheets.map(sheet => sheet.name)], ['Feuille 1', 'Notes « été »']);
  assert.equal(back.sheets[0].cells.get('3:1').f, 'SUM(B2:B3)');
  assert.equal(back.sheets[0].cells.get('0:0').b, true);
  assert.equal(back.sheets[0].cells.get('4:1').fmt, 'date');
  assert.equal(back.sheets[0].cells.get('5:1').fmt, 'pct');
  assert.equal(valueOf(back, 'A1', 1), 3741);
  assert.match(core.bookText(back), /Total\t1\s870,5/u);
});

test('.xlsx from other software: shared strings, shared formulas, _xlfn prefixes, cells without r', async () => {
  const xml = (s) => new TextEncoder().encode(s);
  const bytes = zipStore([
    { name: 'xl/workbook.xml', data: xml('<workbook xmlns:r="x"><sheets><sheet name="Données" sheetId="1" r:id="rId1"/></sheets></workbook>') },
    { name: 'xl/_rels/workbook.xml.rels', data: xml('<Relationships><Relationship Id="rId1" Target="/xl/worksheets/sheet1.xml"/></Relationships>') },
    { name: 'xl/sharedStrings.xml', data: xml('<sst><si><t>Montant</t></si><si><r><t>Fac</t></r><r><t>ture</t></r></si></sst>') },
    { name: 'xl/worksheets/sheet1.xml', data: xml('<worksheet><sheetData><row r="1"><c t="s"><v>0</v></c><c t="s"><v>1</v></c></row><row r="2"><c r="A2"><v>10</v></c><c r="B2"><f t="shared" si="0" ref="B2:B3">A2*2</f><v>20</v></c></row><row r="3"><c r="A3"><v>7</v></c><c r="B3"><f t="shared" si="0"/><v>14</v></c><c r="C3"><f>_xlfn.CONCAT(A2,"-",A3)</f></c><c r="D3"><f>_xlfn.XLOOKUP(1,A1:A2,B1:B2)</f><v>42</v></c></row></sheetData></worksheet>') },
  ]);
  const book = await core.readXlsx(bytes, unzip);
  assert.equal(book.sheets[0].name, 'Données');
  assert.equal(valueOf(book, 'A1'), 'Montant');
  assert.equal(valueOf(book, 'B1'), 'Facture');
  assert.equal(book.sheets[0].cells.get('2:1').f, 'A3*2');
  assert.equal(valueOf(book, 'B3'), 14);
  assert.equal(valueOf(book, 'C3'), '10-7');
  assert.equal(valueOf(book, 'D3'), 42, 'an unsupported function keeps the value saved by the other software');
});

test('CSV: delimiter detected, quotes kept, French Excel output with semicolons', () => {
  const rows = core.parseCsv('﻿Nom;Montant;Note\r\n"Dupont, Jean";12,5;"dit ""oui"""\r\n');
  assert.deepEqual(JSON.parse(JSON.stringify(rows)), [['Nom', 'Montant', 'Note'], ['Dupont, Jean', '12,5', 'dit "oui"']]);
  const book = core.bookFromRows(rows);
  assert.equal(valueOf(book, 'B2'), 12.5);
  assert.equal(core.toCsv(book), '﻿Nom;Montant;Note\r\nDupont, Jean;12,5;"dit ""oui"""\r\n');
  assert.equal(core.bookFromRows([['=cmd()']]).sheets[0].cells.get('0:0').f, undefined, 'a CSV never brings formulas in');
});

test('the server serves the PDF.js files from public/vendor with a long cache, and office.js', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'besoinavocat-office-test-'));
  const app = createApp({ dbPath: join(directory, 'db.sqlite'), blobDir: join(directory, 'blobs'), authenticate: async () => null });
  await app.listen(0, '127.0.0.1');
  await once(app, 'listening');
  t.after(async () => { await new Promise(async resolve => await app.close(resolve)); await rm(directory, { recursive: true, force: true }); });
  const base = `http://127.0.0.1:${(await app.address()).port}`;
  for (const [path, type] of [['/vendor/pdfjs-6.5.438/pdf.min.mjs', /javascript/u], ['/vendor/pdfjs-6.5.438/pdf.worker.min.mjs', /javascript/u], ['/vendor/pdfjs-6.5.438/pdf_viewer.css', /text\/css/u], ['/vendor/pdfjs-6.5.438/images/cursor-editorInk.svg', /svg/u], ['/vendor/pdfjs-6.5.438/standard_fonts/LiberationSans-Regular.ttf', /font/u]]) {
    const response = await fetch(base + path);
    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), type, path);
    assert.match(response.headers.get('cache-control'), /immutable/u, path);
    assert.match(response.headers.get('content-security-policy'), /script-src 'self';/u);
  }
  const office = await fetch(`${base}/office.js`);
  assert.equal(office.status, 200);
  assert.match(office.headers.get('cache-control'), /no-cache/u, 'lot 28: application files are revalidated (ETag), not stored blindly');
  for (const path of ['/vendor/', '/vendor/pdfjs-6.5.438/../../server.mjs', '/vendor/pdfjs-6.5.438/LICENSE']) assert.equal((await fetch(base + path)).status, 404, path);
  const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.ok(html.indexOf('office.js') < html.indexOf('workspace.js'), 'office.js is loaded before workspace.js');
});
