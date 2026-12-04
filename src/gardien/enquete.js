// To IA or not to BE (membre 3) : la mécanique de l'enquête.
// Prépare la conversation pour l'IA, puis vérifie et nettoie sa réponse. Aucune dépendance.
import { CONSIGNES } from './personnage.js';

export const MIN_REPONSES = 5; // le Gardien ne conclut pas avant…
export const MAX_REPONSES = 8; // … et conclut au plus tard ici (règle du défi : 5 à 8)

export const texte = (v, max) =>
  (typeof v === 'string' ? v : '').replace(/\u0000/g, '').trim().slice(0, max);

const nombre = (v, min, max) => {
  const n = Number(v);
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n * 10) / 10)) : 0;
};

const virgule = (n) => String(n).replace('.', ',');

function lireMesures(m) {
  m = m && typeof m === 'object' ? m : {};
  return {
    longueur: nombre(m.longueur, 0, 100000),
    mots: nombre(m.mots, 0, 20000),
    tape: nombre(m.tape, 0, 100000),
    collages: nombre(m.collages, 0, 100),
    caracteresColles: nombre(m.caracteresColles, 0, 100000),
    effacements: nombre(m.effacements, 0, 100000),
    sortiesOnglet: nombre(m.sortiesOnglet, 0, 100),
    secondesHorsOnglet: nombre(m.secondesHorsOnglet, 0, 100000),
    delaiPremiereTouche: nombre(m.delaiPremiereTouche, 0, 100000),
    dureeSaisie: nombre(m.dureeSaisie, 0, 100000),
    vitesse: m.vitesse == null ? null : nombre(m.vitesse, 0, 1000),
    indices: (Array.isArray(m.indicesTexte) ? m.indicesTexte : [])
      .slice(0, 6)
      .map((i) => texte(typeof i === 'string' ? i : i && i.label, 80))
      .filter(Boolean),
  };
}

// Relit la partie envoyée par le navigateur (déjà validée par zod) et compte les réponses.
export function lirePartie({ historique = [], heureLocale = '' } = {}) {
  const min = MIN_REPONSES;
  const max = MAX_REPONSES;
  const propre = [];
  for (const e of historique) {
    if (e.role === 'detective') propre.push({ role: 'detective', texte: texte(e.texte, 1200) || '…' });
    else propre.push({ role: 'visiteur', texte: texte(e.texte, 1500) || '(réponse vide)', mesures: e.mesures ? lireMesures(e.mesures) : null });
  }
  const tour = propre.filter((e) => e.role === 'visiteur').length;
  if (!tour) return { erreur: 'aucune réponse du visiteur' };
  if (tour > max) return { erreur: 'la partie est déjà terminée' };
  if (propre[propre.length - 1].role !== 'visiteur') return { erreur: 'le dernier message doit venir du visiteur' };
  return { historique: propre, tour, min, max, heure: texte(heureLocale, 80) };
}

// Résumé lisible des mesures, transmis à l'IA avec chaque réponse.
function resumeMesures(m) {
  if (!m) return 'aucune mesure de frappe : réponse envoyée depuis un terminal (curl)';
  const morceaux = [`${m.longueur} caractères, ${m.mots} mots`];
  if (m.collages > 0) {
    morceaux.push(`COLLÉE depuis le presse-papiers (${m.collages} collage(s), ${m.caracteresColles} caractères collés, ${m.tape} tapés au clavier)`);
  } else {
    morceaux.push(`tapée au clavier (${m.tape} caractères tapés)`);
  }
  if (m.vitesse) morceaux.push(`frappe à ${virgule(m.vitesse)} car./s${m.vitesse > 12 ? ' (vitesse surhumaine)' : ''}`);
  morceaux.push(`${m.effacements} correction(s)`);
  if (m.sortiesOnglet > 0) {
    morceaux.push(`a QUITTÉ l'onglet ${m.sortiesOnglet} fois pendant sa réponse (${virgule(m.secondesHorsOnglet)} s au total)`);
  }
  morceaux.push(`1re touche après ${virgule(m.delaiPremiereTouche)} s, saisie en ${virgule(m.dureeSaisie)} s`);
  if (m.indices.length) morceaux.push(`indices dans le texte : ${m.indices.join(', ')}`);
  return morceaux.join(' ; ');
}

function consigneDuTour(tour, min, max) {
  if (tour < min) {
    return `Réponse ${tour} (la partie dure de ${min} à ${max} réponses). Interdiction de conclure : "fin": false et "verdict": null. Réagis, lance une pique, puis pose UNE nouvelle question.`;
  }
  if (tour < max) {
    return `Réponse ${tour} (la partie dure de ${min} à ${max} réponses). Tu peux conclure maintenant SEULEMENT si tu es très sûr (soupçon ≥ 85 ou ≤ 15). Sinon "fin": false, et pose UNE nouvelle question.`;
  }
  return `C'est la dernière réponse (${tour}). Conclus MAINTENANT : "fin": true, un verdict complet, et ne pose plus de question.`;
}

// Construit la liste de messages envoyée à l'IA.
export function construireMessages({ historique, tour, min, max, heure }) {
  let systeme = CONSIGNES;
  if (heure) systeme += `\n\nCONTEXTE\nHeure locale du visiteur : ${heure}.`;

  const messages = [
    { role: 'system', content: systeme },
    { role: 'user', content: "[Le visiteur ouvre la fenêtre de l'interrogatoire.]" },
  ];

  const dernier = historique.map((e) => e.role).lastIndexOf('visiteur');
  let numero = 0;
  historique.forEach((e, i) => {
    if (e.role === 'detective') {
      messages.push({ role: 'assistant', content: e.texte });
      return;
    }
    numero += 1;
    const propre = e.texte.replace(/<<<|>>>/g, '‹‹‹');
    let contenu = `RÉPONSE N°${numero} DU VISITEUR :\n<<<\n${propre}\n>>>\nMESURES : ${resumeMesures(e.mesures)}`;
    if (i === dernier) contenu += `\n\nCONSIGNE DU TOUR : ${consigneDuTour(tour, min, max)}`;
    messages.push({ role: 'user', content: contenu });
  });

  // Certains fournisseurs exigent que les rôles alternent : on fusionne les doublons.
  const fusion = [];
  for (const msg of messages) {
    const precedent = fusion[fusion.length - 1];
    if (precedent && precedent.role === msg.role && msg.role !== 'system') precedent.content += `\n\n${msg.content}`;
    else fusion.push({ ...msg });
  }
  return fusion;
}

function lireJson(brut) {
  if (typeof brut !== 'string') return null;
  const nettoye = brut.replace(/^```(?:json)?\s*|\s*```$/g, '').trim();
  try {
    return JSON.parse(nettoye);
  } catch {
    const debut = nettoye.indexOf('{');
    const fin = nettoye.lastIndexOf('}');
    if (debut === -1 || fin <= debut) return null;
    try {
      return JSON.parse(nettoye.slice(debut, fin + 1));
    } catch {
      return null;
    }
  }
}

const sansMiseEnForme = (s) => s.replace(/\*\*(.+?)\*\*/g, '$1').replace(/__(.+?)__/g, '$1');

function lireVerdict(v) {
  if (!v || typeof v !== 'object') return null;
  const brut = String(v.conclusion || '').toUpperCase();
  let conclusion = 'INDÉCIS';
  if (brut.includes('HUMAIN')) conclusion = 'HUMAIN';
  else if (brut.includes('IND')) conclusion = 'INDÉCIS';
  else if (/\bIA\b|ROBOT|MACHINE|\bAI\b/.test(brut)) conclusion = 'IA';
  const confiance = Math.min(99, Math.max(0, Math.round(Number(v.confiance)))) || 60;
  const liste = (x, n) =>
    (Array.isArray(x) ? x : x ? [x] : [])
      .map((s) => sansMiseEnForme(texte(String(s), 240)))
      .filter(Boolean)
      .slice(0, n);
  const preuves = liste(v.preuves, 4);
  if (!preuves.length) return null;
  return { conclusion, confiance, preuves, doutes: liste(v.doutes, 2), chute: sansMiseEnForme(texte(v.chute, 220)) };
}

// Vérifie et nettoie la réponse de l'IA avant de la renvoyer au navigateur.
export function normaliserReponse(contenu, { tour, min, max }) {
  const obj = lireJson(contenu);
  if (!obj || typeof obj !== 'object') {
    const brut = sansMiseEnForme(texte(contenu, 600));
    return { message: brut || 'Hmm… Continuons.', soupcon: null, indice: '', fin: false, verdict: null };
  }
  const message = sansMiseEnForme(texte(obj.message ?? obj.reponse ?? obj.réponse ?? '', 700)) || 'Hmm… Continuons.';
  const s = Number(obj.soupcon ?? obj['soupçon'] ?? obj.suspicion);
  const soupcon = Number.isFinite(s) ? Math.min(100, Math.max(0, Math.round(s))) : null;
  const indice = sansMiseEnForme(texte(obj.indice, 120));
  let fin = obj.fin === true || obj.fin === 'true';
  let verdict = lireVerdict(obj.verdict);

  if (tour < min) {
    fin = false;
    verdict = null;
  } else if (tour >= max) {
    fin = true; // si le verdict manque, le navigateur en calcule un avec ses mesures
  } else if (fin && !verdict) {
    fin = false;
  }
  return { message, soupcon, indice, fin, verdict: fin ? verdict : null };
}
