// Secret partagé du courriel de code par produit (format Standard Webhooks de Supabase : « v1,whsec_<base64> »).
// Module minuscule, sans dépendance, pour que la connexion (browser-session) et l'envoi (auth-email) lisent la même règle.
export function hookSecretKey(value) {
  if (typeof value !== 'string') return null;
  const match = /^(?:v1,)?whsec_([A-Za-z0-9+/]{24,}={0,2})$/u.exec(value.trim());
  if (!match) return null;
  const key = Buffer.from(match[1], 'base64');
  return key.length >= 16 ? key : null;
}
