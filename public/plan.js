// Plan vu de dessus : un avatar marche au clavier (flèches / ZQSD) ou au clic, et entre dans une salle avec Entrée.
// Sans JavaScript, le plan reste une grille de liens : rien n'est perdu.
const plan = document.getElementById('plan');
const avatar = document.getElementById('avatar');
const aide = document.getElementById('plan-aide');
const COLS = 12, RANGS = 8, PAS = 0.25;
const pieces = [...plan.querySelectorAll('.piece')].map((a) => {
  const [c, l] = a.style.gridColumn.match(/\d+/g).map(Number);
  const [r, h] = a.style.gridRow.match(/\d+/g).map(Number);
  return { a, x: c - 1, y: r - 1, l, h, nom: a.querySelector('strong').textContent };
});
let pos = JSON.parse(sessionStorage.getItem('avatar') || 'null') || { x: 6, y: 4 };
let ici; // undefined : force la première annonce

function placer() {
  pos.x = Math.min(Math.max(pos.x, 0.3), COLS - 0.3);
  pos.y = Math.min(Math.max(pos.y, 0.3), RANGS - 0.3);
  avatar.style.left = `${(pos.x / COLS) * 100}%`;
  avatar.style.top = `${(pos.y / RANGS) * 100}%`;
  sessionStorage.setItem('avatar', JSON.stringify(pos));
  const p = pieces.find((p) => pos.x >= p.x && pos.x <= p.x + p.l && pos.y >= p.y && pos.y <= p.y + p.h) || null;
  if (p !== ici) {
    ici?.a.classList.remove('ici'); p?.a.classList.add('ici'); ici = p;
    aide.textContent = p ? `Vous êtes devant la salle ${p.nom}. Appuyez sur Entrée pour entrer.` : 'Vous êtes dans le grand couloir.';
  }
}

const DIRS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], z: [0, -1], s: [0, 1], q: [-1, 0], d: [1, 0] };
document.addEventListener('keydown', (e) => {
  if (document.querySelector('dialog[open]') || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.target.closest('input, textarea, select, button, a, [contenteditable="true"]')) return;
  const d = DIRS[e.key];
  if (d && document.getElementById('plan')) {
    cancelAnimationFrame(anim);
    e.preventDefault();
    pos.x += d[0] * PAS;
    pos.y += d[1] * PAS;
    placer();
    plan.focus({ preventScroll: true });
  } else if (e.key === 'Enter' && ici && plan.contains(document.activeElement)) {
    location.href = ici.a.href;
  }
});

// Clic sur le couloir : l'avatar y marche. Clic sur une salle : le lien l'ouvre directement.
let anim = 0;
plan.addEventListener('click', (e) => {
  if (e.target.closest('.piece')) return;
  const r = plan.getBoundingClientRect();
  const but = { x: ((e.clientX - r.left) / r.width) * COLS, y: ((e.clientY - r.top) / r.height) * RANGS };
  cancelAnimationFrame(anim);
  but.x = Math.min(COLS-.3,Math.max(.3,but.x)); but.y = Math.min(RANGS-.3,Math.max(.3,but.y));
  if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.body.classList.contains("sans-flou")) { pos = but; placer(); plan.focus(); return; }
  const pas = () => {
    const dx = but.x - pos.x, dy = but.y - pos.y, dist = Math.hypot(dx, dy);
    if (dist < 0.1) return;
    pos.x += (dx / dist) * Math.min(0.15, dist); pos.y += (dy / dist) * Math.min(0.15, dist); placer();
    anim = requestAnimationFrame(pas);
  };
  plan.focus(); pas();
});
placer();

// L’ouverture appartient uniquement au plan du musée.
import('./ouverture.js').catch(() => {});
