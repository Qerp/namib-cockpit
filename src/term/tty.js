// Boite a outils texte : couleurs ANSI, mesure, retour a la ligne, cadres,
// barres. Tout ce qui sort d'ici tient dans WIDTH colonnes visibles.

// 78 et non 80 : une ligne de 80 pile provoque un retour a la ligne fantome
// sur certains terminaux (Windows Terminal, conhost).
const WIDTH = 78;

const ESC = '\x1b[';
const CODES = {
  reset: 0, bold: 1, dim: 2, italic: 3, underline: 4, inverse: 7,
  black: 30, red: 31, green: 32, yellow: 33, blue: 34, magenta: 35, cyan: 36, white: 37,
  gray: 90, bred: 91, bgreen: 92, byellow: 93, bblue: 94, bmagenta: 95, bcyan: 96, bwhite: 97,
  bgRed: 41, bgGreen: 42, bgYellow: 43, bgBlue: 44, bgMagenta: 45, bgCyan: 46, bgGray: 100,
};

// Fabrique un "peintre" : c.bold.green('txt'). Si color=false, renvoie le texte brut.
function painter(color) {
  const make = (codes) =>
    new Proxy((s) => (color && codes.length ? `${ESC}${codes.join(';')}m${s}${ESC}0m` : String(s)), {
      get: (_, name) => (name in CODES ? make([...codes, CODES[name]]) : undefined),
    });
  return make([]);
}

const ANSI_RE = /\x1b\[[0-9;]*[A-Za-z]/g;
const strip = (s) => String(s).replace(ANSI_RE, '');
const vlen = (s) => Array.from(strip(s)).length;

function padEnd(s, w) {
  return s + ' '.repeat(Math.max(0, w - vlen(s)));
}
function padStart(s, w) {
  return ' '.repeat(Math.max(0, w - vlen(s))) + s;
}
function center(s, w = WIDTH) {
  const free = Math.max(0, w - vlen(s));
  const left = Math.floor(free / 2);
  return ' '.repeat(left) + s + ' '.repeat(free - left);
}
// Tronque du texte SANS couleur.
function trunc(s, w) {
  const chars = Array.from(s);
  return chars.length <= w ? s : chars.slice(0, w - 1).join('') + '…';
}

// Retour a la ligne par mots (texte sans couleur).
function wrap(text, w) {
  const out = [];
  for (const para of String(text).split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      if (!line) line = word;
      else if (vlen(line) + 1 + vlen(word) <= w) line += ' ' + word;
      else { out.push(line); line = word; }
      while (vlen(line) > w) { out.push(Array.from(line).slice(0, w).join('')); line = Array.from(line).slice(w).join(''); }
    }
    out.push(line);
  }
  return out;
}

// Cadre arrondi. `lines` peuvent contenir des couleurs ; titre optionnel.
function box(c, lines, { title = '', w = WIDTH, color = 'cyan', pad = 1 } = {}) {
  const inner = w - 2 - pad * 2;
  const paint = c[color];
  const sp = ' '.repeat(pad);
  let top;
  if (title) {
    const t = ` ${title} `;
    top = paint('╭─') + c.bold(t) + paint('─'.repeat(Math.max(0, w - 3 - vlen(t))) + '╮');
  } else {
    top = paint('╭' + '─'.repeat(w - 2) + '╮');
  }
  const body = lines.map((l) => paint('│') + sp + padEnd(l, inner) + sp + paint('│'));
  return [top, ...body, paint('╰' + '─'.repeat(w - 2) + '╯')];
}

// Barre horizontale. Blocs pleins seulement : les huitiemes de bloc (▏▎▍)
// manquent dans beaucoup de polices et decalent les cadres.
function bar(c, frac, w, color = 'green') {
  const f = Math.max(0, Math.min(1, frac || 0));
  const full = Math.round(f * w);
  return c[color]('█'.repeat(full)) + c.gray('·'.repeat(w - full));
}

const pct = (f) => `${Math.round((f || 0) * 100)} %`;

function rule(c, ch = '─', color = 'gray', w = WIDTH) {
  return c[color](ch.repeat(w));
}

// Degrade de couleurs ligne par ligne (pour la banniere).
function gradient(c, lines, colors = ['bgreen', 'green', 'bcyan', 'cyan', 'bblue', 'blue']) {
  return lines.map((l, i) => c[colors[i % colors.length]](l));
}

module.exports = { WIDTH, painter, strip, vlen, padEnd, padStart, center, trunc, wrap, box, bar, pct, rule, gradient };
