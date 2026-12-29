// Toute la documentation d'un projet en un seul fichier.
import type { APIRoute } from 'astro';
import { enMarkdown, listerPages, projets, texte } from '../../lib/portail';

export const getStaticPaths = () => projets.map((p) => ({ params: { projet: p.slug } }));

export const GET: APIRoute = async ({ params, site }) =>
  texte((await listerPages())
    .filter((p) => p.projet.slug === params.projet)
    .map((p) => enMarkdown(p, site))
    .join('\n---\n\n'));
