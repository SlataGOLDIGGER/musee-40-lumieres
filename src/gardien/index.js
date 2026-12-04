// To IA or not to BE (Maïmouna) : le Gardien de la salle du futur démasque les IA parmi les visiteurs.
// SANS ÉTAT côté serveur : le navigateur renvoie toute la partie (8 réponses max) à chaque appel.
// IA : Groq si GROQ_API_KEY est défini (offre gratuite), sinon Claude si ANTHROPIC_API_KEY l'est.
// Sans clé (ou si l'IA ne répond pas), l'API renvoie une erreur et le navigateur continue en
// « mode secours » : questions prévues, mesures de frappe et verdict calculé dans la page.
// La version terminal (curl, dans src/server.js) appelle repondre() avec l'ancien format
// { role: 'user' | 'assistant', content } et lit le champ « texte » : ce format reste accepté.
import { z } from 'zod';
import { MAX_REPONSES, lirePartie, construireMessages, normaliserReponse } from './enquete.js';

const n = z.number().min(0).max(1e6);
const Mesures = z.object({
  longueur: n, mots: n, tape: n, collages: n, caracteresColles: n, partCollee: n, effacements: n,
  sortiesOnglet: n, secondesHorsOnglet: n, delaiPremiereTouche: n, dureeSaisie: n, vitesse: n.nullable(),
  indicesTexte: z.array(z.string().max(80)).max(6)
}).partial();

export const Requete = z.object({
  historique: z.array(z.object({
    role: z.enum(['detective', 'visiteur']),
    texte: z.string().max(1500),
    mesures: Mesures.optional()
  })).min(2).max(2 * MAX_REPONSES + 2),
  heureLocale: z.string().max(80).optional()
});

function choisirIA() {
  if (process.env.GROQ_API_KEY) {
    return {
      nom: 'Groq', cle: process.env.GROQ_API_KEY,
      url: (process.env.GROQ_API_URL || 'https://api.groq.com/openai/v1').replace(/\/+$/, ''),
      modele: process.env.GROQ_MODEL || 'openai/gpt-oss-120b'
    };
  }
  if (process.env.ANTHROPIC_API_KEY) {
    return {
      nom: 'Claude', cle: process.env.ANTHROPIC_API_KEY,
      url: process.env.ANTHROPIC_API_URL || 'https://api.anthropic.com/v1/messages',
      modele: process.env.GARDIEN_MODEL || 'claude-haiku-5-5'
    };
  }
  return null;
}

// API compatible OpenAI (Groq) : réponse forcée en JSON.
async function demanderAGroq(ia, messages) {
  const demande = { model: ia.modele, messages, temperature: 0.8, max_tokens: 1000, response_format: { type: 'json_object' } };
  if (/gpt-oss/i.test(ia.modele)) Object.assign(demande, { reasoning_effort: 'low', include_reasoning: false });
  const appeler = () => fetch(`${ia.url}/chat/completions`, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json', authorization: `Bearer ${ia.cle}` },
    body: JSON.stringify(demande)
  });
  let r = await appeler();
  if (r.status === 429) { // offre gratuite : trop de demandes d'un coup, on patiente et on réessaie une fois
    const secondes = Math.min(6, Math.max(1, Number(r.headers.get('retry-after')) || 2));
    await new Promise((ok) => setTimeout(ok, secondes * 1000));
    r = await appeler();
  }
  if (!r.ok) throw new Error(`${ia.nom} : ${r.status} ${(await r.text()).slice(0, 200)}`);
  const contenu = (await r.json())?.choices?.[0]?.message?.content ?? '';
  return Array.isArray(contenu) ? contenu.map((m) => m?.text ?? '').join('') : contenu;
}

// API Claude (Anthropic) : le message système est passé à part.
async function demanderAClaude(ia, messages) {
  const r = await fetch(ia.url, {
    method: 'POST', signal: AbortSignal.timeout(20000),
    headers: { 'content-type': 'application/json', 'x-api-key': ia.cle, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({
      model: ia.modele, max_tokens: 700, temperature: 0.8,
      system: messages[0].content, messages: messages.slice(1)
    })
  });
  if (!r.ok) throw new Error(`${ia.nom} : ${r.status} ${(await r.text()).slice(0, 200)}`);
  return (await r.json()).content?.map((c) => c.text ?? '').join('') ?? '';
}

async function demander(ia, partie) {
  try {
    const messages = construireMessages(partie);
    const texte = ia.nom === 'Claude' ? await demanderAClaude(ia, messages) : await demanderAGroq(ia, messages);
    return normaliserReponse(texte, partie);
  } catch (e) {
    console.error(`Gardien : ${e.message}`); // visible dans journalctl -u musee
    throw e;
  }
}

// Version terminal : une seule réplique à la fois, toujours après la même première question.
const OUVERTURE_TERMINAL = 'Halte ! Personne n’entre dans la salle du futur sans passer par moi. Je suis le Gardien, et je vous soupçonne d’être une IA déguisée en visiteur. Première question : décrivez-moi ce qu’il y a juste à gauche de votre écran.';
const RELANCES_TERMINAL = [
  'Une réponse envoyée en ligne de commande… Un humain qui tape curl en pleine nuit, ou un script ? Répondez en trois mots : qu’est-ce qui vous énerve le plus ?',
  'Noté. Un terminal ne transpire pas, un humain si. Faites exprès une faute d’orthographe dans votre prochaine réponse.',
  'Hmm. Rien d’anormal. C’est justement ça qui est anormal. Pizza à l’ananas : oui ou non, sans nuance ?'
];

async function repondreAuTerminal(ancien) {
  if (!ancien.some((m) => m.role === 'user')) return { texte: OUVERTURE_TERMINAL, fini: false };
  const historique = [{ role: 'detective', texte: OUVERTURE_TERMINAL }];
  for (const m of ancien) historique.push({ role: m.role === 'assistant' ? 'detective' : 'visiteur', texte: String(m.content ?? '') });
  const partie = lirePartie({ historique });
  const ia = choisirIA();
  if (partie.erreur || !ia) return { texte: RELANCES_TERMINAL[Math.floor(Math.random() * RELANCES_TERMINAL.length)], fini: false };
  const reponse = await demander(ia, partie);
  return { ...reponse, texte: reponse.message, fini: reponse.fin };
}

export async function repondre(donnees) {
  const historique = Array.isArray(donnees?.historique) ? donnees.historique : [];
  if (!historique.length || historique.some((m) => m && 'content' in m)) return repondreAuTerminal(historique);
  const partie = lirePartie(donnees);
  if (partie.erreur) throw new Error(partie.erreur);
  const ia = choisirIA();
  if (!ia) throw new Error('aucune clé d’IA configurée');
  return demander(ia, partie);
}
