// radar anime, envoye en stream (on remonte le curseur entre chaque image)

const T = require('./tty');
const S = require('./screens');
const { content } = require('../model');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const R = 9; // x2 en largeur
const MAX_DIST = 100; // metres
const TAU = Math.PI * 2;
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SO', 'O', 'NO'];
const dirOf = (deg) => DIRS[Math.round((((deg % 360) + 360) % 360) / 45) % 8];

function blips(s) {
  return content.radar
    .filter((b) => b.id !== 'S' || s.snake)
    .map((b) => {
      const a = (b.angle * Math.PI) / 180;
      const rr = (b.dist / MAX_DIST) * R;
      return { ...b, a, x: Math.round(rr * Math.sin(a) * 2), y: Math.round(-rr * Math.cos(a)) };
    });
}

function radar(c, sweep, bl, final) {
  const rows = [];
  for (let y = -R; y <= R; y++) {
    const cells = [];
    for (let x = -2 * R; x <= 2 * R; x++) {
      const dx = x / 2, dy = y;
      const r = Math.hypot(dx, dy);
      let ch = ' ', col = null;
      if (r <= R + 0.45) {
        const th = (Math.atan2(dx, -dy) + TAU) % TAU;
        const d = (((sweep - th) % TAU) + TAU) % TAU;
        if (Math.abs(r - R) < 0.45) { ch = '·'; col = 'green'; }
        else if (Math.abs(r - R / 2) < 0.3) { ch = '·'; col = 'gray'; }
        else if (x === 0 || y === 0) { ch = x === 0 && y === 0 ? ' ' : '·'; col = 'gray'; }
        if (!final && r > 0.6 && r < R - 0.4) {
          if (d < 0.14) { ch = '█'; col = 'bgreen'; }
          else if (d < 0.4) { ch = '▓'; col = 'green'; }
          else if (d < 0.8) { ch = '░'; col = 'green'; }
        }
      }
      cells.push([ch, col]);
    }
    rows.push(cells);
  }
  const put = (x, y, ch, col) => { rows[y + R][x + 2 * R] = [ch, col]; };
  put(0, 0, '▲', 'byellow'); // le camp
  for (const b of bl) {
    const d = (((sweep - b.a) % TAU) + TAU) % TAU;
    if (final || d < Math.PI * 1.2) put(b.x, b.y, b.id, d < 0.6 && !final ? 'bwhite' : b.color);
  }
  // regroupe les cases de meme couleur
  return rows.map((cells) => {
    let line = '', run = '', cur;
    for (const [ch, col] of cells) {
      if (col !== cur) { line += cur ? c[cur](run) : run; run = ''; cur = col; }
      run += ch;
    }
    return line + (cur ? c[cur](run) : run);
  });
}

function legend(c, s, bl, turn) {
  const L = [
    c.bold.bwhite('RADAR DU CAMP'),
    c.gray(`rayon ${MAX_DIST} m · capteurs CH2019`),
    '',
    c.byellow('▲') + ' ' + 'Camp de base',
  ];
  for (const b of bl) L.push(c.bold[b.color](b.id) + ' ' + T.padEnd(T.trunc(b.label, 22), 22) + c.gray(` ${b.dist} m ${dirOf(b.angle)}`));
  if (!s.snake) L.push(c.gray('  aucun serpent détecté'));
  L.push('');
  L.push(c.gray('Air ') + c.bold(`${T.fr(s.sensors.air)} °C`) + c.gray('  Vent ') + c.bold(`${s.sensors.wind} km/h`));
  L.push(c.gray('Heure locale ') + c.bold(s.sensors.clock));
  L.push('');
  L.push(turn == null ? c.bold.bgreen('● balayage terminé') : c.green(`○ balayage ${'█'.repeat(turn)}${'·'.repeat(Math.max(0, 6 - turn))}`));
  return L;
}

// radarOnly : la legende est deja a l'ecran, on ne redessine que le radar
// et la ligne de progression (moitie moins d'octets par image)
function frame(ctx, s, sweep, turn, final = false, radarOnly = false) {
  const { c } = ctx;
  const bl = blips(s);
  const rad = radar(c, sweep, bl, final);
  const leg = legend(c, s, bl, turn);
  const turnRow = leg.length - 1 + 3;
  if (radarOnly) return rad.map((l, i) => '  ' + l + (i === turnRow ? '   ' + leg[i - 3] + '\x1b[K' : ''));
  return rad.map((l, i) => '  ' + l + '   ' + (leg[i - 3] || ''));
}

// animate = false : l'image finale seule (/radar, ?nocolor)
async function run(res, ctx, s, animate = ctx.color) {
  const { c } = ctx;
  let bytes = 0;
  const write = (x) => { bytes += Buffer.byteLength(x); res.write(x); };
  write(S.header(ctx, 'Radar', animate ? 'animation' : `${s.sensors.clock} heure locale`).join('\n') + '\n');
  const H = 2 * R + 1;
  if (animate) {
    write('\x1b[?25l');
    const N = 36;
    for (let i = 0; i < N; i++) {
      const lines = frame(ctx, s, (i / N) * TAU * 2, Math.floor((i / N) * 6) + 1, false, i > 0);
      write((i ? `\x1b[${H}A\r` : '') + lines.map((l) => (i ? l : l + '\x1b[K')).join('\n') + '\n');
      await sleep(65);
    }
    write(`\x1b[${H}A\r`);
  }
  write(frame(ctx, s, 0, null, true).map((l) => l + (animate ? '\x1b[K' : '')).join('\n') + '\n\n');
  const msg = s.snake
    ? 'CH2019 signale un serpent à 40 m au nord-est : contourner par l’ouest.'
    : 'Périmètre dégagé : aucun danger détecté autour du camp.';
  write(T.box(c, [c.bold(msg)], { color: s.snake ? 'red' : 'green', title: 'Rapport du radar' }).join('\n') + '\n');
  write(S.nav(ctx).join('\n').replace(S.WEIGHT, S.weight(bytes)) + '\n');
  if (animate) write('\x1b[?25h');
  res.end();
}

module.exports = { run };
