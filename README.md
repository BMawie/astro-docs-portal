# Portail de documentation

Portail [Astro Starlight](https://starlight.astro.build) qui réunit la documentation de
plusieurs dépôts GitHub. Chaque projet garde sa documentation dans son dossier `docs/` ;
le portail la récupère, la convertit et la publie en un seul site statique.

Les petits projets sans dépôt propre sont dans
[astro-docs-contributions](https://github.com/BMawie/astro-docs-contributions) : un dossier y est un projet.

Modèle pour un nouveau projet : [astro-projet-vaudtax](https://github.com/BMawie/astro-projet-vaudtax).

## Démarrer

Prérequis : Node.js 22.12 ou plus, et Git.

```bash
npm ci
npm run dev
```

| Commande | Effet |
|---|---|
| `npm run dev` | Récupère les projets et lance le site en local (sans la recherche) |
| `npm run build` | Récupère les projets et génère `dist/`, avec la recherche |
| `npm run preview` | Sert `dist/` en local |
| `npm run sync` | Récupère seulement les projets |
| `npm test` | Teste la conversion des pages |

| Variable | Rôle |
|---|---|
| `PROJETS_LOCAUX` | Lire un projet depuis un dossier : `vaudtax=../astro-projet-vaudtax`, `contributions=../astro-docs-contributions` |
| `STRICT=1` | Échouer si un lien est cassé |
| `GIT_TOKEN` | Lire des dépôts privés |
| `SITE_URL`, `BASE_PATH` | Adresse et sous-chemin de publication |

## Organisation

| Emplacement | Rôle |
|---|---|
| `projects.yml` | Projets agrégés, libellés et ordre des sections |
| `docs/` | Aide du portail, écrite comme la documentation d'un projet |
| `scripts/` | Récupération et conversion des projets |
| `src/components/` | Accueil, liste des pages, menu, fil d'Ariane |
| `src/pages/` | Sorties pour les IA : `.md`, `llms.txt`, `catalogue.json` |
| `src/styles/portail.css` | Couleurs et typographie |

`src/content/docs/<projet>/`, `src/generated/` et `public/fichiers/` sont générés :
ne pas les modifier.

- [Publier un document, sans Git](docs/projets/publier-un-document.md)
- [Ajouter un projet](docs/projets/ajouter-un-projet.md)
- [Publier automatiquement](docs/projets/publication-automatique.md)
- [Utiliser avec une IA](docs/utiliser-avec-une-ia.md)

## Publier

Le workflow `portail.yml` construit et publie le site sur GitHub Pages à chaque modification
et chaque nuit. À faire une seule fois : *Settings → Pages → Source*, choisir **GitHub Actions**.

Pour suspendre la publication, créer la variable `PUBLIER_PAGES` = `false` dans
*Settings → Secrets and variables → Actions → Variables*.

Sauf avec GitHub Enterprise Cloud, un site GitHub Pages est **public**. Pour une
documentation interne, héberger `dist/` derrière une authentification et définir
`SITE_URL` et `BASE_PATH` (`/` pour la racine d'un domaine).

Si un projet ne peut pas être récupéré, le build échoue et la version en ligne est conservée.
Une contribution mal remplie est seulement écartée, avec un avertissement dans le workflow.

## Bandeau

Le bandeau « Démonstration, contenu fictif » se modifie ou se retire avec `BANDEAU`, dans
`portail.config.mjs`. Le retirer quand les projets d'exemple sont remplacés.

## Identité visuelle

Le vert est une approximation, à remplacer par la valeur de la charte graphique de l'État
de Vaud dans `src/styles/portail.css`. Aucun logo officiel n'est inclus.
