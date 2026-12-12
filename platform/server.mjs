import { createServer } from 'node:http';
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, realpathSync, statSync } from 'node:fs';
import { dirname, extname, join, resolve, relative, isAbsolute } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createStore } from './lib/store.mjs';
import { loadBlobKey } from './lib/blob-crypto.mjs';
import { authenticateRequest, createIntrospection, identityConfiguration, validIdentity } from './lib/identity.mjs';
import { BROWSER_SESSION_COOKIE, createBrowserSessions, browserSessionConfiguration } from './lib/browser-session.mjs';
import { publicCatalog } from './lib/catalog.mjs';
import { createIntake, intakeConfiguration, reviewerDirectory } from './lib/intake.mjs';
import { apiKeyConfiguration, createApiKeys } from './lib/api-keys.mjs';
import { openApiDocument } from './lib/api-spec.mjs';
import { readiness, report } from './tools/deploy-readiness.mjs';
import { createCommunications, COMMUNICATION_PROVIDERS } from './lib/communications.mjs';
import { publicAddonCatalog } from './lib/addon-catalog.mjs';
import { createIntegrations, integrationConfiguration, readWebhookBody, WEBHOOK_PROVIDERS } from './lib/integrations.mjs';
import { createTelephony, telephonyConfiguration, teamMembers } from './lib/telephony.mjs';
import { createIceServers, createVideoRooms, iceConfiguration } from './lib/video-room.mjs';
import { createDocumentRequests } from './lib/document-requests.mjs';
import { createDeadlines } from './lib/deadlines.mjs';
import { createCallVerification } from './lib/call-verification.mjs';
import { createSupport } from './lib/support.mjs';
import { createCspReports, readReportBody } from './lib/csp-reports.mjs';
import { createPersonalExport, EXPORTS_PER_DAY } from './lib/personal-export.mjs';
import { createLoginDevices } from './lib/login-devices.mjs';
import { createSecurityActivity } from './lib/security-activity.mjs';
import { calendarFeedConfiguration, createCalendarFeed } from './lib/calendar-feed.mjs';
import { createSignatures } from './lib/signatures.mjs';
import { NOTICE_KINDS, caseAudience, createNotifications, notificationConfiguration } from './lib/notifications.mjs';
import { authEmailConfiguration, createAuthEmail } from './lib/auth-email.mjs';
import { sendSmtp } from './lib/smtp.mjs';
import { welcomeOfferConfiguration } from './lib/welcome-offer.mjs';
import { createWebPush } from './lib/web-push.mjs';
import { createCanlii } from './lib/canlii.mjs';
import { createClio } from './lib/clio.mjs';
import { createMembership, membershipConfiguration } from './lib/membership.mjs';
import { billingConfiguration, createBilling } from './lib/billing.mjs';
import { amazonConfiguration, createAmazonBilling } from './lib/billing-amazon.mjs';
import { createLawyerAccounts, lawyerAccountsConfiguration, sameName } from './lib/lawyer-accounts.mjs';
import { createFirmsDirectory, firmsDirectoryConfiguration } from './lib/firms-directory.mjs';
import { createClientAccounts } from './lib/client-accounts.mjs';
import { createCaseMatching } from './lib/case-matching.mjs';
import { createCaseIntake, sanitizeFiche } from './lib/case-intake.mjs';
import { createAuditSeal } from './lib/audit-seal.mjs';
import { createDocumentGenerator } from './lib/document-generator.mjs';
import { createCaseTimeline } from './lib/case-timeline.mjs';
import { createAssistant, assistantConfiguration } from './lib/assistant.mjs';
import { bordereau, exhibitName, readme, safeFileName, writeZip } from './lib/court-package.mjs';
import { HttpError, fields, text, displayName, invalid, identifier, caseInput, documentInput, documentHeaderInput, readJson, readRawBody, MAX_DOCUMENT_JSON_BYTES, MAX_DOCUMENT_BYTES, CASE_STORAGE_QUOTA_BYTES } from './lib/validation.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const PUBLIC = join(HERE, 'public');
// A JSON/base64 upload temporarily needs several representations in memory.
// Bound body readers across every app instance in this Node process.
let uploadsInFlight = 0;
const MAX_CONCURRENT_UPLOADS = 1;
let intakesInFlight = 0;
// Contact fields plus the detailed request's bounded summary (1 500 characters, UTF-8 and JSON escapes).
const MAX_INTAKE_JSON_BYTES = 12288;
const MAX_CONCURRENT_INTAKES = 4;
// Signed provider notifications, read as raw bytes before any parsing.
let webhooksInFlight = 0;
const MAX_CONCURRENT_WEBHOOKS = 8;
// media-src and frame-src blob: let the workspace play a recorded video and preview a PDF from the case's own
// downloaded bytes (object URLs made by the portal's script); nothing is loaded from another origin.
const CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:; media-src 'self' blob:; frame-src blob:; connect-src 'self'; font-src 'self'; manifest-src 'self'; worker-src 'self'; base-uri 'none'; object-src 'none'; frame-ancestors 'none'; form-action 'self'; report-uri /api/csp-report; report-to csp";
const assets = new Map([
  ['/', ['index.html', 'text/html; charset=utf-8']],
  ['/index.html', ['index.html', 'text/html; charset=utf-8']],
  ['/app.js', ['app.js', 'text/javascript; charset=utf-8']],
  ['/dictation.js', ['dictation.js', 'text/javascript; charset=utf-8']],
  ['/workspace.js', ['workspace.js', 'text/javascript; charset=utf-8']],
  ['/office.js', ['office.js', 'text/javascript; charset=utf-8']],
  ['/live.js', ['live.js', 'text/javascript; charset=utf-8']],
  ['/styles.css', ['styles.css', 'text/css; charset=utf-8']],
  // Public request page; it posts only to the same-origin /api/intake.
  ['/demande', ['demande.html', 'text/html; charset=utf-8']],
  ['/demande/', ['demande.html', 'text/html; charset=utf-8']],
  ['/demande.js', ['demande.js', 'text/javascript; charset=utf-8']],
  ['/demande.css', ['demande.css', 'text/css; charset=utf-8']],
  // BesoinAvocat logo, as recoloured for the storefront copy (www/dist).
  ['/brand/besoinavocat-logo.png', ['brand/besoinavocat-logo.png', 'image/png']],
  // BesoinAvocat staff inbox of public requests; the data comes only from the reviewer-restricted /api/intakes.
  ['/demandes', ['demandes.html', 'text/html; charset=utf-8']],
  ['/demandes.js', ['demandes.js', 'text/javascript; charset=utf-8']],
  ['/demandes.css', ['demandes.css', 'text/css; charset=utf-8']],
  // Return address registered with each OAuth provider; the page posts the code to /api/integrations/complete.
  ['/integrations/callback', ['integrations-callback.html', 'text/html; charset=utf-8']],
  ['/integrations-callback.js', ['integrations-callback.js', 'text/javascript; charset=utf-8']],
  // Espace avocat : inscription libre, essai gratuit, dossiers rejoints par code d'invitation (lib/lawyer-accounts.mjs).
  ['/avocat', ['avocat.html', 'text/html; charset=utf-8']],
  ['/avocat/', ['avocat.html', 'text/html; charset=utf-8']],
  ['/avocat.js', ['avocat.js', 'text/javascript; charset=utf-8']],
  ['/avocat.css', ['avocat.css', 'text/css; charset=utf-8']],
  // Invitation directe par courriel, mode invité sans compte (phase 2) : la page lit ?code= et n'appelle que
  // les routes publiques /api/guest/invitations — aucune session, aucun compte créé.
  ['/invitation', ['invitation.html', 'text/html; charset=utf-8']],
  ['/invitation/', ['invitation.html', 'text/html; charset=utf-8']],
  ['/invitation.js', ['invitation.js', 'text/javascript; charset=utf-8']],
  // Annuaire public des cabinets : la page ne reçoit que la projection de lib/firms-directory.mjs (nom + ville + palier).
  ['/avocats', ['avocats.html', 'text/html; charset=utf-8']],
  ['/avocats/', ['avocats.html', 'text/html; charset=utf-8']],
  ['/avocats.js', ['avocats.js', 'text/javascript; charset=utf-8']],
  ['/avocats.css', ['avocats.css', 'text/css; charset=utf-8']],
  // Public help pages (support and Zoom app guide), linked from the Zoom App Marketplace listing.
  ['/aide', ['aide.html', 'text/html; charset=utf-8']],
  ['/aide/', ['aide.html', 'text/html; charset=utf-8']],
  ['/aide/zoom', ['aide-zoom.html', 'text/html; charset=utf-8']],
  // Lot 60 : centre de confiance public (protections anti-fraude réellement en place).
  ['/securite', ['securite.html', 'text/html; charset=utf-8']],
  ['/securite/', ['securite.html', 'text/html; charset=utf-8']],
  ['/aide.css', ['aide.css', 'text/css; charset=utf-8']],
  // Version Amazon de l'app : pages d'aide et légales sans lien vers les forfaits payés par carte (?app=amazon).
  ['/app-mode.js', ['app-mode.js', 'text/javascript; charset=utf-8']],
  ['/help-bubble.js', ['help-bubble.js', 'text/javascript; charset=utf-8']],
  // D-058 : les deux préférences du navigateur (langue, déjà inscrit), liste fermée.
  ['/prefs.js', ['prefs.js', 'text/javascript; charset=utf-8']],
  // Grille publique des forfaits (lib/pricing.mjs, docs/MONETISATION.md).
  ['/forfaits', ['forfaits.html', 'text/html; charset=utf-8']],
  ['/forfaits/', ['forfaits.html', 'text/html; charset=utf-8']],
  ['/forfaits.css', ['forfaits.css', 'text/css; charset=utf-8']],
  // Public legal pages, generated from docs/legal/*.md by scripts/legal-pages.py.
  ['/confidentialite', ['confidentialite.html', 'text/html; charset=utf-8']],
  // 8 décembre 2026 : la politique en anglais et en espagnol (traductions; la version française fait foi).
  ['/privacy', ['privacy.html', 'text/html; charset=utf-8']],
  ['/privacidad', ['privacidad.html', 'text/html; charset=utf-8']],
  ['/conditions', ['conditions.html', 'text/html; charset=utf-8']],
  // Account and data deletion steps, linked from the Google Play data safety form.
  ['/suppression-compte', ['suppression-compte.html', 'text/html; charset=utf-8']],
  // Installable app on every device (Android, iOS, Windows, macOS, Linux): manifest, service worker, icons, offline page.
  ['/manifest.webmanifest', ['manifest.webmanifest', 'application/manifest+json; charset=utf-8']],
  ['/sw.js', ['sw.js', 'text/javascript; charset=utf-8']],
  ['/pwa.js', ['pwa.js', 'text/javascript; charset=utf-8']],
  ['/offline.html', ['offline.html', 'text/html; charset=utf-8']],
  ['/icons/icon-192.png', ['icons/icon-192.png', 'image/png']],
  ['/icons/icon-512.png', ['icons/icon-512.png', 'image/png']],
  ['/icons/icon-maskable-512.png', ['icons/icon-maskable-512.png', 'image/png']],
  ['/icons/apple-touch-icon.png', ['icons/apple-touch-icon.png', 'image/png']],
  ['/icons/favicon-32.png', ['icons/favicon-32.png', 'image/png']],
  ['/favicon.ico', ['icons/favicon-32.png', 'image/png']],
  ['/screenshots/narrow-accueil.png', ['screenshots/narrow-accueil.png', 'image/png']],
  ['/screenshots/narrow-demande.png', ['screenshots/narrow-demande.png', 'image/png']],
  ['/screenshots/wide-accueil.png', ['screenshots/wide-accueil.png', 'image/png']],
  ['/screenshots/widget-dossier.png', ['screenshots/widget-dossier.png', 'image/png']],
  // Écrans réels des cartes de la page d'accueil (lots 14 et 15, docs/COCKPIT-PREMIUM-2026-11-04.md).
  ['/screenshots/front/annuaire.png', ['screenshots/front/annuaire.png', 'image/png']],
  ['/screenshots/front/avocat.png', ['screenshots/front/avocat.png', 'image/png']],
  ['/screenshots/front/dossiers.png', ['screenshots/front/dossiers.png', 'image/png']],
  ['/screenshots/front/echanges.png', ['screenshots/front/echanges.png', 'image/png']],
  ['/screenshots/front/equipe.png', ['screenshots/front/equipe.png', 'image/png']],
  ['/screenshots/front/inscription.png', ['screenshots/front/inscription.png', 'image/png']],
  ['/screenshots/front/outils.png', ['screenshots/front/outils.png', 'image/png']],
  ['/screenshots/front/pieces.png', ['screenshots/front/pieces.png', 'image/png']],
  ['/screenshots/front/recherche.png', ['screenshots/front/recherche.png', 'image/png']],
  ['/screenshots/front/rendezvous.png', ['screenshots/front/rendezvous.png', 'image/png']],
  ['/screenshots/front/temps.png', ['screenshots/front/temps.png', 'image/png']],
  // Windows widget board (manifest "widgets"): Adaptive Card template and its public data (no account data).
  ['/widgets/dossier-template.json', ['widgets/dossier-template.json', 'application/json; charset=utf-8']],
  ['/widgets/dossier-data.json', ['widgets/dossier-data.json', 'application/json; charset=utf-8']],
  // Self-hosted fonts of the request page (SIL Open Font License, see public/fonts/LICENSE.txt).
  ['/fonts/inter-latin.woff2', ['fonts/inter-latin.woff2', 'font/woff2']],
  ['/fonts/montserrat-latin.woff2', ['fonts/montserrat-latin.woff2', 'font/woff2']],
  ['/fonts/jetbrains-mono-latin.woff2', ['fonts/jetbrains-mono-latin.woff2', 'font/woff2']],
]);
// Bibliothèques libres hébergées avec le portail (public/vendor/, voir public/vendor/LISEZ-MOI.md) : PDF.js de Mozilla
// (Apache 2.0) pour lire, annoter et remplir les PDF dans le navigateur. Le dossier porte le numéro de version, donc ses
// fichiers peuvent rester en cache; seules les extensions connues sont servies, rien d'autre du disque.
const VENDOR_TYPES = { '.mjs': 'text/javascript; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.gif': 'image/gif', '.png': 'image/png', '.pfb': 'application/octet-stream', '.ttf': 'font/ttf', '.txt': 'text/plain; charset=utf-8', '.md': 'text/plain; charset=utf-8' };
(function addVendor(dir) {
  let names = [];
  try { names = readdirSync(join(PUBLIC, dir), { withFileTypes: true }); } catch { return; }
  for (const entry of names) {
    const rel = `${dir}/${entry.name}`;
    if (entry.isDirectory()) addVendor(rel);
    else if (entry.isFile() && VENDOR_TYPES[extname(entry.name).toLowerCase()]) assets.set(`/${rel}`, [rel, VENDOR_TYPES[extname(entry.name).toLowerCase()]]);
  }
})('vendor');

function securityHeaders(res, requestUrl = '') {
  res.setHeader('Content-Security-Policy', CSP);
  // Lot 91 : les blocages du navigateur sont signalés à /api/csp-report (voir lib/csp-reports.mjs).
  res.setHeader('Reporting-Endpoints', 'csp="/api/csp-report"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  // Lot 84 : HTTPS imposé au navigateur pour un an (ignoré en HTTP local), fenêtre isolée des autres sites (aucune page
  // n'utilise window.opener : les connexions OAuth passent par redirection), ressources lisibles par ce site seulement.
  res.setHeader('Strict-Transport-Security', 'max-age=31536000');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  res.setHeader('Origin-Agent-Cluster', '?1');
  const portalPage = ['/', '/index.html'].includes(requestUrl.split('?')[0]);
  // The workspace records video messages (camera) and dictation (microphone); other pages get neither.
  res.setHeader('Permissions-Policy', `camera=${portalPage ? '(self)' : '()'}, microphone=${portalPage ? '(self)' : '()'}, geolocation=()`);
  res.setHeader('Cache-Control', 'no-store');
}

// Call recordings, fetched by the server through a fresh MIMT signed link for an authorized member; never cached.
function audio(res, { bytes, type }) {
  res.statusCode = 200;
  res.setHeader('Content-Type', type);
  res.setHeader('Content-Length', bytes.length);
  res.setHeader('Content-Disposition', 'inline; filename="enregistrement"');
  res.setHeader('Cache-Control', 'no-store');
  return res.end(bytes);
}

// Décision du propriétaire du 1er décembre 2026 : le WordPress de MochaHost est retiré; besoinavocat.ca et
// www.besoinavocat.ca mènent au portail bâti depuis ce dépôt. Le portail garde une seule adresse (APP_ORIGIN,
// portail.besoinavocat.ca par défaut) : la connexion Google, les retours Stripe et des connecteurs, les avis push et
// l'app Google Play y sont liés. Les autres noms reçus par Coolify sont donc renvoyés (301, ou 308 hors GET/HEAD) vers
// cette adresse, en gardant le chemin des pages du portail. Les anciennes adresses du WordPress vont à leur page
// du portail, et toute autre adresse à l'accueil. BESOINAVOCAT_REDIRECT_HOSTS remplace la liste des noms (vide : aucun).
const LEGACY_SITE_PATHS = new Map([
  ['/tableau-de-bord', '/?signup=1'], ['/tableau-de-bord/', '/?signup=1'],
  ['/professionnels', '/avocat'], ['/professionnels/', '/avocat'],
  ['/faq', '/aide'], ['/faq/', '/aide'],
]);
export function domainRedirect({ host = '', url = '/', method = 'GET' } = {}, env = {}) {
  const list = env.BESOINAVOCAT_REDIRECT_HOSTS === undefined ? 'besoinavocat.ca,www.besoinavocat.ca' : String(env.BESOINAVOCAT_REDIRECT_HOSTS);
  const hosts = new Set(list.split(',').map(value => value.trim().toLowerCase()).filter(value => /^[a-z0-9.-]{1,253}$/u.test(value)));
  const name = String(host).trim().toLowerCase().replace(/:\d{1,5}$/u, '').replace(/\.$/u, '');
  if (!hosts.has(name)) return null;
  let origin = 'https://portail.besoinavocat.ca';
  try { const u = new URL(env.APP_ORIGIN || ''); if (u.protocol === 'https:') origin = u.origin; } catch { /* défaut */ }
  if (new URL(origin).hostname === name) return null;
  const raw = String(url || '/');
  const path = raw.split('?')[0] || '/';
  const query = raw.includes('?') ? raw.slice(raw.indexOf('?')) : '';
  const safe = path.startsWith('/') && !path.startsWith('//') && !/[\\\s]/u.test(path);
  let target = '/';
  if (safe && LEGACY_SITE_PATHS.has(path)) target = LEGACY_SITE_PATHS.get(path);
  else if (safe && (assets.has(path) || path.startsWith('/api/') || path.startsWith('/.well-known/') || path === '/auth/callback' || path === '/partager')) target = path + query;
  const status = method === 'GET' || method === 'HEAD' ? 301 : 308;
  return { status, location: origin + target };
}

// Digital Asset Links for the Google Play app (Trusted Web Activity) that opens this portal full screen.
// BESOINAVOCAT_ANDROID_CERT_SHA256: one or more SHA-256 signing-certificate fingerprints (AA:BB:…, comma separated),
// copied from Play Console › App integrity. BESOINAVOCAT_ANDROID_PACKAGE: the app id (default ca.besoinavocat.portail).
export function androidAssetLinks(env = {}) {
  const fingerprints = String(env.BESOINAVOCAT_ANDROID_CERT_SHA256 ?? '').split(',').map(value => value.trim().toUpperCase()).filter(Boolean);
  const packageName = String(env.BESOINAVOCAT_ANDROID_PACKAGE ?? 'ca.besoinavocat.portail').trim();
  if (!fingerprints.length || fingerprints.length > 4 || !fingerprints.every(value => /^(?:[0-9A-F]{2}:){31}[0-9A-F]{2}$/u.test(value))) return null;
  if (!/^[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]*)+$/u.test(packageName) || packageName.length > 150) return null;
  return [{ relation: ['delegate_permission/common.handle_all_urls'], target: { namespace: 'android_app', package_name: packageName, sha256_cert_fingerprints: fingerprints } }];
}

function json(res, status, value) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(value));
}

// Behind exactly one trusted reverse proxy (Coolify's Traefik), the visitor is the rightmost
// X-Forwarded-For entry: the proxy appends it; anything to its left is supplied by the client.
// Only enable when the container is reachable through that proxy alone.
function clientAddress(req, trustProxy) {
  const peer = req.socket.remoteAddress || 'unknown';
  if (!trustProxy) return peer;
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded !== 'string' || forwarded.length > 2048) return peer;
  const last = forwarded.split(',').pop().trim();
  return /^[0-9A-Fa-f:.]{2,45}$/u.test(last) ? last : peer;
}

function pathOutside(parent, child) {
  const rel = relative(parent, child);
  return !rel || rel.startsWith('..') || isAbsolute(rel);
}

/**
 * Returns an unbound http.Server. Tests may inject authenticate(token, req),
 * returning the exact verified identity contract. No environment or HTTP bypass.
 * integrationFetch replaces fetch for provider calls only (tests use local fakes).
 * app.store is a trusted in-process provisioning surface, never browser-exposed.
 */
// Lot 28, élargi au lot 88 : tous les scripts et styles du portail, les polices, le logo et les icônes sont revalidés
// (ETag + no-cache) au lieu d'être retéléchargés à chaque visite. La page de demande publique (demande.*, demandes.*)
// et les pages HTML gardent `no-store`.
const assetCache = new Map();
const PORTAL_SHELL = /^\/(?!demandes?\.)[a-z0-9-]+\.(?:js|css)$|^\/fonts\/[a-z0-9-]+\.woff2$|^\/(?:brand|icons)\/[a-z0-9-]+\.png$/u;

// Lot 56 : compression des fichiers du portail. Un fichier texte de plus de 1 Ko est envoyé en brotli (ou gzip) si le
// navigateur l'accepte; le résultat est gardé en mémoire (au plus 64 entrées) par empreinte du contenu, donc un
// déploiement ne sert jamais une ancienne version compressée.
const COMPRESSIBLE = /^(?:text\/|application\/(?:javascript|json|manifest\+json|xml)|image\/svg\+xml)/u;
const packedAssets = new Map();
export function compressAsset(data, type, acceptEncoding = '', digest = null) {
  if (!COMPRESSIBLE.test(String(type)) || data.length < 1024) return null;
  const accepts = String(acceptEncoding || '').toLowerCase();
  const encoding = /\bbr\b/u.test(accepts) ? 'br' : /\bgzip\b/u.test(accepts) ? 'gzip' : null;
  if (!encoding) return { encoding: null, body: data };
  const key = `${encoding}:${digest ?? createHash('sha256').update(data).digest('base64url')}`;
  let body = packedAssets.get(key);
  if (!body) {
    body = encoding === 'br'
      ? brotliCompressSync(data, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9, [zlibConstants.BROTLI_PARAM_SIZE_HINT]: data.length } })
      : gzipSync(data, { level: 9 });
    if (body.length >= data.length) body = data;
    if (packedAssets.size >= 64) packedAssets.delete(packedAssets.keys().next().value);
    packedAssets.set(key, body);
  }
  return body === data ? { encoding: null, body: data } : { encoding, body };
}

// Lot 63 : budget de requêtes par compte, en fenêtres fixes d'une minute. Mémoire bornée (purge à chaque minute).
const positiveInt = (raw, fallback) => (/^[1-9][0-9]{0,6}$/u.test(String(raw ?? '')) ? Number(raw) : fallback);
export function createRequestBudget({ clock = Date.now, reads = 900, writes = 120, windowMs = 60_000 } = {}) {
  const counts = new Map();
  let current = -1;
  return {
    take(user, kind, res) {
      if (!user?.subject) return;
      const slot = Math.floor(clock() / windowMs);
      if (slot !== current) { counts.clear(); current = slot; }
      const key = `${kind}\u0000${user.tenantId}\u0000${user.subject}`;
      const used = (counts.get(key) || 0) + 1;
      counts.set(key, used);
      if (used > (kind === 'write' ? writes : reads)) {
        res?.setHeader?.('Retry-After', String(Math.max(1, Math.ceil(((slot + 1) * windowMs - clock()) / 1000))));
        throw new HttpError(429, 'RATE_LIMIT', 'Trop de requêtes en peu de temps. Attendez une minute, puis réessayez.');
      }
    },
  };
}

export function createApp({
  dbPath = join(HERE, '.data', 'platform.sqlite'),
  blobDir = join(HERE, '.data', 'blobs'),
  authenticate,
  env = process.env,
  browserSessions,
  identityFetch = globalThis.fetch,
  integrationFetch = globalThis.fetch,
  telephonyFetch = globalThis.fetch,
  paymentsFetch = globalThis.fetch,
  notificationSmtpSend,
  pushFetch = globalThis.fetch,
  researchFetch = globalThis.fetch,
  assistantFetch = globalThis.fetch,
  authEmailSmtpSend = sendSmtp,
  clock = Date.now,
} = {}) {
  const config = identityConfiguration(env);
  const identityConfigured = Boolean(config);
  const trustProxy = env.BESOINAVOCAT_TRUST_PROXY === '1';
  const verifyIdentity = authenticate ?? createIntrospection(config);
  if (typeof verifyIdentity !== 'function') throw new TypeError('authenticate must be a function');
  // Neither configuration path may be placed within the public asset directory.
  const insidePublic = path => { const rel = relative(PUBLIC, resolve(path)); return !rel || (!rel.startsWith('..') && !isAbsolute(rel)); };
  if ((dbPath !== ':memory:' && insidePublic(dbPath)) || insidePublic(blobDir)) throw new Error('Private storage cannot be inside public/');
  // Optional encryption at rest of case documents; a configured but unusable key stops the start.
  const store = createStore({ dbPath, blobDir, blobKey: loadBlobKey(env.BESOINAVOCAT_BLOB_KEY_FILE), databaseUrl: env.DATABASE_URL ?? null });
  // Comptes avocats inscrits eux-mêmes : leur habilitation est lue à chaque connexion, en plus du fichier de grants.
  const accounts = createLawyerAccounts({ db: store.db, store, audit: store.audit, config: lawyerAccountsConfiguration(env), clock });
  // Annuaire des cabinets : dataset arrière-plan lu une fois au démarrage; seule sa projection publique est servie.
  const firmsDirectory = createFirmsDirectory(firmsDirectoryConfiguration(env));
  // Trois sources d'habilitation, relues à chaque requête : le fichier privé de grants, les comptes avocats, les comptes clients (D-036).
  const clients = createClientAccounts({ db: store.db, audit: store.audit, tenantId: accounts.config.tenantId, clock });
  const matching = createCaseMatching({ db: store.db, access: store.access, audit: store.audit, clock });
  // Fiche de demande (30 novembre 2026) : les réponses de /demande suivent la personne jusqu'à son premier dossier.
  const fiches = createCaseIntake({ db: store.db, access: store.access, audit: store.audit, clock });
  browserSessions ??= createBrowserSessions({ config: browserSessionConfiguration(env), fetchImpl: identityFetch, now: clock, extraGrants: async subject => (await accounts.grantFor(subject)) ?? (await clients.grantFor(subject)),
    // Lot 65 : coupure « Déconnecter mes autres appareils » (loginDevices est créé plus bas, lu seulement à la requête).
    sessionCutoff: async (tenantId, subject) => (await loginDevices.cutoff(tenantId, subject)) });
  if (!browserSessions || ['login', 'resolve', 'logout', 'assertMutation', 'clear'].some(name => typeof browserSessions[name] !== 'function')) throw new TypeError('Invalid browser session adapter');
  const loginConfigured = browserSessions.configured === true;
  const emailCodeConfigured = loginConfigured && browserSessions.emailCodeConfigured === true;
  const googleConfigured = loginConfigured && browserSessions.googleConfigured === true && typeof browserSessions.googleStart === 'function';
  // Où vivent réellement les sessions de connexion (« postgres », « sqlite », « memory ») : annoncé par
  // /api/health. Jusqu'au 11 décembre 2026 elles restaient dans le fichier SQLite malgré la bascule.
  const sessionEngine = loginConfigured && typeof browserSessions.sessionEngine === 'string' ? browserSessions.sessionEngine : null;
  const communications = createCommunications({ db: store.db, access: store.access, audit: store.audit });
  const integrations = createIntegrations({ db: store.db, access: store.access, audit: store.audit, config: integrationConfiguration(env), fetch: integrationFetch });
  const telephony = createTelephony({ db: store.db, access: store.access, audit: store.audit, store, config: telephonyConfiguration(env), fetch: telephonyFetch, clock });
  const iceServersFor = createIceServers(iceConfiguration(env), clock);
  const video = createVideoRooms({ db: store.db, access: store.access, audit: store.audit, iceServers: iceServersFor, clock });
  const membership = createMembership({ db: store.db, config: membershipConfiguration(env), fetch: paymentsFetch, clock, teamMembers: teamMembers(env.BESOINAVOCAT_TEAM_MEMBERS), isLawyer: accounts.has, trialDays: accounts.config.trialDays, cardTrial: env.BESOINAVOCAT_CARD_TRIAL !== 'false' });
  // Forfaits des clients, espace et modules d'intégration (lib/billing.mjs, D-041). Limites actives seulement quand
  // le paiement est raccordé; la garde des pièces s'exécute dans la transaction d'ajout.
  const billing = createBilling({ db: store.db, config: billingConfiguration(env), fetch: paymentsFetch, clock, isClient: clients.has, isLawyer: accounts.has, cardTrial: env.BESOINAVOCAT_CARD_TRIAL !== 'false' });
  store.setUploadGuard((actor, caseId, info) => billing.checkUpload(actor, caseId, info));
  // Achats faits dans l'app Android de l'Amazon Appstore (+30 %, propriétaire 1er décembre 2026), vérifiés chez Amazon.
  const amazonBilling = createAmazonBilling({ db: store.db, billing, config: amazonConfiguration(env), fetch: paymentsFetch, clock });
  // Accès avocat payant (propriétaire, 20 novembre 2026, D-044) : 14 jours gratuits, puis 100 $ par semaine ou 300 $
  // par mois avec engagement d'un an (lib/pricing.mjs). Par défaut, l'essai expiré ne bloque que lorsque Stripe est
  // raccordé (on n'empêche jamais quelqu'un qui ne peut pas payer); BESOINAVOCAT_LAWYER_ACCESS=paid bloque même sans
  // Stripe, =free rend l'accès gratuit.
  const lawyerAccessFree = env.BESOINAVOCAT_LAWYER_ACCESS === 'free';
  const lawyerAccessEnforced = !lawyerAccessFree && (env.BESOINAVOCAT_LAWYER_ACCESS === 'paid' || membershipConfiguration(env).configured);
  // Essai ou abonnement en cours : exigé pour rejoindre ou accepter un dossier quand l'accès avocat est exigé.
  const requireLawyerAccess = async user => {
    if (!(await accounts.has(user))) throw new HttpError(403, 'NOT_A_LAWYER', 'Ouvrez d’abord votre espace avocat.');
    // Lot 74 : comme une plateforme qui suspend un chauffeur dont la vérification échoue, un numéro du Barreau que l'équipe n'a pas pu
    // confirmer bloque les NOUVEAUX dossiers (rejoindre, accepter, voir les dossiers prêts). Les dossiers actuels restent ouverts.
    if ((await accounts.get(user))?.barStatus === 'rejected') throw new HttpError(403, 'BAR_REJECTED', 'L’équipe BesoinAvocat n’a pas pu confirmer votre numéro de membre du Barreau. Corrigez-le dans « Mon profil » ou écrivez au service à la clientèle; en attendant, vous ne pouvez pas prendre de nouveaux dossiers.');
    if (lawyerAccessEnforced && !(await membership.isActive(user))) {
      const state = await membership.state(user);
      throw new HttpError(402, 'PAYMENT_REQUIRED', state.cardRequired && !state.trial ? 'Activez vos 14 jours gratuits dans votre espace avocat : choisissez votre forfait et entrez votre carte chez Stripe.' : 'Votre essai gratuit est terminé. Choisissez un abonnement pour continuer.');
    }
  };
  const documentRequests = createDocumentRequests({ db: store.db, access: store.access, audit: store.audit, clock });
  const deadlines = createDeadlines({ db: store.db, access: store.access, audit: store.audit, clock });
  
  // Lot 63 : budget de requêtes par compte et par minute (BESOINAVOCAT_RATE_READS / _WRITES pour ajuster).
  const requestBudget = createRequestBudget({ clock, reads: positiveInt(env.BESOINAVOCAT_RATE_READS, 900), writes: positiveInt(env.BESOINAVOCAT_RATE_WRITES, 300) });
  // Lot 57 : avis « Nouvelle connexion » (lib/login-devices.mjs). L'avis part vers la personne elle-même.
  const loginDevices = createLoginDevices({ db: store.db, audit: store.audit, clock, onNewDevice: (user, label) => notifyNewDevice(user, label) });
  function notifyNewDevice(user) { notifySelf(user, 'new_device'); }
  // Avis de sécurité à la personne elle-même (courriel confirmé + appareils inscrits), jamais bloquant.
  async function notifySelf(user, kind) {
    void await notifications.direct(user, [user.subject], kind, { includeActor: true }).catch(error => console.warn(`notification ${kind}: ${error.message}`));
    const notice = NOTICE_KINDS[kind];
    if (await push.ready()) void await push.notify(user.tenantId, [user.subject], { kind, title: notice.subject, body: notice.body, url: '/#securite' }).catch(error => console.warn(`push ${kind}: ${error.message}`));
  }
  // Avis direct à une autre personne précise (ex. l'avocat dont l'équipe vient de vérifier le numéro), jamais bloquant.
  async function notifyPerson(actor, subject, kind, url) {
    void await notifications.direct(actor, [subject], kind).catch(error => console.warn(`notification ${kind}: ${error.message}`));
    const notice = NOTICE_KINDS[kind];
    if (await push.ready()) void await push.notify(actor.tenantId, [subject], { kind, title: notice.subject, body: notice.body, url }).catch(error => console.warn(`push ${kind}: ${error.message}`));
  }
  const securityActivity = createSecurityActivity({ db: store.db, names: store.names, clock, devices: async user => (await loginDevices.list(user)) });
  // Service à la clientèle (lib/support.mjs, lot 52) : l'équipe = réviseurs des demandes + BESOINAVOCAT_SUPPORT_AGENTS.
  const supportAgents = new Set(reviewerDirectory(env.BESOINAVOCAT_SUPPORT_AGENTS).map(entry => entry.subject));
  const cspReports = createCspReports({ db: store.db, clock });
  const personalExport = createPersonalExport({ db: store.db, clock });
  const support = createSupport({ db: store.db, audit: store.audit, clock,
    isAgent: async user => user?.active === true && (supportAgents.has(user.subject) || await intake.isReviewer(user)),
    memberOf: async (user, caseId) => { try { await store.access(user, caseId); return true; } catch { return false; } },
    // Lot 55 : réponse de l'équipe => la personne est avisée; demande « sécurité » => toute l'équipe est avisée.
    onEvent: (kind, actor, ticket) => supportNotify(kind, actor, ticket),
    who: async (tenantId, subject) => {
      const tables = (await store.db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('lawyer_accounts','client_accounts')").all()).map(r => r.name);
      if (tables.includes('lawyer_accounts')) { const row = await store.db.prepare('SELECT name, email FROM lawyer_accounts WHERE tenantId=? AND subject=?').get(tenantId, subject); if (row) return { name: row.name, email: row.email || null, kind: 'Avocat' }; }
      if (tables.includes('client_accounts')) { const row = await store.db.prepare('SELECT name, email FROM client_accounts WHERE tenantId=? AND subject=?').get(tenantId, subject); if (row) return { name: row.name, email: row.email || null, kind: 'Client' }; }
      return null;
    } });
  // Consigne du propriétaire (7 décembre 2026) : la fenêtre d'inscription montre le rabais nouveau client des notes,
  // jamais un montant inventé. Aucun montant n'y figure à ce jour : rien n'est affiché tant que le propriétaire n'a pas
  // créé le code promotionnel dans Stripe (le paiement accepte déjà les codes) et posé ces deux variables.
  const welcomeOffer = welcomeOfferConfiguration(env);
  const notifications = createNotifications({ db: store.db, audit: store.audit, config: notificationConfiguration(env), smtpSend: notificationSmtpSend, clock, log: message => console.warn(message) });
  // D-060 : expéditeur de code propre au produit, entièrement inactif tant que le secret signé n'est pas posé.
  const authEmail = createAuthEmail({ config: authEmailConfiguration(env), smtpSend: authEmailSmtpSend, clock, log: message => console.warn(message) });
  // Email notices never delay or fail the action that caused them.
  const push = createWebPush({ db: store.db, audit: store.audit, origin: notificationConfiguration(env).origin, fetch: pushFetch, clock, env, log: message => console.warn(message) });
  // Avis d'un événement de dossier : courriel (si l'adresse est confirmée) et appareils inscrits (Web Push, D-047).
  const notify = async (actor, caseId, kind, extra = {}) => {
    void await notifications.caseEvent(actor, caseId, kind, extra).catch(error => console.warn(`notification ${kind}: ${error.message}`));
    const notice = NOTICE_KINDS[kind];
    if (notice && await push.ready()) {
      let subjects = [];
      try { subjects = await caseAudience(store.db, actor, caseId, kind, extra.sender); } catch { subjects = []; }
      if (subjects.length) void await push.notify(actor.tenantId, subjects, { kind, caseId, title: notice.subject, body: notice.body, url: `/#case/${encodeURIComponent(caseId)}` }).catch(error => console.warn(`push ${kind}: ${error.message}`));
    }
  };
  const supportTeam = [...new Set([...supportAgents, ...reviewerDirectory(env.BESOINAVOCAT_INTAKE_REVIEWERS).map(entry => entry.subject)])];
  async function supportNotify(kind, actor, ticket) {
    const subjects = (kind === 'support_answered' ? [ticket.subject] : supportTeam).filter(subject => subject && subject !== actor.subject);
    if (!subjects.length) return;
    void await notifications.direct(actor, subjects, kind).catch(error => console.warn(`notification ${kind}: ${error.message}`));
    const notice = NOTICE_KINDS[kind];
    if (notice && await push.ready()) void await push.notify(actor.tenantId, subjects, { kind, title: notice.subject, body: notice.body, url: '/#support' }).catch(error => console.warn(`push ${kind}: ${error.message}`));
  }
  // Lot 51/54 : code de vérification des appels; 5 codes faux = alerte aux autres membres (courriel + appareils).
  const callVerification = createCallVerification({ db: store.db, access: store.access, audit: store.audit, clock, origin: env.APP_ORIGIN,
    onBlocked: (user, caseId) => notify(user, caseId, 'verification_blocked') });
  // Un dossier déclaré prêt : les avocats actifs dont les domaines le couvrent (ou sans domaine déclaré) en sont avisés
  // sur leurs appareils. Le message ne dit que le domaine; le dossier ne s'ouvre qu'après l'acceptation.
  const notifyReady = async (actor, caseId, profile) => {
    if (!(await push.ready()) || !profile?.domain) return;
    let subjects = [];
    try {
      const memberRows = await store.db.prepare('SELECT subject FROM members WHERE tenantId=? AND caseId=?').all(actor.tenantId, caseId);
      const members = new Set(memberRows.map(r => r.subject));
      subjects = (await store.db.prepare('SELECT subject, domains FROM lawyer_accounts WHERE tenantId=? AND active=1').all(actor.tenantId))
        .filter(row => { let list = []; try { list = JSON.parse(row.domains || '[]'); } catch { list = []; } return !list.length || list.includes(profile.domain); })
        .map(row => row.subject)
        .filter(subject => subject !== actor.subject && !members.has(subject));
    } catch { subjects = []; }
    if (subjects.length) void await push.notify(actor.tenantId, subjects, { kind: 'case_ready', caseId, title: 'Un dossier prêt dans votre domaine', body: `Un dossier ${profile.domainLabel ? `en ${profile.domainLabel.toLowerCase()} ` : ''}est prêt à être accepté sur BesoinAvocat.`, url: '/avocat#ready-panel' }).catch(error => console.warn(`push case_ready: ${error.message}`));
  };
  const canliiKey = typeof env.BESOINAVOCAT_CANLII_API_KEY === 'string' && /^[\x21-\x7e]{8,4096}$/u.test(env.BESOINAVOCAT_CANLII_API_KEY) ? env.BESOINAVOCAT_CANLII_API_KEY : null;
  const canlii = createCanlii({ db: store.db, config: { apiKey: canliiKey }, fetch: researchFetch, clock });
  const assistant = createAssistant({ db: store.db, config: assistantConfiguration(env), fetch: assistantFetch, clock });
  const clio = createClio({ db: store.db, access: store.access, audit: store.audit, clio: integrations.clio, clock });
  const signatures = createSignatures({ db: store.db, access: store.access, audit: store.audit, store, docusign: integrations.docusign, clock });
  const calendarFeed = createCalendarFeed({ db: store.db, audit: store.audit, config: calendarFeedConfiguration(env), clock });
  const auditSeal = createAuditSeal({ db: store.db, access: store.access, audit: store.audit, clock });
  const timeline = createCaseTimeline({ store, deadlines, documentRequests, communications, telephony, video, signatures });
  const generator = createDocumentGenerator({ db: store.db, access: store.access, store, communications, telephony, video, auditSeal, timeline, clock });
  const intake = createIntake({ config: intakeConfiguration(env), excludedDirs: [blobDir],
    excludedPaths: [dbPath, env.BESOINAVOCAT_SESSION_DB_PATH, env.BESOINAVOCAT_SESSION_KEY_FILE, env.BESOINAVOCAT_GRANTS_FILE] });
  // Platform API keys for the owner's own systems (site, WordPress, TAKATAK tools): /api/v1, never a case.
  const apiKeys = createApiKeys({ config: apiKeyConfiguration(env), now: clock });
  const openApi = JSON.stringify(openApiDocument({ origin: /^https:\/\/[a-z0-9.-]+$/u.test(env.APP_ORIGIN ?? '') ? env.APP_ORIGIN : 'https://portail.besoinavocat.ca' }));

  // Store apps (Google Play wrapper of this portal): Android verifies the domain through this file.
  const assetLinks = androidAssetLinks(env);
  async function route(req, res) {
    if (!req.url || req.url.length > 4096 || !req.url.startsWith('/') || req.url.startsWith('//')) throw invalid('URL invalide.');
    const rawPath = req.url.split('?')[0];
    if (/\\|%(?:2e|2f|5c|00)/iu.test(rawPath) || rawPath.split('/').some(s => s === '.' || s === '..')) throw invalid('Chemin invalide.');
    const url = new URL(req.url, 'http://local.invalid');
    const path = url.pathname;
    const method = req.method;
    if (path === '/.well-known/assetlinks.json' && method === 'GET') {
      if (!assetLinks) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      res.setHeader('Cache-Control', 'public, max-age=3600');
      return json(res, 200, assetLinks);
    }
    // Lot 97 : pendant le relais, /api/health répond toujours 200 (le proxy de Coolify ne s'en sert pas pour retirer
    // l'ancien conteneur; un 503 ne faisait qu'ajouter des erreurs visibles). `draining: true` le signale.
    if (path === '/api/health' && method === 'GET') return json(res, 200, { status: 'ok', ...(draining ? { draining: true } : {}), mode: 'production', databaseEngine: store.db.engine, runtimeSha: typeof env.SOURCE_COMMIT === 'string' && /^[0-9a-f]{40}$/u.test(env.SOURCE_COMMIT) ? env.SOURCE_COMMIT : null, identityConfigured, loginConfigured, emailCodeConfigured, intakeConfigured: intake.configured, apiKeysConfigured: apiKeys.configured, assistantConfigured: await assistant.configured(), lawyerSpace: { url: '/avocat', trialDays: accounts.config.trialDays }, clientSignup: emailCodeConfigured || googleConfigured, googleSignIn: googleConfigured, connectorsReady: await integrations.engineReady(), connectors: await integrations.configuredProviders(), telephonyConfigured: await telephony.configured(), publicLine: await telephony.publicLine(), amazonBilling: await amazonBilling.configured(), amazonSandbox: await amazonBilling.sandbox(), emailTransport: await notifications.transport(), welcomeOffer, codeEmailSender: authEmail.ready ? 'product' : 'identity', sessionEngine });
    // Annuaire public : nom du cabinet, ville et palier seulement — jamais une coordonnée (lib/firms-directory.mjs).
    if (path === '/api/firms' && method === 'GET') return json(res, 200, await firmsDirectory.publicDirectory());
    // Public price grid (lib/pricing.mjs): no account state, readable before sign-in.
    if (path === '/api/pricing') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      return json(res, 200, await billing.pricing());
    }
    // Public description of the API (OpenAPI 3.1); no data, no secret, readable by any client.
    if (path === '/api/openapi.json') {
      if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const body = Buffer.from(openApi, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Length', body.length);
      res.setHeader('Cache-Control', 'public, max-age=300');
      return res.end(method === 'HEAD' ? undefined : body);
    }
    // Retour de Google (via le fournisseur TAKATAK) : échange du code PKCE côté serveur, puis retour au portail.
    // Toute erreur ramène au portail avec un motif court; aucun détail du fournisseur n'est montré.
    if (path === '/auth/callback') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      res.setHeader('Cache-Control', 'no-store');
      res.setHeader('Referrer-Policy', 'no-referrer');
      const back = (target, cookies) => { res.statusCode = 303; res.setHeader('Set-Cookie', cookies); res.setHeader('Location', target); return res.end(); };
      const clearFlow = browserSessions.clearFlowCookie ?? '__Host-ba_oauth=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0';
      if (!googleConfigured) return back('/?google=indisponible', [clearFlow]);
      if (url.searchParams.has('error') || !url.searchParams.has('code')) return back('/?google=annule', [clearFlow]);
      const cookieHeader = req.headers.cookie;
      try {
        const session = await browserSessions.googleCallback(cookieHeader, url.searchParams.get('code'), { clientKey: clientAddress(req, trustProxy),
          onVerified: async (subject, email, profile) => {
            const signup = profile?.intent?.signup;
            if (signup && email && !(await accounts.grantFor(subject))) await clients.completeOAuthSignup(subject, email, signup.name || profile.name || '');
            // La demande guidée apportée au départ vers Google attend ensuite dans le compte client (fiche de demande).
            const demande = profile?.intent?.demande, grant = demande ? await clients.grantFor(subject) : null;
            if (grant) { try { await fiches.savePending({ tenantId: grant.tenantId, subject }, demande); } catch { /* demande ignorée, connexion maintenue */ } }
          } });
        if (!validIdentity(session.identity) || !Number.isFinite(session.expiresAt)) return back('/?google=erreur', [clearFlow]);
        await browserSessions.logout(cookieHeader);
        return back('/?google=connecte', [session.setCookie, clearFlow]);
      } catch (error) {
        const reason = error instanceof HttpError && error.status === 403 ? '/?signup=1&google=nouveau' : error instanceof HttpError && error.status === 429 ? '/?google=attendre' : '/?google=erreur';
        return back(reason, [clearFlow]);
      }
    }
    // Share sheet target (manifest "share_target"): the service worker answers it on the device. Without the
    // service worker (first visit, private window), nothing is stored here: back to the portal.
    if (path === '/partager') {
      if (!['GET', 'POST'].includes(method)) throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      req.resume();
      res.statusCode = 303;
      res.setHeader('Location', '/');
      return res.end();
    }
    if (!path.startsWith('/api/')) {
      if (!['GET', 'HEAD'].includes(method)) throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      const asset = assets.get(path);
      if (!asset) throw new HttpError(404, 'NOT_FOUND', 'Page introuvable.');
      try {
        const root = realpathSync(PUBLIC), file = realpathSync(join(PUBLIC, asset[0]));
        if (pathOutside(root, file)) throw new Error('Asset escapes root');
        // Lot 88 : contenu et empreinte gardés en mémoire tant que le fichier ne change pas (taille et date).
        const stat = statSync(file);
        let cached = assetCache.get(file);
        if (!cached || cached.mtimeMs !== stat.mtimeMs || cached.size !== stat.size) {
          const bytes = readFileSync(file);
          cached = { mtimeMs: stat.mtimeMs, size: stat.size, data: bytes, etag: `"${createHash('sha256').update(bytes).digest('base64url').slice(0, 27)}"` };
          assetCache.set(file, cached);
        }
        const data = cached.data;
        // Lot 28 : les fichiers de l'application (app.js, live.js, styles.css, pwa.js, sw.js, office.js) portent une
        // empreinte (ETag) et sont revalidés à chaque visite (`no-cache`) : après un déploiement, navigateur et service
        // worker reçoivent le nouveau JS et le nouveau CSS ensemble; inchangé, la réponse est un 304 sans corps.
        // (aussi workspace.js, dictation.js). Le reste garde `no-store` (pages, /demande*, polices); /vendor/ reste immuable.
        res.setHeader('Content-Type', asset[1]);
        if (path.startsWith('/vendor/')) res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        else if (PORTAL_SHELL.test(path)) {
          const etag = cached.etag;
          res.setHeader('ETag', etag);
          res.setHeader('Cache-Control', 'no-cache');
          const given = String(req.headers['if-none-match'] || '').split(',').map(v => v.trim().replace(/^W\//u, ''));
          if (given.includes(etag)) { res.statusCode = 304; return res.end(); }
        }
        res.statusCode = 200;
        // Lot 56 : fichiers texte compressés (brotli, sinon gzip), gardés en mémoire par empreinte du contenu.
        const packed = compressAsset(data, asset[1], req.headers['accept-encoding'], cached.etag);
        if (packed) {
          res.setHeader('Vary', 'Accept-Encoding');
          if (packed.encoding) res.setHeader('Content-Encoding', packed.encoding);
        }
        const body = packed?.body ?? data;
        res.setHeader('Content-Length', body.length);
        return res.end(method === 'HEAD' ? undefined : body);
      } catch { throw new HttpError(404, 'NOT_FOUND', 'Page introuvable.'); }
    }

    // D-060 : hook signé de l'identité TAKATAK. Sans secret valide, cette route n'existe pas.
    if (path === '/api/auth/email-hook') {
      if (!authEmail.enabled) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (webhooksInFlight >= MAX_CONCURRENT_WEBHOOKS) { res.setHeader('Retry-After', '1'); throw new HttpError(429, 'WEBHOOK_BUSY', 'Réessayez dans un instant.'); }
      webhooksInFlight++;
      try {
        const result = await authEmail.handle({ headers: req.headers, raw: await readWebhookBody(req) });
        return json(res, result.status, result.body);
      } finally { webhooksInFlight--; }
    }

    // Provider notifications carry no session: each is accepted only with the provider's valid signature.
    // Lot 93 : désabonnement des avis en un clic, depuis le courriel (RFC 8058), sans session. GET montre seulement un
    // bouton (les antivirus de courriel ouvrent les liens tout seuls); POST suspend les avis. Réponse identique que le
    // jeton soit bon ou non, pour ne rien révéler.
    if (path === '/api/notifications/stop') {
      if (!['GET', 'POST'].includes(method)) throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      const token = url.searchParams.get('t') || '';
      const safe = /^[A-Za-z0-9_-]{32}$/u.test(token) ? token : '';
      if (method === 'POST') { await readReportBody(req); await notifications.stopByToken(safe); }
      const page = (title, body) => `<!doctype html><html lang="fr-CA"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title} · BesoinAvocat</title><meta name="robots" content="noindex"><link rel="stylesheet" href="/aide.css"></head><body><main class="wrap" id="contenu"><h1>${title}</h1>${body}<p><a href="/">Ouvrir le portail BesoinAvocat</a></p></main></body></html>`;
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(method === 'POST'
        ? page('Avis suspendus', '<p>Vous ne recevrez plus de courriels d’avis à cette adresse. Pour les reprendre : portail, Réglages, « Courriels d’avis ».</p><p>Les courriels de sécurité (code de connexion, changement d’adresse) continuent d’arriver.</p>')
        : page('Suspendre les courriels d’avis', `<p>Touchez le bouton pour ne plus recevoir les courriels d’avis de BesoinAvocat à cette adresse. Vous pourrez les reprendre dans Réglages.</p><form method="post" action="/api/notifications/stop?t=${safe}"><button type="submit">Suspendre mes avis</button></form>`));
    }
    // Lot 91 : rapport de blocage envoyé par le navigateur lui-même, sans session. Toujours 204, rien n'est renvoyé.
    if (path === '/api/csp-report') {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      const payload = await readReportBody(req);
      if (payload) await cspReports.record(payload);
      res.statusCode = 204;
      return res.end();
    }
    const webhook = /^\/api\/webhooks\/([a-z0-9]+)$/u.exec(path);
    if (webhook) {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (!WEBHOOK_PROVIDERS.includes(webhook[1])) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      if (webhooksInFlight >= MAX_CONCURRENT_WEBHOOKS) {
        res.setHeader('Retry-After', '1');
        throw new HttpError(429, 'WEBHOOK_BUSY', 'Réessayez dans un instant.');
      }
      webhooksInFlight++;
      try {
        const result = await integrations.webhook(webhook[1], { headers: req.headers, raw: await readWebhookBody(req), url: req.url });
        if (webhook[1] === 'stripe' && result.event && !result.body.duplicate) { await membership.stripeEvent(result.event); await billing.stripeEvent(result.event); }
        if (webhook[1] === 'docusign' && result.event && !result.body.duplicate) {
          const changed = await signatures.connectEvent(result.event);
          if (changed?.changed && changed.status === 'completed') notify({ tenantId: changed.tenantId, subject: 'docusign' }, changed.caseId, 'signature_completed', { sender: changed.sender });
        }
        return json(res, result.status, result.body);
      } finally { webhooksInFlight--; }
    }

    // MIMT Connect webhooks (calls, recordings, account links): no session, accepted only with MIMT's valid
    // X-MIMT-Signature over the raw body, deduplicated on the event id (see lib/telephony.mjs).
    if (path === '/api/mimt/webhook') {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (webhooksInFlight >= MAX_CONCURRENT_WEBHOOKS) { res.setHeader('Retry-After', '1'); throw new HttpError(429, 'WEBHOOK_BUSY', 'Réessayez dans un instant.'); }
      webhooksInFlight++;
      try {
        const result = await telephony.webhook({ headers: req.headers, raw: await readWebhookBody(req) });
        return json(res, result.status, result.body);
      } finally { webhooksInFlight--; }
    }

    // Private calendar subscription read by Outlook, Google or Apple: no session, the secret token is the only key
    // (lib/calendar-feed.mjs). Every failure answers the same 404.
    const feed = /^\/api\/calendar\/([^/]+)\.ics$/u.exec(path);
    if (feed) {
      if (method !== 'GET' && method !== 'HEAD') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const calendar = await calendarFeed.read(feed[1]);
      if (calendar === null) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      const body = Buffer.from(calendar, 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Length', body.length);
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Referrer-Policy', 'no-referrer');
      return res.end(method === 'HEAD' ? undefined : body);
    }

    // Platform API (/api/v1): the owner's own systems call the portal server to server with a platform key.
    // No CORS, no cookie, no case: catalogue, deposit of a contact request, totals without personal data.
    if (path === '/api/v1' || path.startsWith('/api/v1/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const operation = `${method} ${path}`;
      const known = ['GET /api/v1/me', 'GET /api/v1/catalog', 'POST /api/v1/intake', 'GET /api/v1/intakes/summary'];
      if (!known.some(item => item.endsWith(' ' + path))) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      if (!known.includes(operation)) throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      let client;
      try { client = await apiKeys.authenticate(req); }
      catch (error) { if (error.challenge) res.setHeader('WWW-Authenticate', 'Bearer realm="besoinavocat", charset="UTF-8"'); throw error; }
      await apiKeys.reserve(client);
      if (path === '/api/v1/me') return json(res, 200, await apiKeys.describe(client));
      if (path === '/api/v1/catalog') { await apiKeys.require(client, 'catalog:read'); return json(res, 200, publicCatalog({ intakeConfigured: intake.configured, requestEnabled: intake.requestEnabled })); }
      if (path === '/api/v1/intakes/summary') { await apiKeys.require(client, 'intakes:read'); return json(res, 200, await intake.summary()); }
      await apiKeys.require(client, 'intake:write');
      await intake.requireReady();
      const idempotency = req.headers['idempotency-key'];
      if (typeof idempotency !== 'string') throw invalid('En-tête Idempotency-Key requis.');
      if (intakesInFlight >= MAX_CONCURRENT_INTAKES) {
        res.setHeader('Retry-After', '1');
        throw new HttpError(429, 'INTAKE_RATE_LIMIT', 'Réessayez dans un instant.');
      }
      intakesInFlight++;
      try { return json(res, 201, await intake.receiveFor(await readJson(req, MAX_INTAKE_JSON_BYTES), idempotency, `apikey:${client.id}`)); }
      finally { intakesInFlight--; }
    }

    // Public contact intake is isolated from client identity and case storage.
    // CORS is confined to these two exact routes, never private dossier APIs.
    if (path === '/api/catalog' || path === '/api/intake') {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const expected = path === '/api/catalog' ? 'GET' : 'POST';
      if (method !== expected && method !== 'OPTIONS') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (expected === 'POST') await intake.requireReady();
      const requestOrigin = await intake.cors(req, res, { required: expected === 'POST' || method === 'OPTIONS' });
      if (method === 'OPTIONS') {
        await intake.preflight(req, res, expected);
        res.statusCode = 204; return res.end();
      }
      if (expected === 'GET') return json(res, 200, publicCatalog({ intakeConfigured: intake.configured, requestEnabled: intake.requestEnabled }));
      const key = await intake.mutation(req);
      await intake.reserve(clientAddress(req, trustProxy));
      if (intakesInFlight >= MAX_CONCURRENT_INTAKES) {
        res.setHeader('Retry-After', '1');
        throw new HttpError(429, 'INTAKE_RATE_LIMIT', 'Trop de demandes. Réessayez plus tard.');
      }
      intakesInFlight++;
      try {
        return json(res, 201, await intake.receive(await readJson(req, MAX_INTAKE_JSON_BYTES), key, requestOrigin));
      } finally { intakesInFlight--; }
    }

    // Invitation directe, mode invité (lib/lawyer-accounts.mjs) : aucune session, aucun compte, aucun cookie.
    // Ordre Matt 2026-12-10 23:49 EST : le premier clic rentre directement dans le dossier invité, pièces
    // comprises, en lecture seule; l'inscription est proposée après, jamais exigée. Le code est la seule clé,
    // pour ce seul dossier; il n'est jamais journalisé, ne brûle pas à la consultation (le même lien rouvre
    // le dossier pendant sa validité) et ne s'éteint qu'au join authentifié, à l'expiration ou à la révocation.
    // Réponse identique (404) que le code soit inconnu, expiré, révoqué ou déjà utilisé, pour ne rien révéler.
    if (path === '/api/guest/invitations' && method === 'GET') {
      if ([...url.searchParams.keys()].some(key => key !== 'code') || url.searchParams.getAll('code').length !== 1) throw invalid('Paramètre URL non autorisé.');
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return json(res, 200, await accounts.validateGuest(url.searchParams.get('code') ?? '', { caller: clientAddress(req, trustProxy) }));
    }
    const guestDownload = /^\/api\/guest\/invitations\/documents\/([^/]+)\/download$/u.exec(path);
    if (guestDownload && method === 'GET') {
      if ([...url.searchParams.keys()].some(key => key !== 'code') || url.searchParams.getAll('code').length !== 1) throw invalid('Paramètre URL non autorisé.');
      const { document, content } = await accounts.guestDocument(url.searchParams.get('code') ?? '', identifier(guestDownload[1]), { caller: clientAddress(req, trustProxy) });
      const fallback = document.name.replace(/[^a-zA-Z0-9._-]/gu, '_').slice(0, 100) || 'document';
      const encoded = encodeURIComponent(document.name).replace(/[!'()*]/gu, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`);
      res.setHeader('Content-Length', content.length);
      res.setHeader('X-Content-SHA256', document.sha256);
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(content);
    }
    if (path === '/api/guest/invitations/accept' && method === 'POST') {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const body = fields(await readJson(req, 256), ['code'], ['code']);
      res.setHeader('X-Robots-Tag', 'noindex, nofollow');
      return json(res, 200, await accounts.acceptGuest(body.code, { caller: clientAddress(req, trustProxy) }));
    }

    // Browser cookies and API bearer credentials are separate authentication paths.
    // Never choose one silently when a request presents both.
    const cookieHeader = req.headers.cookie;
    const hasSessionCookie = typeof cookieHeader === 'string' && cookieHeader.split(';').some(part => part.trim().split('=', 1)[0].trim() === BROWSER_SESSION_COOKIE);
    const hasAuthorization = Object.hasOwn(req.headers, 'authorization');
    if (hasSessionCookie && hasAuthorization) throw new HttpError(400, 'AMBIGUOUS_AUTHENTICATION', 'Utilisez une seule méthode de connexion.');
    if (['/api/auth/login', '/api/auth/logout', '/api/auth/email/request', '/api/auth/email/verify', '/api/auth/lawyer/signup', '/api/auth/lawyer/verify', '/api/auth/client/signup', '/api/auth/client/verify', '/api/auth/google/start'].includes(path)) {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (hasAuthorization) throw new HttpError(400, 'AMBIGUOUS_AUTHENTICATION', 'Cette connexion utilise une session de navigateur.');
      await browserSessions.assertMutation(req);
      if ((path.startsWith('/api/auth/email/') || path.startsWith('/api/auth/lawyer/') || path.startsWith('/api/auth/client/')) && !emailCodeConfigured) throw new HttpError(503, 'EMAIL_CODE_UNAVAILABLE', 'La connexion par code courriel n’est pas activée.');
      // « Continuer avec Google » : inscription (nom facultatif + consentement obligatoire) ou connexion d'un compte existant.
      if (path === '/api/auth/google/start') {
        if (!googleConfigured) throw new HttpError(503, 'GOOGLE_UNAVAILABLE', 'La connexion avec Google n’est pas activée.');
        const body = fields(await readJson(req, 16384, { allowEmpty: true }), ['mode', 'name', 'consent', 'demande']);
        const mode = body.mode === undefined ? 'login' : body.mode;
        if (!['login', 'signup'].includes(mode)) throw invalid('Mode invalide.');
        let intent = null;
        if (mode === 'signup') {
          if (body.consent !== true) throw invalid('Le consentement aux conditions d’utilisation est requis.');
          intent = { signup: { name: body.name === undefined || body.name === '' ? '' : displayName(body.name, 'Nom', 160) } };
        }
        if (body.demande !== undefined) intent = { ...(intent || {}), demande: sanitizeFiche(body.demande, clock()) };
        const started = await browserSessions.googleStart({ intent });
        res.setHeader('Set-Cookie', started.setCookie);
        return json(res, 200, { location: started.location });
      }
      // Inscription d'un avocat : profil gardé en attente, code envoyé par le fournisseur TAKATAK (le compte y est créé
      // au premier code), puis vérification qui enregistre l'habilitation et ouvre l'essai gratuit avant la session.
      if (path === '/api/auth/lawyer/signup') {
        const email = await accounts.beginSignup(await readJson(req, 2048));
        return json(res, 200, await browserSessions.requestEmailCode(email, { clientKey: clientAddress(req, trustProxy), createUser: true }));
      }
      if (path === '/api/auth/lawyer/verify') {
        const body = fields(await readJson(req, 1024), ['email', 'code'], ['email', 'code']);
        const email = text(body.email, 'Adresse courriel', 320).trim();
        let opened = null;
        const session = await browserSessions.verifyEmailCode(email, text(body.code, 'Code', 10), { clientKey: clientAddress(req, trustProxy), onVerified: async (subject, confirmedEmail) => {
          const result = await accounts.completeSignup(subject, confirmedEmail);
          opened = await membership.startTrial({ subject, tenantId: result.tenantId, product: 'besoinavocat', active: true });
        } });
        if (!validIdentity(session.identity) || !Number.isFinite(session.expiresAt)) throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
        if (hasSessionCookie) await browserSessions.logout(cookieHeader);
        res.setHeader('Set-Cookie', session.setCookie);
        return json(res, 200, { user: session.identity, expiresAt: new Date(session.expiresAt).toISOString(), membership: opened });
      }
      // Tableau de bord d'une personne cliente (D-036) : nom et consentement en attente, code envoyé par le fournisseur
      // (compte créé au premier code), puis vérification qui enregistre l'habilitation client avant la session.
      if (path === '/api/auth/client/signup') {
        const email = await clients.beginSignup(await readJson(req, 1024));
        return json(res, 200, await browserSessions.requestEmailCode(email, { clientKey: clientAddress(req, trustProxy), createUser: true }));
      }
      if (path === '/api/auth/client/verify') {
        const body = fields(await readJson(req, 1024), ['email', 'code'], ['email', 'code']);
        const email = text(body.email, 'Adresse courriel', 320).trim();
        let account = null;
        const session = await browserSessions.verifyEmailCode(email, text(body.code, 'Code', 10), { clientKey: clientAddress(req, trustProxy), onVerified: async (subject, confirmedEmail) => { account = await clients.completeSignup(subject, confirmedEmail); } });
        if (!validIdentity(session.identity) || !Number.isFinite(session.expiresAt)) throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
        if (hasSessionCookie) await browserSessions.logout(cookieHeader);
        res.setHeader('Set-Cookie', session.setCookie);
        return json(res, 200, { user: session.identity, expiresAt: new Date(session.expiresAt).toISOString(), created: Boolean(account?.created) });
      }
      if (path === '/api/auth/email/request') {
        const body = fields(await readJson(req, 1024), ['email'], ['email']);
        if (typeof browserSessions.requestEmailCode !== 'function') throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
        return json(res, 200, await browserSessions.requestEmailCode(text(body.email, 'Adresse courriel', 320), { clientKey: clientAddress(req, trustProxy) }));
      }
      if (path === '/api/auth/login' || path === '/api/auth/email/verify') {
        const otp = path === '/api/auth/email/verify';
        const allowed = otp ? ['email', 'code'] : ['email', 'password'];
        const body = fields(await readJson(req, otp ? 1024 : 4096), allowed, allowed);
        const email = text(body.email, 'Adresse courriel', 320).trim();
        // Only the socket address is trusted for rate limiting; forwarded client
        // headers are arbitrary unless a separate proxy policy is configured.
        if (otp && typeof browserSessions.verifyEmailCode !== 'function') throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
        const session = otp
          ? await browserSessions.verifyEmailCode(email, text(body.code, 'Code', 10), { clientKey: clientAddress(req, trustProxy) })
          : await browserSessions.login(email, text(body.password, 'Mot de passe', 4096), { clientKey: clientAddress(req, trustProxy) });
        if (!validIdentity(session.identity) || !Number.isFinite(session.expiresAt)) throw new HttpError(503, 'IDENTITY_UNAVAILABLE', 'La connexion est momentanément indisponible.');
        if (hasSessionCookie) await browserSessions.logout(cookieHeader);
        res.setHeader('Set-Cookie', session.setCookie);
        return json(res, 200, { user: session.identity, expiresAt: new Date(session.expiresAt).toISOString() });
      }
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      const session = await browserSessions.logout(cookieHeader);
      res.setHeader('Set-Cookie', session.setCookie);
      return json(res, 200, { loggedOut: true });
    }
    let user;
    if (hasSessionCookie) {
      if (!['GET', 'HEAD', 'OPTIONS'].includes(method)) await browserSessions.assertMutation(req);
      user = await browserSessions.resolve(cookieHeader);
      if (!validIdentity(user)) throw new HttpError(401, 'UNAUTHENTICATED', 'Session non valide pour ce produit.');
    } else {
      user = await authenticateRequest(req, verifyIdentity);
    }
    // Lot 63 : plafond par compte (anti-abus, anti-robot). Au-delà, 429 avec Retry-After; aucun compte n'est bloqué
    // plus d'une minute. Lectures et écritures ont chacune leur plafond.
    requestBudget.take(user, ['GET', 'HEAD', 'OPTIONS'].includes(method) ? 'read' : 'write', res);
    // BesoinAvocat staff inbox of public requests. Anyone who is not a named reviewer gets 404, as for any unknown route.
    if (path === '/api/intakes' || path.startsWith('/api/intakes/')) {
      const parts = path.split('/').slice(3);
      if (parts.length === 0) {
        if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
        const allowed = ['status', 'assigned', 'offset', 'limit'];
        if ([...url.searchParams.keys()].some(key => !allowed.includes(key) || url.searchParams.getAll(key).length !== 1)) throw invalid('Paramètre URL non autorisé.');
        const number = (key, fallback) => {
          const value = url.searchParams.get(key);
          if (value === null) return fallback;
          if (!/^(?:0|[1-9][0-9]{0,5})$/u.test(value)) throw invalid('Pagination invalide.');
          return Number(value);
        };
        return json(res, 200, await intake.reviewList(user, { status: url.searchParams.get('status'), assigned: url.searchParams.get('assigned'), offset: number('offset', 0), limit: number('limit', 25) }));
      }
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (parts.length === 1 && parts[0] === 'reviewers' && method === 'GET') return json(res, 200, await intake.reviewDirectory(user));
      if (parts.length === 1 && method === 'GET') return json(res, 200, await intake.reviewRead(user, parts[0]));
      if (parts.length === 2 && parts[1] === 'access' && method === 'GET') return json(res, 200, await intake.reviewTrail(user, parts[0]));
      if (parts.length === 2 && parts[1] === 'assign' && method === 'POST') return json(res, 200, await intake.reviewAssign(user, parts[0], await readJson(req, 512)));
      if (parts.length === 2 && parts[1] === 'status' && method === 'POST') return json(res, 200, await intake.reviewStatus(user, parts[0], await readJson(req, 512)));
      if (parts.length === 2 && parts[1] === 'notes' && method === 'POST') return json(res, 201, await intake.reviewNote(user, parts[0], await readJson(req, 20000)));
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    if (path === '/api/search') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      const allowed = ['q', 'caseId', 'mode', 'offset', 'limit'];
      if ([...url.searchParams.keys()].some(key => !allowed.includes(key) || url.searchParams.getAll(key).length !== 1)) throw invalid('Paramètre URL non autorisé.');
      const number = (key, fallback) => {
        const value = url.searchParams.get(key);
        if (value === null) return fallback;
        if (!/^(?:0|[1-9][0-9]*)$/u.test(value) || !Number.isSafeInteger(Number(value))) throw invalid('Pagination invalide.');
        return Number(value);
      };
      return json(res, 200, await store.searchStructured(user, text(url.searchParams.get('q'), 'Recherche', 200), {
        caseId: url.searchParams.get('caseId'), mode: url.searchParams.get('mode') ?? 'terms',
        offset: number('offset', 0), limit: number('limit', 25),
      }));
    }
    // Check a cited decision against CanLII's metadata (lib/canlii.mjs). Only the typed citation leaves the portal.
    if (path === '/api/research/canlii') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if ([...url.searchParams.keys()].some(key => !['citation', 'lang'].includes(key) || url.searchParams.getAll(key).length !== 1)) throw invalid('Paramètre URL non autorisé.');
      const lang = url.searchParams.get('lang') ?? 'fr';
      if (!['fr', 'en'].includes(lang)) throw invalid('Langue attendue : fr ou en.');
      const result = await canlii.verify(user, { citation: text(url.searchParams.get('citation') ?? '', 'Citation', 300), lang });
      await store.audit(user, null, 'research.canlii_checked', null, { databaseId: result.reference.databaseId, caseId: result.reference.caseId, found: result.found });
      return json(res, 200, result);
    }
    // Open deadlines of every case of the user in the next days (lib/deadlines.mjs).
    // Sécurité de mon compte (lot 53).
    // Lot 95 : copie de mes renseignements (Loi 25, portabilité), en JSON. Notée dans « Votre activité ».
    if (path === '/api/me/export' && method === 'GET') {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      // Lot 98 : plafond quotidien (anti-aspiration). Retry-After en secondes, une heure.
      if ((await personalExport.recentCount(user)) >= EXPORTS_PER_DAY) {
        res.setHeader('Retry-After', '3600');
        throw new HttpError(429, 'EXPORT_LIMIT', `Vous avez déjà téléchargé ${EXPORTS_PER_DAY} copies de vos renseignements dans les dernières 24 heures. Réessayez plus tard.`);
      }
      const data = await personalExport.build(user);
      await store.audit(user, null, 'privacy.exported', null, {});
      notifySelf(user, 'privacy_exported');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="mes-renseignements-besoinavocat.json"');
      res.setHeader('Cache-Control', 'no-store');
      return res.end(JSON.stringify(data, null, 2));
    }
    if (path === '/api/security/activity' && method === 'GET') return json(res, 200, { ...(await securityActivity.read(user)), canSignOutOthers: hasSessionCookie && typeof browserSessions.sessionKey === 'function' });
    // Lot 65 : déconnecter tous mes autres appareils (sessions du navigateur seulement; celle-ci reste ouverte).
    if (path === '/api/security/sign-out-others') {
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      const keepKey = hasSessionCookie && typeof browserSessions.sessionKey === 'function' ? (await browserSessions.sessionKey(cookieHeader)) : null;
      if (!keepKey) throw new HttpError(409, 'SESSION_REQUIRED', 'Cette action se fait depuis le portail ouvert dans un navigateur.');
      return json(res, 200, await loginDevices.signOutOthers(user, keepKey));
    }
    // Service à la clientèle (lot 52).
    // Lot 58 : vérification du numéro du Barreau des avocats, par l'équipe de soutien seulement.
    // Lot 110 : l'équipe de soutien vérifie le relais vidéo (TURN) d'un clic, depuis n'importe quel réseau. Identifiants
    // temporaires (1 h), comme pour un appel; le navigateur ne garde que la réponse « relais obtenu » ou non.
    if (path === '/api/support/relay-check' && method === 'GET') {
      if (!await support.isAgent(user)) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      return json(res, 200, await iceServersFor('relay-check'));
    }
    if (path === '/api/support/lawyers' || path.startsWith('/api/support/lawyers/')) {
      if (!await support.isAgent(user)) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
      if (path === '/api/support/lawyers' && method === 'GET') return json(res, 200, { lawyers: (await accounts.barQueue(user)) });
      const bar = /^\/api\/support\/lawyers\/([^/]+)\/bar$/u.exec(path);
      if (bar && method === 'POST') {
        const checked = await accounts.setBarCheck(user, decodeURIComponent(bar[1]), await readJson(req, 128));
        // Lot 75 : l'avocat est avisé du résultat (vérifié ou non confirmé); une remise à zéro n'envoie rien.
        if (checked.barStatus === 'verified' || checked.barStatus === 'rejected') notifyPerson(user, checked.subject, `bar_${checked.barStatus}`, '/avocat');
        return json(res, 200, checked);
      }
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    // Lot 80 : avis de service. Lecture pour toute personne connectée; publication et retrait par l'équipe seulement (404 sinon).
    if (path === '/api/announcement' && method === 'GET') return json(res, 200, { announcement: (await support.announcement(user)) });
    if (path === '/api/support/announcement' && method === 'POST') return json(res, 200, await support.announce(user, await readJson(req, 1024)));
    if (path === '/api/support/announcement/clear' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await support.clearAnnouncement(user)); }
    if (path === '/api/support' && method === 'GET') {
      const overview = await support.overview(user);
      if (overview.agent) overview.browserBlocks = await cspReports.summary();
      return json(res, 200, overview);
    }
    if (path === '/api/support' && method === 'POST') return json(res, 201, await support.create(user, await readJson(req, 8192)));
    const supportRoute = /^\/api\/support\/([^/]+)(\/messages|\/status|\/rating)?$/u.exec(path);
    if (supportRoute && !supportRoute[2] && method === 'GET') return json(res, 200, await support.get(user, supportRoute[1]));
    if (supportRoute && supportRoute[2] === '/messages' && method === 'POST') return json(res, 201, await support.reply(user, supportRoute[1], await readJson(req, 8192)));
    if (supportRoute && supportRoute[2] === '/rating' && method === 'POST') return json(res, 200, await support.rate(user, supportRoute[1], await readJson(req, 2048)));
    if (supportRoute && supportRoute[2] === '/status' && method === 'POST') return json(res, 200, await support.setStatus(user, supportRoute[1], await readJson(req, 256)));
    if (path === '/api/deadlines/upcoming' && method === 'GET') {
      for (const key of url.searchParams.keys()) if (key !== 'days') throw invalid('Paramètre URL non autorisé.');
      const raw = url.searchParams.get('days') ?? '7';
      if (!/^[0-9]{1,2}$/u.test(raw)) throw invalid('Période attendue entre 1 et 90 jours.');
      return json(res, 200, await deadlines.upcoming(user, Number(raw)));
    }
    // Email notices: the person's own address, confirmed by a code (lib/notifications.mjs).
    if (path === '/api/notifications' || path.startsWith('/api/notifications/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (path === '/api/notifications' && method === 'GET') return json(res, 200, await notifications.status(user));
      if (path === '/api/notifications/push' && method === 'GET') return json(res, 200, await push.status(user));
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (path === '/api/notifications/email') return json(res, 200, await notifications.register(user, await readJson(req, 512)));
      if (path === '/api/notifications/verify') return json(res, 200, await notifications.verify(user, await readJson(req, 128)));
      if (path === '/api/notifications/pause') return json(res, 200, await notifications.pause(user, await readJson(req, 128)));
      if (path === '/api/notifications/push/subscribe') return json(res, 200, await push.subscribe(user, await readJson(req, 4096)));
      if (path === '/api/notifications/push/unsubscribe') return json(res, 200, await push.unsubscribe(user, await readJson(req, 4096)));
      if (path === '/api/notifications/push/test') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await push.test(user)); }
      if (path === '/api/notifications/remove') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await notifications.remove(user)); }
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    // The person's own private calendar link (lib/calendar-feed.mjs).
    if (path === '/api/calendar-feed' || path === '/api/calendar-feed/revoke') {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (path === '/api/calendar-feed' && method === 'GET') return json(res, 200, await calendarFeed.status(user));
      if (path === '/api/calendar-feed' && method === 'POST') return json(res, 201, await calendarFeed.create(user, await readJson(req, 256, { allowEmpty: true })));
      if (path === '/api/calendar-feed/revoke' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await calendarFeed.revoke(user)); }
      throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
    }
    // Espace avocat (lib/lawyer-accounts.mjs) : profil, essai, dossiers et codes d'invitation.
    if (path === '/api/lawyer' || path.startsWith('/api/lawyer/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (path === '/api/lawyer/me' && method === 'GET') {
        const account = await accounts.get(user);
        return json(res, 200, { account, tenantId: user.tenantId, membership: account ? { ...await membership.overview(user), accessFree: lawyerAccessFree, accessEnforced: lawyerAccessEnforced } : null, cases: await matching.decorate(user.tenantId, await store.listCases(user)), trialDays: accounts.config.trialDays, payments: membershipConfiguration(env).configured, domains: matching.domains });
      }
      // Dossiers prêts du domaine de l'avocat (D-036) : titre, domaine, résumé, nombre de pièces; jamais les pièces.
      if (path === '/api/lawyer/ready-cases' && method === 'GET') { await requireLawyerAccess(user); const list = await matching.readyCases(user, await accounts.domainsOf(user), { priorityOf: payer => billing.priorityRank(payer) }); return json(res, 200, { ...list, cases: await Promise.all(list.cases.map(async item => ({ ...item, brief: await fiches.briefFor(user.tenantId, item.id) }))) }); }
      if (method !== 'POST') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (path === '/api/lawyer/activate') {
        const account = await accounts.activate(user, await readJson(req, 2048));
        return json(res, 201, { account, membership: await membership.startTrial(user) });
      }
      if (path === '/api/lawyer/profile') {
        const previous = (await accounts.get(user))?.name ?? null;
        const account = await accounts.update(user, await readJson(req, 2048));
        // Lot 103 : un vrai changement de nom est annoncé aux autres membres de chacun de ses dossiers.
        if (previous !== null && sameName(previous) !== sameName(account.name)) {
          for (const { caseId } of await store.db.prepare('SELECT caseId FROM members WHERE tenantId=? AND subject=? LIMIT 500').all(user.tenantId, user.subject)) {
            // Lot 104 : inscrit dans chaque dossier, pour « Sécurité de mon compte » des autres membres (ancien et nouveau nom).
            await store.audit(user, caseId, 'lawyer.renamed', user.subject, { from: String(previous).slice(0, 160), to: String(account.name).slice(0, 160) });
            notify(user, caseId, 'lawyer_renamed');
          }
        }
        return json(res, 200, { account });
      }
      if (path === '/api/lawyer/join') {
        await requireLawyerAccess(user);
        const joined = await accounts.join(user, await readJson(req, 256));
        // Lot 70 : un nouveau membre est annoncé aux autres membres du dossier (courriel confirmé + appareils).
        if (!joined.alreadyMember) notify(user, joined.case.id, 'member_joined');
        return json(res, 200, joined);
      }
      if (path === '/api/lawyer/accept') {
        await requireLawyerAccess(user);
        const body = fields(await readJson(req, 256), ['caseId'], ['caseId']);
        const accepted = await matching.accept(user, identifier(body.caseId), { lawyerName: (await accounts.get(user))?.name ?? '' });
        notify(user, accepted.case.id, 'case_accepted');
        return json(res, 200, accepted);
      }
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    // Lawyer subscription to the platform, by Stripe Checkout (lib/membership.mjs). Never a client payment.
    if (path === '/api/membership' || path.startsWith('/api/membership/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
        if (path === '/api/membership' && method === 'GET') return json(res, 200, { ...await membership.overview(user), accessFree: lawyerAccessFree, accessEnforced: lawyerAccessEnforced });
        if (path === '/api/membership/checkout' && method === 'POST') return json(res, 201, await membership.checkout(user, await readJson(req, 256)));
        if (path === '/api/membership/portal' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 201, await membership.portal(user)); }
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    // Forfait du compte : plan, essai, espace utilisé, modules d'intégration; paiement par Stripe Checkout (D-041).
    if (path === '/api/billing' || path.startsWith('/api/billing/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      if (path === '/api/billing' && method === 'GET') { await amazonBilling.refresh(user).catch(() => 0); return json(res, 200, await billing.overview(user)); }
      if (path === '/api/billing/amazon' && method === 'POST') return json(res, 201, await amazonBilling.receipt(user, await readJson(req, 2048)));
      if (path === '/api/billing/checkout' && method === 'POST') return json(res, 201, await billing.checkout(user, await readJson(req, 256)));
      if (path === '/api/billing/portal' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 201, await billing.portal(user)); }
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    // Phone on file, the lawyer's MIMT Connect profile (link, line, availability) and the Équipe console.
    if (path === '/api/telephony' || path.startsWith('/api/telephony/')) {
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      const empty = async () => fields(await readJson(req, 128, { allowEmpty: true }), []);
      if (path === '/api/telephony' && method === 'GET') return json(res, 200, await telephony.overview(user));
      if (method === 'POST') {
        // Lot 67 : un numéro changé ou retiré avise la personne (signe possible de prise de contrôle du compte).
        if (path === '/api/telephony/phone') { const result = await telephony.savePhone(user, await readJson(req, 256)); notifySelf(user, 'phone_changed'); return json(res, 200, result); }
        if (path === '/api/telephony/phone/remove') { await empty(); const result = await telephony.removePhone(user); notifySelf(user, 'phone_changed'); return json(res, 200, result); }
        if (path === '/api/telephony/member') return json(res, 200, await telephony.registerMember(user, await readJson(req, 512)));
        if (path === '/api/telephony/member/link') { await empty(); return json(res, 201, await telephony.requestLink(user)); }
        if (path === '/api/telephony/member/refresh') { await empty(); return json(res, 200, await telephony.refreshMember(user)); }
        if (path === '/api/telephony/member/line') return json(res, 200, await telephony.chooseLine(user, await readJson(req, 256)));
        if (path === '/api/telephony/member/availability') return json(res, 200, await telephony.setAvailability(user, await readJson(req, 256)));
        if (path === '/api/telephony/member/unlink') { await empty(); return json(res, 200, await telephony.unlink(user)); }
        if (path === '/api/telephony/member/deactivate') { await empty(); return json(res, 200, await telephony.deactivate(user)); }
        if (path === '/api/telephony/team/sync') { await empty(); return json(res, 200, await telephony.syncHuntGroup(user)); }
        if (path === '/api/telephony/team/calls/sync') { await empty(); return json(res, 200, await telephony.syncCalls(user)); }
        if (path === '/api/telephony/team/credits') { await empty(); return json(res, 200, await telephony.refreshCredits(user)); }
      }
      if (path === '/api/telephony/team' && method === 'GET') return json(res, 200, await telephony.teamConsole(user));
      const team = /^\/api\/telephony\/team\/calls\/([^/]+)\/(callback|recording)$/u.exec(path);
      if (team && team[2] === 'callback' && method === 'POST') { await empty(); return json(res, 201, await telephony.teamCallback(user, team[1])); }
      if (team && team[2] === 'recording' && method === 'GET') return audio(res, await telephony.teamRecording(user, team[1]));
      throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    }
    if ([...url.searchParams.keys()].some(k => !((path.endsWith('/search') && k === 'q') || (path.endsWith('/pages') && ['offset','limit'].includes(k)) || (path.endsWith('/messages') && k === 'after'))) || [...url.searchParams.keys()].some(k => url.searchParams.getAll(k).length > 1)) throw invalid('Paramètre URL non autorisé.');
    if (path === '/api/assistant' && method === 'POST') return json(res, 200, await assistant.ask(user, await readJson(req, 4096)));
    if (path === '/api/me' && method === 'GET') {
      try { await loginDevices.seen(user, req.headers['user-agent']); } catch (error) { console.warn(`login device: ${error.message}`); }
      return json(res, 200, { user });
    }
    // Demande guidée en attente (fiche) : déposée après la preuve du courriel, transformée en premier dossier ensuite.
    if (path === '/api/client/demande' || path === '/api/client/demande/dossier' || path === '/api/client/demande/effacer') {
      if (!await clients.has(user)) throw new HttpError(404, 'NOT_A_CLIENT', 'Aucun compte client pour cette session.');
      if (path === '/api/client/demande' && method === 'GET') return json(res, 200, { pending: (await fiches.pending(user)) });
      if (path === '/api/client/demande' && method === 'POST') return json(res, 200, { pending: (await fiches.savePending(user, await readJson(req, 16384))) });
      if (path === '/api/client/demande/effacer' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await fiches.discardPending(user)); }
      if (path === '/api/client/demande/dossier' && method === 'POST') {
        const body = fields(await readJson(req, 8192), ['title', 'reference', 'domain', 'summary'], ['title']);
        const pending = await fiches.pending(user);
        if (!pending) throw new HttpError(404, 'NO_PENDING_REQUEST', 'Aucune demande en attente pour ce compte.');
        const { domain, summary, ...rest } = body;
        const input = caseInput(rest);
        await billing.checkCaseCreate(user);
        const created = await store.createCase(user, input);
        const chosenDomain = domain !== undefined ? domain : pending.fiche.domain;
        const chosenSummary = summary !== undefined ? summary : pending.fiche.summary;
        const profile = await matching.setProfile(user, created.id, { domain: chosenDomain ?? null, summary: chosenSummary ?? '' });
        const fiche = await fiches.attachPending(user, created.id, { domain: profile.domain, summary: profile.summary });
        // L'échéance connue de la demande s'inscrit à l'agenda du dossier, visible de la personne.
        let deadline = null;
        if (fiche.deadline) {
          try { deadline = (await deadlines.create(user, created.id, { title: 'Échéance indiquée dans ma demande', kind: 'autre', dueDate: fiche.deadline, note: 'Date reprise de la demande guidée. À confirmer avec votre avocat.' }, { fromRequest: true })).deadline; }
          catch { deadline = null; }
        }
        // Le téléphone de la demande devient celui du profil s'il n'y en a pas encore.
        if (fiche.phone && !(await telephony.overview(user))?.phone) { try { await telephony.savePhone(user, { phone: fiche.phone, consent: true }); } catch { /* numéro gardé dans la fiche seulement */ } }
        return json(res, 201, { case: { ...created, profile }, fiche: await fiches.fiche(user, created.id, profile.domain), deadline });
      }
      throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
    }
    if (path === '/api/addons' && method === 'GET') return json(res, 200, publicAddonCatalog());
    // Connectors belong to the person, not to a case: each lawyer connects their own Zoom, Outlook or Google account.
    if (path === '/api/integrations' && method === 'GET') return json(res, 200, await integrations.list(user));
    if (path === '/api/integrations/complete' && method === 'POST') { const result = await integrations.complete(user, await readJson(req, 8192)); notifySelf(user, 'integration_connected'); return json(res, 200, result); }
    const integration = /^\/api\/integrations\/([a-z0-9]+)\/(connect|disconnect)$/u.exec(path);
    if (integration && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      if (integration[2] === 'connect') await billing.checkPlugin(user, integration[1]);
      return json(res, 200, integration[2] === 'connect' ? (await integrations.connect(user, integration[1])) : await integrations.disconnect(user, integration[1]));
    }
    if (path === '/api/capabilities' && method === 'GET') return json(res, 200, { intakeReview: await intake.isReviewer(user), lawyerSpace: { url: '/avocat', trialDays: accounts.config.trialDays, account: await accounts.has(user) }, clientAccount: await clients.has(user), caseMatching: { domains: matching.domains }, ai: await assistant.configured(), structuredSearch: true, telephony: await telephony.overview(user), video: { builtIn: true }, documentGeneration: true, documentRequests: true, deadlines: true, calendarFeed: await calendarFeed.configured(), signatures: await signatures.ready(), emailNotices: await notifications.configured(), canlii: await canlii.configured(), clio: await clio.ready(), auditSeal: true, payments: false, lawyerSubscription: membershipConfiguration(env).configured, lawyerAccessFree, lawyerAccessEnforced, billing: { configured: await billing.configured(), enforced: await billing.enforced(), amazon: (await amazonBilling.configured()) }, addons: publicAddonCatalog(), communications: { appointments: true, manualServerTimer: true, providers: COMMUNICATION_PROVIDERS, billingEnabled: false }, integrations: { engineReady: (await integrations.engineReady()) }, maxDocumentBytes: MAX_DOCUMENT_BYTES, caseStorageQuotaBytes: CASE_STORAGE_QUOTA_BYTES, pageCitations: true });
    // Annuaire des clients de l'avocat ou du responsable (lot 17b) : les personnes clientes de ses dossiers, jamais au-delà.
    if (path === '/api/clients') {
      if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.');
      if (url.search) throw invalid('Paramètre URL non autorisé.');
      return json(res, 200, { clients: await Promise.all((await store.listClients(user)).map(async person => ({ ...person, cases: await Promise.all(person.cases.map(async item => ({ ...item, domainLabel: item.domain ? matching.domainLabel(item.domain) : null }))) }))) });
    }
    if (path === '/api/cases') {
      if (method === 'GET') return json(res, 200, { cases: (await matching.decorate(user.tenantId, await store.listCases(user))) });
      if (method === 'POST') {
        // Le domaine de droit et le résumé (D-036) accompagnent le titre et la référence; ils restent facultatifs.
        const body = await readJson(req, 8192);
        if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid();
        const { domain, summary, ...rest } = body;
        const input = caseInput(rest);
        await billing.checkCaseCreate(user);
        const created = await store.createCase(user, input);
        const profile = domain !== undefined || summary !== undefined ? (await matching.setProfile(user, created.id, { ...(domain !== undefined ? { domain } : {}), ...(summary !== undefined ? { summary } : {}) })) : await matching.profile(user, created.id);
        return json(res, 201, { case: { ...created, profile } });
      }
    }
    const match = /^\/api\/cases\/([^/]+)(.*)$/u.exec(path);
    if (!match) throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
    const caseId = identifier(match[1]), suffix = match[2];
    await store.access(user, caseId);
    if (!suffix && method === 'GET') { const details = await store.details(user, caseId); return json(res, 200, { ...details, case: { ...details.case, profile: (await matching.profile(user, caseId)) }, fiche: await fiches.fiche(user, caseId, (await matching.profile(user, caseId)).domain), communications: await communications.list(user, caseId), usage: await communications.listUsage(user, caseId), integrationLinks: (await integrations.linksFor(user, caseId)) }); }
    // Préparation du dossier pour un avocat (D-036) : domaine, résumé, « prêt », retour en préparation.
    // Code de vérification des appels, contre l'usurpation (lib/call-verification.mjs, lot 51).
    if (suffix === '/verification' && method === 'GET') return json(res, 200, await callVerification.current(user, caseId));
    if (suffix === '/verification/check' && method === 'POST') return json(res, 200, await callVerification.check(user, caseId, await readJson(req, 256)));
    if (suffix === '/profile' && method === 'GET') return json(res, 200, { profile: (await matching.profile(user, caseId)) });
    if (suffix === '/profile' && method === 'POST') { const profile = await matching.setProfile(user, caseId, await readJson(req, 4096)); await fiches.domainChanged(user.tenantId, caseId, profile.domain); return json(res, 200, { profile }); }
    // Fiche du dossier : réponses de la demande guidée, ou questions du domaine répondues depuis le tableau de bord.
    if (suffix === '/fiche' && method === 'GET') return json(res, 200, await fiches.fiche(user, caseId, (await matching.profile(user, caseId)).domain));
    if (suffix === '/fiche' && method === 'POST') return json(res, 200, await fiches.answer(user, caseId, (await matching.profile(user, caseId)).domain, await readJson(req, 4096)));
    if (suffix === '/ready' && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      const before = (await matching.profile(user, caseId)).status;
      const profile = await matching.markReady(user, caseId);
      if (before !== 'pret' && profile.status === 'pret') notifyReady(user, caseId, profile);
      return json(res, 200, { profile });
    }
    if (suffix === '/reopen' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, { profile: (await matching.reopen(user, caseId)) }); }
    // Older appointments and usages, page by page (?offset=200&limit=200).
    const pageQuery = () => {
      if ([...url.searchParams.keys()].some(key => !['offset', 'limit'].includes(key) || url.searchParams.getAll(key).length !== 1)) throw invalid('Paramètre URL non autorisé.');
      const read = (key, fallback) => { const value = url.searchParams.get(key); if (value === null) return fallback; if (!/^(?:0|[1-9][0-9]{0,6})$/u.test(value)) throw invalid('Pagination invalide.'); return Number(value); };
      return { offset: read('offset', 0), limit: read('limit', 200) };
    };
    if (suffix === '/communications') {
      if (method === 'GET') return json(res, 200, await communications.list(user, caseId, pageQuery()));
      if (method === 'POST') return json(res, 201, { session: (await communications.schedule(user, caseId, await readJson(req, 4096), req.headers['idempotency-key'])) });
    }
    // Create (or remove) the Zoom meeting or calendar entry of an appointment through the person's own connector.
    const appointmentIntegration = /^\/communications\/([^/]+)\/integrations\/([a-z0-9]+)(\/remove)?$/u.exec(suffix);
    if (appointmentIntegration && method === 'POST') {
      const sessionId = identifier(appointmentIntegration[1]), provider = appointmentIntegration[2];
      if (appointmentIntegration[3]) {
        fields(await readJson(req, 128, { allowEmpty: true }), []);
        return json(res, 200, await integrations.unlinkAppointment(user, caseId, sessionId, provider));
      }
      const result = await integrations.linkAppointment(user, caseId, sessionId, provider, await readJson(req, 1024, { allowEmpty: true }));
      return json(res, result.created ? 201 : 200, result);
    }
    const communicationAction = /^\/communications\/([^/]+)\/(start|end|cancel)$/u.exec(suffix);
    if (communicationAction && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      const sessionId = identifier(communicationAction[1]), action = communicationAction[2];
      const result = await communications[action](user, caseId, sessionId);
      return json(res, 200, { [action === 'cancel' ? 'session' : 'timer']: result });
    }
    if (suffix === '/usage' && method === 'GET') return json(res, 200, await communications.listUsage(user, caseId, pageQuery()));
    // Codes d'invitation remis à l'avocat du dossier (lib/lawyer-accounts.mjs). Le code n'est renvoyé qu'à la création.
    if (suffix === '/invitations' && method === 'GET') return json(res, 200, await accounts.listInvitations(user, caseId));
    if (suffix === '/invitations' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 201, await accounts.createInvitation(user, caseId)); }
    const invitationRevoke = /^\/invitations\/([^/]+)\/revoke$/u.exec(suffix);
    if (invitationRevoke && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await accounts.revokeInvitation(user, caseId, invitationRevoke[1])); }
    const usageApproval = /^\/usage\/([^/]+)\/approve$/u.exec(suffix);
    if (usageApproval && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      return json(res, 200, { usage: (await communications.approveUsage(user, caseId, identifier(usageApproval[1]))) });
    }
    // Streaming upload: the file travels as raw bytes, the description in one header. Same checks,
    // same storage and same result as the JSON route, without the base64 and JSON overhead.
    if (suffix === '/documents/stream' && method === 'PUT') {
      const declaredLength = req.headers['content-length'];
      if (declaredLength !== undefined && (!/^\d+$/u.test(declaredLength) || Number(declaredLength) > MAX_DOCUMENT_BYTES)) throw new HttpError(413, 'FILE_TOO_LARGE', 'Le fichier dépasse la limite configurée.');
      const metadata = documentHeaderInput(req);
      await store.access(user, caseId);
      if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS) {
        res.setHeader('Retry-After', '1');
        throw new HttpError(429, 'UPLOAD_BUSY', 'Un fichier est déjà en cours de traitement. Réessayez dans un instant.');
      }
      uploadsInFlight++;
      try {
        return json(res, 201, { document: (await store.addDocument(user, caseId, { ...metadata, bytes: await readRawBody(req, MAX_DOCUMENT_BYTES) })) });
      } finally { uploadsInFlight--; }
    }
    if (suffix === '/documents' && method === 'POST') {
      const declaredLength = req.headers['content-length'];
      if (declaredLength !== undefined && (!/^\d+$/u.test(declaredLength) || Number(declaredLength) > MAX_DOCUMENT_JSON_BYTES)) throw new HttpError(413, 'BODY_TOO_LARGE', 'La requête est trop volumineuse.');
      if (uploadsInFlight >= MAX_CONCURRENT_UPLOADS) {
        res.setHeader('Retry-After', '1');
        throw new HttpError(429, 'UPLOAD_BUSY', 'Un fichier est déjà en cours de traitement. Réessayez dans un instant.');
      }
      uploadsInFlight++;
      try {
        return json(res, 201, { document: (await store.addDocument(user, caseId, documentInput(await readJson(req, MAX_DOCUMENT_JSON_BYTES)))) });
      } finally { uploadsInFlight--; }
    }
    const pages = /^\/documents\/([^/]+)\/pages$/u.exec(suffix);
    if (pages && method === 'GET') {
      const parsePage = (name, fallback) => {
        const raw = url.searchParams.get(name);
        if (raw === null) return fallback;
        if (!/^[0-9]+$/u.test(raw)) throw invalid('Pagination invalide.');
        return Number(raw);
      };
      return json(res,200,await store.documentPages(user,caseId,identifier(pages[1]),{offset:parsePage('offset',0),limit:parsePage('limit',5)}));
    }
    const download = /^\/documents\/([^/]+)\/download$/u.exec(suffix);
    if (download && method === 'GET') {
      const { document, content } = await store.download(user, caseId, identifier(download[1]));
      // Always an attachment: declared MIME and extracted text are untrusted inputs.
      const fallback = document.name.replace(/[^a-zA-Z0-9._-]/gu, '_').slice(0, 100) || 'document';
      const encoded = encodeURIComponent(document.name).replace(/[!'()*]/gu, c => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/octet-stream');
      res.setHeader('Content-Disposition', `attachment; filename="${fallback}"; filename*=UTF-8''${encoded}`);
      res.setHeader('Content-Length', content.length);
      res.setHeader('X-Content-SHA256', document.sha256);
      return res.end(content);
    }
    // Paquet prêt à déposer dans Lexius : bordereau PDF + pièces cotées P-1, P-2… dans une archive ZIP (lib/court-package.mjs).
    if (suffix === '/court-package' && method === 'GET') {
      const pack = await store.packageDocuments(user, caseId);
      if (!pack.documents.length) throw new HttpError(409, 'NO_DOCUMENTS', 'Le dossier ne contient encore aucune pièce.');
      if (pack.documents.reduce((sum, d) => sum + d.bytes, 0) > 3.5 * 1024 ** 3) throw new HttpError(413, 'PACKAGE_TOO_LARGE', 'Le paquet dépasse 3,5 Go. Téléchargez les pièces séparément.');
      const generatedAt = new Date().toISOString();
      const entries = [
        { name: '00 - Bordereau des pieces.pdf', date: generatedAt, read: () => bordereau(pack.case, pack.documents, generatedAt) },
        ...pack.documents.map((d, i) => ({ name: exhibitName(i, d.name), date: d.createdAt, read: () => pack.read(d.id) })),
        { name: 'LISEZ-MOI.txt', date: generatedAt, read: () => Buffer.from(readme(pack.case, pack.documents), 'utf8') },
      ];
      const label = safeFileName(`Paquet depot - ${pack.case.reference || pack.case.title}`, 'Paquet depot').replace(/[^\x20-\x7e]/gu, '_');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', `attachment; filename="${label.replace(/"/gu, '_')}.zip"`);
      res.setHeader('Cache-Control', 'no-store');
      try { await writeZip(res, entries); } catch (error) { res.destroy(error); return; }
      return res.end();
    }
    if (suffix === '/search' && method === 'GET') {
      const query = text(url.searchParams.get('q'), 'Recherche', 200).trim();
      return json(res, 200, { results: (await store.search(user, caseId, query)) });
    }
    if (suffix === '/messages' && method === 'GET') {
      const after = url.searchParams.get('after');
      if (after !== null && !/^\d{4}-\d{2}-\d{2}T[0-9:.]+Z$/u.test(after)) throw invalid('Position invalide.');
      return json(res, 200, { messages: (await store.listMessages(user, caseId, { after })) });
    }
    if (suffix === '/messages' && method === 'POST') {
      const body = fields(await readJson(req), ['body'], ['body']);
      const message = await store.addMessage(user, caseId, text(body.body, 'Message', 20000, { multiline: true }));
      notify(user, caseId, 'message_posted');
      return json(res, 201, { message });
    }
    if (suffix === '/time' && method === 'POST') {
      const body = fields(await readJson(req, 16384), ['description', 'minutes'], ['description', 'minutes']);
      const description = text(body.description, 'Description', 2000, { multiline: true });
      if (!Number.isSafeInteger(body.minutes) || body.minutes < 1 || body.minutes > 1440) throw invalid('Durée entière attendue entre 1 et 1440 minutes.');
      return json(res, 201, { timeEntry: (await store.submitTime(user, caseId, { description, minutes: body.minutes })) });
    }
    const approve = /^\/time\/([^/]+)\/approve$/u.exec(suffix);
    if (approve && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      return json(res, 200, { timeEntry: (await store.approveTime(user, caseId, identifier(approve[1]))) });
    }
    if (suffix === '/audit' && method === 'GET') return json(res, 200, { events: (await store.listAudit(user, caseId)) });
    // Calls, video room, sealed journal and generated documents of the case.
    if (suffix === '/participants' && method === 'GET') return json(res, 200, await telephony.participants(user, caseId));
    if (suffix === '/calls' && method === 'GET') return json(res, 200, await telephony.listCalls(user, caseId));
    if (suffix === '/calls' && method === 'POST') return json(res, 201, await telephony.startCaseCall(user, caseId, await readJson(req, 512)));
    const callAction = /^\/calls\/([^/]+)\/(time|recording|events)$/u.exec(suffix);
    if (callAction && callAction[2] === 'time' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 201, await telephony.addCallTime(user, caseId, callAction[1])); }
    if (callAction && callAction[2] === 'recording' && method === 'GET') return audio(res, await telephony.recording(user, caseId, callAction[1]));
    if (callAction && callAction[2] === 'events' && method === 'GET') return json(res, 200, await telephony.callEvents(user, caseId, callAction[1]));
    if (suffix === '/video' && method === 'GET') return json(res, 200, await video.status(user, caseId));
    if (suffix === '/video' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await video.open(user, caseId)); }
    if (suffix === '/video/history' && method === 'GET') return json(res, 200, { rooms: (await video.history(user, caseId)) });
    const room = /^\/video\/([^/]+)\/(join|signal|poll|leave|end)$/u.exec(suffix);
    if (room && method === 'POST') {
      const body = await readJson(req, room[2] === 'signal' ? 72 * 1024 : 256, { allowEmpty: !['signal', 'poll'].includes(room[2]) });
      if (room[2] === 'join') { fields(body, []); return json(res, 200, await video.join(user, caseId, room[1])); }
      if (room[2] === 'signal') return json(res, 200, await video.signal(user, caseId, room[1], body));
      if (room[2] === 'poll') return json(res, 200, await video.poll(user, caseId, room[1], body));
      fields(body, []);
      return json(res, 200, room[2] === 'leave' ? (await video.leave(user, caseId, room[1])) : await video.end(user, caseId, room[1]));
    }
    // Clio Manage: client and matter, then approved time entries, with the lawyer's own Clio account (lib/clio.mjs).
    if (suffix === '/clio' && method === 'GET') return json(res, 200, await clio.status(user, caseId));
    if (suffix === '/clio/matter' && method === 'POST') return json(res, 201, await clio.createMatter(user, caseId, await readJson(req, 1024)));
    if (suffix === '/clio/time' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await clio.exportTime(user, caseId)); }
    // Signature électronique par DocuSign, avec le compte de l'avocat (lib/signatures.mjs).
    if (suffix === '/signatures' && method === 'GET') return json(res, 200, await signatures.list(user, caseId));
    if (suffix === '/signatures' && method === 'POST') return json(res, 201, await signatures.send(user, caseId, await readJson(req, 4096)));
    const signature = /^\/signatures\/([^/]+)\/(refresh|void|retrieve|history)$/u.exec(suffix);
    if (signature && signature[2] === 'history' && method === 'GET') return json(res, 200, await signatures.history(user, caseId, signature[1]));
    if (signature && signature[2] === 'void' && method === 'POST') return json(res, 200, await signatures.void(user, caseId, signature[1], await readJson(req, 1024)));
    if (signature && ['refresh', 'retrieve'].includes(signature[2]) && method === 'POST') {
      fields(await readJson(req, 128, { allowEmpty: true }), []);
      if (signature[2] === 'refresh') return json(res, 200, await signatures.refresh(user, caseId, signature[1]));
      const result = await signatures.retrieve(user, caseId, signature[1]);
      return json(res, result.created ? 201 : 200, result);
    }
    // Échéances du dossier, saisies par l'avocat (lib/deadlines.mjs).
    if (suffix === '/deadlines' && method === 'GET') return json(res, 200, await deadlines.list(user, caseId));
    if (suffix === '/deadlines' && method === 'POST') {
      const created = await deadlines.create(user, caseId, await readJson(req, 8192));
      if (created.deadline.visibleToClient) notify(user, caseId, 'deadline_shared');
      return json(res, 201, created);
    }
    if (suffix === '/deadlines.ics' && method === 'GET') {
      const body = Buffer.from(await deadlines.calendar(user, caseId), 'utf8');
      res.statusCode = 200;
      res.setHeader('Content-Type', 'text/calendar; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="echeances.ics"');
      res.setHeader('Content-Length', body.length);
      return res.end(body);
    }
    const deadline = /^\/deadlines\/([^/]+)(?:\/(done|reopen|cancel|history))?$/u.exec(suffix);
    if (deadline && !deadline[2] && method === 'POST') return json(res, 200, await deadlines.update(user, caseId, deadline[1], await readJson(req, 8192)));
    if (deadline && deadline[2] === 'history' && method === 'GET') return json(res, 200, await deadlines.history(user, caseId, deadline[1]));
    if (deadline && deadline[2] && deadline[2] !== 'history' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 200, await deadlines.transition(user, caseId, deadline[1], deadline[2])); }
    // Pièces demandées au client (lib/document-requests.mjs).
    if (suffix === '/requests' && method === 'GET') return json(res, 200, await documentRequests.list(user, caseId));
    if (suffix === '/requests' && method === 'POST') {
      const created = await documentRequests.create(user, caseId, await readJson(req, 8192));
      notify(user, caseId, 'document_requested');
      return json(res, 201, created);
    }
    const docRequest = /^\/requests\/([^/]+)\/(provide|decide|history)$/u.exec(suffix);
    if (docRequest && docRequest[2] === 'history' && method === 'GET') return json(res, 200, await documentRequests.history(user, caseId, docRequest[1]));
    if (docRequest && docRequest[2] === 'provide' && method === 'POST') {
      const provided = await documentRequests.provide(user, caseId, docRequest[1], await readJson(req, 8192));
      notify(user, caseId, 'document_provided');
      return json(res, 200, provided);
    }
    if (docRequest && docRequest[2] === 'decide' && method === 'POST') return json(res, 200, await documentRequests.decide(user, caseId, docRequest[1], await readJson(req, 8192)));
    if (suffix === '/timeline') { if (method !== 'GET') throw new HttpError(405, 'METHOD_NOT_ALLOWED', 'Méthode non autorisée.'); return json(res, 200, await timeline.list(user, caseId)); }
    if (suffix === '/journal' && method === 'GET') return json(res, 200, await auditSeal.timeline(user, caseId));
    if (suffix === '/journal/verify' && method === 'GET') return json(res, 200, await auditSeal.verify(user, caseId));
    if (suffix === '/journal/seal' && method === 'POST') { fields(await readJson(req, 128, { allowEmpty: true }), []); return json(res, 201, await auditSeal.seal(user, caseId)); }
    if (suffix === '/generate' && method === 'GET') return json(res, 200, await generator.catalog(user, caseId));
    if (suffix === '/generate' && method === 'POST') return json(res, 201, await generator.generate(user, caseId, await readJson(req, 24 * 1024)));
    throw new HttpError(404, 'NOT_FOUND', 'Ressource introuvable.');
  }

  // Lot 94 : mise en ligne sans coupure. À l'arrêt (SIGTERM de Coolify), le serveur continue de répondre quelques
  // secondes pendant que le nouveau conteneur prend le relais : chaque réponse ferme sa connexion, puis le serveur se
  // ferme. Évite le 502 vu juste après une bascule.
  let draining = false;
  const app = createServer({ maxHeaderSize: 16384, requestTimeout: 30000, headersTimeout: 15000 }, (req, res) => {
    securityHeaders(res, req.url || '');
    if (draining) res.setHeader('Connection', 'close');
    const moved = domainRedirect({ host: req.headers.host, url: req.url, method: req.method }, env);
    if (moved) {
      res.writeHead(moved.status, { Location: moved.location, 'Cache-Control': 'public, max-age=3600', 'Content-Length': '0' });
      return res.end();
    }
    route(req, res).catch(error => {
      if (res.headersSent) return res.destroy();
      const safe = error instanceof HttpError ? error : new HttpError(500, 'INTERNAL_ERROR', 'Une erreur interne empêche cette opération.');
      json(res, safe.status, { error: { code: safe.code, message: safe.message, ...(safe.link ? { link: safe.link } : {}) } });
    });
  });
  app.drain = (ms = 0) => new Promise(resolve => {
    if (draining) return resolve();
    draining = true;
    setTimeout(async () => {
      await app.close(() => resolve());
      await app.closeIdleConnections();
      setTimeout(async () => await app.closeAllConnections(), 3000).unref();
    }, Math.max(0, ms));
  });
  app.isDraining = () => draining;
  // Lot 97 : une connexion inactive reste ouverte plus longtemps que chez le proxy (Traefik garde les siennes 90 s).
  // Sinon le serveur la ferme au moment où le proxy y envoie une requête, ce qui donne un 502 sans raison apparente.
  app.keepAliveTimeout = 95_000;
  app.maxRequestsPerSocket = 100;
  const dispose = async () => { await intake.clear(); await accounts.clear(); await browserSessions.clear(); await store.close(); };
  app.on('close', dispose);
  app.store = store;
  app.dispose = dispose;
  return app;
}

// Printed once at start, after the server listens: the same read-only report as `node tools/deploy-readiness.mjs`,
// so the deployment logs say what is missing without anyone opening a terminal. It never prints a secret value
// and never stops the server: a blocking item is a line in the log, the start itself is not refused here.
export async function startupReport(env = process.env, log = console.log) {
  try { log(`Préparation au déploiement (lecture seule) :\n${report(await readiness(env))}`); }
  catch (error) { log(`Préparation au déploiement : rapport indisponible (${error.message})`); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const host = process.env.HOST || '127.0.0.1';
  const port = Number(process.env.PORT || 8787);
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer between 1 and 65535');
  const app = createApp({ dbPath: process.env.DATABASE_PATH || join(HERE, '.data', 'platform.sqlite'), blobDir: process.env.BLOB_DIR || join(HERE, '.data', 'blobs') });
  await app.listen(port, host, async () => {
    try { await app.store.db.ready; } catch (error) { console.error(`Base de données indisponible : ${error.message}`); process.exit(1); }
    console.log(`BESOINAVOCAT portail : http://${host}:${port}; connexion TAKATAK ${identityConfiguration() ? 'configurée, contrat à valider' : 'indisponible'}`);
    await startupReport();
  });
  // Lot 94 : SIGTERM (arrêt par Coolify ou Docker) laisse 5 s de relais avant de fermer; SIGINT (Ctrl+C) ferme tout de suite.
  const drainMs = /^[0-9]{1,5}$/u.test(process.env.BESOINAVOCAT_DRAIN_MS || '') ? Number(process.env.BESOINAVOCAT_DRAIN_MS) : 5000;
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, async () => { await app.drain(signal === 'SIGTERM' ? drainMs : 0).then(() => process.exit(0)); });
}
