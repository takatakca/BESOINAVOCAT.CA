// Builds the deployable besoinavocat.ca from www/site, the exact copy of the WordPress site (tools/mirror-wordpress.mjs).
//   node www/build.mjs           BA_REQUEST_URL overrides the request page (default: portal /demande)
//                                BA_STYLE=wordpress (default, D-031) keeps the WordPress colours, logo and cookie banner;
//                                BA_STYLE=legal applies the D-026 legal colours and the French cookie labels.
//   With the default style the copy is exact (D-032): no button destination is added or changed, no head tag, heading level or
//   language is changed, forms look and behave as on WordPress (no notice), and the sitemaps, robots.txt and feeds are WordPress's own.
// The owner's design and every word stay as built on WordPress. Only these changes are made:
//  - with BA_STYLE=legal only: colours move to legal tones (palette.mjs), and the recoloured logo and icon come from overrides/;
//  - links to the site work on any host (canonical and sharing tags keep the real address);
//  - the call to action reads "Préparer mon dossier" (D-035) and, with BA_STYLE=legal, leads to the portal request page with the page's law domain preselected;
//    buttons that had no destination on WordPress get one;
//  - WordPress-only parts that cannot work without WordPress are bridged (forms, login, cookie consent) or removed (REST, feeds);
//  - with BA_STYLE=legal only: the cookie banner's own labels are in French (consent.mjs);
//  - search metadata is added in <head> (seo.mjs).
import { cpSync, existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { frenchConsent } from './consent.mjs';
import { withSearchMetadata } from './seo.mjs';
import { createHash } from 'node:crypto';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { keepReadable as legalReadable, recolour as legalRecolour } from './palette.mjs';

const STYLE = process.env.BA_STYLE === 'legal' ? 'legal' : 'wordpress';
const LEGAL = STYLE === 'legal';
// D-032: with the WordPress style the copy changes nothing a visitor or a crawler can see; only what cannot work without WordPress is bridged.
const EXACT = !LEGAL;
// WordPress style: colours, logo and cookie labels stay exactly as served by WordPress.
const recolour = LEGAL ? legalRecolour : (text) => text;
const keepReadable = LEGAL ? legalReadable : (text) => text;
const consentLabels = LEGAL ? frenchConsent : (html) => html;

const ROOT = fileURLToPath(new URL('./', import.meta.url));
const SITE = join(ROOT, 'site'), DIST = join(ROOT, 'dist'), OVERRIDES = join(ROOT, 'overrides');
// The recoloured logo and icon (overrides/wp-content/) and the palette fixes belong to the legal style only.
const LEGAL_ONLY = (path) => path.startsWith('/wp-content/') || path === '/assets/palette-fixes.css';
const overridden = (path) => existsSync(join(OVERRIDES, path)) && (LEGAL || !LEGAL_ONLY(path));
const ORIGIN = 'https://besoinavocat.ca';
const REQUEST_URL = process.env.BA_REQUEST_URL || 'https://portail.besoinavocat.ca/demande';
const PORTAL = new URL('/', REQUEST_URL).href;
const PHONE = 'tel:+15148252825';
// Footer domain groups of the WordPress site -> domain identifiers of the portal request page.
const DOMAIN_IDS = { 'Criminel et pénal': 'criminal', 'Affaires': 'business', 'Famille et jeunesse': 'family', 'Immigration et citoyenneté': 'immigration',
  'Immobilier': 'civil', 'Travail': 'employment', 'Succession': 'civil', 'Responsabilité civile': 'civil', 'Civil (général)': 'civil', 'Logement': 'housing', 'Autres': 'other' };

const manifest = JSON.parse(readFileSync(join(SITE, 'manifest.json'), 'utf8'));
const decode = (text) => text.replace(/&#0?38;|&amp;/g, '&').replace(/&#8217;/g, '’').replace(/&#8211;/g, '–').replace(/&nbsp;/g, ' ');
const plain = (html) => decode(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const report = { pages: 0, css: 0, buttons: [] };

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const file = join(dir, name);
    if (statSync(file).isDirectory()) walk(file, out); else out.push(file);
  }
  return out;
}

// Domain of each page, from the footer of the home page: a heading, then the links of that group.
function domainsOf(home) {
  const start = home.indexOf('data-elementor-type="footer"');
  const footer = start < 0 ? '' : home.slice(start);
  const byPath = new Map();
  let group = null;
  for (const m of footer.matchAll(/elementor-heading-title[^>]*>([^<]+)<|<a\b[^>]*href="([^"]+)"/g)) {
    if (m[1]) { group = decode(m[1]).trim(); continue; }
    if (!group || !DOMAIN_IDS[group]) continue;
    const path = m[2].replace(/^https?:\/\/(www\.)?besoinavocat\.ca/, '').replace(/([^/])$/, '$1/');
    if (!byPath.has(path)) byPath.set(path, DOMAIN_IDS[group]);
  }
  return byPath;
}

function requestHref(domainId) {
  const url = new URL(REQUEST_URL);
  if (domainId) url.searchParams.set('domaine', domainId);
  return url.href;
}

// Same-site addresses become root-relative so the copy works on any host; plain and JSON-escaped forms.
function relativeLinks(html) {
  const kept = [];
  const protect = (m) => { kept.push(m); return `\u0000${kept.length - 1}\u0000`; };
  html = html.replace(/<link[^>]+rel=["']canonical["'][^>]*>|<meta[^>]+(?:property|name)=["'](?:og|twitter):[^>]*>|<script[^>]+application\/ld\+json[^>]*>[\s\S]*?<\/script>/gi, protect);
  html = html.replace(/(?:https?:)?(\\?\/)\1(?:www\.)?besoinavocat\.ca(\\?\/)/g, '$2')
    .replace(/(?:https?:)?(\\?\/)\1(?:www\.)?besoinavocat\.ca(?![\w.-])/g, '$1');
  return html.replace(/\u0000(\d+)\u0000/g, (m, i) => kept[Number(i)]);
}

// Google Fonts and their files are served from the copy (vendor/), so no page calls a third party.
const fonts = new Map(manifest.assets.filter((a) => a.url.startsWith('https://fonts.googleapis.com/')).map((a) => [a.url, a.path]));
function localFonts(html) {
  return html
    .replace(/(href=["'])(https:\/\/fonts\.googleapis\.com\/[^"']+)(["'])/g, (m, a, url, b) => (fonts.has(decode(url)) ? `${a}${fonts.get(decode(url))}${b}` : m))
    .replace(/<link[^>]+rel=["'](?:dns-prefetch|preconnect)["'][^>]+(?:fonts\.googleapis\.com|fonts\.gstatic\.com)[^>]*>\s*/g, '');
}

// WordPress endpoints that do not exist in the copy: REST discovery, XML-RPC, oEmbed, feeds, short links.
function withoutWordPressEndpoints(html) {
  return html.replace(/<link[^>]+(?:rel=["'](?:https:\/\/api\.w\.org\/|EditURI|shortlink|pingback)["']|type=["']application\/(?:json|json\+oembed|rss\+xml)["']|type=["']text\/xml\+oembed["'])[^>]*>\s*/gi, '');
}

// Buttons: words unchanged, destinations made to work.
function wireButtons(html, domainId, page) {
  return html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/g, (m, attrs, inner) => {
    const label = plain(inner).toLowerCase();
    const href = (attrs.match(/\shref=["']([^"']*)["']/) || [])[1];
    const target = (url) => (href === undefined ? `<a${attrs} href="${url}">${inner}</a>` : `<a${attrs.replace(/\shref=["'][^"']*["']/, ` href="${url}"`)}>${inner}</a>`);
    if (/^(trouver mon avocat|find my lawyer)$/.test(label) && [undefined, '', '#', '/demande', '/demande/'].includes(href)) return target(requestHref(domainId));
    if (href !== undefined && href !== '' && href !== '#') return m;
    if (!/elementor-button/.test(attrs)) return m;
    if (/^(parler à un avocat|obtenir des offres)/.test(label)) return target(PHONE);
    if (/^contacte-nous$/.test(label)) return target(new URL('/demande?role=professional', PORTAL).href);
    report.buttons.push(`${page} « ${plain(inner)} »`);
    return m;
  });
}

// Owner's instruction of 13 November 2026 (D-035): the pink call to action no longer says « find a lawyer » but
// « prepare my file » (the file is prepared on the platform, then a lawyer in the field accepts it). Only these labels
// change, in both styles; destinations, colours and every other word stay as on WordPress (D-032).
const CTA_LABELS = [['TROUVER MON AVOCAT', 'PRÉPARER MON DOSSIER'], ['Trouver mon avocat', 'Préparer mon dossier'], ['Trouver un avocat', 'Préparer mon dossier'], ['FIND MY LAWYER', 'PREPARE MY FILE'], ['Find my lawyer', 'Prepare my file']];
function repositionCta(html) {
  return html.replace(/(<(?:a|span|button)\b[^>]*>)(\s*)([^<]*?)(\s*)(<\/(?:a|span|button)>)/g, (m, open, before, text, after, close) => {
    const pair = CTA_LABELS.find(([from]) => from === text.trim());
    return pair ? `${open}${before}${pair[1]}${after}${close}` : m;
  });
}

// Owner's instruction of 30 November 2026 (D-056): the site's request and dashboard links open the portal, where the
// guided request leads to signup and every answer becomes the person's first file. Only the destination changes; words,
// layout and colours stay as on WordPress. A page of a domain of law opens the request with that domain already chosen.
function toPortal(html, domainId) {
  return html
    .replace(/(\shref=["'])\/demande\/?(["'])/g, (m, before, after) => before + requestHref(domainId) + after)
    .replace(/(\shref=["'])\/tableau-de-bord\/?(["'])/g, (m, before, after) => before + new URL('/?signup=1', PORTAL).href + after);
}

// Approved migration repairs: keep the mirror unchanged and repair only known dead destinations in the build.
function repairKnownReferences(html, { loginLinks = true } = {}) {
  const images = {
    'https://jurigo.ca/images/regroupement-familial-quebec/document-parrainage-familial?': '/wp-content/uploads/2025/10/fonctionnement-demande-parrainage-canada.webp',
    'https://jurigo.ca/images/regroupement-familial-quebec/restrictions-parrainage-familial?': '/wp-content/uploads/2025/10/regroupement-familial-canada.webp',
  };
  return html.replace(/(\ssrc=["'])([^"']+)(["'])/g, (m, before, url, after) => images[url] ? before + images[url] + after : m)
    .replace(/(\shref=["'])\/contact\/?(["'])/g, (m, before, after) => before + new URL('/demande', PORTAL).href + after)
    .replace(/(\shref=["'])\/wp-login\.php\?action=(lostpassword|register)(["'])/g, (m, before, action, after) => (loginLinks ? before + (action === 'register' ? new URL('/demande', PORTAL).href : PORTAL) + after : m));
}

// D-034: there is no WordPress back end (no wp-login, no wp-admin). No page keeps a link, an address or a rule that names them.
// The cookie banner's save address becomes this site's own root, which has no handler: saving fails as on the live site.
function withoutAdminTraces(html) {
  return html
    .replace(/(?:https:\\?\/\\?\/besoinavocat\.ca)?\\?\/wp-admin\\?\/admin-ajax\.php/g, (m) => (m.includes('\\') ? '\\/' : '/'))
    .replace(/"\/wp-admin\/\*",/g, '')
    .replace(/(\saction=["'])(?:https:\/\/besoinavocat\.ca)?\/wp-login\.php(["'])/g, (m, before, after) => before + PORTAL + after);
}

// Colours of inline styles, style blocks and SVG attributes.
function recolourHtml(html) {
  return html
    .replace(/(<style\b[^>]*>)([\s\S]*?)(<\/style>)/gi, (m, a, css, b) => a + keepReadable(recolour(css)) + b)
    .replace(/(\sstyle=")([^"]*)(")/gi, (m, a, css, b) => a + recolour(css) + b)
    .replace(/(\s(?:fill|stroke|stop-color|color)=")([^"]*)(")/gi, (m, a, value, b) => a + recolour(value) + b)
    // Colour settings of scripts (the cookie banner reads its colours from its settings object).
    .replace(/("[a-z_]*color[a-z_]*"\s*:\s*")(#[0-9a-f]{3,8})(")/gi, (m, a, value, b) => a + recolour(value) + b);
}

// Readability fixes of the colour change, loaded after every other stylesheet.
const withPaletteFixes = (html) => (LEGAL ? html.replace(/<\/head>/i, '<link rel="stylesheet" href="/assets/palette-fixes.css">\n</head>') : html);

// Keep the historical form and labels, but make it inactive before scripts run: collecting fields here would lose them.
// MetForm builds its actual form from a script template, so lock its real outer wrapper, not that template.
function prepareLegacyForms(html) {
  let count = 0;
  return html.replace(/<(div|form)\b([^>]*)>/gi, (tag, element, attrs) => {
    const classes = (attrs.match(/\bclass\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    const id = (attrs.match(/\bid\s*=\s*["']([^"']*)["']/i) || [])[1] || '';
    const professional = element.toLowerCase() === 'div' && /(?:^|\s)mf-form-wrapper(?:\s|$)/.test(classes);
    const login = element.toLowerCase() === 'form' && (/(?:^|\s)(?:elementor-login|elementor-form)(?:\s|$)/.test(classes) || id === 'lostpasswordform');
    if (!professional && !login) return tag;
    const noticeId = `ba-migration-form-${++count}`;
    const destination = professional ? new URL('/demande?role=professional', PORTAL).href : PORTAL;
    const label = professional ? 'Préparer ma demande professionnelle dans le portail' : 'Accéder au portail';
    const notice = `<aside data-ba-migration-notice="true" id="${noticeId}" lang="fr"><p>Ce formulaire est conservé pour référence et ses champs sont inactifs. Ouvrez le portail pour saisir vos informations.</p><p><a class="elementor-button" href="${destination}">${label}</a></p></aside>`;
    return notice + `<${element}${attrs} inert aria-disabled="true" aria-describedby="${noticeId}" data-ba-legacy-form="true">`;
  });
}

// The defensive submit handler never transfers values from the archived forms.
// Exact copy (D-032): the forms look and read as on WordPress (no notice, fields usable); only the submission, which needs WordPress,
// goes to the portal without any value. The legal style keeps the inert forms with their notice.
function bridge(html) {
  if (!/metform|elementor-login|elementor-form|lostpasswordform/i.test(html)) return html;
  const mode = EXACT ? ' data-mode="exact"' : '';
  const tag = `<script src="/assets/static-bridge.js"${mode} data-professional="${new URL('/demande?role=professional', PORTAL).href}" data-portal="${PORTAL}" defer></script>`;
  return (EXACT ? html : prepareLegacyForms(html)).replace(/<\/body>/i, `${tag}\n</body>`);
}


// WordPress sent its styles and images with a one-year cache. Every file the copy changes gets a new address
// (?ba=<hash of its content>), so a browser that visited the WordPress site does not reuse the orange version.
const fresh = new Map();
const stamp = (path, content) => fresh.set(path, createHash('sha256').update(content).digest('hex').slice(0, 10));
const withFreshAddresses = (text) => text.replace(/(^|["'\s,(=])(\/(?!\/)[^"'\s,()?#]+)(\?[^"'\s,()#]*)?/g,
  (m, lead, path, query) => (fresh.has(path) ? `${lead}${path}${query ? `${query}&` : '?'}ba=${fresh.get(path)}` : m));

rmSync(DIST, { recursive: true, force: true });
cpSync(SITE, DIST, { recursive: true, filter: (src) => relative(SITE, src) !== 'manifest.json' });
if (existsSync(OVERRIDES)) cpSync(OVERRIDES, DIST, { recursive: true, filter: (src) => LEGAL || !LEGAL_ONLY('/' + relative(OVERRIDES, src).split(sep).join('/')) });
const domains = domainsOf(readFileSync(join(SITE, 'index.html'), 'utf8'));
// Web paths use / on every system (the build also runs on Windows).
const files = walk(DIST).map((file) => ({ file, path: '/' + relative(DIST, file).split(sep).join('/') }));
const changedFrom = (path, content) => { const source = join(SITE, path); return !existsSync(source) || !readFileSync(source).equals(Buffer.from(content)); };

// Images first (stylesheets point to them), then stylesheets, then pages.
for (const { file, path } of files) {
  if (overridden(path)) { stamp(path, readFileSync(file)); continue; }
  if (!/\.svg$/i.test(file) || path.startsWith('/vendor/')) continue;
  const svg = recolour(readFileSync(file, 'utf8'));
  writeFileSync(file, svg);
  if (changedFrom(path, svg)) stamp(path, svg);
}
for (const { file, path } of files) {
  if (!/\.css$/i.test(file) || overridden(path)) continue;
  const css = keepReadable(recolour(readFileSync(file, 'utf8'))).replace(/https:\/\/fonts\.gstatic\.com\//g, '/vendor/fonts.gstatic.com/').replace(/https?:\/\/(?:www\.)?besoinavocat\.ca\//g, '/');
  const out = withFreshAddresses(css);
  writeFileSync(file, out);
  if (changedFrom(path, out)) stamp(path, out);
  report.css++;
}
for (const { file, path } of files) {
  if (!/\.html$/i.test(file)) continue;
  const pagePath = path.replace(/index\.html$/, '');
  let html = readFileSync(file, 'utf8');
  html = localFonts(relativeLinks(html));
  // D-033: even in the exact copy, the two dead jurigo.ca images and the dead /contact/ link work (they are broken on WordPress too).
  html = EXACT ? repairKnownReferences(html) : repairKnownReferences(withoutWordPressEndpoints(html));
  html = withoutAdminTraces(html);
  html = toPortal(html, domains.get(pagePath));
  html = withPaletteFixes(bridge(recolourHtml(repositionCta(EXACT ? html : wireButtons(html, domains.get(pagePath), pagePath)))));
  html = consentLabels(html);
  if (!EXACT && pagePath.endsWith('/') && html.includes('rel="canonical"')) html = withSearchMetadata(html, pagePath);
  writeFileSync(file, withFreshAddresses(html));
  report.pages++;
}
const today = new Date().toISOString().slice(0, 10);
const pages = manifest.pages.filter((p) => p.status === 200).map((p) => p.path).sort();
if (EXACT) {
  // WordPress's own robots.txt, sitemaps and feeds, as served at besoinavocat.ca (parity/, refreshed by tools/mirror-parity.mjs).
  if (existsSync(join(ROOT, 'parity'))) cpSync(join(ROOT, 'parity'), DIST, { recursive: true });
} else {
  writeFileSync(join(DIST, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${pages.map((p) => `<url><loc>${ORIGIN}${p}</loc><lastmod>${today}</lastmod></url>`).join('\n')}\n</urlset>\n`);
  writeFileSync(join(DIST, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${ORIGIN}/sitemap.xml\n`);
}
const digest = createHash('sha256').update(JSON.stringify(manifest.pages.map((p) => p.sha256))).digest('hex').slice(0, 12);
console.log(JSON.stringify({ style: STYLE, pages: report.pages, stylesheets: report.css, filesWithNewAddress: fresh.size, mirroredAt: manifest.takenAt, mirrorDigest: digest, buttonsWithoutDestination: report.buttons, requestUrl: REQUEST_URL }));
