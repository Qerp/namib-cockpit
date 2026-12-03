// carte de la sortie : une grille de cases { ch, k }
// k = le genre de case, chaque rendu (terminal, web) choisit sa couleur
const { STOPS, LEGS } = require('./sim');

const hash = (a, b) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

// autour du camp, en cases (ligne, colonne)
const AROUND = { H: [-1, -2], C: [0, -2], Q: [1, 1], S: [-1, 2], me: [0, 1] };

function build(pos, { w = 50, h = 17, snake = false } = {}) {
  const xs = STOPS.map((p) => p.x);
  const ys = STOPS.map((p) => p.y);
  const M = 0.45; // marge en km
  // une case fait s km de large et 2s de haut (un caractere est deux fois plus haut que large)
  const s = Math.max((Math.max(...xs) - Math.min(...xs) + 2 * M) / (w - 1), (Math.max(...ys) - Math.min(...ys) + 2 * M) / (2 * (h - 1)));
  const x0 = (Math.min(...xs) + Math.max(...xs)) / 2 - (s * (w - 1)) / 2;
  const yTop = (Math.min(...ys) + Math.max(...ys)) / 2 + s * (h - 1);
  const col = (x) => Math.round((x - x0) / s);
  const row = (y) => Math.round((yTop - y) / (2 * s));

  const grid = Array.from({ length: h }, (_, r) =>
    Array.from({ length: w }, (_, c) => {
      const x = x0 + c * s, y = yTop - r * 2 * s;
      const v = (((x * 0.9 - y * 0.35 + 0.18 * Math.sin(y * 4 + x * 1.3)) % 1) + 1) % 1;
      if (v < 0.1) return { ch: '^', k: 'dune' };
      if (v < 0.16 && hash(r, c) < 0.5) return { ch: '.', k: 'lee' };
      return { ch: ' ', k: 'sand' };
    }));
  const put = (r, c, ch, k) => {
    if (r >= 0 && r < h && c >= 0 && c < w) grid[r][c] = { ch, k };
  };

  // trace : d'abord tout le parcours, puis la partie deja faite par-dessus
  const cells = [];
  let walked = 0;
  for (const l of LEGS) {
    const n = Math.ceil(l.km / (s / 3));
    for (let i = 0; i <= n; i++) {
      const f = i / n;
      cells.push({ r: row(l.a.y + (l.b.y - l.a.y) * f), c: col(l.a.x + (l.b.x - l.a.x) * f), d: walked + l.km * f });
    }
    walked += l.km;
  }
  for (const p of cells) put(p.r, p.c, '·', 'todo');
  for (const p of cells) if (p.d <= pos.done + 1e-9 && pos.done > 0) put(p.r, p.c, '•', 'done');

  // etapes
  STOPS.forEach((p, i) => {
    if (i === 0 || i === STOPS.length - 1) return;
    put(row(p.y), col(p.x), String(i), pos.done > 0 && i <= pos.stop ? 'stopdone' : 'stop');
  });

  const cr = row(0), cc = col(0);
  const near = (key, ch, k) => put(cr + AROUND[key][0], cc + AROUND[key][1], ch, k);
  near('H', 'H', 'heli');
  near('C', 'C', 'sentinel');
  if (snake) near('S', 'S', 'snake');
  put(cr, cc, '▲', 'camp');

  // l'explorateur, et la mule QrX16 qui le suit
  if (pos.out) {
    const r = row(pos.y), c = col(pos.x);
    const back = cells.filter((p) => p.d < pos.done - s * 1.2).pop();
    if (back && (back.r !== r || back.c !== c)) put(back.r, back.c, 'Q', 'robot');
    put(r, c, '@', 'me');
  } else {
    near('Q', 'Q', 'robot');
    near('me', '@', 'me');
  }

  return { grid, w, h, kmPerCol: s };
}

module.exports = { build };
