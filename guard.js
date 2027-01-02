// กันเปิดดู source code โดยเผลอกดหรือคลิกขวา (คอม) : Ctrl+U, Ctrl+S, F12, Ctrl+Shift+I/J/C และ Cmd+Option บน Mac
// เป็นการกันเบื้องต้นเท่านั้น เปิดจากเมนูของเบราว์เซอร์ยังได้ · ความปลอดภัยของข้อมูลอยู่ที่สิทธิ์ใน Supabase
(function () {
'use strict';
const stop = (e) => { e.preventDefault(); e.stopPropagation(); };
// ใช้ e.code (ตำแหน่งปุ่ม) จึงได้ผลทั้งแป้นไทยและอังกฤษ
addEventListener('keydown', (e) => { const c = e.code, m = e.ctrlKey || e.metaKey; if (c === 'F12' || (m && !e.shiftKey && (c === 'KeyU' || c === 'KeyS')) || (m && (e.shiftKey || e.altKey) && ['KeyI', 'KeyJ', 'KeyC', 'KeyU'].includes(c))) stop(e); }, true);
// คลิกขวาในช่องพิมพ์ หรือบนข้อความที่ลากเลือกไว้ ยังใช้คัดลอก / วางได้
addEventListener('contextmenu', (e) => { const t = e.target; if (matchMedia('(pointer:coarse)').matches || (t.closest && t.closest('input,textarea,select,[contenteditable]')) || String(getSelection()).trim()) return; stop(e); }, true);
})();
