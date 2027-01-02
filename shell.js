// หน้าตาแบบแอปสำหรับมือถือ / แท็บเล็ต (iPhone iPad Android) : จัดหน้าที่มีอยู่ใหม่เท่านั้น ตัวเลข สิทธิ์ และปุ่มเดิมยังทำงานอยู่ข้างหลัง
// PC ไม่เข้าเงื่อนไขนี้เลย (ดูจากชนิดเครื่อง ไม่ใช่ความกว้างจอ)
(function () {
'use strict';
const UA = navigator.userAgent, on = /Android|iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
window.Shell = { on }; if (!on) return;
// ไฟล์พร้อมแล้ว : iPhone ให้เปิดแผ่นแชร์ได้เฉพาะตอนกดปุ่ม
window.Shell.file = (name, go, open1) => { const b = el(`<button type="button" class="axb1">${Art.get('files')}<span>บันทึก / ส่งต่อ<small>${esc(name)}</small></span>${NX}</button>`); b.onclick = () => go().then(close, (e) => { if (e.name === 'AbortError') return; $('small', b).textContent = 'เปิดแผ่นแชร์ไม่สำเร็จ ลองกดอีกครั้ง'; }); const f = open1 ? el(`<button type="button" class="axb1">${Art.get('xls')}<span>เปิดใน Excel<small>ไม่ต้องบันทึก</small></span>${NX}</button>`) : null; if (f) f.onclick = async () => { if (f.disabled) return; f.disabled = true; try { await open1((t) => { $('small', f).textContent = t || 'ไม่ต้องบันทึก'; }); } finally { f.disabled = false; } }; sheet('ไฟล์พร้อมแล้ว', f ? [f, b] : [b]); H.classList.add('axfile'); };
const H = document.documentElement, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], Art = window.AppArt; H.classList.add('mob');
const svg = (p) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const DN = svg('<path d="M6 9l6 6 6-6"/>'), NX = svg('<path d="M9 5l7 7-7 7"/>'), BK = svg('<path d="M15 5l-7 7 7 7"/>'), OK = svg('<path d="M5 13l4 4L19 7"/>'), SH = svg('<path d="M12 15V4M8 7.500L12 4l4 3.500M5 12v7h14v-7"/>'), SR = svg('<circle cx="11" cy="11" r="6.500"/><path d="M16 16l4 4"/>'), RE = svg('<path d="M20 11a8 8 0 10-2.300 6.300M20 4v7h-7"/>');
// "สะสม 1 ธ.ค. 2026 ถึง 24 ธ.ค. 2026" -> "1–24 ธ.ค. 2026"
const shortD = (t) => t.replace(/^สะสม (\d+) (\S+ \d{4}) ถึง (\d+) (\S+ \d{4})/, (z, a, b, c, d) => b === d ? (a === c ? `${a} ${b}` : `${a}–${c} ${b}`) : `${a} ${b} – ${c} ${d}`).replace(/^ข้อมูลขายถึง/, 'ข้อมูลถึง');
const txt = (e) => e ? e.textContent.replace(/\s+/g, ' ').trim() : '', aNo = (t) => (/^Area (\S+)/.exec(t) || [])[1];

// ---------- แผ่นเลือกจากด้านล่าง ----------
document.body.insertAdjacentHTML('beforeend', `<div id="axr">${RE}</div><div id="axs"><u></u><div role="dialog" aria-modal="true"><s></s><h2></h2><section></section></div></div>`);
const S = $('#axs'), P = $('div', S), B = $('section', S), open = () => S.classList.contains('on'), close = () => { if (!open()) return; S.classList.remove('on'); H.classList.remove('axfile'); document.body.style.overflow = ''; if (S.parentNode !== document.body) document.body.append(S); }; $('u', S).onclick = close;
// หน้าต่าง <dialog> อยู่ชั้นบนสุดของเบราว์เซอร์เสมอ แผ่นเลือกต้องเข้าไปอยู่ข้างใน ไม่งั้นจะโดนบังและกดไม่ได้
document.addEventListener('close', (e) => { if (e.target.contains(S)) close(); }, true);
function sheet(t, n) { $('h2', S).textContent = t; P.setAttribute('aria-label', t); B.replaceChildren(...n); P.scrollTop = 0; const D = [...document.querySelectorAll('dialog[open]')].pop(); if (D && !D.contains(S)) { D.append(S); S.getBoundingClientRect(); } S.classList.add('on'); document.body.style.overflow = 'hidden'; }
// L = [{ t ข้อความ, i ไอคอน, on, off }] ยาวเกิน 12 รายการมีช่องค้นหา
function list(t, L, pick) {
  const u = el('<ul></ul>'), F = L.length > 12 ? el(`<label class="axq">${SR}<input type="search" placeholder="ค้นหา" aria-label="ค้นหา"></label>`) : null;
  L.forEach((x, i) => { const b = el(`<li><button type="button" role="radio" aria-checked="${!!x.on}">${x.i || ''}<span></span>${x.on ? OK : ''}</button></li>`), q = b.firstChild; $('span', q).textContent = x.t; q.disabled = !!x.off; q.onclick = () => { close(); if (!x.on) pick(i); }; u.append(b); });
  if (F) $('input', F).oninput = (e) => { const q = e.target.value.trim().toLowerCase(); $$('li', u).forEach((x) => x.hidden = !x.textContent.toLowerCase().includes(q)); };
  sheet(t, F ? [F, u] : [u]); const c = $('[aria-checked=true]', u); if (c && L.length > 8) c.scrollIntoView({ block: 'center' });
}
let sy = 0; P.addEventListener('touchstart', (e) => { sy = P.scrollTop > 0 ? 0 : e.touches[0].clientY; }, { passive: true });
P.addEventListener('touchmove', (e) => { if (!sy) return; const d = e.touches[0].clientY - sy; P.style.transform = d > 0 && P.scrollTop <= 0 ? `translateY(${d}px)` : ''; P.style.transition = 'none'; }, { passive: true });
P.addEventListener('touchend', (e) => { const d = e.changedTouches[0].clientY - sy, z = P.style.transform; P.style.transform = P.style.transition = ''; if (sy && z && d > 90) close(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });

// ---------- ไอคอนตามข้อความ ----------
const RX = [[/Trade-in/i, 'TRADEIN'], [/Care Plus/i, 'CARE'], [/Tablet/i, 'TABLET'], [/Finance/i, 'FINANCE'], [/Smart Watch/i, 'WATCH'], [/Quick Pay/i, 'QUICKPAY'], [/Link Up/i, 'LINKUP'], [/Accessory/i, 'ACC']];
const pArt = (t) => { const z = RX.find((x) => x[0].test(t)); return z ? Art.get(z[1]) : ''; };
const HX = [[/ไฟล์ Daily|รอคุณ|^To Do$|ยังไม่ครบ/, 'warn'], [/Hot Model/, 'hot'], [/ต้องช่วย|ท้ายสุด|^Support$|^Bottom$/, 'help'], [/อันดับ|^Top$|Rank/, 'rank'], [/ประวัติ|เมื่อไม่ได้ใช้/, 'time'], [/ยืนยันสองชั้น/, 'pw'], [/ออกจากทุก/, 'out'], [/ลายน้ำ/, 'drop'], [/ภาพเติม/, 'img'], [/หน้า Login/, 'login'], [/แถบเมนู/, 'app'], [/ไอคอนแอป/, 'app'], [/อุปกรณ์/, 'dev'], [/ทดสอบ/, 'test'], [/ด้วยไฟล์|Template|Upload/i, 'up'], [/Export|ดาวน์โหลด|Download/i, 'xls'], [/เพิ่มผู้ใช้/, 'user'], [/กลุ่ม/, 'teams'], [/เพิ่ม/, 'add'], [/อาจต้องเพิ่ม|รุ่น/, 'series'], [/Staff Type/, 'tag'], [/No Transaction|ไม่มีรายการ/, 'none'], [/สาขา/, 'branch'], [/พนักงาน/, 'staff'], [/พื้นที่ฐานข้อมูล|Back ?up/i, 'load']];
const hArt = (t) => { const a = aNo(t); if (a) return Art.area(a); const z = HX.find((x) => x[0].test(t)); return z ? Art.get(z[1]) : pArt(t); };
const BI = [[/Capture/, '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'], [/Export|ดาวน์โหลด|Template/i, '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'], [/อัปโหลด|โหลดไฟล์/, '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'], [/คำนวณใหม่|รีเฟรช/, '<path d="M20 11a8 8 0 10-2.300 6.300M20 4v7h-7"/>'], [/^บันทึก/, '<path d="M5 13l4 4L19 7"/>'], [/^เพิ่ม|^สร้าง/, '<path d="M12 5v14M5 12h14"/>'], [/^ลบ/, '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'], [/^ส่ง|ทดสอบส่ง/, '<path d="M21 4L3 11l7 3 3 7zM10 14l5-5"/>'], [/ออก/, '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>'], [/ยืนยันสองชั้น/, '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4"/>']];
const TI = [[/^By Area|^Rank Area/, 'area'], [/^By Location/, 'branch'], [/^By Staff/, 'staff'], [/^By Brand/, 'tag'], [/^Rank/, 'rank'], [/^Upload/, 'up'], [/^Download/, 'down'], [/^เช็คไฟล์/, 'ok'], [/^รายชื่อ/, 'staff'], [/^ตรวจสอบ/, 'warn'], [/^No Trans/, 'none'], [/^อันดับสูงสุด|^Top$/, 'rank'], [/^ต้องช่วย|^อันดับท้าย|^Support$|^Bottom$/, 'help'], [/^สาขา$/, 'branch'], [/^พนักงาน$/, 'staff']];
const opI = (t, s) => { const a = aNo(s); if (a) return Art.area(a); if (/^ทุก Area|^ทั่วประเทศ/.test(s)) return Art.area(''); const q = pArt(s); if (q && /Product|เรื่อง/.test(t)) return q; if (/^\d{4} |^Area \S+ · \d{4}/.test(s) || /Location|สาขา/.test(t)) return Art.get('branch'); if (/^[ก-ฮ]\.[ก-ฮ]\. \d{4}$|^มิ\.ย\.|^เม\.ย\.|^มี\.ค\.|ทุกเดือน/.test(s)) return Art.get('cal'); if (/พนักงาน/.test(t) || /^พนักงาน$/.test(s)) return Art.get('person'); if (/^iPhone|^รวม$/.test(s)) return Art.get('series'); return ''; };

// ---------- ตัวเลือกเดิม -> ปุ่มที่เปิดแผ่นเลือก ----------
const btn = (t) => { const b = el(`<button type="button" class="axs" aria-haspopup="dialog"><span></span>${DN}</button>`); b.t = t; return b; }, say = (b, s) => { const e = $('span', b); if (e.textContent !== s) e.textContent = s; };
const pickSel = (s, t) => { const b = document.createElement('div'); list(t, [...s.options].filter((o) => !o.hidden).map((o) => ({ t: o.text, on: o.selected, off: o.disabled, i: opI(t, o.text), o })), (i) => { s.value = [...s.options].filter((o) => !o.hidden)[i].value; s.dispatchEvent(new Event('change', { bubbles: true })); }); return b; };
function sel(s, t) {
  if (!s.ax) { s.ax = btn(t); s.classList.add('axh'); s.tabIndex = -1; s.setAttribute('aria-hidden', 'true'); s.after(s.ax); s.ax.setAttribute('aria-label', t); s.ax.onclick = (e) => { e.preventDefault(); e.stopPropagation(); pickSel(s, t); }; }
  const o = s.selectedOptions[0]; say(s.ax, o ? o.text : ''); s.ax.disabled = s.disabled; s.ax.classList.toggle('set', !!s.value); s.ax.hidden = s.hidden; return s.ax;
}
const press = (g) => $('[aria-pressed=true]', g);
function grp(g, t, at) { if (!g.ax) { g.ax = btn(t); g.classList.add('axx'); at.append(g.ax); g.ax.onclick = () => { const L = $$('button', g); list(t, L.map((b) => ({ t: txt(b), on: b === press(g), i: opI(t, txt(b)) })), (i) => L[i].click()); }; } const c = press(g); say(g.ax, c ? txt(c) : t); }
const busyT = () => { const m = $('#m'); if (m) { m.classList.add('axw'); setTimeout(() => m.classList.remove('axw'), 6000); } };

// เดือน + พื้นที่ + สาขา ในแผ่นเดียว
const areaL = (m) => { const h = $('#ha', m); if (h) return [...h.options].map((o) => ({ v: o.value, t: o.text, on: o.selected, go: () => { h.value = o.value; h.dispatchEvent(new Event('change')); } })); return $$('.tabs[aria-label=Area] [data-ar]', m).map((b) => ({ v: b.dataset.ar, t: txt(b), on: b.getAttribute('aria-pressed') === 'true', go: () => b.click() })); };
function where(m) {
  const mo = $('#mo', m), A = pg === 'person' ? [] : areaL(m), lc = $('#lc', m), n = [];
  if (mo && mo.options.length) { const d = el('<div class="axm"></div>'), O = [...mo.options]; O.slice(0, 6).forEach((o) => { const b = el(`<button type="button" aria-pressed="${o.selected}">${Art.get('cal')}<span>${esc(o.text)}</span></button>`); b.onclick = () => { close(); if (!o.selected) { busyT(); mo.value = o.value; mo.dispatchEvent(new Event('change')); } }; d.append(b); }); if (O.length > 6) { const b = el(`<button type="button">${Art.get('cal')}<span>เดือนอื่น</span></button>`); b.onclick = () => pickSel(mo, 'เลือกเดือน'); d.append(b); } n.push(d); }
  if (A.length > 1) { const d = el('<div class="axa"></div>'); A.forEach((x) => { const b = el(`<button type="button" aria-pressed="${x.on}"${x.v ? '' : ' class="x"'}>${Art.area(x.v)}<span>${esc(x.v ? x.t : 'ทุก Area')}</span></button>`); b.onclick = () => { close(); if (!x.on) { busyT(); x.go(); } }; d.append(b); }); n.push(d); }
  if (lc && lc.options.length > 2 && !lc.closest('[hidden]')) { const b = el(`<button type="button" class="axb1">${Art.get('branch')}<span>สาขา<small>${esc(lc.selectedOptions[0].text)}</small></span>${NX}</button>`); b.onclick = () => pickSel(lc, 'เลือก Location'); n.push(b); }
  sheet(A.length > 1 ? 'เลือกเดือนและพื้นที่' : 'เลือกเดือน', n);
}
const pillT = (m) => { const lc = $('#lc', m), A = areaL(m), a = A.find((x) => x.on), mo = $('#mo', m); if (['home', 'dash', 'report'].includes(pg)) { if (lc && lc.value && !lc.closest('[hidden]')) return lc.selectedOptions[0].text.replace(/^\d+ /, ''); if (A.length > 1 && a) return a.t; } return mo && mo.selectedOptions[0] ? mo.selectedOptions[0].text : ''; };

// ---------- หัวหน้า ----------
let pg = '', key = '', how = '', drill = false, hold = 0;
const TT = { home: 'home', dash: 'dash', person: 'person', report: 'report', load: 'load', branch: 'branch', product: 'product', staff: 'staff', target: 'target', teams: 'teams', user: 'user', sec: 'sec' };
const acts = (m) => [['#cp', 'Capture เป็นรูป', 'cam'], ['#ex', 0, 'xls'], ['#xa', 0, 'xls']].map(([q, t, i]) => { const b = $(q, m); return b && { b, t: t || txt(b), i: Art.get(i) }; }).filter(Boolean);
function top(m, h, o) {
  const t = (o.t || txt($('h1', h))).replace(/^Report \(.*\)$/, 'Report').replace(/^Upload\/Download file$/, 'Upload / Download'), sub = shortD(o.sub != null ? o.sub : $$('.mute', h).map(txt).filter(Boolean).join(' · ')), pl = pillT(m), can = $('#mo', m) || (pg === 'report' && areaL(m).length > 1), A = o.act ? acts(m) : [], ey = $('#eye', m);
  let a = $('.ahd', m); const sig = [t, sub, pl, A.length, o.back ? 1 : 0, o.art, ey ? ey.dataset.on : ''].join('|'); if (a && a.sig === sig) return a; const n = el(`<div class="ahd"><div class="ahr">${o.back ? `<button type="button" class="axb" aria-label="ย้อนกลับ">${BK}</button>` : ''}${o.art || ''}<div class="aht"><b>${esc(t)}</b>${sub ? `<span>${esc(sub)}</span>` : ''}</div>${ey ? `<button type="button" class="axi axey" data-eye aria-pressed="${ey.dataset.on === '1'}" aria-label="${esc(txt($('span', ey)))}">${$('svg', ey).outerHTML}${ey.dataset.on === '1' ? `<i data-eyl>${esc(txt($('i', ey)))}</i>` : ''}</button>` : ''}${A.length ? `<button type="button" class="axi axsh" aria-label="Capture และ Export">${SH}</button>` : ''}${can && pl ? `<button type="button" class="axp" aria-haspopup="dialog"><span>${esc(pl)}</span>${DN}</button>` : ''}</div></div>`); n.sig = sig;
  if (a) { const x = [...a.children].slice(1); n.append(...x); a.replaceWith(n); } else m.prepend(n);
  if ($('.axb', n)) $('.axb', n).onclick = goBack; if ($('.axp', n)) $('.axp', n).onclick = () => where(m); if ($('.axsh', n)) $('.axsh', n).onclick = () => { const L = acts(m); list('บันทึกหรือส่งต่อ', L.map((x) => ({ t: x.t, i: x.i, off: x.b.disabled })), (i) => L[i].b.click()); };
  h.classList.add('axx'); const c = $('.axc'); if (c) { $('b', c).textContent = t; $('.axb', c).hidden = !o.back; } return n;
}
document.body.insertAdjacentHTML('beforeend', `<div class="axst" aria-hidden="true"></div><div class="axc"><button type="button" class="axb" aria-label="ย้อนกลับ">${BK}</button><b></b></div>`); $('.axc .axb').onclick = () => goBack(); $('.axc b').onclick = () => scrollTo({ top: 0, behavior: 'smooth' });

// ---------- แต่ละหน้า ----------
const hr = () => { const n = new Date().getHours(); return n < 5 ? 'สวัสดี' : n < 12 ? 'สวัสดีตอนเช้า' : n < 13 ? 'สวัสดีตอนเที่ยง' : n < 17 ? 'สวัสดีตอนบ่าย' : 'สวัสดีตอนค่ำ'; };
function home(m, h) {
  const g = $('.hgs', m), M = $$('.mute', h).map(txt), t = txt($('h1', h)).replace(/^ภาพรวม · /, ''), a = top(m, h, { t: hr(), sub: M[0], act: 1 }); if (!g || g.ax) return; g.ax = 1; g.classList.add('axx'); $$(':scope > .mute', m).forEach((x) => x.classList.add('axx'));
  const X = $$('.card[data-k]', g).map((c) => { const q = $('.pill', c), k = !q || /mute|foc/.test(q.className) ? 'mute' : /warn/.test(q.className) ? 'warn' : /bad/.test(q.className) ? 'bad' : 'ok', w = $$('.st > span', c).map((s) => [txt(s.firstElementChild), txt($('b', s))]); return { c, k, id: c.dataset.k, n: txt($('.name', c)), v: txt($('.dv', c)), u: txt($('.ds', c)), lack: (w.find((x) => x[0] === 'Gap') || [])[1] || '', pt: txt(q), gp: c.closest('.hgp') }; });
  const T = X.filter((x) => x.k !== 'mute'), ok = T.filter((x) => x.k === 'ok').length, U = T.filter((x) => x.k !== 'ok').sort((x, y) => (x.k === 'bad' ? 0 : 1) - (y.k === 'bad' ? 0 : 1)), go = (e, x) => { e.onclick = () => { drill = true; x.c.click(); }; return e; };
  a.append(el(`<div class="hro"><div><small>${esc(t)}</small>${T.length ? `<b>${ok} / ${T.length}</b><small>On Target</small>` : '<b>ภาพรวม</b><small>No Target</small>'}</div>${U.length ? `<p><small>Priority</small><strong>${esc(U[0].n)}</strong><small>${esc(U[0].lack ? 'Gap ' + U[0].lack : U[0].pt)}</small></p>` : ''}</div>`));
  if (T.length) a.append(el(`<div class="hsg">${T.map((x) => `<i class="${x.k}"></i>`).join('')}</div>`));
  // หนึ่งกล่องต่อกลุ่มวิธีวัด (%ATR / ยอดขาย / ไม่มีเป้า) : กลุ่มแรกเต็มกว้าง ที่เหลือวางคู่กัน
  const box = el('<div class="hgx"></div>'), GS = $$('.hgp', g); GS.forEach((s, i) => { const Y = X.filter((x) => x.gp === s), Q = Y.filter((x) => x.k !== 'mute'), half = i > 0 && GS.length === 3 && Y.length < 3, b = el(`<section class="card hbx${half ? ' hf2' : ''}">${GS.length > 1 ? `<h2 class="hbt">${esc(half ? txt($('h2', s)).replace(/^.*\((.+)\)$/, '$1') : txt($('h2', s)))}<small>${Q.length ? `${Q.filter((x) => x.k === 'ok').length} / ${Q.length}` : ''}</small></h2>` : ''}<div class="hig"></div></section>`), w = $('.hig', b);
    Y.forEach((x) => w.append(go(el(`<button type="button"><u class="${x.k}">${Art.prod(x.id)}</u><span>${esc(x.n)}</span><b class="${x.k}">${esc(x.v)}</b><small>${esc(x.u)}</small></button>`), x))); const n = Y.length;
    if (Y.some((x) => x.id === 'SAVE') && (n % 4 || n % 8)) w.append(el(`<div class="hsv${n % 4 ? '' : ' n4'}" aria-hidden="true" style="--r4:${4 - n % 4};--r8:${8 - n % 8}">${window.SaveTeam.art('sim')}</div>`)); box.append(b); });
  a.after(box); let e = box;
  if (U.length) { const s = el(`<section class="card axl hur"><h2 class="axv">${Art.get('help')}Priority</h2></section>`); U.forEach((x) => s.append(go(el(`<button type="button" class="axn">${Art.prod(x.id)}<span><b>${esc(x.n)}</b><small>${esc(x.lack ? 'Gap ' + x.lack : x.pt)}</small></span><em class="${x.k}">${esc(x.v)}</em>${NX}</button>`), x))); e.after(s); e = s; }
  if (M[1]) e.after(el(`<p class="mute axf0">${esc(M.slice(1).join(' · '))}</p>`));
}
let lastS = null, glT = 0;
// เลื่อนแถบ Product ให้ตัวที่เลือกอยู่กลางจอ : เลื่อนเองทีละเฟรม เพราะ iPhone ทิ้งการเลื่อนแบบนุ่มเมื่อหน้าถูกวาดใหม่ระหว่างทาง
function glide(s, c) {
  const id = ++glT; let from = lastS, t0 = 0, wait = 40, held = false;
  const end = () => { const a = s.getBoundingClientRect(), b = c.getBoundingClientRect(); return Math.max(0, Math.min(s.scrollWidth - s.clientWidth, s.scrollLeft + b.left - a.left - (a.width - b.width) / 2)); };
  const put = (x) => { lastS = x; s.scrollLeft = x; };
  s.addEventListener('touchstart', () => { held = true; }, { passive: true }); s.addEventListener('scroll', () => { if (held) lastS = s.scrollLeft; }, { passive: true });
  const step = (now) => {
    if (id !== glT || held) return; if (!s.isConnected || !s.clientWidth) { if (wait--) requestAnimationFrame(step); return; }
    if (!t0) { t0 = now; if (from == null) from = end(); }
    const k = Math.min(1, (now - t0) / 240); put(from + (end() - from) * (1 - (1 - k) ** 3)); if (k < 1) return requestAnimationFrame(step);
    setTimeout(() => { if (id === glT && !held && s.isConnected) put(end()); }, 350);   // ฟอนต์หรือไอคอนเพิ่งโหลดเสร็จ ตำแหน่งอาจขยับ
  };
  if (from != null) s.scrollLeft = from; requestAnimationFrame(step);
}
function strip(m, a, g, wh) {
  g.classList.add('axx'); let s = $('.stp', a); const L = $$('button', g); if (!s) { s = el('<div class="stp"></div>'); L.forEach((b, i) => { const n = el(`<button type="button">${wh(b)}<span>${esc(txt(b))}</span></button>`); n.onclick = () => turn(i); s.append(n); }); a.append(s); }
  const i = L.indexOf(press(g)); if (s.i === i) return i; s.i = i; [...s.children].forEach((x, j) => x.setAttribute('aria-pressed', j === i)); const c = s.children[i]; if (c) { glide(s, c); } return i;
}
// ไป Product ข้างเคียง : แผ่นรอของ Product ถัดไปเลื่อนตามนิ้วคู่กับหน้าปัจจุบัน แล้วเปลี่ยนเป็นข้อมูลจริงเมื่อพร้อม (ปกติโหลดรอไว้แล้ว)
let PG = null, gh = null, turning = false, ghT; const idx = () => PG ? $$('button', PG).indexOf(press(PG)) : -1, bodyOf = () => $('#m > .axbd');
function ghost(i) {
  const m = $('#m'), a = $('.ahd', m), b = $$('button', PG)[i]; if (!b) return null; if (gh && gh.i === i) return gh; dropG();
  gh = el(`<div class="axgh"><div class="card total"><div class="name">${Art.prod(b.dataset.p)}<span>${esc(txt(b))}</span></div></div><div class="axsk"><i style="height:210px"></i></div></div>`); gh.i = i; gh.style.top = Math.max(a.offsetHeight + 2, scrollY + 66) + 'px'; m.append(gh); return gh;
}
const dropG = () => { clearTimeout(ghT); if (gh) gh.remove(); gh = null; }, slide = (e, x, t) => { if (!e) return; e.style.transition = t ? `transform ${t}ms cubic-bezier(.2,.75,.25,1)` : 'none'; e.style.transform = x ? `translate3d(${x}px,0,0)` : ''; };
function turn(i) {
  const L = PG ? $$('button', PG) : [], c = idx(), m = $('#m'); if (turning || !L[i] || i === c) return; turning = true; const W = innerWidth, d = i > c ? 1 : -1, g = ghost(i), b = bodyOf(); if (!g.style.transform) { slide(g, d * W); void g.offsetWidth; }
  slide(b, -d * W, 220); g.style.transition = 'transform 220ms cubic-bezier(.2,.75,.25,1)'; g.style.transform = 'translate3d(0,0,0)'; const s = $('.stp', m); if (s) [...s.children].forEach((x, j) => x.setAttribute('aria-pressed', j === i)); how = 'none';
  setTimeout(() => { turning = false; if (pg !== 'dash' || !L[i].isConnected) return dropG(); scrollTo(0, 0); if (g) g.style.top = $('.ahd', m).offsetHeight + 2 + 'px'; ghT = setTimeout(dropG, 15000); if (g) g.go = 1; L[i].click(); }, 225);
}
function dash(m, h) {
  const g = $('[data-p]', m), v = $('[data-g]', m), s = $('[data-s]', m), load = !$('.total,.rc,#rl,.card', m); PG = g ? g.parentNode : null;
  const a = top(m, h, { back: 1, act: 1, sub: txt($('.mute', h)) }); if (PG) strip(m, a, PG, (b) => Art.prod(b.dataset.p));
  $$('.tabs[aria-label=Area]', m).forEach((x) => x.classList.add('axx')); const lc = $('#lc', m); if (lc) lc.closest('.row').classList.add('axx');
  if (v && !v.parentNode.classList.contains('axg')) { const p = v.parentNode; p.classList.add('axg'); const c = press(p); if (c) requestAnimationFrame(() => p.scrollLeft = c.offsetLeft - p.clientWidth / 2 + c.offsetWidth / 2); } if (s) s.parentNode.classList.add('axg'); const t = $('.total > .row', m); if (t) t.classList.add('axx'); const re = $('.rc .re', m); if (re) re.classList.add('axx');
  if (load && !$('.axsk', m)) m.append(sk()); if (gh && gh.go) { if (load) { if (!gh.isConnected) m.append(gh); } else { dropG(); m.classList.add('ax-sw'); setTimeout(() => m.classList.remove('ax-sw'), 200); } } const tn = $('.total .name', m); if (tn && !$('.sic', tn)) { const n = aNo(txt(tn).replace(/^รวม /, '')); tn.prepend(el(n ? Art.area(n) : /^ผลงานของ/.test(txt(tn)) ? Art.get('person') : /ทั่วประเทศ| Area|พื้นที่/.test(txt(tn)) ? Art.area('') : Art.get('branch'))); }
  $$('.ah h2, .card[data-k] .name, details.loc .ln > b', m).forEach((x) => { if (x.ax) return; x.ax = 1; const n = aNo(txt(x)), i = n ? Art.area(n) : x.closest('details') ? Art.get('branch') : v && press(v.parentNode) && press(v.parentNode).dataset.g === 'BRANCH' ? Art.get('branch') : ''; if (i) { x.prepend(el(i)); x.classList.add('axv'); } });
  if (PG && !load && !$('.axnv', m)) { const L = $$('button', PG), i = idx(), f = (j, q) => L[j] ? `<button type="button" data-tn="${j}">${q ? '' : BK}${Art.prod(L[j].dataset.p)}<span>${esc(txt(L[j]))}</span>${q ? NX : ''}</button>` : '<i></i>', n = el(`<div class="axnv">${f(i - 1)}${f(i + 1, 1)}</div>`); $$('[data-tn]', n).forEach((b) => b.onclick = () => turn(+b.dataset.tn)); m.append(n); }
  let bd = bodyOf(); if (!bd) { bd = el('<div class="axbd"></div>'); m.append(bd); } [...m.children].forEach((x) => { if (x !== bd && !x.matches('.ahd,header,.axgh')) bd.append(x); }); if (gh && gh.go && load) bd.classList.add('axhd'); else bd.classList.remove('axhd');
}
function person(m, h) {
  const f = $('.ppf', m), q = $('#pq', m), pl = $('#pl', m), pu = $('#pu', m), T = $('.tabs[aria-label=Area]', m), a1 = T && press(T), A = a1 ? a1.dataset.ar : '', step = pu && pu.value ? 3 : pl && pl.value ? 2 : A || !T ? 1 : 0;
  const solo = pl && pl.options.length <= 2 && !T, a = top(m, h, { t: step === 3 || !step ? 'รายบุคคล' : step === 2 ? pl.selectedOptions[0].text.replace(/^\d+ /, '') : A ? txt(a1) : 'เลือกสาขา', sub: step === 0 ? 'เลือก Area หรือค้นหาชื่อได้เลย' : step === 1 && T ? 'เลือกสาขา' : txt($('.mute', h)), back: step > (T ? 0 : 1) && !(step === 2 && solo), act: 1, art: step === 2 ? Art.get('branch') : step === 1 && A ? Art.area(A) : '' }); void a;
  if (T) T.classList.add('axx'); if (f && !f.ax) { f.ax = 1; f.classList.add('axx'); const w = el(`<label class="axq">${SR}</label>`); w.append(q); f.before(w); if (step === 3) w.classList.add('axx'); }
  const hint = [...m.children].find((x) => x.classList.contains('card') && /^เลือก/.test(txt(x))); if (hint) hint.classList.add('axx');
  if (step === 0 && !$('.pga', m)) { const g = el('<div class="pga"></div>'); $$('[data-ar]', T).forEach((b) => { if (!b.dataset.ar) return; const n = el(`<button type="button">${Art.area(b.dataset.ar)}<b>${esc(txt(b))}</b>${b.dataset.n ? `<small>${b.dataset.n} สาขา</small>` : ''}</button>`); n.onclick = () => { how = 'ax-in'; b.click(); scrollTo(0, 0); }; g.append(n); }); m.append(g); }
  if (step === 1 && !$('.pgl', m)) { const g = el('<section class="card axl pgl"></section>'); [...pl.options].forEach((o) => { if (!o.value) return; const n = el(`<button type="button" class="axn">${Art.get('branch')}<span><b>${esc(o.text.replace(/^\d+ /, ''))}</b><small>${esc(o.value)}</small></span>${NX}</button>`); n.onclick = () => { how = 'ax-in'; pl.value = o.value; pl.dispatchEvent(new Event('change')); scrollTo(0, 0); }; g.append(n); }); m.append(g); }
  if (step === 2) { const c = $('.card .ppn', m); if (c && !c.ax) { c.ax = 1; c.closest('.card').classList.add('axl', 'pgn'); $$('[data-u]', c).forEach((b) => { b.classList.add('axn'); b.prepend(el(Art.get('person'))); b.append(el(NX)); b.addEventListener('click', () => { how = 'ax-in'; }, true); }); } }
  if (step === 3) { const c = $('.crumb', m); if (c) c.classList.add('axx'); const cp = $('.pph #cp', m); if (cp) cp.classList.add('axx'); $$('.grid .card .name', m).forEach((x) => { if (x.ax) return; x.ax = 1; x.classList.add('axv'); x.prepend(el(pArt(txt(x)) || Art.get('product'))); }); }
  if (!q || q.value.trim().length < 2) m.classList.remove('axsr'); const w = q && q.closest('.axq'), pr = $('#pr', m); if (w && pr && !q.ax) { q.ax = 1; q.addEventListener('input', () => { const s = q.value.trim().length > 1; m.classList.toggle('axsr', s); $$('#pr [data-f]').forEach((b) => { b.classList.add('axn'); b.prepend(el(Art.get('person'))); b.append(el(NX)); }); }); }
}
function report(m, h) {
  top(m, h, { act: 1 }); const T = $('.tabs[aria-label=Area]', m); if (T) T.classList.add('axx'); const c = $('#a1', m) && $('#a1', m).closest('.card'); if (c) { c.classList.add('axl', 'axr'); $$('.f', c).forEach((f) => { if (f.ax) return; f.ax = 1; const t = f.childNodes[0], n = t.textContent.trim(), i = { Product: '', กลุ่ม: 'series', แยกตาม: 'dash', ตั้งแต่: 'cal', ถึง: 'cal' }[n]; f.prepend(el(i ? Art.get(i) : pArt($('select', f) ? $('select', f).selectedOptions[0].text : '') || Art.get('product'))); }); }
  const x = $('#ex', m); if (x) x.closest('.row').classList.add('axe');
}
function other(m, h) {
  top(m, h, { art: Art.get(TT[pg]) }); $$('.tabs[aria-label=Area]', m).forEach((g) => { let F = $('.axf', m); if (!F) { F = el('<div class="axf"></div>'); g.before(F); } grp(g, 'เลือก Area', F); }); PG = null; if (pg === 'branch') brRows(m);
  $$('[data-p]', m).forEach((b) => { if (b.tagName === 'BUTTON' && !b.ax && b.closest('.seg')) { b.ax = 1; b.closest('.seg').classList.add('axps'); b.prepend(el(Art.prod(b.dataset.p))); } });
}
// หน้าสาขา : แสดงเป็นรายการ แตะแล้วเปิดช่องแก้ไขเดิม
function brRows(m) {
  $$('.brt tbody tr', m).forEach((tr) => {
    const I = $('input', tr), Q = $$('select', tr); if (!I || Q.length < 2) return; const code = txt(tr.cells[0]).slice(0, 12); if (!tr.ax) { tr.ax = el(`<button type="button" class="axn" aria-expanded="false"><i></i><span><b></b><small></small></span><em class="pill"></em>${DN}</button>`); const d = document.createElement('td'); d.className = 'axsum'; d.append(tr.ax); tr.append(d); tr.ax.onclick = () => tr.ax.setAttribute('aria-expanded', tr.classList.toggle('axo')); }
    const a = Q[0].selectedOptions[0], s = Q[1].selectedOptions[0], sig = [I.value, a && a.text, s && s.text].join('|'); if (tr.sig === sig) return; tr.sig = sig; $('i', tr.ax).innerHTML = Art.get('branch'); $('b', tr.ax).textContent = I.value; $('small', tr.ax).textContent = code + ' · ' + (a ? a.text : '–'); const e = $('em', tr.ax); e.textContent = s ? s.text : ''; e.classList.toggle('mute', !s || s.text !== 'เปิด');
  });
}
const sk = () => el('<div class="axsk"><i style="height:50px"></i><i style="height:270px"></i><i style="height:200px"></i></div>');
// ใช้กับทุกหน้า : ไอคอนหัวข้อ ปุ่ม แท็บ และตัวเลือก
function common(m) {
  $$('.arow', m).forEach((x) => { if (x.ax) return; x.ax = 1; const t = txt($('b', x)); x.prepend(el(aNo(t) ? Art.area(aNo(t)) : Art.get(pg === 'user' ? 'user' : pg === 'teams' ? 'teams' : 'branch'))); x.classList.add('axar'); });
  $$('h2', m).forEach((x) => { if (x.ax || $('.sic', x)) return; x.ax = 1; const i = hArt(txt(x)); if (i) { x.prepend(el(i)); x.classList.add('axv'); } });
  $$('summary > b', m).forEach((x) => { if (x.ax || $('.sic', x)) return; x.ax = 1; const i = hArt(txt(x)) || (pg === 'user' ? Art.get('user') : pg === 'teams' ? Art.get('teams') : ''); if (i) { x.prepend(el(i)); x.classList.add('axv'); } });
  $$('.b', m).forEach((x) => { if (x.ax || x.tagName === 'SELECT' || $('.ic,.sic', x)) return; x.ax = 1; const t = txt(x); if (x.matches('.tabs .b, .seg .b')) { const z = TI.find((y) => y[0].test(t)); if (z) { x.prepend(el(Art.get(z[1]))); x.classList.add('axti'); } return; } const z = BI.find((y) => y[0].test(t)); if (z) { x.prepend(el(svg(z[1]))); x.classList.add('axbi'); } });
  $$('.rt button', m).forEach((x) => { if (x.ax) return; x.ax = 1; const z = TI.find((y) => y[0].test(txt(x))); if (z) { x.prepend(el(Art.get(z[1]))); x.classList.add('axti'); } });
  const d = $('.drop', m); if (d && !d.ax) { d.ax = 1; const f = d.firstChild; if (/ลากไฟล์/.test(txt(d)) || $('#fi')) { d.prepend(el(Art.get('up'))); $$('b', d).forEach((b) => { if (/ลากไฟล์/.test(b.textContent)) b.textContent = 'แตะเพื่อเลือกไฟล์'; }); void f; } }
  $$('select', m).forEach((s) => { if (s.id === 'mo' && s.closest('header') || s.id === 'ha' || s.id === 'lc' && pg === 'dash' || s.closest('table,.ppf,.bulk')) return; const f = s.closest('.f,label'); sel(s, (f ? [...f.childNodes].filter((x) => x.nodeType === 3).map((x) => x.textContent).join(' ').trim() : '') || s.getAttribute('aria-label') || 'เลือก'); });
}
function dress() {
  const m = $('#m'), n = $('nav [aria-current]'); if (!m || !n) { H.classList.remove('axin'); return; } H.classList.add('axin'); const k = n.dataset.go;
  if (k !== pg) { how = drill ? 'ax-in' : how || 'ax-fd'; if (!drill && k !== 'dash') hold = 0; if (drill) hold = 1; pg = k; key = ''; dropG(); lastS = null; m.classList.remove('axsr'); scrollTo(0, 0); } drill = false;
  const w = $(':scope > .wait', m); if (w && !$('header', m)) { w.replaceWith(el('<div class="ahd axl0"></div>'), sk()); return; } if (w) w.replaceWith(sk());
  const h = $(':scope > header', m); if (h) { ({ home, dash, person, report }[k] || other)(m, h); common(m); } else common(m);
  const pr = PG && press(PG), z = [k, pr && pr.dataset.p, txt($('.aht b', m)), $('#pu', m) && $('#pu', m).value].join('|'), full = !$('.axsk', m); m.classList.remove('axw');
  if (z !== key && h && (full || how)) { if (full) key = z; if (how && how !== 'none') { const c = how; m.classList.remove('ax-in', 'ax-out', 'ax-fd'); void m.offsetWidth; m.classList.add(c); setTimeout(() => m.classList.remove(c), 340); if (full) how = ''; } } if (full) how = ''; arm();
}
const ob = new MutationObserver(() => { dress(); ob.takeRecords(); });
const start = () => { ob.observe($('#app'), { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled', 'hidden'] }); dress(); ob.takeRecords(); };
document.addEventListener('change', () => setTimeout(() => { dress(); ob.takeRecords(); })); document.addEventListener('click', (e) => { if (e.target.closest('#m [data-t],#m [data-rk],#m [data-all]')) how = 'ax-in'; }, true);

// ---------- ย้อนกลับ : ปุ่มบนหัว ปุ่มของ Android และปัดขอบจอ ----------
const nav = (k) => { const b = $(`nav [data-go=${k}]`); if (b) b.click(); }, shot = () => $('.shot [data-x=close]'), canBack = () => open() || !!shot() || $('#dks.on') || pg !== 'home';
function goBack() {
  if (open()) return close(); if (shot()) return shot().click(); if ($('#dks.on')) return $('#dkb').click(); how = 'ax-out'; const m = $('#m');
  if (pg === 'person') { const l = $('[data-pc=l]', m), pl = $('#pl', m), T = $('.tabs[aria-label=Area]', m), a = T && press(T); if (l) return l.click(); if (pl && pl.value && pl.options.length > 2) { pl.value = ''; return pl.dispatchEvent(new Event('change')); } if (a && a.dataset.ar) { const x = $('[data-ar=""]', T); return x.click(); } }
  nav('home');
}
let armed = false; const arm = () => { if (canBack() && !armed) { armed = true; history.pushState({ ax: 1 }, ''); } };
addEventListener('popstate', () => { armed = false; if (canBack()) { goBack(); setTimeout(arm, 60); } });

// ---------- ปัดซ้ายขวาเปลี่ยน Product · ดึงลงเพื่อรีเฟรช ----------
let X = 0, Y = 0, T0 = 0, edge = false, md = '', dx = 0, d = 0; const R = $('#axr'), out = '.stp,.axg,.seg,.tabs,.tw,.axf,#axs,#dks,#dk,#pinw,input,select,textarea';
// แตะบนแถบที่เลื่อนข้างได้เองอยู่แล้ว ไม่นับเป็นการเปลี่ยน Product
const stuck = (t) => { const x = t.closest(out); return x && !(x.matches('.axg,.seg,.tabs,.tw') && x.scrollWidth <= x.clientWidth + 2); };
addEventListener('touchstart', (e) => { md = ''; dx = d = 0; if (e.touches.length > 1 || !$('#m') || e.target.closest('#axs,#dks,#dk,#pinw,.shot,dialog')) { md = 'no'; return; } T0 = Date.now(); X = e.touches[0].clientX; Y = e.touches[0].clientY; if (X < 22) md = 'no'; }, { passive: true });
addEventListener('touchmove', (e) => {
  if (md === 'no') return; const x = e.touches[0].clientX - X, y = e.touches[0].clientY - Y, m = $('#m'); if (!m) return;
  if (!md) { if (Math.abs(x) > 12 && Math.abs(x) > 1.500 * Math.abs(y)) md = pg === 'dash' && PG && !turning && bodyOf() && !$('.axgh') && !stuck(e.target) ? 'x' : 'no'; else if (y > 8 && scrollY <= 0) md = 'y'; else if (Math.abs(y) > 8) md = 'no'; }
  if (md === 'x') { const n = $$('button', PG).length, i = idx(); edge = (i === 0 && x > 0) || (i === n - 1 && x < 0); dx = edge ? x * .250 : x; const g = edge ? null : ghost(x < 0 ? i + 1 : i - 1); if (edge) dropG(); slide(bodyOf(), dx); if (g) slide(g, dx + (x < 0 ? innerWidth : -innerWidth)); }
  if (md === 'y') { d = Math.min(92, y * .450); if (d > 4) { R.style.opacity = Math.min(1, d / 50); R.style.transform = `translateY(${d - 30}px) rotate(${d * 3}deg)`; } }
}, { passive: true });
const up = () => {
  const m = $('#m'); if (md === 'x' && m) { const i = idx(), v = dx / Math.max(1, Date.now() - T0), j = edge ? i : dx < -70 || (v < -.450 && dx < -25) ? i + 1 : dx > 70 || (v > .450 && dx > 25) ? i - 1 : i; if (j !== i && $$('button', PG)[j]) turn(j); else { const g = gh; slide(bodyOf(), 0, 180); if (g) slide(g, dx < 0 ? innerWidth : -innerWidth, 180); setTimeout(() => { if (!turning && gh === g) dropG(); const b = bodyOf(); if (b && !turning) b.style.transition = ''; }, 190); } }
  if (md === 'y') { if (d > 55) { R.classList.add('go'); R.style.transform = 'translateY(26px)'; const n = $('#nw'); if (n) n.click(); setTimeout(() => { R.classList.remove('go'); R.style.opacity = 0; R.style.transform = ''; }, 1100); } else { R.style.opacity = 0; R.style.transform = ''; } } md = 'no';
};
addEventListener('touchend', up); addEventListener('touchcancel', up);
const sc = () => H.classList.toggle('axsc', scrollY > 84); addEventListener('scroll', sc, { passive: true });
if ($('#app')) start(); else document.addEventListener('DOMContentLoaded', start);
})();
