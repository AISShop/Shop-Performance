// ลายน้ำ : ข้อความที่ Admin กำหนด + ชื่อผู้ใช้ + เวลา ใช้ร่วมกันทั้งหน้าจอ รูป Capture และ Excel
(function () {
'use strict';
const FF = 'Prompt, "Noto Sans Thai", Tahoma, sans-serif', COL = '#6f8f52', DEG = -20;
// เลขเวอร์ชันต่อท้ายลายน้ำบนจอ : ภาพหน้าจอทุกภาพบอกได้ว่ามาจากเวอร์ชันไหน
const VN = (/[?&]v=\d{8}[a-z](\d+)/.exec((document.currentScript || {}).src) || [])[1];
let who = null, el = null;
const now = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Bangkok', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date()).map((x) => [x.type, x.value])); return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`; };
const rows = () => who.text ? [who.text, `${who.user} · ${now()}`] : [who.user, now()];
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
// หน้าจอ : ชั้นใสทับทั้งหน้า กดทะลุได้ มือถือเห็นราว 2-3 จุด คอมราว 6-8 จุด
function screen() {
  if (!who) { if (el) el.remove(); el = null; return; }
  if (!el || !el.isConnected) { el = document.createElement('div'); el.id = 'wm'; el.setAttribute('aria-hidden', 'true'); document.body.append(el); }
  const w = innerWidth < 700 ? 390 : 520, h = innerWidth < 700 ? 310 : 340, [a, b] = rows();
  el.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${w}' height='${h}'><g transform='translate(${w / 2} ${h / 2}) rotate(${DEG})' fill='${COL}' fill-opacity='.2' text-anchor='middle' font-family='Prompt,Tahoma,sans-serif' font-weight='600'><text y='-3' font-size='17'>${esc(a)}</text><text y='18' font-size='13'>${esc(b + (VN ? ' · V' + VN : ''))}</text></g></svg>`)}")`;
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
  // มือถือ : Excel บน iPhone / Android ไม่แสดงภาพพื้นหลังของ Sheet จึงวางลายน้ำโปร่งใสทับบนตารางแทน
  if (document.documentElement.classList.contains('mob')) return wb.eachSheet((s) => { float(wb, s); s.headerFooter.oddFooter = f; });
  wb.eachSheet((s) => { s.addBackgroundImage(id); s.headerFooter.oddFooter = f; });
}
const FW = 380, FH = 210, FSTEP = 22;   // ขนาดภาพ (px) และระยะห่างเป็นจำนวนแถว
function float(wb, s) {
  if (wb.wmId == null) { const c = document.createElement('canvas'); c.width = FW * 2; c.height = FH * 2; const x = c.getContext('2d'); x.scale(2, 2); mark(x, FW / 2, FH / 2, 21, .26); wb.wmId = wb.addImage({ base64: c.toDataURL('image/png'), extension: 'png' }); }
  const cols = []; let w = 0; for (let i = 1; i <= s.columnCount; i++) { if (w >= cols.length * (FW + 60)) cols.push(i - 1); w += (s.getColumn(i).width || 9) * 7 + 5; }
  for (let r = 5; r < Math.max(s.rowCount, 6); r += FSTEP) cols.forEach((c) => s.addImage(wb.wmId, { tl: { col: c, row: r }, ext: { width: FW, height: FH } }));
}
// ไฟล์ข้อมูลดิบ (SheetJS ใส่ภาพเองไม่ได้) : แทรกภาพลงในไฟล์ .xlsx ที่สร้างเสร็จแล้ว · คอม = พื้นหลัง · มือถือ = วางทับตาราง
// size = [จำนวนแถว, [ความกว้างคอลัมน์]] ของแต่ละ Sheet
function raw(buf, X, size) {
  if (!who) return buf;
  const mob = document.documentElement.classList.contains('mob'), Z = X.CFB.read(new Uint8Array(buf), { type: 'array' }), T = new TextEncoder(), D = new TextDecoder(), R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PR = 'http://schemas.openxmlformats.org/package/2006/relationships', HD = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const add = (p, t) => X.CFB.utils.cfb_add(Z, '/' + p, typeof t === 'string' ? T.encode(t) : t), get = (p) => { const f = X.CFB.find(Z, '/' + p); return f && new Uint8Array(f.content); };
  const c = document.createElement('canvas'), x = c.getContext('2d'); if (mob) { c.width = FW * 2; c.height = FH * 2; x.scale(2, 2); mark(x, FW / 2, FH / 2, 21, .26); } else { c.width = 620; c.height = 400; x.fillStyle = '#fff'; x.fillRect(0, 0, 620, 400); mark(x, 310, 200, 21, .3); }
  add('xl/media/wm.png', Uint8Array.from(atob(c.toDataURL('image/png').split(',')[1]), (q) => q.charCodeAt(0))); let ct = D.decode(get('[Content_Types].xml')), more = /Extension="png"/i.test(ct) ? '' : '<Default Extension="png" ContentType="image/png"/>';
  size.forEach(([n, wd], i) => {
    const k = i + 1, sh = get(`xl/worksheets/sheet${k}.xml`), end = T.encode('</worksheet>'); if (!sh) return; const cut = sh.length - end.length; if (D.decode(sh.subarray(cut)) !== '</worksheet>') return;
    const tag = T.encode(`<${mob ? 'drawing' : 'picture'} xmlns:r="${R}" r:id="rIdWm"/></worksheet>`), out = new Uint8Array(cut + tag.length); out.set(sh.subarray(0, cut)); out.set(tag, cut); add(`xl/worksheets/sheet${k}.xml`, out);
    const rp = `xl/worksheets/_rels/sheet${k}.xml.rels`, old = get(rp), rel = `<Relationship Id="rIdWm" Type="${R}/${mob ? 'drawing' : 'image'}" Target="../${mob ? `drawings/wm${k}.xml` : 'media/wm.png'}"/>`; add(rp, old ? D.decode(old).replace('</Relationships>', rel + '</Relationships>') : `${HD}<Relationships xmlns="${PR}">${rel}</Relationships>`);
    if (!mob) return;
    const cols = []; let w = 0; wd.forEach((q, j) => { if (w >= cols.length * (FW + 60)) cols.push(j); w += q * 7 + 5; });
    const step = Math.max(FSTEP, Math.ceil(n * cols.length / 2000)); let id = 1, b = ''; for (let r = 3; r < Math.max(n, 4); r += step) for (const q of cols) { id++; b += `<xdr:oneCellAnchor><xdr:from><xdr:col>${q}</xdr:col><xdr:colOff>0</xdr:colOff><xdr:row>${r}</xdr:row><xdr:rowOff>0</xdr:rowOff></xdr:from><xdr:ext cx="${FW * 9525}" cy="${FH * 9525}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${id}" name="wm${id}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${R}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${FW * 9525}" cy="${FH * 9525}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor>`; }
    add(`xl/drawings/wm${k}.xml`, `${HD}<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main">${b}</xdr:wsDr>`);
    add(`xl/drawings/_rels/wm${k}.xml.rels`, `${HD}<Relationships xmlns="${PR}"><Relationship Id="rId1" Type="${R}/image" Target="../media/wm.png"/></Relationships>`); more += `<Override PartName="/xl/drawings/wm${k}.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>`;
  });
  // Default ต้องมาก่อน Override
  const df = (more.match(/<Default[^>]*>/) || [''])[0]; ct = ct.replace(/(<Types[^>]*>)/, '$1' + df).replace('</Types>', more.replace(df, '') + '</Types>'); add('[Content_Types].xml', ct);
  return X.CFB.write(Z, { type: 'array', fileType: 'zip', compression: true });
}
window.Watermark = { raw, set: (text, user) => { who = user ? { text: String(text || '').trim(), user } : null; screen(); }, paint, excel };
setInterval(() => { if (who) screen(); }, 60000); addEventListener('resize', () => { if (who) screen(); });
})();
