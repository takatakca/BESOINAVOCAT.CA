// Pages d'aide et pages légales ouvertes depuis la version Amazon de l'app native (adresse avec ?app=amazon).
// Amazon exige que les abonnements numériques passent par son achat intégré (refus du 1er décembre 2026) :
// dans ce mode, la page garde son texte, mais aucun lien ne mène au portail, aux forfaits ou à l'inscription,
// où les forfaits se paient par carte. Les liens vers les autres pages d'aide gardent le mode.
(() => {
  let amazon = false;
  try { amazon = new URLSearchParams(location.search).get('app') === 'amazon'; } catch { amazon = false; }
  if (!amazon) return;
  const KEEP = new Set(['/aide', '/aide/', '/aide/zoom', '/conditions', '/confidentialite', '/privacy', '/privacidad', '/suppression-compte']);
  document.documentElement.dataset.app = 'amazon';
  for (const link of document.querySelectorAll('a[href]')) {
    if (link.getAttribute('href').startsWith('#')) continue; // ancre dans la même page
    let url;
    try { url = new URL(link.getAttribute('href'), location.href); } catch { continue; }
    if (url.origin !== location.origin) continue; // courriel, téléphone et sites externes : inchangés
    if (KEEP.has(url.pathname)) { url.searchParams.set('app', 'amazon'); link.setAttribute('href', `${url.pathname}${url.search}${url.hash}`); continue; }
    link.removeAttribute('href'); // portail, forfaits, inscription : plus cliquables dans l'app Amazon
  }
  const main = document.querySelector('main');
  if (!main) return;
  const note = document.createElement('p');
  note.className = 'card';
  note.setAttribute('role', 'note');
  const notices = {
    fr: 'Dans l’application BesoinAvocat de l’Amazon Appstore, les forfaits s’achètent uniquement par l’achat intégré d’Amazon, aux prix affichés dans l’application. Le renouvellement et l’annulation se gèrent dans votre compte Amazon.',
    en: 'In the Amazon Appstore version of BesoinAvocat, you can only buy plans through Amazon in-app purchasing at the prices shown in the app. You can manage renewals and cancellations in your Amazon account.',
    es: 'En la versión de BesoinAvocat de Amazon Appstore, los planes solo se pueden comprar mediante el sistema de compras integradas de Amazon, a los precios que se muestran en la aplicación. Puede gestionar las renovaciones y cancelaciones en su cuenta de Amazon.',
  };
  const language = document.documentElement.lang.toLowerCase().split('-')[0];
  note.lang = Object.hasOwn(notices, language) ? language : 'fr';
  note.textContent = notices[note.lang];
  main.prepend(note);
})();
