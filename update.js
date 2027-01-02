// เวอร์ชันใหม่ : แอปเช็กเองตอนเปิด ตอนกลับมาหน้าจอ ตอนเน็ตกลับมา และทุก 1 นาที เจอตัวใหม่แล้วขึ้น pop up และโหลดให้เอง
// เวอร์ชัน = เลข ?v= ของไฟล์นี้ใน index.html
(function () {
'use strict';
const V = (/[?&]v=(\w+)/.exec((document.currentScript || {}).src) || [])[1]; if (!V) return;
const $ = (s, r) => (r || document).querySelector(s), RD = matchMedia('(prefers-reduced-motion:reduce)').matches, WAIT = 5000;
const st = (S, k, v) => { try { if (v === undefined) return JSON.parse(S().getItem(k)); if (v === null) S().removeItem(k); else S().setItem(k, JSON.stringify(v)); } catch (e) { return null; } };
const L = () => localStorage, S = () => sessionStorage;
const M = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const nice = (v) => { const m = /^(\d{4})(\d\d)(\d\d)([a-z]?)(\d*)$/.exec(v); if (m && m[5] && M[m[2] - 1]) return `Version ${m[5]} · ${+m[3]} ${M[m[2] - 1]} ${m[1]}`; return m && M[m[2] - 1] ? `${+m[3]} ${M[m[2] - 1]} ${m[1]}${m[4] ? ' · ' + m[4].toUpperCase() : ''}` : v; };
let box = null, tm = 0, last = 0, later = 0, dirty = false, miss = 0;
const shut = () => { if (!box) return; const b = box; box = null; clearTimeout(tm); b.classList.remove('on'); setTimeout(() => b.remove(), RD ? 0 : 260); };
function pop(done, sub, html) {
  shut(); const d = document.createElement('div'); d.className = 'upd' + (done ? ' ok' : ''); d.setAttribute('role', done ? 'status' : 'alertdialog'); d.setAttribute('aria-label', done ? 'New Version Updated' : 'New Version');
  d.innerHTML = `<div class="updc"><svg viewBox="0 0 48 48" aria-hidden="true"><path d="${done ? 'M15 25.5l6.5 6.5L34 18' : 'M24 34V15M15.5 23L24 14.5l8.5 8.5'}"/></svg><span><b>${done ? 'New Version Updated' : 'New Version'}</b><small>${sub}</small></span>${html || ''}</div>`;
  document.body.append(d); box = d; void d.offsetWidth; d.classList.add('on'); return d;
}
// ---------- โหลดตัวใหม่ ----------
async function load(v) {
  const c = $('nav [aria-current][data-go]'); st(S, 'sp_back', c ? c.dataset.go : null); st(L, 'sp_try', { v, t: Date.now() });
  if (box) { $('small', box).textContent = 'กำลังอัปเดต…'; box.querySelectorAll('button').forEach((b) => b.disabled = true); }
  try { await fetch(location.pathname, { cache: 'reload' }); } catch (e) { /* เน็ตหลุด โหลดใหม่ตามปกติ */ }
  if (window.Pin) window.Pin.hand(); location.reload();
}
// กำลังส่งไฟล์ หรือเปิดเมนู / แผ่นค้างอยู่ : รอก่อน ไม่ขัดจังหวะ
const busy = () => !dispatchEvent(new Event('beforeunload', { cancelable: true })) || document.body.style.overflow === 'hidden' || !!$('dialog[open]');
const typing = () => { const e = document.activeElement; return dirty || (!!e && /^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName)); };
function offer(v) {
  const HOLD = 'บันทึกงานก่อน แล้วกดอัปเดต', hold = typing(), d = pop(0, hold ? HOLD : 'กำลังจะอัปเดตให้อัตโนมัติ', `<button type="button" class="go" data-n>อัปเดต</button><button type="button" class="x" data-l aria-label="ภายหลัง">✕</button>${hold ? '' : `<i class="updb"><i style="animation-duration:${WAIT}ms"></i></i>`}`);
  $('[data-n]', d).onclick = () => { clearTimeout(tm); load(v); }; $('[data-l]', d).onclick = () => { later = Date.now() + 18e5; shut(); };
  // ระหว่างนับถอยหลังยังใช้หน้าจอได้ ถ้าเริ่มกรอกข้อมูลหรือส่งไฟล์ ให้หยุดรอ
  if (!hold) tm = setTimeout(() => { if (!typing() && !busy()) return load(v); $('small', d).textContent = HOLD; $('.updb', d).remove(); }, WAIT);
}
const asking = () => !!box && !box.classList.contains('ok');   // กำลังถามอยู่ (ข้อความ "อัปเดตแล้ว" ไม่นับ)
async function check() {
  if (asking() || document.visibilityState !== 'visible' || Date.now() < later || Date.now() - last < 1e4) return; last = Date.now();
  // มือถือเพิ่งตื่นเน็ตมักยังไม่พร้อม : เช็กไม่ผ่านให้ลองใหม่เร็ว ๆ ไม่ใช่รอรอบถัดไป
  const again = () => { last = 0; if (miss++ < 5) setTimeout(check, 3000); }, ab = new AbortController(), tk = setTimeout(() => ab.abort(), 8000);
  let v; try { const r = await fetch(location.pathname + '?u=' + Date.now(), { cache: 'no-store', signal: ab.signal }); if (!r.ok) return again(); v = (/update\.js\?v=(\w+)/.exec(await r.text()) || [])[1]; miss = 0; } catch (e) { return again(); } finally { clearTimeout(tk); }
  if (!v || v <= V) return; const t = st(L, 'sp_try'); if (t && t.v === v && Date.now() - t.t < 6e5) return;   // เพิ่งลองแล้วยังได้ตัวเก่า รอ 10 นาที
  if (busy() || asking()) { last = 0; setTimeout(check, 15000); return; } offer(v);
}
// ---------- หลังอัปเดต ----------
function after() {
  const old = st(L, 'sp_ver'), back = st(S, 'sp_back'), was = old ? old !== V : !!st(L, 'sp_look'); st(S, 'sp_back', null); if (!was) { st(L, 'sp_ver', V); return; }   // จำว่าแจ้งแล้ว ต่อเมื่อข้อความขึ้นจริงเท่านั้น
  const t0 = Date.now(); let told = false;
  const tell = (top) => { if (told) return; told = true; const d = pop(1, nice(V), '<button type="button" class="go" data-k>ตกลง</button>'); if (top) d.classList.add('tp'); d.onclick = shut; tm = setTimeout(shut, 20000); st(L, 'sp_ver', V); };
  const w = setInterval(() => {
    if (document.visibilityState !== 'visible') return;
    if (!$('nav [data-go]')) { if ($('.login form')) tell(1); return; }   // หน้าใส่ PIN / เข้าระบบ : แจ้งด้านบนทันที ไม่บังแป้นตัวเลข
    // รอให้หน้าโหลดเสร็จก่อน (รอไม่เกิน 12 วินาที) ข้อความจะได้ไม่หายไประหว่างโหลด
    if (document.body.style.overflow === 'hidden' || (Date.now() - t0 < 12e3 && $('#m .wait, #m .axsk'))) return; clearInterval(w);
    const b = back && back !== 'home' && $(`nav [data-go="${back}"]`); if (b) b.click();
    tell();
  }, 400);
}
addEventListener('input', (e) => { if (e.isTrusted && e.target.closest && e.target.closest('form')) dirty = true; }, true);
addEventListener('click', (e) => { if (e.target.closest && e.target.closest('[data-go]')) dirty = false; }, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && box && !$('button:disabled', box)) { if (!box.classList.contains('ok')) later = Date.now() + 18e5; shut(); } });
const wake = () => { miss = 0; check(); }; document.addEventListener('visibilitychange', wake); ['pageshow', 'focus', 'online'].forEach((k) => addEventListener(k, wake)); setInterval(wake, 6e4);
after(); setTimeout(check, 1500);
})();
