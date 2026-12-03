// le site web : les memes donnees que le terminal, en HTML
// en haut, le Namib a l'heure reelle (scene.js) ; en dessous, le carnet de bord de l'explorateur
// police Montserrat hebergee dans public/fonts (licence OFL)

const { content } = require('../model');
const sim = require('../sim');
const map = require('../map');
const screens = require('../term/screens');
const { painter } = require('../term/tty');
const { scene, colors } = require('./scene');

const APP = content.app;
const EXP = APP.explorer;

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]);
const fr = (n) => String(n).replace('.', ',');
const pct = (f) => `${Math.round((f || 0) * 100)} %`;
const frac = (v) => Math.max(0, Math.min(1, v || 0));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const plural = (n, word) => `${n} ${word}${n > 1 ? 's' : ''}`;
const LVL = { ok: 'OK', info: 'Info', warn: 'Attention', alert: 'Alerte' };
const hhmm = (t) => {
  const d = new Date(t + APP.utcOffset * 3600e3);
  return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
};
function ago(now, t) {
  const s = Math.max(0, Math.round((now - t) / 1000));
  if (s < 10) return 'à l’instant';
  if (s < 60) return `il y a ${s} s`;
  if (s < 3600) return `il y a ${Math.round(s / 60)} min`;
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`;
  return `il y a ${Math.round(s / 86400)} j`;
}

// icones au trait, 24 x 24
const ICONS = {
  eau: '<path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z"/>',
  vigilance: '<path d="M3 12h4l2-5 4 10 2-5h6"/>',
  sac: '<rect x="5" y="7" width="14" height="14" rx="3"/><path d="M9 7V5a3 3 0 0 1 6 0v2M9 13h6"/>',
  carte: '<path d="M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z"/><path d="M9 4v14M15 6v14"/>',
  qg: '<circle cx="12" cy="12" r="2"/><path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5.5 5.5a9 9 0 0 0 0 13M18.5 5.5a9 9 0 0 1 0 13"/>',
  play: '<path d="M7 5l12 7-12 7z"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
};
const icon = (k) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[k]}</svg>`;

// meteo dessinee, 48 x 48
const WX = {
  'Grand soleil': '<circle cx="24" cy="24" r="8"/><path d="M24 6v6M24 36v6M6 24h6M36 24h6M11 11l4 4M33 33l4 4M11 37l4-4M33 15l4-4"/>',
  Canicule: '<circle cx="24" cy="18" r="8"/><path d="M24 3v3M9 18H6M42 18h-3M13 7l2 2M35 7l-2 2"/><path d="M9 33c3-3 6 3 9 0s6 3 9 0 6 3 9 0M9 41c3-3 6 3 9 0s6 3 9 0 6 3 9 0"/>',
  'Tempête de sable': '<path d="M6 15h22a5 5 0 1 0-5-5M6 23h30a5 5 0 1 1-5 5M6 31h16"/><circle cx="30" cy="39" r="1.3"/><circle cx="38" cy="35" r="1.3"/><circle cx="13" cy="40" r="1.3"/><circle cx="22" cy="43" r="1.3"/>',
};

// visages pour l'etat de vigilance, 40 x 40
const FACES = {
  ok: '<circle cx="20" cy="20" r="16"/><circle class="f" cx="14" cy="17" r="1.8"/><circle class="f" cx="26" cy="17" r="1.8"/><path d="M13 24c4 5 10 5 14 0"/>',
  fatigue: '<circle cx="20" cy="20" r="16"/><path d="M11 18h6M23 18h6M15 27h10"/>',
  malaise: '<circle cx="20" cy="20" r="16"/><path d="M11 14l5 4-5 4M29 14l-5 4 5 4M13 29c2-2 4-2 7 0s5 2 7 0"/>',
};

// case cochee a la main
const BOX = '<svg class="cbox" viewBox="0 0 30 30" aria-hidden="true"><path class="sq" d="M5 6C11 5 18 4.6 24.5 5.5C25 12 25.2 18 24.6 24.6C18 25.2 11 25 5.4 24.4C4.8 18 5 12 5 6Z"/><path class="tick" d="M8 15.5C10 17.5 11.5 19.5 12.5 21.5C16 14 20.5 8.5 27.5 2.5"/></svg>';
const ROSE = '<svg class="rose" viewBox="0 0 52 52" aria-hidden="true"><circle cx="26" cy="28" r="17" fill="none" stroke="#2a1d16" stroke-width="1.2" stroke-dasharray="2 3"/><path d="M26 10L30 28L26 46L22 28Z" fill="#2a1d16"/><path d="M26 10L30 28L26 28Z" fill="#b9481f"/><path d="M9 28L26 25L43 28L26 31Z" fill="#2a1d16" opacity=".5"/><text x="26" y="8" text-anchor="middle" font-size="9" font-weight="700" fill="#2a1d16">N</text></svg>';
const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="8" fill="#b9481f"/><path d="M2 25l11-13 6 6 3-3 8 10z" fill="#2a1d16"/><circle cx="23" cy="9" r="3" fill="#fbeedd"/></svg>';
const FAVICON = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%23b9481f'/%3E%3Cpath d='M2 25l11-13 6 6 3-3 8 10z' fill='%232a1d16'/%3E%3Ccircle cx='23' cy='9' r='3' fill='%23fbeedd'/%3E%3C/svg%3E";

// grain du papier, encre des tampons, trait de crayon, dunes du pied de page
const GRAIN = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='220' height='220'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.85' numOctaves='3' stitchTiles='stitch'/%3E%3CfeColorMatrix values='0 0 0 0 .32 0 0 0 0 .22 0 0 0 0 .12 .28 0 0 0 -.06'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23g)'/%3E%3C/svg%3E\")";
const INKM = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.75' numOctaves='2'/%3E%3CfeColorMatrix values='0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 -4 0 0 0 3.2'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E\")";
const SQUIG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 10' preserveAspectRatio='none'%3E%3Cpath d='M2 7C30 2 52 9 84 5S146 2 198 6' fill='none' stroke='%23d9673a' stroke-width='3.2' stroke-linecap='round'/%3E%3C/svg%3E\")";
const circ = (c) => `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 60' preserveAspectRatio='none'%3E%3Cpath d='M34 9C84 2 162 4 190 19C201 31 178 51 118 54C58 58 11 50 8 32C5 17 42 7 112 6' fill='none' stroke='%23${c}' stroke-width='2.6' stroke-linecap='round'/%3E%3C/svg%3E")`;
const DUNES = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1440 40' preserveAspectRatio='none'%3E%3Cpath d='M0 40V28C120 20 220 8 360 14S600 34 760 24 1040 4 1200 12 1380 30 1440 26V40Z' fill='%232a1d16'/%3E%3C/svg%3E\")";

const CSS = `
@font-face{font-family:Montserrat;font-style:normal;font-weight:400 700;font-display:swap;src:url(/fonts/montserrat-latin.woff2) format("woff2")}
:root{--paper:#f4e9d6;--card:#fffaf0;--ink:#2a1d16;--ink2:#5f4a3b;--ink3:#7a6352;--rule:#e0cfb3;--rule2:#c9b394;
--terra:#b9481f;--terra2:#93360f;--sun:#d9673a;--sage:#3f6b3f;--warn:#8c5c08;--red:#b8361f;--blue:#2c6a96;--water:#3f8fc4;
--ok-bg:#e2ebd6;--warn-bg:#f8e7b8;--alert-bg:#f7d5ca;--info-bg:#d9e7f1;
--f:Montserrat,"Avenir Next",Avenir,"Helvetica Neue",Arial,sans-serif;--mono:"Cascadia Mono","SF Mono",Consolas,"Liberation Mono",monospace;--type:"Courier New",Courier,monospace;
--grain:${GRAIN};--inkm:${INKM}}
*{box-sizing:border-box}[hidden]{display:none!important}
html{-webkit-text-size-adjust:100%;background:var(--ink)}
body{margin:0;overflow-x:clip;color:var(--ink);font:16px/1.6 var(--f);font-variant-numeric:tabular-nums;background:var(--paper) var(--grain)}
a{color:var(--terra);text-underline-offset:3px;text-decoration-thickness:1.5px}
code{font-family:var(--mono);font-size:.9em}
.wrap{max-width:1140px;margin:0 auto;padding:0 24px}
.skip{position:absolute;left:-999px;z-index:20}.skip:focus{left:12px;top:12px;background:var(--ink);color:#fff;padding:8px 12px}
:focus-visible{outline:3px solid var(--sun);outline-offset:3px}

.sky{position:relative;isolation:isolate;overflow:hidden;color:#fff;background:#1d2547}
.scene{position:absolute;inset:0;width:100%;height:100%;z-index:-1;display:block}
@media (max-width:700px){.hero .scene{top:auto;height:min(100%,620px)}.band .scene{top:auto;height:min(100%,290px)}}
.top{display:flex;align-items:center;flex-wrap:wrap;gap:10px 16px;padding-top:18px}
.brand{display:inline-flex;align-items:center;gap:10px;margin-right:auto;color:#fff;text-decoration:none;font:700 19px/1 var(--f);text-shadow:0 1px 10px rgba(0,0,0,.3)}
.brand svg{width:34px;height:34px;flex:none;filter:drop-shadow(0 2px 6px rgba(0,0,0,.25))}
#status{display:flex;align-items:center;flex-wrap:wrap;gap:8px;font:600 14px/1 var(--f)}
.chip,.clock{display:inline-flex;align-items:center;gap:8px;padding:8px 13px;border-radius:999px;background:rgba(16,12,28,.5);color:#fff;text-decoration:none}
.chip:hover{background:rgba(16,12,28,.72)}
.chip i{width:9px;height:9px;border-radius:50%;background:var(--c,#fff);box-shadow:0 0 0 3px rgba(255,255,255,.14)}
.chip.ok{--c:#8fd49a}.chip.info{--c:#9cc9ea}.chip.warn{--c:#f3c35f}.chip.alert{--c:#ff8b78}
.sky h1,.sky .kicker,.sky .hello,.sky .tagline{text-shadow:0 2px 18px rgba(10,8,30,.4)}
.kicker{margin:0 0 8px;font:600 15px/1.35 var(--f)}
.band .head{padding:30px 24px 160px}
.band h1{margin:0;font:700 clamp(34px,5.4vw,58px)/1.02 var(--f);letter-spacing:-.035em}
.hero .head{padding:clamp(24px,5vh,56px) 24px clamp(260px,40vh,360px)}
.hero-grid{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,.85fr);gap:32px 56px;align-items:start}
.hello{margin:0 0 14px;font:500 18px/1.4 var(--f)}.hello b{font-weight:700}
.hero h1{margin:0;font:700 clamp(56px,9.4vw,118px)/.9 var(--f);letter-spacing:-.045em}
.hero h1 span{display:block;color:#ffd6a3}
.tagline{margin:20px 0 0;font:600 16px/1.45 var(--f);max-width:36ch}
.pin{position:relative;justify-self:end;max-width:400px;margin-top:22px;padding:26px 26px 78px;background:var(--card);color:var(--ink);border-radius:3px;transform:rotate(1.6deg);box-shadow:0 18px 30px -16px rgba(20,10,30,.6)}
.pin::before{content:"";position:absolute;top:-13px;left:50%;width:118px;height:28px;margin-left:-59px;background:rgba(236,214,168,.85);transform:rotate(-3deg)}
.pin p{margin:0;font-size:16px;line-height:1.6}
.pin .pin-k{margin:0 0 10px;font:700 15px/1.3 var(--f);color:var(--terra)}
.pin .stamp{position:absolute;right:22px;bottom:20px}
@media (max-width:860px){.hero-grid{grid-template-columns:1fr}.pin{justify-self:start;transform:rotate(-1deg)}}
.tabs{position:absolute;left:0;right:0;bottom:0}
.tabs-in{display:flex;align-items:flex-end;gap:5px;overflow-x:auto;scrollbar-width:none;padding-top:12px}
.tabs-in::-webkit-scrollbar{display:none}
.tabs a{flex:none;padding:11px 15px 10px;border-radius:12px 12px 0 0;background:rgba(236,222,196,.9);color:var(--ink2);text-decoration:none;font:600 15px/1 var(--f);transition:padding .18s,background .18s,color .18s}
.tabs a:hover{padding-bottom:15px;background:#f2e6d0;color:var(--ink)}
.tabs a[aria-current]{background:var(--paper) var(--grain);color:var(--ink);font-weight:700;padding-top:14px;padding-bottom:15px}
@media (max-width:760px){.tabs-in{gap:3px}.tabs a{padding:10px 10px 9px;font-size:14px}.tabs a:hover{padding-bottom:12px}.tabs a[aria-current]{padding-top:13px;padding-bottom:12px}}
@media (max-width:760px){.tabs a{padding:10px 11px 9px;font-size:14px}.tabs a:hover{padding-bottom:12px}.tabs a[aria-current]{padding-top:13px;padding-bottom:12px}}
.scene .tw{animation:twinkle 4s ease-in-out infinite}
@keyframes twinkle{50%{opacity:.15}}
.scene .halo{transform-box:fill-box;transform-origin:center;animation:halo 5s ease-in-out infinite}
@keyframes halo{50%{transform:scale(1.12)}}
.scene .blink{animation:blink 1.6s steps(1) infinite}.scene .blink.red{animation-duration:2.2s}
@keyframes blink{50%{opacity:.15}}
.scene .flag{transform-box:fill-box;transform-origin:0 50%;animation:flag 2.4s ease-in-out infinite}
@keyframes flag{50%{transform:skewY(6deg) scaleX(.9)}}
.scene .walking .body{animation:bob .5s ease-in-out infinite alternate}
@keyframes bob{to{transform:translateY(-1.6px)}}
.scene .walking .leg{transform-box:fill-box;transform-origin:50% 0;animation:step 1s ease-in-out infinite alternate}
.scene .walking .l2{animation-delay:-1s}
@keyframes step{from{transform:rotate(16deg)}to{transform:rotate(-16deg)}}
.scene .wind line{opacity:0;animation:wind 6s linear infinite}
@keyframes wind{0%{transform:translateX(-120px);opacity:0}10%{opacity:.5}90%{opacity:.35}100%{transform:translateX(1560px);opacity:0}}
.scene .c1{font:700 17px var(--f);fill:#2a1d16}.scene .c2{font:500 15px var(--f);fill:#5f4a3b}
@media (max-width:600px){.band .callout{display:none}}

#main{padding-top:48px;padding-bottom:40px;min-height:40vh}
.sec{margin:0 0 56px}
.sh{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px 16px;margin:0 0 24px}
.h2{position:relative;margin:0;font:700 clamp(23px,2.5vw,29px)/1.2 var(--f);letter-spacing:-.02em}
.h2::after{content:"";position:absolute;left:-3px;right:-8px;bottom:-9px;height:10px;background:${SQUIG} no-repeat 0 0/100% 100%}
.sub{color:var(--ink3);font-size:15px;font-weight:500}
.intro{max-width:62ch;margin:0 0 36px;font:500 clamp(18px,1.9vw,21px)/1.55 var(--f);color:var(--ink2)}
.intro b{color:var(--ink)}
.duo{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:40px 48px;align-items:start;margin:0 0 56px}
@media (max-width:860px){.duo{grid-template-columns:1fr}}
.js .rv{opacity:0;transform:translateY(18px);transition:opacity .7s ease,transform .7s cubic-bezier(.2,.7,.2,1)}
.js .rv.in{opacity:1;transform:none}

.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;padding:14px 20px;border:2px solid var(--ink);border-radius:14px;background:var(--ink);color:#fbf3e4;font:700 16px/1.15 var(--f);text-decoration:none;cursor:pointer;box-shadow:0 4px 0 rgba(42,29,22,.22);transition:transform .15s,box-shadow .15s,background .15s}
.btn:hover{transform:translateY(-2px);box-shadow:0 6px 0 rgba(42,29,22,.22)}
.btn:active{transform:translateY(2px);box-shadow:0 1px 0 rgba(42,29,22,.22)}
.btn.terra{background:var(--terra);border-color:var(--terra)}.btn.terra:hover{background:var(--terra2);border-color:var(--terra2)}
.btn.line{background:var(--card);color:var(--ink)}
.btn.sm{padding:9px 14px;font-size:14px;border-radius:11px;box-shadow:0 3px 0 rgba(42,29,22,.18)}
.btn[disabled]{opacity:.65;cursor:progress;transform:none}
.i{width:20px;height:20px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}

.brief{display:grid;grid-template-columns:minmax(0,1.45fr) minmax(0,1fr);gap:40px 64px;align-items:start}
@media (max-width:900px){.brief{grid-template-columns:1fr}}
.when{display:flex;align-items:center;gap:10px;margin:0 0 14px;font:600 15px/1.3 var(--f);color:var(--ink3)}
.dot{width:9px;height:9px;border-radius:50%;background:var(--sage);animation:ping 2.2s infinite}
@keyframes ping{0%{box-shadow:0 0 0 0 rgba(63,107,63,.45)}70%,100%{box-shadow:0 0 0 9px rgba(63,107,63,0)}}
.big{margin:0 0 16px;font:500 clamp(22px,2.6vw,30px)/1.42 var(--f);letter-spacing:-.015em}
.big b{font-weight:700;color:var(--terra)}
.who{margin:0 0 26px;font:500 19px/1.5 var(--f);color:var(--ink2)}
.verdict{margin:0;font:500 17px/1.7 var(--f);color:var(--ink2)}
.circled{position:relative;display:inline-block;margin:0 14px 0 6px;font-weight:700;color:var(--red)}
.circled::before{content:"";position:absolute;inset:-9px -14px -8px;background:${circ('b8361f')} no-repeat center/100% 100%}
.circled.go{color:var(--sage)}.circled.go::before{background-image:${circ('3f6b3f')}}
.verdict a{font-weight:700}
.quick{display:grid;gap:12px}
.quick .sh{margin-bottom:12px}
.quick form{margin:0}.quick .btn{width:100%;justify-content:flex-start}
.btn .cnt{margin-left:auto;font-weight:600;opacity:.7}
.facts{display:grid;grid-template-columns:auto 1fr;gap:8px 18px;margin:16px 0 0;font-size:15px}
.facts dt{color:var(--ink3)}.facts dd{margin:0;font-weight:600}

.ledger{display:grid;grid-template-columns:repeat(var(--n,4),minmax(0,1fr));gap:0 28px;border-top:2.5px solid var(--ink)}
@media (max-width:760px){.ledger{grid-template-columns:repeat(2,minmax(0,1fr))}}
.m{padding:16px 0 20px;border-bottom:1px solid var(--rule)}
.m .lab{display:block;font:600 15px/1.3 var(--f);color:var(--ink2)}
.m .num{display:block;margin:6px 0 12px;font:700 clamp(34px,3.6vw,46px)/1 var(--f);letter-spacing:-.035em}
.m .num small{margin-left:5px;font-size:16px;font-weight:600;letter-spacing:0;color:var(--ink3)}
.bar{display:block;height:6px;border-radius:3px;background:var(--rule);overflow:hidden}
.bar i{display:block;height:100%;border-radius:3px;background:var(--sage)}
.m.warn .num{color:var(--warn)}.m.warn .bar i{background:#c08a1c}
.m.alert .num{color:var(--red)}.m.alert .bar i{background:var(--red)}
.m.info .bar i{background:var(--water)}
.m .why{display:block;margin-top:8px;font:600 13px/1.3 var(--f);color:var(--ink2)}

.postits{list-style:none;margin:0;padding:8px 0 0;display:grid;grid-template-columns:repeat(auto-fill,minmax(250px,1fr));gap:26px}
.postits li{position:relative;padding:22px 20px 22px;background:var(--pi,#fbe39c);box-shadow:0 14px 18px -12px rgba(60,30,10,.45);transform:rotate(-1.2deg);transition:transform .2s}
.postits li:nth-child(2n){transform:rotate(1deg)}.postits li:nth-child(3n){transform:rotate(-.4deg)}
.postits li:hover{transform:rotate(0) translateY(-3px)}
.postits li::before{content:"";position:absolute;top:-8px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;background:radial-gradient(circle at 35% 35%,#ff9478,#b8361f 62%);box-shadow:0 2px 3px rgba(0,0,0,.3)}
.postits .alert{--pi:#f9cfc1}.postits .warn{--pi:#fbe39c}.postits .info{--pi:#cfe2f0}.postits .ok{--pi:#d6e8c8}
.postits .lvl{display:block;margin-bottom:6px;font:700 13px/1 var(--f);color:var(--ink2)}
.postits b{display:block;font-size:18px;line-height:1.3}
.postits p{margin:6px 0 0;font-size:15px;line-height:1.5;color:#3d2c21}
.calm{margin:0;font-size:18px;color:var(--ink2)}

.term{margin:0 0 20px;border-radius:16px;background:#1d1511;color:#efe4d2;overflow:hidden;box-shadow:0 20px 40px -28px rgba(20,10,5,.8)}
.term figcaption{padding:12px 18px;font:600 14px/1.3 var(--f);color:#c9b79c;border-bottom:1px solid #3a2c23}
.term pre{margin:0;padding:16px 18px 18px;overflow-x:auto;font:14.5px/1.8 var(--mono)}
.term .p{color:#ff9a6a}.term .d{color:#f2c46d}.term .u{color:#9fd0f0}

.flash{display:flex;flex-wrap:wrap;gap:4px 12px;align-items:baseline;margin:0 0 30px;padding:14px 18px;border-radius:12px;background:var(--ok-bg);border:2px dashed rgba(63,107,63,.45);animation:drop .45s cubic-bezier(.3,1.4,.5,1) both}
@keyframes drop{from{opacity:0;transform:translateY(-10px)}}
.flash b{color:var(--sage)}
.flash.info{background:var(--info-bg);border-color:rgba(44,106,150,.4)}.flash.info b{color:var(--blue)}
.flash.warn{background:var(--warn-bg);border-color:rgba(140,92,8,.4)}.flash.warn b{color:var(--warn)}
.flash.alert{background:var(--alert-bg);border-color:rgba(184,54,31,.4)}.flash.alert b{color:var(--red)}

.stamp{display:inline-block;padding:9px 16px;border:3.5px solid currentColor;border-radius:8px;outline:2px solid currentColor;outline-offset:3px;font:700 19px/1.05 var(--f);letter-spacing:.1em;text-transform:uppercase;white-space:nowrap;transform:rotate(-7deg);-webkit-mask-image:var(--inkm);mask-image:var(--inkm);-webkit-mask-size:180px;mask-size:180px}
.js .stamp{animation:stampin .5s cubic-bezier(.3,1.6,.5,1) .35s both}
.still .stamp,.stamp.still{animation:none!important}
@keyframes stampin{0%{opacity:0;transform:rotate(-7deg) scale(1.45)}100%{opacity:1;transform:rotate(-7deg) scale(1)}}
.stamp.ok{color:var(--sage)}.stamp.alert{color:var(--red)}.stamp.warn{color:var(--warn)}.stamp.info{color:var(--blue)}

.panel{padding:22px 24px;background:var(--card);border-radius:16px;box-shadow:0 1px 0 rgba(42,29,22,.08),0 16px 26px -24px rgba(60,30,10,.6)}
.chart{width:100%;height:auto;display:block}
.chart .g{stroke:var(--rule);stroke-width:1}.chart .ax{font:500 12px var(--f);fill:var(--ink3)}
.chart .line{fill:none;stroke:var(--terra);stroke-width:2.6;stroke-linejoin:round;stroke-linecap:round}
.chart .th{stroke-width:1.5;stroke-dasharray:5 5}.chart .th.warn{stroke:#c08a1c}.chart .th.alert{stroke:var(--red)}
.chart .thl{font:600 12px var(--f);fill:var(--ink2)}
.chart .now{stroke:var(--ink);stroke-width:1.2;stroke-dasharray:2 4}
.chart .sunm{fill:#f3b23c;stroke:var(--card);stroke-width:3}
.chart .hit{fill:transparent}.chart .hit:hover{fill:rgba(42,29,22,.06)}
details{margin-top:12px}summary{cursor:pointer;color:var(--terra);font:600 15px/1.4 var(--f)}
.hours{display:grid;grid-template-columns:repeat(auto-fill,minmax(66px,1fr));gap:6px;list-style:none;padding:0;margin:12px 0 0}
.hours li{padding:6px;border:1px dashed var(--rule2);border-radius:8px;text-align:center;font-size:14px}
.hours b{display:block;margin-bottom:3px;font:600 12px/1 var(--f);color:var(--ink3)}
.days{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:18px}
@media (max-width:860px){.days{grid-template-columns:repeat(2,minmax(0,1fr))}}
.day{display:flex;flex-direction:column;gap:5px;padding:20px 18px}
.day.sand{background:#f6dfae}
.dn{font:700 17px/1.2 var(--f)}
.wx{width:54px;height:54px;margin:4px 0;fill:none;stroke:var(--terra);stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.day.sand .wx{stroke:var(--warn)}
.skyt{font-weight:600;color:var(--ink2)}
.tt{font:500 18px/1.2 var(--f);color:var(--ink3)}.tt b{font-size:34px;font-weight:700;letter-spacing:-.03em;color:var(--ink)}
.wd{font-size:14px;color:var(--ink3)}
.risk{align-self:flex-start;margin-top:6px}
.lv{display:inline-block;padding:4px 10px;border-radius:999px;font:700 12px/1.2 var(--f);white-space:nowrap}
.lv.ok{background:var(--ok-bg);color:var(--sage)}.lv.info{background:var(--info-bg);color:var(--blue)}.lv.warn{background:var(--warn-bg);color:var(--warn)}.lv.alert{background:var(--alert-bg);color:var(--red)}
.tape{position:relative;max-width:620px;margin:0 0 44px;padding:20px 22px;background:#fbe39c;transform:rotate(-.8deg);box-shadow:0 14px 18px -14px rgba(60,30,10,.5)}
.tape::before{content:"";position:absolute;top:-11px;left:28px;width:90px;height:24px;background:rgba(236,214,168,.85);transform:rotate(-4deg)}

.where .big{margin-bottom:24px}
.strip{position:relative;height:34px;margin:8px 14px 4px}
.strip .track{position:absolute;left:0;right:0;top:15px;height:4px;border-radius:2px;background:repeating-linear-gradient(90deg,var(--rule2) 0 8px,transparent 8px 14px)}
.strip .track i{display:block;height:100%;border-radius:2px;background:var(--sage)}
.strip .stop{position:absolute;top:3px;width:28px;height:28px;margin-left:-14px;border-radius:50%;display:grid;place-items:center;background:var(--card);border:2.5px solid var(--terra);color:var(--terra);font:700 13px/1 var(--f)}
.strip .stop.ok{background:var(--sage);border-color:var(--sage);color:#fff}
.strip .me{position:absolute;top:6px;width:22px;height:22px;margin-left:-11px;border-radius:50%;background:var(--terra);border:3px solid #fff;animation:pingT 1.8s infinite}
@keyframes pingT{0%{box-shadow:0 0 0 0 rgba(185,72,31,.5)}70%,100%{box-shadow:0 0 0 11px rgba(185,72,31,0)}}
.strip-l{display:flex;justify-content:space-between;margin:6px 0 0;font:600 14px/1.3 var(--f);color:var(--ink3)}
.replay{display:flex;flex-wrap:wrap;align-items:center;gap:12px 18px;margin-top:26px}
.seg{display:flex;flex-wrap:wrap;gap:6px}
.seg a{padding:8px 11px;border-radius:10px;border:1.5px solid var(--rule2);background:var(--card);color:var(--ink);text-decoration:none;font:600 14px/1 var(--f)}
.seg a:hover{border-color:var(--ink)}.seg a[aria-current]{background:var(--ink);border-color:var(--ink);color:#fbf3e4}
.mapwrap{display:grid;grid-template-columns:auto minmax(0,1fr);gap:32px 44px;align-items:start;margin:0 0 48px}
@media (max-width:980px){.mapwrap{grid-template-columns:1fr}}
.mapcard{position:relative;margin:0;padding:18px 20px 20px;background:#f8eed9;border:2px solid var(--ink);border-radius:8px;box-shadow:8px 8px 0 rgba(42,29,22,.12);max-width:100%;overflow:hidden}
.mapcard figcaption{margin:0 0 12px;padding-right:64px;font:700 15px/1.35 var(--f)}
.mapcard figcaption span{display:block;font-weight:500;font-size:14px;color:var(--ink3)}
.rose{position:absolute;top:10px;right:12px;width:54px;height:54px}
.map{margin:0;padding:6px 0 0;font:16px/1.18 var(--mono);color:var(--ink3);overflow-x:auto;background-image:linear-gradient(rgba(42,29,22,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(42,29,22,.07) 1px,transparent 1px);background-size:40px 40px}
.k-dune{color:#c08a52}.k-lee{color:#dcc9a6}.k-todo{color:var(--ink2)}.k-done{color:var(--sage);font-weight:700}
.k-stop{color:var(--terra);font-weight:700}.k-stopdone{color:var(--sage);font-weight:700}.k-camp{color:var(--ink);font-weight:700}
.k-me{background:var(--terra);color:#fff;font-weight:700;border-radius:3px}.k-robot{color:var(--blue);font-weight:700}
.k-sentinel{color:#3f56a0;font-weight:700}.k-heli{color:var(--warn);font-weight:700}.k-snake{color:var(--red);font-weight:700}
.keys{list-style:none;margin:0 0 34px;padding:0}
.keys li{display:flex;gap:12px;align-items:baseline;padding:8px 0;border-bottom:1px dashed var(--rule2)}
.keys .sym{width:20px;flex:none;text-align:center;font:700 16px/1 var(--mono)}
.keys small{color:var(--ink3)}
.keys .t{margin-left:auto;font-weight:700}

.sac-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:24px 40px;margin:0 0 40px}
.sac-top>div{flex:1 1 360px}
.count{margin:0 0 12px;font:500 21px/1.2 var(--f);color:var(--ink2)}
.count b{margin-right:8px;font-size:58px;font-weight:700;letter-spacing:-.04em;color:var(--ink)}
.bar.big{height:10px;border-radius:5px;max-width:540px}
.bar.big i{border-radius:5px}
.sac-top .intro{margin:16px 0 0;font-size:17px}
.sac-top .stamp{margin-right:20px}
.cahiers{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,440px),1fr));gap:30px;margin:0 0 36px}
.cahier{margin:0;padding:0 0 32px;background-color:var(--card);background-image:linear-gradient(90deg,transparent 54px,#e8a49a 54px,#e8a49a 56px,transparent 56px),repeating-linear-gradient(transparent 0 31px,#d5e0ea 31px 32px);background-position:0 0,0 -6px;border-radius:4px;box-shadow:0 14px 24px -18px rgba(60,30,10,.55),0 0 0 1px rgba(42,29,22,.06)}
.cahier h2{display:flex;gap:10px;align-items:baseline;margin:0;height:64px;padding:32px 18px 0 70px;font:700 19px/32px var(--f)}
.cahier h2 small{font-size:15px;font-weight:600;color:var(--ink3)}
.cahier ul{list-style:none;margin:0;padding:0}
.cahier form{margin:0}
.row{display:grid;grid-template-columns:56px minmax(0,1fr) auto;align-items:center;width:100%;height:64px;padding:0 18px 0 0;border:0;background:none;font:inherit;color:inherit;text-align:left;cursor:pointer}
.row:hover{background:rgba(217,103,58,.07)}
.cbox{width:30px;height:30px;justify-self:center}
.cbox .sq{fill:none;stroke:var(--ink);stroke-width:1.8}
.cbox .tick{fill:none;stroke:var(--sage);stroke-width:3.2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:40;stroke-dashoffset:40}
.done .cbox .tick{stroke-dashoffset:0;animation:draw .45s ease-out both}
@keyframes draw{from{stroke-dashoffset:40}}
.txt{display:block;min-width:0;padding-left:14px}
.txt b{display:block;font-weight:600;line-height:32px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.txt small{display:block;font-size:14px;line-height:32px;color:var(--ink3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.txt em{font-style:normal;font-weight:700;color:var(--red)}
.done .txt b{color:var(--ink2)}
.act{padding-left:10px;font:600 14px/1 var(--f);color:var(--terra)}.done .act{color:var(--ink3)}
@media (max-width:520px){.act{display:none}}

.plan{position:relative;list-style:none;margin:0 0 30px;padding:0}
.plan::before{content:"";position:absolute;left:87px;top:10px;bottom:10px;width:2px;background:var(--rule2)}
.plan li{position:relative;display:grid;grid-template-columns:64px 40px minmax(0,1fr) auto;gap:0 4px;align-items:center;padding:12px 0}
.plan time{font:700 19px/1 var(--f);letter-spacing:-.01em}
.plan .pt{z-index:1;justify-self:center;width:16px;height:16px;border-radius:50%;background:var(--paper);border:3px solid var(--rule2)}
.plan .done .pt{background:var(--sage);border-color:var(--sage)}.plan .late .pt{border-color:var(--red)}
.plan b{font-size:17px;font-weight:600}.plan small{display:block;color:var(--ink3);font-size:14px}
.plan .st{font-weight:700}.plan .done .st{color:var(--sage)}.plan .late .st{color:var(--red)}
.plan .done b{color:var(--ink2)}
.plan form{margin:0 0 0 10px}
.plan li.now{display:flex;align-items:center;gap:12px;padding:4px 0;color:var(--red);font:700 14px/1 var(--f)}
.plan li.now::after{content:"";flex:1;height:2px;background:var(--red)}
@media (max-width:560px){.plan::before{left:70px}.plan li{grid-template-columns:52px 30px minmax(0,1fr);align-items:start}.plan time,.plan .pt{margin-top:3px}.plan form{grid-column:3;margin:10px 0 0}}
@media (max-width:560px){.plan::before{left:70px}.plan li{grid-template-columns:52px 30px minmax(0,1fr);align-items:start}.plan time,.plan .pt{margin-top:3px}.plan form{grid-column:3;margin:10px 0 0}}

.eau-top{display:grid;grid-template-columns:auto minmax(0,1fr);gap:32px 64px;align-items:center;margin:0 0 52px}
@media (max-width:700px){.eau-top{grid-template-columns:1fr;justify-items:center}}
.bottle{display:block;width:190px;height:auto}
.bottle .bt{font:700 40px var(--f);fill:var(--ink);paint-order:stroke;stroke:#fffaf0;stroke-width:6px;stroke-linejoin:round}
.bottle .bt tspan{font-size:20px}
.bottle-l{display:block;margin-top:8px;text-align:center;font:600 15px/1.3 var(--f);color:var(--ink2)}
.wave{animation:wave 3.2s linear infinite}.w1{animation-duration:4.8s;opacity:.85}
@keyframes wave{to{transform:translateX(-120px)}}
.glasses{display:flex;flex-wrap:wrap;gap:8px;margin:16px 0 6px}
.glasses i{width:20px;height:28px;background:var(--rule);clip-path:polygon(0 0,100% 0,86% 100%,14% 100%)}
.glasses i.on{background:var(--water)}
.hint{margin:0;color:var(--ink3);font-size:14px}
.sizes{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:14px}
@media (max-width:640px){.sizes{grid-template-columns:repeat(2,minmax(0,1fr))}}
.sizes form{margin:0}.sizes .btn{width:100%;flex-direction:column;gap:8px;padding:18px 10px;font-size:18px}
.glass{width:26px;height:38px;fill:none;stroke:currentColor;stroke-width:2;stroke-linejoin:round}.glass .w{fill:currentColor;stroke:none;opacity:.4}
.drinks{list-style:none;margin:0;padding:0}
.drinks li{display:flex;gap:14px;align-items:baseline;padding:9px 0;border-bottom:1px dashed var(--rule2)}
.drinks time{font-weight:700}

.vig{max-width:760px;margin:0 0 56px}
.code{display:flex;gap:12px;margin:0 0 32px}
.code span{width:76px;height:98px;display:grid;place-items:center;border-radius:12px;background:#231a15 linear-gradient(transparent 49.4%,rgba(0,0,0,.55) 49.5% 50.5%,transparent 50.6%);color:#ffdcae;font:700 58px/1 var(--mono);box-shadow:0 5px 0 #0f0a07}
.field{display:block;margin:0 0 26px}
.field>span,.faces legend{display:block;margin:0 0 10px;padding:0;font:700 17px/1.3 var(--f)}
.codein{width:210px;padding:12px 16px;border:2px solid var(--ink);border-radius:12px;background:var(--card);color:var(--ink);font:700 30px/1 var(--mono);letter-spacing:.35em}
.faces{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:12px;margin:0 0 28px;padding:0;border:0}
@media (max-width:640px){.faces{grid-template-columns:1fr}}
.face{position:relative;display:block}
.face input{position:absolute;opacity:0}
.face>span{display:flex;align-items:center;gap:14px;height:100%;padding:14px 16px;border:2px solid var(--rule2);border-radius:14px;background:var(--card);cursor:pointer;transition:border-color .15s,transform .15s,box-shadow .15s}
.face svg{width:42px;height:42px;flex:none;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
.face svg .f{fill:currentColor;stroke:none}
.face b{display:block;line-height:1.3}.face small{display:block;color:var(--ink3);font-size:14px;line-height:1.35}
.face>span:hover{transform:translateY(-2px)}
.face input:checked+span{border-color:var(--ink);background:#fff4e2;box-shadow:0 4px 0 rgba(42,29,22,.18)}
.face.ok svg{color:var(--sage)}.face.warn svg{color:var(--warn)}.face.alert svg{color:var(--red)}
.face.alert input:checked+span{border-color:var(--red);background:var(--alert-bg)}
.face input:focus-visible+span{outline:3px solid var(--sun);outline-offset:3px}

table{width:100%;border-collapse:collapse;font-size:15px}
th,td{padding:11px 12px 11px 0;text-align:left;border-bottom:1px dashed var(--rule2);vertical-align:middle}
th{font:600 14px/1.2 var(--f);color:var(--ink3);border-bottom:2px solid var(--ink)}
tr:last-child td{border-bottom:0}.tw{overflow-x:auto}
.tag{display:inline-block;padding:4px 8px;border-radius:6px;font:600 12px/1 var(--mono)}
.tag.terminal{background:var(--ink);color:#f2c46d}.tag.web{background:var(--info-bg);color:var(--blue)}

.sheet{position:relative;margin:0 0 56px;padding:26px 28px 12px;background:var(--card);border-radius:4px;box-shadow:0 18px 30px -22px rgba(60,30,10,.6),0 0 0 1px rgba(42,29,22,.06)}
.sheet header{display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;margin:0 0 8px;padding-bottom:14px;border-bottom:2.5px solid var(--ink)}
.sheet header b{font:700 22px/1.2 var(--f)}.sheet header span{color:var(--ink3);font-weight:600}
.sheet header .stamp{margin-left:auto;font-size:16px}
.fields{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:0 32px}
@media (max-width:900px){.fields{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media (max-width:540px){.fields{grid-template-columns:1fr}}
.fields>div{padding:14px 0 16px}
.fields span{display:block;font:600 14px/1.2 var(--f);color:var(--ink3)}
.fields b{display:block;margin-top:6px;padding-bottom:4px;border-bottom:2px dotted var(--rule2);font:700 19px/1.35 var(--f)}
.fields small{display:block;margin-top:6px;color:var(--ink2);font-size:14px}
.telex{list-style:none;margin:0;padding:0}
.telex li{display:grid;grid-template-columns:52px auto minmax(0,1fr);gap:10px;align-items:baseline;padding:9px 0;border-bottom:1px dashed var(--rule2);font:15px/1.45 var(--type)}
.telex time{font-weight:700}

.screen{margin:0 0 56px;border-radius:16px;background:#14100e;overflow:hidden;box-shadow:0 30px 50px -30px rgba(20,10,5,.85)}
.screen figcaption{display:flex;flex-wrap:wrap;justify-content:space-between;gap:6px 16px;padding:12px 18px;font:600 14px/1.35 var(--f);color:#c9b79c;border-bottom:1px solid #33271f}
.screen figcaption code{color:#ffb48a}
.screen pre{margin:0;padding:18px;overflow-x:auto;font:13.5px/1.25 var(--mono);color:#d9d2c5}
.cmds td:first-child{padding-right:24px;font:14px/1.4 var(--mono);white-space:nowrap}

.foot{position:relative;margin-top:60px;background:var(--ink);color:#e7d8bf}
.foot::before{content:"";position:absolute;left:0;right:0;top:-38px;height:40px;background:${DUNES} no-repeat bottom/100% 100%}
.foot-in{display:flex;flex-wrap:wrap;justify-content:space-between;gap:10px 28px;padding-top:24px;padding-bottom:40px;font-size:14px}
.foot b{color:#fff}.foot code{color:#ffc79c}
@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}.js .rv{opacity:1;transform:none}}
`;

const NAV = [['/', 'Cockpit'], ['/meteo', 'Météo'], ['/carte', 'Carte'], ['/checklist', 'Sac'], ['/missions', 'Missions'], ['/eau', 'Eau'], ['/vigilance', 'Vigilance'], ['/qg', 'QG'], ['/aide', 'Terminal']];

// les pages de suivi se mettent a jour toutes les 15 s : sans JS par meta refresh,
// avec JS on ne remplace que ce qui bouge (pas de clignotement, on garde le defilement)
const REFRESH_S = 15;
const script = (path, refresh) => `<script>(function(){var d=document,off=${APP.utcOffset};
function tick(){var e=d.getElementById('clock');if(!e)return;var t=new Date(Date.now()+off*36e5);e.textContent=('0'+t.getUTCHours()).slice(-2)+':'+('0'+t.getUTCMinutes()).slice(-2)}
setInterval(tick,10000);
var io='IntersectionObserver' in window?new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){e.target.classList.add('in');io.unobserve(e.target)}})},{rootMargin:'0px 0px -40px 0px'}):null;
d.querySelectorAll('.rv').forEach(function(e){io?io.observe(e):e.classList.add('in')});
${refresh ? `setInterval(function(){if(d.hidden||window.replaying)return;fetch(${JSON.stringify(path)},{headers:{Accept:'text/html'}}).then(function(r){return r.ok?r.text():null}).then(function(t){if(!t)return;var n=new DOMParser().parseFromString(t,'text/html');['main','status','scene','pin'].forEach(function(id){var a=d.getElementById(id),b=n.getElementById(id);if(!a||!b||a.innerHTML===b.innerHTML)return;b.classList.add('still');b.querySelectorAll('.rv').forEach(function(e){e.classList.add('in')});a.replaceWith(b)})}).catch(function(){})},${REFRESH_S * 1000});` : ''}
})();</script>`;

function statusChip(s) {
  const n = s.alerts.length;
  return `<a class="chip ${s.level}" href="/qg"><i></i>${n ? `${LVL[s.level]} · ${plural(n, 'alerte')}` : 'Tout va bien'}</a><span class="clock"><b id="clock">${s.sensors.clock}</b>à Sossusvlei</span>`;
}

function layout(ctx, { title, path, head, body, s = null, pos = null, tall = false, refresh = false, posted = false, extra = '' }) {
  const p = pos || (s && s.pos) || sim.position();
  const wind = s ? s.sensors.wind : sim.sensors().wind;
  return `<!DOCTYPE html>
<html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${refresh ? `<noscript><meta http-equiv="refresh" content="${REFRESH_S};url=${path}"></noscript>` : ''}<meta name="theme-color" content="${colors(p.hour).top}">
<title>${esc(title)} · ${esc(APP.name)}</title><link rel="preload" href="/fonts/montserrat-latin.woff2" as="font" type="font/woff2" crossorigin><link rel="icon" href="${FAVICON}"><style>${CSS}</style><script>document.documentElement.classList.add('js')</script></head>
<body><a class="skip" href="#main">Aller au contenu</a>
<header class="sky ${tall ? 'hero' : 'band'}" style="background:${colors(p.hour).top}">${scene(p, { wind, tall })}
<div class="wrap top"><a class="brand" href="/">${LOGO}<span>Namib Cockpit</span></a><div id="status">${s ? statusChip(s) : ''}</div></div>
<div class="wrap head">${head}</div>
<nav class="tabs" aria-label="Navigation principale"><div class="wrap tabs-in">${NAV.map(([h, l]) => `<a href="${h}"${h === path ? ' aria-current="page"' : ''}>${l}</a>`).join('')}</div></nav>
</header>
<main id="main" class="wrap">${body}</main>
<footer class="foot"><div class="wrap foot-in"><span><b>Namib Cockpit</b> · ${esc(APP.team)} · Nuit de l’Info 2026, sujet « Explorateur »</span><span>Liaison satellite lente ? Le même cockpit en texte : <code>curl -sL ${esc(ctx.base)}</code></span></div></footer>
${posted ? `<script>history.replaceState(null,'',${JSON.stringify(path)})</script>` : ''}${script(path, refresh)}${extra}</body></html>`;
}

const bandHead = (kicker, title) => `<p class="kicker">${kicker}</p><h1>${title}</h1>`;
const sh = (title, sub = '') => `<div class="sh"><h2 class="h2">${title}</h2>${sub ? `<span class="sub">${sub}</span>` : ''}</div>`;

const termLine = (ctx, path, data) =>
  `<span class="p">$</span> curl -sL ${data ? `<span class="d">${esc(data)}</span> ` : ''}<span class="u">${esc(ctx.base + path)}</span>`;
const term = (ctx, lines, title = 'La même chose dans un terminal') =>
  `<figure class="term rv"><figcaption>${title}</figcaption><pre>${lines.map(([p, d]) => termLine(ctx, p, d)).join('\n')}</pre></figure>`;

const flash = (res) =>
  res ? `<div class="flash ${res.level}" role="status"><b>${esc(res.title || (res.ok ? 'C’est noté' : 'Action refusée'))}</b><span>${esc(res.msg)}</span></div>` : '';

const stampDecision = (d) => (d.go ? '<span class="stamp ok">Sortie autorisée</span>' : '<span class="stamp alert">Sortie déconseillée</span>');

function verdict(d) {
  if (d.go) return '<p class="verdict"><span class="circled go">Sortie autorisée</span>Conditions réunies et sac complet.</p>';
  const sac = d.reasons.some((r) => r.includes('vita')) ? ' <a href="/checklist">Compléter le sac</a>' : '';
  return `<p class="verdict"><span class="circled">Sortie déconseillée</span>${esc(cap(d.reasons.join(', ')))}.${sac}</p>`;
}

function m(label, value, unit, f, level = '', note = '') {
  const n = note || (level === 'alert' ? 'seuil d’alerte dépassé' : level === 'warn' ? 'au-dessus de la normale' : '');
  return `<div class="m ${level}"><span class="lab">${label}</span><b class="num">${esc(fr(value))}<small>${unit}</small></b><span class="bar"><i style="width:${Math.round(frac(f) * 100)}%"></i></span>${n ? `<span class="why">${n}</span>` : ''}</div>`;
}
const lv = (v, w, a) => (v >= a ? 'alert' : v >= w ? 'warn' : '');

function postits(alerts) {
  if (!alerts.length) return '<p class="calm">Rien à signaler. Le désert est calme.</p>';
  return `<ul class="postits">${alerts.map((a) => `<li class="${a.level}"><span class="lvl">${LVL[a.level]}</span><b>${esc(a.title)}</b><p>${esc(a.text)}</p></li>`).join('')}</ul>`;
}

// le point meteo, en phrases
function weather(s) {
  const w = s.sensors;
  const h = w.hour;
  const sky = h >= 20.5 || h < 5 ? 'Nuit claire sur Sossusvlei.' : h < 7.5 ? 'Le jour se lève sur les dunes.' : h < 11 ? 'Matinée encore douce sur les dunes.' : h < 16.5 ? 'Plein soleil sur le désert.' : h < 19.3 ? 'La chaleur retombe enfin.' : 'Le soleil passe derrière les dunes.';
  const ground = w.day && w.ground - w.air >= 5 ? `, <b>${fr(w.ground)} °C</b> au sol` : '';
  const wind = w.wind < 8 ? 'presque pas de vent' : w.wind < 18 ? `une petite brise à <b>${w.wind} km/h</b>` : w.wind < 28 ? `du vent à <b>${w.wind} km/h</b>` : `un vent fort à <b>${w.wind} km/h</b>, le sable vole`;
  return `${sky} Il fait <b>${fr(w.air)} °C</b> à l’ombre${ground}, ${w.humidity}&nbsp;% d’humidité et ${wind}.`;
}

// ou en est l'explorateur, en une phrase
function whereabouts(p) {
  const S = sim.STOPS;
  if (p.state === 'avant') return `${esc(EXP)} est au camp. Départ de la sortie du soir à ${S[0].dep}.`;
  if (p.state === 'rentre') return `${esc(EXP)} est rentré au camp à ${S[S.length - 1].arr}.`;
  if (p.state === 'pause') return `${esc(EXP)} fait une pause, ${esc(S[p.stop].label.toLowerCase())} : ${esc(S[p.stop].note)}.`;
  if (p.nextStop.index === S.length - 1) return `${esc(EXP)} rentre au camp, encore ${fr(p.nextStop.km)} km.`;
  return `${esc(EXP)} est en route : ${esc(p.nextStop.label.toLowerCase())} dans ${fr(p.nextStop.km)} km.`;
}

function home(ctx, s) {
  const w = s.sensors;
  const v = s.vigil.last;
  const greet = w.hour >= 5 && w.hour < 18 ? 'Bonjour' : 'Bonsoir';
  const head = `<div class="hero-grid"><div>
<p class="hello">${greet} ${esc(EXP)}, il est <b>${w.clock}</b> à Sossusvlei.</p>
<h1>Namib <span>Cockpit</span></h1>
<p class="tagline">${esc(APP.bannerSide[3])} · ${esc(APP.bannerSide[4])}</p></div>
<div class="pin" id="pin"><p class="pin-k">Le cockpit en trois lignes</p><p>${esc(APP.pitch.join(' '))}</p>${stampDecision(s.decision)}</div></div>`;
  const body = `
<section class="brief sec">
<div class="rv"><p class="when"><i class="dot"></i>Le point de ${w.clock}, mis à jour toutes les ${REFRESH_S} s</p>
<p class="big">${weather(s)}</p><p class="who">${whereabouts(s.pos)}</p>${verdict(s.decision)}</div>
<div class="quick rv">${sh('Tout de suite')}
<form method="post" action="/eau"><input type="hidden" name="cl" value="50"><button class="btn terra" type="submit">${icon('eau')}J’ai bu 50 cl</button></form>
<a class="btn" href="/vigilance">${icon('vigilance')}Faire le contrôle de vigilance</a>
<a class="btn line" href="/checklist">${icon('sac')}Vérifier le sac<span class="cnt">${s.checklist.count}/${s.checklist.total}</span></a>
<a class="btn line" href="/carte">${icon('carte')}Voir la carte de la sortie</a>
<dl class="facts"><dt>Eau bue</dt><dd>${fr(s.water.litres)} L sur ${s.water.goalL} L</dd><dt>Missions</dt><dd>${s.missions.count}/${s.missions.total} faites</dd><dt>Vigilance</dt><dd>${v ? `${esc(content.etats[v.etat].label)}, ${ago(s.now, v.t)}` : 'aucun contrôle reçu'}</dd></dl></div>
</section>
<section class="sec rv">${sh('Constantes', 'capteurs en direct')}<div class="ledger">
${m('Air', w.air, '°C', w.air / 50, lv(w.air, 36, 42))}${m('Sol', w.ground, '°C', w.ground / 75, lv(w.ground, 50, 62))}${m('Humidité', w.humidity, '%', w.humidity / 100, 'info')}${m('Vent', w.wind, 'km/h', w.wind / 60, lv(w.wind, 25, 34))}
${m('Pouls', w.pulse, 'bpm', w.pulse / 140, lv(w.pulse, 95, 110))}${m('Température du corps', w.bodyTemp, '°C', (w.bodyTemp - 35) / 5, lv(w.bodyTemp, 37.5, 37.8))}${m('Hydratation', w.hydration, '%', w.hydration / 100, w.hydration < 75 ? 'warn' : 'info')}${m('Batterie', w.battery, '%', w.battery / 100, w.battery < 30 ? 'alert' : '')}
</div></section>
<section class="sec rv">${sh('À surveiller', s.alerts.length ? plural(s.alerts.length, 'alerte') + ' en cours' : '')}${postits(s.alerts)}</section>
${term(ctx, [['', ''], ['/checklist', '-d item=radio']], 'Le même cockpit dans un terminal')}`;
  return layout(ctx, { title: 'Cockpit', path: '/', head, body, s, tall: true, refresh: true });
}

// courbe de la journee : une seule serie, pas de legende (le titre la nomme)
function tempChart(H, nowH) {
  const W = 720, HT = 240, L = 40, R = 92, T = 18, B = 30;
  const lo = Math.min(10, Math.floor(Math.min(...H) / 10) * 10);
  const hi = Math.max(50, Math.ceil(Math.max(...H) / 10) * 10);
  const x = (h) => L + (h / 23) * (W - L - R);
  const y = (v) => T + (1 - (v - lo) / (hi - lo)) * (HT - T - B);
  const step = (W - L - R) / 23;
  const pts = H.map((v, h) => `${x(h).toFixed(1)},${y(v).toFixed(1)}`);
  const parts = ['<defs><linearGradient id="cg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9673a" stop-opacity=".45"/><stop offset="1" stop-color="#d9673a" stop-opacity=".04"/></linearGradient></defs>'];
  for (let v = lo; v <= hi; v += 10) parts.push(`<line class="g" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="ax" x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}°</text>`);
  for (let h = 0; h < 24; h += 3) parts.push(`<text class="ax" x="${x(h)}" y="${HT - 9}" text-anchor="middle">${h} h</text>`);
  for (const [v, k, label] of [[36, 'warn', '36° chaleur'], [42, 'alert', '42° danger']]) {
    parts.push(`<line class="th ${k}" x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}"/><text class="thl" x="${W - R + 8}" y="${y(v) + 4}">${label}</text>`);
  }
  parts.push(`<path d="M${x(0)},${y(lo)} L${pts.join(' L')} L${x(23)},${y(lo)} Z" fill="url(#cg)"/><polyline class="line" points="${pts.join(' ')}"/>`);
  const nh = Math.floor(nowH);
  const nx = x(nh), ny = y(H[nh]);
  parts.push(`<line class="now" x1="${nx}" x2="${nx}" y1="${T}" y2="${HT - B}"/><circle class="sunm" cx="${nx}" cy="${ny}" r="7"><title>Relevé de ${nh} h : ${fr(H[nh])} °C</title></circle>`);
  H.forEach((v, h) => parts.push(`<rect class="hit" x="${(x(h) - step / 2).toFixed(1)}" y="${T}" width="${step.toFixed(1)}" height="${HT - T - B}"><title>${h} h : ${fr(v)} °C</title></rect>`));
  return `<svg class="chart" viewBox="0 0 ${W} ${HT}" role="img" aria-label="Température de l’air heure par heure, de ${fr(Math.min(...H))} à ${fr(Math.max(...H))} °C">${parts.join('')}</svg>`;
}

const RISK = { faible: 'ok', modéré: 'warn', élevé: 'alert' };

function meteo(ctx, s) {
  const w = s.sensors;
  const H = s.hourly;
  const nh = Math.floor(w.hour);
  const storm = s.forecast.find((f) => f.sand);
  const days = s.forecast.map((f) => `<li class="panel day${f.sand ? ' sand' : ''}"><b class="dn">${esc(f.label)}</b><svg class="wx" viewBox="0 0 48 48" aria-hidden="true">${WX[f.sky] || WX['Grand soleil']}</svg><span class="skyt">${esc(f.sky)}</span><span class="tt"><b>${f.max}°</b> / ${f.min}°</span><span class="wd">vent ${f.wind} km/h</span><span class="lv risk ${RISK[f.risk]}">risque ${f.risk}</span></li>`).join('');
  const body = `
<p class="intro rv">${weather(s)}</p>
${storm ? `<p class="tape rv"><b>Tempête de sable prévue ${esc(storm.label.toLowerCase())}.</b> Protéger les panneaux solaires et fermer l’abri avant la nuit.</p>` : ''}
<section class="sec rv">${sh('Maintenant', `capteurs du camp, ${w.clock}`)}<div class="ledger" style="--n:5">
${m('Air', w.air, '°C', w.air / 50, lv(w.air, 36, 42))}${m('Sol', w.ground, '°C', w.ground / 75, lv(w.ground, 50, 62))}${m('Humidité', w.humidity, '%', w.humidity / 100, 'info')}${m('Vent', w.wind, 'km/h', w.wind / 60, lv(w.wind, 25, 34))}${m('Indice UV', w.uv, '', w.uv / 11, lv(w.uv, 8, 11))}
</div></section>
<section class="sec rv">${sh('La journée', `relevé de ${nh} h : ${fr(H[nh])} °C · min ${fr(Math.min(...H))} °C · max ${fr(Math.max(...H))} °C`)}
<div class="panel">${tempChart(H, w.hour)}
<details><summary>Voir les valeurs heure par heure</summary><ol class="hours">${H.map((v, h) => `<li><b>${h} h</b>${fr(v)}°</li>`).join('')}</ol></details></div></section>
<section class="sec rv">${sh('Les quatre prochains jours')}<ul class="days">${days}</ul></section>
${term(ctx, [['/meteo', '']])}`;
  return layout(ctx, { title: 'Météo', path: '/meteo', head: bandHead(`${esc(APP.camp.name)} · ${w.clock}`, 'Météo du camp'), body, s });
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

// la sortie sur une ligne : etapes placees selon les km, explorateur dessus
function routeStrip(pos) {
  const total = sim.LEGS.reduce((a, l) => a + l.km, 0);
  const last = sim.STOPS.length - 1;
  let acc = 0;
  const stops = sim.STOPS.map((p, i) => {
    const at = acc / total;
    if (i < sim.LEGS.length) acc += sim.LEGS[i].km;
    const ok = pos.state === 'rentre' || (pos.state !== 'avant' && i <= pos.stop);
    return `<span class="stop${ok ? ' ok' : ''}" style="left:${(at * 100).toFixed(1)}%" title="${esc(i === last ? 'Retour au camp' : p.label)}">${i === 0 || i === last ? '▲' : i}</span>`;
  }).join('');
  const f = frac(pos.doneKm / pos.totalKm);
  return `<div id="strip"><div class="strip" role="img" aria-label="${fr(pos.doneKm)} km faits sur ${fr(pos.totalKm)}"><span class="track"><i style="width:${(f * 100).toFixed(1)}%"></i></span>${stops}<span class="me" style="left:${(f * 100).toFixed(1)}%"></span></div>
<p class="strip-l"><span>${fr(pos.doneKm)} km faits</span><span>${fr(pos.totalKm)} km au total</span></p></div>`;
}

// une image du rejeu de la sortie (le bouton « Rejouer » de /carte)
function carteFrame(pos) {
  const m = map.build(pos, { w: 50, h: 17, snake: sim.snakeNow() });
  return { clock: pos.clock, text: pos.text, scene: scene(pos, { wind: sim.sensors().wind }), map: mapHtml(m), strip: routeStrip(pos) };
}

const replayScript = `<script>(function(){var d=document,b=d.getElementById('replay');if(!b||!window.fetch||!window.Promise)return;b.hidden=false;
var T=[];for(var m=990;m<=1200;m+=10)T.push(('0'+Math.floor(m/60)).slice(-2)+':'+('0'+m%60).slice(-2));
function el(h){return new DOMParser().parseFromString('<body>'+h+'</body>','text/html').body.firstElementChild}
function show(f){d.getElementById('scene').replaceWith(el(f.scene));d.getElementById('map').innerHTML=f.map;d.getElementById('ptext').textContent=f.text;d.getElementById('pwhen').textContent='Rejeu de la sortie · '+f.clock;d.getElementById('strip').replaceWith(el(f.strip))}
b.addEventListener('click',function(){if(window.replaying)return;window.replaying=true;b.disabled=true;var l=b.querySelector('span'),old=l.textContent;l.textContent='Chargement…';
function end(){window.replaying=false;b.disabled=false;l.textContent=old}
Promise.all(T.map(function(t){return fetch('/carte/'+t+'?frame',{headers:{Accept:'text/html'}}).then(function(r){return r.json()})})).then(function(F){var i=0;l.textContent='Lecture…';(function next(){if(i>=F.length)return end();show(F[i++]);setTimeout(next,420)})()}).catch(end)})})();</script>`;

function carte(ctx, s, view) {
  const { pos } = view;
  const m = map.build(pos, { w: 50, h: 17, snake: s.snake });
  const stops = sim.STOPS;
  const last = stops.length - 1;
  const steps = stops.map((p, i) => {
    const sym = i === 0 || i === last ? '<span class="k-camp">▲</span>' : `<span class="k-${pos.done > 0 && i <= pos.stop ? 'stopdone' : 'stop'}">${i}</span>`;
    return `<li><b class="sym">${sym}</b><span>${esc(i === last ? 'Retour au camp' : p.label)}${p.note ? ` <small>· ${esc(p.note)}</small>` : ''}</span><span class="t">${i === 0 ? p.dep : p.arr}</span></li>`;
  }).join('');
  const keys = [['me', '@', EXP], ['robot', 'Q', 'QrX16, robot mule'], ['sentinel', 'C', 'CH2019, sentinelle'], ['heli', 'H', 'Hélisurface'], ...(s.snake ? [['snake', 'S', 'Serpent signalé']] : []), ['done', '•', 'Chemin parcouru'], ['todo', '·', 'Chemin à faire'], ['dune', '^', 'Crête de dune']]
    .map(([k, ch, label]) => `<li><b class="sym k-${k}">${ch}</b><span>${esc(label)}</span></li>`).join('');
  const hours = ['16:30', '17:00', '17:30', '18:00', '18:30', '19:00', '19:30'];
  const seg = `<a href="/carte"${view.simulated ? '' : ' aria-current="true"'}>Maintenant</a>` + hours.map((hh) => `<a href="/carte/${hh}"${view.simulated && pos.clock === hh ? ' aria-current="true"' : ''}>${hh}</a>`).join('');
  const ns = pos.nextStop;
  const body = `
${flash(view.error)}
<section class="sec where rv"><p class="when" id="pwhen">${view.simulated ? `Simulation à ${pos.clock}` : `<i class="dot"></i>En direct · ${pos.clock}`}</p>
<p class="big" id="ptext">${esc(pos.text)}</p>
${routeStrip(pos)}
<div class="replay"><button class="btn terra" id="replay" type="button" hidden>${icon('play')}<span>Rejouer la sortie</span></button><nav class="seg" aria-label="Voir la sortie à une autre heure">${seg}</nav></div></section>
${!s.decision.go && pos.state !== 'rentre' ? `<div class="sec rv">${verdict(s.decision)}</div>` : ''}
<div class="mapwrap rv"><figure class="mapcard"><figcaption>Sossusvlei, sortie du soir<span>nord en haut · 1 case ≈ ${Math.round(m.kmPerCol * 1000)} m</span></figcaption>${ROSE}<pre class="map" id="map" role="img" aria-label="Carte de la sortie : ${esc(pos.text)}">${mapHtml(m)}</pre></figure>
<div>${sh('Étapes')}<ul class="keys">${steps}</ul>${sh('Sur la carte')}<ul class="keys">${keys}</ul></div></div>
<section class="sec rv">${sh('Position')}<dl class="facts"><dt>Coordonnées</dt><dd>${pos.lat}, ${pos.lon}</dd><dt>Distance</dt><dd>${pos.km ? `${fr(pos.km)} km du camp` : 'au camp'}</dd>${ns ? `<dt>Prochaine étape</dt><dd>${esc(ns.index < last ? ns.label : 'le camp')} dans ${fr(ns.km)} km, prévue à ${ns.at}</dd>` : ''}</dl></section>
${term(ctx, [['/carte', ''], ['/carte/18:00', '']])}`;
  return layout(ctx, { title: 'Carte', path: '/carte', head: bandHead(`Sortie du soir · ${stops[0].dep} → ${stops[last].arr}`, 'Carte de la sortie'), body, s, pos, refresh: !view.simulated, extra: replayScript });
}

function checklist(ctx, s, res) {
  const cl = s.checklist;
  const cats = [...new Set(cl.items.map((it) => it.cat))];
  const groups = cats.map((cat) => {
    const items = cl.items.filter((it) => it.cat === cat);
    return `<section class="cahier"><h2>${esc(cat)} <small>${items.filter((it) => it.checked).length}/${items.length}</small></h2><ul>${items.map((it) => `<li class="${it.checked ? 'done' : ''}"><form method="post" action="/checklist"><input type="hidden" name="${it.checked ? 'retirer' : 'item'}" value="${it.id}"><button class="row" type="submit" aria-pressed="${it.checked}">${BOX}<span class="txt"><b>${esc(it.label)}</b><small>${esc(it.detail)}${it.critical ? ' · <em>vital</em>' : ''}</small></span><span class="act">${it.checked ? 'retirer' : 'cocher'}</span></button></form></li>`).join('')}</ul></section>`;
  }).join('');
  const ready = cl.criticalMissing.length === 0;
  const st = cl.count === cl.total ? '<span class="stamp ok">Sac complet</span>' : ready ? '<span class="stamp ok">Prêt à partir</span>' : '<span class="stamp alert">Incomplet</span>';
  const body = `
${flash(res)}
<section class="sac-top rv"><div><p class="count"><b>${cl.count}</b>sur ${cl.total} vérifiés</p><span class="bar big"><i style="width:${Math.round((cl.count / cl.total) * 100)}%"></i></span>
<p class="intro">Touchez une ligne pour la cocher. Sans les éléments marqués « vital », pas de sortie.</p></div>${st}</section>
<div class="cahiers rv">${groups}</div>
<form method="post" action="/checklist" class="sec"><input type="hidden" name="reset" value="1"><button class="btn line" type="submit">Tout revérifier</button></form>
${term(ctx, [['/checklist', '-d item=radio'], ['/checklist', '-d retirer=radio']])}`;
  return layout(ctx, { title: 'Sac de sortie', path: '/checklist', head: bandHead('Préparation de la sortie', 'Sac de sortie'), body, s, posted: !!res });
}

function missions(ctx, s, res) {
  const mi = s.missions;
  let marker = false;
  const nowLine = `<li class="now">il est ${s.sensors.clock}</li>`;
  const rows = mi.items.map((x) => {
    const [hh, mm] = x.at.split(':').map(Number);
    let pre = '';
    if (!marker && hh + mm / 60 > s.sensors.hour) { pre = nowLine; marker = true; }
    const st = x.done ? ['done', 'faite'] : x.late ? ['late', 'en retard'] : ['todo', 'à venir'];
    return `${pre}<li class="${st[0]}"><time>${x.at}</time><span class="pt"></span><div><b>${esc(x.label)}</b><small>${esc(x.cat)} · <span class="st">${st[1]}</span></small></div><form method="post" action="/missions"><input type="hidden" name="${x.done ? 'annuler' : 'tache'}" value="${x.id}"><button class="btn sm${x.done ? ' line' : ''}" type="submit">${x.done ? 'Rouvrir' : 'C’est fait'}</button></form></li>`;
  }).join('') + (marker ? '' : nowLine);
  const body = `
${flash(res)}
<section class="sac-top rv"><div><p class="count"><b>${mi.count}</b>sur ${mi.total} faites aujourd’hui</p><span class="bar big"><i style="width:${Math.round((mi.count / mi.total) * 100)}%"></i></span>
<p class="intro">Les protocoles repartent à zéro chaque jour à minuit, heure du Namib.</p></div></section>
<ol class="plan rv">${rows}</ol>
${term(ctx, [['/missions', '-d tache=panneaux'], ['/missions', '-d annuler=panneaux']])}`;
  return layout(ctx, { title: 'Missions', path: '/missions', head: bandHead(`Protocoles du jour · ${s.sensors.clock}`, 'Missions'), body, s, posted: !!res });
}

// gourde qui se remplit selon l'hydratation
const BOTTLE = 'M62,18 h36 v20 q0,8 10,14 q32,18 32,50 v112 q0,14 -14,14 h-92 q-14,0 -14,-14 v-112 q0,-32 32,-50 q10,-6 10,-14 z';
function bottle(v) {
  const y = (228 - frac(v / 100) * 188).toFixed(1);
  const wave = (yy) => `M0,${yy} q30,-9 60,0 t60,0 t60,0 t60,0 t60,0 t60,0 V300 H0 Z`;
  return `<svg class="bottle" viewBox="0 0 160 232" role="img" aria-label="Hydratation ${v} %"><defs><clipPath id="bc"><path d="${BOTTLE}"/></clipPath></defs>
<path d="${BOTTLE}" fill="#fffaf0"/><g clip-path="url(#bc)"><g transform="translate(0,${y})"><path class="wave w1" d="${wave(6)}" fill="#8fc2e4"/><path class="wave" d="${wave(10)}" fill="#3f8fc4"/></g></g>
<path d="${BOTTLE}" fill="none" stroke="#2a1d16" stroke-width="3.5" stroke-linejoin="round"/><rect x="58" y="4" width="44" height="15" rx="3" fill="#2a1d16"/>
<text x="80" y="150" text-anchor="middle" class="bt">${v}<tspan> %</tspan></text></svg>`;
}
const glass = (cl) => {
  const wy = 33 - (cl / 100) * 26;
  const a = (yy) => (3 + ((yy - 4) / 29) * 2.5).toFixed(1);
  const b = (yy) => (21 - ((yy - 4) / 29) * 2.5).toFixed(1);
  return `<svg class="glass" viewBox="0 0 24 36" aria-hidden="true"><path class="w" d="M${a(wy)},${wy.toFixed(1)} H${b(wy)} L${b(33)},33 H${a(33)} Z"/><path d="M3,4 H21 L18.5,33 H5.5 Z"/></svg>`;
};

function eau(ctx, s, res) {
  const w = s.water;
  const level = w.hydration < 75 ? 'trop basse, buvez' : w.hydration < 85 ? 'correcte, à surveiller' : 'bonne';
  const full = Math.min(12, Math.floor(w.totalL / 0.5 + 1e-9));
  const sizes = content.eau.sizes.map((cl) => `<form method="post" action="/eau"><input type="hidden" name="cl" value="${cl}"><button class="btn${cl === 50 ? ' terra' : ' line'}" type="submit">${glass(cl)}+ ${cl} cl</button></form>`).join('');
  const rows = w.today.map((d) => `<li><time>${hhmm(d.t)}</time><b>${d.cl} cl</b><span class="tag ${d.s}">${d.s}</span></li>`).join('');
  const body = `
${flash(res)}
<section class="eau-top rv"><div>${bottle(w.hydration)}<span class="bottle-l">hydratation ${level}</span></div>
<div><p class="count">Aujourd’hui : <b data-bu="${w.litres}">${w.litres}</b>L sur ${w.goalL} L</p>
<div class="glasses" role="img" aria-label="${full} verres de 50 cl sur 12">${Array.from({ length: 12 }, (_, i) => `<i${i < full ? ' class="on"' : ''}></i>`).join('')}</div><p class="hint">un verre dessiné = 50 cl</p>
<dl class="facts"><dt>Dernier verre</dt><dd>${w.last ? `${ago(s.now, w.last.t)}, ${w.last.cl} cl` : 'aucun depuis ce matin'}</dd><dt>Air</dt><dd>${fr(s.sensors.air)} °C</dd><dt>Effet d’un verre</dt><dd>1&nbsp;h&nbsp;30 environ</dd></dl></div></section>
<section class="sec rv">${sh('Boire', `il faut ${w.goalL}&nbsp;L par jour dans le désert`)}<div class="sizes">${sizes}</div></section>
<section class="sec rv">${sh('Aujourd’hui', w.today.length ? plural(w.today.length, 'verre') : '')}${rows ? `<ul class="drinks">${rows}</ul>` : '<p class="calm">Aucun verre enregistré.</p>'}</section>
${term(ctx, [['/eau', '-d cl=50']])}`;
  return layout(ctx, { title: 'Eau', path: '/eau', head: bandHead('Hydratation', 'Eau'), body, s, posted: !!res });
}

function historyHtml(s, n = 8) {
  if (!s.vigil.history.length) return '<p class="calm">Aucun contrôle reçu pour l’instant.</p>';
  return `<div class="tw"><table><thead><tr><th>Heure</th><th>Depuis</th><th>Niveau</th><th>État</th><th>Réaction</th></tr></thead><tbody>${s.vigil.history.slice(0, n).map((v) =>
    `<tr><td>${hhmm(v.t)}</td><td><span class="tag ${v.s}">${v.s}</span></td><td><span class="lv ${v.level}">${LVL[v.level]}</span></td><td>${esc(content.etats[v.etat]?.label || v.etat)}</td><td>${esc(v.reaction)}${v.delay != null ? ` (${v.delay} s)` : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

const ETAT_HINT = { ok: 'Tout va bien', fatigue: 'Baisse de vigilance', malaise: 'Le QG déclenche l’assistance' };

function vigilance(ctx, s, code, res) {
  const choices = Object.entries(content.etats).map(([k, v], i) =>
    `<label class="face ${v.level}"><input type="radio" name="etat" value="${k}"${i === 0 ? ' checked' : ''}><span><svg viewBox="0 0 40 40" aria-hidden="true">${FACES[k] || FACES.ok}</svg><span class="ft"><b>${esc(v.label)}</b><small>${ETAT_HINT[k] || ''}</small></span></span></label>`).join('');
  const body = `
${flash(res)}
<p class="intro rv">Le QG vérifie que ${esc(EXP)} reste vif. Recopiez ce code le plus vite possible : le délai est mesuré.</p>
<section class="vig rv"><div class="code" aria-label="Code ${code}">${[...code].map((d) => `<span>${d}</span>`).join('')}</div>
<form method="post" action="/vigilance"><label class="field"><span>Code</span><input class="codein" name="code" inputmode="numeric" autocomplete="off" maxlength="4" required autofocus></label>
<fieldset class="faces"><legend>Comment vous sentez-vous ?</legend>${choices}</fieldset>
<button class="btn terra" type="submit">${icon('qg')}Envoyer au QG</button></form></section>
<section class="sec rv">${sh('Derniers contrôles reçus')}${historyHtml(s)}</section>
${term(ctx, [['/vigilance', ''], ['/vigilance', `-d code=${code} -d etat=ok`]])}`;
  return layout(ctx, { title: 'Vigilance', path: '/vigilance', head: bandHead('Télé-assistance', 'Contrôle de vigilance'), body, s });
}

const SHEET = { ok: ['ok', 'RAS'], info: ['info', 'RAS'], warn: ['warn', 'Sous surveillance'], alert: ['alert', 'Alerte'] };

function qg(ctx, s, res) {
  const v = s.vigil.last;
  const [sc, sl] = SHEET[s.level];
  const body = `
${flash(res)}
<section class="sheet rv"><header><b>Fiche de suivi</b><span>mise à jour ${s.sensors.clock}</span><span class="stamp ${sc}">${sl}</span></header><div class="fields">
<div><span>Statut</span><b>${LVL[s.level]}</b><small>${s.alerts.length ? `${plural(s.alerts.length, 'alerte')} active${s.alerts.length > 1 ? 's' : ''}` : 'aucune alerte'}</small></div>
<div><span>Position</span><b>${s.pos.lat}, ${s.pos.lon}</b><small><a href="/carte">${esc(s.pos.text)}</a></small></div>
<div><span>Vigilance</span><b>${v ? esc(content.etats[v.etat].label) : 'Aucun contrôle'}</b><small>${v ? `${esc(v.reaction)}, ${ago(s.now, v.t)}` : 'en attente du premier contrôle'}</small></div>
<div><span>Constantes</span><b>${s.sensors.pulse} bpm · ${fr(s.sensors.bodyTemp)} °C</b><small>hydratation ${s.sensors.hydration} %</small></div>
<div><span>Sac de sortie</span><b>${s.checklist.count}/${s.checklist.total}</b><small>${s.checklist.criticalMissing.length ? `${s.checklist.criticalMissing.length} ${s.checklist.criticalMissing.length > 1 ? 'éléments vitaux manquants' : 'élément vital manquant'}` : 'complet'}</small></div>
<div><span>Missions</span><b>${s.missions.count}/${s.missions.total}</b><small>faites aujourd’hui</small></div></div></section>
<div class="duo"><section class="rv">${sh('Alertes actives', s.alerts.length ? String(s.alerts.length) : '')}${postits(s.alerts)}</section>
<section class="rv">${sh('Journal', 'web et terminal')}${s.log.length ? `<ul class="telex">${s.log.map((e) => `<li><time>${hhmm(e.t)}</time><span><span class="tag ${e.s}">${e.s}</span></span><span>${esc(e.text)}</span></li>`).join('')}</ul>` : '<p class="calm">Rien pour l’instant.</p>'}</section></div>
<section class="sec rv">${sh('Contrôles de vigilance')}${historyHtml(s)}</section>`;
  return layout(ctx, { title: 'QG', path: '/qg', head: bandHead('Star Command · suivi à distance', `Explorateur ${esc(EXP)}`), body, s, refresh: true, posted: !!res });
}

// l'ecran d'accueil du terminal, tel que curl le recoit, en couleurs HTML
const ANSI = { 30: '#3b3430', 31: '#ef6b52', 32: '#7cc27c', 33: '#f0c05a', 34: '#6f9fe6', 35: '#d48ad4', 36: '#5cc6d4', 37: '#ddd5c7', 90: '#8d857a', 91: '#ff8a72', 92: '#98dc98', 93: '#ffd973', 94: '#8fb7ff', 95: '#ee9cee', 96: '#7ee0ec', 97: '#ffffff' };
function ansiHtml(txt) {
  const parts = txt.split(/\x1b\[([0-9;]*)m/);
  let st = {};
  let out = '';
  parts.forEach((part, i) => {
    if (i % 2) {
      for (const c of (part || '0').split(';').map(Number)) {
        if (c === 0) st = {};
        else if (c === 1) st.b = 1;
        else if (c === 2) st.d = 1;
        else if (c === 4) st.u = 1;
        else if (c === 7) st.inv = 1;
        else if (ANSI[c]) st.fg = ANSI[c];
        else if ((c >= 41 && c <= 47) || c === 100) st.bg = c === 100 ? '#5a5650' : ANSI[c - 10];
      }
      return;
    }
    if (!part) return;
    let fg = st.fg, bg = st.bg;
    if (st.inv) [fg, bg] = [bg || '#14100e', fg || '#d9d2c5'];
    const css = [fg && `color:${fg}`, bg && `background:${bg}`, st.b && 'font-weight:700', st.d && 'opacity:.7', st.u && 'text-decoration:underline'].filter(Boolean).join(';');
    out += css ? `<span style="${css}">${esc(part)}</span>` : esc(part);
  });
  return out;
}
function terminalPreview(ctx, s) {
  const tctx = { ...ctx, term: true, color: true, c: painter(true) };
  let txt = screens.home(tctx, s);
  txt = txt.replace(screens.WEIGHT, screens.weight(Buffer.byteLength(txt)));
  return `<figure class="screen rv"><figcaption><code>$ curl -sL ${esc(ctx.base)}</code><span>ce que reçoit le terminal, à l’octet près</span></figcaption><pre>${ansiHtml(txt.replace(/^\n+/, ''))}</pre></figure>`;
}

function help(ctx, s) {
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
  const body = `
<p class="intro rv">Sur le terrain, la liaison satellite est lente et chère. Tout le cockpit fonctionne aussi en texte brut, avec <code>curl</code>. Chaque écran pèse quelques kilo-octets, et une action faite ici se voit là-bas.</p>
${s ? terminalPreview(ctx, s) : ''}
<section class="sec rv">${sh('Toutes les commandes', 'curl -sL [options] adresse')}<div class="tw"><table class="cmds"><tbody>${rows.map(([p, d, t]) => `<tr><td>${d ? `${esc(d)} ` : ''}${esc(p)}</td><td>${esc(t)}</td></tr>`).join('')}</tbody></table></div></section>
<section class="sec rv">${sh('Astuces')}<dl class="facts"><dt><code>curl.exe</code></dt><dd>sous Windows PowerShell, au lieu de curl</dd><dt><code>?nocolor</code></dt><dd>à la fin d’une adresse : affichage sans couleurs (entre guillemets sous zsh)</dd><dt><code>chcp 65001</code></dt><dd>si les cadres s’affichent mal sous Windows</dd><dt><code>| less -R</code></dt><dd>pour faire défiler un écran long</dd></dl></section>`;
  return layout(ctx, { title: 'Terminal', path: '/aide', head: bandHead('Version texte', 'Le cockpit en ligne de commande'), body, s });
}

function notFound(ctx) {
  const body = `
<p class="intro">Le chemin demandé ne mène à aucun écran du cockpit. Pas de panique : le camp n’est pas loin.</p>
<p class="sec"><a class="btn terra" href="/">${icon('back')}Retour au cockpit</a></p>`;
  return layout(ctx, { title: 'Introuvable', path: '', head: bandHead('Erreur 404', 'Perdu dans les dunes'), body });
}

module.exports = { home, meteo, carte, carteFrame, checklist, missions, eau, vigilance, qg, help, notFound };
