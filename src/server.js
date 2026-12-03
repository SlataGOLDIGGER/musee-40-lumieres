// Point d'entrée : routes, négociation HTML / texte, en-têtes de cache.
import { Hono } from 'hono';
import { serve } from '@hono/node-server';
import { serveStatic } from '@hono/node-server/serve-static';
import { z } from 'zod';
import * as pages from './pages.js';
import { addSouvenir } from './data.js';
import { isTerminal } from './negociation.js';
import { renderHtml } from './render/html.js';
import { renderText } from './render/text.js';
import { repondre, Requete } from './gardien/index.js';
import { tools } from './mcp/tools.js';

const app = new Hono();

// Rend un objet page dans le bon format selon le client.
function rendre(c, page) {
  c.header('Vary', 'User-Agent, Accept');
  c.header('Cache-Control', 'public, max-age=60');
  const statut = page.statut ?? 200;
  if (isTerminal(c)) {
    const u = new URL(c.req.url);
    const proto = c.req.header('x-forwarded-proto') ?? u.protocol.replace(':', ''); // derrière Caddy
    return c.text(renderText(page, `${proto}://${u.host}`), statut);
  }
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

// Gardien (membre 3) : l'interface /gardien est une page statique, l'API est sans état.
app.get('/gardien', serveStatic({ path: './public/gardien.html' }));
app.post('/api/gardien', limite(30), async (c) => {
  const r = Requete.safeParse(await c.req.json().catch(() => null));
  if (!r.success) return c.json({ erreur: 'historique invalide' }, 400);
  try { return c.json(await repondre(r.data)); }
  catch (e) { return c.json({ erreur: 'Le Gardien s’est assoupi, réessayez.', detail: e.message }, 503); }
});

// MCP (membre 2) : en attendant le transport Streamable HTTP, on expose la liste des tools.
app.all('/mcp', (c) => c.json({ etat: 'à brancher (membre 2)', tools: tools.map((t) => ({ name: t.name, description: t.description })) }, 501));

// Coulisses (membre 4) : mémoire en direct pour Prends tes ailes !
app.get('/coulisses.json', (c) => {
  const m = process.memoryUsage();
  const mo = (n) => Math.round((n / 1048576) * 10) / 10;
  return c.json({ rssMo: mo(m.rss), heapUtiliseMo: mo(m.heapUsed), heapTotalMo: mo(m.heapTotal), externeMo: mo(m.external), uptimeS: Math.round(process.uptime()) });
});
app.get('/coulisses', serveStatic({ path: './public/coulisses.html' }));

app.get('/sante', (c) => c.text('ok')); // pour l'hébergeur et le ping anti-veille

app.use('/*', serveStatic({ root: './public', onFound: (_p, c) => c.header('Cache-Control', 'public, max-age=600') }));
app.notFound((c) => rendre(c, pages.pageIntrouvable(c.req.path)));

const port = Number(process.env.PORT) || 3000;
serve({ fetch: app.fetch, port }, () => console.log(`${pages.NOM_MUSEE} ouvert sur http://localhost:${port}`));
