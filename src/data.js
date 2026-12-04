// Couche de données : les JSON sont lus et validés UNE fois au démarrage,
// puis gelés en mémoire avec des index. Aucune lecture de fichier par requête.
// Tout le monde (pages, curl, MCP, Gardien) code contre les fonctions exportées.
import { readFileSync, writeFile } from 'node:fs';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { Oeuvre, Salle, Parcours, Souvenir, SouvenirInput, Lumieres } from './schemas.js';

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
const souvenirs = valider(Souvenir, 'souvenirs.json'); // mutable
// Lumières : fichier créé à la première lumière allumée (hors dépôt, voir .gitignore).
const lumieres = (() => {
  let brut;
  try { brut = lire('lumieres.json'); } catch (e) { if (e.code === 'ENOENT') return new Map(); throw e; }
  const r = Lumieres.safeParse(brut);
  if (!r.success) throw new Error(`data/lumieres.json invalide :\n${z.prettifyError(r.error)}`);
  return new Map(Object.entries(r.data));
})();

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

// Écriture groupée : on modifie en mémoire, on écrit chaque fichier au plus une fois toutes les 5 s.
const MAX_SOUVENIRS = 500;
const ecritures = new Set();
function programmerEcriture(fichier, contenu) {
  if (ecritures.has(fichier)) return;
  ecritures.add(fichier);
  setTimeout(() => {
    ecritures.delete(fichier);
    writeFile(new URL(fichier, DIR), JSON.stringify(contenu(), null, 2), (e) => e && console.error(`${fichier} :`, e.message));
  }, 5000).unref();
}

/** Valide avec le même schéma pour le web et le MCP. Lève une ZodError si invalide. */
export function addSouvenir(input) {
  if (souvenirs.length >= MAX_SOUVENIRS) throw new Error('L’expo éphémère est pleine pour cette nuit.');
  const s = Object.freeze({ ...SouvenirInput.parse(input), id: randomUUID(), statut: 'en_attente', cree_le: new Date().toISOString() });
  souvenirs.push(s);
  programmerEcriture('souvenirs.json', () => souvenirs);
  return s;
}

// Modération (MCP, après confirmation d'un humain sur /confirmer).
export const getSouvenir = (id) => souvenirs.find((s) => s.id === id) ?? null;

/** Passe un souvenir en « publie ». Renvoie le souvenir, ou null s'il n'existe plus. */
export function publierSouvenir(id) {
  const i = souvenirs.findIndex((s) => s.id === id);
  if (i < 0) return null;
  souvenirs[i] = Object.freeze({ ...souvenirs[i], statut: 'publie' });
  programmerEcriture('souvenirs.json', () => souvenirs);
  return souvenirs[i];
}

/** Retire un souvenir de l'expo. Renvoie le souvenir retiré, ou null s'il n'existe plus. */
export function retirerSouvenir(id) {
  const i = souvenirs.findIndex((s) => s.id === id);
  if (i < 0) return null;
  const [retire] = souvenirs.splice(i, 1);
  programmerEcriture('souvenirs.json', () => souvenirs);
  return retire;
}

// Lumières : un visiteur (curl, web ou IA) allume une lumière sur une œuvre qui l'inspire.
export const nbLumieres = (id) => lumieres.get(id) ?? 0;
export const totalLumieres = () => oeuvres.reduce((n, o) => n + nbLumieres(o.id), 0);

/** Œuvres de la plus lumineuse à la moins lumineuse : [{ oeuvre, lumieres, rang }]. */
export function classementLumieres() {
  const tri = oeuvres.map((o) => ({ oeuvre: o, lumieres: nbLumieres(o.id) }))
    .sort((a, b) => b.lumieres - a.lumieres || a.oeuvre.annee - b.oeuvre.annee);
  return tri.map((x) => ({ ...x, rang: 1 + tri.findIndex((y) => y.lumieres === x.lumieres) }));
}

/** Allume une lumière. Renvoie { oeuvre, lumieres, rang, ancienRang, sur } ou null si l'œuvre n'existe pas. */
export function allumerLumiere(id) {
  const oeuvre = oeuvreParId.get(id);
  if (!oeuvre) return null;
  const rangDe = () => classementLumieres().find((x) => x.oeuvre.id === id).rang;
  const ancienRang = rangDe();
  lumieres.set(id, nbLumieres(id) + 1);
  programmerEcriture('lumieres.json', () => Object.fromEntries(lumieres));
  return { oeuvre, lumieres: nbLumieres(id), rang: rangDe(), ancienRang, sur: oeuvres.length };
}
