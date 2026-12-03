// curl-moi ça (membre 1) : rendu texte 80 colonnes du MÊME objet page.
// Version de base fonctionnelle, à enrichir (frise ASCII, cadres, couleurs ANSI optionnelles...).
import { NOM_MUSEE } from '../pages.js';

const L = 80;
const ligne = (c = '─') => c.repeat(L);
export function couper(texte, largeur = L, retrait = '') {
  const out = []; let cur = retrait;
  for (const mot of String(texte).split(/\s+/).filter(Boolean)) {
    if (cur.length + mot.length + 1 > largeur && cur.trim()) { out.push(cur.trimEnd()); cur = retrait; }
    cur += (cur.trim() ? ' ' : '') + mot;
  }
  if (cur.trim()) out.push(cur.trimEnd());
  return out.join('\n');
}
const oeuvreCourte = (o) => `${couper(`${o.annee}  ${o.titre}${o.epoque === 'futur' ? ' (fiction : souvenir du futur)' : ''}`, L, '  ')}\n${couper(`→ /oeuvres/${o.id}`, L, '        ')}`;

const blocs = {
  texte: (b) => [b.titre && `## ${b.titre}${b.href ? `  → ${b.href}` : ''}`, couper(b.contenu)].filter(Boolean).join('\n'),
  'liste-oeuvres': (b) => b.oeuvres.map(oeuvreCourte).join('\n') || '  (salle vide)',
  oeuvre: ({ oeuvre: o }) => [
    `${o.annee} · ${o.type}${o.epoque === 'futur' ? ' · fiction : souvenir du futur' : ''}`, '', o.recit.split('\n').map((p) => couper(p)).join('\n\n'),
    o.auteurs.length && `\nPar : ${o.auteurs.join(', ')}`,
    o.sources.length && `\nSources :\n${o.sources.map((s) => `  ${s}`).join('\n')}`
  ].filter(Boolean).join('\n'),
  frise: (b) => b.annees.map((g) => g.oeuvres.map((o, i) => `${i ? '      ' : String(g.annee).padEnd(6)}│ ${o.titre}`.slice(0, L)).join('\n')).join('\n'),
  parcours: (b) => b.parcours.oeuvres.map((o, i) => `Étape ${i + 1}\n${oeuvreCourte(o)}`).join('\n'),
  plan: (b) => b.salles.map((s) => `  [${s.ordre}] ${s.nom.padEnd(20)} ${String(s.nbOeuvres).padStart(2)} œuvre(s)   → /salles/${s.id}`).join('\n'),
  'liste-souvenirs': (b) => b.souvenirs.map((s) => couper(`${s.annee} · ${s.titre} : ${s.texte}`, L, '  ')).join('\n'),
  'formulaire-souvenir': ({ erreurs, envoye }) => [
    envoye && `Merci ! Votre souvenir « ${envoye.titre} » sera exposé après relecture.`,
    erreurs && ['Souvenir refusé :', ...erreurs.map((e) => `  - ${e}`)].join('\n'),
    'Proposer un souvenir :', '  curl -sL -X POST -d "titre=...&annee=2040&texte=..." <adresse>/expo'
  ].filter(Boolean).join('\n')
};

export function renderText(page, base = '') {
  const parties = [
    ligne('═'), NOM_MUSEE.toUpperCase().padStart((L + NOM_MUSEE.length) / 2), ligne('═'),
    page.fil.length > 1 ? page.fil.map((f) => f.label).join(' › ') : null,
    '', `# ${page.titre}`, page.intro ? couper(page.intro) : null, '',
    ...page.blocs.map((b) => blocs[b.type]?.(b)).filter(Boolean).flatMap((t) => [t, '']),
    ligne(), 'Pour continuer :',
    ...page.liens.map((l) => `  ${l.label}\n      curl -sL ${base}${l.href}`),
    ligne()
  ];
  return parties.filter((p) => p !== null).join('\n') + '\n';
}
