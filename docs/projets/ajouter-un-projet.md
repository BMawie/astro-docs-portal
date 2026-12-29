---
title: Ajouter un projet
description: Préparer le dépôt d'un projet et le déclarer dans le portail.
sidebar:
  order: 1
---

Pour quelques documents seulement, voir plutôt [Publier un document](./publier-un-document.md).

## 1. Préparer le dépôt du projet

Partir du modèle [astro-projet-vaudtax](https://github.com/BMawie/astro-projet-vaudtax),
ou créer un dossier `docs/` contenant au moins `index.md`.

## 2. Le prévisualiser

Depuis le dépôt du portail, avec le projet cloné à côté :

```bash
npm ci
PROJETS_LOCAUX="mon-projet=../mon-projet" npm run dev
```

Le projet doit déjà être déclaré (étape 3). La recherche ne fonctionne qu'après
`npm run build`, puis `npm run preview`.

## 3. Le déclarer

Ajouter une entrée dans `projects.yml`, à la racine du portail :

```yaml
- slug: mon-projet          # adresse : /mon-projet/, à ne plus changer ensuite
  label: Mon projet
  description: Une phrase qui dit à quoi sert le projet.
  domaine: Fiscalité        # regroupe les projets dans le sélecteur
  statut: Production        # facultatif
  repo: organisation/mon-projet
  ref: main                 # facultatif, « main » par défaut
  path: docs                # facultatif, « docs » par défaut
```

Proposer la modification dans une pull request. Le contrôle échoue si un lien est cassé.

## Ce que fait le portail

- Il convertit les liens relatifs. Un lien vers le code source pointe vers GitHub.
- Il reprend le premier titre `#` si l'en-tête `title` manque.
- Il ajoute la date de mise à jour et le lien de modification.
- Il ignore les fichiers `.mdx`, qui exécuteraient du code pendant la publication.

Le HTML et les scripts d'un projet s'exécutent sur le domaine du portail : n'ajouter
que des dépôts de confiance.
