// npm test  (ou BASE=https://... npm test pour le site en ligne)

const { vlen } = require('../src/term/tty');

const CURL = { 'User-Agent': 'curl/8.23.0', Accept: '*/*' };
const BROWSER = { 'User-Agent': 'Mozilla/5.0 Chrome/131', Accept: 'text/html,application/xhtml+xml,*/*;q=0.8' };
const FORM = { 'Content-Type': 'application/x-www-form-urlencoded' };
const MAX_COLS = 80;

let fails = 0;
const ok = (cond, msg) => { console.log(`${cond ? '  OK ' : '  KO '} ${msg}`); if (!cond) fails++; };

async function req(base, path, headers, body) {
  const t0 = Date.now();
  const r = await fetch(base + path, {
    headers: body ? { ...headers, ...FORM } : headers,
    method: body ? 'POST' : 'GET',
    body,
    redirect: 'manual',
    signal: AbortSignal.timeout(10000),
  });
  const text = await r.text();
  return { r, body: text, ms: Date.now() - t0 };
}

function checkText(name, { r, body, ms }, status = 200) {
  ok(r.status === status, `${name} : statut ${r.status}`);
  ok((r.headers.get('content-type') || '').startsWith('text/plain; charset=utf-8'), `${name} : text/plain; charset=utf-8`);
  ok(!/<\/?(html|body|div|p|span|a|head|script|br)\b/i.test(body), `${name} : aucune balise HTML`);
  // retour chariot et ESC[nA = nouvelle image
  const widest = Math.max(...body.split(/\n|\r|\x1b\[\d+A/).map((l) => vlen(l.replace(/\x1b\[\?25[lh]/g, ''))));
  ok(widest <= MAX_COLS, `${name} : ${widest} colonnes max`);
  ok(ms < 10000, `${name} : ${ms} ms`);
  ok(!body.includes('§POIDS§'), `${name} : poids affiché`);
}

function checkTextStatus(name, { r, body }, status) {
  ok(r.status === status, `${name} : statut ${r.status}`);
  ok((r.headers.get('content-type') || '').startsWith('text/plain') && !/<html/i.test(body), `${name} : réponse en texte`);
}

const strip = (s) => s.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, '');

async function main() {
  let base = process.env.BASE;
  let server;
  if (!base) {
    server = require('../src/app').listen(0);
    base = `http://localhost:${server.address().port}`;
  }
  console.log(`Cible : ${base}\n`);

  for (const p of ['/', '/meteo', '/carte', '/carte/18:00', '/checklist', '/missions', '/eau', '/vigilance', '/qg', '/aide', '/radar', '/anim', '/?nocolor', '/carte?nocolor', '/anim?nocolor']) {
    checkText(`GET ${p}`, await req(base, p, CURL));
  }
  checkText('GET /inexistant', await req(base, '/inexistant', CURL), 404);
  checkText('GET /carte/25:00', await req(base, '/carte/25:00', CURL), 400);

  const home = strip((await req(base, '/', CURL)).body);
  ok(['/meteo', '/carte', '/checklist', '/missions', '/eau', '/vigilance', '/qg'].every((p) => home.includes(p)), 'Accueil : liste des commandes');

  // carte : a 18:00 l'explorateur fait le releve a la station meteo
  const carte = strip((await req(base, '/carte/18:00', CURL)).body);
  ok(carte.includes('Pause : Station météo') && carte.includes('▲') && carte.includes('@'), 'Carte 18:00 : explorateur à la station météo');
  ok(strip((await req(base, '/carte?heure=17h30', CURL)).body).includes('simulation à 17:30'), 'Carte : ?heure=17h30 accepté');
  const webCarte = (await req(base, '/carte/18:00', BROWSER)).body;
  ok(webCarte.includes('class="map"') && webCarte.includes('Pause : Station météo'), 'Carte web : même position');
  ok(home.includes('███') && /namib cockpit/i.test(home), 'Accueil : nom en ASCII et en clair');
  ok(/Le propos[^\n]*\n(│[^\n]*\n){3}╰/.test(home), 'Accueil : propos en 3 lignes');
  ok(!/\x1b\[\d+A/.test((await req(base, '/radar', CURL)).body), 'Radar fixe : aucun déplacement de curseur (copie enregistrée)');

  // erreurs du client : en texte, pas en 500
  checkTextStatus('GET /carte/%E0', await req(base, '/carte/%E0', CURL), 400);
  checkTextStatus('POST 5 Ko', await req(base, '/checklist', CURL, 'item=' + 'x'.repeat(5000)), 413);

  // terminal -> web
  await req(base, '/checklist', CURL, 'retirer=radio');
  const post = await req(base, '/checklist', CURL, 'item=radio');
  checkText('POST /checklist item=radio', post);
  const webCl = (await req(base, '/checklist', BROWSER)).body;
  ok(/name="retirer" value="radio"/.test(webCl), 'Radio cochée en terminal visible côté web');

  // web -> terminal
  const wpost = await req(base, '/missions', BROWSER, 'tache=panneaux');
  ok(wpost.r.status === 200 && wpost.body.startsWith('<!DOCTYPE html>'), 'POST web /missions : page HTML');
  const tMissions = strip((await req(base, '/missions', CURL)).body);
  ok(/● faite\s+panneaux/.test(tMissions), 'Mission validée sur le web visible côté terminal');

  // eau : terminal -> web
  const drunk = async () => Number((await req(base, '/eau', BROWSER)).body.match(/Bu aujourd’hui<\/span><b>([\d,]+)/)?.[1].replace(',', '.'));
  const before = await drunk();
  checkText('POST /eau cl=50', await req(base, '/eau', CURL, 'cl=50'));
  const after = await drunk();
  ok(Math.abs(after - before - 0.5) < 1e-9, `Eau bue en terminal visible côté web (${before} L -> ${after} L)`);
  checkText('POST /eau cl=33', await req(base, '/eau', CURL, 'cl=33'), 400);

  // vigilance
  const vg = strip((await req(base, '/vigilance', CURL)).body);
  const code = vg.match(/code=(\d{4})/)?.[1];
  ok(!!code, `Vigilance : code émis (${code})`);
  const vr = await req(base, '/vigilance', CURL, `code=${code}&etat=ok`);
  checkText('POST /vigilance', vr);
  ok(strip(vr.body).includes('EXPLORATEUR VIGILANT'), 'Vigilance : réponse rapide acceptée');
  const qgWeb = (await req(base, '/qg', BROWSER)).body;
  ok(qgWeb.includes('réflexes vifs'), 'Contrôle terminal visible au QG web');

  // erreurs
  checkText('POST item inconnu', await req(base, '/checklist', CURL, 'item=licorne'), 400);
  checkText('POST etat inconnu', await req(base, '/vigilance', CURL, 'etat=dodo'), 400);

  const html = await req(base, '/', BROWSER);
  ok(/http-equiv="refresh"/.test(html.body), 'Cockpit web : rafraîchissement automatique');
  ok(html.body.startsWith('<!DOCTYPE html>') && (html.r.headers.get('content-type') || '').includes('text/html'), 'Navigateur : site HTML normal');

  server?.close();
  console.log(fails ? `\n${fails} echec(s)` : '\nTout est vert.');
  process.exit(fails ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(1); });
