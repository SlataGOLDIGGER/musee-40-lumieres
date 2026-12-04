// Cinématique du hall. Le plan est déjà utilisable si le navigateur ignore le module.
const hall = document.getElementById('plan');
const souvenir = 'musee-ouverture-reflet-2046';
let dejaVue = false;
try { dejaVue = !!sessionStorage.getItem(souvenir); } catch {}
if (hall && !dejaVue && !location.hash) ouvrir();

function ouvrir() {
  const fen = document.createElement('dialog');
  if (!fen.showModal) return;
  fen.className = 'ouverture';
  fen.setAttribute('aria-label', 'La quarante et unième lumière, ouverture du musée');
  fen.innerHTML = `<header><span>ARCHIVES DU MUSÉE / TERMINAL 01</span><button type="button" autofocus>Passer l’intro</button></header>
    <div class="ouverture-film"><canvas width="256" height="144" aria-hidden="true"></canvas>
    <div class="ouverture-texte"><small></small><p></p><samp></samp></div></div>`;
  const style = document.createElement('link');
  style.rel = 'stylesheet'; style.href = '/ouverture.css';
  const canvas = fen.querySelector('canvas'), ctx = canvas.getContext('2d');
  if (!ctx) return;
  const bouton = fen.querySelector('button'), lieu = fen.querySelector('small'), phrase = fen.querySelector('p');
  const preference = matchMedia('(prefers-reduced-motion: reduce)');
  let raf = 0, debut, derniereImage = -1;
  function terminer() {
    cancelAnimationFrame(raf);
    preference.removeEventListener('change', changer);
    fen.close(); fen.remove(); style.remove();
    hall.focus({preventScroll:true});
  }
  function fixe() {
    cancelAnimationFrame(raf);
    chambre(ctx, 4.4, true);
    lieu.textContent = 'LE MUSÉE DES 40 LUMIÈRES';
    phrase.textContent = 'Bienvenue en 2046.';
    bouton.textContent = 'Entrer dans le musée';
  }
  function changer() { if (preference.matches) fixe(); }
  function image(ms) {
    debut ??= ms;
    const t = (ms-debut)/1000;
    if (t >= 7) { terminer(); return; }
    if (Math.floor(t*24) !== derniereImage) {
      derniereImage = Math.floor(t*24);
      if (t < 5.25) chambre(ctx,t,false); else passage(ctx,t);
      lieu.textContent = t < 5.25 ? 'TERMINAL LOCAL · DÉCEMBRE 2026' : 'TRANSFERT · ARCHIVES 2046';
      const prompt = '> montre-moi ce qu’on a réussi en 2046';
      phrase.textContent = prompt.slice(0, Math.floor(t * 21)) + (t < 2 ? '▌' : '');
      fen.querySelector('samp').textContent = t < 2 ? '' : t < 2.85 ? 'Archives ouvertes.' : t < 5 ? 'Tu étais déjà là.' : '2046 · Présence confirmée.';

    }
    raf = requestAnimationFrame(image);
  }
  bouton.onclick = terminer;
  fen.addEventListener('cancel', e => { e.preventDefault(); terminer(); });
  style.onload = () => {
    document.body.append(fen); fen.showModal();
    try { sessionStorage.setItem(souvenir,'1'); } catch {}
    preference.addEventListener('change', changer);
    if (preference.matches || !document.body.classList.contains('pixel') || document.body.matches('.sans-flou,.contraste')) fixe();
    else raf = requestAnimationFrame(image);
  };
  document.head.append(style);
}

const couleurs = ['#ff8fa3','#7ee2a8','#9fb4ff','#6fe3f2','#ffb86b','#d9a2ff'];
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
function passage(c,t) {
  bloc(c,0,0,256,144,'#080e20');
  const p=Math.min(1,(t-5.25)/.95);
  for(let i=0;i<30;i++)for(let j=0;j<7;j++){
    const y=(t*50+i*29+j*7)%144;
    c.fillStyle=j===6?'#9aeac4':'#346d68';c.globalAlpha=1-p;
    c.font='6px monospace';c.fillText(String((i+j)%2),i*9,y);
  }
  c.globalAlpha=1;
  couleurs.forEach((v,i)=>{
    const x=24+(i%3)*70,y=24+Math.floor(i/3)*58;
    bloc(c,x,y,2,Math.max(2,34*p),v);bloc(c,x,y,62*p,2,v);
    bloc(c,x,y+34*p,62*p,2,v);bloc(c,x+62*p,y,2,34*p,v);
  });
  if(t>5.85)personnage(c,124,44+Math.min(18,(t-5.85)*60),1.25,0);
}
