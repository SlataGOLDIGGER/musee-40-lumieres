// npm run check : valide data/*.json (importer data.js suffit, il lève une erreur claire si un fichier est invalide).
import { listSalles, getFrise, listParcours } from './data.js';
console.log(`OK : ${listSalles().length} salles, ${getFrise().reduce((n, g) => n + g.oeuvres.length, 0)} œuvres, ${listParcours().length} parcours.`);
