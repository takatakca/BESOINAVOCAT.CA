// Lot 62 : un fichier piégé est refusé à l'envoi (programme déguisé, faux PDF, page web déguisée en image).
import test from 'node:test';
import assert from 'node:assert/strict';
import { checkFileContent } from '../lib/validation.mjs';

const ok = (type, bytes) => assert.doesNotThrow(() => checkFileContent(type, Buffer.from(bytes, 'latin1')), `${type} should pass`);
const refused = (type, bytes, pattern) => assert.throws(() => checkFileContent(type, Buffer.from(bytes, 'latin1')), pattern, `${type} should be refused`);

test('lot 62: executables and scripts are always refused, whatever their declared type', () => {
  refused('application/pdf', 'MZ\x90\x00 programme Windows', /programme exécutable/u);
  refused('image/png', '\x7fELF binaire', /programme exécutable/u);
  refused('text/plain', '#!/bin/sh\nrm -rf /', /script/u);
  refused('application/msword', '\xca\xfe\xba\xbe', /programme exécutable/u);
});

test('lot 62: a file must look like its type, but a mislabelled file of the same family is accepted', () => {
  ok('application/pdf', '%PDF-1.7\n...');
  refused('application/pdf', '<html><script>alert(1)</script>', /ne correspond pas/u);
  refused('image/png', '<svg onload=alert(1)>', /ne correspond pas/u);
  ok('image/jpeg', '\x89PNG\r\n\x1a\n une photo PNG nommée .jpg');
  ok('image/png', '\xff\xd8\xff\xe0 JPEG');
  ok('application/msword', 'PK\x03\x04 un .docx nommé .doc');
  ok('application/vnd.openxmlformats-officedocument.wordprocessingml.document', '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1 un .doc nommé .docx');
  refused('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'pas un classeur', /ne correspond pas/u);
  ok('video/webm', '\x1a\x45\xdf\xa3 enregistrement du portail');
  ok('audio/mp4', '\x00\x00\x00\x1cftypM4A  Safari');
  ok('audio/mpeg', 'ID3 mp3');
  refused('video/mp4', 'texte quelconque', /ne correspond pas/u);
  ok('text/plain', 'Bonjour, notes du dossier');
  ok('text/csv', 'a,b\n1,2');
});
