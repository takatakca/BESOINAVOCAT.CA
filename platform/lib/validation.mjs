export class HttpError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function configuredLimit(name, fallback, maximum) {
  const value = process.env[name];
  if (value === undefined || value === '') return fallback;
  if (!/^[0-9]+$/u.test(value) || !Number.isSafeInteger(Number(value)) || Number(value) < 1024 || Number(value) > maximum) throw new Error(`Invalid ${name}`);
  return Number(value);
}
export const MAX_DOCUMENT_BYTES = configuredLimit('BA_MAX_DOCUMENT_BYTES',64*1024*1024,128*1024*1024);
export const CASE_STORAGE_QUOTA_BYTES = configuredLimit('BA_CASE_STORAGE_QUOTA_BYTES',1024*1024*1024,10*1024*1024*1024);
export const MAX_DOCUMENT_JSON_BYTES = 4*Math.ceil(MAX_DOCUMENT_BYTES/3)+1024*1024;
export const MIME_TYPES = new Set([
  'application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'image/tiff',
  'text/plain', 'text/csv', 'application/json', 'message/rfc822',
  'application/msword', 'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  // Presentations built in the portal from the case's images (PowerPoint, Keynote, LibreOffice).
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  // Video and voice messages recorded in the portal, or sent by the client. HTML stays refused.
  'video/webm', 'video/mp4', 'audio/webm', 'audio/mp4', 'audio/mpeg',
]);

// Lot 62 : le contenu d'un fichier doit correspondre à son type déclaré (signature des premiers octets), et un
// programme exécutable est toujours refusé, peu importe son nom ou son type. Les types texte ne sont pas sondés.
const starts = (bytes, sig, at = 0) => bytes.length >= at + sig.length && sig.every((b, i) => bytes[at + i] === b);
const ascii = text => [...text].map(c => c.charCodeAt(0));
const ZIP = [0x50, 0x4b, 0x03, 0x04], OLE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1];
// Un fichier mal nommé reste accepté s'il est de la même famille (une photo PNG nommée .jpg, un .doc qui est un .docx).
const IMAGE = b => starts(b, [0xff, 0xd8, 0xff]) || starts(b, [0x89, 0x50, 0x4e, 0x47]) || (starts(b, ascii('RIFF')) && starts(b, ascii('WEBP'), 8)) || starts(b, [0x49, 0x49, 0x2a, 0x00]) || starts(b, [0x4d, 0x4d, 0x00, 0x2a]);
const OFFICE = b => starts(b, ZIP) || starts(b, OLE);
const MEDIA = b => starts(b, [0x1a, 0x45, 0xdf, 0xa3]) || starts(b, ascii('ftyp'), 4) || starts(b, ascii('ID3')) || (b.length > 1 && b[0] === 0xff && (b[1] & 0xe0) === 0xe0) || starts(b, ascii('OggS'));
const SIGNATURES = {
  'application/pdf': b => bytes1024(b).includes('%PDF-'),
  'image/jpeg': IMAGE, 'image/png': IMAGE, 'image/webp': IMAGE, 'image/tiff': IMAGE,
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document': OFFICE,
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': OFFICE,
  'application/vnd.openxmlformats-officedocument.presentationml.presentation': OFFICE,
  'application/msword': OFFICE, 'application/vnd.ms-excel': OFFICE,
  'video/webm': MEDIA, 'audio/webm': MEDIA, 'video/mp4': MEDIA, 'audio/mp4': MEDIA, 'audio/mpeg': MEDIA,
};
function bytes1024(b) { return Buffer.from(b.subarray(0, 1024)).toString('latin1'); }
const EXECUTABLE = [[0x4d, 0x5a], [0x7f, 0x45, 0x4c, 0x46], [0xfe, 0xed, 0xfa, 0xce], [0xfe, 0xed, 0xfa, 0xcf], [0xcf, 0xfa, 0xed, 0xfe], [0xce, 0xfa, 0xed, 0xfe], [0xca, 0xfe, 0xba, 0xbe], [0x23, 0x21]];
export function checkFileContent(mimeType, bytes) {
  const b = bytes instanceof Uint8Array ? bytes : Buffer.from(bytes || []);
  if (EXECUTABLE.some(sig => starts(b, sig))) throw invalid('Ce fichier ressemble à un programme exécutable ou à un script : il est refusé.');
  const check = SIGNATURES[mimeType];
  if (check && !check(b)) throw invalid('Le contenu du fichier ne correspond pas à son type. Vérifiez le fichier et réessayez.');
}

// Lot 86 : un nom de fichier ne peut pas déguiser un programme. Les extensions qui s'exécutent d'un double-clic
// (Windows, macOS, Linux, Android), les pages web, les documents Office à macros et les raccourcis sont refusés, même
// quand le contenu est du texte. Les caractères invisibles qui inversent le sens d'écriture (« fdp.exe » affiché
// « exe.pdf ») sont aussi refusés.
const DANGEROUS_EXTENSIONS = new Set(['exe', 'com', 'bat', 'cmd', 'scr', 'pif', 'msi', 'msp', 'mst', 'cpl', 'scf', 'lnk', 'url', 'reg', 'inf', 'hta',
  'vbs', 'vbe', 'js', 'jse', 'mjs', 'wsf', 'wsh', 'ws', 'ps1', 'psm1', 'psd1', 'msc', 'gadget', 'application', 'appref-ms', 'jar', 'jnlp',
  'html', 'htm', 'xhtml', 'shtml', 'svg', 'svgz', 'xsl', 'mht', 'mhtml', 'swf',
  'docm', 'dotm', 'xlsm', 'xltm', 'xlam', 'pptm', 'potm', 'ppam', 'ppsm', 'sldm',
  'app', 'command', 'tool', 'pkg', 'mpkg', 'dmg', 'workflow', 'sh', 'bash', 'zsh', 'csh', 'run', 'bin', 'elf', 'deb', 'rpm', 'apk', 'ipa',
  'iso', 'img', 'vhd', 'vhdx', 'library-ms', 'settingcontent-ms', 'chm', 'hlp', 'diagcab', 'py', 'pyw']);
const BIDI_CONTROLS = /[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/u;
export function checkFileName(name) {
  if (typeof name !== 'string') throw invalid('Nom du fichier invalide.');
  if (BIDI_CONTROLS.test(name)) throw invalid('Le nom du fichier contient des caractères invisibles qui en cachent l’extension. Renommez le fichier et réessayez.');
  const extension = /\.([^.\s]+)\s*$/u.exec(name)?.[1]?.toLowerCase();
  if (extension && DANGEROUS_EXTENSIONS.has(extension)) throw invalid(`Les fichiers « .${extension} » sont refusés pour protéger les personnes du dossier. Envoyez plutôt un PDF, une image ou un document Word ou Excel.`);
  return name;
}

// Lot 89 : un nom affiché aux autres personnes d'un dossier ne peut pas se faire passer pour BesoinAvocat ou pour son
// équipe (« Service à la clientèle », « Équipe BesoinAvocat », « Sécurité »…), ni cacher du texte par un caractère
// d'inversion du sens d'écriture. Le nom d'un cabinet peut contenir « Services », mais jamais la marque.
const flatText = value => value.normalize('NFD').replace(/[\u0300-\u036f]/gu, '').toLowerCase();
const BRAND = value => /besoinavocat|takatak/u.test(flatText(value).replace(/[^a-z0-9]/gu, '').replace(/0/gu, 'o').replace(/1/gu, 'l'));
const STAFF = /\b(?:support|soutien|service (?:a la )?client(?:ele)?|service clients?|customer service|equipe|team|administrat\w*|admin|moderat\w*|securite|security|staff|helpdesk|assistance technique)\b/u;
export function displayName(value, label = 'Nom', max = 160, { firm = false, optional = false } = {}) {
  const name = text(value, label, max, { optional }).trim();
  if (BIDI_CONTROLS.test(name)) throw invalid(`${label} contient des caractères invisibles. Retapez-le sans copier-coller.`);
  if (BRAND(name) || (!firm && STAFF.test(flatText(name)))) throw invalid(`${label} ne peut pas reprendre le nom de BesoinAvocat ou de son équipe. Inscrivez votre propre nom.`);
  return name;
}

export function invalid(message = 'Les données transmises sont invalides.') {
  return new HttpError(400, 'INVALID_INPUT', message);
}

export function fields(value, allowed, required = []) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).some(key => !allowed.includes(key)) ||
      required.some(key => !Object.hasOwn(value, key))) throw invalid();
  return value;
}

export function text(value, label, max, { optional = false, multiline = false } = {}) {
  if (value === undefined && optional) return '';
  if (typeof value !== 'string' || value.length > max || !value.isWellFormed()) throw invalid(`${label} est invalide.`);
  const controls = multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/u : /[\u0000-\u001f\u007f]/u;
  if (controls.test(value) || (!optional && !value.trim())) throw invalid(`${label} est invalide.`);
  return value;
}

export function identifier(value) {
  if (typeof value !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/iu.test(value)) {
    throw invalid('Identifiant invalide.');
  }
  return value;
}

export function externalIdentifier(value) {
  return typeof value === 'string' && value.isWellFormed() && value.length >= 1 && value.length <= 200 &&
    value === value.trim() && !/[\s\u0000-\u001f\u007f]/u.test(value);
}

export function caseInput(body) {
  fields(body, ['title', 'reference'], ['title']);
  return { title: text(body.title, 'Titre', 240).trim(), reference: text(body.reference, 'Référence', 120, { optional: true }).trim() };
}

// Everything about a document except its bytes. Shared by the JSON route (base64 body) and the
// streaming route (raw body, metadata in a header), so both accept exactly the same fields.
export function documentMetadata(body, { withContent = false } = {}) {
  fields(body, ['name', 'mimeType', ...(withContent ? ['contentBase64'] : []), 'sourceType', 'sourceReference', 'extractedText', 'reviewStatus', 'versionOf'],
    ['name', 'mimeType', ...(withContent ? ['contentBase64'] : []), 'sourceType', 'reviewStatus']);
  const name = text(body.name, 'Nom du fichier', 240).trim();
  if (/[\\/:<>"|?*]/u.test(name) || /^\.+$/u.test(name) || name.endsWith('.')) throw invalid('Nom du fichier invalide.');
  checkFileName(name);
  if (!MIME_TYPES.has(body.mimeType)) throw invalid('Type de fichier non pris en charge.');
  if (!['original', 'declaration', 'analyse', 'ocr'].includes(body.sourceType)) throw invalid('Provenance invalide.');
  if (!['a_verifier', 'controle_visuel'].includes(body.reviewStatus)) throw invalid('État de lecture invalide.');
  return {
    name, mimeType: body.mimeType, sourceType: body.sourceType,
    sourceReference: text(body.sourceReference, 'Référence de provenance', 2048, { optional: true }),
    extractedText: text(body.extractedText, 'Texte extrait', 200000, { optional: true, multiline: true }),
    reviewStatus: body.reviewStatus,
    versionOf: body.versionOf === undefined ? null : identifier(body.versionOf),
  };
}

// Metadata carried in the X-BesoinAvocat-Document header of a streaming upload:
// encodeURIComponent(JSON.stringify({ name, mimeType, sourceType, reviewStatus, ... })).
export const DOCUMENT_HEADER = 'x-besoinavocat-document';
const MAX_DOCUMENT_HEADER = 8192;
export function documentHeaderInput(req) {
  const raw = req.headers[DOCUMENT_HEADER];
  if (typeof raw !== 'string' || !raw || raw.length > MAX_DOCUMENT_HEADER) throw invalid('En-tête de description de la pièce absent ou trop long.');
  let value;
  try { value = JSON.parse(decodeURIComponent(raw)); } catch { throw invalid('En-tête de description de la pièce illisible.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid('En-tête de description de la pièce illisible.');
  return documentMetadata(value);
}

// Read a raw application/octet-stream body into memory, bounded by `limit` bytes. No base64, no JSON:
// the client sends the file as it is and the server never holds more than the file itself.
export async function readRawBody(req, limit = MAX_DOCUMENT_BYTES) {
  if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') {
    throw new HttpError(415, 'UNSUPPORTED_ENCODING', 'Les corps compressés ne sont pas acceptés.');
  }
  if (!/^application\/octet-stream\s*(?:;.*)?$/iu.test(req.headers['content-type'] || '')) {
    throw new HttpError(415, 'OCTET_STREAM_REQUIRED', 'Un corps application/octet-stream est requis.');
  }
  const length = req.headers['content-length'];
  if (length !== undefined && (!/^\d+$/u.test(length) || Number(length) > limit)) {
    throw new HttpError(413, 'FILE_TOO_LARGE', 'Le fichier dépasse la limite configurée.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'FILE_TOO_LARGE', 'Le fichier dépasse la limite configurée.');
    chunks.push(chunk);
  }
  if (size === 0) throw invalid('Contenu du fichier absent.');
  if (length !== undefined && Number(length) !== size) throw invalid('Le fichier reçu est incomplet.');
  return Buffer.concat(chunks, size);
}

export function documentInput(body) {
  const metadata = documentMetadata(body, { withContent: true });
  const encoded = body.contentBase64;
  if (typeof encoded !== 'string' || encoded.length === 0) throw invalid('Contenu du fichier absent.');
  if (encoded.length > 4 * Math.ceil(MAX_DOCUMENT_BYTES / 3)) throw new HttpError(413, 'FILE_TOO_LARGE', 'Le fichier dépasse la limite configurée.');
  if (encoded.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/u.test(encoded)) throw invalid('Encodage base64 invalide.');
  // Canonical padding requires unused low bits to be zero. Check the last
  // sextet instead of allocating a second full-size base64 string.
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
  if ((encoded.endsWith('==') && (alphabet.indexOf(encoded.at(-3)) & 15) !== 0) ||
      (encoded.endsWith('=') && !encoded.endsWith('==') && (alphabet.indexOf(encoded.at(-2)) & 3) !== 0)) throw invalid('Encodage base64 non canonique.');
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length) throw invalid('Encodage base64 non canonique.');
  if (bytes.length > MAX_DOCUMENT_BYTES) throw new HttpError(413, 'FILE_TOO_LARGE', 'Le fichier dépasse la limite configurée.');
  return { ...metadata, bytes };
}

export async function readJson(req, limit = 128 * 1024, { allowEmpty = false } = {}) {
  if (req.headers['content-encoding'] && req.headers['content-encoding'] !== 'identity') {
    throw new HttpError(415, 'UNSUPPORTED_ENCODING', 'Les corps compressés ne sont pas acceptés.');
  }
  const type = req.headers['content-type'] || '';
  const length = req.headers['content-length'];
  if (length !== undefined && (!/^\d+$/u.test(length) || Number(length) > limit)) {
    throw new HttpError(413, 'BODY_TOO_LARGE', 'La requête est trop volumineuse.');
  }
  if (!(allowEmpty && (!length || length === '0')) && !/^application\/json(?:\s*;\s*charset=utf-8)?$/iu.test(type)) {
    throw new HttpError(415, 'JSON_REQUIRED', 'Un corps application/json est requis.');
  }
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > limit) throw new HttpError(413, 'BODY_TOO_LARGE', 'La requête est trop volumineuse.');
    chunks.push(chunk);
  }
  if (size === 0 && allowEmpty) return {};
  if (!/^application\/json(?:\s*;\s*charset=utf-8)?$/iu.test(type)) throw new HttpError(415, 'JSON_REQUIRED', 'Un corps application/json est requis.');
  try {
    const value = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)));
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw invalid();
    return value;
  } catch {
    throw invalid('Le corps JSON est invalide.');
  }
}
