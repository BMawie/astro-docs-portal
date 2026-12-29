import { defineRouteMiddleware } from '@astrojs/starlight/route-data';
import { BANDEAU } from '../portail.config.mjs';
import { lien, situer } from './lib/portail';

export const onRequest = defineRouteMiddleware((contexte) => {
  const route = contexte.locals.starlightRoute;
  if (BANDEAU) route.entry.data.banner = { content: BANDEAU };

  const { projet } = situer(route.id);
  if (!projet) return;

  // Le menu se limite au projet courant ; le sélecteur permet d'en changer.
  const groupe = route.sidebar.find((e) => e.type === 'group' && e.label === projet.slug);
  if (groupe?.type === 'group') route.sidebar = groupe.entries;

  // « Précédent » et « Suivant » ne sortent pas du projet.
  const racine = lien(`${projet.slug}/`);
  for (const sens of ['prev', 'next'] as const) {
    if (!route.pagination[sens]?.href.startsWith(racine)) route.pagination[sens] = undefined;
  }

  // Le titre de l'onglet et les métadonnées indiquent le projet.
  const titre = route.head.find((h) => h.tag === 'title');
  if (titre && route.id !== projet.slug) titre.content = titre.content?.replace(' | ', ` · ${projet.label} | `);

  route.head.push({
    tag: 'link',
    attrs: { rel: 'alternate', type: 'text/markdown', href: lien(`${route.id}.md`) },
  });
});
