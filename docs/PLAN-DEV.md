# Plan de développement – Le Musée des 40 Lumières

Document de reprise : il décrit l'état du projet et la suite du travail, pour que n'importe quel membre de l'équipe puisse continuer.
Mis à jour le vendredi 4 décembre 2026 vers 1h (heure de Paris). Code figé à **8h01**.

## 1. État actuel

- Site en ligne : https://5-222-57-129.sslip.io (VPS, Node 22 derrière Caddy, service systemd plafonné à 300 Mo).
- Stack : un seul serveur Node.js (Hono 4), HTML rendu côté serveur, données JSON validées par zod au démarrage, JavaScript natif côté navigateur. Aucun bundler.
- Architecture : `data.js` (données en mémoire) → `pages.js` (objet page neutre) → `render/html.js` (navigateur) ou `render/text.js` (curl, 80 colonnes). Ne jamais écrire une logique deux fois.
- Contenu : 14 œuvres réelles et sourcées (2006-2022), 6 salles, 3 parcours. Aucune œuvre n'a encore d'image.
- Habillage : thème « nuit étoilée » sur `main`. Maquette pixel art sur la branche `maquette-pixel` (voir section 3).
- Défis annexes (branches des coéquipiers, fusion par pull request) : curl-moi ça, serveur MCP, Gardien (chatbot), GreenSkill + mémoire.

Règle de déploiement : personne d'autre que l'administrateur n'a accès au VPS. On pousse une branche, on ouvre une pull request, l'administrateur fusionne dans `main` puis lance `bash /opt/musee/deploy/mettre-a-jour.sh`.

## 2. Priorités jusqu'à 8h01

| # | Tâche | Statut |
| --- | --- | --- |
| 1 | Contenu : une œuvre par année 2006-2046 (41). Manquent 2007-2011, 2013, 2016-2017, 2023-2026 (réel, sourcé) et 2027-2046 (fiction signalée) | En cours (14/41) |
| 2 | Identité visuelle pixel art (section 3) | Maquette faite, passe 2 à faire |
| 3 | Plan 2D : avatar, portes, panneaux d'œuvres ; `/visite` toujours accessible | Base faite |
| 4 | Fusion des pull requests des défis annexes | À faire au fil de l'eau |
| 5 | Salle 3D bonus | Seulement si tout le reste est solide |
| 6 | 5h30 : gel des fonctionnalités. 7h00 : déploiement final, test curl depuis la 4G, sujet Musée coché. 7h30 : rendus déposés | — |

## 3. Passe en cours : identité visuelle pixel art

### Référence

https://github.com/danielmcpri2309-code/galeria-pixelada (licence **MIT**). Un musée en jeu 2D à défilement latéral : décor en pixel art tramé, personnage en sprite, tableaux pixelisés de loin qui se révèlent en couleur quand on s'approche, cartel en HTML sous la scène.

- Technique : canvas de petite taille agrandis sans lissage (`image-rendering: pixelated`, échelle entière), tramage ordonné par matrice de Bayer 4×4, sprites décrits en matrices de caractères, révélation par `mask-image` en 16 paliers, une seule boucle `requestAnimationFrame`.
- Poids : environ 140 Ko de code, aucune dépendance. Elle charge des polices Google Fonts et des images externes : **on ne le fera pas** (tout doit rester local).
- Licence : on peut reprendre du code à condition de garder l'avis de copyright MIT dans le fichier concerné et de créditer le projet dans le README. Pour l'instant, aucun code n'a été repris : seule la technique (générique) l'a été.

### Règles d'accessibilité (non négociables)

1. Le pixel art est **du décor** (`aria-hidden="true"`). Tout ce qui compte est du vrai texte HTML : noms de salles, cartels, récits.
2. Le corps de texte garde une police système lisible. La police à chasse fixe est réservée aux titres. Aucune police externe.
3. Contraste AA minimum (4,5:1) partout ; les étiquettes posées sur une texture ont un cartouche opaque.
4. Le mode « Contraste » retire tout le pixel art. Le bouton « Style sobre » revient au thème simple.
5. `prefers-reduced-motion` et « Sans flou » : pas d'animation de marche, pas de révélation animée (image directement nette).
6. Tout se fait au clavier, avec annonces `aria-live`. La visite en liste `/visite` reste la porte de secours.
7. Rien ne change côté curl (`render/text.js`) ni côté serveur : tout est dessiné dans le navigateur, zéro mémoire serveur.

### Passe 1 – faite (branche `maquette-pixel`, non fusionnée)

- `public/pixel.js` : sol tramé par salle dans sa couleur, couloir en pierre, ciel étoilé, avatar en sprite 8×13 qui change d'image en marchant.
- `public/pixel.css` : angles droits, bordures en escalier (`box-shadow`), titres en chasse fixe, ombres dures, guirlande en carrés. Tout est sous `body.pixel:not(.contraste)`.
- `public/a11y.js` et `src/render/html.js` : classe `pixel` sur le body, bouton « Style sobre ».
- Contrastes mesurés : texte sur cartouche 17,4:1, texte sur le sol le plus clair ≥ 6,4:1, or sur carte 11,9:1.
- Captures dans le dossier local `maquette/` (hors dépôt).

### Passe 2 – à faire : la salle à défilement latéral (environ 3 à 4 h)

Objectif : le rendu de la référence. On entre dans une salle et on la parcourt de côté, le gardien marche devant les vitrines, chaque œuvre est pixelisée de loin et se révèle quand on s'arrête devant.

1. **Images (environ 1 h, bloquant)**
   - Une image libre par œuvre : NASA et ESA (domaine public ou CC BY), ESO, CERN, Wikimedia Commons. Noter la licence et l'auteur.
   - Format webp, environ 640 px de large, dans `public/img/`. Champs `image`, `alt` (obligatoire dès qu'il y a une image) et crédit dans `data/oeuvres.json`.
   - Si le schéma n'a pas de champ crédit, l'ajouter dans `src/schemas.js` (facultatif) et l'afficher sur la fiche.
2. **Vue salle** (`/salles/:id`, rendu HTML seulement)
   - Ajouter dans `pages.js` un bloc `scene-salle` (avec les œuvres de la salle) **en plus** de la liste actuelle, qui reste en dessous. `render/text.js` ignore ce bloc.
   - Dans `html.js`, une scène : `<div class="scene" aria-hidden="true">` avec un canvas de décor (mur, sol, spots tramés, couleur de la salle) et des cadres HTML positionnés en pixels logiques (`left: calc(var(--x) * var(--px))`).
   - Sous la scène, un cartel HTML `aria-live="polite"` (titre, année, résumé, lien vers la fiche) qui se met à jour quand le gardien s'arrête devant une œuvre.
3. **Script `public/salle.js`**
   - Flèches et ZQSD (ou A/D) pour marcher, Entrée pour ouvrir la fiche, Échap pour revenir au plan. Boutons tactiles sur mobile (pointer events).
   - Caméra qui suit le personnage avec `transform` sur un seul conteneur. Une seule boucle `requestAnimationFrame`, déplacement basé sur le temps.
   - Images pixelisées de loin : réduire l'image dans un petit canvas puis la tramer avec la palette de la salle (les images sont locales, donc pas de problème CORS).
   - Révélation : `mask-image` en 16 paliers selon la distance. Désactivée en mouvement réduit.
   - Chargement paresseux : n'afficher que les images proches.
   - Réutiliser le sprite et la fonction de tramage de `pixel.js` (les exporter ou les déplacer dans un petit module commun).
4. **Vérifications avant fusion**
   - Clavier seul, puis lecteur d'écran (NVDA) : le cartel est annoncé.
   - Modes Contraste, Style sobre, Sans flou, et `prefers-reduced-motion`.
   - Mobile en portrait.
   - `curl -sL --max-time 10 https://5-222-57-129.sslip.io/salles/espace` : texte inchangé.
   - Mémoire serveur stable (`/coulisses`).
5. **Fusion** : pull request `maquette-pixel` → `main`, puis déploiement.

Si le temps manque : fusionner la passe 1 seule (elle est autonome) et garder la passe 2 pour après l'événement.
