---
title: Publier un document
description: Ajouter un petit projet et ses documents depuis le navigateur, sans connaître Git.
sidebar:
  order: 0
---

Pour publier quelques documents Word, PDF ou Markdown, il n'est pas nécessaire de créer un
dépôt. Tout passe par le dépôt commun
[astro-docs-contributions](https://github.com/BMawie/astro-docs-contributions), depuis le
navigateur. Il faut seulement un compte GitHub.

> **Ce dépôt est public.** Un fichier envoyé est visible par tout le monde, même avant sa
> validation. N'y mettez rien d'interne, de personnel ou de confidentiel.

## Ajouter un projet

1. Créez un dossier au nom du projet, avec vos documents.
2. Ajoutez-y [`projet.yml`](https://github.com/BMawie/astro-docs-contributions/blob/main/_modele/projet.yml)
   et complétez-le : nom, description, responsable, date de révision.
3. Ouvrez la [page d'envoi](https://github.com/BMawie/astro-docs-contributions/upload/main) et
   glissez-y le dossier entier.
4. Cliquez sur **Propose changes**, puis sur **Create pull request**.

Les fichiers sont contrôlés automatiquement, puis relus par une personne responsable. Après
validation, ils paraissent à la prochaine mise à jour du portail.

## Ce que devient chaque fichier

| Fichier | Dans le portail |
|---|---|
| Word, Markdown | Page web, trouvée par la recherche |
| PDF, Excel, PowerPoint, OpenDocument, CSV, texte | Fichier à télécharger |
| HTML, SVG, autres formats | Refusé |

La page d'accueil du projet est créée automatiquement. Elle liste les documents, le
responsable et la date de révision, et signale quand cette date est dépassée.

## Quand préférer un dépôt dédié

Pour un projet applicatif, avec du code, une architecture et une exploitation à documenter,
voir [Ajouter un projet](./ajouter-un-projet.md).
