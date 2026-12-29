// Service Worker : รับแจ้งเตือน Web Push และพาผู้ใช้ไปหน้าอนุมัติ
// ไม่ยุ่งกับการแคชไฟล์เว็บเลย (ปล่อยให้เบราว์เซอร์จัดการตามปกติ) จึงไม่กระทบการอัปเดตเวอร์ชัน
'use strict';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch (_) { d = { t: 'Shop Performance', b: '' }; }
  const req = d.k === 'req';
  e.waitUntil(self.registration.showNotification(d.t || 'Shop Performance', {
    body: d.b || '', data: d, tag: req ? 'export-req' : 'export-' + (d.k || 'x'), renotify: req,
    requireInteraction: req, icon: './icons/day-192.png', badge: './icons/day-48.png', lang: 'th',
  }));
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const scope = new URL(self.registration.scope).pathname;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of all) { if (c.url.includes(scope)) { await c.focus(); c.postMessage({ sw: 'push', data: e.notification.data }); return; } }
    await self.clients.openWindow(scope + (e.notification.data && e.notification.data.k === 'req' ? '?approve=1' : ''));
  })());
});
