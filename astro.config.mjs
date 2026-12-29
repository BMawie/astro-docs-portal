import { existsSync, readFileSync } from 'node:fs';
import starlight from '@astrojs/starlight';
import mermaid from 'astro-mermaid';
import { defineConfig } from 'astro/config';
import liens from 'starlight-links-validator';
import { BASE, SITE, STRICT, TITRE } from './portail.config.mjs';

const donnees = new URL('./src/generated/portail.json', import.meta.url);
if (!existsSync(donnees)) throw new Error('Lancez d\'abord « npm run sync ».');
const { projets } = JSON.parse(readFileSync(donnees, 'utf8'));

export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [
    mermaid({ autoTheme: true, enableLog: false }),
    starlight({
      title: TITRE,
      description: 'Documentation des projets de la DGNSI : métier, architecture, exploitation et référence.',
      favicon: '/favicon.svg',
      locales: { root: { label: 'Français', lang: 'fr' } },
      customCss: ['@fontsource-variable/public-sans', './src/styles/portail.css'],
      // Un groupe par projet. src/routeData.ts n'affiche que celui du projet courant.
      sidebar: projets.map(({ slug, menu }) => ({ label: slug, items: menu })),
      routeMiddleware: './src/routeData.ts',
      components: {
        PageTitle: './src/components/PageTitle.astro',
        Sidebar: './src/components/Sidebar.astro',
        SocialIcons: './src/components/LiensEntete.astro',
      },
      plugins: STRICT ? [liens({ exclude: [`${BASE}fichiers/**`, `${BASE}**/*.md`, `${BASE}*.txt`, `${BASE}*.json`] })] : [],
    }),
  ],
});
