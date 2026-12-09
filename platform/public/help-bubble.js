// 7 décembre 2026 : bulle d'aide discrète en bas à droite sur les pages publiques (consigne du propriétaire pour tous
// les sites). L'accueil du portail a déjà la sienne (« Besoin d'aide ? », app.js) : celle-ci ne s'ajoute qu'aux pages
// d'aide, légales, de l'annuaire et de la demande guidée (/securite et /forfaits restent sans script). Aucun appel réseau, aucun stockage navigateur.
// Styles posés par le DOM (la politique de sécurité interdit les styles en ligne dans le HTML).
// 8 décembre 2026 : au format téléphone, la bulle s'efface tant qu'elle couvre un bouton, un lien ou un champ,
// puis revient dès que la place est libre. Vaut aussi pour la bulle du portail (#help-dock, app.js).
(() => {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function' || typeof window.MutationObserver !== 'function' || !document.body) return;
  const narrow = window.matchMedia('(max-width: 760px)');
  const BUBBLES = '#help-dock .help-fab, #help-dock .guide-avatar, #ba-help-bubble > button';
  const ACTIONS = 'a[href], button, input, select, textarea, summary, label';
  const covers = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0;
  const update = () => {
    const bubbles = [...document.querySelectorAll(BUBBLES)];
    if (!bubbles.length) return;
    // Menu ou guide ouvert, ou bulle au clavier : on ne la retire jamais sous la main de la personne.
    const inUse = bubbles.some(b => b.getAttribute('aria-expanded') === 'true' || b === document.activeElement);
    let blocked = false;
    if (narrow.matches && !inUse) {
      const boxes = bubbles.map(b => b.getBoundingClientRect()).filter(r => r.width);
      for (const el of document.querySelectorAll(ACTIONS)) {
        if (el.closest('#help-dock, #ba-help-bubble')) continue;
        const r = el.getBoundingClientRect();
        if (r.width && boxes.some(box => covers(r, box)) && window.getComputedStyle(el).visibility !== 'hidden') { blocked = true; break; }
      }
    }
    for (const b of bubbles) { b.style.opacity = blocked ? '0' : ''; b.style.pointerEvents = blocked ? 'none' : ''; }
  };
  let timer = 0;
  const schedule = () => { if (!timer) timer = window.setTimeout(() => { timer = 0; update(); }, 80); };
  for (const type of ['scroll', 'resize', 'focusin', 'focusout', 'transitionend', 'animationend', 'load']) window.addEventListener(type, schedule, true);
  new window.MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['hidden', 'open', 'class', 'aria-expanded'] });
  schedule();
})();
(() => {
  // L'accueil du portail a sa propre bulle (#help-dock).
  if (document.getElementById('ba-help-bubble') || document.getElementById('help-dock')) return;
  let amazon = false;
  try { amazon = new URLSearchParams(location.search).get('app') === 'amazon'; } catch { amazon = false; }
  const fr = !/^en\b/u.test(document.documentElement.lang || 'fr');
  const t = (frText, enText) => (fr ? frText : enText);
  const links = amazon
    ? [['/aide?app=amazon', t('Centre d’aide', 'Help centre')]]
    : [['/aide', t('Centre d’aide', 'Help centre')], ['/securite', t('Se protéger de la fraude', 'Protect yourself from fraud')], ['/', t('Accueil du portail', 'Portal home')]];
  const set = (node, styles) => Object.assign(node.style, styles);
  const wrap = document.createElement('div');
  wrap.id = 'ba-help-bubble';
  set(wrap, { position: 'fixed', right: '18px', bottom: 'calc(18px + env(safe-area-inset-bottom, 0px))', zIndex: '40', display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '8px', fontFamily: 'inherit' });
  const panel = document.createElement('nav');
  panel.id = 'ba-help-panel';
  panel.hidden = true;
  panel.setAttribute('aria-label', t('Aide', 'Help'));
  set(panel, { minWidth: '220px', padding: '8px', borderRadius: '14px', background: '#fffdf8', color: '#14213d', border: '1px solid rgb(20 33 61 / 14%)', boxShadow: '0 14px 30px -12px rgb(20 33 61 / 45%)' });
  const title = document.createElement('p');
  title.textContent = t('Besoin d’aide ?', 'Need help?');
  set(title, { margin: '4px 8px 6px', fontWeight: '650', fontSize: '14px' });
  panel.append(title);
  for (const [href, label] of links) {
    const a = document.createElement('a');
    a.href = href; a.textContent = label;
    set(a, { display: 'block', padding: '9px 10px', borderRadius: '9px', color: 'inherit', textDecoration: 'none', fontSize: '14px' });
    a.addEventListener('mouseenter', () => { a.style.background = 'rgb(20 33 61 / 6%)'; });
    a.addEventListener('mouseleave', () => { a.style.background = 'transparent'; });
    panel.append(a);
  }
  const note = document.createElement('p');
  note.textContent = t('Aucun conseil juridique.', 'No legal advice.');
  set(note, { margin: '6px 10px 4px', fontSize: '12px', color: '#5b6475' });
  panel.append(note);
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '?';
  button.setAttribute('aria-label', t('Besoin d’aide ?', 'Need help?'));
  button.setAttribute('aria-controls', 'ba-help-panel');
  button.setAttribute('aria-expanded', 'false');
  set(button, { width: '44px', height: '44px', border: '0', borderRadius: '999px', background: 'rgb(20 33 61 / 88%)', color: '#fff', fontSize: '20px', fontWeight: '700', lineHeight: '1', cursor: 'pointer', boxShadow: '0 10px 22px -10px rgb(20 33 61 / 70%)' });
  const toggle = open => { panel.hidden = !open; button.setAttribute('aria-expanded', open ? 'true' : 'false'); };
  button.addEventListener('click', () => toggle(panel.hidden));
  document.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) { toggle(false); button.focus(); } });
  document.addEventListener('click', event => { if (!panel.hidden && !wrap.contains(event.target)) toggle(false); });
  wrap.append(panel, button);
  document.body.append(wrap);
})();
