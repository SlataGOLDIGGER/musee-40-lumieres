// curl-moi ça : rendu texte 80 colonnes du MÊME objet page que render/html.js.
// Aucune donnée ici : tout vient de l'objet page construit par pages.js.
// Boîte à outils : ./term.js (kit « Donnez-lui un terminal »), sans dépendance.
import { NOM_MUSEE, flou } from '../pages.js';
import {
  WIDTH, ansi, PALETTES, gradient, width, pad, truncate, wrap, box, bar, barChart, hr, sideBySide,
  centerBlock, screen
} from './term.js';

// Couleurs de luminosité moyenne : lisibles sur fond sombre comme sur fond clair.
const OR = ansi.fg(136); //  les lumières (3,3:1 sur fond blanc, 6,3:1 sur fond noir)
// Une couleur par salle, reprise du site (variables --c-* de public/style.css).
const SALLES = { sante: 168, 'climat-energie': 35, espace: 69, numerique: 37, societe: 173, hasards: 134 };
const COULEURS = new Map(Object.entries(SALLES).map(([id, n]) => [id, ansi.fg(n)]));
const couleurSalle = (id) => COULEURS.get(id) ?? ansi.cyan;
const PRESENT = 2026; //    frontière entre le passé sourcé et les souvenirs du futur (voir schemas.js)
const TYPES = { invention: 'invention', decouverte: 'découverte', aventure: 'aventure', hasard: 'hasard heureux' };

// Retire tout caractère de contrôle (dont ESC) d'un texte venu des données ou d'un visiteur.
const propre = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/ {2,}/g, ' ').trim();
const indente = (lignes, n = 2) => lignes.map((l) => (l ? ' '.repeat(n) + l : l));
const para = (texte, n = 2) => indente(wrap(propre(texte), WIDTH - n), n);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
const accord = (n) => (n > 1 ? 's' : '');
const ordinal = (n) => (n === 1 ? '1re' : `${n}e`);
const fr = (n) => String(Math.round(n * 10) / 10).replace('.', ',');
const couleurEpoque = (o) => (o.epoque === 'futur' ? ansi.magenta : ansi.cyan);

// Les souvenirs du futur s'effacent au fil de la nuit : des lettres se changent en ░.
const bruit = (i, graine) => { const x = Math.sin(i * 12.9898 + graine * 78.233) * 43758.5453; return x - Math.floor(x); };
export function brouiller(texte, f, graine = 0) {
  if (!f) return texte;
  const taux = Math.min(f / 6, 1) * 0.45;
  return Array.from(texte).map((ch, i) => (/[\p{L}\p{N}]/u.test(ch) && bruit(i, graine) < taux ? '░' : ch)).join('');
}

/* ─────────────────────────── Commandes copiables ─────────────────────────── */

// Une commande curl complète, déjà indentée de « retrait » espaces. Si elle dépasse la ligne
// (domaine long, identifiant long), elle est coupée avant l'adresse avec « \ » ; l'adresse
// remonte vers la gauche autant qu'il faut pour tenir dans 80 colonnes. Elle reste copiable.
const SIMPLE = /^[\w.=-]+$/;
function curl(base, l, retrait = 6) {
  const url = base + l.href;
  const marge = ' '.repeat(retrait);
  const suite = ' '.repeat(Math.max(0, Math.min(retrait + 5, WIDTH - width(url)))) + url;
  if (l.post && !l.post.every((c) => SIMPLE.test(c))) {
    return [...l.post.map((c, i) => `${marge}${i ? '     ' : 'curl '}--data-urlencode "${c}" \\`), suite];
  }
  const debut = l.post ? `curl -d "${l.post.join('&')}"` : 'curl -sL';
  return retrait + width(`${debut} ${url}`) <= WIDTH ? [`${marge}${debut} ${url}`] : [`${marge}${debut} \\`, suite];
}
// Les mêmes lignes, en couleur (l'indentation reste hors couleur).
const commandeLignes = (base, l, retrait) => curl(base, l, retrait).map((c) => c.replace(/^( *)(.*)$/, (_, e, t) => e + ansi.cyan(t)));

function commandes(liste, base) {
  const lw = Math.min(26, Math.max(...liste.map((l) => width(l.label))));
  return liste.flatMap((l) => {
    const cmd = curl(base, l, 6);
    const une = `  ${ansi.gray('▸')} ${pad(truncate(l.label, lw), lw)}  ${ansi.cyan(cmd[0].trim())}`;
    if (cmd.length === 1 && width(une) <= WIDTH) return [une];
    return [`  ${ansi.gray('▸')} ${l.label}`, ...commandeLignes(base, l, 6)];
  });
}

/* ─────────────────────────── Morceaux d'écran ─────────────────────────── */

// Une œuvre sur une ligne (année │ titre … ✦ n), et en option son chemin et son type.
// L'année prend la couleur de la salle ; un trait pointillé ┆ signale un souvenir du futur.
function ligneOeuvre(o, { chemin = true, annee = true, graine = o.annee, f = flou(o.annee), eclat = false } = {}) {
  const trait = o.epoque === 'futur' ? ansi.magenta('┆') : ansi.gray('│');
  const lum = o.lumieres == null ? '' : OR(`✦ ${o.lumieres}`);
  const dispo = WIDTH - 9 - (lum ? width(lum) + 2 : 0);
  const titre = truncate(brouiller(propre(o.titre), f, graine), dispo);
  const an = annee ? couleurSalle(o.salle)(String(o.annee)) : '    ';
  const debut = `  ${an} ${eclat ? OR('✦') : trait} ${eclat ? OR(ansi.bold(titre)) : ansi.bold(titre)}`;
  const lignes = [lum ? pad(debut, WIDTH - width(lum)) + lum : debut];
  if (chemin) {
    const debutChemin = `       ${trait} ${ansi.gray('↳')} ${ansi.cyan(`/oeuvres/${o.id}`)}`;
    const natures = o.epoque === 'futur'
      ? [`${TYPES[o.type]} · fiction : souvenir du futur`, 'fiction : souvenir du futur', 'fiction']
      : [TYPES[o.type]];
    const nature = natures.find((n) => width(debutChemin) + 2 + width(n) <= WIDTH);
    lignes.push(nature ? `${debutChemin}  ${ansi.gray(nature)}` : debutChemin);
  }
  return lignes;
}

// La guirlande des années : une ampoule par année, dans la couleur de la salle de son œuvre.
// · année sans œuvre ; jusqua : les années suivantes restent éteintes ; courante : marquée ✦.
function guirlande(de, a, parAnnee, { jusqua = a, courante = null, grain = null } = {}) {
  let out = '';
  for (let an = de; an <= a; an++) {
    const liste = parAnnee.get(an) ?? [];
    if (an === courante) out += OR(ansi.bold('✦'));
    else if (an > jusqua) out += grain ? ansi.magenta(grain(an)) : ' ';
    else if (!liste.length) out += ansi.gray('·');
    else out += couleurSalle(liste[0].salle)('●');
  }
  return `  ${ansi.cyan(String(de))} ${ansi.gray('▕')}${out}${ansi.gray('▏')} ${ansi.magenta(String(a))}`;
}
const repere = (de) => `        ${ansi.cyan(pad('passé sourcé', PRESENT - de))}${OR('▲')} ${ansi.gray(String(PRESENT))} ${ansi.magenta('· souvenirs du futur')}`;

// Plan vu de dessus, dessiné à partir des positions des salles (grille 12 x 8 du site).
function plan(salles) {
  const C = 6;
  const avec = salles.filter((s) => s.plan);
  if (!avec.length) return [];
  const W = Math.max(...avec.map((s) => (s.plan.x + s.plan.l) * C));
  const H = Math.max(...avec.map((s) => s.plan.y + s.plan.h));
  const grille = Array.from({ length: H }, () => Array.from({ length: W }, () => ({ ch: ' ', st: null })));
  const pose = (x, y, texte, st) => { for (const ch of Array.from(texte)) { if (grille[y]?.[x]) grille[y][x] = { ch, st }; x++; } };
  const occupees = new Set();
  for (const s of avec) {
    const x0 = s.plan.x * C, y0 = s.plan.y, w = s.plan.l * C, h = s.plan.h;
    const cadre = couleurSalle(s.id), nom = (t) => ansi.bold(cadre(t));
    for (let y = y0; y < y0 + h; y++) occupees.add(y);
    pose(x0, y0, `╭${'─'.repeat(w - 2)}╮`, cadre);
    pose(x0, y0 + h - 1, `╰${'─'.repeat(w - 2)}╯`, cadre);
    for (let y = y0 + 1; y < y0 + h - 1; y++) { pose(x0, y, '│', cadre); pose(x0 + w - 1, y, '│', cadre); }
    pose(x0 + 2, y0, truncate(` ${propre(s.nom)} `, w - 4), nom);
    const oeuvres = pluriel(s.nbOeuvres, 'œuvre'), lum = `✦ ${s.lumieres ?? 0}`;
    if (h >= 3) {
      const x = x0 + Math.max(1, Math.floor((w - width(`${oeuvres}  ·  ${lum}`)) / 2));
      pose(x, y0 + 1, oeuvres, null); pose(x + width(oeuvres) + 2, y0 + 1, '·', ansi.gray); pose(x + width(oeuvres) + 5, y0 + 1, lum, OR);
    }
    if (h >= 4 && width(`/salles/${s.id}`) <= w - 2) pose(x0 + Math.floor((w - width(`/salles/${s.id}`)) / 2), y0 + 2, `/salles/${s.id}`, ansi.cyan);
  }
  const couloir = [...Array(H).keys()].find((y) => !occupees.has(y));
  if (couloir !== undefined) {
    const t = '◉ vous êtes ici · grand couloir';
    pose(Math.floor((W - width(t)) / 2), couloir, t, OR);
  }
  return centerBlock(grille.map((rang) => {
    let out = '', cur = null, buf = '';
    const vider = () => { if (buf) out += cur ? cur(buf) : buf; buf = ''; };
    for (const c of rang) { if (c.st !== cur) { vider(); cur = c.st; } buf += c.ch; }
    vider();
    return out;
  }));
}

// Une jauge : partie pleine dans la couleur donnée, le reste en pointillés discrets.
const jauge = (v, max, w, c) => { const plein = bar(v, max, w).trimEnd(); return (plein ? c(plein) : '') + ansi.gray('·'.repeat(w - width(plein))); };

// Une ligne de classement : rang, année (couleur de la salle), titre entier, lumières à droite.
function ligneClassement(x, { marque = false, retrait = 2 } = {}) {
  const lum = OR(`✦ ${x.lumieres}`);
  const debut = `${' '.repeat(retrait)}${marque ? OR('▸') : ' '}${pad(String(x.rang), 2, 'right')}  ${couleurSalle(x.oeuvre.salle)(String(x.oeuvre.annee))}  `;
  const titre = truncate(propre(x.oeuvre.titre), WIDTH - width(debut) - width(lum) - 2);
  return pad(debut + (marque ? ansi.bold(titre) : titre), WIDTH - width(lum)) + lum;
}

/* ─────────────────────────── Un rendu par type de bloc ─────────────────────────── */

const blocs = {
  // Titre et contenu sur une ligne quand ils tiennent ; la puce prend la couleur de la salle.
  texte: (b) => {
    if (!b.titre) return para(b.contenu);
    const salle = b.href?.match(/^\/salles\/([\w-]+)$/)?.[1];
    const puce = salle ? couleurSalle(salle)('■') : OR('■');
    const titre = propre(b.titre), contenu = propre(b.contenu);
    const tete = contenu && width(`${titre} · ${contenu}`) <= WIDTH - 4
      ? [`  ${puce} ${ansi.bold(titre)} ${ansi.gray('·')} ${contenu}`]
      : [`  ${puce} ${ansi.bold(titre)}`, ...(contenu ? para(contenu, 4) : [])];
    return [...tete, ...(b.href ? [`    ${ansi.gray('↳')} ${ansi.cyan(b.href)}`] : [])];
  },

  'liste-oeuvres': (b) => (b.oeuvres.length
    ? b.oeuvres.flatMap((o) => ligneOeuvre(o, { chemin: !b.compacte }))
    : ['  ' + ansi.gray('Cette salle attend encore ses œuvres.')]),

  plan: (b) => [hr(ansi.bold('Le plan du musée')), '', ...plan(b.salles)],

  'en-ce-moment': (b) => {
    const out = [hr(ansi.bold('En ce moment au musée'))];
    if (b.lumieres && b.top) {
      out.push(`  ${OR('✦')} ${ansi.bold(`${pluriel(b.lumieres, 'lumière')} allumée${accord(b.lumieres)} par les visiteurs.`)} La plus lumineuse :`);
      out.push(ligneClassement(b.top, { retrait: 3 }));
    } else {
      out.push(`  ${OR('✦')} Aucune lumière allumée pour l’instant : la première vous attend.`);
    }
    out.push(`  ${ansi.magenta('◆')} ${pluriel(b.souvenirs, 'souvenir')} du futur confié${accord(b.souvenirs)} à l’expo éphémère.`);
    return out;
  },

  commandes: (b, { base }) => [...(b.titre ? [hr(ansi.bold(b.titre))] : []), ...commandes(b.liste, base)],

  oeuvre: (b) => {
    const o = b.oeuvre, futur = o.epoque === 'futur', c = couleurSalle(o.salle);
    const meta = `${o.annee} · ${TYPES[o.type]} · ${propre(b.salle)}${futur ? ' · fiction : souvenir du futur' : ''}`;
    const brouille = (p) => brouiller(p, b.flou, o.annee);
    // Un paragraphe par ligne du récit ; le dernier (« Le saviez-vous ? ») a son encadré, comme sur le web.
    const paras = String(o.recit).split(/\n+/).map(propre).filter(Boolean);
    const saviez = paras.length > 1 ? paras.pop().replace(/^Le saviez-vous\s*\?\s*/i, '') : null;
    const corps = paras.flatMap((p, i) => [...(i ? [''] : []), ...wrap(brouille(p), WIDTH - 8)]);
    if (o.auteurs.length) corps.push('', ...wrap(`Par : ${propre(o.auteurs.join(', '))}`, WIDTH - 8));
    const out = indente(box(corps, { title: c(meta), footer: OR(`✦ ${pluriel(o.lumieres, 'lumière')}`), width: WIDTH - 4, color: c }));
    if (saviez) out.push(...indente(box(wrap(brouille(saviez), WIDTH - 8), { title: OR(ansi.bold('Le saviez-vous ?')), width: WIDTH - 4, color: OR })));
    if (futur && b.flou) out.push('', `  ${ansi.magenta(`Ce souvenir s'efface : ${Math.round((b.flou / 6) * 100)} % brouillé à cette heure de la nuit.`)}`);
    // Une adresse trop longue est repliée sur plusieurs lignes plutôt que coupée : elle reste complète.
    if (o.sources.length) out.push('', `  ${ansi.bold('Sources')}`, ...o.sources.flatMap((s) =>
      wrap(propre(s), WIDTH - 6).map((l, i) => `${i ? '      ' : `    ${ansi.gray('↗')} `}${l}`)));
    return out;
  },

  lumiere: (b, { base }) => {
    if (b.allumee) {
      const a = b.allumee;
      const mouvement = a.ancienRang > a.rang
        ? `Elle passe de la ${ordinal(a.ancienRang)} à la ${ordinal(a.rang)} place sur ${a.sur}.`
        : `Elle tient la ${ordinal(a.rang)} place sur ${a.sur}.`;
      return [
        ...indente(box([
          ansi.green(ansi.bold('✦ Lumière allumée !')),
          ...wrap(`« ${propre(a.oeuvre.titre)} » brille maintenant de ${pluriel(a.lumieres, 'lumière')}.`, WIDTH - 8),
          mouvement
        ], { color: ansi.green, width: WIDTH - 4 })),
        '', `  ${ansi.bold('Le podium')}`,
        ...(b.podium ?? []).filter((x) => x.lumieres > 0).map((x) => ligneClassement(x, { marque: x.oeuvre.id === b.id })),
        '', '  La même lumière brille déjà sur le web :', `    ${ansi.cyan(`${base}/oeuvres/${b.id}`)}`
      ];
    }
    if (b.erreur) {
      return [
        ...indente(box([ansi.red(ansi.bold('Lumière refusée.')), ...wrap(propre(b.erreur), WIDTH - 8)], { color: ansi.red, width: WIDTH - 4 })),
        '  Syntaxe :', ...commandeLignes(base, { href: `/oeuvres/${b.id}`, post: ['lumiere=oui'] }, 4)
      ];
    }
    return [];
  },

  frise: (b) => {
    const parAnnee = new Map(b.annees.map((g) => [g.annee, g.oeuvres]));
    const out = [guirlande(b.de, b.a, parAnnee), repere(b.de), ''];
    let futur = false;
    for (const g of b.annees) {
      if (!futur && g.annee > PRESENT) {
        futur = true;
        out.push(`  ${hr(OR(`${PRESENT} · aujourd'hui · le futur commence ici`), WIDTH - 2)}`);
      }
      g.oeuvres.forEach((o, i) => out.push(...ligneOeuvre(o, { chemin: false, annee: i === 0, f: g.flou })));
    }
    return out;
  },

  parcours: (b) => [
    ...b.parcours.oeuvres.flatMap((o, i) => {
      const lum = OR(`✦ ${o.lumieres ?? 0}`);
      const debut = `  ${couleurSalle(o.salle)('●')} ${ansi.bold(`Étape ${i + 1}`)} ${ansi.gray('─')} ${couleurSalle(o.salle)(String(o.annee))}  `;
      const titre = truncate(brouiller(propre(o.titre), flou(o.annee), o.annee), WIDTH - width(debut) - width(lum) - 2);
      return [pad(debut + titre, WIDTH - width(lum)) + lum, `  ${ansi.gray('│')}   ${ansi.gray('↳')} ${ansi.cyan(`/oeuvres/${o.id}`)}`, `  ${ansi.gray('│')}`];
    }),
    `  ${OR('◆')} ${ansi.bold('Fin de la visite')}`
  ],

  'liste-souvenirs': (b) => {
    if (!b.souvenirs.length) return ['  ' + ansi.gray('Aucun souvenir pour l’instant : soyez le premier.')];
    const MAX = 4;
    const out = b.souvenirs.slice(0, MAX).flatMap((s) => {
      const relecture = s.statut !== 'publie';
      const c = relecture ? OR : ansi.green;
      const pied = c(relecture ? 'en relecture' : 'exposé') + (s.pseudo ? ansi.gray(' · vu par ') + propre(s.pseudo) : '');
      return indente(box(wrap(propre(s.texte), WIDTH - 8), { title: ansi.bold(`${s.annee} · ${propre(s.titre)}`), footer: pied, width: WIDTH - 4, color: c }));
    });
    if (b.souvenirs.length > MAX) out.push(`  ${ansi.gray(`… et ${b.souvenirs.length - MAX} autres souvenirs, tous visibles sur le web.`)}`);
    return out;
  },

  'formulaire-souvenir': (b, { base }) => [
    ...(b.envoye ? [
      ...indente(box([
        ansi.green(ansi.bold('Merci !')),
        ...wrap(`Votre souvenir « ${propre(b.envoye.titre)} » est exposé ci-dessus, en relecture. Il apparaît aussi sur le web.`, WIDTH - 8)
      ], { color: ansi.green, width: WIDTH - 4 })),
      `  Sur le web : ${ansi.cyan(`${base}/expo`)}`, ''
    ] : []),
    ...(b.erreurs ? [`  ${ansi.red(ansi.bold('Souvenir refusé :'))}`, ...b.erreurs.map((e) => `    ${ansi.red('-')} ${propre(e)}`), ''] : []),
    `  ${ansi.bold('Proposer un souvenir de 2046')}`,
    `  ${ansi.gray('Titre : 3 à 80 caractères · année : 2027 à 2046 · texte : 10 à 500 caractères')}`,
    ...commandeLignes(base, { href: '/expo', post: ['titre=Mon souvenir de 2046', 'annee=2040', 'texte=Ce que j’ai vu ce jour-là…'] }, 4)
  ],

  // Titres entiers, échelle fixe (au moins 10) : une seule lumière ne remplit pas toute la barre.
  'classement-lumieres': (b, { base }) => {
    const allumees = b.classement.filter((x) => x.lumieres > 0);
    const attente = b.classement.filter((x) => !x.lumieres);
    const echelle = Math.max(10, ...b.classement.map((x) => x.lumieres));
    const MAX = 8;
    const out = [`  ${OR('✦')} ${ansi.bold(`${pluriel(b.total, 'lumière')} allumée${accord(b.total)} dans le musée`)}`, ''];
    if (allumees.length) {
      out.push(`  ${ansi.bold('Les œuvres allumées')}`);
      for (const x of allumees.slice(0, MAX)) out.push(ligneClassement(x), `       ${jauge(x.lumieres, echelle, WIDTH - 9, couleurSalle(x.oeuvre.salle))}`);
      if (allumees.length > MAX) out.push(`       ${ansi.gray(`… et ${allumees.length - MAX} autres œuvres allumées, toutes sur le web.`)}`);
      out.push('');
    }
    if (attente.length) {
      const o = attente[0].oeuvre;
      const qui = attente.length === 1 ? '1 œuvre attend sa' : `${attente.length} œuvres attendent leur`;
      out.push(...wrap(`${qui} première lumière, par exemple « ${propre(o.titre)} » :`, WIDTH - 2).map((l) => `  ${ansi.gray(l)}`),
        ...commandeLignes(base, { href: `/oeuvres/${o.id}`, post: ['lumiere=oui'] }, 4), '');
    }
    const echelleSalles = Math.max(10, ...b.salles.map((s) => s.lumieres));
    out.push(`  ${ansi.bold('Par salle')}`,
      ...indente(barChart(b.salles.map((s) => ({ label: propre(s.nom), value: s.lumieres, color: couleurSalle(s.id) })), { width: WIDTH - 4, max: echelleSalles, format: (v) => `✦ ${v}` })));
    return out;
  },

  memoire: (b) => {
    const m = b.mesures, P = b.plafondMo;
    const duree = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 60)} min ${s % 60} s`);
    const out = [
      `  ${ansi.bold(`Plafond : ${P} Mo`)} ${ansi.gray('(au-delà, le système arrête le musée)')}`, '',
      ...indente(barChart([
        { label: 'Mémoire totale (RSS)', value: m.rssMo, color: m.rssMo > P * 0.8 ? ansi.red : ansi.green },
        { label: 'Tas JS utilisé', value: m.heapUtiliseMo, color: ansi.cyan },
        { label: 'Tas JS réservé', value: m.heapTotalMo, color: ansi.blue },
        { label: 'Mémoire externe', value: m.externeMo, color: ansi.magenta }
      ], { width: WIDTH - 4, max: P, format: (v) => `${fr(v)} Mo` })),
      '', `  En ligne depuis ${duree(m.uptimeS)}.`
    ];
    if (b.poids) {
      const { texte, html } = b.poids;
      const verdict = html > texte ? `Le terminal est ${fr(html / texte)} fois plus léger.` : `Le HTML est ${fr(texte / html)} fois plus léger.`;
      out.push('', `  ${ansi.bold('Le poids de l’accueil')}`,
        ...indente(barChart([
          { label: 'En texte (curl)', value: texte, color: ansi.green },
          { label: 'Sur le web (HTML, CSS, JS)', value: html, color: OR }
        ], { width: WIDTH - 4, format: (v) => `${fr(v / 1024)} Ko` })),
        `  ${ansi.gray(verdict)}`);
    }
    return out;
  },

  gardien: (b) => [
    ...(b.reponse ? [...para(`Vous : ${b.reponse}`), ''] : []),
    ...(b.erreur ? [`  ${ansi.red(propre(b.erreur))}`, ''] : []),
    ...indente(box(wrap(propre(b.replique), WIDTH - 8), { title: OR(ansi.bold('Le Gardien')), width: WIDTH - 4, color: OR })),
    '', ...para('Pour l’interrogatoire complet, cinq questions et un verdict, ouvrez la même adresse dans un navigateur.')
  ]
};

/* ─────────────────────────── En-tête, accueil, pied ─────────────────────────── */

function barreTitre(texte, shift = 0, palette = PALETTES.aurore) {
  const g = ` ◆ ${texte} `, d = ' 2006 → 2046 ◆ ';
  return gradient([g + '─'.repeat(Math.max(0, WIDTH - width(g) - width(d))) + d], palette, { mode: 'horizontal', shift })[0];
}

function entete(page) {
  return [
    barreTitre(NOM_MUSEE.toUpperCase()),
    ...(page.fil.length > 1 ? [`  ${ansi.gray(page.fil.map((f) => propre(f.label)).join(' › '))}`] : []),
    '',
    ...indente(wrap(propre(page.titre), WIDTH - 2).map(ansi.bold)),
    ...(page.intro ? para(page.intro) : []),
    ''
  ];
}

// Chiffres géants, même police que le « 40 » de l'accueil (style « ANSI Shadow »).
const CHIFFRES = {
  0: [' ██████╗ ', '██╔═████╗', '██║██╔██║', '████╔╝██║', '╚██████╔╝', ' ╚═════╝ '],
  1: [' ██╗', '███║', '╚██║', ' ██║', ' ██║', ' ╚═╝'],
  2: ['██████╗ ', '╚════██╗', ' █████╔╝', '██╔═══╝ ', '███████╗', '╚══════╝'],
  3: ['██████╗ ', '╚════██╗', ' █████╔╝', ' ╚═══██╗', '██████╔╝', '╚═════╝ '],
  4: ['██╗  ██╗', '██║  ██║', '███████║', '╚════██║', '     ██║', '     ╚═╝'],
  5: ['███████╗', '██╔════╝', '███████╗', '╚════██║', '███████║', '╚══════╝'],
  6: [' ██████╗ ', '██╔════╝ ', '███████╗ ', '██╔═══██╗', '╚██████╔╝', ' ╚═════╝ '],
  7: ['███████╗', '╚════██║', '    ██╔╝', '   ██╔╝ ', '   ██║  ', '   ╚═╝  '],
  8: [' █████╗ ', '██╔══██╗', '╚█████╔╝', '██╔══██╗', '╚█████╔╝', ' ╚════╝ '],
  9: [' █████╗ ', '██╔══██╗', '╚██████║', ' ╚═══██║', ' █████╔╝', ' ╚════╝ ']
};
const grandNombre = (texte) => Array.from({ length: 6 }, (_, i) => Array.from(String(texte)).map((c) => CHIFFRES[c][i]).join(' '));
const etoiles = (graine) => OR(Array.from({ length: WIDTH - 4 }, (_, i) => { const r = bruit(i, graine); return r < 0.03 ? '✦' : r < 0.1 ? '·' : ' '; }).join(''));

function enteteAccueil(page) {
  const b = page.banniere;
  const [de, a] = b.periode;
  const droite = [
    '',
    ansi.bold(NOM_MUSEE.toUpperCase()),
    propre(b.sousTitre),
    `${ansi.cyan(String(de))} ${gradient(['━'.repeat(18) + '▶'], PALETTES.aurore, { mode: 'horizontal' })[0]} ${ansi.magenta(String(a))}`,
    '',
    OR(`✦ ${pluriel(b.oeuvres, 'réussite')} dans ${pluriel(b.salles, 'salle')}`)
  ];
  return [
    `  ${etoiles(7)}`,
    ...centerBlock(sideBySide(gradient(grandNombre(40), PALETTES.aurore), droite, 4)),
    `  ${etoiles(11)}`,
    ...indente(box(page.propos.map(propre), { title: ansi.bold('Le propos'), width: WIDTH - 4, color: ansi.gray })),
    ''
  ];
}

function pied(page, base, corps) {
  const out = [];
  const aCommandes = page.blocs.some((b) => b.type === 'commandes' && b.vue !== 'web');
  if (!aCommandes && page.liens.length) out.push(hr('Et ensuite ?'), ...commandes(page.liens, base), '');
  if (corps.some((l) => l.includes('↳'))) out.push(`  ${ansi.gray('↳ un chemin s’ouvre avec')} ${ansi.cyan(`curl -sL ${base}/…`)}`);
  if (!aCommandes) {
    const aide = `  ${ansi.gray('Aide')} ${ansi.cyan(`curl -sL ${base}/aide`)}`;
    const suite = `  ${ansi.gray('· même adresse dans un navigateur')}`;
    out.push(width(aide + suite) <= WIDTH ? aide + suite : aide);
  }
  return out;
}

/** Objet page → écran texte (≤ 80 colonnes, UTF-8 NFC, ESC[0m et saut de ligne finaux). */
export function renderText(page, { base = '' } = {}) {
  const ctx = { base };
  const visibles = page.blocs.filter((b) => b.vue !== 'web');
  const corps = visibles.flatMap((b, i) => {
    const r = blocs[b.type]?.(b, ctx) ?? [];
    if (!r.length) return [];
    // Un titre de salle reste collé à la liste de ses œuvres.
    const colle = b.type === 'texte' && visibles[i + 1]?.type === 'liste-oeuvres';
    return colle ? r : [...r, ''];
  });
  return screen(page.banniere ? enteteAccueil(page) : entete(page), corps, pied(page, base, corps));
}

/* ─────────────────────────── Animation /live ─────────────────────────── */

// Grain de brouillage pour le passage de 2026 : des blocs se changent en ░▒▓.
const grainer = (lignes, graine) => lignes.map((l, y) => Array.from(l).map((ch, x) => (ch !== ' ' && bruit(x + y * 97, graine) < 0.35 ? '░▒▓'[Math.floor(bruit(x, y + graine) * 3)] : ch)).join(''));

// Une image de l'animation (18 à 20 lignes). courante : l'année affichée.
// eclat : les œuvres de l'année brillent ; glitch : passage de 2026 ; finale : écran de fin.
function imageLive(d, { courante, k = 0, eclat = false, glitch = false, finale = false, vague = 0, base = '' }) {
  const parAnnee = new Map(d.frise.map((g) => [g.annee, g.oeuvres]));
  const toutes = d.frise.flatMap((g) => g.oeuvres);
  const vues = finale ? toutes : d.frise.filter((g) => g.annee <= courante).flatMap((g) => g.oeuvres);
  const futur = !finale && courante > PRESENT;

  let gauche, droite;
  if (finale) {
    gauche = gradient(grandNombre(40), PALETTES.aurore, { shift: vague });
    droite = [
      '', ansi.bold(NOM_MUSEE.toUpperCase()), `${pluriel(toutes.length, 'réussite')} · ${d.de} → ${d.a}`,
      OR(`✦ ${pluriel(d.lumieres, 'lumière')} allumée${accord(d.lumieres)}`),
      ansi.magenta(`◆ ${pluriel(d.souvenirs, 'souvenir')} du futur`), ''
    ];
  } else {
    const chiffres = grandNombre(courante);
    gauche = gradient(glitch ? grainer(chiffres, k) : chiffres, futur || glitch ? PALETTES.aurore : PALETTES.lagon, { mode: 'vertical' });
    droite = ['', '', futur || glitch ? ansi.magenta('souvenir du futur') : ansi.cyan('passé sourcé'),
      OR(`✦ ${pluriel(vues.length, 'réussite')} allumée${accord(vues.length)}`), '', ''];
  }

  const regle = finale
    ? guirlande(d.de, d.a, parAnnee)
    : guirlande(d.de, d.a, parAnnee, glitch
      ? { jusqua: PRESENT, grain: (an) => '░▒▓'[Math.floor(bruit(an, k) * 3)] }
      : { jusqua: courante, courante });
  const sousRegle = finale ? repere(d.de) : glitch ? '' : `${' '.repeat(8 + courante - d.de)}${OR('▲')}`;

  const nouvelles = new Set((parAnnee.get(courante) ?? []).map((o) => o.id));
  const liste = vues.slice(-4).flatMap((o) => ligneOeuvre(o, {
    chemin: false, eclat: eclat && nouvelles.has(o.id),
    f: o.epoque === 'futur' && !finale ? 2 + (k % 3) : 0, graine: o.annee + k
  }));
  while (liste.length < 4) liste.push('');

  let bas;
  if (finale) {
    const cible = toutes.find((o) => !o.lumieres) ?? toutes[0];
    bas = cible ? ['  Allumez la vôtre :', ...commandeLignes(base, { href: `/oeuvres/${cible.id}`, post: ['lumiere=oui'] }, 4)] : [''];
  } else if (glitch) {
    bas = [`  ${ansi.magenta(ansi.bold('Ici commencent vos souvenirs du futur.'))}`];
  } else if (futur && !toutes.some((o) => o.epoque === 'futur')) {
    bas = [`  ${ansi.magenta('Futur encore vide. Écrivez-le :')} ${ansi.cyan(`curl -sL ${base}/expo`)}`];
  } else if (futur) {
    bas = [`  ${ansi.magenta('Souvenirs du futur : ils grésillent, ils s’effacent.')}`];
  } else bas = [''];

  return [
    barreTitre(finale ? `${NOM_MUSEE.toUpperCase()} EST ALLUMÉ` : 'LE MUSÉE S’ALLUME…', k, futur || glitch ? PALETTES.braise : PALETTES.aurore),
    '', ...centerBlock(sideBySide(gauche, droite, 4)), '', regle, sousRegle, '', ...liste, '', ...bas
  ];
}

// Ne renvoie que les lignes qui changent : on remonte en haut de l'image, on saute les lignes
// identiques (simple saut de ligne) et on réécrit les autres, puis on efface ce qui reste dessous. Chaque morceau finit par un saut
// de ligne : curl l'affiche aussitôt, même sans -N.
function morceaux(images) {
  let avant = [];
  return images.map(({ lignes, ms }) => {
    const l = lignes.map((x) => (width(x) > WIDTH ? truncate(x, WIDTH) : x));
    const monte = avant.length ? `\x1b[${avant.length}A\r` : '';
    // La dernière ligne est toujours réécrite : l'effacement ESC[J qui la suit la viderait sinon.
    const corps = l.map((x, i) => (x === avant[i] && i < l.length - 1 ? '' : `${x}\x1b[K`)).join('\n');
    avant = l;
    return { morceau: monte + corps + '\x1b[J\n', ms };
  });
}

/**
 * Animation (environ 5 s) : les années défilent, vite quand elles sont vides, plus lentement quand
 * une œuvre s'allume ; passage de 2026 brouillé ; le « 40 » s'illumine ; écran final fixe.
 * Renvoie [{ morceau, ms }] : le texte à envoyer et la pause qui suit.
 */
export function animationLive(d, { base = '' } = {}) {
  const parAnnee = new Map(d.frise.map((g) => [g.annee, g.oeuvres]));
  const poids = (an) => ((parAnnee.get(an) ?? []).length ? 1 : 0.2);
  let somme = 0;
  for (let an = d.de; an <= d.a; an++) somme += poids(an);
  const BUDGET = 4000;
  const images = [];
  let passage = false;
  for (let an = d.de; an <= d.a; an++) {
    const k = an - d.de;
    const ms = Math.max(30, Math.round((BUDGET * poids(an)) / somme));
    if (an > PRESENT && !passage) {
      passage = true;
      for (let g = 0; g < 4; g++) images.push({ lignes: imageLive(d, { courante: an, k: k + g, glitch: true, base }), ms: 70 });
    }
    if ((parAnnee.get(an) ?? []).length) {
      images.push({ lignes: imageLive(d, { courante: an, k, eclat: true, base }), ms: Math.round(ms * 0.45) });
      images.push({ lignes: imageLive(d, { courante: an, k, base }), ms: Math.round(ms * 0.55) });
    } else {
      images.push({ lignes: imageLive(d, { courante: an, k, base }), ms });
    }
  }
  for (let v = 1; v <= 6; v++) images.push({ lignes: imageLive(d, { courante: d.a, k: v, finale: true, vague: v, base }), ms: 90 });
  images.push({ lignes: imageLive(d, { courante: d.a, finale: true, base }), ms: 0 });
  return morceaux(images);
}

/** Dernière image seule, en écran fixe (pour ?nocolor ou un client qui ne veut pas d'animation). */
export function imageFinaleLive(d, { base = '' } = {}) {
  return screen(imageLive(d, { courante: d.a, finale: true, base }));
}
