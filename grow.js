// motion บนการ์ดเดิม : เล่นครั้งเดียวเมื่อเปิดมุมมองใหม่ ไม่เปลี่ยนขนาดหรือตำแหน่ง ไม่แตะข้อมูล
// เปิดตา / ข้อมูลอัปเดตเบื้องหลัง = มุมมองเดิม จึงไม่เล่นซ้ำ
(() => { 'use strict';
const H = document.documentElement, still = matchMedia('(prefers-reduced-motion:reduce)'), $$ = (s, e) => [...e.querySelectorAll(s)];
const E = 'cubic-bezier(.2,.8,.3,1)', D = `calc(var(--i,0)*`;
const css = document.createElement('style'); css.textContent = `
@keyframes gw-up{from{transform:scaleY(0)}}@keyframes gw-rt{from{transform:scaleX(0)}}@keyframes gw-in{from{opacity:0}}@keyframes gw-pop{0%{transform:scale(0)}60%{transform:scale(1.22)}}
@keyframes gw-now{50%{filter:brightness(1.22);transform:scaleY(1.035)}}@keyframes gw-ring{0%{box-shadow:0 0 0 0 #e03b3480}70%,100%{box-shadow:0 0 0 9px #e03b3400}}@keyframes gw-wv{to{transform:translateX(-40px)}}
.gwt path{animation:gw-wv 2.8s linear 3}.gwt path+path{animation-duration:4.2s;animation-iteration-count:2}.total .gwt path{animation-iteration-count:infinite}
@media(prefers-reduced-motion:no-preference){
.gw0 .bars i{transform:scaleY(0);transform-origin:bottom}.gw0 .rr .bar i,.gw0 .hsg i{transform:scaleX(0);transform-origin:left}.gw0 .rr .no.top{transform:scale(0)}.gw0 .atr span,.gw0 .chart polyline,.gw0 .donut .tk{opacity:0}
.gw .bars i{transform-origin:bottom;animation:gw-up .5s ${E} ${D}16ms) backwards}.gw.total .bars i.now{animation:gw-up .5s ${E} ${D}16ms) backwards,gw-now 2.6s ease-in-out 1.4s infinite}
.gw .atr span,.gw .chart polyline{animation:gw-in .4s .8s backwards}.gw .donut .tk{animation:gw-in .3s .8s backwards}
.gw .rr .bar i{transform-origin:left;animation:gw-rt .6s ${E} ${D}90ms) backwards}.gw .rr .no.top{animation:gw-pop .5s calc(var(--i,0)*90ms + .1s) backwards}
.gw .hsg i{transform-origin:left;animation:gw-rt .28s ease-out ${D}95ms) backwards}
.hig u.bad::after,html.pc .gwb .hd>.pill.bad{animation:gw-ring 2.4s ease-out infinite}}
@media(prefers-reduced-motion:reduce){.gwt path{animation:none!important}}@media print{.gwt{display:none}.gw0 *{transform:none!important;opacity:1!important}}`; document.head.append(css);

// 3B น้ำในวง : สีตามสถานะของวง ตัวเลขอยู่บนน้ำเสมอ · เต็ม 100% = เหนือตัวเลขนิดเดียว ไม่เต็มวง จึงเห็นผิวน้ำเสมอ
const TONE = { ok: ['#cdeca0', '#b4de7b'], warn: ['#fbe3b6', '#f7d394'], bad: ['#f9d3cd', '#f3bdb4'], mute: ['#e3ead9', '#d3ddc5'] }; let uid = 0;
const wave = (y) => `M-20 ${y}` + 'q10 -8 20 0t20 0'.repeat(5) + 'V140H-20Z', ring = (s) => { const a = s.querySelector('.ar'); return a ? parseFloat(a.getAttribute('stroke-dasharray')) || 0 : 0; };
const lvl = (f) => (101 - Math.min(100, f) * .66).toFixed(2);
function water(s) {
  if (s.gw) return; s.gw = 1; const f = ring(s); if (!(f > 0)) return; const t = TONE[(s.querySelector('.ar').getAttribute('stroke').match(/g-(\w+)/) || [])[1]] || TONE.mute, id = 'gw' + ++uid;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'gwt'); g.setAttribute('clip-path', `url(#${id})`);
  g.innerHTML = `<clipPath id="${id}"><circle cx="60" cy="60" r="41"/></clipPath><g transform="translate(0 ${lvl(f)})"><path d="${wave(0)}" fill="${t[0]}"/><path d="${wave(3)}" fill="${t[1]}" opacity=".75"/></g>`; s.prepend(g);
}
// วง น้ำ และตัวเลข ขยับด้วยเวลาเดียวกัน เขียนค่าเองทุกเฟรม : iPhone จึงไม่แวบภาพเต็มก่อนเริ่ม · จบแล้วกลับเป็นค่าเดิมทุกตัวอักษร
const num = (e) => { const s = e && e.textContent, m = s && s.match(/^(1:)?([\d,]*\.?\d+)(.*)$/); if (!m) return null; const v = +m[2].replace(/,/g, ''), d = (m[2].split('.')[1] || '').length, c = m[2].includes(','); let last = s; return { s, put: (k) => { if (e.textContent !== last) return; const x = v * k; e.textContent = last = k >= 1 ? s : (m[1] || '') + (c ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : x.toFixed(d)) + m[3]; } }; };
const parts = (b) => { const L = $$('svg.donut:not(.mx)', b).map((s) => { const a = s.querySelector('.ar'), w = s.querySelector('.gwt>g'), n = num(s.querySelector('.dv')); if (!a) return null; const D = a.getAttribute('stroke-dasharray'), C = a.getAttribute('stroke-linecap'), f = parseFloat(D) || 0; return (k, wait) => { if (k >= 1) { a.setAttribute('stroke-dasharray', D); a.style.opacity = ''; } else { a.setAttribute('stroke-dasharray', `${(f * k).toFixed(2)} 100`); a.style.opacity = k > 0 ? '' : 0; } if (w) w.setAttribute('transform', `translate(0 ${k >= 1 ? lvl(f) : (106 + (lvl(f) - 106) * k).toFixed(2)})`); if (n && !wait) n.put(k); }; }), h = num(b.querySelector('.hro b')); if (h) L.push((k, wait) => wait || h.put(k)); return L.filter(Boolean); };
// เตรียม : กราฟว่างตั้งแต่ก่อนขึ้นจอ แล้วค่อยเล่นเมื่อเห็น · ตัวเลขยังเป็นค่าจริงจนกว่าจะเริ่มเล่น
function prep(b) { if (still.matches) return; $$('.bars,.hsg', b).forEach((x) => [...x.children].forEach((y, i) => y.style.setProperty('--i', i))); if (b.matches('.rp')) $$('.rr', b).forEach((x, i) => x.style.setProperty('--i', i)); b.gs = parts(b); b.gs.forEach((f) => f(0, 1)); b.classList.add('gw0'); }
const done = (b) => { if (b.gs) b.gs.forEach((f) => f(1)); b.gs = null; b.classList.remove('gw0'); };
function play(b, from) {
  if (still.matches) return done(b); if (!b.gs) prep(b); b.classList.remove('gw'); void b.offsetWidth; b.classList.add('gw'); b.classList.remove('gw0'); const L = b.gs, T = 1300; let t0 = 0; if (!L.length) return done(b); if (!from) L.forEach((x) => x(0));
  const f = (t) => { if (b.gs !== L) return; if (!b.isConnected) return done(b); t0 = t0 || t - (from || 0); const p = Math.min(1, (t - t0) / T); if (p >= 1) return done(b); L.forEach((x) => x(1 - (1 - p) ** 3)); requestAnimationFrame(f); }; requestAnimationFrame(f);
}
addEventListener('beforeprint', () => $$('.gw0,.gw', document).forEach(done));
const io = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { const b = x.target; io.unobserve(b); if (seen.has(b.gi)) return done(b); seen.set(b.gi, performance.now()); play(b); } }), { threshold: .05 });
const cur = () => { const b = document.querySelector('nav [aria-current]'); return b ? b.dataset.go : ''; }; let pg = '', key = ''; const seen = new Map();   // การ์ดที่เล่นแล้วในมุมมองนี้ : วาดใหม่เพราะข้อมูลมาเพิ่ม ไม่เล่นซ้ำ
const view = (m) => [...$$('[data-p][aria-pressed=true],[data-g][aria-pressed=true],[data-s][aria-pressed=true],[data-rg][aria-pressed=true],[data-rs][aria-pressed=true]', m).map((b) => b.dataset.p || b.dataset.g || b.dataset.s || b.dataset.rg || b.dataset.rs), ...['#mo', '#lc', '#ha', '#pu'].map((q) => (m.querySelector(q) || {}).value || ''), (m.querySelector('header h1') || {}).textContent, (m.querySelector('.crumb') || {}).textContent].join('|');
function scan() {
  const m = document.querySelector('#m'); if (!m) { pg = key = ''; return; } const p = cur(); if (p !== pg) { pg = p; key = ''; seen.clear(); } if (!['home', 'dash', 'person'].includes(p)) return;
  const all = $$('.card,.ahd', m).filter((x) => x.matches('.rp') ? x.querySelector('.rr') : x.querySelector('svg.donut:not(.mx),.bars,.hsg')), nw = all.filter((x) => !x.gv); if (!nw.length) return;
  const k = view(m); if (k !== key) { key = k; seen.clear(); }
  nw.forEach((x) => { x.gv = 1; x.gi = x.dataset.k ? 'k' + x.dataset.k : x.matches('.ahd') ? 'ahd' : x.matches('.rp') ? 'rp' + $$('.rp', m).indexOf(x) : x.className.replace(/ (gw|swh)\b/g, ''); $$('svg.donut:not(.mx)', x).forEach(water); const was = seen.get(x.gi), go = performance.now() - was; if (was != null && !(go < 1200)) return; const r = x.getBoundingClientRect(); prep(x); if (was != null) return play(x, go); if (r.height && r.top < innerHeight && r.bottom > 0) { seen.set(x.gi, performance.now()); play(x); } else io.observe(x); });
  m.classList.toggle('gwb', $$('.hd>.pill.bad', m).length <= 12);
}
const safe = () => { try { scan(); } catch (e) { /* ภาพพลาดได้ แต่ห้ามทำให้หน้าเว็บสะดุด */ } };
new MutationObserver(safe).observe(document.querySelector('#app'), { childList: true, subtree: true });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#m [data-rt]'); if (b) setTimeout(() => { const r = $$('.rp', b.closest('.rk'))[+b.dataset.rt]; if (r && r.offsetHeight) { io.unobserve(r); seen.set(r.gi, performance.now()); play(r); } }); });
})();
