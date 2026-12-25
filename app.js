(function () {
'use strict';
const C = window.AIS_CONFIG, sb = window.supabase.createClient(C.url, C.key);
const $ = (s, r) => (r || document).querySelector(s), $$ = (s, r) => [...(r || document).querySelectorAll(s)], app = $('#app');
const esc = (v) => String(v == null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (n, d) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: d || 0, maximumFractionDigits: d || 0 });
const pc = (x) => x == null ? '–' : (x * 100).toFixed(1) + '%';
const MN = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
const pad = (n) => (n < 10 ? '0' : '') + n, dim = (y, m) => new Date(Date.UTC(y, m, 0)).getUTCDate();
const iso = (y, m, d) => y + '-' + pad(m) + '-' + pad(d), P = (s) => s.split('-').map(Number);
const dt = (s) => { if (!s) return '–'; const [y, m, d] = P(s.slice(0, 10)); return d + ' ' + MN[m - 1] + ' ' + y; };
const today = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
const back = (s) => { let [y, m, d] = P(s); if (--m < 1) { m = 12; y--; } return iso(y, m, Math.min(d, dim(y, m))); };   // วันเดียวกันเดือนก่อน
const addD = (s, n) => new Date(Date.parse(s + 'T00:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const chunk = (a, n) => { const o = []; for (let i = 0; i < a.length; i += n) o.push(a.slice(i, i + n)); return o; };
let me, info, products = [], series = [], branches = [], page = 'home', seq = 0;
const st = { p: null, s: '', g: 'AREA', a: '', r: '', l: '', m: '' };

let tt; function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', err ? 7000 : 3000); }
const msg = (e) => /JWT|expired/i.test(e.message) ? 'หมดเวลาใช้งาน กรุณาเข้าสู่ระบบใหม่' : /fetch|network/i.test(e.message) ? 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง' : /row-level|permission/i.test(e.message) ? 'ไม่มีสิทธิ์ทำรายการนี้' : e.message;
const ok = (r) => { if (r.error) throw r.error; return r.data; };
// อ่านให้ครบทุกแถว (เซิร์ฟเวอร์ส่งครั้งละไม่เกิน 1,000)
async function all(mk) { let o = [], i = 0, d; do { d = ok(await mk().range(i, i + 999)); o = o.concat(d); i += 1000; } while (d.length === 1000); return o; }
const args = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
const rep = (o) => all(() => sb.rpc('report', args(o)).order('key'));
const days = (o) => all(() => sb.rpc('report_days', args(o)).order('key').order('sale_date'));
const seg = (list, on, act) => `<div class="row">${list.map(([v, n]) => `<button class="b" data-${act}="${esc(v)}" aria-pressed="${v === on}">${esc(n)}</button>`).join('')}</div>`;
const opt = (l, on) => l.map(([v, n]) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(n)}</option>`).join('');
const prod = (id) => products.find((x) => x.id === id), ser = (id) => series.filter((x) => x.product_id === id);
const regs = () => [...new Set(branches.filter((b) => b.status === 'ACTIVE' || b.status === 'CLOSED').map((b) => b.file_region || b.region_code).filter(Boolean))].sort();
const areaT = (a) => !a || a === '-' ? 'ยังไม่ระบุ Area' : /^\d+$/.test(a) ? 'Area ' + a : a, bySort = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const areas = () => { const l = branches.filter((b) => b.status === 'ACTIVE' || b.status === 'CLOSED'); return [...new Set(l.map((b) => b.area).filter(Boolean))].sort(bySort).concat(l.some((b) => !b.area) ? ['-'] : []); };
const live = () => branches.filter((b) => b.status === 'ACTIVE');
const bname = (n) => n.replace(/^เอไอเอสช็อป\s*/, '').replace(/^เอไอเอสเซเรเนดคลับ/, 'Serenade').replace(/^เอไอเอสช็อปและเซเรเนด คลับ/, 'Shop+Serenade');
const months = () => { const o = []; let [y, m] = P(info.from), [ty, tm] = P(today()); while (y < ty || (y === ty && m <= tm)) { o.unshift([iso(y, m, 1), MN[m - 1] + ' ' + y]); if (++m > 12) { m = 1; y++; } } return o.length ? o : [[info.from, dt(info.from)]]; };
// Care Plus ใช้ถึงวันที่ที่มีครบทั้งไฟล์ Care และไฟล์ขาย เพื่อให้ตัวตั้งกับตัวหารเป็นช่วงเดียวกัน
const period = (p) => { const [y, m] = P(st.m), end = iso(y, m, dim(y, m)), day = info.daily || today(), last = p && p.method === 'CARE_ATTACH' && info.care && info.care < day ? info.care : day; return { from: st.m, to: last < st.m ? st.m : last < end ? last : end, dim: dim(y, m) }; };

// ---------- เข้าสู่ระบบ ----------
function login(note) {
  app.innerHTML = `<div class="login"><section class="hero"><div class="dots" aria-hidden="true"><i style="width:120px;height:120px;background:conic-gradient(#8fd400 72%,#2f4d23 0)"></i><i style="width:80px;height:80px;background:conic-gradient(#ffb454 46%,#2f4d23 0)"></i><i style="width:56px;height:56px;background:conic-gradient(#b6f03c 88%,#2f4d23 0)"></i></div><div><div class="t">AIS Shop<br>Performance</div><div>Trade-in · Care Plus · Tablet · Finance · Smart Watch</div></div></section>
  <form id="lf"><div><h1>เข้าสู่ระบบ</h1><div class="mute">ใช้บัญชีที่ Admin เปิดสิทธิ์ให้</div></div>${note ? `<div class="bad">${esc(note)}</div>` : ''}
  <label class="f">อีเมล<input name="e" type="email" autocomplete="username" required></label><label class="f">รหัสผ่าน<input name="p" type="password" autocomplete="current-password" required></label><button class="b go">เข้าใช้งาน</button></form></div>`;
  $('#lf').onsubmit = async (e) => { e.preventDefault(); const b = $('button', e.target); b.disabled = true;
    const r = await sb.auth.signInWithPassword({ email: e.target.e.value.trim(), password: e.target.p.value });
    if (r.error) { b.disabled = false; return toast(/invalid/i.test(r.error.message) ? 'อีเมลหรือรหัสผ่านไม่ถูกต้อง' : msg(r.error), 1); } boot(); };
}
function newPass(first) {
  app.innerHTML = `<div class="wrap" style="max-width:460px"><form class="card" id="pf"><h1>${first ? 'ตั้งรหัสผ่านใหม่' : 'เปลี่ยนรหัสผ่าน'}</h1><div class="mute">อย่างน้อย 10 ตัวอักษร</div><label class="f">รหัสผ่านใหม่<input name="a" type="password" autocomplete="new-password" minlength="10" required></label><label class="f">พิมพ์อีกครั้ง<input name="b" type="password" autocomplete="new-password" minlength="10" required></label><button class="b go">บันทึก</button>${first ? '' : '<button type="button" class="b" id="cx">ยกเลิก</button>'}</form></div>`;
  if ($('#cx')) $('#cx').onclick = () => go('home');
  $('#pf').onsubmit = async (e) => { e.preventDefault(); const f = e.target; if (f.a.value !== f.b.value) return toast('รหัสผ่านไม่ตรงกัน', 1);
    const r = await sb.auth.updateUser({ password: f.a.value, data: { must_change: false } }); if (r.error) return toast(msg(r.error), 1); toast('เปลี่ยนรหัสผ่านแล้ว'); boot(); };
}
async function boot() {
  try {
    const { data: { session } } = await sb.auth.getSession(); if (!session) return login();
    me = ok(await sb.rpc('my_access')); if (!me) { await sb.auth.signOut(); return login('บัญชีนี้ยังไม่ได้รับสิทธิ์ กรุณาติดต่อ Admin'); }
    if (session.user.user_metadata && session.user.user_metadata.must_change) return newPass(1);
    await master(); st.m = st.m || months()[0][0]; if (info.daily && info.daily < st.m) st.m = info.daily.slice(0, 8) + '01';
    if (!months().some((x) => x[0] === st.m)) st.m = months()[0][0];
    st.p = st.p || (products[0] || {}).id; go(page);
  } catch (e) { app.innerHTML = `<div class="wrap"><div class="card"><h2>โหลดไม่สำเร็จ</h2><div>${esc(msg(e))}</div><button class="b go" id="rt">ลองใหม่</button></div></div>`; $('#rt').onclick = boot; }
}
async function master() {
  const r = await Promise.all([sb.rpc('data_info'), sb.from('products').select('*').order('sort'), sb.from('product_series').select('*').order('sort'), sb.from('branches').select('*').order('code').limit(1000)]);
  info = ok(r[0]); products = ok(r[1]).filter((x) => x.active || me.role === 'ADMIN'); series = ok(r[2]); branches = ok(r[3]);
}

// ---------- โครงหน้า ----------
const PAGES = { home: ['หน้าแรก', home], dash: ['Dashboard', dash], report: ['Report', report], load: ['โหลดไฟล์', load, 1], branch: ['สาขา', branchPage, 1], product: ['สินค้า', productPage, 1], target: ['เป้า', targetPage, 1], user: ['ผู้ใช้', userPage, 1] };
function go(p) {
  page = PAGES[p] && (!PAGES[p][2] || me.role === 'ADMIN') ? p : 'home'; const id = ++seq;
  app.innerHTML = `<div class="wrap"><nav aria-label="เมนูหลัก"><b>AIS Shop</b>${Object.entries(PAGES).filter(([, v]) => !v[2] || me.role === 'ADMIN').map(([k, v]) => `<button data-go="${k}"${k === page ? ' aria-current="page"' : ''}>${v[0]}</button>`).join('')}<button class="who" data-acc="pw">เปลี่ยนรหัส</button><button data-acc="out">ออก</button></nav><main id="m" class="wrap" style="padding:0"><p class="wait">กำลังโหลด…</p></main></div>`;
  $$('[data-go]').forEach((b) => b.onclick = () => go(b.dataset.go)); $('[data-acc=pw]').onclick = () => newPass(); $('[data-acc=out]').onclick = async () => { await sb.auth.signOut(); me = null; page = 'home'; Object.assign(st, { p: null, s: '', g: 'AREA', a: '', r: '', l: '', m: '' }); login(); };
  const c = $('nav [aria-current]'); if (c) c.scrollIntoView({ block: 'nearest', inline: 'center' });
  run(id, PAGES[page][1]);
}
async function run(id, f) { const m = $('#m'); try { await f(m, () => id === seq); } catch (e) { if (id === seq) { m.innerHTML = `<div class="card"><h2>แสดงข้อมูลไม่ได้</h2><div>${esc(msg(e))}</div></div>`; } } }
const again = () => run(++seq, PAGES[page][1]);
const mbar = () => `<label class="row">เดือน <select id="mo">${opt(months(), st.m)}</select></label>`;
const stamp = () => `<div class="mute">${info.daily ? `ข้อมูลขายถึง ${dt(info.daily)} · Care Plus ถึง ${dt(info.care)}` : 'ยังไม่มีข้อมูลขายในระบบ'}</div>`;

// ---------- การ์ดวงแหวน ----------
function calc(p, r, old, pr) {
  const money = p.target_unit !== 'PCT', val = p.target_unit === 'BAHT' ? +r.amount : p.target_unit === 'UNIT' ? +r.den : +r.num, t = r.target == null ? null : +r.target;
  const o = old ? (p.target_unit === 'BAHT' ? +old.amount : p.target_unit === 'UNIT' ? +old.den : +old.num) : null, pct = r.pct == null ? null : +r.pct;
  const need = t == null ? null : money ? pace(pr) : t, k = pct == null || !need ? null : pct / need;
  const s = k == null ? ['ยังไม่ตั้งเป้า', 'mute', '#a9bd93'] : k >= 1 ? [money ? 'ตามแผน' : 'ถึงเป้า', 'ok', '#3f7d00'] : k >= .85 ? [money ? 'ใกล้แผน' : 'ใกล้เป้า', 'warn', '#d98200'] : [money ? 'ช้ากว่าแผน' : 'ต่ำกว่าเป้า', 'bad', '#c02a2a'];
  return { val, t, pct, need, s, money, ring: pct == null ? 0 : Math.max(0, Math.min(100, money ? pct * 100 : t ? pct / t * 100 : pct * 100)), mom: o ? val / o - 1 : null };
}
const pace = (pr) => P(pr.to)[2] / pr.dim;
const momT = (x) => x == null ? 'ไม่มีเดือนก่อน' : (x >= 0 ? '▲ ' : '▼ ') + Math.abs(x * 100).toFixed(1) + '%';
const big = (p, n) => p.target_unit === 'BAHT' ? (n >= 1e6 ? nf(n / 1e6, 2) + ' ล้าน' : nf(n)) : nf(n);
const frac = (p, r) => p.target_unit === 'PCT' ? `${nf(r.num)} / ${nf(r.den)}` : p.target_unit === 'BAHT' ? `${big(p, +r.amount)} บาท · ${nf(r.den)} เครื่อง` : `${nf(r.den)} เครื่อง`;
const tgtT = (p, c) => c.t == null ? '–' : p.target_unit === 'PCT' ? pc(c.t) : big(p, c.t);
function spark(p, a, b, pr) {
  const l = [...Array(7)].map((_, i) => addD(pr.to, i - 6)), v = l.map((d) => +(a[d] || 0)), hasB = Object.keys(b).length, w = l.map((d) => +(b[back(d)] || 0)), mx = Math.max(1, ...v, ...w), u = p.target_unit === 'BAHT';
  const f = (x) => u ? (x >= 1e5 ? nf(x / 1e6, 1) : (x / 1e3).toFixed(x >= 1e4 || !x ? 0 : 1)) : nf(x), mil = u && mx >= 1e5, g = (x) => u ? (mil ? nf(x / 1e6, 2) : nf(x / 1e3, x && x < 1e4 ? 1 : 0)) : f(x);
  return [u ? (mil ? ' (ล้านบาท)' : ' (พันบาท)') : '', `<div class="chart" aria-hidden="true"><div class="bars">${v.map((x) => `<i style="height:${Math.max(0, x) / mx * 100}%"></i>`).join('')}</div>${hasB ? `<svg viewBox="0 0 700 100" preserveAspectRatio="none"><polyline points="${w.map((x, i) => i * 100 + 50 + ',' + (97 - Math.max(0, x) / mx * 94).toFixed(0)).join(' ')}" fill="none" stroke="#d9480f" stroke-width="2.5" vector-effect="non-scaling-stroke"/></svg>` : ''}</div><div class="days">${l.map((d, i) => `<span><b>${g(v[i])}</b>${hasB ? `<em>${g(w[i])}</em>` : ''}<span class="mute">${P(d)[2]}</span></span>`).join('')}</div>`];
}
function card(p, r, old, a, b, pr, o) {
  const c = calc(p, r, old, pr), [u, sp] = spark(p, a || {}, b || {}, pr);
  return `<button class="card" data-k="${esc(o.k)}"${o.stop ? ' disabled' : ''}><span class="row sp" style="flex-wrap:nowrap;width:100%"><span class="name">${esc(o.name)}</span><span class="mute">${esc(o.rank || '')}</span></span><span class="row" style="flex-wrap:nowrap;gap:14px"><span class="ring" style="background:conic-gradient(${c.s[2]} ${c.ring}%,#e3e9dc 0)"><span>${pc(c.pct)}</span></span><span><b class="${c.s[1]}">${c.s[0]}</b><br>เป้า ${tgtT(p, c)}<br><span class="mute">${frac(p, r)}</span></span></span><span class="mt" style="width:100%"><span class="row sp"><span class="mute">7 วันล่าสุด${u}</span><b>MoM ${momT(c.mom)}</b></span>${sp}</span></button>`;
}
async function pull(p, o) {
  const pr = period(p), q = { p_product: p.id, p_series: o.s, p_area: o.a, p_region: o.r, p_location: o.l }, pf = back(pr.from), pt = back(pr.to);
  const [cur, old, d1, d2] = await Promise.all([rep({ ...q, p_group: o.g, p_from: pr.from, p_to: pr.to }), rep({ ...q, p_group: o.g, p_from: pf, p_to: pt }), days({ ...q, p_group: o.g, p_from: addD(pr.to, -6), p_to: pr.to }), days({ ...q, p_group: o.g, p_from: back(addD(pr.to, -6)), p_to: pt })]);
  const ix = (l) => { const m = {}; l.forEach((x) => (m[x.key] = m[x.key] || {})[x.sale_date] = x.v); return m; };
  return { pr, cur, old: Object.fromEntries(old.map((x) => [x.key, x])), a: ix(d1), b: ix(d2) };
}
const NOTE = '<div class="mute">วงแหวนเต็ม = ถึงเป้า · แท่งเขียวและเลขบน = เดือนนี้ · เส้นส้มและเลขล่าง = วันเดียวกันของเดือนก่อน</div>';

async function home(m, alive) {
  const L = products.filter((x) => x.active), D = await Promise.all(L.map((p) => pull(p, { g: 'ALL' }))); if (!alive()) return;
  const pr = period();
  m.innerHTML = `<header class="row sp"><div><h1>ภาพรวม · ${me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ของฉัน'}</h1><div class="mute">สะสม ${dt(pr.from)} ถึง ${dt(pr.to)}</div>${stamp()}</div>${mbar()}</header><div class="grid">${L.map((p, i) => { const d = D[i], r = d.cur[0] || { num: 0, den: 0, amount: 0, pct: null, target: null }; return card(p, r, d.old.ALL, d.a.ALL, d.b.ALL, d.pr, { k: p.id, name: p.name, rank: d.pr.to !== pr.to ? 'ถึง ' + P(d.pr.to)[2] + ' ' + MN[P(d.pr.to)[1] - 1] : '' }); }).join('')}</div>${NOTE}<div id="todo"></div>`;
  $('#mo').onchange = (e) => { st.m = e.target.value; again(); };
  $$('[data-k]', m).forEach((b) => b.onclick = () => { Object.assign(st, { p: b.dataset.k, s: '', g: 'AREA', a: '', r: '', l: '' }); if (areas().length < 2) st.g = 'BRANCH'; go('dash'); });
  if (me.role === 'ADMIN') { const pend = branches.filter((b) => b.status === 'PENDING').length; const [mi, un] = await Promise.all([sb.rpc('missing_files', { p_from: pr.from, p_to: pr.to }), sb.rpc('unmapped_models', { p_from: pr.from, p_to: pr.to })]); if (!alive()) return;
    const li = [], na = live().filter((b) => !b.area).length; if (na) li.push(['branch', `สาขาที่ยังไม่ระบุ Area ${na} แห่ง`]); if (mi.data && mi.data.length) li.push(['load', `ไฟล์ Daily ยังขาด ${mi.data.length} รายการ`]); if (pend) li.push(['branch', `สาขาใหม่รอยืนยัน ${pend} แห่ง`]); if (un.data && un.data.length) li.push(['product', `มีรุ่นที่ขายแล้วแต่ยังไม่อยู่ใน Product ${un.data.length} รุ่น`]);
    if (li.length) { $('#todo').innerHTML = `<div class="card"><h2>รอคุณจัดการ</h2>${li.map(([k, t]) => `<div class="row sp"><span>${t}</span><button class="b s dark" data-t="${k}">เปิดดู</button></div>`).join('')}</div>`; $$('[data-t]').forEach((b) => b.onclick = () => go(b.dataset.t)); } }
}

async function dash(m, alive) {
  const L = products.filter((x) => x.active), p = prod(st.p) || L[0]; if (!p) { m.innerHTML = '<div class="card">ยังไม่มี Product ที่ดูได้</div>'; return; } st.p = p.id;
  if (st.g === 'STAFF' && !me.see_person) st.g = 'BRANCH';
  const ss = ser(p.id), locs = live().filter((b) => (!st.r || (b.file_region || b.region_code) === st.r) && (!st.a || (b.area || '-') === st.a)), views = [['AREA', 'By Area'], ['REGION', 'By Region'], ['BRANCH', 'By Location']].concat(me.see_person ? [['STAFF', 'By Staff']] : []);
  const head = (sub) => `<header class="row sp"><div><h1>${esc(p.name)}${st.s ? ' ' + esc((ss.find((x) => x.code === st.s) || {}).name) : ''}</h1><div class="mute">${sub}</div></div>${mbar()}</header><div class="row sp">${seg(L.map((x) => [x.id, x.name]), p.id, 'p')}${seg(views, st.g, 'g')}</div>${ss.length > 1 ? seg([['', 'รวม']].concat(ss.map((x) => [x.code, x.name])), st.s, 's') : ''}
  <div class="row"><select id="ar" aria-label="Area"><option value="">ทุก Area</option>${opt(areas().map((x) => [x, areaT(x)]), st.a)}</select><select id="rg" aria-label="Region"><option value="">ทุก Region</option>${opt(regs().map((x) => [x, x]), st.r)}</select><select id="lc" aria-label="Location"><option value="">ทุก Location</option>${opt(locs.map((b) => [b.code, b.code + ' ' + bname(b.name)]), st.l)}</select></div>`;
  const wire = () => { $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; st.s = ''; again(); }); $$('[data-g]', m).forEach((b) => b.onclick = () => { st.g = b.dataset.g; again(); }); $$('[data-s]', m).forEach((b) => b.onclick = () => { st.s = b.dataset.s; again(); });
    $('#mo').onchange = (e) => { st.m = e.target.value; again(); }; $('#ar').onchange = (e) => { st.a = e.target.value; st.l = ''; again(); }; $('#rg').onchange = (e) => { st.r = e.target.value; st.l = ''; again(); }; $('#lc').onchange = (e) => { st.l = e.target.value; again(); }; };
  m.innerHTML = head('กำลังโหลด…'); wire();
  const [d, t] = await Promise.all([pull(p, st), pull(p, { ...st, g: 'ALL' })]); if (!alive()) return;
  const T = t.cur[0] || { num: 0, den: 0, amount: 0, paid: 0, pct: null, target: null }, c = calc(p, T, t.old.ALL, t.pr);
  const V = (r) => calc(p, r, null, d.pr).val, rows = d.cur.filter((r) => +r.den || +r.num || +r.amount).sort((x, y) => (y.pct == null ? -1 : +y.pct) - (x.pct == null ? -1 : +x.pct) || V(y) - V(x)), show = rows.slice(0, 120);
  m.innerHTML = head(`สะสม ${dt(d.pr.from)} ถึง ${dt(d.pr.to)}`) + `<div class="grid"><section class="card total"><div><div class="name">รวม ${esc(st.l ? bname((branches.find((b) => b.code === st.l) || { name: st.l }).name) : [st.a && areaT(st.a), st.r].filter(Boolean).join(' · ') || (me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ของฉัน'))}</div><div class="mute">${p.target_unit === 'PCT' ? '%ATR' : '%Achieve'}</div></div><div class="big">${pc(c.pct)}</div><div>เป้า ${tgtT(p, c)}${c.money && c.need ? ` · ควรถึง ${pc(c.need)}` : c.t != null && c.pct != null ? ` · ห่าง ${((c.pct - c.t) * 100).toFixed(1)}` : ''}<br>${frac(p, T)}${+T.paid ? `<br>ยอดผ่อน ${nf(T.paid)} บาท` : ''}<br>MoM ${momT(c.mom)}</div>${me.can_export ? '<button class="b go" id="ex">Export Excel</button>' : ''}</section>
  ${show.map((r, i) => card(p, r, d.old[r.key], d.a[r.key], d.b[r.key], d.pr, { k: r.key, name: st.g === 'BRANCH' ? bname(r.label) : r.label + (st.g === 'STAFF' && !st.l ? ' · ' + r.location_code : ''), rank: '#' + (i + 1), stop: st.g === 'STAFF' || (st.g === 'BRANCH' && !me.see_person) })).join('')}</div>${rows.length > show.length ? `<div class="mute">แสดง 120 จาก ${nf(rows.length)} รายการ เลือก Location เพื่อดูให้ครบ หรือ Export</div>` : ''}${rows.length ? NOTE : '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>'}`; wire();
  if ($('#ex')) $('#ex').onclick = () => xls(p, rows, d.pr);
  $$('[data-k]', m).forEach((b) => b.onclick = () => { if (st.g === 'AREA') Object.assign(st, { g: 'BRANCH', a: b.dataset.k, l: '' }); else if (st.g === 'REGION') Object.assign(st, { g: 'BRANCH', r: b.dataset.k, l: '' }); else Object.assign(st, { g: 'STAFF', l: b.dataset.k }); again(); scrollTo(0, 0); });
}

// ---------- Report + Export ----------
const COLS = (p) => p.target_unit === 'PCT' ? [['num', 'จำนวน'], ['den', 'เครื่องที่ขาย'], ['pct', '%ATR'], ['target', 'เป้า']].concat(p.den_scope === 'DEVICE' && p.method === 'PAY_ATTACH' ? [['paid', 'ยอดผ่อน (บาท)']] : []) : [['den', 'เครื่อง'], ['amount', 'ยอดขาย (บาท)'], ['target', 'เป้า'], ['pct', '%Achieve']];
const cell = (p, k, v) => v == null ? '–' : k === 'pct' || (k === 'target' && p.target_unit === 'PCT') ? pc(+v) : nf(v);
function script(src) { return new Promise((a, b) => { if ($(`script[src="${src}"]`)) return a(); const s = document.createElement('script'); s.src = src; s.onload = a; s.onerror = () => b(new Error('โหลดส่วนประกอบไม่สำเร็จ')); document.head.append(s); }); }
async function xls(p, rows, pr) {
  try { await script('vendor/xlsx.js'); const X = window.XLSX, c = COLS(p), safe = (v) => /^[=+\-@]/.test(v || '') ? "'" + v : v;
    const a = [[`${p.name} ${st.s || 'รวม'} ${pr.from} ถึง ${pr.to}`], [], ['Area', 'Region', 'Location', 'ชื่อ'].concat(c.map((x) => x[1]))].concat(rows.map((r) => [safe(r.area), r.region, r.location_code, safe(r.label)].concat(c.map(([k]) => r[k] == null ? null : +r[k]))));
    const w = X.utils.aoa_to_sheet(a); w['!cols'] = [{ wch: 8 }, { wch: 9 }, { wch: 10 }, { wch: 38 }].concat(c.map(() => ({ wch: 16 })));
    rows.forEach((_, i) => c.forEach(([k], j) => { const z = w[X.utils.encode_cell({ r: i + 3, c: j + 4 })]; if (z) z.z = k === 'pct' || (k === 'target' && p.target_unit === 'PCT') ? '0.0%' : '#,##0'; }));
    const b = X.utils.book_new(); X.utils.book_append_sheet(b, w, 'Report'); X.writeFile(b, `${p.id}_${pr.from}_${pr.to}.xlsx`);
  } catch (e) { toast(msg(e), 1); }
}
const rp = { a: '', b: '' };
async function report(m, alive) {
  const L = products.filter((x) => x.active), p = prod(st.p) || L[0]; if (!p) { m.innerHTML = '<div class="card">ยังไม่มี Product ที่ดูได้</div>'; return; } st.p = p.id; const pr0 = period(); rp.a = rp.a || pr0.from; rp.b = rp.b || pr0.to;
  if (st.g === 'STAFF' && !me.see_person) st.g = 'BRANCH';
  const ss = ser(p.id), G = [['AREA', 'Area'], ['REGION', 'Region'], ['BRANCH', 'Location']].concat(me.see_person ? [['STAFF', 'Staff']] : []);
  m.innerHTML = `<header><h1>Report</h1>${stamp()}</header><div class="card"><div class="row"><label class="f">Product<select id="a1">${opt(L.map((x) => [x.id, x.name]), p.id)}</select></label>${ss.length > 1 ? `<label class="f">กลุ่ม<select id="a2">${opt([['', 'รวม']].concat(ss.map((x) => [x.code, x.name])), st.s)}</select></label>` : ''}<label class="f">แยกตาม<select id="a3">${opt(G, st.g)}</select></label><label class="f">Area<select id="a7"><option value="">ทุก Area</option>${opt(areas().map((x) => [x, areaT(x)]), st.a)}</select></label><label class="f">Region<select id="a4"><option value="">ทุก Region</option>${opt(regs().map((x) => [x, x]), st.r)}</select></label><label class="f">ตั้งแต่<input type="date" id="a5" value="${rp.a}" min="${info.from}"></label><label class="f">ถึง<input type="date" id="a6" value="${rp.b}"></label></div></div><div id="rt"><p class="wait">กำลังโหลด…</p></div>`;
  $('#a1').onchange = (e) => { st.p = e.target.value; st.s = ''; again(); }; if ($('#a2')) $('#a2').onchange = (e) => { st.s = e.target.value; again(); }; $('#a3').onchange = (e) => { st.g = e.target.value; again(); }; $('#a7').onchange = (e) => { st.a = e.target.value; st.l = ''; again(); }; $('#a4').onchange = (e) => { st.r = e.target.value; st.l = ''; again(); };
  $('#a5').onchange = (e) => { rp.a = e.target.value; again(); }; $('#a6').onchange = (e) => { rp.b = e.target.value; again(); };
  if (rp.b < rp.a) { $('#rt').innerHTML = '<div class="card bad">วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม</div>'; return; }
  const q = { p_product: p.id, p_series: st.s, p_area: st.a, p_region: st.r, p_from: rp.a, p_to: rp.b }, [rows, tot] = await Promise.all([rep({ ...q, p_group: st.g }), rep({ ...q, p_group: 'ALL' })]); if (!alive()) return;
  const det = st.g === 'BRANCH' || st.g === 'STAFF', c = COLS(p), R = rows.filter((r) => +r.den || +r.num || +r.amount), tr = (r, h) => `<tr>${det ? `<td>${h ? '' : esc(r.area || '–')}</td><td>${esc(r.region)}</td><td>${esc(r.location_code)}</td>` : ''}<th scope="row">${esc(h || r.label)}</th>${c.map(([k]) => `<td class="n">${cell(p, k, r[k])}</td>`).join('')}</tr>`;
  $('#rt').innerHTML = R.length ? `<div class="row sp" style="margin-bottom:10px"><span class="mute">${nf(R.length)} รายการ</span>${me.can_export ? '<button class="b go" id="ex">Export Excel</button>' : ''}</div><div class="tw"><table><thead><tr>${det ? '<th>Area</th><th>Region</th><th>Code</th>' : ''}<th>ชื่อ</th>${c.map((x) => `<th class="n">${x[1]}</th>`).join('')}</tr></thead><tbody>${tot[0] ? tr({ ...tot[0], region: '', location_code: '' }, 'รวมทั้งหมด') : ''}${R.map((r) => tr(r)).join('')}</tbody></table></div>` : '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>';
  if ($('#ex')) $('#ex').onclick = () => xls(p, R, { from: rp.a, to: rp.b });
}

// ---------- โหลดไฟล์ (Admin) ----------
async function load(m, alive) {
  const pr = period(), [lg, mi] = await Promise.all([sb.from('import_log').select('*').order('started_at', { ascending: false }).limit(60), sb.rpc('missing_files', { p_from: pr.from, p_to: pr.to })]); if (!alive()) return; ok(lg); ok(mi);
  const by = {}; mi.data.forEach((x) => (by[x.file_region] = by[x.file_region] || []).push(P(x.file_date)[2]));
  m.innerHTML = `<header class="row sp"><div><h1>โหลดไฟล์</h1>${stamp()}</div>${mbar()}</header><label class="drop" id="dz"><b>ลากไฟล์มาวาง หรือกดเพื่อเลือก</b><br><span class="mute">Daily (.zip / .csv) หลายภาคพร้อมกันได้ และ Care Plus (.csv)<br>ระบบตัดชื่อ ที่อยู่ เบอร์ลูกค้าในเครื่องคุณก่อนส่ง</span><input id="fi" type="file" multiple accept=".zip,.csv,.txt" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></label><div id="up"></div>
  <div class="card"><h2>วันที่ยังไม่มีไฟล์ · ${opt(months().filter((x) => x[0] === st.m), '').replace(/<[^>]+>/g, '')}</h2>${Object.keys(by).length ? Object.entries(by).map(([r, d]) => `<div><b>${esc(r)}</b> <span class="bad">วันที่ ${d.join(', ')}</span></div>`).join('') : `<div class="mute">${info.daily ? 'ครบทุกภาคที่เคยได้รับ' : 'ยังไม่เคยได้รับไฟล์'}</div>`}</div>
  <div class="tw"><table><thead><tr><th>ไฟล์</th><th>ข้อมูลวันที่</th><th class="n">แถว</th><th>สถานะ</th><th>ทาง</th><th>เวลา</th></tr></thead><tbody>${lg.data.map((x) => `<tr><td>${esc(x.file_name)}</td><td>${dt(x.file_date)}</td><td class="n">${nf(x.row_count)}</td><td><span class="pill ${x.status === 'OK' ? '' : x.status === 'LOADING' ? 'warn' : 'bad'}">${x.status === 'OK' ? 'สำเร็จ' : x.status === 'LOADING' ? 'ค้าง' : 'ไม่รับ'}</span> ${esc(x.message)}</td><td>${x.source === 'AUTO' ? 'อัตโนมัติ' : 'อัปโหลด'}</td><td>${esc(new Date(x.started_at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }))}</td></tr>`).join('') || '<tr><td colspan="6" class="mute">ยังไม่มีประวัติ</td></tr>'}</tbody></table></div>`;
  $('#mo').onchange = (e) => { st.m = e.target.value; again(); };
  const dz = $('#dz'); $('#fi').onchange = (e) => send([...e.target.files]); dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('on'); }; dz.ondragleave = () => dz.classList.remove('on'); dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('on'); send([...e.dataTransfer.files]); };
}
async function send(files) {
  if (!files.length) return; const up = $('#up'), ls = []; $('#fi').disabled = true; const draw = () => up.innerHTML = `<div class="card">${ls.map((x) => `<div>${esc(x[0])} · <b class="${x[2]}">${esc(x[1])}</b></div>`).join('')}</div>`; let good = 0;
  try { await script('vendor/fflate.js'); } catch (e) { return toast(msg(e), 1); }
  for (const f of files) { const l = [f.name, 'กำลังอ่าน…', 'mute']; ls.push(l); draw();
    try { for (const p of window.AISParser.read(f.name, new Uint8Array(await f.arrayBuffer()))) {
      const id = ok(await sb.rpc('import_begin', { p_kind: p.kind, p_region: p.region, p_date: p.date, p_file: p.name, p_md5: null })); let n = 0;
      for (const c of chunk(p.rows, 1000)) { ok(await sb.rpc('import_rows', { p_batch: id, p_rows: c })); n += c.length; l[1] = `ส่งแล้ว ${nf(n)} / ${nf(p.rows.length)}`; draw(); }
      const r = ok(await sb.rpc('import_commit', { p_batch: id, p_expected: p.rows.length })); if (r.status === 'OK') { l[1] = `สำเร็จ ${nf(r.rows)} แถว`; l[2] = 'ok'; good++; } else { l[1] = r.message; l[2] = 'bad'; } } }
    catch (e) { l[1] = msg(e); l[2] = 'bad'; } draw(); }
  await master(); const h = up.innerHTML; if (page === 'load') { await run(++seq, load); if ($('#up')) $('#up').innerHTML = h; } toast(`นำเข้าสำเร็จ ${good} ไฟล์`, good < 1);
}

// ---------- สาขา ----------
const BS = [['ACTIVE', 'เปิด'], ['PENDING', 'รอยืนยัน'], ['CLOSED', 'ปิดแล้ว'], ['EXCLUDED', 'ไม่นับ']];
const normA = (v) => String(v == null ? '' : v).trim().replace(/^area\s*/i, '').trim() || null;
async function areaTemplate() {
  try { await script('vendor/xlsx.js'); const X = window.XLSX, L = branches.filter((b) => b.status !== 'PENDING').sort((a, b) => bySort(a.area || 'zz', b.area || 'zz') || bySort(a.file_region || a.region_code || '', b.file_region || b.region_code || '') || a.code.localeCompare(b.code));
    const w = X.utils.aoa_to_sheet([['Area', 'Code', 'Location']].concat(L.map((b) => [b.area || '', b.code, b.name]))); w['!cols'] = [{ wch: 8 }, { wch: 10 }, { wch: 52 }]; const k = X.utils.book_new(); X.utils.book_append_sheet(k, w, 'Area'); X.writeFile(k, 'AIS_Shop_Area_Template.xlsx'); } catch (e) { toast(msg(e), 1); }
}
async function areaUpload(file) {
  const o = $('#ap');
  try { await script('vendor/xlsx.js'); const X = window.XLSX, B = X.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' }); let H = null, rows = null;
    for (const n of B.SheetNames) { const a = X.utils.sheet_to_json(B.Sheets[n], { header: 1, raw: false, defval: '' }), i = a.findIndex((r) => { const t = r.map((x) => String(x).trim().toLowerCase()); return t.includes('area') && t.includes('code'); }); if (i >= 0) { H = a[i].map((x) => String(x).trim().toLowerCase()); rows = a.slice(i + 1); break; } }
    if (!H) throw new Error('ไม่พบหัวคอลัมน์ Area, Code, Location');
    const ia = H.indexOf('area'), ic = H.indexOf('code'), il = H.indexOf('location'), seen = {}, bad = [], ch = [], add = [];
    rows.forEach((r) => { const c = String(r[ic] || '').trim().replace(/\.0$/, ''), a = normA(r[ia]), n = il < 0 ? '' : String(r[il] || '').trim(); if (!c && !a && !n) return; if (!/^\d{3,6}$/.test(c)) return bad.push(`รหัส "${c}" ไม่ถูกต้อง`); if (seen[c]) return bad.push(`รหัส ${c} ซ้ำในไฟล์`); seen[c] = 1;
      const b = branches.find((x) => x.code === c); if (!b) { if (!n) return bad.push(`${c} เป็นสาขาใหม่ ต้องใส่ชื่อ Location`); return add.push({ code: c, name: n, area: a, status: 'ACTIVE' }); }
      const u = { code: c, name: n || b.name, area: a || b.area, status: b.status === 'PENDING' ? 'ACTIVE' : b.status }; if (u.name !== b.name || u.area !== b.area || u.status !== b.status) ch.push([b, u]); });
    if (bad.length) { o.innerHTML = `<div class="bad"><b>ยังไม่บันทึก กรุณาแก้ไฟล์แล้วอัปโหลดใหม่</b><br>${bad.slice(0, 20).map(esc).join('<br>')}${bad.length > 20 ? `<br>และอีก ${bad.length - 20} จุด` : ''}</div>`; return; }
    if (!ch.length && !add.length) { o.innerHTML = '<div class="ok">ไฟล์ตรงกับระบบอยู่แล้ว ไม่มีอะไรเปลี่ยน</div>'; return; }
    o.innerHTML = `<b>จะเปลี่ยน ${ch.length} สาขา${add.length ? ` · เพิ่มใหม่ ${add.length} สาขา` : ''}</b><div style="max-height:320px;overflow:auto"><table><thead><tr><th>Code</th><th>Location</th><th>Area เดิม</th><th>Area ใหม่</th></tr></thead><tbody>${add.map((x) => `<tr><td>${esc(x.code)}</td><td>${esc(x.name)} <span class="pill">ใหม่</span></td><td>–</td><td><b>${esc(x.area || '–')}</b></td></tr>`).join('')}${ch.map(([b, u]) => `<tr><td>${esc(u.code)}</td><td>${esc(u.name)}${b.status === 'PENDING' ? ' <span class="pill warn">เปิดใช้</span>' : b.name !== u.name ? ' <span class="pill warn">เปลี่ยนชื่อ</span>' : ''}</td><td>${esc(b.area || '–')}</td><td><b>${esc(u.area || '–')}</b></td></tr>`).join('')}</tbody></table></div><div class="row"><button class="b go" id="ay">ยืนยันบันทึก</button><button class="b" id="an">ยกเลิก</button></div>`;
    $('#an').onclick = () => o.innerHTML = ''; $('#ay').onclick = (e) => act(e.target, async () => { const all = ch.map((x) => x[1]).concat(add); for (const c of chunk(all, 200)) ok(await sb.from('branches').upsert(c)); await master(); again(); }, `บันทึกแล้ว ${ch.length + add.length} สาขา`);
  } catch (e) { o.innerHTML = `<div class="bad">${esc(msg(e))}</div>`; }
}
async function branchPage(m) {
  const o = { PENDING: 0, ACTIVE: 1, CLOSED: 2, EXCLUDED: 3 }, L = [...branches].sort((a, b) => o[a.status] - o[b.status] || a.code.localeCompare(b.code));
  m.innerHTML = `<header><h1>สาขา</h1><div class="mute">${live().length} สาขาที่เปิด · สาขาใหม่จากไฟล์จะรอคุณยืนยันก่อนขึ้นรายงาน</div></header><div class="card"><h2>อัปเดต Area ด้วยไฟล์</h2><div class="mute">คอลัมน์ Area, Code, Location · ระบบจับ Area จาก Code · สาขาที่ไม่อยู่ในไฟล์จะไม่ถูกแก้ · ช่องว่าง = ใช้ค่าเดิม</div><div class="row"><button class="b" id="at">ดาวน์โหลด Template</button><label class="b go" style="display:inline-flex;align-items:center;cursor:pointer">อัปโหลดไฟล์<input id="af" type="file" accept=".xlsx,.csv" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></label></div><div id="ap"></div></div><form class="card" id="nb"><h2>เพิ่มสาขา</h2><div class="row"><input name="code" placeholder="รหัสสาขา" required pattern="[0-9]+" size="9"><input name="name" placeholder="ชื่อสาขา" required><input name="reg" placeholder="ภาคตามไฟล์ เช่น ROS" size="18"><input name="area" placeholder="Area" size="6"><button class="b go">เพิ่ม</button></div></form><input id="q" type="search" placeholder="ค้นหารหัสหรือชื่อ" aria-label="ค้นหา">
  <div class="tw"><table><thead><tr><th>รหัส</th><th>ชื่อ</th><th>ภาค</th><th>Area</th><th>สถานะ</th><th></th></tr></thead><tbody>${L.map((b) => `<tr data-c="${esc(b.code)}"><td>${esc(b.code)}</td><td><input name="name" value="${esc(b.name)}" aria-label="ชื่อ" style="min-width:240px"></td><td><input name="file_region" value="${esc(b.file_region || '')}" placeholder="${esc(b.region_code || '')}" aria-label="ภาค" style="width:86px"></td><td><input name="area" value="${esc(b.area || '')}" aria-label="Area" style="width:70px"></td><td><select name="status" aria-label="สถานะ">${opt(BS, b.status)}</select></td><td><button class="b s dark">บันทึก</button></td></tr>`).join('')}</tbody></table></div>`;
  $('#at').onclick = areaTemplate; $('#af').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) areaUpload(f); };
  $('#q').oninput = (e) => $$('tr[data-c]').forEach((r) => r.hidden = !(r.dataset.c + $('[name=name]', r).value).toLowerCase().includes(e.target.value.toLowerCase()));
  const U = (v) => v.trim().toUpperCase() || null;
  $$('tr[data-c] button').forEach((b) => b.onclick = () => act(b, async () => { const r = b.closest('tr'), g = (n) => $(`[name=${n}]`, r).value; ok(await sb.from('branches').update({ name: g('name').trim(), file_region: U(g('file_region')), area: normA(g('area')), status: g('status') }).eq('code', r.dataset.c)); await master(); }));
  $('#nb').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { ok(await sb.from('branches').insert({ code: f.code.value.trim(), name: f.elements.name.value.trim(), file_region: U(f.reg.value), area: normA(f.area.value) })); await master(); again(); }); };
}
async function act(b, f, t) { b.disabled = true; try { await f(); toast(t || 'บันทึกแล้ว'); } catch (e) { toast(/duplicate/i.test(e.message) ? 'มีรายการนี้อยู่แล้ว' : msg(e), 1); } b.disabled = false; }

// ---------- สินค้า ----------
const ME = { PAY_ATTACH: 'นับจากรหัสชำระเงิน ÷ เครื่อง', CARE_ATTACH: 'Care Plus ÷ เครื่อง', SALES: 'ยอดขายเทียบเป้า' };
async function productPage(m, alive) {
  const p = prod(st.p) || products[0], pr = period(); if (!p) return; st.p = p.id;
  const [mo, py, un] = await Promise.all([all(() => sb.from('product_models').select('*').eq('product_id', p.id).order('model')), sb.from('product_pay_types').select('*').eq('product_id', p.id), sb.rpc('unmapped_models', { p_from: pr.from, p_to: pr.to })]); if (!alive()) return; ok(py); ok(un); const ss = ser(p.id);
  m.innerHTML = `<header><h1>สินค้าและรุ่น</h1><div class="mute">แก้แล้วกด "คำนวณใหม่" เพื่อให้รายงานเปลี่ยนตาม</div></header><div class="row sp">${seg(products.map((x) => [x.id, x.name + (x.active ? '' : ' (ปิด)')]), p.id, 'p')}<button class="b dark" id="rb">คำนวณใหม่</button></div>
  <div class="card"><h2>${esc(p.name)}</h2><div class="mute">${ME[p.method]}${p.method === 'PAY_ATTACH' ? (p.den_scope === 'DEVICE' ? 'ทั้งหมด' : 'เฉพาะรุ่นในรายชื่อ') : ''}</div><div class="row"><label class="f">ชื่อที่แสดง<input id="pn" value="${esc(p.name)}"></label>${p.method === 'PAY_ATTACH' ? `<label class="f">รหัสชำระเงิน (คั่นด้วย ,)<input id="pp" value="${esc(py.data.map((x) => x.pay_type).join(', '))}"></label>` : ''}<label class="c"><input type="checkbox" id="pa"${p.active ? ' checked' : ''}> ใช้งาน</label><button class="b go" id="ps">บันทึก</button></div></div>
  ${p.den_scope === 'MODELS' ? `<form class="card" id="am"><h2>เพิ่มรุ่น</h2><div class="row"><label class="f">กลุ่ม<select name="s">${opt(ss.map((x) => [x.code, x.name]), '')}</select></label><span class="mute">หรือสร้างกลุ่มใหม่</span><input name="nc" placeholder="รหัส เช่น IP19" size="14" pattern="[A-Za-z0-9_]{2,20}"><input name="nn" placeholder="ชื่อ เช่น iPhone 19"></div><label class="f">รหัสรุ่น (MODEL ในไฟล์) บรรทัดละรุ่น<textarea name="m" required></textarea></label><button class="b go" style="align-self:start">เพิ่มรุ่น</button></form>
  ${ss.map((s) => { const l = mo.filter((x) => x.series === s.code); return `<details class="card"${ss.length > 1 ? ' open' : ''}><summary><b>${esc(s.name)}</b> <span class="mute">${l.filter((x) => x.active).length} รุ่น</span></summary><div class="row">${l.map((x) => `<button class="b s" style="background:${x.active ? '#e3f5c4' : '#eee'}" data-m="${esc(x.model)}" data-a="${x.active}" title="กดเพื่อ${x.active ? 'ปิด' : 'เปิด'}">${esc(x.model)}${x.active ? '' : ' (ปิด)'}</button>`).join('')}</div></details>`; }).join('')}` : ''}
  <div class="card"><h2>รุ่นที่ขายแล้วแต่ยังไม่อยู่ใน Product ใด</h2>${un.data.length ? `<div class="mute">ส่วนใหญ่เป็นมือถือรุ่นอื่นที่ไม่ต้องเพิ่ม · กดเพื่อใส่ในช่องเพิ่มรุ่น</div><div class="row">${un.data.slice(0, 80).map((x) => `<button class="b s" data-u="${esc(x.model)}" style="background:#eef4e4">${esc(x.model)} · ${nf(x.units)}</button>`).join('')}</div>` : '<div class="mute">ไม่มี</div>'}</div>
  <form class="card" id="np"><h2>เพิ่ม Product ใหม่</h2><div class="row"><label class="f">รหัส<input name="id" required pattern="[A-Za-z0-9_]{2,20}" placeholder="เช่น AIRPODS" size="14"></label><label class="f">ชื่อ<input name="name" required></label><label class="f">วิธีวัด<select name="w"><option value="SALES,MODELS,BAHT">ยอดขายบาท เทียบเป้า</option><option value="SALES,MODELS,UNIT">จำนวนเครื่อง เทียบเป้า</option><option value="PAY_ATTACH,MODELS,PCT">% รหัสชำระเงิน ÷ รุ่นที่กำหนด</option><option value="PAY_ATTACH,DEVICE,PCT">% รหัสชำระเงิน ÷ เครื่องทั้งหมด</option></select></label><button class="b go">เพิ่ม Product</button></div></form>`;
  $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; st.s = ''; again(); });
  $('#rb').onclick = (e) => act(e.target, async () => { let n = 0; for (const [a] of months().slice(0, 4).reverse()) { const [y, k] = P(a); n += ok(await sb.rpc('rebuild', { p_from: a, p_to: iso(y, k, dim(y, k)) })); } }, 'คำนวณใหม่แล้ว');
  $('#ps').onclick = (e) => act(e.target, async () => { ok(await sb.from('products').update({ name: $('#pn').value.trim() || p.name, active: $('#pa').checked }).eq('id', p.id)); if ($('#pp')) { const w = [...new Set($('#pp').value.toUpperCase().split(/[\s,]+/).filter(Boolean))], h = py.data.map((x) => x.pay_type), rm = h.filter((x) => !w.includes(x)), ad = w.filter((x) => !h.includes(x)); if (rm.length) ok(await sb.from('product_pay_types').delete().eq('product_id', p.id).in('pay_type', rm)); if (ad.length) ok(await sb.from('product_pay_types').insert(ad.map((x) => ({ product_id: p.id, pay_type: x })))); } await master(); again(); });
  if ($('#am')) $('#am').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { let s = f.s.value; if (f.nc.value.trim()) { s = f.nc.value.trim().toUpperCase(); ok(await sb.from('product_series').upsert({ product_id: p.id, code: s, name: f.nn.value.trim() || s, sort: ss.length + 1 })); } const l = [...new Set(f.m.value.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean))]; ok(await sb.from('product_models').upsert(l.map((x) => ({ product_id: p.id, series: s, model: x, active: true })))); await master(); again(); }, 'เพิ่มรุ่นแล้ว อย่าลืมกดคำนวณใหม่'); };
  $$('[data-m]', m).forEach((b) => b.onclick = () => act(b, async () => { ok(await sb.from('product_models').update({ active: b.dataset.a !== 'true' }).eq('product_id', p.id).eq('model', b.dataset.m)); again(); }));
  $$('[data-u]', m).forEach((b) => b.onclick = () => { const t = $('#am [name=m]'); if (!t) return toast('Product นี้ไม่ได้จับด้วยรุ่น', 1); t.value = (t.value.trim() + '\n' + b.dataset.u).trim(); toast('ใส่ในช่องเพิ่มรุ่นแล้ว'); });
  $('#np').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { const id = f.elements.id.value.toUpperCase(), n = f.elements.name.value.trim(), [a, b, c] = f.w.value.split(','); ok(await sb.from('products').insert({ id, name: n, method: a, den_scope: b, target_unit: c, sort: products.length + 1 })); ok(await sb.from('product_series').insert(b === 'DEVICE' ? [{ product_id: id, code: 'DEVICE', name: 'Device', sort: 1 }, { product_id: id, code: 'GADGET', name: 'Gadget & ACC', sort: 2 }] : { product_id: id, code: 'ALL', name: n, sort: 1 })); st.p = id; await master(); again(); }, 'เพิ่ม Product แล้ว'); };
}

// ---------- เป้า ----------
const tg = { m: null, s: 'ALL' };
async function targetPage(m, alive) {
  const L = products.filter((x) => x.active), p = prod(st.p) || L[0]; if (!p) return; st.p = p.id; const pct = p.target_unit === 'PCT', ss = ser(p.id).filter((x) => x.code !== 'ALL');
  if (tg.m === null) tg.m = pct ? '' : st.m; if (!pct && !tg.m) tg.m = st.m; if (tg.s !== 'ALL' && !ss.some((x) => x.code === tg.s)) tg.s = 'ALL';
  const [y, k] = P(today()), nx = k === 12 ? iso(y + 1, 1, 1) : iso(y, k + 1, 1), ML = (pct ? [['', 'ทุกเดือน']] : []).concat([[nx, MN[P(nx)[1] - 1] + ' ' + P(nx)[0]]], months());
  const get = (mo) => { let q = sb.from('targets').select('*').eq('product_id', p.id).eq('series', tg.s); return (mo ? q.eq('month', mo) : q.is('month', null)).limit(1000); }, T = ok(await get(tg.m)); if (!alive()) return;
  const V = Object.fromEntries(T.map((x) => [x.scope_type + '|' + x.scope_code, x])), f = (a, b) => { const x = V[a + '|' + b]; return x ? (pct ? +(x.value * 100).toFixed(4) : +x.value) : ''; }, u = pct ? '%' : p.target_unit === 'BAHT' ? 'บาท' : 'เครื่อง';
  const inp = (a, b, l) => `<input class="n" inputmode="decimal" data-t="${esc(a + '|' + b)}" value="${f(a, b)}" aria-label="เป้า ${esc(l)}">`;
  m.innerHTML = `<header><h1>เป้า</h1><div class="mute">${pct ? 'ลำดับที่ใช้: สาขา > Area > ภาค > ทั่วประเทศ · เว้นว่าง = ใช้เป้าระดับบน' : 'ตั้งเป้ารายสาขาเป็นรายเดือน ระบบรวมเป็นเป้า Area ภาค และทั่วประเทศให้'}</div></header>${seg(L.map((x) => [x.id, x.name]), p.id, 'p')}${ss.length ? seg([['ALL', 'รวม']].concat(ss.map((x) => [x.code, x.name])), tg.s, 's') : ''}<div class="row"><label class="row">เดือน <select id="tm">${opt(ML, tg.m)}</select></label>${pct ? '' : '<button class="b" id="cp">คัดลอกจากเดือนก่อน</button>'}<button class="b go" id="sv">บันทึกเป้า</button></div>
  ${pct ? `<div class="card"><div class="row"><b style="min-width:120px">ทั่วประเทศ</b>${inp('ALL', '', 'ทั่วประเทศ')} ${u}</div>${regs().map((r) => `<div class="row"><span style="min-width:120px">${esc(r)}</span>${inp('REGION', r, r)} ${u}</div>`).join('')}${areas().filter((x) => x !== '-').map((r) => `<div class="row"><span style="min-width:120px">${esc(areaT(r))}</span>${inp('AREA', r, areaT(r))} ${u}</div>`).join('')}</div>` : ''}
  <div class="tw"><table><thead><tr><th>Area</th><th>ภาค</th><th>รหัส</th><th>สาขา</th><th class="n">เป้า (${u})</th></tr></thead><tbody>${live().map((b) => `<tr><td>${esc(b.area || '–')}</td><td>${esc(b.file_region || b.region_code)}</td><td>${esc(b.code)}</td><td>${esc(bname(b.name))}</td><td class="n">${inp('BRANCH', b.code, b.name)}</td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; tg.m = null; tg.s = 'ALL'; again(); }); $$('[data-s]', m).forEach((b) => b.onclick = () => { tg.s = b.dataset.s; again(); }); $('#tm').onchange = (e) => { tg.m = e.target.value; again(); };
  if ($('#cp')) $('#cp').onclick = (e) => act(e.target, async () => { const o = ok(await get(back(tg.m))); if (!o.length) throw new Error('เดือนก่อนยังไม่มีเป้า'); o.forEach((x) => { const i = $(`[data-t="${x.scope_type}|${x.scope_code}"]`); if (i) i.value = +x.value; }); }, 'คัดลอกแล้ว ตรวจแล้วกดบันทึก');
  $('#sv').onclick = (e) => act(e.target, async () => { const up = [], rm = []; for (const i of $$('[data-t]', m)) { const [a, b] = i.dataset.t.split('|'), raw = i.value.replace(/[,%\s]/g, ''), old = V[i.dataset.t]; if (raw === '') { if (old) rm.push(old.id); continue; } const n = Number(raw); if (!(n >= 0)) { i.focus(); throw new Error('ตัวเลขไม่ถูกต้อง: ' + i.value); } if (pct && n > 100) { i.focus(); throw new Error('เป้าต้องไม่เกิน 100%'); } const v = pct ? +(n / 100).toFixed(6) : n; if (!old || +old.value !== v) up.push({ month: tg.m || null, product_id: p.id, series: tg.s, scope_type: a, scope_code: b, value: v }); }
    if (up.length) ok(await sb.from('targets').upsert(up, { onConflict: 'month,product_id,series,scope_type,scope_code' })); if (rm.length) ok(await sb.from('targets').delete().in('id', rm)); again(); }, 'บันทึกเป้าแล้ว');
}

// ---------- ผู้ใช้ ----------
async function userPage(m, alive) {
  const [us, sc] = await Promise.all([sb.from('app_users').select('*').order('role').order('email'), sb.from('user_scopes').select('*')]); if (!alive()) return; ok(us); ok(sc); const AR = areas().filter((x) => x !== '-');
  const form = (u) => { const S = u ? sc.data.filter((x) => x.email === u.email) : [], has = (t, c) => S.some((x) => x.scope_type === t && x.scope_code === c), D = u || { role: 'VIEWER', see_person: true, can_export: true, active: true };
    return `<form class="card" data-e="${esc(u ? u.email : '')}">${u ? '' : '<h2>เพิ่มผู้ใช้</h2>'}<div class="row"><label class="f">อีเมล<input name="email" type="email" required value="${esc(u ? u.email : '')}"${u ? ' readonly' : ''}></label><label class="f">ชื่อ<input name="nm" value="${esc(D.full_name)}"></label><label class="f">ระดับ<select name="role">${opt([['VIEWER', 'ผู้ใช้ (ดู/Export)'], ['ADMIN', 'Admin']], D.role)}</select></label></div>
    <fieldset style="border:0;padding:0;margin:0"><b>เห็นข้อมูลของ</b><div class="row"><label class="c"><input type="checkbox" name="sc" value="ALL|"${has('ALL', '') ? ' checked' : ''}> ทั่วประเทศ</label>${regs().map((r) => `<label class="c"><input type="checkbox" name="sc" value="REGION|${esc(r)}"${has('REGION', r) ? ' checked' : ''}> ${esc(r)}</label>`).join('')}${AR.map((a) => `<label class="c"><input type="checkbox" name="sc" value="AREA|${esc(a)}"${has('AREA', a) ? ' checked' : ''}> ${esc(areaT(a))}</label>`).join('')}</div><label class="f">รหัสสาขาเพิ่มเติม (คั่นด้วย ,)<input name="br" value="${esc(S.filter((x) => x.scope_type === 'BRANCH').map((x) => x.scope_code).join(', '))}"></label></fieldset>
    <fieldset style="border:0;padding:0;margin:0"><b>Product</b> <span class="mute">ไม่เลือก = ทุก Product</span><div class="row">${products.map((x) => `<label class="c"><input type="checkbox" name="pr" value="${esc(x.id)}"${(D.products || []).includes(x.id) ? ' checked' : ''}> ${esc(x.name)}</label>`).join('')}</div></fieldset>
    <div class="row"><label class="c"><input type="checkbox" name="sp"${D.see_person ? ' checked' : ''}> ดูรายบุคคล</label><label class="c"><input type="checkbox" name="ce"${D.can_export ? ' checked' : ''}> ปุ่ม Export</label><label class="c"><input type="checkbox" name="ac"${D.active ? ' checked' : ''}> ใช้งานได้</label></div><div class="row"><button class="b go">${u ? 'บันทึก' : 'เพิ่มผู้ใช้'}</button>${u ? '<button type="button" class="b" data-r>ออกรหัสผ่านชั่วคราว</button>' : ''}</div><div data-o></div></form>`; };
  const lab = (u) => u.role === 'ADMIN' ? 'ทั้งหมด' : sc.data.filter((x) => x.email === u.email).map((x) => x.scope_type === 'ALL' ? 'ทั่วประเทศ' : (x.scope_type === 'AREA' ? areaT(x.scope_code) : x.scope_code)).join(', ') || 'ยังไม่ให้สิทธิ์';
  m.innerHTML = `<header><h1>ผู้ใช้และสิทธิ์</h1><div class="mute">${us.data.length} คน</div></header>${form()}${us.data.map((u) => `<details><summary class="card" style="display:block;cursor:pointer"><b>${esc(u.full_name || u.email)}</b> <span class="pill ${u.active ? '' : 'bad'}">${u.active ? (u.role === 'ADMIN' ? 'Admin' : 'ผู้ใช้') : 'ปิด'}</span><br><span class="mute">${esc(u.email)} · ${esc(lab(u))}</span></summary><div style="margin-top:8px">${form(u)}</div></details>`).join('')}`;
  const temp = async (email, o) => { const { data, error } = await sb.functions.invoke('admin-users', { body: { email } }); if (error) { let t = error.message; try { t = (await error.context.json()).error || t; } catch (x) { /* ไม่มีรายละเอียด */ } throw new Error(t); } o.innerHTML = `<div class="drop">รหัสผ่านชั่วคราวของ ${esc(email)}<br><b style="font-size:20px;user-select:all">${esc(data.password)}</b><br><span class="mute">แสดงครั้งเดียว ส่งให้เจ้าตัวเท่านั้น ระบบจะให้ตั้งใหม่เมื่อเข้าครั้งแรก</span></div>`; };
  $$('form[data-e]', m).forEach((f) => { f.onsubmit = (e) => { e.preventDefault(); act($('button.go', f), async () => { const em = f.email.value.trim().toLowerCase(), isNew = !f.dataset.e, bs = f.br.value.split(/[\s,]+/).filter(Boolean), no = bs.find((c) => !branches.some((b) => b.code === c)); if (no) throw new Error('ไม่พบสาขา ' + no);
      const S = $$('[name=sc]:checked', f).map((x) => x.value.split('|')).concat(bs.map((c) => ['BRANCH', c])), pr = $$('[name=pr]:checked', f).map((x) => x.value); if (f.role.value === 'VIEWER' && !S.length) throw new Error('เลือกพื้นที่ที่ให้เห็นอย่างน้อย 1 อย่าง');
      const row = { email: em, full_name: f.nm.value.trim() || null, role: f.role.value, products: pr.length ? pr : null, see_person: f.sp.checked, can_export: f.ce.checked, active: f.ac.checked }; ok(await (isNew ? sb.from('app_users').insert(row) : sb.from('app_users').update(row).eq('email', em)));
      ok(await sb.from('user_scopes').delete().eq('email', em)); if (S.length) ok(await sb.from('user_scopes').insert(S.map(([a, b]) => ({ email: em, scope_type: a, scope_code: b })))); if (isNew) { await temp(em, $('[data-o]', f)); f.dataset.e = em; f.email.readOnly = true; $('button.go', f).textContent = 'บันทึก'; } else again(); }); };
    const r = $('[data-r]', f); if (r) r.onclick = () => { if (confirm('ออกรหัสผ่านชั่วคราวใหม่ให้ ' + f.dataset.e + ' ? รหัสเดิมจะใช้ไม่ได้')) act(r, () => temp(f.dataset.e, $('[data-o]', f)), 'ออกรหัสแล้ว'); }; });
}
boot();
})();
