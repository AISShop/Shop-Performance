// บันทึกไฟล์ที่สร้างในเครื่อง (Excel / รูป)
// PC และ Android : ดาวน์โหลดตามปกติ
// iPhone / iPad : ใช้แผ่นแชร์ของเครื่อง เพราะแอปบนหน้าจอโฮมจะเปิดลิงก์ blob เป็นหน้าใหม่และค้างในประวัติ ปัดย้อนกลับแล้วขึ้นหน้าเสีย
(function () {
'use strict';
const UA = navigator.userAgent, ios = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
const link = (blob, name) => { const a = document.createElement('a'), u = URL.createObjectURL(blob); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 9000); };
const native = (blob, name) => { if (!ios || !navigator.share || !navigator.canShare) return null; const f = new File([blob], name, { type: blob.type }); return navigator.canShare({ files: [f] }) ? () => navigator.share({ files: [f] }) : null; };
// กรอบซ่อนต้องลบทิ้งหลังส่งไฟล์แล้ว ไม่อย่างนั้นค้างในประวัติ ปัดข้างแล้วกลับไปเจอหน้าเปิดไฟล์
let clear = null;
function openIn(blob, name) {
  if (clear) clear(); const u = URL.createObjectURL(new File([blob], name, { type: blob.type })), i = document.createElement('iframe'); let t = 0;
  const back = () => { if (document.visibilityState === 'visible') clear && clear(); };
  clear = () => { clear = null; clearTimeout(t); i.remove(); URL.revokeObjectURL(u); document.removeEventListener('visibilitychange', back); removeEventListener('touchstart', back, true); };
  i.id = 'xfr'; i.title = name; i.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;border:0;bottom:0;left:0'; i.src = u; document.body.append(i);
  t = setTimeout(() => clear && clear(), 8000); document.addEventListener('visibilitychange', back); setTimeout(() => { if (clear) addEventListener('touchstart', back, true); }, 600);
}
// tapped = เรียกจากการกดปุ่มโดยตรง เปิดแผ่นแชร์ได้ทันที · ถ้าใช้เวลาสร้างไฟล์นาน iPhone บังคับให้กดอีกครั้ง
async function save(blob, name, tapped) {
  const go = native(blob, name); if (!go) return link(blob, name);
  if (tapped) return go().catch((e) => { if (e.name !== 'AbortError') throw e; });
  // แผ่นแชร์จากเว็บของ iPhone ไม่แสดงแอป Excel และ Excel ไม่รับลิงก์จากเว็บนอก OneDrive / SharePoint จึงเปิดไฟล์ในกรอบซ่อนให้ iPhone ขึ้นปุ่ม เปิดใน "Excel"
  window.Shell.file(name, go, /\.xlsx$/i.test(name) ? () => openIn(blob, name) : null);
}
window.SaveFile = { save, native: (b, n) => !!native(b, n) };
})();
