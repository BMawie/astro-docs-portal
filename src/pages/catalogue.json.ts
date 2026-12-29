// Catalogue structuré, pour un moteur de recherche, un RAG ou un script.
import type { APIRoute } from 'astro';
import { lien, listerPages, texte } from '../lib/portail';

export const GET: APIRoute = async ({ site }) => {
  const url = (chemin: string) => new URL(lien(chemin), site).href;
  const pages = (await listerPages()).map((p) => ({
    id: p.id,
    projet: p.projet.slug,
    domaine: p.projet.domaine || undefined,
    section: p.section || undefined,
    titre: p.titre,
    description: p.description || undefined,
    url: url(`${p.id}/`),
    markdown: url(`${p.id}.md`),
    misAJour: p.misAJour?.toISOString(),
  }));
  return texte(JSON.stringify({ pages }, null, 2), 'application/json');
};
