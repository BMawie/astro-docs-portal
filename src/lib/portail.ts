import { getCollection } from 'astro:content';
import { BANDEAU } from '../../portail.config.mjs';
import donnees from '../generated/portail.json';

export interface Projet {
  slug: string;
  label: string;
  description: string;
  domaine: string;
  statut: string;
  repo: string;
  interne: boolean;
  /** Vient du dépôt de contributions. */
  contribution: boolean;
  pages: number;
}

export const projets = donnees.projets as unknown as Projet[];
export const sections = donnees.sections as Record<string, string>;

const BASE = import.meta.env.BASE_URL.replace(/\/*$/, '/');
export const lien = (chemin = '') => BASE + chemin;

export const libelleSection = (nom: string) =>
  sections[nom] ?? nom.charAt(0).toUpperCase() + nom.slice(1).replaceAll('-', ' ');

/** Projet et dossiers parents d'une page, d'après son identifiant. */
export function situer(id: string) {
  const [slug, ...reste] = id.split('/');
  return { projet: projets.find((p) => p.slug === slug), dossiers: reste.slice(0, -1), section: reste[0] };
}

/** Toutes les pages issues des projets, dans l'ordre des projets et des sections. */
export async function listerPages() {
  const ordre = Object.keys(sections);
  const rang = (s: string) => (ordre.includes(s) ? ordre.indexOf(s) : s ? ordre.length : -1);
  const pages = (await getCollection('docs')).flatMap((entree) => {
    const { projet } = situer(entree.id);
    if (!projet) return [];
    const segments = entree.id.split('/');
    // Une page à la racine d'un projet n'a pas de section, sauf l'accueil d'un dossier.
    const estDossier = segments.length === 2 && entree.filePath?.endsWith('/index.md');
    const section = segments.length > 2 || estDossier ? segments[1]! : '';
    const { title, description = '', lastUpdated } = entree.data;
    return [{
      id: entree.id,
      projet,
      section,
      titre: title,
      description,
      misAJour: lastUpdated instanceof Date ? lastUpdated : undefined,
      corps: entree.body ?? '',
      ordre: entree.data.sidebar?.order ?? Infinity,
    }];
  });
  return pages.sort((a, b) =>
    projets.indexOf(a.projet) - projets.indexOf(b.projet) ||
    rang(a.section) - rang(b.section) ||
    a.section.localeCompare(b.section, 'fr') ||
    a.id.split('/').length - b.id.split('/').length ||
    (a.ordre === b.ordre ? a.titre.localeCompare(b.titre, 'fr') : a.ordre - b.ordre));
}

export type Page = Awaited<ReturnType<typeof listerPages>>[number];

/** Version Markdown d'une page, autonome : contexte en tête et liens absolus. */
export function enMarkdown(page: Page, site: URL | undefined) {
  const absolu = (chemin: string) => new URL(chemin, site).href;
  const corps = page.corps.replaceAll(`](${BASE}`, `](${absolu(BASE)}`).replaceAll(`](<${BASE}`, `](<${absolu(BASE)}`).trim();
  return [
    `# ${page.titre}`,
    BANDEAU && `**${BANDEAU}**`,
    page.description && `> ${page.description}`,
    [
      `- Projet : ${page.projet.label}`,
      page.section && `- Section : ${libelleSection(page.section)}`,
      `- Source : ${absolu(lien(`${page.id}/`))}`,
      page.misAJour && `- Mis à jour : ${page.misAJour.toISOString().slice(0, 10)}`,
    ].filter(Boolean).join('\n'),
    corps,
  ].filter(Boolean).join('\n\n') + '\n';
}

export const texte = (contenu: string, type = 'text/plain') =>
  new Response(contenu, { headers: { 'Content-Type': `${type}; charset=utf-8` } });
