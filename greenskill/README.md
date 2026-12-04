# GreenSkill : éléments de restitution

Ce dossier accompagne le skill Claude `greenskill-analyser` du défi GreenSkill (Nuit de l'Info 2026). Il n'est ni importé ni exécuté par le serveur du musée.

- **Le skill** est dans [`../.claude/skills/greenskill-analyser/`](../.claude/skills/greenskill-analyser/SKILL.md). Dans Claude Code, à la racine du dépôt : `/greenskill-analyser <dossier ou fichier>`, ou « réduis la consommation de <code> ».
- **La restitution** est dans [`docs/restitution.md`](docs/restitution.md) : détection sur json-server et http-server, gains mesurés, coût en tokens contre gain, et application au code du musée ([rapport](docs/resultats/musee/rapport.md)).

| Chemin | Contenu |
|---|---|
| `docs/restitution.md` | Synthèse pour le jury |
| `docs/resultats/` | Mesures de tokens (`tokens.csv`, `tokens/`), gains (`gains.csv`), comparaisons avec et sans skill, verdicts de Codex, patchs et mesures par projet |
| `bench/` | Corpus de code piégé et réponses attendues (à ne lire qu'après une analyse) |
| `tools/mesure-tokens.mjs` | Coût en tokens d'une analyse, avec ou sans skill, à l'aveugle |
| `tools/verifier-correction.mjs` | Vérification d'un patch : tests et caractérisation avant/après |
| `tools/bench/mesure.mjs` | Harnais de mesure avant/après (temps, mémoire, octets) |
| `tools/gains-csv.mjs`, `tools/rentabilite.mjs` | Gains mesurés et seuil de rentabilité de l'analyse |

Les outils se lancent depuis ce dossier (`cd greenskill`). Les copies des projets analysés vont dans `cibles/`, qui n'est pas versionné.
