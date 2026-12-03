# Le Musée des 40 Lumières

Les réussites de l'Humanité entre 2006 et 2046. Nuit de l'Info 2026, équipe **WAKANDA BY NIGHT**.

- Sujet national : le Musée. Défis annexes : curl-moi ça, IA qu'à demander (MCP), To IA or not to BE (Gardien), GreenSkill, Prends tes ailes ! (300 Mo).

## Démarrer en 2 minutes

```bash
git clone https://github.com/SlataGOLDIGGER/musee-40-lumieres.git
cd musee-40-lumieres
npm install
npm run dev          # http://localhost:3000, redémarre à chaque sauvegarde
npm run check        # valide data/*.json
curl -sL localhost:3000/          # la même page, en texte 80 colonnes
```

Node 20 ou plus. Aucune base de données, aucun bundler. 4 dépendances : `hono`, `@hono/node-server`, `zod`, `@modelcontextprotocol/sdk`.

## Comment c'est construit

```
requête ─► server.js ─► pages.js (objet page neutre) ─┬─► render/html.js  (navigateur)
               │                                      └─► render/text.js  (curl)
               ├─► /mcp ─────────► mcp/tools.js ─┐
               └─► /api/gardien ─► gardien/      │
                                                 ▼
                         data.js (index en mémoire) ◄─ schemas.js (zod, validation unique)
                                                 ▲
                                    data/*.json (lus une fois au démarrage)
```

**Règle d'or : personne ne lit les JSON directement.** Tout le monde passe par les 8 fonctions de `src/data.js` :

| Fonction                                                  | Renvoie                                                              |
| --------------------------------------------------------- | -------------------------------------------------------------------- |
| `listSalles()`                                          | salles triées, avec `nbOeuvres`                                   |
| `getSalle(id)`                                          | salle + ses œuvres triées par année, ou `null`                  |
| `getOeuvre(id)`                                         | une œuvre, ou `null`                                              |
| `searchOeuvres({ q, salle, epoque, type, tag, de, a })` | œuvres filtrées (texte sans accents)                               |
| `getFrise()`                                            | `[{ annee, oeuvres }]`                                             |
| `listParcours()`, `getParcours(id)`                   | parcours avec les œuvres résolues                                  |
| `listSouvenirs({ statut })`                             | souvenirs de l'expo éphémère                                      |
| `addSouvenir(input)`                                    | souvenir créé (`en_attente`), lève une `ZodError` si invalide |

Les formats (œuvre, salle, parcours, souvenir) sont dans `src/schemas.js` et détaillés dans le journal (section 5). Les données de `data/` sont **factices** : SLATA les remplace pendant la nuit, le format ne bouge plus.

L'objet page renvoyé par `src/pages.js` : `{ titre, fil, intro, blocs, liens, statut? }`. Types de blocs : `texte`, `liste-oeuvres`, `oeuvre`, `frise`, `parcours`, `plan`, `liste-souvenirs`, `formulaire-souvenir`.

## Qui fait quoi, et où

| Qui       | Défi                 | Tes fichiers                                                                                        | Point de départ                                                                                                                                                                                                                                       |
| --------- | --------------------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| SLATA     | Musée                | `data/*.json`, `src/pages.js`, `src/render/html.js`, `public/style.css`, `public/plan.js` | Tout tourne déjà avec 8 œuvres factices.                                                                                                                                                                                                            |
| J-Daniel  | curl-moi ça          | `src/render/text.js`, `src/negociation.js`                                                      | Le rendu texte de base marche (`curl -sL localhost:3000/frise`). À faire : frise ASCII, mise en page, version texte de `/gardien` et `/coulisses`, test `curl -sL --max-time 10` sur l'URL en ligne.                                          |
| J-Daniel  | IA qu'à demander     | `src/mcp/`                                                                                        | Les 4 tools sont écrits dans `src/mcp/tools.js`. À faire : les brancher sur un `McpServer` avec le transport Streamable HTTP à la place du stub `/mcp` de `src/server.js`, sécurité (limite de requêtes, validation), `README-MCP.md`. |
| Maïmouna | To IA or not to BE    | `src/gardien/`, `public/gardien.html`, `public/gardien.js`, `public/gardien.css`             | Le Gardien de la salle du futur : 5 à 8 réponses puis rapport (verdict, confiance, preuves, doutes), jauge de soupçon, carnet d'indices mesurés dans le navigateur (copier-coller, sortie d'onglet, vitesse de frappe, formules d'IA), bouton Quitter. IA : Groq (`GROQ_API_KEY`, gratuit) ou Claude (`ANTHROPIC_API_KEY`). Sans clé : mode secours dans le navigateur. Le serveur reste **sans état**. |
| Vaneck    | GreenSkill + Red Bull | `.claude/skills/`, `public/coulisses.html`                                                      | `/coulisses.json` donne la mémoire en direct. À faire : skill `/greenskill-analyser`, test de charge, page Coulisses.                                                                                                                            |

Si tu as besoin d'une nouvelle fonction de données, ajoute-la dans `data.js` et préviens SLATA : ne duplique pas de lecture de fichier.

## Règles pour ne pas se marcher dessus

1. Une branche par personne (`curl`, `mcp`, `gardien`, `green`), pull request vers `main`, on fusionne souvent.
2. Ne modifie `src/server.js` que pour ta route, en une ligne si possible.
3. Rien de lourd en mémoire : pas de lecture de fichier par requête, pas de session côté serveur, images en `webp` dans `public/img/` avec `alt`.
4. Jamais de clé ni de `.env` dans le dépôt (voir `.env.example`).

## Routes

| Route                                                                           | Rôle                                                                               |
| ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------- |
| `/`                                                                           | Plan du musée vu de dessus, avatar au clavier (flèches, ZQSD, Entrée) ou au clic |
| `/visite`                                                                     | Visite en liste, accessible sans le plan                                            |
| `/frise`, `/salles/:id`, `/oeuvres/:id`, `/parcours`, `/parcours/:id` | Pages du musée                                                                     |
| `/expo` (GET, POST)                                                           | Expo éphémère : souvenirs de 2046                                                |
| `/gardien`, `/api/gardien`                                                  | Le Gardien (chatbot)                                                                |
| `/mcp`                                                                        | Serveur MCP (stub en 501 pour l'instant)                                            |
| `/coulisses`, `/coulisses.json`                                             | Mémoire en direct                                                                  |
| `/sante`                                                                      | Contrôle de vie pour l'hébergeur                                                  |

Chaque page du musée répond en HTML au navigateur et en texte à `curl`, `wget`, `httpie`… Forcer : `?format=texte` ou `?format=html`.

## Déploiement

VPS de 1 Go (Debian ou Ubuntu), Node derrière Caddy avec HTTPS automatique, service systemd plafonné à 300 Mo :

```bash
# sur le VPS, en root, une seule fois
git clone https://github.com/SlataGOLDIGGER/musee-40-lumieres.git /opt/musee
DOMAINE=203-0-113-7.sslip.io bash /opt/musee/deploy/installer.sh   # IP du VPS avec des tirets, ou un vrai domaine
nano /etc/musee.env && systemctl restart musee                     # clés du Gardien : GROQ_API_KEY (ou ANTHROPIC_API_KEY)

# à chaque mise à jour de main
bash /opt/musee/deploy/mettre-a-jour.sh
```

Secours : Render, *New > Blueprint* avec `render.yaml` (offre gratuite = mise en veille, à éviter pour curl).
