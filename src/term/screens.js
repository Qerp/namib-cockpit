const T = require('./tty');
const { content } = require('../model');
const sim = require('../sim');
const map = require('../map');

const W = T.WIDTH;
const IN = W - 4;
const APP = content.app;

// remplace par le poids de la reponse (app.js, anim.js)
const WEIGHT = '§POIDS§';
// toujours 16 colonnes : on complete avec le trait de la regle
const weight = (bytes) => ` poids ${(bytes / 1024).toFixed(1).replace('.', ',')} Ko `.padStart(16, '─');
const fr = (n) => String(n).replace('.', ',');

const LV = {
  ok: { color: 'green', bg: 'bgGreen', label: 'OK', icon: '●' },
  info: { color: 'cyan', bg: 'bgCyan', label: 'INFO', icon: '●' },
  warn: { color: 'yellow', bg: 'bgYellow', label: 'ATTENTION', icon: '▲' },
  alert: { color: 'red', bg: 'bgRed', label: 'ALERTE', icon: '■' },
};
const tag = (c, level) => c.bold[LV[level].bg].black(T.center(LV[level].label, 11));

function header(ctx, crumb, right = '') {
  const { c } = ctx;
  const left = ` NAMIB  ›  ${crumb} `;
  const r = right ? ` ${right} ` : '';
  const fill = ' '.repeat(Math.max(1, W - T.vlen(left) - T.vlen(r)));
  return ['', c.bold.inverse.yellow(left + fill + r), ''];
}

function nav(ctx) {
  const { c } = ctx;
  const items = ['/', '/meteo', '/carte', '/checklist', '/missions', '/eau', '/vigilance', '/qg', '/aide'];
  const line = items.map((p) => c.bold.cyan(p)).join('  ');
  return ['', c.gray('─'.repeat(W - 18) + WEIGHT + '──'), ' ' + line, ''];
}

const cmd = (ctx, path, data) => {
  const { c } = ctx;
  return c.gray('$ ') + c.bold('curl -sL ') + (data ? c.yellow(data + ' ') : '') + c.cyan(ctx.base + path);
};

function flash(ctx, res) {
  if (!res) return [];
  const { c } = ctx;
  const lv = LV[res.level] || LV.info;
  return [...T.box(c, T.wrap(res.msg, IN - 2).map((l, i) => (i ? '  ' : c.bold[lv.color](lv.icon + ' ')) + c.bold(l)), { title: res.title || (res.ok ? 'Action enregistrée' : 'Action refusée'), color: lv.color }), ''];
}

function hhmm(t) {
  const d = new Date(t + APP.utcOffset * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
}
function ago(now, t) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return `il y a ${Math.round(s / 86400)} j`;
}
const src = (c, s) => (s === 'terminal' ? c.bmagenta(T.padEnd('▌terminal', 9)) : c.bblue(T.padEnd('▌web', 9)));
const out = (lines) => lines.join('\n') + '\n';

function gauge(c, v, [warn, alert], color = 'green') {
  return v >= alert ? 'red' : v >= warn ? 'yellow' : color;
}

function metric(c, label, value, unit, frac, color) {
  return T.padEnd(c.gray(label), 12) + c.bold[color](T.padStart(T.fr(value), 5)) + ' ' + T.padEnd(c.gray(unit), 5) + T.bar(c, frac, 12, color);
}

function decisionLine(ctx, d) {
  const { c } = ctx;
  return d.go
    ? c.bold.bgGreen.black(' SORTIE AUTORISÉE ') + ' ' + c.green('conditions réunies, sac complet')
    : c.bold.bgRed.bwhite(' SORTIE DÉCONSEILLÉE ') + ' ' + c.red(T.trunc(d.reasons.join(', '), IN - 22));
}

function home(ctx, s) {
  const { c } = ctx;
  const m = s.sensors;
  const L = [''];
  const colors = ['byellow', 'byellow', 'yellow', 'yellow', 'bred', 'red'];
  APP.banner.forEach((b, i) => {
    const side = APP.bannerSide[i] || '';
    const sideC = i === 1 ? c.bold.bwhite(side) : c.gray(side);
    L.push('  ' + c[colors[i]](T.padEnd(b, 42)) + ' ' + sideC);
  });
  const dune = '▁▂▃▄▅▆▇▆▅▄▃▂▁▁▂▃▄▅▄▃▂▁▁▁▂▃▄▅▆▅▄▃▂▁';
  L.push(c.yellow(dune.repeat(3).slice(0, W)));
  L.push('');

  L.push(...T.box(c, APP.pitch.flatMap((p) => T.wrap(p, IN)), { title: 'Le propos', color: 'yellow' }));
  L.push('');

  const left = [
    metric(c, 'Air', m.air, '°C', m.air / 50, gauge(c, m.air, [36, 42])),
    metric(c, 'Sol', m.ground, '°C', m.ground / 75, gauge(c, m.ground, [50, 62])),
    metric(c, 'Humidité', m.humidity, '%', m.humidity / 100, 'cyan'),
    metric(c, 'Vent', m.wind, 'km/h', m.wind / 60, gauge(c, m.wind, [25, 34], 'cyan')),
  ];
  const right = [
    metric(c, 'Pouls', m.pulse, 'bpm', m.pulse / 140, gauge(c, m.pulse, [95, 110])),
    metric(c, 'Corps', m.bodyTemp, '°C', (m.bodyTemp - 35) / 5, gauge(c, m.bodyTemp, [37.5, 37.8])),
    metric(c, 'Hydratation', m.hydration, '%', m.hydration / 100, m.hydration < 75 ? 'yellow' : 'green'),
    metric(c, 'Batterie', m.battery, '%', m.battery / 100, m.battery < 30 ? 'red' : 'green'),
  ];
  const cockpit = left.map((l, i) => T.padEnd(l, 36) + ' ' + c.gray('│') + ' ' + right[i]);
  cockpit.push('');
  cockpit.push(decisionLine(ctx, s.decision));
  for (const a of s.alerts.slice(0, 3)) {
    cockpit.push(c.bold[LV[a.level].color](LV[a.level].icon + ' ' + a.title) + c.gray(' : ' + T.trunc(a.text, IN - 5 - T.vlen(a.title))));
  }
  if (s.alerts.length > 3) cockpit.push(c.gray(`  + ${s.alerts.length - 3} autre(s) alerte(s) : /qg`));
  L.push(...T.box(c, cockpit, { title: `Cockpit · ${m.clock} heure locale · capteurs en direct`, color: LV[s.level].color }));
  L.push('');

  const rows = [
    ['/meteo', '', 'Météo, courbe du jour, prévisions'],
    ['/carte', '', `Carte de la sortie : ${s.pos.text.charAt(0).toLowerCase() + s.pos.text.slice(1)}`],
    ['/checklist', '', `Sac de sortie : ${s.checklist.count}/${s.checklist.total} éléments vérifiés`],
    ['/checklist', '-d item=radio', 'Cocher un élément du sac (action)'],
    ['/missions', '', `Missions du jour : ${s.missions.count}/${s.missions.total} faites`],
    ['/eau', '-d cl=50', `Boire (action) : ${s.water.litres} L / ${s.water.goalL} L aujourd’hui`],
    ['/vigilance', '', 'Test de vigilance chronométré, relayé au QG'],
    ['/qg', '', 'Vue du QG : position, alertes, journal'],
    ['/radar', '', 'Radar du camp : robots, hélisurface, serpent'],
    ['/anim', '', 'Le même radar, animé (3 s, en direct)'],
    ['/aide', '', 'Toutes les commandes'],
  ];
  const lines = rows.map(([p, d, txt]) => {
    const l = (d ? c.yellow(d) + ' ' : '') + c.bold.cyan(p);
    return c.yellow('▸ ') + T.padEnd(l, 26) + ' ' + T.trunc(txt, IN - 2 - 27);
  });
  lines.push('', c.gray('Exemple :'), cmd(ctx, '/checklist', '-d item=radio'));
  L.push(...T.box(c, lines, { title: 'Commandes', color: 'cyan' }));
  L.push(' ' + c.gray('Sous Windows : ') + c.bold('curl.exe') + c.gray('.  Sans couleurs : ajoutez ') + c.bold('?nocolor') + c.gray(' à l’adresse.'));
  L.push(...nav(ctx));
  return out(L);
}

const SPARK = '▁▂▃▄▅▆▇█';
function meteo(ctx, s) {
  const { c } = ctx;
  const m = s.sensors;
  const L = header(ctx, 'Météo', `${m.clock} heure locale`);
  L.push(...T.box(c, [
    `${c.gray('Air')} ${c.bold.byellow(T.fr(m.air) + ' °C')}   ${c.gray('Sol')} ${c.bold.bred(T.fr(m.ground) + ' °C')}   ${c.gray('Humidité')} ${c.bold(m.humidity + ' %')}   ${c.gray('Vent')} ${c.bold(m.wind + ' km/h')}   ${c.gray('UV')} ${c.bold(String(m.uv))}`,
  ], { title: 'Maintenant au camp', color: 'yellow' }));
  L.push('');

  // 3 caracteres par heure
  const H = s.hourly;
  const lo = Math.min(...H), hi = Math.max(...H);
  const now = Math.floor(m.hour);
  const rowsN = 4;
  L.push(' ' + c.bold('Température de l’air aujourd’hui') + c.gray(`  min ${T.fr(lo)} °C · max ${T.fr(hi)} °C`));
  for (let r = rowsN - 1; r >= 0; r--) {
    let line = '';
    H.forEach((v, h) => {
      const lvl = ((v - lo) / (hi - lo || 1)) * rowsN * 8;
      const cell = Math.max(0, Math.min(8, Math.round(lvl - r * 8)));
      const ch = cell <= 0 ? (r === 0 ? '▁' : ' ') : SPARK[cell - 1];
      const color = h === now ? 'bwhite' : v >= 42 ? 'red' : v >= 36 ? 'yellow' : 'cyan';
      line += c[color](ch.repeat(3));
    });
    L.push('   ' + line);
  }
  let axis = '';
  for (let h = 0; h < 24; h += 3) axis += T.padEnd(`${h}h`, 9);
  L.push('   ' + c.gray(axis.trimEnd()));
  L.push('   ' + c.bwhite('███') + c.gray(' = heure actuelle   ') + c.cyan('███') + c.gray(' < 36 °C   ') + c.yellow('███') + c.gray(' 36-42 °C   ') + c.red('███') + c.gray(' > 42 °C'));
  L.push('');

  L.push(' ' + c.bold('Prévisions'));
  L.push(c.gray(' ' + T.padEnd('Jour', 13) + T.padEnd('Ciel', 18) + T.padEnd('Min', 6) + T.padEnd('Max', 6) + T.padEnd('Amplitude', 14) + T.padEnd('Vent', 9) + 'Risque'));
  L.push(' ' + T.rule(c, '─', 'gray', W - 2));
  for (const f of s.forecast) {
    const riskC = f.risk === 'élevé' ? 'red' : f.risk === 'modéré' ? 'yellow' : 'green';
    const skyC = f.sand ? 'bred' : f.max >= 46 ? 'byellow' : 'yellow';
    // echelle 10 a 50 °C
    const scale = (v) => Math.round(((v - 10) / 40) * 12);
    const a = scale(f.min), b = scale(f.max);
    const amp = c.gray('·'.repeat(a)) + c.cyan('▐') + c.yellow('█'.repeat(Math.max(0, b - a - 1))) + c.gray('·'.repeat(Math.max(0, 12 - b)));
    L.push(' ' + c.bold(T.padEnd(f.label, 13)) + c[skyC](T.padEnd(f.sky, 18)) + c.cyan(T.padEnd(f.min + '°', 6)) + c.bold.byellow(T.padEnd(f.max + '°', 6)) + T.padEnd(amp, 14) + T.padEnd(f.wind + ' km/h', 9) + c.bold[riskC](f.risk));
  }
  const storm = s.forecast.find((f) => f.sand);
  L.push('');
  L.push(' ' + (storm ? c.bred('▲ ') + c.bold(`Tempête de sable prévue (${storm.label.toLowerCase()}) : protéger panneaux et abri.`) : c.green('● ') + c.gray('Pas de tempête de sable prévue sur 4 jours.')));
  L.push(...nav(ctx));
  return out(L);
}

function checklist(ctx, s, res) {
  const { c } = ctx;
  const cl = s.checklist;
  const L = header(ctx, 'Sac de sortie', `${cl.count}/${cl.total} vérifiés`);
  L.push(...flash(ctx, res));
  const pctOk = cl.count / cl.total;
  L.push(' ' + c.gray('Préparation ') + T.bar(c, pctOk, 50, pctOk === 1 ? 'green' : 'yellow') + ' ' + c.bold(T.pct(pctOk)));
  L.push('');
  let cat = '';
  for (const it of cl.items) {
    if (it.cat !== cat) {
      cat = it.cat;
      L.push(' ' + c.bold.byellow(cat));
    }
    const box = it.checked ? c.bold.bgreen('[■]') : it.critical ? c.bold.bred('[ ]') : c.gray('[ ]');
    const label = it.checked ? c.white(it.label) : c.bold(it.label);
    const crit = it.critical ? c.red('*') : ' ';
    L.push(`  ${box} ${crit}${c.cyan(T.padEnd(it.id, 9))} ${T.padEnd(label, 27)} ${c.gray(T.trunc(it.detail, W - 46))}`);
  }
  L.push('');
  L.push(' ' + c.red('*') + c.gray(' = critique : obligatoire pour partir'));
  L.push(' ' + decisionLine(ctx, s.decision));
  L.push('');
  L.push(' ' + c.gray('Cocher, retirer, tout revérifier :'));
  L.push(' ' + cmd(ctx, '/checklist', '-d item=radio'));
  L.push(' ' + cmd(ctx, '/checklist', '-d retirer=radio'));
  L.push(' ' + cmd(ctx, '/checklist', '-d reset=1'));
  L.push(...nav(ctx));
  return out(L);
}

function missions(ctx, s, res) {
  const { c } = ctx;
  const mi = s.missions;
  const L = header(ctx, 'Missions du jour', `${mi.count}/${mi.total} faites`);
  L.push(...flash(ctx, res));
  let marker = false;
  const nowH = s.sensors.hour;
  for (const m of mi.items) {
    const [hh, mm] = m.at.split(':').map(Number);
    if (!marker && hh + mm / 60 > nowH) {
      L.push(' ' + c.bold.bwhite(`  ${s.sensors.clock} `) + c.bwhite('━━ maintenant ' + '━'.repeat(W - 24)));
      marker = true;
    }
    const st = m.done ? c.bold.bgreen('● faite    ') : m.late ? c.bold.bred('■ en retard') : c.gray('○ à venir  ');
    const pipe = m.done ? c.green('┃') : m.late ? c.red('┃') : c.gray('┃');
    L.push(`  ${c.bold(m.at)} ${pipe} ${st} ${c.cyan(T.padEnd(m.id, 9))} ${T.trunc(m.label, W - 37)}`);
  }
  if (!marker) L.push(' ' + c.bold.bwhite(`  ${s.sensors.clock} `) + c.bwhite('━━ maintenant ' + '━'.repeat(W - 24)));
  L.push('');
  L.push(' ' + c.gray('Progression ') + T.bar(c, mi.count / mi.total, 50, 'green') + ' ' + c.bold(T.pct(mi.count / mi.total)));
  L.push('');
  L.push(' ' + c.gray('Valider une mission, ou la rouvrir :'));
  L.push(' ' + cmd(ctx, '/missions', '-d tache=panneaux'));
  L.push(' ' + cmd(ctx, '/missions', '-d annuler=panneaux'));
  L.push(' ' + c.gray('Les missions repartent à zéro chaque jour à minuit, heure du Namib.'));
  L.push(...nav(ctx));
  return out(L);
}

const DIGITS = {
  0: ['█▀█', '█ █', '█▄█'], 1: ['▄█ ', ' █ ', '▄█▄'], 2: ['▀▀█', '█▀▀', '█▄▄'], 3: ['▀▀█', ' ▀█', '▄▄█'], 4: ['█ █', '▀▀█', '  █'],
  5: ['█▀▀', '▀▀█', '▄▄█'], 6: ['█▀▀', '█▀█', '█▄█'], 7: ['▀▀█', '  █', '  █'], 8: ['█▀█', '█▀█', '█▄█'], 9: ['█▀█', '▀▀█', '▄▄█'],
};
const bigDigits = (code) => [0, 1, 2].map((r) => [...code].map((d) => DIGITS[d][r]).join('  '));

function history(ctx, s, n = 5) {
  const { c } = ctx;
  if (!s.vigil.history.length) return ['   ' + c.gray('Aucun contrôle reçu pour l’instant.')];
  return s.vigil.history.slice(0, n).map((v) =>
    `   ${c.gray(hhmm(v.t))}  ${src(c, v.s)} ${tag(c, v.level)} ${T.padEnd(content.etats[v.etat]?.label || v.etat, 12)} ${c.gray(T.trunc(v.reaction + (v.delay != null ? ` (${v.delay} s)` : ''), 30))}`);
}

function vigilance(ctx, s, code) {
  const { c } = ctx;
  const L = header(ctx, 'Contrôle de vigilance', 'relayé au QG');
  L.push(' ' + c.bold('Le QG vérifie que l’explorateur reste vif.') + c.gray(' Répondez avec ce code :'));
  L.push('');
  for (const r of bigDigits(code)) L.push(T.center(c.bold.byellow(r)));
  L.push('');
  L.push(' ' + c.gray('Le chronomètre tourne : plus vous répondez vite, meilleur est le score.'));
  L.push(' ' + cmd(ctx, '/vigilance', `-d code=${code} -d etat=ok`));
  L.push('');
  L.push(' ' + c.gray('États possibles :'));
  for (const [k, v] of Object.entries(content.etats)) L.push('   ' + c.bold[LV[v.level].color](T.padEnd(`etat=${k}`, 14)) + c.gray(v.label));
  L.push('');
  L.push(' ' + c.bold('Derniers contrôles reçus par le QG'));
  L.push(...history(ctx, s));
  L.push(...nav(ctx));
  return out(L);
}

function vigilanceResult(ctx, s, res) {
  const { c } = ctx;
  const L = header(ctx, 'Contrôle de vigilance', 'transmis');
  const e = res.entry;
  if (!e) {
    L.push(...flash(ctx, res));
    L.push(' ' + cmd(ctx, '/vigilance'));
    L.push(...nav(ctx));
    return out(L);
  }
  const lv = LV[e.level];
  const big = e.etat === 'malaise' ? 'ALERTE TRANSMISE AU QG' : e.level === 'ok' ? 'EXPLORATEUR VIGILANT' : 'VIGILANCE À SURVEILLER';
  L.push(' ' + c.bold[lv.bg][e.level === 'alert' ? 'bwhite' : 'black'](T.center(big, W - 2)));
  L.push('');
  L.push(...T.box(c, [
    T.padEnd(c.gray('État déclaré'), 18) + c.bold(content.etats[e.etat].label),
    T.padEnd(c.gray('Temps de réaction'), 18) + (e.delay != null ? c.bold[lv.color](`${e.delay} s`) + c.gray(' : ' + e.reaction) : c.gray(e.reaction)),
    T.padEnd(c.gray('Reçu par le QG'), 18) + c.bold(hhmm(e.t)) + c.gray(' heure locale, via ') + c.bold(e.s),
    ...(e.etat === 'malaise' ? ['', c.bold.red('QrX16 se tient prêt au retour automatique vers le camp.')] : []),
  ], { title: 'Rapport', color: lv.color }));
  L.push('');
  L.push(' ' + c.bold('Historique') + c.gray('  (aussi visible sur le site, page QG)'));
  L.push(...history(ctx, s));
  L.push('');
  L.push(' ' + c.gray('Nouveau test : ') + cmd(ctx, '/vigilance'));
  L.push(...nav(ctx));
  return out(L);
}

function qg(ctx, s) {
  const { c } = ctx;
  const L = header(ctx, 'QG Star Command', 'suivi à distance');
  const v = s.vigil.last;
  const status = [
    T.padEnd(c.gray('Statut'), 16) + tag(c, s.level) + ' ' + c.gray(`${s.alerts.length} alerte(s) active(s)`),
    T.padEnd(c.gray('Position'), 16) + c.bold(`${s.pos.lat}, ${s.pos.lon}`) + c.gray(s.pos.km ? `  à ${fr(s.pos.km)} km du camp` : '  au camp'),
    T.padEnd(c.gray('Sortie'), 16) + c.bold(s.pos.text) + c.gray(s.pos.out ? ` (${fr(s.pos.doneKm)}/${fr(s.pos.totalKm)} km)` : ''),
    T.padEnd(c.gray('Vigilance'), 16) + (v ? c.bold(content.etats[v.etat].label) + c.gray(`, ${v.reaction}, ${ago(s.now, v.t)}`) : c.yellow('aucun contrôle reçu')),
    T.padEnd(c.gray('Sac de sortie'), 16) + T.bar(c, s.checklist.count / s.checklist.total, 20, 'green') + c.gray(` ${s.checklist.count}/${s.checklist.total}`),
    T.padEnd(c.gray('Missions'), 16) + T.bar(c, s.missions.count / s.missions.total, 20, 'cyan') + c.gray(` ${s.missions.count}/${s.missions.total}`),
    T.padEnd(c.gray('Constantes'), 16) + c.bold(`${s.sensors.pulse} bpm · ${T.fr(s.sensors.bodyTemp)} °C · hydratation ${s.sensors.hydration} %`),
  ];
  L.push(...T.box(c, status, { title: `Explorateur ${APP.explorer}`, color: LV[s.level].color }));
  L.push('');
  L.push(' ' + c.bold('Alertes actives'));
  if (!s.alerts.length) L.push('   ' + c.green('● Aucune alerte.'));
  for (const a of s.alerts) {
    const lines = T.wrap(a.text, W - 17);
    L.push('   ' + tag(c, a.level) + ' ' + c.bold(T.trunc(a.title, W - 17)));
    for (const l of lines) L.push(' '.repeat(15) + c.gray(l));
  }
  L.push('');
  L.push(' ' + c.bold('Journal') + c.gray('  (le web et le terminal écrivent au même endroit)'));
  if (!s.log.length) L.push('   ' + c.gray('Rien pour l’instant. Essayez : ') + c.bold('curl -sL -d item=radio …/checklist'));
  for (const e of s.log.slice(0, 8)) {
    L.push(`   ${c.gray(hhmm(e.t))}  ${src(c, e.s)} ${c[LV[e.level]?.color || 'white'](T.trunc(e.text, W - 21))}`);
  }
  L.push(...nav(ctx));
  return out(L);
}

function help(ctx) {
  const { c } = ctx;
  const L = header(ctx, 'Aide');
  const rows = [
    ['', '/', 'Cockpit : constantes, alertes, décision'],
    ['', '/meteo', 'Météo, courbe du jour, prévisions'],
    ['', '/carte', 'Carte de la sortie, position en direct'],
    ['', '/carte/18:00', 'La sortie à une autre heure'],
    ['', '/checklist', 'Sac de sortie'],
    ['-d item=ID', '/checklist', 'Cocher un élément (ex. radio)'],
    ['-d retirer=ID', '/checklist', 'Le retirer du sac'],
    ['-d reset=1', '/checklist', 'Tout revérifier'],
    ['', '/missions', 'Missions et protocoles du jour'],
    ['-d tache=ID', '/missions', 'Valider une mission'],
    ['', '/eau', 'Hydratation et eau bue aujourd’hui'],
    ['-d cl=50', '/eau', 'Boire (25, 50, 75 ou 100 cl)'],
    ['', '/vigilance', 'Obtenir un code de vigilance'],
    ['-d code=N -d etat=ok', '/vigilance', 'Répondre (ok, fatigue, malaise)'],
    ['', '/qg', 'Vue du QG et journal'],
    ['', '/radar', 'Radar du camp : robots, serpent'],
    ['', '/anim', 'Le même radar, animé (3 s)'],
  ];
  L.push(...T.box(c, rows.map(([d, p, t]) => T.padEnd(c.yellow(d), 21) + ' ' + T.padEnd(c.bold.cyan(p), 12) + ' ' + c.gray(T.trunc(t, IN - 35))), { title: 'curl -sL [options] URL/chemin', color: 'cyan' }));
  L.push(' ' + c.gray('URL = ') + c.cyan(ctx.base));
  L.push('');
  L.push(...T.box(c, [
    c.bold('?nocolor') + c.gray('    à la fin d’une adresse : affichage sans couleurs'),
    c.bold('curl.exe') + c.gray('    sous Windows PowerShell, au lieu de curl'),
    c.bold('| less -R') + c.gray('   pour faire défiler un écran long'),
    c.bold('chcp 65001') + c.gray('  si les cadres s’affichent mal sous Windows'),
    c.bold('"…?nocolor"') + c.gray(' entre guillemets sous zsh (Mac), à cause du ?'),
    c.gray('Dans un navigateur, la même adresse affiche le site web,'),
    c.gray('avec les mêmes données : une action ici se voit là-bas.'),
  ], { title: 'Astuces', color: 'yellow' }));
  L.push(...nav(ctx));
  return out(L);
}

function eau(ctx, s, res) {
  const { c } = ctx;
  const w = s.water;
  const L = header(ctx, 'Eau', `${w.litres} L / ${w.goalL} L aujourd’hui`);
  L.push(...flash(ctx, res));
  const hColor = w.hydration < 75 ? 'red' : w.hydration < 85 ? 'yellow' : 'green';
  const dayFrac = Math.min(1, w.totalL / w.goalL);
  const since = w.last ? `${ago(s.now, w.last.t)} (${w.last.cl} cl)` : 'rien depuis ce matin';
  L.push(...T.box(c, [
    T.padEnd(c.gray('Hydratation'), 16) + T.bar(c, w.hydration / 100, 40, hColor) + ' ' + c.bold[hColor](T.padStart(w.hydration + ' %', 6)),
    T.padEnd(c.gray('Bu aujourd’hui'), 16) + T.bar(c, dayFrac, 40, 'cyan') + ' ' + c.bold.cyan(T.padStart(w.litres + ' L', 6)),
    T.padEnd(c.gray('Dernier verre'), 16) + c.bold(since),
    T.padEnd(c.gray('Air'), 16) + c.bold(T.fr(s.sensors.air) + ' °C') + c.gray(`  ·  objectif ${w.goalL} L par jour dans le désert`),
  ], { title: 'Hydratation', color: hColor }));
  L.push('');
  L.push(' ' + c.bold('Boire') + c.gray('  (chaque verre remonte l’hydratation pendant 1 h 30)'));
  for (const cl of content.eau.sizes) L.push('   ' + cmd(ctx, '/eau', `-d cl=${cl}`));
  L.push('');
  L.push(' ' + c.bold('Aujourd’hui'));
  if (!w.today.length) L.push('   ' + c.gray('Aucun verre enregistré.'));
  for (const d of w.today.slice(0, 6)) {
    L.push(`   ${c.gray(hhmm(d.t))}  ${src(c, d.s)} ${c.bold.cyan(T.padStart(d.cl + ' cl', 6))}  ${c.cyan('█'.repeat(Math.round(d.cl / 25)))}`);
  }
  if (w.today.length > 6) L.push('   ' + c.gray(`+ ${w.today.length - 6} autre(s)`));
  L.push(...nav(ctx));
  return out(L);
}

// couleurs des cases de la carte (voir src/map.js)
const MAP_COLORS = {
  dune: 'yellow', lee: 'gray', sand: '', todo: 'bwhite', done: 'bold.bgreen', stop: 'bold.byellow', stopdone: 'bold.bgreen',
  camp: 'bold.bwhite', me: 'bold.bgMagenta.bwhite', robot: 'bold.bcyan', sentinel: 'bold.bblue', heli: 'bold.byellow', snake: 'bold.bred',
};
const paint = (c, k, s) => (MAP_COLORS[k] ? MAP_COLORS[k].split('.').reduce((p, n) => p[n], c)(s) : s);
// un seul code couleur par suite de cases du meme genre : 3 fois moins d'octets
function paintRow(c, row) {
  let out = '', k = null, buf = '';
  for (const x of row) {
    if (x.k !== k) {
      out += buf && paint(c, k, buf);
      k = x.k;
      buf = '';
    }
    buf += x.ch;
  }
  return out + (buf && paint(c, k, buf));
}
const STATE = { avant: ['○', 'gray'], marche: ['●', 'bgreen'], pause: ['●', 'bcyan'], rentre: ['■', 'bwhite'] };

function carte(ctx, s, view) {
  const { c } = ctx;
  const { pos } = view;
  const L = header(ctx, 'Carte de la sortie', view.simulated ? `simulation à ${pos.clock}` : `${pos.clock} heure locale`);
  L.push(...flash(ctx, view.error));
  const m = map.build(pos, { w: 50, h: 17, snake: s.snake });
  const stops = sim.STOPS;

  const legend = [c.bold('Étapes')];
  stops.forEach((p, i) => {
    const sym = i === 0 ? paint(c, 'camp', '▲') : i === stops.length - 1 ? ' ' : paint(c, i <= pos.stop && pos.done > 0 ? 'stopdone' : 'stop', String(i));
    const label = i === stops.length - 1 ? c.gray('retour') : p.label;
    legend.push(sym + ' ' + T.padEnd(label, 15) + ' ' + c.gray(i === 0 ? p.dep : p.arr));
  });
  legend.push('', c.bold('Sur la carte'));
  legend.push(paint(c, 'me', '@') + ' ' + APP.explorer);
  legend.push(paint(c, 'robot', 'Q') + ' QrX16, robot mule');
  legend.push(paint(c, 'sentinel', 'C') + ' CH2019, sentinelle');
  legend.push(paint(c, 'heli', 'H') + ' Hélisurface');
  if (s.snake) legend.push(paint(c, 'snake', 'S') + ' Serpent signalé');
  legend.push(paint(c, 'done', '•') + ' parcouru  ' + paint(c, 'todo', '·') + ' à faire');
  legend.push(paint(c, 'dune', '^') + ' crête de dune');

  const scale = Math.round(1 / m.kmPerCol);
  const rows = [
    c.gray('╭─ ') + c.bold('Nord ↑') + c.gray(' ' + '─'.repeat(m.w - 9) + '╮'),
    ...m.grid.map((r) => c.gray('│') + paintRow(c, r) + c.gray('│')),
    c.gray('╰' + '─'.repeat(m.w) + '╯'),
    ' ' + c.bwhite('├' + '─'.repeat(scale - 2) + '┤') + c.gray(' 1 km'),
  ];
  rows.forEach((r, i) => L.push(legend[i] ? ' ' + T.padEnd(r, m.w + 2) + '  ' + legend[i] : ' ' + r));
  L.push('');

  const [icon, color] = STATE[pos.state];
  const info = [c.bold[color](icon + ' ' + pos.text)];
  info.push(T.padEnd(c.gray('Position'), 12) + c.bold(`${pos.lat}, ${pos.lon}`) + c.gray(pos.km ? `  à ${fr(pos.km)} km du camp` : '  au camp'));
  info.push(T.padEnd(c.gray('Parcours'), 12) + T.bar(c, pos.doneKm / pos.totalKm, 30, 'bgreen') + ' ' + c.bold(`${fr(pos.doneKm)} / ${fr(pos.totalKm)} km`));
  if (pos.nextStop) {
    const ns = pos.nextStop;
    info.push(T.padEnd(c.gray('Prochaine'), 12) + c.bold(ns.index < stops.length - 1 ? `${ns.index} ${ns.label}` : 'camp') + c.gray(` dans ${fr(ns.km)} km, prévue à ${ns.at}`));
  }
  if (!s.decision.go && pos.state !== 'rentre') info.push(c.bold.red('■ ' + T.trunc(`Sortie déconseillée : ${s.decision.reasons.join(', ')}`, IN - 2)));
  L.push(...T.box(c, info, { title: 'Sortie du soir', color }));
  L.push('');
  L.push(' ' + c.gray(view.simulated ? 'Revenir à l’heure réelle :' : 'Voir la sortie à une autre heure :'));
  L.push(' ' + cmd(ctx, view.simulated ? '/carte' : '/carte/18:00'));
  L.push(...nav(ctx));
  return out(L);
}

function notFound(ctx, path) {
  const { c } = ctx;
  const L = header(ctx, 'Introuvable', '404');
  L.push(...T.box(c, [
    c.bold.red('Cette page n’existe pas : ') + T.trunc(String(path), 40),
    '',
    c.gray('Toutes les commandes :') + ' ' + cmd(ctx, '/aide'),
  ], { title: 'Erreur 404', color: 'red' }));
  L.push(...nav(ctx));
  return out(L);
}

module.exports = { home, meteo, carte, checklist, missions, eau, vigilance, vigilanceResult, qg, help, notFound, header, nav, LV, WEIGHT, weight };
