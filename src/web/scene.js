// le paysage en haut de chaque page : ciel, soleil, lune et dunes a l'heure du Namib,
// avec l'explorateur et le robot mule a leur vraie place sur la sortie du soir
// l'est est a droite : le soleil se leve a droite et se couche a gauche

const { app } = require('../content');
const sim = require('../sim');

const W = 1440;
const X0 = 600; // le camp
const KM = 130; // pixels par km vers l'est
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const r1 = (v) => Math.round(v * 10) / 10;
const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[ch]);

// couleurs a quelques heures cles, melangees entre deux
// heure, ciel en haut, ciel a l'horizon, dunes au loin, face au soleil, face a l'ombre, cuvette d'argile
const KEYS = [
  [0, '#0b1029', '#1d2547', '#272b4a', '#3a3353', '#231e39', '#48445f'],
  [5, '#0f1633', '#2b3059', '#2d3051', '#3f3657', '#27213e', '#4c4864'],
  [6.2, '#2d3b73', '#e49a78', '#8d6a78', '#cf7458', '#6b3c4a', '#d6c0b2'],
  [7.5, '#2f6db0', '#f0d0a4', '#d9a787', '#e8844b', '#9b492b', '#eedfc7'],
  [12, '#2a6db3', '#ecdcbc', '#e4b38c', '#eb894d', '#a54d2b', '#f3e7d2'],
  [16.5, '#2f69a8', '#f1cd99', '#e1a477', '#ee8344', '#9f4725', '#f0dfc3'],
  [18.4, '#3c447f', '#ef8d4e', '#c07869', '#e36a39', '#783a3d', '#e4c0a2'],
  [19.6, '#1f2756', '#a3536b', '#684865', '#8c4851', '#482d47', '#8a7283'],
  [21, '#0c1330', '#262e56', '#292c4d', '#3c3454', '#251f3b', '#4a4661'],
  [24, '#0b1029', '#1d2547', '#272b4a', '#3a3353', '#231e39', '#48445f'],
];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const hex = (c) => '#' + c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => {
  const A = rgb(a), B = rgb(b);
  return hex(A.map((v, i) => v + (B[i] - v) * t));
};

function colors(h) {
  let i = 0;
  while (KEYS[i + 1][0] <= h) i++;
  const [h0, ...a] = KEYS[i];
  const [h1, ...b] = KEYS[i + 1];
  const t = (h - h0) / (h1 - h0);
  const [top, bottom, far, lit, shade, pan] = a.map((c, j) => mix(c, b[j], t));
  return { top, bottom, far, lit, shade, pan };
}

// 1 en pleine nuit, 0 le jour
function night(h) {
  if (h >= 20.6 || h < 4.8) return 1;
  if (h >= 19.4) return (h - 19.4) / 1.2;
  if (h < 6) return (6 - h) / 1.2;
  return 0;
}

function phase(h) {
  if (h < 5 || h >= 20.5) return 'nuit';
  if (h < 7.5) return 'aube';
  if (h < 17.5) return 'jour';
  return 'soir';
}

// le meme ciel a chaque visite
const STARS = (() => {
  let x = 11;
  const r = () => (x = (x * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: 90 }, () => [r() * W, r(), 0.6 + r() * 1.3, r()]);
})();

function smooth(pts) {
  let d = `M${pts[0][0]},${pts[0][1]}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const [x, y] = pts[i];
    const [nx, ny] = pts[i + 1];
    d += ` Q${x},${y} ${r1((x + nx) / 2)},${r1((y + ny) / 2)}`;
  }
  const last = pts[pts.length - 1];
  return `${d} L${last[0]},${last[1]}`;
}

// une dune : flanc en pente douce, sommet, et la crete qui separe ombre et lumiere
function dune(d, D, bottom, left, right) {
  const P = (x, n) => `${r1(x)},${D(n)}`;
  const up = `M${d.lx},${bottom} L${P(d.lx, d.lh)} Q${P((d.lx + d.px) / 2 + 30, (d.lh + d.ph) / 2 - 25)} ${P(d.px, d.ph)}`;
  const sil = `${up} Q${P((d.px + d.rx) / 2 - 30, (d.ph + d.rh) / 2 - 25)} ${P(d.rx, d.rh)} L${d.rx},${bottom} Z`;
  const face = `${up} Q${P(d.px + (d.cx - d.px) * 0.25, d.ph * 0.45)} ${d.cx},${bottom} Z`;
  return `<path d="${sil}" fill="${right}"/><path d="${face}" fill="${left}"/>`;
}

const FAR = [205, 245, 228, 268, 236, 282, 250, 262, 226, 252, 238];
const BACK = [
  { px: 880, ph: 300, lx: 640, lh: 150, rx: 1120, rh: 160, cx: 960 },
  { px: 1330, ph: 270, lx: 1120, lh: 150, rx: 1560, rh: 140, cx: 1260 },
];
const FRONT = [
  { px: 360, ph: 375, lx: -120, lh: 60, rx: 880, rh: 70, cx: 560 },
  { px: 1140, ph: 330, lx: 780, lh: 60, rx: 1580, rh: 70, cx: 1010 },
];
const TREES = [[250, 30, 1.15], [1250, 34, 1], [1345, 24, 0.7], [96, 20, 0.6]];

// acacia mort de Deadvlei, dessine du pied (0,0) vers le haut
const TREE = 'M0,0 C-2,-20 3,-38 -1,-58 M-1,-40 C-12,-48 -22,-50 -30,-64 M0,-30 C10,-38 20,-40 30,-55 M-1,-55 C4,-66 12,-70 16,-82 M-20,-55 C-24,-62 -22,-70 -28,-76 M22,-46 C28,-50 34,-49 38,-56';

const INK = '#21160f';

function walker(x, y, dir, walking) {
  return `<g class="walker${walking ? ' walking' : ''}" transform="translate(${r1(x)},${y}) scale(${dir},1)" fill="${INK}" stroke="${INK}" stroke-linecap="round">
<g class="body"><line class="leg l1" x1="0" y1="-20" x2="-5" y2="0" stroke-width="4.5"/><line class="leg l2" x1="0" y1="-20" x2="5" y2="0" stroke-width="4.5"/>
<rect x="-14" y="-39" width="9" height="17" rx="3" stroke="none" fill="#5a3a26"/><rect x="-6" y="-39" width="12" height="21" rx="5" stroke="none"/>
<circle cx="1" cy="-45" r="5.5" stroke="none"/><rect x="-4" y="-55" width="10" height="7" rx="2" stroke="none" fill="#c9a36a"/><line x1="-8" y1="-48" x2="10" y2="-48" stroke="#c9a36a" stroke-width="3"/>
<line x1="9" y1="-31" x2="15" y2="0" stroke-width="2.5"/></g></g>`;
}

function mule(x, y, dir) {
  return `<g class="mule" transform="translate(${r1(x)},${y}) scale(${dir},1)" stroke="${INK}" stroke-linecap="round">
<line x1="-12" y1="-8" x2="-14" y2="0" stroke-width="3"/><line x1="-5" y1="-8" x2="-6" y2="0" stroke-width="3"/><line x1="5" y1="-8" x2="6" y2="0" stroke-width="3"/><line x1="12" y1="-8" x2="14" y2="0" stroke-width="3"/>
<rect x="-17" y="-22" width="34" height="15" rx="4" fill="#5e6d75" stroke-width="2"/><rect x="-13" y="-32" width="13" height="11" rx="2" fill="#2f7aa6" stroke-width="2"/>
<rect x="15" y="-26" width="9" height="8" rx="2" fill="#5e6d75" stroke-width="2"/><line x1="19" y1="-26" x2="19" y2="-35" stroke-width="2"/><circle class="blink" cx="19" cy="-36" r="2.6" fill="#7fe0ff" stroke="none"/></g>`;
}

function callout(ex, y, pos) {
  const l1 = app.explorer;
  const l2 = pos.text;
  const w = Math.round(Math.max(l1.length * 10.5, l2.length * 8.4) + 32);
  const cx = clamp(ex, 500 + w / 2, 950 - w / 2);
  const a = r1(ex - cx - 7);
  return `<g class="callout" transform="translate(${r1(cx)},${y})"><rect x="${-w / 2}" y="-48" width="${w}" height="48" rx="9" fill="#fbf4e6" stroke="${INK}" stroke-width="1.5"/>
<path d="M${a},-1 L${r1(a + 7)},9 L${r1(a + 14)},-1" fill="#fbf4e6" stroke="${INK}" stroke-width="1.5" stroke-linejoin="round"/>
<text x="${-w / 2 + 14}" y="-28" class="c1">${esc(l1)}</text><text x="${-w / 2 + 14}" y="-10" class="c2">${esc(l2)}</text></g>`;
}

// pos : position de l'explorateur (sim.position), wind : vent en km/h
function scene(pos, { wind = 0, tall = false } = {}) {
  const H = tall ? 900 : 420;
  const base = H - 58; // sous cette ligne : les onglets
  const k = tall ? 1 : 0.42; // hauteur des dunes
  const D = (n) => r1(base - n * k);
  const G = (n) => r1(base - n);
  const bottom = H + 10;
  const h = pos.hour;
  const c = colors(h);
  const nf = night(h);
  const sunT = (h - 6) / 14;
  const alt = Math.sin(Math.PI * clamp(sunT, 0, 1));
  const sunRight = h < 13;
  const top = tall ? 330 : 70;
  const horizon = base - 70 * k;
  const out = [];

  const twilight = clamp(1 - Math.abs(h - 6.3) / 1.3, 0, 1) + clamp(1 - Math.abs(h - 19.3) / 1.5, 0, 1);
  out.push(`<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="${base}" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${c.top}"/><stop offset=".55" stop-color="${mix(c.top, c.bottom, 0.35)}"/><stop offset="1" stop-color="${c.bottom}"/></linearGradient>
<radialGradient id="sg"><stop offset="0" stop-color="#fff4d8" stop-opacity=".9"/><stop offset=".35" stop-color="#ffd08a" stop-opacity=".35"/><stop offset="1" stop-color="#ffb060" stop-opacity="0"/></radialGradient>
<radialGradient id="hz"><stop offset="0" stop-color="#ffb070" stop-opacity=".7"/><stop offset="1" stop-color="#ffb070" stop-opacity="0"/></radialGradient></defs>`);
  out.push(`<rect width="${W}" height="${H}" fill="url(#sk)"/>`);
  if (twilight > 0) out.push(`<ellipse cx="${sunRight ? W - 260 : 260}" cy="${r1(horizon)}" rx="760" ry="${r1(300 * k + 60)}" fill="url(#hz)" opacity="${r1(Math.min(1, twilight))}"/>`);

  if (nf > 0) {
    const sky = base - 220 * k;
    out.push(`<g class="stars" fill="#fff" opacity="${r1(nf)}">${STARS.filter((st) => st[1] < 0.92)
      .map((st, i) => `<circle${i % 5 === 0 ? ` class="tw" style="animation-delay:-${r1(st[3] * 4)}s"` : ''} cx="${r1(st[0])}" cy="${r1(st[1] * sky)}" r="${r1(st[2])}" opacity="${r1(0.45 + st[3] * 0.55)}"/>`).join('')}</g>`);
  }

  // soleil de 6 h a 20 h
  if (sunT > -0.04 && sunT < 1.04) {
    const sx = W - 120 - clamp(sunT, 0, 1) * (W - 240);
    const sy = horizon - alt * (horizon - top);
    const r = tall ? 34 : 22;
    const col = mix('#ff6a2b', '#fff2cf', clamp(alt / 0.35, 0, 1));
    out.push(`<g class="sun"><circle class="halo" cx="${r1(sx)}" cy="${r1(sy)}" r="${r * 3.4}" fill="url(#sg)"/><circle cx="${r1(sx)}" cy="${r1(sy)}" r="${r}" fill="${col}"/></g>`);
  }
  // lune de 20 h a 6 h
  const mt = ((h - 20 + 24) % 24) / 10;
  if (mt < 1) {
    const malt = Math.sin(Math.PI * mt) * 0.85;
    const mx = W - 120 - mt * (W - 240);
    const my = horizon - malt * (horizon - top);
    const r = tall ? 20 : 14;
    out.push(`<mask id="mm"><rect width="${W}" height="${H}" fill="#fff"/><circle cx="${r1(mx + r * 0.45)}" cy="${r1(my - r * 0.25)}" r="${r}" fill="#000"/></mask>
<circle cx="${r1(mx)}" cy="${r1(my)}" r="${r * 3}" fill="#f3ead6" opacity=".07"/><circle cx="${r1(mx)}" cy="${r1(my)}" r="${r}" fill="#f3ead6" mask="url(#mm)"/>`);
  }

  out.push(`<path d="${smooth(FAR.map((v, i) => [-80 + i * 160, D(v)]))} L${W + 80},${bottom} L-80,${bottom} Z" fill="${c.far}"/>`);
  const [L, R] = sunRight ? [c.shade, c.lit] : [c.lit, c.shade];
  for (const d of BACK) out.push(dune(d, D, bottom, mix(L, c.far, 0.5), mix(R, c.far, 0.5)));
  for (const d of FRONT) out.push(dune(d, D, bottom, L, R));

  out.push(`<path d="M-20,${G(40)} C300,${G(56)} 700,${G(30)} 1000,${G(46)} S1350,${G(36)} 1460,${G(48)} L1460,${bottom} L-20,${bottom} Z" fill="${c.pan}"/>`);
  out.push(`<g fill="none" stroke="${mix(c.pan, c.shade, 0.25)}" stroke-width="1.5" opacity=".7"><path d="M140,${G(22)} l40,4 l30,-6 l42,5"/><path d="M780,${G(26)} l36,-3 l28,6"/><path d="M1060,${G(20)} l44,3 l30,-4 l24,5"/><path d="M380,${G(12)} l30,3 l36,-2"/></g>`);

  const treeCol = mix('#1b120d', c.shade, 0.15);
  const shadow = mix(c.pan, '#3a2a20', 0.35);
  for (const [x, n, sc] of TREES) {
    const len = 18 + 110 * (1 - alt);
    const sh = nf < 0.5 && alt > 0.02 ? `<path d="M0,0 L${r1(sunRight ? -len : len)},6" stroke="${shadow}" stroke-width="5" stroke-linecap="round" opacity=".45"/>` : '';
    out.push(`<g transform="translate(${x},${G(n)}) scale(${sc})" fill="none">${sh}<path d="${TREE}" stroke="${treeCol}" stroke-width="3.4" stroke-linecap="round"/><path d="M0,0 C-2,-20 3,-38 -1,-58" stroke="${treeCol}" stroke-width="6" stroke-linecap="round"/></g>`);
  }

  // le camp : antenne relais, tente, fanion
  const tent = mix('#efe2c4', c.pan, 0.35);
  out.push(`<g transform="translate(${X0 - 140},${G(18)})" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"><line x1="0" y1="0" x2="0" y2="-88"/><line x1="-12" y1="0" x2="0" y2="-40"/><line x1="12" y1="0" x2="0" y2="-40"/><line x1="-9" y1="-70" x2="9" y2="-70"/><circle class="blink red" cx="0" cy="-92" r="4" fill="#ff5a3c" stroke="none"/></g>`);
  out.push(`<g transform="translate(${X0 - 60},${G(20)})" stroke="${INK}" stroke-width="2" stroke-linejoin="round"><path d="M-38,0 L0,-38 L38,0 Z" fill="${tent}"/><path d="M-9,0 L0,-24 L9,0 Z" fill="${INK}"/><line x1="0" y1="-38" x2="0" y2="-46"/><line x1="38" y1="0" x2="52" y2="4"/><line x1="-38" y1="0" x2="-52" y2="4"/></g>`);
  out.push(`<g transform="translate(${X0 - 4},${G(20)})"><line x1="0" y1="0" x2="0" y2="-62" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/><path class="flag" d="M1,-62 C10,-66 18,-58 28,-61 L28,-47 C18,-44 10,-52 1,-48 Z" fill="#d9572a"/></g>`);

  // l'explorateur et QrX16 qui le suit
  const gy = G(14);
  let ex, dir, walking;
  if (pos.out) {
    ex = X0 + pos.x * KM;
    const nx = pos.next != null ? sim.STOPS[pos.next].x : 0;
    dir = nx >= pos.x ? 1 : -1;
    walking = pos.state === 'marche';
  } else {
    ex = X0 + 52;
    dir = -1;
    walking = false;
  }
  out.push(mule(pos.out ? ex - dir * 48 : X0 + 108, gy, pos.out ? dir : -1));
  out.push(walker(ex, gy, dir, walking));
  out.push(callout(ex, r1(gy - 66), pos));

  if (wind >= 15) {
    const ws = [[G(34), 7, 0], [G(76), 9, -3], [G(120), 11, -6], [G(58), 8, -4.5], [G(150), 12, -1.5]];
    out.push(`<g class="wind" stroke="#fff" stroke-linecap="round" stroke-width="2">${ws.map(([y, s, dl]) => `<line x1="0" y1="${y}" x2="${46 + s * 3}" y2="${y}" style="animation-duration:${s * 0.6}s;animation-delay:${dl}s"/>`).join('')}</g>`);
  }

  out.push(`<path d="M-20,${G(8)} Q360,${G(20)} 720,${G(6)} T1460,${G(12)} L1460,${bottom} L-20,${bottom} Z" fill="${mix(c.lit, c.shade, 0.35)}"/>`);

  return `<svg id="scene" class="scene" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMax slice" aria-hidden="true" data-phase="${phase(h)}">${out.join('')}</svg>`;
}

module.exports = { scene, colors, phase, night };
