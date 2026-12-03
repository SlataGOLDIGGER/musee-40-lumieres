// Le rail se déplace sous le gardien ; l’annonce ne change qu’à l’arrêt.
(() => {
  const section = document.querySelector('.galerie');
  if (!section) return;
  const scene = section.querySelector('.fenetre'), rail = scene.querySelector('.rail');
  const cadres = [...rail.children], cartel = section.querySelector('.cartel');
  const commandes = [...section.querySelectorAll('[data-pas]')];
  // Un aperçu de 12 pixels de large reste derrière le tirage net.
  for (const cadre of cadres) {
    const image = cadre.querySelector('img');
    const miniature = document.createElement('canvas');
    miniature.width = 12; miniature.height = 8;
    image.before(miniature);
    const peindre = () => miniature.getContext('2d').drawImage(image, 0, 0, 12, 8);
    if (image.complete && image.naturalWidth) peindre();
    else image.addEventListener('load', peindre, {once:true});
  }
  const cle = 'galerie:' + location.pathname;
  let depart = 0;
  try {
    const url = sessionStorage.getItem(cle);
    depart = Math.max(0, cadres.findIndex(c => c.dataset.url === url));
  } catch {} // Le stockage peut être bloqué en navigation privée.
  let position = depart, cible = depart, raf = 0, dernier = 0, annonce = -1;
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('sans-flou');
  function dessiner() {
    const pas = cadres[0].offsetWidth;
    rail.style.transform = 'translateX(' + (scene.clientWidth / 2 - (position + .5) * pas) + 'px)';
    cadres.forEach((cadre, i) => {
      const clair = calme() ? 1 : Math.round(Math.max(0, 1 - Math.abs(i - position)) * 16) / 16;
      cadre.style.setProperty('--net', clair);
    });
    if (position === cible && annonce !== cible) {
      annonce = cible;
      const fiche = cadres[cible].dataset;
      try { sessionStorage.setItem(cle, fiche.url); } catch {}
      commandes.forEach(b => {
        const rang = cible + Number(b.dataset.pas);
        b.setAttribute('aria-disabled', String(rang < 0 || rang >= cadres.length));
      });
      cartel.querySelector('strong').textContent = (cible+1) + '/' + cadres.length + ' · ' + fiche.date + ' · ' + fiche.nom;
      cartel.querySelector('p').textContent = fiche.note;
      cartel.querySelector('a').href = fiche.url;
    }
  }
  function avancer(t) {
    const delta = Math.min(60, t - dernier) / 280;
    dernier = t;
    position = calme() || Math.abs(cible-position) <= delta ? cible : position + Math.sign(cible-position)*delta;
    dessiner();
    raf = position === cible ? 0 : requestAnimationFrame(avancer);
  }
  function aller(pas) {
    const prochaine = Math.min(cadres.length-1, Math.max(0, cible+pas));
    if (prochaine === cible) return;
    cible = prochaine;
    if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(avancer); }
  }
  commandes.forEach(b => b.addEventListener('click', () => aller(Number(b.dataset.pas))));
  scene.style.touchAction = 'pan-y pinch-zoom';
  let geste;
  scene.addEventListener('pointerdown', e => {
    geste = e.isPrimary && e.pointerType !== 'mouse' ? {id:e.pointerId,x:e.clientX,y:e.clientY} : null;
  });
  scene.addEventListener('pointercancel', () => { geste = null; });
  scene.addEventListener('pointerup', e => {
    if (!geste || geste.id !== e.pointerId) return;
    const dx = e.clientX-geste.x, dy = e.clientY-geste.y;
    geste = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)*1.5) aller(dx < 0 ? 1 : -1);
  });
  scene.addEventListener('keydown', e => {
    if (['ArrowLeft','q','a','ArrowRight','d'].includes(e.key)) { e.preventDefault(); aller(['ArrowLeft','q','a'].includes(e.key) ? -1 : 1); }
    if (e.key === 'Enter' && position === cible) location.assign(cadres[cible].dataset.url);
    if (e.key === 'Escape') location.assign('/');
  });
  section.hidden = false; new ResizeObserver(dessiner).observe(scene); dessiner();
})();
