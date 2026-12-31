// หน้าต่างเปิดเมื่อกด : แข่งอันดับ Area และแท่น Top 3 · ใช้เฉพาะข้อมูลที่หน้านั้นแสดงอยู่แล้ว ไม่ดึงเพิ่ม
(() => { 'use strict';
const $ = (s, e = document) => e.querySelector(s), $$ = (s, e = document) => [...e.querySelectorAll(s)], still = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`), CUP = '<path d="M7 4h10v6a5 5 0 01-10 0zM7 6H4a3 3 0 003 4M17 6h3a3 3 0 01-3 4M12 15v4M8 20h8"/>', TRI = '<path d="M7 5l12 7-12 7z"/>', ic = (p) => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const css = document.createElement('style'); css.textContent = `
.rh.swh{position:relative}.swb{position:absolute;right:0;top:50%;transform:translateY(-50%);display:flex;gap:6px}.swb button{position:relative;display:inline-flex;align-items:center;gap:4px;height:28px;min-height:0;padding:0 9px;border:0;border-radius:9px;background:#e3f5c4;color:#1b3312;font:inherit;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}.swb button::before{content:'';position:absolute;inset:-9px -3px}.swb svg,.sw .ft svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;flex:none}
html.pc .swb{right:auto}.swb[hidden]{display:none}.rp.swh{position:relative}
.sw{position:fixed;inset:0;z-index:8;display:grid;place-items:center;padding:12px;background:#1b331280;animation:sw-in .18s}@keyframes sw-in{from{opacity:0}}
.swp{position:relative;width:min(620px,100%);max-height:calc(100dvh - 24px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));overflow:auto;overscroll-behavior:contain;background:#fff;color:#1b3312;border-radius:24px;padding:18px}.swp h2{margin:0;font-size:20px;line-height:1.3}.swp .mute{font-size:14px}.sww{position:fixed;inset:0;pointer-events:none;background-repeat:repeat;background-position:50% 0;z-index:9}
.sw .ft{display:flex;gap:8px;margin-top:14px}.sw .ft button{border:0;border-radius:13px;min-height:44px;padding:0 16px;font:inherit;font-weight:600;background:#e3f5c4;color:#1b3312;cursor:pointer}.sw .ft button:last-child{margin-left:auto;background:#edf2e6}
.swd{font-size:26px;font-weight:700;line-height:1.25;font-variant-numeric:tabular-nums}.swr{position:relative;margin-top:8px}.swr>div{position:absolute;inset:0 0 auto;height:30px;display:grid;grid-template-columns:64px minmax(0,1fr) 62px;gap:8px;align-items:center;font-size:14px;font-weight:600;transition:transform .45s ease}.swr i{display:block;height:24px;border-radius:8px;transition:width .3s linear}.swr span:last-child{text-align:right;font-variant-numeric:tabular-nums}.sws{display:flex;align-items:center;gap:10px;margin-top:6px}.sws input{flex:1;min-width:0;height:40px;accent-color:#3f7d00}
.swo{position:relative;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;height:min(340px,56dvh);margin-top:10px;overflow:hidden}.swo>div{display:flex;flex-direction:column;justify-content:flex-end;align-items:center;text-align:center;min-width:0}.swo .nm{font-weight:600;font-size:14px;line-height:1.25;overflow-wrap:anywhere;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}.swo .vl{font-weight:700;font-size:17px}.swo .wh{font-size:12.500px;color:#4c6040}.swo .md{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;margin-bottom:5px;opacity:0;transform:translateY(-30px) scale(.6);transition:.55s cubic-bezier(.3,1.7,.5,1)}.swo .md svg{width:24px;height:24px;fill:none;stroke:#1b3312;stroke-width:1.800;stroke-linecap:round;stroke-linejoin:round}.swo .bx{flex:none;width:100%;height:0;margin-top:6px;border-radius:14px 14px 0 0;display:grid;place-items:start center;padding-top:0;overflow:hidden;font-size:30px;font-weight:700;transition:height .8s cubic-bezier(.2,1.2,.4,1)}.swo .on .md{opacity:1;transform:none}
.swo>i{position:absolute;top:-14px;width:8px;height:13px;border-radius:2px;animation:sw-cf linear forwards}@keyframes sw-cf{to{transform:translate(var(--x),380px) rotate(var(--a))}}
@media(prefers-reduced-motion:reduce){.sw,.sw *{animation:none!important;transition:none!important}}@media print{.sw,.swb{display:none}}`; document.head.append(css);
let box = null, raf = 0, tm = [], back = null, data = null;
const stop = () => { cancelAnimationFrame(raf); tm.forEach(clearTimeout); tm = []; }, close = () => { if (!box) return; stop(); box.remove(); box = null; if (back && back.isConnected) back.focus({ preventScroll: true }); back = null; };
function open(html, label, run, from) {
  close(); back = from; box = document.createElement('div'); box.className = 'sw'; box.innerHTML = `<div class="swp" role="dialog" aria-modal="true" aria-label="${esc(label)}">${html}<div class="ft"><button type="button" data-sw="again">${ic(TRI)} เล่นอีกครั้ง</button><button type="button" data-sw="x">ปิด</button></div></div><div class="sww" aria-hidden="true"></div>`;
  box.querySelector('.ft button').style.cssText = 'display:inline-flex;align-items:center;gap:6px'; const w = $('#wm'); if (w) $('.sww', box).style.backgroundImage = w.style.backgroundImage;   // ลายน้ำเดียวกับหน้าจอ
  document.body.append(box); box.onclick = (e) => { const b = e.target.closest('[data-sw]'); if (e.target === box || (b && b.dataset.sw === 'x')) close(); else if (b) { stop(); run(); } }; $('[data-sw=x]', box).focus({ preventScroll: true }); run();
}
document.addEventListener('keydown', (e) => { if (!box) return; if (e.key === 'Escape') { e.stopPropagation(); return close(); } if (e.key === 'Tab') { const f = $$('button,input', box), i = f.indexOf(document.activeElement); e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus(); } }, true);

// ---------- แข่งอันดับ Area ----------
const PAL = ['#a5d765', '#9fd6e6', '#f6cf85', '#f3b3a8', '#b9dfb0', '#8fd0c0', '#f5dc8e', '#a9cbe8', '#e9c3a0', '#7fc04a', '#c9d98a', '#a8dcd2'];
function race(from) {
  const Q = data, n = Q.days.length, R = Q.rows, end = n * Math.min(300, 9000 / n); let now = 0;
  open(`<h2>${esc(Q.title)}</h2><div class="mute">${esc(Q.sub)}</div><div class="swd" aria-live="off"></div><div class="swr" style="height:${R.length * 34}px">${R.map((x, i) => `<div><span>${esc(x.name)}</span><i style="background:${PAL[i % PAL.length]}"></i><span></span></div>`).join('')}</div><label class="sws"><span class="mute">วันที่</span><input type="range" min="1" max="${n}" value="1"></label>`, Q.title, () => run(), from);
  const E = $$('.swr>div', box), S = $('input', box), T = $('.swd', box);
  function put(d) { now = d; S.value = d; T.textContent = Q.days[d - 1]; const o = R.map((x, i) => [x.v[d - 1], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]), mx = Math.max(1e-9, o[0][0]); o.forEach(([v, i], k) => { const e = E[i]; e.style.transform = `translateY(${k * 34}px)`; e.children[1].style.width = Math.max(0, v / mx * 100) + '%'; e.children[2].textContent = Q.fmt(v); }); }
  function run() { const e = box && $$('.swr>div', box); if (!e || !e.length) return; if (still()) return setTimeout(() => put(n)); let t0 = 0; now = 0; const f = (t) => { if (!box) return; t0 = t0 || t; const d = Math.min(n, 1 + Math.floor((t - t0) / end * n)); if (d !== now) put(d); if (d < n) raf = requestAnimationFrame(f); }; raf = requestAnimationFrame(f); }
  S.oninput = () => { stop(); put(+S.value); };
}
// ---------- แท่น Top 3 : อ่านจากแถว Top ที่เห็นอยู่ ----------
function podium(from) {
  const rp = from.closest('.rp'), L = $$('.rr', rp).slice(0, 3).map((r) => { const b = $('.rn b', r).cloneNode(true); $$('.rmk', b).forEach((x) => x.remove()); return { n: b.textContent.trim(), w: $('.rn .mute', r).textContent.trim(), v: $('.rv b', r).textContent.trim() }; }); if (L.length < 3) return;
  const pr = $('#m [data-p][aria-pressed=true]'), nm = ($('#m header h1') || {}).textContent || (pr ? pr.textContent.trim() : ''), O = [[1, '#d5e3ea', 40], [0, '#f8dc95', 54], [2, '#efcfb4', 28]];
  open(`<h2>Top 3 ${esc(nm)}</h2><div class="mute">${esc(($('.rh .mute', rp) || {}).textContent || '')}</div><div class="swo">${O.map(([i, c, h]) => `<div data-h="${h}"><span class="md" style="background:${c}">${ic(CUP)}</span><span class="nm">${esc(L[i].n)}</span><span class="wh">${esc(L[i].w)}</span><span class="vl">${esc(L[i].v)}</span><div class="bx" style="background:${c}">${i + 1}</div></div>`).join('')}</div>`, 'Top 3 ' + nm, run, from);
  function run() {
    const o = $('.swo', box), P = [...o.children].filter((x) => x.tagName === 'DIV'), go = (i) => { P[i].classList.add('on'); P[i].lastChild.style.height = +P[i].dataset.h * .9 + '%'; }; $$(':scope>i', o).forEach((x) => x.remove()); P.forEach((p) => { p.classList.remove('on'); p.lastChild.style.height = 0; }); if (still()) return [0, 1, 2].forEach(go);
    tm = [[2, 250], [0, 950], [1, 1650]].map(([i, t]) => setTimeout(() => go(i), t)); tm.push(setTimeout(() => o.insertAdjacentHTML('beforeend', Array.from({ length: 30 }, (_, i) => `<i style="left:${Math.random() * 98}%;background:${PAL[i % 5]};--x:${Math.random() * 50 - 25}px;--a:${300 + Math.random() * 500}deg;animation-duration:${1.8 + Math.random() * 1.6}s;animation-delay:${Math.random() * .5}s"></i>`).join('')), 2200));
  }
}
// ปุ่มวางซ้อนในที่ว่าง ไม่ดันอะไร : คอม = ข้างคำว่า Top · มือถือ / แท็บเล็ต = ขวาของบรรทัด "ดูอันดับครบ"
function put() {
  const m = $('#m'), rp = m && $('.rk .rp', m), hd = rp && $('.rh', rp); if (!hd || $('.swb', rp) || $$('.rr', rp).length < 3) return; const pc = document.documentElement.classList.contains('pc'), lk = $('.lk', rp), h = pc ? hd : rp; if (!pc && !lk) return;
  const w = document.createElement('span'); w.className = 'swb'; w.innerHTML = (data ? `<button type="button" data-so="race" aria-label="แข่งอันดับ Area">${ic(TRI)}แข่ง Area</button>` : '') + `<button type="button" data-so="top" aria-label="เปิดแท่น Top 3">${ic(CUP)}Top 3</button>`; h.classList.add('swh'); h.append(w);
  w.onclick = (e) => { const b = e.target.closest('[data-so]'); if (b) (b.dataset.so === 'race' ? race : podium)(b); };
  const g = (x) => { const r = document.createRange(); r.selectNodeContents(x); return r.getBoundingClientRect(); };
  const fit = () => { if (!h.offsetWidth) return; w.hidden = false; const a = h.getBoundingClientRect(); let free; if (pc) { const L = g($('h2', h)).right - a.left; w.style.left = L + 12 + 'px'; free = g($('.mute', h)).left - a.left - L - 20; } else { const q = lk.getBoundingClientRect(), pr = parseFloat(getComputedStyle(rp).paddingRight) || 0; w.style.right = pr + 'px'; w.style.top = q.top - a.top + q.height / 2 + 'px'; free = a.right - pr - g(lk).right - 10; } const b = $('[data-so=race]', w); if (b) { b.lastChild.data = 'แข่ง Area'; if (w.offsetWidth > free) b.lastChild.data = 'แข่ง'; } w.hidden = w.offsetWidth > free; };
  fit(); new ResizeObserver(fit).observe(h);
}
let had = null; const app = $('#app');
new MutationObserver(() => { try { const m = $('#m'), r = m && $('.rk', m); if (box && (r !== had || !m)) close(); had = r; put(); } catch (e) { /* ปุ่มเสริมพลาดได้ แต่หน้าเว็บต้องไม่สะดุด */ } }).observe(app, { childList: true, subtree: true });
window.Show = { race: (d) => { data = d && d.rows.length > 2 && d.days.length > 1 ? d : null; } };
})();
