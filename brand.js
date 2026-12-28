// Care Plus · By Brand : %ATR ราย แบรนด์ (แสดงเฉพาะ % ทุกสิทธิ์) กราฟแบรนด์ด้านบน และตารางสี แบรนด์ x Area / สาขา ด้านล่าง
(function () {
'use strict';
const B = [['APPLE', 'Apple', 'A'], ['SAMSUNG', 'Samsung', 'S'], ['OPPO', 'OPPO', 'O'], ['VIVO', 'vivo', 'V'], ['XIAOMI', 'Xiaomi', 'X'], ['OTHER', 'อื่นๆ', '+']];
let by = 'AREA', so = null, dir = -1;   // แยกตาม · แบรนด์ที่ใช้เรียง · ทิศทาง
window.BrandPage = async function (m, alive, K) {
  const { st, p, esc, dt, pc, $, $$, areaT, bn, again, head, wire, root, many } = K, w = K.period(p), one = !many;
  const get = (g, a, l) => K.keep(['brand', p.id, w.from, w.to, g, a, l].join('|'), async () => K.ok(await K.sb.rpc('report_brand', K.args({ p_product: p.id, p_from: w.from, p_to: w.to, p_group: g, p_area: a, p_location: l }))));
  const G = st.a || one ? 'BRANCH' : by, [T, L] = await Promise.all([get('ALL', st.a, st.l), get(G, st.a, '')]); if (!alive()) return;
  const t = Object.fromEntries(T.map((x) => [x.brand, x])), R = new Map(); L.forEach((x) => { if (!R.has(x.key)) R.set(x.key, { k: x.key, a: x.area || '-', n: G === 'AREA' ? areaT(x.key) : bn(x.key).replace(/^Central (?=\S)/, ''), v: {} }); R.get(x.key).v[x.brand] = x; });
  const col = (x) => { if (!x || x.pct == null) return 'nil'; const g = x.target == null ? null : +x.target, v = +x.pct; return g == null ? 'nt' : v >= g ? 'ok' : v >= g * .85 ? 'warn' : 'bad'; };
  const big = innerWidth > 800, cell = (x) => !x || x.pct == null ? '–' : big ? pc(+x.pct) : Math.floor(+x.pct * 100 + 1e-9) + '%';   // มือถือปัดลง กันเลขเท่าเป้าแต่สียังไม่ถึง
  const bars = B.map((b) => [b, t[b[0]]]).filter(([, x]) => x && x.pct != null).sort((x, y) => y[1].pct - x[1].pct), all = t.ALL, goal = all && all.target != null ? +all.target : null;
  let rows = [...R.values()].filter((r) => B.some((b) => r.v[b[0]] && r.v[b[0]].pct != null)); const val = (r) => so && r.v[so] && r.v[so].pct != null ? +r.v[so].pct : null;
  const natural = (x, y) => K.bySort(x.a, y.a) || (G === 'AREA' ? K.bySort(x.k, y.k) : (+(y.v.ALL || {}).pct || 0) - (+(x.v.ALL || {}).pct || 0));
  rows.sort(so ? (x, y) => { const a = val(x), b = val(y); return a == null || b == null ? (a == null) - (b == null) : (a - b) * dir || natural(x, y); } : natural);
  const hd = `<tr><th scope="col"><button type="button" data-so=""${so ? '' : ' hidden'}>ล้าง</button></th>${B.map(([k, n]) => `<th scope="col"${so === k ? ` aria-sort="${dir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" data-so="${k}">${esc(n)}<i>${so === k ? (dir < 0 ? '▼' : '▲') : ''}</i></button></th>`).join('')}</tr>`;
  const tr = (r, sub) => `<tr${r.k === st.l ? ' class="on"' : ''}><th scope="row"><button type="button" data-row="${esc(r.k)}" data-ra="${esc(r.a)}">${esc(r.n)}${sub ? `<small>${esc(areaT(r.a))}</small>` : ''}</button></th>${B.map(([k]) => `<td><span class="hc ${col(r.v[k])}">${cell(r.v[k])}</span></td>`).join('')}</tr>`;
  const tb = (l, sub) => `<table class="hmt">${hd}${l.map((r) => tr(r, sub)).join('')}</table>`;
  const grouped = G === 'BRANCH' && !st.a && !one && !so, A = grouped ? [...new Set(rows.map((r) => r.a))] : [];
  const where = st.l ? bn(st.l) : st.a ? areaT(st.a) : root;
  m.innerHTML = head(`สะสม ${dt(w.from)} ถึง ${dt(w.to)}`) + (!rows.length ? '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>' : `<section class="card brt"><div class="row sp"><div><h2>${esc(where)}</h2><div class="mute">%ATR แต่ละแบรนด์${goal != null ? ` · ขีด = เป้า ${+(goal * 100).toFixed(1)}%` : ''}</div></div>${st.l ? '<button type="button" class="b s" data-cl>ล้าง</button>' : all && all.pct != null ? `<span class="bra"><b class="${col(all)}">${pc(+all.pct)}</b><small>ทุกแบรนด์</small></span>` : ''}</div>
    ${bars.length ? bars.map(([b, x]) => `<div class="br"><i class="bi" aria-hidden="true">${b[2]}</i><b>${esc(b[1])}</b><span class="bb"><i class="${col(x)}" style="width:${Math.min(100, +x.pct * 100)}%"></i>${x.target != null ? `<u style="left:${Math.min(100, +x.target * 100)}%"></u>` : ''}</span><em class="${col(x)}">${pc(+x.pct)}</em></div>`).join('') : '<div class="mute">ยังไม่มียอดขายเครื่อง</div>'}</section>
    ${st.a || one ? '' : K.seg([['AREA', 'แยกตาม Area'], ['BRANCH', 'แยกตาม Location']], by, 'bg')}
    ${grouped ? `<div class="mute">กดชื่อ Area เพื่อเปิดดูสาขา</div>${A.map((a, i) => { const l = rows.filter((r) => r.a === a); return `<details class="card hmd"${i ? '' : ' open'}><summary><b>${esc(areaT(a))}</b><span class="mute">${l.length} สาขา</span></summary>${tb(l)}</details>`; }).join('')}`
      : `<section class="card"><h2>แบรนด์ × ${G === 'AREA' ? 'Area' : 'Location'}</h2><div class="mute">กดชื่อ${G === 'AREA' ? ' Area เพื่อดูสาขา' : 'สาขาเพื่อดูกราฟของสาขา'} · กดชื่อแบรนด์เพื่อเรียงลำดับ</div>${tb(rows, G === 'BRANCH' && !st.a && !one)}</section>`}
    <div class="hml"><span><i class="hc ok"></i>ถึงเป้า</span><span><i class="hc warn"></i>ใกล้เป้า</span><span><i class="hc bad"></i>ต่ำกว่าเป้า</span><span><i class="hc nil"></i>ไม่มียอดขายเครื่อง</span></div>
    <div class="mute">%ATR = แพ็ก Care Plus ของแบรนด์ ÷ เครื่องของแบรนด์ที่ขาย หักยกเลิกแล้ว · อื่นๆ = Honor, Realme, Huawei และแบรนด์ที่เหลือ · สาขาที่ขายแบรนด์นั้นน้อย % จะแกว่งมาก</div>`); wire();
  $$('[data-bg]', m).forEach((b) => b.onclick = () => { by = b.dataset.bg; again(); });
  $$('[data-so]', m).forEach((b) => b.onclick = () => { const k = b.dataset.so; if (!k) so = null; else if (so === k) dir = -dir; else { so = k; dir = -1; } const y = scrollY; Promise.resolve(again()).then(() => scrollTo(0, y)); });
  $$('[data-row]', m).forEach((b) => b.onclick = () => { if (G === 'AREA') Object.assign(st, { a: b.dataset.row, l: '' }); else { const on = st.l === b.dataset.row; Object.assign(st, { l: on ? '' : b.dataset.row, a: b.dataset.ra }); } again(); scrollTo(0, 0); });
  if ($('[data-cl]', m)) $('[data-cl]', m).onclick = () => { st.l = ''; again(); };
};
})();
