// Projets déposés dans le dépôt de contributions : un dossier = un projet.
import { parse } from 'yaml';

/** Transforme un nom libre en adresse : « Déménagement été » → « demenagement-ete ». */
export const enSlug = (nom) =>
  nom.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

// HTML et SVG peuvent contenir des scripts : ils ne sont pas acceptés ici.
const ACCEPTES = /\.(md|docx|pdf|xlsx|pptx|odt|ods|odp|csv|txt|png|jpe?g|gif)$/i;
export const estAccepte = (fichier) => ACCEPTES.test(fichier);
const TELECHARGEABLES = /\.(pdf|xlsx|pptx|odt|ods|odp|csv|txt)$/i;

const enTexte = (v) => (v == null ? '' : String(v).trim());

/** Lit projet.yml et vérifie les champs obligatoires. */
export function lireProjet(source) {
  let donnees;
  try {
    donnees = parse(source);
  } catch (e) {
    throw new Error(`projet.yml illisible, ligne ${e.linePos?.[0]?.line ?? '?'} (mettre le texte entre guillemets s'il contient « : »)`);
  }
  if (!donnees || typeof donnees !== 'object') throw new Error('projet.yml est vide');
  const manquants = ['nom', 'description', 'responsable', 'revision'].filter((c) => !enTexte(donnees[c]));
  if (manquants.length) throw new Error(`projet.yml : à compléter : ${manquants.join(', ')}`);
  const revision = enTexte(donnees.revision);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(revision) || Number.isNaN(Date.parse(revision))) {
    throw new Error('projet.yml : « revision » doit être une date comme 2027-06-30');
  }
  return {
    label: enTexte(donnees.nom),
    description: enTexte(donnees.description),
    domaine: enTexte(donnees.domaine),
    responsable: enTexte(donnees.responsable),
    contact: enTexte(donnees.contact),
    revision,
  };
}

/** Rend un texte libre inoffensif dans une page Markdown. */
const echapper = (t) => t.replace(/\s+/g, ' ').replace(/[\\`*_[\]<>|#&]/g, (c) => `\\${c}`);

/** « 01_plan-acces.pdf » → « Plan acces » */
export const titreDepuisNom = (fichier) => {
  const nom = fichier.split('/').pop().replace(/\.[^.]+$/, '').replace(/^\d+[\s._-]+/, '').replace(/[_-]+/g, ' ').trim();
  return nom ? nom[0].toUpperCase() + nom.slice(1) : fichier;
};

/** Page d'accueil : texte du projet, documents, puis responsable et date de révision. */
export function construireAccueil(projet, pages, fichiers, { introduction = '', aujourdhui = new Date() } = {}) {
  const date = new Intl.DateTimeFormat('fr-CH', { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(projet.revision));
  const depasse = projet.revision < aujourdhui.toISOString().slice(0, 10);
  const lien = (f) => encodeURI(`./${f}`).replace(/[()#?]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  const telechargements = fichiers.filter((f) => TELECHARGEABLES.test(f));
  const contact = /^[^\s@<>()]+@[^\s@<>()]+$/.test(projet.contact) ? `[${echapper(projet.contact)}](mailto:${projet.contact})` : echapper(projet.contact);
  return [
    depasse && `> **Contenu à vérifier :** la date de révision, le ${date}, est dépassée.`,
    introduction.trim() || echapper(projet.description),
    pages.length > 0 && `## Documents\n\n${pages.map((p) =>
      `- [${echapper(p.titre)}](${lien(p.fichier)})${p.description ? ` : ${echapper(p.description)}` : ''}`).join('\n')}`,
    telechargements.length > 0 && `## À télécharger\n\n${telechargements.map((f) =>
      `- [${echapper(titreDepuisNom(f))}](${lien(f)}) (${f.split('.').pop().toUpperCase()})`).join('\n')}`,
    `## Informations\n\n${[
      `- **Responsable** : ${echapper(projet.responsable)}`,
      contact && `- **Contact** : ${contact}`,
      `- **À réviser avant le** : ${date}`,
    ].filter(Boolean).join('\n')}`,
  ].filter(Boolean).join('\n\n') + '\n';
}
