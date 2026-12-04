// Limitation de débit en mémoire (fenêtre glissante). Suffisant pour une seule instance.
const appels = new Map();

/** Autorise au plus `max` appels pour `cle` sur `fenetreMs`. Renvoie { ok: true } ou { ok: false, reessayerDansS }. */
export function autoriser(cle, max, fenetreMs) {
  const maintenant = Date.now();
  const recents = (appels.get(cle) ?? []).filter((t) => maintenant - t < fenetreMs);
  if (recents.length >= max) {
    appels.set(cle, recents);
    return { ok: false, reessayerDansS: Math.max(1, Math.ceil((fenetreMs - (maintenant - recents[0])) / 1000)) };
  }
  recents.push(maintenant);
  appels.set(cle, recents);
  return { ok: true };
}

// Nettoyage des compteurs inactifs depuis plus d'une heure.
setInterval(() => {
  const limite = Date.now() - 3_600_000;
  for (const [cle, liste] of appels) if ((liste.at(-1) ?? 0) < limite) appels.delete(cle);
}, 60_000).unref();
