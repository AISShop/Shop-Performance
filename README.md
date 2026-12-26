# Shop Performance

Trade-in (iPhone 17 / 18 / Duo), Care Plus, Tablet, Finance, Smart Watch

- `shell.js` + `shell.css` : app look for phones and tablets only (device check, never PC). It rearranges the existing pages; numbers, permissions and buttons stay with `app.js`. `art.js` : colour icon set (products, areas, menus). To switch the look off, remove these three files from `index.html` and set `window.Shell = { on: false }`.
- `index.html` `app.js` `person.js` `pin.js` `dock.js` `save.js` `parser.js` `style.css` หน้าเว็บ (GitHub Pages)
- `supabase/` ตาราง สูตร สิทธิ์ (รัน 01 ถึง 50 ตามลำดับ) และ Edge Function `admin-users`
- `apps-script/AISShopImport.gs` ดึงไฟล์จากโฟลเดอร์ Google Drive

repo นี้เป็นสาธารณะ ข้อมูลจริง เป้า และรหัสทุกชนิดไม่เก็บที่นี่

## ปิดข้อมูลส่วนตัวในไฟล์ต้นฉบับ
เพิ่ม `apps-script/MaskFiles.gs` เป็นไฟล์ใหม่ในโปรเจกต์ Apps Script เดียวกัน รัน `testMask` > `maskNow` > `installMask`
