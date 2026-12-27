// เมนู รายบุคคล : Area > สาขา > ชื่อพนักงาน > การ์ดวงแหวนครบทุก Product (ใช้ข้อมูล สูตร และการ์ดชุดเดียวกับหน้าอื่น)
(function () {
'use strict';
window.PersonPage = async function (m, alive, K) {
  const { st, me, esc, nf, dt, opt, areaT, bname, tpB, rmk, tabs, onTabs, $, $$ } = K, L = K.products.filter((p) => p.active), live = K.live(), pr0 = K.period(), again = K.again;
  if (st.l && !live.some((b) => b.code === st.l)) st.l = ''; if (!st.l && live.length === 1) st.l = live[0].code;
  if (st.l) st.a = (live.find((b) => b.code === st.l) || {}).area || '-'; else st.u = '';
  const bn = (c) => bname((live.find((b) => b.code === c) || { name: c }).name), locs = live.filter((b) => !st.a || (b.area || '-') === st.a);
  const M = await K.staffM(pr0.to); if (!alive()) return;
  let P0 = M.l.filter((x) => x.location_code === st.l).map((x) => ({ id: x.main_id, label: x.user_name, pin: x.pin, tp: x.tag || '', rm: x.remark || '' }));
  const head = () => `<header class="row sp"><div><h1>รายบุคคล</h1><div class="mute">สะสม ${dt(pr0.from)} ถึง ${dt(pr0.to)}</div></div>${K.mbar()}</header>${K.areas().length > 1 ? tabs(st.a) : ''}
    <div class="ppf"><label class="f">สาขา<select id="pl">${opt([['', 'เลือกสาขา']].concat(locs.map((b) => [b.code, b.code + ' ' + bname(b.name)])), st.l)}</select></label><label class="f">พนักงาน<select id="pu"${st.l ? '' : ' disabled'}>${opt([['', st.l ? 'เลือกพนักงาน' : 'เลือกสาขาก่อน']].concat(P0.map((x) => [x.id, x.label + (x.tp ? ' · ' + x.tp : '')])), st.u)}</select></label><label class="f">ค้นหา<input id="pq" type="search" autocomplete="off" placeholder="ชื่อ หรือ PIN จากทุก Area"></label></div><div id="pr" class="ppn" hidden></div>`;
  const pick = (u, l) => { if (l) st.l = l; st.u = u || ''; again(); };
  const wire = () => {
    onTabs(m, (v) => { st.a = v; st.l = st.u = ''; again(); }); $('#mo').onchange = (e) => { st.m = e.target.value; again(); };
    $('#pl').onchange = (e) => { st.l = e.target.value; st.u = ''; again(); }; $('#pu').onchange = (e) => pick(e.target.value);
    $('#pq').oninput = (e) => { const q = e.target.value.trim().toLowerCase(), o = $('#pr'), R = q.length < 2 ? [] : M.l.filter((x) => (x.user_name + ' ' + (x.pin || '')).toLowerCase().includes(q)).slice(0, 12); o.hidden = q.length < 2;
      o.innerHTML = R.length ? R.map((x) => `<button data-f="${esc(x.main_id)}" data-l="${esc(x.location_code)}"><b>${esc(x.user_name)}${tpB(x.tag)}</b><span>${esc(areaT(x.area))} › ${esc(bn(x.location_code))}</span></button>`).join('') : '<span class="mute">ไม่พบชื่อหรือ PIN นี้</span>';
      $$('[data-f]', o).forEach((b) => b.onclick = () => pick(b.dataset.f, b.dataset.l)); };
    $$('[data-u]', m).forEach((b) => b.onclick = () => { pick(b.dataset.u); scrollTo(0, 0); });
  };
  if (!st.l) { m.innerHTML = head() + `<div class="card">เลือก${K.areas().length > 1 ? ' Area แล้วเลือก' : ''}สาขา เพื่อดูรายชื่อพนักงาน หรือค้นหาจากชื่อ / PIN ได้เลย</div>`; return wire(); }
  if (!K.quiet) { m.innerHTML = head() + '<p class="wait">กำลังโหลด…</p>'; wire(); }

  const D = await Promise.all(L.map((p) => Promise.all([K.pull(p, { g: 'STAFF', l: st.l }), (() => { const w = K.period(p); return K.rep({ p_product: p.id, p_location: st.l, p_group: 'BRANCH', p_from: w.from, p_to: w.to }); })()]).then(([d, b]) => ({ p, d, b: b[0] || null, rows: d.cur.filter((x) => +x.den || +x.num || +x.amount) })))); if (!alive()) return;
  // คนที่ขายในสาขานี้แต่รายชื่ออยู่สาขาอื่น นับรวมด้วย
  const has = new Set(P0.map((x) => x.id)); D.forEach((x) => x.rows.forEach((r) => { const id = r.key.slice(0, r.key.lastIndexOf('@')); if (!has.has(id)) { has.add(id); P0.push({ id, label: r.label, pin: r.pin, tp: r.tp || '', rm: r.rm || '' }); } }));
  P0.sort((a, b) => a.label.localeCompare(b.label)); const N = P0.length;
  D.forEach((x) => { const { p, rows } = x; x.key = K.rkKey(p, rows); x.rank = K.ranked(p, rows, 'STAFF', x.key).map((r) => r.key); x.v = (r) => K.nR(p) && K.adm() ? +r.amount : +r.den; x.sum = rows.reduce((a, r) => a + x.v(r), 0); });
  const pct = (p) => p.target_unit === 'PCT';
  // หนึ่งการ์ดของหนึ่งคน
  const one = (x, u) => {
    const { p, d, b } = x, k = u.id + '@' + st.l, r = d.cur.find((q) => q.key === k) || { key: k, num: 0, den: 0, amount: 0, paid: 0, pct: null, target: pct(p) && b && K.goalAt(p, 'STAFF') ? b.target : null, share: 0, ...(K.goalAt(p, 'STAFF') ? {} : { po: 1, up: 'สาขา', atr: null }), ...(me.dev ? {} : { hid: 1 }) }, o = { k, name: p.name, base: 'สาขา', da: d.da[k], db: d.db[k], mix: K.isCare(p) ? K.mixOf(r, d.y[k]) : null, stop: 1 }, w = K.view(p, r, d.old[k], d.pr, o), c = K.calc(p, r, d.old[k], d.pr), i = x.rank.indexOf(k);
    if (!r.po && K.nR(p) && c.pct == null) { const s = x.sum > 0 ? x.v(r) / x.sum : 0; w.pill = null; w.d = { ...w.d, f: s * 100, col: 'ok' }; if (K.noM(p)) w.d = { ...w.d, v: K.pc(s), sub: 'ของสาขา' }; else w.st = [['สัดส่วน', K.pc(s) + ' ของสาขา']].concat(w.st.filter(Boolean)); }
    if (pct(p) && r.pct == null && !r.po) w.pill = ['ยังไม่มียอดเครื่อง', 'mute'];
    w.st = w.st.filter((q) => q && !(q[0] === 'MoM' && c.mom == null)).concat([K.noM(p) ? null : pct(p) ? [r.po ? '%ATR ของสาขา' : 'เฉลี่ยสาขา', b && b.pct != null ? K.pv(p, +b.pct) : '–'] : ['เฉลี่ยต่อคน', N ? K.mq(p, K.nR(p) ? K.bT(Math.round(x.sum / N)) : nf(x.sum / N, 1) + ' ' + K.unit(p)) : '–', '', p.target_unit === 'UNIT' ? '' : 1], ['อันดับในสาขา', i >= 0 ? `${i + 1} / ${x.rank.length}` : pct(p) && +r.den ? `ขายไม่ถึง ${K.MINQ} เครื่อง` : '–']].filter(Boolean));
    return { a: [p, r, d.old[k], d.a[k], d.b[k], d.pr, { ...o, w }], p, r, k: pct(p) && c.t && c.pct != null ? c.pct / c.t : null, t: pct(p) && r.target != null, sm: i < 0 };
  };
  const sumOf = (u) => { const C = D.map((x) => one(x, u)), T = C.filter((c) => c.t), R = T.filter((c) => c.k != null && !c.sm).sort((a, b) => b.k - a.k), low = R[R.length - 1]; return { C, T, hit: T.filter((c) => c.k >= 1).length, best: R[0] && (R[0].k >= 1 || R.length > 1) ? R[0].p.name : '–', low: low && low.k < 1 ? low.p.name : low ? 'ถึงเป้าครบ' : '–' }; };
  const u = P0.find((x) => x.id === st.u), i = P0.indexOf(u); if (!u) st.u = '';
  if (!u) {
    m.innerHTML = head() + `<div class="card"><div class="row sp"><h2>${esc(bn(st.l))}</h2><span class="mute">${nf(N)} คน · กดชื่อเพื่อดูทุก Product</span></div>${N ? `<div class="ppn">${P0.map((x) => { const s = sumOf(x); return `<button data-u="${esc(x.id)}"><b>${esc(x.label)}${tpB(x.tp)}</b>${rmk(x)}<span>${s.T.length ? `ถึงเป้า ${s.hit} จาก ${s.T.length}` : 'PIN ' + esc(x.pin || '–')}</span></button>`; }).join('')}</div>` : '<div class="mute">ยังไม่มีรายชื่อหรือยอดของสาขานี้</div>'}</div><div class="mute">${esc(K.HID)}</div>`; return wire();
  }
  const S = sumOf(u), nav = (n) => P0[(i + n + N) % N];
  m.innerHTML = head() + `<div class="crumb">${K.areas().length > 1 ? `<button data-pc="a">${esc(areaT(st.a))}</button><span>›</span>` : ''}<button data-pc="l">${esc(bn(st.l))}</button><span>›</span><b>${esc(u.label)}</b></div>
  <section class="card total pph"><div class="row sp"><div><div class="name">${esc(u.label)}${tpB(u.tp)}</div>${rmk(u)}<div class="mute">PIN ${esc(u.pin || '–')} · ${esc(areaT(st.a))} › ${esc(bn(st.l))}</div></div><div class="row">${N > 1 ? `<button class="b" data-u="${esc(nav(-1).id)}" aria-label="คนก่อนหน้า ${esc(nav(-1).label)}">‹ ก่อนหน้า</button><button class="b" data-u="${esc(nav(1).id)}" aria-label="คนถัดไป ${esc(nav(1).label)}">ถัดไป ›</button>` : ''}<button class="b go" id="cp">Capture</button></div></div>
  <div class="ppk"><div><b>${S.T.length ? `${S.hit} / ${S.T.length}` : '–'}</b><span>Product ถึงเป้า</span></div><div><b>${esc(S.best)}</b><span>เด่นสุด</span></div><div><b>${esc(S.low)}</b><span>ควรช่วยก่อน</span></div></div></section>
  <div class="grid">${S.C.map((c) => K.card(...c.a)).join('')}</div><div class="mute">วงแหวน = ผลงานจริง · ขีดบนวงแหวน = เป้า % ของสาขา · ${esc(L.filter((p) => !K.goalAt(p, 'STAFF')).map((p) => p.name).join(', '))} = สัดส่วนต่อยอดของสาขา · นับเฉพาะยอดที่ขายในสาขานี้ · อันดับ % ไม่รวมคนที่ขายไม่ถึง ${K.MINQ} เครื่อง</div>${L.some(K.isCare) ? K.CN : ''}`;
  wire(); $$('[data-pc]', m).forEach((b) => b.onclick = () => { st.u = ''; if (b.dataset.pc === 'a') st.l = ''; again(); });
  $('#cp').onclick = (e) => K.shot(e.target, () => window.ShopCapture.open({ title: `${u.label}${u.tp ? ' · ' + u.tp : ''} · ${bn(st.l)}`, sub: `สะสม ${dt(pr0.from)} ถึง ${dt(pr0.to)} · ถึงเป้า ${S.hit} จาก ${S.T.length} Product`, cards: S.C.map((c) => K.snap(...c.a)), note: 'วงแหวน = ผลงานจริง · ขีด = เป้า · สีเขียว = เดือนนี้ · สีส้ม = เดือนก่อน', file: `Staff_${u.label.replace(/[^\w\u0E00-\u0E7F]+/g, '_')}_${pr0.to}.png` }));
};
})();
