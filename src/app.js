const path = require('path');
const express = require('express');
const model = require('./model');
const sim = require('./sim');
const web = require('./web/pages');
const screens = require('./term/screens');
const anim = require('./term/anim');
const { painter } = require('./term/tty');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
// la police du site (sur vercel, public/ est servi directement par le CDN)
app.use('/fonts', express.static(path.join(__dirname, '..', 'public', 'fonts'), { maxAge: '365d', immutable: true }));
app.use(express.urlencoded({ extended: false, limit: '2kb' }));

const CLI_UA = /^(curl|wget|httpie|xh|libcurl|powershell|lynx|w3m|fetch)/i;

function isTerminal(req) {
  const f = req.query.format;
  if (f === 'txt' || f === 'text') return true;
  if (f === 'html') return false;
  if (CLI_UA.test(req.get('user-agent') || '')) return true;
  return !(req.get('accept') || '').includes('text/html');
}

app.use((req, res, next) => {
  const term = isTerminal(req);
  const color = term && !('nocolor' in req.query) && req.query.color !== '0';
  const proto = req.get('x-forwarded-proto')?.split(',')[0] || req.protocol;
  req.ctx = { term, color, c: painter(color), base: `${proto}://${req.get('host')}` };
  res.set('Vary', 'Accept, User-Agent');
  res.set('Cache-Control', 'no-store'); // sinon vercel garde en cache
  next();
});

// texte pour curl, html pour le navigateur
function send(req, res, view, args, status = 200) {
  if (req.ctx.term) {
    let txt = screens[view](req.ctx, ...args);
    txt = txt.replace(screens.WEIGHT, screens.weight(Buffer.byteLength(txt)));
    return res.status(status).type('text/plain; charset=utf-8').send(txt);
  }
  res.status(status).type('text/html; charset=utf-8').send(web[view](req.ctx, ...args));
}

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const source = (req) => (req.ctx.term ? 'terminal' : 'web');

app.get('/', h(async (req, res) => send(req, res, 'home', [await model.snapshot()])));
app.get(['/meteo', '/m%C3%A9t%C3%A9o'],h(async (req, res) => send(req, res, 'meteo', [await model.snapshot()])));
// /carte/18:00 (ou ?heure=18:00) : la sortie a une autre heure
// le chemin evite le ? que zsh prend pour un joker
app.get(['/carte', '/carte/:heure'], h(async (req, res) => {
  const asked = req.params.heure ?? req.query.heure;
  // une image du rejeu de la sortie sur le site (pas besoin de redis)
  if ('frame' in req.query) {
    const hour = sim.parseHour(asked ?? '');
    if (hour == null) return res.status(400).json({ error: 'heure invalide' });
    return res.json(web.carteFrame(sim.position(Date.now(), hour)));
  }
  const s = await model.snapshot();
  if (asked == null || asked === '') return send(req, res, 'carte', [s, { pos: s.pos }]);
  const hour = sim.parseHour(asked);
  if (hour == null) {
    const error = { ok: false, level: 'warn', title: 'Heure non reconnue', msg: `Heure invalide « ${String(asked).slice(0, 20)} ». Exemples : 18:00, 17h30, 19h.` };
    return send(req, res, 'carte', [s, { pos: s.pos, error }], 400);
  }
  send(req, res, 'carte', [s, { pos: sim.position(s.now, hour), simulated: true }]);
}));
app.get(['/checklist', '/sac'], h(async (req, res) => send(req, res, 'checklist', [await model.snapshot()])));
app.get('/missions', h(async (req, res) => send(req, res, 'missions', [await model.snapshot()])));
app.get('/eau', h(async (req, res) => send(req, res, 'eau', [await model.snapshot()])));
app.get('/qg', h(async (req, res) => send(req, res, 'qg', [await model.snapshot()])));
// le site montre l'accueil du terminal : il lui faut les donnees
app.get(['/aide', '/help'], h(async (req, res) => send(req, res, 'help', req.ctx.term ? [] : [await model.snapshot()])));

app.get('/vigilance', h(async (req, res) => {
  const [s, code] = await Promise.all([model.snapshot(), model.vigilanceChallenge()]);
  if (req.ctx.term) return send(req, res, 'vigilance', [s, code]);
  res.type('text/html; charset=utf-8').send(web.vigilance(req.ctx, s, code));
}));

app.post(['/checklist', '/sac'], h(async (req, res) => {
  const r = await model.checklistAction(req.body || {}, source(req));
  send(req, res, 'checklist', [await model.snapshot(), r], r.ok ? 200 : 400);
}));

app.post('/missions', h(async (req, res) => {
  const r = await model.missionAction(req.body || {}, source(req));
  send(req, res, 'missions', [await model.snapshot(), r], r.ok ? 200 : 400);
}));

app.post('/eau', h(async (req, res) => {
  const r = await model.waterAction(req.body || {}, source(req));
  send(req, res, 'eau', [await model.snapshot(), r], r.ok ? 200 : 400);
}));

app.post('/vigilance', h(async (req, res) => {
  const r = await model.vigilanceAction(req.body || {}, source(req));
  const s = await model.snapshot();
  if (req.ctx.term) return send(req, res, 'vigilanceResult', [s, r], r.ok ? 200 : 400);
  res.status(r.ok ? 200 : 400).type('text/html; charset=utf-8').send(web.qg(req.ctx, s, r));
}));

// /radar : image fixe (la copie enregistree du jury ne rend que les couleurs)
// /anim : la meme, animee, pour un vrai terminal
app.get(['/anim', '/radar'], h(async (req, res) => {
  if (!req.ctx.term) return res.redirect(302, '/carte');
  const s = await model.snapshot();
  res.status(200).type('text/plain; charset=utf-8');
  res.set('X-Accel-Buffering', 'no');
  res.flushHeaders();
  await anim.run(res, req.ctx, s, req.path === '/anim' && req.ctx.color);
}));

app.get('/sante', (req, res) => res.type('text/plain').send(`ok ${require('./store').backend()}\n`));

app.use((req, res) => send(req, res, 'notFound', [req.path], 404));

// adresse mal formee (400), envoi trop gros (413) : la faute du client, pas une panne
const CLIENT_ERRORS = { 400: 'Adresse ou données mal formées.', 413: 'Données envoyées trop longues.' };

app.use((err, req, res, _next) => {
  if (res.headersSent) return res.end();
  const status = CLIENT_ERRORS[err.status] ? err.status : 500;
  if (status === 500) console.error(err);
  const msg = CLIENT_ERRORS[status] || 'Erreur interne. Réessayez dans un instant.';
  res.status(status).type('text/plain; charset=utf-8').send(`${msg}\nToutes les commandes : curl -sL ${req.ctx?.base || ''}/aide\n`);
});

module.exports = app;
