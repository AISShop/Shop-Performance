// ยืนยันก่อน Export ตัวเลขเต็ม (เฉพาะ Admin) + แจ้งเตือนบนแอป (Web Push)
//   PC : แสดงรหัส 2 หลัก เด้งเข้ามือถือ ใส่รหัสกดอนุมัติ · มือถือ : PIN 6 หลัก · สำรอง : รหัสจาก Authenticator
//   ไม่แตะสูตร เป้า หรือตัวเลขใด ๆ · ผู้ใช้ที่ไม่ใช่ Admin (Export แบบ %) ไม่ถูกขวาง
(function () {
'use strict';
let K = null;
const el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; };
const Cancel = () => { const e = new Error('ยกเลิกแล้ว'); e.cancel = true; return e; };
const mmss = (s) => Math.floor(s / 60) + ':' + String(Math.max(0, s % 60)).padStart(2, '0');
const swScope = () => new URL('.', location.href).href;
const b64u = (s) => { const p = '='.repeat((4 - s.length % 4) % 4), b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(b, (c) => c.charCodeAt(0)); };

// ---------- แจ้งเตือน (Web Push) ----------
const pushOK = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
let reg = null;
const register = async () => { if (!pushOK()) return null; if (!reg) reg = await navigator.serviceWorker.register('sw.js', { scope: swScope() }).catch(() => null); return reg; };
const invoke = async (body) => { const r = await K.sb.functions.invoke('push', { body }); if (r.error) throw r.error; return r.data; };
const notify = (kind, id) => invoke({ k: kind, id }).catch(() => {});   // ส่งแจ้งเตือน ล้มเหลวก็ไม่ขัดงานหลัก

async function subscribe() {
  const r = await register(); if (!r) throw new Error('เครื่องนี้ไม่รองรับการแจ้งเตือน');
  if (Notification.permission === 'denied') throw new Error('ถูกปิดสิทธิ์แจ้งเตือนไว้ เปิดใหม่ได้ในตั้งค่าของเบราว์เซอร์');
  const perm = await Notification.requestPermission(); if (perm !== 'granted') throw Cancel();
  const { pub } = await invoke({ k: 'key' });
  let s = await r.pushManager.getSubscription(); if (s) await s.unsubscribe().catch(() => {});
  s = await r.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64u(pub) });
  const j = s.toJSON().keys || {}; K.ok(await K.sb.rpc('push_on', { p_endpoint: s.endpoint, p_p256dh: j.p256dh, p_auth: j.auth }));
}
async function unsubscribe() { const r = await register(); const s = r && await r.pushManager.getSubscription(); if (s) { await K.sb.rpc('push_off', { p_endpoint: s.endpoint }).then(() => {}, () => {}); await s.unsubscribe().catch(() => {}); } }

// ---------- ประตูก่อน Export ----------
async function run(descr, fn) {
  if (!K.adm()) return fn();   // ผู้ใช้อื่น : Export แบบ % ไม่ต้องยืนยัน
  const id = K.shellOn() ? await mobile(descr) : await onPc(descr);
  await K.sb.rpc('export_use', { p_id: id }).then(K.ok);   // ใช้การอนุมัติได้ครั้งเดียว
  try { await fn(); } finally { notify('done', id); }   // แจ้ง Admin คนอื่นว่ามีการ Export
}

// ---------- มือถือ : PIN ----------
function mobile(descr) {
  return new Promise((res, rej) => {
    if (!window.Pin || !window.Pin.can) return totpAsk(descr).then(res, rej);   // ไม่ใช่มือถือจริง
    const box = window.Pin.sheet();
    const useTotp = () => { window.Pin.close(); totpAsk(descr).then(res, rej); };
    window.Pin.pad(box, { title: 'ใส่ PIN', sub: 'เพื่อ Export ตัวเลขเต็ม', foot: [['ยกเลิก', () => { window.Pin.close(); rej(Cancel()); }], ['ใช้รหัส Authenticator', useTotp]],
      done: async (p) => { const r = K.ok(await K.sb.rpc('export_pin', { p_pin: p, p_descr: descr }));
        if (r.none) { useTotp(); return; }
        if (r.gone) { window.Pin.close(); rej(new Error(r.max ? 'ใส่ PIN ผิดครบ 5 ครั้ง กรุณาเข้าแอปด้วยรหัสผ่านแล้วตั้ง PIN ใหม่' : 'หมดเวลา ลองใหม่')); return; }
        if (r.id) { window.Pin.close(); res(r.id); return; }
        return `PIN ไม่ถูกต้อง เหลืออีก ${r.left} ครั้ง`; } });
  });
}

// ---------- สำรอง : รหัสจาก Authenticator ----------
async function factorId() { const q = await K.sb.auth.mfa.listFactors(); const F = ((q.data || {}).totp || []).filter((x) => x.status === 'verified'); if (!F.length) throw new Error('ยังไม่ได้เปิดยืนยันสองชั้น เปิดก่อนที่หน้าความปลอดภัย หรืออนุมัติจากมือถือที่ลงทะเบียนไว้'); return F[0].id; }
function totpAsk(descr) {
  return new Promise((res, rej) => {
    const d = modal(`<h2>ใส่รหัสจาก Authenticator</h2><div class="mute">รหัส 6 หลักจากแอป เพื่อ Export ตัวเลขเต็ม</div><input id="exgtc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="— — — — — —" aria-label="รหัส 6 หลัก"><div class="mute" data-sub></div><div class="row"><button class="b go" id="exgtok">ยืนยัน</button><button class="b" id="exgtx">ยกเลิก</button></div>`);
    const stop = (e, fn) => { close(d); fn(e); };
    d.querySelector('#exgtx').onclick = () => stop(Cancel(), rej);
    const sub = d.querySelector('[data-sub]'), inp = d.querySelector('#exgtc'); inp.focus();
    d.querySelector('#exgtok').onclick = async (e) => { const b = e.target; if (b.disabled) return; const code = inp.value.replace(/\D/g, ''); if (code.length !== 6) { sub.textContent = 'ใส่รหัส 6 หลัก'; sub.className = 'bad'; return; } b.disabled = true; sub.className = 'mute'; sub.textContent = 'กำลังตรวจ…';
      try { const fid = await factorId(); const v = await K.sb.auth.mfa.challengeAndVerify({ factorId: fid, code }); if (v.error) throw v.error; const r = K.ok(await K.sb.rpc('export_totp', { p_descr: descr })); stop(null, () => res(r.id)); }
      catch (x) { b.disabled = false; sub.textContent = /mfa|verif|totp|invalid/i.test(x.message || '') ? 'รหัสไม่ถูกต้องหรือหมดอายุ' : K.msg(x); sub.className = 'bad'; } };
  });
}

// ---------- PC : รหัส 2 หลัก + รออนุมัติบนมือถือ ----------
function onPc(descr) {
  return new Promise(async (res, rej) => {
    let r; try { r = K.ok(await K.sb.rpc('export_request', { p_descr: descr })); } catch (e) { return rej(e); }
    notify('req', r.id);
    const d = modal(`<h2>ยืนยันบนมือถือ</h2><div class="mute">${K.esc(descr)}</div><div class="exgc" aria-label="รหัส ${r.code.split('').join(' ')}">${r.code.split('').map((c) => `<span>${c}</span>`).join('')}</div><div class="mute" data-sub>${r.devs ? 'เปิดแจ้งเตือนในแอป แล้วใส่เลขนี้' : 'ไม่มีมือถือที่ลงทะเบียน · ใช้รหัส Authenticator แทน'}</div><div class="exgt" data-t></div><div class="row"><button class="b" id="exgp-t">ใส่รหัสจาก Authenticator แทน</button><button class="b" id="exgp-x">ยกเลิก</button></div>`);
    let secs = r.secs, poll = 0, tick = 0, done = false;
    const end = (fn, a) => { if (done) return; done = true; clearInterval(poll); clearInterval(tick); close(d); fn(a); };
    d.querySelector('#exgp-x').onclick = () => { K.sb.rpc('export_cancel', { p_id: r.id }).then(() => {}, () => {}); end(rej, Cancel()); };
    d.querySelector('#exgp-t').onclick = () => { clearInterval(poll); clearInterval(tick); close(d); totpAsk(descr).then((id) => res(id), (e) => rej(e)); };
    const tnode = d.querySelector('[data-t]'); tnode.textContent = 'เหลือ ' + mmss(secs);
    tick = setInterval(() => { secs--; tnode.textContent = secs > 0 ? 'เหลือ ' + mmss(secs) : 'หมดเวลา'; if (secs <= 0) clearInterval(tick); }, 1000);
    poll = setInterval(async () => { let s; try { s = K.ok(await K.sb.rpc('export_poll', { p_id: r.id })); } catch (e) { return; }
      if (s === 'OK') return end(res, r.id);
      if (s === 'REJECT') return end(rej, new Error('คำขอถูกปฏิเสธจากมือถือ (ไม่ใช่ฉัน)'));
      if (s === 'EXPIRED' || s === 'GONE') return end(rej, new Error('คำขอหมดอายุ กรุณากด Export ใหม่')); }, 2000);
  });
}

// ---------- มือถือ : หน้าอนุมัติคำขอจากเครื่องอื่น ----------
let approving = false;
async function pollPending(fromPush) {
  if (approving || !K.me() || K.me().role !== 'ADMIN' || !K.shellOn() || document.hidden) return;
  let req; try { req = K.ok(await K.sb.rpc('export_pending')); } catch (e) { return; }
  if (req && req.id) showApprove(req); else if (fromPush) K.toast('ไม่มีคำขอที่รออนุมัติ');
}
function showApprove(req) {
  if (approving) return; approving = true; const box = window.Pin.sheet(); box.parentElement.classList.add('apv'); box.setAttribute('aria-label', 'อนุมัติ Export');
  let v = '', wait = false;
  const who = K.uaT ? K.uaT(req.ua) : '', secs0 = Math.max(0, req.secs | 0);
  box.innerHTML = `<h1>อนุมัติ Export</h1><div class="mute">Export · ${K.esc(req.descr || 'ตัวเลขเต็ม')}${who ? '<br>จาก ' + K.esc(who) : ''}</div><div class="mute" data-sub>ใส่รหัส 2 หลักที่ขึ้นบนจอ PC</div><div class="pds" aria-label="ใส่แล้ว 0 จาก 2"><i></i><i></i></div><div class="pk">${[1,2,3,4,5,6,7,8,9].map((n) => `<button type="button" data-n="${n}">${n}</button>`).join('')}<span></span><button type="button" data-n="0">0</button><button type="button" data-n="x" aria-label="ลบ"><svg class="ic" viewBox="0 0 24 24"><path d="M9 5h11v14H9l-6-7zM12 9.5l5 5M17 9.5l-5 5"/></svg></button></div><div class="exgt" data-t></div><div class="pf2"><button type="button" class="b bad" data-no>ไม่ใช่ฉัน</button><button type="button" class="b" data-later>ไว้ก่อน</button></div>`;
  const q = (s) => box.querySelector(s), D = [...box.querySelectorAll('.pds i')], sub = q('[data-sub]');
  const shut = () => { approving = false; window.Pin.close(); };
  const show = () => { D.forEach((x, i) => { x.className = i < v.length ? 'on' : ''; x.textContent = v[i] || ''; }); q('.pds').setAttribute('aria-label', `ใส่แล้ว ${v.length} จาก 2`); };
  let secs = secs0; q('[data-t]').textContent = 'เหลือ ' + mmss(secs);
  const tk = setInterval(() => { secs--; q('[data-t]') && (q('[data-t]').textContent = secs > 0 ? 'เหลือ ' + mmss(secs) : 'หมดเวลา'); if (secs <= 0) { clearInterval(tk); } }, 1000);
  const bad = (m) => { v = ''; show(); sub.textContent = m; sub.className = 'bad'; q('.pds').classList.remove('sk'); void q('.pds').offsetWidth; q('.pds').classList.add('sk'); if (navigator.vibrate) navigator.vibrate(120); };
  const put = async (n) => { if (wait) return; if (n === 'x') { v = v.slice(0, -1); return show(); } if (v.length >= 2) return; v += n; show(); if (v.length < 2) return;
    wait = true; q('.pds').classList.add('wt'); let r; try { r = K.ok(await K.sb.rpc('export_approve', { p_id: req.id, p_code: v })); } catch (e) { r = { err: K.msg(e) }; } wait = false; if (!box.isConnected) return; q('.pds').classList.remove('wt');
    if (r.ok) { clearInterval(tk); shut(); K.toast('อนุมัติแล้ว'); return; }
    if (r.gone) { clearInterval(tk); shut(); K.toast(r.max ? 'ใส่รหัสผิดหลายครั้ง คำขอถูกยกเลิก' : 'คำขอหมดอายุแล้ว'); return; }
    bad(r.err || `รหัสไม่ถูกต้อง เหลืออีก ${r.left} ครั้ง`); };
  box.querySelectorAll('[data-n]').forEach((b) => b.onclick = () => put(b.dataset.n));
  q('[data-later]').onclick = () => { clearInterval(tk); shut(); };
  q('[data-no]').onclick = async (b) => { if (!b.target.dataset.y) { b.target.dataset.y = 1; b.target.textContent = 'กดอีกครั้งเพื่อยืนยัน'; return; } clearInterval(tk); await K.sb.rpc('export_reject', { p_id: req.id }).then(() => {}, () => {}); shut(); K.toast('ปฏิเสธคำขอแล้ว เครื่องที่ขอถูกให้ออกจากระบบ'); };
  show();
}

// ---------- กล่องกลางจอ (PC) ----------
function modal(html) { const w = el(`<div class="exg"><div class="exgb" role="dialog" aria-modal="true" tabindex="-1"></div></div>`); w.firstChild.innerHTML = html; document.body.append(w); document.body.style.overflow = 'hidden'; w.firstChild.focus({ preventScroll: true }); return w.firstChild; }
function close(box) { const w = box.closest('.exg') || box.parentElement; if (w && w.classList.contains('exg')) { w.remove(); if (!document.querySelector('.exg,#pinw')) document.body.style.overflow = ''; } }

// ---------- การ์ดแจ้งเตือนในหน้าความปลอดภัย ----------
async function state() { if (!pushOK()) return { ok: false }; const r = await register(); const s = r && await r.pushManager.getSubscription(); let list = []; try { list = K.ok(await K.sb.rpc('push_list')); } catch (e) { /* ข้าม */ } return { ok: true, perm: Notification.permission, here: !!s, list }; }
async function card(root) {
  const S = await state();
  if (!S.ok) { root.innerHTML = '<div class="mute">เบราว์เซอร์นี้ไม่รองรับการแจ้งเตือนแบบเด้ง · ยังใช้ Export ด้วยรหัส Authenticator ได้</div>'; return; }
  const dvc = (x) => `<div class="al"><span><b>${K.esc((K.uaT ? K.uaT(x.ua) : x.ua) || 'อุปกรณ์')}</b>${x.me ? ' <span class="pill">เครื่องนี้</span>' : ''}${x.off ? ' <span class="pill warn">ออกจากระบบแล้ว</span>' : ''}<span class="sub">เพิ่มเมื่อ ${K.dtm(x.at)}</span></span><button class="b s" data-off="${x.id}">ลบ</button></div>`;
  root.innerHTML = `<div class="mute">กด Export ตัวเลขเต็มบน PC แล้วจะเด้งคำขอให้ใส่รหัส 2 หลักบนมือถือที่เปิดไว้ · ปิดแอปอยู่ก็เด้ง (ต้องเพิ่มลงหน้าโฮมและอนุญาตแจ้งเตือน)</div>
  ${S.here ? '<div class="al"><span class="pill">เครื่องนี้เปิดแจ้งเตือนแล้ว</span></div>' : S.perm === 'denied' ? '<div class="mute bad">เครื่องนี้ถูกปิดสิทธิ์แจ้งเตือนไว้ เปิดใหม่ได้ในตั้งค่าของเบราว์เซอร์</div>' : ''}
  <div class="row">${S.here ? '<button class="b" id="exg-test">ทดสอบแจ้งเตือน</button><button class="b s" id="exg-off">ปิดบนเครื่องนี้</button>' : '<button class="b go" id="exg-on">เปิดแจ้งเตือนบนเครื่องนี้</button>'}</div>
  ${S.list && S.list.length ? '<div class="mute" style="margin-top:12px">เครื่องที่รับแจ้งเตือน</div>' + S.list.map(dvc).join('') : ''}`;
  const re = () => card(root);
  if (root.querySelector('#exg-on')) root.querySelector('#exg-on').onclick = (e) => K.act(e.target, async () => { await subscribe(); }, 'เปิดแจ้งเตือนแล้ว').then(re);
  if (root.querySelector('#exg-off')) root.querySelector('#exg-off').onclick = (e) => K.act(e.target, async () => { await unsubscribe(); }, 'ปิดแล้ว').then(re);
  if (root.querySelector('#exg-test')) root.querySelector('#exg-test').onclick = (e) => K.act(e.target, async () => { const r = await invoke({ k: 'test' }); if (!r.sent) throw new Error('ส่งไม่สำเร็จ ลองปิดแล้วเปิดใหม่'); }, 'ส่งแล้ว ดูที่แจ้งเตือน');
  root.querySelectorAll('[data-off]').forEach((b) => b.onclick = (e) => K.act(e.target, async () => { K.ok(await K.sb.rpc('push_off', { p_id: b.dataset.off })); }, 'ลบแล้ว').then(re));
}

function watch() {
  if (navigator.serviceWorker) navigator.serviceWorker.addEventListener('message', (ev) => { if (ev.data && ev.data.sw === 'push' && ev.data.data && ev.data.data.k === 'req') pollPending(true); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) pollPending(); });
  setInterval(() => pollPending(), 25000);
  if (/[?&]approve=1/.test(location.search)) { history.replaceState(null, '', location.pathname); setTimeout(() => pollPending(true), 400); }
  register();   // ลงทะเบียน SW ไว้ก่อน เพื่อให้ notificationclick ทำงาน (ยังไม่ขอสิทธิ์จนกว่าจะกดเปิด)
  pollPending();
}

window.ExportGate = { init: (k) => { K = k; }, run, watch, card };
})();
