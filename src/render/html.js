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
  memoire: ({ mesures: m, plafondMo }) => `
    <div class="vitrines-memoire">
      <section class="carte"><h2>Mémoire du serveur</h2>
        <p class="mesure-rss"><span id="rss">${m.rssMo.toLocaleString('fr-FR')}</span> <small>Mio</small></p>
        <progress id="jauge" value="${m.rssMo}" max="${plafondMo}" aria-label="Mémoire résidente du serveur"></progress>
        <p>Budget du service · ${plafondMo} Mio</p>
      </section>
      <section class="carte"><h2>Dans le processus Node.js</h2><dl>
        <div><dt>Tas JavaScript utilisé</dt><dd id="utilise">${m.heapUtiliseMo.toLocaleString('fr-FR')} Mio</dd></div>
        <div><dt>Tas JavaScript alloué</dt><dd id="alloue">${m.heapTotalMo.toLocaleString('fr-FR')} Mio</dd></div>
        <div><dt>Mémoire externe</dt><dd id="externe">${m.externeMo.toLocaleString('fr-FR')} Mio</dd></div>
        <div><dt>Depuis le démarrage</dt><dd id="duree">${Math.floor(m.uptimeS / 60)} min</dd></div>
      </dl></section>
    </div>
    <p id="etat" role="status">Mesures au chargement de la page.</p>
    <section class="guide"><h2>Le défi « Prends tes ailes ! »</h2>
      <p>Le serveur prépare les pages. Votre navigateur dessine les décors en pixel art. La jauge indique la mémoire résidente du processus qui fait tourner le musée.</p>
      <a href="/coulisses.json">Consulter les mesures en JSON</a></section>
    <script defer src="/coulisses.js"></script>`,
  'scene-salle': ({salle:s}) => s.oeuvres.length ? `<section class="galerie" data-id="${esc(s.id)}" hidden aria-labelledby="galerie-titre">
    <h2 id="galerie-titre" class="visuellement-cache">Dans la galerie</h2>
    <p class="galerie-aide" id="galerie-guide"><span><kbd>←</kbd> <kbd>→</kbd> changer d’œuvre</span><span><kbd>Entrée</kbd> lire la fiche</span><span><kbd>Échap</kbd> retour au hall</span><span>Au toucher : balayez ou touchez un tableau</span></p>
    <div class="fenetre" tabindex="0" role="group" aria-label="Marcher dans la salle ${esc(s.nom)}" aria-describedby="galerie-guide">
      <div class="rail" aria-hidden="true">${s.oeuvres.map(o=>`<figure data-url="/oeuvres/${esc(o.id)}" data-id="${esc(o.id)}" data-nom="${esc(o.titre)}" data-note="${esc(o.resume)}" data-annee="${o.annee}" data-type="${o.epoque==='futur'?'Fiction · souvenir du futur':esc(o.type)}" data-image="${esc(o.image)}" data-alt="${esc(o.alt)}" data-credit="${esc(o.credit)}" data-lumieres="${o.lumieres ?? 0}">
      <img loading="lazy" src="${esc(o.image)}" alt=""><figcaption>${o.annee}</figcaption></figure>`).join('')}</div>
      <span class="marcheur" aria-hidden="true"></span>
      <div class="portes" aria-hidden="true"><span class="porte g"></span><span class="porte d"></span><strong>${esc(s.nom)}</strong></div></div>
    <div class="commandes"><button type="button" data-pas="-1">← Précédente</button>
      <ol class="vignettes">${s.oeuvres.map((o, i) => `<li><button type="button" data-aller="${i}" aria-label="Œuvre ${i + 1} : ${o.annee}, ${esc(o.titre)}"><img src="${esc(o.image)}" alt="" loading="lazy" width="48" height="30"></button></li>`).join('')}</ol>
      <button type="button" data-pas="1">Suivante →</button></div>
    <article class="cartel" aria-live="polite" aria-atomic="true">
      <figure class="cartel-image"><img alt="" width="640" height="400"><figcaption class="credit"></figcaption></figure>
      <div class="cartel-texte"><p class="cartel-meta"></p><h3></h3><p class="cartel-resume"></p>
        <p class="cartel-lumieres"></p>
        <div class="cartel-actions"><a class="bouton-lire">Lire la fiche</a>
          <form method="post"><input type="hidden" name="lumiere" value="oui"><button>✦ Allumer une lumière</button></form></div></div>
    </article>
    </section><script src="/salle.js?v=salle3" defer></script>` : '',
  texte: (b) => `<section class="texte">${b.titre ? `<h2>${b.href ? lien({ href: b.href, label: b.titre }) : esc(b.titre)}</h2>` : ''}<p>${esc(b.contenu)}</p></section>`,
  'liste-oeuvres': (b) => !b.oeuvres.length ? '<p class="vide">Cette salle attend encore ses œuvres.</p>'
    : b.repliee ? `<details class="toutes-oeuvres" open><summary>Toutes les œuvres de la salle (${b.oeuvres.length})</summary><ul class="oeuvres">${b.oeuvres.map(carteOeuvre).join('')}</ul></details>`
    : `<ul class="oeuvres">${b.oeuvres.map(carteOeuvre).join('')}</ul>`,
  oeuvre: ({ oeuvre: o, flou }) => `
    <article class="oeuvre ${o.epoque}"${flou ? ` style="--flou:${flou}px" data-souvenir` : ''}>
      ${o.image ? `<figure class="illustration"><img src="${esc(o.image)}" alt="${esc(o.alt)}" loading="lazy" width="640" height="400"><figcaption class="credit">${esc(o.credit)}</figcaption></figure>` : ''}
      <div class="notice"><p class="meta">${o.annee} · ${esc(o.type)}${o.epoque === 'futur' ? ' · fiction : souvenir du futur' : ''}</p>
      <div class="recit">${esc(o.recit).split('\n').map((p) => `<p>${p}</p>`).join('')}</div>
      ${o.auteurs.length ? `<p><strong>Par :</strong> ${esc(o.auteurs.join(', '))}</p>` : ''}
      ${o.sources.length ? `<h2>Sources</h2><ul>${o.sources.map((s) => `<li><a href="${esc(s)}" rel="noopener">${esc(s)}</a></li>`).join('')}</ul>` : ''}
      ${flou ? '<button type="button" class="restaurer">Restaurer ce souvenir</button>' : ''}
    </div></article>`,
  frise: (b) => {
    const nom = Object.fromEntries((b.salles ?? []).map((x) => [x.id, x.nom]));
    const decennies = b.annees.filter((g) => g.annee % 10 === 6 || g.annee === b.a).map((g) => g.annee);
    let passeAujourdhui = false;
    return `<nav class="frise-reperes" aria-label="Aller à une année">${decennies.map((a) => `<a href="#a${a}">${a}</a>`).join('')}</nav>
    ${b.salles ? `<ul class="frise-legende" aria-label="Couleurs des salles">${b.salles.map((x) => `<li data-salle="${esc(x.id)}">${esc(x.nom)}</li>`).join('')}<li class="leg-futur">Fiction : souvenir du futur</li></ul>` : ''}
    <ol class="frise">${b.annees.map((g) => {
      const futur = g.oeuvres.every((o) => o.epoque === 'futur');
      const borne = futur && !passeAujourdhui ? (passeAujourdhui = true, `<li class="aujourdhui" aria-hidden="true"><span>Aujourd’hui · au-delà, les souvenirs du futur</span></li>`) : '';
      return `${borne}
    <li id="a${g.annee}" class="${futur ? 'an-futur' : 'an-passe'}"${g.flou ? ` style="--flou:${g.flou}px" data-souvenir` : ''}><span class="annee">${g.annee}</span>
      <ul>${g.oeuvres.map((o) => `<li class="frise-oeuvre" data-salle="${esc(o.salle)}"><a href="/oeuvres/${esc(o.id)}">${o.image ? `<img src="${esc(o.image)}" alt="" loading="lazy" width="96" height="60">` : ''}<span><strong>${esc(o.titre)}</strong><small>${esc(nom[o.salle] ?? o.salle)}${o.lumieres ? ` · ✦ ${o.lumieres}` : ''}</small></span></a></li>`).join('')}</ul></li>`;
    }).join('')}</ol>`;
  },
  parcours: (b) => `<p class="parcours-resume"><span>⏱ ${b.parcours.duree} min</span><span>${b.parcours.oeuvres.length} étapes</span><span>✦ ${b.parcours.oeuvres.reduce((n, o) => n + (o.lumieres ?? 0), 0)} lumières sur le chemin</span></p>
    <ol class="parcours">${b.parcours.oeuvres.map((o, i) => `<li class="etape-carte ${o.epoque}" data-salle="${esc(o.salle)}">
      <span class="etape-num" aria-hidden="true">${i + 1}</span>
      ${o.image ? `<img src="${esc(o.image)}" alt="" loading="lazy" width="320" height="200">` : ''}
      <div><span class="etape">Étape ${i + 1} · ${o.annee}</span><h2><a href="/oeuvres/${esc(o.id)}">${esc(o.titre)}</a></h2><p>${esc(o.resume)}</p>
      ${o.lumieres ? `<p class="lumieres">✦ ${o.lumieres}</p>` : ''}</div></li>`).join('')}
      <li class="etape-fin" aria-hidden="true">Fin de la visite</li></ol>`,
  'parcours-cartes': (b) => `<ul class="parcours-cartes">${b.parcours.map((p, k) => `<li class="parcours-carte" data-n="${k % 3}">
      <p class="parcours-badges"><span>⏱ ${p.duree} min</span><span>${p.oeuvres.length} étapes</span></p>
      <h2><a href="/parcours/${esc(p.id)}">${esc(p.nom)}</a></h2>
      <p>${esc(p.description)}</p>
      <ol class="parcours-chemin" aria-label="Les étapes">${p.oeuvres.map((o, i) => `<li title="${esc(o.titre)}">${o.image ? `<img src="${esc(o.image)}" alt="" loading="lazy" width="64" height="40">` : ''}<span>${i + 1}</span><span class="visuellement-cache">${o.annee}, ${esc(o.titre)}</span></li>`).join('')}</ol>
      <p class="parcours-go" aria-hidden="true">Commencer la visite →</p></li>`).join('')}</ul>`,
  plan: (b) => `
    <div class="hall">
    <div class="plan" id="plan" role="group" tabindex="0" aria-label="Plan du musée. Flèches pour marcher, Entrée pour entrer dans une salle. Chaque salle est aussi un lien." aria-describedby="plan-commandes">
      ${b.salles.map((s) => s.plan ? `<a class="piece" href="/salles/${esc(s.id)}" data-id="${esc(s.id)}"
          style="grid-column:${s.plan.x + 1}/span ${s.plan.l};grid-row:${s.plan.y + 1}/span ${s.plan.h}">
          ${s.vitrines?.length ? `<span class="vitrines" aria-hidden="true">${s.vitrines.map((v) => `<img src="${esc(v.image)}" alt="" loading="lazy" width="64" height="40">`).join('')}</span>` : ''}
          <strong>${esc(s.nom)}</strong><small>${s.nbOeuvres} œuvre${s.nbOeuvres > 1 ? 's' : ''}${s.de ? ` · ${s.de}–${s.a}` : ''}</small></a>` : '').join('')}
      <div class="avatar" id="avatar" aria-hidden="true"></div>
    </div>
    <aside class="guide" aria-labelledby="guide-titre">
      <h2 id="guide-titre">Se déplacer dans le musée</h2>
      <dl><dt>Au clavier</dt><dd id="plan-commandes">Sur le plan, utilisez les flèches ou <kbd>Z</kbd><kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd> pour marcher. Devant une porte, appuyez sur <kbd>Entrée</kbd>.</dd>
      <dt>À la souris ou au toucher</dt><dd>Choisissez une salle pour y entrer, ou le couloir pour y envoyer le gardien.</dd></dl>
      <p class="aide" id="plan-aide" aria-live="polite"></p>
      <p class="actions-hall"><a href="/visite">Visiter en liste</a><button type="button" data-rejouer-intro>Revoir l’intro</button></p>
      ${b.chiffres ? `<h2>Le musée cette nuit</h2>
      <ul class="chiffres">
        <li><strong>${b.chiffres.oeuvres}</strong> œuvres</li><li><strong>${b.chiffres.annees}</strong> années</li>
        <li><strong>${b.chiffres.salles}</strong> salles</li><li><strong>✦ ${b.chiffres.lumieres}</strong> lumières</li>
      </ul>` : ''}
      ${b.top?.lumieres ? `<h2>La plus lumineuse</h2>
      <a class="vedette" href="/oeuvres/${esc(b.top.oeuvre.id)}">${b.top.oeuvre.image ? `<img src="${esc(b.top.oeuvre.image)}" alt="" loading="lazy" width="96" height="60">` : ''}<span><span class="annee">${b.top.oeuvre.annee}</span> ${esc(b.top.oeuvre.titre)}<small>✦ ${b.top.lumieres} lumière${b.top.lumieres > 1 ? 's' : ''}</small></span></a>` : `<p><a href="/lumieres">Allumez la première lumière de la nuit</a></p>`}
      <p class="gardien-appel">Un souvenir s’efface déjà. <a href="/gardien">Parler au Gardien</a></p>
    </aside>
    </div>
    <script src="/plan.js?v=frise" defer></script>`,
  'salles-cartes': (b) => `<section class="salles-cartes" aria-labelledby="salles-titre"><h2 id="salles-titre">Les six salles</h2>
    <ul>${b.salles.map((s) => `<li class="salle-carte" data-id="${esc(s.id)}">
      ${s.vitrines?.length ? `<span class="frise-mini" aria-hidden="true">${s.vitrines.slice(0, 3).map((v) => `<img src="${esc(v.image)}" alt="" loading="lazy" width="96" height="60">`).join('')}</span>` : ''}
      <a href="/salles/${esc(s.id)}">${esc(s.nom)}</a>
      <p>${esc(s.description)}</p>
      <p class="meta-salle">${s.nbOeuvres} œuvres · ${s.de}–${s.a} · ✦ ${s.lumieres}</p></li>`).join('')}</ul></section>`,
  'liste-souvenirs': (b) => {
    const publies = b.souvenirs.filter((s) => s.statut === 'publie').length;
    return `<section class="expo-mur" aria-labelledby="mur-titre"><h2 id="mur-titre">Le mur des souvenirs <small>${publies} exposé${publies > 1 ? 's' : ''}${b.souvenirs.length > publies ? ` · ${b.souvenirs.length - publies} en relecture` : ''}</small></h2>
    ${b.souvenirs.length ? `<ul class="souvenirs">${b.souvenirs.map((s, i) => `
    <li class="${s.statut === 'publie' ? '' : 'relecture'}" data-n="${i % 4}"><span class="tampon">${s.annee}</span><strong>${esc(s.titre)}</strong>${s.statut === 'publie' ? '' : ' <em class="etiquette">en relecture</em>'}<p>${esc(s.texte)}</p><small>${s.pseudo ? `Vu par ${esc(s.pseudo)}` : 'Anonyme'}</small></li>`).join('')}</ul>` : '<p class="vide">Le mur est encore vide : soyez la première ou le premier.</p>'}</section>`;
  },
  'formulaire-souvenir': ({ erreurs, envoye, valeurs: v }) => `<div class="expo-carnet">
    ${envoye ? `<p class="ok" role="status">Merci ! Votre souvenir « ${esc(envoye.titre)} » sera exposé après relecture.</p>` : ''}
    ${erreurs ? `<div class="erreurs" role="alert"><p>Le souvenir n'a pas pu être enregistré :</p><ul>${erreurs.map((e) => `<li>${esc(e)}</li>`).join('')}</ul></div>` : ''}
    <form method="post" action="/expo" class="souvenir">
      <h2>Proposer un souvenir de 2046</h2>
      <label>Titre (80 caractères max.) <input name="titre" required maxlength="80" value="${esc(v.titre)}"></label>
      <label>Année (2027 à 2046) <input name="annee" type="number" min="2027" max="2046" required value="${esc(v.annee)}"></label>
      <label>Ce que vous avez vu (500 caractères max.) <textarea name="texte" required maxlength="500" rows="4">${esc(v.texte)}</textarea></label>
      <label>Pseudo (facultatif) <input name="pseudo" maxlength="40" value="${esc(v.pseudo)}"></label>
      <button>Confier ce souvenir au musée</button>
    </form></div>`,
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
  const liens = page.liens.filter((l) => !l.post);
  const actuel = page.fil[1]?.href ?? ''; // les actions sont des formulaires dans les blocs
  return `<!doctype html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(page.titre === NOM_MUSEE ? NOM_MUSEE : `${page.titre} · ${NOM_MUSEE}`)}</title>
<meta name="description" content="${esc(page.intro)}">
<link rel="stylesheet" href="/style.css?v=hall6">
<link rel="stylesheet" href="/pixel.css?v=salle3">
<link rel="stylesheet" href="/pages.css?v=5">
<script src="/a11y.js" defer></script>
<script src="/pixel.js" defer></script>
</head>
<body class="pixel${page.blocs.some((b) => b.type === 'plan') ? ' accueil' : ''}${actuel ? ` page-${esc(actuel.split('/')[1])}` : ''}">
<a class="evitement" href="#contenu">Aller au contenu</a>
<header class="entete">
  <div class="entete-haut">
  <a class="logo" href="/"><span class="logo-lampe" aria-hidden="true"></span><span class="logo-texte">${NOM_MUSEE}<small>2006 → 2046 · les réussites de l’Humanité</small></span></a>
  <p class="entete-curl" aria-hidden="true"><code>$ curl -sL ${esc(actuel || '/')}</code></p>
  <details class="affichage"><summary><span aria-hidden="true">◐</span> Affichage</summary><div class="reglages" aria-label="Réglages d'accessibilité">
    <button type="button" data-a11y="texte">A+ Texte</button>
    <button type="button" data-a11y="contraste">Contraste</button>
    <button type="button" data-a11y="mouvement">Sans flou</button>
    <button type="button" data-a11y="sobre">Style sobre</button>
  </div></details>
  </div>
  <nav class="menu" aria-label="Navigation principale">
    ${[['Explorer', [['/', '⌂', 'Le hall'], ['/frise', '⟿', 'Frise'], ['/visite', '☰', 'Visite en liste']]],
       ['Visiter', [['/parcours', '⚑', 'Visites guidées'], ['/lumieres', '✦', 'Lumières']]],
       ['Participer', [['/expo', '✎', 'Expo éphémère'], ['/gardien', '◉', 'Le Gardien']]]]
      .map(([section, items]) => `<div class="menu-section"><span class="menu-titre" aria-hidden="true">${section}</span><ul>${items.map(([h, ic, t]) => {
        const ici = (actuel || '/') === h || (h === '/parcours' && actuel.startsWith('/parcours'));
        return `<li><a href="${h}"${h === '/gardien' ? ' class="menu-gardien"' : ''}${ici ? ' aria-current="page"' : ''}><span class="ic" aria-hidden="true">${ic}</span>${t}</a></li>`;
      }).join('')}</ul></div>`).join('')}
  </nav>
</header>
${page.fil.length > 1 ? `<nav class="fil" aria-label="Fil d'Ariane"><ol>${page.fil.map((l, i) => `<li>${i === page.fil.length - 1 ? `<span aria-current="page">${esc(l.label)}</span>` : lien(l)}</li>`).join('')}</ol></nav>` : ''}
<main id="contenu" tabindex="-1">
  ${page.accroche ? `<header class="accroche"><p class="surtitre">${esc(page.accroche.surtitre)}</p><h1>${esc(page.accroche.titre)}</h1>
  ${page.intro ? `<p class="intro">${esc(page.intro)}</p>` : ''}</header>` : `<h1>${esc(page.titre)}</h1>
  ${page.intro ? `<p class="intro">${esc(page.intro)}</p>` : ''}`}
  ${corps}
  ${liens.length ? `<nav class="suite" aria-label="Pour continuer"><ul>${liens.map((l) => `<li>${lien(l)}</li>`).join('')}</ul></nav>` : ''}
</main>
<footer><p><span class="pied-lampe" aria-hidden="true"></span>${NOM_MUSEE} · Nuit de l'Info 2026 · équipe WAKANDA ONE NIGHT</p><p><a href="/coulisses">Coulisses</a> · <a href="/aide">Aide</a> · Aussi en texte : <code>curl -sL cette-adresse</code></p></footer>
</body>
</html>`;
}
