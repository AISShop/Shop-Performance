// พื้นหลังหัวหน้าแอป และแถบเมนู PC : ภาพจังหวัด ทะเล สินค้า สุ่มสลับเอง · วางเป็นชั้นหลังตัวหนังสือ ไม่เปลี่ยนขนาดหรือตำแหน่งอะไร
// เลือก Area / สาขา = สุ่มเฉพาะจังหวัดของพื้นที่นั้น · ภาพวาดอยู่ใน scene.js
(function () {
'use strict';
const H = document.documentElement, $ = (s, r) => (r || document).querySelector(s), HB = window.HB, EVERY = 20000, pc = H.classList.contains('pc');
if (!HB || !(H.classList.contains('mob') || H.classList.contains('pc'))) return;
const TONES = Object.keys(HB.tones).filter((t) => HB.tones[t][6] === 'x' && HB.light(t)), PROV = HB.list.filter((x) => x[2] === 'v').map((x) => x[0]), ALL = HB.list.filter((x) => x[2] !== 'l').map((x) => x[0]);
// การ์ดรวมใน Dashboard : สีพื้นอ่อนสบายตาคู่กับโทนหัว ตัวหนังสือเข้ม ไม่ใช้ม่วง (สีเขียว ส้ม แดงของเป้าไม่เปลี่ยน)
const CARD = { soda: ['#e3f5cf', '#a9d67c'], sunny: ['#f8f3cf', '#d9cb7a'], sea: ['#d9f0f6', '#8cc9dc'], rainbow: ['#fdeedd', '#a4d2ac'], breeze: ['#d9f3ea', '#8fd0b8'], cream2: ['#f5f5da', '#cbd092'], sakura: ['#fdebec', '#9ccbe2'], peachm: ['#fcecd9', '#9fd3bd'] };   // [พื้นการ์ด, แท่งกราฟ]
const css = document.createElement('style'); css.textContent = HB.CSS + `
.hbg{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;border-radius:inherit}.hbg>svg{position:absolute;left:0;top:0;transition:opacity .9s}html.pc .hbg{opacity:.5}html.pc .hbg>svg{top:auto;bottom:0}.axsc .hbg *{animation-play-state:paused!important}
html.mob .ahd{isolation:isolate;background:var(--hbk)}html.mob,html.mob body:has(#m){background:var(--hbd)}
html.mob .ahd,html.mob .ahd *:not(svg,svg *){color:#1b3312}html.mob .ahd .ahr>button:not(.axb){background:#1b33121c}html.mob .hsg i{box-shadow:0 0 0 1.5px #fff}
html.mob .axc{background:var(--hbd);color:#1b3312}html.mob .axc .axb{color:#1b3312}html.mob .axst{background:var(--hbd);opacity:0;transition:opacity .15s}html.mob.hbs1 .axst{opacity:1}
html.pc nav{isolation:isolate;background:var(--hbk);color:#1b3312}html.pc nav button:not([aria-current]){color:#1b3312}html.pc nav .pcn .bdg{box-shadow:0 0 0 2px #fff}
#m .total{background:var(--tot,#e3f5cf);color:#1b3312;transition:background-color .9s}#m .total .tr{stroke:#1b33121f}#m .total .tk{stroke:#1b3312}#m .total .dv{fill:#1b3312}#m .total .ds{fill:#3f5434}#m .total .st>span{border-color:#1b331222}#m .total .st>span>span,#m .total .dt,#m .total .mute:not(.pill){color:#3f5434}#m .total .bars i{background:var(--totb,#a9d67c);transition:background-color .9s}#m .total .bars i.now{background:#4c9f00}#m .total .atr span{color:#1b4fa8;text-shadow:none}#m .total .st .bad,#m .total .days b.neg{color:#b02020}#m .total .st .ok,#m .total .days b{color:#2f6300}#m .total .days{border-color:#1b331233;color:#1b3312}#m .total .days em{color:#8a4300}#m .total .days .z{color:#5d7050}#m .total polyline{stroke:#c2540a}#m .total .pill{box-shadow:0 0 0 1.5px #fff}#m .total .hd>.sic,#m .total .hd .sic{background:#ffffffb8}
@media print{.hbg{display:none}}`; document.head.append(css);
let cur = null, bag = [], bk = '', tb = [];
const paint = (t) => { const c = HB.col(t); H.style.setProperty('--hbd', c.d); H.style.setProperty('--hbk', c.k); const q = CARD[t] || CARD.soda; H.style.setProperty('--tot', q[0]); H.style.setProperty('--totb', q[1]); };
const shuf = (a) => [...a].sort(() => Math.random() - .5);
/** จังหวัดที่สุ่มได้ตอนนี้ : ดูจากตัวเลือก Location ที่หน้านั้นมีอยู่แล้ว */
const pool = () => { const s = $('#m #lc'); if (!s) return ALL; const c = s.value ? [s.value] : [...s.options].map((o) => o.value).filter(Boolean), p = [...new Set(c.map((x) => HB.branch[x]).filter(Boolean))]; return !p.length || p.length >= PROV.length - 1 ? ALL : p; };
const pick = () => { const p = pool(), id = p.join(); if (id !== bk) { bk = id; bag = []; } if (!bag.length) { bag = shuf(p); if (cur && bag.length > 1 && bag[bag.length - 1] === cur.k) bag.reverse(); } if (!tb.length) { tb = shuf(TONES); if (cur && tb[tb.length - 1] === cur.t) tb.reverse(); } cur = { k: bag.pop(), t: tb.pop() }; paint(cur.t); };
const host = () => H.classList.contains('mob') ? $('#m .ahd') : $('nav');
function draw(fade) {
  const h = host(); if (!h) return; const w = h.clientWidth, t = h.clientHeight; if (!w || !t) return; let b = $(':scope>.hbg', h); const id = [cur.k, cur.t, w, t].join();
  if (b && b.dataset.id === id) return; if (!b) { b = document.createElement('div'); b.className = 'hbg'; b.setAttribute('aria-hidden', 'true'); h.append(b); }
  b.dataset.id = id; const d = document.createElement('div'); d.innerHTML = HB.draw(cur.k, cur.t, w, pc ? t * 2 : t);   // แถบเมนู PC เตี้ยและยาว : วาดใหญ่ขึ้นแล้วโชว์ครึ่งล่าง
  const n = d.firstChild, old = [...b.children]; b.append(n);
  if (!fade || !old.length) return old.forEach((x) => x.remove()); n.style.opacity = '0'; void n.getBoundingClientRect(); n.style.opacity = '1'; setTimeout(() => { old.forEach((x) => x.remove()); }, 950);
}
const safe = (f) => { try { f(); } catch (e) { /* ภาพพลาดได้ แต่หน้าเว็บต้องทำงานต่อ */ } };
const put = () => safe(() => { const h = host(); if (!h) return; const p = pool(); if (!cur || (p !== ALL && !p.includes(cur.k))) { const f = !!cur; pick(); draw(f); } else draw(false); });
new MutationObserver(put).observe(document.body, { childList: true, subtree: true }); addEventListener('resize', put); document.addEventListener('change', () => setTimeout(put, 0));
if (document.fonts) document.fonts.ready.then(put);
const sc = () => H.classList.toggle('hbs1', scrollY > 6); addEventListener('scroll', sc, { passive: true });
setInterval(() => { if (document.hidden || !cur || (H.classList.contains('axsc') && H.classList.contains('mob'))) return; safe(() => { pick(); draw(true); }); }, EVERY);
window.HeadBg = { put, set: (k, t) => { cur = { k, t }; paint(t); draw(true); }, get cur() { return cur; }, pool }; put();
})();
