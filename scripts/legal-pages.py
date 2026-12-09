#!/usr/bin/env python3
"""Génère les pages publiques /confidentialite, /conditions et /suppression-compte du portail à partir de docs/legal/*.md.
Usage : python3 scripts/legal-pages.py   (sans dépendance; Markdown simple : titres, paragraphes, listes, gras, italique, code, liens)."""
import html, os, re, pathlib
ROOT = pathlib.Path(__file__).resolve().parent.parent
# (sources, page produite, titre, langue). 8 décembre 2026 : politique de confidentialité aussi en anglais et en espagnol
# (traductions; la version française fait foi), sélecteur FR/EN/ES sur chaque page et liens hreflang entre les versions.
PAGES = [('POLITIQUE-DE-CONFIDENTIALITE.md', 'confidentialite.html', 'Politique de confidentialité', 'fr'),
         ('PRIVACY-POLICY.md', 'privacy.html', 'Privacy policy', 'en'),
         ('POLITICA-DE-PRIVACIDAD.md', 'privacidad.html', 'Política de privacidad', 'es'),
         (('CONDITIONS-CLIENTS.md', 'CONDITIONS-AVOCATS.md'), 'conditions.html', 'Conditions d’utilisation', 'fr'),
         ('SUPPRESSION-DE-COMPTE.md', 'suppression-compte.html', 'Supprimer votre compte ou vos données', 'fr')]
# Les trois versions de la politique; les autres pages n'existent qu'en français : EN et ES mènent alors à l'accueil
# du portail dans cette langue (traduction de l'essentiel seulement, consigne du propriétaire du 6 décembre 2026).
PRIVACY = {'fr': '/confidentialite', 'en': '/privacy', 'es': '/privacidad'}
CHROME = {
    'fr': dict(html='fr-CA', pages='Pages', privacy='Confidentialité', terms='Conditions', help='Aide', portal='Portail', home='Portail BesoinAvocat', langs='Langue'),
    'en': dict(html='en-CA', pages='Pages', privacy='Privacy', terms='Terms (in French)', help='Help (in French)', portal='Portal', home='BesoinAvocat portal', langs='Language'),
    'es': dict(html='es', pages='Páginas', privacy='Privacidad', terms='Condiciones (en francés)', help='Ayuda (en francés)', portal='Portal', home='Portal BesoinAvocat', langs='Idioma'),
}

def lang_nav(lang, target):
    """Sélecteur FR/EN/ES toujours visible (HTML seul, sans script ni style en ligne)."""
    privacy_page = target in ('confidentialite.html', 'privacy.html', 'privacidad.html')
    links = []
    for code, label in (('fr', 'FR'), ('en', 'EN'), ('es', 'ES')):
        if privacy_page: href = PRIVACY[code]
        else: href = {'fr': '/' + target.removesuffix('.html'), 'en': '/?lang=en', 'es': '/?lang=es'}[code]
        current = ' aria-current="page"' if code == lang else ''
        hint = {'en': ' title="English"', 'es': ' title="Español"', 'fr': ' title="Français"'}[code]
        links.append(f'<a href="{href}" lang="{code}" hreflang="{code}"{hint}{current}>{label}</a>')
    return f'<nav class="langs" aria-label="{CHROME[lang]["langs"]}">' + ''.join(links) + '</nav>'


def inline(text):
    t = html.escape(text, quote=False)
    t = re.sub(r'\[([^\]]+)\]\(([^)\s]+)\)', lambda m: f'<a href="{html.escape(m.group(2))}">{m.group(1)}</a>', t)
    t = re.sub(r'`([^`]+)`', r'<code>\1</code>', t)
    t = re.sub(r'\*\*([^*]+)\*\*', r'<strong>\1</strong>', t)
    t = re.sub(r'(?<![*\w])\*([^*]+)\*(?!\*)', r'<em>\1</em>', t)
    # 8 décembre 2026 : le point final d'une phrase n'appartient plus à l'adresse (« support@takatak.ca. » donnait un lien faux).
    t = re.sub(r'[\w.+-]+@[\w-]+(?:\.[\w-]+)+', lambda m: f'<a href="mailto:{m.group(0)}">{m.group(0)}</a>', t)
    return t

def convert(md):
    out, para, lst = [], [], None
    def flush():
        nonlocal para, lst
        if para: out.append(f'<p>{inline(" ".join(para))}</p>'); para = []
        if lst is not None: out.append('<ul>' + ''.join(f'<li>{inline(i)}</li>' for i in lst) + '</ul>'); lst = None
    for line in md.splitlines():
        if not line.strip(): flush(); continue
        if line.startswith('#'):
            flush(); level = len(line) - len(line.lstrip('#')); out.append(f'<h{level}>{inline(line[level:].strip())}</h{level}>'); continue
        if re.match(r'^\s*- ', line):
            if para: out.append(f'<p>{inline(" ".join(para))}</p>'); para = []
            if lst is None: lst = []
            lst.append(line.split('- ', 1)[1]); continue
        if lst is not None and line.startswith('  '):
            lst[-1] += ' ' + line.strip(); continue
        if line.strip() == '---': flush(); continue
        if lst is not None: flush()
        para.append(line.strip())
    flush()
    return '\n'.join(out)

for source, target, title, lang in PAGES:
    sources = source if isinstance(source, tuple) else (source,)
    body = '\n'.join(convert((ROOT / 'docs/legal' / s).read_text(encoding='utf-8')) for s in sources)
    source = ' + '.join(sources)
    c = CHROME[lang]
    privacy = PRIVACY[lang]
    alternates = ''.join(f'\n  <link rel="alternate" hreflang="{code}" href="{href}">' for code, href in PRIVACY.items()) if target in ('confidentialite.html', 'privacy.html', 'privacidad.html') else ''
    page = f'''<!doctype html>
<html lang="{c['html']}">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="#f8f6ef">
  <title>{html.escape(title)} | BesoinAvocat</title>{alternates}
  <link rel="stylesheet" href="/aide.css">
  <script src="/app-mode.js" defer></script>
  <script src="/help-bubble.js" defer></script>
</head>
<body>
  <!-- Généré par scripts/legal-pages.py à partir de docs/legal/{source}. Ne pas modifier à la main. -->
  <header class="top">
    <div class="wrap">
      <a href="{'/' if lang == 'fr' else '/?lang=' + lang}" aria-label="{c['home']}"><img src="/brand/besoinavocat-logo.png" width="204" height="36" alt="BesoinAvocat"></a>
      <nav aria-label="{c['pages']}"><a href="{privacy}">{c['privacy']}</a><a href="/conditions">{c['terms']}</a><a href="/aide">{c['help']}</a></nav>
      {lang_nav(lang, target)}
    </div>
  </header>
  <main class="wrap legal">
{body}
  </main>
  <footer><div class="wrap">BesoinAvocat · <a href="{privacy}">{c['privacy']}</a> · <a href="/conditions">{c['terms']}</a> · <a href="/aide">{c['help']}</a> · <a href="{'/' if lang == 'fr' else '/?lang=' + lang}">{c['portal']}</a></div></footer>
</body>
</html>
'''
    # LEGAL_PAGES_OUT (tests) : écrire ailleurs pour comparer avec les pages publiées sans les toucher.
    out_dir = pathlib.Path(os.environ['LEGAL_PAGES_OUT']) if os.environ.get('LEGAL_PAGES_OUT') else ROOT / 'platform/public'
    (out_dir / target).write_text(page, encoding='utf-8')
    print('écrit', target)
