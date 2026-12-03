// Une seule application, deux clients :
//   navigateur (Accept: text/html)  -> pages HTML   (src/web)
//   curl, wget, httpie...           -> texte 78 col (src/term)

const express = require('express');
const model = require('./model');
const web = require('./web/pages');
const screens = require('./term/screens');
const anim = require('./term/anim');
const { painter } = require('./term/tty');

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', true);
app.use(express.urlencoded({ extended: false, limit: '2kb' }));

const CLI_UA = /^(curl|wget|httpie|xh|libcurl|powershell|lynx|w3m|fetch)/i;

function isTerminal(req) {
  const f = req.query.format;
  if (f === 'txt' || f === 'text') return true;
  if (f === 'html') return false;
  if (CLI_UA.test(req.get('user-agent') || '')) return true;
  return !(req.get('accept') || '').includes('text/html');
}

// Contexte commun : client detecte, URL publique, couleurs.
app.use((req, res, next) => {
  const term = isTerminal(req);
  const color = term && !('nocolor' in req.query) && req.query.color !== '0';
  const proto = req.get('x-forwarded-proto')?.split(',')[0] || req.protocol;
  req.ctx = { term, color, c: painter(color), base: `${proto}://${req.get('host')}` };
  res.set('Vary', 'Accept, User-Agent');
  res.set('Cache-Control', 'no-store'); // l'etat change : jamais de cache CDN
  next();
});

const fmtKo = (n) => `${(n / 1024).toFixed(1).replace('.', ',')} Ko`.padEnd(screens.WEIGHT.length);

// Envoie le meme ecran au bon client. `args` = donnees passees aux deux rendus.
function send(req, res, view, args, status = 200) {
  if (req.ctx.term) {
    let txt = screens[view](req.ctx, ...args);
    txt = txt.replace(screens.WEIGHT, fmtKo(Buffer.byteLength(txt)));
    return res.status(status).type('text/plain; charset=utf-8').send(txt);
  }
  res.status(status).type('text/html; charset=utf-8').send(web[view](req.ctx, ...args));
}

const h = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const source = (req) => (req.ctx.term ? 'terminal' : 'web');

// ------------------------------------------------------------- les ecrans --
app.get('/', h(async (req, res) => send(req, res, 'home', [await model.snapshot()])));
app.get(['/meteo', '/météo'], h(async (req, res) => send(req, res, 'meteo', [await model.snapshot()])));
app.get(['/checklist', '/sac'], h(async (req, res) => send(req, res, 'checklist', [await model.snapshot()])));
app.get('/missions', h(async (req, res) => send(req, res, 'missions', [await model.snapshot()])));
app.get('/qg', h(async (req, res) => send(req, res, 'qg', [await model.snapshot()])));
app.get(['/aide', '/help'], (req, res) => send(req, res, 'help', []));

app.get('/vigilance', h(async (req, res) => {
  const [s, code] = await Promise.all([model.snapshot(), model.vigilanceChallenge()]);
  if (req.ctx.term) return send(req, res, 'vigilance', [s, code]);
  res.type('text/html; charset=utf-8').send(web.vigilance(req.ctx, s, code));
}));

// ------------------------------------------------------------ les actions --
// Meme route, meme action, que la requete vienne de curl -d ou d'un formulaire.
app.post(['/checklist', '/sac'], h(async (req, res) => {
  const r = await model.checklistAction(req.body || {}, source(req));
  send(req, res, 'checklist', [await model.snapshot(), r], r.ok ? 200 : 400);
}));

app.post('/missions', h(async (req, res) => {
  const r = await model.missionAction(req.body || {}, source(req));
  send(req, res, 'missions', [await model.snapshot(), r], r.ok ? 200 : 400);
}));

app.post('/vigilance', h(async (req, res) => {
  const r = await model.vigilanceAction(req.body || {}, source(req));
  const s = await model.snapshot();
  if (req.ctx.term) return send(req, res, 'vigilanceResult', [s, r], r.ok ? 200 : 400);
  // Cote web : retour sur la page QG, qui montre le controle recu.
  res.status(r.ok ? 200 : 400).type('text/html; charset=utf-8').send(web.qg(req.ctx, s, r));
}));

// ---------------------------------------------------------------- bonus --
app.get('/anim', h(async (req, res) => {
  const s = await model.snapshot();
  if (!req.ctx.term) return res.redirect(302, '/');
  res.status(200).type('text/plain; charset=utf-8');
  res.set('X-Accel-Buffering', 'no');
  res.flushHeaders();
  await anim.run(res, req.ctx, s);
}));

app.get('/sante', (req, res) => res.type('text/plain').send(`ok ${require('./store').backend}\n`));

app.use((req, res) => send(req, res, 'notFound', [req.path], 404));

app.use((err, req, res, _next) => {
  console.error(err);
  if (res.headersSent) return res.end();
  res.status(500).type('text/plain; charset=utf-8').send('Erreur interne. Réessayez dans un instant.\n');
});

module.exports = app;
