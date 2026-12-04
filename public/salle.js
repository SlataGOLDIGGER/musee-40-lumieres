// Galerie d'une salle : le rail se déplace sous le gardien, et le cartel en dessous montre
// seulement l'œuvre devant laquelle il s'est arrêté (image, texte, lumières, lien vers la fiche).
// Clavier (flèches, Q/D, Entrée, Échap), boutons, vignettes, clic sur un tableau, balayage tactile.
// L'annonce aria-live ne change qu'à l'arrêt. Sans JavaScript, la liste des œuvres reste affichée.
(() => {
  const section = document.querySelector('.galerie');
  if (!section) return;
  const scene = section.querySelector('.fenetre'), rail = scene.querySelector('.rail');
  const cadres = [...rail.children], cartel = section.querySelector('.cartel');
  const commandes = [...section.querySelectorAll('[data-pas]')];
  const vignettes = [...section.querySelectorAll('[data-aller]')];
  const liste = document.querySelector('.toutes-oeuvres');
  const galerieVisible = () => document.body.matches('.pixel:not(.contraste)');
  // La galerie remplace la liste : on la replie (elle reste disponible d'un clic).
  if (liste && galerieVisible()) liste.open = false;

  // Un aperçu de 12 pixels de large reste derrière le tirage net.
  for (const cadre of cadres) {
    const image = cadre.querySelector('img');
    const miniature = document.createElement('canvas');
    miniature.width = 12; miniature.height = 8;
    image.before(miniature);
    const peindre = () => miniature.getContext('2d').drawImage(image, 0, 0, 12, 8);
    if (image.complete && image.naturalWidth) peindre();
    else image.addEventListener('load', peindre, { once: true });
  }
  const cle = 'galerie:' + location.pathname;
  let depart = 0;
  try {
    const url = sessionStorage.getItem(cle);
    depart = Math.max(0, cadres.findIndex((c) => c.dataset.url === url));
  } catch {} // Le stockage peut être bloqué en navigation privée.
  let position = depart, cible = depart, raf = 0, dernier = 0, annonce = -1;
  const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.body.classList.contains('sans-flou');

  function remplirCartel(i) {
    const f = cadres[i].dataset;
    const img = cartel.querySelector('img');
    img.src = f.image; img.alt = f.alt;
    cartel.querySelector('.credit').textContent = f.credit;
    cartel.querySelector('.cartel-meta').textContent = `${i + 1} / ${cadres.length} · ${f.annee} · ${f.type}`;
    cartel.querySelector('h3').textContent = f.nom;
    cartel.querySelector('.cartel-resume').textContent = f.note;
    const n = Number(f.lumieres);
    cartel.querySelector('.cartel-lumieres').textContent = `✦ ${n} lumière${n > 1 ? 's' : ''} allumée${n > 1 ? 's' : ''}`;
    cartel.querySelector('.bouton-lire').href = f.url;
    cartel.querySelector('form').action = f.url;
    cartel.classList.remove('apparait'); void cartel.offsetWidth; cartel.classList.add('apparait');
  }
  function dessiner() {
    const pas = cadres[0].offsetWidth;
    rail.style.transform = 'translateX(' + (scene.clientWidth / 2 - (position + .5) * pas) + 'px)';
    cadres.forEach((cadre, i) => {
      const clair = calme() ? 1 : Math.round(Math.max(0, 1 - Math.abs(i - position)) * 16) / 16;
      cadre.style.setProperty('--net', clair);
      cadre.classList.toggle('devant', i === cible && position === cible);
    });
    if (position === cible && annonce !== cible) {
      annonce = cible;
      try { sessionStorage.setItem(cle, cadres[cible].dataset.url); } catch {}
      commandes.forEach((b) => {
        const rang = cible + Number(b.dataset.pas);
        b.setAttribute('aria-disabled', String(rang < 0 || rang >= cadres.length));
      });
      vignettes.forEach((b, i) => b.setAttribute('aria-current', i === cible ? 'true' : 'false'));
      remplirCartel(cible);
    }
  }
  function avancer(t) {
    const delta = Math.min(60, t - dernier) / 280;
    dernier = t;
    position = calme() || Math.abs(cible - position) <= delta ? cible : position + Math.sign(cible - position) * delta;
    scene.classList.toggle('marche', position !== cible);
    dessiner();
    raf = position === cible ? 0 : requestAnimationFrame(avancer);
  }
  function viser(i) {
    const prochaine = Math.min(cadres.length - 1, Math.max(0, i));
    if (prochaine === cible) return;
    cible = prochaine;
    if (!raf) { dernier = performance.now(); raf = requestAnimationFrame(avancer); }
  }
  const aller = (pas) => viser(cible + pas);

  commandes.forEach((b) => b.addEventListener('click', () => aller(Number(b.dataset.pas))));
  vignettes.forEach((b) => b.addEventListener('click', () => viser(Number(b.dataset.aller))));
  // Clic sur un tableau : le gardien y va ; clic sur le tableau devant lui : on ouvre la fiche.
  cadres.forEach((c, i) => c.addEventListener('click', () => {
    if (i === cible && position === cible) location.assign(c.dataset.url); else viser(i);
  }));
  scene.style.touchAction = 'pan-y pinch-zoom';
  let geste;
  scene.addEventListener('pointerdown', (e) => {
    geste = e.isPrimary && e.pointerType !== 'mouse' ? { id: e.pointerId, x: e.clientX, y: e.clientY } : null;
  });
  scene.addEventListener('pointercancel', () => { geste = null; });
  scene.addEventListener('pointerup', (e) => {
    if (!geste || geste.id !== e.pointerId) return;
    const dx = e.clientX - geste.x, dy = e.clientY - geste.y;
    geste = null;
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy) * 1.5) aller(dx < 0 ? 1 : -1);
  });
  scene.addEventListener('keydown', (e) => {
    if (['ArrowLeft', 'q', 'a', 'ArrowRight', 'd'].includes(e.key)) { e.preventDefault(); aller(['ArrowLeft', 'q', 'a'].includes(e.key) ? -1 : 1); }
    if (e.key === 'Home') { e.preventDefault(); viser(0); }
    if (e.key === 'End') { e.preventDefault(); viser(cadres.length - 1); }
    if (e.key === 'Enter' && position === cible) location.assign(cadres[cible].dataset.url);
    if (e.key === 'Escape') location.assign('/');
  });
  section.hidden = false;
  // Entrée dans la salle : les portes s'ouvrent (sauf en mouvement réduit), puis on les retire.
  const portes = scene.querySelector('.portes');
  if (calme()) portes?.remove();
  else { scene.classList.add('entree'); setTimeout(() => { portes?.remove(); scene.classList.remove('entree'); }, 2300); }
  new ResizeObserver(dessiner).observe(scene); dessiner();
})();
