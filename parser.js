// อ่านไฟล์ Daily / Care Plus ในเครื่องผู้ใช้ ตัดข้อมูลลูกค้าก่อนส่ง (ตรรกะเดียวกับ apps-script/AISShopImport.gs)
(function () {
var AIS_DAILY_COLS = ['LOCATION CODE', 'PROCESS DATE', 'LOCATION REGION', 'SALE TYPE', 'RECPT/INV DATE', 'RECPT/INV NO', 'DOC TYPE', 'CN DATE',
  'STATUS', 'PRODUCT TYPE', 'BRAND', 'MODEL', 'SERIAL NO', 'QTY', 'GRAND TOTAL', 'PAY TYPE', 'PAID AMT',
  'SALE EMPLOYEE CODE', null, 'SALE_EMPLOYEE_ID', 'SALE_ORDER_OTH_NO'];
var AIS_CARE_COLS = ['order_num', 'order_completed_dt', 'location_cd', 'location_region', 'emp_login', 'order_imei_number', 'order_brand', 'order_model',
  'package_duration', 'order_price_per_unit', 'order_promotion_name', 'delete_dt'];

/** อ่านไฟล์ หยิบเฉพาะคอลัมน์ที่กำหนด ตามชื่อหัวคอลัมน์ */
function aisParse_(name, text) {
  text = text.replace(/^\uFEFF/, '');
  var first = text.slice(0, text.indexOf('\n'));
  if (first.indexOf('LOCATION CODE') >= 0 && first.indexOf('|') > 0) {
    var m = /_(\d{4})(\d{2})(\d{2})_([A-Z]+)/i.exec(name);
    if (!m) throw new Error('ชื่อไฟล์ไม่มีวันที่หรือภาค');
    var lines = text.split(/\r?\n/), c = aisCols_(lines[0].split('|'), AIS_DAILY_COLS), rows = [];
    for (var i = 1; i < lines.length; i++) {
      if (!lines[i].trim()) continue;
      var v = lines[i].split('|'), r = c.map(function (k) { return aisVal_(v[k]); });
      if (!/^\d+$/.test(r[0] || '')) throw new Error('แถว ' + (i + 1) + ' รหัสสาขาผิด รูปแบบไฟล์อาจเปลี่ยน');
      r[1] = aisDate_(r[1]); r[4] = aisDate_(r[4]); r[7] = aisDate_(r[7]);
      if (r[9] !== 'DEVICE') r[12] = null;           // เก็บเลขเครื่องเฉพาะ Device ไม่เก็บเลขซิม
      r[13] = aisNum_(r[13], i); r[14] = aisNum_(r[14], i); r[16] = aisNum_(r[16], i);
      rows.push(r);
    }
    return { kind: 'DAILY', region: m[4].toUpperCase(), date: m[1] + '-' + m[2] + '-' + m[3], rows: rows };
  }
  if (first.indexOf('order_num') >= 0 && first.indexOf('order_imei_number') >= 0) {
    var a = aisCsv_(text), cc = aisCols_(a[0], AIS_CARE_COLS), out = [];
    for (var j = 1; j < a.length; j++) {
      if (a[j].length < a[0].length) continue;
      var o = cc.map(function (k) { return aisVal_(a[j][k]); });
      if (!o[0]) continue;
      o[1] = aisDate_(o[1]); o[9] = aisNum_(o[9], j); out.push(o);
    }
    return { kind: 'CARE', region: null, date: null, rows: out };
  }
  throw new Error('ไม่ใช่ไฟล์ Daily หรือ Care Plus CSV ที่รู้จัก');
}
function aisCols_(head, want) {
  head = head.map(function (h) { return h.trim(); });
  return want.map(function (w) { if (w === null) return -1; var k = head.indexOf(w); if (k < 0) throw new Error('ไม่พบคอลัมน์ ' + w); return k; });
}
function aisVal_(s) { s = (s === undefined || s === null) ? '' : String(s).trim(); return s === '' ? null : s; }
function aisNum_(s, i) { if (s === null) return null; var n = Number(s.replace(/,/g, '')); if (isNaN(n)) throw new Error('แถว ' + (i + 1) + ' ตัวเลขผิด รูปแบบไฟล์อาจเปลี่ยน'); return n; }
function aisDate_(s) {
  if (!s) return null;
  var m = /^(\d{2})\/(\d{2})\/(\d{4})/.exec(s); if (m) return m[3] + '-' + m[2] + '-' + m[1];
  m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s); if (m) return m[0];
  throw new Error('รูปแบบวันที่ไม่รู้จัก');
}
function aisCsv_(t) {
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
function aisMail_(s, depth, dec, str) {
  if (depth > 12) return [];
  var i = s.search(/\r?\n\r?\n/), head = (i < 0 ? s : s.slice(0, i)).replace(/\r?\n[ \t]+/g, ' '), body = i < 0 ? '' : s.slice(i).replace(/^\r?\n\r?\n/, ''), out = [];
  var type = ((/^content-type:\s*([^;\r\n\s]+)/im.exec(head) || [])[1] || '').toLowerCase(), b64 = /^content-transfer-encoding:\s*base64/im.test(head);
  if (type.indexOf('multipart/') === 0) {
    var b = /^content-type:[^\r\n]*boundary=(?:"([^"]+)"|([^;\s]+))/im.exec(head); if (!b) return [];
    ('\n' + body).split(new RegExp('\\r?\\n--' + (b[1] || b[2]).replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&') + '(?:--)?[ \\t]*(?=\\r?\\n|$)')).slice(1).forEach(function (p) { out = out.concat(aisMail_(p.replace(/^\r?\n/, ''), depth + 1, dec, str)); });
    return out;
  }
  if (type === 'message/rfc822') return aisMail_(b64 ? str(dec(body.replace(/\s+/g, ''))) : body, depth + 1, dec, str);
  var n = /(?:file)?name\*?(?:0\*?)?=(?:"([^"]+)"|([^;\r\n]+))/i.exec(head), name = n ? (n[1] || n[2]).trim().replace(/^[\w-]*'[\w-]*'/, '') : '';
  if (!b64) return [];
  if (/\.eml$/i.test(name)) return aisMail_(str(dec(body.replace(/\s+/g, ''))), depth + 1, dec, str);
  if (/\.csv$/i.test(name)) return [{ name: name, data: dec(body.replace(/\s+/g, '')) }];
  if (/\.zip$/i.test(name) || /^\s*UEsDB/.test(body)) return [{ name: /\.zip$/i.test(name) ? name : 'mail.zip', data: dec(body.replace(/\s+/g, '')) }];
  return [];
}
function b64(b) { var t = atob(b), u = new Uint8Array(t.length); for (var i = 0; i < t.length; i++) u[i] = t.charCodeAt(i); return u; }
function bin(u) { return new TextDecoder('latin1').decode(u); }
function decode(u) { return new TextDecoder(u[0] === 0xEF && u[1] === 0xBB ? 'utf-8' : 'windows-874').decode(u); }
function unpack(name, u, depth) {
  if (/\.msg$/i.test(name)) throw new Error('ไฟล์ .msg อ่านไม่ได้ บันทึกเมลเป็น .eml แทน');
  if (/\.eml$/i.test(name)) { var l = aisMail_(bin(u), 0, b64, bin), o = []; if (!l.length) throw new Error('ไม่พบไฟล์ข้อมูลในเมล'); l.forEach(function (x) { o = o.concat(unpack(x.name, x.data, 0)); }); return o; }
  if (!/\.zip$/i.test(name)) return [{ name: name.split('/').pop(), bytes: u }];
  if (depth > 2) return [];
  // กัน zip ระเบิด : จำกัดจำนวนไฟล์และขนาดหลังแตก และไม่แตะไฟล์ชนิดอื่น
  var cnt = 0, sum = 0, z = window.fflate.unzipSync(u, { filter: function (f) { if (!/\.(zip|csv|txt)$/i.test(f.name)) return false; cnt++; sum += f.originalSize; if (cnt > 100 || sum > 400e6) throw new Error('ไฟล์ zip มีขนาดภายในใหญ่ผิดปกติ ไม่รับเพื่อความปลอดภัย'); return true; } }), out = [];
  Object.keys(z).forEach(function (k) { out = out.concat(unpack(k, z[k], depth + 1)); });
  if (!out.length && !depth) throw new Error('ไม่พบไฟล์ข้อมูลใน zip');
  return out;
}
window.AISParser = { read: function (name, u) { return unpack(name, u, 0).map(function (x) { var p = aisParse_(x.name, decode(x.bytes)); p.name = x.name; return p; }); } };
})();
