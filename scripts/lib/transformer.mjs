// Transformation d'une page Markdown d'un projet en page Starlight.
// Aucune entrée/sortie ici, pour rester testable.
import path from 'node:path/posix';
import { slug as slugifier } from 'github-slugger';
import { fromMarkdown } from 'mdast-util-from-markdown';
import { toString } from 'mdast-util-to-string';
import { enSlug } from './contributions.mjs';
import { parse as lireYaml, stringify as ecrireYaml } from 'yaml';

/** Dans une contribution, un document Word devient aussi une page. */
export const estPage = (f, projet) => /\.md$/i.test(f) || Boolean(projet.contribution && /\.docx$/i.test(f));

const slugifierNom = (s) => slugifier(s.normalize('NFD').replace(/\p{M}/gu, ''));

/** Une page d'accueil de dossier : index.md, ou README.md s'il n'y a pas d'index.md. */
function estIndex(fichier, fichiers) {
  const nom = path.basename(fichier).toLowerCase();
  if (nom === 'index.md') return true;
  return nom === 'readme.md' && !fichiers.has(path.join(path.dirname(fichier), 'index.md'));
}

/** Identifiant de page dans le portail, par exemple « vaudtax/metier/parcours ». */
export function idPage({ slug, contribution }, fichier, fichiers) {
  const segments = fichier.replace(/\.(md|docx)$/i, '').split('/');
  if (estIndex(fichier, fichiers)) segments.pop();
  // « 01 - Préparer.docx » → « preparer » : renuméroter ne change pas l'adresse.
  const nommer = contribution ? (s) => enSlug(s.replace(/^\d+[\s._-]+/, '')) || enSlug(s) : slugifierNom;
  return [slug, ...segments.map(nommer)].join('/');
}

export function separerFrontmatter(source) {
  const texte = source.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const m = /^---\n([\s\S]*?)\n?---[ \t]*(?:\n|$)/.exec(texte);
  if (!m) return { donnees: {}, corps: texte };
  const donnees = lireYaml(m[1]);
  return {
    donnees: donnees && typeof donnees === 'object' && !Array.isArray(donnees) ? donnees : {},
    corps: texte.slice(m[0].length),
  };
}

/**
 * Convertit un lien d'un projet. Renvoie `undefined` s'il ne faut pas y toucher.
 * Les liens absolus (« /docs/x.md ») partent de la racine du dépôt, comme sur GitHub.
 */
export function convertirLien(url, { fichier, fichiers, projet, base, image = false }) {
  // Un navigateur ignore les espaces et caractères de contrôle placés dans le protocole.
  if (/^(javascript|data|vbscript):/i.test((url ?? '').replace(/[\u0000-\u0020]/g, ''))) return { url: '#', casse: true };
  if (!url || /^([a-z][a-z\d+.-]*:|\/\/|#|\?)/i.test(url)) return undefined;
  // Dans l'aide du portail, « /x/ » désigne une page du portail.
  if (projet.interne && url.startsWith('/')) return { url: base + url.slice(1) };
  const [, brut, suffixe] = /^([^?#]*)(.*)$/.exec(url);
  let chemin;
  try {
    chemin = decodeURIComponent(brut);
  } catch {
    return { casse: true };
  }
  const depuisRacine = chemin.startsWith('/')
    ? path.normalize(chemin.slice(1))
    : path.join(projet.path, path.dirname(fichier), chemin);
  const relatif = path.relative(projet.path, depuisRacine);

  if (relatif.startsWith('..')) {
    // Fichier du dépôt situé hors de la documentation : lien vers GitHub.
    if (depuisRacine.startsWith('..')) return { casse: true };
    const vue = image ? 'raw' : 'blob';
    return { url: encodeURI(`https://github.com/${projet.repo}/${vue}/${projet.ref}/${depuisRacine}`) + suffixe };
  }

  const candidats = [relatif, path.join(relatif, 'index.md'), path.join(relatif, 'README.md')];
  const cible = candidats.find((c) => fichiers.has(c));
  if (!cible) return { casse: true };
  if (estPage(cible, projet)) return { url: `${base}${idPage(projet, cible, fichiers)}/${suffixe}` };
  return { url: encodeURI(`${base}fichiers/${projet.slug}/${cible}`) + suffixe };
}

function reecrireLiens(corps, arbre, contexte, avertir) {
  const modifications = [];
  const remplacer = (debut, ancien, image) => {
    const resultat = convertirLien(ancien, { ...contexte, image });
    if (resultat?.casse) avertir(`lien cassé : ${ancien}`);
    if (resultat?.url) modifications.push([debut, ancien.length, resultat.url]);
  };

  const visiter = (noeud) => {
    const debut = noeud.position?.start.offset;
    const texte = noeud.position && corps.slice(debut, noeud.position.end.offset);
    if (['link', 'image', 'definition'].includes(noeud.type)) {
      let depuis = 0;
      if (noeud.type === 'link') depuis = (noeud.children.at(-1)?.position.end.offset ?? debut) - debut;
      if (noeud.type === 'image') depuis = texte.indexOf('](');
      if (noeud.type === 'definition') depuis = texte.indexOf(']:');
      const position = texte.indexOf(noeud.url, Math.max(depuis, 0));
      if (position >= 0) remplacer(debut + position, noeud.url, noeud.type === 'image');
    } else if (noeud.type === 'html' && contexte.projet.contribution) {
      if (!/^<!--[\s\S]*-->$/.test(texte.trim())) avertir('HTML retiré');
      modifications.push([debut, texte.length, '']);
    } else if (noeud.type === 'html') {
      for (const m of texte.matchAll(/\b(src|href)=(["'])(.*?)\2/gi)) {
        remplacer(debut + m.index + m[1].length + 2, m[3], m[1].toLowerCase() === 'src');
      }
    }
    noeud.children?.forEach(visiter);
  };
  visiter(arbre);

  for (const [debut, longueur, url] of modifications.sort((a, b) => b[0] - a[0])) {
    corps = corps.slice(0, debut) + url + corps.slice(debut + longueur);
  }
  return corps;
}

/** Ne garde que les champs utiles : `head`, par exemple, permettrait d'injecter des scripts. */
function filtrerFrontmatter(donnees) {
  const texte = (v) => (typeof v === 'string' || typeof v === 'number' ? String(v) : undefined);
  const s = donnees.sidebar && typeof donnees.sidebar === 'object' ? donnees.sidebar : {};
  return {
    title: texte(donnees.title),
    description: texte(donnees.description),
    sidebar: {
      label: texte(s.label),
      order: typeof s.order === 'number' ? s.order : undefined,
      hidden: s.hidden === true ? true : undefined,
    },
  };
}

export function transformerPage(source, { fichier, fichiers, projet, base, misAJour, titreParDefaut }) {
  const avertissements = [];
  const { donnees, corps: original } = separerFrontmatter(source);
  const meta = filtrerFrontmatter(donnees);

  let corps = original;
  let arbre = fromMarkdown(corps);
  const premier = arbre.children[0];
  if (premier?.type === 'heading' && premier.depth === 1) {
    const h1 = toString(premier);
    if (!meta.title || meta.title === h1) {
      // Starlight affiche déjà le titre : on retire le doublon.
      meta.title = h1;
      corps = corps.slice(premier.position.end.offset).replace(/^\n+/, '');
      arbre = fromMarkdown(corps);
    }
  }
  if (!meta.title) {
    meta.title = titreParDefaut ?? path.basename(fichier, path.extname(fichier));
    if (!titreParDefaut) avertissements.push('titre absent, nom du fichier utilisé');
  }

  corps = reecrireLiens(corps, arbre, { fichier, fichiers, projet, base }, (m) => avertissements.push(m));

  const frontmatter = {
    ...meta,
    // GitHub ne sait pas modifier un document Word : on renvoie vers sa page.
    editUrl: encodeURI(`https://github.com/${projet.repo}/${/\.md$/i.test(fichier) ? 'edit' : 'blob'}/${projet.ref}/${path.join(projet.path, fichier)}`),
    ...(misAJour && { lastUpdated: misAJour }),
  };
  // L'aller-retour JSON retire les champs indéfinis, la date est remise ensuite.
  const propre = JSON.parse(JSON.stringify(frontmatter));
  if (misAJour) propre.lastUpdated = misAJour;
  return { contenu: `---\n${ecrireYaml(propre)}---\n\n${corps}`, meta, avertissements };
}
