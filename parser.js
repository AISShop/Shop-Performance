// อ่านไฟล์ Daily / Care Plus ในเครื่องผู้ใช้ ตัดข้อมูลลูกค้าก่อนส่ง (ตรรกะเดียวกับ Apps Script)
(function () {
var DAILY_COLS = ['LOCATION CODE', 'PROCESS DATE', 'LOCATION REGION', 'SALE TYPE', 'RECPT/INV DATE', 'RECPT/INV NO', 'DOC TYPE', 'CN DATE',
  'STATUS', 'PRODUCT TYPE', 'BRAND', 'MODEL', 'SERIAL NO', 'QTY', 'GRAND TOTAL', 'PAY TYPE', 'PAID AMT',
  'SALE EMPLOYEE CODE', null, 'SALE_EMPLOYEE_ID', 'SALE_ORDER_OTH_NO'];
var CARE_COLS = ['order_num', 'order_completed_dt', 'location_cd', 'location_region', 'emp_login', 'order_imei_number', 'order_brand', 'order_model',
  'package_duration', 'order_price_per_unit', 'order_promotion_name', 'delete_dt'];

/** อ่านไฟล์ หยิบเฉพาะคอลัมน์ที่กำหนด ตามชื่อหัวคอลัมน์ */
function shopParse_(name, text) {
  text = text.replace(/^\uFEFF/, '');
  var first = text.slice(0, text.indexOf('\n'));
  if (first.indexOf('LOCATION CODE') >= 0 && first.indexOf('|') > 0) {
    var m = /_(\d{4})(\d{2})(\d{2})_([A-Z]+)/i.exec(name);
    if (!m) throw new Error('ชื่อไฟล์ไม่มีวันที่หรือภาค');
    var lines = text.split(/\r?\n/), c = shopCols_(lines[0].split('|'), DAILY_COLS), rows = [];
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var v = lines[i].split('|'), r = c.map(function (k) { return shopVal_(v[k]); });
      if (!/^\d+$/.test(r[0] || '')) throw new Error('แถว ' + (i + 1) + ' รหัสสาขาผิด รูปแบบไฟล์อาจเปลี่ยน');
      r[1] = shopDate_(r[1]); r[4] = shopDate_(r[4]); r[7] = shopDate_(r[7]);
      if (r[9] !== 'DEVICE') r[12] = null;           // เก็บเลขเครื่องเฉพาะ Device ไม่เก็บเลขซิม
      r[13] = shopNum_(r[13], i); r[14] = shopNum_(r[14], i); r[16] = shopNum_(r[16], i);
      rows.push(r);
    }
    return { kind: 'DAILY', region: m[4].toUpperCase(), date: m[1] + '-' + m[2] + '-' + m[3], rows: rows };
  }
  if (first.indexOf('order_num') >= 0 && first.indexOf('order_imei_number') >= 0) {
    var a = shopCsv_(text), cc = shopCols_(a[0], CARE_COLS), out = [];
    for (var j = 1; j < a.length; j++) {
      if (a[j].length < a[0].length) continue;
      var o = cc.map(function (k) { return shopVal_(a[j][k]); });
      if (!o[0]) continue;
      o[1] = shopDate_(o[1]); o[9] = shopNum_(o[9], j); out.push(o);
    }
    return { kind: 'CARE', region: null, date: null, rows: out };
  }
  if (first.indexOf('save_status_yn_m1') >= 0) return shopSave_(name, text);
  throw new Error('ไม่ใช่ไฟล์ Daily, Care Plus หรือ Save team ที่รู้จัก');
}
var SAVE_COLS = ['transaction_date', 'location_code', 'created_order_by_emp', 'order_reason', 'save_status_yn_m1'];
/** Save team : สรุปเป็นจำนวนต่อ วัน / สาขา / User / เหตุผล ในเครื่องนี้ ไม่ส่งเบอร์ รหัสลูกค้า หรือเลขเคสออกไป */
function shopSave_(name, text) {
  var a = shopCsv_(text), c = shopCols_(a[0], SAVE_COLS), sum = {}, bad = 0, ds = [], i, v;
  for (i = 1; i < a.length; i++) if (a[i].length === a[0].length) ds.push(shopVal_(a[i][c[0]]));
  var dm = ds.some(function (d) { var m = /^(\d{1,2})\/\d{1,2}\/\d{4}/.exec(d || ''); return m && +m[1] > 12; });   // ไฟล์ที่เปิดแล้วบันทึกจาก Excel : ดูว่าเลขแรกเป็นวันหรือเดือน
  var md = ds.some(function (d) { var m = /^\d{1,2}\/(\d{1,2})\/\d{4}/.exec(d || ''); return m && +m[1] > 12; });
  var day = function (d) { var m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(d || ''); if (!m) return shopDate_(d); if (!dm && !md) throw new Error('อ่านวันที่ไม่ได้ว่าเลขไหนเป็นวันหรือเดือน ใช้ไฟล์ต้นฉบับที่ยังไม่เปิดใน Excel'); return m[3] + '-' + ('0' + (dm ? m[2] : m[1])).slice(-2) + '-' + ('0' + (dm ? m[1] : m[2])).slice(-2); };
  for (i = 1; i < a.length; i++) {
    if (a[i].length !== a[0].length) { if (a[i].join('').trim()) bad++; continue; }
    v = c.map(function (k) { return shopVal_(a[i][k]); });
    if (v[4] !== 'Y' && v[4] !== 'N') { bad++; continue; }
    if (!/^\d{3,6}$/.test(v[1] || '')) throw new Error('แถว ' + (i + 1) + ' รหัสสาขาผิด รูปแบบไฟล์อาจเปลี่ยน');
    var k = [day(v[0]), v[1], /^[A-Za-z0-9._-]{1,40}$/.test(v[2] || '') ? v[2].toLowerCase() : '', shopReason_(v[3])], q = k.join('|'), r = sum[q] || (sum[q] = k.concat([0, 0]));
    r[v[4] === 'Y' ? 4 : 5]++;
  }
  if (bad > a.length * .01) throw new Error('มี ' + bad + ' แถวที่อ่านไม่ได้ รูปแบบไฟล์อาจเปลี่ยน');
  var rows = Object.keys(sum).map(function (x) { return sum[x].map(function (y, j) { return j > 3 ? String(y) : y; }); }), p = /part\s*(\d{1,2})/i.exec(name);
  return { kind: 'SAVE', region: 'P' + (p ? +p[1] : 1), date: null, rows: rows };
}
/** รวมเหตุผลที่เขียนต่างกันจาก 2 ระบบ (IM / Order) ให้เป็นชื่อเดียวกัน */
var REASONS = [[/ควบคุมค่าใช้จ่าย|ลดค่าใช้จ่าย\/ควบคุม/, 'ควบคุมค่าใช้จ่าย'], [/(หลายหมายเลข|เบอร์อื่น).*true/, 'มีเบอร์อื่นของ True'], [/(หลายหมายเลข|เบอร์อื่น).*dtac/, 'มีเบอร์อื่นของ DTAC'], [/หลายหมายเลข|เบอร์อื่น/, 'มีหลายเบอร์ในระบบเรา'],
  [/ไม่ได้ใช้งานเอง|บุคคลอื่นใช้/, 'ไม่ได้ใช้เอง / ให้คนอื่นใช้'], [/ต่างประเทศ/, 'เดินทางไปต่างประเทศ'], [/สุขภาพ/, 'ปัญหาสุขภาพ'], [/บริษัท.*ออกค่าใช้จ่าย/, 'บริษัทออกค่าใช้จ่ายให้'], [/ซิมฟรี/, 'ยกเลิกซิมฟรีจากโปรเน็ตบ้าน'],
  [/เครือข่ายอื่น/, 'สนใจโปรเครือข่ายอื่น'], [/เหมาจ่าย/, 'ไม่ชอบโปรเหมาจ่ายรายเดือน'], [/แพง/, 'โปรแพง'], [/ต่อโปรโมชั่นเดิม|ต่อโปรโมชันเดิม/, 'ไม่ได้ต่อโปรเดิม'], [/ไม่อั้น/, 'อยากได้เน็ตไม่อั้น ไม่ลดสปีด'], [/ใช้งานน้อย/, 'ไม่มีโปรสำหรับใช้น้อย'],
  [/contractend|ครบกำหนดสัญญา/, 'ครบกำหนดสัญญา'], [/(handset|campaign).*true/, 'สนใจเครื่องพร้อมแพ็กของ True'], [/(handset|campaign).*dtac/, 'สนใจเครื่องพร้อมแพ็กของ DTAC'], [/handset|campaign/, 'สนใจเครื่องพร้อมแพ็กของเรา'],
  [/(promotion|โปร).*true/, 'สนใจโปรของ True'], [/(promotion|โปร).*dtac/, 'สนใจโปรของ DTAC'], [/สัญญาณ/, 'สัญญาณอ่อน'], [/internet.*เกินโปร|voice.*เกินโปร|ยอดสูงใช้งาน/, 'ยอดสูงจากใช้เกินโปร'], [/บริการเสริม/, 'ยอดสูงจากบริการเสริม'], [/network|อินเตอร์เน็ต|อินเทอร์เน็ต/, 'ปัญหาการใช้เน็ต'],
  [/โฉลก/, 'เบอร์ไม่ถูกโฉลก'], [/รบกวน/, 'เบอร์ถูกรบกวน'], [/มงคล/, 'อยากเปิดเบอร์มงคล'], [/ส่วนตัว|ไม่สะดวกแจ้ง/, 'เหตุผลส่วนตัว'], [/พนักงาน/, 'ไม่พอใจพนักงาน / บริการ']];
function shopReason_(s) {
  if (!s) return 'ไม่ระบุเหตุผล'; var z = s.toLowerCase().replace(/\s+/g, ''), i;
  for (i = 0; i < REASONS.length; i++) if (REASONS[i][0].test(z)) return REASONS[i][1];
  s = s.replace(/^\s*\d+\s*-?\s*/, '').replace(/^\s*:\s*/, '').replace(/AIS/gi, '').replace(/\d{5,}/g, '').replace(/\s+/g, ' ').trim(); if (s.indexOf(':') > 0) s = s.slice(s.indexOf(':') + 1).trim() || s;
  return s.slice(0, 60) || 'อื่น ๆ';
}
function shopCols_(head, want) {
  head = head.map(function (h) { return h.trim(); });
  return want.map(function (w) { if (w === null) return -1; var k = head.indexOf(w); if (k < 0) throw new Error('ไม่พบคอลัมน์ ' + w); return k; });
}
function shopVal_(s) { s = (s === undefined || s === null) ? '' : String(s).trim(); return s === '' ? null : s; }
function shopNum_(s, i) { if (s === null) return null; var n = Number(s.replace(/,/g, '')); if (isNaN(n)) throw new Error('แถว ' + (i + 1) + ' ตัวเลขผิด รูปแบบไฟล์อาจเปลี่ยน'); return n; }
function shopDate_(s) {
  if (!s) return null;
  var m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + m[2] + '-' + m[1];
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  throw new Error('รูปแบบวันที่ไม่รู้จัก');
}
function shopCsv_(t) {
  var out = [], r = [], c = '', q = false;
  for (var i = 0; i < t.length; i++) {
    var h = t[i];
    if (q) { if (h === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += h; }
    else if (h === '"') q = true;
    else if (h === ',') { r.push(c); c = ''; }
    else if (h === '\n') { r.push(c); out.push(r); r = []; c = ''; }
    else if (h !== '\r') c += h;
  }
  if (c || r.length) { r.push(c); out.push(r); }
  return out;
}
/** อ่านเมลทั้งฉบับ (.eml) หาไฟล์แนบ zip / csv รวมเมลที่แนบมาในเมลอีกชั้น : dec แปลง base64 เป็นไฟล์, str แปลงไฟล์เป็นข้อความ */
function shopMail_(s, depth, dec, str) {
  if (depth > 12) return [];
  var i = s.search(/\r?\n\r?\n/), head = (i < 0 ? s : s.slice(0, i)).replace(/\r?\n[ \t]+/g, ' '), body = i < 0 ? '' : s.slice(i).replace(/^\r?\n\r?\n/, ''), out = [];
  var type = ((/^content-type:\s*([^;\r\n\s]+)/im.exec(head) || [])[1] || '').toLowerCase(), b64 = /^content-transfer-encoding:\s*base64/im.test(head);
  if (type.indexOf('multipart/') === 0) {
    var b = /^content-type:[^\r\n]*boundary=(?:"([^"]+)"|([^;\s]+))/im.exec(head); if (!b) return [];
    ('\n' + body).split(new RegExp('\\r?\\n--' + (b[1] || b[2]).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '(?:--)?[ \\t]*(?=\\r?\\n|$)')).slice(1).forEach(function (p) { out = out.concat(shopMail_(p.replace(/^\r?\n/, ''), depth + 1, dec, str)); });
    return out;
  }
  if (type === 'message/rfc822') return shopMail_(b64 ? str(dec(body.replace(/\s+/g, ''))) : body, depth + 1, dec, str);
  var n = /(?:file)?name\*?(?:0\*?)?=(?:"([^"]+)"|([^;\r\n]+))/i.exec(head), name = n ? (n[1] || n[2]).trim().replace(/^[\w-]*'[\w-]*'/, '') : '';
  if (!b64) return [];
  if (/\.eml$/i.test(name)) return shopMail_(str(dec(body.replace(/\s+/g, ''))), depth + 1, dec, str);
  if (/\.csv$/i.test(name)) return [{ name: name, data: dec(body.replace(/\s+/g, '')) }];
  if (/\.zip$/i.test(name) || /^\s*UEsDB/.test(body)) return [{ name: /\.zip$/i.test(name) ? name : 'mail.zip', data: dec(body.replace(/\s+/g, '')) }];
  return [];
}
function b64(b) { var t = atob(b), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }
function bin(u) { return new TextDecoder('latin1').decode(u); }
function decode(u) { return new TextDecoder(u[0] === 0xEF && u[1] === 0xBB ? 'utf-8' : 'windows-874').decode(u); }
function unpack(name, u, depth) {
  if (/\.msg$/i.test(name)) throw new Error('ไฟล์ .msg อ่านไม่ได้ บันทึกเมลเป็น .eml แทน');
  if (/\.eml$/i.test(name)) { var l = shopMail_(bin(u), 0, b64, bin), o = []; if (!l.length) throw new Error('ไม่พบไฟล์ข้อมูลในเมล'); l.forEach(function (x) { o = o.concat(unpack(x.name, x.data, 0)); }); return o; }
  if (!/\.zip$/i.test(name)) return [{ name: name.split('/').pop(), bytes: u }];
  if (depth > 2) return [];
  // กัน zip ระเบิด : จำกัดจำนวนไฟล์และขนาดหลังแตก และไม่แตะไฟล์ชนิดอื่น
  var cnt = 0, sum = 0, z = window.fflate.unzipSync(u, { filter: function (f) { if (!/\.(zip|csv|txt)$/i.test(f.name)) return false; cnt++; sum += f.originalSize; if (cnt > 100 || sum > 400e6) throw new Error('ไฟล์ zip มีขนาดภายในใหญ่ผิดปกติ ไม่รับเพื่อความปลอดภัย'); return true; } }), out = [];
  Object.keys(z).forEach(function (k) { out = out.concat(unpack(k, z[k], depth + 1)); });
  if (!out.length && !depth) throw new Error('ไม่พบไฟล์ข้อมูลใน zip');
  return out;
}
window.ShopParser = { read: function (name, u) { return unpack(name, u, 0).map(function (x) { var p = shopParse_(x.name, decode(x.bytes)); p.name = x.name; return p; }); } };
})();
