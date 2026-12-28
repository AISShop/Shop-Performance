// เวอร์ชันใหม่ : แอปเช็กเองตอนเปิด ตอนกลับมาหน้าจอ และทุก 5 นาที เจอตัวใหม่แล้วขึ้น pop up และโหลดให้เอง
// เวอร์ชัน = เลข ?v= ของไฟล์นี้ใน index.html
(function () {
'use strict';
const V = (/[?&]v=(\w+)/.exec((document.currentScript || {}).src) || [])[1]; if (!V) return;
const $ = (s, r) => (r || document).querySelector(s), RD = matchMedia('(prefers-reduced-motion:reduce)').matches, WAIT = 5000;
const st = (S, k, v) => { try { if (v === undefined) return JSON.parse(S().getItem(k)); if (v === null) S().removeItem(k); else S().setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
const L = () => localStorage, S = () => sessionStorage;
const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const nice = (v) => { const m = /^(\d{4})(\d\d)(\d\d)(\w*)$/.exec(v); return m && M[m[2] - 1] ? `${+m[3]} ${M[m[2] - 1]} ${m[1]}${m[4] ? ' · ' + m[4].toUpperCase() : ''}` : v; };
let box = null, tm = 0, last = 0, later = 0, dirty = false;
const shut = () => { if (!box) return; const b = box; box = null; clearTimeout(tm); b.classList.remove('on'); setTimeout(() => b.remove(), RD ? 0 : 260); };
function pop(done, html) {
  shut(); const d = document.createElement('div'); d.className = 'upd' + (done ? ' ok' : ''); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'updt');
  const ic = done ? '<path d="M15 25.5l6.5 6.5L34 18"/>' : '<path d="M24 34V15M15.5 23L24 14.500l8.500 8.500"/>';
  d.innerHTML = `<div class="updc"><div class="updh">${'<i></i>'.repeat(8)}<svg viewBox="0 0 48 48" aria-hidden="true">${ic}</svg></div><h2 id="updt">${done ? 'New Version Updated' : 'New Version'}</h2>${html}</div>`;
  document.body.append(d); box = d; void d.offsetWidth; d.classList.add('on'); return d;
}
// ---------- โหลดตัวใหม่ ----------
async function load(v) {
  const c = $('nav [aria-current][data-go]'); st(S, 'sp_back', c ? c.dataset.go : null); st(L, 'sp_try', { v, t: Date.now() });
  if (box) { $('.updp', box).textContent = 'กำลังอัปเดต…'; box.querySelectorAll('button').forEach((b) => b.disabled = true); }
  try { await fetch(location.pathname, { cache: 'reload' }); } catch (e) { /* เน็ตหลุด โหลดใหม่ตามปกติ */ }
  if (window.Pin) window.Pin.hand(); location.reload();
}
// กำลังส่งไฟล์ หรือเปิดเมนู / แผ่นค้างอยู่ : รอก่อน ไม่ขัดจังหวะ
const busy = () => !dispatchEvent(new Event('beforeunload', { cancelable: true })) || document.body.style.overflow === 'hidden' || !!$('dialog[open]');
const typing = () => { const e = document.activeElement; return dirty || (!!e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)); };
function offer(v) {
  const hold = typing(), d = pop(0, `<p>มีเวอร์ชันใหม่พร้อมใช้งาน</p><span class="updv">${nice(v)}</span><p class="updp" role="status">${hold ? 'บันทึกข้อมูลที่กรอกไว้ก่อน แล้วค่อยกดอัปเดต' : 'จะอัปเดตให้อัตโนมัติ'}</p>${hold ? '' : `<div class="updb"><i style="animation-duration:${WAIT}ms"></i></div>`}<div class="upda"><button type="button" data-l>ภายหลัง</button><button type="button" class="go" data-n>อัปเดตเลย</button></div>`);
  $('[data-n]', d).onclick = () => { clearTimeout(tm); load(v); }; $('[data-l]', d).onclick = () => { later = Date.now() + 18e5; shut(); };
  $('[data-n]', d).focus({ preventScroll: true }); if (!hold) tm = setTimeout(() => load(v), WAIT);
}
async function check() {
  if (box || document.visibilityState !== 'visible' || Date.now() < later || Date.now() - last < 3e4) return; last = Date.now();
  let v; try { const r = await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return; v = (/update\.js\?v=(\w+)/.exec(await r.text()) || [])[1]; } catch (e) { return; }
  if (!v || v <= V) return; const t = st(L, 'sp_try'); if (t && t.v === v && Date.now() - t.t < 6e5) return;   // เพิ่งลองแล้วยังได้ตัวเก่า รอ 10 นาที
  if (busy() || box) { last = 0; setTimeout(check, 15000); return; } offer(v);
}
// ---------- หลังอัปเดต ----------
function after() {
  const old = st(L, 'sp_ver'), back = st(S, 'sp_back'), was = old ? old !== V : !!st(L, 'sp_look'); st(L, 'sp_ver', V); st(S, 'sp_back', null); if (!was) return;
  const end = Date.now() + 3e5, w = setInterval(() => {
    if (Date.now() > end) return clearInterval(w); if (!$('nav [data-go]') || document.body.style.overflow === 'hidden') return; clearInterval(w);
    const b = back && back !== 'home' && $(`nav [data-go="${back}"]`); if (b) b.click();
    const d = pop(1, `<p>แอปเป็นเวอร์ชันล่าสุดแล้ว</p><span class="updv">${nice(V)}</span>`); d.onclick = shut; tm = setTimeout(shut, 3500);
  }, 400);
}
addEventListener('input', (e) => { if (e.isTrusted && e.target.closest && e.target.closest('form')) dirty = true; }, true);
addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-go]')) dirty = false; }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && box && !$('button:disabled', box)) { if (!box.classList.contains('ok')) later = Date.now() + 18e5; shut(); } });
document.addEventListener('visibilitychange', check); addEventListener('pageshow', (e) => { if (e.persisted) check(); }); setInterval(check, 3e5);
after(); setTimeout(check, 1500);
})();
