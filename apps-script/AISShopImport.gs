/**
 * AISShopImport.gs : ดึงไฟล์ Daily (ทุกภาค) และ Care Plus จากโฟลเดอร์ Google Drive ส่งเข้า Supabase
 * Outlook > Power Automate วางไฟล์แนบ หรือเมลทั้งฉบับ (.eml) ใน Drive > สคริปต์นี้ > Supabase > หน้าเว็บ
 * สร้างเป็นโปรเจกต์ Apps Script ใหม่ แยกจากระบบเดิม ไม่ใช้ Google Sheet
 *
 * ตั้งค่าใน Project Settings > Script Properties (ห้ามใส่รหัสในโค้ด)
 *   SUPABASE_URL     https://xxxx.supabase.co
 *   SUPABASE_KEY     publishable key (sb_publishable_...)  ห้ามใช้ secret / service_role
 *   IMPORT_TOKEN     รหัสนำเข้าที่ได้จาก Supabase
 *   DRIVE_FOLDER_ID  รหัสโฟลเดอร์ที่ Power Automate วางไฟล์ (รวมโฟลเดอร์ย่อย)
 *
 * ใช้งาน : รัน checkSetup > รัน installHourly ครั้งเดียว (เช็คไฟล์ใหม่ทุก 1 นาที) > ถ้าต้องการย้อนหลัง รัน backfill
 */
var AIS_START = '2026-12-01';      // วันเริ่มระบบ
var AIS_LOOKBACK_DAYS = 4;         // รอบปกติดูย้อนกี่วัน
var AIS_VER = 'v2-';               // เปลี่ยนเมื่อเพิ่มคอลัมน์ เพื่อให้ไฟล์เดิมถูกอ่านใหม่
var AIS_CHUNK = 1000;              // แถวต่อการส่ง 1 ครั้ง
var AIS_MAX_MS = 150000;           // เพดานต่อชุด หยุดก่อนชน 6 นาทีของ Google รอบถัดไปทำต่อ

// คอลัมน์ที่ส่ง เท่านั้น : ชื่อ ที่อยู่ เบอร์ เลขบัตรของลูกค้าไม่ถูกอ่านออกมา
// ชื่อ-นามสกุลพนักงานไม่ส่ง (null = ช่องที่เลิกใช้)
var AIS_DAILY_COLS = ['LOCATION CODE', 'PROCESS DATE', 'LOCATION REGION', 'SALE TYPE', 'RECPT/INV DATE', 'RECPT/INV NO', 'DOC TYPE', 'CN DATE',
  'STATUS', 'PRODUCT TYPE', 'BRAND', 'MODEL', 'SERIAL NO', 'QTY', 'GRAND TOTAL', 'PAY TYPE', 'PAID AMT',
  'SALE EMPLOYEE CODE', null, 'SALE_EMPLOYEE_ID', 'SALE_ORDER_OTH_NO'];
var AIS_CARE_COLS = ['order_num', 'order_completed_dt', 'location_cd', 'location_region', 'emp_login', 'order_imei_number', 'order_brand', 'order_model',
  'package_duration', 'order_price_per_unit', 'order_promotion_name', 'delete_dt'];

/** ตั้งเวลา (รันครั้งเดียว) : ทุก 1 นาทีเช็คไฟล์ใหม่แล้วดึงทันที + ทุก 1 ชั่วโมงกวาดซ้ำกันตกหล่น */
function installHourly() {
  ScriptApp.getProjectTriggers().forEach(function (t) { if (/^(runImport|checkNew)$/.test(t.getHandlerFunction())) ScriptApp.deleteTrigger(t); });
  ScriptApp.newTrigger('checkNew').timeBased().everyMinutes(1).create();
  ScriptApp.newTrigger('runImport').timeBased().everyHours(1).create();
  Logger.log('ตั้งเวลาแล้ว เช็คไฟล์ใหม่ทุก 1 นาที');
}
/** เช็คแบบเบา : ถามไดรฟ์เฉพาะไฟล์ที่ใหม่กว่าครั้งก่อน ไม่มีก็จบทันที */
function checkNew() {
  var P = PropertiesService.getScriptProperties(), id = (P.getProperty('DRIVE_FOLDER_ID') || '').trim(), start = new Date(aisDaysAgo_(AIS_LOOKBACK_DAYS) + 'T00:00:00+07:00').getTime();
  if (!id) throw new Error('ยังไม่ได้ใส่ DRIVE_FOLDER_ID ใน Script Properties');
  var t0 = Date.now(), last = Math.max(Number(P.getProperty('LAST_NEW') || 0), start), all = [];
  // ถามย้อนเผื่อ 3 ชั่วโมง เพราะไฟล์ที่ลากขึ้นเองอาจมีเวลาแก้ไขเก่ากว่าเวลาที่ขึ้นไดรฟ์
  var it = DriveApp.searchFiles("'" + id + "' in parents and trashed = false and modifiedDate > '" + new Date(Math.max(last - 10800000, start)).toISOString().slice(0, 19) + "'");
  while (it.hasNext()) { var f = it.next(), t = Math.max(f.getDateCreated().getTime(), f.getLastUpdated().getTime()); if (t > last) all.push({ f: f, t: t }); }
  all.sort(function (a, b) { return a.t - b.t; });
  // ทำทีละชุดเล็ก จำว่าถึงไหนแล้ว : รอบถัดไปไม่ต้องอ่านไฟล์ที่ทำแล้วซ้ำ
  while (all.length && Date.now() - t0 < 180000) {
    var n = 5; while (n < all.length && all[n].t === all[n - 1].t) n++;
    var part = all.splice(0, n), list = [];
    part.forEach(function (x) {
      var f = x.f, nm = f.getName();
      if (/\.eml$/i.test(nm)) { if (!P.getProperty('EML_' + f.getId())) list.push({ name: nm, file: f, id: f.getId(), eml: true, time: x.t }); }
      else if (/\.(zip|csv)$/i.test(nm)) list.push({ name: nm, blob: f.getBlob(), time: x.t });
    });
    if (list.length && !aisRun_(null, list)) return;   // ยังไม่หมดหรือรอบอื่นทำงานอยู่ : นาทีถัดไปทำต่อ
    P.setProperty('LAST_NEW', String(part[part.length - 1].t));
  }
}
/** ตรวจว่าต่อ Supabase และโฟลเดอร์ Drive ได้ */
function checkSetup() {
  aisRpc_('import_seen', { p_md5: ['test'] }); Logger.log('เชื่อมต่อ Supabase สำเร็จ');
  Logger.log('โฟลเดอร์ Drive : ' + aisFolder_().getName() + ' มีไฟล์ข้อมูล ' + aisFromDrive_(AIS_START).length + ' ไฟล์');
}
/** รอบปกติ */
function runImport() { aisRun_(aisDaysAgo_(AIS_LOOKBACK_DAYS)); }
/** ย้อนหลังตั้งแต่วันเริ่มระบบ ถ้าขึ้นว่ายังไม่หมด ให้รันซ้ำ */
function backfill() { aisRun_(AIS_START); }

/** คืน true เมื่อทำครบทุกไฟล์ */
function aisRun_(since, list) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(1000)) { Logger.log('รอบก่อนยังทำงานอยู่'); return false; }
  try {
    if (since && since < AIS_START) since = AIS_START;
    var t0 = Date.now(), files = list || aisFromDrive_(since), ok = 0, fail = 0, dup = 0, skip = 0, more = false, P = PropertiesService.getScriptProperties();
    var plain = files.filter(function (f) { return !f.eml; }), seen = {};
    if (!files.length) { Logger.log('ไม่พบไฟล์ใหม่'); return true; }
    var look = function (l) { for (var s = 0; s < l.length; s += 200) aisRpc_('import_seen', { p_md5: l.slice(s, s + 200) }).forEach(function (m) { seen[m] = 1; }); };
    plain.forEach(function (f) { f.md5 = AIS_VER + aisMd5_(f.blob.getBytes()); }); look(plain.map(function (f) { return f.md5; }));
    // เก่าไปใหม่ เพื่อให้ไฟล์แก้ไขที่ส่งมาทีหลังเป็นตัวสุดท้าย
    files.sort(function (a, b) { return a.time - b.time; });
    for (var i = 0; i < files.length; i++) {
      var f = files[i];
      if (!f.eml && seen[f.md5]) continue;
      if (Date.now() - t0 > AIS_MAX_MS) { more = true; break; }
      if (f.eml) {   // เมลทั้งฉบับ : เทียบจากตัวไฟล์แนบ เมลซ้ำจึงไม่ถูกส่งซ้ำ
        try {
          var parts = aisMail_(f.file.getBlob().getDataAsString('ISO-8859-1'), 0, function (b) { return Utilities.newBlob(Utilities.base64Decode(b)); }, function (b) { return b.getDataAsString('ISO-8859-1'); });
          parts = parts.filter(function (p) { return aisKnown_(p.name) || (/\.zip$/i.test(p.name) && aisZipKnown_(p.data)); });
          parts.forEach(function (p) { p.md5 = AIS_VER + aisMd5_(p.data.getBytes()); });
          look(parts.map(function (p) { return p.md5; }).filter(function (m) { return !seen[m]; }));
          parts.forEach(function (p) { if (seen[p.md5]) { dup++; return; } aisUnpack_(p.data, p.name, 0).forEach(function (x) { aisSend_(x, p.md5); ok++; }); seen[p.md5] = 1; });
          if (!parts.length) skip++;
          P.setProperty('EML_' + f.id, '1');
        } catch (e) { fail++; Logger.log('ผิดพลาด ' + f.name + ' : ' + e.message); }
        continue;
      }
      seen[f.md5] = 1;
      try { aisUnpack_(f.blob, f.name, 0).forEach(function (x) { aisSend_(x, f.md5); ok++; }); }
      catch (e) { fail++; Logger.log('ผิดพลาด ' + f.name + ' : ' + e.message); }
    }
    Logger.log((more ? 'ยังไม่หมด รันซ้ำหรือรอรอบถัดไป' : 'ครบแล้ว') + ' · ส่ง ' + ok + ' ไฟล์ ซ้ำ ' + dup + ' ไฟล์ ข้ามเมลรายงานอื่น ' + skip + ' ฉบับ ผิดพลาด ' + fail + ' ไฟล์');
    return !more;
  } finally { lock.releaseLock(); }
}

function aisFolder_() {
  var id = PropertiesService.getScriptProperties().getProperty('DRIVE_FOLDER_ID');
  if (!id) throw new Error('ยังไม่ได้ใส่ DRIVE_FOLDER_ID ใน Script Properties');
  return DriveApp.getFolderById(id.trim());
}
/** ไฟล์ .zip / .csv / .eml ทั้งหมดในโฟลเดอร์และโฟลเดอร์ย่อย ที่เข้ามาตั้งแต่ since */
function aisFromDrive_(since) {
  var out = [], done = PropertiesService.getScriptProperties().getProperties(), min = new Date(since + 'T00:00:00+07:00').getTime();
  (function walk(folder) {
    var it = folder.getFiles();
    while (it.hasNext()) {
      var f = it.next(), t = Math.max(f.getDateCreated().getTime(), f.getLastUpdated().getTime());
      if (t >= min && /\.eml$/i.test(f.getName())) { if (!done['EML_' + f.getId()]) out.push({ name: f.getName(), file: f, id: f.getId(), eml: true, time: t }); }
      else if (t >= min && /\.(zip|csv)$/i.test(f.getName())) out.push({ name: f.getName(), blob: f.getBlob(), time: t });
    }
    var sub = folder.getFolders();
    while (sub.hasNext()) walk(sub.next());
  })(aisFolder_());
  return out;
}

/** แตก zip (รวม zip ซ้อน zip) คืนรายการไฟล์ข้อความ */
function aisUnpack_(blob, name, depth) {
  if (/\.zip$/i.test(name)) {
    if (depth > 2) return [];
    var out = [];
    Utilities.unzip(blob.setContentType('application/zip')).forEach(function (b) { if (/\.(zip|csv|txt)$/i.test(b.getName())) out = out.concat(aisUnpack_(b, b.getName(), depth + 1)); });
    if (!out.length && depth === 0) throw new Error('ไม่พบไฟล์ข้อมูลใน zip');
    return out;
  }
  return [{ name: name.split('/').pop(), blob: blob }];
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

/** ไฟล์ที่ระบบนี้ใช้ : รายงานอื่นที่ติดมากับเมลจะถูกข้าม */
function aisKnown_(name) { return /TDMDailySales_\d{8}_[A-Z]+|Care_?Plus.*\.(csv|zip)$/i.test(name); }
function aisZipKnown_(blob) {
  try { return Utilities.unzip(blob.setContentType('application/zip')).some(function (b) { return aisKnown_(b.getName()) || /\.zip$/i.test(b.getName()); }); } catch (e) { return false; }
}

function aisSend_(x, md5) {
  var p = aisParse_(x.name, aisText_(x.blob));
  var id = aisRpc_('import_begin', { p_kind: p.kind, p_region: p.region, p_date: p.date, p_file: x.name, p_md5: md5 });
  for (var i = 0; i < p.rows.length; i += AIS_CHUNK) aisRpc_('import_rows', { p_batch: id, p_rows: p.rows.slice(i, i + AIS_CHUNK) });
  var r = aisRpc_('import_commit', { p_batch: id, p_expected: p.rows.length });
  Logger.log(x.name + ' : ' + r.status + ' ' + (r.message || r.rows + ' แถว'));
}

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
    var a = Utilities.parseCsv(text), cc = aisCols_(a[0], AIS_CARE_COLS), out = [];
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
function aisText_(blob) {
  var b = blob.getBytes();
  if ((b[0] & 255) === 0xEF && (b[1] & 255) === 0xBB) return blob.getDataAsString('UTF-8');
  try { return blob.getDataAsString('windows-874'); } catch (e) { return blob.getDataAsString('TIS-620'); }
}
function aisMd5_(bytes) { return Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, bytes).map(function (x) { return ('0' + (x & 255).toString(16)).slice(-2); }).join(''); }
function aisDaysAgo_(n) { return Utilities.formatDate(new Date(Date.now() - n * 86400000), 'Asia/Bangkok', 'yyyy-MM-dd'); }
function aisRpc_(fn, body) {
  var p = PropertiesService.getScriptProperties(), url = p.getProperty('SUPABASE_URL'), key = p.getProperty('SUPABASE_KEY'), tok = p.getProperty('IMPORT_TOKEN');
  if (!url || !key || !tok) throw new Error('ยังตั้งค่า Script Properties ไม่ครบ');
  if (/^sb_secret_/.test(key)) throw new Error('ใช้ publishable key เท่านั้น ห้ามใช้ secret key');
  body.p_token = tok;
  var r = UrlFetchApp.fetch(url.replace(/\/+$/, '') + '/rest/v1/rpc/' + fn, { method: 'post', contentType: 'application/json', headers: { apikey: key }, payload: JSON.stringify(body), muteHttpExceptions: true });
  if (r.getResponseCode() >= 300) throw new Error(fn + ' ' + r.getResponseCode() + ' ' + r.getContentText().slice(0, 200));
  return JSON.parse(r.getContentText());
}
