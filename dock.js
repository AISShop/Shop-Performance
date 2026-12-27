// แถบเมนูด้านล่างสำหรับมือถือและแท็บเล็ต (iPhone iPad Android) : สร้างจากเมนูหลักที่มีอยู่ สิทธิ์จึงตรงกันเสมอ · PC ใช้เมนูด้านบนเหมือนเดิม
// 2 แบบ Admin เลือกได้ : WHITE = แถบขาวเต็มกว้าง (เริ่มต้น), DARK = แถบเข้มลอย
(function () {
'use strict';
const L = [['WHITE', 'แถบขาวเต็มกว้าง', 'ชัด อ่านง่าย ไม่บังตัวเลข'], ['DARK', 'แถบเข้มลอย', 'สีเดียวกับหัวระบบ']], H = document.documentElement, mq = matchMedia('(max-width:800px),(pointer:coarse)'), MAIN = ['home', 'dash', 'person', 'report'];
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], svg = (p) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`;
const MORE = svg('<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>'), PN = svg('<rect x="5" y="3" width="14" height="18" rx="3"/><path d="M9 8h.01M12 8h.01M15 8h.01M9 12h.01M12 12h.01M15 12h.01M12 16h.01"/>'), RE = svg('<path d="M20 11a8 8 0 10-2.3 6.3M20 4v7h-7"/>');
const fit = () => H.classList.toggle('dock', mq.matches); fit(); mq.addEventListener('change', () => { fit(); sheet(false); });
const set = (k) => { H.dataset.dock = L.some((x) => x[0] === k) ? k : 'WHITE'; };
// อ่านเมนูจาก nav : ชื่อ ไอคอน และตัวเลขเตือน
const read = (b) => { const i = $('.bdg', b), n = i && !i.hidden ? i.textContent.trim() : ''; return { b, k: b.dataset.go || b.dataset.acc, ic: ($('.ic', b) || {}).outerHTML || '', t: [...b.childNodes].filter((x) => x.nodeType === 3 || x.className === 'pcx').map((x) => x.textContent).join('').trim(), n, on: b.getAttribute('aria-current') === 'page' }; };
const art = (k, i) => (window.Shell && window.Shell.on && window.AppArt.get(k)) || i;
const items = () => $$('nav [data-go]').map(read), em = (n) => n ? `<em>${n}</em>` : '';
let last = null;
function sheet(on) {
  const s = $('#dks'), m = $('#dk [data-dk=more]'); if (!s || !m) return; if (on) fill(); const was = s.classList.contains('on'); s.classList.toggle('on', on); m.setAttribute('aria-expanded', on); if (was !== on) document.body.style.overflow = on ? 'hidden' : '';
  if (on) { last = document.activeElement; const f = $('button', s); if (f) f.focus({ preventScroll: true }); } else if (was && last) last.focus({ preventScroll: true });
}
const run = (b) => { sheet(false); b.click(); };
function fill() {
  const R = items().filter((x) => !MAIN.includes(x.k)), A = $$('nav [data-acc]').map(read);
  $('#dkg').innerHTML = `<h2>เมนูทั้งหมด</h2><div class="dkg">${R.map((x) => `<button data-i="${x.k}"${x.on ? ' aria-current="page"' : ''}>${art(x.k, x.ic)}<span>${x.t.replace('/', ' / ')}</span>${em(x.n)}</button>`).join('')}${window.Pin.can ? `<button data-pin>${art('pin', PN)}<span>${window.Pin.on() ? 'เปลี่ยน PIN' : 'ตั้ง PIN'}</span></button>` : ''}</div><div class="dkf"><button data-re>${art('re', RE)}รีเฟรช</button>${A.map((x) => `<button data-i="${x.k}">${art(x.k, x.ic)}${x.t}</button>`).join('')}</div>`;
  $$('[data-i]', $('#dkg')).forEach((e) => { const x = R.concat(A).find((y) => y.k === e.dataset.i); e.onclick = () => run(x.b); }); $('[data-re]', $('#dkg')).onclick = () => { window.Pin.hand(); location.reload(); }; const p = $('[data-pin]', $('#dkg')); if (p) p.onclick = () => { sheet(false); window.Pin.menu(); };
}
function badge() { const m = $('#dk [data-dk=more]'); if (!m) return; const n = items().filter((x) => !MAIN.includes(x.k)).reduce((a, x) => a + (parseInt(x.n, 10) || 0), 0), o = $('em', m); if (o) o.remove(); if (n) m.insertAdjacentHTML('beforeend', em(n > 99 ? '99+' : n)); if ($('#dks.on')) fill(); }
let ob;
function draw() {
  const N = $('nav'); if (!N) return; const I = items(), M = I.filter((x) => MAIN.includes(x.k)), any = M.some((x) => x.on);
  N.insertAdjacentHTML('afterend', `<div id="dks"><div id="dkb"></div><div class="dkp" role="dialog" aria-modal="true" aria-label="เมนูทั้งหมด"><i></i><div id="dkg"></div></div></div><div id="dk" role="navigation" aria-label="เมนูด้านล่าง">${M.map((x) => `<button data-dk="${x.k}"${x.on ? ' aria-current="page"' : ''}><span>${x.ic}</span>${x.t}</button>`).join('')}<button data-dk="more" aria-expanded="false" aria-haspopup="dialog"${any ? '' : ' aria-current="page"'}><span>${MORE}</span>เมนู</button></div>`);
  $$('#dk [data-dk]').forEach((e) => e.onclick = () => { if (e.dataset.dk === 'more') return sheet(!$('#dks').classList.contains('on')); const x = M.find((y) => y.k === e.dataset.dk); run(x.b); scrollTo(0, 0); });
  $('#dkb').onclick = () => sheet(false); badge(); if (ob) ob.disconnect(); ob = new MutationObserver(badge); $$('.bdg', N).forEach((x) => ob.observe(x, { attributes: true, childList: true, characterData: true, subtree: true }));
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#dks.on')) sheet(false); });
set('WHITE'); window.Dock = { list: L, set, draw };
})();
