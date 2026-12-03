// term.js — boîte à outils « version terminal » : 80 colonnes, UTF-8, couleurs ANSI.
// Zéro dépendance : Node 18+, Deno, Bun, Cloudflare Workers, Vercel, Netlify Edge.
//
// Principe : un écran est une liste de lignes. Les fonctions de mise en page
// renvoient des tableaux de lignes ; screen() les assemble, coupe tout ce qui
// dépasse 80 colonnes, normalise en NFC et termine par ESC[0m + saut de ligne.

export const WIDTH = 80;

/* ════════════════════════ 1. Reconnaître le client ════════════════════════ */

const CLI_AGENTS = /\b(?:curl|wget|httpie|xh|aria2|libcurl)\/|powershell/i;

/** Lit un en-tête dans un objet Headers (fetch) ou un objet simple (Node). */
export function header(headers, name) {
  if (!headers) return '';
  if (typeof headers.get === 'function') return headers.get(name) || '';
  const v = headers[name] ?? headers[name.toLowerCase()];
  return Array.isArray(v) ? v.join(', ') : v || '';
}

/**
 * true si la requête doit recevoir la version terminal.
 * Ordre : ?format=text|html, User-Agent d'outil en ligne de commande,
 * navigation de navigateur, Accept: text/html, navigateur qui charge
 * une ressource, puis tout autre client → texte.
 */
export function wantsTerminal(headers, url) {
  if (url) {
    const format = new URL(url, 'http://x').searchParams.get('format');
    if (format === 'text' || format === 'txt') return true;
    if (format === 'html') return false;
  }
  const ua = header(headers, 'user-agent');
  if (CLI_AGENTS.test(ua)) return true; //              curl/8.x, Wget, HTTPie, PowerShell…
  if (header(headers, 'sec-fetch-mode') === 'navigate') return false; // vrai navigateur
  if (/text\/html/i.test(header(headers, 'accept'))) return false; //   le client veut du HTML
  if (/^mozilla\//i.test(ua)) return false; //          navigateur qui charge autre chose
  return true; //                                       autre client sans text/html
}

/** true si le chemin est une page : ni API, ni fichier statique (.js, .css, .png…). */
export function isPagePath(pathname, exclude = ['/api/', '/_next/', '/assets/', '/static/']) {
  if (exclude.some((p) => pathname.startsWith(p))) return false;
  return !/\.[a-z0-9]{1,8}$/i.test(pathname);
}

/** ?nocolor ou ?plain → sortie sans codes ANSI. */
export function wantsColor(url) {
  const p = new URL(url || '/', 'http://x').searchParams;
  return !(p.has('nocolor') || p.has('plain'));
}

/** Adresse publique du site, pour écrire des commandes copiables. */
export function baseUrl(headers, defaultProto = 'https') {
  const host = header(headers, 'x-forwarded-host').split(',')[0].trim() || header(headers, 'host');
  const proto = header(headers, 'x-forwarded-proto').split(',')[0].trim() || defaultProto;
  return `${proto}://${host}`;
}

export const VARY = 'User-Agent, Accept';

export const TEXT_HEADERS = Object.freeze({
  'Content-Type': 'text/plain; charset=utf-8',
  'Cache-Control': 'no-store',
  Vary: VARY,
  'X-Content-Type-Options': 'nosniff',
});

/** Réponse texte pour les environnements fetch (Next.js, Netlify, Cloudflare, Deno, Bun). */
export function textResponse(text, { status = 200, color = true, headers = {} } = {}) {
  return new Response(color ? text : strip(text), { status, headers: { ...TEXT_HEADERS, ...headers } });
}

/** Nettoie une saisie : retire les caractères de contrôle (dont ESC) et limite la longueur. */
export function clean(input, max = 200) {
  return String(input ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .slice(0, max)
    .trim();
}

/* ════════════════════════ 2. Couleurs ANSI ════════════════════════ */

const SGR = (...codes) => `\x1b[${codes.join(';')}m`;
export const RESET = SGR(0);
const sgr = (on, off) => (s) => SGR(on) + s + SGR(off);

/** Styles de base : lisibles sur fond sombre comme sur fond clair. */
export const ansi = {
  bold: sgr(1, 22),
  dim: sgr(2, 22),
  italic: sgr(3, 23),
  under: sgr(4, 24),
  inverse: sgr(7, 27),
  red: sgr(31, 39),
  green: sgr(32, 39),
  yellow: sgr(33, 39),
  blue: sgr(34, 39),
  magenta: sgr(35, 39),
  cyan: sgr(36, 39),
  gray: sgr(90, 39),
  /** Couleur 256 (0–255) en texte. */
  fg: (n) => (s) => SGR(38, 5, n) + s + SGR(39),
  /** Couleur 256 (0–255) en fond. À réserver aux petites zones. */
  bg: (n) => (s) => SGR(48, 5, n) + s + SGR(49),
};

/** Dégradés 256 couleurs de luminosité moyenne (lisibles sur fond clair et sombre). */
export const PALETTES = {
  aurore: [93, 129, 165, 201, 199, 197, 203, 209, 208],
  lagon: [25, 31, 37, 36, 35, 34],
  braise: [88, 124, 160, 196, 202, 208],
  foret: [22, 28, 34, 70, 106, 142],
};

/**
 * Colore des lignes en dégradé. mode : 'diagonal' (défaut), 'horizontal', 'vertical'.
 * shift décale la palette : en l'incrémentant à chaque image, le dégradé ondule.
 */
export function gradient(lines, palette = PALETTES.aurore, { mode = 'diagonal', shift = 0 } = {}) {
  const rows = Array.isArray(lines) ? lines : String(lines).split('\n');
  const w = Math.max(2, ...rows.map(width));
  const h = Math.max(2, rows.length);
  const n = palette.length;
  return rows.map((line, y) => {
    let out = '';
    let x = 0;
    let last = -1;
    for (const ch of strip(line)) {
      const cw = cpWidth(ch.codePointAt(0));
      if (ch === ' ') {
        out += ch;
        x += 1;
        continue;
      }
      const t =
        mode === 'vertical' ? y / (h - 1) : mode === 'horizontal' ? x / (w - 1) : 0.8 * (x / (w - 1)) + 0.2 * (y / (h - 1));
      const k = (Math.min(n - 1, Math.floor(t * n)) + shift) % n;
      const col = palette[(k + n) % n];
      if (col !== last) {
        out += SGR(38, 5, col);
        last = col;
      }
      out += ch;
      x += cw;
    }
    return last === -1 ? out : out + SGR(39);
  });
}

/* ════════════════════════ 3. Largeur visible ════════════════════════ */

// Séquences d'échappement : CSI (ESC[…), OSC (ESC]…BEL/ST) et échappements courts.
const ESC_SRC =
  '\\x1b(?:\\[[\\x30-\\x3f]*[\\x20-\\x2f]*[\\x40-\\x7e]|\\][^\\x07\\x1b]*(?:\\x07|\\x1b\\\\)|[\\x40-\\x5a\\x5c-\\x5f])';
const ESC_RE = new RegExp(ESC_SRC, 'g');
const TOKEN_RE = new RegExp(`${ESC_SRC}|[\\s\\S]`, 'gu');

/** Retire les codes ANSI. */
export const strip = (s) => String(s).replace(ESC_RE, '');
const hasAnsi = (s) => String(s).includes('\x1b');

// Emoji à présentation emoji du plan de base (affichés sur 2 colonnes).
const WIDE_BMP = new Set([
  0x231a, 0x231b, 0x23e9, 0x23ea, 0x23eb, 0x23ec, 0x23f0, 0x23f3, 0x25fd, 0x25fe, 0x2614, 0x2615, 0x267f, 0x2693,
  0x26a1, 0x26aa, 0x26ab, 0x26bd, 0x26be, 0x26c4, 0x26c5, 0x26ce, 0x26d4, 0x26ea, 0x26f2, 0x26f3, 0x26f5, 0x26fa,
  0x26fd, 0x2705, 0x270a, 0x270b, 0x2728, 0x274c, 0x274e, 0x2753, 0x2754, 0x2755, 0x2757, 0x2795, 0x2796, 0x2797,
  0x27b0, 0x27bf, 0x2b1b, 0x2b1c, 0x2b50, 0x2b55,
]);

/** Largeur d'un caractère dans un terminal : 0, 1 ou 2 colonnes. */
export function cpWidth(cp) {
  if (cp < 0x20 || (cp >= 0x7f && cp < 0xa0)) return 0; // contrôle
  if (
    (cp >= 0x300 && cp <= 0x36f) || //                     accents combinants
    (cp >= 0x200b && cp <= 0x200f) || //                   espaces de largeur nulle
    (cp >= 0x20d0 && cp <= 0x20ff) ||
    (cp >= 0xfe00 && cp <= 0xfe0f) //                      sélecteurs de variante
  )
    return 0;
  if (
    (cp >= 0x2648 && cp <= 0x2653) ||
    WIDE_BMP.has(cp) ||
    (cp >= 0x1100 && cp <= 0x115f) ||
    (cp >= 0x2e80 && cp <= 0x303e) ||
    (cp >= 0x3041 && cp <= 0x33ff) ||
    (cp >= 0x3400 && cp <= 0x4dbf) ||
    (cp >= 0x4e00 && cp <= 0x9fff) ||
    (cp >= 0xa000 && cp <= 0xa4cf) ||
    (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) ||
    (cp >= 0xfe30 && cp <= 0xfe4f) ||
    (cp >= 0xff00 && cp <= 0xff60) ||
    (cp >= 0xffe0 && cp <= 0xffe6) ||
    (cp >= 0x1f300 && cp <= 0x1f64f) ||
    (cp >= 0x1f680 && cp <= 0x1f6ff) ||
    (cp >= 0x1f900 && cp <= 0x1f9ff) ||
    (cp >= 0x1fa70 && cp <= 0x1faff) ||
    (cp >= 0x20000 && cp <= 0x3fffd)
  )
    return 2;
  return 1;
}

/** Largeur visible d'une chaîne (codes ANSI exclus). */
export function width(s) {
  let w = 0;
  for (const ch of strip(s)) w += cpWidth(ch.codePointAt(0));
  return w;
}

/* ════════════════════════ 4. Mise en page ════════════════════════ */

/** Complète à w colonnes. align : 'left' | 'right' | 'center'. */
export function pad(s, w, align = 'left') {
  s = String(s);
  const d = w - width(s);
  if (d <= 0) return s;
  if (align === 'right') return ' '.repeat(d) + s;
  if (align === 'center') {
    const l = Math.floor(d / 2);
    return ' '.repeat(l) + s + ' '.repeat(d - l);
  }
  return s + ' '.repeat(d);
}

/** Centre une ligne (ou chaque ligne d'un tableau) dans w colonnes, sans espaces à droite. */
export function center(lines, w = WIDTH) {
  const one = (s) => ' '.repeat(Math.max(0, Math.floor((w - width(s)) / 2))) + s;
  return Array.isArray(lines) ? lines.map(one) : one(lines);
}

/** Centre un bloc d'un seul tenant (bannière, dessin) : même marge pour toutes ses lignes. */
export function centerBlock(lines, w = WIDTH) {
  const margin = ' '.repeat(Math.max(0, Math.floor((w - Math.max(0, ...lines.map(width))) / 2)));
  return lines.map((l) => (l ? margin + l : l));
}

/** Coupe à w colonnes en ajoutant « … », sans casser les codes ANSI. */
export function truncate(s, w, ellipsis = '…') {
  s = String(s);
  if (width(s) <= w) return s;
  const max = Math.max(0, w - width(ellipsis));
  let out = '';
  let used = 0;
  let esc = false;
  for (const [t] of s.matchAll(TOKEN_RE)) {
    if (t.charCodeAt(0) === 0x1b) {
      out += t;
      esc = true;
      continue;
    }
    const cw = cpWidth(t.codePointAt(0));
    if (used + cw > max) break;
    out += t;
    used += cw;
  }
  return out + (esc ? RESET : '') + ellipsis;
}

function splitAt(s, w) {
  const chars = Array.from(s);
  let head = '';
  let used = 0;
  let i = 0;
  for (; i < chars.length; i++) {
    const cw = cpWidth(chars[i].codePointAt(0));
    if (used + cw > w) break;
    head += chars[i];
    used += cw;
  }
  if (!head && chars.length) return [chars[0], chars.slice(1).join('')];
  return [head, chars.slice(i).join('')];
}

/** Retour à la ligne par mots, à w colonnes. Coloriez après avoir coupé. */
export function wrap(text, w = WIDTH) {
  const out = [];
  for (const para of String(text).split('\n')) {
    const words = para.split(/ +/).filter(Boolean);
    if (!words.length) {
      out.push('');
      continue;
    }
    let line = '';
    for (let word of words) {
      while (width(word) > w) {
        if (line) {
          out.push(line);
          line = '';
        }
        const [head, tail] = splitAt(word, w);
        out.push(head);
        word = tail;
      }
      if (!word) continue;
      if (!line) line = word;
      else if (width(line) + 1 + width(word) <= w) line += ' ' + word;
      else {
        out.push(line);
        line = word;
      }
    }
    if (line) out.push(line);
  }
  return out;
}

const fitLines = (items, w) =>
  items.flatMap((item) =>
    String(item ?? '')
      .split('\n')
      .flatMap((s) => (width(s) <= w ? [s] : hasAnsi(s) ? [truncate(s, w)] : wrap(s, w))),
  );

const BOX = { round: '╭╮╰╯─│', single: '┌┐└┘─│', double: '╔╗╚╝═║', heavy: '┏┓┗┛━┃', ascii: '++++-|' };

/**
 * Cadre autour de lignes. Options : title (en haut à gauche), footer (en bas à droite),
 * width, border ('round' | 'single' | 'double' | 'heavy' | 'ascii'), color (fonction
 * appliquée au cadre), padding, align.
 */
export function box(content, { title = '', footer = '', width: w = WIDTH, border = 'round', color = (x) => x, padding = 1, align = 'left' } = {}) {
  const [tl, tr, bl, br, h, v] = Array.from(BOX[border] || BOX.round);
  const inner = w - 2 - 2 * padding;
  const lines = fitLines(Array.isArray(content) ? content : [content], inner);
  const sp = ' '.repeat(padding);
  const top = () => {
    if (!title) return color(tl + h.repeat(w - 2) + tr);
    const t = truncate(title, w - 6);
    return color(tl + h) + ' ' + t + ' ' + color(h.repeat(w - 5 - width(t)) + tr);
  };
  const bottom = () => {
    if (!footer) return color(bl + h.repeat(w - 2) + br);
    const f = truncate(footer, w - 6);
    return color(bl + h.repeat(w - 5 - width(f))) + ' ' + f + ' ' + color(h + br);
  };
  return [top(), ...lines.map((l) => color(v) + sp + pad(l, inner, align) + sp + color(v)), bottom()];
}

const TABLE = {
  round: '╭┬╮├┼┤╰┴╯─│',
  single: '┌┬┐├┼┤└┴┘─│',
  double: '╔╦╗╠╬╣╚╩╝═║',
  heavy: '┏┳┓┣╋┫┗┻┛━┃',
  ascii: '+++++++++-|',
};

/**
 * Tableau. head : en-têtes ; rows : lignes de cellules (texte, \n autorisé).
 * Options : width (maximum), align (par colonne), border, color (cadre),
 * headStyle (style des en-têtes), fill (true : étire la dernière colonne jusqu'à
 * width ; un nombre : étire cette colonne-là).
 * Les colonnes les plus larges rétrécissent d'abord ; le texte brut passe à la ligne.
 */
export function table(head, rows, { width: maxW = WIDTH, align = [], border = 'round', color = (x) => x, headStyle = ansi.bold, fill = false } = {}) {
  const [tl, tm, tr, ml, mm, mr, bl, bm, br, h, v] = Array.from(TABLE[border] || TABLE.round);
  const n = head.length;
  const cellWidth = (s) => Math.max(0, ...String(s ?? '').split('\n').map(width));
  const widths = head.map((hd, i) => Math.max(width(hd), ...rows.map((r) => cellWidth(r[i]))));
  const avail = maxW - (3 * n + 1);
  while (widths.reduce((a, b) => a + b, 0) > avail) {
    const i = widths.indexOf(Math.max(...widths));
    if (widths[i] <= 4) break;
    widths[i] -= 1;
  }
  if (fill !== false) widths[fill === true ? n - 1 : fill] += Math.max(0, avail - widths.reduce((a, b) => a + b, 0));
  const rule = (l, m, r) => color(l + widths.map((cw) => h.repeat(cw + 2)).join(m) + r);
  const renderRow = (cells, styler = (x) => x) => {
    const cols = head.map((_, i) => fitLines([cells[i]], widths[i]));
    const height = Math.max(1, ...cols.map((col) => col.length));
    return Array.from(
      { length: height },
      (_, k) =>
        color(v) +
        ' ' +
        cols.map((col, i) => pad(col[k] ? styler(col[k]) : '', widths[i], align[i] || 'left')).join(' ' + color(v) + ' ') +
        ' ' +
        color(v),
    );
  };
  return [rule(tl, tm, tr), ...renderRow(head, headStyle), rule(ml, mm, mr), ...rows.flatMap((r) => renderRow(r)), rule(bl, bm, br)];
}

const EIGHTHS = ['', '▏', '▎', '▍', '▌', '▋', '▊', '▉'];

/** Barre horizontale au huitième de caractère près, sur w colonnes. */
export function bar(value, max, w = 20, { empty = ' ' } = {}) {
  const ratio = max > 0 ? Math.min(1, Math.max(0, value / max)) : 0;
  const eighths = Math.round(ratio * w * 8);
  const full = Math.floor(eighths / 8);
  const part = eighths % 8;
  return '█'.repeat(full) + EIGHTHS[part] + empty.repeat(w - full - (part ? 1 : 0));
}

const TICKS = '▁▂▃▄▅▆▇█';

/** Sparkline : une série de valeurs dessinée sur une ligne. */
export function spark(values, { min, max } = {}) {
  if (!values.length) return '';
  const lo = min ?? Math.min(...values);
  const hi = max ?? Math.max(...values);
  return values.map((x) => TICKS[hi === lo ? (x > 0 ? 3 : 0) : Math.round(((x - lo) / (hi - lo)) * 7)]).join('');
}

/**
 * Graphique en barres horizontales : items = [{ label, value, color? }].
 * Options : width, format(value, item) → texte de la valeur, max, colors, track,
 * gap (une ligne vide entre les barres, pour qu'elles ne se touchent pas).
 */
export function barChart(items, { width: w = WIDTH - 4, format = (x) => String(x), max, colors = [ansi.cyan, ansi.magenta, ansi.green, ansi.yellow, ansi.blue, ansi.red], track = '·', gap = false } = {}) {
  if (!items.length) return [];
  if (gap) return barChart(items, { width: w, format, max, colors, track }).flatMap((l, i) => (i ? ['', l] : [l]));
  const labelW = Math.min(Math.max(...items.map((it) => width(it.label))), Math.floor(w * 0.4));
  const values = items.map((it) => format(it.value, it));
  const valueW = Math.max(...values.map(width));
  const barW = Math.max(4, w - labelW - valueW - 4);
  const top = max ?? Math.max(1, ...items.map((it) => it.value));
  return items.map((it, i) => {
    const paint = it.color || colors[i % colors.length];
    const filled = bar(it.value, top, barW).trimEnd();
    const rest = barW - width(filled);
    return (
      pad(truncate(it.label, labelW), labelW) +
      '  ' +
      (filled ? paint(filled) : '') +
      (rest ? ansi.gray(track.repeat(rest)) : '') +
      '  ' +
      pad(values[i], valueW, 'right')
    );
  });
}

/** Filet horizontal, avec un titre facultatif : ── Titre ──────── */
export function hr(label = '', w = WIDTH, { color = ansi.gray, char = '─' } = {}) {
  if (!label) return color(char.repeat(w));
  const t = truncate(label, w - 6);
  return color(char.repeat(2)) + ' ' + t + ' ' + color(char.repeat(Math.max(0, w - 4 - width(t))));
}

/** Place deux blocs de lignes côte à côte. */
export function sideBySide(left, right, gap = 2) {
  const lw = Math.max(0, ...left.map(width));
  return Array.from({ length: Math.max(left.length, right.length) }, (_, i) =>
    right[i] === undefined ? left[i] ?? '' : pad(left[i] ?? '', lw) + ' '.repeat(gap) + right[i],
  );
}

/**
 * Liste de commandes copiables : [[description, commande], …]. {base} est remplacé par
 * l'adresse du site. Sur une ligne si tout tient, sinon description puis commande.
 */
export function commands(list, { base = '', width: w = WIDTH, indent = 2 } = {}) {
  const items = list.map(([desc, cmd]) => [desc, cmd.replaceAll('{base}', base)]);
  const dw = Math.max(...items.map(([d]) => width(d)));
  const cw = Math.max(...items.map(([, c]) => width(c)));
  const sp = ' '.repeat(indent);
  if (indent + 2 + dw + 2 + cw <= w) {
    return items.map(([d, c]) => sp + ansi.gray('▸ ') + pad(d, dw) + '  ' + ansi.cyan(c));
  }
  return items.flatMap(([d, c]) => [sp + ansi.gray('▸ ') + d, sp + '  ' + ansi.cyan(c)]);
}

/** Fil d'Ariane : accueil › quiz › question 2 */
export const crumbs = (...parts) => '  ' + ansi.gray(parts.join(' › '));

/** Assemble un écran : lignes ≤ 80 colonnes, NFC, ESC[0m final, saut de ligne final. */
export function screen(...blocks) {
  const lines = blocks
    .flat(Infinity)
    .filter((l) => l !== null && l !== undefined && l !== false)
    .flatMap((l) => String(l).split('\n'))
    .map((l) => (width(l) > WIDTH ? truncate(l, WIDTH) : l))
    .map((l) => l.replace(/[ \t]+$/, ''));
  return (lines.join('\n') + RESET + '\n').normalize('NFC');
}

/* ════════════════════════ 5. Animation (route dédiée) ════════════════════════ */

/**
 * Transforme des images (tableaux de lignes de même hauteur, 20 lignes au plus)
 * en morceaux à envoyer un par un : chaque image remonte le curseur et redessine
 * sur place, sans effacer l'écran du jury. Chaque morceau finit par un saut de
 * ligne, donc curl l'affiche aussitôt, même sans -N.
 */
export function animationChunks(frames) {
  let previous = 0;
  return frames.map((frame) => {
    const lines = (Array.isArray(frame) ? frame : String(frame).split('\n')).map((l) => (width(l) > WIDTH ? truncate(l, WIDTH) : l));
    const up = previous ? `\x1b[${previous}A\r` : '';
    previous = lines.length;
    return up + lines.map((l) => l + '\x1b[K').join('\n') + '\x1b[J\n';
  });
}

/** Flux d'animation pour les environnements fetch (Next.js, Workers, Netlify, Deno). */
export function animationStream(frames, { fps = 12 } = {}) {
  const encoder = new TextEncoder();
  const chunks = animationChunks(frames);
  const delay = Math.round(1000 / fps);
  return new ReadableStream({
    async start(controller) {
      for (const chunk of chunks) {
        controller.enqueue(encoder.encode(chunk));
        await new Promise((r) => setTimeout(r, delay));
      }
      controller.enqueue(encoder.encode(RESET));
      controller.close();
    },
  });
}
