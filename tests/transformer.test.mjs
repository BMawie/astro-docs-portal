import assert from 'node:assert/strict';
import { test } from 'node:test';
import { convertirLien, idPage, transformerPage } from '../scripts/lib/transformer.mjs';

const projet = { slug: 'demo', repo: 'org/demo', ref: 'main', path: 'docs' };
const fichiers = new Set(['index.md', 'guides/a.md', 'guides/README.md', 'reference/Mon API.md', 'img/x.svg', 'html/r.html']);
const ctx = { fichier: 'guides/a.md', fichiers, projet, base: '/portail/' };
const lien = (url, plus) => convertirLien(url, { ...ctx, ...plus });
const corps = (source) => transformerPage(source, ctx).contenu.split('---\n\n').slice(1).join('---\n\n');

test('identifiants de page', () => {
  assert.equal(idPage('demo', 'index.md', fichiers), 'demo');
  assert.equal(idPage('demo', 'guides/README.md', fichiers), 'demo/guides');
  assert.equal(idPage('demo', 'reference/Mon API.md', fichiers), 'demo/reference/mon-api');
});

test('liens vers des pages, des dossiers et des fichiers', () => {
  assert.equal(lien('../index.md').url, '/portail/demo/');
  assert.equal(lien('../reference/Mon%20API.md#erreurs').url, '/portail/demo/reference/mon-api/#erreurs');
  assert.equal(lien('./').url, '/portail/demo/guides/');
  assert.equal(lien('/docs/img/x.svg').url, '/portail/fichiers/demo/img/x.svg');
  assert.equal(lien('../html/r.html').url, '/portail/fichiers/demo/html/r.html');
});

test('liens hors documentation, externes et cassés', () => {
  assert.equal(lien('../../src/app.js').url, 'https://github.com/org/demo/blob/main/src/app.js');
  assert.equal(lien('../../logo.png', { image: true }).url, 'https://github.com/org/demo/raw/main/logo.png');
  for (const url of ['https://exemple.ch', 'mailto:a@b.ch', '#ancre', '//cdn.ch/x']) assert.equal(lien(url), undefined);
  assert.ok(lien('absent.md').casse);
  assert.ok(lien('../../../ailleurs.md').casse);
});

test('le code est laissé intact', () => {
  const source = '# T\n\n`[x](../index.md)`\n\n```md\n[x](../index.md)\n```\n';
  assert.equal(corps(source), '`[x](../index.md)`\n\n```md\n[x](../index.md)\n```\n');
});

test('images dans un lien, références et HTML', () => {
  assert.equal(corps('[![alt](../img/x.svg)](../index.md)'), '[![alt](/portail/fichiers/demo/img/x.svg)](/portail/demo/)');
  assert.equal(corps('[a][r]\n\n[r]: ../index.md "Titre"'), '[a][r]\n\n[r]: /portail/demo/ "Titre"');
  assert.equal(corps('<img src="../img/x.svg" alt="">'), '<img src="/portail/fichiers/demo/img/x.svg" alt="">');
});

test('titre déduit du premier titre, sans doublon', () => {
  const { meta, contenu } = transformerPage('# Mon *titre*\n\nTexte', ctx);
  assert.equal(meta.title, 'Mon titre');
  assert.ok(!contenu.includes('# Mon'));
});

test('les champs dangereux du frontmatter sont retirés', () => {
  const { contenu } = transformerPage('---\ntitle: T\nhead:\n  - tag: script\nsidebar:\n  order: 2\n---\nx', ctx);
  assert.ok(!contenu.includes('script'));
  assert.match(contenu, /order: 2/);
  assert.match(contenu, /editUrl: https:\/\/github\.com\/org\/demo\/edit\/main\/docs\/guides\/a\.md/);
});
