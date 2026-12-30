// ภาพหน้าปกเปลี่ยนตามเวลาไทย : สีฟ้า แสง ดวงอาทิตย์ / พระจันทร์ (หมุนตลอด และเคลื่อนข้ามฟ้าตามเวลา)
// ใช้ภาพวาดเดิมจาก filler.js ทุกแบบ ถอดเฉพาะฟ้ากับดวงอาทิตย์เดิมออก แล้วย้อมสีของในภาพตามแสงของเวลานั้น
(function () {
'use strict';
// [ชั่วโมง, ฟ้าบน, ฟ้าล่าง, แสงที่ตกบนของในภาพ, สีดวง, ความมืด 0-1, สีพื้นช่องภาพในหน้าปกติ]
const T = [
  [0, '#0b1838', '#2b4a78', '#6f80b4', '#fff1c2', 1, '#dfe4f7'], [4.8, '#12214a', '#4a5f92', '#7888ba', '#fff1c2', 1, '#dfe4f7'],
  [5.8, '#6d7fb8', '#ffc9a3', '#d6bfc4', '#ff9a6b', .25, '#fbe6dc'], [6.6, '#bcd9f2', '#ffe0b0', '#fbeadb', '#ffb35c', 0, '#fdeed6'],
  [9, '#d3eefb', '#f2f9dc', '#ffffff', '#ffd45e', 0, '#e6f4cb'], [12, '#b5e1fb', '#e4f6e6', '#ffffff', '#ffc62e', 0, '#dcf1f7'],
  [15, '#c6e6f6', '#fbf1c4', '#fffaf0', '#ffbe3a', 0, '#f3f4cc'], [16.8, '#ffdca6', '#ffd08c', '#ffe9d0', '#ff9c33', 0, '#fde9c9'],
  [18, '#ee9c80', '#ffcb8a', '#f5d6c8', '#ff6f3c', .12, '#fbdccb'], [18.9, '#4a4a86', '#d98a86', '#a493ba', '#ffe3b0', .7, '#ecdff0'],
  [20, '#14234e', '#42588e', '#7a8abc', '#fff1c2', 1, '#dfe4f7'], [24, '#0b1838', '#2b4a78', '#6f80b4', '#fff1c2', 1, '#dfe4f7']];
const RISE = 5.8, SET = 18.4;
const rgb = (h) => { h = h.slice(1); if (h.length === 3) h = h.replace(/./g, '$&$&'); return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const hex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, p) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * p)); };
const mul = (a, b) => { const y = rgb(b); return hex(rgb(a).map((v, i) => v * y[i] / 255)); };
const lum = (h) => { const [r, g, b] = rgb(h); return (r * 299 + g * 587 + b * 114) / 1000; };
const hour = () => S.test != null ? S.test : Math.floor((Date.now() + 252e5) % 864e5 / 3e5) / 12;   // ปัดทุก 5 นาที
function now() {
  const h = hour(); let i = 0; while (T[i + 1][0] <= h && i < T.length - 2) i++; const a = T[i], b = T[i + 1], p = (h - a[0]) / (b[0] - a[0]);
  const day = h >= RISE && h < SET;
  return { h, day, top: mix(a[1], b[1], p), low: mix(a[2], b[2], p), amb: mix(a[3], b[3], p), orb: day ? mix(a[4], b[4], p) : '#fff1c2', dark: a[5] + (b[5] - a[5]) * p, slot: mix(a[6], b[6], p),
    p: day ? (h - RISE) / (SET - RISE) : ((h + 24 - SET) % 24) / (24 - SET + RISE) };
}
// หมุนต่อเนื่อง : อิงนาฬิกา วาดใหม่กี่ครั้งดวงก็ไม่กระตุก
const spin = (s) => ` style="transform-box:fill-box;transform-origin:center;animation:sky-spin ${s}s linear infinite -${(Date.now() / 1000 % s).toFixed(1)}s"`;
// แสงรอบดวง : แสงหายใจเข้าออก + ระลอกแสงแผ่ออก 3 วง + ลำแสงนุ่มหมุนสวนทาง
const anim = (n, s, w = 0, e = 'ease-in-out') => ` style="transform-box:fill-box;transform-origin:center;animation:sky-${n} ${s}s ${e} infinite -${((Date.now() / 1000 + w) % s).toFixed(1)}s"`;
let gid = 0;
const light = (c, r, day) => { const id = 'skg' + (++gid), R = r * 2.6; let b = ''; for (let i = 0; i < 7; i++) b += `<path d="M0 0L${(-R * (i % 2 ? .13 : .2)).toFixed(2)} ${-R}H${(R * (i % 2 ? .13 : .2)).toFixed(2)}z" transform="rotate(${(i * 51.43).toFixed(1)})"/>`;
  const st = (o, a) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`, g = (k, q) => `<radialGradient id="${id + k}" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="${R}">${q}</radialGradient>`;
  return `<defs>${g('a', st(.3, day ? .75 : .6) + st(.55, .26) + st(1, 0))}${g('b', st(.35, day ? .6 : .5) + st(.7, .2) + st(1, 0))}</defs><circle${anim('breath', day ? 4 : 5)} r="${R}" fill="url(#${id}a)"/><g${anim('back', day ? 26 : 32, 0, 'linear')} fill="url(#${id}b)"><circle r="${R}" fill="none"/>${b}</g>${[0, 1].map((i) => `<circle${anim('wave', 6, i * 3, 'ease-out')} r="${r * 2.3}" fill="none" stroke="${c}" stroke-width="${r * .06}" opacity="0"/>`).join('')}`; };
const orb = (n, r) => {
  if (n.day) { let ray = ''; for (let i = 0; i < 12; i++) ray += `<path d="M${-r * .13} ${-r * 1.24}L0 ${-r * (i % 2 ? 1.5 : 1.72)}L${r * .13} ${-r * 1.24}z" transform="rotate(${i * 30})"/>`;
    return `${light(n.orb, r, 1)}<g${spin(28)}><g${anim('ray', 3)}><circle r="${r * 1.72}" fill="none"/><g fill="${n.orb}" stroke="${n.orb}" stroke-width="${r * .1}" stroke-linejoin="round">${ray}</g></g></g><circle r="${r}" fill="${n.orb}"/><circle r="${r * .74}" fill="#fff" opacity=".22"/>`; }
  const c = mix(n.orb, '#c9a86a', .3), k = [[-.38, -.34, .24], [.36, -.12, .17], [-.1, .4, .2], [.3, .48, .1], [-.58, .16, .11], [.1, -.62, .1]];
  return `${light(n.orb, r, 0)}<g${spin(36)}><circle r="${r}" fill="${n.orb}"/>${k.map(([x, y, q]) => `<circle cx="${x * r}" cy="${y * r}" r="${q * r}" fill="${c}"/>`).join('')}<path d="M0 ${-r}A${r} ${r} 0 0 1 0 ${r}A${r * 1.5} ${r * 1.5} 0 0 0 0 ${-r}z" fill="${c}" opacity=".45"/></g>`;
};
const stars = (d) => { if (d < .3) return ''; let o = ''; for (let i = 0; i < 44; i++) o += `<circle${i % 4 ? '' : ` class="sky-tw" style="animation-delay:-${i * .37}s"`} cx="${(i * 157 + 40) % 720}" cy="${(i * 83 + 11) % 168}" r="${i % 5 ? 1.2 : 2.1}" opacity="${.4 + (i % 4) * .17}"/>`; return `<g fill="#fff" opacity="${d.toFixed(2)}">${o}</g>`; };
// ดวงเคลื่อนข้ามฟ้า : [x ขึ้น, x ตก, y ขอบฟ้า, y สูงสุด, รัศมี] แยกตามที่ว่างของแต่ละภาพ
const ARC = { SHOP: [176, 532, 96, 38, 25], CITY: [176, 520, 112, 50, 30], NIGHT: [180, 528, 100, 50, 26], SEA: [180, 530, 108, 50, 31], DEVICE: [440, 512, 66, 42, 20], TEAM: [232, 488, 74, 34, 22], TROPHY: [446, 530, 84, 50, 24], PARTY: [336, 384, 62, 44, 21] };
const cut = (s, a, b) => { const i = s.indexOf(a); if (i < 0) return s; const j = b ? s.indexOf(b, i) : i + a.length; return j < 0 ? s : s.slice(0, i) + s.slice(j); };
const FIX = {   // ถอดดวงเดิม และบอกว่าดวงใหม่อยู่หลังอะไร
  SHOP: (s) => cut(s, '<circle cx="545"', '<g transform'), SEA: (s) => cut(s, '<circle cx="360" cy="92"', '<g transform'), CITY: (s) => cut(s, '<g><circle cx="360" cy="112"', '<g transform'), NIGHT: (s) => cut(s, '<circle cx="40" cy="11"', '<g opacity=".55">'),
  PARTY: (s) => { const e = s.split('<g stroke="#fff" stroke-width="3"'); return e.length > 2 ? e.slice(0, 2).join('<g stroke="#fff" stroke-width="3"') + e[2].slice(e[2].indexOf('</g>') + 4) + e.slice(3).map((x) => '<g stroke="#fff" stroke-width="3"' + x).join('') : s; } };
const AT = { DEVICE: '<circle cx="60" cy="60"', TEAM: '<circle cx="360" cy="128"', TROPHY: '<circle cx="360" cy="138" r="104"', PARTY: '<path d="M0 262' };
// ข้อความหน้าปกบังท้องฟ้าส่วนไหน : ถ้าบัง ให้ดวงขึ้นจากขวาของข้อความแทน
function free(L, la, a) {
  const B = la.getBoundingClientRect(); if (!B.width) return a; const s = Math.max(B.width / 720, B.height / 320), x0 = B.left + (B.width - 720 * s) / 2, y0 = B.bottom - 320 * s; let r = 0, b = 0;
  L.querySelectorAll('.t,.ps b,.ps span').forEach((e) => { const g = document.createRange(); g.selectNodeContents(e); const q = g.getBoundingClientRect(); if (!q.width) return; const bot = (q.bottom - y0) / s; if (bot > a[3] - a[4] * 2.3) { r = Math.max(r, (q.right - x0) / s); b = 1; } });
  if (!b) return a; const x = Math.round(r + a[4] * 2.55), f = L.querySelector('form').getBoundingClientRect(), side = f.top < B.bottom - 40 && f.left > B.left + 200 ? (f.left - x0) / s - a[4] * 1.8 : 1e4, vis = (Math.min(B.right, innerWidth) - x0) / s - a[4] * 1.3, end = Math.max(x + 1, Math.min(Math.max(a[1], x + 60), side, vis));
  return x <= a[0] ? a : [Math.min(x, vis), end, Math.min(a[2], a[3] + 26), a[3], a[4]];
}
function draw(k, arc) {
  const n = now(), raw = decodeURIComponent(window.Filler.src(k).split(',').slice(1).join(',')), m = /^<svg[^>]*><defs>([\s\S]*?)<\/defs>\s*<rect width="720" height="320" fill="url\(#(\w+)\)"\/>([\s\S]*)<\/svg>$/.exec(raw); if (!m) return null;
  let defs = m[1], body = (FIX[k] || ((x) => x))(m[3]), d = n.dark;
  if (k === 'NIGHT') { const L = (a, b) => { body = body.split(a).join(mix(b, a, d)); }; L('#17361f', '#8fbf6a'); L('#1f4a2a', '#b7d99a'); L('#12240c', '#d9d2bd'); L('#5d8a45', '#e9f5dc'); if (d < .5) body = body.replace(/opacity="\.17"/g, 'opacity="0"').replace('fill="#ffd56a" opacity=".2"', 'fill="#1c3012" opacity=".1"'); }
  const amb = (s) => n.amb === '#ffffff' ? s : s.replace(/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b/gi, (c) => mul(c, n.amb));
  // ไฟในร้านเปิดตอนมืด
  const LIT = { sB: ['#fff3c4', '#ffd56a'], nB: ['#fff3c4', '#ffd56a'], dW: ['#ffffff', '#e7f1d8'], dL: ['#b6ec3a', '#5fae00'], sP: ['#a6e022', '#5aa800'], pB: ['#ffe08a', '#f2a516'] }, keep = [];
  defs = defs.replace(/<linearGradient id="(\w+)"[\s\S]*?<\/linearGradient>/g, (g, id) => { if (id === m[2]) return ''; if (LIT[id] && d > .3) { const c = g.match(/#[0-9a-f]{6}/gi); g = g.replace(c[0], mix(mul(c[0], n.amb), LIT[id][0], d)).replace(c[1], mix(mul(c[1], n.amb), LIT[id][1], d)); keep.push(g); return ''; } return g; });
  if (k === 'NIGHT' && d > .3) body = body.replace(/#ffd56a|#ffe08a|#ffe9a8/g, (c) => 'rgb(' + rgb(c).join(' ') + ')');
  const a = arc || ARC[k], x = a[0] + (a[1] - a[0]) * n.p, y = a[2] - (a[2] - a[3]) * Math.sin(Math.PI * n.p), sky = `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)})">${orb(n, a[4])}</g>`;
  const i = AT[k] ? body.indexOf(AT[k]) : 0, back = i > 0 ? body.slice(0, i) : '', front = i > 0 ? body.slice(i) : body;
  return { n, svg: `<svg viewBox="0 0 720 320" preserveAspectRatio="xMidYMax slice" width="100%" height="100%" style="display:block;overflow:visible"><defs>${amb(defs)}${keep.join('')}<linearGradient id="skA" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${n.top}"/><stop offset=".85" stop-color="${n.low}"/></linearGradient><linearGradient id="skB" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${n.top}"/><stop offset="1" stop-color="${n.top}" stop-opacity="0"/></linearGradient></defs><rect width="720" height="320" fill="url(#skA)"/>${stars(d)}${amb(back)}${back ? '<rect width="720" height="70" fill="url(#skB)"/>' : ''}${sky}${amb(front)}</svg>` };
}
// ---------- หน้า Login / PIN ----------
let last = null;
function dress(L, la, key) {
  last = [L, la, key]; if (!L || !la || key === 'NONE') { if (la) { la.innerHTML = ''; la.style.cssText = ''; } return; }
  try {
    const u = window.Filler.look(key), k = (window.Filler.list.find((q) => window.Filler.src(q[0]) === u.src) || ['SHOP'])[0], n = now(), arc = free(L, la, ARC[k]), id = k + n.h + arc.map(Math.round);
    if (la.dataset.sky !== id || !la.firstChild) { const r = draw(k, arc); if (!r) return; la.innerHTML = r.svg; la.dataset.sky = id; }
    la.style.backgroundImage = 'none'; la.style.webkitMaskImage = la.style.maskImage = 'none';
    L.style.setProperty('--sky', n.top); L.style.setProperty('--on', lum(n.top) < 150 ? '#fff' : '#1c3012');
  } catch (e) { /* วาดไม่ได้ ใช้ภาพนิ่งเดิมที่ตั้งไว้แล้ว */ }
}
// ---------- ช่องภาพในหน้าปกติ : สีพื้นตามเวลา และดวงเล็กหมุนที่มุม ----------
let was = '';
function tint() { const n = now(), id = n.h + n.slot; if (id !== was) { was = id; document.documentElement.style.setProperty('--slot', n.slot); }
  document.querySelectorAll('#m .hsv,#m .card.fx.mof').forEach((h) => { let o = h.querySelector(':scope>.sky-o'); if (o && o.dataset.h === id) return; if (!o) { o = document.createElement('div'); o.className = 'sky-o'; o.setAttribute('aria-hidden', 'true'); h.append(o); } o.dataset.h = id; o.innerHTML = `<svg viewBox="-50 -50 100 100">${orb(n.day ? n : { ...n, orb: '#f3cf6e' }, 23)}</svg>`; }); }
const css = document.createElement('style'); css.textContent = `@keyframes sky-spin{to{transform:rotate(360deg)}}@keyframes sky-back{to{transform:rotate(-360deg)}}@keyframes sky-breath{0%,100%{transform:scale(.84);opacity:.55}50%{transform:scale(1.06);opacity:1}}@keyframes sky-wave{0%{transform:scale(.46);opacity:0}22%{opacity:.4}100%{transform:scale(1);opacity:0}}@keyframes sky-ray{0%,100%{transform:scale(.95)}50%{transform:scale(1.07)}}@keyframes sky-tw{50%{opacity:.12}}.sky-tw{animation:sky-tw 3.2s ease-in-out infinite}.sky-o{position:absolute;right:4px;top:4px;width:44px;height:44px;pointer-events:none;z-index:0}.sky-o>svg{width:100%;height:100%;display:block}
#m .hsv,#m .card.fx.mof{background-color:var(--slot)!important;transition:background-color 1s}@media(prefers-reduced-motion:reduce){.la [style*=sky-],.sky-o [style*=sky-],.sky-tw{animation:none!important}}`; document.head.append(css);
let t = 0; const run = () => { t = 0; try { tint(); } catch (e) { /* ข้าม */ } }, soon = () => { if (!t) t = requestAnimationFrame(run); };
new MutationObserver(soon).observe(document.body, { childList: true, subtree: true });
const tick = () => { if (document.hidden) return; soon(); if (last && last[0] && last[0].isConnected) dress(...last); };
setInterval(tick, 20000); document.addEventListener('visibilitychange', tick); addEventListener('resize', () => setTimeout(tick, 120)); if (document.fonts) document.fonts.ready.then(tick);
const S = window.Sky = { dress, now, draw, tick, test: null }; soon();
})();
