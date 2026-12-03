// le site web : les memes donnees que le terminal, en HTML
// theme « carnet de terrain » : papier clair, encre, orange des dunes
// lisible en plein soleil, police Montserrat hebergee dans public/fonts (licence OFL)

const { content } = require('../model');
const sim = require('../sim');
const map = require('../map');

const APP = content.app;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fr = (n) => String(n).replace('.', ',');
const pct = (f) => `${Math.round((f || 0) * 100)} %`;
const frac = (v) => Math.max(0, Math.min(1, v || 0));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const LVL = { ok: 'OK', info: 'Info', warn: 'Attention', alert: 'Alerte' };
const hhmm = (t) => {
  const d = new Date(t + APP.utcOffset * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
function ago(now, t) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return `il y a ${Math.round(s / 86400)} j`;
}

// icones au trait, 24 x 24
const ICONS = {
  cockpit: '<path d="M4 16a8 8 0 1 1 16 0"/><path d="M12 16l4-5"/>',
  meteo: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  carte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  sac: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M9 13h6"/>',
  missions: '<path d="M10 6h10M10 12h10M10 18h10"/><path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/>',
  eau: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  vigilance: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  qg: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13"/>',
  terminal: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7 10l3 2-3 2M12 15h5"/>',
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;
const CHECK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12l5 5 9-10"/></svg>';
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="6" fill="#c2532a"/><path d="M2 25l11-13 6 6 3-3 8 10z" fill="#1d1b17"/><circle cx="23" cy="9" r="3" fill="#f2ede3"/></svg>';
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='6' fill='%23c2532a'/%3E%3Cpath d='M2 25l11-13 6 6 3-3 8 10z' fill='%231d1b17'/%3E%3Ccircle cx='23' cy='9' r='3' fill='%23f2ede3'/%3E%3C/svg%3E";

const CSS = `
@font-face{font-family:Montserrat;font-style:normal;font-weight:400 700;font-display:swap;src:url(/fonts/montserrat-latin.woff2) format("woff2")}
:root{--paper:#f2ede3;--surface:#fffcf6;--ink:#1d1b17;--ink2:#5c5549;--ink3:#857c6f;--rule:#e2d9ca;--rule2:#cbbfab;
--dune:#c2532a;--dune2:#9a3d1a;--dune-bg:#f5e1d5;
--ok:#2d7549;--ok-bg:#e1eee3;--warn:#9c620c;--warn-bg:#f5e8cc;--alert:#b83124;--alert-bg:#f6dfda;--info:#2a5f80;--info-bg:#dfe9ef;
--head:Montserrat,"Avenir Next",Avenir,"Helvetica Neue",Arial,sans-serif;
--body:Montserrat,"Avenir Next",Avenir,"Helvetica Neue",Arial,sans-serif;
--mono:"Cascadia Mono","SF Mono","JetBrains Mono",Consolas,"Liberation Mono",monospace;--r:6px}
*{box-sizing:border-box}html{-webkit-text-size-adjust:100%}
body{margin:0;background:var(--paper);color:var(--ink);font:15px/1.6 var(--body);font-variant-numeric:tabular-nums}
a{color:var(--dune2);text-underline-offset:3px}
.wrap{max-width:1100px;margin:0 auto;padding:0 20px}
.skip{position:absolute;left:-999px}.skip:focus{left:12px;top:12px;background:var(--ink);color:var(--paper);padding:8px 12px;z-index:9}
:focus-visible{outline:2px solid var(--dune);outline-offset:2px}
.bar{background:var(--ink);color:var(--paper)}
.bar-in{display:flex;align-items:center;gap:16px;min-height:58px;flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;color:var(--paper);text-decoration:none;font:600 20px/1 var(--head);letter-spacing:.01em;margin-right:auto}
.brand b{color:#f08a5d;font-weight:600}.brand svg{width:30px;height:30px;flex:none}
#status{display:flex;align-items:center;gap:14px;font:14px/1 var(--head)}
.chip{display:inline-flex;align-items:center;gap:8px;padding:6px 11px;border-radius:999px;background:#2e2a24;font-weight:600;letter-spacing:.04em;text-decoration:none}
.chip i{width:8px;height:8px;border-radius:50%;background:currentColor}
.chip.ok{color:#86d6a1}.chip.info{color:#8cc3e3}.chip.warn{color:#f0bd5c}.chip.alert{color:#ff8f80}
.clock{color:#e2d9ca}.clock small{color:#9b9183;font-size:12px;margin-left:4px}
.tabs{background:var(--surface);border-bottom:1px solid var(--rule);position:sticky;top:0;z-index:5}
.tabs-in{display:flex;gap:2px;overflow-x:auto;scrollbar-width:none}.tabs-in::-webkit-scrollbar{display:none}
.tabs a{display:flex;align-items:center;gap:7px;padding:14px 10px 11px;color:var(--ink2);text-decoration:none;font:600 14px/1 var(--head);white-space:nowrap;border-bottom:3px solid transparent}
.tabs a:hover{color:var(--ink)}.tabs a[aria-current]{color:var(--ink);border-bottom-color:var(--dune)}
.i{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;flex:none}
main{padding-top:36px;padding-bottom:40px}
.ph{display:flex;justify-content:space-between;align-items:flex-end;gap:12px 20px;flex-wrap:wrap;margin-bottom:22px}
.eyebrow{margin:0 0 6px;font:600 12px/1.3 var(--head);letter-spacing:.09em;text-transform:uppercase;color:var(--dune2)}
h1{margin:0;font:700 clamp(26px,3.6vw,36px)/1.15 var(--head);letter-spacing:-.02em}
h1 small{color:var(--ink3);font-weight:400}
.lead{margin:8px 0 0;color:var(--ink2);max-width:62ch}
.live{display:inline-flex;align-items:center;gap:8px;margin:0;font:13px/1 var(--head);color:var(--ink2)}
.live i{width:8px;height:8px;border-radius:50%;background:var(--ok);animation:pulse 2s infinite}
@keyframes pulse{0%{box-shadow:0 0 0 0 rgba(45,117,73,.45)}70%,100%{box-shadow:0 0 0 8px rgba(45,117,73,0)}}
@media (prefers-reduced-motion:reduce){.live i{animation:none}}
.panel{background:var(--surface);border:1px solid var(--rule);border-radius:var(--r);padding:18px 20px;margin:0 0 20px}
.ph2{display:flex;align-items:baseline;justify-content:space-between;gap:12px;margin:0 0 14px;padding-bottom:10px;border-bottom:1px solid var(--rule);font:600 13px/1.2 var(--head);letter-spacing:.07em;text-transform:uppercase}
.ph2 span{font-weight:400;letter-spacing:.02em;text-transform:none;color:var(--ink3)}
.cols{display:grid;grid-template-columns:1.35fr 1fr;gap:20px;align-items:start}
.empty{color:var(--ink3);margin:0}
@media (max-width:820px){.cols{grid-template-columns:1fr}}
.hero{display:grid;grid-template-columns:1.45fr 1fr;gap:20px;margin-bottom:20px}
@media (max-width:820px){.hero{grid-template-columns:1fr}}
.pitch{border-left:3px solid var(--dune);padding:2px 0 2px 18px;font-size:18px;line-height:1.55;align-self:center}
.pitch p{margin:0}@media (max-width:600px){.pitch{font-size:16px}}
.decision{display:flex;flex-direction:column;justify-content:center;gap:4px;padding:16px 18px;border-radius:var(--r);border:1px solid;margin:0 0 20px}
.hero .decision{margin:0}
.decision b{font:700 19px/1.2 var(--head);letter-spacing:.04em;text-transform:uppercase}
.decision span{color:var(--ink)}.decision a{color:inherit;font-weight:600}
.decision.go{background:var(--ok-bg);border-color:#bcd7c2;color:var(--ok)}
.decision.stop{background:var(--alert-bg);border-color:#ebc0b8;color:var(--alert)}
.tiles{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:1px;background:var(--rule);border:1px solid var(--rule);border-radius:var(--r);overflow:hidden}
@media (max-width:720px){.tiles{grid-template-columns:repeat(2,minmax(0,1fr))}.tiles>.tile:last-child:nth-child(odd){grid-column:1/-1}}
.tile{background:var(--surface);padding:13px 14px 14px;display:flex;flex-direction:column;gap:7px}
.tile .lbl{font:600 12px/1 var(--head);letter-spacing:.05em;text-transform:uppercase;color:var(--ink3)}
.tile .val{font:700 27px/1 var(--head);letter-spacing:-.02em}
.tile .val small{font-size:14px;font-weight:400;color:var(--ink3);margin-left:4px}
.tile .note{font-size:12px;color:var(--ink3);margin-top:-2px}
.tile.warn .val{color:var(--warn)}.tile.alert .val{color:var(--alert)}
.tile.warn .note,.tile.alert .note{font-weight:600;color:var(--ink2)}
.gauge{height:4px;background:var(--rule);border-radius:2px;overflow:hidden}
.gauge i{display:block;height:100%;background:var(--ok);border-radius:2px}
.tile.warn .gauge i{background:var(--warn)}.tile.alert .gauge i{background:var(--alert)}.tile.info .gauge i{background:var(--info)}
.alerts{list-style:none;margin:0;padding:0}
.alerts li{display:grid;grid-template-columns:90px 1fr;gap:12px;padding:12px 0;border-top:1px solid var(--rule)}
.alerts li:first-child{border-top:0;padding-top:2px}
.alerts p{margin:2px 0 0;color:var(--ink2);font-size:15px}
.lv{justify-self:start;align-self:start;font:700 11px/1 var(--head);letter-spacing:.07em;text-transform:uppercase;padding:5px 7px;border-radius:4px;white-space:nowrap}
.lv.ok{background:var(--ok-bg);color:var(--ok)}.lv.info{background:var(--info-bg);color:var(--info)}.lv.warn{background:var(--warn-bg);color:var(--warn)}.lv.alert{background:var(--alert-bg);color:var(--alert)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:9px;font:600 15px/1.1 var(--head);letter-spacing:.02em;padding:11px 16px;border-radius:var(--r);border:1px solid var(--ink);background:var(--ink);color:var(--paper);text-decoration:none;cursor:pointer}
.btn:hover{background:#39342d}
.btn.accent{background:var(--dune);border-color:var(--dune)}.btn.accent:hover{background:var(--dune2);border-color:var(--dune2)}
.btn.ghost{background:transparent;color:var(--ink);border-color:var(--rule2)}.btn.ghost:hover{border-color:var(--ink)}
.btn.sm{padding:7px 11px;font-size:14px}
.quick{display:grid;gap:10px}.quick form{margin:0}.quick .btn{width:100%;justify-content:flex-start}
.facts{display:grid;grid-template-columns:auto 1fr;gap:7px 16px;margin:16px 0 0;font-size:15px}
.facts dt{color:var(--ink3)}.facts dd{margin:0;font-weight:600}
.term{margin:0 0 20px;background:var(--ink);border-radius:var(--r);overflow:hidden}
.term figcaption{display:flex;align-items:center;gap:8px;padding:10px 14px;font:600 12px/1 var(--head);letter-spacing:.07em;text-transform:uppercase;color:#a99f90;border-bottom:1px solid #35302a}
.term pre{margin:0;padding:14px;overflow-x:auto;font:14px/1.7 var(--mono);color:#efe8db}
.term .p{color:#f08a5d}.term .d{color:#e8c37a}.term .u{color:#9ccbe6}
table{width:100%;border-collapse:collapse;font-size:15px}
th,td{text-align:left;padding:10px 8px;border-bottom:1px solid var(--rule);vertical-align:middle}
th{font:600 12px/1.2 var(--head);letter-spacing:.05em;text-transform:uppercase;color:var(--ink3)}
tr:last-child td{border-bottom:0}.tw{overflow-x:auto}
.tag{display:inline-block;font:600 11px/1 var(--mono);padding:4px 6px;border-radius:4px}
.tag.terminal{background:var(--ink);color:#f0bd5c}.tag.web{background:var(--info-bg);color:var(--info)}
.flash{display:flex;gap:6px 12px;align-items:baseline;flex-wrap:wrap;padding:12px 16px;border-radius:var(--r);margin:0 0 20px;border:1px solid #bcd7c2;background:var(--ok-bg)}
.flash b{font:700 13px/1.2 var(--head);letter-spacing:.05em;text-transform:uppercase;color:var(--ok)}
.flash.info{background:var(--info-bg);border-color:#bdd2de}.flash.info b{color:var(--info)}
.flash.warn{background:var(--warn-bg);border-color:#e6cf9f}.flash.warn b{color:var(--warn)}
.flash.alert{background:var(--alert-bg);border-color:#ebc0b8}.flash.alert b{color:var(--alert)}
.meter{display:flex;align-items:center;gap:12px;margin:0 0 20px}
.meter span{flex:1;height:8px;background:var(--rule);border-radius:4px;overflow:hidden}
.meter i{display:block;height:100%;background:var(--ok)}
.meter b{font:600 15px/1 var(--head);white-space:nowrap}
.cat{margin:0 0 22px}.cat h2{margin:0 0 8px;font:600 13px/1.2 var(--head);letter-spacing:.07em;text-transform:uppercase;color:var(--ink2)}
.items{list-style:none;margin:0;padding:0;border:1px solid var(--rule);border-radius:var(--r);background:var(--surface);overflow:hidden}
.items li+li{border-top:1px solid var(--rule)}.items form{margin:0}
.toggle{width:100%;display:grid;grid-template-columns:26px 1fr auto;gap:14px;align-items:center;padding:13px 16px;background:none;border:0;text-align:left;font:inherit;color:inherit;cursor:pointer}
.toggle:hover{background:#faf4ea}
.box{width:24px;height:24px;border:2px solid var(--rule2);border-radius:5px;display:grid;place-items:center;background:#fff}
.box svg{width:16px;height:16px;fill:none;stroke:#fff;stroke-width:3;stroke-linecap:round;stroke-linejoin:round;opacity:0}
.done .box{background:var(--ok);border-color:var(--ok)}.done .box svg{opacity:1}
.toggle b{display:block;font-weight:600}.toggle small{color:var(--ink3);font-size:14px}.done .toggle b{color:var(--ink2)}
.side{display:flex;align-items:center;gap:10px}
.crit{font:700 11px/1 var(--head);letter-spacing:.05em;text-transform:uppercase;color:var(--alert);background:var(--alert-bg);padding:4px 6px;border-radius:4px}
.done .crit{color:var(--ok);background:var(--ok-bg)}
.act{font:600 13px/1 var(--head);color:var(--dune2);min-width:58px;text-align:right}.done .act{color:var(--ink3)}
.timeline{list-style:none;margin:0;padding:0}
.timeline li{display:grid;grid-template-columns:54px 14px 1fr auto;gap:14px;align-items:center;padding:12px 0;border-top:1px solid var(--rule)}
.timeline li:first-child{border-top:0}
.timeline time{font:600 17px/1 var(--head)}
.timeline .pt{width:12px;height:12px;border-radius:50%;border:2px solid var(--rule2);background:var(--surface)}
.timeline .done .pt{background:var(--ok);border-color:var(--ok)}.timeline .late .pt{border-color:var(--alert)}
.timeline b{font-weight:600}.timeline small{display:block;color:var(--ink3);font-size:13px}
.timeline form{margin:0}
.st{font:600 11px/1 var(--head);letter-spacing:.05em;text-transform:uppercase;margin-left:8px}
.st.done{color:var(--ok)}.st.late{color:var(--alert)}.st.todo{color:var(--ink3)}
.timeline li.now{display:flex;gap:10px;align-items:center;padding:7px 0;border-top:2px solid var(--dune);color:var(--dune2);font:600 12px/1 var(--head);letter-spacing:.07em;text-transform:uppercase}
@media (max-width:560px){.timeline li{grid-template-columns:48px 1fr auto}.timeline .pt{display:none}}
.water{display:grid;grid-template-columns:auto 1fr;gap:28px;align-items:center}
@media (max-width:640px){.water{grid-template-columns:1fr;justify-items:center}}
.ring{width:176px;height:176px;border-radius:50%;display:grid;place-items:center}
.ring>div{width:142px;height:142px;border-radius:50%;background:var(--surface);display:grid;place-content:center;text-align:center}
.ring b{font:600 42px/1 var(--head)}.ring small{display:block;color:var(--ink3);font:600 11px/1.2 var(--head);letter-spacing:.07em;text-transform:uppercase;margin-top:6px}
.water .tiles{width:100%}
.sizes{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}
@media (max-width:640px){.sizes{grid-template-columns:repeat(2,1fr)}}
.sizes form{margin:0}.sizes .btn{width:100%;padding:16px 8px;font-size:17px}
.code{display:flex;gap:10px;justify-content:center;margin:6px 0 22px}
.code span{width:64px;height:82px;display:grid;place-items:center;font:700 44px/1 var(--mono);background:var(--ink);color:#f7efe2;border-radius:var(--r)}
.field{display:block;margin:0 0 18px}
.field>span,.choices legend{display:block;font:600 12px/1 var(--head);letter-spacing:.07em;text-transform:uppercase;color:var(--ink3);margin-bottom:9px;padding:0}
.codein{font:600 26px/1 var(--mono);letter-spacing:.35em;padding:11px 14px;width:190px;border:1px solid var(--rule2);border-radius:var(--r);background:#fff;color:var(--ink)}
.choices{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;border:0;padding:0;margin:0 0 18px}
@media (max-width:640px){.choices{grid-template-columns:1fr}}
.choice{position:relative;display:block}
.choice input{position:absolute;opacity:0}
.choice span{display:block;height:100%;padding:13px 14px;border:1px solid var(--rule2);border-radius:var(--r);background:#fff;cursor:pointer}
.choice b{display:block}.choice small{color:var(--ink3);font-size:14px}
.choice input:checked+span{border-color:var(--ink);box-shadow:inset 0 0 0 1px var(--ink);background:#fbf7ef}
.choice.alert input:checked+span{border-color:var(--alert);box-shadow:inset 0 0 0 1px var(--alert);background:var(--alert-bg)}
.choice input:focus-visible+span{outline:2px solid var(--dune);outline-offset:2px}
@media (max-width:900px){.kv{grid-template-columns:repeat(2,minmax(0,1fr))!important}}@media (max-width:520px){.kv{grid-template-columns:1fr!important}}
.kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:1px;background:var(--rule);border:1px solid var(--rule);border-radius:var(--r);overflow:hidden;margin:0 0 20px}
.kv>div{background:var(--surface);padding:14px 16px}
.kv span{display:block;font:600 12px/1 var(--head);letter-spacing:.05em;text-transform:uppercase;color:var(--ink3);margin-bottom:8px}
.kv b{font:600 18px/1.3 var(--head)}.kv small{display:block;color:var(--ink3);font-size:14px;margin-top:3px}
.log{list-style:none;margin:0;padding:0}
.log li{display:grid;grid-template-columns:50px 74px 1fr;gap:10px;padding:9px 0;border-top:1px solid var(--rule);align-items:baseline}
.log li:first-child{border-top:0}.log time{font:600 14px/1 var(--head);color:var(--ink2)}
.mapwrap{display:grid;grid-template-columns:auto 1fr;gap:20px;align-items:start}
@media (max-width:920px){.mapwrap{grid-template-columns:1fr}}
.map{margin:0;padding:16px 18px;background:#f9f2e4;border:1px solid var(--rule);border-radius:var(--r);font:15px/1.2 var(--mono);color:var(--ink3);overflow-x:auto}
.k-dune{color:#b88a4c}.k-lee{color:#d9c7a8}.k-todo{color:var(--ink2)}.k-done{color:var(--ok);font-weight:700}
.k-stop{color:var(--dune);font-weight:700}.k-stopdone{color:var(--ok);font-weight:700}.k-camp{color:var(--ink);font-weight:700}
.k-me{background:var(--dune);color:#fff;font-weight:700;border-radius:3px}.k-robot{color:var(--info);font-weight:700}
.k-sentinel{color:#3f56a0;font-weight:700}.k-heli{color:var(--warn);font-weight:700}.k-snake{color:var(--alert);font-weight:700}
.keys{list-style:none;margin:0;padding:0}
.keys li{display:flex;gap:10px;align-items:baseline;padding:6px 0;border-top:1px solid var(--rule)}.keys li:first-child{border-top:0}
.keys .sym{font:700 15px/1 var(--mono);width:18px;text-align:center;flex:none}
.keys .t{margin-left:auto;font:600 14px/1 var(--head);color:var(--ink3)}
.seg{display:flex;flex-wrap:wrap;gap:6px}.facts dd .seg{font-weight:400}
.seg a{padding:7px 10px;border:1px solid var(--rule2);border-radius:var(--r);text-decoration:none;color:var(--ink);font:600 14px/1 var(--head);background:var(--surface)}
.seg a:hover{border-color:var(--ink)}.seg a[aria-current]{background:var(--ink);color:var(--paper);border-color:var(--ink)}
.chart{width:100%;height:auto;display:block}
.chart .g{stroke:var(--rule);stroke-width:1}.chart .ax{font:12px var(--head);fill:var(--ink3)}
.chart .area{fill:var(--dune-bg)}.chart .line{fill:none;stroke:var(--dune);stroke-width:2;stroke-linejoin:round}
.chart .th{stroke-width:1.5;stroke-dasharray:5 4}.chart .th.warn{stroke:var(--warn)}.chart .th.alert{stroke:var(--alert)}
.chart .thl{font:600 12px var(--head);fill:var(--ink2)}
.chart .now{stroke:var(--ink);stroke-width:1}.chart .dot{fill:var(--ink);stroke:var(--surface);stroke-width:2}
.chart .nowl{font:600 13px var(--head);fill:var(--ink)}
.chart .hit{fill:transparent}.chart .hit:hover{fill:rgba(29,27,23,.06)}
details{margin-top:10px}summary{cursor:pointer;color:var(--dune2);font:600 14px/1.4 var(--head)}
.hours{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:6px;list-style:none;padding:0;margin:12px 0 0}
.hours li{border:1px solid var(--rule);border-radius:4px;padding:6px;text-align:center;font-size:14px}
.hours b{display:block;font:600 12px/1 var(--head);color:var(--ink3);margin-bottom:3px}
.range{position:relative;display:block;height:6px;background:var(--rule);border-radius:3px;min-width:100px}
.range i{position:absolute;top:0;bottom:0;background:linear-gradient(90deg,#d9a55a,var(--dune));border-radius:3px}
.note-box{border-left:3px solid var(--warn);background:var(--warn-bg);padding:12px 16px;border-radius:0 var(--r) var(--r) 0;margin:0 0 20px}
.cmds td:first-child{font:14px/1.4 var(--mono);white-space:nowrap}
code{font-family:var(--mono);font-size:.92em}
.foot{display:flex;flex-wrap:wrap;gap:6px 18px;justify-content:space-between;padding-top:18px;padding-bottom:36px;border-top:1px solid var(--rule);color:var(--ink3);font-size:14px}
.foot code{color:var(--ink2)}
`;

const NAV = [['/', 'Cockpit', 'cockpit'], ['/meteo', 'Météo', 'meteo'], ['/carte', 'Carte', 'carte'], ['/checklist', 'Sac', 'sac'], ['/missions', 'Missions', 'missions'], ['/eau', 'Eau', 'eau'], ['/vigilance', 'Vigilance', 'vigilance'], ['/qg', 'QG', 'qg'], ['/aide', 'Terminal', 'terminal']];

// les pages de suivi se mettent a jour toutes les 15 s : sans JS par meta refresh,
// avec JS on ne remplace que le contenu (pas de clignotement, on garde le defilement)
const REFRESH_S = 15;
const liveScript = (path) => `<script>(function(){var u=${JSON.stringify(path)};setInterval(function(){if(document.hidden)return;fetch(u,{headers:{Accept:'text/html'}}).then(function(r){return r.ok?r.text():null}).then(function(t){if(!t)return;var d=new DOMParser().parseFromString(t,'text/html');['main','status'].forEach(function(id){var a=document.getElementById(id),b=d.getElementById(id);if(a&&b)a.replaceWith(b)})}).catch(function(){})},${REFRESH_S * 1000})})();</script>`;

function statusChip(s) {
  return `<a class="chip ${s.level}" href="/qg"><i></i>${LVL[s.level]} · ${s.alerts.length} alerte${s.alerts.length > 1 ? 's' : ''}</a><span class="clock">${s.sensors.clock}<small>heure du Namib</small></span>`;
}

function layout(ctx, title, path, body, { refresh = false, s = null, posted = false } = {}) {
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${refresh ? `<noscript><meta http-equiv="refresh" content="${REFRESH_S};url=${path}"></noscript>` : ''}<meta name="theme-color" content="#1d1b17">
<title>${esc(title)} · ${esc(APP.name)}</title><link rel="preload" href="/fonts/montserrat-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="icon" href="${FAVICON}"><style>${CSS}</style></head>
<body><a class="skip" href="#main">Aller au contenu</a>
<header class="bar"><div class="wrap bar-in"><a class="brand" href="/">${LOGO}<span>Namib <b>Cockpit</b></span></a><div id="status">${s ? statusChip(s) : ''}</div></div></header>
<nav class="tabs" aria-label="Navigation principale"><div class="wrap tabs-in">${NAV.map(([h, l, i]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${icon(i)}<span>${l}</span></a>`).join('')}</div></nav>
<main id="main" class="wrap">${body}</main>
<footer class="wrap foot"><span>${esc(APP.team)} · Nuit de l’Info 2026 · sujet « Explorateur »</span><span>Liaison satellite lente ? Le même cockpit en texte : <code>curl -sL ${esc(ctx.base)}</code></span></footer>
${posted ? `<script>history.replaceState(null,'',${JSON.stringify(path)})</script>` : ''}${refresh ? liveScript(path) : ''}</body></html>`;
}

const live = `<p class="live"><i></i>Mise à jour automatique toutes les ${REFRESH_S} s</p>`;
const pageHead = (eyebrow, title, lead = '', aside = '') =>
  `<header class="ph"><div><p class="eyebrow">${eyebrow}</p><h1>${title}</h1>${lead ? `<p class="lead">${lead}</p>` : ''}</div>${aside}</header>`;

const termLine = (ctx, path, data) =>
  `<span class="p">$</span> curl -sL ${data ? `<span class="d">${esc(data)}</span> ` : ''}<span class="u">${esc(ctx.base + path)}</span>`;
const term = (ctx, lines, title = 'La même chose dans un terminal') =>
  `<figure class="term"><figcaption>${icon('terminal')}${title}</figcaption><pre>${lines.map(([p, d]) => termLine(ctx, p, d)).join('\n')}</pre></figure>`;

const flash = (res) =>
  res ? `<div class="flash ${res.level}" role="status"><b>${esc(res.title || (res.ok ? 'C’est noté' : 'Action refusée'))}</b><span>${esc(res.msg)}</span></div>` : '';

function decision(d) {
  if (d.go) return '<div class="decision go"><b>Sortie autorisée</b><span>Conditions réunies, sac complet.</span></div>';
  const sac = d.reasons.some((r) => r.includes('critique')) ? '<a href="/checklist">Compléter le sac</a>' : '';
  return `<div class="decision stop"><b>Sortie déconseillée</b><span>${esc(cap(d.reasons.join(', ')))}.</span>${sac}</div>`;
}

function tile(label, value, unit, f, level = '', note = '') {
  const n = note || (level === 'alert' ? 'seuil d’alerte dépassé' : level === 'warn' ? 'au-dessus de la normale' : '');
  return `<div class="tile ${level}"><span class="lbl">${label}</span><b class="val">${esc(fr(value))}<small>${unit}</small></b><span class="gauge"><i style="width:${Math.round(frac(f) * 100)}%"></i></span>${n ? `<span class="note">${n}</span>` : ''}</div>`;
}

function alertsHtml(alerts) {
  if (!alerts.length) return '<p class="empty">Aucune alerte en cours.</p>';
  return `<ul class="alerts">${alerts.map((a) => `<li><span class="lv ${a.level}">${LVL[a.level]}</span><div><b>${esc(a.title)}</b><p>${esc(a.text)}</p></div></li>`).join('')}</ul>`;
}

const meter = (f, label) => `<div class="meter"><span role="img" aria-label="${pct(f)}"><i style="width:${Math.round(frac(f) * 100)}%"></i></span><b>${label}</b></div>`;
const lv = (v, w, a) => (v >= a ? 'alert' : v >= w ? 'warn' : '');

function home(ctx, s) {
  const m = s.sensors;
  const v = s.vigil.last;
  return layout(ctx, 'Cockpit', '/', `
${pageHead(`Mission « Seul dans le Namib » · explorateur ${esc(APP.explorer)}`, 'Cockpit de l’explorateur', '', live)}
<section class="hero"><div class="pitch">${APP.pitch.map((p) => `<p>${esc(p)}</p>`).join('')}</div>${decision(s.decision)}</section>
<section class="panel"><h2 class="ph2">Constantes <span>capteurs en direct · ${m.clock}</span></h2><div class="tiles">
${tile('Air', m.air, '°C', m.air / 50, lv(m.air, 36, 42))}${tile('Sol', m.ground, '°C', m.ground / 75, lv(m.ground, 50, 62))}${tile('Humidité', m.humidity, '%', m.humidity / 100)}${tile('Vent', m.wind, 'km/h', m.wind / 60, lv(m.wind, 25, 34))}
${tile('Pouls', m.pulse, 'bpm', m.pulse / 140, lv(m.pulse, 95, 110))}${tile('Corps', m.bodyTemp, '°C', (m.bodyTemp - 35) / 5, lv(m.bodyTemp, 37.5, 37.8))}${tile('Hydratation', m.hydration, '%', m.hydration / 100, m.hydration < 75 ? 'warn' : '')}${tile('Batterie', m.battery, '%', m.battery / 100, m.battery < 30 ? 'alert' : '')}
</div></section>
<div class="cols">
<section class="panel"><h2 class="ph2">Alertes <span>${s.alerts.length} en cours</span></h2>${alertsHtml(s.alerts)}</section>
<section class="panel"><h2 class="ph2">Actions rapides</h2><div class="quick">
<form method="post" action="/eau"><input type="hidden" name="cl" value="50"><button class="btn accent" type="submit">${icon('eau')}Boire 50 cl</button></form>
<a class="btn" href="/vigilance">${icon('vigilance')}Contrôle de vigilance</a>
<a class="btn ghost" href="/checklist">${icon('sac')}Vérifier le sac · ${s.checklist.count}/${s.checklist.total}</a>
<a class="btn ghost" href="/carte">${icon('carte')}${esc(s.pos.text)}</a></div>
<dl class="facts"><dt>Eau bue</dt><dd>${s.water.litres} L sur ${s.water.goalL} L</dd><dt>Missions</dt><dd>${s.missions.count}/${s.missions.total} faites</dd><dt>Vigilance</dt><dd>${v ? `${esc(content.etats[v.etat].label)}, ${ago(s.now, v.t)}` : 'aucun contrôle reçu'}</dd></dl></section>
</div>
${term(ctx, [['', ''], ['/checklist', '-d item=radio']], 'Le même cockpit dans un terminal')}`, { refresh: true, s });
}

// courbe de la journee : une seule serie, pas de legende (le titre la nomme)
function tempChart(H, nowH) {
  const W = 720, HT = 230, L = 40, R = 92, T = 16, B = 30;
  const lo = Math.min(10, Math.floor(Math.min(...H) / 10) * 10);
  const hi = Math.max(50, Math.ceil(Math.max(...H) / 10) * 10);
  const x = (h) => L + (h / 23) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (HT - T - B);
  const step = (W - L - R) / 23;
  const pts = H.map((v, h) => `${x(h).toFixed(1)},${y(v).toFixed(1)}`);
  const parts = [];
  for (let v = lo; v <= hi; v += 10) parts.push(`<line class="g" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}°</text>`);
  for (let h = 0; h < 24; h += 3) parts.push(`<text class="ax" x="${x(h)}" y="${HT - 9}" text-anchor="middle">${h} h</text>`);
  for (const [v, k, label] of [[36, 'warn', '36° chaleur'], [42, 'alert', '42° danger']]) {
    parts.push(`<line class="th ${k}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="thl" x="${W - R + 8}" y="${y(v) + 4}">${label}</text>`);
  }
  parts.push(`<path class="area" d="M${x(0)},${y(lo)} L${pts.join(' L')} L${x(23)},${y(lo)} Z"/><polyline class="line" points="${pts.join(' ')}"/>`);
  const nh = Math.floor(nowH);
  const nx = x(nh), ny = y(H[nh]);
  parts.push(`<line class="now" x1="${nx}" x2="${nx}" y1="${T}" y2="${HT - B}"/><circle class="dot" cx="${nx}" cy="${ny}" r="5"><title>Relevé de ${nh} h : ${fr(H[nh])} °C</title></circle>`);
  H.forEach((v, h) => parts.push(`<rect class="hit" x="${(x(h) - step / 2).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${HT - T - B}"><title>${h} h : ${fr(v)} °C</title></rect>`));
  return `<svg class="chart" viewBox="0 0 ${W} ${HT}" role="img" aria-label="Température de l’air heure par heure, de ${fr(Math.min(...H))} à ${fr(Math.max(...H))} °C">${parts.join('')}</svg>`;
}

const RISK = { faible: 'ok', modéré: 'warn', élevé: 'alert' };

function meteo(ctx, s) {
  const m = s.sensors;
  const H = s.hourly;
  const storm = s.forecast.find((f) => f.sand);
  const rows = s.forecast.map((f) => {
    const a = ((f.min - 10) / 40) * 100, b = ((f.max - 10) / 40) * 100;
    return `<tr><td><b>${esc(f.label)}</b></td><td>${esc(f.sky)}</td><td>${f.min}°</td><td><b>${f.max}°</b></td><td><span class="range" aria-hidden="true"><i style="left:${a.toFixed(0)}%;width:${(b - a).toFixed(0)}%"></i></span></td><td>${f.wind} km/h</td><td><span class="lv ${RISK[f.risk]}">${f.risk}</span></td></tr>`;
  }).join('');
  return layout(ctx, 'Météo', '/meteo', `
${pageHead(`${esc(APP.camp.name)} · ${m.clock}`, 'Météo du camp', 'Mesures en direct et prévisions sur quatre jours. Les seuils de chaleur déclenchent les alertes du cockpit.')}
${storm ? `<div class="note-box"><b>Tempête de sable prévue ${esc(storm.label.toLowerCase())}</b> : protéger les panneaux solaires et fermer l’abri.</div>` : ''}
<section class="panel"><h2 class="ph2">Maintenant</h2><div class="tiles" style="--n:5">
${tile('Air', m.air, '°C', m.air / 50, lv(m.air, 36, 42))}${tile('Sol', m.ground, '°C', m.ground / 75, lv(m.ground, 50, 62))}${tile('Humidité', m.humidity, '%', m.humidity / 100)}${tile('Vent', m.wind, 'km/h', m.wind / 60, lv(m.wind, 25, 34))}${tile('Indice UV', m.uv, '', m.uv / 11, lv(m.uv, 8, 11))}
</div></section>
<section class="panel"><h2 class="ph2">Température de l’air aujourd’hui <span><b style="color:var(--ink)">● relevé de ${Math.floor(m.hour)} h : ${fr(H[Math.floor(m.hour)])} °C</b> · min ${fr(Math.min(...H))} °C · max ${fr(Math.max(...H))} °C</span></h2>
${tempChart(H, m.hour)}
<details><summary>Voir les valeurs heure par heure</summary><ol class="hours">${H.map((v, h) => `<li><b>${h} h</b>${fr(v)}°</li>`).join('')}</ol></details></section>
<section class="panel"><h2 class="ph2">Prévisions</h2><div class="tw"><table><thead><tr><th>Jour</th><th>Ciel</th><th>Min</th><th>Max</th><th>Amplitude</th><th>Vent</th><th>Risque</th></tr></thead><tbody>${rows}</tbody></table></div></section>
${term(ctx, [['/meteo', '']])}`, { s });
}

// les cases voisines du meme genre partagent un seul <span>
function mapHtml(m) {
  return m.grid.map((row) => {
    let out = '', k = null, buf = '';
    const flush = () => {
      if (buf) out += k === 'sand' ? esc(buf) : `<span class="k-${k}">${esc(buf)}</span>`;
      buf = '';
    };
    for (const cell of row) {
      if (cell.k !== k) { flush(); k = cell.k; }
      buf += cell.ch;
    }
    flush();
    return out;
  }).join('\n');
}

const STATE_LV = { avant: 'info', marche: 'ok', pause: 'info', rentre: 'ok' };

function carte(ctx, s, view) {
  const { pos } = view;
  const m = map.build(pos, { w: 50, h: 17, snake: s.snake });
  const stops = sim.STOPS;
  const last = stops.length - 1;
  const steps = stops.map((p, i) => {
    const sym = i === 0 ? '<span class="k-camp">▲</span>' : i === last ? '<span class="k-camp">▲</span>' : `<span class="k-${pos.done > 0 && i <= pos.stop ? 'stopdone' : 'stop'}">${i}</span>`;
    return `<li><b class="sym">${sym}</b><span>${esc(i === last ? 'Retour au camp' : p.label)}${p.note ? ` <small class="empty">· ${esc(p.note)}</small>` : ''}</span><span class="t">${i === 0 ? p.dep : p.arr}</span></li>`;
  }).join('');
  const keys = [['me', '@', APP.explorer], ['robot', 'Q', 'QrX16, robot mule'], ['sentinel', 'C', 'CH2019, sentinelle'], ['heli', 'H', 'Hélisurface'], ...(s.snake ? [['snake', 'S', 'Serpent signalé']] : []), ['done', '•', 'Chemin parcouru'], ['todo', '·', 'Chemin à faire'], ['dune', '^', 'Crête de dune']]
    .map(([k, ch, label]) => `<li><b class="sym k-${k}">${ch}</b><span>${esc(label)}</span></li>`).join('');
  const hours = ['16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
  const seg = `<a href="/carte"${view.simulated ? '' : ' aria-current="true"'}>Maintenant</a>` + hours.map((hh) => `<a href="/carte/${hh}"${view.simulated && pos.clock === hh ? ' aria-current="true"' : ''}>${hh}</a>`).join('');
  const ns = pos.nextStop;
  const done = pos.doneKm / pos.totalKm;
  return layout(ctx, 'Carte', '/carte', `
${pageHead(`Sortie du soir · ${stops[0].dep} → ${stops[last].arr}`, 'Carte de la sortie', 'Quatre étapes et 6,8 km après la grosse chaleur, avec le relevé météo de 18:00 à la station.', view.simulated ? '' : live)}
${flash(view.error)}
<section class="panel"><h2 class="ph2">${view.simulated ? `Simulation à ${pos.clock}` : `En direct · ${pos.clock}`} <span><span class="lv ${STATE_LV[pos.state]}">${esc(pos.text)}</span></span></h2>
${meter(done, `${fr(pos.doneKm)} / ${fr(pos.totalKm)} km`)}
<dl class="facts"><dt>Position</dt><dd>${pos.lat}, ${pos.lon} <span class="empty">· ${pos.km ? `à ${fr(pos.km)} km du camp` : 'au camp'}</span></dd>${ns ? `<dt>Prochaine étape</dt><dd>${esc(ns.index < last ? ns.label : 'le camp')} dans ${fr(ns.km)} km, prévue à ${ns.at}</dd>` : ''}<dt>Heure</dt><dd><nav class="seg" aria-label="Voir la sortie à une autre heure">${seg}</nav></dd></dl></section>
${!s.decision.go && pos.state !== 'rentre' ? decision(s.decision) : ''}
<div class="mapwrap"><pre class="map" role="img" aria-label="Carte de la sortie : ${esc(pos.text)}">${mapHtml(m)}</pre>
<div><section class="panel"><h2 class="ph2">Étapes</h2><ul class="keys">${steps}</ul></section>
<section class="panel"><h2 class="ph2">Sur la carte <span>nord en haut · 1 case ≈ ${Math.round(m.kmPerCol * 1000)} m</span></h2><ul class="keys">${keys}</ul></section></div></div>
${term(ctx, [['/carte', ''], ['/carte/18:00', '']])}`, { refresh: !view.simulated, s });
}

function checklist(ctx, s, res) {
  const cl = s.checklist;
  const cats = [...new Set(cl.items.map((it) => it.cat))];
  const groups = cats.map((cat) => {
    const items = cl.items.filter((it) => it.cat === cat);
    return `<section class="cat"><h2>${esc(cat)} <span class="empty">${items.filter((it) => it.checked).length}/${items.length}</span></h2><ul class="items">${items.map((it) => `<li class="${it.checked ? 'done' : ''}"><form method="post" action="/checklist"><input type="hidden" name="${it.checked ? 'retirer' : 'item'}" value="${it.id}"><button class="toggle" type="submit" aria-pressed="${it.checked}"><span class="box">${CHECK}</span><span><b>${esc(it.label)}</b><small>${esc(it.detail)}</small></span><span class="side">${it.critical ? '<span class="crit">Critique</span>' : ''}<span class="act">${it.checked ? 'Retirer' : 'Vérifier'}</span></span></button></form></li>`).join('')}</ul></section>`;
  }).join('');
  return layout(ctx, 'Sac de sortie', '/checklist', `
${pageHead('Préparation de la sortie', `Sac de sortie <small>${cl.count}/${cl.total}</small>`, 'Touchez un élément pour le marquer comme vérifié. Les éléments critiques sont obligatoires pour partir.')}
${flash(res)}${meter(cl.count / cl.total, `${pct(cl.count / cl.total)} vérifiés`)}${decision(s.decision)}${groups}
<form method="post" action="/checklist" style="margin:0 0 24px"><input type="hidden" name="reset" value="1"><button class="btn ghost" type="submit">Tout revérifier</button></form>
${term(ctx, [['/checklist', '-d item=radio'], ['/checklist', '-d retirer=radio']])}`, { s, posted: !!res });
}

function missions(ctx, s, res) {
  const mi = s.missions;
  let marker = false;
  const nowLine = `<li class="now">Maintenant · ${s.sensors.clock}</li>`;
  const rows = mi.items.map((m) => {
    const [hh, mm] = m.at.split(':').map(Number);
    let pre = '';
    if (!marker && hh + mm / 60 > s.sensors.hour) { pre = nowLine; marker = true; }
    const st = m.done ? ['done', 'faite'] : m.late ? ['late', 'en retard'] : ['todo', 'à venir'];
    return `${pre}<li class="${st[0]}"><time>${m.at}</time><span class="pt"></span><div><b>${esc(m.label)}</b><span class="st ${st[0]}">${st[1]}</span><small>${esc(m.cat)}</small></div><form method="post" action="/missions"><input type="hidden" name="${m.done ? 'annuler' : 'tache'}" value="${m.id}"><button class="btn sm${m.done ? ' ghost' : ''}" type="submit">${m.done ? 'Rouvrir' : 'Fait'}</button></form></li>`;
  }).join('') + (marker ? '' : nowLine);
  return layout(ctx, 'Missions', '/missions', `
${pageHead(`Protocoles du jour · ${s.sensors.clock}`, `Missions <small>${mi.count}/${mi.total}</small>`, 'Les tâches repartent à zéro chaque jour à minuit, heure du Namib.')}
${flash(res)}${meter(mi.count / mi.total, `${mi.count} sur ${mi.total} faites`)}
<section class="panel"><ol class="timeline">${rows}</ol></section>
${term(ctx, [['/missions', '-d tache=panneaux'], ['/missions', '-d annuler=panneaux']])}`, { s, posted: !!res });
}

function eau(ctx, s, res) {
  const w = s.water;
  const color = w.hydration < 75 ? 'var(--alert)' : w.hydration < 85 ? 'var(--warn)' : 'var(--ok)';
  const sizes = content.eau.sizes.map((cl) => `<form method="post" action="/eau"><input type="hidden" name="cl" value="${cl}"><button class="btn${cl === 50 ? ' accent' : ' ghost'}" type="submit">${icon('eau')}+ ${cl} cl</button></form>`).join('');
  const rows = w.today.map((d) => `<tr><td>${hhmm(d.t)}</td><td><span class="tag ${d.s}">${d.s}</span></td><td><b>${d.cl} cl</b></td></tr>`).join('');
  return layout(ctx, 'Eau', '/eau', `
${pageHead('Hydratation', 'Eau', `Dans le désert, il faut ${w.goalL}&nbsp;L par jour. Chaque verre remonte l’hydratation pendant 1&nbsp;h&nbsp;30.`)}
${flash(res)}
<section class="panel water"><div class="ring" style="background:conic-gradient(${color} ${w.hydration}%,var(--rule) 0)" role="img" aria-label="Hydratation ${w.hydration} %"><div><b>${w.hydration}<small style="display:inline;font-size:18px;margin:0"> %</small></b><small>hydratation</small></div></div>
<div class="tiles" style="--n:3"><div class="tile"><span class="lbl">Bu aujourd’hui</span><b class="val" data-bu="${w.litres}">${w.litres}<small>L</small></b><span class="gauge"><i style="width:${Math.round(frac(w.totalL / w.goalL) * 100)}%;background:var(--info)"></i></span><span class="note">objectif ${w.goalL} L</span></div>
<div class="tile"><span class="lbl">Dernier verre</span><b class="val" style="font-size:22px">${w.last ? ago(s.now, w.last.t) : 'aucun'}</b><span class="note">${w.last ? `${w.last.cl} cl` : 'rien depuis ce matin'}</span></div>
${tile('Air', s.sensors.air, '°C', s.sensors.air / 50, lv(s.sensors.air, 36, 42))}</div></section>
<section class="panel"><h2 class="ph2">Boire</h2><div class="sizes">${sizes}</div></section>
<section class="panel"><h2 class="ph2">Aujourd’hui <span>${w.today.length} verre${w.today.length > 1 ? 's' : ''}</span></h2>${rows ? `<table><thead><tr><th>Heure</th><th>Depuis</th><th>Quantité</th></tr></thead><tbody>${rows}</tbody></table>` : '<p class="empty">Aucun verre enregistré.</p>'}</section>
${term(ctx, [['/eau', '-d cl=50']])}`, { s, posted: !!res });
}

function historyHtml(s, n = 8) {
  if (!s.vigil.history.length) return '<p class="empty">Aucun contrôle reçu pour l’instant.</p>';
  return `<div class="tw"><table><thead><tr><th>Heure</th><th>Depuis</th><th>Niveau</th><th>État</th><th>Réaction</th></tr></thead><tbody>${s.vigil.history.slice(0, n).map((v) =>
    `<tr><td>${hhmm(v.t)}</td><td><span class="tag ${v.s}">${v.s}</span></td><td><span class="lv ${v.level}">${LVL[v.level]}</span></td><td>${esc(content.etats[v.etat]?.label || v.etat)}</td><td>${esc(v.reaction)}${v.delay != null ? ` (${v.delay} s)` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

const ETAT_HINT = { ok: 'Tout va bien', fatigue: 'Baisse de vigilance', malaise: 'Le QG déclenche l’assistance' };

function vigilance(ctx, s, code, res) {
  const choices = Object.entries(content.etats).map(([k, v], i) =>
    `<label class="choice ${v.level}"><input type="radio" name="etat" value="${k}"${i === 0 ? ' checked' : ''}><span><b>${esc(v.label)}</b><small>${ETAT_HINT[k] || ''}</small></span></label>`).join('');
  return layout(ctx, 'Vigilance', '/vigilance', `
${pageHead('Télé-assistance', 'Contrôle de vigilance', 'Le QG vérifie que l’explorateur reste vif. Recopiez ce code le plus vite possible : le délai est mesuré.')}
${flash(res)}
<section class="panel"><div class="code" aria-label="Code ${code}">${[...code].map((d) => `<span>${d}</span>`).join('')}</div>
<form method="post" action="/vigilance"><label class="field"><span>Code</span><input class="codein" name="code" inputmode="numeric" autocomplete="off" maxlength="4" required autofocus></label>
<fieldset class="choices"><legend>Comment vous sentez-vous ?</legend>${choices}</fieldset>
<button class="btn accent" type="submit">${icon('qg')}Envoyer au QG</button></form></section>
<section class="panel"><h2 class="ph2">Derniers contrôles reçus</h2>${historyHtml(s)}</section>
${term(ctx, [['/vigilance', ''], ['/vigilance', `-d code=${code} -d etat=ok`]])}`, { s });
}

function qg(ctx, s, res) {
  const v = s.vigil.last;
  return layout(ctx, 'QG', '/qg', `
${pageHead('Star Command · suivi à distance', `Explorateur ${esc(APP.explorer)}`, '', live)}
${flash(res)}
<div class="kv"><div><span>Statut</span><b><span class="lv ${s.level}">${LVL[s.level]}</span></b><small>${s.alerts.length} alerte${s.alerts.length > 1 ? 's' : ''} active${s.alerts.length > 1 ? 's' : ''}</small></div>
<div><span>Position</span><b>${s.pos.lat}, ${s.pos.lon}</b><small><a href="/carte">${esc(s.pos.text)}</a></small></div>
<div><span>Vigilance</span><b>${v ? esc(content.etats[v.etat].label) : 'Aucun contrôle'}</b><small>${v ? `${esc(v.reaction)}, ${ago(s.now, v.t)}` : 'en attente du premier contrôle'}</small></div>
<div><span>Constantes</span><b>${s.sensors.pulse} bpm · ${fr(s.sensors.bodyTemp)} °C</b><small>hydratation ${s.sensors.hydration} %</small></div>
<div><span>Sac de sortie</span><b>${s.checklist.count}/${s.checklist.total}</b><small>${s.checklist.criticalMissing.length ? `${s.checklist.criticalMissing.length} critique(s) manquant(s)` : 'complet'}</small></div>
<div><span>Missions</span><b>${s.missions.count}/${s.missions.total}</b><small>faites aujourd’hui</small></div></div>
<div class="cols">
<section class="panel"><h2 class="ph2">Alertes actives <span>${s.alerts.length}</span></h2>${alertsHtml(s.alerts)}</section>
<section class="panel"><h2 class="ph2">Journal <span>web et terminal</span></h2>${s.log.length ? `<ul class="log">${s.log.map((e) => `<li><time>${hhmm(e.t)}</time><span><span class="tag ${e.s}">${e.s}</span></span><span>${esc(e.text)}</span></li>`).join('')}</ul>` : '<p class="empty">Rien pour l’instant.</p>'}</section>
</div>
<section class="panel"><h2 class="ph2">Contrôles de vigilance</h2>${historyHtml(s)}</section>`, { refresh: true, s, posted: !!res });
}

function help(ctx) {
  const rows = [
    ['/', '', 'Cockpit : constantes, alertes, décision de sortie'],
    ['/meteo', '', 'Météo, courbe du jour, prévisions'],
    ['/carte', '', 'Carte de la sortie, position en direct'],
    ['/carte/18:00', '', 'La sortie à une autre heure'],
    ['/checklist', '', 'Sac de sortie'],
    ['/checklist', '-d item=radio', 'Cocher un élément (retirer=ID, reset=1)'],
    ['/missions', '-d tache=panneaux', 'Valider une mission (annuler=ID)'],
    ['/eau', '-d cl=50', 'Boire 25, 50, 75 ou 100 cl'],
    ['/vigilance', '', 'Obtenir un code de vigilance'],
    ['/vigilance', '-d code=N -d etat=ok', 'Répondre : ok, fatigue ou malaise'],
    ['/qg', '', 'Vue du QG et journal'],
    ['/radar', '', 'Radar du camp'],
    ['/anim', '', 'Le même radar, animé'],
  ];
  return layout(ctx, 'Terminal', '/aide', `
${pageHead('Version texte', 'Le cockpit en ligne de commande', 'Sur le terrain, la liaison satellite est lente et chère. Tout le cockpit fonctionne aussi en texte brut, avec <code>curl</code>. Chaque écran pèse quelques kilo-octets, et une action faite ici se voit là-bas.')}
${term(ctx, [['', ''], ['/checklist', '-d item=radio'], ['/anim', '']], 'Essayez')}
<section class="panel"><h2 class="ph2">Toutes les commandes <span>curl -sL [options] adresse</span></h2><div class="tw"><table class="cmds"><tbody>${rows.map(([p, d, t]) => `<tr><td>${d ? `${esc(d)} ` : ''}${esc(p)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div></section>
<section class="panel"><h2 class="ph2">Astuces</h2><dl class="facts"><dt><code>curl.exe</code></dt><dd>sous Windows PowerShell, au lieu de curl</dd><dt><code>?nocolor</code></dt><dd>à la fin d’une adresse : affichage sans couleurs</dd><dt><code>chcp 65001</code></dt><dd>si les cadres s’affichent mal sous Windows</dd><dt><code>| less -R</code></dt><dd>pour faire défiler un écran long</dd></dl></section>`);
}

function notFound(ctx) {
  return layout(ctx, 'Introuvable', '', `
${pageHead('Erreur 404', 'Cette page n’existe pas', 'Le chemin demandé ne correspond à aucun écran du cockpit.')}
<p><a class="btn" href="/">${icon('cockpit')}Retour au cockpit</a></p>`);
}

module.exports = { home, meteo, carte, checklist, missions, eau, vigilance, qg, help, notFound };
