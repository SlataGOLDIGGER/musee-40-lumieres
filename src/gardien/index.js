// To IA or not to BE (membre 3) : le Gardien du musée démasque les IA parmi les visiteurs.
// SANS ÉTAT côté serveur : le navigateur renvoie l'historique complet (8 échanges max) à chaque appel.
// Sans ANTHROPIC_API_KEY, le Gardien tourne en mode scripté (utile en local et en secours).
import { z } from 'zod';

const MAX_ECHANGES = 8;
export const Requete = z.object({
  historique: z.array(z.object({ role: z.enum(['user', 'assistant']), content: z.string().max(600) })).max(MAX_ECHANGES * 2)
});

const SYSTEME = `Tu es le Gardien du Musée des 40 Lumières. Avant d'ouvrir la salle du futur, tu vérifies
que le visiteur est humain. Ton : soupçonneux, taquin, toujours respectueux. Pose une question à la fois,
courte. Après 5 à 8 réponses, conclus par une ligne « VERDICT : HUMAIN », « VERDICT : IA » ou
« VERDICT : INDÉCIS », suivie d'une justification de deux phrases qui reconnaît tes incertitudes.`;

const SCRIPT = [
  'Halte, visiteur. Avant d’entrer : quel est le dernier objet que vous avez perdu, et où l’avez-vous retrouvé ?',
  'Hmm. Décrivez-moi l’odeur d’une salle de classe un lundi matin.',
  'Combien de doigts ai-je derrière mon dos ? Réfléchissez bien.',
  'Racontez-moi une erreur dont vous êtes secrètement fier.',
  'Dernière question : qu’avez-vous mangé à 2 h du matin cette nuit ?'
];

export async function repondre({ historique }) {
  const reponsesVisiteur = historique.filter((m) => m.role === 'user').length;
  const cle = process.env.ANTHROPIC_API_KEY;
  if (!cle) {
    if (reponsesVisiteur < SCRIPT.length) return { texte: SCRIPT[reponsesVisiteur], fini: false };
    return { texte: 'VERDICT : INDÉCIS. Mode hors ligne : je n’ai pas mon cerveau ce soir, je vous laisse passer… pour cette fois.', fini: true };
  }
  const ctrl = AbortSignal.timeout(15000);
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST', signal: ctrl,
    headers: { 'content-type': 'application/json', 'x-api-key': cle, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: process.env.GARDIEN_MODEL || 'claude-haiku-5-5', max_tokens: 300, system: SYSTEME,
      messages: historique.length ? historique : [{ role: 'user', content: '(Le visiteur arrive devant la porte.)' }]
    })
  });
  if (!r.ok) throw new Error(`API Claude : ${r.status}`);
  const texte = (await r.json()).content?.map((c) => c.text ?? '').join('') ?? '';
  return { texte, fini: /VERDICT\s*:/i.test(texte) || reponsesVisiteur >= MAX_ECHANGES };
}
