// Only reviewed transformations of the archived copy belong here. Keep www/site byte-identical.
import { editorial } from './editorial.mjs';
import { frenchConsent } from './consent.mjs';
import { languageOf, withSearchMetadata } from './seo.mjs';

export function publicPage(source, path, portal) {
  let html = editorial(source, path);
  const french = languageOf(html) !== 'en-CA';
  html = html.replace(/<a href="#">Become a partner<\/a>/g,
    '<a href="/professionnels/">' + (french ? 'Espace professionnels' : 'For professionals') + '</a>')
    .replace(/<a href="(?:https:\/\/besoinavocat\.ca)?\/">(?=\s*<img\b[^>]*wp-image-26\b)/g,
      '<a href="/" aria-label="' + (french ? 'BesoinAvocat, accueil' : 'BesoinAvocat home') + '">')
    .replace(/(\shref=["'])(?:https:\/\/besoinavocat\.ca)?\/avocat-aide-juridique\/?(["'])/g, '$1/avocat-aide-juridique-2/$2');
  if (french) {
    html = frenchConsent(html).replace(/Skip to content/g, 'Aller au contenu')
      .replace('aria-label="Close"', 'aria-label="Fermer"')
      .replace('alt="Re-consent"', 'alt="Modifier mes choix de témoins"');
  }
  if (path === '/professionnels/') {
    html = html.replace(/(<a\b[^>]*\belementor-button\b[^>]*\shref=")#(")/g,
      '$1' + new URL('/demande?role=professional', portal).href + '$2');
  }
  // Some imported Elementor buttons have a label and role but no destination.
  html = html.replace(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi, (all, attrs, content) => {
    if (!/\belementor-button\b/.test(attrs) || /\shref=["'](?!#?["'])/.test(attrs)) return all;
    const label = content.replace(/<[^>]+>/g, '').trim().toLowerCase();
    if (!/^(find my lawyer|trouver mon avocat|parler à un avocat|contacte-nous)/.test(label)) return all;
    const destination = new URL('/demande', portal);
    if (label === 'find my lawyer') destination.searchParams.set('lang', 'en');
    if (label === 'contacte-nous') destination.searchParams.set('role', 'professional');
    const link = attrs.replace(/\s(?:role="button"|href=["']#?["'])/g, '');
    return '<a' + link + ' href="' + destination.href + '">' + content + '</a>';
  });
  // The avatar in the archive is decorative. Do not request a remote src or srcset.
  html = html.replace(/<img\b[^>]*https:\/\/secure\.gravatar\.com\/[^>]*>/gi, '');
  if (path === '/404.html' || path.startsWith('/author/') || path.startsWith('/category/')) {
    html = html.replace(/<form\b[^>]*role="search"[^>]*>[\s\S]*?<\/form>/gi,
      '<nav aria-label="Liens utiles"><a href="/">Accueil</a> · <a href="/faq/">Questions fréquentes</a></nav>')
      .replace('Page not found &#8211;', 'Page introuvable &#8211;')
      .replace('This page doesn&#039;t seem to exist.', 'Page introuvable')
      .replace('It looks like the link pointing here was faulty. Maybe try searching?', 'Vérifiez l’adresse ou choisissez une autre page.');
  }
  // The original AJAX handler makes an unsuccessful request to the host. Keep the settings and core only.
  html = html.replace(/<script\b[^>]*\bid="cookieadmin_pro_js-js"[^>]*><\/script>/gi, '')
    .replace(/<script\b[^>]*\bid="cookieadmin_js-js"[^>]*><\/script>/i,
      '$&\n<script src="/assets/consent-local.js"></script>')
    .replace(/<script id="wp-emoji-settings"[^>]*>[\s\S]*?<\/script>\s*<script type="module">(?=[^<]*wp-emoji-settings)[\s\S]*?<\/script>/i, '')
    .replace(/<script\b[^>]*\bid="(?:metform-app|cute-alert|htm|som_reset_password_script)-js"[^>]*><\/script>/gi, '');
  if (path.endsWith('/') && /rel=["']canonical["']/.test(html)) {
    html = withSearchMetadata(html, path);
  } else {
    html = html.replace(/<html\b([^>]*)\blang="[^"]*"/i, '<html$1lang="' + (french ? 'fr-CA' : 'en-CA') + '"');
  }
  return html;
}
