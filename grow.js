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
.gw .bars i{transform-origin:bottom;animation:gw-up .5s ${E} ${D}16ms) backwards}.gw.total .bars i.now{animation:gw-up .5s ${E} ${D}16ms) backwards,gw-now 2.6s ease-in-out 1.4s infinite}
.gw .atr span,.gw .chart polyline{animation:gw-in .4s .8s backwards}.gw .donut .tk{animation:gw-in .3s .8s backwards}
.gw .rr .bar i{transform-origin:left;animation:gw-rt .6s ${E} ${D}90ms) backwards}.gw .rr .no.top{animation:gw-pop .5s calc(var(--i,0)*90ms + .1s) backwards}
.gw .hsg i{transform-origin:left;animation:gw-rt .28s ease-out ${D}95ms) backwards}
.hig u.bad::after,html.pc .gwb .hd>.pill.bad{animation:gw-ring 2.4s ease-out infinite}}
@media(prefers-reduced-motion:reduce){.gwt path{animation:none!important}}@media print{.gwt{display:none}}`; document.head.append(css);

// 3B น้ำในวง : สูงเท่าผลจริง สีตามสถานะของวง ตัวเลขอยู่บนน้ำเสมอ
const TONE = { ok: ['#cdeca0', '#b4de7b'], warn: ['#fbe3b6', '#f7d394'], bad: ['#f9d3cd', '#f3bdb4'], mute: ['#e3ead9', '#d3ddc5'] }; let uid = 0;
const wave = (y) => `M-20 ${y}` + 'q10 -5 20 0t20 0'.repeat(5) + 'V140H-20Z', ring = (s) => { const a = s.querySelector('.ar'); return a ? parseFloat(a.getAttribute('stroke-dasharray')) || 0 : 0; };
function water(s) {
  if (s.gw) return; s.gw = 1; const f = ring(s); if (!(f > 0)) return; const t = TONE[(s.querySelector('.ar').getAttribute('stroke').match(/g-(\w+)/) || [])[1]] || TONE.mute, id = 'gw' + ++uid;
  const g = document.createElementNS('http://www.w3.org/2000/svg', 'g'); g.setAttribute('class', 'gwt'); g.setAttribute('clip-path', `url(#${id})`);
  g.innerHTML = `<clipPath id="${id}"><circle cx="60" cy="60" r="41"/></clipPath><g style="transform:translateY(${101 - Math.min(100, f) * .82}px)"><path d="${wave(0)}" fill="${t[0]}"/><path d="${wave(3)}" fill="${t[1]}" opacity=".75"/></g>`; s.prepend(g);
}
// ตัวเลขนับขึ้น : จบแล้วกลับเป็นข้อความเดิมทุกตัวอักษร
function count(e, ms) {
  if (!e || e.gc) return; const s = e.textContent, m = s.match(/^(1:)?([\d,]*\.?\d+)(.*)$/); if (!m) return; const v = +m[2].replace(/,/g, ''), d = (m[2].split('.')[1] || '').length, c = m[2].includes(','); let t0 = 0, last = s; e.gc = 1;
  const f = (t) => { if (!e.isConnected || e.textContent !== last) { e.gc = 0; return; } t0 = t0 || t; const p = Math.min(1, (t - t0) / ms), x = v * (1 - (1 - p) ** 3); e.textContent = last = p < 1 ? (m[1] || '') + (c ? x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d }) : x.toFixed(d)) + m[3] : s; if (p < 1) requestAnimationFrame(f); else e.gc = 0; };
  requestAnimationFrame(f);
}
function play(b) {
  if (still.matches) return; $$('.bars,.hsg', b).forEach((x) => [...x.children].forEach((y, i) => y.style.setProperty('--i', i))); if (b.matches('.rp')) $$('.rr', b).forEach((x, i) => x.style.setProperty('--i', i));
  b.classList.remove('gw'); void b.offsetWidth; b.classList.add('gw');
  $$('svg.donut:not(.mx)', b).forEach((s) => { const a = s.querySelector('.ar'), w = s.querySelector('.gwt>g'), o = { duration: 1400, easing: E }; if (!a) return; a.animate([{ strokeDasharray: '0 100' }, { strokeDasharray: a.getAttribute('stroke-dasharray') }], o); if (w) w.animate([{ transform: 'translateY(106px)' }, { transform: w.style.transform }], { ...o, duration: 1600 }); count(s.querySelector('.dv'), 1200); });
  count(b.querySelector('.hro b'), 650);
}
const io = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { io.unobserve(x.target); if (!seen.has(x.target.gi)) { seen.add(x.target.gi); play(x.target); } } }), { threshold: .05 });
const cur = () => { const b = document.querySelector('nav [aria-current]'); return b ? b.dataset.go : ''; }; let pg = '', key = ''; const seen = new Set();   // การ์ดที่เล่นแล้วในมุมมองนี้ : วาดใหม่เพราะข้อมูลมาเพิ่ม ไม่เล่นซ้ำ
const view = (m) => [...$$('[data-p][aria-pressed=true],[data-g][aria-pressed=true],[data-s][aria-pressed=true],[data-rg][aria-pressed=true],[data-rs][aria-pressed=true]', m).map((b) => b.dataset.p || b.dataset.g || b.dataset.s || b.dataset.rg || b.dataset.rs), ...['#mo', '#lc', '#ha', '#pu'].map((q) => (m.querySelector(q) || {}).value || ''), (m.querySelector('header h1') || {}).textContent, (m.querySelector('.crumb') || {}).textContent].join('|');
function scan() {
  const m = document.querySelector('#m'); if (!m) { pg = key = ''; return; } const p = cur(); if (p !== pg) { pg = p; key = ''; seen.clear(); } if (!['home', 'dash', 'person'].includes(p)) return;
  const all = $$('.card,.ahd', m).filter((x) => x.matches('.rp') ? x.querySelector('.rr') : x.querySelector('svg.donut:not(.mx),.bars,.hsg')), nw = all.filter((x) => !x.gv); if (!nw.length) return;
  const k = view(m); if (k !== key) { key = k; seen.clear(); }
  nw.forEach((x) => { x.gv = 1; x.gi = x.dataset.k ? 'k' + x.dataset.k : x.matches('.ahd') ? 'ahd' : x.matches('.rp') ? 'rp' + $$('.rp', m).indexOf(x) : x.className.replace(/ (gw|swh)\b/g, ''); $$('svg.donut:not(.mx)', x).forEach(water); if (seen.has(x.gi)) return; const r = x.getBoundingClientRect(); if (r.height && r.top < innerHeight && r.bottom > 0) { seen.add(x.gi); play(x); } else io.observe(x); });
  m.classList.toggle('gwb', $$('.hd>.pill.bad', m).length <= 12);
}
const safe = () => { try { scan(); } catch (e) { /* ภาพพลาดได้ แต่ห้ามทำให้หน้าเว็บสะดุด */ } };
new MutationObserver(safe).observe(document.querySelector('#app'), { childList: true, subtree: true });
document.addEventListener('click', (e) => { const b = e.target.closest && e.target.closest('#m [data-rt]'); if (b) setTimeout(() => { const r = $$('.rp', b.closest('.rk'))[+b.dataset.rt]; if (r && r.offsetHeight) play(r); }); });
})();
