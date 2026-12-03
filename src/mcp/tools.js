// IA qu'à demander (membre 2) : définitions des tools MCP, branchées sur data.js.
// Chaque tool = { name, description, inputSchema (forme zod), handler }.
// À faire par le membre 2 : brancher ces tools sur un McpServer (@modelcontextprotocol/sdk)
// avec le transport Streamable HTTP sur la route /mcp (voir src/server.js), écrire le README MCP.
import { z } from 'zod';
import * as data from '../data.js';

const json = (v) => ({ content: [{ type: 'text', text: JSON.stringify(v, null, 2) }] });
const court = (o) => ({ id: o.id, titre: o.titre, annee: o.annee, salle: o.salle, type: o.type, resume: o.resume, url: `/oeuvres/${o.id}` });

export const tools = [
  {
    name: 'lister_salles',
    description: 'Liste les salles du Musée des 40 Lumières avec leur description et leur nombre d’œuvres.',
    inputSchema: {},
    handler: async () => json(data.listSalles().map(({ plan, ...s }) => s))
  },
  {
    name: 'chercher_oeuvres',
    description: 'Cherche des œuvres (réussites de l’Humanité 2006-2046) par texte libre, salle, époque (reel ou futur), type, tag ou période.',
    inputSchema: {
      q: z.string().optional().describe('Mots à chercher dans le titre, le résumé, les mots-clés et les auteurs'),
      salle: z.string().optional(), epoque: z.enum(['reel', 'futur']).optional(),
      type: z.enum(['invention', 'decouverte', 'aventure', 'hasard']).optional(), tag: z.string().optional(),
      de: z.number().int().optional(), a: z.number().int().optional()
    },
    handler: async (args) => json(data.searchOeuvres(args).map(court))
  },
  {
    name: 'consulter_oeuvre',
    description: 'Renvoie la notice complète d’une œuvre à partir de son identifiant (ex. crispr-2012).',
    inputSchema: { id: z.string() },
    handler: async ({ id }) => {
      const o = data.getOeuvre(id);
      return o ? json(o) : { isError: true, content: [{ type: 'text', text: `Aucune œuvre « ${id} ».` }] };
    }
  },
  {
    name: 'proposer_souvenir',
    description: 'AGIT : dépose un souvenir de 2046 dans l’expo éphémère. Il reste en attente de relecture avant publication.',
    inputSchema: {
      titre: z.string().max(80), annee: z.number().int().min(2027).max(2046),
      texte: z.string().max(500), pseudo: z.string().max(40).optional()
    },
    handler: async (args) => {
      try { return json(data.addSouvenir(args)); }
      catch (e) { return { isError: true, content: [{ type: 'text', text: e.message }] }; }
    }
  }
];
