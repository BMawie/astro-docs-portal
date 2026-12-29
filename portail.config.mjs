// Réglages d'hébergement, partagés par la synchronisation et par Astro.
const base = (process.env.BASE_PATH ?? '/').replace(/^\/*|\/*$/g, '');

export const TITRE = 'Documentation DGNSI';
/** Bandeau affiché sur toutes les pages et repris dans les versions pour IA. Vide : pas de bandeau. */
export const BANDEAU = 'Démonstration, contenu fictif';
export const SITE = process.env.SITE_URL || 'http://localhost:4321';
/** Toujours entouré de barres obliques : « / » ou « /portail/ ». */
export const BASE = base ? `/${base}/` : '/';
/** En mode strict, un lien cassé fait échouer le build. */
export const STRICT = process.env.STRICT === '1';
