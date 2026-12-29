// Chaque page existe aussi en Markdown : /vaudtax/metier/parcours.md
import type { APIRoute } from 'astro';
import { enMarkdown, listerPages, texte, type Page } from '../lib/portail';

export const getStaticPaths = async () =>
  (await listerPages()).map((page) => ({ params: { page: page.id }, props: { page } }));

export const GET: APIRoute<{ page: Page }> = ({ props, site }) => texte(enMarkdown(props.page, site), 'text/markdown');
