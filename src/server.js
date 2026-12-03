// Point d'entrée : routes, négociation HTML / texte, en-têtes de cache.
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { statSync } from 'node:fs';
import { serveStatic } from '@hono/node-server/serve-static';
import { stream } from 'hono/streaming';
import { trimTrailingSlash } from 'hono/trailing-slash';
import { z } from 'zod';
import * as pages from './pages.js';
import { addSouvenir, allumerLumiere } from './data.js';
import { isTerminal, avecCouleurs } from './negociation.js';
import { renderHtml } from './render/html.js';
import { renderText, animationLive, imageFinaleLive } from './render/text.js';
import { strip, RESET } from './render/term.js';
import { repondre, Requete } from './gardien/index.js';
import { tools } from './mcp/tools.js';

const app = new Hono();
app.use(trimTrailingSlash()); // /frise/ → /frise (GET seulement, après un 404)

// curl-moi ça : en-têtes de la version terminal (jamais en cache : l'état change à chaque lumière).
const EN_TETES_TEXTE = { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' };
// Adresse publique, pour écrire des commandes copiables (https derrière Caddy).
function base(c) {
  const u = new URL(c.req.url);
  const proto = c.req.header('x-forwarded-proto') ?? u.protocol.replace(':', '');
  return `${proto}://${u.host}`;
}
const texte = (c, corps, statut = 200) => c.body(avecCouleurs(c) ? corps : strip(corps), statut, EN_TETES_TEXTE);

// Rend un objet page dans le bon format selon le client.
function rendre(c, page) {
  c.header('Vary', 'User-Agent, Accept');
  const statut = page.statut ?? 200;
  if (isTerminal(c)) return texte(c, renderText(page, { base: base(c) }), statut);
  c.header('Cache-Control', 'no-cache'); // les compteurs de lumières doivent être à jour au rechargement
  return c.html(renderHtml(page), statut);
}
const ou404 = (c, page) => rendre(c, page ?? pages.pageIntrouvable(c.req.path));

app.get('/', (c) => rendre(c, pages.pageAccueil()));
app.get('/visite', (c) => rendre(c, pages.pageVisite()));
app.get('/frise', (c) => rendre(c, pages.pageFrise()));
app.get('/salles/:id', (c) => ou404(c, pages.pageSalle(c.req.param('id'))));
app.get('/oeuvres/:id', (c) => ou404(c, pages.pageOeuvre(c.req.param('id'))));
app.get('/parcours', (c) => rendre(c, pages.pageListeParcours()));
app.get('/parcours/:id', (c) => ou404(c, pages.pageParcours(c.req.param('id'))));
app.get('/expo', (c) => rendre(c, pages.pageExpo()));
app.get('/lumieres', (c) => rendre(c, pages.pageLumieres()));
app.get('/aide', (c) => rendre(c, pages.pageAide()));

// Limite de requêtes très simple par IP (fenêtre d'une minute), partagée par les routes qui écrivent ou coûtent.
const compteurs = new Map();
setInterval(() => compteurs.clear(), 60_000).unref();
const limite = (max) => async (c, next) => {
  const ip = c.req.header('x-forwarded-for')?.split(',')[0].trim() ?? 'local';
  const n = (compteurs.get(ip) ?? 0) + 1;
  compteurs.set(ip, n);
  if (n > max) return c.text('Doucement, visiteur : réessayez dans une minute.', 429);
  await next();
};

app.post('/expo', limite(10), async (c) => {
  const valeurs = await c.req.parseBody();
  try {
    const envoye = addSouvenir(valeurs);
    return rendre(c, pages.pageExpo({ envoye }));
  } catch (e) {
    const erreurs = e instanceof z.ZodError ? e.issues.map((i) => `${i.path.join('.')} : ${i.message}`) : [e.message];
    return rendre(c, pages.pageExpo({ erreurs, valeurs }));
  }
});

// Lumières : POST sur la page de l'œuvre (curl -d "lumiere=oui" ou bouton du site), même stockage pour les deux.
app.post('/oeuvres/:id', limite(20), async (c) => {
  const id = c.req.param('id');
  const valeurs = await c.req.parseBody().catch(() => ({}));
  if (valeurs.lumiere !== 'oui') {
    return ou404(c, pages.pageOeuvre(id, { erreur: 'Seule la valeur « lumiere=oui » allume une lumière.' }));
  }
  const allumee = allumerLumiere(id);
  return ou404(c, allumee && pages.pageOeuvre(id, { allumee }));
});

// Gardien (membre 3) : l'interface /gardien est une page statique, l'API est sans état.
// Au terminal : une réplique du Gardien, et curl --data-urlencode "reponse=..." pour lui répondre.
const gardienStatique = serveStatic({ path: './public/gardien.html' });
const delai = (ms) => new Promise((r) => setTimeout(r, ms, null));
const REPLIQUE_SECOURS = 'Le Gardien s’est assoupi sur sa chaise. Revenez dans un instant.';
async function repliqueGardien(historique, ms) {
  try { return (await Promise.race([repondre({ historique }), delai(ms)]))?.texte || REPLIQUE_SECOURS; }
  catch { return REPLIQUE_SECOURS; }
}
app.get('/gardien', async (c, next) => {
  if (!isTerminal(c)) return gardienStatique(c, next);
  return rendre(c, pages.pageGardien({ replique: await repliqueGardien([], 5000) }));
});
app.post('/gardien', limite(30), async (c) => {
  if (!isTerminal(c)) return c.redirect('/gardien', 303);
  const valeurs = await c.req.parseBody().catch(() => ({}));
  const reponse = String(valeurs.reponse ?? '').replace(/[\u0000-\u001f\u007f-\u009f]+/g, ' ').trim().slice(0, 600);
  if (!reponse) {
    return rendre(c, pages.pageGardien({ replique: await repliqueGardien([], 5000), erreur: 'Écrivez votre réponse dans le champ reponse.' }));
  }
  return rendre(c, pages.pageGardien({ reponse, replique: await repliqueGardien([{ role: 'user', content: reponse }], 7000) }));
});
app.post('/api/gardien', limite(30), async (c) => {
  const r = Requete.safeParse(await c.req.json().catch(() => null));
  if (!r.success) return c.json({ erreur: 'historique invalide' }, 400);
  try { return c.json(await repondre(r.data)); }
  catch (e) { return c.json({ erreur: 'Le Gardien s’est assoupi, réessayez.', detail: e.message }, 503); }
});

// MCP (membre 2) : en attendant le transport Streamable HTTP, on expose la liste des tools.
app.all('/mcp', (c) => c.json({ etat: 'à brancher (membre 2)', tools: tools.map((t) => ({ name: t.name, description: t.description })) }, 501));

// Coulisses (membre 4) : mémoire en direct pour Prends tes ailes !
function mesures() {
  const m = process.memoryUsage();
  const mo = (n) => Math.round((n / 1048576) * 10) / 10;
  return { rssMo: mo(m.rss), heapUtiliseMo: mo(m.heapUsed), heapTotalMo: mo(m.heapTotal), externeMo: mo(m.external), uptimeS: Math.round(process.uptime()) };
}
app.get('/coulisses.json', (c) => c.json(mesures()));
const coulissesStatique = serveStatic({ path: './public/coulisses.html' });
// Ce que le navigateur charge en plus de l'accueil HTML (lu une fois au démarrage).
const POIDS_STATIQUES = ['style.css', 'a11y.js', 'plan.js'].reduce((n, f) => n + statSync(new URL(`../public/${f}`, import.meta.url)).size, 0);
app.get('/coulisses', (c, next) => {
  if (!isTerminal(c)) return coulissesStatique(c, next);
  const accueil = pages.pageAccueil();
  const poids = { texte: Buffer.byteLength(renderText(accueil, { base: base(c) })), html: Buffer.byteLength(renderHtml(accueil)) + POIDS_STATIQUES };
  return rendre(c, pages.pageCoulisses(mesures(), poids));
});

// curl-moi ça : animation (environ 5 s), images envoyées une à une, seules les lignes qui changent. Le navigateur va sur la frise.
app.get('/live', (c) => {
  if (!isTerminal(c)) return c.redirect('/frise');
  const donnees = pages.donneesLive();
  if (!avecCouleurs(c)) return texte(c, imageFinaleLive(donnees, { base: base(c) }));
  const images = animationLive(donnees, { base: base(c) });
  c.header('Vary', 'User-Agent, Accept');
  for (const [k, v] of Object.entries(EN_TETES_TEXTE)) c.header(k, v);
  c.header('X-Accel-Buffering', 'no');
  return stream(c, async (s) => {
    for (const { morceau, ms } of images) {
      if (s.aborted) return; // curl coupé (Ctrl+C, --max-time) : on n'envoie plus rien
      await s.write(morceau);
      if (ms) await s.sleep(ms);
    }
    await s.write(RESET);
  });
});

app.get('/sante', (c) => c.text('ok')); // pour l'hébergeur et le ping anti-veille

app.use('/*', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=600') }));
app.notFound((c) => rendre(c, pages.pageIntrouvable(c.req.path)));
app.onError((e, c) => { console.error(e); return rendre(c, pages.pageErreur()); }); // jamais de page d'erreur HTML pour curl

const port = Number(process.env.PORT) || 3000;
serve({ fetch: app.fetch, port }, () => console.log(`${pages.NOM_MUSEE} ouvert sur http://localhost:${port}`));
