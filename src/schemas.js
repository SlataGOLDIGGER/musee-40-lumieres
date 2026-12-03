// Source de vérité unique des formats. Utilisé au démarrage (data/*.json),
// par le formulaire de l'expo éphémère ET par le tool MCP proposer_souvenir.
import { z } from 'zod';

z.config(z.locales.fr()); // messages d'erreur en français (formulaire et MCP)

const id = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'minuscules et tirets');

export const Oeuvre = z.object({
  id,
  titre: z.string().min(1).max(120),
  annee: z.number().int().min(2006).max(2046),
  epoque: z.enum(['reel', 'futur']),
  salle: id,
  type: z.enum(['invention', 'decouverte', 'aventure', 'hasard']),
  tags: z.array(z.string()).default([]),
  resume: z.string().min(1).max(160),
  recit: z.string().min(1),
  auteurs: z.array(z.string()).default([]),
  motsCles: z.array(z.string()).default([]),
  image: z.string().optional(),
  credit: z.string().optional(),
  alt: z.string().optional(),
  sources: z.array(z.string().url()).default([])
}).superRefine((o, ctx) => {
  if (o.epoque === 'reel' && (o.annee > 2026 || o.sources.length === 0))
    ctx.addIssue({ code: 'custom', message: `${o.id} : une œuvre réelle date de 2006-2026 et a au moins une source` });
  if (o.epoque === 'futur' && o.annee < 2027)
    ctx.addIssue({ code: 'custom', message: `${o.id} : une œuvre du futur date de 2027-2046` });
  if (o.image && !o.alt)
    ctx.addIssue({ code: 'custom', message: `${o.id} : alt obligatoire quand il y a une image` });
});

export const Salle = z.object({
  id,
  nom: z.string(),
  description: z.string(),
  ordre: z.number().int(),
  // Position sur le plan vu de dessus (en cases de la grille 12 x 8).
  plan: z.object({ x: z.number(), y: z.number(), l: z.number(), h: z.number() }).optional()
});

export const Parcours = z.object({
  id,
  nom: z.string(),
  description: z.string().default(''),
  duree: z.number().int().positive(),
  oeuvres: z.array(id).min(1)
});

// Ce que le visiteur (ou le MCP) envoie.
export const SouvenirInput = z.object({
  titre: z.string().trim().min(3).max(80),
  annee: z.coerce.number().int().min(2027).max(2046),
  texte: z.string().trim().min(10).max(500),
  pseudo: z.string().trim().max(40).optional().or(z.literal('').transform(() => undefined))
});

// Lumières allumées par les visiteurs (curl ou web) : { "<id d'œuvre>": nombre }.
export const Lumieres = z.record(id, z.number().int().min(0));

export const Souvenir = SouvenirInput.extend({
  id: z.string(),
  statut: z.enum(['en_attente', 'publie']),
  cree_le: z.string()
});
