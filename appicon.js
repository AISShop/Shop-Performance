// ไอคอนแอป (iPhone iPad Android PC และแท็บเบราว์เซอร์) : 3 แบบ Admin เลือกได้ เริ่มต้น = ร้านกลางวัน
(function () {
'use strict';
const L = [['DAY', 'ร้านกลางวัน', 'day'], ['NIGHT', 'ร้านกลางคืน', 'night'], ['RING', 'กันสาด + วงแหวน', 'ring']], f = (k) => (L.find((x) => x[0] === k) || L[0])[2];
const set = (k) => [['icon', '-48.png'], ['apple-touch-icon', '-180.png'], ['manifest', '.webmanifest']].forEach(([r, e]) => { const a = document.querySelector(`link[rel="${r}"]`), h = 'icons/' + f(k) + e; if (a && a.getAttribute('href') !== h) a.setAttribute('href', h); });
window.AppIcon = { list: L.map((x) => [x[0], x[1]]), src: (k) => 'icons/' + f(k) + '-180.png', set };
})();
