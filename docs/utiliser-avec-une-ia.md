---
title: Utiliser avec une IA
description: Formats Markdown, llms.txt et JSON destinés aux assistants et aux outils.
---

Le contenu du portail est disponible en texte brut, sans menu ni mise en page. Un
assistant le lit ainsi mieux, et avec moins de texte inutile.

> **Avant de transmettre une page à une IA externe**, vérifiez que sa classification
> l'autorise. Le portail n'envoie rien de lui-même à un service d'IA.

## Depuis une page

Sous le titre, **Copier en Markdown** place la page dans le presse-papiers, avec son
projet, sa source et sa date. Il reste à la coller dans l'assistant.

## Pour un outil ou un agent

| Adresse | Contenu | Usage |
|---|---|---|
| `/llms.txt` | Plan du portail, au format [llms.txt](https://llmstxt.org) | Point de départ d'un agent |
| `/<projet>/llms-full.txt` | Toute la documentation d'un projet | Donner le contexte complet d'un projet |
| `/<page>.md` | Une page | Lecture ciblée |
| `/catalogue.json` | Liste des pages : projet, section, adresse, date | Indexation, RAG, scripts |

Les diagrammes Mermaid sont lisibles tels quels. Pour PlantUML, la page renvoie au
fichier source `.puml`. Un schéma draw.io n'est compris que par son texte alternatif :
il doit donc décrire le schéma.

## Écrire pour les humains et les IA

- Un sujet par page, avec une `description` précise.
- Des titres explicites : « Retour arrière » plutôt que « Divers ».
- Les sigles définis dans le glossaire du projet.
- Les règles numérotées (`RM-01`), pour pouvoir les citer.
