// The native app talks to the same portal and the same accounts as the website. Nothing here is secret.
import Constants from 'expo-constants';
import { isAmazonBuild } from '../../modules/amazon-iap';

const extra = (Constants.expoConfig?.extra ?? {}) as { portalOrigin?: string };

export const PORTAL_ORIGIN = extra.portalOrigin ?? 'https://portail.besoinavocat.ca';
export const SESSION_COOKIE = '__Host-ba_session';
// Version Amazon : les pages d'aide et légales s'ouvrent avec ?app=amazon; le portail (public/app-mode.js) y retire
// alors tout lien vers les forfaits payés par carte, car Amazon exige son achat intégré.
const PAGE_MODE = isAmazonBuild ? '?app=amazon' : '';
export const LINKS = {
  privacy: `${PORTAL_ORIGIN}/confidentialite${PAGE_MODE}`,
  terms: `${PORTAL_ORIGIN}/conditions${PAGE_MODE}`,
  deleteAccount: `${PORTAL_ORIGIN}/suppression-compte${PAGE_MODE}`,
  help: `${PORTAL_ORIGIN}/aide${PAGE_MODE}`,
  web: PORTAL_ORIGIN,
  barreau: 'https://www.barreau.qc.ca/fr/trouver-un-avocat/',
  educaloi: 'https://educaloi.qc.ca/',
};
