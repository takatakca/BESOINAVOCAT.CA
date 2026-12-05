'use strict';

// Bureautique du portail : lire, annoter et remplir les PDF, ouvrir et modifier les classeurs Excel (.xlsx, .csv), dans le
// navigateur, sans logiciel à installer ni service payant. Le PDF passe par PDF.js de Mozilla (licence Apache 2.0, le lecteur
// de Firefox), hébergé avec le portail dans public/vendor/ et chargé seulement à l'ouverture d'un PDF. Le classeur est écrit
// ici, sans dépendance : lecture et écriture .xlsx, formules courantes recalculées. Rien ne part vers un autre site : les
// fichiers produits passent par le pont de workspace.js, qui les dépose au dossier comme toute autre pièce.
(() => {
  // ---------- Références A1 ----------
  const MAX_COL = 16383, MAX_ROW = 1048575;
  function colName(index) {
    let name = '', n = index + 1;
    while (n > 0) { const m = (n - 1) % 26; name = String.fromCharCode(65 + m) + name; n = Math.floor((n - 1) / 26); }
    return name;
  }
  function colIndex(letters) { let n = 0; for (const ch of letters.toUpperCase()) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }
  const a1 = (r, c) => `${colName(c)}${r + 1}`;
  function parseA1(text) {
    const m = /^(\$?)([A-Za-z]{1,3})(\$?)([0-9]{1,7})$/u.exec(text);
    if (!m) return null;
    const c = colIndex(m[2]), r = Number(m[4]) - 1;
    return c > MAX_COL || r < 0 || r > MAX_ROW ? null : { c, r, absC: Boolean(m[1]), absR: Boolean(m[3]) };
  }
  const refText = (ref) => `${ref.absC ? '$' : ''}${colName(ref.c)}${ref.absR ? '$' : ''}${ref.r + 1}`;
  const quoteSheet = (name) => /^[A-Za-z_][A-Za-z0-9_.]*$/u.test(name) && !parseA1(name) ? name : `'${name.replace(/'/gu, "''")}'`;

  // ---------- Formules : erreurs, lecture, analyse, calcul ----------
  class FormulaError { constructor(code) { this.code = code; } toString() { return this.code; } }
  const ERRORS = ['#DIV/0!', '#N/A', '#NAME?', '#NULL!', '#NUM!', '#REF!', '#VALUE!'];
  const err = (code) => new FormulaError(code);
  const isErr = (value) => value instanceof FormulaError;
  class Unsupported extends Error {}

  const SHEET_PREFIX = /^(?:'((?:[^']|'')+)'|([A-Za-z_À-ɏ][A-Za-z0-9_.À-ɏ]*))!/u;
  const CELL = '\\$?[A-Za-z]{1,3}\\$?[0-9]{1,7}';
  const RANGE_RE = new RegExp(`^(${CELL})(?::(${CELL}))?(?![A-Za-z0-9_(])`, 'u');
  const COLS_RE = /^(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_(])/u;
  function tokenize(formula) {
    const tokens = [];
    let i = 0;
    const src = String(formula);
    while (i < src.length) {
      const rest = src.slice(i), ch = src[i];
      if (/\s/u.test(ch)) { i += 1; continue; }
      const start = i;
      let m;
      if ((m = /^[0-9]*\.?[0-9]+(?:[eE][+-]?[0-9]+)?/u.exec(rest)) && !/^[0-9]+[A-Za-z]/u.test(rest.slice(0, m[0].length + 1)) && !/^[0-9]+:/u.test(rest)) {
        tokens.push({ t: 'num', v: Number(m[0]), start, end: i += m[0].length });
        continue;
      }
      if (ch === '"') {
        let j = i + 1, value = '';
        for (;;) {
          if (j >= src.length) throw new SyntaxError('Guillemet non fermé.');
          if (src[j] === '"') { if (src[j + 1] === '"') { value += '"'; j += 2; continue; } break; }
          value += src[j]; j += 1;
        }
        tokens.push({ t: 'str', v: value, start, end: i = j + 1 });
        continue;
      }
      if (ch === '#') {
        const code = ERRORS.find((e) => rest.toUpperCase().startsWith(e));
        if (!code) throw new SyntaxError('Erreur inconnue.');
        tokens.push({ t: 'err', v: code, start, end: i += code.length });
        continue;
      }
      let sheet = null, offset = 0;
      if ((m = SHEET_PREFIX.exec(rest))) { sheet = m[1] !== undefined ? m[1].replace(/''/gu, "'") : m[2]; offset = m[0].length; }
      const after = rest.slice(offset);
      if (!sheet && (m = /^([A-Za-z_][A-Za-z0-9_.]*)\s*\(/u.exec(after))) {
        tokens.push({ t: 'func', v: m[1].toUpperCase().replace(/^_XL(?:FN|WS)\./u, ''), start, end: i += m[0].length });
        continue;
      }
      if ((m = RANGE_RE.exec(after)) && parseA1(m[1]) && (!m[2] || parseA1(m[2]))) {
        tokens.push({ t: 'ref', sheet, a: parseA1(m[1]), b: m[2] ? parseA1(m[2]) : null, start, end: i += offset + m[0].length });
        continue;
      }
      if ((m = COLS_RE.exec(after))) {
        const c1 = colIndex(m[1].replace('$', '')), c2 = colIndex(m[2].replace('$', ''));
        tokens.push({ t: 'cols', sheet, c1: Math.min(c1, c2), c2: Math.max(c1, c2), abs1: m[1].startsWith('$'), abs2: m[2].startsWith('$'), start, end: i += offset + m[0].length });
        continue;
      }
      if (sheet) throw new SyntaxError('Référence de feuille incomplète.');
      if ((m = /^(TRUE|FALSE|VRAI|FAUX)(?![A-Za-z0-9_(])/iu.exec(rest))) {
        tokens.push({ t: 'bool', v: /^(TRUE|VRAI)$/iu.test(m[1]), start, end: i += m[1].length });
        continue;
      }
      if ((m = /^(<=|>=|<>|[-+*/^&=<>%])/u.exec(rest))) { tokens.push({ t: 'op', v: m[1], start, end: i += m[1].length }); continue; }
      if (ch === '(' || ch === ')') { tokens.push({ t: ch, start, end: i += 1 }); continue; }
      if (ch === ',' || ch === ';') { tokens.push({ t: 'sep', start, end: i += 1 }); continue; }
      if ((m = /^[A-Za-z_][A-Za-z0-9_.]*/u.exec(rest))) { tokens.push({ t: 'name', v: m[0], start, end: i += m[0].length }); continue; }
      throw new SyntaxError(`Caractère inattendu : ${ch}`);
    }
    return tokens;
  }
  // Rewrites every reference of a formula (shared formulas, inserted or removed rows and columns). `map` receives one end
  // of a reference ({ c, r, absC, absR }, the sheet name) and returns the new end, or null when it no longer exists.
  function rewriteRefs(formula, map) {
    const tokens = tokenize(formula);
    let out = '', at = 0;
    for (const token of tokens) {
      if (token.t !== 'ref' && token.t !== 'cols') continue;
      out += formula.slice(at, token.start);
      const prefix = token.sheet ? `${quoteSheet(token.sheet)}!` : '';
      if (token.t === 'ref') {
        const a = map(token.a, token.sheet), b = token.b ? map(token.b, token.sheet) : null;
        out += !a || (token.b && !b) ? '#REF!' : `${prefix}${refText(a)}${b ? `:${refText(b)}` : ''}`;
      } else {
        const a = map({ c: token.c1, r: 0, absC: token.abs1, absR: true, column: true }, token.sheet), b = map({ c: token.c2, r: 0, absC: token.abs2, absR: true, column: true }, token.sheet);
        out += !a || !b ? '#REF!' : `${prefix}${token.abs1 ? '$' : ''}${colName(a.c)}:${token.abs2 ? '$' : ''}${colName(b.c)}`;
      }
      at = token.end;
    }
    return out + formula.slice(at);
  }
  // Formula as written to the file: English function names, upper-case references, comma separators (Excel's own form).
  const ALIASES = { SOMME: 'SUM', MOYENNE: 'AVERAGE', SI: 'IF', ARRONDI: 'ROUND', AUJOURDHUI: 'TODAY' };
  function normalizeFormula(formula) {
    let out = '', at = 0;
    for (const token of tokenize(formula)) {
      out += formula.slice(at, token.start);
      const prefix = token.sheet ? `${quoteSheet(token.sheet)}!` : '';
      if (token.t === 'func') out += `${ALIASES[token.v] || token.v}(`;
      else if (token.t === 'ref') out += `${prefix}${refText(token.a)}${token.b ? `:${refText(token.b)}` : ''}`;
      else if (token.t === 'cols') out += `${prefix}${token.abs1 ? '$' : ''}${colName(token.c1)}:${token.abs2 ? '$' : ''}${colName(token.c2)}`;
      else if (token.t === 'sep') out += ',';
      else if (token.t === 'bool') out += token.v ? 'TRUE' : 'FALSE';
      else out += formula.slice(token.start, token.end);
      at = token.end;
    }
    return out + formula.slice(at);
  }
  function shiftFormula(formula, dr, dc) {
    return rewriteRefs(formula, (ref) => {
      const r = ref.absR || ref.column ? ref.r : ref.r + dr, c = ref.absC ? ref.c : ref.c + dc;
      return r < 0 || c < 0 || r > MAX_ROW || c > MAX_COL ? null : { ...ref, r, c };
    });
  }

  function parse(formula) {
    const tokens = tokenize(formula);
    let p = 0;
    const peek = () => tokens[p], next = () => tokens[p++];
    const isOp = (...ops) => peek()?.t === 'op' && ops.includes(peek().v);
    const binary = (sub, ops) => () => {
      let left = sub();
      while (isOp(...ops)) { const op = next().v; left = { k: 'bin', op, left, right: sub() }; }
      return left;
    };
    function primary() {
      const token = next();
      if (!token) throw new SyntaxError('Formule incomplète.');
      if (token.t === 'num' || token.t === 'str' || token.t === 'bool') return { k: 'lit', v: token.v };
      if (token.t === 'err') return { k: 'lit', v: err(token.v) };
      if (token.t === 'ref') return { k: 'ref', sheet: token.sheet, a: token.a, b: token.b };
      if (token.t === 'cols') return { k: 'cols', sheet: token.sheet, c1: token.c1, c2: token.c2 };
      if (token.t === 'name') return { k: 'lit', v: err('#NAME?') };
      if (token.t === '(') { const inner = comparison(); if (next()?.t !== ')') throw new SyntaxError('Parenthèse non fermée.'); return inner; }
      if (token.t === 'func') {
        const args = [];
        if (peek()?.t === ')') { next(); return { k: 'fn', name: token.v, args }; }
        for (;;) {
          args.push(peek()?.t === 'sep' || peek()?.t === ')' ? { k: 'lit', v: null } : comparison());
          const sep = next();
          if (sep?.t === ')') break;
          if (sep?.t !== 'sep') throw new SyntaxError('Parenthèse non fermée.');
        }
        return { k: 'fn', name: token.v, args };
      }
      throw new SyntaxError('Formule invalide.');
    }
    function postfix() { let node = primary(); while (isOp('%')) { next(); node = { k: 'pct', node }; } return node; }
    function unary() { if (isOp('-', '+')) { const op = next().v; return { k: 'neg', op, node: unary() }; } return postfix(); }
    const power = binary(unary, ['^']);
    const mult = binary(power, ['*', '/']);
    const add = binary(mult, ['+', '-']);
    const concat = binary(add, ['&']);
    const comparison = binary(concat, ['=', '<>', '<', '>', '<=', '>=']);
    const tree = comparison();
    if (p !== tokens.length) throw new SyntaxError('Formule invalide.');
    return tree;
  }

  // Dates : numéro de série Excel (jours depuis le 30 décembre 1899).
  const EPOCH = Date.UTC(1899, 11, 30);
  const serialFromYmd = (y, m, d) => Math.round((Date.UTC(y, m - 1, d) - EPOCH) / 86400000);
  function ymdFromSerial(serial) { const date = new Date(EPOCH + Math.floor(serial) * 86400000); return [date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate()]; }
  const todaySerial = () => { const now = new Date(); return serialFromYmd(now.getFullYear(), now.getMonth() + 1, now.getDate()); };

  const isRange = (value) => value && typeof value === 'object' && value.range === true;
  function numberFromText(text) {
    const clean = String(text).trim().replace(/[\s  ]/gu, '');
    if (!/^[+-]?(?:[0-9]+(?:[.,][0-9]*)?|[.,][0-9]+)(?:[eE][+-]?[0-9]+)?$/u.test(clean)) return null;
    return Number(clean.replace(',', '.'));
  }
  function toNum(value) {
    if (isRange(value)) value = value.rows[0]?.[0] ?? null;
    if (isErr(value)) throw value;
    if (typeof value === 'number') return value;
    if (typeof value === 'boolean') return value ? 1 : 0;
    if (value === null || value === undefined || value === '') return 0;
    const n = numberFromText(value);
    if (n === null) throw err('#VALUE!');
    return n;
  }
  const plainNumber = (n) => String(Number.isInteger(n) ? n : Number(n.toPrecision(15))).replace('.', ',');
  function toText(value) {
    if (isRange(value)) value = value.rows[0]?.[0] ?? null;
    if (isErr(value)) throw value;
    if (value === null || value === undefined) return '';
    if (typeof value === 'boolean') return value ? 'VRAI' : 'FAUX';
    if (typeof value === 'number') return plainNumber(value);
    return String(value);
  }
  function toBool(value) {
    if (isRange(value)) value = value.rows[0]?.[0] ?? null;
    if (isErr(value)) throw value;
    if (typeof value === 'boolean') return value;
    if (typeof value === 'number') return value !== 0;
    if (value === null || value === '') return false;
    if (/^(TRUE|VRAI)$/iu.test(value)) return true;
    if (/^(FALSE|FAUX)$/iu.test(value)) return false;
    throw err('#VALUE!');
  }
  function* each(args) { for (const arg of args) { if (isRange(arg)) { for (const row of arg.rows) for (const v of row) yield [v, true]; } else yield [arg, false]; } }
  function numbers(args) {
    const list = [];
    for (const [v, fromRange] of each(args)) {
      if (isErr(v)) throw v;
      if (fromRange) { if (typeof v === 'number') list.push(v); }
      else if (v !== null) list.push(toNum(v));
    }
    return list;
  }
  function compare(x, y) {
    const rank = (v) => (v === null || v === undefined ? -1 : typeof v === 'number' ? 0 : typeof v === 'string' ? 1 : 2);
    if (x === null || x === undefined) x = typeof y === 'string' ? '' : typeof y === 'boolean' ? false : 0;
    if (y === null || y === undefined) y = typeof x === 'string' ? '' : typeof x === 'boolean' ? false : 0;
    const rx = rank(x), ry = rank(y);
    if (rx !== ry) return rx - ry;
    if (typeof x === 'string') return x.localeCompare(y, 'fr', { sensitivity: 'base' });
    return x === y ? 0 : x < y ? -1 : 1;
  }
  function criterion(raw) {
    if (typeof raw === 'number' || typeof raw === 'boolean') return (v) => compare(v, raw) === 0 && typeof v === typeof raw;
    const text = toText(raw), m = /^(<=|>=|<>|<|>|=)?([\s\S]*)$/u.exec(text);
    const op = m[1] || '=', operand = m[2], n = numberFromText(operand);
    if (n !== null) {
      return (v) => {
        const value = typeof v === 'number' ? v : typeof v === 'string' ? numberFromText(v) : null;
        if (value === null) return op === '<>';
        return { '=': value === n, '<>': value !== n, '<': value < n, '>': value > n, '<=': value <= n, '>=': value >= n }[op];
      };
    }
    if (op === '=' || op === '<>') {
      const pattern = new RegExp(`^${operand.replace(/[.+^${}()|[\]\\]/gu, '\\$&').replace(/\*/gu, '[\\s\\S]*').replace(/\?/gu, '.')}$`, 'iu');
      return (v) => { const ok = operand === '' ? (v === null || v === '') : pattern.test(v === null ? '' : toText(v)); return op === '=' ? ok : !ok; };
    }
    return (v) => typeof v === 'string' && ({ '<': compare(v, operand) < 0, '>': compare(v, operand) > 0, '<=': compare(v, operand) <= 0, '>=': compare(v, operand) >= 0 }[op]);
  }
  function roundTo(x, digits, mode = 'half') {
    const factor = 10 ** digits, scaled = Math.abs(x) * factor, sign = x < 0 ? -1 : 1;
    const fixed = Number(scaled.toPrecision(15));
    const r = mode === 'up' ? Math.ceil(fixed) : mode === 'down' ? Math.floor(fixed) : Math.round(fixed);
    return sign * r / factor;
  }
  const scalar = (v) => (isRange(v) ? v.rows[0]?.[0] ?? null : v);
  const FUNCTIONS = {
    SUM: (a) => numbers(a).reduce((s, n) => s + n, 0),
    SOMME: (a) => FUNCTIONS.SUM(a),
    PRODUCT: (a) => numbers(a).reduce((s, n) => s * n, 1),
    AVERAGE: (a) => { const n = numbers(a); if (!n.length) throw err('#DIV/0!'); return n.reduce((s, x) => s + x, 0) / n.length; },
    MOYENNE: (a) => FUNCTIONS.AVERAGE(a),
    MIN: (a) => { const n = numbers(a); return n.length ? Math.min(...n) : 0; },
    MAX: (a) => { const n = numbers(a); return n.length ? Math.max(...n) : 0; },
    MEDIAN: (a) => { const n = numbers(a).sort((x, y) => x - y); if (!n.length) throw err('#NUM!'); const m = n.length >> 1; return n.length % 2 ? n[m] : (n[m - 1] + n[m]) / 2; },
    COUNT: (a) => { let c = 0; for (const [v, fromRange] of each(a)) if (typeof v === 'number' || (!fromRange && v !== null && !isErr(v) && numberFromText(toText(v)) !== null)) c += 1; return c; },
    COUNTA: (a) => { let c = 0; for (const [v] of each(a)) if (v !== null && v !== '') c += 1; return c; },
    COUNTBLANK: (a) => { let c = 0; for (const [v] of each(a)) if (v === null || v === '') c += 1; return c; },
    ROUND: ([x, d]) => roundTo(toNum(x), Math.trunc(toNum(d ?? 0))),
    ARRONDI: (a) => FUNCTIONS.ROUND(a),
    ROUNDUP: ([x, d]) => roundTo(toNum(x), Math.trunc(toNum(d ?? 0)), 'up'),
    ROUNDDOWN: ([x, d]) => roundTo(toNum(x), Math.trunc(toNum(d ?? 0)), 'down'),
    INT: ([x]) => Math.floor(toNum(x)),
    ABS: ([x]) => Math.abs(toNum(x)),
    MOD: ([x, y]) => { const d = toNum(y); if (d === 0) throw err('#DIV/0!'); const n = toNum(x); return n - d * Math.floor(n / d); },
    SQRT: ([x]) => { const n = toNum(x); if (n < 0) throw err('#NUM!'); return Math.sqrt(n); },
    POWER: ([x, y]) => toNum(x) ** toNum(y),
    PI: () => Math.PI,
    AND: (a) => { let r = true; for (const [v, fromRange] of each(a)) { if (isErr(v)) throw v; if (fromRange && typeof v !== 'boolean' && typeof v !== 'number') continue; r = toBool(v) && r; } return r; },
    OR: (a) => { let r = false; for (const [v, fromRange] of each(a)) { if (isErr(v)) throw v; if (fromRange && typeof v !== 'boolean' && typeof v !== 'number') continue; r = toBool(v) || r; } return r; },
    NOT: ([x]) => !toBool(x),
    CONCAT: (a) => { let s = ''; for (const [v] of each(a)) s += toText(v); return s; },
    CONCATENATE: (a) => a.map((v) => toText(v)).join(''),
    LEN: ([x]) => toText(x).length,
    UPPER: ([x]) => toText(x).toLocaleUpperCase('fr'),
    LOWER: ([x]) => toText(x).toLocaleLowerCase('fr'),
    TRIM: ([x]) => toText(x).trim().replace(/ +/gu, ' '),
    LEFT: ([x, n]) => toText(x).slice(0, Math.max(0, toNum(n ?? 1))),
    RIGHT: ([x, n]) => { const s = toText(x), k = Math.max(0, toNum(n ?? 1)); return k ? s.slice(-k) : ''; },
    MID: ([x, start, n]) => toText(x).substr(Math.max(0, toNum(start) - 1), Math.max(0, toNum(n))),
    TODAY: () => todaySerial(),
    AUJOURDHUI: () => todaySerial(),
    DATE: ([y, m, d]) => serialFromYmd(toNum(y), toNum(m), toNum(d)),
    YEAR: ([x]) => ymdFromSerial(toNum(x))[0],
    MONTH: ([x]) => ymdFromSerial(toNum(x))[1],
    DAY: ([x]) => ymdFromSerial(toNum(x))[2],
    DAYS: ([end, start]) => Math.floor(toNum(end)) - Math.floor(toNum(start)),
    ISBLANK: ([x]) => { const v = scalar(x); return v === null || v === undefined; },
    ISNUMBER: ([x]) => typeof scalar(x) === 'number',
    ISTEXT: ([x]) => typeof scalar(x) === 'string',
    ISERROR: ([x]) => isErr(scalar(x)),
    SUMIF: ([range, crit, sumRange]) => {
      if (!isRange(range)) throw err('#VALUE!');
      const test = criterion(scalar(crit)), target = isRange(sumRange) ? sumRange : range;
      let total = 0;
      range.rows.forEach((row, r) => row.forEach((v, c) => { if (test(v)) { const s = target.rows[r]?.[c]; if (typeof s === 'number') total += s; } }));
      return total;
    },
    COUNTIF: ([range, crit]) => { if (!isRange(range)) throw err('#VALUE!'); const test = criterion(scalar(crit)); let c = 0; for (const row of range.rows) for (const v of row) if (test(v)) c += 1; return c; },
    AVERAGEIF: ([range, crit, avgRange]) => {
      if (!isRange(range)) throw err('#VALUE!');
      const test = criterion(scalar(crit)), target = isRange(avgRange) ? avgRange : range;
      let total = 0, count = 0;
      range.rows.forEach((row, r) => row.forEach((v, c) => { if (test(v)) { const s = target.rows[r]?.[c]; if (typeof s === 'number') { total += s; count += 1; } } }));
      if (!count) throw err('#DIV/0!');
      return total / count;
    },
    VLOOKUP: ([needle, table, column, approximate]) => {
      if (!isRange(table)) throw err('#VALUE!');
      const key = scalar(needle), col = Math.trunc(toNum(column)) - 1, approx = approximate === undefined || approximate === null ? true : toBool(approximate);
      if (isErr(key)) throw key;
      if (col < 0) throw err('#VALUE!');
      if (col >= (table.rows[0]?.length || 0)) throw err('#REF!');
      let found = -1;
      for (let r = 0; r < table.rows.length; r += 1) {
        const cell = table.rows[r][0];
        if (approx) { if (cell !== null && compare(cell, key) <= 0) found = r; else if (cell !== null) break; }
        else if (cell !== null && compare(cell, key) === 0 && (typeof cell === typeof key || typeof key === 'string')) { found = r; break; }
      }
      if (found < 0) throw err('#N/A');
      return table.rows[found][col];
    },
  };
  const LAZY = {
    IF: (args, ev) => { const test = toBool(ev(args[0])); const branch = test ? args[1] : args[2]; return branch ? ev(branch) : test; },
    SI: (args, ev) => LAZY.IF(args, ev),
    IFERROR: (args, ev) => { try { const v = scalar(ev(args[0])); if (isErr(v)) throw v; return v; } catch (e) { if (isErr(e)) return args[1] ? ev(args[1]) : ''; throw e; } },
  };
  const SUPPORTED = new Set([...Object.keys(FUNCTIONS), ...Object.keys(LAZY)]);

  const MAX_RANGE_CELLS = 500000;
  // Evaluates the cells of a workbook on demand, with memo and cycle detection; `book.sheets[i].cells` holds the inputs.
  function createCalc(book) {
    const memo = new Map(), visiting = new Set(), trees = new Map();
    const sheetIndex = (name, fallback) => {
      if (!name) return fallback;
      const index = book.sheets.findIndex((sheet) => sheet.name.toLowerCase() === name.toLowerCase());
      if (index < 0) throw err('#REF!');
      return index;
    };
    function rangeValue(s, r1, c1, r2, c2) {
      const sheet = book.sheets[s];
      r2 = Math.min(r2, sheet.maxR); c2 = Math.min(c2, Math.max(sheet.maxC, c1));
      if ((r2 - r1 + 1) * (c2 - c1 + 1) > MAX_RANGE_CELLS) throw err('#NUM!');
      const rows = [];
      for (let r = r1; r <= r2; r += 1) { const row = []; for (let c = c1; c <= c2; c += 1) row.push(value(s, r, c)); rows.push(row); }
      return { range: true, rows };
    }
    function evaluate(node, s) {
      const ev = (child) => evaluate(child, s);
      switch (node.k) {
        case 'lit': return node.v;
        case 'ref': {
          const target = sheetIndex(node.sheet, s);
          if (!node.b) return value(target, node.a.r, node.a.c);
          return rangeValue(target, Math.min(node.a.r, node.b.r), Math.min(node.a.c, node.b.c), Math.max(node.a.r, node.b.r), Math.max(node.a.c, node.b.c));
        }
        case 'cols': { const target = sheetIndex(node.sheet, s); return rangeValue(target, 0, node.c1, book.sheets[target].maxR, node.c2); }
        case 'neg': { const n = toNum(ev(node.node)); return node.op === '-' ? -n : n; }
        case 'pct': return toNum(ev(node.node)) / 100;
        case 'bin': {
          const left = scalar(ev(node.left)), right = scalar(ev(node.right));
          if (isErr(left)) throw left;
          if (isErr(right)) throw right;
          switch (node.op) {
            case '+': return toNum(left) + toNum(right);
            case '-': return toNum(left) - toNum(right);
            case '*': return toNum(left) * toNum(right);
            case '/': { const d = toNum(right); if (d === 0) throw err('#DIV/0!'); return toNum(left) / d; }
            case '^': return toNum(left) ** toNum(right);
            case '&': return toText(left) + toText(right);
            default: {
              const c = compare(left, right);
              return { '=': c === 0, '<>': c !== 0, '<': c < 0, '>': c > 0, '<=': c <= 0, '>=': c >= 0 }[node.op];
            }
          }
        }
        case 'fn': {
          if (LAZY[node.name]) return LAZY[node.name](node.args, ev);
          const fn = FUNCTIONS[node.name];
          if (!fn) throw new Unsupported(node.name);
          return fn(node.args.map(ev));
        }
        default: throw err('#VALUE!');
      }
    }
    function value(s, r, c) {
      const sheet = book.sheets[s];
      if (!sheet) return err('#REF!');
      const cell = sheet.cells.get(`${r}:${c}`);
      if (!cell) return null;
      if (cell.f === undefined) return cell.v;
      const key = `${s}:${r}:${c}`;
      if (memo.has(key)) return memo.get(key);
      if (visiting.has(key)) return err('#REF!');
      visiting.add(key);
      let result;
      try {
        let tree = trees.get(cell.f);
        if (!tree) { tree = parse(cell.f); trees.set(cell.f, tree); }
        result = scalar(evaluate(tree, s));
        if (result === null || result === undefined) result = 0;
        if (typeof result === 'number' && !Number.isFinite(result)) result = err('#NUM!');
      } catch (error) {
        if (isErr(error)) result = error;
        else if (error instanceof Unsupported) result = cell.cached !== undefined && cell.cached !== null ? cell.cached : err('#NAME?');
        else result = err(error instanceof SyntaxError ? '#NAME?' : '#VALUE!');
      } finally { visiting.delete(key); }
      memo.set(key, result);
      return result;
    }
    return { value, reset: () => memo.clear() };
  }

  // ---------- Saisie et affichage d'une cellule ----------
  // A typed entry becomes { v, f?, fmt? }: formula after "=", number (comma or dot), percent, date (2026-11-30 or 30/11/2026),
  // VRAI/FAUX, otherwise text. A leading apostrophe keeps the entry as text.
  function parseInput(raw) {
    const text = String(raw ?? '');
    const trimmed = text.trim();
    if (!trimmed) return null;
    if (text.startsWith("'")) return { v: text.slice(1) };
    if (trimmed.startsWith('=') && trimmed.length > 1) return { f: trimmed.slice(1).trim(), v: null };
    const n = numberFromText(trimmed);
    if (n !== null) return { v: n };
    if (/%$/u.test(trimmed)) { const p = numberFromText(trimmed.slice(0, -1)); if (p !== null) return { v: p / 100, fmt: 'pct' }; }
    let m;
    if ((m = /^([0-9]{4})-([0-9]{1,2})-([0-9]{1,2})$/u.exec(trimmed)) || (m = /^([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})$/u.exec(trimmed))) {
      const [y, mo, d] = m[1].length === 4 ? [Number(m[1]), Number(m[2]), Number(m[3])] : [Number(m[3]), Number(m[2]), Number(m[1])];
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= 31) return { v: serialFromYmd(y, mo, d), fmt: 'date' };
    }
    if (/^(VRAI|TRUE)$/iu.test(trimmed)) return { v: true };
    if (/^(FAUX|FALSE)$/iu.test(trimmed)) return { v: false };
    return { v: text };
  }
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (serial) => { const [y, m, d] = ymdFromSerial(serial); return `${y}-${pad(m)}-${pad(d)}`; };
  function editText(cell) {
    if (!cell) return '';
    if (cell.f !== undefined) return `=${cell.f}`;
    const v = cell.v;
    if (typeof v === 'number') return cell.fmt === 'date' ? isoDate(v) : cell.fmt === 'pct' ? `${plainNumber(Number((v * 100).toPrecision(15)))} %`.replace(' %', '%') : plainNumber(v);
    if (typeof v === 'boolean') return v ? 'VRAI' : 'FAUX';
    if (isErr(v)) return v.code;
    const s = String(v ?? '');
    return parseInput(s)?.v !== s && s.trim() ? `'${s}` : s;
  }
  const NUMBER_FORMAT = typeof Intl !== 'undefined' ? new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 10 }) : null;
  function displayValue(value, fmt) {
    if (value === null || value === undefined) return '';
    if (isErr(value)) return value.code;
    if (typeof value === 'boolean') return value ? 'VRAI' : 'FAUX';
    if (typeof value === 'number') {
      if (fmt === 'date' && value > -1 && value < 2958466) return isoDate(value);
      if (fmt === 'pct') return `${NUMBER_FORMAT ? NUMBER_FORMAT.format(Number((value * 100).toPrecision(12))) : value * 100} %`;
      const n = Number(value.toPrecision(12));
      return Math.abs(n) >= 1e15 || (n !== 0 && Math.abs(n) < 1e-9) ? n.toExponential(6).replace('.', ',') : NUMBER_FORMAT ? NUMBER_FORMAT.format(n) : String(n);
    }
    return String(value);
  }

  // ---------- Classeur : modèle, CSV, .xlsx ----------
  function newSheet(name) { return { name, cells: new Map(), maxR: 0, maxC: 0, widths: new Map() }; }
  function setCell(sheet, r, c, cell) {
    const key = `${r}:${c}`;
    if (!cell) { sheet.cells.delete(key); return; }
    sheet.cells.set(key, cell);
    if (r > sheet.maxR) sheet.maxR = r;
    if (c > sheet.maxC) sheet.maxC = c;
  }
  function refreshBounds(sheet) {
    let maxR = 0, maxC = 0;
    for (const key of sheet.cells.keys()) { const [r, c] = key.split(':').map(Number); if (r > maxR) maxR = r; if (c > maxC) maxC = c; }
    sheet.maxR = maxR; sheet.maxC = maxC;
  }
  function uniqueSheetName(book, base) {
    const clean = String(base || 'Feuille').replace(/[[\]:*?/\\]/gu, ' ').trim().slice(0, 31) || 'Feuille';
    let name = clean, n = 2;
    while (book.sheets.some((sheet) => sheet.name.toLowerCase() === name.toLowerCase())) { const suffix = ` ${n++}`; name = clean.slice(0, 31 - suffix.length) + suffix; }
    return name;
  }
  function parseCsv(text) {
    const source = String(text).replace(/^﻿/u, '');
    const firstLine = source.split(/\r?\n/u, 1)[0] || '';
    const counts = [';', ',', '\t'].map((d) => [d, firstLine.split(d).length - 1]);
    const delimiter = counts.sort((x, y) => y[1] - x[1])[0][1] > 0 ? counts[0][0] : ',';
    const rows = [];
    let row = [], field = '', quoted = false;
    for (let i = 0; i < source.length; i += 1) {
      const ch = source[i];
      if (quoted) {
        if (ch === '"') { if (source[i + 1] === '"') { field += '"'; i += 1; } else quoted = false; } else field += ch;
      } else if (ch === '"' && field === '') quoted = true;
      else if (ch === delimiter) { row.push(field); field = ''; }
      else if (ch === '\n' || ch === '\r') { if (ch === '\r' && source[i + 1] === '\n') i += 1; row.push(field); rows.push(row); row = []; field = ''; }
      else field += ch;
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }
  function bookFromRows(rows, name = 'Feuille 1') {
    const sheet = newSheet(name);
    rows.forEach((row, r) => row.forEach((text, c) => { const cell = parseInput(text); if (cell) setCell(sheet, r, c, cell.f !== undefined ? { v: text } : cell); }));
    return { sheets: [sheet] };
  }
  function sheetRows(sheet, calc, s, { forCsv = false } = {}) {
    const rows = [];
    for (let r = 0; r <= sheet.maxR; r += 1) {
      const row = [];
      for (let c = 0; c <= sheet.maxC; c += 1) {
        const cell = sheet.cells.get(`${r}:${c}`);
        const value = cell ? (cell.f !== undefined ? calc.value(s, r, c) : cell.v) : null;
        row.push(forCsv && typeof value === 'number' && !cell?.fmt ? plainNumber(value) : displayValue(value, cell?.fmt));
      }
      rows.push(row);
    }
    return rows;
  }
  function toCsv(book, s = 0) {
    const calc = createCalc(book);
    const quote = (text) => (/[";\n\r]/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text);
    return `﻿${sheetRows(book.sheets[s], calc, s, { forCsv: true }).map((row) => row.map(quote).join(';')).join('\r\n')}\r\n`;
  }
  function bookText(book, limit = 200000) {
    const calc = createCalc(book);
    let out = '';
    book.sheets.forEach((sheet, s) => {
      if (out.length >= limit) return;
      out += `${book.sheets.length > 1 ? `Feuille « ${sheet.name} »\n` : ''}${sheetRows(sheet, calc, s).map((row) => row.join('\t').replace(/\t+$/u, '')).filter(Boolean).join('\n')}\n`;
    });
    return out.slice(0, limit);
  }

  const decodeXml = (text) => String(text).replace(/&(#x[0-9a-fA-F]+|#[0-9]+|amp|lt|gt|quot|apos);/gu, (all, code) => (
    code === 'amp' ? '&' : code === 'lt' ? '<' : code === 'gt' ? '>' : code === 'quot' ? '"' : code === 'apos' ? "'"
      : String.fromCodePoint(code[1] === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1)))));
  const xmlText = (value) => String(value ?? '').replace(/[^\u0009\u000a\u000d -퟿-�\u{10000}-\u{10ffff}]/gu, '')
    .replace(/[&<>"]/gu, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);
  function attrs(text) {
    const out = {};
    for (const m of String(text).matchAll(/([\w:.-]+)\s*=\s*("([^"]*)"|'([^']*)')/gu)) out[m[1]] = decodeXml(m[3] ?? m[4] ?? '');
    return out;
  }
  const localAttr = (map, name) => { for (const [key, value] of Object.entries(map)) if (key === name || key.endsWith(`:${name}`)) return value; return undefined; };
  const tag = (name) => `(?:[\\w-]+:)?${name}`;
  const runText = (xmlPart) => decodeXml([...String(xmlPart).replace(new RegExp(`<${tag('rPh')}\\b[\\s\\S]*?</${tag('rPh')}>`, 'gu'), '')
    .matchAll(new RegExp(`<${tag('t')}\\b[^>]*>([\\s\\S]*?)</${tag('t')}>`, 'gu'))].map((m) => m[1]).join(''));
  const DATE_FORMATS = new Set([14, 15, 16, 17, 22, 27, 30, 36, 45, 46, 47, 50, 57]);
  function formatKind(id, code) {
    if (id === 9 || id === 10) return 'pct';
    if (DATE_FORMATS.has(id)) return 'date';
    if (!code) return undefined;
    const bare = code.replace(/"[^"]*"|\[[^\]]*\]|\\./gu, '');
    if (/%/u.test(bare)) return 'pct';
    if (/[dy]/iu.test(bare) || (/m/iu.test(bare) && !/[hs]/iu.test(bare))) return 'date';
    return undefined;
  }
  const MAX_READ_CELLS = 400000;
  async function readXlsx(bytes, unzip) {
    const entries = await unzip(bytes);
    const decoder = new TextDecoder();
    const read = (name) => { const data = entries.get(name.replace(/^\//u, '')); return data ? decoder.decode(data) : ''; };
    const workbook = read('xl/workbook.xml');
    if (!workbook) throw new Error('Ce fichier ne contient pas de classeur Excel lisible.');
    const rels = new Map([...read('xl/_rels/workbook.xml.rels').matchAll(new RegExp(`<${tag('Relationship')}\\b([^>]*)/?>`, 'gu'))].map((m) => { const a = attrs(m[1]); return [a.Id, a.Target]; }));
    const strings = [...read('xl/sharedStrings.xml').matchAll(new RegExp(`<${tag('si')}\\b[^>]*>([\\s\\S]*?)</${tag('si')}>|<${tag('si')}\\s*/>`, 'gu'))].map((m) => runText(m[1] || ''));
    const styles = read('xl/styles.xml');
    const codes = new Map([...styles.matchAll(new RegExp(`<${tag('numFmt')}\\b([^>]*)/?>`, 'gu'))].map((m) => { const a = attrs(m[1]); return [Number(a.numFmtId), a.formatCode]; }));
    const fontsBlock = new RegExp(`<${tag('fonts')}\\b[^>]*>([\\s\\S]*?)</${tag('fonts')}>`, 'u').exec(styles)?.[1] || '';
    const bolds = [...fontsBlock.matchAll(new RegExp(`<${tag('font')}\\b[^>]*?(?:/>|>([\\s\\S]*?)</${tag('font')}>)`, 'gu'))]
      .map((m) => { const b = new RegExp(`<${tag('b')}\\b([^>]*)/?>`, 'u').exec(m[1] || ''); return Boolean(b) && !/val\s*=\s*["'](0|false)["']/u.test(b[1]); });
    const xfBlock = new RegExp(`<${tag('cellXfs')}\\b[^>]*>([\\s\\S]*?)</${tag('cellXfs')}>`, 'u').exec(styles)?.[1] || '';
    const xfs = [...xfBlock.matchAll(new RegExp(`<${tag('xf')}\\b([^>]*?)/?>`, 'gu'))].map((m) => {
      const a = attrs(m[1]), id = Number(a.numFmtId || 0);
      return { b: bolds[Number(a.fontId || 0)] || false, fmt: formatKind(id, codes.get(id)) };
    });
    const book = { sheets: [] };
    let total = 0;
    for (const m of workbook.matchAll(new RegExp(`<${tag('sheet')}\\b([^>]*?)/?>`, 'gu'))) {
      const a = attrs(m[1]);
      const target = rels.get(localAttr(a, 'id'));
      if (!target) continue;
      const path = target.startsWith('/') ? target.slice(1) : `xl/${target.replace(/^\.\//u, '')}`;
      const xmlSheet = read(path);
      if (!xmlSheet) continue;
      const sheet = newSheet(uniqueSheetName(book, a.name || `Feuille ${book.sheets.length + 1}`));
      for (const col of xmlSheet.matchAll(new RegExp(`<${tag('col')}\\b([^>]*?)/?>`, 'gu'))) {
        const ca = attrs(col[1]), min = Number(ca.min) - 1, max = Math.min(Number(ca.max) - 1, min + 200), width = Number(ca.width);
        if (Number.isFinite(width) && width > 0 && min >= 0) for (let c = min; c <= max; c += 1) sheet.widths.set(c, width);
      }
      const shared = new Map();
      let rowIndex = -1;
      for (const rowMatch of xmlSheet.matchAll(new RegExp(`<${tag('row')}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag('row')}>)`, 'gu'))) {
        const ra = attrs(rowMatch[1]);
        rowIndex = ra.r ? Number(ra.r) - 1 : rowIndex + 1;
        let colCursor = -1;
        for (const cellMatch of String(rowMatch[2] || '').matchAll(new RegExp(`<${tag('c')}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag('c')}>)`, 'gu'))) {
          const ca = attrs(cellMatch[1]), inner = cellMatch[2] || '';
          const ref = ca.r ? parseA1(ca.r) : null;
          const r = ref ? ref.r : rowIndex, c = ref ? ref.c : colCursor + 1;
          colCursor = c;
          if (++total > MAX_READ_CELLS) throw new Error('Classeur trop grand pour le navigateur : téléchargez-le pour l’ouvrir dans un tableur.');
          const style = xfs[Number(ca.s || 0)] || {};
          const fm = new RegExp(`<${tag('f')}\\b([^>]*?)(?:/>|>([\\s\\S]*?)</${tag('f')}>)`, 'u').exec(inner);
          const rawValue = new RegExp(`<${tag('v')}\\b[^>]*>([\\s\\S]*?)</${tag('v')}>`, 'u').exec(inner)?.[1];
          let v = null, fmt = style.fmt;
          const t = ca.t || 'n';
          if (t === 's') v = strings[Number(rawValue)] ?? '';
          else if (t === 'inlineStr') v = runText(new RegExp(`<${tag('is')}\\b[^>]*>([\\s\\S]*?)</${tag('is')}>`, 'u').exec(inner)?.[1] || '');
          else if (t === 'str') v = decodeXml(rawValue ?? '');
          else if (t === 'b') v = rawValue === '1' || rawValue === 'true';
          else if (t === 'e') v = err(ERRORS.includes(rawValue) ? rawValue : '#VALUE!');
          else if (t === 'd') { const d = /^([0-9]{4})-([0-9]{2})-([0-9]{2})/u.exec(rawValue || ''); v = d ? serialFromYmd(Number(d[1]), Number(d[2]), Number(d[3])) : null; fmt = 'date'; }
          else if (rawValue !== undefined && rawValue !== '') v = Number(rawValue);
          let formula;
          if (fm) {
            const fa = attrs(fm[1]), body = decodeXml(fm[2] || '').trim();
            if (fa.t === 'shared' && fa.si !== undefined) {
              if (body) { shared.set(fa.si, { f: body, r, c }); formula = body; }
              else { const master = shared.get(fa.si); if (master) { try { formula = shiftFormula(master.f, r - master.r, c - master.c); } catch { formula = undefined; } } }
            } else if (body) formula = body;
          }
          if (formula !== undefined) {
            formula = formula.replace(/_xl(?:fn|ws)\./giu, '');
            const cell = { f: formula, v: null, cached: v };
            if (style.b) cell.b = true;
            if (fmt && typeof v !== 'string') cell.fmt = fmt;
            setCell(sheet, r, c, cell);
          } else if (v !== null && v !== '') {
            const cell = { v };
            if (style.b) cell.b = true;
            if (fmt && typeof v === 'number') cell.fmt = fmt;
            setCell(sheet, r, c, cell);
          } else if (style.b) setCell(sheet, r, c, { v: null, b: true });
        }
      }
      book.sheets.push(sheet);
    }
    if (!book.sheets.length) book.sheets.push(newSheet('Feuille 1'));
    return book;
  }

  const SS_NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const XML_HEAD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const REL_NS = 'http://schemas.openxmlformats.org/package/2006/relationships';
  const OFFICE_REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const NEW_FUNCTIONS = /\b(CONCAT|DAYS)\(/gu;
  function xlsxFromBook(book, zipStore, { title = 'Classeur', when = new Date() } = {}) {
    const calc = createCalc(book);
    const styleIndex = (cell) => (cell.b ? 1 : 0) + (cell.fmt === 'date' ? 2 : cell.fmt === 'pct' ? 4 : 0);
    const sheetXml = book.sheets.map((sheet, s) => {
      const rows = new Map();
      for (const [key, cell] of sheet.cells) { const [r, c] = key.split(':').map(Number); if (!rows.has(r)) rows.set(r, []); rows.get(r).push([c, cell]); }
      const body = [...rows.keys()].sort((x, y) => x - y).map((r) => `<row r="${r + 1}">${rows.get(r).sort((x, y) => x[0] - y[0]).map(([c, cell]) => {
        const ref = a1(r, c), st = styleIndex(cell) ? ` s="${styleIndex(cell)}"` : '';
        if (cell.f !== undefined) {
          const value = calc.value(s, r, c);
          const f = `<f>${xmlText(cell.f.replace(NEW_FUNCTIONS, '_xlfn.$1('))}</f>`;
          if (isErr(value)) return `<c r="${ref}"${st} t="e">${f}<v>${xmlText(value.code)}</v></c>`;
          if (typeof value === 'boolean') return `<c r="${ref}"${st} t="b">${f}<v>${value ? 1 : 0}</v></c>`;
          if (typeof value === 'string') return `<c r="${ref}"${st} t="str">${f}<v>${xmlText(value)}</v></c>`;
          return `<c r="${ref}"${st}>${f}<v>${value ?? 0}</v></c>`;
        }
        const v = cell.v;
        if (v === null || v === undefined || v === '') return st ? `<c r="${ref}"${st}/>` : '';
        if (typeof v === 'number') return `<c r="${ref}"${st}><v>${v}</v></c>`;
        if (typeof v === 'boolean') return `<c r="${ref}"${st} t="b"><v>${v ? 1 : 0}</v></c>`;
        if (isErr(v)) return `<c r="${ref}"${st} t="e"><v>${xmlText(v.code)}</v></c>`;
        return `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlText(v)}</t></is></c>`;
      }).join('')}</row>`).join('');
      const widths = [...sheet.widths.entries()].sort((x, y) => x[0] - y[0]);
      const cols = widths.length ? `<cols>${widths.map(([c, w]) => `<col min="${c + 1}" max="${c + 1}" width="${Math.round(w * 100) / 100}" customWidth="1"/>`).join('')}</cols>` : '';
      return `${XML_HEAD}<worksheet xmlns="${SS_NS}" xmlns:r="${OFFICE_REL}"><dimension ref="A1:${a1(sheet.maxR, sheet.maxC)}"/><sheetViews><sheetView workbookViewId="0"${s === 0 ? ' tabSelected="1"' : ''}/></sheetViews><sheetFormatPr defaultRowHeight="15"/>${cols}<sheetData>${body}</sheetData><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>`;
    });
    const xf = (font, fmt) => `<xf numFmtId="${fmt}" fontId="${font}" fillId="0" borderId="0" xfId="0"${font ? ' applyFont="1"' : ''}${fmt ? ' applyNumberFormat="1"' : ''}/>`;
    const stylesXml = `${XML_HEAD}<styleSheet xmlns="${SS_NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="6">${xf(0, 0)}${xf(1, 0)}${xf(0, 14)}${xf(1, 14)}${xf(0, 10)}${xf(1, 10)}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const stamp = when.toISOString().replace(/\.\d{3}Z$/u, 'Z');
    const SHEET_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml';
    return zipStore([
      { name: '[Content_Types].xml', data: `${XML_HEAD}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${book.sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${SHEET_TYPE}"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>` },
      { name: '_rels/.rels', data: `${XML_HEAD}<Relationships xmlns="${REL_NS}"><Relationship Id="rId1" Type="${OFFICE_REL}/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="${OFFICE_REL}/extended-properties" Target="docProps/app.xml"/></Relationships>` },
      { name: 'xl/workbook.xml', data: `${XML_HEAD}<workbook xmlns="${SS_NS}" xmlns:r="${OFFICE_REL}"><bookViews><workbookView/></bookViews><sheets>${book.sheets.map((sheet, i) => `<sheet name="${xmlText(sheet.name)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>` },
      { name: 'xl/_rels/workbook.xml.rels', data: `${XML_HEAD}<Relationships xmlns="${REL_NS}">${book.sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${OFFICE_REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${book.sheets.length + 1}" Type="${OFFICE_REL}/styles" Target="styles.xml"/></Relationships>` },
      { name: 'xl/styles.xml', data: stylesXml },
      ...sheetXml.map((data, i) => ({ name: `xl/worksheets/sheet${i + 1}.xml`, data })),
      { name: 'docProps/core.xml', data: `${XML_HEAD}<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xmlText(title)}</dc:title><dc:creator>BesoinAvocat</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${stamp}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${stamp}</dcterms:modified></cp:coreProperties>` },
      { name: 'docProps/app.xml', data: `${XML_HEAD}<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>BesoinAvocat</Application></Properties>` },
    ], when);
  }
  // Row and column insertion or removal, with the references of every formula of the workbook moved along.
  function shiftSheet(book, s, axis, at, delta) {
    const sheet = book.sheets[s], moved = new Map();
    for (const [key, cell] of sheet.cells) {
      let [r, c] = key.split(':').map(Number);
      const pos = axis === 'row' ? r : c;
      if (delta < 0 && pos >= at && pos < at - delta) continue;
      if (pos >= at) { if (axis === 'row') r += delta; else c += delta; }
      moved.set(`${r}:${c}`, cell);
    }
    sheet.cells = moved;
    if (axis === 'col') {
      const widths = new Map();
      for (const [c, w] of sheet.widths) { if (delta < 0 && c >= at && c < at - delta) continue; widths.set(c >= at ? c + delta : c, w); }
      sheet.widths = widths;
    }
    refreshBounds(sheet);
    book.sheets.forEach((other, index) => {
      for (const cell of other.cells.values()) {
        if (cell.f === undefined) continue;
        try {
          cell.f = rewriteRefs(cell.f, (ref, sheetName) => {
            const target = sheetName ? book.sheets.findIndex((x) => x.name.toLowerCase() === sheetName.toLowerCase()) : index;
            if (target !== s || (axis === 'row' && ref.column)) return ref;
            const pos = axis === 'row' ? ref.r : ref.c;
            if (pos < at) return ref;
            if (delta < 0 && pos < at - delta) return null;
            return axis === 'row' ? { ...ref, r: ref.r + delta } : { ...ref, c: ref.c + delta };
          });
        } catch { /* a formula that does not parse stays as typed */ }
      }
    });
  }
  const cloneSheet = (sheet) => ({ ...sheet, cells: new Map([...sheet.cells].map(([k, v]) => [k, { ...v }])), widths: new Map(sheet.widths) });

  const SHEET_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
  const core = {
    colName, colIndex, parseA1, tokenize, parse, rewriteRefs, normalizeFormula, shiftFormula, createCalc, parseInput, editText, displayValue,
    parseCsv, bookFromRows, toCsv, bookText, readXlsx, xlsxFromBook, shiftSheet, newSheet, setCell, serialFromYmd, isoDate, FormulaError, SHEET_MIME,
  };

  // ---------- Navigateur ----------
  const hasDom = typeof document !== 'undefined' && typeof document.createElement === 'function';
  let kit = null;
  const PDFJS = '/vendor/pdfjs-6.5.438/';
  let pdfjsLoading = null;
  function loadPdfjs() {
    if (!pdfjsLoading) {
      pdfjsLoading = (async () => {
        if (!document.querySelector('link[data-pdfjs]')) document.head.append(kit.el('link', { rel: 'stylesheet', href: `${PDFJS}pdf_viewer.css`, 'data-pdfjs': '1' }));
        const lib = await import(`${PDFJS}pdf.min.mjs`);
        lib.GlobalWorkerOptions.workerSrc = `${PDFJS}pdf.worker.min.mjs`;
        globalThis.pdfjsLib = lib;
        const viewer = await import(`${PDFJS}pdf_viewer.mjs`);
        return { lib, viewer };
      })();
      pdfjsLoading.catch(() => { pdfjsLoading = null; });
    }
    return pdfjsLoading;
  }
  const INK_COLORS = [['#13233a', 'Marine'], ['#8b2132', 'Bordeaux'], ['#d23a2a', 'Rouge'], ['#2f5fa7', 'Bleu'], ['#1f7a4c', 'Vert']];
  const HIGHLIGHTS = [['#FFFF98', 'Jaune'], ['#53FFBC', 'Vert'], ['#80EBFF', 'Bleu'], ['#FFCBE6', 'Rose']];

  // PDF : pages rendues par PDF.js (aussi sur téléphone), recherche, zoom, formulaires à remplir, et annotations
  // (surligner, texte, dessin à main levée ou signature). L'enregistrement crée une copie annotée : l'original ne change pas.
  async function openPdf(doc, { annotate = false } = {}) {
    const { el, button, icon, openDock, closeDock } = kit;
    const bridge = kit.bridge();
    if (!bridge || !doc) return;
    const caseId = bridge.caseId();
    let pdfDocument = null, loadingTask = null, pdfViewer = null, eventBus = null, lib = null, modified = false, busy = false, savedId = null, original = null;
    let mode = 'read', inkColor = INK_COLORS[0][0], highlightColor = HIGHLIGHTS[0][0];
    const status = el('span', { class: 'pdf-status', role: 'status', 'aria-live': 'polite', text: 'Ouverture du PDF…' });
    const pageLabel = el('span', { class: 'pdf-page mono', text: '– / –' });
    const prev = button('', { cls: 'icon-button', glyph: 'arrow', title: 'Page précédente', onclick: () => { if (pdfViewer && pdfViewer.currentPageNumber > 1) pdfViewer.currentPageNumber -= 1; } });
    prev.classList.add('flip');
    const nextPage = button('', { cls: 'icon-button', glyph: 'arrow', title: 'Page suivante', onclick: () => { if (pdfViewer && pdfViewer.currentPageNumber < pdfViewer.pagesCount) pdfViewer.currentPageNumber += 1; } });
    const zoomOut = button('−', { cls: 'tool', title: 'Réduire', onclick: () => { if (pdfViewer) pdfViewer.currentScale = Math.max(0.25, pdfViewer.currentScale / 1.2); } });
    const zoomIn = button('+', { cls: 'tool', title: 'Agrandir', onclick: () => { if (pdfViewer) pdfViewer.currentScale = Math.min(5, pdfViewer.currentScale * 1.2); } });
    const fit = button('Largeur', { cls: 'tool', title: 'Ajuster à la largeur', onclick: () => { if (pdfViewer) pdfViewer.currentScaleValue = 'page-width'; } });
    const MODES = [['read', 'eye', 'Lire'], ['highlight', 'highlighter', 'Surligner'], ['freetext', 'text', 'Texte'], ['ink', 'pen', 'Dessin ou signature']];
    const modeButtons = MODES.map(([value, glyph, label]) => {
      const node = button(label, { cls: 'tool tool-label', glyph, title: label, pressed: value === 'read', onclick: () => setMode(value) });
      node.dataset.pdfMode = value;
      return node;
    });
    const swatches = el('div', { class: 'pdf-swatches', role: 'group', 'aria-label': 'Couleur' });
    const find = el('input', { class: 'pdf-find', type: 'search', placeholder: 'Rechercher dans le PDF', 'aria-label': 'Rechercher dans le PDF', maxlength: '120' });
    const toolbar = el('div', { class: 'doc-toolbar pdf-toolbar', role: 'toolbar', 'aria-label': 'Outils PDF' }, [
      el('div', { class: 'pdf-group' }, [prev, pageLabel, nextPage]), el('span', { class: 'sep' }),
      el('div', { class: 'pdf-group' }, [zoomOut, fit, zoomIn]), el('span', { class: 'sep' }),
      el('div', { class: 'pdf-group pdf-modes' }, modeButtons), swatches, el('span', { class: 'sep' }), find,
    ]);
    const scroller = el('div', { class: 'pdf-scroll', tabindex: '0', 'aria-label': `Pages de ${doc.name}` }, [el('div', { class: 'pdfViewer' })]);
    const stage = el('div', { class: 'pdf-stage' }, [scroller]);
    const body = el('div', { class: 'pdf-tool' }, [toolbar, stage, el('div', { class: 'pdf-statusbar' }, [status])]);
    const downloadAnnotated = button('Télécharger le PDF annoté', { glyph: 'download', disabled: true });
    const saveButton = button(bridge.canSave() ? 'Enregistrer la copie annotée' : 'Enregistrement indisponible', { cls: 'button small', glyph: 'check', disabled: true });
    const meta = el('small', { text: `${bridge.sourceLabel(doc.sourceType)} · version ${doc.versionNumber || 1}${doc.bytes ? ` · ${bridge.bytes(doc.bytes)}` : ''}` });
    const opened = openDock({
      title: doc.name, kind: 'pdf', body, defaultMode: 'full', label: doc.name,
      foot: [meta, button('Provenance', { glyph: 'info', onclick: () => { closeDock(true); bridge.provenance(doc.id); } }),
        button('Original', { glyph: 'download', title: 'Télécharger l’original', disabled: bridge.isDemo(), onclick: () => { if (original) kit.downloadBlob(original, doc.name); else bridge.download(doc.id); } }),
        downloadAnnotated, saveButton],
      guard: () => !modified || window.confirm('Fermer sans enregistrer les annotations ?'),
      cleanup: () => { try { pdfViewer?.cleanup?.(); } catch { /* best effort */ } void loadingTask?.destroy(); },
    });
    if (!opened) return;
    const alive = () => kit.isOpen(opened);
    const refresh = () => {
      saveButton.disabled = !modified || busy || !bridge.canSave();
      downloadAnnotated.disabled = !modified || busy;
    };
    function paintSwatches() {
      const list = mode === 'highlight' ? HIGHLIGHTS : mode === 'ink' || mode === 'freetext' ? INK_COLORS : [];
      const current = mode === 'highlight' ? highlightColor : inkColor;
      swatches.replaceChildren(...list.map(([color, name]) => {
        const sw = el('button', { type: 'button', class: 'swatch', title: name, 'aria-label': name, 'aria-pressed': String(color === current), onclick: () => { if (mode === 'highlight') highlightColor = color; else inkColor = color; applyParams(); paintSwatches(); } });
        sw.style.background = color;
        return sw;
      }));
      swatches.hidden = !list.length;
    }
    function applyParams() {
      if (!eventBus || !lib) return;
      const P = lib.AnnotationEditorParamsType;
      const send = (type, value) => { try { eventBus.dispatch('switchannotationeditorparams', { source: null, type, value }); } catch { /* editor not ready */ } };
      if (mode === 'ink') { send(P.INK_COLOR, inkColor); send(P.INK_THICKNESS, 2); }
      if (mode === 'freetext') { send(P.FREETEXT_COLOR, inkColor); send(P.FREETEXT_SIZE, 12); }
      if (mode === 'highlight') send(P.HIGHLIGHT_COLOR, highlightColor);
    }
    function setMode(value) {
      mode = value;
      modeButtons.forEach((node) => node.setAttribute('aria-pressed', String(node.dataset.pdfMode === value)));
      paintSwatches();
      if (!pdfViewer || !lib) return;
      const T = lib.AnnotationEditorType;
      try { pdfViewer.annotationEditorMode = { mode: { read: T.NONE, highlight: T.HIGHLIGHT, freetext: T.FREETEXT, ink: T.INK }[value] }; } catch { /* document not ready */ }
      window.setTimeout(applyParams, 60);
      status.textContent = { read: 'Lecture · cliquez dans un champ pour remplir un formulaire.', highlight: 'Surligner : sélectionnez le texte à marquer.', freetext: 'Texte : cliquez où ajouter une note, puis écrivez.', ink: 'Dessin : tracez à la souris, au doigt ou au stylet. Utile pour signer.' }[value];
    }
    paintSwatches();
    if (bridge.isDemo()) { stage.replaceChildren(kit.notice('Aperçu fictif : aucun PDF réel n’est chargé.')); status.textContent = ''; return; }
    let bytes;
    try {
      original = await kit.cachedBlob(doc);
      if (!alive()) return;
      bytes = new Uint8Array(await original.arrayBuffer());
      if (new TextDecoder('latin1').decode(bytes.subarray(0, 1024)).indexOf('%PDF-') < 0) { stage.replaceChildren(kit.notice('Ce fichier ne commence pas comme un PDF. Téléchargez-le pour le contrôler.')); status.textContent = ''; return; }
    } catch (error) { if (alive()) { stage.replaceChildren(kit.notice(error.message || 'Le PDF n’a pas pu être téléchargé.')); status.textContent = ''; } return; }
    try {
      const loaded = await loadPdfjs();
      if (!alive()) return;
      lib = loaded.lib;
      const V = loaded.viewer;
      eventBus = new V.EventBus();
      const linkService = new V.PDFLinkService({ eventBus });
      const findController = new V.PDFFindController({ eventBus, linkService });
      pdfViewer = new V.PDFViewer({
        container: scroller, eventBus, linkService, findController,
        annotationMode: lib.AnnotationMode.ENABLE_FORMS, annotationEditorMode: lib.AnnotationEditorType.NONE,
        annotationEditorHighlightColors: HIGHLIGHTS.map(([color, name]) => `${name.toLowerCase()}=${color}`).join(','),
        enableHighlightFloatingButton: false, imageResourcesPath: `${PDFJS}images/`,
      });
      linkService.setViewer(pdfViewer);
      eventBus.on('pagesinit', () => { pdfViewer.currentScaleValue = narrowScreen() ? 'page-width' : 'auto'; if (annotate) setMode('highlight'); });
      eventBus.on('pagechanging', ({ pageNumber }) => { pageLabel.textContent = `${pageNumber} / ${pdfViewer.pagesCount}`; });
      eventBus.on('updatefindmatchescount', ({ matchesCount }) => { if (find.value.trim()) status.textContent = matchesCount?.total ? `${matchesCount.current} sur ${matchesCount.total} résultat${matchesCount.total > 1 ? 's' : ''}` : 'Aucun résultat.'; });
      eventBus.on('updatefindcontrolstate', ({ state, matchesCount }) => { if (state === 1 && find.value.trim() && !matchesCount?.total) status.textContent = 'Aucun résultat.'; });
      const search = (again = false, previous = false) => {
        const query = find.value.trim();
        if (!query) return;
        eventBus.dispatch('find', { source: null, type: again ? 'again' : '', query, caseSensitive: false, entireWord: false, highlightAll: true, findPrevious: previous, matchDiacritics: false });
      };
      find.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); search(true, event.shiftKey); } });
      find.addEventListener('input', () => search(false));
      loadingTask = lib.getDocument({ data: bytes, isEvalSupported: false, enableXfa: false, useWasm: false, standardFontDataUrl: `${PDFJS}standard_fonts/` });
      pdfDocument = await loadingTask.promise;
      if (!alive()) { void loadingTask.destroy(); return; }
      pdfDocument.annotationStorage.onSetModified = () => { modified = true; refresh(); };
      pdfDocument.annotationStorage.onResetModified = () => { modified = false; refresh(); };
      pdfViewer.setDocument(pdfDocument);
      linkService.setDocument(pdfDocument, null);
      pageLabel.textContent = `1 / ${pdfDocument.numPages}`;
      let hasForm = false;
      try { hasForm = Boolean(await pdfDocument.getFieldObjects()); } catch { /* no form */ }
      if (alive() && mode === 'read') status.textContent = `${pdfDocument.numPages} page${pdfDocument.numPages > 1 ? 's' : ''}${hasForm ? ' · formulaire à remplir : cliquez dans les champs' : ''} · choisissez un outil pour annoter.`;
    } catch (error) {
      if (!alive()) return;
      // Repli : l'aperçu intégré du navigateur, comme avant.
      const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
      stage.replaceChildren(el('iframe', { src: `${url}#view=FitH`, title: `Aperçu de ${doc.name}` }));
      status.textContent = `Annotation indisponible dans ce navigateur (${error?.message || 'erreur de chargement'}). Aperçu simple affiché.`;
      toolbar.hidden = true;
      return;
    }
    const baseName = doc.name.replace(/\.pdf$/iu, '').replace(/\s+—\s+annoté$/u, '');
    async function annotatedBlob() { return new Blob([await pdfDocument.saveDocument()], { type: 'application/pdf' }); }
    downloadAnnotated.addEventListener('click', async () => {
      if (!pdfDocument || busy) return;
      busy = true; refresh();
      try { kit.downloadBlob(await annotatedBlob(), kit.safeName(`${baseName} — annoté`, 'pdf')); }
      catch (error) { bridge.notify(error.message || 'Le PDF annoté n’a pas pu être préparé.', true); }
      finally { busy = false; refresh(); }
    });
    saveButton.addEventListener('click', async () => {
      if (!pdfDocument || busy || !modified) return;
      busy = true; refresh();
      status.textContent = 'Enregistrement de la copie annotée dans le dossier…';
      try {
        const blob = await annotatedBlob();
        const created = await bridge.save(blob, {
          caseId, name: kit.safeName(`${baseName} — annoté`, 'pdf'), mimeType: 'application/pdf', sourceType: 'analyse', versionOf: savedId,
          sourceReference: `Copie annotée ou remplie dans le portail le ${kit.stampLabel()}, à partir de « ${doc.name} » (version ${doc.versionNumber || 1}). L’original reste inchangé au dossier.`,
        });
        savedId = created?.id || savedId;
        pdfDocument.annotationStorage.resetModified();
        modified = false;
        if (alive()) status.textContent = `Copie annotée enregistrée dans le dossier · ${kit.stampLabel()}. L’original reste inchangé.`;
        bridge.notify('La copie annotée est enregistrée dans le dossier. L’original reste inchangé.');
      } catch (error) { if (alive()) status.textContent = error.message; bridge.notify(error.message, true); }
      finally { busy = false; refresh(); }
    });
  }
  const narrowScreen = () => window.matchMedia?.('(max-width: 860px)').matches;

  // Classeur : grille, barre de formule, feuilles, formules recalculées, collage depuis Excel, enregistrement .xlsx au dossier.
  const SHOW_ROWS = 3000, SHOW_COLS = 100;
  async function openSheet(source = null) {
    const { el, button, icon, openDock } = kit;
    const bridge = kit.bridge();
    if (!bridge) return;
    const caseId = bridge.caseId();
    const sourceKind = source ? sheetKind(source) : null;
    let book = { sheets: [newSheet('Feuille 1')] }, s = 0, calc = createCalc(book);
    let ready = !source, dirty = false, busy = false;
    let savedId = source && sourceKind === 'xlsx' ? source.id : null, versionOf = source?.id || null;
    let sel = { r: 0, c: 0 }, anchor = null, editing = null;
    const undo = [], redo = [];
    const baseTitle = source ? source.name.replace(/\.(xlsx|xlsm|csv|txt|xls)$/iu, '') : 'Classeur sans titre';
    const titleInput = el('input', { class: 'doc-title', type: 'text', value: baseTitle, maxlength: '180', 'aria-label': 'Titre du classeur', oninput: () => { dirty = true; paintStatus(); } });
    const tool = (label, title, onclick, glyph = '') => button(label, { cls: glyph && !label ? 'tool' : 'tool tool-label', glyph, title, onclick });
    const boldButton = tool('', 'Gras (Ctrl+B)', () => toggleBold());
    boldButton.innerHTML = '<b>G</b>';
    const toolbar = el('div', { class: 'doc-toolbar sheet-toolbar', role: 'toolbar', 'aria-label': 'Outils du classeur' }, [
      titleInput, el('span', { class: 'sep' }), boldButton,
      tool('Σ Somme', 'Somme automatique', () => autoSum()),
      el('span', { class: 'sep' }), tool('+ Ligne', 'Insérer une ligne au-dessus', () => insert('row', 1)), tool('+ Colonne', 'Insérer une colonne à gauche', () => insert('col', 1)),
      tool('− Ligne', 'Supprimer la ligne', () => insert('row', -1)), tool('− Colonne', 'Supprimer la colonne', () => insert('col', -1)),
      el('span', { class: 'sep' }), tool('', 'Annuler (Ctrl+Z)', () => history(undo, redo), 'undo'), tool('', 'Rétablir (Ctrl+Y)', () => history(redo, undo), 'redo'),
    ]);
    const refLabel = el('span', { class: 'sheet-ref mono', 'aria-label': 'Cellule active', text: 'A1' });
    const formula = el('input', { class: 'sheet-formula', type: 'text', 'aria-label': 'Contenu de la cellule (commencez par = pour une formule)', placeholder: 'Valeur ou formule, ex. =SOMME(B2:B10)', autocomplete: 'off', spellcheck: 'false' });
    const formulaBar = el('div', { class: 'sheet-formulabar' }, [refLabel, el('span', { class: 'sheet-fx', text: 'fx' }), formula]);
    const grid = el('div', { class: 'sheet-grid', tabindex: '0', role: 'grid', 'aria-label': 'Cellules du classeur' });
    const tabs = el('div', { class: 'sheet-tabs', role: 'tablist', 'aria-label': 'Feuilles' });
    const status = el('div', { class: 'doc-status sheet-status', role: 'status', text: source ? 'Ouverture du classeur…' : 'Nouveau classeur · rien n’est enregistré tant que vous ne cliquez pas « Enregistrer ».' });
    const sheetTool = el('div', { class: 'sheet-tool' }, [toolbar, formulaBar, grid, tabs, status]);
    const saveButton = button(bridge.canSave() ? 'Enregistrer dans le dossier' : 'Enregistrement indisponible', { cls: 'button small', glyph: 'check', disabled: !ready || !bridge.canSave() });
    const exportButton = button('Télécharger .xlsx', { glyph: 'download', disabled: !ready });
    const csvButton = button('.csv', { glyph: 'download', title: 'Télécharger la feuille en CSV', disabled: !ready });
    const opened = openDock({
      title: source ? `Modifier — ${source.name}` : 'Nouveau classeur', kind: 'sheet', body: sheetTool, defaultMode: 'full', label: 'le classeur',
      foot: [el('small', { text: bridge.isDemo() ? 'Aperçu : rien n’est envoyé au serveur.' : 'Enregistré au format Excel (.xlsx). La version précédente reste au dossier. Couleurs, graphiques et cellules fusionnées ne sont pas repris.' }), csvButton, exportButton, saveButton],
      guard: () => !dirty || window.confirm('Fermer sans enregistrer les modifications ?'),
    });
    if (!opened) return;
    const alive = () => kit.isOpen(opened);
    const sheet = () => book.sheets[s];
    const cellAt = (r, c) => sheet().cells.get(`${r}:${c}`);
    const shownRows = () => Math.min(SHOW_ROWS, Math.max(sheet().maxR + 30, 60));
    const shownCols = () => Math.min(SHOW_COLS, Math.max(sheet().maxC + 4, narrowScreen() ? 6 : 12));
    const valueAt = (r, c) => { const cell = cellAt(r, c); return cell ? (cell.f !== undefined ? calc.value(s, r, c) : cell.v) : null; };
    const range = () => {
      const a = anchor || sel;
      return { r1: Math.min(a.r, sel.r), c1: Math.min(a.c, sel.c), r2: Math.max(a.r, sel.r), c2: Math.max(a.c, sel.c) };
    };
    function render() {
      const rows = shownRows(), cols = shownCols(), esc = bridge.esc;
      let html = `<table class="sheet-table"><colgroup><col class="sheet-rowhead-col">${Array.from({ length: cols }, () => '<col>').join('')}</colgroup><thead><tr><th class="sheet-corner" scope="col"></th>`;
      for (let c = 0; c < cols; c += 1) html += `<th scope="col" data-col="${c}">${colName(c)}</th>`;
      html += '</tr></thead><tbody>';
      for (let r = 0; r < rows; r += 1) {
        html += `<tr><th scope="row" data-row="${r}">${r + 1}</th>`;
        for (let c = 0; c < cols; c += 1) {
          const cell = cellAt(r, c);
          const value = cell ? (cell.f !== undefined ? calc.value(s, r, c) : cell.v) : null;
          const cls = [typeof value === 'number' ? 'num' : '', cell?.b ? 'b' : '', isErr(value) ? 'err' : ''].filter(Boolean).join(' ');
          html += `<td data-r="${r}" data-c="${c}"${cls ? ` class="${cls}"` : ''}>${esc(displayValue(value, cell?.fmt))}</td>`;
        }
        html += '</tr>';
      }
      grid.innerHTML = `${html}</tbody></table>`;
      const colsEls = grid.querySelectorAll('colgroup col');
      for (let c = 0; c < cols; c += 1) { const w = sheet().widths.get(c); colsEls[c + 1].style.width = `${Math.round(Math.min(60, Math.max(6, w || 12)) * 7.5 + 10)}px`; }
      paintTabs(); paintSelection();
    }
    function paintCell(r, c) {
      const td = grid.querySelector(`td[data-r="${r}"][data-c="${c}"]`);
      if (!td || td === editing?.td) return;
      const cell = cellAt(r, c), value = valueAt(r, c);
      td.textContent = displayValue(value, cell?.fmt);
      td.classList.toggle('num', typeof value === 'number');
      td.classList.toggle('b', Boolean(cell?.b));
      td.classList.toggle('err', isErr(value));
    }
    function repaintValues() {
      calc.reset();
      const rows = shownRows(), cols = shownCols();
      if (grid.querySelectorAll('tbody tr').length !== rows || grid.querySelectorAll('thead th').length !== cols + 1) { render(); return; }
      for (const key of sheet().cells.keys()) { const [r, c] = key.split(':').map(Number); if (r < rows && c < cols) paintCell(r, c); }
      grid.querySelectorAll('td.num, td.err, td.b').forEach((td) => { if (!sheet().cells.has(`${td.dataset.r}:${td.dataset.c}`)) paintCell(Number(td.dataset.r), Number(td.dataset.c)); });
    }
    function paintSelection() {
      grid.querySelectorAll('.sel, .in-range, .head-on').forEach((node) => node.classList.remove('sel', 'in-range', 'head-on'));
      const { r1, c1, r2, c2 } = range();
      if (r1 !== r2 || c1 !== c2) for (let r = r1; r <= Math.min(r2, r1 + 400); r += 1) for (let c = c1; c <= Math.min(c2, c1 + 100); c += 1) grid.querySelector(`td[data-r="${r}"][data-c="${c}"]`)?.classList.add('in-range');
      const td = grid.querySelector(`td[data-r="${sel.r}"][data-c="${sel.c}"]`);
      td?.classList.add('sel');
      grid.querySelector(`thead th[data-col="${sel.c}"]`)?.classList.add('head-on');
      grid.querySelector(`tbody th[data-row="${sel.r}"]`)?.classList.add('head-on');
      td?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
      refLabel.textContent = r1 === r2 && c1 === c2 ? a1(sel.r, sel.c) : `${a1(r1, c1)}:${a1(r2, c2)}`;
      if (document.activeElement !== formula) formula.value = editText(cellAt(sel.r, sel.c));
      boldButton.setAttribute('aria-pressed', String(Boolean(cellAt(sel.r, sel.c)?.b)));
      paintStatus();
    }
    function paintStatus() {
      if (status.dataset.locked) return;
      const { r1, c1, r2, c2 } = range();
      let note = '';
      if (r1 !== r2 || c1 !== c2) {
        let sum = 0, count = 0;
        for (let r = r1; r <= Math.min(r2, sheet().maxR); r += 1) for (let c = c1; c <= Math.min(c2, sheet().maxC); c += 1) { const v = valueAt(r, c); if (typeof v === 'number') { sum += v; count += 1; } }
        if (count) note = `Somme : ${displayValue(sum)} · Moyenne : ${displayValue(sum / count)} · Nombres : ${count}`;
      }
      const limited = sheet().maxR >= SHOW_ROWS || sheet().maxC >= SHOW_COLS ? ` · affichage limité à ${SHOW_ROWS} lignes et ${SHOW_COLS} colonnes, tout est conservé` : '';
      status.textContent = `${note || `Feuille « ${sheet().name} »`}${limited}${dirty ? ' · modifications non enregistrées' : savedId ? ' · enregistré dans le dossier' : ''}`;
    }
    function paintTabs() {
      tabs.replaceChildren(...book.sheets.map((item, index) => el('button', {
        type: 'button', class: 'sheet-tab', role: 'tab', 'aria-selected': String(index === s), text: item.name, title: 'Double-cliquez pour renommer',
        onclick: () => { if (index !== s) { commitEdit(); s = index; sel = { r: 0, c: 0 }; anchor = null; render(); } },
        ondblclick: () => renameSheet(index),
      })), el('button', { type: 'button', class: 'sheet-tab add', title: 'Nouvelle feuille', 'aria-label': 'Nouvelle feuille', text: '+', disabled: !ready, onclick: () => addSheet() }));
    }
    function snapshot(label) { undo.push({ label, s, sheets: book.sheets.map(cloneSheet) }); if (undo.length > 80) undo.shift(); redo.length = 0; }
    function history(from, to) {
      if (!ready || !from.length) return;
      commitEdit(false);
      const step = from.pop();
      to.push({ label: step.label, s, sheets: book.sheets.map(cloneSheet) });
      book.sheets = step.sheets; s = Math.min(step.s, book.sheets.length - 1);
      calc = createCalc(book); dirty = true; render();
    }
    function changed() { dirty = true; repaintValues(); paintSelection(); }
    function writeCell(r, c, text) {
      const before = cellAt(r, c), parsed = parseInput(text);
      if (!parsed && !before) return;
      const next = parsed ? { ...parsed } : null;
      if (next && before?.b) next.b = true;
      if (next && !next.fmt && before?.fmt && typeof next.v === 'number' && next.f === undefined) next.fmt = before.fmt;
      if (next && next.f !== undefined) { try { parse(next.f); next.f = normalizeFormula(next.f); } catch { /* shown as #NAME? */ } if (before?.fmt) next.fmt = before.fmt; }
      setCell(sheet(), r, c, next);
      if (!next) refreshBounds(sheet());
    }
    function startEdit(initial = null) {
      if (!ready || editing) return;
      const td = grid.querySelector(`td[data-r="${sel.r}"][data-c="${sel.c}"]`);
      if (!td) return;
      const input = el('input', { class: 'sheet-input', type: 'text', value: initial ?? editText(cellAt(sel.r, sel.c)), 'aria-label': `Cellule ${a1(sel.r, sel.c)}`, autocomplete: 'off', spellcheck: 'false' });
      editing = { td, input, r: sel.r, c: sel.c };
      td.textContent = ''; td.classList.add('editing'); td.append(input);
      input.focus();
      const end = input.value.length; input.setSelectionRange?.(end, end);
      input.addEventListener('input', () => { formula.value = input.value; });
      input.addEventListener('keydown', (event) => {
        event.stopPropagation();
        if (event.key === 'Enter') { event.preventDefault(); commitEdit(); move(event.shiftKey ? -1 : 1, 0); }
        else if (event.key === 'Tab') { event.preventDefault(); commitEdit(); move(0, event.shiftKey ? -1 : 1); }
        else if (event.key === 'Escape') { event.preventDefault(); cancelEdit(); }
      });
      input.addEventListener('blur', () => { if (editing?.input === input) commitEdit(false); });
    }
    function commitEdit(refocus = true) {
      if (!editing) return;
      const { input, r, c, td } = editing;
      editing = null;
      td.classList.remove('editing');
      if (input.value !== editText(cellAt(r, c))) { snapshot('saisie'); writeCell(r, c, input.value); changed(); } else paintCell(r, c);
      if (td.contains(input)) input.remove();
      paintCell(r, c);
      if (refocus && alive()) grid.focus({ preventScroll: true });
    }
    function cancelEdit() {
      if (!editing) return;
      const { r, c, td, input } = editing;
      editing = null; td.classList.remove('editing'); input.remove(); paintCell(r, c); paintSelection();
      grid.focus({ preventScroll: true });
    }
    function move(dr, dc, extend = false) {
      if (extend) { if (!anchor) anchor = { ...sel }; } else anchor = null;
      sel = { r: Math.max(0, Math.min(shownRows() - 1, sel.r + dr)), c: Math.max(0, Math.min(shownCols() - 1, sel.c + dc)) };
      paintSelection();
    }
    function clearRange() {
      const { r1, c1, r2, c2 } = range();
      snapshot('effacement');
      for (let r = r1; r <= Math.min(r2, sheet().maxR); r += 1) for (let c = c1; c <= Math.min(c2, sheet().maxC); c += 1) {
        const cell = cellAt(r, c);
        if (cell) setCell(sheet(), r, c, cell.b ? { v: null, b: true } : null);
      }
      refreshBounds(sheet()); changed();
    }
    function toggleBold() {
      if (!ready) return;
      commitEdit(false);
      const { r1, c1, r2, c2 } = range(), on = !cellAt(sel.r, sel.c)?.b;
      snapshot('gras');
      for (let r = r1; r <= Math.min(r2, r1 + 5000); r += 1) for (let c = c1; c <= Math.min(c2, c1 + 200); c += 1) {
        const cell = cellAt(r, c);
        if (cell) { if (on) cell.b = true; else delete cell.b; if (!on && cell.v === null && cell.f === undefined) setCell(sheet(), r, c, null); }
        else if (on) setCell(sheet(), r, c, { v: null, b: true });
      }
      refreshBounds(sheet()); render(); dirty = true; paintStatus();
    }
    function autoSum() {
      if (!ready) return;
      commitEdit(false);
      const { r1, c1, r2, c2 } = range();
      snapshot('somme');
      if (r1 !== r2 || c1 !== c2) {
        // Plage choisie : une somme sous chaque colonne de la plage.
        for (let c = c1; c <= c2; c += 1) writeCell(r2 + 1, c, `=SUM(${a1(r1, c)}:${a1(r2, c)})`);
        sel = { r: r2 + 1, c: c1 }; anchor = null;
      } else {
        let top = sel.r - 1;
        while (top >= 0 && typeof valueAt(top, sel.c) === 'number') top -= 1;
        if (top < sel.r - 1) writeCell(sel.r, sel.c, `=SUM(${a1(top + 1, sel.c)}:${a1(sel.r - 1, sel.c)})`);
        else {
          let left = sel.c - 1;
          while (left >= 0 && typeof valueAt(sel.r, left) === 'number') left -= 1;
          writeCell(sel.r, sel.c, left < sel.c - 1 ? `=SUM(${a1(sel.r, left + 1)}:${a1(sel.r, sel.c - 1)})` : '=SUM()');
        }
      }
      changed();
    }
    function insert(axis, delta) {
      if (!ready) return;
      commitEdit(false);
      if (delta < 0 && !window.confirm(axis === 'row' ? `Supprimer la ligne ${sel.r + 1} ?` : `Supprimer la colonne ${colName(sel.c)} ?`)) return;
      snapshot(axis);
      shiftSheet(book, s, axis, axis === 'row' ? sel.r : sel.c, delta);
      calc = createCalc(book); dirty = true; render();
    }
    function addSheet() {
      if (!ready) return;
      commitEdit(false);
      snapshot('feuille');
      book.sheets.push(newSheet(uniqueSheetName(book, `Feuille ${book.sheets.length + 1}`)));
      s = book.sheets.length - 1; sel = { r: 0, c: 0 }; anchor = null; dirty = true; render();
    }
    function renameSheet(index) {
      if (!ready) return;
      const current = book.sheets[index].name;
      const typed = window.prompt('Nom de la feuille', current);
      if (typed === null || !typed.trim() || typed.trim() === current) return;
      snapshot('renommer');
      const others = { sheets: book.sheets.filter((_, i) => i !== index) };
      const name = uniqueSheetName(others, typed.trim());
      for (const item of book.sheets) for (const cell of item.cells.values()) {
        if (cell.f === undefined) continue;
        try {
          const tokens = tokenize(cell.f).filter((t) => (t.t === 'ref' || t.t === 'cols') && t.sheet && t.sheet.toLowerCase() === current.toLowerCase()).reverse();
          for (const t of tokens) { const text = cell.f.slice(t.start, t.end); cell.f = cell.f.slice(0, t.start) + quoteSheet(name) + text.slice(text.lastIndexOf('!')) + cell.f.slice(t.end); }
        } catch { /* left as typed */ }
      }
      book.sheets[index].name = name; dirty = true; render();
    }
    const cellFrom = (target) => target?.closest?.('td[data-r]');
    let lastTap = null;
    grid.addEventListener('mousedown', (event) => {
      const td = cellFrom(event.target);
      if (!td || td.classList.contains('editing')) return;
      if (editing) commitEdit(false);
      const r = Number(td.dataset.r), c = Number(td.dataset.c);
      if (event.shiftKey) { if (!anchor) anchor = { ...sel }; sel = { r, c }; }
      else { anchor = { r, c }; sel = { r, c }; }
      paintSelection();
      event.preventDefault();
      grid.focus({ preventScroll: true });
      const drag = (moveEvent) => { const over = cellFrom(document.elementFromPoint(moveEvent.clientX, moveEvent.clientY)); if (over && grid.contains(over)) { const next = { r: Number(over.dataset.r), c: Number(over.dataset.c) }; if (next.r !== sel.r || next.c !== sel.c) { sel = next; paintSelection(); } } };
      const stop = () => { document.removeEventListener('mousemove', drag); document.removeEventListener('mouseup', stop); if (anchor && anchor.r === sel.r && anchor.c === sel.c) anchor = null; };
      document.addEventListener('mousemove', drag); document.addEventListener('mouseup', stop);
    });
    grid.addEventListener('dblclick', (event) => { if (cellFrom(event.target)) startEdit(); });
    // Au doigt : un toucher choisit la cellule, un second toucher sur la même cellule la modifie.
    grid.addEventListener('touchend', (event) => {
      const td = cellFrom(event.target);
      if (!td || td.classList.contains('editing')) return;
      const r = Number(td.dataset.r), c = Number(td.dataset.c);
      if (lastTap && lastTap.r === r && lastTap.c === c && sel.r === r && sel.c === c) { event.preventDefault(); startEdit(); lastTap = null; return; }
      lastTap = { r, c };
    });
    grid.addEventListener('keydown', (event) => {
      if (editing || !ready) return;
      const key = event.key, ctrl = event.ctrlKey || event.metaKey;
      const arrows = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (arrows[key]) { event.preventDefault(); move(...arrows[key], event.shiftKey); return; }
      if (key === 'Enter') { event.preventDefault(); move(event.shiftKey ? -1 : 1, 0); return; }
      if (key === 'Tab') { event.preventDefault(); move(0, event.shiftKey ? -1 : 1); return; }
      if (key === 'F2') { event.preventDefault(); startEdit(); return; }
      if (key === 'Delete' || key === 'Backspace') { event.preventDefault(); clearRange(); return; }
      if (ctrl && key.toLowerCase() === 'b') { event.preventDefault(); toggleBold(); return; }
      if (ctrl && key.toLowerCase() === 'z') { event.preventDefault(); history(undo, redo); return; }
      if (ctrl && key.toLowerCase() === 'y') { event.preventDefault(); history(redo, undo); return; }
      if (!ctrl && !event.altKey && key.length === 1) { event.preventDefault(); startEdit(key); }
    });
    grid.addEventListener('copy', (event) => {
      if (editing) return;
      const { r1, c1, r2, c2 } = range(), lines = [];
      for (let r = r1; r <= Math.min(r2, r1 + 5000); r += 1) { const row = []; for (let c = c1; c <= c2; c += 1) { const cell = cellAt(r, c); row.push(cell?.f !== undefined ? displayValue(valueAt(r, c), cell.fmt) : editText(cell).replace(/^'/u, '')); } lines.push(row.join('\t')); }
      event.clipboardData?.setData('text/plain', lines.join('\n'));
      event.preventDefault();
    });
    grid.addEventListener('paste', (event) => {
      if (editing || !ready) return;
      const text = event.clipboardData?.getData('text/plain');
      if (!text) return;
      event.preventDefault();
      const rows = text.replace(/\r\n?/gu, '\n').replace(/\n$/u, '').split('\n').slice(0, 5000).map((line) => line.split('\t').slice(0, 200));
      snapshot('collage');
      rows.forEach((row, dr) => row.forEach((value, dc) => writeCell(sel.r + dr, sel.c + dc, value)));
      calc = createCalc(book); dirty = true; render();
    });
    formula.addEventListener('focus', () => { if (editing) commitEdit(false); formula.value = editText(cellAt(sel.r, sel.c)); });
    formula.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === 'Tab') {
        event.preventDefault();
        if (formula.value !== editText(cellAt(sel.r, sel.c))) { snapshot('saisie'); writeCell(sel.r, sel.c, formula.value); changed(); }
        if (event.key === 'Enter') move(1, 0); else move(0, 1);
        grid.focus({ preventScroll: true });
      } else if (event.key === 'Escape') { formula.value = editText(cellAt(sel.r, sel.c)); grid.focus({ preventScroll: true }); }
    });
    formula.addEventListener('change', () => { if (ready && formula.value !== editText(cellAt(sel.r, sel.c))) { snapshot('saisie'); writeCell(sel.r, sel.c, formula.value); changed(); } });
    const setReady = (value) => {
      ready = value;
      for (const control of [titleInput, formula, ...toolbar.querySelectorAll('button')]) control.disabled = !value;
      saveButton.disabled = !value || busy || !bridge.canSave(); exportButton.disabled = !value; csvButton.disabled = !value;
    };
    const build = () => { commitEdit(false); const title = titleInput.value.trim() || 'Classeur sans titre'; return { title, bytes: xlsxFromBook(book, kit.zipStore, { title }) }; };
    exportButton.addEventListener('click', () => { if (!ready) return; const { bytes, title } = build(); kit.downloadBlob(new Blob([bytes], { type: SHEET_MIME }), kit.safeName(title, 'xlsx')); });
    csvButton.addEventListener('click', () => { if (!ready) return; commitEdit(false); const title = titleInput.value.trim() || 'Classeur'; kit.downloadBlob(new Blob([toCsv(book, s)], { type: 'text/csv' }), kit.safeName(book.sheets.length > 1 ? `${title} — ${sheet().name}` : title, 'csv')); });
    saveButton.addEventListener('click', async () => {
      if (!ready || busy || !alive()) return;
      const { bytes, title } = build();
      if (!book.sheets.some((item) => item.cells.size)) { bridge.notify('Le classeur est vide.', true); return; }
      busy = true; setReady(false); status.dataset.locked = '1'; status.textContent = 'Enregistrement dans le dossier…';
      try {
        const created = await bridge.save(new Blob([bytes], { type: SHEET_MIME }), {
          caseId, name: kit.safeName(title, 'xlsx'), mimeType: SHEET_MIME, sourceType: 'analyse', extractedText: bookText(book), versionOf,
          sourceReference: versionOf ? `Nouvelle version modifiée dans le classeur du portail le ${kit.stampLabel()}. La version précédente reste au dossier.` : `Classeur créé dans le portail le ${kit.stampLabel()}.`,
        });
        dirty = false; savedId = created?.id || savedId; versionOf = savedId;
        delete status.dataset.locked;
        if (alive()) status.textContent = `Enregistré dans le dossier · version ${created?.versionNumber || 1} · ${kit.stampLabel()}`;
        bridge.notify('Le classeur est enregistré dans le dossier.');
      } catch (error) { delete status.dataset.locked; if (alive()) status.textContent = error.message; bridge.notify(error.message, true); }
      finally { busy = false; if (alive()) setReady(true); }
    });
    if (source) {
      setReady(false); status.dataset.locked = '1';
      try {
        if (bridge.isDemo()) book = bookFromRows(String(source.extractedText || '').split('\n').map((line) => [line]));
        else {
          const blob = await kit.cachedBlob(source);
          if (!alive()) return;
          const bytes = new Uint8Array(await blob.arrayBuffer());
          const kind = sheetKind(source, bytes);
          if (kind === 'legacy') throw new Error('Ancien format Excel 97-2003 (.xls) : il ne s’ouvre pas dans le navigateur. Téléchargez-le, puis enregistrez-le en .xlsx dans Excel ou LibreOffice et versez cette copie.');
          if (kind === 'xlsx') book = await readXlsx(bytes, kit.unzip);
          else { if (bytes.length > 8 * 1024 * 1024) throw new Error('Fichier CSV trop volumineux pour le navigateur : téléchargez-le.'); book = bookFromRows(parseCsv(new TextDecoder().decode(bytes)), 'Feuille 1'); }
        }
        if (!alive()) return;
        calc = createCalc(book); s = 0;
        delete status.dataset.locked; setReady(true); render();
      } catch (error) {
        if (!alive()) return;
        grid.replaceChildren(kit.notice(error.message || 'Le classeur n’a pas pu être ouvert.'));
        delete status.dataset.locked; status.textContent = ''; setReady(false); tabs.replaceChildren();
        return;
      }
    } else { setReady(true); render(); }
    if (alive() && ready) grid.focus({ preventScroll: true });
  }
  function sheetKind(doc, bytes = null) {
    const type = doc?.mimeType || '';
    if (bytes) {
      if (bytes[0] === 0x50 && bytes[1] === 0x4b) return 'xlsx';
      if (bytes[0] === 0xd0 && bytes[1] === 0xcf && bytes[2] === 0x11 && bytes[3] === 0xe0) return 'legacy';
      return 'csv';
    }
    if (type === SHEET_MIME) return 'xlsx';
    if (type === 'application/vnd.ms-excel') return /\.csv$/iu.test(doc?.name || '') ? 'csv' : 'legacy';
    return 'csv';
  }

  function init(tools) { kit = tools; }
  const api = { init, openPdf, openSheet, sheetKind, core };
  if (typeof window !== 'undefined') window.BAOffice = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else if (typeof globalThis !== 'undefined' && !hasDom) globalThis.BAOffice = api;
})();
