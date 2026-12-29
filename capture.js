// วาดหน้าสรุปทั้งหน้าเป็นรูปเดียว (PNG) ให้พอดีจอ บันทึก คัดลอก หรือแชร์ได้
(function () {
'use strict';
const K = { bg: '#e9f3dc', ink: '#1b3312', mute: '#4c6040', line: '#e3ebd9', ok: '#3f7d00', warn: '#a35200', bad: '#c02a2a', last: '#b23a08', foc: '#13290a' };
const D = { mute: '#cfe0c0', line: '#345024', ok: '#b6f03c', bad: '#ff9c8c', warn: '#ffc044', last: '#ffb38a' };
const G = { ok: ['#8fd400', '#3f9a00'], warn: ['#ffc044', '#e07b00'], bad: ['#ff7a66', '#c92a2a'], mute: ['#b9cda4', '#86a06b'] }, PB = { ok: '#e3f5c4', warn: '#ffe7c7', bad: '#ffdada', mute: '#edf2e6', foc: '#8fd400' }, TP = { ap: '#7c3aed', sm: '#0277bd', ot: '#5b6b52' };
const W = 460, GAP = 14, PAD = 26, HEAD = 74, IN = 18, FF = "Prompt,'Noto Sans Thai',sans-serif";
function layout(n, tot, h, bh) {   // เลือกจำนวนคอลัมน์ให้รูปใกล้สัดส่วนจอ แล้วให้การ์ดรวมกินที่ว่างที่เหลือ
  if (!n && !tot) return { c: 0, r: 0, w: 1240, H: HEAD + PAD * 2 + bh + 22, span: 0 };
  if (!n) { const c = bh ? 3 : 2; return { c, r: 1, w: PAD * 2 + c * W + (c - 1) * GAP, H: HEAD + PAD * 2 + h + 22 + (bh ? bh + GAP : 0), span: c }; }   // มีแต่ยอดรวม
  let b = null; const q = n + (tot ? 1 : 0);
  for (let c = 1; c <= q; c++) { const r = Math.ceil(q / c), w = PAD * 2 + c * W + (c - 1) * GAP, H = HEAD + PAD * 2 + r * h + (r - 1) * GAP + 22 + (bh ? bh + GAP : 0), s = Math.abs(Math.log(w / H / 1.7)) + (!tot && c * r > q ? .15 : 0); if (!b || s < b.s) b = { c, r, w, H, s }; }
  b.span = tot ? b.c * b.r - n : 0; return b;
}
function draw(o) {
  const RK = o.ranks || [], RH = 52, bh = RK.length ? 60 + Math.max(...RK.map((x) => x.rows.length)) * RH + 8 : 0;
  const hasB = [o.total].concat(o.cards).some((x) => x && x.day.lw), LO = [o.total].concat(o.cards).some((x) => x && x.day.lo) ? 0 : 28, EX = [o.total].concat(o.cards).some((x) => x && x.day.at) ? 24 : 0, rows = Math.max(0, ...[o.total].concat(o.cards).filter(Boolean).map((x) => x.st.length)), mid = Math.max(128, rows * 25), MX = o.cards.some((c) => c && c.mix) ? 74 : 0, h = IN * 2 + 46 + mid + 26 + 58 + 34 + (hasB ? 32 : 0) + 12 + MX + EX - LO, L = layout(o.cards.length, o.total, h, bh);
  const cv = document.createElement('canvas'), k = Math.min(2, Math.sqrt(16e6 / (L.w * L.H))), x = cv.getContext('2d'); cv.width = Math.floor(L.w * k); cv.height = Math.floor(L.H * k); x.scale(k, k); x.textBaseline = 'alphabetic';
  const T = (s, a, b, z, c, w, al, mw) => { x.font = `${w || 400} ${z}px ${FF}`; x.fillStyle = c; x.textAlign = al || 'left'; s = String(s); if (mw && x.measureText(s).width > mw) { while (s.length > 1 && x.measureText(s + '…').width > mw) s = s.slice(0, -1); s += '…'; } x.fillText(s, a, b); return x.measureText(s).width; };
  const R = (a, b, w, H, r, c) => { x.fillStyle = c; x.beginPath(); r = Math.min(r, w / 2, H / 2); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + H, r); x.arcTo(a + w, b + H, a, b + H, r); x.arcTo(a, b + H, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); x.fill(); };
  // ชื่อ + ป้ายสี Staff Type ต่อท้าย
  const nameT = (s, tp, a, b, z, c, mw) => { if (!tp) return T(s, a, b, z, c, 700, 'left', mw); const f = z > 16 ? 10 : 9, H = f + 5; x.font = `600 ${f}px ${FF}`; const pw = x.measureText(tp[0]).width + 10; x.font = `700 ${z}px ${FF}`; const w = T(s, a, b, z, c, 700, 'left', Math.max(40, mw - pw - 6)); const Y = b - z * .33; R(a + w + 6, Y - H / 2, pw, H, 4, TP[tp[1]]); T(tp[0], a + w + 6 + pw / 2, Y + f * .36, f, '#fff', 600, 'center'); };
  const ln = (a, b, c, d, s, w, cap) => { x.strokeStyle = s; x.lineWidth = w; x.lineCap = cap || 'butt'; x.beginPath(); x.moveTo(a, b); x.lineTo(c, d); x.stroke(); };
  function chart(c, a, b, w, dk, H = 58) {
    const y = c.day, C = dk ? { ...K, ...D } : K, n = y.v.length, s = w / n, Y = b + H, col = (i) => a + s * i + s / 2; ln(a, Y, a + w, Y, dk ? '#4d6b3a' : '#c9d8b8', 1);
    y.v.forEach((v, i) => { if (v == null) return; const z = v < 0 ? 3 : v / y.mx * H; if (z > 0) R(col(i) - s * .36, Y - z, s * .72, z, Math.min(3, z / 2), v < 0 ? C.bad : i === y.last ? (dk ? '#8fd400' : '#5fae00') : dk ? '#6f9a3e' : '#b7d59b'); });
    if (y.hasB) { x.strokeStyle = dk ? '#ff9a5c' : '#d9480f'; x.lineWidth = 1.6; x.lineJoin = 'round'; x.beginPath(); let f = 1; y.w.forEach((v, i) => { if (v == null) return; const q = Y - 2 - Math.max(0, v) / (y.mw || y.mx) * (H - 4); f ? x.moveTo(col(i), q) : x.lineTo(col(i), q); f = 0; }); x.stroke(); }
    const up = (s2, X, top, c2) => { if (s2 === '') return; x.save(); x.translate(X + 3.6, top); x.rotate(-Math.PI / 2); T(s2, 0, 0, 10, c2, 600, 'right'); x.restore(); };
    if (y.at) y.at.forEach((t, i) => { if (!t) return; x.save(); x.translate(col(i) + 3.2, Y - Math.max(0, y.v[i]) / y.mx * H - 3); x.rotate(-Math.PI / 2); x.font = `700 9px ${FF}`; x.textAlign = 'left'; x.lineWidth = 2.5; x.lineJoin = 'round'; x.strokeStyle = dk ? K.ink : '#fff'; x.strokeText(t, 0, 0); x.fillStyle = dk ? '#a9ceff' : '#1f5fbf'; x.fillText(t, 0, 0); x.restore(); });
    y.v.forEach((v, i) => { up(y.lo ? y.lo[i] : '', col(i), Y + 4, !v ? (dk ? '#8ea67d' : '#93a386') : v < 0 ? C.bad : C.ok); if (y.lw) up(y.lw[i], col(i), Y + 36, C.last); T(i + 1, col(i), Y + (y.lo ? 34 : 6) + (y.lw ? 32 : 0) + 8, 9, v == null ? (dk ? '#8ea67d' : '#93a386') : dk ? '#fff' : K.ink, 400, 'center'); });
  }
  // โดนัทสัดส่วน Year / Free
  function mixDonut(m, cx, cy, r, lw, z, sub) { const s0 = -Math.PI / 2, e = s0 + m.py * Math.PI * 2, g = m.py > 0 && m.pf > 0 ? .035 : 0; x.lineWidth = lw; x.lineCap = 'butt'; [[s0 + g, e - g, '#3f7d00'], [e + g, s0 + Math.PI * 2 - g, '#f2a516']].forEach(([p, q, k2]) => { if (q > p) { x.strokeStyle = k2; x.beginPath(); x.arc(cx, cy, r, p, q); x.stroke(); } }); T(Math.round(m.py * 100) + '%', cx, cy + (sub ? 3 : z * .36), z, K.ink, 700, 'center'); if (sub) T(sub, cx, cy + 20, 12, K.mute, 400, 'center'); }
  const pct = (v) => (v * 100).toFixed(1) + '%', num = (v) => Number(v).toLocaleString('en-US');
  function mixRows(m, a, b, w, z, gap) { [['Year', m.py, m.y, '#3f7d00', m.ry], ['Free', m.pf, m.f, '#f2a516', m.rf]].forEach(([t, v, n, k2, rv], i) => { const y = b + i * gap; R(a, y - z * .8, 11, 11, 3, k2); T(t, a + 19, y, z, K.mute); T(pct(v), a + w * .46, y, z + 1, K.ink, 700, 'right'); T(n, a + w * .68, y, z, K.mute, 400, 'right'); T(rv, a + w, y, z - 1, '#93a386', 400, 'right'); }); }
  function tile(c, a, b, w, dk) {
    const C = dk ? { ...K, ...D, ink: '#fff' } : K; R(a, b, w, h, 18, dk ? K.ink : '#fff'); let pw = 0;
    if (c.pill) { x.font = `600 13px ${FF}`; pw = x.measureText(c.pill[0]).width + 20; R(a + w - IN - pw, b + IN, pw, 24, 12, PB[c.pill[1]]); T(c.pill[0], a + w - IN - pw / 2, b + IN + 17, 13, K[c.pill[1]], 600, 'center'); }
    nameT(c.name, c.tp, a + IN, b + IN + 18, 18, C.ink, w - IN * 2 - pw - 10); if (c.sub) T(c.sub, a + IN, b + IN + 37, 12, C.mute, 400, 'left', w - IN * 2 - pw - 10);
    const wide = w > W * 1.5, bw = wide ? W - IN * 2 : w - IN * 2, my = b + IN + 46, cx = a + IN + 62, cy = wide ? b + h / 2 + 10 : my + mid / 2, r = 52;
    x.lineWidth = 13; x.lineCap = 'butt'; x.strokeStyle = dk ? '#345024' : '#e9efe2'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.stroke();
    if (c.d.f > 0) { const g = x.createLinearGradient(cx - r, cy - r, cx + r, cy + r); g.addColorStop(0, G[c.d.col][0]); g.addColorStop(1, G[c.d.col][1]); x.strokeStyle = g; x.lineCap = c.d.f > 99.5 ? 'butt' : 'round'; x.beginPath(); x.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.min(100, c.d.f) / 100 * Math.PI * 2); x.stroke(); }
    if (c.d.tick != null) { const t = c.d.tick * Math.PI * 2 - Math.PI / 2; ln(cx + Math.cos(t) * 44, cy + Math.sin(t) * 44, cx + Math.cos(t) * 60, cy + Math.sin(t) * 60, C.ink, 3.5, 'round'); }
    T(c.d.v, cx, cy + (c.d.sub ? 5 : 8), c.d.v.length > 6 ? 17 : c.d.v.length > 5 ? 20 : 23, C.ink, 700, 'center'); if (c.d.sub) T(c.d.sub, cx, cy + 21, 11, C.mute, 400, 'center');
    const sx = a + IN + 142, sr = a + IN + bw, y0 = cy - c.st.length * 25 / 2;
    c.st.forEach(([t, v, q], i) => { const y = y0 + i * 25; T(t, sx, y + 17, 13, C.mute); T(v, sr, y + 17, q === 'lo' ? 13 : 14, q === 'lo' ? C.mute : q ? C[q] : C.ink, q === 'lo' ? 400 : 700, 'right', sr - sx - 60); if (i < c.st.length - 1) ln(sx, y + 25, sr, y + 25, C.line, 1); });
    if (wide) { const X = a + W + 14, cw = w - W - 14 - IN, H = h - IN * 2 - 74 - 46 - (hasB ? 32 : 0) - EX + LO, y = b + IN + 70 + EX; T('รายวัน ' + c.day.t, X, y - 12 - EX, 13, C.mute, 600); chart(c, X, y, cw, dk, H); }
    else { if (c.mix) { ln(a + IN, my + mid + 6, a + w - IN, my + mid + 6, C.line, 1); mixDonut(c.mix, cx, my + mid + 41, 23, 9, 13); mixRows(c.mix, a + IN + 100, my + mid + 34, sr - a - IN - 100, 13, 22); } const z = my + mid + MX; T('รายวัน ' + c.day.t, a + IN, z + 16, 12, C.mute, 600); chart(c, a + IN, z + 24 + EX, w - IN * 2, dk); }
  }
  R(0, 0, L.w, L.H, 0, K.bg); T(o.title, PAD, PAD + 26, 27, K.ink, 700); T(o.sub, PAD, PAD + 50, 14, K.mute); T('Shop Performance', L.w - PAD, PAD + 26, 17, K.ink, 700, 'right');
  const at = (i) => [PAD + (i % L.c) * (W + GAP), PAD + HEAD + Math.floor(i / L.c) * (h + GAP)];
  if (o.total) tile(o.total, ...at(0), L.span * W + (L.span - 1) * GAP, true); o.cards.forEach((c, i) => tile(c, ...at(i + L.span), W));
  const used = L.span + o.cards.length, free = L.c && o.cards.length ? (L.c - used % L.c) % L.c : 0;   // ช่องว่างท้ายแถวสุดท้าย : ใส่ภาพเต็มช่อง ตัดขอบให้พอดี จุดเด่นอยู่กลางภาพ
  if (free && o.pic) { const [a, b] = at(used), w = free * W + (free - 1) * GAP, I = o.pic, s = Math.max(w / I.width, h / I.height), sw = w / s, sh = h / s; x.save(); R(a, b, w, h, 18, '#fff'); x.clip(); x.drawImage(I, (I.width - sw) / 2, (I.height - sh) / 2, sw, sh, a, b, w, h); x.restore(); }
  if (bh) {   // Top 5 / Bottom 5
    const y0 = PAD + HEAD + (L.r ? L.r * (h + GAP) : 0), mw = o.mix ? 330 : 0, pw = (L.w - PAD * 2 - (RK.length - 1) * GAP - (mw ? mw + GAP : 0)) / RK.length, BC = { ok: '#5fae00', warn: '#e58a00', bad: '#d23b3b', mute: '#86a06b' };
    if (mw) { R(PAD, y0, mw, bh, 18, '#fff'); T('Free vs Year', PAD + IN, y0 + 36, 20, K.ink, 700); mixDonut(o.mix, PAD + mw / 2, y0 + 56 + (bh - 130) / 2, Math.min(74, (bh - 150) / 2 + 8), 20, 27, 'Year'); mixRows(o.mix, PAD + 28, y0 + bh - 48, mw - 56, 15, 27); }
    RK.forEach((q, i) => { const X = PAD + (mw ? mw + GAP : 0) + i * (pw + GAP), e = X + pw - IN; R(X, y0, pw, bh, 18, '#fff'); const tw = T(q.title, X + IN, y0 + 36, 20, q.bad ? K.bad : K.ink, 700); T(q.sub, e, y0 + 35, 13, K.mute, 400, 'right', pw - IN * 2 - tw - 16);
      q.rows.forEach((v, j) => { const y = y0 + 56 + j * RH, vw = pw < 440 ? 96 : 150, bx = X + IN + 46, bw = e - vw - bx - 12; if (j) ln(X + IN, y - 3, e, y - 3, K.line, 1);
        R(X + IN, y + 6, 34, 32, 10, v.bad ? '#ffdada' : v.no <= 3 ? '#8fd400' : '#edf2e6'); T(v.no, X + IN + 17, y + 27, 14, v.bad ? '#a51f1f' : K.ink, 700, 'center');
        x.font = `400 13px ${FF}`; if (pw < 330) v = { ...v, sub: '' }; const sw = v.sub ? Math.min(x.measureText(v.sub).width, bw * .45) : 0; nameT(v.name, v.tp, bx, y + 18, 15, K.ink, bw - sw - 12); if (v.sub) T(v.sub, bx + bw, y + 18, 13, v.rm ? K.bad : K.mute, 400, 'right', bw * .45);
        R(bx, y + 28, bw, 9, 5, '#d9e4cc'); if (v.f > 0) R(bx, y + 28, Math.max(5, bw * v.f / 100), 9, 5, BC[v.col]); if (v.tick != null) R(bx + bw * v.tick - 1.5, y + 25, 3, 15, 1.5, K.ink);
        T(v.val, e, y + 19, 18, v.bad ? K.bad : K.ink, 700, 'right'); T(v.vs, e, y + 37, 12, K.mute, 400, 'right', vw); }); });
  }
  T(o.note, PAD, L.H - PAD + 6, 12, K.mute); if (window.Watermark) window.Watermark.paint(x, L.w, L.H); return cv;
}
const loadPic = () => new Promise((ok) => { const u = window.Filler && window.Filler.pic(); if (!u) return ok(null); const i = new Image(); i.onload = () => ok(i.width ? i : null); i.onerror = () => ok(null); setTimeout(() => ok(null), 4000); i.src = u; });
async function open(o) {
  if (!o.total && o.cards.length) o = { ...o, pic: await loadPic() };
  try { await Promise.all([400, 600, 700].map((w) => document.fonts.load(`${w} 16px Prompt`, 'กA1'))); } catch (e) { /* ใช้ฟอนต์สำรอง */ }
  const cv = draw(o), back = document.activeElement, box = document.createElement('div'); box.className = 'shot'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'รูปสรุป');
  const blob = await new Promise((a, b) => cv.toBlob((x) => x ? a(x) : b(new Error('สร้างรูปไม่สำเร็จ')), 'image/png')), file = new File([blob], o.file, { type: 'image/png' });
  const nat = window.SaveFile.native(blob, o.file), share = !nat && navigator.canShare && navigator.canShare({ files: [file] }), copy = window.ClipboardItem && navigator.clipboard && navigator.clipboard.write;
  box.innerHTML = `<div class="row"><button class="b go" data-x="save">${nat ? 'บันทึก / ส่งต่อ' : 'บันทึกรูป'}</button>${copy ? '<button class="b" data-x="copy">คัดลอกรูป</button>' : ''}${share ? '<button class="b" data-x="share">แชร์</button>' : ''}<button class="b" data-x="close" style="margin-left:auto">ปิด</button></div>`; cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', o.title); box.append(cv); document.body.append(box); document.body.style.overflow = 'hidden';
  const close = () => { box.remove(); document.body.style.overflow = ''; document.removeEventListener('keydown', key); if (back) back.focus(); }, key = (e) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', key);
  box.onclick = async (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const t = b.dataset.x; if (t === 'close') return close();
    try { if (t === 'save') await window.SaveFile.save(blob, o.file, 1); else if (t === 'copy') { await navigator.clipboard.write([new window.ClipboardItem({ 'image/png': blob })]); b.textContent = 'คัดลอกแล้ว'; } else await navigator.share({ files: [file] }); }
    catch (x) { if (x.name !== 'AbortError') b.textContent = 'ทำไม่สำเร็จ ใช้บันทึกรูปแทน'; } };
  box.querySelector('[data-x=save]').focus();
}
window.ShopCapture = { open };
})();
