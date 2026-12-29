// Récupère la documentation des projets listés dans projects.yml.
//
//   npm run sync
//   PROJETS_LOCAUX="vaudtax=../astro-projet-vaudtax" npm run dev   # prévisualiser un dossier local
//   PROJETS_LOCAUX="contributions=../astro-docs-contributions"          # idem pour les contributions
//   GIT_TOKEN=... npm run sync                                     # dépôts privés
//   STRICT=1 npm run sync                                          # échouer au premier avertissement
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse, stringify } from 'yaml';
import { BASE, STRICT } from '../portail.config.mjs';
import { construireAccueil, enSlug, estAccepte, lireProjet, titreDepuisNom } from './lib/contributions.mjs';
import { estPage, idPage, separerFrontmatter, transformerPage } from './lib/transformer.mjs';
import { convertirWord } from './lib/word.mjs';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CACHE = path.join(RACINE, '.cache/projets');
const PAGES = path.join(RACINE, 'src/content/docs');
const FICHIERS = path.join(RACINE, 'public/fichiers');
const GENERE = path.join(RACINE, 'src/generated');

const { sections = {}, projets, contributions } = parse(fs.readFileSync(path.join(RACINE, 'projects.yml'), 'utf8'));
const locaux = new Map(
  (process.env.PROJETS_LOCAUX ?? '').split(',').filter(Boolean).map((e) => {
    const i = e.indexOf('=');
    return [e.slice(0, i).trim(), path.resolve(RACINE, e.slice(i + 1).trim())];
  }),
);

function verifier(projet, vus) {
  const erreur = (m) => { throw new Error(`projet « ${projet.slug} » : ${m}`); };
  if (!/^[a-z0-9][a-z0-9-]*$/.test(projet.slug ?? '')) erreur('slug invalide (minuscules, chiffres et tirets)');
  if (vus.has(projet.slug)) erreur('cette adresse est déjà prise par un autre projet');
  if (['fichiers', 'pagefind', 'toutes-les-pages', 'contributions'].includes(projet.slug)) erreur('slug réservé');
  if (!projet.label) erreur('label manquant');
  if (!/^[\w.-]+\/[\w.-]+$/.test(projet.repo ?? '')) erreur('repo attendu sous la forme organisation/depot');
  if (!/^[\w][\w./-]*$/.test(projet.ref)) erreur('ref invalide');
  if (path.isAbsolute(projet.path) || projet.path.split('/').includes('..')) erreur('path invalide');
  vus.add(projet.slug);
}

function git(args, options = {}) {
  const env = { ...process.env, GIT_TERMINAL_PROMPT: '0' };
  if (process.env.GIT_TOKEN) {
    // Par l'environnement : le jeton n'apparaît ni dans les arguments ni dans .git/config.
    const jeton = Buffer.from(`x-access-token:${process.env.GIT_TOKEN}`).toString('base64');
    env.GIT_CONFIG_COUNT = '1';
    env.GIT_CONFIG_KEY_0 = 'http.https://github.com/.extraheader';
    env.GIT_CONFIG_VALUE_0 = `AUTHORIZATION: basic ${jeton}`;
  }
  return execFileSync('git', args, { encoding: 'utf8', env, maxBuffer: 256 * 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'], ...options });
}

/** Dossier contenant le dépôt : surcharge locale, ce dépôt, ou clone. */
function recuperer(projet) {
  if (locaux.has(projet.slug)) return locaux.get(projet.slug);
  if (projet.interne) return RACINE;
  const dossier = path.join(CACHE, projet.slug);
  fs.rmSync(dossier, { recursive: true, force: true });
  // Historique complet (pour les dates) mais sans le contenu des anciennes versions.
  git(['clone', '--quiet', '--single-branch', '--filter=blob:none', '--branch', projet.ref, '--',
    `https://github.com/${projet.repo}.git`, dossier]);
  return dossier;
}

/** Liste les fichiers, sans suivre les liens symboliques ni les éléments cachés. */
function lister(dossier, prefixe = '') {
  return fs.readdirSync(path.join(dossier, prefixe), { withFileTypes: true }).flatMap((e) => {
    // « ~$ » : fichier temporaire d'un document ouvert dans Word.
    if (e.name.startsWith('.') || e.name.startsWith('~$')) return [];
    const relatif = path.posix.join(prefixe, e.name);
    if (e.isDirectory()) return lister(dossier, relatif);
    return e.isFile() ? [relatif] : [];
  });
}

/** Date du dernier commit de chaque fichier, en une seule lecture de l'historique. */
function datesDeModification(depot, chemin) {
  const dates = new Map();
  try {
    let date;
    const journal = git(['-c', 'core.quotePath=false', 'log', '--format=@%cI', '--name-only', '--relative', '--', '.'],
      { cwd: path.join(depot, chemin) });
    for (const ligne of journal.split('\n')) {
      if (ligne.startsWith('@')) date = new Date(ligne.slice(1));
      else if (ligne && !dates.has(ligne)) dates.set(ligne, date);
    }
  } catch {
    // Dossier local hors Git ou sans commit : pas de date.
  }
  return dates;
}

const nomsSections = Object.keys(sections);
const rang = (nom) => (nomsSections.includes(nom) ? nomsSections.indexOf(nom) : nomsSections.length);
const libelle = (nom) => sections[nom] ?? nom.charAt(0).toUpperCase() + nom.slice(1).replaceAll('-', ' ');

const comparer = (a, b) => a.ordre - b.ordre || a.label.localeCompare(b.label, 'fr', { numeric: true });

/** Construit le menu d'un dossier : ses pages, puis ses sous-dossiers. */
function construireMenu(pages, prefixe) {
  const directes = [];
  const dossiers = new Map();
  for (const page of pages) {
    const reste = page.id.slice(prefixe.length).split('/').filter(Boolean);
    // La page d'accueil d'un sous-dossier se range dans ce sous-dossier.
    if (reste.length === 0 || (reste.length === 1 && !page.index)) directes.push(page);
    else dossiers.set(reste[0], [...(dossiers.get(reste[0]) ?? []), page]);
  }
  directes.sort((a, b) =>
    Number(b.id === prefixe) - Number(a.id === prefixe) || comparer(a, b));
  return [
    ...directes.filter((p) => !p.cache).map((p) => ({ slug: p.id, label: p.label })),
    ...[...dossiers].sort(([a], [b]) => rang(a) - rang(b) || a.localeCompare(b, 'fr')).map(([nom, contenu]) => ({
      label: libelle(nom),
      items: construireMenu(contenu, `${prefixe}/${nom}`),
    })).filter((g) => g.items.length),
  ];
}

async function importer(projet, depot = recuperer(projet)) {
  const source = path.join(depot, projet.path);
  if (!fs.existsSync(source)) throw new Error(`dossier « ${projet.path} » introuvable`);

  const avertissements = [];
  const liste = lister(source).filter((f) => {
    if (!projet.contribution || f === 'projet.yml') return !projet.contribution;
    if (!estAccepte(f)) avertissements.push(`${f} : format non accepté, fichier ignoré`);
    return estAccepte(f);
  });
  const fichiers = new Set(liste);
  const dates = datesDeModification(depot, projet.path);
  const pages = [];
  let introduction;
  const ecrire = (destination, contenu) => {
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    fs.writeFileSync(destination, contenu);
  };

  for (const fichier of liste) {
    if (/\.mdx$/i.test(fichier)) {
      // Le MDX exécute du code pendant le build du portail.
      avertissements.push(`${fichier} : format .mdx ignoré`);
    } else if (estPage(fichier, projet)) {
      const id = idPage(projet, fichier, fichiers);
      if (pages.some((p) => p.id === id)) throw new Error(`deux pages donnent l'adresse « ${id} »`);
      let contenu = fs.readFileSync(path.join(source, fichier));
      if (/\.docx$/i.test(fichier)) {
        const word = await convertirWord(contenu, `${id.split('/').pop()}-image`).catch((e) => {
          throw new Error(`${fichier} : ${e.message}`);
        });
        avertissements.push(...word.avertissements.map((a) => `${fichier} : ${a}`));
        for (const image of word.images) {
          const chemin = path.posix.join(path.posix.dirname(fichier), image.nom);
          fichiers.add(chemin);
          ecrire(path.join(FICHIERS, projet.slug, chemin), image.contenu);
        }
        contenu = word.markdown;
      }
      const accueil = projet.contribution && id === projet.slug;
      if (accueil) {
        if (introduction) throw new Error('une seule page « index » est possible');
        introduction = { fichier, contenu: String(contenu) };
        continue;
      }
      const resultat = transformerPage(String(contenu), {
        fichier, fichiers, projet, base: BASE, misAJour: dates.get(fichier),
        titreParDefaut: projet.contribution ? titreDepuisNom(fichier) : undefined,
      });
      avertissements.push(...resultat.avertissements.map((a) => `${fichier} : ${a}`));
      const index = /^(index|readme)\.md$/i.test(path.posix.basename(fichier)) && id.split('/').length === fichier.split('/').length;
      const destination = path.join(PAGES, index ? `${id}/index.md` : `${id}.md`);
      ecrire(destination, resultat.contenu);
      const { title, description, sidebar } = resultat.meta;
      // « 01 - Préparer.docx » : le numéro fixe l'ordre.
      const numero = projet.contribution && /^\d+(?=[\s._-])/.exec(path.posix.basename(fichier));
      pages.push({
        id, index, fichier, titre: title, description,
        label: sidebar.label ?? title,
        ordre: sidebar.order ?? (numero ? Number(numero[0]) : Infinity),
        cache: sidebar.hidden,
      });
    } else {
      const destination = path.join(FICHIERS, projet.slug, fichier);
      fs.mkdirSync(path.dirname(destination), { recursive: true });
      fs.copyFileSync(path.join(source, fichier), destination);
      if (/\.puml$/i.test(fichier) && !fichiers.has(fichier.replace(/\.puml$/i, '.svg'))) {
        avertissements.push(`${fichier} : rendu .svg manquant`);
      }
    }
  }
  if (projet.contribution) {
    if (!pages.length && !liste.length) throw new Error('aucun document');
    // Le titre vient de projet.yml : celui de l'introduction ferait doublon.
    const texte = separerFrontmatter(introduction?.contenu ?? '').corps.replace(/^\s*# .*\n?/, '');
    const markdown = construireAccueil(projet, [...pages].sort(comparer), liste, { introduction: texte });
    const entete = stringify({ title: projet.label, description: projet.description, sidebar: { label: 'Accueil' } });
    const { contenu, avertissements: a } = transformerPage(
      `---\n${entete}---\n${markdown}`,
      {
        fichier: introduction?.fichier ?? 'projet.yml', fichiers, projet, base: BASE,
        misAJour: [...dates.values()].sort((x, y) => y - x)[0],
      });
    avertissements.push(...a.map((m) => `accueil : ${m}`));
    ecrire(path.join(PAGES, projet.slug, 'index.md'), contenu);
    pages.push({ id: projet.slug, index: true, label: 'Accueil', ordre: 0 });
  }
  if (!pages.some((p) => p.id === projet.slug)) throw new Error(`« ${projet.path}/index.md » est obligatoire`);

  return { avertissements, pages: pages.length, menu: construireMenu(pages, projet.slug) };
}

// Repart de zéro, pour qu'une page supprimée dans un projet disparaisse du portail.
for (const e of fs.existsSync(PAGES) ? fs.readdirSync(PAGES, { withFileTypes: true }) : []) {
  if (e.isDirectory()) fs.rmSync(path.join(PAGES, e.name), { recursive: true });
}
fs.rmSync(FICHIERS, { recursive: true, force: true });

const vus = new Set();
const resultat = [];
let total = 0;
let echecs = 0;
let ignores = 0;
const signaler = (message) => {
  console.warn(`  ⚠ ${message}`);
  // Visible dans le résumé du workflow GitHub.
  if (process.env.GITHUB_ACTIONS) console.log(`::warning::${message.replace(/%/g, '%25').replace(/\r?\n/g, ' ')}`);
};
const messageDe = (e) => e.stderr?.trim() || e.message;

async function ajouter(projet, depot) {
  const { avertissements, ...contenu } = await importer(projet, depot);
  const { slug, label, description = '', domaine = '', statut = '', repo, interne = false, contribution = false } = projet;
  resultat.push({ slug, label, description, domaine, statut, repo, interne, contribution, ...contenu });
  console.log(`✓ ${slug} : ${contenu.pages} page${contenu.pages > 1 ? 's' : ''}`);
  avertissements.forEach((a) => signaler(`${slug} : ${a}`));
  total += avertissements.length;
}

for (const declaration of projets) {
  try {
    const projet = { ref: 'main', path: 'docs', ...declaration };
    verifier(projet, vus);
    await ajouter(projet);
  } catch (e) {
    echecs++;
    console.error(`✗ ${declaration.slug} : ${messageDe(e)}`);
  }
}

/** Chaque dossier du dépôt de contributions est un projet. */
async function ajouterContributions({ repo, ref = 'main' }) {
  const depot = recuperer({ slug: 'contributions', repo, ref });
  const dossiers = fs.readdirSync(depot, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !/^[._]/.test(e.name) && e.name !== 'node_modules')
    .map((e) => e.name)
    .sort((a, b) => a.localeCompare(b, 'fr'));
  for (const dossier of dossiers) {
    const slug = enSlug(dossier);
    let accepte = false;
    try {
      const fiche = path.join(depot, dossier, 'projet.yml');
      if (!fs.existsSync(fiche) || !fs.lstatSync(fiche).isFile()) throw new Error('fichier projet.yml manquant');
      const projet = { ...lireProjet(fs.readFileSync(fiche, 'utf8')), slug, repo, ref, path: dossier, contribution: true };
      verifier(projet, vus);
      accepte = true;
      await ajouter(projet, depot);
    } catch (e) {
      // Une contribution mal remplie est écartée, sans bloquer les autres projets.
      ignores++;
      if (accepte) {
        // Retire ce qui a déjà été écrit, seulement si l'adresse appartient à cette contribution.
        fs.rmSync(path.join(PAGES, slug), { recursive: true, force: true });
        fs.rmSync(path.join(FICHIERS, slug), { recursive: true, force: true });
      }
      signaler(`contribution « ${dossier} » écartée : ${messageDe(e)}`);
    }
  }
}
if (contributions) {
  try {
    await ajouterContributions(contributions);
  } catch (e) {
    echecs++;
    console.error(`✗ contributions : ${messageDe(e)}`);
  }
}

// Un projet déclaré qui manque arrête tout : le site déjà en ligne reste en place, complet.
if (echecs || (STRICT && (total || ignores))) {
  console.error(`\nSynchronisation interrompue : ${echecs} projet(s) en échec, ${ignores} contribution(s) écartée(s), ${total} avertissement(s).`);
  process.exit(1);
}
fs.mkdirSync(GENERE, { recursive: true });
fs.writeFileSync(path.join(GENERE, 'portail.json'), JSON.stringify({ sections, projets: resultat }, null, 2));
