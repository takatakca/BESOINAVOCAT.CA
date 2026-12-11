// D-056. Use the site's own taxonomy, not keywords inferred from an article or a city.
const domains = new Map(Object.entries({
  'Criminel et pénal': 'criminal', 'Affaires': 'business', 'Famille et jeunesse': 'family',
  'Immigration et citoyenneté': 'immigration', 'Immobilier': 'real-estate', 'Travail': 'employment',
  'Succession': 'estates', 'Responsabilité civile': 'liability', 'Civil (général)': 'civil',
  'Logement': 'housing', 'Fiscalité et taxes': 'tax', 'Administratif': 'administrative',
  'Faillite et insolvabilité': 'insolvency', 'Municipal': 'municipal', 'Droits et libertés': 'rights',
  'Autres': 'other'
}));

export function domainsOf(home) {
  const byPath = new Map();
  const start = home.indexOf('data-elementor-type="footer"');
  if (start < 0) return byPath;
  const footer = home.slice(start).split(/<\/footer>|data-elementor-type="popup"/i, 1)[0];
  let domain;
  for (const m of footer.matchAll(/<h[1-6]\b[^>]*\belementor-heading-title\b[^>]*>([\s\S]*?)<\/h[1-6]>|<a\b[^>]*\shref=["']([^"']+)["']/gi)) {
    // Each heading contains its own link. An unrelated heading (e.g. regions) ends the group.
    if (m[1] !== undefined) domain = domains.get(m[1].replace(/<[^>]*>/g, '').replace(/\s+/g, ' ').trim());
    const href = m[2] || m[1]?.match(/\shref=["']([^"']+)["']/i)?.[1];
    if (!domain || !href || !/^(?:https?:\/\/(?:www\.)?besoinavocat\.ca)?\/(?!\/)/i.test(href)) continue;
    let path = new URL(href, 'https://besoinavocat.ca').pathname.replace(/\/?$/, '/');
    if (path === '/avocat-aide-juridique/') path = '/avocat-aide-juridique-2/';
    if (path !== '/' && !byPath.has(path)) byPath.set(path, domain);
  }
  return byPath;
}
