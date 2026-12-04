// Accès à /mcp : contrôle Host/Origin, limite par IP, puis identification du client IA.
// - Jeton dans « Authorization: Bearer <jeton> », ou dans ?cle=<jeton> (claude.ai, ChatGPT).
// - Sans jeton : visiteur anonyme en lecture seule (il ne voit même pas les tools d'écriture).
// - Jeton comparé en temps constant, échecs limités par IP (anti force brute).
import { createHash, timingSafeEqual } from 'node:crypto';
import { config } from '../config.js';
import { autoriser } from './limites.js';

export const ipDe = (c) => c.req.header('x-forwarded-for')?.split(',')[0].trim() || 'local';
const empreinte = (s) => createHash('sha256').update(s).digest();
const hoteDe = (valeur) => { try { return new URL(valeur.includes('://') ? valeur : `http://${valeur}`).hostname; } catch { return ''; } };

function trouverPrincipal(jeton) {
  const recu = empreinte(jeton);
  let trouve;
  // On parcourt tous les jetons sans s'arrêter, pour ne rien laisser deviner par le temps de réponse.
  for (const [connu, principal] of config.jetons) if (timingSafeEqual(recu, empreinte(connu))) trouve = principal;
  return trouve;
}

function refuser(c, statut, message) {
  if (statut === 401) c.header('WWW-Authenticate', 'Bearer realm="mcp"');
  const code = { 401: 'invalid_token', 403: 'forbidden', 429: 'too_many_requests' }[statut];
  return c.json({ error: code, error_description: message }, statut);
}

/** Bloque le DNS rebinding (Host inconnu) et les pages web d'autres sites (Origin inconnue). */
export async function verifierOrigine(c, next) {
  if (!config.hotes.has(hoteDe(c.req.header('host') ?? ''))) return refuser(c, 403, 'Hôte non autorisé.');
  const origine = c.req.header('origin');
  if (origine && !config.origines.has(origine) && !config.hotes.has(hoteDe(origine))) return refuser(c, 403, 'Origine non autorisée.');
  await next();
}

/** Remplit c.get('principal') : { nom, portees, cleLimite }. */
export async function authentifier(c, next) {
  const ip = ipDe(c);
  const global = autoriser(`ip:${ip}`, 300, 60_000);
  if (!global.ok) return refuser(c, 429, `Trop de requêtes. Réessayez dans ${global.reessayerDansS} s.`);

  const entete = c.req.header('authorization') ?? '';
  const jeton = entete.toLowerCase().startsWith('bearer ') ? entete.slice(7).trim() : c.req.query('cle');
  if (!jeton) {
    c.set('principal', { nom: 'visiteur-anonyme', portees: ['lecture'], cleLimite: `anonyme:${ip}` });
    return next();
  }
  const principal = trouverPrincipal(jeton);
  if (!principal) {
    const echecs = autoriser(`echec-auth:${ip}`, 20, 60_000);
    if (!echecs.ok) return refuser(c, 429, `Trop d'échecs d'authentification. Réessayez dans ${echecs.reessayerDansS} s.`);
    return refuser(c, 401, 'Jeton inconnu ou révoqué. Sans jeton, le musée reste ouvert en lecture.');
  }
  c.set('principal', { ...principal, cleLimite: `client:${principal.nom}` });
  await next();
}
