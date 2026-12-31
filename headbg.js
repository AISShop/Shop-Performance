// พื้นหลังหัวหน้าแอป และแถบเมนู PC : ภาพจังหวัด ทะเล สินค้า สุ่มสลับเอง · วางเป็นชั้นหลังตัวหนังสือ ไม่เปลี่ยนขนาดหรือตำแหน่งอะไร
// เลือก Area / สาขา = สุ่มเฉพาะจังหวัดของพื้นที่นั้น · ภาพวาดอยู่ใน scene.js
(function () {
'use strict';
const H = document.documentElement, $ = (s, r) => (r || document).querySelector(s), HB = window.HB, EVERY = 20000, pc = H.classList.contains('pc');
if (!HB || !(H.classList.contains('mob') || H.classList.contains('pc'))) return;
const TONES = Object.keys(HB.tones).filter((t) => HB.tones[t][6] === 'x' && HB.light(t)), PROV = HB.list.filter((x) => x[2] === 'v').map((x) => x[0]), ALL = HB.list.filter((x) => x[2] !== 'l').map((x) => x[0]);
// การ์ดรวมใน Dashboard : สีพื้นเข้มคู่กับโทนหัว (ตัวเลขขาวอ่านชัด สีเขียว ส้ม แดงของเป้าไม่เปลี่ยน)
const CARD = { soda: '#0b7053', sunny: '#1a6b40', sea: '#0c5c92', sakura: '#434397', rainbow: '#573a92', candy: '#64308e', lavl: '#4539a6', peachm: '#17665a' };
const css = document.createElement('style'); css.textContent = HB.CSS + `
.hbg{position:absolute;inset:0;z-index:-1;overflow:hidden;pointer-events:none;border-radius:inherit}.hbg>svg{position:absolute;left:0;top:0;transition:opacity .9s}html.pc .hbg{opacity:.5}html.pc .hbg>svg{top:auto;bottom:0}.axsc .hbg *{animation-play-state:paused!important}
html.mob .ahd{isolation:isolate;background:var(--hbk)}html.mob,html.mob body:has(#m){background:var(--hbd)}
html.mob .ahd,html.mob .ahd *:not(svg,svg *){color:#1b3312}html.mob .ahd .ahr>button:not(.axb){background:#1b33121c}html.mob .hsg i{box-shadow:0 0 0 1.5px #fff}
html.mob .axc{background:var(--hbd);color:#1b3312}html.mob .axc .axb{color:#1b3312}html.mob .axst{background:var(--hbd);opacity:0;transition:opacity .15s}html.mob.hbs1 .axst{opacity:1}
html.pc nav{isolation:isolate;background:var(--hbk);color:#1b3312}html.pc nav button:not([aria-current]){color:#1b3312}html.pc nav .pcn .bdg{box-shadow:0 0 0 2px #fff}
#m .total{background:var(--tot,#1b3312);transition:background-color .9s}#m .total .tr{stroke:#ffffff33}#m .total .st>span{border-color:#ffffff30}#m .total .st>span>span,#m .total .dt,#m .total .mute:not(.pill){color:#eef4ff}#m .total .ds{fill:#eef4ff}#m .total .bars i{background:#ffffff70}#m .total .bars i.now{background:#c6f432}#m .total .atr span{color:#fff;text-shadow:none}#m .total .st .bad,#m .total .days b.neg{color:#ffc4ba}#m .total .st .ok,#m .total .days b{color:#d2ff6b}#m .total .days{border-color:#ffffff4d}#m .total .days em{color:#ffd0b0}#m .total .days .z{color:#ffffffa6}
@media print{.hbg{display:none}}`; document.head.append(css);
let cur = null, bag = [], bk = '', tb = [];
const paint = (t) => { const c = HB.col(t); H.style.setProperty('--hbd', c.d); H.style.setProperty('--hbk', c.k); H.style.setProperty('--tot', CARD[t] || '#1b3312'); };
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
