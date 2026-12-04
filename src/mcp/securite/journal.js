// Journal d'audit : chaque appel de tool est tracé (qui, quoi, résultat).
// Il alimentera le bandeau « en direct » du site. Jamais de secret ni le texte complet des visiteurs.
const MAX_EVENEMENTS = 200;
const evenements = [];
const abonnes = new Set();
let compteur = 0;

/** e = { client, tool, resume, statut: 'ok' | 'refuse' | 'erreur' | 'en_attente' } */
export function journaliser(e) {
  const evenement = { id: ++compteur, horodatage: new Date().toISOString(), ...e };
  evenements.push(evenement);
  if (evenements.length > MAX_EVENEMENTS) evenements.shift();
  console.error(JSON.stringify({ audit: evenement })); // stderr : journal systemd sur le VPS
  for (const abonne of abonnes) { try { abonne(evenement); } catch { /* un abonné défaillant ne bloque pas les autres */ } }
}

export const derniersEvenements = (n = 50) => evenements.slice(-n).reverse();

export function abonner(abonne) {
  abonnes.add(abonne);
  return () => abonnes.delete(abonne);
}
