// ไอคอนชุดเดียวกับแอป (art.js) บนเว็บ PC : เติมภาพหน้าชื่อเท่านั้น ไม่เปลี่ยนการจัดหน้า ตัวเลข หรือปุ่ม · มือถือ / แท็บเล็ตใช้ shell.js
(function () {
'use strict';
if (window.Shell.on) return;
const H = document.documentElement, $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], Art = window.AppArt; H.classList.add('pc');
const svg = (p) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`, el = (h) => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstChild; }, txt = (e) => e ? e.textContent.replace(/\s+/g, ' ').trim() : '', aNo = (t) => (/^Area (\S+)/.exec(t) || [])[1];
const RX = [[/Trade-in/i, 'TRADEIN'], [/Care Plus/i, 'CARE'], [/Tablet/i, 'TABLET'], [/Finance/i, 'FINANCE'], [/Smart Watch/i, 'WATCH'], [/Quick Pay/i, 'QUICKPAY'], [/Link Up/i, 'LINKUP'], [/Accessory/i, 'ACC']];
const pArt = (t) => { const z = RX.find((x) => x[0].test(t)); return z ? Art.get(z[1]) : ''; };
const HX = [[/ไฟล์ Daily|รอคุณ|^To Do$|ยังไม่ครบ/, 'warn'], [/Hot Model/, 'hot'], [/ต้องช่วย|ท้ายสุด|^Support$|^Bottom$/, 'help'], [/อันดับ|^Top$|Rank/, 'rank'], [/ประวัติ|เมื่อไม่ได้ใช้/, 'time'], [/ยืนยันสองชั้น/, 'pw'], [/ออกจากทุก/, 'out'], [/ลายน้ำ/, 'drop'], [/ภาพเติม/, 'img'], [/หน้า Login/, 'login'], [/แถบเมนู/, 'app'], [/ไอคอนแอป/, 'app'], [/อุปกรณ์/, 'dev'], [/ทดสอบ/, 'test'], [/ด้วยไฟล์|Template|Upload/i, 'up'], [/Export|ดาวน์โหลด|Download/i, 'xls'], [/เพิ่มผู้ใช้/, 'user'], [/กลุ่ม/, 'teams'], [/เพิ่ม/, 'add'], [/อาจต้องเพิ่ม|รุ่น/, 'series'], [/Staff Type/, 'tag'], [/No Transaction|ไม่มีรายการ/, 'none'], [/สาขา/, 'branch'], [/พนักงาน/, 'staff'], [/พื้นที่ฐานข้อมูล|Back ?up/i, 'load']];
const hArt = (t) => { const a = aNo(t); if (a) return Art.area(a); const z = HX.find((x) => x[0].test(t)); return z ? Art.get(z[1]) : pArt(t); };
const BI = [[/Capture/, '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.500"/>'], [/Export|ดาวน์โหลด|Template/i, '<path d="M12 4v11M7 11l5 5 5-5M5 20h14"/>'], [/อัปโหลด|โหลดไฟล์/, '<path d="M12 16V5M7 9l5-5 5 5M5 20h14"/>'], [/คำนวณใหม่|รีเฟรช/, '<path d="M20 11a8 8 0 10-2.300 6.300M20 4v7h-7"/>'], [/^บันทึก/, '<path d="M5 13l4 4L19 7"/>'], [/^เพิ่ม|^สร้าง/, '<path d="M12 5v14M5 12h14"/>'], [/^ลบ/, '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>'], [/^ส่ง|ทดสอบส่ง/, '<path d="M21 4L3 11l7 3 3 7zM10 14l5-5"/>'], [/ออก/, '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>'], [/ยืนยันสองชั้น/, '<path d="M12 3l8 3v6c0 5-3.500 8-8 9-4.500-1-8-4-8-9V6zM9 12l2 2 4-4"/>']];
const TI = [[/^By Area|^Rank Area/, 'area'], [/^By Location/, 'branch'], [/^By Staff/, 'staff'], [/^By Brand/, 'tag'], [/^Rank/, 'rank'], [/^Upload/, 'up'], [/^Download/, 'down'], [/^เช็คไฟล์/, 'ok'], [/^รายชื่อ/, 'staff'], [/^ตรวจสอบ/, 'warn'], [/^No Trans/, 'none'], [/^อันดับสูงสุด|^Top$/, 'rank'], [/^ต้องช่วย|^อันดับท้าย|^Support$|^Bottom$/, 'help'], [/^สาขา$/, 'branch'], [/^พนักงาน$/, 'staff']];
const BR = { 'ความปลอดภัย': ['ความ', 'ปลอดภัย'], 'เปลี่ยนรหัส': ['เปลี่ยน', 'รหัส'] };
const put = (x, h, c) => { if (x.pi) return; x.pi = 1; if (h) { x.prepend(el(h)); x.classList.add(c); } };
function dress() {
  const m = $('#m'), n = $('nav [aria-current]'); if (!m || !n) return; const k = n.dataset.go, pr = $('.seg [data-p][aria-pressed=true]', m);
  // เมนูหลัก : ทุกช่องกว้างเท่ากัน ไอคอนบน ชื่อล่าง ชื่อยาวตัดเป็น 2 บรรทัด
  $$('nav [data-go],nav [data-acc]').forEach((b) => { if (b.pi) return; const t = [...b.childNodes].find((x) => x.nodeType === 3); if (t) { const s = document.createElement('span'); s.className = 'pcx'; (BR[t.data] || [t.data]).forEach((w, i) => { if (i) s.append(document.createElement('br')); s.append(w); }); t.replaceWith(s); } put(b, Art.get(b.dataset.go || b.dataset.acc), 'pcn'); });
  const B = $('nav > b'); if (B && !B.pi) { B.pi = 1; B.innerHTML = 'Shop<br>Performance'; }
  $$('header h1', m).forEach((x) => put(x, k === 'dash' && pr ? Art.prod(pr.dataset.p) : Art.get(k), 'pch'));
  $$('.seg [data-p]', m).forEach((b) => put(b, Art.prod(b.dataset.p), 'pcp'));
  $$('.tabs [data-ar]', m).forEach((b) => put(b, Art.area(b.dataset.ar), 'pcp'));
  $$('.seg .b,.tabs .b', m).forEach((b) => { const z = TI.find((y) => y[0].test(txt(b))); if (z) put(b, Art.get(z[1]), 'pcl'); });
  $$('.b', m).forEach((b) => { if (b.pi || b.tagName === 'SELECT' || $('svg', b)) return; const z = BI.find((y) => y[0].test(txt(b))); if (z) put(b, svg(z[1]), 'pcb'); });
  $$('.card .name', m).forEach((x) => { const t = txt(x), T = x.closest('.total'); put(x, T && k === 'dash' && pr ? Art.prod(pr.dataset.p) : T && k === 'person' ? Art.get('person') : aNo(t) ? Art.area(aNo(t)) : pArt(t), 'pcc'); });
  $$('h2', m).forEach((x) => { if (!$('.sic', x)) put(x, hArt(txt(x)), 'pcc'); });
  $$('.arow', m).forEach((x) => { const t = txt($('b', x)), b = $('b', x); if (b) put(b, aNo(t) ? Art.area(aNo(t)) : '', 'pcc'); });
}
const ob = new MutationObserver(() => { dress(); ob.takeRecords(); });
const start = () => { ob.observe($('#app'), { childList: true, subtree: true }); dress(); ob.takeRecords(); };
if ($('#app')) start(); else document.addEventListener('DOMContentLoaded', start);
})();
