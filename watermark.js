// ลายน้ำ : ข้อความที่ Admin กำหนด + ชื่อผู้ใช้ + เวลา ใช้ร่วมกันทั้งหน้าจอ รูป Capture และ Excel
(function () {
'use strict';
const FF = 'Prompt, "Noto Sans Thai", Tahoma, sans-serif', COL = '#6f8f52', DEG = -20;
let who = null, el = null;
const now = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value])); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };
const rows = () => who.text ? [who.text, `${who.user} · ${now()}`] : [who.user, now()];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// หน้าจอ : ชั้นใสทับทั้งหน้า กดทะลุได้ มือถือเห็นราว 2-3 จุด คอมราว 6-8 จุด
function screen() {
  if (!who) { if (el) el.remove(); el = null; return; }
  if (!el || !el.isConnected) { el = document.createElement('div'); el.id = 'wm'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
  const w = innerWidth < 700 ? 390 : 520, h = innerWidth < 700 ? 310 : 340, [a, b] = rows();
  el.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><g transform='translate(${w / 2} ${h / 2}) rotate(${DEG})' fill='${COL}' fill-opacity='.2' text-anchor='middle' font-family='Prompt,Tahoma,sans-serif' font-weight='600'><text y='-3' font-size='17'>${esc(a)}</text><text y='18' font-size='13'>${esc(b)}</text></g></svg>`)}")`;
}
// รูป : วาดทับ canvas ที่ทำเสร็จแล้ว nx ช่อง x ny ช่อง
function mark(x, cx, cy, s, op) {
  const [a, b] = rows(); x.save(); x.translate(cx, cy); x.rotate(DEG * Math.PI / 180); x.globalAlpha = op; x.fillStyle = COL; x.textAlign = 'center'; x.font = `600 ${s}px ${FF}`; x.fillText(a, 0, -s * .2); x.font = `600 ${s * .76}px ${FF}`; x.fillText(b, 0, s); x.restore();
}
function paint(x, w, h) {
  if (!who) return; const nx = Math.max(1, Math.round(w / 620)), ny = Math.max(1, Math.round(h / 400)), s = 24;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) mark(x, w * (i + .5) / nx, h * (j + .5) / ny, s, .22);
}
// Excel : ภาพพื้นหลังของ Sheet (เห็นบนจอ ไม่ติดตอนพิมพ์) และข้อความท้ายกระดาษ (ติดตอนพิมพ์)
function excel(wb) {
  if (!who) return; const c = document.createElement('canvas'); c.width = 620; c.height = 400; const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, 620, 400); mark(x, 310, 200, 21, .3);
  const id = wb.addImage({ base64: c.toDataURL('image/png'), extension: 'png' }), f = '&C&9' + rows().join(' · ').replace(/&/g, '&&') + '&R&9&P/&N';
  wb.eachSheet((s) => { s.addBackgroundImage(id); s.headerFooter.oddFooter = f; });
}
window.Watermark = { set: (text, user) => { who = user ? { text: String(text || '').trim(), user } : null; screen(); }, paint, excel };
setInterval(() => { if (who) screen(); }, 60000); addEventListener('resize', () => { if (who) screen(); });
})();
