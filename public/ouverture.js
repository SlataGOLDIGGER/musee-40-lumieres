// Ouverture du hall (environ 9 secondes, passable dès la première seconde), dans le cadre du terminal :
// 1. Le prompt : le visiteur tape « montre-moi ce qu'on a réussi en 2046 ».
// 2. Les archives : la frise des 41 années (2006 → 2046) s'allume, puis OBSCURA, l'IA qui garde le noir,
//    ouvre son œil et éteint les lampes une à une.
// 3. Le gardien : « Tu étais déjà là. » Une porte chaude s'allume, le gardien du hall en sort, pose la main
//    sur la vitre ; une onde rallume toutes les lampes, on plonge dans la porte et les salles du plan s'allument.
// Accessibilité : dialogue natif, bouton « Passer » qui a le focus, Échap, texte complet pour les
// lecteurs d'écran, image fixe sans animation en mouvement réduit / Sans flou / Contraste,
// une seule lecture par onglet (bouton « Revoir l'intro » dans le hall). Sans ce module, le plan marche.
const hall = document.getElementById('plan');
const souvenir = 'musee-ouverture-obscura';
let dejaVue = false;
try { dejaVue = !!sessionStorage.getItem(souvenir); } catch {}

// Les répliques, avec leur instant d'apparition (s) et leur vitesse de frappe (caractères/s).
const SCRIPT = [
  { at: 0.3, qui: 'moi', texte: 'montre-moi ce qu’on a réussi en 2046', v: 17 },
  { at: 2.9, qui: 'ia', texte: 'Archives ouvertes.', v: 30 },
  { at: 3.7, qui: 'err', texte: '40 lumières éteintes · erreur 41', v: 70 },
  { at: 4.3, qui: 'ia', texte: 'Je suis OBSCURA. C’est moi qui garde le noir.', v: 34, nom: true },
  { at: 6.1, qui: 'ia', texte: 'Tu étais déjà là.', v: 20 },
  { at: 7.3, qui: 'ia', texte: 'Rallume-les. Avant le lever du jour.', v: 36 }
];
const DUREE = 9.6;
const INVITE = { err: '!! ', ia: 'OBSCURA> ', moi: 'visiteur> ' };
const BRUIT = '█▓▒░#@$%&?/';

function ouvrir(rejouer = false) {
  if (!hall || document.querySelector('dialog.ouverture')) return;
  const fen = document.createElement('dialog');
  if (!fen.showModal) return;
  fen.className = 'ouverture';
  fen.setAttribute('aria-labelledby', 'ouv-titre');
  fen.setAttribute('aria-describedby', 'ouv-texte');
  fen.innerHTML = `<div class="ouv-ecran">
    <header><h2 id="ouv-titre"><canvas class="ouv-oeil" width="24" height="12" aria-hidden="true"></canvas>
      <span class="ouv-nom" data-texte="OBSCURA">OBSCURA</span> <small>// terminal de secours · 2046</small></h2>
      <button type="button" class="ouv-passer" autofocus>Passer l’intro</button></header>
    <canvas class="ouv-film" width="256" height="144" aria-hidden="true"></canvas>
    <pre class="ouv-log" aria-hidden="true"></pre>
    <p id="ouv-texte" class="ouv-lecteur">${SCRIPT.map((l) => `${INVITE[l.qui]}${l.texte}${/[.?!]$/.test(l.texte) ? '' : '.'}`).join(' ')}</p>
  </div>`;
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = '/ouverture.css?v=frise';
  const log = fen.querySelector('.ouv-log'), bouton = fen.querySelector('.ouv-passer');
  const film = fen.querySelector('.ouv-film').getContext('2d');
  const oeil = fen.querySelector('.ouv-oeil').getContext('2d');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  const calme = () => preference.matches || document.body.matches('.sans-flou,.contraste');
  const lignes = SCRIPT.map(ligne);
  let raf = 0, debut, fini = false, derniere = -1;

  function fermer(anime) {
    if (fini) return; fini = true;
    cancelAnimationFrame(raf);
    preference.removeEventListener('change', changer);
    const partir = () => { fen.close(); fen.remove(); style.remove(); hall.focus({ preventScroll: true }); };
    if (anime && !calme()) {
      fen.classList.add('fin');
      document.body.classList.add('allumage');
      setTimeout(partir, 1500);
      setTimeout(() => document.body.classList.remove('allumage'), 3200);
    } else partir();
  }
  // Version fixe : tout le texte, le reflet visible dans l'écran, aucun mouvement.
  function fixe() {
    cancelAnimationFrame(raf);
    lignes.forEach((d, i) => { d.lastChild.textContent = SCRIPT[i].texte; d.classList.remove('frappe'); log.append(d); });
    fen.querySelector('.ouv-nom').classList.add('visible');
    dessinerOeil(oeil, 0, 1);
    scene(film, 0, true, oeil.canvas);
    bouton.textContent = 'Entrer dans le musée';
  }
  function changer() { if (calme()) fixe(); }
  function ligne(l) {
    const div = document.createElement('div');
    div.className = `l-${l.qui}`;
    const inv = document.createElement('span'); inv.className = 'inv'; inv.textContent = INVITE[l.qui];
    div.append(inv, document.createElement('span'));
    return div;
  }
  // Une seule boucle : le temps écoulé décide de la scène et du texte affiché.
  function image(ms) {
    debut ??= ms;
    const t = (ms - debut) / 1000;
    if (t >= DUREE) { fermer(true); return; }
    dessinerOeil(oeil, Math.round(Math.sin(t * 1.3) * 3), (t % 3.2) > 3.05 ? 0 : 1);
    if (Math.floor(t * 24) !== derniere) {
      derniere = Math.floor(t * 24);
      // Scène : frappe au clavier jusqu'à « Tu étais déjà là », puis reflet, approche et aspiration.
      scene(film, t, false, oeil.canvas);
      SCRIPT.forEach((l, i) => {
        if (t < l.at) return;
        const d = lignes[i], txt = d.lastChild;
        if (!d.isConnected) { log.append(d); if (l.nom) secouer(); }
        const n = Math.min(l.texte.length, Math.floor((t - l.at) * l.v));
        const vrai = l.texte.slice(0, n);
        txt.textContent = n < l.texte.length && Math.random() < 0.15 ? vrai.slice(0, -1) + BRUIT[Math.floor(Math.random() * BRUIT.length)] : vrai;
        d.classList.toggle('frappe', i === lignesVisibles(t) - 1);
      });
    }
    raf = requestAnimationFrame(image);
  }
  const lignesVisibles = (t) => SCRIPT.filter((l) => t >= l.at).length;
  function secouer() {
    fen.querySelector('.ouv-nom').classList.add('visible');
    fen.classList.add('secousse'); setTimeout(() => fen.classList.remove('secousse'), 400);
  }

  bouton.onclick = () => fermer(bouton.textContent !== 'Passer l’intro');
  fen.addEventListener('cancel', (e) => { e.preventDefault(); fermer(false); });
  style.onload = () => {
    document.body.append(fen); fen.showModal();
    try { sessionStorage.setItem(souvenir, '1'); } catch {}
    preference.addEventListener('change', changer);
    if (calme()) fixe(); else raf = requestAnimationFrame(image);
  };
  document.head.append(style);
}

// Œil d'OBSCURA en pixels (24×12) : iris violet, pupille décalée de dx, paupière fermée si !ouvert.
function dessinerOeil(c, dx, ouvert) {
  c.clearRect(0, 0, 24, 12);
  const px = (x, y, w, h, coul) => { c.fillStyle = coul; c.fillRect(x, y, w, h); };
  if (!ouvert) { px(3, 6, 18, 1, '#b48cff'); return; }
  [[8, 2, 8], [5, 3, 3], [16, 3, 3], [3, 4, 2], [19, 4, 2], [2, 5, 1], [21, 5, 1], [2, 6, 1], [21, 6, 1], [3, 7, 2], [19, 7, 2], [5, 8, 3], [16, 8, 3], [8, 9, 8]]
    .forEach(([x, y, w]) => px(x, y, w, 1, '#b48cff'));
  px(5, 4, 14, 4, '#1a0f2e'); px(8, 3, 8, 6, '#1a0f2e');
  px(9 + dx, 3, 6, 6, '#7a3cff'); px(10 + dx, 4, 4, 4, '#e0d0ff'); px(11 + dx, 5, 2, 2, '#05030a'); px(10 + dx, 4, 1, 1, '#fff');
}

// Scène en pixels (256×144), un seul personnage :
// la frise des 41 années (2006 → 2046) s'allume, OBSCURA l'éteint, le gardien sort de la porte,
// pose la main sur la vitre, une onde rallume les lampes, puis on plonge dans la porte.
const COULEURS = ['#ff8fa3', '#7ee2a8', '#9fb4ff', '#6fe3f2', '#ffb86b', '#d9a2ff'];
const LAMPES = Array.from({ length: 41 }, (_, i) => ({ x: 18 + i * 5.5, couleur: COULEURS[(i * 7) % 6] }));
const FRISE_Y = 58, PORTE = { x: 120, y: 80, l: 16, h: 30 };
const entre = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
function bloc(c, x, y, w, h, teinte) { c.fillStyle = teinte; c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
// Le gardien du hall (8×13), bras levé si main > 0 (0 → 1).
function gardien(c, x, y, k, main, cadre) {
  const tons = { C: '#ffd45e', P: '#f2c9a0', B: '#2d6bff', b: '#1a3f99', N: '#0e0f10', O: '#ffe9a8' };
  const corps = ['..CCCC..', '.CCCCCC.', '.CPPPPC.', '.PNPPNP.', '..PPPP..', '.BBOOBB.', 'BBBOOBBB', 'PBBBBBBP', 'PBBBBBBP', '.bbbbbb.'];
  const jambes = [['.bb..bb.', '.bb..bb.', '.NN..NN.'], ['.bb...bb', 'bb....bb', 'NN....NN'], ['bb..bb..', 'bb...bb.', 'NN...NN.']][cadre];
  const lignes = [...corps, ...jambes].map((l, j) => main > 0 && (j === 7 || j === 8) ? l.slice(0, 7) + '.' : l);
  c.save(); c.translate(Math.round(x), Math.round(y)); c.scale(k, k);
  lignes.forEach((l, j) => [...l].forEach((v, i) => { if (tons[v]) bloc(c, i, j, 1, 1, tons[v]); }));
  if (main > 0) { const h = Math.round(main * 4); bloc(c, 7, 7 - h, 1, h + 1, tons.B); bloc(c, 7, 6 - h, 2, 2, tons.P); }
  c.restore();
}
function lampe(c, l, allume, t) {
  if (allume <= 0) { bloc(c, l.x, FRISE_Y, 3, 3, '#1c1830'); return; }
  c.globalAlpha = 0.25 * allume; bloc(c, l.x - 2, FRISE_Y - 2, 7, 7, l.couleur);
  c.globalAlpha = allume; bloc(c, l.x, FRISE_Y, 3, 3, l.couleur); bloc(c, l.x + 1, FRISE_Y, 1, 1, '#fff');
  c.globalAlpha = 1;
}
function chiffres(c, texte, x, y, coul) { c.fillStyle = coul; c.font = '6px monospace'; c.fillText(texte, x, y); }
function anneau(c, cx, cy, r, coul) {
  for (let a = 0; a < 64; a++) bloc(c, cx + Math.cos(a / 64 * 6.283) * r, cy + Math.sin(a / 64 * 6.283) * r * 0.6, 1, 1, coul);
}
function scene(c, t, statique, oeil) {
  c.imageSmoothingEnabled = false;
  c.setTransform(1, 0, 0, 1, 0, 0);
  // Plongée finale dans la porte.
  const plonge = statique ? 0 : entre(t, 8.4, 9.5);
  if (plonge > 0) {
    const z = 1 + plonge ** 2 * 14, cx = PORTE.x + PORTE.l / 2, cy = PORTE.y + PORTE.h / 2;
    c.setTransform(z, 0, 0, z, 128 - cx * z, 72 - cy * z);
  }
  bloc(c, -20, -20, 300, 190, '#07040d');
  // Sol du musée et rail de la frise.
  bloc(c, 0, 112, 256, 32, '#120c1f'); for (let i = 0; i < 6; i++) bloc(c, 0, 114 + i * 5, 256, 1, '#1a1230');
  bloc(c, 12, FRISE_Y + 6, 232, 1, '#2b2140');
  chiffres(c, '2006', 10, FRISE_Y + 16, '#8c7fa6'); chiffres(c, '2026', 116, FRISE_Y + 16, '#8c7fa6'); chiffres(c, '2046', 228, FRISE_Y + 16, '#8c7fa6');
  // État des lampes selon le temps.
  const ouverture = statique ? 1 : entre(t, 2.9, 3.7);          // les archives s'allument, de 2006 à 2046
  const extinction = statique ? 0 : entre(t, 4.4, 6.0);         // OBSCURA les éteint, de 2046 à 2006
  const onde = statique ? 1 : entre(t, 7.4, 8.4);               // l'onde du gardien les rallume depuis le centre
  const scintille = !statique && t > 3.7 && t < 4.3;
  LAMPES.forEach((l, i) => {
    let a = i / 40 < ouverture * 1.05 ? 1 : 0;
    if (extinction > 0 && (40 - i) / 40 < extinction * 1.05) a = 0;
    if (scintille && (i * 13 + Math.floor(t * 20)) % 5 === 0) a = 0.3;
    const d = Math.abs(l.x + 1.5 - 128) / 112;
    if (onde > 0 && d < onde * 1.05) a = 1;
    lampe(c, l, a, t);
  });
  // L'œil d'OBSCURA au-dessus de la frise.
  const vueOeil = statique ? 0 : entre(t, 4.2, 4.6) * (1 - entre(t, 7.6, 8.1));
  if (vueOeil > 0 && oeil) {
    c.globalAlpha = vueOeil; c.drawImage(oeil, 104, 14, 48, 24); c.globalAlpha = 1;
    if (t > 5 && t < 7.6) { c.globalAlpha = 0.18; bloc(c, 112, 38, 32, 18, '#7a3cff'); c.globalAlpha = 1; }
  }
  // La porte chaude, puis le gardien qui en sort et lève la main.
  const porte = statique ? 1 : entre(t, 6.1, 6.5);
  if (porte > 0) {
    c.globalAlpha = 0.3 * porte; bloc(c, PORTE.x - 6, PORTE.y - 4, PORTE.l + 12, PORTE.h + 6, '#ffd45e'); c.globalAlpha = 1;
    bloc(c, PORTE.x - 2, PORTE.y - 2, PORTE.l + 4, PORTE.h + 2, '#d2a457');
    bloc(c, PORTE.x, PORTE.y, PORTE.l, PORTE.h, porte < 1 ? '#5a4520' : '#ffd45e'); bloc(c, PORTE.x + 3, PORTE.y + 3, PORTE.l - 6, PORTE.h - 6, '#ffe9a8');
    const sortie = statique ? 1 : entre(t, 6.5, 7.2);
    const k = 1.4 + sortie * 1.3, x = 128 - 4 * k, y = PORTE.y + PORTE.h - 13 * k + sortie * 12;
    const main = statique ? 1 : entre(t, 7.15, 7.4);
    gardien(c, x, y, k, main, sortie > 0 && sortie < 1 ? 1 + Math.floor(t * 8) % 2 : 0);
    // Onde de lumière depuis la main posée sur la vitre.
    if (!statique && onde > 0 && onde < 1) {
      const mx = x + 8 * k, my = y + 1 * k;
      anneau(c, mx, my, onde * 150, '#ffe9a8'); anneau(c, mx, my, onde * 150 - 6, '#ffd45e');
    }
  }
  if (plonge > 0) { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = plonge ** 3; bloc(c, 0, 0, 256, 144, '#ffe9a8'); c.globalAlpha = 1; }
}

// Lancement (en fin de module : les constantes ci-dessus sont prêtes).
if (hall && !dejaVue && !location.hash) ouvrir();
document.addEventListener('click', (e) => { if (e.target.closest('[data-rejouer-intro]')) ouvrir(true); });
