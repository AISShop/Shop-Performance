// เข้าแอปด้วย PIN 6 หลัก : เฉพาะ iPhone iPad Android (PC ไม่มีเมนูและไม่ทำงานเลย)
// PIN ไม่ถูกเก็บในเครื่อง ตรวจที่ฐานข้อมูล · ข้อมูลเข้าระบบในเครื่องเข้ารหัส AES-GCM ถอดได้เมื่อใส่ PIN ถูกเท่านั้น
(function () {
'use strict';
const UA = navigator.userAgent, can = (/Android|iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1)) && !!(window.crypto && crypto.subtle), PK = 'sp_pin', VK = 'sp_vault', HK = 'sp_hand', SK = 'sp_pin_skip', AWAY = 3e5;
const ls = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* ปิดที่เก็บข้อมูล */ } return null; };
const b64 = (u) => btoa(String.fromCharCode(...new Uint8Array(u))), un = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0)), isS = (k) => /^sb-.+-auth-token$/.test(k);
const dev = () => { try { return JSON.parse(ls(PK)) || null; } catch (e) { return null; } };
let key = null, sec = null, K = null, SKEY = '', busy = false;
const mk = async (s) => { key = await crypto.subtle.importKey('raw', un(s), 'AES-GCM', false, ['encrypt', 'decrypt']); sec = s; };
const seal = async (t) => { const iv = crypto.getRandomValues(new Uint8Array(12)), c = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(t)); return b64(iv) + '.' + b64(c); };
const open = async () => { const v = (ls(VK) || '').split('.'); if (v.length !== 2 || !key) return null; try { return new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un(v[0]) }, key, un(v[1]))); } catch (e) { return null; } };
const on = () => can && !!dev(), locked = () => on() && !key;
const forget = () => { const d = dev(); [PK, VK].forEach((k) => ls(k, null)); key = sec = null; if (d && K) K.sb.rpc('pin_drop', { p_id: d.id }).then(() => {}, () => {}); };
// ที่เก็บเซสชันของ Supabase : มี PIN = เข้ารหัส, ไม่มี = แบบเดิม
const store = {
  async getItem(k) { if (isS(k)) { SKEY = k; await ready; if (on()) return open(); } return ls(k); },
  async setItem(k, v) { if (isS(k)) { SKEY = k; await ready; if (on()) { if (key) ls(VK, await seal(v)); return; } } ls(k, v); },
  async removeItem(k) { if (isS(k) && on() && key) forget(); ls(k, null); },
};
// กดรีเฟรชจากเมนูในแอป : ส่งต่อกุญแจครั้งเดียวภายใน 20 วินาที ไม่ต้องใส่ PIN ซ้ำ
const ready = (async () => { if (!can) return; let h = null; try { h = JSON.parse(sessionStorage.getItem(HK)); sessionStorage.removeItem(HK); } catch (e) { /* ข้าม */ } if (h && on() && Date.now() - h.t < 2e4) await mk(h.s); })().catch(() => {});
const hand = () => { if (key) try { sessionStorage.setItem(HK, JSON.stringify({ t: Date.now(), s: sec })); } catch (e) { /* ข้าม */ } };
const weak = (p) => /^(.)\1{5}$/.test(p) || '01234567890'.includes(p) || '09876543210'.includes(p);

// ---------- แป้นตัวเลข ----------
function pad(box, o) {   // o: { title, sub, foot:[[ชื่อ, ฟังก์ชัน]], done(pin) -> ข้อความผิดพลาด หรือ undefined }
  let v = '', wait = false; box.innerHTML = `<h1>${K.esc(o.title)}</h1><div class="mute" data-sub>${K.esc(o.sub || '')}</div><div class="pds" role="status" aria-label="ใส่แล้ว 0 จาก 6">${'<i></i>'.repeat(6)}</div><div class="pk">${[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span></span><button type="button" data-n="0">0</button><button type="button" data-n="x" aria-label="ลบ"><svg class="ic" viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg></button></div><div class="pf2">${(o.foot || []).map(([t], i) => `<button type="button" class="b" data-ft="${i}">${K.esc(t)}</button>`).join('')}</div>`;
  const q = (s) => box.querySelector(s), D = [...box.querySelectorAll('.pds i')], show = () => { D.forEach((d, i) => d.className = i < v.length ? 'on' : ''); q('.pds').setAttribute('aria-label', `ใส่แล้ว ${v.length} จาก 6`); };
  const put = async (n) => { if (wait) return; if (n === 'x') { v = v.slice(0, -1); return show(); } if (v.length >= 6) return; v += n; show(); if (v.length < 6) return; wait = true; q('.pds').classList.add('wt'); let e; try { e = await o.done(v); } catch (x) { e = K.msg(x); } wait = false; if (!q('.pds')) return; q('.pds').classList.remove('wt'); if (e) { v = ''; show(); q('[data-sub]').textContent = e; q('[data-sub]').className = 'bad'; q('.pds').classList.remove('sk'); void q('.pds').offsetWidth; q('.pds').classList.add('sk'); if (navigator.vibrate) navigator.vibrate(120); } };
  box.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => put(b.dataset.n)); box.querySelectorAll('[data-ft]').forEach((b) => b.onclick = () => o.foot[+b.dataset.ft][1](b)); box.onkeydown = (e) => { if (/^\d$/.test(e.key)) put(e.key); else if (e.key === 'Backspace') put('x'); };
}
const check = async (p) => { const d = dev(), r = await K.sb.rpc('pin_open', { p_id: d.id, p_pin: p }); if (r.error) throw r.error; return r.data || {}; };

// ---------- หน้าใส่ PIN ตอนเปิดแอป ----------
function page(note) {
  const d = dev(); K.wmark(); K.app.innerHTML = `<div class="login"><section class="hero"><div class="la" aria-hidden="true"></div><div class="dots" aria-hidden="true"></div><div><div class="t">Shop <br>Performance</div><div class="ps"><b></b><span></span></div></div></section><form id="pn" onsubmit="return false" tabindex="-1"></form></div>`; K.dress();
  const out = (m) => { forget(); if (SKEY) ls(SKEY, null); K.login(m); };
  pad(K.$('#pn'), { title: d.u || 'ใส่ PIN', sub: note || 'ใส่ PIN 6 หลัก', foot: [['ลืม PIN · เข้าด้วยรหัสผ่าน', () => out()]], done: async (p) => { const r = await check(p);
    if (r.gone) { out(r.max ? 'ใส่ PIN ผิดครบ 5 ครั้ง กรุณาเข้าด้วยรหัสผ่าน แล้วตั้ง PIN ใหม่' : 'หมดเวลาใช้งาน กรุณาเข้าด้วยรหัสผ่านอีกครั้ง'); return; } if (!r.s) return `PIN ไม่ถูกต้อง เหลืออีก ${r.left} ครั้ง`;
    await mk(r.s); if (!(await open())) { out('กรุณาเข้าด้วยรหัสผ่านอีกครั้ง'); return; } K.unlocked(); } });
}
// ---------- ตั้ง / เปลี่ยน / เลิกใช้ ----------
function sheet() { let w = document.getElementById('pinw'); if (w) w.remove(); w = document.createElement('div'); w.id = 'pinw'; w.innerHTML = '<div class="pinb" role="dialog" aria-modal="true" aria-label="PIN 6 หลัก" tabindex="-1"></div>'; document.body.append(w); document.body.style.overflow = 'hidden'; w.firstChild.focus({ preventScroll: true }); return w.firstChild; }
const close = () => { const w = document.getElementById('pinw'); if (w) { w.remove(); document.body.style.overflow = ''; } };
async function save(p) {
  const old = on(), plain = old ? await open() : ls(SKEY); if (!plain) throw new Error('กรุณาเข้าสู่ระบบใหม่ก่อนตั้ง PIN'); const r = await K.sb.rpc('pin_set', { p_pin: p }); if (r.error) throw r.error;
  const now = old ? await open() : ls(SKEY); await mk(r.data.s); ls(VK, await seal(now || plain)); ls(PK, JSON.stringify({ id: r.data.id, u: K.name() })); ls(SKEY, null);
}
function first(ask) {
  const box = sheet(), skip = ask ? ['ไว้ทีหลัง', () => { ls(SK, '1'); close(); K.toast('ตั้ง PIN ได้ทุกเมื่อที่ เมนู > ตั้ง PIN'); }] : ['ยกเลิก', close];
  const one = (er) => pad(box, { title: on() ? 'PIN ใหม่ 6 หลัก' : 'ตั้ง PIN 6 หลัก', sub: er || (ask ? 'ครั้งต่อไปเปิดแอปแล้วใส่ PIN ได้เลย ไม่ต้องพิมพ์รหัสผ่าน' : 'ใช้เปิดแอปบนเครื่องนี้แทนรหัสผ่าน'), foot: [skip], done: async (a) => { if (weak(a)) return 'PIN นี้เดาง่ายเกินไป เลือกเลขอื่น'; two(a); } });
  const two = (a) => pad(box, { title: 'ใส่ PIN อีกครั้ง', sub: 'ยืนยันให้ตรงกัน', foot: [['ย้อนกลับ', () => one()]], done: async (c) => { if (c !== a) { one('PIN ไม่ตรงกัน ตั้งใหม่อีกครั้ง'); return; } await save(a); ls(SK, null); close(); K.toast('ตั้ง PIN แล้ว ครั้งต่อไปเปิดแอปด้วย PIN ได้เลย'); } });
  one();
}
function menu() {
  if (!on()) return first(); const box = sheet();
  pad(box, { title: 'ใส่ PIN เดิม', sub: 'เพื่อเปลี่ยน PIN', foot: [['ยกเลิก', close], ['เลิกใช้ PIN', async (b) => { if (!b.dataset.y) { b.dataset.y = 1; b.textContent = 'กดอีกครั้งเพื่อเลิกใช้'; return; } const t = await open(); if (!t) return; ls(SKEY, t); forget(); close(); K.toast('เลิกใช้ PIN แล้ว ครั้งต่อไปใช้รหัสผ่าน'); }]],
    done: async (p) => { const r = await check(p); if (r.gone) { close(); await K.out('ใส่ PIN ผิดครบ 5 ครั้ง กรุณาเข้าด้วยรหัสผ่าน'); return; } if (!r.s) return `PIN ไม่ถูกต้อง เหลืออีก ${r.left} ครั้ง`; first(); } });
}
const lock = (note) => { key = sec = null; close(); page(note); };
let hid = 0; document.addEventListener('visibilitychange', () => { if (document.hidden) hid = Date.now(); else if (hid && K && on() && key && K.live() && Date.now() - hid > AWAY) K.lock(); });
// เปิดให้ระบบอื่น (ExportGate) ยืมแป้น PIN ชุดเดียวกันบนมือถือ โดยไม่ก้าวก่ายการเข้าแอป
window.Pin = { can, store, ready, on, locked, page, lock, hand, menu, ask: () => { if (can && !on() && !ls(SK)) first(1); }, init: (k) => { K = k; }, pad, sheet, close, hasPin: on };
})();
