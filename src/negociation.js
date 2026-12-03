// curl-moi ça : décide si on répond en texte (terminal) ou en HTML (navigateur).
// Forcer : ?format=texte ou ?format=html.
const TERMINAUX = /^(curl|wget|httpie|libwww-perl|python-requests|python-urllib|powershell|lynx|w3m|links|aria2|go-http-client)/i;

export function isTerminal(c) {
  const f = c.req.query('format');
  if (f === 'texte' || f === 'text') return true;
  if (f === 'html') return false;
  const ua = c.req.header('user-agent') ?? '';
  if (TERMINAUX.test(ua)) return true;
  const accept = c.req.header('accept') ?? '';
  return accept !== '' && !accept.includes('text/html') && !accept.includes('*/*');
}
