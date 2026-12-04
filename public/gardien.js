/*!
 * Le Gardien de la salle du futur : chatbot détective du Musée des 40 Lumières.
 * Défi « To IA or not to BE » (membre 3). Page : public/gardien.html, API : /api/gardien.
 * Le serveur ne garde rien : toute la partie vit dans cette page et repart à chaque tour.
 */
(() => {
  'use strict';
  if (window.GardienDuMusee) return;

  /* ===================== RÉGLAGES : tu peux tout changer ici ===================== */
  const CONFIG = {
    nom: 'Le Gardien',
    sousTitre: 'Salle du futur',
    avatar: '🔦',
    minReponses: 5, // le Gardien ne conclut pas avant…
    maxReponses: 5, // … et conclut au plus tard ici (règle du défi : 5 à 8)

    // Premier message, tiré au hasard. {nom} et {salut} sont remplacés automatiquement.
    ouvertures: [
      '{salut}. Je suis le Gardien de la salle du futur. 🔦 Ce soir, des IA essaient d’entrer en se faisant passer pour des visiteurs, et vous avez un air… calculé. Quelques questions avant d’ouvrir la porte. Pour commencer : qu’avez-vous mangé aujourd’hui, et à quelle heure ?',
      'Halte ! Personne n’entre dans la salle du futur sans passer par moi. Je suis le Gardien, et je vous soupçonne d’être une IA déguisée en visiteur. Première question : décrivez-moi ce qu’il y a juste à gauche de votre écran.',
      'Tiens, tiens… un visiteur à cette heure-ci. Les humains hésitent, les machines jamais. Je suis le Gardien de la salle du futur : répondez à mes questions, et votre dossier dira le reste. Pour commencer, qu’est-ce qui vous a agacé aujourd’hui ?',
    ],

    // Utilisées seulement en « mode secours », quand l'IA ne répond pas.
    questionsSecours: [
      'Répondez en trois mots maximum : qu’est-ce qui vous énerve le plus dans la vie ?',
      'Faites exprès une faute d’orthographe dans votre prochaine phrase. Une vraie, une belle.',
      'Pizza à l’ananas : oui ou non ? Sans nuance, sans « ça dépend ».',
      'Racontez-moi la pire blague que vous connaissiez. Je ne rirai pas, l’enquête l’exige.',
      'Écrivez votre prénom à l’envers. Vite.',
      'Quel est le dernier objet que vous avez touché avant votre clavier ?',
      'Dernière chance : dites-moi un secret inutile sur vous.',
    ],
  };
  /* ================================================================================ */

  const PHRASES = {
    attente: [
      'Le Gardien braque sa lampe sur votre réponse…',
      'Le Gardien note quelque chose dans son carnet…',
      'Le Gardien vous observe en silence…',
    ],
    depart: [
      'Vous partez déjà ? Très bien. La porte reste fermée… et je garde votre dossier ouvert. 🔦',
      'Interrogatoire terminé à votre demande. Vous êtes libre… pour cette fois.',
    ],
    neutres: [
      'Hmm. Rien d’anormal. C’est justement ça qui est anormal.',
      'Réponse enregistrée. Mon carnet se remplit, et pas forcément en votre faveur.',
      'Intéressant… Très intéressant. Continuons.',
    ],
    chutes: {
      IA: ['Accès refusé : la salle du futur reste fermée. Retournez dans votre serveur. 🤖', 'Bien essayé, petit programme. La porte reste close : la prochaine fois, pensez à faire des fautes.'],
      HUMAIN: ['La porte de la salle du futur s’ouvre… mais je vous garde à l’œil.', 'Humain confirmé : entrez. Ou alors vous êtes l’IA la plus fatiguée de France.'],
      'INDÉCIS': ['Je vous laisse entrer… mais je marche juste derrière vous.', 'Vous m’avez fait douter. Personne n’avait réussi ça depuis Turing, en 1950. La porte s’entrouvre.'],
    },
  };

  const balise = document.currentScript;
  const API_URL = (balise && balise.dataset.api) || '/api/gardien';

  /* ----------------------------- petits outils ----------------------------- */
  const choisir = (liste) => liste[Math.floor(Math.random() * liste.length)];
  const arrondi = (n) => Math.round(n * 10) / 10;
  const virgule = (n) => String(n).replace('.', ',');
  const pluriel = (n, mot) => `${n} ${mot}${n > 1 ? 's' : ''}`;
  const extrait = (s) => {
    const t = s.trim();
    return t.length > 28 ? `${t.slice(0, 28)}…` : t;
  };

  function el(tag, attrs = {}, ...enfants) {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') n.className = v;
      else n.setAttribute(k, v === true ? '' : v);
    }
    for (const e of enfants) if (e !== null && e !== undefined && e !== false) n.append(e);
    return n;
  }

  function heureLocale() {
    return new Date().toLocaleString('fr-FR', {
      weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit',
    });
  }

  /* ------------------------------ l'interface ------------------------------ */
  const racine = el('div', { class: 'cc-racine' });

  const badge = el('span', { class: 'cc-badge', hidden: true }, 'mode secours');
  const entete = el(
    'div',
    { class: 'cc-entete' },
    el('div', { class: 'cc-avatar', 'aria-hidden': 'true' }, CONFIG.avatar),
    el('div', { class: 'cc-identite' }, el('strong', {}, CONFIG.nom), el('span', {}, CONFIG.sousTitre)),
    badge,
  );

  const jaugeValeur = el('span', { class: 'cc-jauge-valeur' });
  const jaugeCurseur = el('div', { class: 'cc-jauge-curseur' });
  const jaugeBarre = el(
    'div',
    { class: 'cc-jauge-barre', role: 'progressbar', 'aria-label': 'Soupçon d’IA', 'aria-valuemin': '0', 'aria-valuemax': '100' },
    jaugeCurseur,
  );
  const jauge = el(
    'div',
    { class: 'cc-jauge' },
    el('div', { class: 'cc-jauge-legende' }, el('span', {}, '🧑 Humain'), jaugeValeur, el('span', {}, 'IA 🤖')),
    jaugeBarre,
  );

  const fil = el('div', { class: 'cc-fil', role: 'log', 'aria-live': 'polite' });

  const progression = el('div', { class: 'cc-progression' });
  const zone = el('textarea', {
    class: 'cc-zone', rows: '1', maxlength: '1200', placeholder: 'Votre réponse…', 'aria-label': 'Votre réponse',
  });
  const boutonEnvoyer = el('button', { class: 'cc-envoyer', type: 'submit', 'aria-label': 'Envoyer la réponse' }, '➤');
  const formulaire = el('form', { class: 'cc-formulaire' }, zone, boutonEnvoyer);
  const boutonQuitter = el('button', { class: 'cc-quitter', type: 'button' }, 'Quitter l’interrogatoire');
  const boutonRejouer = el('button', { class: 'cc-rejouer', type: 'button', hidden: true }, 'Nouvel interrogatoire');
  const pied = el(
    'div',
    { class: 'cc-pied' },
    progression,
    formulaire,
    el('div', { class: 'cc-actions' }, boutonQuitter, boutonRejouer),
    el('p', { class: 'cc-mention' }, 'Le Gardien observe votre façon de répondre (frappe, copier-coller, sorties de l’onglet). Vos réponses sont envoyées à une IA pour l’enquête et ne sont pas conservées par le musée : n’écrivez rien de personnel.'),
  );

  const panneau = el(
    'div',
    { class: 'cc-panneau', role: 'region', 'aria-label': `Interrogatoire : ${CONFIG.nom}` },
    entete,
    jauge,
    fil,
    pied,
  );
  racine.append(panneau);

  /* ------------------------------ état du jeu ------------------------------ */
  const etat = {
    tour: 0, fini: false, attente: false, secours: false,
    historique: [], reponses: [], soupcon: 50, questionSecours: 0, controleur: null,
  };

  /* --------------------------- mesures (les indices) --------------------------- */
  let m = null;
  function reinitialiserMesures() {
    m = { debut: performance.now(), premiere: null, tape: 0, frappes: 0, colle: 0, collages: 0, effacements: 0, sorties: 0, horsOnglet: 0, depuis: null };
  }
  const attendUneReponse = () => m && !etat.fini && !etat.attente;
  function depart() {
    if (attendUneReponse() && m.depuis === null) {
      m.depuis = performance.now();
      m.sorties += 1;
    }
  }
  function retour() {
    if (m && m.depuis !== null) {
      m.horsOnglet += performance.now() - m.depuis;
      m.depuis = null;
    }
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? depart() : retour()));
  window.addEventListener('blur', depart);
  window.addEventListener('focus', retour);

  zone.addEventListener('input', (e) => {
    autoTaille();
    if (!m) return;
    const type = e.inputType || '';
    if (m.premiere === null) m.premiere = performance.now();
    if (type.startsWith('delete')) m.effacements += 1;
    else if (type === 'insertText') {
      const n = e.data ? e.data.length : 1;
      m.tape += n;
      if (n <= 2) m.frappes += 1; // une vraie touche (pas une dictée ni une suggestion)
    } else if (type === 'insertCompositionText' || type === 'insertReplacementText' || type === 'insertLineBreak') {
      m.tape += 1;
    }
    // Les collages (insertFromPaste / insertFromDrop) sont comptés juste en dessous.
  });
  const noterCollage = (txt) => {
    if (!m) return;
    m.collages += 1;
    m.colle += txt.length;
    if (m.premiere === null) m.premiere = performance.now();
  };
  zone.addEventListener('paste', (e) => noterCollage(e.clipboardData ? e.clipboardData.getData('text') : ''));
  zone.addEventListener('drop', (e) => noterCollage(e.dataTransfer ? e.dataTransfer.getData('text') : ''));

  function finaliserMesures(texte) {
    retour();
    const maintenant = performance.now();
    const debutSaisie = m.premiere === null ? maintenant : m.premiere;
    const duree = Math.max(0, (maintenant - debutSaisie) / 1000);
    const vitesse = m.frappes >= 15 && duree >= 0.5 ? m.frappes / duree : null;
    return {
      longueur: texte.length,
      mots: texte.split(/\s+/).filter(Boolean).length,
      tape: m.tape,
      collages: m.collages,
      caracteresColles: m.colle,
      partCollee: texte.length ? Math.min(1, m.colle / texte.length) : 0,
      effacements: m.effacements,
      sortiesOnglet: m.sorties,
      secondesHorsOnglet: arrondi(m.horsOnglet / 1000),
      delaiPremiereTouche: Math.max(0, arrondi((debutSaisie - m.debut) / 1000)),
      dureeSaisie: arrondi(duree),
      vitesse: vitesse === null ? null : arrondi(vitesse),
      indicesTexte: analyserTexte(texte),
    };
  }

  const FORMULES_IA = [
    /en tant qu[e’']\s?(ia|intelligence artificielle|assistant|mod[eè]le de langage)/i,
    /je (ne )?suis (qu[’']une?|une?) (ia|intelligence artificielle|mod[eè]le de langage|assistant virtuel)/i,
    /je n[’']ai pas (de corps|d[’']exp[ée]riences? personnelles?|de sentiments|d[’'][ée]motions|de pr[ée]f[ée]rences)/i,
    /\bbien s[uû]r\s?!/i,
    /excellente question/i,
    /n[’']h[ée]sitez pas/i,
    /il est (important|essentiel|int[ée]ressant) de (noter|souligner|rappeler)/i,
    /\ben (r[ée]sum[ée]|conclusion|somme),/i,
    /\b(certainement|absolument)\s?!/i,
    /\bas an ai\b|\blanguage model\b|\bi don[’']?t have (personal|feelings|a body)/i,
    /\bvoici (quelques|une liste|les principales?)\b/i,
  ];
  const MARQUES_HUMAINES =
    /\b(mdr+|ptdr+|lol|jsp|jsais|chui|chuis|jpp|pk|pcq|tkt|wsh|bcp|ouais|ouai|bah|ahah\w*|haha\w*|hihi|xd|osef|chelou|jvais|jsuis)\b|([a-z])\2{3,}|[:;]-?[)(DP]|\^\^/i;

  function analyserTexte(t) {
    const indices = [];
    const tirets = (t.match(/—/g) || []).length;
    if (tirets) indices.push({ code: 'tiret', label: `tirets longs « — » ×${tirets}`, sens: 'ia', poids: 10 });
    const lignesListe = (t.match(/^\s*(?:[-*•]|\d+[.)])\s+\S/gm) || []).length;
    if (/\*\*[^*\n]+\*\*/.test(t) || /^\s*#{1,3}\s/m.test(t) || lignesListe >= 2) {
      indices.push({ code: 'forme', label: 'mise en forme (listes, gras, titres)', sens: 'ia', poids: 10 });
    }
    let formules = 0;
    for (const re of FORMULES_IA) {
      const r = t.match(re);
      if (r && formules < 2) {
        formules += 1;
        indices.push({ code: 'formule', label: `formule « ${extrait(r[0])} »`, extrait: extrait(r[0]), sens: 'ia', poids: 15 });
      }
    }
    if (/[«»  ]/.test(t)) indices.push({ code: 'typo', label: 'typographie trop soignée (« », espaces insécables)', sens: 'ia', poids: 8 });
    if (t.length > 280) indices.push({ code: 'long', label: `réponse fleuve (${t.length} caractères)`, sens: 'ia', poids: 8 });
    const h = t.match(MARQUES_HUMAINES);
    if (h) indices.push({ code: 'oral', label: `style oral « ${extrait(h[0])} »`, extrait: extrait(h[0]), sens: 'humain', poids: 12 });
    if (t.length < 120 && /^[a-zà-ÿ]/.test(t) && !/[.!?…)]\s*$/.test(t)) {
      indices.push({ code: 'relache', label: 'écriture relâchée (ni majuscule ni point)', sens: 'humain', poids: 6 });
    }
    return indices;
  }

  // Score « IA » d'une réponse, de 3 (très humain) à 97 (très IA). Sert au mode secours.
  function scoreReponse(me) {
    let s = 45;
    if (me.collages && me.partCollee >= 0.5) s += 28;
    else if (me.collages) s += 8;
    if (me.sortiesOnglet && me.collages) s += 12;
    else if (me.sortiesOnglet) s += 4;
    if (me.vitesse && me.vitesse > 12) s += 18;
    if (me.tape > 5 && me.effacements > 0 && !me.collages) s -= 8;
    if (me.longueur < 25 && !me.collages) s -= 6;
    for (const i of me.indicesTexte) s += i.sens === 'ia' ? i.poids : -i.poids;
    return Math.max(3, Math.min(97, s));
  }
  function scoreGlobal() {
    if (!etat.reponses.length) return 50;
    let total = 0;
    let poids = 0;
    etat.reponses.forEach((r, i) => {
      const w = 1 + i * 0.25; // les dernières réponses comptent un peu plus
      total += r.score * w;
      poids += w;
    });
    return Math.round(total / poids);
  }
  const derniereMesure = () => etat.reponses[etat.reponses.length - 1].mesures;

  /* --------------------------- mode secours (sans IA) --------------------------- */
  function indiceAuto(me) {
    if (me.collages && me.partCollee >= 0.5) {
      const sortie = me.sortiesOnglet ? `, après ${virgule(me.secondesHorsOnglet)} s hors de l’onglet` : '';
      return `réponse collée (${me.caracteresColles} car.), ${pluriel(me.tape, 'caractère')} tapé${me.tape > 1 ? 's' : ''}${sortie}`;
    }
    if (me.vitesse && me.vitesse > 12) return `frappe à ${virgule(me.vitesse)} caractères par seconde`;
    const ia = me.indicesTexte.find((i) => i.sens === 'ia');
    if (ia) return ia.label;
    const hu = me.indicesTexte.find((i) => i.sens === 'humain');
    if (hu) return `${hu.label}, très humain`;
    if (me.sortiesOnglet) return `sortie de l’onglet pendant ${virgule(me.secondesHorsOnglet)} s`;
    if (me.effacements >= 3) return `${me.effacements} corrections avant d’envoyer`;
    return '';
  }

  function piqueSecours(me) {
    if (me.collages && me.partCollee >= 0.5 && me.sortiesOnglet) {
      return `Vous avez quitté l’onglet ${virgule(me.secondesHorsOnglet)} s, puis vous êtes revenu avec une réponse toute faite, collée. Chez nous, on appelle ça consulter un complice.`;
    }
    if (me.collages && me.partCollee >= 0.5) {
      return `Réponse collée, ${pluriel(me.tape, 'caractère')} tapé${me.tape > 1 ? 's' : ''} au clavier. Les humains écrivent, les complices copient. Je note.`;
    }
    if (me.vitesse && me.vitesse > 12) return `${virgule(me.vitesse)} caractères par seconde ? Même ma vieille machine à écrire ne suit pas. Noté.`;
    const formule = me.indicesTexte.find((i) => i.code === 'formule');
    if (formule) return `« ${formule.extrait} »… Cette politesse de brochure sent le robot à plein nez.`;
    if (me.indicesTexte.some((i) => i.code === 'tiret' || i.code === 'forme')) {
      return 'Tirets longs, mise en page impeccable… Seul un programme soigne autant sa ponctuation.';
    }
    const humain = me.indicesTexte.find((i) => i.sens === 'humain');
    if (humain) {
      return choisir([
        humain.extrait ? `« ${humain.extrait} »… Voilà qui sonne très humain. Trop humain, peut-être ?` : 'Un style relâché, comme un vrai humain fatigué. Ou une IA très bien déguisée.',
        'Un style relâché, comme un vrai humain fatigué. Ou une IA très bien déguisée.',
      ]);
    }
    if (me.effacements > 2) return `Vous avez effacé ${me.effacements} fois avant d’envoyer. Hésitation humaine… ou mise en scène ?`;
    return choisir(PHRASES.neutres);
  }

  function verdictSecours() {
    const score = scoreGlobal();
    const conclusion = score >= 65 ? 'IA' : score <= 35 ? 'HUMAIN' : 'INDÉCIS';
    const confiance = conclusion === 'IA' ? Math.min(95, score) : conclusion === 'HUMAIN' ? Math.min(95, 100 - score) : 50;
    const rep = etat.reponses;
    const preuves = [];

    const colles = rep.filter((r) => r.mesures.collages && r.mesures.partCollee >= 0.5).length;
    if (colles) preuves.push(`${colles} réponse${colles > 1 ? 's' : ''} sur ${rep.length} collée${colles > 1 ? 's' : ''} au lieu d’être tapée${colles > 1 ? 's' : ''}.`);
    const sorties = rep.reduce((s, r) => s + r.mesures.sortiesOnglet, 0);
    if (sorties) preuves.push(`${pluriel(sorties, 'sortie')} de l’onglet pendant l’interrogatoire.`);
    const rapide = Math.max(0, ...rep.map((r) => r.mesures.vitesse || 0));
    if (rapide > 12) preuves.push(`Une frappe à ${virgule(rapide)} caractères par seconde, bien au-dessus d’un humain.`);
    const cotéIA = [...new Set(rep.flatMap((r) => r.mesures.indicesTexte.filter((i) => i.sens === 'ia').map((i) => i.label)))];
    if (cotéIA.length) preuves.push(`Indices dans le texte : ${cotéIA.slice(0, 3).join(', ')}.`);
    const cotéHumain = [...new Set(rep.flatMap((r) => r.mesures.indicesTexte.filter((i) => i.sens === 'humain').map((i) => i.label)))];
    if (cotéHumain.length) preuves.push(`Côté humain : ${cotéHumain.slice(0, 2).join(', ')}.`);
    const corrections = rep.reduce((s, r) => s + r.mesures.effacements, 0);
    if (corrections >= 3 && !colles) preuves.push(`${corrections} corrections en cours de frappe, comme quelqu’un qui réfléchit en écrivant.`);
    if (!preuves.length) preuves.push('Des réponses tapées à vitesse humaine, sans indice franc dans un sens ou dans l’autre.');

    const doutes = [
      conclusion === 'HUMAIN'
        ? 'Une IA bien briefée peut imiter les fautes et la mauvaise foi.'
        : 'Un humain peut très bien coller une réponse écrite ailleurs.',
    ];
    if (etat.secours) doutes.push('Mon cerveau d’IA était débranché : j’ai enquêté uniquement avec mes mesures.');
    return { conclusion, confiance, preuves: preuves.slice(0, 4), doutes, chute: choisir(PHRASES.chutes[conclusion]) };
  }

  function tourSecours() {
    const me = derniereMesure();
    const score = scoreGlobal();
    const pique = piqueSecours(me);
    const indice = indiceAuto(me);
    const tresSur = etat.tour >= CONFIG.minReponses && (score >= 85 || score <= 15);
    if (etat.tour >= CONFIG.maxReponses || tresSur) {
      return { message: `${pique} Bien. J’en ai assez entendu : voici mon rapport.`, soupcon: score, indice, fin: true, verdict: verdictSecours() };
    }
    const question = CONFIG.questionsSecours[etat.questionSecours % CONFIG.questionsSecours.length];
    etat.questionSecours += 1;
    return { message: `${pique} ${question}`, soupcon: score, indice, fin: false, verdict: null };
  }

  function sortirDuSecours() {
    etat.secours = false;
    badge.hidden = true;
  }

  function passerEnSecours(raison) {
    etat.secours = true;
    badge.hidden = false;
    badge.title = `L’IA ne répond pas (${raison}). Le Gardien enquête avec ses seules mesures.`;
    console.warn(`[${CONFIG.nom}] IA indisponible (${raison}) : passage en mode secours.`);
  }

  /* ------------------------------ l'affichage ------------------------------ */
  function defiler() {
    requestAnimationFrame(() => {
      fil.scrollTop = fil.scrollHeight;
    });
  }
  function autoTaille() {
    zone.style.height = 'auto';
    zone.style.height = `${Math.min(zone.scrollHeight, 120)}px`;
    zone.style.overflowY = zone.scrollHeight > 120 ? 'auto' : 'hidden';
  }

  function bulle(role, texte) {
    const qui = role === 'detective' ? `${CONFIG.nom} : ` : 'Vous : ';
    const b = el('div', { class: `cc-bulle cc-bulle--${role}` }, el('span', { class: 'cc-lecteur' }, qui), texte);
    fil.append(b);
    defiler();
    return b;
  }

  function direDetective(texte) {
    etat.historique.push({ role: 'detective', texte });
    bulle('detective', texte);
  }

  function noterIndice(texte) {
    fil.append(el('div', { class: 'cc-note' }, el('span', { 'aria-hidden': 'true' }, '🔎 '), `Noté : ${texte}`));
    defiler();
  }

  function afficherAttente() {
    const n = el(
      'div',
      { class: 'cc-attente' },
      el('span', { class: 'cc-points', 'aria-hidden': 'true' }, el('span'), el('span'), el('span')),
      choisir(PHRASES.attente),
    );
    fil.append(n);
    defiler();
    return n;
  }

  function majJauge(v) {
    const val = Math.max(0, Math.min(100, Math.round(v)));
    etat.soupcon = val;
    jaugeCurseur.style.left = `${val}%`;
    jaugeBarre.setAttribute('aria-valuenow', String(val));
    jaugeValeur.textContent = `Soupçon d’IA : ${val} %`;
  }

  function majProgression() {
    if (etat.fini) {
      progression.textContent = 'Interrogatoire terminé';
      return;
    }
    const q = Math.min(etat.tour + 1, CONFIG.maxReponses);
    progression.textContent = `Question ${q} sur ${CONFIG.maxReponses}`;
  }

  function activerSaisie(actif) {
    zone.disabled = !actif;
    boutonEnvoyer.disabled = !actif;
    zone.placeholder = actif ? 'Votre réponse…' : etat.fini ? 'Interrogatoire terminé' : 'Le Gardien réfléchit…';
  }

  function afficherRapport(v) {
    const conclusion = ['IA', 'HUMAIN', 'INDÉCIS'].includes(v.conclusion) ? v.conclusion : 'INDÉCIS';
    const classe = { IA: 'ia', HUMAIN: 'humain', 'INDÉCIS': 'indecis' }[conclusion];
    const tampon = { IA: 'IA 🤖', HUMAIN: 'HUMAIN 🧑', 'INDÉCIS': 'INDÉCIS 🤷' }[conclusion];
    const confiance = Math.max(0, Math.min(99, Math.round(Number(v.confiance) || 50)));
    const liste = (titre, items) =>
      items && items.length
        ? el('div', { class: 'cc-rapport-bloc' }, el('h4', {}, titre), el('ul', {}, ...items.map((t) => el('li', {}, t))))
        : null;
    const remplissage = el('div', { class: 'cc-confiance-remplie' });
    remplissage.style.width = `${confiance}%`;

    const carte = el(
      'div',
      { class: `cc-rapport cc-rapport--${classe}`, role: 'group', 'aria-label': `Rapport d’enquête : ${conclusion}` },
      el('div', { class: 'cc-rapport-titre' }, 'RAPPORT D’ENQUÊTE'),
      el('div', { class: 'cc-rapport-verdict' }, el('span', {}, 'Verdict'), el('strong', { class: 'cc-tampon' }, tampon)),
      el('div', { class: 'cc-confiance' }, el('span', {}, `Confiance : ${confiance} %`), el('div', { class: 'cc-confiance-barre' }, remplissage)),
      liste('Preuves', v.preuves),
      liste('Ce qui me fait douter', v.doutes),
      v.chute ? el('p', { class: 'cc-chute' }, v.chute) : null,
    );
    const bilan = el('div', { class: 'cc-bilan' }, carte);
    fil.hidden = true;
    panneau.insertBefore(bilan, pied);

  }

  /* ------------------------------ le déroulé ------------------------------ */
  function nouvellePartie() {
    if (etat.controleur) etat.controleur.abort();
    Object.assign(etat, {
      tour: 0, fini: false, attente: false, secours: false,
      historique: [], reponses: [], soupcon: 50, questionSecours: 0, controleur: null,
    });
    badge.hidden = true;
    panneau.querySelector('.cc-bilan')?.remove();
    fil.hidden = false;
    formulaire.hidden = false;
    progression.hidden = false;
    fil.textContent = '';
    majJauge(50);
    majProgression();
    boutonQuitter.hidden = false;
    boutonRejouer.hidden = true;
    activerSaisie(true);
    const h = new Date().getHours();
    const salut = h >= 18 || h < 5 ? 'Bonsoir' : 'Bonjour';
    direDetective(choisir(CONFIG.ouvertures).split('{nom}').join(CONFIG.nom).split('{salut}').join(salut));
    reinitialiserMesures();
  }

  function terminer() {
    etat.fini = true;
    etat.attente = false;
    activerSaisie(false);
    majProgression();
    boutonQuitter.hidden = true;
    formulaire.hidden = true;
    progression.hidden = true;
    boutonRejouer.hidden = false;
    boutonRejouer.focus({ preventScroll: true });
  }

  function quitter() {
    if (etat.fini) return;
    etat.fini = true;
    if (etat.controleur) etat.controleur.abort();
    fil.querySelectorAll('.cc-attente').forEach((n) => n.remove());
    direDetective(choisir(PHRASES.depart));
    terminer();
  }

  async function interrogerIA() {
    const controleur = new AbortController();
    etat.controleur = controleur;
    const minuterie = setTimeout(() => controleur.abort(), 30000);
    try {
      const corps = {
        heureLocale: heureLocale(),
        historique: etat.historique.map((e) =>
          e.role === 'detective'
            ? { role: e.role, texte: e.texte }
            : { role: e.role, texte: e.texte, mesures: { ...e.mesures, indicesTexte: e.mesures.indicesTexte.map((i) => i.label) } },
        ),
      };
      const rep = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(corps),
        signal: controleur.signal,
      });
      const donnees = await rep.json().catch(() => ({}));
      if (!rep.ok) throw new Error(donnees.erreur || `erreur ${rep.status}`);
      if (!donnees.message) throw new Error('réponse vide');
      return donnees;
    } finally {
      clearTimeout(minuterie);
      if (etat.controleur === controleur) etat.controleur = null;
    }
  }

  async function envoyer(brut) {
    const texte = brut.trim();
    if (!texte || etat.fini || etat.attente) return;
    if (/^(stop|quitter|quit|exit|je veux partir)[\s.!]*$/i.test(texte)) {
      zone.value = '';
      quitter();
      return;
    }

    const mesures = finaliserMesures(texte);
    etat.tour += 1;
    etat.reponses.push({ texte, mesures, score: scoreReponse(mesures) });
    etat.historique.push({ role: 'visiteur', texte, mesures });
    bulle('visiteur', texte);
    zone.value = '';
    autoTaille();
    majProgression();
    etat.attente = true;
    activerSaisie(false);
    const attente = afficherAttente();
    const partie = etat.historique; // pour savoir si une nouvelle partie a commencé entre-temps

    // On tente l'IA à chaque tour : si elle a eu un raté passager, elle reprend la main.
    let resultat = null;
    try {
      resultat = await interrogerIA();
      sortirDuSecours();
    } catch (e) {
      if (etat.fini || partie !== etat.historique) return; // le visiteur est parti ou a relancé
      passerEnSecours(e && e.message ? e.message : 'erreur inconnue');
      await new Promise((r) => setTimeout(r, 600)); // le temps de « réfléchir »
    }
    attente.remove();
    if (etat.fini || partie !== etat.historique) return;
    etat.attente = false;
    traiterResultat(resultat || tourSecours());
  }

  function traiterResultat(r) {
    direDetective(r.message);
    if (r.indice) noterIndice(r.indice);
    majJauge(typeof r.soupcon === 'number' ? r.soupcon : scoreGlobal());
    if (r.fin || etat.tour >= CONFIG.maxReponses) {
      const verdict = r.verdict || verdictSecours();
      const partie = etat.historique;
      terminer();
      // Petit suspense avant le coup de tampon.
      setTimeout(() => {
        if (partie === etat.historique) afficherRapport(verdict);
      }, 900);
      return;
    }
    activerSaisie(true);
    reinitialiserMesures();
    zone.focus();
  }

  /* ------------------------------ branchements ------------------------------ */
  boutonQuitter.addEventListener('click', quitter);
  boutonRejouer.addEventListener('click', () => {
    nouvellePartie();
    zone.focus();
  });
  formulaire.addEventListener('submit', (e) => {
    e.preventDefault();
    envoyer(zone.value);
  });
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      envoyer(zone.value);
    }
  });

  function monter() {
    const hote = document.getElementById('gardien-app') || document.querySelector('main') || document.body;
    hote.append(racine);
    nouvellePartie();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', monter);
  else monter();

  window.GardienDuMusee = { nouvellePartie, config: CONFIG };
})();
