// Couche de données : les JSON sont lus et validés UNE fois au démarrage,
// puis gelés en mémoire avec des index. Aucune lecture de fichier par requête.
// Tout le monde (pages, curl, MCP, Gardien) code contre les 8 fonctions exportées.
import { readFileSync, writeFile } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Oeuvre, Salle, Parcours, Souvenir, SouvenirInput } from './schemas.js';

const DIR = new URL('../data/', import.meta.url);
const lire = (f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8'));
const valider = (schema, f) => {
  const r = z.array(schema).safeParse(lire(f));
  if (!r.success) throw new Error(`data/${f} invalide :\n${z.prettifyError(r.error)}`);
  return r.data;
};

const salles = valider(Salle, 'salles.json').sort((a, b) => a.ordre - b.ordre);
const oeuvres = valider(Oeuvre, 'oeuvres.json').sort((a, b) => a.annee - b.annee || a.titre.localeCompare(b.titre));
const parcoursBruts = valider(Parcours, 'parcours.json');
const souvenirs = valider(Souvenir, 'souvenirs.json'); // seul tableau mutable

const oeuvreParId = new Map(oeuvres.map((o) => [o.id, Object.freeze(o)]));
const salleParId = new Map(salles.map((s) => [s.id, s]));
const oeuvresParSalle = new Map(salles.map((s) => [s.id, []]));
for (const o of oeuvres) {
  if (!oeuvresParSalle.has(o.salle)) throw new Error(`${o.id} : salle inconnue « ${o.salle} »`);
  oeuvresParSalle.get(o.salle).push(o);
}
const parcours = parcoursBruts.map((p) => {
  const inconnues = p.oeuvres.filter((id) => !oeuvreParId.has(id));
  if (inconnues.length) throw new Error(`parcours ${p.id} : œuvres inconnues ${inconnues.join(', ')}`);
  return Object.freeze({ ...p, oeuvres: p.oeuvres.map((id) => oeuvreParId.get(id)) });
});
const parcoursParId = new Map(parcours.map((p) => [p.id, p]));
// Texte de recherche pré-calculé une fois (minuscules, sans accents).
const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const texteRecherche = new Map(oeuvres.map((o) => [o.id, norm([o.titre, o.resume, ...o.motsCles, ...o.auteurs].join(' '))]));
const frise = (() => {
  const g = new Map();
  for (const o of oeuvres) (g.get(o.annee) ?? g.set(o.annee, []).get(o.annee)).push(o);
  return Object.freeze([...g].map(([annee, liste]) => Object.freeze({ annee, oeuvres: liste })));
})();
Object.freeze(oeuvres); salles.forEach(Object.freeze);

export const listSalles = () =>
  salles.map((s) => ({ ...s, nbOeuvres: oeuvresParSalle.get(s.id).length }));

export const getSalle = (id) => {
  const s = salleParId.get(id);
  return s ? { ...s, oeuvres: oeuvresParSalle.get(id) } : null;
};

export const getOeuvre = (id) => oeuvreParId.get(id) ?? null;

export function searchOeuvres({ q, salle, epoque, type, tag, de, a } = {}) {
  const mots = q ? norm(q).split(/\s+/).filter(Boolean) : [];
  return oeuvres.filter((o) =>
    (!salle || o.salle === salle) && (!epoque || o.epoque === epoque) && (!type || o.type === type) &&
    (!tag || o.tags.includes(tag)) && (de == null || o.annee >= de) && (a == null || o.annee <= a) &&
    mots.every((m) => texteRecherche.get(o.id).includes(m)));
}

export const getFrise = () => frise;
export const listParcours = () => parcours;
export const getParcours = (id) => parcoursParId.get(id) ?? null;

export const listSouvenirs = ({ statut } = {}) =>
  statut ? souvenirs.filter((s) => s.statut === statut) : souvenirs.slice();

// Écriture groupée : on ajoute en mémoire, on écrit au plus une fois toutes les 5 s.
const MAX_SOUVENIRS = 500;
let ecritureProgrammee = null;
function programmerEcriture() {
  if (ecritureProgrammee) return;
  ecritureProgrammee = setTimeout(() => {
    ecritureProgrammee = null;
    writeFile(new URL('souvenirs.json', DIR), JSON.stringify(souvenirs, null, 2), (e) => e && console.error('souvenirs :', e.message));
  }, 5000);
  ecritureProgrammee.unref();
}

/** Valide avec le même schéma pour le web et le MCP. Lève une ZodError si invalide. */
export function addSouvenir(input) {
  if (souvenirs.length >= MAX_SOUVENIRS) throw new Error('L’expo éphémère est pleine pour cette nuit.');
  const s = Object.freeze({ ...SouvenirInput.parse(input), id: randomUUID(), statut: 'en_attente', cree_le: new Date().toISOString() });
  souvenirs.push(s);
  programmerEcriture();
  return s;
}
