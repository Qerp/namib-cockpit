const content = require('./content');
const store = require('./store');
const sim = require('./sim');

const VIG_LATE_MIN = 45; // minutes
const LEVEL_RANK = { ok: 0, info: 1, warn: 2, alert: 3 };
const worst = (...lv) => lv.reduce((a, b) => (LEVEL_RANK[b] > LEVEL_RANK[a] ? b : a), 'ok');

const DRINK_EFFECT_MIN = 90;
const fr = (n) => String(n).replace('.', ',');
const DRINK_LATE_MIN = 45;
// 1 alerte, 2 alertes : jamais de « (s) »
const nb = (n, one, many) => `${n} ${n > 1 ? many : one}`;

const localDay = (t) => Math.floor((t / 3600e3 + content.app.utcOffset) / 24);
const dayKey = (now) => `missions:${localDay(now)}`;

// il faut boire 6 L entre 7 h et 21 h : chaque litre de retard coute 4,5 points.
// en plus, chaque verre donne un coup de fouet (50 cl = +10 pts) qui s'estompe en 90 min
function water(drinks, now, raw) {
  const today = drinks.filter((d) => localDay(d.t) === localDay(now));
  const totalL = today.reduce((a, d) => a + d.cl, 0) / 100;
  const goalL = content.eau.goalL;
  const dueL = goalL * Math.max(0, Math.min(1, (raw.hour - 7) / 14));
  const lateL = Math.max(0, dueL - totalL);
  const bonus = drinks.reduce((acc, d) => {
    const age = (now - d.t) / 60e3;
    return age >= 0 && age < DRINK_EFFECT_MIN ? acc + (d.cl / 50) * 10 * (1 - age / DRINK_EFFECT_MIN) : acc;
  }, 0);
  return {
    today,
    totalL,
    litres: fr(totalL),
    goalL,
    last: drinks[0] || null,
    hydration: Math.round(Math.max(40, Math.min(100, raw.hydration - 4.5 * lateL + bonus))),
  };
}
const byId = (arr) => Object.fromEntries(arr.map((x) => [x.id, x]));
const ITEMS = byId(content.checklist);
const MISSIONS = byId(content.missions);

function computeAlerts(s) {
  const A = [];
  const { sensors: m, forecast: f, checklist: cl, missions: mi, vigil } = s;
  if (vigil.last?.etat === 'malaise') A.push({ level: 'alert', title: 'Malaise signalé', text: 'L’explorateur a demandé de l’aide. Le QG déclenche l’assistance et QrX16 se tient prêt au retour automatique.' });
  if (m.bodyTemp >= 37.8 || m.air >= 42) A.push({ level: 'alert', title: 'Risque de coup de chaleur', text: `Air ${fr(m.air)} °C, sol ${fr(m.ground)} °C, corps ${fr(m.bodyTemp)} °C. Rester à l’ombre et boire 50 cl toutes les 30 min.` });
  else if (m.air >= 36) A.push({ level: 'warn', title: 'Forte chaleur', text: `Air ${fr(m.air)} °C. Éviter les sorties entre 11 h et 16 h.` });
  const sinceDrink = s.water.last ? (s.now - s.water.last.t) / 60e3 : Infinity;
  if (s.water.hydration < 80 && sinceDrink > DRINK_LATE_MIN) A.push({ level: 'warn', title: 'Hydratation basse', text: `Hydratation ${s.water.hydration} %. Boire 50 cl maintenant (page /eau).` });
  if (s.snake) A.push({ level: 'warn', title: 'Serpent près du camp', text: 'CH2019 a détecté un serpent à 40 m au nord-est. Antivenin dans la trousse de secours.' });
  if (f[0].sand) A.push({ level: 'alert', title: 'Tempête de sable aujourd’hui', text: `Vent jusqu’à ${f[0].wind} km/h. Sortie interdite, abri fermé.` });
  else if (f[1].sand) A.push({ level: 'warn', title: 'Tempête de sable demain', text: `Vent prévu à ${f[1].wind} km/h. Préparer l’abri et protéger les panneaux.` });
  const minutes = vigil.last ? (s.now - vigil.last.t) / 60e3 : Infinity;
  if (minutes > VIG_LATE_MIN) A.push({ level: 'warn', title: 'Contrôle de vigilance en retard', text: vigil.last ? `Dernier contrôle il y a ${Math.round(minutes)} min.` : 'Aucun contrôle reçu par le QG.' });
  if (cl.criticalMissing.length) A.push({ level: 'info', title: 'Sac de sortie incomplet', text: `${nb(cl.criticalMissing.length, 'élément vital non vérifié', 'éléments vitaux non vérifiés')}.` });
  const late = mi.items.filter((x) => x.late).length;
  if (late) A.push({ level: 'info', title: 'Missions en retard', text: late > 1 ? `${late} tâches prévues avant ${m.clock} ne sont pas faites.` : `1 tâche prévue avant ${m.clock} n’est pas faite.` });
  return A.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
}

// est-ce qu'il peut partir ?
function decide(s) {
  const reasons = [];
  if (s.forecast[0].sand) reasons.push('tempête de sable');
  if (s.sensors.air >= 42) reasons.push('chaleur extrême');
  if (s.vigil.last?.etat === 'malaise') reasons.push('malaise signalé');
  if (s.checklist.criticalMissing.length) reasons.push(nb(s.checklist.criticalMissing.length, 'élément vital manquant', 'éléments vitaux manquants'));
  return { go: reasons.length === 0, reasons };
}

async function snapshot(now = Date.now()) {
  const [checked, done, vigs, log, drinks] = await Promise.all([
    store.members('checklist'),
    store.members(dayKey(now)),
    store.list('vigilance', 10),
    store.list('log', 12),
    store.list('eau', 60),
  ]);
  const ck = new Set(checked);
  const dn = new Set(done);
  const raw = sim.sensors(now);
  const w = water(drinks, now, raw);
  const sensors = { ...raw, hydration: w.hydration };
  const items = content.checklist.map((x) => ({ ...x, checked: ck.has(x.id) }));
  const s = {
    now,
    sensors,
    forecast: sim.forecast(now),
    hourly: sim.hourly(now),
    pos: sim.position(now),
    snake: sim.snakeNow(now),
    checklist: {
      items,
      count: items.filter((x) => x.checked).length,
      total: items.length,
      criticalMissing: items.filter((x) => x.critical && !x.checked),
    },
    missions: {
      items: content.missions.map((x) => {
        const [hh, mm] = x.at.split(':').map(Number);
        const isDone = dn.has(x.id);
        return { ...x, done: isDone, late: !isDone && hh + mm / 60 < sensors.hour };
      }),
    },
    vigil: { last: vigs[0] || null, history: vigs },
    water: w,
    log,
  };
  s.missions.count = s.missions.items.filter((x) => x.done).length;
  s.missions.total = s.missions.items.length;
  s.alerts = computeAlerts(s);
  s.decision = decide(s);
  s.level = worst('ok', ...s.alerts.map((a) => a.level));
  return s;
}

const logAction = (source, level, text) => store.push('log', { t: Date.now(), s: source, level, text });

async function checklistAction(body, source) {
  const id = String(body.item ?? body.coche ?? '').trim().toLowerCase();
  const off = String(body.retirer ?? body.decoche ?? '').trim().toLowerCase();
  if (body.reset != null) {
    await store.clear('checklist');
    await logAction(source, 'info', 'Sac de sortie vidé : nouvelle vérification');
    return { ok: true, level: 'info', msg: 'Sac vidé : tous les éléments sont à revérifier.' };
  }
  const target = id || off;
  const item = ITEMS[target];
  if (!item) return { ok: false, level: 'warn', msg: `Élément inconnu « ${target || '?'} ». Codes : ${Object.keys(ITEMS).join(', ')}` };
  if (off) {
    await store.remove('checklist', item.id);
    await logAction(source, 'info', `Sac : ${item.label} retiré`);
    return { ok: true, level: 'info', msg: `${item.label} : retiré du sac.` };
  }
  await store.add('checklist', item.id);
  await logAction(source, 'ok', `Sac : ${item.label} vérifié`);
  return { ok: true, level: 'ok', msg: `${item.label} : vérifié et dans le sac.` };
}

async function missionAction(body, source) {
  const now = Date.now();
  const id = String(body.tache ?? body.mission ?? body.annuler ?? '').trim().toLowerCase();
  const m = MISSIONS[id];
  if (!m) return { ok: false, level: 'warn', msg: `Mission inconnue « ${id || '?'} ». Codes : ${Object.keys(MISSIONS).join(', ')}` };
  if (body.annuler != null) {
    await store.remove(dayKey(now), m.id);
    await logAction(source, 'info', `Mission rouverte : ${m.label}`);
    return { ok: true, level: 'info', msg: `${m.label} : remise à faire.` };
  }
  await store.add(dayKey(now), m.id);
  await logAction(source, 'ok', `Mission faite : ${m.label}`);
  return { ok: true, level: 'ok', msg: `${m.label} : faite.` };
}

async function waterAction(body, source) {
  const cl = Number(String(body.cl ?? body.boire ?? '50').trim());
  if (!content.eau.sizes.includes(cl)) return { ok: false, level: 'warn', msg: `Quantité invalide. Choix : ${content.eau.sizes.join(', ')} cl.` };
  await store.push('eau', { t: Date.now(), s: source, cl }, 60);
  await logAction(source, 'ok', `Eau : +${cl} cl`);
  return { ok: true, level: 'ok', msg: `+${cl} cl d’eau. L’hydratation remonte.` };
}

// on chronometre le temps entre l'affichage du code et la reponse
async function vigilanceChallenge() {
  const code = String(1000 + Math.floor(Math.random() * 9000));
  await store.set(`vig:${code}`, { t: Date.now() }, 600);
  return code;
}

async function vigilanceAction(body, source) {
  const etat = String(body.etat ?? 'ok').trim().toLowerCase();
  if (!content.etats[etat]) return { ok: false, level: 'warn', msg: `État inconnu « ${etat} ». Choix : ${Object.keys(content.etats).join(', ')}` };
  const code = String(body.code ?? '').trim();
  let delay = null;
  let reaction = 'déclaration sans test';
  let rLevel = 'info';
  if (code) {
    const ch = await store.get(`vig:${code}`);
    if (ch && Date.now() - ch.t < 600e3) {
      delay = Math.round((Date.now() - ch.t) / 1000);
      [reaction, rLevel] = delay <= 30 ? ['réflexes vifs', 'ok'] : delay <= 120 ? ['réaction correcte', 'ok'] : ['réaction lente', 'warn'];
      await store.set(`vig:${code}`, { t: 0 }, 1); // usage unique
    } else {
      [reaction, rLevel] = ['code erroné ou expiré', 'warn'];
    }
  }
  const level = worst(content.etats[etat].level, rLevel);
  const entry = { t: Date.now(), s: source, etat, delay, reaction, level };
  await store.push('vigilance', entry, 20);
  await logAction(source, level, `Vigilance : ${content.etats[etat].label.toLowerCase()}, ${reaction}${delay != null ? ` (${delay} s)` : ''}`);
  return { ok: true, level, msg: `Contrôle transmis au QG : ${content.etats[etat].label}, ${reaction}${delay != null ? ` en ${delay} s` : ''}.`, entry };
}

module.exports = { content, nb, snapshot, checklistAction, missionAction, waterAction, vigilanceChallenge, vigilanceAction, worst, LEVEL_RANK };
