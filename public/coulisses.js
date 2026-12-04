const nombre = new Intl.NumberFormat('fr-FR', {maximumFractionDigits: 1});
const champ = id => document.getElementById(id);
let minuterie, enCours = false;
function annoncer(message) {
  if (champ('etat').textContent !== message) champ('etat').textContent = message;
}
async function relever() {
  clearTimeout(minuterie);
  if (document.hidden || enCours) return;
  enCours = true;
  try {
    const reponse = await fetch('/coulisses.json', {cache:'no-store'});
    if (!reponse.ok) throw new Error();
    const m = await reponse.json();
    champ('rss').textContent = nombre.format(m.rssMo);
    champ('jauge').value = m.rssMo;
    for (const [id, valeur] of Object.entries({utilise:m.heapUtiliseMo, alloue:m.heapTotalMo, externe:m.externeMo})) {
      champ(id).textContent = nombre.format(valeur) + ' Mio';
    }
    const minutes = Math.floor(m.uptimeS / 60);
    champ('duree').textContent = minutes ? Math.floor(minutes / 60) + ' h ' + minutes % 60 + ' min' : m.uptimeS + ' s';
    annoncer('En direct · relevé toutes les 2 secondes');
  } catch {
    annoncer('Relevé indisponible · nouvelle tentative dans 2 secondes');
  } finally {
    enCours = false;
    if (!document.hidden) minuterie = setTimeout(relever, 2000);
  }
}
document.addEventListener('visibilitychange', relever);
relever();
