// curl-moi ça : décide si on répond en texte (terminal) ou en HTML (navigateur).
// Ordre (kit « Donnez-lui un terminal ») : ?format, User-Agent d'outil en ligne de commande,
// navigation de navigateur, Accept: text/html, navigateur qui charge autre chose, puis texte.
// Ne sert qu'aux routes de pages : les fichiers statiques et les API ne passent pas par ici.
// Forcer : ?format=texte ou ?format=html. Sans couleurs : ?nocolor.
const TERMINAUX = /^(curl|wget|httpie|xh|libcurl|libwww-perl|python-requests|python-urllib|powershell|lynx|w3m|links|aria2|go-http-client)\b/i;

export function isTerminal(c) {
  const f = c.req.query('format');
  if (f === 'texte' || f === 'text' || f === 'txt') return true;
  if (f === 'html') return false;
  const ua = c.req.header('user-agent') ?? '';
  if (TERMINAUX.test(ua) || /powershell/i.test(ua)) return true;
  if (c.req.header('sec-fetch-mode') === 'navigate') return false;
  if (/text\/html/i.test(c.req.header('accept') ?? '')) return false;
  if (/^mozilla\//i.test(ua)) return false;
  return true;
}

/** false si l'adresse demande une sortie sans codes ANSI (?nocolor ou ?plain). */
export const avecCouleurs = (c) => c.req.query('nocolor') === undefined && c.req.query('plain') === undefined;
