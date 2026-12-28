// Care Plus · By Brand : %ATR ราย แบรนด์ (แสดงเฉพาะ % ทุกสิทธิ์) กราฟแบรนด์ด้านบน และตารางสี แบรนด์ x Area / สาขา ด้านล่าง
(function () {
'use strict';
const B = [['APPLE', 'Apple', 'A'], ['SAMSUNG', 'Samsung', 'S'], ['OPPO', 'OPPO', 'O'], ['VIVO', 'vivo', 'V'], ['XIAOMI', 'Xiaomi', 'X'], ['OTHER', 'อื่นๆ', '+']];
let by = 'AREA', so = null, dir = -1, op = null;   // แยกตาม · แบรนด์ที่ใช้เรียง · ทิศทาง · Area ที่เปิดอยู่
window.BrandPage = async function (m, alive, K) {
  const { st, p, esc, dt, pc, $, $$, areaT, bn, again, head, wire, root, many } = K, w = K.period(p), one = !many;
  const get = (g, a, l) => K.keep(['brand', p.id, w.from, w.to, g, a, l].join('|'), async () => K.ok(await K.sb.rpc('report_brand', K.args({ p_product: p.id, p_from: w.from, p_to: w.to, p_group: g, p_area: a, p_location: l }))));
  const col = (x) => { if (!x || x.pct == null) return 'nil'; const g = x.target == null ? null : +x.target, v = +x.pct; return g == null ? 'nt' : v >= g ? 'ok' : v >= g * .85 ? 'warn' : 'bad'; };
  const big = innerWidth > 800, cell = (x) => !x || x.pct == null ? '–' : big ? pc(+x.pct) : Math.floor(+x.pct * 100 + 1e-9) + '%';   // มือถือปัดลง กันเลขเท่าเป้าแต่สียังไม่ถึง
  const mode = () => st.a || one ? 'BRANCH' : by; let G, t, R;
  // ข้อมูลของสาขามีอยู่ในตารางแล้ว ใช้ได้ทันทีไม่ต้องโหลด
  const load = async () => {
    const g = mode(), L = await get(g, st.a, ''), M = new Map(); L.forEach((x) => { if (!M.has(x.key)) M.set(x.key, { k: x.key, a: x.area || '-', n: g === 'AREA' ? areaT(x.key) : bn(x.key).replace(/^Central (?=\S)/, ''), v: {} }); M.get(x.key).v[x.brand] = x; });
    const own = st.l && g === 'BRANCH' && M.get(st.l), T = own ? null : await get('ALL', st.a, st.l); if (!alive()) return false;
    G = g; R = M; t = own ? own.v : Object.fromEntries(T.map((x) => [x.brand, x])); return true;
  };
  const html = () => {
    const bars = B.map((b) => [b, t[b[0]]]).filter(([, x]) => x && x.pct != null).sort((x, y) => y[1].pct - x[1].pct), all = t.ALL, goal = all && all.target != null ? +all.target : null;
    const rows = [...R.values()].filter((r) => B.some((b) => r.v[b[0]] && r.v[b[0]].pct != null)), val = (r) => so && r.v[so] && r.v[so].pct != null ? +r.v[so].pct : null; if (!rows.length) return '<div class="card">ยังไม่มีข้อมูลในช่วงนี้</div>';
    const natural = (x, y) => K.bySort(x.a, y.a) || (G === 'AREA' ? K.bySort(x.k, y.k) : (+(y.v.ALL || {}).pct || 0) - (+(x.v.ALL || {}).pct || 0));
    rows.sort(so ? (x, y) => { const a = val(x), b = val(y); return a == null || b == null ? (a == null) - (b == null) : (a - b) * dir || natural(x, y); } : natural);
    const hd = `<tr><th scope="col"><button type="button" data-so=""${so ? '' : ' hidden'}>ล้าง</button></th>${B.map(([k, n]) => `<th scope="col"${so === k ? ` aria-sort="${dir < 0 ? 'descending' : 'ascending'}"` : ''}><button type="button" data-so="${k}">${esc(n)}<i>${so === k ? (dir < 0 ? '▼' : '▲') : ''}</i></button></th>`).join('')}</tr>`;
    const tr = (r, sub) => `<tr${r.k === st.l ? ' class="on"' : ''}><th scope="row"><button type="button" data-row="${esc(r.k)}"${G === 'BRANCH' ? ` aria-pressed="${r.k === st.l}"` : ''}>${esc(r.n)}${sub ? `<small>${esc(areaT(r.a))}</small>` : ''}</button></th>${B.map(([k]) => `<td><span class="hc ${col(r.v[k])}">${cell(r.v[k])}</span></td>`).join('')}</tr>`;
    const tb = (l, sub) => `<table class="hmt">${hd}${l.map((r) => tr(r, sub)).join('')}</table>`, grouped = G === 'BRANCH' && !st.a && !one && !so, A = grouped ? [...new Set(rows.map((r) => r.a))] : []; if (grouped && !op) op = new Set(A.slice(0, 1));
    return `<section class="card brt"><div class="row sp"><div><h2>${esc(st.l ? bn(st.l) : st.a ? areaT(st.a) : root)}</h2><div class="mute">%ATR แต่ละแบรนด์${goal != null ? ` · ขีด = เป้า ${+(goal * 100).toFixed(1)}%` : ''}</div></div><span class="row">${st.l ? '<button type="button" class="b s" data-cl>ล้าง</button>' : ''}${all && all.pct != null ? `<span class="bra"><b class="${col(all)}">${pc(+all.pct)}</b><small>ทุกแบรนด์</small></span>` : ''}</span></div>
    ${bars.length ? bars.map(([b, x]) => `<div class="br"><i class="bi" aria-hidden="true">${b[2]}</i><b>${esc(b[1])}</b><span class="bb"><i class="${col(x)}" style="width:${Math.min(100, +x.pct * 100)}%"></i>${x.target != null ? `<u style="left:${Math.min(100, +x.target * 100)}%"></u>` : ''}</span><em class="${col(x)}">${pc(+x.pct)}</em></div>`).join('') : '<div class="mute">ยังไม่มียอดขายเครื่อง</div>'}</section>
    ${st.a || one ? '' : K.seg([['AREA', 'แยกตาม Area'], ['BRANCH', 'แยกตาม Location']], by, 'bg')}
    ${grouped ? `<div class="mute">กดชื่อ Area เพื่อเปิดดูสาขา</div>${A.map((a) => { const l = rows.filter((r) => r.a === a); return `<details class="card hmd" data-op="${esc(a)}"${op.has(a) ? ' open' : ''}><summary><b>${esc(areaT(a))}</b><span class="mute">${l.length} สาขา</span></summary>${tb(l)}</details>`; }).join('')}`
      : `<section class="card"><h2>แบรนด์ × ${G === 'AREA' ? 'Area' : 'Location'}</h2><div class="mute">กดชื่อ${G === 'AREA' ? ' Area เพื่อดูสาขา' : 'สาขาเพื่อดูกราฟของสาขา'} · กดชื่อแบรนด์เพื่อเรียงลำดับ</div>${tb(rows, G === 'BRANCH' && !st.a && !one)}</section>`}
    <div class="hml"><span><i class="hc ok"></i>ถึงเป้า</span><span><i class="hc warn"></i>ใกล้เป้า</span><span><i class="hc bad"></i>ต่ำกว่าเป้า</span><span><i class="hc nil"></i>ไม่มียอดขายเครื่อง</span></div>
    <div class="mute">%ATR = แพ็ก Care Plus ของแบรนด์ ÷ เครื่องของแบรนด์ที่ขาย หักยกเลิกแล้ว · อื่นๆ = Honor, Realme, Huawei และแบรนด์ที่เหลือ · สาขาที่ขายแบรนด์นั้นน้อย % จะแกว่งมาก</div>`;
  };
  // วาดเฉพาะส่วนเนื้อหา หัวหน้าและตำแหน่งจอคงเดิม : ยึดตำแหน่งของสิ่งที่กดไว้ (sel)
  const draw = (sel) => {
    const D = $('#brb', m), e0 = sel && $(sel, D), y0 = e0 && e0.getBoundingClientRect().top; D.style.minHeight = D.offsetHeight + 'px'; D.innerHTML = html(); D.style.minHeight = '';
    const e1 = sel && $(sel, D); if (e1 && y0 != null) scrollBy(0, e1.getBoundingClientRect().top - y0); if (e1 && e1.focus) e1.focus({ preventScroll: true }); bind(D);
  };
  const go = async (sel) => { try { if (!await load()) return; } catch (e) { return K.toast('โหลดไม่สำเร็จ ลองอีกครั้ง', 1); } draw(sel); const c = $('.crumb', m), x = document.createElement('div'); x.innerHTML = K.crumb(); if (c) c.replaceWith(x.firstElementChild); wire(); $('#lc').value = st.l; tail(); };
  // เปลี่ยน Area : แถบ Area ด้านบนต้องเปลี่ยนด้วย จึงวาดทั้งหน้า แต่ไม่ขึ้นหน้ากำลังโหลด ไม่เล่นภาพเคลื่อนไหว และไม่เลื่อนจอ
  const still = async () => { const y = scrollY; m.classList.add('still'); await K.soft(); scrollTo(0, y); setTimeout(() => m.classList.remove('still'), 500); };
  const tail = () => { $('#lc').onchange = (e) => { st.l = e.target.value; go(); }; $$('[data-cr]', m).forEach((b) => b.onclick = () => { st.l = ''; if (b.dataset.cr || !st.a) return go(); st.a = ''; still(); }); };
  const pick = async (c, sel) => { st.l = c; await go(sel); const r = $('.brt', m).getBoundingClientRect(); if (c && r.bottom < 170) K.toast('กราฟด้านบนเปลี่ยนเป็น ' + bn(c)); };
  const bind = (D) => {
    $$('[data-bg]', D).forEach((b) => b.onclick = () => { by = b.dataset.bg; st.l = ''; go(`[data-bg="${by}"]`); });
    $$('[data-so]', D).forEach((b) => b.onclick = () => { const k = b.dataset.so; if (!k) so = null; else if (so === k) dir = -dir; else { so = k; dir = -1; } draw(k ? `[data-so="${k}"]` : ''); });
    $$('[data-row]', D).forEach((b) => b.onclick = () => { const k = b.dataset.row; if (G === 'AREA') { Object.assign(st, { a: k, l: '' }); return still(); } pick(st.l === k ? '' : k, `[data-row="${k}"]`); });
    $$('details[data-op]', D).forEach((x) => x.ontoggle = () => { if (x.open) op.add(x.dataset.op); else op.delete(x.dataset.op); }); if ($('[data-cl]', D)) $('[data-cl]', D).onclick = () => pick('');
  };
  if (!await load()) return; m.innerHTML = head(`สะสม ${dt(w.from)} ถึง ${dt(w.to)}`) + '<div id="brb"></div>'; wire(); tail(); draw();
};
})();
