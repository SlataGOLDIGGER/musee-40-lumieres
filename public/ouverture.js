// Ouverture du hall, en trois temps (environ 9 secondes, passable dès la première seconde) :
// 1. Le prompt : de dos, le personnage tape « montre-moi ce qu'on a réussi en 2046 ».
// 2. La réponse : OBSCURA, l'IA qui a éteint le musée, ouvre les archives… et montre qu'elle le voit.
// 3. Le passage : son reflet dans le hall tend la main, leurs mains se touchent, on traverse l'écran,
//    le moniteur s'éteint et les salles du plan se rallument une à une.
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
const DUREE = 9.6, DEBUT_REFLET = 6.1;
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
  style.rel = 'stylesheet'; style.href = '/ouverture.css?v=reflet';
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
    chambre(film, 3.5, true);
    dessinerOeil(oeil, 0, 1);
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
      const s = t < DEBUT_REFLET ? Math.min(2.6, t * 0.9) : 2.65 + (t - DEBUT_REFLET) * 0.95;
      chambre(film, s, false);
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

// Scène en pixels (256×144) : la chambre, le bureau, le moniteur et, dedans, le reflet dans le hall.
function bloc(c,x,y,w,h,teinte) {
  c.fillStyle=teinte; c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
}
function personnage(c,x,y,k,bras) {
  c.save(); c.translate(Math.round(x),Math.round(y)); c.scale(k,k);
  const dessin=['..oooo..','.oooooo.','.oppppo.','.pnppnp.','..pppp..','.bbggbb.','bbbggbbb','pbbbbbbp','.dddddd.','.dd..dd.','.nn..nn.'];
  const tons={o:'#d6c390',p:'#f2c9a0',n:'#111829',b:'#447cf0',g:'#ffe9a8',d:'#253d87'};
  dessin.forEach((ligne,j)=>[...ligne].forEach((v,i)=>{if(tons[v])bloc(c,i,j,1,1,tons[v]);}));
  if(bras) bloc(c,6,6,bras,2,tons.p); c.restore();
}
function chambre(c,t,statique) {
  const approche = Math.min(1, Math.max(0, (t-2.95)/0.9));
  const aspiration = statique ? 0 : Math.min(1, Math.max(0, (t-4.1)/1.1));
  const zoom=statique?1:1+approche * .75 + aspiration ** 2 * 6;
  c.save(); c.translate(172,67);c.scale(zoom,zoom);c.translate(-172,-67);
  bloc(c,0,0,256,144,'#100e19'); bloc(c,0,105,256,39,'#201b2a');
  for(let i=0;i<8;i++)bloc(c,0,108+i*5,256,1,'#151c2d');
  // Fenêtre à croisillons, lune et silhouettes de la ville.
  bloc(c,25,15,68,59,'#444760');bloc(c,28,18,62,52,'#101e22');
  bloc(c,36,23,8,8,'#efdcb8');bloc(c,39,22,6,6,'#101e22');
  for(let i=0;i<18;i++)bloc(c,30+(i*31)%57,20+(i*19)%28,1,1,'#a9b5ce');
  for(let i=0;i<9;i++){let h=7+(i*13)%18;bloc(c,28+7*i,70-h,7,h,'#10182d');bloc(c,30+7*i,73-h,2,2,'#aa8c68');}
  bloc(c,57,18,3,53,'#414158');bloc(c,27,51,63,2,'#414158');bloc(c,21,72,76,3,'#635b6d');
  // Bureau, clavier, écran cathodique et lumière sur le plateau.
  bloc(c,122,87,98,5,'#8e705f');bloc(c,122,92,98,3,'#453a42');
  for(const x of [126,211])bloc(c,x,95,4,30,'#524853');
  bloc(c,150,48,44,32,'#555969');bloc(c,153,51,38,25,'#071b16');bloc(c,168,80,7,5,'#626070');bloc(c,160,85,24,2,'#95949c');
  if(statique || t >= 2.65){
    bloc(c,155,53,34,21,'#181428');
    bloc(c,178,55,5,9,'#d7ad72');
    bloc(c,154,68,36,1,'#65546c');
    c.save(); c.translate(164,57); c.scale(-1,1);
    personnage(c,0,0,1.05,2 + approche * 4); c.restore();
  }
  else for(let j=0;j<4;j++)bloc(c,157,56+j*4,Math.min(26,Math.max(0,t*24-j*13)),1,'#c0b9cc');
  bloc(c,136,84,19,3,'#82899a');bloc(c,199,80,5,7,'#c7a582');
  const pivot=Math.round(aspiration*3);
  bloc(c,108+pivot,80,4,19,'#9b795a');bloc(c,108+pivot,98,20-pivot*2,4,'#a07e63');
  bloc(c,117,102,3,15,'#696271');bloc(c,110,117,17,3,'#423f50');
  if(aspiration<1){
    const x = 111 + approche*15 + aspiration*31;
    const y = 71 - approche*19 + aspiration*6;
    const taille = 2.4 - approche*.4 - aspiration*1.6;
    personnage(c,x,y,taille,t<2.65 ? 4+Math.floor(t*8)%2 : 4+approche*3);
  }
  c.restore();
}

// Lancement (en fin de module : les constantes ci-dessus sont prêtes).
if (hall && !dejaVue && !location.hash) ouvrir();
document.addEventListener('click', (e) => { if (e.target.closest('[data-rejouer-intro]')) ouvrir(true); });
