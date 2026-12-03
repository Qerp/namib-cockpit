// Couche "donnees -> vues" : tout ce que le web et le terminal affichent
// passe par ici. Les deux rendus appellent snapshot() et les actions.

const content = require('./content');
const store = require('./store');
const sim = require('./sim');

const VIG_LATE_MIN = 45; // un controle de vigilance toutes les 45 min
const LEVEL_RANK = { ok: 0, info: 1, warn: 2, alert: 3 };
const worst = (...lv) => lv.reduce((a, b) => (LEVEL_RANK[b] > LEVEL_RANK[a] ? b : a), 'ok');

const dayKey = (now) => `missions:${Math.floor((now / 3600e3 + content.app.utcOffset) / 24)}`;
const byId = (arr) => Object.fromEntries(arr.map((x) => [x.id, x]));
const ITEMS = byId(content.checklist);
const MISSIONS = byId(content.missions);

function computeAlerts(s) {
  const A = [];
  const { sensors: m, forecast: f, checklist: cl, missions: mi, vigil } = s;
  if (vigil.last?.etat === 'malaise') A.push({ level: 'alert', title: 'Malaise signalé', text: 'L’explorateur a demandé de l’aide. Le QG déclenche l’assistance et QrX16 se tient prêt au retour automatique.' });
  if (m.bodyTemp >= 37.8 || m.air >= 42) A.push({ level: 'alert', title: 'Risque de coup de chaleur', text: `Air ${m.air} °C, sol ${m.ground} °C, corps ${m.bodyTemp} °C. Rester à l’ombre et boire 50 cl toutes les 30 min.` });
  else if (m.air >= 36) A.push({ level: 'warn', title: 'Forte chaleur', text: `Air ${m.air} °C. Éviter les sorties entre 11 h et 16 h.` });
  if (s.snake) A.push({ level: 'warn', title: 'Serpent près du camp', text: 'CH2019 a détecté un serpent à 40 m au nord-est. Antivenin dans la trousse de secours.' });
  if (f[0].sand) A.push({ level: 'alert', title: 'Tempête de sable aujourd’hui', text: `Vent jusqu’à ${f[0].wind} km/h. Sortie interdite, abri fermé.` });
  else if (f[1].sand) A.push({ level: 'warn', title: 'Tempête de sable demain', text: `Vent prévu à ${f[1].wind} km/h. Préparer l’abri et protéger les panneaux.` });
  const minutes = vigil.last ? (s.now - vigil.last.t) / 60e3 : Infinity;
  if (minutes > VIG_LATE_MIN) A.push({ level: 'warn', title: 'Contrôle de vigilance en retard', text: vigil.last ? `Dernier contrôle il y a ${Math.round(minutes)} min.` : 'Aucun contrôle reçu par le QG.' });
  if (cl.criticalMissing.length) A.push({ level: 'info', title: 'Sac de sortie incomplet', text: `${cl.criticalMissing.length} élément(s) critique(s) non vérifié(s).` });
  const late = mi.items.filter((x) => x.late).length;
  if (late) A.push({ level: 'info', title: 'Missions en retard', text: `${late} tâche(s) prévue(s) avant ${m.clock} ne sont pas faites.` });
  return A.sort((a, b) => LEVEL_RANK[b.level] - LEVEL_RANK[a.level]);
}

// Aide a la decision : l'explorateur peut-il partir ?
function decide(s) {
  const reasons = [];
  if (s.forecast[0].sand) reasons.push('tempête de sable');
  if (s.sensors.air >= 42) reasons.push('chaleur extrême');
  if (s.vigil.last?.etat === 'malaise') reasons.push('malaise signalé');
  if (s.checklist.criticalMissing.length) reasons.push(`${s.checklist.criticalMissing.length} élément(s) critique(s) manquant(s)`);
  return { go: reasons.length === 0, reasons };
}

async function snapshot(now = Date.now()) {
  const [checked, done, vigs, log] = await Promise.all([
    store.members('checklist'),
    store.members(dayKey(now)),
    store.list('vigilance', 10),
    store.list('log', 12),
  ]);
  const ck = new Set(checked);
  const dn = new Set(done);
  const sensors = sim.sensors(now);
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

// ---------------------------------------------------------------- actions --
// Chaque action renvoie { ok, msg, level } pour l'afficher en tete d'ecran.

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

// Controle de vigilance : un code est emis a l'affichage, le delai de
// reponse mesure le temps de reaction de l'explorateur.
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

module.exports = { content, snapshot, checklistAction, missionAction, vigilanceChallenge, vigilanceAction, worst, LEVEL_RANK };
