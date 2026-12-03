// faux capteurs calcules a partir de l'heure -> memes valeurs web et terminal

const { app, route } = require('./content');

const HOUR = 3600e3;
const frac = (x) => x - Math.floor(x);
const noise = (seed) => frac(Math.sin(seed * 12.9898 + 78.233) * 43758.5453);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round1 = (v) => Math.round(v * 10) / 10;

function localHour(now) {
  return (((now / HOUR + app.utcOffset) % 24) + 24) % 24;
}
// 0 la nuit, 1 a midi
function dayFactor(h) {
  return h >= 6 && h <= 20 ? Math.sin((Math.PI * (h - 6)) / 14) : 0;
}
function localDay(now) {
  return Math.floor((now / HOUR + app.utcOffset) / 24);
}

function airAt(h, seed) {
  return 19 + 28 * dayFactor(h) + (noise(seed) - 0.5) * 1.5;
}

function sensors(now = Date.now()) {
  const h = localHour(now);
  const df = dayFactor(h);
  const mi = Math.floor(now / 60e3);
  const air = airAt(h, mi);
  const ground = air + 23 * df;
  const body = 36.8 + 1.4 * df * df + noise(mi + 3) * 0.2;
  return {
    hour: h,
    clock: `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor(frac(h) * 60)).padStart(2, '0')}`,
    day: df > 0,
    air: round1(air),
    ground: round1(ground),
    humidity: Math.round(14 - 9 * df + noise(mi + 1) * 2),
    wind: Math.round(6 + 14 * noise(Math.floor(mi / 10) + 2)),
    uv: Math.round(11 * df),
    pulse: Math.round(64 + 30 * df + noise(mi + 4) * 6),
    bodyTemp: round1(body),
    hydration: Math.round(96 - 22 * df - noise(mi + 5) * 3),
    battery: Math.round(clamp(55 + 40 * df + noise(mi + 6) * 5, 0, 100)),
  };
}

function hourly(now = Date.now()) {
  const d = localDay(now);
  return Array.from({ length: 24 }, (_, hh) => round1(airAt(hh, d * 24 + hh)));
}

function forecast(now = Date.now()) {
  const d0 = localDay(now);
  const names = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
  return Array.from({ length: 4 }, (_, i) => {
    const d = d0 + i;
    const wind = Math.round(10 + noise(d * 7 + 1) * 34);
    // aujourd'hui = la courbe horaire
    const today = i === 0 ? hourly(now) : null;
    const max = today ? Math.round(Math.max(...today)) : Math.round(41 + noise(d * 7 + 2) * 7);
    const min = today ? Math.round(Math.min(...today)) : Math.round(13 + noise(d * 7 + 3) * 6);
    const sand = wind >= 34;
    const date = new Date(d * 24 * HOUR);
    return {
      label: i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : `${names[date.getUTCDay()]} ${date.getUTCDate()}`,
      max, min, wind, sand,
      sky: sand ? 'Tempête de sable' : max >= 46 ? 'Canicule' : 'Grand soleil',
      risk: sand || max >= 46 ? 'élevé' : max >= 44 ? 'modéré' : 'faible',
    };
  });
}

// --- itineraire ---
const toH = (hhmm) => {
  const [hh, mm] = hhmm.split(':').map(Number);
  return hh + mm / 60;
};
const STOPS = route.map((p) => ({ ...p, arrH: p.arr ? toH(p.arr) : null, depH: p.dep ? toH(p.dep) : null }));
const LEGS = STOPS.slice(1).map((b, i) => {
  const a = STOPS[i];
  return { from: i, to: i + 1, a, b, t0: a.depH, t1: b.arrH, km: Math.hypot(b.x - a.x, b.y - a.y) };
});
const ROUTE_KM = LEGS.reduce((s, l) => s + l.km, 0);
const kmBefore = (i) => LEGS.slice(0, i).reduce((s, l) => s + l.km, 0);
const fmtH = (h) => {
  const m = Math.floor(h * 60 + 1e-6);
  return `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
};

// ou en est la sortie a l'heure h
function walk(h) {
  const first = STOPS[0], last = STOPS[STOPS.length - 1];
  if (h < first.depH) return { state: 'avant', x: 0, y: 0, done: 0, stop: 0, next: 1, text: `Au camp. Départ à ${first.dep}` };
  if (h >= last.arrH) return { state: 'rentre', x: 0, y: 0, done: ROUTE_KM, stop: STOPS.length - 1, next: null, text: `Rentré au camp à ${last.arr}` };
  for (const l of LEGS) {
    if (h < l.t0) {
      // en pause au point l.from
      return { state: 'pause', x: l.a.x, y: l.a.y, done: kmBefore(l.from), stop: l.from, next: l.to, text: `Pause : ${l.a.label}, ${l.a.note}` };
    }
    if (h < l.t1) {
      const f = (h - l.t0) / (l.t1 - l.t0);
      return { state: 'marche', x: l.a.x + (l.b.x - l.a.x) * f, y: l.a.y + (l.b.y - l.a.y) * f, done: kmBefore(l.from) + l.km * f, stop: l.from, next: l.to, text: l.to === STOPS.length - 1 ? 'Sur le chemin du retour au camp' : `En marche vers ${l.b.label}` };
    }
  }
  return { state: 'rentre', x: 0, y: 0, done: ROUTE_KM, stop: STOPS.length - 1, next: null, text: `Rentré au camp à ${last.arr}` };
}

function parseHour(str) {
  const m = /^(\d{1,2})(?:[:h]([0-5]\d)?)?$/i.exec(String(str).trim());
  if (!m || Number(m[1]) > 23) return null;
  return Number(m[1]) + Number(m[2] || 0) / 60;
}

// hour : pour voir la carte a une autre heure (?heure=18:00)
function position(now = Date.now(), hour = null) {
  const h = hour ?? localHour(now);
  const w = walk(h);
  const lat = app.camp.lat + w.y / 111;
  const lon = app.camp.lon + w.x / (111 * Math.cos((app.camp.lat * Math.PI) / 180));
  const nx = w.next != null ? STOPS[w.next] : null;
  return {
    ...w,
    hour: h,
    clock: fmtH(h),
    lat: lat.toFixed(4),
    lon: lon.toFixed(4),
    km: round1(Math.hypot(w.x, w.y)),
    doneKm: round1(w.done),
    totalKm: round1(ROUTE_KM),
    out: w.state === 'marche' || w.state === 'pause',
    nextStop: nx && { index: w.next, label: nx.label, at: nx.arr, km: round1(Math.hypot(nx.x - w.x, nx.y - w.y)) },
  };
}

function snakeNow(now = Date.now()) {
  return Math.floor(now / 60e3) % 12 < 5;
}

module.exports = { sensors, hourly, forecast, position, parseHour, snakeNow, localHour, STOPS, LEGS };
