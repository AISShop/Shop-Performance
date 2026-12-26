// สร้างไฟล์ Excel แบบจัดรูปแบบ ใช้ร่วมกันทุกหน้า
(function () {
'use strict';
const C = { ink: 'FF1B3312', lime: 'FF8FD400', soft: 'FFE3F5C4', zebra: 'FFF6FAEF', line: 'FFC9D8B8', mute: 'FF4C6040', ok: ['FFE3F5C4', 'FF3F7D00'], warn: ['FFFFE7C7', 'FFA35200'], bad: ['FFFFDADA', 'FFC02A2A'], ap: ['FFEDE4FF', 'FF7C3AED'], sm: ['FFD9EEFC', 'FF0277BD'], ot: ['FFEDF2E6', 'FF4C6040'] };
const FMT = { pct: '0.0%', ratio: '"1:"0.00', int: '#,##0', txt: '@' }, F = (o) => ({ name: 'Tahoma', size: 10, ...o }), fill = (c) => ({ type: 'pattern', pattern: 'solid', fgColor: { argb: c } });
const L = { style: 'thin', color: { argb: C.line } }, box = { top: L, bottom: L, left: L, right: L };
const val = (v) => v == null || v === '' ? null : v;
/* sheets: [{ name, title, lines, tables: [{ title, cols: [{ h, w, f }], rows, total }] , plain }]
   cell: ค่า หรือ { v, s: 'ok'|'warn'|'bad' } */
async function build(file, sheets) {
  const wb = new window.ExcelJS.Workbook(); wb.creator = 'Shop Performance'; wb.created = new Date();
  for (const s of sheets) {
    const n = Math.max(...s.tables.map((t) => t.cols.length)), ws = wb.addWorksheet(s.name.slice(0, 31), { views: [{ showGridLines: false }], pageSetup: { paperSize: 9, orientation: n > 5 ? 'landscape' : 'portrait', fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: 0.4, right: 0.4, top: 0.5, bottom: 0.5, header: 0.2, footer: 0.2 } } });
    let r = 0;
    if (!s.plain) {
      ws.mergeCells(1, 1, 1, Math.max(n, 4)); const t = ws.getCell(1, 1); t.value = s.title; t.font = F({ size: 18, bold: true, color: { argb: 'FFFFFFFF' } }); t.alignment = { vertical: 'middle', indent: 1 }; for (let c = 1; c <= Math.max(n, 4); c++) ws.getCell(1, c).fill = fill(C.ink); ws.getRow(1).height = 34;
      (s.lines || []).forEach((x, i) => { ws.mergeCells(2 + i, 1, 2 + i, Math.max(n, 4)); const c = ws.getCell(2 + i, 1); c.value = x; c.font = F({ color: { argb: C.mute } }); c.alignment = { indent: 1 }; });
      r = 1 + (s.lines || []).length + 1;
    }
    s.tables.forEach((t, k) => {
      if (t.title) { r++; const c = ws.getCell(r, 1); c.value = t.title; c.font = F({ size: 13, bold: true, color: { argb: C.ink } }); ws.getRow(r).height = 22; }
      r++; const head = r; ws.getRow(r).height = 30;
      t.cols.forEach((c, i) => { const x = ws.getCell(r, i + 1); x.value = c.h; x.font = F({ bold: true, color: { argb: 'FFFFFFFF' } }); x.fill = fill(C.ink); x.border = box; x.alignment = { vertical: 'middle', horizontal: c.f && c.f !== 'txt' ? 'center' : 'left', wrapText: true }; const col = ws.getColumn(i + 1); col.width = Math.max(col.width || 0, c.w || 12); });
      const put = (R, tot, z) => { r++; const lv = R.lv || 0, row = R.c || R; row.forEach((v, i) => { const c = t.cols[i], x = ws.getCell(r, i + 1), o = v && typeof v === 'object' ? v : { v }; x.value = val(o.v); x.font = F({ bold: !!tot || lv === 1 || lv === 2 }); x.border = box; if (o.f || c.f) x.numFmt = FMT[o.f || c.f]; x.alignment = { vertical: 'middle', horizontal: c.f && c.f !== 'txt' ? 'right' : 'left', indent: 1 };
        if (lv === 1) x.fill = fill('FFCDEB9A'); else if (tot) x.fill = fill(C.soft); else if (lv ? lv === 2 : z) x.fill = fill(C.zebra); if (o.s && C[o.s]) { x.fill = fill(C[o.s][0]); x.font = F({ bold: true, color: { argb: C[o.s][1] } }); } }); };
      if (t.total) put(t.total, true); t.rows.forEach((x, i) => put(x, false, i % 2));
      if (s.tables.length === 1) { ws.views = [{ state: 'frozen', ySplit: head, showGridLines: false }]; ws.autoFilter = { from: { row: head, column: 1 }, to: { row: Math.max(head, r), column: t.cols.length } }; ws.pageSetup.printTitlesRow = `${head}:${head}`; }
      if (k < s.tables.length - 1) r++;
    });
  }
  if (window.Watermark && !sheets.some((s) => s.plain)) window.Watermark.excel(wb);   // แม่แบบสำหรับกรอกไม่ใส่
  const b = await wb.xlsx.writeBuffer(), a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([b], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })); a.download = file; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
window.ShopExport = { build };
})();
