// D-059 (8 décembre 2026, ordre de Matt : « choix de langue mémorisé » et « le pop-up ne réapparaît jamais pour un client
// déjà inscrit ») : deux préférences gardées dans ce navigateur, et rien d'autre. Aucune donnée personnelle, aucun
// identifiant, aucun jeton, rien n'est envoyé au serveur (politique de confidentialité, section 9).
//   besoinavocat-lang    : « fr », « en » ou « es », la langue choisie sur l'accueil;
//   besoinavocat-inscrit : « 1 » après une première connexion, pour ne plus montrer l'offre d'inscription.
// app.js n'accède jamais lui-même au stockage du navigateur : il passe par cet objet, qui refuse toute autre clé ou valeur.
(() => {
  const ALLOWED = Object.freeze({ 'besoinavocat-lang': value => ['fr', 'en', 'es'].includes(value), 'besoinavocat-inscrit': value => value === '1' });
  const area = () => { try { return window.localStorage || null; } catch { return null; } };
  window.BesoinAvocatPrefs = Object.freeze({
    get(key) {
      if (!Object.hasOwn(ALLOWED, key)) return null;
      try { const value = area()?.getItem(key) ?? null; return value !== null && ALLOWED[key](value) ? value : null; } catch { return null; }
    },
    set(key, value) {
      if (!Object.hasOwn(ALLOWED, key) || !ALLOWED[key](value)) return false;
      const storage = area(); if (!storage) return false;
      try { storage.setItem(key, value); return true; } catch { return false; }
    },
  });
})();
