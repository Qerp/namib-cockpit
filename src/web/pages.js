const { content } = require('../model');
const sim = require('../sim');
const map = require('../map');
const APP = content.app;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fr = (n) => String(n).replace('.', ',');
const pct = (f) => `${Math.round((f || 0) * 100)} %`;
const LVL = { ok: 'OK', info: 'Info', warn: 'Attention', alert: 'Alerte' };
const hhmm = (t) => {
  const d = new Date(t + APP.utcOffset * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};

const CSS = `
:root{--bg:#17110a;--panel:#21180e;--line:#3a2b18;--fg:#f6ecdd;--muted:#b8a58a;--sand:#f2b84b;--ok:#4cd486;--info:#5cc8e0;--warn:#f2b84b;--alert:#ff6a5c;--mono:ui-monospace,SFMono-Regular,Consolas,monospace}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.55 system-ui,-apple-system,Segoe UI,Roboto,sans-serif}
a{color:var(--info)}main{max-width:900px;margin:0 auto;padding:22px 20px 64px}
header.top{display:flex;gap:14px;align-items:center;flex-wrap:wrap;padding:12px 20px;border-bottom:1px solid var(--line);background:var(--panel)}
header.top .brand{font-weight:800;color:var(--sand);text-decoration:none;font-size:20px;margin-right:auto;letter-spacing:.04em}
header.top nav a{color:var(--fg);text-decoration:none;margin-left:12px;opacity:.85}header.top nav a:hover,header.top nav a[aria-current]{opacity:1;color:var(--sand)}
h1{font-size:28px;margin:.2em 0 .5em}h2{font-size:19px;margin:1.6em 0 .6em}
.card{background:var(--panel);border:1px solid var(--line);border-radius:14px;padding:16px 18px;margin:12px 0}
.muted{color:var(--muted)}.pitch p{margin:.15em 0}
.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.m{background:var(--panel);border:1px solid var(--line);border-radius:12px;padding:10px 12px}.m b{display:block;font-size:24px}.m span{color:var(--muted);font-size:13px}
.m.warn b{color:var(--warn)}.m.alert b{color:var(--alert)}
.lvl{display:inline-block;min-width:84px;text-align:center;font-weight:700;font-size:12px;text-transform:uppercase;border-radius:6px;padding:2px 6px;color:#140d05}
.lvl.ok{background:var(--ok)}.lvl.info{background:var(--info)}.lvl.warn{background:var(--warn)}.lvl.alert{background:var(--alert)}
.alert-row{display:flex;gap:12px;align-items:flex-start;padding:8px 0;border-bottom:1px solid var(--line)}
.decision{font-weight:800;padding:12px 16px;border-radius:12px;margin:12px 0}.decision.go{background:#163a25;color:var(--ok)}.decision.stop{background:#3d1712;color:var(--alert)}
.bar{height:12px;background:#0f0b06;border-radius:6px;overflow:hidden}.bar i{display:block;height:100%;background:var(--ok)}
.term{font-family:var(--mono);background:#0d0905;border:1px solid var(--line);border-radius:10px;padding:12px 14px;overflow-x:auto;font-size:14px;white-space:pre}
.term .p{color:var(--muted)}.term .d{color:var(--sand)}.term .u{color:var(--info)}
table{width:100%;border-collapse:collapse}th,td{text-align:left;padding:8px 6px;border-bottom:1px solid var(--line)}th{color:var(--muted);font-weight:600;font-size:14px}
.item{display:flex;gap:12px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}.item form{margin-left:auto}
.item .lbl{flex:1}.item .det{color:var(--muted);font-size:14px}.crit{color:var(--alert);font-weight:700}
.done{color:var(--ok)}.late{color:var(--alert)}.todo{color:var(--muted)}
button,.btn{background:var(--sand);color:#140d05;font-weight:700;border:0;border-radius:9px;padding:7px 14px;cursor:pointer;font-size:15px;text-decoration:none;display:inline-block}
button.ghost{background:transparent;color:var(--muted);border:1px solid var(--line)}
.code{font:800 64px/1 var(--mono);letter-spacing:.2em;color:var(--sand);text-align:center;margin:14px 0}
.flash{border-left:4px solid var(--ok)}.flash.warn{border-color:var(--warn)}.flash.alert{border-color:var(--alert)}
.tag{font-family:var(--mono);font-size:12px;border-radius:6px;padding:1px 6px;margin-right:6px}.tag.terminal{background:#3a1f43;color:#e59cf5}.tag.web{background:#1c2c4a;color:#8fb6ff}
.spark{display:flex;align-items:flex-end;gap:2px;height:90px}.spark i{flex:1;background:var(--info);border-radius:3px 3px 0 0}.spark i.h{background:var(--warn)}.spark i.x{background:var(--alert)}.spark i.now{outline:2px solid var(--fg)}
footer{max-width:900px;margin:0 auto;padding:0 20px 40px;color:var(--muted);font-size:14px}
.mapwrap{display:grid;grid-template-columns:auto 1fr;gap:22px;align-items:start}@media(max-width:760px){.mapwrap{grid-template-columns:1fr}}
.map{font:15px/1.15 var(--mono);background:#0d0905;border:1px solid var(--line);border-radius:10px;padding:12px 14px;margin:0;overflow-x:auto;color:var(--muted)}
.k-dune{color:#a8823f}.k-lee{color:#5e4c36}.k-todo{color:var(--fg)}.k-done{color:var(--ok);font-weight:700}.k-stop{color:var(--sand);font-weight:800}.k-stopdone{color:var(--ok);font-weight:800}
.k-camp{color:#fff;font-weight:800}.k-me{background:#b545d0;color:#fff;font-weight:800;border-radius:3px}.k-robot{color:var(--info);font-weight:800}.k-sentinel{color:#8fb6ff;font-weight:800}.k-heli{color:var(--sand);font-weight:800}.k-snake{color:var(--alert);font-weight:800}
ul.keys{list-style:none;padding:0;margin:0}ul.keys li{padding:3px 0;display:flex;gap:10px;align-items:baseline}ul.keys .sym{font-family:var(--mono);width:1.2em;text-align:center}ul.keys .t{margin-left:auto;font-family:var(--mono)}
.info{color:var(--info)}a[aria-current]{color:var(--sand);font-weight:700}
label.f{display:block;margin:10px 0 4px}input,select{font:inherit;padding:8px 10px;border-radius:8px;border:1px solid var(--line);background:#0f0b06;color:var(--fg)}
`;

const NAV = [['/', 'Cockpit'], ['/meteo', 'Météo'], ['/carte', 'Carte'], ['/checklist', 'Sac'], ['/missions', 'Missions'], ['/eau', 'Eau'], ['/vigilance', 'Vigilance'], ['/qg', 'QG'], ['/aide', 'Terminal']];

// refresh : les pages de suivi se rechargent seules, on voit arriver les actions faites au terminal
const REFRESH_S = 15;

function layout(ctx, title, path, body, { refresh = false } = {}) {
  const meta = refresh ? `<meta http-equiv="refresh" content="${REFRESH_S};url=${path}">` : '';
  const live = refresh ? `<p class="muted live">Mise à jour automatique toutes les ${REFRESH_S} s</p>` : '';
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">${meta}
<title>${esc(title)} · ${esc(APP.name)}</title><style>${CSS}</style></head>
<body><header class="top"><a class="brand" href="/">NAMIB</a>
<nav aria-label="Navigation principale">${NAV.map(([h, l]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</nav></header>
<main>${body}${live}</main>
<footer>${esc(APP.team)} · Nuit de l'Info 2026 · Liaison satellite lente ? Le même cockpit en texte brut :
<code>curl -sL ${esc(ctx.base)}</code></footer></body></html>`;
}

const termCmd = (ctx, path, data) =>
  `<span class="p">$</span> curl -sL ${data ? `<span class="d">${esc(data)}</span> ` : ''}<span class="u">${esc(ctx.base + path)}</span>`;

const flash = (res) => (res ? `<div class="card flash ${res.level}" role="status"><strong>${esc(res.msg)}</strong></div>` : '');

function decision(d) {
  return d.go
    ? '<div class="decision go">Sortie autorisée : conditions réunies, sac complet</div>'
    : `<div class="decision stop">Sortie déconseillée : ${esc(d.reasons.join(', '))}</div>`;
}

function alertsHtml(alerts) {
  if (!alerts.length) return '<p class="done">Aucune alerte.</p>';
  return alerts.map((a) => `<div class="alert-row"><span class="lvl ${a.level}">${LVL[a.level]}</span><div><strong>${esc(a.title)}</strong><br><span class="muted">${esc(a.text)}</span></div></div>`).join('');
}

function metric(label, value, unit, level = '') {
  return `<div class="m ${level}"><span>${label}</span><b>${esc(fr(value))} <small>${unit}</small></b></div>`;
}

function home(ctx, s) {
  const m = s.sensors;
  const lv = (v, w, a) => (v >= a ? 'alert' : v >= w ? 'warn' : '');
  return layout(ctx, 'Cockpit', '/', `
<h1>${esc(APP.name)}</h1>
<div class="card pitch">${APP.pitch.map((p) => `<p>${esc(p)}</p>`).join('')}</div>
<h2>Cockpit · ${m.clock} heure locale</h2>
<div class="grid">
${metric('Air', m.air, '°C', lv(m.air, 36, 42))}${metric('Sol', m.ground, '°C', lv(m.ground, 50, 62))}${metric('Humidité', m.humidity, '%')}${metric('Vent', m.wind, 'km/h', lv(m.wind, 25, 34))}
${metric('Pouls', m.pulse, 'bpm', lv(m.pulse, 95, 110))}${metric('Corps', m.bodyTemp, '°C', lv(m.bodyTemp, 37.5, 37.8))}${metric('Hydratation', m.hydration, '%', m.hydration < 75 ? 'warn' : '')}${metric('Batterie', m.battery, '%', m.battery < 30 ? 'alert' : '')}
</div>
${decision(s.decision)}
<h2>Alertes</h2>${alertsHtml(s.alerts)}
<h2>Aussi dans un terminal</h2>
<div class="term">${termCmd(ctx, '')}\n${termCmd(ctx, '/checklist', '-d item=radio')}</div>`, { refresh: true });
}

function meteo(ctx, s) {
  const m = s.sensors;
  const H = s.hourly, lo = Math.min(...H), hi = Math.max(...H), now = Math.floor(m.hour);
  const bars = H.map((v, h) => `<i class="${v >= 42 ? 'x' : v >= 36 ? 'h' : ''}${h === now ? ' now' : ''}" style="height:${Math.round(15 + ((v - lo) / (hi - lo || 1)) * 85)}%" title="${h} h : ${fr(v)} °C"></i>`).join('');
  return layout(ctx, 'Météo', '/meteo', `<h1>Météo du camp</h1>
<div class="grid">${metric('Air', m.air, '°C')}${metric('Sol', m.ground, '°C')}${metric('Humidité', m.humidity, '%')}${metric('Vent', m.wind, 'km/h')}${metric('UV', m.uv, '')}</div>
<h2>Température de l’air aujourd’hui <span class="muted">(min ${fr(lo)} °C, max ${fr(hi)} °C)</span></h2>
<div class="card"><div class="spark" role="img" aria-label="Courbe de température sur 24 heures">${bars}</div><div class="muted" style="display:flex;justify-content:space-between"><span>0 h</span><span>12 h</span><span>23 h</span></div></div>
<h2>Prévisions</h2><table><thead><tr><th>Jour</th><th>Ciel</th><th>Min</th><th>Max</th><th>Vent</th><th>Risque</th></tr></thead><tbody>
${s.forecast.map((f) => `<tr><td><strong>${esc(f.label)}</strong></td><td>${esc(f.sky)}</td><td>${f.min}°</td><td><strong>${f.max}°</strong></td><td>${f.wind} km/h</td><td class="${f.risk === 'élevé' ? 'late' : f.risk === 'modéré' ? '' : 'done'}">${f.risk}</td></tr>`).join('')}
</tbody></table>`);
}

function checklist(ctx, s, res) {
  const cl = s.checklist;
  let cat = '';
  const rows = cl.items.map((it) => {
    const head = it.cat !== cat ? `<h2>${esc((cat = it.cat))}</h2>` : '';
    const action = it.checked
      ? `<form method="post" action="/checklist"><input type="hidden" name="retirer" value="${it.id}"><button class="ghost" type="submit">Retirer</button></form>`
      : `<form method="post" action="/checklist"><input type="hidden" name="item" value="${it.id}"><button type="submit">Vérifié</button></form>`;
    return `${head}<div class="item"><span class="${it.checked ? 'done' : 'todo'}" aria-hidden="true">${it.checked ? '✓' : '○'}</span>
<div class="lbl"><strong>${esc(it.label)}</strong>${it.critical ? ' <span class="crit" title="critique">*</span>' : ''}<div class="det">${esc(it.detail)}</div></div>${action}</div>`;
  }).join('');
  return layout(ctx, 'Sac de sortie', '/checklist', `<h1>Sac de sortie <span class="muted">${cl.count}/${cl.total}</span></h1>${flash(res)}
<div class="bar" role="img" aria-label="${pct(cl.count / cl.total)} vérifiés"><i style="width:${pct(cl.count / cl.total).replace(' ', '')}"></i></div>
${decision(s.decision)}${rows}
<p class="muted"><span class="crit">*</span> critique : obligatoire pour partir.</p>
<form method="post" action="/checklist"><input type="hidden" name="reset" value="1"><button class="ghost" type="submit">Tout revérifier</button></form>
<div class="term" style="margin-top:16px">${termCmd(ctx, '/checklist', '-d item=radio')}</div>`);
}

function missions(ctx, s, res) {
  const mi = s.missions;
  const rows = mi.items.map((m) => `<tr><td><strong>${m.at}</strong></td><td>${esc(m.label)}<br><span class="muted">${esc(m.cat)}</span></td>
<td class="${m.done ? 'done' : m.late ? 'late' : 'todo'}">${m.done ? '✓ faite' : m.late ? 'en retard' : 'à venir'}</td>
<td><form method="post" action="/missions"><input type="hidden" name="${m.done ? 'annuler' : 'tache'}" value="${m.id}"><button class="${m.done ? 'ghost' : ''}" type="submit">${m.done ? 'Rouvrir' : 'Fait'}</button></form></td></tr>`).join('');
  return layout(ctx, 'Missions', '/missions', `<h1>Missions du jour <span class="muted">${mi.count}/${mi.total}</span></h1>${flash(res)}
<p class="muted">Il est ${s.sensors.clock}, heure du Namib.</p>
<table><thead><tr><th>Heure</th><th>Tâche</th><th>État</th><th></th></tr></thead><tbody>${rows}</tbody></table>
<div class="term" style="margin-top:16px">${termCmd(ctx, '/missions', '-d tache=panneaux')}</div>`);
}

function eau(ctx, s, res) {
  const w = s.water;
  const buttons = content.eau.sizes.map((cl) => `<form method="post" action="/eau" style="display:inline-block;margin:0 8px 8px 0"><input type="hidden" name="cl" value="${cl}"><button type="submit">+ ${cl} cl</button></form>`).join('');
  const rows = w.today.map((d) => `<tr><td>${hhmm(d.t)}</td><td><span class="tag ${d.s}">${d.s}</span></td><td><strong>${d.cl} cl</strong></td></tr>`).join('');
  return layout(ctx, 'Eau', '/eau', `<h1>Hydratation</h1>${flash(res)}
<div class="grid">${metric('Hydratation', w.hydration, '%', w.hydration < 75 ? 'alert' : w.hydration < 85 ? 'warn' : '')}${metric('Bu aujourd’hui', w.litres, 'L')}${metric('Objectif', w.goalL, 'L')}${metric('Air', s.sensors.air, '°C')}</div>
<div class="bar" style="margin:14px 0" role="img" aria-label="${pct(Math.min(1, w.totalL / w.goalL))} de l’objectif"><i style="width:${Math.round(Math.min(1, w.totalL / w.goalL) * 100)}%;background:var(--info)"></i></div>
<h2>Boire</h2><p class="muted">Chaque verre remonte l’hydratation pendant 1 h 30.</p>${buttons}
<h2>Aujourd’hui</h2>${rows ? `<table><thead><tr><th>Heure</th><th>Source</th><th>Quantité</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="muted">Aucun verre enregistré.</p>'}
<div class="term" style="margin-top:16px">${termCmd(ctx, '/eau', '-d cl=50')}</div>`);
}

const STATE_CLASS = { avant: 'todo', marche: 'done', pause: 'info', rentre: '' };

// les cases voisines de meme genre partagent un seul <span>
function mapHtml(m) {
  return m.grid.map((row) => {
    let out = '', k = null, buf = '';
    const flush = () => { if (buf) out += k === 'sand' ? esc(buf) : `<span class="k-${k}">${esc(buf)}</span>`; buf = ''; };
    for (const cell of row) {
      if (cell.k !== k) { flush(); k = cell.k; }
      buf += cell.ch;
    }
    flush();
    return out;
  }).join('\n');
}

function carte(ctx, s, view) {
  const { pos } = view;
  const m = map.build(pos, { w: 50, h: 17, snake: s.snake });
  const stops = sim.STOPS;
  const steps = stops.map((p, i) => {
    const last = i === stops.length - 1;
    const sym = i === 0 ? '<span class="k-camp">▲</span>' : last ? '' : `<span class="k-${pos.done > 0 && i <= pos.stop ? 'stopdone' : 'stop'}">${i}</span>`;
    return `<li><b class="sym">${sym}</b>${esc(last ? 'Retour au camp' : p.label)}${p.note ? ` <span class="muted">· ${esc(p.note)}</span>` : ''}<span class="muted t">${i === 0 ? p.dep : p.arr}</span></li>`;
  }).join('');
  const keys = [['me', '@', APP.explorer], ['robot', 'Q', 'QrX16, robot mule'], ['sentinel', 'C', 'CH2019, sentinelle'], ['heli', 'H', 'Hélisurface'], ...(s.snake ? [['snake', 'S', 'Serpent signalé']] : []), ['done', '•', 'Parcouru'], ['todo', '·', 'À faire'], ['dune', '^', 'Crête de dune']]
    .map(([k, ch, label]) => `<li><b class="sym k-${k}">${ch}</b>${esc(label)}</li>`).join('');
  const hours = ['16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
  const links = hours.map((hh) => `<a href="/carte/${hh}"${view.simulated && pos.clock === hh ? ' aria-current="true"' : ''}>${hh}</a>`).join(' · ') + ` · <a href="/carte">maintenant</a>`;
  const ns = pos.nextStop;
  const done = pos.doneKm / pos.totalKm;
  return layout(ctx, 'Carte', '/carte', `<h1>Carte de la sortie <span class="muted">${stops[0].dep} → ${stops[stops.length - 1].arr}</span></h1>${flash(view.error)}
<div class="card"><p><strong class="${STATE_CLASS[pos.state]}">${esc(pos.text)}</strong> <span class="muted">· ${view.simulated ? `simulation à ${pos.clock}` : `${pos.clock} heure locale`}</span></p>
<p>Position <strong>${pos.lat}, ${pos.lon}</strong> <span class="muted">${pos.km ? `à ${fr(pos.km)} km du camp` : 'au camp'}</span></p>
<div class="bar" role="img" aria-label="${pct(done)} du parcours"><i style="width:${Math.round(done * 100)}%"></i></div>
<p class="muted">${fr(pos.doneKm)} km parcourus sur ${fr(pos.totalKm)} km${ns ? ` · prochaine étape : ${esc(ns.index < stops.length - 1 ? ns.label : 'le camp')} dans ${fr(ns.km)} km, prévue à ${ns.at}` : ''}</p></div>
${!s.decision.go && pos.state !== 'rentre' ? decision(s.decision) : ''}
<div class="mapwrap"><pre class="map" role="img" aria-label="Carte de la sortie : ${esc(pos.text)}">${mapHtml(m)}</pre>
<div><h2>Étapes</h2><ul class="keys">${steps}</ul><h2>Sur la carte</h2><ul class="keys">${keys}</ul>
<p class="muted">Nord en haut · 1 case ≈ ${Math.round(m.kmPerCol * 1000)} m</p></div></div>
<h2>La sortie à une autre heure</h2><p>${links}</p>
<div class="term" style="margin-top:16px">${termCmd(ctx, '/carte/18:00')}</div>`, { refresh: !view.simulated });
}

function historyHtml(s) {
  if (!s.vigil.history.length) return '<p class="muted">Aucun contrôle reçu pour l’instant.</p>';
  return `<table><thead><tr><th>Heure</th><th>Source</th><th>Niveau</th><th>État</th><th>Réaction</th></tr></thead><tbody>${s.vigil.history.slice(0, 8).map((v) =>
    `<tr><td>${hhmm(v.t)}</td><td><span class="tag ${v.s}">${v.s}</span></td><td><span class="lvl ${v.level}">${LVL[v.level]}</span></td><td>${esc(content.etats[v.etat]?.label || v.etat)}</td><td>${esc(v.reaction)}${v.delay != null ? ` (${v.delay} s)` : ''}</td></tr>`).join('')}</tbody></table>`;
}

function vigilance(ctx, s, code, res) {
  return layout(ctx, 'Vigilance', '/vigilance', `<h1>Contrôle de vigilance</h1>${flash(res)}
<p>Le QG vérifie que l’explorateur reste vif. Recopiez ce code le plus vite possible : le délai est mesuré.</p>
<div class="code" aria-label="Code ${code}">${code}</div>
<form method="post" action="/vigilance" class="card"><label class="f" for="code">Code</label><input id="code" name="code" inputmode="numeric" autocomplete="off" required>
<label class="f" for="etat">Comment vous sentez-vous ?</label><select id="etat" name="etat">${Object.entries(content.etats).map(([k, v]) => `<option value="${k}">${esc(v.label)}</option>`).join('')}</select>
<p><button type="submit">Envoyer au QG</button></p></form>
<h2>Derniers contrôles reçus</h2>${historyHtml(s)}
<div class="term" style="margin-top:16px">${termCmd(ctx, '/vigilance', `-d code=${code} -d etat=ok`)}</div>`);
}

function qg(ctx, s, res) {
  const v = s.vigil.last;
  return layout(ctx, 'QG', '/qg', `<h1>QG Star Command</h1>${flash(res)}
<div class="card"><p><span class="lvl ${s.level}">${LVL[s.level]}</span> Explorateur ${esc(APP.explorer)} · ${s.alerts.length} alerte(s)</p>
<p>Position <strong>${s.pos.lat}, ${s.pos.lon}</strong> <span class="muted">${s.pos.km ? `à ${fr(s.pos.km)} km du camp` : 'au camp'}</span> · <a href="/carte">${esc(s.pos.text)}</a></p>
<p>Vigilance : ${v ? `<strong>${esc(content.etats[v.etat].label)}</strong>, ${esc(v.reaction)} <span class="muted">à ${hhmm(v.t)}</span>` : '<span class="late">aucun contrôle reçu</span>'}</p>
<p>Sac ${s.checklist.count}/${s.checklist.total} · Missions ${s.missions.count}/${s.missions.total} · ${s.sensors.pulse} bpm · ${fr(s.sensors.bodyTemp)} °C</p></div>
<h2>Alertes actives</h2>${alertsHtml(s.alerts)}
<h2>Vigilance</h2>${historyHtml(s)}
<h2>Journal <span class="muted">(web et terminal)</span></h2><ul>${s.log.map((e) => `<li><span class="tag ${e.s}">${e.s}</span>${hhmm(e.t)} · ${esc(e.text)}</li>`).join('') || '<li class="muted">Rien pour l’instant.</li>'}</ul>`, { refresh: true });
}

function help(ctx) {
  const cmds = [['', ''], ['/meteo', ''], ['/carte', ''], ['/carte/18:00', ''], ['/checklist', ''], ['/checklist', '-d item=radio'], ['/missions', '-d tache=panneaux'], ['/eau', '-d cl=50'], ['/vigilance', ''], ['/qg', ''], ['/radar', ''], ['/anim', '']];
  return layout(ctx, 'Terminal', '/aide', `<h1>Le cockpit en ligne de commande</h1>
<p>Sur le terrain, la liaison satellite est lente et chère. Tout le cockpit fonctionne aussi en texte brut, avec <code>curl</code> (sous Windows : <code>curl.exe</code>). Chaque écran pèse quelques kilo-octets.</p>
<div class="term">${cmds.map(([p, d]) => termCmd(ctx, p, d)).join('\n')}</div>`);
}

function notFound(ctx) {
  return layout(ctx, 'Introuvable', '', `<h1>Page introuvable</h1><p><a href="/">Retour au cockpit</a></p>`);
}

module.exports = { home, meteo, carte, checklist, missions, eau, vigilance, qg, help, notFound };
