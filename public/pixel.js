// Habillage pixel art : du décor seulement, dessiné dans le navigateur.
// Aucune image téléchargée, aucun appel au serveur : les textures sont de petits canvas
// tramés (matrice de Bayer 4×4) agrandis sans lissage. Le texte reste du vrai HTML.
// Désactivé par « Style sobre », par le mode contraste, et sans JavaScript (le site reste intact).
(() => {
  const body = document.body;
  const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
  const melange = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
  const hasard = (x, y) => { let h = x * 374761393 + y * 668265263; h = (h ^ (h >> 13)) * 1274126177; return ((h ^ (h >> 16)) >>> 0) / 4294967296; };
  const NUIT = rgb('#0a1030');
  const cache = new Map();

  // Dessine une tuile : pour chaque pixel, une luminosité 0..1 est tramée entre les teintes d'une rampe.
  function tuile(cle, l, h, rampe, lumiere) {
    if (cache.has(cle)) return cache.get(cle);
    const c = document.createElement('canvas'); c.width = l; c.height = h;
    const ctx = c.getContext('2d'); const img = ctx.createImageData(l, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < l; x++) {
      const v = Math.min(0.999, Math.max(0, lumiere(x, y))) * (rampe.length - 1);
      const i = Math.floor(v), seuil = (BAYER[y & 3][x & 3] + 0.5) / 16;
      const coul = rampe[Math.min(rampe.length - 1, i + (v - i > seuil ? 1 : 0))];
      img.data.set([...coul, 255], (y * l + x) * 4);
    }
    ctx.putImageData(img, 0, 0);
    const url = `url(${c.toDataURL()})`; cache.set(cle, url); return url;
  }

  // Sol d'une salle : dalles de 8 px, joints sombres, un peu de grain. Teintes sombres pour garder le contraste du texte.
  const sol = (couleur) => {
    const c = rgb(couleur);
    const rampe = [0.10, 0.18, 0.27, 0.36].map((t) => melange(NUIT, c, t));
    return tuile(`sol${couleur}`, 32, 32, rampe, (x, y) => {
      const joint = x % 16 === 0 || y % 16 === 0 ? -0.35 : 0;
      const dalle = ((x >> 4) + (y >> 4)) % 2 ? 0.08 : 0;
      return 0.45 + dalle + joint + (hasard(x, y) - 0.5) * 0.25;
    });
  };
  // Couloir : pierre bleu nuit, motif en chevrons tramé.
  const couloir = () => tuile('couloir', 32, 32, ['#080d26', '#0d1536', '#131d48', '#1a2558'].map(rgb),
    (x, y) => 0.35 + ((x + y) % 16 < 8 ? 0.15 : 0) + (hasard(x, y) - 0.5) * 0.3 - (x % 16 === 0 ? 0.2 : 0));
  // Ciel : étoiles carrées posées sur une grille, déterministes (le même ciel à chaque visite).
  const ciel = () => tuile('ciel', 96, 96, ['#070b1f', '#0a1030', '#ffe9a8', '#ffffff'].map(rgb),
    (x, y) => { const r = hasard(x, y); return r > 0.996 ? 0.99 : r > 0.990 ? 0.7 : 0.15 + (y / 96) * -0.1; });

  // L'avatar : un petit gardien en matrice de caractères (chaque lettre est une couleur, le point est transparent).
  const PALETTE = { C: '#ffd45e', P: '#f2c9a0', B: '#2d6bff', b: '#1a3f99', N: '#0e0f10', O: '#ffe9a8' };
  const TETE = ['..CCCC..', '.CCCCCC.', '.CPPPPC.', '.PNPPNP.', '..PPPP..', '.BBOOBB.', 'BBBOOBBB', 'PBBBBBBP', 'PBBBBBBP', '.bbbbbb.'];
  const JAMBES = [['.bb..bb.', '.bb..bb.', '.NN..NN.'], ['.bb...bb', 'bb....bb', 'NN....NN'], ['bb..bb..', 'bb...bb.', 'NN...NN.']];
  function sprite(cadre) {
    const lignes = [...TETE, ...JAMBES[cadre]];
    const c = document.createElement('canvas'); c.width = 8; c.height = lignes.length;
    const ctx = c.getContext('2d');
    lignes.forEach((l, y) => [...l].forEach((ch, x) => { if (PALETTE[ch]) { ctx.fillStyle = PALETTE[ch]; ctx.fillRect(x, y, 1, 1); } }));
    return `url(${c.toDataURL()})`;
  }

  const salles = { sante: '#ff8fa3', 'climat-energie': '#7ee2a8', espace: '#9fb4ff', numerique: '#6fe3f2', societe: '#ffb86b', hasards: '#d9a2ff' };
  let observateur;
  function appliquer() {
    const actif = body.classList.contains('pixel') && !body.classList.contains('contraste');
    document.documentElement.style.setProperty('--px-ciel', actif ? ciel() : 'none');
    document.querySelectorAll('.piece').forEach((p) => { p.style.backgroundImage = actif ? sol(salles[p.dataset.id] || '#ffd45e') : ''; });
    const plan = document.getElementById('plan');
    if (plan) plan.style.backgroundImage = actif ? couloir() : '';
    const avatar = document.getElementById('avatar');
    observateur?.disconnect();
    document.documentElement.style.setProperty('--gardien', actif ? sprite(0) : 'none');
    if (!avatar) return;
    if (!actif) { avatar.removeAttribute('data-cadre'); return; }
    // Marche : l'image change à chaque déplacement (pas d'animation en boucle, rien si mouvement réduit).
    [0, 1, 2].forEach((i) => avatar.style.setProperty(`--cadre${i}`, sprite(i)));
    avatar.dataset.cadre = '0'; let n = 0, repos;
    const calme = () => matchMedia('(prefers-reduced-motion: reduce)').matches || body.classList.contains('sans-flou');
    observateur = new MutationObserver(() => {
      if (!calme()) { n = (n % 2) + 1; avatar.dataset.cadre = String(n); }
      clearTimeout(repos); repos = setTimeout(() => { avatar.dataset.cadre = '0'; }, 180);
    });
    observateur.observe(avatar, { attributes: true, attributeFilter: ['style'] });
  }
  // Se réapplique quand un réglage change la classe du body.
  new MutationObserver(appliquer).observe(body, { attributes: true, attributeFilter: ['class'] });
  appliquer();
})();
