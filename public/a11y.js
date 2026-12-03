// Réglages d'accessibilité mémorisés dans le navigateur (aucun compte, rien côté serveur).
const CLES = { texte: 'grand-texte', contraste: 'contraste', mouvement: 'sans-flou', sobre: 'sans-pixel' };
const etat = JSON.parse(localStorage.getItem('a11y') || '{}');
const appliquer = () => {
  document.body.classList.toggle('contraste', !!etat.contraste);
  document.body.classList.toggle('sans-flou', !!etat.mouvement);
  document.body.classList.toggle('pixel', !etat.sobre);
  document.documentElement.style.setProperty('--taille', etat.texte ? '1.25rem' : '1rem');
  document.querySelectorAll('[data-a11y]').forEach((b) => b.setAttribute('aria-pressed', !!etat[b.dataset.a11y]));
};
document.querySelectorAll('[data-a11y]').forEach((b) => b.addEventListener('click', () => {
  etat[b.dataset.a11y] = !etat[b.dataset.a11y]; localStorage.setItem('a11y', JSON.stringify(etat)); appliquer();
}));
document.querySelectorAll('.restaurer').forEach((b) => b.addEventListener('click', () => {
  b.closest('[data-souvenir]').classList.add('restaure'); b.textContent = 'Souvenir restauré'; b.disabled = true;
}));
appliquer();
