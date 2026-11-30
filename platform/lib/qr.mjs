// Lot 51 : encodeur QR sans dépendance (ISO/IEC 18004), mode octet, correction d'erreur M, versions 1 à 9.
// Il sert au code de vérification des appels (lib/call-verification.mjs) : le portail n'appelle aucun service
// externe pour dessiner un code QR. Rendu en SVG (un seul chemin, aucun style en ligne, compatible CSP).

// [codewords EC par bloc, [[nombre de blocs, octets de données par bloc], ...]] pour le niveau M.
const BLOCKS_M = [null,
  [10, [[1, 16]]], [16, [[1, 28]]], [26, [[1, 44]]], [18, [[2, 32]]], [24, [[2, 43]]],
  [16, [[4, 27]]], [18, [[4, 31]]], [22, [[2, 38], [2, 39]]], [22, [[3, 36], [2, 37]]]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];
const REMAINDER = [0, 0, 7, 7, 7, 7, 7, 0, 0, 0];

// Galois field GF(256), polynôme 0x11d.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i += 1) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i += 1) EXP[i] = EXP[i - 255];
const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);
function generator(degree) {
  let poly = [1];
  for (let i = 0; i < degree; i += 1) {
    const next = new Array(poly.length + 1).fill(0);
    poly.forEach((c, j) => { next[j] ^= c; next[j + 1] ^= mul(c, EXP[i]); });
    poly = next;
  }
  return poly;
}
function ecBytes(data, degree) {
  const gen = generator(degree), out = new Array(degree).fill(0);
  for (const byte of data) {
    const factor = byte ^ out.shift(); out.push(0);
    for (let i = 0; i < degree; i += 1) out[i] ^= mul(gen[i + 1], factor);
  }
  return out;
}
const dataCapacity = v => BLOCKS_M[v][1].reduce((n, [count, size]) => n + count * size, 0);

function codewords(bytes, version) {
  const bits = [];
  const put = (value, length) => { for (let i = length - 1; i >= 0; i -= 1) bits.push((value >>> i) & 1); };
  put(0b0100, 4); put(bytes.length, 8); for (const b of bytes) put(b, 8);
  const capacity = dataCapacity(version) * 8;
  put(0, Math.min(4, capacity - bits.length));
  while (bits.length % 8) bits.push(0);
  const data = [];
  for (let i = 0; i < bits.length; i += 8) data.push(bits.slice(i, i + 8).reduce((n, b) => (n << 1) | b, 0));
  for (let pad = 0; data.length < capacity / 8; pad += 1) data.push(pad % 2 ? 0x11 : 0xec);
  const [degree, groups] = BLOCKS_M[version], blocks = [];
  let offset = 0;
  for (const [count, size] of groups) for (let i = 0; i < count; i += 1) { const d = data.slice(offset, offset + size); offset += size; blocks.push({ d, e: ecBytes(d, degree) }); }
  const out = [], longest = Math.max(...blocks.map(b => b.d.length));
  for (let i = 0; i < longest; i += 1) for (const b of blocks) if (i < b.d.length) out.push(b.d[i]);
  for (let i = 0; i < degree; i += 1) for (const b of blocks) out.push(b.e[i]);
  return out;
}

function bch(value, poly, polyBits) {
  let v = value << (polyBits - 1);
  for (let bit = 31; bit >= polyBits - 1; bit -= 1) if ((v >>> bit) & 1) v ^= poly << (bit - (polyBits - 1));
  return (value << (polyBits - 1)) | v;
}
const MASKS = [
  (r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
  (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => ((r * c) % 2) + ((r * c) % 3) === 0,
  (r, c) => (((r * c) % 2) + ((r * c) % 3)) % 2 === 0, (r, c) => (((r + c) % 2) + ((r * c) % 3)) % 2 === 0];

function build(version, words, mask) {
  const size = 17 + version * 4;
  const m = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (r, c, v) => { if (r >= 0 && r < size && c >= 0 && c < size) m[r][c] = v; };
  for (const [r0, c0] of [[0, 0], [0, size - 7], [size - 7, 0]]) {
    for (let r = -1; r <= 7; r += 1) for (let c = -1; c <= 7; c += 1) {
      const inside = r >= 0 && r <= 6 && c >= 0 && c <= 6;
      set(r0 + r, c0 + c, inside && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)));
    }
  }
  for (const r of ALIGN[version]) for (const c of ALIGN[version]) {
    if (m[r][c] !== null) continue;
    for (let dr = -2; dr <= 2; dr += 1) for (let dc = -2; dc <= 2; dc += 1) set(r + dr, c + dc, Math.max(Math.abs(dr), Math.abs(dc)) !== 1);
  }
  for (let i = 8; i < size - 8; i += 1) { if (m[6][i] === null) m[6][i] = i % 2 === 0; if (m[i][6] === null) m[i][6] = i % 2 === 0; }
  m[size - 8][8] = true;
  // Format (niveau M = 00) et version (7 et plus).
  const format = bch(mask, 0x537, 11) ^ 0x5412;
  const fbit = i => ((format >>> i) & 1) === 1;
  for (let i = 0; i < 15; i += 1) {
    if (i < 6) m[i][8] = fbit(i); else if (i < 8) m[i + 1][8] = fbit(i); else if (i === 8) m[8][7] = fbit(i); else m[8][14 - i] = fbit(i);
    if (i < 8) m[8][size - 1 - i] = fbit(i); else m[size - 15 + i][8] = fbit(i);
  }
  if (version >= 7) {
    const info = bch(version, 0x1f25, 13);
    for (let i = 0; i < 18; i += 1) { const bit = ((info >>> i) & 1) === 1; m[Math.floor(i / 3)][size - 11 + (i % 3)] = bit; m[size - 11 + (i % 3)][Math.floor(i / 3)] = bit; }
  }
  const bits = [];
  for (const w of words) for (let i = 7; i >= 0; i -= 1) bits.push((w >>> i) & 1);
  for (let i = 0; i < REMAINDER[version]; i += 1) bits.push(0);
  let index = 0, upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step += 1) {
      const r = upward ? size - 1 - step : step;
      for (const c of [right, right - 1]) {
        if (m[r][c] !== null) continue;
        const bit = index < bits.length ? bits[index] === 1 : false; index += 1;
        m[r][c] = MASKS[mask](r, c) ? !bit : bit;
      }
    }
    upward = !upward;
  }
  return m;
}

function penalty(m) {
  const size = m.length;
  let score = 0;
  const lines = [...m, ...m[0].map((_, c) => m.map(row => row[c]))];
  for (const line of lines) {
    let run = 1;
    for (let i = 1; i <= size; i += 1) {
      if (i < size && line[i] === line[i - 1]) run += 1; else { if (run >= 5) score += run - 2; run = 1; }
    }
    const s = line.map(v => (v ? '1' : '0')).join('');
    for (const pattern of ['10111010000', '00001011101']) for (let at = s.indexOf(pattern); at !== -1; at = s.indexOf(pattern, at + 1)) score += 40;
  }
  for (let r = 0; r < size - 1; r += 1) for (let c = 0; c < size - 1; c += 1) {
    const v = m[r][c];
    if (m[r][c + 1] === v && m[r + 1][c] === v && m[r + 1][c + 1] === v) score += 3;
  }
  const dark = m.flat().filter(Boolean).length;
  score += Math.floor(Math.abs((dark * 100) / (size * size) - 50) / 5) * 10;
  return score;
}

export function qrMatrix(text) {
  const bytes = [...Buffer.from(String(text), 'utf8')];
  const version = [1, 2, 3, 4, 5, 6, 7, 8, 9].find(v => dataCapacity(v) >= bytes.length + 2);
  if (!version) throw new Error('Texte trop long pour le code QR.');
  const words = codewords(bytes, version);
  let best = null;
  for (let mask = 0; mask < 8; mask += 1) {
    const m = build(version, words, mask), score = penalty(m);
    if (!best || score < best.score) best = { m, score };
  }
  return best.m;
}

// Chemin SVG des modules foncés, avec une marge de 4 modules.
export function qrSvgPath(text) {
  const m = qrMatrix(text), size = m.length + 8;
  let d = '';
  m.forEach((row, r) => row.forEach((on, c) => { if (on) d += `M${c + 4} ${r + 4}h1v1h-1z`; }));
  return { size, d };
}
