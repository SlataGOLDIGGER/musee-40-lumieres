// Réglages du serveur MCP, lus une fois au démarrage depuis l'environnement
// (/etc/musee.env sur le VPS, .env en local : jamais dans le dépôt, voir .env.example).
const env = process.env;
const liste = (v) => (v ?? '').split(',').map((s) => s.trim()).filter(Boolean);

/** MCP_TOKENS="jeton:nom:lecture,ecriture;jeton2:nom2:lecture" → Map(jeton → { nom, portees }). */
function lireJetons(brut = '') {
  const jetons = new Map();
  for (const entree of brut.split(';').map((s) => s.trim()).filter(Boolean)) {
    const [jeton = '', nom = '', portees = 'lecture'] = entree.split(':').map((s) => s.trim());
    if (jeton.length < 16 || !/^[\w.-]{1,40}$/.test(nom)) {
      console.error('MCP_TOKENS : entrée ignorée (jeton de 16 caractères au moins, puis un nom en lettres, chiffres, _ . -).');
      continue;
    }
    jetons.set(jeton, { nom, portees: liste(portees).filter((p) => p === 'lecture' || p === 'ecriture') });
  }
  return jetons;
}

const publicUrl = env.PUBLIC_URL ? new URL(env.PUBLIC_URL) : null;

export const config = {
  jetons: lireJetons(env.MCP_TOKENS),
  // Code tapé par l'humain sur /confirmer. Sans code, la modération par l'IA est désactivée.
  CODE_ADMIN: (env.CODE_ADMIN ?? '').trim(),
  // Origine publique du site (https://…) : liens de confirmation et hôte autorisé sur /mcp.
  PUBLIC_URL: publicUrl?.origin ?? '',
  hotes: new Set(['localhost', '127.0.0.1', '[::1]', ...(publicUrl ? [publicUrl.hostname] : []), ...liste(env.HOTES_AUTORISES)]),
  origines: new Set(liste(env.ORIGINES_AUTORISEES)),
  LIMITE_REQUETES_PAR_MINUTE: 60,
  LIMITE_ACTIONS_PAR_HEURE: 20
};

if (!config.PUBLIC_URL) console.error('MCP : PUBLIC_URL absent, /mcp n’accepte que localhost.');
if (!config.CODE_ADMIN) console.error('MCP : CODE_ADMIN absent, le tool moderer_souvenir est désactivé.');
