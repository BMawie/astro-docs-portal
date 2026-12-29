---
title: Publier automatiquement
description: Mettre à jour le portail dès qu'un projet modifie sa documentation.
sidebar:
  order: 2
---

Sans configuration, le portail se met à jour chaque nuit. Pour une publication
immédiate, le projet prévient le portail à chaque modification.

## Prérequis

Une GitHub App installée sur le portail, avec le droit **Contents : lecture et
écriture**. Dans chaque projet (ou dans l'organisation), définir :

- la variable `DOCS_APP_ID` ;
- le secret `DOCS_APP_PRIVATE_KEY`.

## Workflow du projet

Créer `.github/workflows/docs.yml` dans le dépôt du projet :

```yaml
name: Publier la documentation
on:
  push:
    branches: [main]
    paths: ['docs/**']

permissions: {}

jobs:
  prevenir:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/create-github-app-token@v3
        id: app
        with:
          app-id: ${{ vars.DOCS_APP_ID }}
          private-key: ${{ secrets.DOCS_APP_PRIVATE_KEY }}
          owner: BMawie
          repositories: astro-docs-portal
      - run: gh api repos/BMawie/astro-docs-portal/dispatches -f event_type=docs-modifiees
        env:
          GH_TOKEN: ${{ steps.app.outputs.token }}
```

## Projets privés

Pour lire des dépôts privés, installer aussi l'App sur ces projets et définir la même
variable et le même secret dans le dépôt du portail.
