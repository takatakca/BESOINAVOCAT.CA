#!/usr/bin/env node
// Balayage QA du portail en session réelle (lot 38, 30 novembre 2026) : `node tools/qa-sweep.mjs [modes] [--out dossier]`.
// Démarre le serveur sur une base SQLite temporaire avec deux personnes nommées (une cliente, un avocat), un dossier
// garni (pièce demandée, échéances, échanges, temps, appel), puis parcourt les écrans dans Chromium (Playwright) et
// signale ce qui a été corrigé par les lots 25 à 37 pour que ça ne revienne pas :
//   identifiers  — identifiants techniques (sujets) visibles à l'écran au lieu des noms (1440 px, avocat et client);
//   phone        — défilement horizontal ou élément plus large que l'écran au format téléphone (390 × 844);
//   a11y         — boutons et liens sans nom accessible, champs sans étiquette, images sans alt, identifiants HTML en
//                  double, sauts de niveau de titre, plus d'un h1;
//   keyboard     — tabulation : focus sur un élément invisible, hors écran ou masqué, ou sans anneau de focus visible;
//   pages        — lot 83 : pages autonomes (/avocat, /avocats, /aide, /securite, /forfaits, textes publics), a11y, contraste
//                  sur toute la page, défilement horizontal, erreurs de console (bureau et téléphone); lot 85 : clavier;
//   contrast     — texte visible dont le contraste avec son fond est sous WCAG AA (4,5:1, ou 3:1 pour le grand texte),
//                  lot 40, fond calculé en remontant jusqu'au premier ancêtre opaque (bureau 1440 px);
//                  QA_CONTRAST_MIN=7 impose un autre seuil (AAA) pour voir ce qui s'en approche.
// Chaque balayage passe par l'avocat, la cliente et l'aperçu public (`?demo=1`, sans connexion), et signale toute erreur
// de console ou réponse 4xx/5xx rencontrée en chemin (une fois par personne).
// Sans mode, tout est balayé. Code de sortie 1 dès qu'un constat est fait. Aucune donnée réelle, aucun réseau sortant.
// Playwright et Chromium doivent être installés (ce sont les mêmes que `.github/workflows/browser-qa.yml`); le script
// cherche `playwright` depuis le dossier courant puis depuis $PLAYWRIGHT_ROOT.
import { mkdtemp, mkdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { once } from 'node:events';
import { createRequire } from 'node:module';
import { createApp } from '../server.mjs';

const args = process.argv.slice(2);
const outIndex = args.indexOf('--out');
const out = outIndex >= 0 ? args[outIndex + 1] : null;
const modes = args.filter((a, i) => !a.startsWith('--') && !(outIndex >= 0 && i === outIndex + 1));
const wanted = new Set(modes.length ? modes : ['identifiers', 'phone', 'a11y', 'keyboard', 'contrast', 'pages']);
const VIEWS = ['home', 'cases', 'timeline', 'documents', 'messages', 'communications', 'time', 'usage', 'live', 'journal', 'search', 'integrations', 'settings', 'equipe', 'clients'];
const USERS = { alice: { subject: 'alice', tenantId: 'tenant-a', product: 'besoinavocat', active: true }, lawyer: { subject: 'lawyer', tenantId: 'tenant-a', product: 'besoinavocat', active: true } };

function loadPlaywright() {
  for (const root of [process.cwd(), process.env.PLAYWRIGHT_ROOT, '/home/claude/'].filter(Boolean)) {
    try { return createRequire(path.join(root, 'noop.js'))('playwright'); } catch { /* next root */ }
  }
  throw new Error('playwright introuvable : npm i playwright, ou PLAYWRIGHT_ROOT=/dossier/qui/le/contient');
}

async function boot() {
  const dir = await mkdtemp(path.join(tmpdir(), 'ba-qa-sweep-'));
  const env = { ...process.env, BESOINAVOCAT_TEAM_MEMBERS: JSON.stringify(['tenant-a/lawyer']) };
  const app = createApp({ dbPath: path.join(dir, 'db.sqlite'), blobDir: path.join(dir, 'blobs'), authenticate: async t => USERS[t] ?? null, env });
  app.listen(0, '127.0.0.1'); await once(app, 'listening');
  const base = `http://127.0.0.1:${app.address().port}`;
  const req = (route, token, method = 'GET', body) => fetch(base + route, { method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json', 'X-Requested-With': 'XMLHttpRequest' } : {}) }, body: body ? JSON.stringify(body) : undefined }).then(r => r.json().catch(() => null));
  const created = await req('/api/cases', 'alice', 'POST', { title: 'Litige de bail (essai)', reference: 'ESSAI-24' });
  const id = created.case.id;
  await app.store.provisionMembership({ tenantId: 'tenant-a', caseId: id, subject: 'lawyer', role: 'lawyer' });
  const now = new Date().toISOString(); const db = app.store.db;
  await db.prepare('INSERT INTO client_accounts (subject, tenantId, email, name, active, createdAt, updatedAt) VALUES (?,?,?,?,1,?,?)').run('alice', 'tenant-a', 'alice@exemple.test', 'Jeanne Tremblay (essai)', now, now);
  await db.prepare("INSERT INTO lawyer_accounts (subject, tenantId, email, name, barNumber, firm, active, createdAt, updatedAt, source) VALUES (?,?,?,?,?,?,1,?,?,'signup')").run('lawyer', 'tenant-a', 'avocat@exemple.test', 'Me Paul Essai', '000000', 'Cabinet Essai', now, now);
  const plus = n => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);
  await req(`/api/cases/${id}/deadlines`, 'lawyer', 'POST', { title: 'Audience au fond', kind: 'audience', dueDate: plus(3), dueTime: '09:30', visibleToClient: true });
  await req(`/api/cases/${id}/deadlines`, 'lawyer', 'POST', { title: 'Note interne', kind: 'autre', dueDate: plus(1) });
  await req(`/api/cases/${id}/requests`, 'lawyer', 'POST', { title: 'Relevé bancaire', dueDate: plus(5) });
  await req(`/api/cases/${id}/messages`, 'lawyer', 'POST', { body: 'Bonjour, merci pour le bail. Pouvez-vous aussi fournir le relevé ?' });
  await req(`/api/cases/${id}/messages`, 'alice', 'POST', { body: 'Oui, je l’envoie demain.' });
  await req(`/api/cases/${id}/time`, 'lawyer', 'POST', { description: 'Lecture du bail', minutes: 30 });
  await db.prepare("INSERT INTO telephony_calls (id,tenantId,caseId,kind,callerSubject,calleeSubject,via,status,createdAt,durationSeconds) VALUES (?,?,?,'case_call',?,?,'app','completed',?,?)").run('qa-call', 'tenant-a', id, 'lawyer', 'alice', now, 125);
  return { app, base };
}

// Lot 83 : vérifications partagées par les vues du portail (racine #main-content) et les pages autonomes (racine body).
const A11Y_CHECK = root => {
        const name = e => (e.getAttribute('aria-label') || e.getAttribute('title') || e.textContent || '').trim() || (e.getAttribute('aria-labelledby') ? document.getElementById(e.getAttribute('aria-labelledby'))?.textContent?.trim() : '') || (e.querySelector('img[alt]')?.alt || '');
        const vis = e => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden' && e.getAttribute('aria-hidden') !== 'true';
        const o = { buttons: [], inputs: [], images: [], dupIds: [], headings: [], h1: document.querySelectorAll('h1').length };
        for (const e of document.querySelectorAll('button, a[href], [role="button"]')) if (vis(e) && !name(e)) o.buttons.push(`${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`);
        for (const e of document.querySelectorAll('input:not([type=hidden]), select, textarea')) if (vis(e) && !(e.id && document.querySelector(`label[for="${e.id}"]`)) && !e.closest('label') && !e.getAttribute('aria-label') && !e.getAttribute('aria-labelledby')) o.inputs.push(`${e.tagName.toLowerCase()}#${e.id}`);
        for (const e of document.querySelectorAll('img')) if (vis(e) && e.getAttribute('alt') === null) o.images.push(e.src.split('/').pop());
        const ids = {}; for (const e of document.querySelectorAll('[id]')) ids[e.id] = (ids[e.id] || 0) + 1; o.dupIds = Object.entries(ids).filter(([, n]) => n > 1).map(([k, n]) => `${k}×${n}`);
        let last = 0; for (const h of document.querySelectorAll(['h1', 'h2', 'h3', 'h4'].map(h => `${root} ${h}`).join(', '))) { const l = Number(h.tagName[1]); if (last && l > last + 1) o.headings.push(`${h.tagName} « ${h.textContent.trim().slice(0, 30)} » après h${last}`); last = l; }
        return o;
      };
const CONTRAST_CHECK = root => {
        const rgb = v => { const m = String(v).match(/rgba?\(([^)]+)\)/u); if (!m) return null; const [r, g, b, a = 1] = m[1].split(',').map(Number); return { r, g, b, a }; };
        const lum = ({ r, g, b }) => { const f = c => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
        const blend = (fg, bg) => ({ r: fg.r * fg.a + bg.r * (1 - fg.a), g: fg.g * fg.a + bg.g * (1 - fg.a), b: fg.b * fg.a + bg.b * (1 - fg.a), a: 1 });
        const background = el => { let bg = { r: 255, g: 255, b: 255, a: 1 }; const layers = []; for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c.a > 0) { layers.unshift(c); if (c.a >= 1) break; } } for (const l of layers) bg = blend(l, bg); return bg; };
        const ratio = (a, b) => { const [h, l] = [lum(a), lum(b)].sort((x, y) => y - x); return (h + 0.05) / (l + 0.05); };
        const out = []; const seen = new Set();
        const walker = document.createTreeWalker(document.querySelector(root) || document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const text = n.textContent.trim(); if (text.length < 2) continue;
          const e = n.parentElement; if (!e || e.closest('[aria-hidden="true"], [hidden], script, style, [disabled], .is-disabled, [aria-disabled="true"]')) continue;
          const cs = getComputedStyle(e); if (cs.visibility === 'hidden' || cs.opacity === '0' || !e.getClientRects().length) continue;
          const fg = rgb(cs.color); if (!fg) continue; const bg = background(e); const col = fg.a < 1 ? blend(fg, bg) : fg;
          const size = parseFloat(cs.fontSize); const bold = parseInt(cs.fontWeight, 10) >= 700; const large = size >= 24 || (size >= 18.66 && bold);
          const r = ratio(col, bg); const min = Number(window.__QA_MIN) || (large ? 3 : 4.5);
          const key = `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}`;
          if (r < min && !seen.has(key)) { seen.add(key); out.push(`${key} « ${text.slice(0, 24)} » ${r.toFixed(2)}:1 (${cs.color} sur rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)}))`); }
        }
        return out;
      };

const DESK = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const findings = [];
const note = (mode, who, view, what) => { findings.push(`${mode} ${who} ${view}: ${what}`); console.log(`✗ ${mode} ${who} ${view}: ${what}`); };

async function walk(browser, base, token, options, visit) {
  const page = await browser.newPage(options);
  const errors = [];
  // Sans jeton : l'aperçu public (`?demo=1`), celui que voit une personne avant de se connecter.
  if (token) await page.route('**/api/**', route => route.continue({ headers: { ...route.request().headers(), Authorization: `Bearer ${token}` } }));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
  page.on('pageerror', e => errors.push(`PAGEERROR ${String(e).slice(0, 160)}`));
  page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url().replace(base, '')}`); });
  await page.goto(token ? `${base}/` : `${base}/?demo=1`, { waitUntil: 'networkidle' }); await page.waitForTimeout(1500);
  for (const view of VIEWS) {
    await page.evaluate(v => (document.querySelector(`.primary-nav [data-view="${v}"]`) || document.querySelector(`[data-view="${v}"]`))?.click(), view);
    await page.waitForTimeout(1200);
    await visit(page, view);
  }
  await page.close();
  return [...new Set(errors)];
}

const { chromium } = loadPlaywright();
const { app, base } = await boot();
const browser = await chromium.launch();
if (out) await mkdir(out, { recursive: true });
for (const [token, who] of [['lawyer', 'avocat'], ['alice', 'client'], [null, 'aperçu']]) {
  const consoleSeen = new Set();
  const reportConsole = (mode, errors) => { for (const e of errors) if (!consoleSeen.has(e)) { consoleSeen.add(e); note(mode, who, 'console', e); } };
  if (wanted.has('identifiers') && token) {
    const errors = await walk(browser, base, token, DESK, async (page, view) => {
      const text = await page.evaluate(() => document.querySelector('#main-content')?.innerText || '');
      const raw = [...new Set(text.replace(/[\w.-]+@[\w.-]+/gu, '').match(/\b(?:alice|lawyer)\b/gu) || [])];
      if (raw.length) note('identifiers', who, view, `identifiant brut à l'écran : ${raw.join(', ')}`);
      if (out) await page.screenshot({ path: path.join(out, `${who}-${view}.png`), fullPage: true, animations: 'disabled' });
    });
    reportConsole('identifiers', errors);
  }
  if (wanted.has('phone')) {
    reportConsole('phone', await walk(browser, base, token, PHONE, async (page, view) => {
      const r = await page.evaluate(() => ({ hscroll: document.documentElement.scrollWidth - document.documentElement.clientWidth,
        wide: [...document.querySelectorAll('#main-content *')].filter(e => e.getBoundingClientRect().right > window.innerWidth + 1 && e.getClientRects().length && !e.closest('.table-wrap, .widget-rail, .case-pills, [data-scroll]')).slice(0, 4).map(e => `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}:${Math.round(e.getBoundingClientRect().right)}`) }));
      if (r.hscroll > 0) note('phone', who, view, `défilement horizontal de ${r.hscroll} px`);
      if (r.wide.length) note('phone', who, view, `plus large que l'écran : ${r.wide.join(' ')}`);
      if (out) await page.screenshot({ path: path.join(out, `${who}-${view}-phone.png`), fullPage: true, animations: 'disabled' });
    }));
  }
  if (wanted.has('a11y')) {
    reportConsole('a11y', await walk(browser, base, token, DESK, async (page, view) => {
      const a = await page.evaluate(A11Y_CHECK, '#main-content');
      for (const [k, v] of Object.entries(a)) {
        if (Array.isArray(v) && v.length) note('a11y', who, view, `${k} : ${[...new Set(v)].slice(0, 6).join(', ')}`);
        if (k === 'h1' && v !== 1) note('a11y', who, view, `${v} h1`);
      }
    }));
  }
  if (wanted.has('contrast')) {
    reportConsole('contrast', await walk(browser, base, token, DESK, async (page, view) => {
      if (process.env.QA_CONTRAST_MIN) await page.evaluate(m => { window.__QA_MIN = m; }, Number(process.env.QA_CONTRAST_MIN));
      const low = await page.evaluate(CONTRAST_CHECK, '#main-content');
      if (low.length) note('contrast', who, view, low.slice(0, 8).join(' | '));
    }));
  }
  if (wanted.has('keyboard')) {
    for (const [label, options] of [['bureau', DESK], ['téléphone', PHONE]]) {
      await walk(browser, base, token, options, async (page, view) => {
        if (!['home', 'cases', 'documents', 'messages', 'communications', 'live', 'settings'].includes(view)) return;
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        const seen = []; const bad = { invisible: [], horsEcran: [], sansAnneau: [] };
        for (let i = 0; i < 120; i++) {
          await page.keyboard.press('Tab'); await page.waitForTimeout(view === 'home' ? 350 : 30);
          const d = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e); const fv = e.matches(':focus-visible');
            return { key: `${e.tagName.toLowerCase()}#${e.id}.${String(e.className).split(' ')[0]}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 25)}]`, w: b.width, h: b.height, l: b.left, r: b.right, fv,
              ring: fv && ((cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' || Boolean(e.closest('.searchbox, .ws-filter'))), hidden: Boolean(e.closest('[aria-hidden="true"], [hidden]')) }; });
          if (!d) break; if (seen.includes(d.key) && seen.length > 3) break; seen.push(d.key);
          if (!d.w || !d.h) bad.invisible.push(d.key); else if (d.r <= 0 || d.l >= options.viewport.width || d.hidden) bad.horsEcran.push(d.key); else if (d.fv && !d.ring) bad.sansAnneau.push(d.key);
        }
        for (const [k, v] of Object.entries(bad)) if (v.length) note('keyboard', `${who} ${label}`, view, `${k} : ${[...new Set(v)].slice(0, 6).join(', ')}`);
      });
    }
  }
}
// Lot 83 : pages autonomes (espace avocat, répertoire, aide, sécurité, forfaits, textes publics) : a11y et contraste sur
// toute la page (en-têtes compris), au bureau et au téléphone, avec erreurs de console et réponses 4xx/5xx.
if (wanted.has('pages')) {
  const PAGES = ['/avocat', '/avocats', '/securite', '/aide', '/aide/zoom', '/forfaits', '/confidentialite', '/conditions', '/suppression-compte'];
  for (const [token, who] of [['lawyer', 'avocat'], ['alice', 'client']]) {
    for (const [label, options] of [['bureau', DESK], ['téléphone', PHONE]]) {
      for (const route of PAGES) {
        const page = await browser.newPage(options); const errors = [];
        await page.route('**/api/**', r => r.continue({ headers: { ...r.request().headers(), Authorization: `Bearer ${token}` } }));
        page.on('console', m => { if (m.type() === 'error') errors.push(m.text().slice(0, 160)); });
        page.on('pageerror', e => errors.push(`PAGEERROR ${String(e).slice(0, 160)}`));
        page.on('response', r => { if (r.status() >= 400) errors.push(`${r.status()} ${r.url().replace(base, '')}`); });
        await page.goto(base + route, { waitUntil: 'networkidle' }); await page.waitForTimeout(1000);
        const a = await page.evaluate(A11Y_CHECK, 'body');
        for (const [k, v] of Object.entries(a)) if (Array.isArray(v) && v.length && k !== 'headings') note('pages', `${who} ${label}`, route, `${k} : ${[...new Set(v)].slice(0, 6).join(', ')}`);
        const low = await page.evaluate(CONTRAST_CHECK, 'body');
        if (low.length) note('pages', `${who} ${label}`, route, `contraste : ${low.slice(0, 6).join(' | ')}`);
        const hscroll = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (hscroll > 0) note('pages', `${who} ${label}`, route, `défilement horizontal de ${hscroll} px`);
        // Clavier : chaque élément atteint par Tab est visible, à l'écran et porte un anneau de focus.
        await page.evaluate(() => { document.activeElement?.blur(); window.scrollTo(0, 0); });
        const seen = []; const bad = [];
        for (let i = 0; i < 60; i++) {
          await page.keyboard.press('Tab'); await page.waitForTimeout(20);
          const d = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const b = e.getBoundingClientRect(); const cs = getComputedStyle(e);
            return { key: `${e.tagName.toLowerCase()}.${String(e.className).split(' ')[0]}[${(e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 20)}]`, ok: b.width > 0 && b.height > 0 && b.right > 0 && b.left < window.innerWidth && !e.closest('[aria-hidden="true"], [hidden]'),
              ring: !e.matches(':focus-visible') || (cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) > 0) || cs.boxShadow !== 'none' }; });
          if (!d || (seen.includes(d.key) && seen.length > 3)) break; seen.push(d.key);
          if (!d.ok) bad.push(`invisible ${d.key}`); else if (!d.ring) bad.push(`sans anneau ${d.key}`);
        }
        if (bad.length) note('pages', `${who} ${label}`, route, `clavier : ${[...new Set(bad)].slice(0, 6).join(', ')}`);
        for (const e of new Set(errors)) note('pages', `${who} ${label}`, route, e);
        await page.close();
      }
    }
  }
}
await browser.close(); await app.close();
console.log(findings.length ? `${findings.length} constat(s).` : `Aucun constat (${[...wanted].join(', ')}).`);
process.exit(findings.length ? 1 : 0);
