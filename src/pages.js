// Un constructeur par route. Chacun renvoie un OBJET PAGE neutre (aucun HTML ici) :
// { titre, fil, intro, blocs, liens, statut? }. render/html.js et render/text.js le transforment.
// Un bloc marqué vue: 'web' n'est rendu que pour le navigateur, vue: 'texte' que pour curl.
// Un lien avec post: ['champ=valeur'] est une action (formulaire côté web, curl -d côté terminal).
import * as data from './data.js';

export const NOM_MUSEE = 'Le Musée des 40 Lumières';
const accueil = { label: 'Accueil', href: '/' };
const lienLumieres = { label: 'Les plus lumineuses', href: '/lumieres' };
const lienAide = { label: 'Toutes les commandes', href: '/aide' };
const allumer = (id) => ({ label: 'Allumer une lumière sur cette œuvre', href: `/oeuvres/${id}`, post: ['lumiere=oui'] });
// Ajoute à chaque œuvre son nombre de lumières (affiché sur le web et dans le terminal).
const avecLumieres = (liste) => liste.map((o) => ({ ...o, lumieres: data.nbLumieres(o.id) }));
const lumieresSalle = (id) => data.getSalle(id).oeuvres.reduce((n, o) => n + data.nbLumieres(o.id), 0);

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

// Toutes les commandes du terminal, avec de vrais identifiants pris dans les données.
function commandesTerminal() {
  const salle = data.listSalles()[0];
  const oeuvre = data.listParcours()[0]?.oeuvres[0] ?? data.getFrise()[0].oeuvres[0];
  return [
    { label: 'Visite en liste', href: '/visite' },
    { label: `Une salle (${salle.nom})`, href: `/salles/${salle.id}` },
    { label: 'Une œuvre', href: `/oeuvres/${oeuvre.id}` },
    { label: 'Allumer une lumière', href: `/oeuvres/${oeuvre.id}`, post: ['lumiere=oui'] },
    { label: 'Les plus lumineuses', href: '/lumieres' },
    { label: 'La frise 2006 → 2046', href: '/frise' },
    { label: 'Visites guidées', href: '/parcours' },
    { label: "L'expo éphémère", href: '/expo' },
    { label: 'Le Gardien', href: '/gardien' },
    { label: 'Les coulisses', href: '/coulisses' },
    { label: 'Le musée s’allume', href: '/live' },
    { label: 'Aide', href: '/aide' }
  ];
}

// Le hall (web) : chaque salle avec ses vitrines (affiches des premières œuvres) et ses années.
function sallesDuHall() {
  return data.listSalles().map((s) => {
    const oeuvres = data.getSalle(s.id).oeuvres;
    const annees = oeuvres.map((o) => o.annee);
    return {
      ...s, lumieres: lumieresSalle(s.id),
      de: Math.min(...annees), a: Math.max(...annees),
      vitrines: oeuvres.filter((o) => o.image).slice(0, 4).map((o) => ({ id: o.id, titre: o.titre, annee: o.annee, image: o.image }))
    };
  });
}
const chiffresDuMusee = () => ({
  oeuvres: data.searchOeuvres().length, annees: data.getFrise().length,
  salles: data.listSalles().length, lumieres: data.totalLumieres(), souvenirs: data.listSouvenirs().length
});

export function pageAccueil() {
  return {
    titre: NOM_MUSEE,
    // Sur le web, le logo porte déjà le nom : l'accueil affiche un mot de bienvenue à la place.
    accroche: { surtitre: 'Bonsoir, visiteur', titre: 'Bienvenue au musée' },
    fil: [],
    intro: "Les réussites de l'Humanité entre 2006 et 2046. Vos souvenirs du futur commencent déjà à s'effacer : le temps presse.",
    // Le propos en trois lignes (accueil du terminal).
    propos: [
      "Un musée des réussites de l'Humanité, de 2006 à 2046.",
      'Le passé est sourcé, le futur fait de souvenirs qui s’effacent.',
      'Allumez une lumière sur ce qui vous inspire avant le lever du jour.'
    ],
    banniere: { sousTitre: "Les réussites de l'Humanité", periode: [2006, 2046], oeuvres: data.searchOeuvres().length, salles: data.listSalles().length },
    blocs: [
      { type: 'en-ce-moment', vue: 'texte', lumieres: data.totalLumieres(), top: data.classementLumieres()[0], souvenirs: data.listSouvenirs().length },
      { type: 'plan', salles: sallesDuHall(), chiffres: chiffresDuMusee(), top: data.classementLumieres()[0] ?? null },
      { type: 'salles-cartes', vue: 'web', salles: sallesDuHall() },
      { type: 'commandes', vue: 'texte', titre: 'Les commandes', liste: commandesTerminal() }
    ],
    liens: [
      { label: 'Visite en liste (accessible)', href: '/visite' },
      { label: 'La frise 2006 → 2046', href: '/frise' },
      { label: 'Visites guidées', href: '/parcours' },
      { label: "L'expo éphémère", href: '/expo' },
      lienLumieres,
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
      { type: 'liste-oeuvres', compacte: true, oeuvres: avecLumieres(data.getSalle(s.id).oeuvres) }
    ]),
    liens: [lienLumieres, accueil]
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
    blocs: [{ type: 'scene-salle', salle: { ...s, oeuvres: avecLumieres(s.oeuvres) } }, { type: 'liste-oeuvres', repliee: true, oeuvres: avecLumieres(s.oeuvres) }],
    liens: [{ label: `Salle suivante : ${suivante.nom}`, href: `/salles/${suivante.id}` }, { label: 'Retour au plan', href: '/' }]
  };
}

// allumee : résultat de data.allumerLumiere ; erreur : message si la demande était invalide.
export function pageOeuvre(id, { allumee = null, erreur = null } = {}) {
  const o = data.getOeuvre(id);
  if (!o) return null;
  const s = data.getSalle(o.salle);
  return {
    titre: o.titre,
    fil: [accueil, { label: s.nom, href: `/salles/${s.id}` }, { label: o.titre, href: `/oeuvres/${o.id}` }],
    intro: o.resume,
    statut: erreur ? 400 : 200,
    blocs: [
      // Après une action, le terminal montre l'écran de résultat ; la fiche complète reste sur le web.
      { type: 'oeuvre', vue: allumee || erreur ? 'web' : undefined, oeuvre: { ...o, lumieres: data.nbLumieres(o.id) }, salle: s.nom, flou: flou(o.annee) },
      { type: 'lumiere', id: o.id, titre: o.titre, lumieres: data.nbLumieres(o.id), allumee, erreur, podium: allumee ? data.classementLumieres().slice(0, 3) : null }
    ],
    liens: [allumer(o.id), lienLumieres, { label: `Retour à la salle ${s.nom}`, href: `/salles/${s.id}` }]
  };
}

export function pageFrise() {
  return {
    titre: 'La frise 2006 → 2046',
    fil: [accueil, { label: 'Frise', href: '/frise' }],
    intro: 'Le passé est net et sourcé. Le futur se brouille au fil de la nuit.',
    blocs: [{ type: 'frise', de: 2006, a: 2046, salles: data.listSalles().map((s) => ({ id: s.id, nom: s.nom })), annees: data.getFrise().map((g) => ({ ...g, oeuvres: avecLumieres(g.oeuvres), flou: flou(g.annee) })) }],
    liens: [{ label: 'Le musée s’allume', href: '/live' }, accueil]
  };
}

export function pageListeParcours() {
  return {
    titre: 'Visites guidées',
    fil: [accueil, { label: 'Visites guidées', href: '/parcours' }],
    intro: 'Choisissez un parcours, la mascotte vous guide.',
    blocs: [
      ...data.listParcours().map((p) => ({ type: 'texte', vue: 'texte', titre: `${p.nom} (${p.duree} min)`, contenu: p.description, href: `/parcours/${p.id}` })),
      { type: 'parcours-cartes', vue: 'web', parcours: data.listParcours() }
    ],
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
    blocs: [{ type: 'parcours', parcours: { ...p, oeuvres: avecLumieres(p.oeuvres) } }],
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
      // Les plus récents d'abord ; les souvenirs en attente sont montrés « en relecture ».
      { type: 'liste-souvenirs', souvenirs: data.listSouvenirs().sort((a, b) => b.cree_le.localeCompare(a.cree_le)) },
      { type: 'formulaire-souvenir', erreurs, envoye, valeurs }
    ],
    liens: [accueil]
  };
}

export function pageIntrouvable(chemin) {
  return {
    titre: 'Salle introuvable', statut: 404,
    fil: [accueil], intro: `Rien n'est exposé à l'adresse ${chemin}. Ce souvenir s'est peut-être déjà effacé.`,
    blocs: [], liens: [accueil, { label: 'Visite en liste', href: '/visite' }, lienAide]
  };
}

export function pageErreur() {
  return {
    titre: 'Panne de courant', statut: 500,
    fil: [accueil], intro: 'Une lumière a sauté dans le musée. Réessayez dans un instant.',
    blocs: [], liens: [accueil, lienAide]
  };
}

export function pageLumieres() {
  return {
    titre: 'Les œuvres les plus lumineuses',
    fil: [accueil, { label: 'Lumières', href: '/lumieres' }],
    intro: 'Chaque visiteur, au clavier ou au navigateur, peut allumer une lumière sur la réussite qui l’inspire.',
    blocs: [{
      type: 'classement-lumieres', total: data.totalLumieres(), classement: data.classementLumieres(),
      salles: data.listSalles().map((s) => ({ id: s.id, nom: s.nom, lumieres: lumieresSalle(s.id) }))
    }],
    liens: [{ label: 'Choisir une œuvre', href: '/visite' }, accueil]
  };
}

export function pageAide() {
  return {
    titre: 'Toutes les commandes',
    fil: [accueil, { label: 'Aide', href: '/aide' }],
    intro: 'Le musée se visite aussi au terminal : même adresse, mêmes œuvres, mêmes lumières que sur le web.',
    blocs: [
      { type: 'commandes', titre: 'Visiter et agir', liste: commandesTerminal() },
      { type: 'texte', titre: 'Sous Windows', contenu: 'Tapez curl.exe au lieu de curl dans PowerShell.' },
      { type: 'texte', titre: 'Sans couleurs', contenu: 'Ajoutez ?nocolor à l’adresse, entre guillemets : curl -sL "…/frise?nocolor".' },
      { type: 'texte', titre: 'La version web', contenu: 'Ouvrez la même adresse dans un navigateur : vos lumières et vos souvenirs y sont déjà.' }
    ],
    liens: [accueil]
  };
}

// Version terminal des Coulisses. mesures : mémoire du processus ; poids : octets de l'accueil en texte et en HTML.
export function pageCoulisses(mesures, poids) {
  return {
    titre: 'Les coulisses',
    fil: [accueil, { label: 'Coulisses', href: '/coulisses' }],
    intro: 'Le musée tient dans 300 Mo de mémoire. Voici ce qu’il consomme, en direct.',
    blocs: [{ type: 'memoire', mesures, poids, plafondMo: 300 }],
    liens: [accueil]
  };
}

// Version terminal du Gardien. replique : ce que dit le Gardien ; reponse : ce que le visiteur a écrit.
export function pageGardien({ replique, reponse = null, erreur = null }) {
  return {
    titre: 'Le Gardien',
    fil: [accueil, { label: 'Le Gardien', href: '/gardien' }],
    intro: 'Avant la salle du futur, le Gardien vérifie que vous êtes humain.',
    statut: erreur ? 400 : 200,
    blocs: [{ type: 'gardien', replique, reponse, erreur }],
    liens: [{ label: 'Lui répondre', href: '/gardien', post: ['reponse=Votre réponse ici'] }, accueil]
  };
}

// Données de l'animation /live (terminal seulement).
export function donneesLive() {
  return {
    de: 2006, a: 2046, frise: data.getFrise().map((g) => ({ ...g, oeuvres: avecLumieres(g.oeuvres) })),
    lumieres: data.totalLumieres(), souvenirs: data.listSouvenirs().length
  };
}
