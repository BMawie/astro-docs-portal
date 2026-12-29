import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { construireAccueil, enSlug, estAccepte, lireProjet, titreDepuisNom } from '../scripts/lib/contributions.mjs';
import { convertirWord } from '../scripts/lib/word.mjs';
import { convertirLien, idPage, transformerPage } from '../scripts/lib/transformer.mjs';

const fiche = 'nom: Démo\ndescription: "Test"\nresponsable: Équipe\nrevision: 2027-06-30\n';
const projet = { ...lireProjet(fiche), slug: 'demo', repo: 'org/c', ref: 'main', path: 'Démo', contribution: true };

test('noms libres en adresses', () => {
  assert.equal(enSlug("Déménagement de l'été (2027)"), 'demenagement-de-l-ete-2027');
  assert.equal(idPage(projet, '01 - Procédure été.docx', new Set()), 'demo/procedure-ete');
  assert.equal(titreDepuisNom('sous/01_plan-acces.pdf'), 'Plan acces');
});

test('projet.yml incomplet ou invalide', () => {
  assert.throws(() => lireProjet('nom: X'), /description, responsable, revision/);
  assert.throws(() => lireProjet(fiche.replace('2027-06-30', '30.06.2027')), /2027-06-30/);
  assert.throws(() => lireProjet('nom: a: b'), /illisible/);
});

test('les formats à risque sont refusés', () => {
  for (const f of ['a.html', 'a.svg', 'a.js', 'a.docm', 'a.mdx']) assert.equal(estAccepte(f), false, f);
  for (const f of ['a.DOCX', 'a.pdf', 'a.md', 'a.xlsx']) assert.equal(estAccepte(f), true, f);
});

test("page d'accueil : documents, téléchargements, texte neutralisé", () => {
  const md = construireAccueil({ ...projet, responsable: '<b>x</b>' }, [{ titre: 'Guide', fichier: 'Mon guide.docx' }],
    ['Mon guide.docx', 'plan (1).pdf'], { aujourdhui: new Date('2027-01-01') });
  assert.match(md, /\[Guide\]\(\.\/Mon%20guide\.docx\)/);
  assert.match(md, /\[Plan \(1\)\]\(\.\/plan%20%281%29\.pdf\) \(PDF\)/);
  assert.ok(!md.includes('<b>') && !md.includes('Contenu à vérifier'));
  assert.match(construireAccueil(projet, [], [], { aujourdhui: new Date('2028-01-01') }), /Contenu à vérifier/);
});

test('contenu actif retiré des contributions', () => {
  const ctx = { fichier: 'a.md', fichiers: new Set(['a.md']), projet, base: '/' };
  const { contenu, avertissements } = transformerPage('# T\n\n<script>alert(1)</script>\n\nun <img src=x onerror=alert(1)> mot\n\n[x](javascript:alert(1))', ctx);
  assert.ok(!/<script|onerror|javascript:/.test(contenu), contenu);
  assert.equal(avertissements.length, 3);
  assert.equal(convertirLien(' java\nscript:alert(1)', ctx).url, '#');
});

test('conversion Word : titres, tableau, texte ressemblant à du HTML', async () => {
  const { markdown, images } = await convertirWord(readFileSync(new URL('./word.docx', import.meta.url)), 'doc-image');
  assert.match(markdown, /^# Titre du document\n/);
  assert.match(markdown, /\n## Partie\n[\s\S]*\n### Sous-partie\n/);
  assert.match(markdown, /\| Colonne A \| Colonne B \|\n\| -+ \| -+ \|\n\| 1/);
  assert.match(markdown, /\\<script>/);
  assert.equal(images[0].nom, 'doc-image-1.png');
});
