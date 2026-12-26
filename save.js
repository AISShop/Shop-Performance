// บันทึกไฟล์ที่สร้างในเครื่อง (Excel / รูป)
// PC และ Android : ดาวน์โหลดตามปกติ
// iPhone / iPad : ใช้แผ่นแชร์ของเครื่อง เพราะแอปบนหน้าจอโฮมจะเปิดลิงก์ blob เป็นหน้าใหม่และค้างในประวัติ ปัดย้อนกลับแล้วขึ้นหน้าเสีย
(function () {
'use strict';
const UA = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const link = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); };
const native = (blob, name) => { if (!ios || !navigator.share || !navigator.canShare) return null; const f = new File([blob], name, { type: blob.type }); return navigator.canShare({ files: [f] }) ? () => navigator.share({ files: [f] }) : null; };
// tapped = เรียกจากการกดปุ่มโดยตรง เปิดแผ่นแชร์ได้ทันที · ถ้าใช้เวลาสร้างไฟล์นาน iPhone บังคับให้กดอีกครั้ง
async function save(blob, name, tapped) {
  const go = native(blob, name); if (!go) return link(blob, name);
  if (tapped) return go().catch((e) => { if (e.name !== 'AbortError') throw e; });
  window.Shell.file(name, go);
}
window.SaveFile = { save, native: (b, n) => !!native(b, n) };
})();
