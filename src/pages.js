// Un constructeur par route. Chacun renvoie un OBJET PAGE neutre (aucun HTML ici) :
// { titre, fil, intro, blocs, liens, statut? }. render/html.js et render/text.js le transforment.
import * as data from './data.js';

export const NOM_MUSEE = 'Le Musée des 40 Lumières';
const accueil = { label: 'Accueil', href: '/' };

// Les souvenirs du futur s'effacent au fil de la nuit (16h39 → 8h01, heure de Paris).
// Renvoie un flou en pixels : 0 pour le passé réel, jusqu'à ~6 px pour 2046 au petit matin.
export function flou(annee, maintenant = new Date()) {
  if (annee <= 2026) return 0;
  const [h, m] = new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .format(maintenant).split(':').map(Number);
  const min = (h * 60 + m - (16 * 60 + 39) + 1440) % 1440; // minutes depuis 16h39
  const nuit = Math.min(min / (15 * 60 + 22), 1);           // 0 au début, 1 à 8h01
  return Math.round(nuit * ((annee - 2026) / 20) * 6 * 10) / 10;
}

export function pageAccueil() {
  return {
    titre: NOM_MUSEE,
    fil: [],
    intro: "Les réussites de l'Humanité entre 2006 et 2046. Vos souvenirs du futur commencent déjà à s'effacer : le temps presse.",
    blocs: [
      { type: 'plan', salles: data.listSalles() },
      { type: 'texte', contenu: 'Déplacez-vous avec les flèches du clavier ou en cliquant, puis entrez dans une salle. Vous préférez une liste ? Prenez la visite en liste.' }
    ],
    liens: [
      { label: 'Visite en liste (accessible)', href: '/visite' },
      { label: 'La frise 2006 → 2046', href: '/frise' },
      { label: 'Visites guidées', href: '/parcours' },
      { label: "L'expo éphémère", href: '/expo' },
      { label: 'Le Gardien', href: '/gardien' }
    ]
  };
}

export function pageVisite() {
  return {
    titre: 'Visite en liste',
    fil: [accueil, { label: 'Visite en liste', href: '/visite' }],
    intro: 'Toutes les salles et leurs œuvres, dans l’ordre de la visite.',
    blocs: data.listSalles().flatMap((s) => [
      { type: 'texte', titre: s.nom, contenu: s.description, href: `/salles/${s.id}` },
      { type: 'liste-oeuvres', oeuvres: data.getSalle(s.id).oeuvres }
    ]),
    liens: [accueil]
  };
}

export function pageSalle(id) {
  const s = data.getSalle(id);
  if (!s) return null;
  const toutes = data.listSalles();
  const i = toutes.findIndex((x) => x.id === id);
  const suivante = toutes[(i + 1) % toutes.length];
  return {
    titre: `Salle ${s.nom}`,
    fil: [accueil, { label: s.nom, href: `/salles/${s.id}` }],
    intro: s.description,
    blocs: [{ type: 'scene-salle', salle: s }, { type: 'liste-oeuvres', oeuvres: s.oeuvres }],
    liens: [{ label: `Salle suivante : ${suivante.nom}`, href: `/salles/${suivante.id}` }, { label: 'Retour au plan', href: '/' }]
  };
}

export function pageOeuvre(id) {
  const o = data.getOeuvre(id);
  if (!o) return null;
  const s = data.getSalle(o.salle);
  return {
    titre: o.titre,
    fil: [accueil, { label: s.nom, href: `/salles/${s.id}` }, { label: o.titre, href: `/oeuvres/${o.id}` }],
    intro: o.resume,
    blocs: [{ type: 'oeuvre', oeuvre: o, flou: flou(o.annee) }],
    liens: [{ label: `Retour à la salle ${s.nom}`, href: `/salles/${s.id}` }]
  };
}

export function pageFrise() {
  return {
    titre: 'La frise 2006 → 2046',
    fil: [accueil, { label: 'Frise', href: '/frise' }],
    intro: 'Le passé est net et sourcé. Le futur se brouille au fil de la nuit.',
    blocs: [{ type: 'frise', annees: data.getFrise().map((g) => ({ ...g, flou: flou(g.annee) })) }],
    liens: [accueil]
  };
}

export function pageListeParcours() {
  return {
    titre: 'Visites guidées',
    fil: [accueil, { label: 'Visites guidées', href: '/parcours' }],
    intro: 'Choisissez un parcours, la mascotte vous guide.',
    blocs: data.listParcours().map((p) => ({ type: 'texte', titre: `${p.nom} (${p.duree} min)`, contenu: p.description, href: `/parcours/${p.id}` })),
    liens: [accueil]
  };
}

export function pageParcours(id) {
  const p = data.getParcours(id);
  if (!p) return null;
  return {
    titre: `Visite « ${p.nom} »`,
    fil: [accueil, { label: 'Visites guidées', href: '/parcours' }, { label: p.nom, href: `/parcours/${p.id}` }],
    intro: `${p.description} Durée : ${p.duree} minutes.`,
    blocs: [{ type: 'parcours', parcours: p }],
    liens: [{ label: 'Autres visites', href: '/parcours' }]
  };
}

export function pageExpo({ erreurs = null, envoye = null, valeurs = {} } = {}) {
  return {
    titre: "L'expo éphémère : souvenirs de 2046",
    fil: [accueil, { label: 'Expo éphémère', href: '/expo' }],
    intro: 'Vous aussi, vous avez vu 2046. Racontez une réussite avant de l’oublier.',
    statut: erreurs ? 400 : 200,
    blocs: [
      { type: 'liste-souvenirs', souvenirs: data.listSouvenirs({ statut: 'publie' }) },
      { type: 'formulaire-souvenir', erreurs, envoye, valeurs }
    ],
    liens: [accueil]
  };
}

export function pageIntrouvable(chemin) {
  return {
    titre: 'Salle introuvable', statut: 404,
    fil: [accueil], intro: `Rien n'est exposé à l'adresse ${chemin}. Ce souvenir s'est peut-être déjà effacé.`,
    blocs: [], liens: [accueil, { label: 'Visite en liste', href: '/visite' }]
  };
}
