// Capteurs simules : meteo, constantes, position. Les valeurs sont calculees
// a partir de l'heure (deterministes) : le web et le terminal affichent donc
// exactement les memes chiffres au meme instant.

const { app } = require('./content');

const HOUR = 3600e3;
const frac = (x) => x - Math.floor(x);
const noise = (seed) => frac(Math.sin(seed * 12.9898 + 78.233) * 43758.5453);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const round1 = (v) => Math.round(v * 10) / 10;

function localHour(now) {
  return (((now / HOUR + app.utcOffset) % 24) + 24) % 24;
}
// 0 la nuit, 1 au zenith (soleil de 6 h a 20 h, ete austral).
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

// Temperature de l'air heure par heure pour la journee locale en cours.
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
    // Aujourd'hui : coherent avec la courbe horaire ; ensuite : prevision.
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

// Position de l'explorateur : petite boucle autour du camp en journee.
function position(now = Date.now()) {
  const h = localHour(now);
  const df = dayFactor(h);
  const a = (h / 24) * 2 * Math.PI * 3;
  const r = 0.012 * df; // ~1,3 km max
  const lat = app.camp.lat + r * Math.cos(a);
  const lon = app.camp.lon + r * Math.sin(a) * 1.1;
  const km = Math.hypot((lat - app.camp.lat) * 111, (lon - app.camp.lon) * 101);
  return { lat: lat.toFixed(4), lon: lon.toFixed(4), km: round1(km) };
}

// Serpent visible par CH2019 pendant 5 minutes sur 12.
function snakeNow(now = Date.now()) {
  return Math.floor(now / 60e3) % 12 < 5;
}

module.exports = { sensors, hourly, forecast, position, snakeNow, localHour };
