// Conversion d'un document Word (.docx) en Markdown.
import { fromHtml } from 'hast-util-from-html';
import { toMdast } from 'hast-util-to-mdast';
import mammoth from 'mammoth';
import { gfmToMarkdown } from 'mdast-util-gfm';
import { toMarkdown } from 'mdast-util-to-markdown';
import { toString } from 'mdast-util-to-string';

// Formats qu'un navigateur affiche sans risque : ni SVG (scripts), ni EMF/WMF (non affichés).
const IMAGES = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif' };

/** Renvoie le Markdown, les images extraites et les avertissements. */
export async function convertirWord(contenu, prefixeImages) {
  const images = [];
  const avertissements = [];
  const { value: html } = await mammoth.convertToHtml({ buffer: contenu }, {
    // « Titre » est le titre du document, « Titre 1 » celui d'une partie.
    styleMap: ["p[style-name='Title'] => h1.titre:fresh", "p[style-name='Subtitle'] => p:fresh"],
    externalFileAccess: false,
    convertImage: mammoth.images.imgElement(async (image) => {
      const extension = IMAGES[image.contentType];
      if (!extension) {
        avertissements.push(`image ${image.contentType} ignorée, utiliser PNG ou JPEG`);
        return { src: '' };
      }
      const nom = `${prefixeImages}-${images.length + 1}.${extension}`;
      images.push({ nom, contenu: await image.readAsBuffer() });
      return { src: `./${nom}` };
    }),
  }).catch(() => {
    throw new Error('document Word illisible (endommagé, protégé par mot de passe ou ancien format .doc)');
  });

  const hast = fromHtml(html, { fragment: true });
  const premier = hast.children.find((n) => n.type === 'element');
  const titre = premier?.tagName === 'h1' ? premier : undefined;
  const autresH1 = hast.children.some((n) => n.tagName === 'h1' && n !== titre);
  if (autresH1) {
    // Le titre de la page est le seul titre de niveau 1 : les autres descendent d'un cran.
    for (const n of hast.children) {
      const niveau = /^h([1-6])$/.exec(n.tagName ?? '')?.[1];
      if (niveau && n !== titre) n.tagName = `h${Math.min(Number(niveau) + 1, 6)}`;
    }
  }

  // Word marque rarement la ligne d'en-tête, que Markdown exige : on prend la première.
  const lignes = (n) => (n.tagName === 'tr' ? [n] : n.children?.flatMap(lignes) ?? []);
  const visiterTableaux = (n) => {
    if (n.tagName === 'table') {
      const [premiere] = lignes(n);
      premiere?.children.forEach((c) => { if (c.tagName === 'td') c.tagName = 'th'; });
    } else n.children?.forEach(visiterTableaux);
  };
  visiterTableaux(hast);

  const mdast = toMdast(hast);
  const retirerVides = (n) => {
    if (!n.children) return;
    n.children = n.children.filter((e) => !(e.type === 'image' && !e.url));
    n.children.forEach(retirerVides);
  };
  retirerVides(mdast);
  mdast.children = mdast.children.filter((n) => n.type !== 'paragraph' || n.children.length);
  if (!toString(mdast).trim() && !images.length) avertissements.push('document vide');
  return {
    markdown: toMarkdown(mdast, { extensions: [gfmToMarkdown()], bullet: '-' }),
    images,
    avertissements,
  };
}
