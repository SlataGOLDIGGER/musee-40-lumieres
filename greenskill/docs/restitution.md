# GreenSkill : restitution

Défi GreenSkill (Salvia Développement), Nuit de l'Info 2026. Équipe du Musée des 40 Lumières.

## En bref
- **Le livrable** est le skill Claude `greenskill-analyser`, rangé dans [`.claude/skills/greenskill-analyser/`](../../.claude/skills/greenskill-analyser/SKILL.md) à la racine de ce dépôt. On l'appelle par `/greenskill-analyser <cible>` ou par « réduis la consommation de <code> ».
- **Il a été appliqué à deux projets open source** : json-server v0.17.4 et http-server v14.1.1. Chaque projet a été analysé une fois avec le skill et une fois sans, et Codex a jugé les résultats à l'aveugle. Avec le skill : 8 vrais problèmes, aucune fausse alerte.
- **Cinq corrections ont été vérifiées et mesurées** (réponses identiques avant et après). Gains : jusqu'à ×38 sur une suppression json-server, ×20 sur un `HEAD` http-server, et plus aucun fichier laissé ouvert après un téléchargement interrompu.
- **Appliqué au code du musée** (`src/`, 20 fichiers) : 7 problèmes confirmés, dont 2 élevés sur l'accueil, et 4 candidats. Le code est déjà sobre sur l'essentiel ; rapport seulement, aucun fichier du musée n'est modifié (§ 7).
- **Coût en tokens contre gain** : une analyse coûte environ 58 500 tokens (0,14 à 0,15 $ en équivalent API, 27 à 40 s). La correction se rembourse en durée dès 2 requêtes sur une grande base json-server, et en 14 pages de dossier http-server.

Tous les chiffres viennent de mesures versionnées dans [`resultats/`](resultats/). Aucun gain n'est annoncé sans mesure.

## 1. Le skill
- **Rôle** : repérer les structures de code qui gaspillent CPU, mémoire, entrées/sorties, réseau ou poids de page, proposer une correction qui ne change pas le comportement, puis faire mesurer le gain.
- **Catalogue** : 19 patterns, 12 généraux (G1 à G12 : concaténation en boucle, N+1, lecture de fichier répétée, calcul invariant, fichier chargé en entier, regex recompilée, polling, objet recréé, recherche linéaire répétée, E/S synchrone sur chemin chaud, données chargées en trop, ressource non libérée) et 7 web (W1 à W7 : DOM en boucle, images, `fetch` répété, écouteurs jamais retirés, données rechargées, bundle, événements haute fréquence). Chaque pattern indique quand le signaler, quand ne pas le signaler, et sa gravité.
- **Rapport** : toujours le même modèle (pattern, `fichier:ligne`, gravité, problème, correction, gain attendu). Les cas incertains vont dans une rubrique « candidats non confirmés », hors décompte.
- **Corriger** (seulement sur demande) : la plus petite modification possible, vérifiée par les tests et par un test de caractérisation avant et après. Le patch est refusé si le comportement ne peut pas être vérifié ([corriger-mesurer.md](../../.claude/skills/greenskill-analyser/references/corriger-mesurer.md)).
- **Apprendre** : les problèmes hors catalogue sont notés dans [patterns-candidats.md](../../.claude/skills/greenskill-analyser/references/patterns-candidats.md). Ils n'entrent au catalogue qu'après revue et accord humain.
- **Sobre par construction** : le catalogue tient dans un tableau de `SKILL.md`, et les fiches détaillées ne sont lues qu'en cas de doute. D'une version à l'autre, le surcoût en tokens du skill a baissé de 63 % (+55 572 → +20 819 tokens par analyse), sans perte de détection ([détail](resultats/tokens/README.md)).

## 2. Méthode
- **Coût en tokens** : [`tools/mesure-tokens.mjs`](../tools/mesure-tokens.mjs) lance `claude -p` (Sonnet, effort `medium`) sur une copie temporaire de la cible, sans `.git` ni fichier de réponses. Il relève les tokens (entrée, cache, sortie), le coût en équivalent API et la durée. Le mode « sans skill » utilise un prompt neutre qui demande les mêmes informations.
- **Jugement à l'aveugle** : les trouvailles des deux analyses sont fusionnées en une liste anonyme. Codex classe chacune en vrai positif, faux positif ou discutable, sans savoir quelle analyse l'a signalée.
- **Vérification des corrections** : [`tools/verifier-correction.mjs`](../tools/verifier-correction.mjs) applique le patch dans un arbre séparé. Il exige le même résultat des tests du projet et une sortie de caractérisation identique avant et après.
- **Mesure des gains** : le harnais [`tools/bench/mesure.mjs`](../tools/bench/mesure.mjs) compare temps par requête et pic de mémoire, en médiane de 3 mesures sur la même machine et les mêmes données. Les octets des réponses sont comparés avant et après ; le script de la nouvelle mesure compare aussi leur empreinte SHA-256.

## 3. Calibration sur des corpus piégés
Les corpus de code piégé ([`bench/`](../bench/)) ont été écrits par Codex, et leurs réponses n'ont été lues qu'après les analyses.

| Corpus | Avec skill | Sans skill |
|---|---|---|
| `bench/corpus` (10 problèmes) | 10/10, 10 lignes exactes, 0 fausse alerte, 46 793 tokens | non mesuré |
| `bench/corpus2` (8 problèmes, médiane de 3 analyses) | 8/8, 23 lignes exactes sur 24, 0 fausse alerte, 45 388 tokens, 0,085 $, 22 s | 8/8, 14 lignes exactes sur 24, 0 fausse alerte, 24 569 tokens, 0,070 $, 32 s |

Sur ce corpus synthétique, le skill apporte surtout la ligne exacte, une gravité stable et un rapport plus court. Il coûte +85 % de tokens mais seulement +22 % en coût équivalent API, car les tokens ajoutés sont surtout des lectures de cache, peu chères. La preuve de détection devait donc venir du code réel.

## 4. Détection sur deux projets open source
Version du skill mesurée : v1 (commit `1e6b6eb` du dépôt de travail). Une analyse par mode, jugée par Codex ([json-server](resultats/json-server/comparaison.md), [http-server](resultats/http-server/comparaison.md)).

| | json-server avec skill | json-server sans skill | http-server avec skill | http-server sans skill |
|---|---|---|---|---|
| Vrais problèmes trouvés | 6 | 14 | 2 | 7 |
| Fausses alertes | 0 | 3 (+5 discutables) | 0 | 4 (+2 discutables) |
| Précision | 100 % | 82 % | 100 % | 64 % |
| Rappel relatif (sur l'union) | 43 % | 100 % | 29 % | 100 % |
| Tokens | 58 546 | 59 451 | 58 575 | 59 625 |
| Coût équivalent API | 0,149 $ | 0,161 $ | 0,138 $ | 0,157 $ |
| Durée | 40 s | 65 s | 27 s | 63 s |
| Tokens par vrai problème | 9 758 | 4 247 | 29 288 | 8 518 |

Problèmes détectés qui ont mené à une correction :

| Projet | Trouvaille | Problème | Pattern |
|---|---|---|---|
| json-server | J16, J17 (`src/server/router/plural.js`, `embed` / `expand`) | Pour chaque élément d'une liste, toute la collection liée est filtrée ou parcourue : O(N×M) | G9 |
| json-server | J10, J11 (`src/server/mixins.js`, `getRemovable`) | À chaque `DELETE`, une regex constante est recréée par champ et chaque clé étrangère est cherchée linéairement | G6, G9 |
| http-server | H4 (`lib/core/index.js`) | Tout fichier texte est lu en entier, de façon synchrone, pour détecter son encodage, même pour `HEAD`, `Range` et 304 | G5, G10 |
| http-server | H5 (`lib/core/index.js`) | Le flux de lecture n'est pas détruit quand le client coupe : le fichier reste ouvert | G12 |
| http-server | `lib/core/show-dir/last-modified-to-string.js:6` | Un `Intl.DateTimeFormat` est créé pour chaque ligne d'une page de dossier. Trouvé en mesurant, raté par les deux analyses | G8 |

**Lecture.** Le skill v1 ne donne aucune fausse alerte et cite mieux les lignes, mais il rate beaucoup de problèmes. Il n'ouvre pas tous les fichiers, il est trop prudent (des vrais problèmes restent en « candidats »), et certains problèmes sont hors catalogue. Il coûte donc 2,3 à 3,4 fois plus de tokens par vrai problème trouvé. Ces causes ont donné les versions v2 et v3 du skill, livrées ici mais pas encore évaluées (voir § 8).

## 5. Gains mesurés
Chaque correction est un patch sur le commit épinglé du projet. Tests et caractérisation sont identiques avant et après, et les octets des réponses aussi. Patchs et fiches : [json-server](resultats/json-server/patches/README.md), [http-server](resultats/http-server/patches/README.md).

| Projet | Correction | Charge | Avant → après (ms / requête) | Facteur | Pic mémoire |
|---|---|---|---|---|---|
| json-server | `_embed` indexé | `GET /posts?_embed=comments`, base de 100 / 1 000 / 3 000 articles | 27,6 → 25,5 / 211,8 → 52,8 / 1 650 → 125 | ×1,1 / ×4,0 / ×13,2 | presque inchangé |
| json-server | `_expand` indexé | `GET /comments?_expand=post`, mêmes bases | 49,5 → 31,0 / 1 110 → 120 / 8 870 → 338 | ×1,6 / ×9,3 / ×26,3 | presque inchangé |
| json-server | Suppression en cascade | `DELETE /posts/1`, mêmes bases | 91,4 → 48,3 / 1 438 → 147 / 9 257 → 245 | ×1,9 / ×9,8 / ×37,8 | presque inchangé |
| http-server | Encodage sur préfixe | `HEAD` d'un texte de 50 Mo | 35,8 → 1,75 | ×20,4 | 256 → 56 Mo |
| http-server | Encodage sur préfixe | `GET` avec `Range: bytes=0-99` | 34,1 → 2,48 | ×13,7 | 306 → 57 Mo |
| http-server | Encodage sur préfixe | `GET` complet d'un texte de 50 Mo | 287 → 333 | ×0,86 (plus lent) | 206 → 127 Mo |
| http-server | Formateur de date partagé | Page d'un dossier de 5 000 fichiers | 1 194 → 203 | ×5,9 | 447 → 150 Mo |
| http-server | Flux détruit | 50 téléchargements interrompus | fichiers restés ouverts : 50 → 0 | | |

Une correction a été écartée : le tri avec un `Intl.Collator` partagé (H9) est validé par les tests, mais n'apporte aucun gain mesurable (V8 met déjà le collateur en cache). Elle n'est pas proposée.

## 6. Coût en tokens contre gain
Le coût d'une analyse avec skill est partagé à parts égales entre les corrections de sa cible : 3 pour json-server, 2 pour http-server. Le **seuil** est le nombre d'exécutions de la charge pour que le temps gagné dépasse la durée de l'analyse. Il est calculé comme [`tools/rentabilite.mjs`](../tools/rentabilite.mjs) le fait, à partir de [tokens.csv](resultats/tokens.csv) et de [gains.csv](resultats/gains.csv).

| Projet | Coût d'analyse par correction | Correction et charge | Gain par exécution | Seuil (exécutions) |
|---|---|---|---|---|
| json-server | 19 515 tokens, 0,050 $, 13,4 s | Suppression en cascade, base grande | 9 012 ms | **2** |
| json-server | | `_expand`, base grande | 8 532 ms | **2** |
| json-server | | `_embed`, base grande | 1 525 ms | 9 |
| json-server | | Suppression en cascade, base moyenne | 1 290 ms | 11 |
| json-server | | `_expand`, base moyenne | 990 ms | 14 |
| json-server | | `_embed`, base moyenne | 159 ms | 85 |
| json-server | | Suppression en cascade, base petite | 43 ms | 312 |
| json-server | | `_expand`, base petite | 18,5 ms | 723 |
| json-server | | `_embed`, base petite | 2,1 ms | 6 435 |
| http-server | 29 288 tokens, 0,069 $, 13,3 s | Formateur de date, dossier de 5 000 fichiers | 991 ms | **14** |
| http-server | | `HEAD` d'un texte de 50 Mo | 34,0 ms | 392 |
| http-server | | `Range` sur un texte de 50 Mo | 31,6 ms | 422 |
| http-server | | `GET` complet d'un texte de 50 Mo | −46 ms (régression en temps, −79 Mo de pic mémoire) | aucun |

**Lecture.**
- Une analyse coûte l'équivalent de quelques secondes de calcul serveur sur les charges lourdes. Au-delà de 6 435 exécutions de la même charge (le seuil le plus haut du tableau), toutes les corrections sont amorties, sauf le téléchargement complet, qui échange du temps contre de la mémoire.
- Comparé à une analyse sans skill, le surcoût en tokens est nul sur ces deux projets (58 546 contre 59 451, 58 575 contre 59 625). Le skill est aussi moins cher en équivalent API (0,149 $ contre 0,161 $, 0,138 $ contre 0,157 $) et plus rapide (40 s contre 65 s, 27 s contre 63 s). Mais il trouve moins de problèmes : le coût par vrai problème est plus élevé (§ 4).
- Le seuil compare des millisecondes d'analyse à des millisecondes de serveur. C'est un ordre de grandeur, pas un bilan énergétique : l'énergie d'un appel au modèle n'est pas mesurée ici.

## 7. Application au code du musée
Le skill v3, la version livrée dans ce dépôt, a été appliqué le 4 décembre 2026 à `src/` (commit `d3ee0eb` : 20 fichiers, 2 785 lignes de JavaScript). L'analyse a été faite dans une session Claude Code interactive. C'est un rapport seulement : aucun fichier du musée n'a été modifié. Rapport complet : [resultats/musee/rapport.md](resultats/musee/rapport.md).

| # | Pattern | Fichier:ligne | Gravité | Problème | Gain attendu |
|---|---|---|---|---|---|
| 1 | G9 | `src/data.js:128` | Élevée | Rang de chaque œuvre calculé par `findIndex` sur tout le classement, à chaque accueil, à chaque `/lumieres` et 3 fois par lumière allumée | O(n²) → O(n log n) |
| 2 | G11 | `src/pages.js:60` | Élevée | L'accueil web calcule le bloc « En ce moment » du terminal (classement, total, copie des souvenirs) puis le jette | Ce calcul en moins à chaque accueil web |
| 3 | G8 | `src/pages.js:20` | Moyenne | Un `Intl.DateTimeFormat` créé à chaque appel de `flou()`, jusqu'à 20 fois par rendu de `/frise` (même défaut que `date-formateur` dans http-server) | n créations → 1 par processus |
| 4 | G4 | `src/render/text.js:432` | Moyenne | La `Map` de la frise est reconstruite pour chacune des 93 images de l'animation `/live` | 93 → 1 par requête |
| 5-7 | Autre, G4, G8 | `server.js:130`, `auth.js:17`, `html.js:4` | Faible | `/coulisses` rend l'accueil deux fois pour en mesurer le poids ; empreintes des jetons MCP recalculées à chaque requête ; objet d'échappement HTML recréé à chaque caractère | Marginal |

**Lecture.**
- **Le code du musée est déjà sobre sur l'essentiel.** Les données sont lues une fois au démarrage et indexées, les écritures sont asynchrones et groupées, les statiques ont un cache HTTP, les images une taille et un chargement différé, et le flux `/live` s'arrête si le client coupe. Le rapport écarte aussi 10 faux positifs, chacun avec sa raison.
- **Les gains absolus sont petits.** Avec 46 œuvres et 500 souvenirs au plus, les corrections font gagner de la micro- à la milliseconde par requête. Les gravités suivent l'échelle du skill, qui monte d'un cran sur un chemin fréquent et baisse d'un cran sur des données petites et bornées. Les deux problèmes élevés touchent la page la plus visitée, l'accueil.
- **Le comportement de la v3 change par rapport à la v1.** Elle a ouvert les 20 fichiers de la cible, là où la v1 en ouvrait 12 sur 23 et 7 sur 15 (§ 4). Elle a rangé le seul problème hors catalogue dans sa rubrique et l'a noté comme candidat C2 dans [patterns-candidats.md](../../.claude/skills/greenskill-analyser/references/patterns-candidats.md). Cette analyse n'a pas été jugée à l'aveugle.
- **Coût en tokens : non mesuré.** L'analyse n'est pas passée par `tools/mesure-tokens.mjs`. Pour comparaison, une analyse avec skill d'une cible de taille voisine (json-server, 23 fichiers de code) coûte 58 546 tokens (§ 4).
- **Gains : non mesurés.** Aucune correction n'a été appliquée.

## 8. Limites et suite
- **Gains des premières versions** : les patchs ont été corrigés après la revue adverse de Codex (accesseurs, `Proxy`, seuil du 4ᵉ élément, lot encodage et flux). Les nouvelles versions sont vérifiées (129 et 395 tests, caractérisation identique), mais **pas encore remesurées**. Les chiffres du § 5 sont ceux des premières versions, d'où les libellés « (v1) » et « (avant le lot) » de `gains.csv`.
- **Skill v2 et v3 non évalués** : ils corrigent les causes de ratés du § 4 (lecture de tous les fichiers, gravité des traitements par requête, rubrique « hors catalogue », apprentissage). La décision est de les évaluer seulement sur des données neuves.
- **Code du musée** : analysé (§ 7), mais en rapport seulement. Restent à faire : les corrections, la mesure de leur gain, la mesure des tokens avec `mesure-tokens.mjs` et un jugement à l'aveugle.
- **Une seule analyse par mode** sur les projets open source (quotas). Les écarts de rappel sont nets, mais restent à confirmer sur plus d'analyses.
- **Pattern candidat C1** (retraits un par un dans un tableau) : accepté par Codex sous conditions, il attend l'accord humain.

## 9. Reproduire
Les outils se lancent depuis le dossier `greenskill/`. Les projets analysés sont copiés dans `greenskill/cibles/`, qui n'est pas versionné.

```bash
cd greenskill
git clone https://github.com/typicode/json-server.git cibles/json-server
git -C cibles/json-server checkout --detach 78ea71375666d49145734689c097654c54f90686
git clone https://github.com/http-party/http-server.git cibles/http-server
git -C cibles/http-server checkout --detach af0ac3e4b9bd5fff55337aee32bf37f6116c7b4f

node tools/mesure-tokens.mjs cibles/json-server                 # analyse avec skill
node tools/mesure-tokens.mjs cibles/json-server --sans-skill    # analyse sans skill
node tools/rentabilite.mjs --charge "DELETE /posts/1 (base grande)"
```

Les commandes de vérification et de mesure des patchs sont dans chaque fiche `resultats/<projet>/patches/README.md`.
