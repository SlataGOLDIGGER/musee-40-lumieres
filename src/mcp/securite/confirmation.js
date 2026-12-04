// Confirmation humaine de la modération (publier ou retirer un souvenir de l'expo).
// L'IA ne modère jamais seule : elle reçoit un lien, un humain l'ouvre, relit, tape le code admin et clique.
// Garanties : jeton aléatoire à usage unique, expiration 10 min, rien ne s'exécute sur un GET
// (un robot qui « ouvre » le lien ne fait rien), 5 codes faux au plus, page non intégrable (anti-clickjacking).
import { randomBytes, createHash, timingSafeEqual } from 'node:crypto';
import * as data from '../../data.js';
import { NOM_MUSEE } from '../../pages.js';
import { esc } from '../../render/html.js';
import { config } from '../config.js';
import { autoriser } from './limites.js';
import { journaliser } from './journal.js';
import { ipDe } from './auth.js';

const DUREE_MS = 10 * 60_000;
const actions = new Map();

/** Met en attente une décision de modération demandée par un client IA. */
export function creerAction({ demandeur, souvenir_id, decision, raison }) {
  const action = {
    id: `act_${randomBytes(6).toString('hex')}`, jeton: randomBytes(24).toString('base64url'),
    demandeur, souvenir_id, decision, raison,
    expireLe: Date.now() + DUREE_MS, statut: 'en_attente', essaisCode: 0, resultat: ''
  };
  actions.set(action.id, action);
  return action;
}

export const lienDeConfirmation = (a, base) => `${base}/confirmer/${a.id}?jeton=${a.jeton}`;

function rafraichir(a) {
  if (a.statut === 'en_attente' && Date.now() > a.expireLe) {
    a.statut = 'expiree';
    a.resultat = 'Le lien a expiré sans validation : rien n’a changé dans l’expo.';
  }
  return a;
}

/** Une action n'est visible que par le client IA qui l'a demandée. */
export function trouverAction(id, demandeur) {
  const a = actions.get(id);
  return a && a.demandeur === demandeur ? rafraichir(a) : undefined;
}

const egal = (a, b) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

function actionDepuis(id, jeton) {
  const a = actions.get(id);
  return a && jeton && egal(String(jeton), a.jeton) ? rafraichir(a) : undefined;
}

const journal = (a, resume, statut) => journaliser({ client: a.demandeur, tool: 'moderer_souvenir', resume: `${a.decision} ${a.souvenir_id} : ${resume}`, statut });

function executer(a) {
  a.statut = 'confirmee'; // réservé tout de suite : un double clic n'exécute pas l'action deux fois
  const s = a.decision === 'publier' ? data.publierSouvenir(a.souvenir_id) : data.retirerSouvenir(a.souvenir_id);
  if (!s) {
    a.statut = 'echec';
    a.resultat = `Le souvenir ${a.souvenir_id} n’existe plus.`;
    return journal(a, 'échec, souvenir introuvable', 'erreur');
  }
  a.resultat = a.decision === 'publier' ? `Souvenir ${a.souvenir_id} publié dans l’expo.` : `Souvenir ${a.souvenir_id} retiré de l’expo.`;
  journal(a, 'confirmé par un humain', 'ok');
}

// ---------- Page de confirmation ----------

function page(c, statut, titre, corps) {
  return c.html(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(titre)} · ${esc(NOM_MUSEE)}</title>
<style>body{font-family:system-ui,sans-serif;max-width:640px;margin:48px auto;padding:0 20px;color:#1a1a1a;line-height:1.5}
.carte{border:1px solid #ddd;border-radius:12px;padding:20px 24px}.souvenir{background:#f6f3ea;border-left:4px solid #c8a02a;border-radius:8px;padding:12px 16px;white-space:pre-wrap}
button{font-size:16px;padding:10px 18px;border-radius:8px;border:1px solid #888;cursor:pointer;margin:8px 8px 0 0}
.oui{background:#1f4d3a;color:#fff;border-color:#1f4d3a}.retirer{background:#b3261e;border-color:#b3261e}
input{font-size:16px;padding:8px;border-radius:6px;border:1px solid #888}.discret{color:#666;font-size:14px}</style></head>
<body><p class="discret">${esc(NOM_MUSEE)} · modération de l’expo éphémère</p><div class="carte"><h1>${esc(titre)}</h1>${corps}</div></body></html>`, statut, {
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'",
    'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex'
  });
}

const INVALIDE = '<p>Ce lien de confirmation est inconnu ou incorrect.</p>';
const dejaTraitee = (c, a) => page(c, 410, 'Action déjà traitée', `<p>${esc(a.resultat)}</p>`);

export function monterConfirmation(app) {
  app.get('/confirmer/:id', (c) => {
    const a = actionDepuis(c.req.param('id'), c.req.query('jeton'));
    if (!a) return page(c, 404, 'Lien invalide', INVALIDE);
    if (a.statut !== 'en_attente') return dejaTraitee(c, a);
    const s = data.getSouvenir(a.souvenir_id);
    if (!s) return page(c, 410, 'Souvenir introuvable', '<p>Ce souvenir a déjà quitté l’expo. Rien à faire.</p>');
    const verbe = a.decision === 'publier' ? 'publier' : 'retirer';
    return page(c, 200, 'Une IA demande votre accord',
      `<p>Le client IA <strong>${esc(a.demandeur)}</strong> propose de <strong>${verbe}</strong> ce souvenir de l’expo éphémère :</p>
<div class="souvenir"><strong>${esc(s.titre)}</strong> (${esc(s.annee)}), par ${esc(s.pseudo ?? 'anonyme')} · ${s.statut === 'publie' ? 'publié' : 'en relecture'}
${esc(s.texte)}</div>
<p>Raison donnée par l’IA : ${esc(a.raison)}</p>
<form method="post"><input type="hidden" name="jeton" value="${esc(a.jeton)}">
<p><label>Code administrateur du musée : <input name="code" type="password" autocomplete="off" required></label></p>
<button class="oui${verbe === 'retirer' ? ' retirer' : ''}" name="decision" value="confirmer">Confirmer : ${verbe}</button>
<button name="decision" value="refuser" formnovalidate>Refuser</button></form>
<p class="discret">Rien n’est fait tant que vous n’avez pas cliqué. Ce lien expire dans ${Math.max(1, Math.round((a.expireLe - Date.now()) / 60000))} min.</p>`);
  });

  app.post('/confirmer/:id', async (c) => {
    const limite = autoriser(`confirmation:${ipDe(c)}`, 10, 60_000);
    if (!limite.ok) return page(c, 429, 'Trop de tentatives', `<p>Réessayez dans ${limite.reessayerDansS} s.</p>`);
    if (Number(c.req.header('content-length') ?? 0) > 4096) return page(c, 413, 'Demande trop longue', INVALIDE);
    const corps = await c.req.parseBody().catch(() => ({}));
    const a = actionDepuis(c.req.param('id'), corps.jeton);
    if (!a) return page(c, 404, 'Lien invalide', INVALIDE);
    if (a.statut !== 'en_attente') return dejaTraitee(c, a);

    if (corps.decision !== 'confirmer') {
      a.statut = 'refusee';
      a.resultat = 'Un humain a dit non : rien n’a changé dans l’expo.';
      journal(a, 'refusé par un humain', 'refuse');
      return page(c, 200, 'Action refusée', '<p>Rien n’a été modifié. Vous pouvez fermer cette page.</p>');
    }
    if (!config.CODE_ADMIN || !egal(String(corps.code ?? ''), config.CODE_ADMIN)) {
      a.essaisCode += 1;
      if (a.essaisCode >= 5) { a.statut = 'refusee'; a.resultat = 'Bloquée après 5 codes administrateur erronés : rien n’a changé dans l’expo.'; }
      journal(a, 'code administrateur erroné', 'refuse');
      return page(c, 403, 'Code incorrect', `<p>Le code administrateur est incorrect.${a.statut === 'refusee' ? ' Action bloquée.' : ' Revenez en arrière pour réessayer.'}</p>`);
    }
    executer(a);
    const ok = a.statut === 'confirmee';
    return page(c, ok ? 200 : 410, ok ? 'Action effectuée' : 'Échec',
      `<p>${esc(a.resultat)}</p><p class="discret">Vous pouvez revenir à la conversation avec l’IA. <a href="/expo">Voir l’expo</a></p>`);
  });
}

// Nettoyage des actions expirées depuis plus d'une heure.
setInterval(() => {
  const limite = Date.now() - 3_600_000;
  for (const [id, a] of actions) if (a.expireLe < limite) actions.delete(id);
}, 60_000).unref();
