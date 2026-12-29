// Plan du portail pour les IA, au format https://llmstxt.org
import type { APIRoute } from 'astro';
import { BANDEAU, TITRE } from '../../portail.config.mjs';
import { libelleSection, lien, listerPages, projets, texte } from '../lib/portail';

export const GET: APIRoute = async ({ site }) => {
  const url = (chemin: string) => new URL(lien(chemin), site).href;
  const pages = await listerPages();
  const blocs = projets.map((p) => [
    `## ${p.label}`,
    '',
    p.description,
    '',
    `- [${p.label}, documentation complète](${url(`${p.slug}/llms-full.txt`)}): toutes les pages en un seul fichier`,
    ...pages.filter((page) => page.projet === p).map((page) =>
      `- [${page.section ? `${libelleSection(page.section)} : ` : ''}${page.titre}](${url(`${page.id}.md`)})${page.description ? `: ${page.description}` : ''}`),
  ].join('\n'));
  return texte([
    `# ${TITRE}`,
    '> Documentation des projets de la DGNSI, regroupée par projet puis par section.',
    ...(BANDEAU ? [`**${BANDEAU}**`] : []),
    `Chaque page est disponible en Markdown en remplaçant la barre finale de son adresse par \`.md\`. Le catalogue structuré est dans [catalogue.json](${url('catalogue.json')}).`,
    ...blocs,
  ].join('\n\n') + '\n');
};
