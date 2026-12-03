// Rendu HTML d'un objet page (SLATA). Aucune logique métier ici : seulement de la mise en forme.
import { NOM_MUSEE } from '../pages.js';

export const esc = (s = '') => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const lien = (l) => `<a href="${esc(l.href)}">${esc(l.label)}</a>`;

const carteOeuvre = (o) => `
  <li class="carte ${o.epoque}">
    <a href="/oeuvres/${esc(o.id)}"><span class="annee">${o.annee}</span> ${esc(o.titre)}</a>
    <p>${esc(o.resume)}</p>
    ${o.lumieres != null ? `<p class="lumieres" aria-label="${o.lumieres} lumière(s) allumée(s)">✦ ${o.lumieres}</p>` : ''}
  </li>`;

const blocs = {
  'scene-salle': ({salle:s}) => s.oeuvres.length ? `<section class="galerie" hidden aria-label="Galerie interactive">
    <h2>Dans la galerie</h2><p>Flèches pour marcher, Entrée pour lire, Échap pour revenir au plan.</p>
    <div class="fenetre" tabindex="0" role="group" aria-label="Marcher dans la salle">
      <div class="rail" aria-hidden="true">${s.oeuvres.map(o=>`<figure data-url="/oeuvres/${esc(o.id)}" data-nom="${esc(o.titre)}" data-note="${esc(o.resume)}" data-date="${o.annee}${o.epoque==='futur'?' · Fiction':''}">
      <img loading="lazy" src="${esc(o.image)}" alt=""><figcaption>${o.annee}</figcaption></figure>`).join('')}</div>
      <span class="marcheur" aria-hidden="true"></span></div>
    <div class="commandes"><button type="button" data-pas="-1">Précédente</button><button type="button" data-pas="1">Suivante</button></div>
    <div class="cartel" aria-live="polite" aria-atomic="true"><strong></strong><p></p><a>Lire la fiche</a></div>
    </section><script src="/salle.js" defer></script>` : '',
  texte: (b) => `<section class="texte">${b.titre ? `<h2>${b.href ? lien({ href: b.href, label: b.titre }) : esc(b.titre)}</h2>` : ''}<p>${esc(b.contenu)}</p></section>`,
  'liste-oeuvres': (b) => b.oeuvres.length ? `<ul class="oeuvres">${b.oeuvres.map(carteOeuvre).join('')}</ul>` : '<p class="vide">Cette salle attend encore ses œuvres.</p>',
  oeuvre: ({ oeuvre: o, flou }) => `
    <article class="oeuvre ${o.epoque}"${flou ? ` style="--flou:${flou}px" data-souvenir` : ''}>
      ${o.image ? `<img src="${esc(o.image)}" alt="${esc(o.alt)}" loading="lazy" width="640" height="400"><small class="credit">${esc(o.credit)}</small>` : ''}
      <p class="meta">${o.annee} · ${esc(o.type)}${o.epoque === 'futur' ? ' · fiction : souvenir du futur' : ''}</p>
      <div class="recit">${esc(o.recit).split('\n').map((p) => `<p>${p}</p>`).join('')}</div>
      ${o.auteurs.length ? `<p><strong>Par :</strong> ${esc(o.auteurs.join(', '))}</p>` : ''}
      ${o.sources.length ? `<h2>Sources</h2><ul>${o.sources.map((s) => `<li><a href="${esc(s)}" rel="noopener">${esc(s)}</a></li>`).join('')}</ul>` : ''}
      ${flou ? '<button type="button" class="restaurer">Restaurer ce souvenir</button>' : ''}
    </article>`,
  frise: (b) => `<ol class="frise">${b.annees.map((g) => `
    <li${g.flou ? ` style="--flou:${g.flou}px" data-souvenir` : ''}><span class="annee">${g.annee}</span>
      <ul>${g.oeuvres.map((o) => `<li><a href="/oeuvres/${esc(o.id)}">${esc(o.titre)}</a></li>`).join('')}</ul></li>`).join('')}</ol>`,
  parcours: (b) => `<ol class="parcours">${b.parcours.oeuvres.map((o, i) => `<li><span class="etape">Étape ${i + 1}</span> ${carteOeuvre(o).replace(/<\/?li[^>]*>/g, '')}</li>`).join('')}</ol>`,
  plan: (b) => `
    <div class="plan" id="plan" role="group" tabindex="0" aria-label="Plan du musée. Flèches pour marcher, Entrée pour entrer dans une salle. Chaque salle est aussi un lien." aria-describedby="plan-aide">
      ${b.salles.map((s) => s.plan ? `<a class="piece" href="/salles/${esc(s.id)}" data-id="${esc(s.id)}"
          style="grid-column:${s.plan.x + 1}/span ${s.plan.l};grid-row:${s.plan.y + 1}/span ${s.plan.h}">
          <strong>${esc(s.nom)}</strong><small>${s.nbOeuvres} œuvre${s.nbOeuvres > 1 ? 's' : ''}</small></a>` : '').join('')}
      <div class="avatar" id="avatar" aria-hidden="true"></div>
    </div>
    <p class="aide" id="plan-aide" aria-live="polite"></p>
    <script src="/plan.js" defer></script>`,
  'liste-souvenirs': (b) => b.souvenirs.length ? `<ul class="souvenirs">${b.souvenirs.map((s) => `
    <li${s.statut === 'publie' ? '' : ' class="relecture"'}><strong>${s.annee} · ${esc(s.titre)}</strong>${s.statut === 'publie' ? '' : ' <em class="etiquette">en relecture</em>'}<p>${esc(s.texte)}</p>${s.pseudo ? `<small>Vu par ${esc(s.pseudo)}</small>` : ''}</li>`).join('')}</ul>` : '',
  'formulaire-souvenir': ({ erreurs, envoye, valeurs: v }) => `
    ${envoye ? `<p class="ok" role="status">Merci ! Votre souvenir « ${esc(envoye.titre)} » sera exposé après relecture.</p>` : ''}
    ${erreurs ? `<div class="erreurs" role="alert"><p>Le souvenir n'a pas pu être enregistré :</p><ul>${erreurs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
    <form method="post" action="/expo" class="souvenir">
      <h2>Proposer un souvenir de 2046</h2>
      <label>Titre (80 caractères max.) <input name="titre" required maxlength="80" value="${esc(v.titre)}"></label>
      <label>Année (2027 à 2046) <input name="annee" type="number" min="2027" max="2046" required value="${esc(v.annee)}"></label>
      <label>Ce que vous avez vu (500 caractères max.) <textarea name="texte" required maxlength="500" rows="4">${esc(v.texte)}</textarea></label>
      <label>Pseudo (facultatif) <input name="pseudo" maxlength="40" value="${esc(v.pseudo)}"></label>
      <button>Confier ce souvenir au musée</button>
    </form>`,
  lumiere: ({ id, titre, lumieres, allumee, erreur }) => `
    <section class="lumiere" aria-labelledby="lumiere-titre">
      <h2 id="lumiere-titre">✦ ${lumieres} lumière${lumieres > 1 ? 's' : ''}</h2>
      ${allumee ? `<p class="ok" role="status">Lumière allumée ! « ${esc(titre)} » est ${allumee.rang === 1 ? '1re' : `${allumee.rang}e`} des ${allumee.sur} œuvres du musée.</p>` : ''}
      ${erreur ? `<p class="erreurs" role="alert">${esc(erreur)}</p>` : ''}
      <form method="post" action="/oeuvres/${esc(id)}">
        <input type="hidden" name="lumiere" value="oui">
        <button>Allumer une lumière sur cette œuvre</button>
      </form>
      <p class="aide-curl">Aussi au terminal : <code>curl -d "lumiere=oui" …/oeuvres/${esc(id)}</code></p>
    </section>`,
  'classement-lumieres': ({ total, classement, salles }) => {
    const max = Math.max(1, ...classement.map((x) => x.lumieres));
    return `
    <p class="intro">✦ ${total} lumière${total > 1 ? 's' : ''} allumée${total > 1 ? 's' : ''} dans le musée.</p>
    <ol class="classement">${classement.map((x) => `
      <li class="${x.oeuvre.epoque}"><a href="/oeuvres/${esc(x.oeuvre.id)}">${esc(x.oeuvre.titre)}</a>
        <span class="jauge" style="--part:${(x.lumieres / max).toFixed(3)}" aria-hidden="true"></span><span class="nombre">✦ ${x.lumieres}</span></li>`).join('')}</ol>
    <h2>Par salle</h2>
    <ul class="classement">${salles.map((s) => `<li><a href="/salles/${esc(s.id)}">${esc(s.nom)}</a> <span class="nombre">✦ ${s.lumieres}</span></li>`).join('')}</ul>`;
  },
  commandes: ({ titre, liste }) => `
    <section class="commandes">${titre ? `<h2>${esc(titre)}</h2>` : ''}<ul>${liste.map((l) => `
      <li>${esc(l.label)} : <code>curl ${l.post ? `-d "${esc(l.post.join('&'))}"` : '-sL'} …${esc(l.href)}</code></li>`).join('')}</ul></section>`
};

export function renderHtml(page) {
  const corps = page.blocs.filter((b) => b.vue !== 'texte').map((b) => (blocs[b.type] ?? (() => `<!-- bloc ${esc(b.type)} non rendu -->`))(b)).join('\n');
  const liens = page.liens.filter((l) => !l.post); // les actions sont des formulaires dans les blocs
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.titre === NOM_MUSEE ? NOM_MUSEE : `${page.titre} · ${NOM_MUSEE}`)}</title>
<meta name="description" content="${esc(page.intro)}">
<link rel="stylesheet" href="/style.css">
<link rel="stylesheet" href="/pixel.css">
<script src="/a11y.js" defer></script>
<script src="/pixel.js" defer></script>
</head>
<body class="pixel">
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="entete">
  <a class="logo" href="/">${NOM_MUSEE}</a>
  <nav aria-label="Navigation principale"><ul>
    <li><a href="/visite">Visite en liste</a></li><li><a href="/frise">Frise</a></li>
    <li><a href="/parcours">Visites guidées</a></li><li><a href="/expo">Expo éphémère</a></li><li><a href="/lumieres">Lumières</a></li><li><a href="/gardien">Le Gardien</a></li>
  </ul></nav>
  <div class="reglages" aria-label="Réglages d'accessibilité">
    <button type="button" data-a11y="texte">A+ Texte</button>
    <button type="button" data-a11y="contraste">Contraste</button>
    <button type="button" data-a11y="mouvement">Sans flou</button>
    <button type="button" data-a11y="sobre">Style sobre</button>
  </div>
</header>
${page.fil.length > 1 ? `<nav class="fil" aria-label="Fil d'Ariane"><ol>${page.fil.map((l, i) => `<li>${i === page.fil.length - 1 ? `<span aria-current="page">${esc(l.label)}</span>` : lien(l)}</li>`).join('')}</ol></nav>` : ''}
<main id="contenu" tabindex="-1">
  <h1>${esc(page.titre)}</h1>
  ${page.intro ? `<p class="intro">${esc(page.intro)}</p>` : ''}
  ${corps}
  ${liens.length ? `<nav class="suite" aria-label="Pour continuer"><ul>${liens.map((l) => `<li>${lien(l)}</li>`).join('')}</ul></nav>` : ''}
</main>
<footer><p>${NOM_MUSEE} · Nuit de l'Info 2026 · équipe WAKANDA ONE NIGHT · <a href="/coulisses">Coulisses</a> · Aussi en texte : <code>curl -sL cette-adresse</code></p></footer>
</body>
</html>`;
}
