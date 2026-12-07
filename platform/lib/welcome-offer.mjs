// Rabais nouveau client affiché dans la fenêtre d'inscription de l'accueil (consigne du propriétaire, 7 décembre 2026).
// Jamais de montant inventé : l'offre n'existe que si BESOINAVOCAT_WELCOME_OFFER_PERCENT (entier de 1 à 90) et
// BESOINAVOCAT_WELCOME_OFFER_CODE (le code promotionnel créé dans Stripe, 3 à 24 lettres, chiffres ou tirets) sont posés.
// Le paiement Stripe accepte déjà les codes promotionnels (allow_promotion_codes, lib/billing.mjs).
export function welcomeOfferConfiguration(env = process.env) {
  const percentText = typeof env.BESOINAVOCAT_WELCOME_OFFER_PERCENT === 'string' ? env.BESOINAVOCAT_WELCOME_OFFER_PERCENT.trim() : '';
  const code = typeof env.BESOINAVOCAT_WELCOME_OFFER_CODE === 'string' ? env.BESOINAVOCAT_WELCOME_OFFER_CODE.trim().toUpperCase() : '';
  if (!/^\d{1,2}$/u.test(percentText) || !/^[A-Z0-9][A-Z0-9-]{2,23}$/u.test(code)) return null;
  const percent = Number(percentText);
  return percent >= 1 && percent <= 90 ? Object.freeze({ percent, code }) : null;
}
