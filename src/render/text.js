// curl-moi ça : rendu texte 80 colonnes du MÊME objet page que render/html.js.
// Aucune donnée ici : tout vient de l'objet page construit par pages.js.
// Boîte à outils : ./term.js (kit « Donnez-lui un terminal »), sans dépendance.
import { NOM_MUSEE, flou } from '../pages.js';
import {
  WIDTH, ansi, PALETTES, gradient, width, pad, truncate, wrap, box, barChart, hr, sideBySide,
  centerBlock, screen, animationChunks
} from './term.js';

const OR = ansi.fg(178); // les lumières
const PRESENT = 2026; //    frontière entre le passé sourcé et les souvenirs du futur (voir schemas.js)
const TYPES = { invention: 'invention', decouverte: 'découverte', aventure: 'aventure', hasard: 'hasard heureux' };

// Retire tout caractère de contrôle (dont ESC) d'un texte venu des données ou d'un visiteur.
const propre = (s) => String(s ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').replace(/ {2,}/g, ' ').trim();
const indente = (lignes, n = 2) => lignes.map((l) => (l ? ' '.repeat(n) + l : l));
const para = (texte, n = 2) => indente(wrap(propre(texte), WIDTH - n), n);
const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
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

// Une commande curl complète, sur une ou plusieurs lignes (continuation « \ »).
function curl(base, l) {
  const url = base + l.href;
  if (!l.post) return [`curl -sL ${url}`];
  if (l.post.every((c) => /^[\w.=-]+$/.test(c))) return [`curl -d "${l.post.join('&')}" ${url}`];
  return [...l.post.map((c, i) => `${i ? '     ' : 'curl '}--data-urlencode "${c}" \\`), `     ${url}`];
}

function commandes(liste, base) {
  const lw = Math.min(26, Math.max(...liste.map((l) => width(l.label))));
  return liste.flatMap((l) => {
    const cmd = curl(base, l);
    const une = `  ${ansi.gray('▸')} ${pad(truncate(l.label, lw), lw)}  ${ansi.cyan(cmd[0])}`;
    if (cmd.length === 1 && width(une) <= WIDTH) return [une];
    return [`  ${ansi.gray('▸')} ${l.label}`, ...cmd.map((c) => `      ${ansi.cyan(c)}`)];
  });
}

/* ─────────────────────────── Morceaux d'écran ─────────────────────────── */

// Une œuvre sur une ligne (année │ titre … ✦ n), et en option son chemin et son type.
function ligneOeuvre(o, { chemin = true, annee = true, graine = o.annee, f = flou(o.annee) } = {}) {
  const lum = o.lumieres == null ? '' : OR(`✦ ${o.lumieres}`);
  const dispo = WIDTH - 9 - (lum ? width(lum) + 2 : 0);
  const titre = truncate(brouiller(propre(o.titre), f, graine), dispo);
  const debut = `  ${annee ? couleurEpoque(o)(String(o.annee)) : '    '} ${ansi.gray('│')} ${ansi.bold(titre)}`;
  const lignes = [lum ? pad(debut, WIDTH - width(lum)) + lum : debut];
  if (chemin) {
    const nature = TYPES[o.type] + (o.epoque === 'futur' ? ' · souvenir du futur' : '');
    lignes.push(`       ${ansi.gray('│')} ${ansi.gray('↳')} ${ansi.cyan(`/oeuvres/${o.id}`)}  ${ansi.gray(nature)}`);
  }
  return lignes;
}

// Une case par année : · rien, ▄ une œuvre, ▆ deux, █ trois et plus. jusqua : années encore éteintes après.
function regle(de, a, nb, jusqua = a) {
  let out = '';
  for (let an = de; an <= a; an++) {
    if (an > jusqua) { out += ' '; continue; }
    const n = nb.get(an) ?? 0;
    const ch = n === 0 ? '·' : n === 1 ? '▄' : n === 2 ? '▆' : '█';
    out += (n === 0 ? ansi.gray : an <= PRESENT ? ansi.cyan : ansi.magenta)(ch);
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
    for (let y = y0; y < y0 + h; y++) occupees.add(y);
    pose(x0, y0, `╭${'─'.repeat(w - 2)}╮`, 'cadre');
    pose(x0, y0 + h - 1, `╰${'─'.repeat(w - 2)}╯`, 'cadre');
    for (let y = y0 + 1; y < y0 + h - 1; y++) { pose(x0, y, '│', 'cadre'); pose(x0 + w - 1, y, '│', 'cadre'); }
    pose(x0 + 2, y0, truncate(` ${propre(s.nom)} `, w - 4), 'nom');
    const oeuvres = pluriel(s.nbOeuvres, 'œuvre'), lum = `✦ ${s.lumieres ?? 0}`;
    const infos = `${oeuvres}  ·  ${lum}`;
    if (h >= 3) {
      const x = x0 + Math.max(1, Math.floor((w - width(infos)) / 2));
      pose(x, y0 + 1, oeuvres, null); pose(x + width(oeuvres) + 2, y0 + 1, '·', 'gris'); pose(x + width(oeuvres) + 5, y0 + 1, lum, 'or');
    }
    if (h >= 4 && width(`/salles/${s.id}`) <= w - 2) pose(x0 + Math.floor((w - width(`/salles/${s.id}`)) / 2), y0 + 2, `/salles/${s.id}`, 'chemin');
  }
  const couloir = [...Array(H).keys()].find((y) => !occupees.has(y));
  if (couloir !== undefined) {
    const t = '◉ vous êtes ici, au centre du musée';
    pose(Math.floor((W - width(t)) / 2), couloir, t, 'or');
  }
  const STYLES = { cadre: ansi.cyan, nom: ansi.bold, gris: ansi.gray, or: OR, chemin: ansi.cyan };
  return centerBlock(grille.map((rang) => {
    let out = '', cur = null, buf = '';
    const vider = () => { if (buf) out += cur ? STYLES[cur](buf) : buf; buf = ''; };
    for (const c of rang) { if (c.st !== cur) { vider(); cur = c.st; } buf += c.ch; }
    vider();
    return out;
  }));
}

/* ─────────────────────────── Un rendu par type de bloc ─────────────────────────── */

const blocs = {
  texte: (b) => [
    ...(b.titre ? [`  ${OR('■')} ${ansi.bold(propre(b.titre))}`] : []),
    ...para(b.contenu, b.titre ? 4 : 2),
    ...(b.href ? [`    ${ansi.gray('↳')} ${ansi.cyan(b.href)}`] : [])
  ],

  'liste-oeuvres': (b) => (b.oeuvres.length ? b.oeuvres.flatMap((o) => ligneOeuvre(o)) : ['  ' + ansi.gray('Cette salle attend encore ses œuvres.')]),

  plan: (b) => [hr(ansi.bold('Le plan du musée')), '', ...plan(b.salles)],

  commandes: (b, { base }) => [...(b.titre ? [hr(ansi.bold(b.titre))] : []), ...commandes(b.liste, base)],

  oeuvre: (b) => {
    const o = b.oeuvre, futur = o.epoque === 'futur', c = couleurEpoque(o);
    const meta = `${o.annee} · ${TYPES[o.type]} · ${propre(b.salle)}${futur ? ' · souvenir du futur' : ''}`;
    // Un paragraphe par ligne du récit, séparés par une ligne vide.
    const corps = String(o.recit).split(/\n+/).filter((p) => p.trim())
      .flatMap((p, i) => [...(i ? [''] : []), ...wrap(brouiller(propre(p), b.flou, o.annee), WIDTH - 8)]);
    if (o.auteurs.length) corps.push('', ...wrap(`Par : ${propre(o.auteurs.join(', '))}`, WIDTH - 8));
    const out = indente(box(corps, { title: c(meta), footer: OR(`✦ ${pluriel(o.lumieres, 'lumière')}`), width: WIDTH - 4, color: c }));
    if (futur && b.flou) out.push('', `  ${ansi.magenta(`Ce souvenir s'efface : ${Math.round((b.flou / 6) * 100)} % brouillé à cette heure de la nuit.`)}`);
    if (o.sources.length) out.push('', `  ${ansi.bold('Sources')}`, ...o.sources.map((s) => `    ${ansi.gray('↗')} ${propre(s)}`));
    return out;
  },

  lumiere: (b, { base }) => {
    if (b.allumee) {
      const a = b.allumee;
      return [
        ...indente(box([
          ansi.green(ansi.bold('✦ Lumière allumée !')),
          ...wrap(`« ${propre(a.oeuvre.titre)} » brille maintenant de ${pluriel(a.lumieres, 'lumière')}.`, WIDTH - 8),
          `Elle est ${a.rang === 1 ? '1re' : `${a.rang}e`} des ${a.sur} œuvres du musée.`
        ], { color: ansi.green, width: WIDTH - 4 })),
        '  La même lumière brille déjà sur le web :', `    ${ansi.cyan(`${base}/oeuvres/${b.id}`)}`
      ];
    }
    if (b.erreur) {
      return [
        ...indente(box([ansi.red(ansi.bold('Lumière refusée.')), ...wrap(propre(b.erreur), WIDTH - 8)], { color: ansi.red, width: WIDTH - 4 })),
        '  Syntaxe :', `    ${ansi.cyan(`curl -d "lumiere=oui" ${base}/oeuvres/${b.id}`)}`
      ];
    }
    return [];
  },

  frise: (b) => {
    const nb = new Map(b.annees.map((g) => [g.annee, g.oeuvres.length]));
    const out = [regle(b.de, b.a, nb), repere(b.de), ''];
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
      const debut = `  ${OR('●')} ${ansi.bold(`Étape ${i + 1}`)} ${ansi.gray('─')} ${couleurEpoque(o)(String(o.annee))}  `;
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
    ...curl(base, { href: '/expo', post: ['titre=Mon souvenir de 2046', 'annee=2040', 'texte=Ce que j’ai vu ce jour-là…'] }).map((l) => `    ${ansi.cyan(l)}`)
  ],

  'classement-lumieres': (b) => {
    const barres = (items) => indente(barChart(items, { width: WIDTH - 4, format: (v) => `✦ ${v}` }));
    return [
      `  ${OR('✦')} ${ansi.bold(`${pluriel(b.total, 'lumière')} allumée${b.total > 1 ? 's' : ''} dans le musée`)}`, '',
      `  ${ansi.bold('Les œuvres')}`,
      ...barres(b.classement.slice(0, 10).map((x) => ({ label: `${x.rang}. ${propre(x.oeuvre.titre)}`, value: x.lumieres, color: x.oeuvre.epoque === 'futur' ? ansi.magenta : OR }))),
      '', `  ${ansi.bold('Par salle')}`,
      ...barres(b.salles.map((s) => ({ label: propre(s.nom), value: s.lumieres, color: ansi.cyan }))),
      ...(b.total ? [] : ['', `  ${ansi.gray('Aucune lumière encore : allumez la première.')}`])
    ];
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

function barreTitre(texte, shift = 0) {
  const g = ` ◆ ${texte} `, d = ' 2006 → 2046 ◆ ';
  return gradient([g + '─'.repeat(Math.max(0, WIDTH - width(g) - width(d))) + d], PALETTES.aurore, { mode: 'horizontal', shift })[0];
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

const QUARANTE = [
  '██╗  ██╗  ██████╗ ',
  '██║  ██║ ██╔═████╗',
  '███████║ ██║██╔██║',
  '╚════██║ ████╔╝██║',
  '     ██║ ╚██████╔╝',
  '     ╚═╝  ╚═════╝ '
];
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
    OR(`✦ ${pluriel(b.lumieres, 'lumière')} allumée${b.lumieres > 1 ? 's' : ''} par les visiteurs`)
  ];
  return [
    `  ${etoiles(7)}`,
    ...centerBlock(sideBySide(gradient(QUARANTE, PALETTES.aurore), droite, 4)),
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
  if (!aCommandes) out.push(`  ${ansi.gray('Aide')} ${ansi.cyan(`curl -sL ${base}/aide`)}  ${ansi.gray('· même adresse dans un navigateur')}`);
  return out;
}

/** Objet page → écran texte (≤ 80 colonnes, UTF-8 NFC, ESC[0m et saut de ligne finaux). */
export function renderText(page, { base = '' } = {}) {
  const ctx = { base };
  const corps = page.blocs
    .filter((b) => b.vue !== 'web')
    .flatMap((b) => { const r = blocs[b.type]?.(b, ctx) ?? []; return r.length ? [...r, ''] : []; });
  return screen(page.banniere ? enteteAccueil(page) : entete(page), corps, pied(page, base, corps));
}

/* ─────────────────────────── Animation /live ─────────────────────────── */

// Le musée s'allume année par année, de 2006 à 2046 ; les souvenirs du futur grésillent.
function imageLive(d, courante, k, { finale = false, base = '' } = {}) {
  const nb = new Map(d.frise.map((g) => [g.annee, g.oeuvres.length]));
  const vues = d.frise.filter((g) => g.annee <= courante).flatMap((g) => g.oeuvres);
  const epoque = courante <= PRESENT ? ansi.cyan('passé sourcé') : ansi.magenta('souvenir du futur');
  const liste = vues.slice(-6).flatMap((o) =>
    ligneOeuvre(o, { chemin: false, f: o.epoque === 'futur' && !finale ? 2 + (k % 3) : 0, graine: o.annee + k }));
  while (liste.length < 6) liste.push('');
  return [
    barreTitre(finale ? `${NOM_MUSEE.toUpperCase()} EST ALLUMÉ` : 'LE MUSÉE S’ALLUME…', k),
    '',
    regle(d.de, d.a, nb, courante),
    finale ? repere(d.de) : `        ${ansi.bold(String(courante))}  ${epoque}`,
    '',
    ...liste,
    '',
    `  ${OR('✦'.repeat(vues.length))} ${ansi.bold(pluriel(vues.length, 'réussite'))}${finale ? ansi.gray(` · ${pluriel(d.lumieres, 'lumière')} allumée${d.lumieres > 1 ? 's' : ''} par les visiteurs`) : ''}`,
    finale ? '  Allumez la vôtre :' : '',
    finale ? `    ${ansi.cyan(`curl -d "lumiere=oui" ${base}/oeuvres/${d.frise[0]?.oeuvres[0]?.id ?? ''}`)}` : ''
  ];
}

/** Images de l'animation, prêtes à envoyer une par une (environ 50 images). */
export function animationLive(d, { base = '' } = {}) {
  const images = [];
  for (let an = d.de; an <= d.a; an++) images.push(imageLive(d, an, an - d.de));
  for (let k = 0; k < 8; k++) images.push(imageLive(d, d.a, d.a - d.de + k));
  images.push(imageLive(d, d.a, 0, { finale: true, base }));
  return animationChunks(images);
}

/** Dernière image seule, en écran fixe (pour ?nocolor ou un client qui ne veut pas d'animation). */
export function imageFinaleLive(d, { base = '' } = {}) {
  return screen(imageLive(d, d.a, 0, { finale: true, base }));
}
