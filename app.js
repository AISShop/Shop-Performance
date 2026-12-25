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
const st = { p: null, s: '', g: 'AREA', a: '', l: '', m: '' };

let tt; function toast(m, err) { const t = $('#toast'); t.textContent = m; t.className = 'on' + (err ? ' err' : ''); clearTimeout(tt); tt = setTimeout(() => t.className = '', err ? 7000 : 3000); }
const msg = (e) => /JWT|expired/i.test(e.message) ? 'หมดเวลาใช้งาน กรุณาเข้าสู่ระบบใหม่' : /fetch|network/i.test(e.message) ? 'เชื่อมต่อไม่ได้ ลองใหม่อีกครั้ง' : /row-level|permission/i.test(e.message) ? 'ไม่มีสิทธิ์ทำรายการนี้' : e.message;
const ok = (r) => { if (r.error) throw r.error; return r.data; };
// อ่านให้ครบทุกแถว (เซิร์ฟเวอร์ส่งครั้งละไม่เกิน 1,000)
async function all(mk) { let o = [], i = 0, d; do { d = ok(await mk().range(i, i + 999)); o = o.concat(d); i += 1000; } while (d.length === 1000); return o; }
const args = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== '' && v != null));
const rep = async (o) => { const l = await all(() => sb.rpc('report', args(o)).order('key')); if (o.p_group === 'BRANCH') l.forEach((x) => x.label = noA(x.label)); return l; };
const days = (o) => all(() => sb.rpc('report_days', args(o)).order('key').order('sale_date'));
const seg = (list, on, act) => `<div class="row seg">${list.map(([v, n]) => `<button class="b" data-${act}="${esc(v)}" aria-pressed="${v === on}">${esc(n)}</button>`).join('')}</div>`;
const tabs = (on) => `<div class="tabs" role="group" aria-label="Area">${[['', 'ทุก Area']].concat(areas().map((x) => [x, areaT(x)])).map(([v, n]) => `<button class="b" data-ar="${esc(v)}" aria-pressed="${v === on}">${esc(n)}</button>`).join('')}</div>`;
const onTabs = (m, f) => { $$('[data-ar]', m).forEach((b) => b.onclick = () => f(b.dataset.ar)); const t = $('.tabs', m), c = t && $('[aria-pressed=true]', t); if (c) t.scrollLeft = c.offsetLeft - t.offsetLeft - t.clientWidth / 2 + c.offsetWidth / 2; };
const opt = (l, on) => l.map(([v, n]) => `<option value="${esc(v)}"${v === on ? ' selected' : ''}>${esc(n)}</option>`).join('');
const prod = (id) => products.find((x) => x.id === id), ser = (id) => series.filter((x) => x.product_id === id);
const aOrd = (a) => !a || a === '-' ? 1e9 : /^\d+$/.test(a) ? +a : 1e6, byArea = (x, y) => aOrd(x.area) - aOrd(y.area) || String(x.area || '').localeCompare(String(y.area || ''));
const areaT = (a) => !a || a === '-' ? 'ยังไม่ระบุ Area' : /^\d+$/.test(a) ? 'Area ' + a : a, bySort = (a, b) => a.localeCompare(b, 'en', { numeric: true });
const areas = () => { const l = branches.filter((b) => b.status === 'ACTIVE' || b.status === 'CLOSED'); return [...new Set(l.map((b) => b.area).filter(Boolean))].sort(bySort); };
const live = () => branches.filter((b) => b.status === 'ACTIVE').sort((x, y) => byArea(x, y) || x.code.localeCompare(y.code));
// ชื่อที่แสดงไม่มีชื่อบริษัท
const noA = (n) => String(n == null ? '' : n).replace(/(^|[^A-Za-z])AIS(?![A-Za-z])[\s_]*/g, '$1').replace(/เอไอเอส\s*/g, '').replace(/\s{2,}/g, ' ').trim();
const bname = (n) => noA(n).replace(/^ช็อปและเซเรเนด คลับ/, 'Shop+Serenade').replace(/^เซเรเนดคลับ/, 'Serenade').replace(/^(Shop\s+|ช็อป\s*)/i, '');
const months = () => { const o = []; let [y, m] = P(info.from), [ty, tm] = P(today()); while (y < ty || (y === ty && m <= tm)) { o.unshift([iso(y, m, 1), MN[m - 1] + ' ' + y]); if (++m > 12) { m = 1; y++; } } return o.length ? o : [[info.from, dt(info.from)]]; };
// Care Plus ใช้ถึงวันที่ที่มีครบทั้งไฟล์ Care และไฟล์ขาย เพื่อให้ตัวตั้งกับตัวหารเป็นช่วงเดียวกัน
const period = (p) => { const [y, m] = P(st.m), end = iso(y, m, dim(y, m)), day = info.daily || today(), last = p && p.method === 'CARE_ATTACH' && info.care && info.care < day ? info.care : day; return { from: st.m, to: last < st.m ? st.m : last < end ? last : end, dim: dim(y, m) }; };

// ---------- เข้าสู่ระบบ ----------
function login(note) {
  app.innerHTML = `<div class="login"><section class="hero"><div class="dots" aria-hidden="true"><i style="width:120px;height:120px;background:conic-gradient(#8fd400 72%,#2f4d23 0)"></i><i style="width:80px;height:80px;background:conic-gradient(#ffb454 46%,#2f4d23 0)"></i><i style="width:56px;height:56px;background:conic-gradient(#b6f03c 88%,#2f4d23 0)"></i></div><div><div class="t">Shop<br>Performance</div><div>Trade-in · Care Plus · Tablet · Finance · Smart Watch</div></div></section>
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
  info = ok(r[0]); products = ok(r[1]).filter((x) => x.active || me.role === 'ADMIN'); series = ok(r[2]); branches = ok(r[3]); branches.forEach((b) => b.name = noA(b.name));
}

// ---------- โครงหน้า ----------
const PAGES = { home: ['หน้าแรก', home], dash: ['Dashboard', dash], report: ['Report', report], load: ['โหลดไฟล์', load, 1], branch: ['สาขา', branchPage, 1], product: ['สินค้า', productPage, 1], staff: ['พนักงาน', staffPage, 0, 1], target: ['เป้า', targetPage, 1], user: ['ผู้ใช้', userPage, 1] };
const IC = { home: '<path d="M3 11l9-8 9 8M5 9.5V21h14V9.5"/>', dash: '<path d="M4 20V11M10 20V4M16 20v-7M21 20H3"/>', report: '<path d="M6 3h9l4 4v14H6zM9 12h7M9 16h7"/>', load: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>', branch: '<path d="M4 10v10h16V10M3 10l2-6h14l2 6zM10 20v-5h4v5"/>', product: '<path d="M7 2h10v20H7zM11 18h2"/>', staff: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>', target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4"/>', user: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16 7l3 3"/>', pw: '<path d="M6 11h12v10H6zM8 11V8a4 4 0 018 0v3"/>', out: '<path d="M14 4H5v16h9M10 12h11M17 8l4 4-4 4"/>', menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>' };
const ic = (k) => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${IC[k]}</svg>`;
// เมนูมือถือ : แผงขาวเลื่อนจากซ้าย
function drawer(on) {
  const n = $('nav'), b = $('#mn'); if (!n || !b) return; n.classList.toggle('on', on); $('#dim').classList.toggle('on', on); b.setAttribute('aria-expanded', on); document.body.style.overflow = on ? 'hidden' : ''; (on ? $('#mx') : b).focus({ preventScroll: true });
}
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('nav.on')) drawer(false); });
function go(p) {
  document.body.style.overflow = '';
  const can = (v) => (!v[2] || me.role === 'ADMIN') && (!v[3] || me.see_person);
  page = PAGES[p] && can(PAGES[p]) ? p : 'home'; const id = ++seq;
  app.innerHTML = `<div class="wrap"><div class="mb"><button id="mn" aria-label="เปิดเมนู" aria-expanded="false">${ic('menu')}</button><b>Shop Performance</b><span>${PAGES[page][0]}</span></div><div id="dim"></div><nav aria-label="เมนูหลัก"><b>Shop Performance</b><button id="mx" aria-label="ปิดเมนู">${ic('x')}</button>${Object.entries(PAGES).filter(([, v]) => can(v)).map(([k, v]) => `<button data-go="${k}"${k === page ? ' aria-current="page"' : ''}>${ic(k)}${v[0]}</button>`).join('')}<button class="who" data-acc="pw">${ic('pw')}เปลี่ยนรหัส</button><button data-acc="out">${ic('out')}ออก</button></nav><main id="m" class="wrap" style="padding:0"><p class="wait">กำลังโหลด…</p></main></div>`;
  $$('[data-go]').forEach((b) => b.onclick = () => go(b.dataset.go)); $('#mn').onclick = () => drawer(true); $('#mx').onclick = $('#dim').onclick = () => drawer(false); $('[data-acc=pw]').onclick = () => newPass(); $('[data-acc=out]').onclick = async () => { await sb.auth.signOut(); me = null; page = 'home'; Object.assign(st, { p: null, s: '', g: 'AREA', a: '', l: '', m: '' }); login(); };
  const c = $('nav [aria-current]'); if (c && innerWidth > 800) c.scrollIntoView({ block: 'nearest', inline: 'center' });
  run(id, PAGES[page][1]);
}
async function run(id, f) { const m = $('#m'); try { await f(m, () => id === seq); } catch (e) { if (id === seq) { m.innerHTML = `<div class="card"><h2>แสดงข้อมูลไม่ได้</h2><div>${esc(msg(e))}</div></div>`; } } }
const again = () => run(++seq, PAGES[page][1]);
new MutationObserver(() => { if (innerWidth <= 800) $$('.seg:not([data-v])').forEach((t) => { t.dataset.v = 1; const c = $('[aria-pressed=true]', t); if (c) t.scrollLeft = c.offsetLeft - t.offsetLeft - t.clientWidth / 2 + c.offsetWidth / 2; }); }).observe(app, { childList: true, subtree: true });
const mbar = () => `<label class="row">เดือน <select id="mo">${opt(months(), st.m)}</select></label>`;
const stamp = () => `<div class="mute">${info.daily ? `ข้อมูลขายถึง ${dt(info.daily)} · Care Plus ถึง ${dt(info.care)}` : 'ยังไม่มีข้อมูลขายในระบบ'}</div>`;

// ---------- การ์ดวงแหวน ----------
const noT = (p) => p.method === 'ORDER_PREFIX';   // Quick Pay : ไม่มีเป้า แสดงจำนวนและสัดส่วนของยอดรวม
const share = (l, t) => { l.forEach((x) => x.share = t && +t.den ? +x.den / +t.den : null); return l; };
function calc(p, r, old, pr) {
  const money = p.target_unit !== 'PCT', val = p.target_unit === 'BAHT' ? +r.amount : p.target_unit === 'UNIT' ? +r.den : +r.num, t = r.target == null ? null : +r.target;
  const o = old ? (p.target_unit === 'BAHT' ? +old.amount : p.target_unit === 'UNIT' ? +old.den : +old.num) : null, pct = r.pct == null ? null : +r.pct;
  const need = t == null ? null : money ? pace(pr) : t, k = pct == null || !need ? null : pct / need;
  const s = k == null ? ['ยังไม่ตั้งเป้า', 'mute', '#a9bd93'] : k >= 1 ? [money ? 'ตามแผน' : 'ถึงเป้า', 'ok', '#3f7d00'] : k >= .85 ? [money ? 'ใกล้แผน' : 'ใกล้เป้า', 'warn', '#d98200'] : [money ? 'ช้ากว่าแผน' : 'ต่ำกว่าเป้า', 'bad', '#c02a2a'];
  return { val, t, pct, need, s, money, ring: pct == null ? 0 : Math.max(0, Math.min(100, pct * 100)), tick: need == null ? null : Math.min(1, need), mom: o ? val / o - 1 : null };
}
const pace = (pr) => P(pr.to)[2] / pr.dim;
const momT = (x) => x == null ? 'ไม่มีเดือนก่อน' : (x >= 0 ? '▲ ' : '▼ ') + Math.abs(x * 100).toFixed(1) + '%';
const big = (p, n) => p.target_unit === 'BAHT' ? (n >= 1e6 ? nf(n / 1e6, 2) + ' ล้าน' : nf(n)) : nf(n);
const unit = (p) => p.method === 'ORDER_PREFIX' ? 'รายการ' : 'เครื่อง';
const frac = (p, r) => p.target_unit === 'PCT' ? `${nf(r.num)} / ${nf(r.den)}` : p.target_unit === 'BAHT' ? `${big(p, +r.amount)} บาท · ${nf(r.den)} ${unit(p)}` : `${nf(r.den)} ${unit(p)}${+r.amount ? ` · ${big({ target_unit: 'BAHT' }, +r.amount)} บาท` : ''}`;
const tgtT = (p, c) => c.t == null ? '–' : p.target_unit === 'PCT' ? pc(c.t) : big(p, c.t);
// แท่งครบทุกวันของเดือน : วันที่ยังไม่ถึงหรือยังไม่มีไฟล์จะเว้นว่าง
function dayS(p, a, b, pr) {
  const [y, m] = P(pr.from), n = dim(y, m), [py, pm] = P(back(pr.from)), pn = dim(py, pm), H = new Set(info.days || []), l = [...Array(n)].map((_, i) => iso(y, m, i + 1)), hasB = Object.keys(b).length;
  const v = l.map((d) => a[d] != null ? +a[d] : d <= pr.to && H.has(d) ? 0 : null), w = l.map((_, i) => i < pn ? +(b[iso(py, pm, i + 1)] || 0) : null), mx = Math.max(1, ...v.map((x) => x || 0), ...w.map((x) => x || 0)), u = p.target_unit === 'BAHT', mil = u && mx >= 1e6;
  const last = v.reduce((a, x, i) => x ? i : a, -1), g = (x) => x == null ? '' : !u ? nf(x) : mil ? nf(x / 1e6, 2) : nf(x / 1e3, x && Math.abs(x) < 1e4 ? 1 : 0);
  return { m, n, l, v, w, hasB, mx, last, g, un: u ? (mil ? ' (ล้านบาท)' : ' (พันบาท)') : '' };
}
function spark(p, a, b, pr) {
  const { m, n, l, v, w, hasB, mx, last, g, un } = dayS(p, a, b, pr);
  return [un, `<div style="--n:${n}"><div class="chart"><div class="bars">${v.map((x, i) => `<i${v[i] < 0 ? ' class="neg"' : i === last ? ' class="now"' : ''} title="${i + 1} ${MN[m - 1]} : ${x == null ? 'ยังไม่มีข้อมูล' : g(x)}${hasB && w[i] != null ? ` · เดือนก่อน ${g(w[i])}` : ''}" style="height:${x == null ? 0 : Math.max(0, x) / mx * 100}%${x == null ? ';min-height:0' : ''}"></i>`).join('')}</div>${hasB ? `<svg aria-hidden="true" viewBox="0 0 ${n * 100} 100" preserveAspectRatio="none"><polyline points="${w.map((x, i) => x == null ? '' : i * 100 + 50 + ',' + (97 - Math.max(0, x) / mx * 94).toFixed(0)).join(' ')}" fill="none" stroke="#d9480f" stroke-width="2" vector-effect="non-scaling-stroke"/></svg>` : ''}</div><div class="days">${l.map((d, i) => `<span><b${v[i] ? v[i] < 0 ? ' class="neg"' : '' : ' class="z"'}>${g(v[i])}</b>${hasB ? `<em>${g(w[i])}</em>` : ''}<span${v[i] == null ? ' class="z"' : ''}>${i + 1}</span></span>`).join('')}</div></div>`];
}
// โดนัท : ส่วนโค้ง = ผลงานจริง, ขีด = เป้า
const donut = (o) => `<svg class="donut" viewBox="0 0 120 120" role="img" aria-label="${esc(o.v + ' ' + o.sub)}"><circle class="tr" cx="60" cy="60" r="50"/>${o.f > 0 ? `<circle class="ar" cx="60" cy="60" r="50" pathLength="100" stroke="url(#g-${o.col})" stroke-dasharray="${Math.min(100, o.f)} 100"${o.f > 99.5 ? ' stroke-linecap="butt"' : ''} transform="rotate(-90 60 60)"/>` : ''}${o.tick != null ? `<line class="tk" x1="60" y1="1.5" x2="60" y2="18.5" transform="rotate(${(o.tick * 360).toFixed(1)} 60 60)"/>` : ''}<text class="dv" x="60" y="${o.sub ? 62 : 67}" style="font-size:${o.v.length > 6 ? 17 : o.v.length > 5 ? 20 : 23}px">${esc(o.v)}</text>${o.sub ? `<text class="ds" x="60" y="78">${esc(o.sub)}</text>` : ''}</svg>`;
// สรุปหนึ่งการ์ด : ค่ากลางโดนัท สถานะ และรายการข้างโดนัท
function view(p, r, old, pr, o) {
  const c = calc(p, r, old, pr), baht = (n) => big({ target_unit: 'BAHT' }, +n) + ' บาท', nd = (info.days || []).filter((d) => d >= pr.from && d <= pr.to).length, mom = ['MoM', c.mom == null ? '–' : momT(c.mom), c.mom == null ? 'mute' : c.mom < 0 ? 'bad' : 'ok'];
  if (noT(p)) return { d: { v: nf(r.den), sub: 'รายการ', f: o.all ? 100 : (r.share || 0) * 100, col: 'ok' }, pill: null, st: [o.all ? null : ['สัดส่วน', `${pc(r.share)} ของ${o.base || 'ยอดรวม'}`], ['ยอดเงิน', baht(r.amount)], ['เฉลี่ยต่อวัน', nd ? nf(r.den / nd, 1) + ' รายการ' : '–'], mom] };
  const k = c.t == null ? 'mute' : c.s[1], M = p.target_unit === 'BAHT' && +r.amount >= 1e6, lack = c.t == null || c.pct == null ? 0 : c.money ? c.t - c.val : Math.ceil(c.t * r.den - r.num - 1e-9);
  const d = c.pct != null ? { v: pc(c.pct), sub: c.money ? 'ของเป้า' : '%ATR', f: c.ring, tick: c.tick, col: k } : c.money ? { v: M ? nf(r.amount / 1e6, 2) : nf(c.val), sub: M ? 'ล้านบาท' : p.target_unit === 'BAHT' ? 'บาท' : unit(p), f: 0, col: k } : { v: '–', sub: '', f: 0, col: k };
  return { d, pill: [c.s[0], k], st: [['เป้า', c.t == null ? '–' : tgtT(p, c) + (p.target_unit === 'BAHT' ? ' บาท' : '')], c.money ? ['ทำได้', p.target_unit === 'BAHT' ? baht(r.amount) : nf(r.den) + ' ' + unit(p)] : ['ทำได้', `${nf(r.num)} / ${nf(r.den)}`], p.target_unit === 'BAHT' ? ['จำนวน', nf(r.den) + ' ' + unit(p)] : null, lack > 0 ? ['ขาดอีก', p.target_unit === 'BAHT' ? baht(lack) : nf(lack) + (c.money ? ' ' + unit(p) : ' รายการ'), 'bad'] : null, +r.paid ? ['ยอดผ่อน', baht(r.paid)] : null, mom] };
}
const stats = (l) => `<span class="st">${l.filter(Boolean).map(([h, v, k]) => `<span><span>${h}</span><b${k ? ` class="${k}"` : ''}>${esc(v)}</b></span>`).join('')}</span>`;
const pillT = (x) => x ? `<span class="pill ${x[1] === 'ok' ? '' : x[1]}">${x[0]}</span>` : '';
const dayT = (pr, u) => `<span class="dt">รายวัน ${MN[P(pr.from)[1] - 1]}${u}</span>`;
function card(p, r, old, a, b, pr, o) {
  const [u, sp] = spark(p, a || {}, b || {}, pr), w = view(p, r, old, pr, o);
  return `<button class="card" data-k="${esc(o.k)}"${o.stop ? ' disabled' : ''}><span class="hd"><span><span class="name">${esc(o.name)}</span>${o.sub ? `<span class="sub">${esc(o.sub)}</span>` : ''}</span>${pillT(w.pill)}</span><span class="bd">${donut(w.d)}${stats(w.st)}</span><span class="mt">${dayT(pr, u)}${sp}</span></button>`;
}
// ข้อมูลหนึ่งการ์ดสำหรับรูปสรุป
const snap = (p, r, old, a, b, pr, o) => { const w = view(p, r, old, pr, o), y = dayS(p, a || {}, b || {}, pr); return { name: o.name, sub: o.sub || '', pill: w.pill, d: w.d, st: w.st.filter(Boolean), day: { ...y, t: MN[y.m - 1] + y.un } }; };
const shot = async (b, f) => { b.disabled = true; try { await f(); } catch (e) { toast(msg(e), 1); } b.disabled = false; };
const SNOTE = 'วงแหวน = ผลงานจริง · ขีด = เป้า · สีเขียว = เดือนนี้ · สีส้ม = เดือนก่อน';
async function pull(p, o) {
  const pr = period(p), q = { p_product: p.id, p_series: o.s, p_area: o.a, p_location: o.l }, pf = back(pr.from), pt = back(pr.to);
  const [py, pm] = P(pf), mon = (f, t) => all(() => sb.rpc('report_month', args({ ...q, p_group: o.g, p_from: f, p_to: t })).order('key')), ix = (l) => Object.fromEntries(l.map((x) => [x.key, x.d]));
  const [cur, old, d1, d2, tot] = await Promise.all([rep({ ...q, p_group: o.g, p_from: pr.from, p_to: pr.to }), rep({ ...q, p_group: o.g, p_from: pf, p_to: pt }), mon(pr.from, pr.to), mon(pf, iso(py, pm, dim(py, pm))), noT(p) ? rep({ ...q, p_group: 'ALL', p_from: pr.from, p_to: pr.to }) : []]);
  return { pr, cur: share(cur, tot[0]), old: Object.fromEntries(old.map((x) => [x.key, x])), a: ix(d1), b: ix(d2) };
}
const NOTE = '<div class="mute">วงแหวน = ผลงานจริง · ขีดบนวงแหวน = เป้า (ยอดขายเป็นบาท ขีด = จุดที่ควรถึงวันนี้) · แท่งและเลขสีเขียว = เดือนนี้ · เส้นและเลขสีส้ม = วันเดียวกันของเดือนก่อน · ช่องว่าง = ยังไม่มีไฟล์ของวันนั้น · ค่าติดลบสีแดง = ยกเลิกของบิลวันนั้น</div>';

async function home(m, alive) {
  const L = products.filter((x) => x.active), D = await Promise.all(L.map((p) => pull(p, { g: 'ALL' }))); if (!alive()) return;
  const pr = period(), H = (p, i) => { const d = D[i], r = d.cur[0] || { num: 0, den: 0, amount: 0, pct: null, target: null }; return [p, r, d.old.ALL, d.a.ALL, d.b.ALL, d.pr, { k: p.id, name: p.name, all: 1, sub: d.pr.to !== pr.to ? 'ถึง ' + P(d.pr.to)[2] + ' ' + MN[P(d.pr.to)[1] - 1] : '' }]; };
  m.innerHTML = `<header class="row sp"><div><h1>ภาพรวม · ${me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ของฉัน'}</h1><div class="mute">สะสม ${dt(pr.from)} ถึง ${dt(pr.to)}</div>${stamp()}</div><div class="row">${mbar()}${me.can_export ? '<button class="b" id="cp">Capture</button><button class="b go" id="xa">Export ทั้งหมด</button>' : ''}</div></header><div class="grid">${L.map((p, i) => card(...H(p, i))).join('')}</div>${NOTE}<div id="todo"></div>`;
  if ($('#cp')) $('#cp').onclick = (e) => shot(e.target, () => window.ShopCapture.open({ title: 'ภาพรวม · ' + (me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ของฉัน'), sub: `สะสม ${dt(pr.from)} ถึง ${dt(pr.to)}`, cards: L.map((p, i) => snap(...H(p, i))), note: SNOTE, file: `Summary_${pr.to}.png` }));
  $('#mo').onchange = (e) => { st.m = e.target.value; again(); }; if ($('#xa')) $('#xa').onclick = (e) => act(e.target, () => { st.a = st.l = ''; return exportAll(); }, 'ดาวน์โหลดแล้ว');
  $$('[data-k]', m).forEach((b) => b.onclick = () => { Object.assign(st, { p: b.dataset.k, s: '', g: 'AREA', a: '', l: '' }); if (areas().length < 2) st.g = 'BRANCH'; go('dash'); });
  if (me.role === 'ADMIN') { const pend = branches.filter((b) => b.status === 'PENDING').length; const [mi, un, pm] = await Promise.all([sb.rpc('missing_files', { p_from: pr.from, p_to: pr.to }), unmapped(pr), all(() => sb.from('product_models').select('product_id,model').order('product_id').order('model'))]); if (!alive()) return;
    const li = [], na = live().filter((b) => !b.area).length; if (na) li.push(['branch', `สาขาที่ยังไม่ระบุ Area ${na} แห่ง`]); if (mi.data && mi.data.length) li.push(['load', `ไฟล์ Daily ยังขาด ${mi.data.length} รายการ`]); if (pend) li.push(['branch', `สาขาใหม่รอยืนยัน ${pend} แห่ง`]); L.filter(hasModels).forEach((p) => { const k = similar(pm.filter((x) => x.product_id === p.id), un); if (k.length) li.push(['product', `${p.name}: มีรุ่นที่อาจต้องเพิ่ม ${k.length} รุ่น`, p.id]); });
    if (li.length) { $('#todo').innerHTML = `<div class="card"><h2>รอคุณจัดการ</h2>${li.map(([k, t, i]) => `<div class="row sp"><span>${esc(t)}</span><button class="b s dark" data-t="${k}" data-i="${esc(i || '')}">เปิดดู</button></div>`).join('')}</div>`; $$('[data-t]').forEach((b) => b.onclick = () => { if (b.dataset.i) st.p = b.dataset.i; go(b.dataset.t); }); } }
}

async function dash(m, alive) {
  const L = products.filter((x) => x.active), p = prod(st.p) || L[0]; if (!p) { m.innerHTML = '<div class="card">ยังไม่มี Product ที่ดูได้</div>'; return; } st.p = p.id;
  if (st.g === 'STAFF' && !me.see_person) st.g = 'BRANCH';
  const ss = ser(p.id), locs = live().filter((b) => !st.a || (b.area || '-') === st.a), views = [['AREA', 'By Area'], ['BRANCH', 'By Location']].concat(me.see_person ? [['STAFF', 'By Staff']] : []);
  const bn = (c) => bname((branches.find((b) => b.code === c) || { name: c }).name), root = me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ของฉัน';
  if (st.l && !st.a) st.a = (branches.find((b) => b.code === st.l) || {}).area || '-';
  const crumb = `<div class="crumb">${[['', root]].concat(st.a ? [['A', areaT(st.a)]] : [], st.l ? [['L', bn(st.l)]] : []).map(([k, n], i, l) => i < l.length - 1 ? `<button data-cr="${k}">${esc(n)}</button><span>›</span>` : `<b>${esc(n)}</b>`).join('')}</div>`;
  const head = (sub) => `<header class="row sp"><div><h1>${esc(p.name)}${st.s ? ' ' + esc((ss.find((x) => x.code === st.s) || {}).name) : ''}</h1><div class="mute">${sub}</div></div>${mbar()}</header><div class="row sp">${seg(L.map((x) => [x.id, x.name]), p.id, 'p')}${seg(views, st.g, 'g')}</div>${areas().length > 1 ? tabs(st.a) : ''}${ss.length > 1 ? seg([['', 'รวม']].concat(ss.map((x) => [x.code, x.name])), st.s, 's') : ''}
  <div class="row sp">${crumb}<select id="lc" aria-label="Location"><option value="">ทุก Location</option>${opt(locs.map((b) => [b.code, b.code + ' ' + bname(b.name)]), st.l)}</select></div>`;
  const wire = () => { $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; st.s = ''; again(); }); $$('[data-g]', m).forEach((b) => b.onclick = () => { st.g = b.dataset.g; if (st.g !== 'STAFF') st.l = ''; if (st.g === 'AREA') st.a = ''; again(); }); $$('[data-s]', m).forEach((b) => b.onclick = () => { st.s = b.dataset.s; again(); });
    onTabs(m, (v) => { st.a = v; st.l = ''; if (v && st.g === 'AREA') st.g = 'BRANCH'; again(); }); $$('[data-cr]', m).forEach((b) => b.onclick = () => { st.l = ''; if (!b.dataset.cr) { st.a = ''; st.g = 'AREA'; } else st.g = 'BRANCH'; again(); });
    $('#mo').onchange = (e) => { st.m = e.target.value; again(); }; $('#lc').onchange = (e) => { st.l = e.target.value; if (st.l && me.see_person) st.g = 'STAFF'; again(); }; };
  m.innerHTML = head('กำลังโหลด…'); wire();
  // หัวกลุ่ม : ยอดราย Area (มุมมองสาขาและพนักงาน) และรายสาขา (มุมมองพนักงาน)
  const w0 = period(p), sum = (g) => rep({ p_product: p.id, p_series: st.s, p_area: st.a, p_location: st.l, p_group: g, p_from: w0.from, p_to: w0.to });
  const [d, t, gA, gB] = await Promise.all([pull(p, st), pull(p, { ...st, g: 'ALL' }), st.g === 'AREA' ? [] : sum('AREA'), st.g === 'STAFF' ? sum('BRANCH') : []]); if (!alive()) return;
  const T = t.cur[0] || { num: 0, den: 0, amount: 0, paid: 0, pct: null, target: null }; [gA, gB].forEach((l) => share(l, T));
  const V = (r) => calc(p, r, null, d.pr).val, rows = d.cur.filter((r) => +r.den || +r.num || +r.amount).sort((x, y) => (y.pct == null ? -1 : +y.pct) - (x.pct == null ? -1 : +x.pct) || V(y) - V(x)), rk = {}; rows.forEach((x, i) => rk[x.key] = i + 1); rows.sort((x, y) => byArea(x, y) || rk[x.key] - rk[y.key]);
  const base = st.l ? 'สาขา' : st.a ? areaT(st.a) : me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่', w = view(p, T, t.old.ALL, t.pr, { all: 1 }), [tu, ts] = spark(p, t.a.ALL || {}, t.b.ALL || {}, t.pr);
  const A1 = (r) => [p, r, d.old[r.key], d.a[r.key], d.b[r.key], d.pr, { k: r.key, name: st.g === 'BRANCH' ? bname(r.label) : r.label, sub: (st.g === 'BRANCH' ? r.location_code + ' · ' : st.g === 'STAFF' ? areaT(r.area) + ' › ' + bn(r.location_code) + ' · ' : '') + 'อันดับ ' + rk[r.key], base, stop: st.g === 'STAFF' || (st.g === 'BRANCH' && !me.see_person) }], one = (r) => card(...A1(r));
  const canCap = me.can_export && rows.length && (st.g === 'AREA' || (st.g === 'BRANCH' && new Set(rows.map((x) => x.area)).size === 1));   // รูปสรุป : ทุก Area หรือทุกสาขาใน Area เดียว
  const group = (l, f) => { const o = new Map(); l.forEach((x) => { const k = f(x); if (!o.has(k)) o.set(k, []); o.get(k).push(x); }); return [...o]; };
  const mini = (r) => { if (!r) return ''; const v = view(p, r, null, d.pr, { base }); return `<span class="mini"><span class="bar"><i class="${v.d.col}" style="width:${Math.max(0, Math.min(100, v.d.f))}%"></i>${v.d.tick != null ? `<u style="left:${v.d.tick * 100}%"></u>` : ''}</span><b>${esc(v.d.v)}${noT(p) || r.pct == null ? ' ' + esc(v.d.sub) : ''}</b><span class="mute">${noT(p) ? pc(r.share) : esc(frac(p, r))}</span></span>`; };
  const areaH = (a, n) => `<div class="ah"><h2>${esc(areaT(a))}</h2><span class="mute">${n}</span>${mini(gA.find((x) => (x.area || x.key || '-') === (a || '-') || x.key === (a || '-')))}</div>`;
  const byLoc = {}; if (st.g === 'STAFF') rows.forEach((r) => (byLoc[r.location_code] = byLoc[r.location_code] || []).push(r));
  const body = !rows.length ? '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>'
    : st.g === 'AREA' ? `<div class="grid">${rows.map(one).join('')}</div>`
    : st.g === 'BRANCH' ? group(rows, (r) => r.area || '-').map(([a, l]) => `<section class="sec">${areaH(a, nf(l.length) + ' สาขา')}<div class="grid">${l.map(one).join('')}</div></section>`).join('')
    : `${st.l ? '' : '<div class="row sp"><span class="mute">กดชื่อสาขาเพื่อดูพนักงาน</span><span class="row"><button class="b s" data-op="1">เปิดทุกสาขา</button><button class="b s" data-op="">ปิดทั้งหมด</button></span></div>'}${group(rows, (r) => r.area || '-').map(([a, l]) => { const G = group(l.slice().sort((x, y) => x.location_code.localeCompare(y.location_code)), (r) => r.location_code); return `<section class="sec">${areaH(a, `${nf(G.length)} สาขา · ${nf(l.length)} คน`)}${G.map(([c, q]) => `<details class="loc" data-loc="${esc(c)}"><summary><span class="ln"><b>${esc(bn(c))}</b><span class="mute">${esc(c)} · ${nf(q.length)} คน</span></span>${mini(gB.find((x) => x.key === c))}</summary><div class="grid"></div></details>`).join('')}</section>`; }).join('')}`;
  m.innerHTML = head(`สะสม ${dt(d.pr.from)} ถึง ${dt(d.pr.to)}`) + `<section class="card total"><div class="hd"><div class="name">รวม ${esc(st.l ? bn(st.l) : st.a ? areaT(st.a) : root)}</div>${pillT(w.pill)}</div><div class="tb"><div class="bd">${donut(w.d)}${stats(w.st)}</div><div class="tc">${dayT(t.pr, tu)}${ts}</div></div>${me.can_export ? `<div class="row"><button class="b go" id="ex">Export ${esc(p.name)}</button>${me.role === 'ADMIN' ? '<button class="b" id="xa">Export ทุก Product</button>' : ''}${canCap ? '<button class="b" id="cp">Capture</button>' : ''}</div>` : ''}</section>${body}${rows.length ? (noT(p) ? NOTE.replace(/วงแหวน = .*?\) · /, 'วงแหวน = สัดส่วนต่อยอดรวม · ') : NOTE) : ''}`; wire();
  if ($('#cp')) $('#cp').onclick = (e) => shot(e.target, () => { const sn = st.s ? ' ' + (ss.find((x) => x.code === st.s) || {}).name : '', ar = st.g === 'AREA' ? '' : areaT(rows[0].area); return window.ShopCapture.open({ title: `${p.name}${sn} · ${ar ? ar + ' ทุกสาขา' : 'ทุก Area'}`, sub: `สะสม ${dt(d.pr.from)} ถึง ${dt(d.pr.to)}`, total: snap(p, T, t.old.ALL, t.a.ALL, t.b.ALL, t.pr, { all: 1, name: 'รวม ' + (ar || root) }), cards: rows.map((r) => snap(...A1(r))), note: noT(p) ? SNOTE.replace('ผลงานจริง · ขีด = เป้า', 'สัดส่วนต่อยอดรวม') : SNOTE, file: `${p.name.replace(/[^\w\u0E00-\u0E7F]+/g, '_')}_${(ar || 'All_Area').replace(/\s+/g, '_')}_${d.pr.to}.png` }); });
  if ($('#ex')) $('#ex').onclick = (e) => act(e.target, () => exportProduct(p, d.pr.from, d.pr.to), 'ดาวน์โหลดแล้ว'); if ($('#xa')) $('#xa').onclick = (e) => act(e.target, () => exportAll({ p_area: st.a, p_location: st.l }), 'ดาวน์โหลดแล้ว');
  // สร้างการ์ดพนักงานเมื่อเปิดสาขาเท่านั้น
  const DL = $$('details.loc', m), fillL = (x) => { const g = $('.grid', x); if (x.open && !g.firstChild) g.innerHTML = byLoc[x.dataset.loc].map(one).join(''); }; DL.forEach((x) => x.ontoggle = () => fillL(x)); if (DL.length && (st.l || st.a)) { DL[0].open = true; fillL(DL[0]); }
  $$('[data-op]', m).forEach((b) => b.onclick = () => DL.forEach((x) => { x.open = !!b.dataset.op; fillL(x); }));
  $$('button.card[data-k]', m).forEach((b) => { if (!b.disabled) b.onclick = () => { if (st.g === 'AREA') Object.assign(st, { g: 'BRANCH', a: b.dataset.k, l: '' }); else Object.assign(st, { g: 'STAFF', l: b.dataset.k }); again(); scrollTo(0, 0); }; });
}

// ---------- Report + Export ----------
const COLS = (p) => noT(p) ? [['den', 'รายการ'], ['amount', 'ยอดขาย (บาท)'], ['share', 'สัดส่วน']] : p.target_unit === 'PCT' ? [['num', 'จำนวน'], ['den', 'เครื่องที่ขาย'], ['pct', '%ATR'], ['target', 'เป้า']].concat(p.den_scope === 'DEVICE' && p.method === 'PAY_ATTACH' ? [['paid', 'ยอดผ่อน (บาท)']] : []) : [['den', unit(p) === 'รายการ' ? 'รายการ' : 'เครื่อง'], ['amount', 'ยอดขาย (บาท)'], ['target', 'เป้า'], ['pct', '%Achieve']];
const cell = (p, k, v) => v == null ? '–' : k === 'pct' || k === 'share' || (k === 'target' && p.target_unit === 'PCT') ? pc(+v) : nf(v);
function script(src) { return new Promise((a, b) => { if ($(`script[src="${src}"]`)) return a(); const s = document.createElement('script'); s.src = src; s.onload = a; s.onerror = () => b(new Error('โหลดส่วนประกอบไม่สำเร็จ')); document.head.append(s); }); }
const scopeT = () => [me.role === 'ADMIN' ? 'ทั่วประเทศ' : 'พื้นที่ตามสิทธิ์: ' + (areas().map(areaT).join(', ') || '–'), st.a && 'กรอง ' + areaT(st.a), st.l && 'กรองสาขา ' + st.l].filter(Boolean).join(' · ');
const lines = (a, b, x) => [`ช่วงวันที่ ${dt(a)} ถึง ${dt(b)}`, `ขอบเขต ${scopeT()}`].concat(x || [], `จัดทำโดย ${me.email} · ${dt(today())} ${new Date().toLocaleTimeString('en-GB', { timeZone: 'Asia/Bangkok', hour: '2-digit', minute: '2-digit' })} น.`);
async function saveBook(name, sheets) { await script('vendor/exceljs.js'); await window.AISExport.build(name, sheets); }
const used = (r) => +r.den || +r.num || +r.amount || +r.paid;
async function exportProduct(p, from, to) {
  const c = COLS(p), ss = ser(p.id), q = { p_product: p.id, p_series: st.s, p_area: st.a, p_location: st.l, p_from: from, p_to: to }, [y, k] = P(from), same = from.slice(0, 7) === to.slice(0, 7) && from.slice(8) === '01', pr = { from, to, dim: dim(y, k) };
  const parts = st.s || ss.length < 2 ? [] : ss, [T, A, B, S, D, ...X] = await Promise.all([rep({ ...q, p_group: 'ALL' }), rep({ ...q, p_group: 'AREA' }), rep({ ...q, p_group: 'BRANCH' }), me.see_person ? rep({ ...q, p_group: 'STAFF' }) : [], days({ ...q, p_group: 'AREA' })].concat(parts.map((x) => rep({ ...q, p_series: x.code, p_group: 'ALL' }))));
  if (noT(p)) [T, A, B, S].forEach((x) => share(x, T[0]));
  const stt = (r) => { if (r.target == null || r.pct == null || (p.target_unit !== 'PCT' && !same)) return { v: '–' }; const z = calc(p, r, null, pr).s; return { v: z[0], s: z[1] }; };
  const V = (r) => c.map(([f]) => r[f] == null ? null : +r[f]).concat(noT(p) ? [] : stt(r)), H = c.map(([f, h]) => ({ h, w: 15, f: f === 'pct' || f === 'share' || (f === 'target' && p.target_unit === 'PCT') ? 'pct' : 'int' })).concat(noT(p) ? [] : { h: 'สถานะ', w: 14 });
  const t0 = T[0] || { num: 0, den: 0, amount: 0, paid: 0, pct: null, target: null }, nm = p.name + (st.s ? ' ' + (ss.find((x) => x.code === st.s) || {}).name : ''), ln = lines(from, to), so = (l) => l.filter(used).sort((a, b) => byArea(a, b) || String(a.location_code || '').localeCompare(String(b.location_code || '')) || V2(b) - V2(a)), V2 = (r) => p.target_unit === 'PCT' ? +(r.pct || 0) : +r.amount;
  const sh = [{ name: 'ภาพรวม', title: `${nm} · ภาพรวม`, lines: ln, tables: [{ title: 'สรุป', cols: [{ h: 'กลุ่ม', w: 24 }].concat(H), rows: parts.map((x, i) => [x.name].concat(V(X[i][0] || { num: 0, den: 0, amount: 0, paid: 0, pct: null, target: null }))), total: ['รวม'].concat(V(t0)) }, { title: 'แยกตาม Area', cols: [{ h: 'Area', w: 24 }].concat(H), rows: so(A).map((r) => [r.label].concat(V(r))), total: ['รวม'].concat(V(t0)) }] },
    { name: 'รายสาขา', title: `${nm} · รายสาขา`, lines: ln, tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }].concat(H), rows: so(B).map((r) => [areaT(r.area), r.location_code, r.label].concat(V(r))), total: ['รวม', '', ''].concat(V(t0)) }] }];
  if (me.see_person) { const bn = Object.fromEntries(B.map((r) => [r.location_code, r.label])); sh.push({ name: 'รายบุคคล', title: `${nm} · รายบุคคล`, lines: ln, tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }, { h: 'PIN ID', w: 13, f: 'txt' }, { h: 'User Name', w: 20, f: 'txt' }].concat(H), rows: so(S).map((r) => [areaT(r.area), r.location_code, bn[r.location_code] || '', r.pin || '', r.label].concat(V(r))), total: ['รวม', '', '', '', ''].concat(V(t0)) }] }); }
  const ds = [...new Set(D.map((x) => x.sale_date))].sort(), ar = [...new Set(D.map((x) => x.key))].sort((a, b) => aOrd(a) - aOrd(b)), M = {}; D.forEach((x) => M[x.sale_date + '|' + x.key] = +x.v); const row = (d) => { const v = ar.map((a) => M[d + '|' + a] || 0); return [dt(d)].concat(v, v.reduce((a, b) => a + b, 0)); }, R = ds.map(row);
  if (R.length) sh.push({ name: 'รายวัน', title: `${nm} · รายวัน (${p.target_unit === 'BAHT' ? 'บาท' : p.target_unit === 'UNIT' ? unit(p) : 'จำนวน'})`, lines: ln, tables: [{ cols: [{ h: 'วันที่', w: 18 }].concat(ar.map((a) => ({ h: areaT(a), w: 13, f: 'int' })), { h: 'รวม', w: 14, f: 'int' }), rows: R, total: ['รวม'].concat(ar.map((_, i) => R.reduce((a, x) => a + x[i + 1], 0)), R.reduce((a, x) => a + x[x.length - 1], 0)) }] });
  await saveBook(`${p.name.replace(/[^\w\u0E00-\u0E7F]+/g, '_')}${st.s ? '_' + st.s : ''}_${from}_${to}.xlsx`, sh);
}
async function exportAll(f) {
  const L = products.filter((x) => x.active), pr = period(), G = ['ALL', 'AREA', 'BRANCH'].concat(me.see_person ? ['STAFF'] : []);
  const D = await Promise.all(L.map((p) => { const w = period(p); return Promise.all(G.map((g) => rep({ ...f, p_product: p.id, p_group: g, p_from: w.from, p_to: w.to }))); }));
  const H = (g) => L.flatMap((p) => p.target_unit === 'PCT' ? [{ h: p.name + ' %ATR', w: 13, f: 'pct' }] : p.target_unit === 'BAHT' ? [{ h: p.name + ' (บาท)', w: 16, f: 'int' }].concat(g === 'STAFF' ? [] : [{ h: p.name + ' %Achieve', w: 13, f: 'pct' }]) : [{ h: p.name + ' (รายการ)', w: 14, f: 'int' }]);
  const cells = (gi, k) => L.flatMap((p, i) => { const r = D[i][gi].find((x) => x.key === k), w = period(p), z = r && r.pct != null && r.target != null ? calc(p, r, null, w).s[1] : null, pct = { v: r && r.pct != null ? +r.pct : null, s: z }; return p.target_unit === 'PCT' ? [pct] : p.target_unit === 'BAHT' ? [r ? +r.amount : null].concat(G[gi] === 'STAFF' ? [] : [pct]) : [r ? +r.den : null]; });
  const keys = (gi) => { const m = {}; D.forEach((d) => d[gi].filter(used).forEach((r) => m[r.key] = r)); return Object.values(m).sort((a, b) => byArea(a, b) || String(a.location_code || '').localeCompare(String(b.location_code || '')) || a.key.localeCompare(b.key)); };
  const ln = lines(pr.from, pr.to), tot = cells(0, 'ALL'), T3 = tot, bn = Object.fromEntries(keys(2).map((r) => [r.location_code, r.label])), stT = L.flatMap((p) => p.target_unit === 'BAHT' ? [1, 0] : [1]);
  const KP = L.map((p, i) => { const r = D[i][0][0] || {}, w = period(p), z = r.target == null || r.pct == null ? { v: noT(p) ? 'ไม่มีเป้า' : 'ยังไม่ตั้งเป้า' } : (() => { const q = calc(p, r, null, w).s; return { v: q[0], s: q[1] }; })(); return [p.name, p.target_unit === 'BAHT' ? +(r.amount || 0) : p.target_unit === 'UNIT' ? +(r.den || 0) : +(r.num || 0), p.target_unit === 'BAHT' ? 'บาท' : p.target_unit === 'UNIT' ? unit(p) : 'รายการ', p.target_unit === 'PCT' ? +(r.den || 0) : null, r.pct == null ? null : +r.pct, r.target == null ? '–' : p.target_unit === 'PCT' ? pc(+r.target) : nf(r.target), z]; });
  const sh = [{ name: 'ภาพรวม', title: 'Shop Performance · ภาพรวม', lines: ln, tables: [{ title: 'ผลงานรวมทุก Product', cols: [{ h: 'Product', w: 24 }, { h: 'ผลงาน', w: 15, f: 'int' }, { h: 'หน่วย', w: 12 }, { h: 'เครื่องที่ขาย', w: 14, f: 'int' }, { h: '%ATR / %Achieve', w: 16, f: 'pct' }, { h: 'เป้า', w: 14 }, { h: 'สถานะ', w: 16 }], rows: KP }] },
    { name: 'ราย Area', title: 'ผลงานราย Area', lines: ln, tables: [{ cols: [{ h: 'Area', w: 18 }].concat(H('AREA')), rows: keys(1).map((r) => [r.label].concat(cells(1, r.key))), total: ['รวม'].concat(T3) }] },
    { name: 'รายสาขา', title: 'ผลงานรายสาขา', lines: ln, tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }].concat(H('BRANCH')), rows: keys(2).map((r) => [areaT(r.area), r.location_code, r.label].concat(cells(2, r.key))), total: ['รวม', '', ''].concat(T3) }] }];
  if (me.see_person) sh.push({ name: 'รายบุคคล', title: 'ผลงานรายบุคคล', lines: ln, tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }, { h: 'PIN ID', w: 13, f: 'txt' }, { h: 'User Name', w: 20, f: 'txt' }].concat(H('STAFF')), rows: keys(3).map((r) => [areaT(r.area), r.location_code, bn[r.location_code] || '', r.pin || '', r.label].concat(cells(3, r.key))), total: ['รวม', '', '', '', ''].concat(T3.filter((_, i) => stT[i])) }] });
  // หนึ่ง Product หนึ่ง Sheet เรียง Area > Location > Staff
  L.forEach((p, i) => { const w = period(p), c = COLS(p), [T, A, B, S = []] = D[i], t0 = T[0] || { num: 0, den: 0, amount: 0, paid: 0, pct: null, target: null }; if (noT(p)) [T, A, B, S].forEach((x) => share(x, t0));
    const stt = (r) => { if (r.target == null || r.pct == null) return { v: '–' }; const z = calc(p, r, null, w).s; return { v: z[0], s: z[1] }; }, V = (r) => c.map(([k]) => r[k] == null ? null : +r[k]).concat(noT(p) ? [] : stt(r)), so = (l) => l.filter(used).sort((x, y) => (+y.pct || 0) - (+x.pct || 0) || +y.amount - +x.amount || +y.den - +x.den), rows = [];
    A.filter(used).sort((x, y) => aOrd(x.key) - aOrd(y.key)).forEach((a) => { rows.push({ lv: 1, c: ['Area', a.label, '', '', '', ''].concat(V(a)) }); B.filter((b) => used(b) && (b.area || '-') === a.key).sort((x, y) => x.location_code.localeCompare(y.location_code)).forEach((b) => { rows.push({ lv: 2, c: ['Location', a.label, b.location_code, b.label, '', ''].concat(V(b)) }); so(S.filter((x) => x.location_code === b.location_code)).forEach((x) => rows.push({ lv: 3, c: ['Staff', a.label, b.location_code, b.label, x.pin || '', x.label].concat(V(x)) })); }); });
    sh.push({ name: p.name.replace(/[\\/*?:[\]]/g, ' '), title: p.name, lines: lines(w.from, w.to, 'คอลัมน์ ระดับ ใช้กรองดูเฉพาะ Area, Location หรือ Staff'), tables: [{ cols: [{ h: 'ระดับ', w: 11 }, { h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }, { h: 'PIN ID', w: 13, f: 'txt' }, { h: 'User Name', w: 20, f: 'txt' }].concat(c.map(([k, h]) => ({ h, w: 15, f: k === 'pct' || k === 'share' || (k === 'target' && p.target_unit === 'PCT') ? 'pct' : 'int' })), noT(p) ? [] : { h: 'สถานะ', w: 14 }), rows, total: ['รวม', '', '', '', '', ''].concat(V(t0)) }] }); });
  await saveBook(`Shop_Performance_${pr.from}_${pr.to}.xlsx`, sh);
}
const rp = { a: '', b: '' };
async function report(m, alive) {
  const L = products.filter((x) => x.active), p = prod(st.p) || L[0]; if (!p) { m.innerHTML = '<div class="card">ยังไม่มี Product ที่ดูได้</div>'; return; } st.p = p.id; const pr0 = period(); rp.a = rp.a || pr0.from; rp.b = rp.b || pr0.to;
  if (st.g === 'STAFF' && !me.see_person) st.g = 'BRANCH';
  const ss = ser(p.id), G = [['AREA', 'Area'], ['BRANCH', 'Location']].concat(me.see_person ? [['STAFF', 'Staff']] : []);
  m.innerHTML = `<header><h1>Report</h1>${stamp()}</header>${tabs(st.a)}<div class="card"><div class="row"><label class="f">Product<select id="a1">${opt(L.map((x) => [x.id, x.name]), p.id)}</select></label>${ss.length > 1 ? `<label class="f">กลุ่ม<select id="a2">${opt([['', 'รวม']].concat(ss.map((x) => [x.code, x.name])), st.s)}</select></label>` : ''}<label class="f">แยกตาม<select id="a3">${opt(G, st.g)}</select></label><label class="f">ตั้งแต่<input type="date" id="a5" value="${rp.a}" min="${info.from}"></label><label class="f">ถึง<input type="date" id="a6" value="${rp.b}"></label></div></div><div id="rt"><p class="wait">กำลังโหลด…</p></div>`;
  $('#a1').onchange = (e) => { st.p = e.target.value; st.s = ''; again(); }; if ($('#a2')) $('#a2').onchange = (e) => { st.s = e.target.value; again(); }; $('#a3').onchange = (e) => { st.g = e.target.value; again(); }; onTabs(m, (v) => { st.a = v; st.l = ''; again(); });
  $('#a5').onchange = (e) => { rp.a = e.target.value; again(); }; $('#a6').onchange = (e) => { rp.b = e.target.value; again(); };
  if (rp.b < rp.a) { $('#rt').innerHTML = '<div class="card bad">วันที่สิ้นสุดต้องไม่ก่อนวันเริ่ม</div>'; return; }
  const q = { p_product: p.id, p_series: st.s, p_area: st.a, p_from: rp.a, p_to: rp.b }, [rows, tot] = await Promise.all([rep({ ...q, p_group: st.g }), rep({ ...q, p_group: 'ALL' })]); if (!alive()) return; if (noT(p)) { share(rows, tot[0]); share(tot, tot[0]); }
  const det = st.g === 'BRANCH' || st.g === 'STAFF', c = COLS(p), R = rows.filter(used).sort((x, y) => byArea(x, y) || String(x.location_code || '').localeCompare(String(y.location_code || '')) || (+y.pct || 0) - (+x.pct || 0) || +y.amount - +x.amount), tr = (r, h) => `<tr>${det ? `<td>${h ? '' : esc(r.area || '–')}</td><td>${esc(r.location_code)}</td>${st.g === 'STAFF' ? `<td>${h ? '' : esc(r.pin || '–')}</td>` : ''}` : ''}<th scope="row">${esc(h || r.label)}</th>${c.map(([k]) => `<td class="n">${cell(p, k, r[k])}</td>`).join('')}</tr>`;
  $('#rt').innerHTML = R.length ? `<div class="row sp" style="margin-bottom:10px"><span class="mute">${nf(R.length)} รายการ</span>${me.can_export ? '<button class="b go" id="ex">Export Excel</button>' : ''}</div><div class="tw"><table><thead><tr>${det ? '<th>Area</th><th>Code</th>' + (st.g === 'STAFF' ? '<th>PIN ID</th>' : '') : ''}<th>${st.g === 'STAFF' ? 'User Name' : 'Location'}</th>${c.map((x) => `<th class="n">${x[1]}</th>`).join('')}</tr></thead><tbody>${tot[0] ? tr({ ...tot[0], location_code: '' }, 'รวมทั้งหมด') : ''}${R.map((r) => tr(r)).join('')}</tbody></table></div>` : '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>';
  if ($('#ex')) $('#ex').onclick = (e) => act(e.target, () => { st.l = ''; return exportProduct(p, rp.a, rp.b); }, 'ดาวน์โหลดแล้ว');
}

// ---------- โหลดไฟล์ (Admin) ----------
async function load(m, alive) {
  const pr = period(), [lg, mi] = await Promise.all([sb.from('import_log').select('*').order('started_at', { ascending: false }).limit(60), sb.rpc('missing_files', { p_from: pr.from, p_to: pr.to })]); if (!alive()) return; ok(lg); ok(mi);
  const by = {}; mi.data.forEach((x) => (by[x.file_region] = by[x.file_region] || []).push(P(x.file_date)[2]));
  m.innerHTML = `<header class="row sp"><div><h1>โหลดไฟล์</h1>${stamp()}</div>${mbar()}</header><label class="drop" id="dz"><b>ลากไฟล์มาวาง หรือกดเพื่อเลือก</b><br><span class="mute">Daily (.zip / .csv) หรือเมลทั้งฉบับ (.eml) หลายภาคพร้อมกันได้ และ Care Plus (.csv)<br>ระบบตัดชื่อ ที่อยู่ เบอร์ลูกค้าในเครื่องคุณก่อนส่ง</span><input id="fi" type="file" multiple accept=".zip,.csv,.txt,.eml,.msg" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></label><div id="up"></div>
  <div class="card"><h2>วันที่ยังไม่มีไฟล์ · ${opt(months().filter((x) => x[0] === st.m), '').replace(/<[^>]+>/g, '')}</h2>${Object.keys(by).length ? Object.entries(by).map(([r, d]) => `<div><b>${esc(r)}</b> <span class="bad">วันที่ ${d.join(', ')}</span></div>`).join('') : `<div class="mute">${info.daily ? 'ครบทุกภาคที่เคยได้รับ' : 'ยังไม่เคยได้รับไฟล์'}</div>`}</div>
  <div class="tw"><table><thead><tr><th>ไฟล์</th><th>ข้อมูลวันที่</th><th class="n">แถว</th><th>สถานะ</th><th>ทาง</th><th>เวลา</th></tr></thead><tbody>${lg.data.map((x) => `<tr><td>${esc(noA(x.file_name))}</td><td>${dt(x.file_date)}</td><td class="n">${nf(x.row_count)}</td><td><span class="pill ${x.status === 'OK' ? '' : x.status === 'LOADING' ? 'warn' : 'bad'}">${x.status === 'OK' ? 'สำเร็จ' : x.status === 'LOADING' ? 'ค้าง' : 'ไม่รับ'}</span> ${esc(x.message)}</td><td>${x.source === 'AUTO' ? 'อัตโนมัติ' : 'อัปโหลด'}</td><td>${esc(new Date(x.started_at).toLocaleString('th-TH', { timeZone: 'Asia/Bangkok', dateStyle: 'short', timeStyle: 'short' }))}</td></tr>`).join('') || '<tr><td colspan="6" class="mute">ยังไม่มีประวัติ</td></tr>'}</tbody></table></div>`;
  $('#mo').onchange = (e) => { st.m = e.target.value; again(); };
  const dz = $('#dz'); $('#fi').onchange = (e) => send([...e.target.files]); dz.ondragover = (e) => { e.preventDefault(); dz.classList.add('on'); }; dz.ondragleave = () => dz.classList.remove('on'); dz.ondrop = (e) => { e.preventDefault(); dz.classList.remove('on'); send([...e.dataTransfer.files]); };
}
async function send(files) {
  if (!files.length) return; const up = $('#up'), ls = []; $('#fi').disabled = true; const draw = () => up.innerHTML = `<div class="card">${ls.map((x) => `<div>${esc(x[0])} · <b class="${x[2]}">${esc(x[1])}</b></div>`).join('')}</div>`; let good = 0;
  try { await script('vendor/fflate.js'); } catch (e) { return toast(msg(e), 1); }
  for (const f of files) { const l = [noA(f.name), 'กำลังอ่าน…', 'mute']; ls.push(l); draw();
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
const areaTemplate = () => saveXls('Shop_Area_Template.xlsx', ['Area', 'Code', 'Location'], branches.filter((b) => b.status !== 'PENDING').sort((a, b) => byArea(a, b) || a.code.localeCompare(b.code)).map((b) => [b.area || '', b.code, b.name]), [10, 12, 56]);
async function areaUpload(file) {
  const o = $('#ap');
  try { await script('vendor/xlsx.js'); const X = window.XLSX, B = X.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' }); let H = null, rows = null;
    for (const n of B.SheetNames) { const a = X.utils.sheet_to_json(B.Sheets[n], { header: 1, raw: false, defval: '' }), i = a.findIndex((r) => { const t = r.map((x) => String(x).trim().toLowerCase()); return t.includes('area') && t.includes('code'); }); if (i >= 0) { H = a[i].map((x) => String(x).trim().toLowerCase()); rows = a.slice(i + 1); break; } }
    if (!H) throw new Error('ไม่พบหัวคอลัมน์ Area, Code, Location');
    const ia = H.indexOf('area'), ic = H.indexOf('code'), il = H.indexOf('location'), seen = {}, bad = [], ch = [], add = [];
    rows.forEach((r) => { const c = String(r[ic] || '').trim().replace(/\.0$/, ''), a = normA(r[ia]), n = il < 0 ? '' : String(r[il] || '').trim(); if (!c && !a && !n) return; if (!/^\d{3,6}$/.test(c)) return bad.push(`รหัส "${c}" ไม่ถูกต้อง`); if (seen[c]) return bad.push(`รหัส ${c} ซ้ำในไฟล์`); seen[c] = 1;
      const b = branches.find((x) => x.code === c); if (!b) { if (!n) return bad.push(`${c} เป็นสาขาใหม่ ต้องใส่ชื่อ Location`); return add.push({ code: c, name: n, area: a, status: 'ACTIVE' }); }
      const u = { code: c, name: noA(n) || b.name, area: a || b.area, status: b.status === 'PENDING' ? 'ACTIVE' : b.status }; if (u.name !== b.name || u.area !== b.area || u.status !== b.status) ch.push([b, u]); });
    if (bad.length) { o.innerHTML = `<div class="bad"><b>ยังไม่บันทึก กรุณาแก้ไฟล์แล้วอัปโหลดใหม่</b><br>${bad.slice(0, 20).map(esc).join('<br>')}${bad.length > 20 ? `<br>และอีก ${bad.length - 20} จุด` : ''}</div>`; return; }
    if (!ch.length && !add.length) { o.innerHTML = '<div class="ok">ไฟล์ตรงกับระบบอยู่แล้ว ไม่มีอะไรเปลี่ยน</div>'; return; }
    o.innerHTML = `<b>จะเปลี่ยน ${ch.length} สาขา${add.length ? ` · เพิ่มใหม่ ${add.length} สาขา` : ''}</b><div style="max-height:320px;overflow:auto"><table><thead><tr><th>Code</th><th>Location</th><th>Area เดิม</th><th>Area ใหม่</th></tr></thead><tbody>${add.map((x) => `<tr><td>${esc(x.code)}</td><td>${esc(x.name)} <span class="pill">ใหม่</span></td><td>–</td><td><b>${esc(x.area || '–')}</b></td></tr>`).join('')}${ch.map(([b, u]) => `<tr><td>${esc(u.code)}</td><td>${esc(u.name)}${b.status === 'PENDING' ? ' <span class="pill warn">เปิดใช้</span>' : b.name !== u.name ? ' <span class="pill warn">เปลี่ยนชื่อ</span>' : ''}</td><td>${esc(b.area || '–')}</td><td><b>${esc(u.area || '–')}</b></td></tr>`).join('')}</tbody></table></div><div class="row"><button class="b go" id="ay">ยืนยันบันทึก</button><button class="b" id="an">ยกเลิก</button></div>`;
    $('#an').onclick = () => o.innerHTML = ''; $('#ay').onclick = (e) => act(e.target, async () => { const all = ch.map((x) => x[1]).concat(add); for (const c of chunk(all, 200)) ok(await sb.from('branches').upsert(c)); await master(); again(); }, `บันทึกแล้ว ${ch.length + add.length} สาขา`);
  } catch (e) { o.innerHTML = `<div class="bad">${esc(msg(e))}</div>`; }
}
async function branchPage(m) {
  const o = { PENDING: 0, ACTIVE: 1, CLOSED: 2, EXCLUDED: 3 }, L = [...branches].sort((a, b) => o[a.status] - o[b.status] || byArea(a, b) || a.code.localeCompare(b.code));
  m.innerHTML = `<header><h1>สาขา</h1><div class="mute">${live().length} สาขาที่เปิด · สาขาใหม่จากไฟล์จะรอคุณยืนยันก่อนขึ้นรายงาน</div></header><div class="card"><h2>อัปเดต Area ด้วยไฟล์</h2><div class="mute">คอลัมน์ Area, Code, Location · ระบบจับ Area จาก Code · สาขาที่ไม่อยู่ในไฟล์จะไม่ถูกแก้ · ช่องว่าง = ใช้ค่าเดิม</div><div class="row"><button class="b" id="at">ดาวน์โหลด Template</button><label class="b go" style="display:inline-flex;align-items:center;cursor:pointer">อัปโหลดไฟล์<input id="af" type="file" accept=".xlsx,.csv" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></label></div><div id="ap"></div></div><form class="card" id="nb"><h2>เพิ่มสาขา</h2><div class="row"><input name="code" placeholder="รหัสสาขา" required pattern="[0-9]+" size="9"><input name="name" placeholder="ชื่อสาขา" required><input name="area" placeholder="Area" size="6"><button class="b go">เพิ่ม</button></div></form><input id="q" type="search" placeholder="ค้นหารหัสหรือชื่อ" aria-label="ค้นหา">
  <div class="tw"><table><thead><tr><th>รหัส</th><th>ชื่อ</th><th>Area</th><th>สถานะ</th><th></th></tr></thead><tbody>${L.map((b) => `<tr data-c="${esc(b.code)}"><td>${esc(b.code)}</td><td><input name="name" value="${esc(b.name)}" aria-label="ชื่อ" style="min-width:240px"></td><td><input name="area" value="${esc(b.area || '')}" aria-label="Area" style="width:70px"></td><td><select name="status" aria-label="สถานะ">${opt(BS, b.status)}</select></td><td><button class="b s dark">บันทึก</button></td></tr>`).join('')}</tbody></table></div>`;
  $('#at').onclick = areaTemplate; $('#af').onchange = (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) areaUpload(f); };
  $('#q').oninput = (e) => $$('tr[data-c]').forEach((r) => r.hidden = !(r.dataset.c + $('[name=name]', r).value).toLowerCase().includes(e.target.value.toLowerCase()));
  $$('tr[data-c] button').forEach((b) => b.onclick = () => act(b, async () => { const r = b.closest('tr'), g = (n) => $(`[name=${n}]`, r).value; ok(await sb.from('branches').update({ name: g('name').trim(), area: normA(g('area')), status: g('status') }).eq('code', r.dataset.c)); await master(); }));
  $('#nb').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { ok(await sb.from('branches').insert({ code: f.code.value.trim(), name: f.elements.name.value.trim(), area: normA(f.area.value) })); await master(); again(); }); };
}
async function act(b, f, t) { b.disabled = true; try { await f(); toast(t || 'บันทึกแล้ว'); } catch (e) { toast(/duplicate/i.test(e.message) ? 'มีรายการนี้อยู่แล้ว' : msg(e), 1); } b.disabled = false; }

// ---------- สินค้า ----------
const unmapped = async (pr) => { const [u, b] = await Promise.all([all(() => sb.rpc('unmapped_models', { p_from: pr.from, p_to: pr.to }).order('model')), sb.from('non_device_brands').select('brand')]), x = new Set(ok(b).map((q) => q.brand)); return u.filter((q) => !x.has(q.brand)).sort((a, c) => c.units - a.units); };
// รุ่นที่ชื่อขึ้นต้นเหมือนรุ่นใน Product นั้น (มือถืออื่นไม่แสดง เพราะ Care Plus และ Finance จับทุก Device อยู่แล้ว)
const lead = (x) => (x.match(/^[A-Z]+/i) || [''])[0].toUpperCase(), similar = (mo, un) => { const s = new Set(mo.map((x) => lead(x.model)).filter(Boolean)); return un.filter((x) => s.has(lead(x.model)) && !/^IP1[0-6]/.test(x.model)); };
async function rebuild() { for (const [a] of months().slice(0, 4).reverse()) { const [y, k] = P(a); ok(await sb.rpc('rebuild', { p_from: a, p_to: iso(y, k, dim(y, k)) })); } }
// ---------- Template Excel ----------
const upBtn = (id) => `<label class="b go" style="display:inline-flex;align-items:center;cursor:pointer">อัปโหลดไฟล์<input id="${id}" type="file" accept=".xlsx,.csv" style="position:absolute;opacity:0;width:1px;height:1px;min-height:0;padding:0"></label>`;
const onFile = (s, f) => { $(s).onchange = (e) => { const x = e.target.files[0]; e.target.value = ''; if (x) f(x); }; };
const saveXls = async (name, head, rows, w) => { try { await saveBook(name, [{ name: 'Data', plain: true, tables: [{ cols: head.map((h, i) => ({ h, w: w[i], f: 'txt' })), rows }] }]); } catch (e) { toast(msg(e), 1); } };
async function readXls(file, need) {   // need: { ชื่อที่ใช้: [หัวคอลัมน์ที่ยอมรับ] } คืนเฉพาะแถวที่มีข้อมูล
  await script('vendor/xlsx.js'); const X = window.XLSX, B = X.read(new Uint8Array(await file.arrayBuffer()), { type: 'array' }), k = (v) => String(v).toLowerCase().replace(/[\s_\-]/g, '');
  for (const n of B.SheetNames) { const a = X.utils.sheet_to_json(B.Sheets[n], { header: 1, raw: false, defval: '' });
    for (let i = 0; i < Math.min(a.length, 15); i++) { const h = a[i].map(k), ix = Object.fromEntries(Object.entries(need).map(([c, l]) => [c, h.findIndex((x) => l.includes(x))])); if (Object.entries(ix).some(([c, x]) => x < 0 && !c.endsWith('?'))) continue;
      return a.slice(i + 1).map((r) => Object.fromEntries(Object.entries(ix).map(([c, x]) => [c.replace('?', ''), x < 0 ? '' : String(r[x] == null ? '' : r[x]).trim()]))).filter((r) => Object.values(r).some(Boolean)); } }
  throw new Error('ไม่พบหัวคอลัมน์ตาม Template');
}
const badBox = (l) => `<div class="bad"><b>ยังไม่บันทึก กรุณาแก้ไฟล์แล้วอัปโหลดใหม่</b><br>${l.slice(0, 20).map(esc).join('<br>')}${l.length > 20 ? `<br>และอีก ${l.length - 20} จุด` : ''}</div>`;
function confirmBox(o, title, head, rows, save, done) {
  o.innerHTML = `<b>${esc(title)}</b><div style="max-height:320px;overflow:auto"><table><thead><tr>${head.map((x) => `<th>${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 300).map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${rows.length > 300 ? `<div class="mute">แสดง 300 จาก ${nf(rows.length)}</div>` : ''}<div class="row"><button class="b go" data-y>ยืนยันบันทึก</button><button class="b" data-n>ยกเลิก</button></div>`;
  $('[data-n]', o).onclick = () => o.innerHTML = ''; $('[data-y]', o).onclick = (e) => act(e.target, async () => { await save(); await master(); again(); }, done);
}
async function modelUpload(file, p, ss, mo) {
  const o = $('#mp');
  try { const R = await readXls(file, { s: ['series', 'กลุ่ม'], m: ['model', 'รุ่น'], 'b?': ['brand'], 'a?': ['active'] }), bad = [], seen = {}, ns = {}, up = [], view = [];
    R.forEach((x, i) => { if (!x.m) return bad.push(`แถวที่ ${i + 2} ไม่มี Model`); if (seen[x.m]) return bad.push(`รุ่น ${x.m} ซ้ำในไฟล์`); seen[x.m] = 1; if (x.a && !/^(y|n|yes|no)$/i.test(x.a)) return bad.push(`${x.m}: Active ต้องเป็น Y หรือ N`);
      let g = ss.find((q) => q.code.toLowerCase() === x.s.toLowerCase() || q.name.toLowerCase() === x.s.toLowerCase()); if (!x.s && ss.length === 1) g = ss[0]; let c = g && g.code; if (!c) { c = x.s.toUpperCase().replace(/[^A-Z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20); if (c.length < 2) return bad.push(`${x.m}: Series "${x.s}" ใช้ไม่ได้`); ns[c] = x.s; }
      const old = mo.find((q) => q.model === x.m), n = { product_id: p.id, series: c, model: x.m, brand: x.b || (old && old.brand) || null, active: x.a ? /^y/i.test(x.a) : old ? old.active : true };
      if (!old || old.series !== n.series || old.active !== n.active || (old.brand || null) !== n.brand) { up.push(n); view.push([n.model, (ns[c] ? ns[c] + ' (กลุ่มใหม่)' : c), n.active ? 'ใช้' : 'ปิด', old ? 'แก้ไข' : 'ใหม่']); } });
    if (bad.length) { o.innerHTML = badBox(bad); return; } if (!up.length) { o.innerHTML = '<div class="ok">ไฟล์ตรงกับระบบอยู่แล้ว ไม่มีอะไรเปลี่ยน</div>'; return; }
    confirmBox(o, `จะเพิ่ม/แก้ ${up.length} รุ่น`, ['Model', 'Series', 'สถานะ', ''], view, async () => { const k = Object.entries(ns); if (k.length) ok(await sb.from('product_series').upsert(k.map(([c, n], i) => ({ product_id: p.id, code: c, name: n, sort: ss.length + i + 1 })))); for (const c of chunk(up, 300)) ok(await sb.from('product_models').upsert(c)); await rebuild(); }, `บันทึกและคำนวณใหม่แล้ว ${up.length} รุ่น`);
  } catch (e) { o.innerHTML = `<div class="bad">${esc(msg(e))}</div>`; }
}

// ---------- พนักงาน / No Transaction ----------
const sf = { f: 'NONE', a: '', b: '' };
async function staffPage(m, alive) {
  const adm = me.role === 'ADMIN', pr = period(), L = products.filter((x) => x.active); sf.a = sf.a || pr.from; sf.b = sf.b || pr.to;
  const locs = live().filter((b) => !st.a || (b.area || '-') === st.a);
  const D = sf.b < sf.a ? [] : await all(() => sb.rpc('staff_activity', args({ p_from: sf.a, p_to: sf.b, p_area: st.a, p_location: st.l })).order('location_code').order('user_name')); if (!alive()) return; D.forEach((x) => x.location_name = noA(x.location_name));
  const K = [['DEVICE', 'เครื่องที่ขาย']].concat(L.map((x) => [x.id, x.name])), v = (r, k) => +(r.counts[k] || 0), none = (r) => K.every(([k]) => v(r, k) <= 0), hit = (r) => sf.f === 'ALL' || (sf.f === 'NONE' ? none(r) : v(r, sf.f) <= 0), R = D.filter(hit), by = {}; D.sort((x, y) => byArea(x, y) || x.location_code.localeCompare(y.location_code) || x.user_name.localeCompare(y.user_name)); R.sort((x, y) => byArea(x, y) || x.location_code.localeCompare(y.location_code) || x.user_name.localeCompare(y.user_name));
  D.forEach((r) => { const b = by[r.location_code] = by[r.location_code] || { r, t: 0, n: 0 }; b.t++; if (hit(r)) b.n++; }); const B = Object.values(by).sort((x, y) => byArea(x.r, y.r) || x.r.location_code.localeCompare(y.r.location_code)), nm = sf.f === 'ALL' ? 'ทั้งหมด' : sf.f === 'NONE' ? 'ไม่มีรายการเลย' : 'ไม่มี ' + K.find((x) => x[0] === sf.f)[1];
  m.innerHTML = `<header><h1>พนักงาน No Transaction</h1>${stamp()}</header>${tabs(st.a)}<div class="card"><div class="row"><label class="f">Location<select id="n3"><option value="">ทุก Location</option>${opt(locs.map((b) => [b.code, b.code + ' ' + bname(b.name)]), st.l)}</select></label><label class="f">ตั้งแต่<input type="date" id="n4" value="${sf.a}" min="${info.from}"></label><label class="f">ถึง<input type="date" id="n5" value="${sf.b}"></label></div></div>
  ${seg([['NONE', 'ไม่มีรายการเลย']].concat(K.map(([k, n]) => [k, 'ไม่มี ' + n]), [['ALL', 'ทุกคน']]), sf.f, 'f')}
  ${D.length ? `<div class="row sp"><h2>${esc(nm)} ${nf(R.length)} จาก ${nf(D.length)} คน</h2>${me.can_export ? '<button class="b go" id="ne">Export Excel</button>' : ''}</div>
  <div class="tw"><table><thead><tr><th>Area</th><th>Code</th><th>สาขา</th><th class="n">${esc(nm)}</th><th class="n">พนักงาน</th></tr></thead><tbody>${B.filter((b) => b.n).map((b) => `<tr><td>${esc(b.r.area || '–')}</td><td>${esc(b.r.location_code)}</td><td><button class="b s" data-l="${esc(b.r.location_code)}">${esc(bname(b.r.location_name))}</button></td><td class="n"><b class="${sf.f === 'ALL' ? '' : 'bad'}">${b.n}</b></td><td class="n">${b.t}</td></tr>`).join('') || '<tr><td colspan="5" class="ok">ทุกคนมีรายการแล้ว</td></tr>'}</tbody></table></div>
  ${R.length ? `<div class="tw"><table><thead><tr><th>User Name</th><th>PIN ID</th><th>Code</th><th>สาขา</th>${K.map((x) => `<th class="n">${esc(x[1])}</th>`).join('')}</tr></thead><tbody>${R.slice(0, 500).map((r) => `<tr><th scope="row">${esc(r.user_name)}</th><td>${esc(r.pin || '–')}</td><td>${esc(r.location_code)}</td><td>${esc(bname(r.location_name))}</td>${K.map(([k]) => `<td class="n">${v(r, k) > 0 ? nf(v(r, k)) : '<b class="bad">0</b>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div>${R.length > 500 ? `<div class="mute">แสดง 500 จาก ${nf(R.length)} คน เลือกสาขาหรือ Export เพื่อดูให้ครบ</div>` : ''}` : ''}` : `<div class="card">${adm ? 'ยังไม่มีรายชื่อพนักงาน ดาวน์โหลด Template ด้านล่าง ตรวจรายชื่อ แล้วอัปโหลด' : 'ยังไม่มีรายชื่อพนักงานในพื้นที่ของคุณ'}</div>`}
  ${adm ? `<div class="card"><h2>รายชื่อพนักงาน</h2><div class="mute">คอลัมน์ User Name และ Location Code · ชื่อสาขาและ Area ระบบใส่ให้เอง · ช่อง User Name ใส่ PIN ID แทนได้</div><div class="row"><button class="b" id="nt">ดาวน์โหลด Template</button>${upBtn('nf')}<label class="c"><input type="checkbox" id="nr"> ไฟล์นี้เป็นรายชื่อทั้งหมด (ลบคนที่ไม่อยู่ในไฟล์)</label></div><div id="np2"></div></div>` : ''}`;
  onTabs(m, (v) => { st.a = v; st.l = ''; again(); }); $('#n3').onchange = (e) => { st.l = e.target.value; again(); }; $('#n4').onchange = (e) => { sf.a = e.target.value || pr.from; again(); }; $('#n5').onchange = (e) => { sf.b = e.target.value || pr.to; again(); };
  $$('[data-f]', m).forEach((b) => b.onclick = () => { sf.f = b.dataset.f; again(); }); $$('[data-l]', m).forEach((b) => b.onclick = () => { st.l = b.dataset.l; again(); });
  if ($('#ne')) $('#ne').onclick = (e) => act(e.target, () => { const N = [['*', 'ไม่มีรายการเลย']].concat(K.map(([k, n]) => [k, 'ไม่มี ' + n])), z = (l, k) => l.filter((r) => k === '*' ? none(r) : v(r, k) <= 0).length, grp = (f) => { const o = new Map(); D.forEach((r) => { const q = f(r); if (!o.has(q)) o.set(q, []); o.get(q).push(r); }); return [...o.values()]; }, H = [{ h: 'พนักงาน', w: 12, f: 'int' }].concat(N.map((x) => ({ h: x[1], w: 14, f: 'int' }))), cnt = (l) => [l.length].concat(N.map(([k]) => z(l, k))), ln = lines(sf.a, sf.b, 'ตัวเลข = จำนวนพนักงานที่ไม่มีรายการ');
    return saveBook(`No_Transaction_${sf.a}_${sf.b}.xlsx`, [{ name: 'ภาพรวม', title: 'พนักงาน No Transaction · ภาพรวม', lines: ln, tables: [{ cols: [{ h: 'Area', w: 18 }].concat(H), rows: grp((r) => r.area || '-').map((l) => [areaT(l[0].area)].concat(cnt(l))), total: ['รวม'].concat(cnt(D)) }] },
      { name: 'รายสาขา', title: 'พนักงาน No Transaction · รายสาขา', lines: ln, tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }].concat(H), rows: grp((r) => r.location_code).map((l) => [areaT(l[0].area), l[0].location_code, l[0].location_name].concat(cnt(l))), total: ['รวม', '', ''].concat(cnt(D)) }] },
      { name: 'รายบุคคล', title: `รายบุคคล · ${nm}`, lines: lines(sf.a, sf.b, 'ช่องสีแดง = ไม่มีรายการ'), tables: [{ cols: [{ h: 'Area', w: 12 }, { h: 'Code', w: 10, f: 'txt' }, { h: 'Location', w: 42 }, { h: 'PIN ID', w: 13, f: 'txt' }, { h: 'User Name', w: 20, f: 'txt' }].concat(K.map((x) => ({ h: x[1], w: 13, f: 'int' }))), rows: R.map((r) => [areaT(r.area), r.location_code, r.location_name, r.pin || '', r.user_name].concat(K.map(([k]) => v(r, k) > 0 ? v(r, k) : { v: 0, s: 'bad' }))) }] }]); }, 'ดาวน์โหลดแล้ว');
  if (adm) { $('#nt').onclick = (e) => act(e.target, async () => { let l = await all(() => sb.from('roster').select('user_name,location_code').order('location_code').order('user_name')); if (!l.length) { const A = new Set(live().map((b) => b.code)); l = (await all(() => sb.from('staff').select('id,main_id,last_branch').order('last_branch').order('id'))).filter((x) => A.has(x.last_branch) && (!x.main_id || x.main_id === x.id)).map((x) => ({ user_name: x.id, location_code: x.last_branch })); } await saveXls('Shop_Staff_Template.xlsx', ['User Name', 'Location Code'], l.map((x) => [x.user_name, x.location_code]), [22, 16]); }, 'ดาวน์โหลดแล้ว'); onFile('#nf', staffUpload); }
}
async function staffUpload(file) {
  const o = $('#np2');
  try { const R = await readXls(file, { u: ['username', 'user', 'saleemployeeid'], c: ['locationcode', 'code'] }), old = Object.fromEntries((await all(() => sb.from('roster').select('user_name,location_code').order('user_name'))).map((x) => [x.user_name, x.location_code])), bad = [], seen = {}, up = [], view = [];
    R.forEach((x, i) => { const u = x.u.toLowerCase(), c = x.c.replace(/\.0$/, ''); if (!u || !c) return bad.push(`แถวที่ ${i + 2} ข้อมูลไม่ครบ`); if (seen[u]) return bad.push(`${x.u} ซ้ำในไฟล์`); seen[u] = 1; const b = branches.find((q) => q.code === c); if (!b) return bad.push(`${x.u}: ไม่พบ Location Code ${c}`);
      if (old[u] !== c) { up.push({ user_name: u, location_code: c }); view.push([u, c + ' ' + bname(b.name), old[u] ? 'ย้ายจาก ' + old[u] : 'ใหม่']); } });
    const rm = $('#nr').checked ? Object.keys(old).filter((u) => !seen[u]) : []; rm.forEach((u) => view.push([u, old[u], 'ลบออก']));
    if (bad.length) { o.innerHTML = badBox(bad); return; } if (!R.length) throw new Error('ไฟล์ไม่มีรายชื่อ'); if (!view.length) { o.innerHTML = '<div class="ok">ไฟล์ตรงกับระบบอยู่แล้ว ไม่มีอะไรเปลี่ยน</div>'; return; }
    confirmBox(o, `จะเพิ่ม/ย้าย ${nf(up.length)} คน${rm.length ? ` · ลบออก ${nf(rm.length)} คน` : ''}`, ['User Name', 'สาขา', ''], view, async () => { for (const c of chunk(up, 500)) ok(await sb.from('roster').upsert(c)); for (const c of chunk(rm, 200)) ok(await sb.from('roster').delete().in('user_name', c)); }, 'บันทึกรายชื่อแล้ว');
  } catch (e) { o.innerHTML = `<div class="bad">${esc(msg(e))}</div>`; }
}

const ME = { PAY_ATTACH: 'นับจากรหัสชำระเงิน ÷ เครื่อง', CARE_ATTACH: 'Care Plus ÷ เครื่อง', SALES: 'ยอดขายเทียบเป้า', ORDER_PREFIX: 'นับเลข SALE_ORDER_OTH_NO ที่ขึ้นต้นด้วยรหัสที่กำหนด ไม่ซ้ำ' };
const hasModels = (p) => p.den_scope === 'MODELS' && p.method !== 'ORDER_PREFIX', hasCodes = (p) => p.method === 'PAY_ATTACH' || p.method === 'ORDER_PREFIX';
async function productPage(m, alive) {
  const p = prod(st.p) || products[0], pr = period(); if (!p) return; st.p = p.id;
  const [mo, py, un, nb] = await Promise.all([all(() => sb.from('product_models').select('*').eq('product_id', p.id).order('model')), sb.from('product_pay_types').select('*').eq('product_id', p.id), unmapped(pr), sb.from('non_device_brands').select('brand').order('brand')]); if (!alive()) return; ok(py); ok(nb); const ss = ser(p.id);
  m.innerHTML = `<header><h1>สินค้าและรุ่น</h1><div class="mute">แก้แล้วกด "คำนวณใหม่" เพื่อให้รายงานเปลี่ยนตาม</div></header><div class="row sp">${seg(products.map((x) => [x.id, x.name + (x.active ? '' : ' (ปิด)')]), p.id, 'p')}<button class="b dark" id="rb">คำนวณใหม่</button></div>
  <div class="card"><h2>${esc(p.name)}</h2><div class="mute">${ME[p.method]}${p.method === 'PAY_ATTACH' ? (p.den_scope === 'DEVICE' ? 'ทั้งหมด' : 'เฉพาะรุ่นในรายชื่อ') : ''}</div><div class="row"><label class="f">ชื่อที่แสดง<input id="pn" value="${esc(p.name)}"></label>${hasCodes(p) ? `<label class="f">${p.method === 'ORDER_PREFIX' ? 'คำนำหน้าเลข Order' : 'รหัสชำระเงิน'} (คั่นด้วย ,)<input id="pp" value="${esc(py.data.map((x) => x.pay_type).join(', '))}"></label>` : ''}<label class="c"><input type="checkbox" id="pa"${p.active ? ' checked' : ''}> ใช้งาน</label><button class="b go" id="ps">บันทึก</button></div></div>
  ${hasModels(p) ? `<div class="card"><h2>โหลดรุ่นด้วยไฟล์ · ${esc(p.name)}</h2><div class="mute">คอลัมน์ Series, Model, Brand, Active (Y/N) · รุ่นที่ไม่อยู่ในไฟล์จะไม่ถูกแก้ · บันทึกแล้วคำนวณใหม่ให้เลย</div><div class="row"><button class="b" id="mt">ดาวน์โหลด Template</button>${upBtn('mf')}</div><div id="mp"></div></div><form class="card" id="am"><h2>เพิ่มรุ่น</h2><div class="row"><label class="f">กลุ่ม<select name="s">${opt(ss.map((x) => [x.code, x.name]), '')}</select></label><span class="mute">หรือสร้างกลุ่มใหม่</span><input name="nc" placeholder="รหัส เช่น IP19" size="14" pattern="[A-Za-z0-9_]{2,20}"><input name="nn" placeholder="ชื่อ เช่น iPhone 19"></div><label class="f">รหัสรุ่น (MODEL ในไฟล์) บรรทัดละรุ่น<textarea name="m" required></textarea></label><button class="b go" style="align-self:start">เพิ่มรุ่น</button></form>
  ${ss.map((s) => { const l = mo.filter((x) => x.series === s.code); return `<details class="card"${ss.length > 1 ? ' open' : ''}><summary><b>${esc(s.name)}</b> <span class="mute">${l.filter((x) => x.active).length} รุ่น</span></summary><div class="row">${l.map((x) => `<button class="b s" style="background:${x.active ? '#e3f5c4' : '#eee'}" data-m="${esc(x.model)}" data-a="${x.active}" title="กดเพื่อ${x.active ? 'ปิด' : 'เปิด'}">${esc(x.model)}${x.active ? '' : ' (ปิด)'}</button>`).join('')}</div></details>`; }).join('')}` : ''}
  ${hasModels(p) ? (() => { const k = similar(mo, un); return `<div class="card"><h2>รุ่นที่ขายแล้ว อาจต้องเพิ่มใน ${esc(p.name)}</h2>${k.length ? `<div class="mute">กดเพื่อใส่ในช่องเพิ่มรุ่น</div><div class="row">${k.slice(0, 80).map((x) => `<button class="b s" data-u="${esc(x.model)}" style="background:#eef4e4">${esc(x.model)} · ${nf(x.units)}</button>`).join('')}</div>` : '<div class="ok">ไม่มี ครบแล้ว</div>'}</div>`; })() : ''}
  ${p.den_scope === 'DEVICE' ? `<div class="card"><h2>ตัวหาร: ทุกเครื่องที่ PRODUCT TYPE = DEVICE</h2><div class="mute">ไม่สนใจรุ่น ไม่ต้องเพิ่มรุ่น ยกเว้นยี่ห้อที่กำหนดด้านล่าง (ใช้ร่วมกันทั้ง Care Plus และ Finance)</div><div class="row"><label class="f" style="flex:1 1 280px">ยี่ห้อที่ไม่นับเป็นเครื่อง (คั่นด้วย ,)<input id="xb" value="${esc(nb.data.map((x) => x.brand).join(', '))}"></label><button class="b go" id="xs">บันทึกและคำนวณใหม่</button></div></div>` : ''}
  <form class="card" id="np"><h2>เพิ่ม Product ใหม่</h2><div class="row"><label class="f">รหัส<input name="id" required pattern="[A-Za-z0-9_]{2,20}" placeholder="เช่น AIRPODS" size="14"></label><label class="f">ชื่อ<input name="name" required></label><label class="f">วิธีวัด<select name="w"><option value="SALES,MODELS,BAHT">ยอดขายบาท เทียบเป้า</option><option value="SALES,MODELS,UNIT">จำนวนเครื่อง เทียบเป้า</option><option value="ORDER_PREFIX,MODELS,UNIT">จำนวนรายการ ตามคำนำหน้าเลข Order</option><option value="PAY_ATTACH,MODELS,PCT">% รหัสชำระเงิน ÷ รุ่นที่กำหนด</option><option value="PAY_ATTACH,DEVICE,PCT">% รหัสชำระเงิน ÷ เครื่องทั้งหมด</option></select></label><button class="b go">เพิ่ม Product</button></div></form>`;
  $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; st.s = ''; again(); });
  $('#rb').onclick = (e) => act(e.target, rebuild, 'คำนวณใหม่แล้ว');
  if ($('#xs')) $('#xs').onclick = (e) => act(e.target, async () => { const w = [...new Set($('#xb').value.toUpperCase().split(',').map((x) => x.trim()).filter(Boolean))], h = nb.data.map((x) => x.brand), rm = h.filter((x) => !w.includes(x)), ad = w.filter((x) => !h.includes(x)); if (rm.length) ok(await sb.from('non_device_brands').delete().in('brand', rm)); if (ad.length) ok(await sb.from('non_device_brands').insert(ad.map((x) => ({ brand: x })))); await rebuild(); again(); }, 'บันทึกและคำนวณใหม่แล้ว');
  if ($('#mt')) { $('#mt').onclick = () => saveXls(`Model_${p.id}_Template.xlsx`, ['Series', 'Model', 'Brand', 'Active'], mo.map((x) => [x.series, x.model, x.brand || '', x.active ? 'Y' : 'N']), [12, 28, 14, 8]); onFile('#mf', (f) => modelUpload(f, p, ss, mo)); }
  $('#ps').onclick = (e) => act(e.target, async () => { ok(await sb.from('products').update({ name: $('#pn').value.trim() || p.name, active: $('#pa').checked }).eq('id', p.id)); if ($('#pp')) { const w = [...new Set($('#pp').value.toUpperCase().split(/[\s,]+/).filter(Boolean))], h = py.data.map((x) => x.pay_type), rm = h.filter((x) => !w.includes(x)), ad = w.filter((x) => !h.includes(x)); if (rm.length) ok(await sb.from('product_pay_types').delete().eq('product_id', p.id).in('pay_type', rm)); if (ad.length) ok(await sb.from('product_pay_types').insert(ad.map((x) => ({ product_id: p.id, pay_type: x })))); } await master(); again(); });
  if ($('#am')) $('#am').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { let s = f.s.value; if (f.nc.value.trim()) { s = f.nc.value.trim().toUpperCase(); ok(await sb.from('product_series').upsert({ product_id: p.id, code: s, name: f.nn.value.trim() || s, sort: ss.length + 1 })); } const l = [...new Set(f.m.value.split(/[\n,]+/).map((x) => x.trim()).filter(Boolean))]; ok(await sb.from('product_models').upsert(l.map((x) => ({ product_id: p.id, series: s, model: x, active: true })))); await master(); again(); }, 'เพิ่มรุ่นแล้ว อย่าลืมกดคำนวณใหม่'); };
  $$('[data-m]', m).forEach((b) => b.onclick = () => act(b, async () => { ok(await sb.from('product_models').update({ active: b.dataset.a !== 'true' }).eq('product_id', p.id).eq('model', b.dataset.m)); again(); }));
  $$('[data-u]', m).forEach((b) => b.onclick = () => { const t = $('#am [name=m]'); if (!t) return toast('Product นี้ไม่ได้จับด้วยรุ่น', 1); t.value = (t.value.trim() + '\n' + b.dataset.u).trim(); toast('ใส่ในช่องเพิ่มรุ่นแล้ว'); });
  $('#np').onsubmit = (e) => { e.preventDefault(); const f = e.target; act($('button', f), async () => { const id = f.elements.id.value.toUpperCase(), n = f.elements.name.value.trim(), [a, b, c] = f.w.value.split(','); ok(await sb.from('products').insert({ id, name: n, method: a, den_scope: b, target_unit: c, sort: products.length + 1 })); ok(await sb.from('product_series').insert(b === 'DEVICE' ? [{ product_id: id, code: 'DEVICE', name: 'Device', sort: 1 }, { product_id: id, code: 'GADGET', name: 'Gadget & ACC', sort: 2 }] : { product_id: id, code: 'ALL', name: n, sort: 1 })); st.p = id; await master(); again(); }, 'เพิ่ม Product แล้ว'); };
}

// ---------- เป้า ----------
const tg = { m: null, s: 'ALL' };
async function targetPage(m, alive) {
  const L = products.filter((x) => x.active && !noT(x)), p = L.find((x) => x.id === st.p) || L[0]; if (!p) return; st.p = p.id; const pct = p.target_unit === 'PCT', ss = ser(p.id).filter((x) => x.code !== 'ALL');
  if (tg.m === null) tg.m = pct ? '' : st.m; if (!pct && !tg.m) tg.m = st.m; if (tg.s !== 'ALL' && !ss.some((x) => x.code === tg.s)) tg.s = 'ALL';
  const [y, k] = P(today()), nx = k === 12 ? iso(y + 1, 1, 1) : iso(y, k + 1, 1), ML = (pct ? [['', 'ทุกเดือน']] : []).concat([[nx, MN[P(nx)[1] - 1] + ' ' + P(nx)[0]]], months());
  const get = (mo) => { let q = sb.from('targets').select('*').eq('product_id', p.id).eq('series', tg.s); return (mo ? q.eq('month', mo) : q.is('month', null)).limit(1000); }, T = ok(await get(tg.m)); if (!alive()) return;
  const V = Object.fromEntries(T.map((x) => [x.scope_type + '|' + x.scope_code, x])), f = (a, b) => { const x = V[a + '|' + b]; return x ? (pct ? +(x.value * 100).toFixed(4) : +x.value) : ''; }, u = pct ? '%' : p.target_unit === 'BAHT' ? 'บาท' : unit(p);
  const inp = (a, b, l) => `<input class="n" inputmode="decimal" data-t="${esc(a + '|' + b)}" value="${f(a, b)}" aria-label="เป้า ${esc(l)}">`;
  m.innerHTML = `<header><h1>เป้า</h1><div class="mute">${pct ? 'ลำดับที่ใช้: สาขา > Area > ทั่วประเทศ · เว้นว่าง = ใช้เป้าระดับบน' : 'ตั้งเป้ารายสาขาเป็นรายเดือน ระบบรวมเป็นเป้า Area และทั่วประเทศให้'}</div></header>${seg(L.map((x) => [x.id, x.name]), p.id, 'p')}${ss.length ? seg([['ALL', 'รวม']].concat(ss.map((x) => [x.code, x.name])), tg.s, 's') : ''}<div class="row"><label class="row">เดือน <select id="tm">${opt(ML, tg.m)}</select></label>${pct ? '' : '<button class="b" id="cp">คัดลอกจากเดือนก่อน</button>'}<button class="b go" id="sv">บันทึกเป้า</button></div>
  ${pct ? `<div class="card"><div class="row"><b style="min-width:120px">ทั่วประเทศ</b>${inp('ALL', '', 'ทั่วประเทศ')} ${u}</div>${areas().filter((x) => x !== '-').map((r) => `<div class="row"><span style="min-width:120px">${esc(areaT(r))}</span>${inp('AREA', r, areaT(r))} ${u}</div>`).join('')}</div>` : ''}
  <div class="tw"><table><thead><tr><th>Area</th><th>รหัส</th><th>สาขา</th><th class="n">เป้า (${u})</th></tr></thead><tbody>${live().map((b) => `<tr><td>${esc(b.area || '–')}</td><td>${esc(b.code)}</td><td>${esc(bname(b.name))}</td><td class="n">${inp('BRANCH', b.code, b.name)}</td></tr>`).join('')}</tbody></table></div>`;
  $$('[data-p]', m).forEach((b) => b.onclick = () => { st.p = b.dataset.p; tg.m = null; tg.s = 'ALL'; again(); }); $$('[data-s]', m).forEach((b) => b.onclick = () => { tg.s = b.dataset.s; again(); }); $('#tm').onchange = (e) => { tg.m = e.target.value; again(); };
  if ($('#cp')) $('#cp').onclick = (e) => act(e.target, async () => { const o = ok(await get(back(tg.m))); if (!o.length) throw new Error('เดือนก่อนยังไม่มีเป้า'); o.forEach((x) => { const i = $(`[data-t="${x.scope_type}|${x.scope_code}"]`); if (i) i.value = +x.value; }); }, 'คัดลอกแล้ว ตรวจแล้วกดบันทึก');
  $('#sv').onclick = (e) => act(e.target, async () => { const up = [], rm = []; for (const i of $$('[data-t]', m)) { const [a, b] = i.dataset.t.split('|'), raw = i.value.replace(/[,%\s]/g, ''), old = V[i.dataset.t]; if (raw === '') { if (old) rm.push(old.id); continue; } const n = Number(raw); if (!(n >= 0)) { i.focus(); throw new Error('ตัวเลขไม่ถูกต้อง: ' + i.value); } if (pct && n > 100) { i.focus(); throw new Error('เป้าต้องไม่เกิน 100%'); } const v = pct ? +(n / 100).toFixed(6) : n; if (!old || +old.value !== v) up.push({ month: tg.m || null, product_id: p.id, series: tg.s, scope_type: a, scope_code: b, value: v }); }
    if (up.length) ok(await sb.from('targets').upsert(up, { onConflict: 'month,product_id,series,scope_type,scope_code' })); if (rm.length) ok(await sb.from('targets').delete().in('id', rm)); again(); }, 'บันทึกเป้าแล้ว');
}

// ---------- ผู้ใช้ ----------
async function userPage(m, alive) {
  const [us, sc] = await Promise.all([sb.from('app_users').select('*').order('role').order('email'), sb.from('user_scopes').select('*')]); if (!alive()) return; ok(us); ok(sc); const AR = areas().filter((x) => x !== '-');
  const form = (u) => { const S = u ? sc.data.filter((x) => x.email === u.email) : [], has = (t, c) => S.some((x) => x.scope_type === t && x.scope_code === c), D = u || { role: 'VIEWER', see_person: true, can_export: true, active: true };
    return `<form class="card" data-e="${esc(u ? u.email : '')}">${u ? '' : '<h2>เพิ่มผู้ใช้</h2>'}<div class="row"><label class="f">อีเมล<input name="email" type="email" required value="${esc(u ? u.email : '')}"${u ? ' readonly' : ''}></label><label class="f">ระดับ<select name="role">${opt([['VIEWER', 'ผู้ใช้ (ดู/Export)'], ['ADMIN', 'Admin']], D.role)}</select></label></div>
    <fieldset style="border:0;padding:0;margin:0"><b>เห็นข้อมูลของ</b><div class="row"><label class="c"><input type="checkbox" name="sc" value="ALL|"${has('ALL', '') ? ' checked' : ''}> ทั่วประเทศ</label>${AR.map((a) => `<label class="c"><input type="checkbox" name="sc" value="AREA|${esc(a)}"${has('AREA', a) ? ' checked' : ''}> ${esc(areaT(a))}</label>`).join('')}</div><label class="f">รหัสสาขาเพิ่มเติม (คั่นด้วย ,)<input name="br" value="${esc(S.filter((x) => x.scope_type === 'BRANCH').map((x) => x.scope_code).join(', '))}"></label></fieldset>
    <fieldset style="border:0;padding:0;margin:0"><b>Product</b> <span class="mute">ไม่เลือก = ทุก Product</span><div class="row">${products.map((x) => `<label class="c"><input type="checkbox" name="pr" value="${esc(x.id)}"${(D.products || []).includes(x.id) ? ' checked' : ''}> ${esc(x.name)}</label>`).join('')}</div></fieldset>
    <div class="row"><label class="c"><input type="checkbox" name="sp"${D.see_person ? ' checked' : ''}> ดูรายบุคคล</label><label class="c"><input type="checkbox" name="ce"${D.can_export ? ' checked' : ''}> ปุ่ม Export</label><label class="c"><input type="checkbox" name="ac"${D.active ? ' checked' : ''}> ใช้งานได้</label></div><div class="row"><button class="b go">${u ? 'บันทึก' : 'เพิ่มผู้ใช้'}</button>${u ? '<button type="button" class="b" data-r>ออกรหัสผ่านชั่วคราว</button>' : ''}</div><div data-o></div></form>`; };
  const lab = (u) => u.role === 'ADMIN' ? 'ทั้งหมด' : sc.data.filter((x) => x.email === u.email).map((x) => x.scope_type === 'ALL' ? 'ทั่วประเทศ' : (x.scope_type === 'AREA' ? areaT(x.scope_code) : x.scope_code)).join(', ') || 'ยังไม่ให้สิทธิ์';
  m.innerHTML = `<header><h1>ผู้ใช้และสิทธิ์</h1><div class="mute">${us.data.length} คน</div></header>${form()}${us.data.map((u) => `<details><summary class="card" style="display:block;cursor:pointer"><b>${esc(u.email)}</b> <span class="pill ${u.active ? '' : 'bad'}">${u.active ? (u.role === 'ADMIN' ? 'Admin' : 'ผู้ใช้') : 'ปิด'}</span><br><span class="mute">${esc(lab(u))}</span></summary><div style="margin-top:8px">${form(u)}</div></details>`).join('')}`;
  const temp = async (email, o) => { const { data, error } = await sb.functions.invoke('admin-users', { body: { email } }); if (error) { let t = error.message; try { t = (await error.context.json()).error || t; } catch (x) { /* ไม่มีรายละเอียด */ } throw new Error(t); } o.innerHTML = `<div class="drop">รหัสผ่านชั่วคราวของ ${esc(email)}<br><b style="font-size:20px;user-select:all">${esc(data.password)}</b><br><span class="mute">แสดงครั้งเดียว ส่งให้เจ้าตัวเท่านั้น ระบบจะให้ตั้งใหม่เมื่อเข้าครั้งแรก</span></div>`; };
  $$('form[data-e]', m).forEach((f) => { f.onsubmit = (e) => { e.preventDefault(); act($('button.go', f), async () => { const em = f.email.value.trim().toLowerCase(), isNew = !f.dataset.e, bs = f.br.value.split(/[\s,]+/).filter(Boolean), no = bs.find((c) => !branches.some((b) => b.code === c)); if (no) throw new Error('ไม่พบสาขา ' + no);
      const S = $$('[name=sc]:checked', f).map((x) => x.value.split('|')).concat(bs.map((c) => ['BRANCH', c])), pr = $$('[name=pr]:checked', f).map((x) => x.value); if (f.role.value === 'VIEWER' && !S.length) throw new Error('เลือกพื้นที่ที่ให้เห็นอย่างน้อย 1 อย่าง');
      const row = { email: em, role: f.role.value, products: pr.length ? pr : null, see_person: f.sp.checked, can_export: f.ce.checked, active: f.ac.checked }; ok(await (isNew ? sb.from('app_users').insert(row) : sb.from('app_users').update(row).eq('email', em)));
      ok(await sb.from('user_scopes').delete().eq('email', em)); if (S.length) ok(await sb.from('user_scopes').insert(S.map(([a, b]) => ({ email: em, scope_type: a, scope_code: b })))); if (isNew) { await temp(em, $('[data-o]', f)); f.dataset.e = em; f.email.readOnly = true; $('button.go', f).textContent = 'บันทึก'; } else again(); }); };
    const r = $('[data-r]', f); if (r) r.onclick = () => { if (confirm('ออกรหัสผ่านชั่วคราวใหม่ให้ ' + f.dataset.e + ' ? รหัสเดิมจะใช้ไม่ได้')) act(r, () => temp(f.dataset.e, $('[data-o]', f)), 'ออกรหัสแล้ว'); }; });
}
boot();
})();
